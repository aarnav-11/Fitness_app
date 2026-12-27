import Foundation

enum ReminderKind: String, CaseIterable {
    case workout, face, breakfast, lunch, dinner
    static let faceStart = 7 * 60 + 30

    var label: String {
        switch self {
        case .workout: "Scheduled workouts"
        case .face: "Facial routine"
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

    var title: String {
        switch self {
        case .workout: "Workout coming up"
        case .face: "Good morning"
        case .breakfast: "Breakfast time"
        case .lunch: "Lunchtime"
        case .dinner: "Dinner time"
        }
    }

    var body: String {
        switch self {
        case .workout: "You have a workout planned today. Tap to see your routine."
        case .face: "Time for your facial routine."
        case .breakfast, .lunch, .dinner: "Have a moment to log your \(rawValue)?"
        }
    }

    func minute(history: [Int], wakeMinute: Int?) -> Int {
        let usual = usualMinute(history)
        switch self {
        case .workout: return (usual ?? 18 * 60) - 30
        case .face: return max(Self.faceStart, wakeMinute ?? 0)
        case .breakfast: return usual ?? 8 * 60 + 30
        case .lunch: return usual ?? 12 * 60 + 30
        case .dinner: return usual ?? 19 * 60
        }
    }
}

struct Reminder: Equatable, Identifiable {
    static let prefix = "setline.reminder."
    let kind: ReminderKind
    let date: Date
    let id: String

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

        for entry in entries {
            if let days = entry.routine?.scheduledDays {
                for key in days { planned[key, default: []].insert(entry.id) }
            }
            guard entry.at >= start, entry.at <= now else { continue }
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

        let times = ReminderKind.allCases.filter(enabled.contains).map { kind in
            (kind, kind.minute(history: Array((history[kind] ?? [:]).values), wakeMinute: wakeMinute))
        }
        var result: [Reminder] = []
        // Leave room for rest timers. Refill the nearest 60 one-shot requests on each refresh.
        for offset in 0..<60 {
            let day = calendar.date(byAdding: .day, value: offset, to: today)!
            let key = day.dayKey(in: zone)
            var minutes: [Int] = []
            for (kind, preferred) in times {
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
                var minute = min(max(preferred, 7 * 60), 21 * 60)
                for other in minutes.sorted() where abs(other - minute) < 20 {
                    minute = other + 20 <= 21 * 60 ? other + 20 : other - 20
                }
                minutes.append(minute)
                guard let date = calendar.date(bySettingHour: minute / 60, minute: minute % 60, second: 0, of: day),
                      date > now else { continue }
                result.append(Reminder(kind: kind, date: date, id: prefix + kind.rawValue + "." + key))
            }
            if result.count >= 60 { break }
        }
        return Array(result.sorted { $0.date < $1.date }.prefix(60))
    }
}
