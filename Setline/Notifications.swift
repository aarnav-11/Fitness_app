import Foundation
import Observation
import UserNotifications
#if os(iOS)
import CoreMotion
#endif

@MainActor @Observable
final class AppNotifications: NSObject, UNUserNotificationCenterDelegate {
    private let center = UNUserNotificationCenter.current()
    private let store: AppStore
    private var updating = false
    private var needsUpdate = false
    private(set) var blocked = false
    private(set) var failed = false
    private(set) var requesting = false
    private(set) var upcoming: [Reminder] = []

    #if os(iOS)
    private let motion = CMMotionActivityManager()
    private var morningEstimate: (day: Date, minute: Int?)?
    private(set) var motionUnavailable = false
    var useMorningMovement = UserDefaults.standard.bool(forKey: "useMorningMovement") {
        didSet {
            UserDefaults.standard.set(useMorningMovement, forKey: "useMorningMovement")
            refresh()
        }
    }
    #endif

    var enabled = Set((UserDefaults.standard.stringArray(forKey: "reminders") ?? []).compactMap(ReminderKind.init)) {
        didSet {
            UserDefaults.standard.set(enabled.map(\.rawValue), forKey: "reminders")
            refresh()
        }
    }

    init(store: AppStore) {
        self.store = store
        super.init()
        center.delegate = self
    }

    func request() async -> Bool {
        requesting = true
        defer { requesting = false }
        do {
            let granted = try await center.requestAuthorization(options: [.alert, .sound])
            blocked = !granted
            return granted
        } catch {
            failed = true
            return false
        }
    }

    // Finish any in-flight add before reconciling a more recent save or preference change.
    func refresh() {
        needsUpdate = true
        guard !updating else { return }
        updating = true
        Task {
            while needsUpdate {
                needsUpdate = false
                await reconcile()
            }
            updating = false
        }
    }

    #if os(iOS)
    private func wakeMinute() async -> Int? {
        let status = CMMotionActivityManager.authorizationStatus()
        motionUnavailable = !CMMotionActivityManager.isActivityAvailable() || status == .denied || status == .restricted
        guard !motionUnavailable else {
            morningEstimate = nil
            return nil
        }
        let calendar = Calendar.current
        let today = calendar.startOfDay(for: Date())
        if let morningEstimate, morningEstimate.day == today { return morningEstimate.minute }
        let start = calendar.date(byAdding: .day, value: -6, to: today)!
        let minute: Int? = await withCheckedContinuation { continuation in
            motion.queryActivityStarting(from: start, to: today, to: .main) { activities, _ in
                let movement = (activities ?? []).compactMap { activity in
                    activity.confidence != .low && (activity.walking || activity.running) ? activity.startDate : nil
                }
                continuation.resume(returning: Reminder.usualWakeMinute(movement: movement, today: today, calendar: calendar))
            }
        }
        motionUnavailable = CMMotionActivityManager.authorizationStatus() != .authorized
        guard !motionUnavailable else { return nil }
        morningEstimate = (today, minute)
        return minute
    }
    #endif

    private func reconcile() async {
        let status = await center.notificationSettings().authorizationStatus
        blocked = status == .denied
        let allowed = status == .authorized || status == .provisional || status == .ephemeral
        var wake: Int?
        #if os(iOS)
        if allowed && enabled.contains(.face) && useMorningMovement && !store.loadFailed {
            wake = await wakeMinute()
        } else {
            morningEstimate = nil
        }
        #endif
        let pending = await center.pendingNotificationRequests().filter { $0.identifier.hasPrefix(Reminder.prefix) }
        let delivered = Set(await center.deliveredNotifications().map { $0.request.identifier })
        guard !needsUpdate else { return }
        failed = false
        let now = Date()
        let pendingIDs = Set(pending.map(\.identifier))
        upcoming = allowed && !store.loadFailed
            ? Reminder.schedule(entries: store.entries, enabled: enabled,
                                activeStart: store.active?.isFace == true ? nil : store.active?.start, now: now, wakeMinute: wake)
                .filter { $0.shouldQueue(now: now, pending: pendingIDs, delivered: delivered) } : []
        let ids = Set(upcoming.map(\.id))
        let stale = Array(pendingIDs.subtracting(ids))
        if !stale.isEmpty { center.removePendingNotificationRequests(withIdentifiers: stale) }

        for item in upcoming {
            guard !needsUpdate else { return }
            let parts = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: item.date)
            if let old = pending.first(where: { $0.identifier == item.id }),
               (old.trigger as? UNCalendarNotificationTrigger)?.dateComponents == parts,
               old.content.title == item.title, old.content.body == item.body { continue }
            let content = UNMutableNotificationContent()
            content.title = item.title
            content.body = item.body
            content.sound = .default
            let trigger = UNCalendarNotificationTrigger(dateMatching: parts, repeats: false)
            do {
                try await center.add(UNNotificationRequest(identifier: item.id, content: content, trigger: trigger))
            } catch {
                failed = true
            }
        }
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter,
                                            willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        // A prompt to come back isn't useful while Setline is already open.
        if notification.request.identifier.hasPrefix(Reminder.prefix + ReminderKind.rings.rawValue + ".") { return [] }
        return [.banner, .sound]
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter,
                                            didReceive response: UNNotificationResponse) async {
        guard response.actionIdentifier == UNNotificationDefaultActionIdentifier else { return }
        let id = response.notification.request.identifier
        await MainActor.run {
            if id == "setline.rest" {
                if store.active != nil { store.showWorkout = true }
            } else if let kind = ReminderKind.allCases.first(where: { id.hasPrefix(Reminder.prefix + $0.rawValue + ".") }) {
                switch kind {
                case .workout: store.tab = .training
                case .face: store.tab = .face
                case .breakfast, .lunch, .dinner, .rings:
                    store.mealDate = Date()
                    store.tab = .meals
                }
            }
        }
    }
}

enum RestAlerts {
    static func update(deadline: Date?) {
        let center = UNUserNotificationCenter.current()
        let id = "setline.rest"
        center.removePendingNotificationRequests(withIdentifiers: [id])
        guard let interval = deadline?.timeIntervalSinceNow, interval >= 1 else { return }
        let content = UNMutableNotificationContent()
        content.title = "Rest complete"
        content.body = "Time for your next set."
        content.sound = .default
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
        center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
    }
}
