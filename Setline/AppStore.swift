import Foundation
import Observation
import Security

enum AppTab { case training, meals, history, progress, face }

enum Panel: Identifiable {
    case settings, goals, weight(Entry?, Date), meal(Entry?, Date)
    case routine(Entry?, Training), editWorkout(Entry), schedule(Entry), planWorkout(Date)
    var id: String {
        switch self {
        case .settings: "settings"
        case .goals: "goals"
        case .weight: "weight"
        case .meal: "meal"
        case .routine: "routine"
        case .editWorkout: "workout"
        case .schedule: "schedule"
        case .planWorkout: "planWorkout"
        }
    }
}

@MainActor @Observable
final class AppStore {
    var tab: AppTab = .training
    var panel: Panel?
    private(set) var today = Date()
    var mealDate = Date()
    var historyDate = Date()
    var showWorkout = false
    var showSuggestions = false
    var message: String?
    var unit: MassUnit {
        didSet { UserDefaults.standard.set(unit.rawValue, forKey: "massUnit") }
    }
    var active: WorkoutDraft? {
        didSet {
            guard !loadFailed else { return }
            do { try storage.saveWorkout(active) }
            catch { message = "Your workout couldn’t be saved on this device. Check available storage." }
        }
    }
    private(set) var journal = Journal()
    private(set) var entries: [Entry] = []
    private(set) var connection: Connection?
    private(set) var isSyncing = false
    private(set) var syncIssue: String?
    private(set) var loadFailed = false
    private let storage: Storage

    convenience init() {
        self.init(folder: URL.applicationSupportDirectory.appending(path: "Setline"), connection: Credentials.load())
    }

    init(folder: URL, connection: Connection? = nil) {
        storage = Storage(folder: folder)
        unit = MassUnit(rawValue: UserDefaults.standard.string(forKey: "massUnit") ?? "") ?? .kg
        do {
            (journal, active) = try storage.load()
            entries = journal.entries
        } catch {
            loadFailed = true
            message = "Your saved journal couldn’t be read. Reopen the app to try again. The original data is untouched."
        }
        self.connection = connection
    }

    func refreshDay(at now: Date = Date()) {
        let calendar = Calendar.current
        guard !calendar.isDate(now, inSameDayAs: today) else { return }
        if calendar.isDate(mealDate, inSameDayAs: today) { mealDate = now }
        if calendar.isDate(historyDate, inSameDayAs: today) { historyDate = now }
        today = now
    }

    @discardableResult
    func save(_ entry: Entry, replacing original: Entry? = nil) -> Bool {
        guard entry.at >= Date.logRange.lowerBound else {
            message = "Choose a date in 1970 or later."
            return false
        }
        var next = journal
        next.save(entry, replacing: original)
        return commit(next)
    }

    func setFaceCompleted(_ completed: Bool, on date: Date = Date()) {
        let marks = entries.filter { $0.content == .face && Calendar.current.isDate($0.at, inSameDayAs: date) }
        if completed {
            if marks.isEmpty && !entries.on(date).contains(where: { $0.faceWorkout != nil }) { save(Entry(.face, at: date)) }
        } else if !marks.isEmpty {
            var next = journal
            for mark in marks { next.remove(mark) }
            commit(next)
        }
    }

    func schedule(_ entry: Entry, on date: Date) -> Bool {
        var next = journal.entry(entry.id) ?? entry
        guard var plan = next.routine else { return false }
        if plan.scheduledDays?.contains(date.dayKey()) == true { return true }
        plan.schedule(date)
        next.content = .routine(plan)
        return save(next)
    }

    func unschedule(_ entry: Entry, day: String) {
        guard var next = journal.entry(entry.id), var plan = next.routine else { return }
        plan.scheduledDays?.removeAll { $0 == day }
        next.content = .routine(plan)
        save(next)
    }

    func schedule(_ split: TrainingSplit, starting date: Date) -> Bool {
        guard split.complete else { return false }
        let plans = split.plans(starting: date, existing: journal.entries.compactMap(\.routine))
        if plans.isEmpty { return true }
        var next = journal
        for plan in plans {
            next.save(Entry(.routine(plan)))
        }
        return commit(next)
    }

    func saveAccount(_ email: String) -> Bool {
        guard !isSyncing else { return false }
        var next = journal
        guard next.setAccountEmail(email) else { return false }
        return commit(next)
    }

    func setUp(_ draft: SetupDraft) -> Bool {
        guard draft.valid else { return false }
        var next = journal
        for entry in draft.entries {
            next.save(entry, replacing: entry.id == "goals" ? Entry(.goals(draft.targets.initial)) : nil)
        }
        guard commit(next) else { return false }
        unit = draft.unit
        tab = .training
        panel = nil
        showSuggestions = true
        return true
    }

    func remove(_ entry: Entry) {
        var next = journal
        next.remove(entry)
        commit(next)
    }

    func resolve(_ id: String, useLocal: Bool) {
        var next = journal
        next.resolve(id, useLocal: useLocal)
        commit(next)
    }

    @discardableResult
    private func commit(_ next: Journal, upload: Bool = true) -> Bool {
        guard !loadFailed else { return false }
        do {
            try storage.save(next)
            journal = next
            entries = next.entries
            if upload && connection != nil { Task { await sync() } }
            return true
        } catch {
            message = "Couldn’t save your journal. Check available storage and try again."
            return false
        }
    }

    func start(_ plan: Training? = nil, routineID: String? = nil) {
        guard active == nil else {
            showWorkout = true
            return
        }
        active = WorkoutDraft(plan: plan ?? Training(name: "Workout", exercises: []), routineID: routineID, unit: unit)
        showWorkout = true
    }

    func startFace(_ routine: FaceRoutine) {
        guard active == nil, routine.valid else { return }
        active = WorkoutDraft(face: routine)
        showWorkout = true
    }

    func finish() {
        guard let draft = active, let training = draft.completed(at: Date()) else { return }
        let content: Entry.Content = draft.isFace == true
            ? .faceWorkout(FaceRoutine(name: training.name, moves: training.exercises.map(\.name)))
            : .workout(training)
        if save(Entry(content, at: draft.start, id: draft.id.uuidString.lowercased())) {
            endSession()
        }
    }

    func endSession() {
        showWorkout = false
        active = nil
    }

    func connect(_ newConnection: Connection) async {
        guard !isSyncing && !loadFailed else { return }
        isSyncing = true
        syncIssue = nil
        do {
            var probe = journal.request
            probe.changes = []
            let response = try await newConnection.sync(probe)
            try Credentials.store(newConnection)
            connection = newConnection
            var next = journal
            next.merge(response, sent: probe)
            if commit(next, upload: false) {
                isSyncing = false
                await sync()
                return
            }
        } catch { syncIssue = error.localizedDescription }
        isSyncing = false
    }

    func disconnect() {
        guard !isSyncing else { return }
        do {
            try Credentials.store(nil)
            connection = nil
            syncIssue = nil
        } catch { syncIssue = error.localizedDescription }
    }

    func sync() async {
        guard let connection, !isSyncing, !loadFailed else { return }
        isSyncing = true
        defer { isSyncing = false }
        do {
            repeat {
                let sent = journal.request
                let response = try await connection.sync(sent)
                if sent.changes.isEmpty && response.changes.isEmpty && sent.databaseID == response.databaseID
                    && response.accountEmail == journal.registeredEmail {
                    journal.merge(response, sent: sent)
                    syncIssue = nil
                    if journal.request.changes.isEmpty { return }
                    continue
                }
                var next = journal
                next.merge(response, sent: sent)
                if !commit(next, upload: false) { return }
            } while !journal.request.changes.isEmpty && !Task.isCancelled
            syncIssue = nil
        } catch {
            if !Task.isCancelled { syncIssue = error.localizedDescription }
        }
    }
}

@MainActor private enum Credentials {
    private static let query: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "Setline",
        kSecAttrAccount as String: "Server"
    ]

    static func load() -> Connection? {
        var request = query
        request[kSecReturnData as String] = true
        var result: CFTypeRef?
        guard SecItemCopyMatching(request as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data else { return nil }
        return try? JSONDecoder().decode(Connection.self, from: data)
    }

    static func store(_ connection: Connection?) throws {
        let status: OSStatus
        if let connection {
            let attributes: [String: Any] = [
                kSecValueData as String: try JSONEncoder().encode(connection),
                kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly
            ]
            let update = SecItemUpdate(query as CFDictionary, attributes as CFDictionary)
            status = update == errSecItemNotFound
                ? SecItemAdd(query.merging(attributes) { _, new in new } as CFDictionary, nil)
                : update
        } else {
            status = SecItemDelete(query as CFDictionary)
            if status == errSecItemNotFound { return }
        }
        guard status == errSecSuccess else {
            throw NSError(domain: NSOSStatusErrorDomain, code: Int(status),
                          userInfo: [NSLocalizedDescriptionKey: "Couldn’t update the app key in Keychain."])
        }
    }
}
