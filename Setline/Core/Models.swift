import Foundation

enum MassUnit: String, Codable, CaseIterable {
    case kg, lb

    func display(_ kg: Double) -> Double { self == .lb ? kg / 0.45359237 : kg }
    func kilograms(_ amount: Double) -> Double { self == .lb ? amount * 0.45359237 : amount }
    func text(_ kg: Double) -> String { display(kg).number }
}

extension Double {
    var number: String {
        formatted(.number.grouping(.never).precision(.fractionLength(0...2)))
    }
}

extension String {
    var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }
    var nonempty: String? { trimmed.isEmpty ? nil : trimmed }
    var decimal: Double? {
        let text = trimmed
        // Recognize a pasted local total such as “2,300” before accepting decimal commas.
        if let number = try? Double(text, format: .number, lenient: false),
           number.isFinite, number >= 0, number.formatted() == text { return number }
        let raw = text.replacingOccurrences(of: ",", with: ".")
        guard raw.allSatisfy({ $0.isNumber || $0 == "." }), let n = Double(raw), n.isFinite else { return nil }
        return n
    }
}

extension Date {
    static var logRange: ClosedRange<Date> { Date(timeIntervalSince1970: 0)...Date() }

    func dayKey(in zone: TimeZone = .current) -> String {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        let parts = calendar.dateComponents([.year, .month, .day], from: self)
        return String(format: "%04d-%02d-%02d", parts.year!, parts.month!, parts.day!)
    }
}

struct LiftSet: Codable, Equatable {
    var kg: Double
    var reps: Int
    var seconds: Int?
    var volume: Double { seconds == nil ? kg * Double(reps) : 0 }
}

struct Exercise: Codable, Equatable {
    var name: String
    var notes: String?
    var restSeconds = 90
    var sets: [LiftSet]
    var youtube: YouTubeSegment?

    var key: String { name.trimmed.lowercased() }
    var volume: Double { sets.reduce(0) { $0 + $1.volume } }
}

struct Training: Codable, Equatable {
    var name: String
    var creator: String?
    var notes: String?
    var sourceURL: String?
    var exercises: [Exercise]
    var scheduledDays: [String]?
    var routineID: String?
    var durationSeconds: Int?

    var volume: Double { exercises.reduce(0) { $0 + $1.volume } }
    var setCount: Int { exercises.reduce(0) { $0 + $1.sets.count } }

    var asRoutine: Training {
        Training(name: name, creator: creator, notes: notes, sourceURL: sourceURL, exercises: exercises, scheduledDays: scheduledDays ?? [])
    }

    mutating func schedule(_ date: Date) {
        let key = date.dayKey()
        if scheduledDays?.contains(key) != true {
            scheduledDays = ((scheduledDays ?? []) + [key]).sorted()
        }
    }
}

struct Meal: Codable, Equatable {
    var name: String
    var calories: Double
    var protein: Double
    var carbs: Double
    var fat: Double
}

struct Nutrition {
    var calories = 0.0
    var protein = 0.0
    var carbs = 0.0
    var fat = 0.0

    init(_ meals: [Meal]) {
        for meal in meals {
            calories += meal.calories
            protein += meal.protein
            carbs += meal.carbs
            fat += meal.fat
        }
    }
}

struct WeighIn: Codable, Equatable {
    var kg: Double
}

struct Goals: Codable, Equatable {
    var weeklyWorkouts: Int?
    var targetWeightKg: Double?
    var calories: Double?
    var protein: Double?
    var carbs: Double?
    var fat: Double?
}

struct Entry: Identifiable, Codable, Equatable {
    enum Content: Equatable {
        case routine(Training), workout(Training), face, meal(Meal), weight(WeighIn), goals(Goals), deleted
        case faceRoutine(FaceRoutine), faceWorkout(FaceRoutine)
    }

    var id: String
    var at: Date
    var content: Content

    init(_ content: Content, at: Date = Date(), id: String = UUID().uuidString.lowercased()) {
        self.content = content
        self.at = at
        if case .goals = content { self.id = "goals" } else { self.id = id }
    }

    var routine: Training? { if case .routine(let value) = content { return value }; return nil }
    var workout: Training? { if case .workout(let value) = content { return value }; return nil }
    var faceRoutine: FaceRoutine? { if case .faceRoutine(let value) = content { return value }; return nil }
    var faceWorkout: FaceRoutine? { if case .faceWorkout(let value) = content { return value }; return nil }
    var isFace: Bool { content == .face || faceWorkout != nil }
    var meal: Meal? { if case .meal(let value) = content { return value }; return nil }
    var weight: Double? { if case .weight(let value) = content { return value.kg }; return nil }

    private enum Keys: CodingKey { case id, at, kind, data }
    private enum Kind: String, Codable { case routine, workout, face, faceRoutine, meal, weight, goals, deleted }

    init(from decoder: Decoder) throws {
        let values = try decoder.container(keyedBy: Keys.self)
        id = try values.decode(String.self, forKey: .id)
        at = Date(timeIntervalSince1970: try values.decode(Double.self, forKey: .at))
        switch try values.decode(Kind.self, forKey: .kind) {
        case .routine: content = .routine(try values.decode(Training.self, forKey: .data))
        case .workout: content = .workout(try values.decode(Training.self, forKey: .data))
        case .faceRoutine: content = .faceRoutine(try values.decode(FaceRoutine.self, forKey: .data))
        case .face:
            let session = try values.decodeIfPresent(FaceRoutine.self, forKey: .data)
            content = session.map(Content.faceWorkout) ?? .face
        case .meal: content = .meal(try values.decode(Meal.self, forKey: .data))
        case .weight: content = .weight(try values.decode(WeighIn.self, forKey: .data))
        case .goals: content = .goals(try values.decode(Goals.self, forKey: .data))
        case .deleted: content = .deleted
        }
    }

    func encode(to encoder: Encoder) throws {
        var values = encoder.container(keyedBy: Keys.self)
        try values.encode(id, forKey: .id)
        try values.encode(at.timeIntervalSince1970, forKey: .at)
        let kind: Kind
        switch content {
        case .routine(let plan):
            kind = .routine
            try values.encode(plan, forKey: .data)
        case .workout(let workout):
            kind = .workout
            try values.encode(workout, forKey: .data)
        case .face:
            kind = .face
        case .faceRoutine(let routine):
            kind = .faceRoutine
            try values.encode(routine, forKey: .data)
        case .faceWorkout(let session):
            kind = .face
            try values.encode(session, forKey: .data)
        case .meal(let meal):
            kind = .meal
            try values.encode(meal, forKey: .data)
        case .weight(let weight):
            kind = .weight
            try values.encode(weight, forKey: .data)
        case .goals(let goals):
            kind = .goals
            try values.encode(goals, forKey: .data)
        case .deleted:
            kind = .deleted
        }
        try values.encode(kind, forKey: .kind)
    }
}
