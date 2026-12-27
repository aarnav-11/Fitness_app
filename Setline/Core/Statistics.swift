import Foundation

extension Array where Element == Entry {
    var workouts: [Entry] { filter { $0.workout != nil } }
    var meals: [Entry] { filter { $0.meal != nil } }
    var weights: [Entry] { filter { $0.weight != nil } }
    var routines: [Entry] { filter { $0.routine != nil } }

    func workoutDays(calendar: Calendar = .current) -> Set<Date> {
        Set(workouts.map { calendar.startOfDay(for: $0.at) })
    }

    func faceDays(calendar: Calendar = .current) -> Set<Date> {
        Set(compactMap { $0.content == .face ? calendar.startOfDay(for: $0.at) : nil })
    }

    func nutritionByDay(calendar: Calendar = .current) -> [Date: Nutrition] {
        Dictionary(grouping: meals) { calendar.startOfDay(for: $0.at) }
            .mapValues { Nutrition($0.compactMap(\.meal)) }
    }

    func on(_ date: Date, calendar: Calendar = .current) -> [Entry] {
        filter { calendar.isDate($0.at, inSameDayAs: date) }
    }

    func lastDays(_ count: Int, through date: Date, calendar: Calendar = .current) -> [Entry] {
        let today = calendar.startOfDay(for: date)
        let start = calendar.date(byAdding: .day, value: 1 - count, to: today)!
        return filter { $0.at >= start && $0.at <= date }
    }

    func thisWeek(through date: Date, calendar: Calendar = .current) -> [Entry] {
        let start = calendar.dateInterval(of: .weekOfYear, for: date)!.start
        return filter { $0.at >= start && $0.at <= date }
    }

    var volume: Double { reduce(0) { $0 + ($1.workout?.volume ?? 0) } }

    func previousSets(for name: String, timed: Bool? = nil) -> [LiftSet]? {
        let key = name.trimmed.lowercased()
        for entry in self {
            if let previous = entry.workout?.exercises.first(where: {
                $0.key == key && (timed == nil || ($0.sets.first?.seconds != nil) == timed)
            }) {
                return previous.sets
            }
        }
        return nil
    }

    var bestLifts: [LiftRecord] {
        var best: [String: LiftRecord] = [:]
        for entry in self {
            guard let training = entry.workout else { continue }
            let blocks = Dictionary(grouping: training.exercises, by: \.key)
            for (key, exercises) in blocks {
                let sets = exercises.flatMap(\.sets).filter { $0.seconds == nil }
                guard let top = sets.max(by: { ($0.kg, $0.reps) < ($1.kg, $1.reps) }) else { continue }
                let session = LiftSession(id: entry.id, at: entry.at, workout: training.name, sets: sets, top: top)
                best[key, default: LiftRecord(name: exercises[0].name, set: top)].sessions.append(session)
                if let record = best[key]?.set, (top.kg, top.reps) > (record.kg, record.reps) {
                    best[key]?.set = top
                }
            }
        }
        return best.values.sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }
    }
}

struct LiftRecord {
    let name: String
    var set: LiftSet
    var sessions: [LiftSession] = []
}

struct LiftSession: Identifiable {
    let id: String
    let at: Date
    let workout: String
    let sets: [LiftSet]
    let top: LiftSet
}

struct MacroProgress {
    let name: String
    let grams: Double
    let target: Double?

    var fraction: Double {
        guard let target, target > 0 else { return 0 }
        return min(1, grams / target)
    }

    var over: Double { target.map { max(0, grams - $0) } ?? 0 }
}

extension Nutrition {
    func macros(toward goals: Goals) -> [MacroProgress] {
        [MacroProgress(name: "Protein", grams: protein, target: goals.protein),
         MacroProgress(name: "Carbs", grams: carbs, target: goals.carbs),
         MacroProgress(name: "Fat", grams: fat, target: goals.fat)]
    }
}
