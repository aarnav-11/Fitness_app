import XCTest
@testable import Setline

final class StorageTests: XCTestCase {
    func testRestAndSessionSurviveRelaunchAndFinishingIsDurable() throws {
        let directory = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: directory) }
        let disk = Storage(folder: directory)
        var (journal, draft) = try disk.load()
        XCTAssertNil(draft)
        let start = Date(timeIntervalSince1970: 1_790_000_000)
        var workout = WorkoutDraft(plan: Training.presets[0], unit: .kg, start: start)
        workout.exercises[0].sets[0].done = true
        workout.rest(90, at: start)
        try disk.saveWorkout(workout)
        let restored = try XCTUnwrap(disk.load().1)
        XCTAssertEqual(restored, workout)
        XCTAssertEqual(restored.remaining(at: start.addingTimeInterval(18.5)), 72)
        XCTAssertEqual(restored.remaining(at: start.addingTimeInterval(130)), 0)
        let finished = try XCTUnwrap(restored.completed(at: start.addingTimeInterval(300)))
        journal.save(Entry(.workout(finished), at: start, id: workout.id.uuidString.lowercased()))
        try disk.save(journal)
        let (reloaded, previous) = try disk.load()
        XCTAssertNil(previous)
        XCTAssertEqual(reloaded.entries.first?.workout?.setCount, 1)
        try disk.saveWorkout(nil)
        XCTAssertNil(try disk.load().1)
    }

    func testStatisticsSeparatePresetsAndCompletedLifts() {
        let now = Date()
        let dayAgo = Calendar.current.date(byAdding: .day, value: -1, to: now)!
        let old = Calendar.current.date(byAdding: .day, value: -7, to: now)!
        let exercise = Exercise(name: "Row", sets: [LiftSet(kg: 50, reps: 8), LiftSet(kg: 50, reps: 10)])
        let training = Training(name: "Pull", exercises: [exercise])
        let entries = [Entry(.routine(training.asRoutine), at: now), Entry(.workout(training), at: dayAgo),
                       Entry(.workout(training), at: old)]
        XCTAssertEqual(entries.lastDays(7, through: now).volume, 900)
        XCTAssertEqual(entries.on(now).workouts.count, 0)
        XCTAssertEqual(entries.bestLifts.first?.set.reps, 10)
        XCTAssertEqual(entries.previousSets(for: "row "), exercise.sets)
    }
}
