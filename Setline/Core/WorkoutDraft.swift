import Foundation

struct DraftSet: Identifiable, Codable, Equatable {
    var id = UUID()
    var load = ""
    var reps = ""
    var seconds: String?
    var done = false
    private var originalKg: Double?

    init(_ set: LiftSet? = nil, unit: MassUnit = .kg) {
        if let duration = set?.seconds {
            seconds = String(duration)
        } else if let set {
            originalKg = set.kg
            load = set.kg == 0 ? "" : unit.text(set.kg)
            reps = String(set.reps)
        }
    }

    func value(in unit: MassUnit) -> LiftSet? {
        if let seconds {
            guard let duration = Int(seconds), (1...9999).contains(duration) else { return nil }
            return LiftSet(kg: 0, reps: 0, seconds: duration)
        }
        guard let count = Int(reps), (1...9999).contains(count),
              let amount = load.isEmpty ? 0 : load.decimal else { return nil }
        let kg: Double
        if let originalKg, unit.text(originalKg) == load { kg = originalKg }
        else { kg = unit.kilograms(amount) }
        guard (0...5000).contains(kg) else { return nil }
        return LiftSet(kg: kg, reps: count)
    }
}

struct DraftExercise: Identifiable, Codable, Equatable {
    var id = UUID()
    var name: String {
        didSet {
            if name.trimmed.lowercased() != oldValue.trimmed.lowercased() { youtube = nil }
        }
    }
    var notes: String
    var restSeconds: Int
    var sets: [DraftSet]
    var youtube: YouTubeSegment?

    init(_ exercise: Exercise, unit: MassUnit) {
        name = exercise.name
        notes = exercise.notes ?? ""
        restSeconds = exercise.restSeconds
        sets = exercise.sets.map { DraftSet($0, unit: unit) }
        youtube = exercise.youtube
    }

    var isTimed: Bool { sets.first?.seconds != nil }

    mutating func addSet() {
        var next = sets.last(where: { !$0.done }) ?? sets.last ?? DraftSet()
        next.id = UUID()
        next.done = false
        sets.append(next)
    }
}

struct WorkoutDraft: Identifiable, Codable, Equatable {
    var id = UUID()
    var name: String
    var notes: String
    var sourceURL: String?
    var creator: String?
    var routineID: String?
    var isFace: Bool?
    var unit: MassUnit
    var exercises: [DraftExercise]
    var start: Date
    private(set) var restUntil: Date?
    private var restingSetID: UUID?
    private(set) var timedSetID: UUID?
    private var workUntil: Date?

    init(plan: Training, routineID: String? = nil, unit: MassUnit, start: Date = Date()) {
        name = plan.name
        notes = plan.notes ?? ""
        sourceURL = plan.sourceURL
        creator = plan.creator
        self.routineID = routineID
        self.unit = unit
        exercises = plan.exercises.map { DraftExercise($0, unit: unit) }
        self.start = start
    }

    init(face: FaceRoutine, start: Date = Date()) {
        let exercises = face.exercises.map { move in
            Exercise(name: move.name, notes: move.cue, restSeconds: 0,
                     sets: [LiftSet(kg: 0, reps: 0, seconds: move.duration)], youtube: move.youtube)
        }
        self.init(plan: Training(name: face.name, exercises: exercises), unit: .kg, start: start)
        isFace = true
    }

    var totalSets: Int { exercises.reduce(0) { $0 + $1.sets.count } }
    var doneCount: Int { exercises.reduce(0) { $0 + $1.sets.filter(\.done).count } }

    func remaining(at date: Date) -> Int {
        max(0, Int(ceil((workUntil ?? restUntil)?.timeIntervalSince(date) ?? 0)))
    }

    mutating func toggleTimer(for set: DraftSet, at now: Date = Date()) {
        if timedSetID == set.id { rest(0); return }
        guard !set.done, let seconds = set.value(in: unit)?.seconds else { return }
        rest(0)
        timedSetID = set.id
        workUntil = now.addingTimeInterval(TimeInterval(seconds))
    }

    mutating func rest(_ seconds: Int, at now: Date = Date(), after setID: UUID? = nil) {
        timedSetID = nil
        workUntil = nil
        restUntil = seconds > 0 ? now.addingTimeInterval(TimeInterval(seconds)) : nil
        restingSetID = seconds > 0 ? setID : nil
    }

    mutating func adjustRest(_ delta: Int, at now: Date = Date()) {
        rest(remaining(at: now) + delta, at: now, after: restingSetID)
    }

    mutating func removeExercise(_ id: UUID) {
        guard let index = exercises.firstIndex(where: { $0.id == id }) else { return }
        let removed = exercises.remove(at: index)
        if removed.sets.contains(where: { $0.id == restingSetID || $0.id == timedSetID }) { rest(0) }
    }

    mutating func setCompletionChanged(_ set: DraftSet, seconds: Int) {
        if set.done { rest(seconds, after: set.id) }
        else if restingSetID == set.id || timedSetID == set.id { rest(0) }
    }

    func completed(at date: Date) -> Training? {
        guard var result = training(checkedOnly: true) else { return nil }
        result.routineID = routineID
        result.durationSeconds = min(604800, max(0, Int(date.timeIntervalSince(start))))
        return result
    }

    func training(checkedOnly: Bool) -> Training? {
        guard let title = name.nonempty, title.utf16.count <= 120, notes.utf16.count <= 2000 else { return nil }
        var logged: [Exercise] = []
        for exercise in exercises {
            let selected = exercise.sets.filter { !checkedOnly || $0.done }
            if checkedOnly && selected.isEmpty { continue }
            let sets = selected.compactMap { $0.value(in: unit) }
            guard let movement = exercise.name.nonempty, movement.utf16.count <= 120,
                  exercise.notes.utf16.count <= 2000, (1...50).contains(sets.count),
                  sets.count == selected.count,
                  sets.allSatisfy({ ($0.seconds != nil) == exercise.isTimed }) else { return nil }
            logged.append(Exercise(name: movement, notes: exercise.notes.nonempty, restSeconds: exercise.restSeconds,
                                   sets: sets, youtube: exercise.youtube))
        }
        guard (1...50).contains(logged.count) else { return nil }
        return Training(name: title, creator: creator, notes: notes.nonempty, sourceURL: sourceURL, exercises: logged)
    }
}
