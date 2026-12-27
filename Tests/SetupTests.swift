import XCTest
@testable import Setline

final class SetupTests: XCTestCase {
    func testEmptyWalkthroughRequiresNoPersonalInformation() {
        let draft = SetupDraft(unit: .kg, goals: Goals())
        XCTAssertTrue(draft.valid)
        XCTAssertEqual(draft.entries, [])
    }

    func testSetupPreservesExistingGoalsWithoutLoggingAnotherWeight() {
        let goals = Goals(weeklyWorkouts: 4, targetWeightKg: 77.35, calories: 2400, protein: 130, carbs: 290, fat: 75)
        var draft = SetupDraft(unit: .lb, goals: goals)
        XCTAssertTrue(draft.entries.isEmpty)
        draft.targets.protein = "140"
        XCTAssertEqual(draft.entries.count, 1)
        guard case .goals(let value) = draft.entries[0].content else { return XCTFail("Expected goals") }
        XCTAssertEqual(value.targetWeightKg, 77.35)
        XCTAssertEqual(value.calories, 2400)
        XCTAssertEqual(value.protein, 140)
    }

    func testUnitSwitchUpdatesCurrentAndTargetTogether() {
        var draft = SetupDraft(unit: .kg, goals: Goals())
        draft.current = "80"
        draft.targets.weight = "72"
        draft.changeUnit(.lb)
        XCTAssertEqual(draft.current.decimal ?? 0, 176.37, accuracy: 0.01)
        XCTAssertEqual(draft.targets.weight.decimal ?? 0, 158.73, accuracy: 0.01)
        draft.targets.workouts = "4"
        draft.targets.calories = "2400"
        draft.targets.protein = "130"
        draft.targets.carbs = "298"
        draft.targets.fat = "70"
        XCTAssertEqual(draft.entries.count, 2)
        XCTAssertEqual(draft.entries.compactMap(\.weight).first ?? 0, 80, accuracy: 0.005)
    }

    func testValidationRejectsBadTargetsAndMeals() {
        var draft = SetupDraft(unit: .kg, goals: Goals())
        draft.current = "0"
        XCTAssertFalse(draft.valid)
        draft.current = "82.5"
        for invalid in ["-10", " ", "0", "hello", "1e6", "100001"] {
            draft.targets.calories = invalid
            XCTAssertFalse(draft.valid)
        }
        var meal = MealFields()
        XCTAssertNil(meal.value)
        meal.name = "Toast"
        meal.calories = "93"
        XCTAssertEqual(meal.value?.fat, 0)
        meal.protein = "-2"
        XCTAssertNil(meal.value)
    }

    func testBackFromIncompleteNutritionAllowsReturningToIt() {
        var draft = SetupDraft(unit: .kg, goals: Goals())
        draft.targets.protein = "0"
        XCTAssertTrue(draft.trainingValid)
        XCTAssertFalse(draft.valid)
        draft.targets.workouts = "22"
        XCTAssertFalse(draft.trainingValid)
        draft.targets.protein = "140"
        XCTAssertFalse(draft.valid)
        draft.targets.workouts = "1"
        XCTAssertTrue(draft.valid)
    }
}
