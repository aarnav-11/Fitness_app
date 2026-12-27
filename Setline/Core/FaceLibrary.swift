import Foundation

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
