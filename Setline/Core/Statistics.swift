import Foundation

func usualMinute(_ minutes: [Int]) -> Int? {
    guard minutes.count >= 3 else { return nil }
    let sorted = minutes.sorted()
    return (sorted[(sorted.count - 1) / 2] + sorted[sorted.count / 2]) / 2
}

// Each local day gets one vote. Keep the latest version of each choice.
private func frequentChoices<Value>(_ samples: [(name: String, at: Date, value: Value)], calendar: Calendar) -> [Value] {
    let groups = Dictionary(grouping: samples) { $0.name.trimmed.lowercased() }
    var ranked: [(days: Int, at: Date, key: String, value: Value)] = []
    for (key, items) in groups {
        let days = Set(items.map { calendar.startOfDay(for: $0.at) })
        guard days.count >= 2, let latest = items.max(by: { $0.at < $1.at }) else { continue }
        ranked.append((days.count, latest.at, key, latest.value))
    }
    return ranked.sorted {
        if $0.days != $1.days { return $0.days > $1.days }
        if $0.at != $1.at { return $0.at > $1.at }
        return $0.key < $1.key
    }.prefix(3).map(\.value)
}

extension Array where Element == Entry {
    var workouts: [Entry] { filter { $0.workout != nil } }
    var meals: [Entry] { filter { $0.meal != nil } }
    var weights: [Entry] { filter { $0.weight != nil } }
    var routines: [Entry] { filter { $0.routine != nil } }

    var pendingWorkoutDays: Set<String> {
        var completed: [String: Set<String>] = [:]
        for entry in self {
            if let id = entry.workout?.routineID { completed[id, default: []].insert(entry.at.dayKey()) }
        }
        var days = Set<String>()
        for entry in routines {
            for day in entry.routine?.scheduledDays ?? [] where completed[entry.id]?.contains(day) != true {
                days.insert(day)
            }
        }
        return days
    }

    func suggestedWorkout(at now: Date, planned: [Entry], calendar: Calendar = .current) -> Entry? {
        if !planned.isEmpty { return planned.count == 1 ? planned.first : nil }
        let today = calendar.startOfDay(for: now)
        let recent = workouts.lastDays(29, through: now, calendar: calendar)
        let byDay = Dictionary(grouping: recent) { calendar.startOfDay(for: $0.at) }
        guard byDay[today] == nil, byDay.count >= 3 else { return nil }
        let days = byDay.keys.sorted(by: >)
        let elapsed = calendar.dateComponents([.day], from: days[0], to: today).day!
        guard elapsed <= 7 else { return nil }
        let sessions = days.compactMap { byDay[$0]?.min { $0.at < $1.at } }
        let keys = sessions.map { entry -> String in
            if let id = entry.workout?.routineID { return "id:" + id }
            return "name:" + (entry.workout?.name.trimmed.lowercased() ?? "")
        }
        let rotation = (2...7).first { size in
            let cycle = keys.prefix(size)
            return Set(cycle).count > 1 && cycle.elementsEqual(keys.dropFirst(size).prefix(size))
        }
        let weekday = calendar.component(.weekday, from: today)
        let matches = days.indices.filter { calendar.component(.weekday, from: days[$0]) == weekday }
        let index: Int
        if let length = rotation {
            let gap = calendar.dateComponents([.day], from: days[length], to: days[length - 1]).day!
            guard elapsed >= gap else { return nil }
            index = length - 1
        } else {
            guard let latest = matches.first, keys[latest] != "name:workout" else { return nil }
            index = latest
        }

        // Use the weekday's own start times before falling back to the split's overall timing.
        let weekly = matches.filter { keys[$0] == keys[index] }.map { sessions[$0] }
        let timedSessions = weekly.count < 3 && rotation != nil ? sessions : weekly
        let minute: (Date) -> Int = { calendar.component(.hour, from: $0) * 60 + calendar.component(.minute, from: $0) }
        let starts = timedSessions.map { minute($0.at) }
        guard let usual = usualMinute(starts), abs(minute(now) - usual) <= 90,
              starts.filter({ abs($0 - usual) <= 90 }).count >= 3 else { return nil }

        let next = sessions[index]
        if let id = next.workout?.routineID, let saved = first(where: { $0.id == id && $0.routine != nil }) {
            return saved
        }
        return next
    }

    func suggestedMeals(at date: Date, calendar: Calendar = .current) -> [Meal] {
        guard let slot = ReminderKind.meal(at: calendar.component(.hour, from: date)) else { return [] }
        let today = calendar.startOfDay(for: date)
        let start = calendar.date(byAdding: .day, value: -28, to: today)!
        let end = calendar.date(byAdding: .day, value: 1, to: today)!
        var logged = Set<String>()
        var history: [(name: String, at: Date, value: Meal)] = []
        for entry in self where entry.at >= start && entry.at < end {
            guard let meal = entry.meal, ReminderKind.meal(at: calendar.component(.hour, from: entry.at)) == slot else { continue }
            if entry.at >= today { logged.insert(meal.name.trimmed.lowercased()) }
            else { history.append((meal.name, entry.at, meal)) }
        }
        return frequentChoices(history.filter { !logged.contains($0.name.trimmed.lowercased()) }, calendar: calendar)
    }

    func suggestedExercises(after selected: [String], at date: Date, calendar: Calendar = .current) -> [String] {
        let keys = selected.map { $0.trimmed.lowercased() }
        var history: [(name: String, at: Date, value: String)] = []
        for entry in workouts.lastDays(28, through: date, calendar: calendar) {
            guard let moves = entry.workout?.exercises else { continue }
            for (index, move) in moves.enumerated() where !keys.contains(move.key) {
                let previous = index == 0 ? nil : moves[index - 1].key
                if previous == keys.last { history.append((move.name, entry.at, move.name)) }
            }
        }
        return frequentChoices(history, calendar: calendar)
    }

    func workoutDays(calendar: Calendar = .current) -> Set<Date> {
        Set(workouts.map { calendar.startOfDay(for: $0.at) })
    }

    func faceDays(calendar: Calendar = .current) -> Set<Date> {
        Set(compactMap { $0.isFace ? calendar.startOfDay(for: $0.at) : nil })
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
