import Foundation

enum ReminderKind: String, CaseIterable {
    case workout, face, breakfast, lunch, dinner, rings
    static let faceStart = 7 * 60 + 30

    var label: String {
        switch self {
        case .workout: "Scheduled workouts"
        case .face: "Facial routine"
        case .rings: "Ring encouragement"
        default: rawValue.capitalized
        }
    }

    static func meal(at hour: Int) -> Self? {
        switch hour {
        case 5..<11: .breakfast
        case 11..<16: .lunch
        case 16..<23: .dinner
        default: nil
        }
    }

    fileprivate func prompt(history: [Int], wakeMinute: Int?, nutrition: Nutrition, goals: Goals)
        -> (minute: Int, title: String, body: String)? {
        let usual = usualMinute(history)
        let mealBody = "Have a moment to log your \(rawValue)?"
        switch self {
        case .workout:
            return ((usual ?? 18 * 60) - 30, "Workout coming up", "You have a workout planned today. Tap to see your routine.")
        case .face:
            return (max(Self.faceStart, wakeMinute ?? 0), "Good morning", "Time for your facial routine.")
        case .breakfast: return (usual ?? 8 * 60 + 30, "Breakfast time", mealBody)
        case .lunch: return (usual ?? 12 * 60 + 30, "Lunchtime", mealBody)
        case .dinner: return (usual ?? 19 * 60, "Dinner time", mealBody)
        case .rings:
            if let target = goals.calories, nutrition.calories >= target { return nil }
            let macros = nutrition.macros(toward: goals)
            // Use the same protein-first order as Nutrition. Only one ring gets the slot.
            if let near = macros.first(where: { (0.8..<1).contains($0.fraction) }), let target = near.target {
                let name = near.name == "Carbs" ? "carb" : near.name.lowercased()
                let gap = target - near.grams
                let left = gap < 1 ? "Less than 1 g" : "\(gap.number) g"
                let tip = near.name == "Protein" && gap >= 10
                    ? "If you’re hungry, a protein bar or a protein-rich meal could help. Tap to log it."
                    : "Had a meal or snack you haven’t logged? Tap to add it."
                return (20 * 60 + 30, "Your \(name) ring is almost full", "\(left) to go. \(tip)")
            }
            guard let start = macros.first(where: { (0.25..<0.8).contains($0.fraction) }) else { return nil }
            let percent = Int((start.fraction * 100).rounded())
            return (10 * 60 + 30, "Off to a great start",
                    "You’re already \(percent)% of the way to your \(start.name.lowercased()) goal. Tap to see today’s rings.")
        }
    }
}

struct Reminder: Equatable, Identifiable {
    static let prefix = "setline.reminder."
    let kind: ReminderKind
    let date: Date
    let id: String
    let title: String
    let body: String

    func shouldQueue(now: Date, pending: Set<String>, delivered: Set<String>, calendar: Calendar = .current) -> Bool {
        guard !delivered.contains(id) else { return false }
        // A tapped alert can disappear from Notification Center. Don't recreate it at a later learned time.
        if kind == .face && calendar.isDate(date, inSameDayAs: now) && !pending.contains(id) {
            return calendar.component(.hour, from: now) * 60 + calendar.component(.minute, from: now) < ReminderKind.faceStart
        }
        return true
    }

    static func usualWakeMinute(movement: [Date], today: Date, calendar: Calendar) -> Int? {
        // Use only complete mornings so opening the app won't change today's estimate.
        let start = calendar.date(byAdding: .day, value: -6, to: today)!
        var first: [Date: Int] = [:]
        for date in movement where date >= start && date < today {
            let hour = calendar.component(.hour, from: date)
            guard (4..<12).contains(hour) else { continue }
            let minute = hour * 60 + calendar.component(.minute, from: date)
            let day = calendar.startOfDay(for: date)
            first[day] = min(first[day] ?? minute, minute)
        }
        return usualMinute(Array(first.values))
    }

    static func schedule(entries: [Entry], enabled: Set<ReminderKind>,
                         activeStart: Date?, now: Date, zone: TimeZone = .current,
                         wakeMinute: Int? = nil) -> [Reminder] {
        guard !enabled.isEmpty else { return [] }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        let today = calendar.startOfDay(for: now)
        let start = calendar.date(byAdding: .day, value: -28, to: today)!
        var history: [ReminderKind: [Date: Int]] = [:]
        var logged = Set<ReminderKind>()
        var planned: [String: Set<String>] = [:]
        var completed = Set<String>()
        var goals = Goals()
        var meals: [Meal] = []

        for entry in entries {
            if case .goals(let targets) = entry.content { goals = targets }
            if let days = entry.routine?.scheduledDays {
                for key in days { planned[key, default: []].insert(entry.id) }
            }
            guard entry.at >= start, entry.at <= now else { continue }
            if entry.at >= today, let meal = entry.meal { meals.append(meal) }
            let hour = calendar.component(.hour, from: entry.at)
            let kind: ReminderKind
            if let workout = entry.workout {
                kind = .workout
                if entry.at >= today, let id = workout.routineID { completed.insert(id) }
            } else if entry.content == .face, entry.at >= today {
                kind = .face
            } else if entry.meal != nil, let meal = ReminderKind.meal(at: hour) {
                kind = meal
            } else {
                continue
            }
            let day = calendar.startOfDay(for: entry.at)
            if day == today {
                if kind != .workout { logged.insert(kind) }
            } else {
                // Count the first log per window once, even when a meal has several entries.
                let minute = hour * 60 + calendar.component(.minute, from: entry.at)
                history[kind, default: [:]][day] = min(history[kind]?[day] ?? minute, minute)
            }
        }

        let nutrition = Nutrition(meals)
        let prompts = ReminderKind.allCases.filter(enabled.contains).map { kind in
            (kind, kind.prompt(history: Array((history[kind] ?? [:]).values), wakeMinute: wakeMinute,
                               nutrition: nutrition, goals: goals))
        }
        var result: [Reminder] = []
        // Leave room for rest timers. Refill the nearest 60 one-shot requests on each refresh.
        for offset in 0..<60 {
            let day = calendar.date(byAdding: .day, value: offset, to: today)!
            let key = day.dayKey(in: zone)
            var minutes: [Int] = []
            for (kind, prompt) in prompts {
                guard let prompt else { continue }
                // Never project today's progress onto another day or move a check-in past its slot.
                if kind == .rings && (offset != 0 || minutes.contains { abs($0 - prompt.minute) < 20 }) { continue }
                if kind == .workout {
                    guard var routines = planned[key] else { continue }
                    if offset == 0 {
                        if let activeStart, calendar.isDate(activeStart, inSameDayAs: day) { continue }
                        routines.subtract(completed)
                    }
                    if routines.isEmpty { continue }
                }
                if offset == 0 && logged.contains(kind) { continue }

                // Give workouts priority and keep neighboring prompts at least 20 minutes apart.
                var minute = min(max(prompt.minute, 7 * 60), 21 * 60)
                for other in minutes.sorted() where abs(other - minute) < 20 {
                    minute = other + 20 <= 21 * 60 ? other + 20 : other - 20
                }
                minutes.append(minute)
                guard let date = calendar.date(bySettingHour: minute / 60, minute: minute % 60, second: 0, of: day),
                      date > now else { continue }
                let id = prefix + kind.rawValue + "." + key + (kind == .rings ? ".\(minute)" : "")
                result.append(Reminder(kind: kind, date: date, id: id, title: prompt.title, body: prompt.body))
            }
            if result.count >= 60 || enabled == [.rings] { break }
        }
        return Array(result.sorted { $0.date < $1.date }.prefix(60))
    }
}
