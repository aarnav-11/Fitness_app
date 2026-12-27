import Foundation
import UserNotifications

enum RestAlerts {
    static func request() async -> Bool {
        (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) == true
    }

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
