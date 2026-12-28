import XCTest
@testable import Setline

final class SetupTests: XCTestCase {
    @MainActor func testSuggestionsOnlyOpenAfterSuccessfulSetupWithoutScheduling() {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let store = AppStore(folder: folder)
        var draft = SetupDraft(unit: store.unit, goals: Goals())
        draft.targets.workouts = "0"
        XCTAssertFalse(store.setUp(draft))
        XCTAssertFalse(store.showSuggestions)
        draft.targets.workouts = "4"
        XCTAssertTrue(store.setUp(draft))
        XCTAssertTrue(store.showSuggestions)
        XCTAssertEqual(store.entries.map(\.content), [.goals(Goals(weeklyWorkouts: 4))])
        XCTAssertNil(store.active)
        XCTAssertFalse(AppStore(folder: folder).showSuggestions)
    }

    func testSuggestedWeeksAreCompleteAndRespectExactGoalAndRestDays() throws {
        for count in 2...6 {
            let split = try XCTUnwrap(TrainingSplit.suggested(weeklyWorkouts: count))
            XCTAssertTrue(split.complete)
            XCTAssertEqual(split.days.count, 7)
            XCTAssertEqual(split.days.filter { $0 == "Rest" }.count, 7 - count)
            XCTAssertEqual(split.plans(starting: Date()).flatMap { $0.scheduledDays ?? [] }.count, count)
        }
        for count in [nil, 1, 7, 21] { XCTAssertNil(TrainingSplit.suggested(weeklyWorkouts: count)) }
    }

    func testFaceFocusAndAutomaticSuggestionsUsePlayableExercises() throws {
        let library = try XCTUnwrap(FaceLibrary.shared)
        XCTAssertEqual(library.suggested(focus: "All", hour: 7)?.name, "Morning massage")
        XCTAssertEqual(library.suggested(focus: "All", hour: 12)?.name, "Jaw & cheeks")
        XCTAssertEqual(library.suggested(focus: "All", hour: 17)?.name, "Evening reset")
        XCTAssertEqual(library.suggested(focus: "Unknown", hour: 1)?.name, "Evening reset")
        XCTAssertEqual(library.suggested(focus: "Jaw", hour: 8)?.name, "Jaw & cheeks")
        for focus in library.areas.dropFirst() {
            let routine = try XCTUnwrap(library.suggested(focus: focus, hour: 9))
            XCTAssertTrue(routine.valid)
            XCTAssertTrue(routine.exercises.contains { $0.area == focus })
            XCTAssertEqual(routine, library.suggested(focus: focus, hour: 20))
        }
    }

    func testOutlineEstimateHandlesMirroringAndRejectsUnusableContours() {
        let outline = [CGPoint(x: 0, y: 10), CGPoint(x: 0, y: 5), CGPoint(x: 2, y: 1),
                       CGPoint(x: 5, y: 0), CGPoint(x: 8, y: 1), CGPoint(x: 10, y: 5), CGPoint(x: 10, y: 10)]
        XCTAssertEqual(JawOutline(outline)?.taperPercent, 20)
        XCTAssertEqual(JawOutline(outline)?.jaw, [CGPoint(x: 1, y: 3), CGPoint(x: 9, y: 3)])
        XCTAssertEqual(JawOutline(outline.reversed())?.taperPercent, 20)
        XCTAssertEqual(JawOutline(outline.map { CGPoint(x: 3 * $0.x + 20, y: $0.y / 3) })?.taperPercent, 20)
        XCTAssertNil(JawOutline([]))
        XCTAssertNil(JawOutline(Array(repeating: .zero, count: 9)))
        XCTAssertNil(JawOutline((0...8).map { CGPoint(x: $0, y: $0) }))
    }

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
