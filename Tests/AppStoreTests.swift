import XCTest
@testable import Setline

final class AppStoreTests: XCTestCase {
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
