import XCTest
@testable import Setline

final class AppStoreTests: XCTestCase {
    @MainActor func testCalendarPlansSurviveReopenAndStaySeparateFromCompletedWorkouts() throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let store = AppStore(folder: folder)
        let today = Calendar.current.startOfDay(for: Date())
        let tomorrow = try XCTUnwrap(Calendar.current.date(byAdding: .day, value: 1, to: today))
        var custom = Training.presets[1]
        custom.exercises[0].sets[0].kg = 35
        let saved = Entry(.routine(custom))
        let preset = Entry(.routine(Training.presets[2]))
        XCTAssertTrue(store.save(saved))
        XCTAssertTrue(store.schedule(saved, on: tomorrow))
        XCTAssertTrue(store.schedule(saved, on: today))
        XCTAssertTrue(store.schedule(saved, on: today))
        XCTAssertTrue(store.schedule(preset, on: today))
        XCTAssertTrue(store.entries.workouts.isEmpty)
        let reopened = AppStore(folder: folder)
        XCTAssertEqual(reopened.entries.routines.count, 2)
        XCTAssertEqual(reopened.journal.entry(saved.id)?.routine?.scheduledDays, [today.dayKey(), tomorrow.dayKey()])
        XCTAssertEqual(reopened.journal.planned(on: today).count, 2)
        XCTAssertEqual(reopened.entries.pendingWorkoutDays, [today.dayKey(), tomorrow.dayKey()])
        reopened.start(custom, routineID: saved.id)
        reopened.active?.exercises[0].sets[0].done = true
        reopened.finish()
        XCTAssertEqual(reopened.journal.planned(on: today).map(\.id), [preset.id])
        XCTAssertTrue(reopened.entries.pendingWorkoutDays.contains(today.dayKey()))
        reopened.unschedule(preset, day: today.dayKey())
        let final = AppStore(folder: folder)
        XCTAssertTrue(final.journal.planned(on: today).isEmpty)
        XCTAssertEqual(final.entries.pendingWorkoutDays, [tomorrow.dayKey()])
        XCTAssertEqual(final.journal.planned(on: tomorrow).first?.routine?.exercises, custom.exercises)
        XCTAssertEqual(final.entries.workouts.count, 1)
        XCTAssertEqual(final.entries.routines.count, 2)
    }

    @MainActor func testFaceRoutinesResumeAndLogOnlyCheckedMoves() throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let library = try XCTUnwrap(FaceLibrary.shared)
        XCTAssertTrue(library.routines.allSatisfy { $0.valid && Set($0.exercises.map(\.area)).count > 1 })
        let routine = FaceRoutine(name: "My mix", moves: ["Brow fan", "Ear circles"])
        XCTAssertFalse(FaceRoutine(name: "", moves: routine.moves).valid)
        XCTAssertFalse(FaceRoutine(name: "Empty").valid)
        XCTAssertFalse(FaceRoutine(name: "Unknown", moves: ["Missing"]).valid)
        let store = AppStore(folder: folder)
        XCTAssertTrue(store.save(Entry(.faceRoutine(routine))))
        store.startFace(routine)
        let first = try XCTUnwrap(store.active?.exercises.first?.sets.first)
        let now = Date()
        store.active?.toggleTimer(for: first, at: now)
        let reopened = AppStore(folder: folder)
        XCTAssertEqual(reopened.active?.remaining(at: now), 36)
        XCTAssertEqual(reopened.active?.isFace, true)
        reopened.finish()
        XCTAssertNotNil(reopened.active)
        reopened.active?.exercises[1].sets[0].done = true
        reopened.finish()
        let final = AppStore(folder: folder)
        XCTAssertNil(final.active)
        XCTAssertEqual(final.entries.compactMap(\.faceRoutine), [routine])
        XCTAssertEqual(final.entries.compactMap(\.faceWorkout), [FaceRoutine(name: "My mix", moves: ["Ear circles"])])
        XCTAssertEqual(final.entries.faceDays().count, 1)
        XCTAssertTrue(final.entries.workouts.isEmpty && final.entries.routines.isEmpty)
        final.start(Training.presets[0])
        let id = final.active?.id
        final.startFace(routine)
        XCTAssertEqual(final.active?.id, id)
    }

    @MainActor func testFaceCompletionPersistsAndUndoLeavesWorkoutsAlone() throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let first = AppStore(folder: folder)
        let day = Calendar.current.startOfDay(for: Date())
        let yesterday = try XCTUnwrap(Calendar.current.date(byAdding: .day, value: -1, to: day))
        first.setFaceCompleted(true, on: yesterday)
        first.setFaceCompleted(true, on: day)
        first.setFaceCompleted(true, on: day)
        XCTAssertEqual(first.entries.count, 2)
        XCTAssertTrue(first.entries.workouts.isEmpty)
        XCTAssertTrue(first.save(Entry(.workout(Training.presets[0]), at: day)))
        let reopened = AppStore(folder: folder)
        XCTAssertEqual(reopened.entries.faceDays(), [yesterday, day])
        reopened.setFaceCompleted(false, on: day)
        let final = AppStore(folder: folder)
        XCTAssertEqual(final.entries.faceDays(), [yesterday])
        XCTAssertEqual(final.entries.workoutDays(), [day])
        XCTAssertEqual(final.journal.request.changes.filter { $0.content == .deleted }.count, 1)
    }

    @MainActor func testAccountSurvivesRelaunchBeforeServerSetup() throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let first = AppStore(folder: folder)
        XCTAssertFalse(first.saveAccount("incomplete"))
        XCTAssertTrue(first.saveAccount("Lifter@example.org"))
        let reopened = AppStore(folder: folder)
        XCTAssertEqual(reopened.journal.accountEmail, "lifter@example.org")
        XCTAssertNil(reopened.journal.registeredEmail)
        XCTAssertTrue(reopened.entries.isEmpty)
        XCTAssertTrue(reopened.saveAccount("corrected@example.org"))
        XCTAssertEqual(AppStore(folder: folder).journal.accountEmail, "corrected@example.org")
    }

    @MainActor func testRolloverFollowsTodayAndKeepsSelectedHistory() async throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let store = AppStore(folder: folder)
        let tomorrow = try XCTUnwrap(Calendar.current.date(byAdding: .day, value: 1, to: store.today))
        store.refreshDay(at: tomorrow)
        XCTAssertTrue(Calendar.current.isDate(store.mealDate, inSameDayAs: tomorrow))
        XCTAssertTrue(Calendar.current.isDate(store.historyDate, inSameDayAs: tomorrow))
        let history = Date()
        store.historyDate = history
        let next = try XCTUnwrap(Calendar.current.date(byAdding: .day, value: 1, to: tomorrow))
        store.refreshDay(at: next)
        XCTAssertEqual(store.historyDate, history)
        XCTAssertTrue(Calendar.current.isDate(store.mealDate, inSameDayAs: next))
    }

    @MainActor func testResumeAndFinishPreserveOnlyRecordedSets() async throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let first = AppStore(folder: folder)
        XCTAssertNil(first.active)
        var routine = Training.presets[0]
        routine.schedule(Date())
        let scheduled = Entry(.routine(routine))
        XCTAssertTrue(first.save(scheduled))
        first.start(routine, routineID: scheduled.id)
        first.active?.exercises[0].sets[0].load = "45"
        first.active?.exercises[0].sets[0].done = true
        first.active?.rest(75)
        first.showWorkout = false
        first.start(Training.presets[1])
        XCTAssertEqual(first.active?.name, routine.name)
        let reopen = AppStore(folder: folder)
        XCTAssertEqual(reopen.active?.doneCount, 1)
        XCTAssertGreaterThan(reopen.active?.remaining(at: Date()) ?? 0, 70)
        XCTAssertEqual(reopen.journal.planned(on: Date()).count, 1)
        reopen.finish()
        reopen.finish()
        let result = AppStore(folder: folder)
        XCTAssertNil(result.active)
        XCTAssertEqual(result.entries.workouts.count, 1)
        XCTAssertEqual(result.entries.workouts.first?.workout?.setCount, 1)
        XCTAssertTrue(result.journal.planned(on: Date()).isEmpty)
        result.remove(try XCTUnwrap(result.entries.workouts.first))
        XCTAssertEqual(AppStore(folder: folder).journal.planned(on: Date()).count, 1)
    }

    @MainActor func testUnreadableJournalIsNotOverwritten() async throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let url = folder.appending(path: "journal.json")
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let corrupt = Data("unfinished data".utf8)
        try corrupt.write(to: url)
        let store = AppStore(folder: folder)
        XCTAssertTrue(store.loadFailed)
        XCTAssertFalse(store.save(Entry(.weight(WeighIn(kg: 75)))))
        XCTAssertEqual(try Data(contentsOf: url), corrupt)
    }

    @MainActor func testInvalidBackdateCannotBlockTheSyncQueue() async {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let store = AppStore(folder: folder)
        let entry = Entry(.weight(WeighIn(kg: 78)))
        XCTAssertTrue(store.save(entry))
        var invalid = entry
        invalid.at = Date(timeIntervalSince1970: -1)
        XCTAssertFalse(store.save(invalid, replacing: entry))
        XCTAssertEqual(store.journal.request.changes, [entry])
    }
}
