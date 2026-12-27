import XCTest
@testable import Setline

final class WorkoutSuggestionTests: XCTestCase {
    private var calendar: Calendar {
        var result = Calendar(identifier: .gregorian)
        result.timeZone = TimeZone(identifier: "America/New_York")!
        return result
    }

    private func date(_ day: Int, _ hour: Int = 18, _ minute: Int = 0) -> Date {
        calendar.date(from: DateComponents(year: 2026, month: 3, day: day, hour: hour, minute: minute))!
    }

    private func session(_ name: String, _ day: Int, hour: Int = 18, id: String? = nil) -> Entry {
        var plan = Training.presets[0]
        plan.name = name
        plan.routineID = id
        return Entry(.workout(plan), at: date(day, hour))
    }

    private func suggest(_ entries: [Entry], _ now: Date, plans: [Entry] = []) -> Entry? {
        entries.suggestedWorkout(at: now, planned: plans, calendar: calendar)
    }

    func testPushPullAlternatesAroundUsualLocalTimeAcrossClockChange() {
        let history = [session("Push", 5), session("Pull", 6), session(" push ", 7), session("Pull", 8)]
        XCTAssertNil(suggest(history, date(9, 16, 29)))
        XCTAssertEqual(suggest(history, date(9, 16, 30)), history[2])
        XCTAssertEqual(suggest(history.reversed(), date(9, 19, 30)), history[2])
        XCTAssertNil(suggest(history, date(9, 19, 31)))
        let trained = history + [session("Push", 9)]
        XCTAssertNil(suggest(trained, date(9, 19)))
        XCTAssertEqual(suggest(trained, date(10)), history[3])
    }

    func testThreeDaySplitWaitsForRestAndUsesLatestSavedVersion() {
        let saved = Entry(.routine(Training.presets[1]), id: "a")
        let history = [session("Upper", 1, id: "a"), session("Pull", 2), session("Legs", 3),
                       session("Push", 5, id: "a"), session("Pull", 6), session("Legs", 7)]
        XCTAssertNil(suggest(history, date(8)))
        XCTAssertEqual(suggest(history + [saved], date(9)), saved)
        XCTAssertEqual(suggest(history, date(9)), history[3])
    }

    func testExplicitPlansWinAndMultiplePlansRemainAChoice() {
        let history = [session("Push", 5), session("Pull", 6), session("Push", 7), session("Pull", 8)]
        let one = Entry(.routine(Training.presets[0]))
        let two = Entry(.routine(Training.presets[1]))
        XCTAssertEqual(suggest(history, date(9), plans: [one]), one)
        XCTAssertEqual(suggest([], date(9, 7), plans: [one]), one)
        XCTAssertNil(suggest(history, date(9), plans: [one, two]))
    }

    func testSparseStaleOrInconsistentHistoryDoesNotSuggest() {
        let history = [session("Push", 5), session("Pull", 6), session("Push", 7)]
        XCTAssertNil(suggest(history, date(8)))
        XCTAssertNil(suggest(history + [session("Pull", 7, hour: 20)], date(8)))
        XCTAssertNil(suggest(history + [session("Legs", 8)], date(9)))
        XCTAssertNil(suggest(history + [session("Pull", 8)], date(16)))
        XCTAssertNil(suggest(history + [session("Pull", 10)], date(9)))
        XCTAssertNil(suggest([session("Push", 5, hour: 6), session("Pull", 6),
                              session("Push", 7, hour: 6), session("Pull", 8)], date(9, 12)))
    }
}
