import XCTest
@testable import Setline

final class NutritionTests: XCTestCase {
    func testLegacyMealKeepsItsValuesWhenEdited() throws {
        let old = #"{"name":"Rice bowl","calories":625,"protein":45,"carbs":76,"fat":16,"estimated":true}"#
        let meal = try JSONDecoder().decode(Meal.self, from: Data(old.utf8))
        let saved = try XCTUnwrap(MealFields(meal).value)
        XCTAssertEqual(saved, Meal(name: "Rice bowl", calories: 625, protein: 45, carbs: 76, fat: 16))
        let encoded = try JSONEncoder().encode(saved)
        XCTAssertFalse(String(decoding: encoded, as: UTF8.self).contains("estimated"))
    }

    func testUsualMealsRankDaysWithinTheSelectedMealAndReuseTheLatestPortion() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try XCTUnwrap(TimeZone(identifier: "Asia/Kolkata"))
        func date(_ day: Int, _ hour: Int) -> Date {
            calendar.date(from: DateComponents(year: 2026, month: 3, day: day, hour: hour))!
        }
        func food(_ name: String, _ day: Int, hour: Int = 12, kcal: Double = 200) -> Entry {
            Entry(.meal(Meal(name: name, calories: kcal, protein: 12, carbs: 10, fat: 4)),
                  at: date(day, hour))
        }
        let latest = food("Rice", 6, kcal: 425)
        let history = [latest, food(" rice ", 4), food("Rice", 5), food("Soup", 7), food("Soup", 8),
                       food("Tea", 8), food("Tea", 8), food("Tea", -21), food("Tea", 12),
                       food("Oats", 8, hour: 8), food("Oats", 9, hour: 9)]
        let lunch = date(10, 13)
        let picks = history.suggestedMeals(at: lunch, calendar: calendar)
        XCTAssertEqual(picks.map(\.name), ["Rice", "Soup"])
        XCTAssertEqual(picks.first, latest.meal)
        XCTAssertEqual(history.suggestedMeals(at: date(10, 9), calendar: calendar).map(\.name), ["Oats"])
        XCTAssertTrue(history.suggestedMeals(at: date(10, 2), calendar: calendar).isEmpty)
        let logged = history + [food("RICE", 10)]
        XCTAssertEqual(logged.suggestedMeals(at: lunch, calendar: calendar).map(\.name), ["Soup"])
    }

    func testExerciseHalvesAreIndependentAndCappedPerLocalDay() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try XCTUnwrap(TimeZone(identifier: "Asia/Kolkata"))
        let day = try XCTUnwrap(calendar.date(from: DateComponents(year: 2026, month: 12, day: 1)))
        let second = day.addingTimeInterval(86400), third = second.addingTimeInterval(86400)
        let workout = Training.presets[0]
        let entries = [Entry(.routine(workout), at: day.addingTimeInterval(-1)),
                       Entry(.face, at: day), Entry(.face, at: second.addingTimeInterval(-1)),
                       Entry(.workout(workout), at: second), Entry(.workout(workout), at: second.addingTimeInterval(1)),
                       Entry(.workout(workout), at: third), Entry(.face, at: third)]
        XCTAssertEqual(entries.workoutDays(calendar: calendar), [second, third])
        XCTAssertEqual(entries.faceDays(calendar: calendar), [day, third])
        XCTAssertTrue(entries.nutritionByDay(calendar: calendar).isEmpty)
    }

    func testWorkoutRingCountsOnlyFinishedSessionsOncePerLocalDay() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try XCTUnwrap(TimeZone(identifier: "Asia/Kolkata"))
        let midnight = try XCTUnwrap(calendar.date(from: DateComponents(year: 2026, month: 12, day: 1)))
        var plan = Training(name: "Push", exercises: [Exercise(name: "Push-up", sets: [LiftSet(kg: 0, reps: 10)])])
        plan.schedule(midnight)
        let scheduled = Entry(.routine(plan), at: midnight)
        XCTAssertTrue([scheduled].workoutDays(calendar: calendar).isEmpty)
        let logs = [-60, 0, 60].map { Entry(.workout(plan), at: midnight.addingTimeInterval($0)) }
        XCTAssertEqual(logs.workoutDays(calendar: calendar), [midnight.addingTimeInterval(-86400), midnight])
        XCTAssertTrue(logs.nutritionByDay(calendar: calendar).isEmpty)
    }

    func testDailyNutritionUsesLocalDatesAndLeavesMissingDaysEmpty() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try XCTUnwrap(TimeZone(identifier: "Asia/Kolkata"))
        let midnight = try XCTUnwrap(calendar.date(from: DateComponents(year: 2026, month: 1, day: 1)))
        let meal = Meal(name: "Snack", calories: 75, protein: 4, carbs: 8, fat: 3)
        let entries = [-1, 0, 60].map { Entry(.meal(meal), at: midnight.addingTimeInterval($0)) }
        let daily = (entries + [Entry(.weight(WeighIn(kg: 70)), at: midnight.addingTimeInterval(86400))])
            .nutritionByDay(calendar: calendar)
        XCTAssertEqual(daily.count, 2)
        XCTAssertEqual(daily[midnight]?.calories, 150)
        XCTAssertEqual(daily[midnight]?.protein, 8)
        XCTAssertEqual(daily[midnight.addingTimeInterval(-86400)]?.carbs, 8)
        XCTAssertNil(daily[midnight.addingTimeInterval(86400)])
    }

    func testMacroRingsCapProgressButKeepOveragesAndMissingGoalsSeparate() {
        let totals = Nutrition([Meal(name: "Lunch", calories: 500, protein: 40, carbs: 30, fat: 10)])
        let macros = totals.macros(toward: Goals(protein: 35, carbs: 60))
        XCTAssertEqual(macros.map(\.name), ["Protein", "Carbs", "Fat"])
        XCTAssertEqual(macros.map(\.fraction), [1, 0.5, 0])
        XCTAssertEqual(macros.map(\.over), [5, 0, 0])
        XCTAssertNil(macros[2].target)
    }
}
