import XCTest
@testable import Setline

final class JournalTests: XCTestCase {
    private let server = UUID().uuidString
    private let meal = Entry(.meal(Meal(name: "Oats", calories: 350, protein: 20, carbs: 49, fat: 9, estimated: true)))

    func testAccountStaysSeparateFromFitnessEntriesAndLinksOnce() throws {
        var journal = Journal()
        journal.save(meal)
        for invalid in ["", "alice", "alice@local", "a..b@example.org", "a@ example.org",
                        String(repeating: "a", count: 250) + "@example.org"] {
            XCTAssertFalse(journal.setAccountEmail(invalid))
        }
        XCTAssertNil(journal.accountEmail)
        XCTAssertTrue(journal.setAccountEmail("typo@example.com"))
        XCTAssertTrue(journal.setAccountEmail("  User+Gym@Example.COM  "))
        let sent = journal.request
        XCTAssertEqual(sent.accountEmail, "user+gym@example.com")
        XCTAssertEqual(sent.changes, [meal])
        let response = SyncResponse(databaseID: server, cursor: 1, changes: [meal], conflicts: [], accountEmail: sent.accountEmail)
        journal.merge(response, sent: sent)
        let saved = try JSONEncoder().encode(journal)
        var reopened = try JSONDecoder().decode(Journal.self, from: saved)
        XCTAssertFalse(reopened.setAccountEmail("other@example.org"))
        XCTAssertEqual(reopened.registeredEmail, sent.accountEmail)
        XCTAssertEqual(reopened.entries, [meal])
        var newDevice = Journal()
        newDevice.merge(response, sent: newDevice.request)
        XCTAssertEqual(newDevice.accountEmail, sent.accountEmail)
    }

    func testInFlightEditSurvivesServerAcknowledgement() {
        var journal = Journal()
        journal.save(meal)
        let sending = journal.request
        var edited = meal
        edited.at.addTimeInterval(60)
        journal.save(edited)
        journal.merge(SyncResponse(databaseID: server, cursor: 1, changes: [meal], conflicts: []), sent: sending)
        XCTAssertEqual(journal.entries, [edited])
        XCTAssertEqual(journal.request.changes, [edited])
        let ack = SyncResponse(databaseID: server, cursor: 2, changes: [edited], conflicts: [])
        journal.merge(ack, sent: journal.request)
        XCTAssertTrue(journal.request.changes.isEmpty)
        XCTAssertEqual(journal.request.cursor, 2)
        XCTAssertEqual(journal.request.databaseID, server)
    }

    func testNoOpAndServerNormalizationsAreAcknowledged() {
        var journal = Journal()
        journal.save(meal)
        journal.merge(SyncResponse(databaseID: server, cursor: 3, changes: [], conflicts: []), sent: journal.request)
        XCTAssertTrue(journal.request.changes.isEmpty)
        var normalized = meal
        normalized.at = Date(timeIntervalSince1970: meal.at.timeIntervalSince1970.rounded())
        journal.save(meal)
        journal.merge(SyncResponse(databaseID: server, cursor: 4, changes: [normalized], conflicts: []), sent: journal.request)
        XCTAssertTrue(journal.request.changes.isEmpty)
        XCTAssertEqual(journal.entries, [normalized])
    }

    func testSimultaneousChangesRequireAnExplicitChoice() {
        var journal = Journal()
        journal.save(meal)
        let remote = Entry(.deleted, id: meal.id)
        journal.merge(SyncResponse(databaseID: server, cursor: 3, changes: [remote], conflicts: [meal.id]), sent: journal.request)
        XCTAssertEqual(journal.conflicts[meal.id], remote)
        XCTAssertEqual(journal.entries, [meal])
        XCTAssertTrue(journal.request.changes.isEmpty)
        var localWins = journal
        localWins.resolve(meal.id, useLocal: true)
        XCTAssertEqual(localWins.request.changes, [meal])
        journal.resolve(meal.id, useLocal: false)
        XCTAssertTrue(journal.entries.isEmpty)
        XCTAssertTrue(journal.conflicts.isEmpty)
        XCTAssertTrue(journal.request.changes.isEmpty)
    }

    func testDownloadDuringAnOpenGoalEditorDoesNotOverwriteEitherVersion() {
        var journal = Journal()
        let empty = Entry(.goals(Goals()))
        let assistant = Entry(.goals(Goals(calories: 2250)))
        let phone = Entry(.goals(Goals(calories: 2500)))
        journal.merge(SyncResponse(databaseID: server, cursor: 1, changes: [assistant], conflicts: []),
                      sent: journal.request)
        journal.save(phone, replacing: empty)
        XCTAssertEqual(journal.goals.calories, 2500)
        XCTAssertEqual(journal.conflicts["goals"], assistant)
        XCTAssertTrue(journal.request.changes.isEmpty)
        journal.resolve("goals", useLocal: false)
        XCTAssertEqual(journal.goals.calories, 2250)
        journal.save(phone, replacing: Entry(.goals(journal.goals)))
        XCTAssertTrue(journal.conflicts.isEmpty)
        XCTAssertEqual(journal.request.changes, [phone])
    }

    func testStaleFormCannotRecreateAnEntryDeletedDuringAnEdit() {
        var journal = Journal()
        let deleted = Entry(.deleted, id: meal.id)
        journal.merge(SyncResponse(databaseID: server, cursor: 1, changes: [meal], conflicts: []), sent: journal.request)
        journal.merge(SyncResponse(databaseID: server, cursor: 2, changes: [deleted], conflicts: []), sent: journal.request)
        var edit = meal
        edit.at.addTimeInterval(300)
        journal.save(edit, replacing: meal)
        XCTAssertEqual(journal.conflicts[meal.id]?.content, .deleted)
        XCTAssertTrue(journal.request.changes.isEmpty)
        journal.resolve(meal.id, useLocal: false)
        XCTAssertTrue(journal.entries.isEmpty)
    }

    func testOfflineDeletionAndDiskRoundTrip() throws {
        var journal = Journal()
        journal.save(meal)
        journal.remove(meal)
        XCTAssertTrue(journal.entries.isEmpty)
        let data = try JSONEncoder().encode(journal)
        let restored = try JSONDecoder().decode(Journal.self, from: data)
        XCTAssertEqual(restored.request.changes.first?.content, .deleted)
        XCTAssertEqual(restored.request.changes.first?.id, meal.id)
    }

    func testDayKeysAndPlansRespectLocalCalendar() throws {
        let instant = try XCTUnwrap(ISO8601DateFormatter().date(from: "2026-12-26T19:01:00Z"))
        XCTAssertEqual(instant.dayKey(in: try XCTUnwrap(TimeZone(identifier: "Asia/Kolkata"))), "2026-12-27")
        XCTAssertEqual(instant.dayKey(in: try XCTUnwrap(TimeZone(identifier: "UTC"))), "2026-12-26")
        var plan = Training(name: "Pull", exercises: [])
        plan.schedule(instant)
        plan.schedule(instant)
        let routine = Entry(.routine(plan))
        var journal = Journal()
        journal.save(routine)
        XCTAssertEqual(plan.scheduledDays?.count, 1)
        XCTAssertEqual(journal.planned(on: instant), [routine])
        journal.save(Entry(.workout(Training(name: "Pull", exercises: [], routineID: routine.id)), at: instant))
        XCTAssertTrue(journal.planned(on: instant).isEmpty)
    }

    func testAssistantLinksUseOnlyTheServerEndpoint() throws {
        let server = try XCTUnwrap(Connection.origin("https://gym.example.com:8443/mcp/"))
        let connection = Connection(url: server, key: "private-app-key")
        let endpoint = "https://gym.example.com:8443/mcp"
        XCTAssertEqual(connection.codexCommand, "codex mcp add setline --url '\(endpoint)'")
        let link = try XCTUnwrap(connection.claudeInstallURL)
        XCTAssertEqual(link.host, "claude.ai")
        XCTAssertEqual(link.path, "/customize/connectors")
        let fields = URLComponents(url: link, resolvingAgainstBaseURL: false)?.queryItems
        XCTAssertEqual(fields, [
            URLQueryItem(name: "modal", value: "add-custom-connector"),
            URLQueryItem(name: "connectorName", value: "Setline"),
            URLQueryItem(name: "connectorUrl", value: endpoint)
        ])
        for address in ["http://127.0.0.1:8787", "https://localhost:8787", "https://gym.local"] {
            let local = Connection(url: try XCTUnwrap(Connection.origin(address)), key: "private")
            XCTAssertNil(local.claudeInstallURL)
        }
    }

    func testOnlySecureOriginsAndLoopbackAcceptCredentials() {
        for value in ["http://192.0.2.55", "https://name:key@example.com", "https://example.com/other", "file:///tmp/a", "https://example.org/?key=123"] {
            XCTAssertNil(Connection.origin(value))
        }
        XCTAssertNotNil(Connection.origin("http://127.0.0.1:8787"))
        XCTAssertEqual(Connection.origin("https://gym.example.com/mcp")?.host, "gym.example.com")
        XCTAssertEqual(Connection.origin(" https://gym.example.com/mcp/ ")?.absoluteString, "https://gym.example.com")
        XCTAssertNil(Connection.origin("https://gym.example.com/mcp/?key=123"))
    }
}
