import XCTest
@testable import Setline

final class ReminderTests: XCTestCase {
    private let zone = TimeZone(identifier: "America/New_York")!

    private func date(_ day: Int, _ hour: Int, _ minute: Int = 0) -> Date {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        return calendar.date(from: DateComponents(year: 2026, month: 3, day: day, hour: hour, minute: minute))!
    }

    private func meal(_ day: Int, _ hour: Int, _ minute: Int = 0) -> Entry {
        Entry(.meal(Meal(name: "Test", calories: 300, protein: 20, carbs: 30, fat: 10, estimated: false)),
              at: date(day, hour, minute))
    }

    private func routine(_ id: String = "push") -> Entry {
        Entry(.routine(Training(name: id, exercises: [], scheduledDays: ["2026-03-07", "2026-03-09"])), id: id)
    }

    private func schedule(_ entries: [Entry], _ kinds: Set<ReminderKind>, now: Date? = nil,
                          active: Date? = nil) -> [Reminder] {
        Reminder.schedule(entries: entries, enabled: kinds,
                          activeStart: active, now: now ?? date(7, 6), zone: zone)
    }

    func testOptInAndLocalDefaultsAcrossDaylightSaving() {
        XCTAssertTrue(schedule([routine()], []).isEmpty)
        let result = schedule([], [.face, .breakfast, .lunch, .dinner])
        XCTAssertEqual(result.prefix(5).map(\.date),
                       [date(7, 7, 30), date(7, 8, 30), date(7, 12, 30), date(7, 19), date(8, 7, 30)])
        XCTAssertEqual(result.count, 60)
        XCTAssertEqual(Set(result.map(\.id)).count, 60)
        XCTAssertEqual(result, schedule([], [.face, .breakfast, .lunch, .dinner]))
    }

    func testWakeEstimateCountsFirstActivityPerCompleteMorningInLocalTime() {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        let today = date(10, 0)
        let activity = [date(8, 10), date(8, 9, 10), date(7, 9), date(7, 2), date(5, 14),
                        date(3, 7), date(10, 8)]
        XCTAssertNil(Reminder.usualWakeMinute(movement: activity, today: today, calendar: calendar))
        let estimate = Reminder.usualWakeMinute(movement: activity + [date(4, 11, 45)],
                                                today: today, calendar: calendar)
        XCTAssertEqual(estimate, 9 * 60 + 10)
    }

    func testWakeEstimateOnlyDelaysFaceAndStillRespectsCompletionAndSpacing() {
        func reminders(_ wake: Int?, entries: [Entry] = []) -> [Reminder] {
            Reminder.schedule(entries: entries, enabled: [.face, .breakfast], activeStart: nil,
                              now: date(7, 6), zone: zone, wakeMinute: wake)
        }
        XCTAssertEqual(reminders(nil).first?.date, date(7, 7, 30))
        XCTAssertEqual(reminders(6 * 60).first?.date, date(7, 7, 30))
        let later = reminders(9 * 60)
        XCTAssertEqual(later.prefix(2).map(\.kind), [.breakfast, .face])
        XCTAssertEqual(later.prefix(2).map(\.date), [date(7, 8, 30), date(7, 9)])
        XCTAssertEqual(reminders(8 * 60 + 30).prefix(2).map(\.date), [date(7, 8, 30), date(7, 8, 50)])
        let done = reminders(9 * 60, entries: [Entry(.face, at: date(7, 5))])
        XCTAssertEqual(done.first(where: { $0.kind == .face })?.date, date(8, 9))
    }

    func testChangingTheEstimateDoesNotRepeatAnAlreadyOpenedAlert() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        let reminder = try XCTUnwrap(Reminder.schedule(entries: [], enabled: [.face], activeStart: nil,
                                                      now: date(7, 6), zone: zone, wakeMinute: 540).first)
        XCTAssertTrue(reminder.shouldQueue(now: date(7, 7), pending: [], delivered: [], calendar: calendar))
        XCTAssertFalse(reminder.shouldQueue(now: date(7, 8), pending: [], delivered: [], calendar: calendar))
        XCTAssertTrue(reminder.shouldQueue(now: date(7, 8), pending: [reminder.id], delivered: [], calendar: calendar))
        XCTAssertFalse(reminder.shouldQueue(now: date(7, 8), pending: [], delivered: [reminder.id], calendar: calendar))
    }

    func testMealsLearnSeparateDailyMediansAndIgnoreFutureAndOldLogs() {
        var entries = [meal(4, 13, 20), meal(4, 14), meal(4, 14, 30), meal(5, 13, 10), meal(5, 9)]
        XCTAssertEqual(schedule(entries, [.lunch]).first?.date, date(7, 12, 30))
        entries += [meal(6, 11), meal(8, 15), meal(-25, 15)]
        let result = schedule(entries.reversed(), [.breakfast, .lunch, .dinner])
        XCTAssertEqual(result.prefix(3).map(\.date), [date(7, 8, 30), date(7, 13, 10), date(7, 19)])
    }

    func testLoggingEditingAndMarkingDoneOnlyCancelTheMatchingReminder() {
        let kinds: Set<ReminderKind> = [.face, .breakfast, .lunch, .dinner]
        let result = schedule([meal(7, 5), Entry(.face, at: date(7, 5))], kinds)
        XCTAssertEqual(schedule([Entry(.face, at: date(6, 23))], kinds).first?.kind, .face)
        XCTAssertEqual(result.prefix(4).map(\.kind), [.lunch, .dinner, .face, .breakfast])
        XCTAssertEqual(schedule([meal(7, 11, 30)], kinds, now: date(7, 12)).first?.kind, .dinner)
        XCTAssertEqual(schedule([], kinds, now: date(7, 12)).first?.kind, .lunch)
        XCTAssertEqual(schedule([], kinds, now: date(7, 12, 30)).first?.kind, .dinner)
    }

    func testOnlyOutstandingPlannedDaysGetOneAlertEvenWithMultiplePlans() {
        let done = Entry(.workout(Training(name: "Push", exercises: [], routineID: "push")), at: date(7, 5))
        XCTAssertEqual(schedule([routine(), done], [.workout]).map(\.date), [date(9, 17, 30)])
        XCTAssertEqual(schedule([routine(), routine("pull"), done], [.workout]).map(\.date),
                       [date(7, 17, 30), date(9, 17, 30)])
        XCTAssertEqual(schedule([routine()], [.workout], active: date(7, 5)).map(\.date), [date(9, 17, 30)])
        XCTAssertTrue(schedule([done], [.workout]).isEmpty)
    }

    func testWorkoutLeadTimeSpacingAndQuietHours() {
        let history = [4, 5, 6].map { Entry(.workout(Training(name: "Pull", exercises: [])), at: date($0, 8)) }
        let result = schedule(history + [routine()], [.face, .workout])
        XCTAssertEqual(result.prefix(2).map(\.date), [date(7, 7, 30), date(7, 7, 50)])
        XCTAssertEqual(result.first?.kind, .workout)
        let meals = [4, 5, 6].flatMap { [meal($0, 5), meal($0, 22)] }
        XCTAssertEqual(schedule(meals, [.breakfast, .dinner]).prefix(2).map(\.date), [date(7, 7), date(7, 21)])
    }

    func testMorningEncouragementNeedsOptInAndRealProgressToday() throws {
        let goals = Entry(.goals(Goals(protein: 80)), at: date(-30, 8))
        let log = meal(8, 8)
        let now = date(8, 9)
        XCTAssertTrue(schedule([log, goals], [], now: now).isEmpty)
        XCTAssertTrue(schedule([log], [.rings], now: now).isEmpty)
        XCTAssertTrue(schedule([log, Entry(.goals(Goals(protein: 0)))], [.rings], now: now).isEmpty)
        XCTAssertTrue(schedule([log, Entry(.goals(Goals(protein: 81)))], [.rings], now: now).isEmpty)
        let entries = [goals, meal(7, 23), log, meal(8, 12)]
        let result = schedule(entries, [.rings], now: now)
        XCTAssertEqual(result.map(\.date), [date(8, 10, 30)])
        let prompt = try XCTUnwrap(result.first)
        XCTAssertTrue(prompt.body.contains("25%"))
        XCTAssertTrue(prompt.body.contains("protein"))
        XCTAssertTrue(schedule(entries, [.rings], now: date(8, 10, 30)).isEmpty)
        XCTAssertTrue(schedule(entries, [.rings], now: date(9, 7)).isEmpty)
    }

    func testNearGoalUsesUpdatedAmountAndCancelsOnCompletionOrRemoval() throws {
        let goals = Entry(.goals(Goals(protein: 100)))
        var entries = [goals, meal(7, 8), meal(7, 9), meal(7, 12), meal(7, 15)]
        let morning = try XCTUnwrap(schedule(entries, [.rings], now: date(7, 10)).first)
        let now = date(7, 18)
        let result = schedule(entries, [.rings], now: now)
        XCTAssertEqual(result.map(\.date), [date(7, 20, 30)])
        let evening = try XCTUnwrap(result.first)
        XCTAssertTrue(evening.title.contains("protein"))
        XCTAssertTrue(evening.body.contains("20 g"))
        XCTAssertTrue(evening.body.contains("protein bar"))
        XCTAssertNotEqual(morning.id, evening.id)
        XCTAssertTrue(evening.shouldQueue(now: now, pending: [], delivered: [morning.id]))
        XCTAssertFalse(evening.shouldQueue(now: now, pending: [], delivered: [evening.id]))
        XCTAssertEqual(result, schedule(entries.reversed(), [.rings], now: date(7, 20)))
        XCTAssertTrue(schedule(entries, [.rings], now: date(7, 20, 30)).isEmpty)
        XCTAssertTrue(schedule(Array(entries.dropLast()), [.rings], now: now).isEmpty)
        entries[0] = Entry(.goals(Goals(protein: 92)))
        let updated = try XCTUnwrap(schedule(entries, [.rings], now: now).first)
        XCTAssertEqual(updated.id, evening.id)
        XCTAssertTrue(updated.body.contains("12 g"))
        entries.append(meal(7, 17))
        XCTAssertTrue(schedule(entries, [.rings], now: now).isEmpty)
        entries[0] = goals
        XCTAssertTrue(schedule(entries, [.rings], now: now).isEmpty)
    }

    func testOnlyOneOpenRingGetsAnEveningSlotAndCalorieGoalTakesPriority() throws {
        func prompts(_ goals: Goals) -> [Reminder] {
            schedule([Entry(.goals(goals)), meal(7, 13)], [.rings], now: date(7, 15))
        }
        let result = prompts(Goals(protein: 25, carbs: 31, fat: 11))
        XCTAssertEqual(result.count, 1)
        XCTAssertTrue(try XCTUnwrap(result.first).title.contains("protein"))
        let carbs = try XCTUnwrap(prompts(Goals(protein: 20, carbs: 31, fat: 11)).first)
        XCTAssertTrue(carbs.title.contains("carb"))
        XCTAssertFalse(carbs.body.contains("protein"))
        XCTAssertTrue(try XCTUnwrap(prompts(Goals(fat: 10.2)).first).body.contains("Less than 1 g"))
        XCTAssertFalse(try XCTUnwrap(prompts(Goals(protein: 21)).first).body.contains("protein bar"))
        XCTAssertTrue(prompts(Goals(calories: 300, protein: 25)).isEmpty)
        XCTAssertTrue(prompts(Goals(calories: 250, protein: 25)).isEmpty)
    }

    func testRingCheckInYieldsToNearbyLearnedDinnerWithoutMovingToTomorrow() {
        let entries = [Entry(.goals(Goals(protein: 25))), meal(7, 13)]
        func prompts(dinnerMinute: Int) -> [Reminder] {
            let history = [4, 5, 6].map { meal($0, 20, dinnerMinute) }
            return schedule(entries + history, [.dinner, .rings], now: date(7, 16))
        }
        XCTAssertFalse(prompts(dinnerMinute: 11).contains { $0.kind == .rings })
        let spaced = prompts(dinnerMinute: 10)
        XCTAssertEqual(spaced.count, 60)
        XCTAssertEqual(spaced.prefix(2).map(\.date), [date(7, 20, 10), date(7, 20, 30)])
        XCTAssertEqual(spaced.filter { $0.kind == .rings }.count, 1)
    }
}
