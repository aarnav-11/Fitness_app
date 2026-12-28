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

    func suggested(focus: String, hour: Int) -> FaceRoutine? {
        if focus == "Jaw", let jaw = routines.first(where: { $0.name == "Jaw & cheeks" }) { return jaw }
        let moves = exercises.filter { $0.area == focus }.prefix(3).map(\.name)
        if !moves.isEmpty { return FaceRoutine(name: focus + " focus", moves: moves) }
        let name: String
        switch hour {
        case 5..<12: name = "Morning massage"
        case 12..<17: name = "Jaw & cheeks"
        default: name = "Evening reset"
        }
        return routines.first { $0.name == name }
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

struct JawOutline: Sendable {
    let points: [CGPoint]
    let jaw: [CGPoint]
    let taperPercent: Int

    // Vision traces one cheek to the other with the chin at the lowest y.
    // Compare widths within this image, sampling the lower jaw 30% up from the chin.
    init?(_ points: [CGPoint]) {
        let xs = points.map(\.x), ys = points.map(\.y)
        guard points.count >= 7, points.allSatisfy({ $0.x.isFinite && $0.y.isFinite }),
              let left = xs.min(), let right = xs.max(), right > left,
              let chin = ys.min(), let top = ys.max(), top > chin else { return nil }
        let level = chin + 0.3 * (top - chin)
        var edges: [CGFloat] = []
        for (a, b) in zip(points, points.dropFirst()) where (a.y > level) != (b.y > level) {
            edges.append(a.x + (b.x - a.x) * (level - a.y) / (b.y - a.y))
        }
        guard edges.count == 2, edges[1] != edges[0] else { return nil }
        let ratio = abs(edges[1] - edges[0]) / (right - left)
        self.points = points
        jaw = edges.map { CGPoint(x: $0, y: level) }
        taperPercent = Int(((1 - ratio) * 20).rounded()) * 5
    }
}
