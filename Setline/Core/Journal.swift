import Foundation

struct SyncRequest: Codable {
    var databaseID: String?
    var cursor: Int
    var changes: [Entry]
    var accountEmail: String?
}

struct SyncResponse: Codable {
    var databaseID: String
    var cursor: Int
    var changes: [Entry]
    var conflicts: [String]
    var accountEmail: String?
}

struct Journal: Codable {
    private var records: [String: Entry] = [:]
    private var pending: Set<String> = []
    private var databaseID: String?
    private var cursor = 0
    private(set) var conflicts: [String: Entry] = [:]
    private(set) var lastSync: Date?
    private var localEmail: String?
    private(set) var registeredEmail: String?

    var accountEmail: String? { registeredEmail ?? localEmail }

    mutating func setAccountEmail(_ text: String) -> Bool {
        let email = text.trimmed.lowercased()
        guard registeredEmail == nil, email.utf8.count <= 254,
              email.range(of: #"^(?:[a-z0-9_'+-]+\.)*[a-z0-9_'+-]*[a-z0-9_+-]@(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$"#,
                          options: .regularExpression) != nil else { return false }
        localEmail = email
        return true
    }

    var entries: [Entry] {
        records.values.filter { $0.content != .deleted }.sorted { $0.at > $1.at }
    }

    var goals: Goals {
        if case .goals(let value) = records["goals"]?.content { return value }
        return Goals()
    }

    func entry(_ id: String) -> Entry? { records[id] }

    func planned(on day: Date) -> [Entry] {
        let key = day.dayKey()
        let completed = Set(records.values.compactMap { entry -> String? in
            guard let workout = entry.workout, Calendar.current.isDate(entry.at, inSameDayAs: day) else { return nil }
            return workout.routineID
        })
        return entries.filter { $0.routine?.scheduledDays?.contains(key) == true && !completed.contains($0.id) }
    }

    mutating func save(_ entry: Entry, replacing original: Entry? = nil) {
        // A sync started before an editor opened may finish while the form is on screen.
        if let original, !pending.contains(entry.id) {
            let current = records[entry.id]
            let unchanged = entry.id == "goals" ? original.content == .goals(goals) : current == original
            if !unchanged && current != entry {
                conflicts[entry.id] = current ?? Entry(.deleted, id: entry.id)
            }
        }
        records[entry.id] = entry
        pending.insert(entry.id)
    }

    mutating func remove(_ entry: Entry) {
        guard records[entry.id] != nil else { return }
        save(Entry(.deleted, id: entry.id), replacing: entry)
    }

    var request: SyncRequest {
        let ids = pending.subtracting(conflicts.keys).sorted().prefix(25)
        return SyncRequest(databaseID: databaseID, cursor: cursor, changes: ids.compactMap { records[$0] },
                           accountEmail: accountEmail)
    }

    mutating func merge(_ response: SyncResponse, sent: SyncRequest) {
        if let email = response.accountEmail {
            registeredEmail = email
            localEmail = nil
        }
        let sentIDs = Set(sent.changes.map(\.id))
        for entry in sent.changes where records[entry.id] == entry && !response.conflicts.contains(entry.id) {
            accept(entry)
        }
        for remote in response.changes {
            let id = remote.id
            if pending.contains(id) && records[id] != remote {
                if response.conflicts.contains(id) || !sentIDs.contains(id) {
                    conflicts[id] = remote
                }
                // Newer changes made on the phone during this request are still pending.
                continue
            }
            accept(remote)
        }
        databaseID = response.databaseID
        cursor = response.cursor
        lastSync = Date()
    }

    mutating func resolve(_ id: String, useLocal: Bool) {
        guard let remote = conflicts.removeValue(forKey: id) else { return }
        if !useLocal { accept(remote) }
    }

    private mutating func accept(_ entry: Entry) {
        records[entry.id] = entry.content == .deleted ? nil : entry
        pending.remove(entry.id)
        conflicts.removeValue(forKey: entry.id)
    }
}
