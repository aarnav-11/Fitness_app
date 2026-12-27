import Foundation

struct Storage {
    let folder: URL

    private var logFile: URL { folder.appending(path: "journal.json") }
    private var sessionFile: URL { folder.appending(path: "workout.json") }

    func load() throws -> (Journal, WorkoutDraft?) {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let journal = try read(Journal.self, from: logFile) ?? Journal()
        var active = try read(WorkoutDraft.self, from: sessionFile)
        if let id = active?.id, journal.entry(id.uuidString.lowercased()) != nil { active = nil }
        return (journal, active)
    }

    func save(_ journal: Journal) throws {
        try write(journal, to: logFile)
    }

    func saveWorkout(_ workout: WorkoutDraft?) throws {
        if let workout {
            try write(workout, to: sessionFile)
        } else if FileManager.default.fileExists(atPath: sessionFile.path) {
            try FileManager.default.removeItem(at: sessionFile)
        }
    }

    private func read<T: Decodable>(_ type: T.Type, from file: URL) throws -> T? {
        guard FileManager.default.fileExists(atPath: file.path) else { return nil }
        return try JSONDecoder().decode(type, from: Data(contentsOf: file))
    }

    private func write<T: Encodable>(_ value: T, to file: URL) throws {
        var options: Data.WritingOptions = .atomic
        #if os(iOS)
        options.insert(.completeFileProtectionUntilFirstUserAuthentication)
        #endif
        try JSONEncoder().encode(value).write(to: file, options: options)
    }
}
