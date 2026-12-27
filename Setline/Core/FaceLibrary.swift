import Foundation

struct FaceRoutine: Codable, Equatable, Sendable {
    var name = ""
    var moves: [String] = []

    var valid: Bool {
        name.nonempty != nil && name.trimmed.utf16.count <= 120 && (1...50).contains(moves.count)
            && Set(moves).count == moves.count && exercises.count == moves.count
    }

    var exercises: [FaceLibrary.Move] {
        moves.compactMap { name in FaceLibrary.shared?.exercises.first { $0.name == name } }
    }

    var seconds: Int { exercises.reduce(0) { $0 + $1.duration } }
}

struct FaceLibrary: Decodable, Sendable {
    struct Move: Decodable, Identifiable, Sendable {
        let area: String
        let name: String
        let keywords: String?
        let cue: String
        let highlight: String
        let youtube: YouTubeSegment

        var id: String { name }
        var duration: Int { youtube.end - youtube.start }
    }

    static let shared: FaceLibrary? = Catalog.load("face")
    let instructor: String
    let safety: String
    let outline: String
    let featured: Move
    let routines: [FaceRoutine]
    let exercises: [Move]

    var areas: [String] {
        exercises.reduce(into: ["All"]) { if !$0.contains($1.area) { $0.append($1.area) } }
    }

    func results(area: String, query: String) -> [Move] {
        let words = query.lowercased().split { $0.isWhitespace || $0 == "-" }
        return exercises.filter { move in
            guard area == "All" || move.area == area else { return false }
            let text = "\(move.area) \(move.name) \(move.cue) \(move.keywords ?? "")".lowercased()
            return words.allSatisfy { text.contains($0) }
        }
    }
}
