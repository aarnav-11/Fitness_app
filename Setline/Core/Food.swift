import Foundation
import SQLite3

struct Food: Identifiable, Sendable {
    struct Portion: Decodable, Hashable, Sendable {
        let name: String?
        let size: Double
        var label: String { name ?? "serving" }
    }

    let id: String
    let name: String
    let unit: String
    let calories: Double
    let protein: Double
    let carbs: Double
    let fat: Double
    let portions: [Portion]

    func meal(quantity: Double, portion: Portion? = nil) -> Meal? {
        let amount = quantity * (portion?.size ?? 1)
        guard (0.01...100000).contains(amount) else { return nil }
        let scale = amount / 100
        return Meal(name: "\(name) · \(amount.number) \(unit)", calories: calories * scale,
                    protein: protein * scale, carbs: carbs * scale, fat: fat * scale)
    }

    static func search(_ query: String, limit: Int = 20) async throws -> [Food] {
        let words = query.prefix(120).split { !$0.isLetter && !$0.isNumber }
        guard !words.isEmpty else { return [] }
        // Each term is a literal prefix. FTS operators in a brand name aren't query syntax.
        let match = words.map { "\"\($0)\"*" }.joined(separator: " ")
        #if os(iOS)
        guard let url = Bundle.main.url(forResource: "Foods", withExtension: "db") else {
            throw CocoaError(.fileReadNoSuchFile)
        }
        #else
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appending(path: "../../Catalog/Foods.db")
        #endif
        var db: OpaquePointer?
        defer { sqlite3_close(db) }
        guard sqlite3_open_v2(url.path, &db, SQLITE_OPEN_READONLY, nil) == SQLITE_OK else {
            throw CocoaError(.fileReadUnknown)
        }
        let sql = """
            SELECT code, name, unit, calories, protein, carbs, fat, portions
            FROM foods WHERE foods MATCH ? ORDER BY rowid LIMIT ?
            """
        return try match.withCString { text in
            var statement: OpaquePointer?
            defer { sqlite3_finalize(statement) }
            guard sqlite3_prepare_v2(db, sql, -1, &statement, nil) == SQLITE_OK,
                  sqlite3_bind_text(statement, 1, text, -1, nil) == SQLITE_OK,
                  sqlite3_bind_int(statement, 2, Int32(limit)) == SQLITE_OK else {
                throw CocoaError(.fileReadCorruptFile)
            }
            func string(_ column: Int32) -> String { String(cString: sqlite3_column_text(statement, column)) }
            func number(_ column: Int32) -> Double { sqlite3_column_double(statement, column) }
            var foods: [Food] = []
            let decoder = JSONDecoder()
            while true {
                try Task.checkCancellation()
                switch sqlite3_step(statement) {
                case SQLITE_ROW:
                    let portions = try decoder.decode([Portion].self, from: Data(string(7).utf8))
                    foods.append(Food(id: string(0), name: string(1), unit: string(2), calories: number(3),
                                      protein: number(4), carbs: number(5), fat: number(6), portions: portions))
                case SQLITE_DONE: return foods
                default: throw CocoaError(.fileReadCorruptFile)
                }
            }
        }
    }
}
