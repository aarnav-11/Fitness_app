import Foundation

private func creatorQuery(_ query: String) -> String {
    query.lowercased().replacingOccurrences(of: #"['’]s\b"#, with: "", options: .regularExpression)
        .replacingOccurrences(of: "terenician", with: "tennyson")
        .replacingOccurrences(of: "trent twins", with: "tren twins")
}

struct CreatorPreset: Decodable, Identifiable, Sendable {
    struct Movement: Decodable, Sendable {
        let name: String
        let notes: String?
        let reps: [Int]?
        let seconds: [Int]?
        let restSeconds: Int
        let start: Int?
        let end: Int?
        let short: String?
        let shortSeconds: Int?
    }

    let id: String
    let creator: String
    let title: String
    let category: String
    let collection: String?
    let published: String?
    let video: String?
    let source: String?
    let publisher: String?
    let notes: String
    let exercises: [Movement]
    let loggingDefaults: Bool?

    static let all: [CreatorPreset] = Catalog.load("creators") ?? []
    static let categories = ["All", "Diamond Gym", "YoungLA", "Bodybuilding", "Calisthenics", "Cardio", "Abs"]

    var targets: MuscleTargets { MuscleTargets(exercises.map(\.name)) }

    static let creators = all.reduce(into: [String]()) { names, preset in
        if !names.contains(preset.creator) { names.append(preset.creator) }
    }

    // Several days can come from one upload. Keep the day link when saving a routine.
    var sourceURL: String { source ?? "https://www.youtube.com/watch?v=" + (video ?? "") }
    var sourceLabel: String { channel + " · " + (published ?? "Week 1") }
    var channel: String { publisher ?? creator }

    var training: Training {
        let lifts = exercises.map { movement in
            Exercise(name: movement.name, notes: movement.notes, restSeconds: movement.restSeconds,
                     sets: movement.seconds?.map { LiftSet(kg: 0, reps: 0, seconds: $0) }
                        ?? (movement.reps ?? []).map { LiftSet(kg: 0, reps: $0) })
        }
        return Training(name: creator + " · " + title, notes: notes, sourceURL: sourceURL,
                        exercises: lifts, scheduledDays: [])
    }

    func matchesCategory(_ filter: String) -> Bool {
        filter == "All" || collection == filter || category == filter.lowercased()
    }

    func matches(_ query: String) -> Bool {
        if query.trimmed.isEmpty || query.lowercased() == id { return true }
        let alias = creator == "Chris Bumstead" ? "CBum" : ""
        let text = ([creator, alias, collection ?? "", category, title, id, "day workout"] + exercises.map(\.name) + targets.primary)
            .joined(separator: " ").lowercased().replacingOccurrences(of: "-", with: " ")
        let words = creatorQuery(query)
            .split { $0.isWhitespace || $0 == "-" }
        return words.allSatisfy { word in
            if word == "unc" { return collection == "Diamond Gym" }
            if !alias.isEmpty && ["push", "pull", "legs"].contains(word) && !words.contains("up") {
                return id == "bumstead-" + word
            }
            return word == "a" || word == "b" ? title.lowercased().hasSuffix(" " + word) : text.contains(word)
        }
    }

    static func source(_ url: String?) -> CreatorPreset? {
        guard let url else { return nil }
        return all.first { $0.sourceURL == url }
    }

    // Matching by name keeps the right clip after a reorder or a partial workout.
    func demo(for name: String) -> ExerciseDemo? {
        guard let video, let move = exercises.first(where: { $0.name.lowercased() == name.trimmed.lowercased() }),
              let start = move.start, let end = move.end else { return nil }
        let shared = exercises.contains { $0.start == move.start && $0.name != move.name }
        return ExerciseDemo(video: video, name: move.name, channel: channel,
                            start: start, end: end, shared: shared, short: move.short, shortSeconds: move.shortSeconds)
    }
}

struct TrainingSplit: Decodable, Identifiable, Sendable {
    let id: String
    let title: String
    let creator: String
    let source: String
    let notes: String
    let days: [String]
    let published: String?

    var byline: String { creator + (published.map { " · " + $0 } ?? "") }

    static let all: [TrainingSplit] = Catalog.load("splits") ?? []

    static func suggested(weeklyWorkouts: Int?) -> TrainingSplit? {
        guard let weeklyWorkouts else { return nil }
        // Pick a complete week, preserving the creator's rest days and repeated sessions.
        let starters = ["dr-milo-wolf", "greg-nuckols", "ben-bray", "marissa-mcnamara", "nippard-ppl"]
        return all.first { split in
            starters.contains(split.id) && split.days.count == 7 &&
            split.days.filter { $0 != "Rest" }.count == weeklyWorkouts && split.complete
        }
    }

    func session(_ day: String) -> CreatorPreset? { CreatorPreset.all.first { $0.id == day } }
    func matches(_ query: String) -> Bool {
        let alias = creator == "Chris Bumstead" ? "cbum" : ""
        let workouts = days.map { session($0)?.title ?? $0 }.joined(separator: " ")
        let collection = days.compactMap { session($0)?.collection }.first ?? ""
        let text = "\(byline) \(alias) \(collection) \(title) \(id) \(workouts) training splits".lowercased()
        return creatorQuery(query)
            .split(whereSeparator: \.isWhitespace).allSatisfy { text.contains($0) }
    }
    var complete: Bool { days.allSatisfy { $0 == "Rest" || session($0) != nil } }
    func plans(starting start: Date, existing: [Training] = []) -> [Training] {
        guard complete else { return [] }
        var plans: [Training] = []
        for (offset, day) in days.enumerated() {
            guard let preset = session(day),
                  let date = Calendar.current.date(byAdding: .day, value: offset, to: start) else { continue }
            let key = date.dayKey()
            if existing.contains(where: { $0.sourceURL == preset.sourceURL && $0.scheduledDays?.contains(key) == true }) {
                continue
            }
            if let index = plans.firstIndex(where: { $0.sourceURL == preset.sourceURL }) {
                plans[index].schedule(date)
            } else {
                var plan = preset.training
                plan.schedule(date)
                plans.append(plan)
            }
        }
        return plans
    }
}

struct YouTubeSegment: Codable, Equatable {
    let id: String
    let start: Int
    let end: Int

    func demo(for name: String, channel: String? = nil) -> ExerciseDemo? {
        guard ExerciseDemo.validID(id), start >= 0, end > start else { return nil }
        return ExerciseDemo(video: id, name: name, channel: channel, start: start, end: end, shared: false)
    }
}

struct ExerciseDemo: Identifiable {
    let video: String
    let name: String
    let channel: String?
    let start: Int
    let end: Int?
    let shared: Bool
    var short: String?
    var shortSeconds: Int?

    var id: URL { embedURL }

    fileprivate static func validID(_ value: String) -> Bool {
        value.utf8.count == 11 && value.range(of: #"[A-Za-z0-9_-]{11}"#, options: .regularExpression) != nil
    }

    static func source(_ url: URL, name: String, channel: String? = nil) -> ExerciseDemo? {
        guard url.scheme == "https", let host = url.host?.lowercased(),
              let parts = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return nil }
        func query(_ key: String) -> String? { parts.queryItems?.first { $0.name == key }?.value }
        let video: String?
        let path = parts.path.split(separator: "/")
        if host == "youtu.be", path.count == 1 {
            video = url.lastPathComponent
        } else if ["www.youtube.com", "youtube.com", "m.youtube.com", "www.youtube-nocookie.com"].contains(host) {
            if parts.path == "/watch" { video = query("v") }
            else if path.count == 2, path[0] == "embed" || path[0] == "shorts" { video = String(path[1]) }
            else { return nil }
        } else { return nil }
        guard let video, validID(video) else { return nil }
        let time = query("t") ?? query("start") ?? "0"
        let end = query("end").flatMap(Int.init)
        guard let start = Int(time.hasSuffix("s") ? String(time.dropLast()) : time),
              start >= 0, end.map({ $0 > start }) ?? true else { return nil }
        return ExerciseDemo(video: video, name: name, channel: channel, start: start, end: end, shared: false)
    }

    var fullVideo: ExerciseDemo {
        ExerciseDemo(video: video, name: name, channel: channel, start: start, end: nil, shared: false)
    }

    var watchURL: URL { URL(string: "https://www.youtube.com/watch?v=\(video)&t=\(start)s")! }
    var embedURL: URL {
        let stop = (shortSeconds ?? end).map { "&end=\($0)" } ?? ""
        return URL(string: "https://www.youtube-nocookie.com/embed/\(short ?? video)?start=\(short == nil ? start : 0)\(stop)&playsinline=1&rel=0&autoplay=1")!
    }
}

extension Training {
    static let presets: [Training] = [
        preset("Full body", [("Leg press", 8), ("Machine chest press", 10), ("Chest-supported machine row", 10),
                        ("Seated leg curl", 12), ("Lat pulldown", 10)]),
        preset("Push", [("Machine chest press", 10), ("Machine shoulder press", 10), ("Pec deck", 12),
                        ("Lateral raise", 12), ("Rope triceps pushdown", 12)]),
        preset("Pull", [("Lat pulldown", 10), ("Chest-supported machine row", 10), ("Reverse pec deck", 12),
                        ("Dumbbell curl", 12)]),
        preset("Legs", [("Leg press", 10), ("Hip thrust", 10), ("Seated leg curl", 12),
                        ("Leg extension", 12), ("Seated calf raise", 15)]),
        preset("Bodyweight", [("Bodyweight squat", 12), ("Push-up", 8), ("Glute bridge", 12),
                        ("Prone W pull", 10), ("Dead bug", 10)])
    ]

    private static func preset(_ name: String, _ moves: [(String, Int)]) -> Training {
        let exercises = moves.map { movement, reps in
            Exercise(name: movement, sets: Array(repeating: LiftSet(kg: 0, reps: reps), count: 3))
        }
        return Training(name: name, notes: "Warm up first. Choose a load or variation that leaves 2–3 good reps in reserve. Use a comfortable range and stop if you feel pain.",
                        exercises: exercises, scheduledDays: [])
    }

    static let exerciseNames = Set(presets.flatMap { $0.exercises.map(\.name) } + [
        "Arnold press", "Back extension", "Barbell curl", "Barbell row", "Bench press",
        "Bodyweight triceps extension", "Bulgarian split squat", "Cable curl", "Cable fly", "Calf raise",
        "Chin-up", "Crunch", "Deadlift", "Dip", "Dumbbell bench press",
        "Dumbbell row", "Face pull", "Front squat", "Goblet squat", "Hammer curl",
        "Hanging leg raise", "Incline bench press", "Incline dumbbell press", "Lunge", "Overhead press",
        "Overhead triceps extension", "Pull-up", "Rear delt fly", "Reverse lunge", "Romanian deadlift",
        "Seated cable row", "Shoulder press", "Shrug", "Side plank", "Sit-up",
        "Skull crusher", "Squat", "Triceps pushdown", "Walking lunge"
    ])
}
