import Foundation

enum Catalog {
    static func load<T: Decodable>(_ name: String) -> T? {
        #if os(iOS)
        guard let url = Bundle.main.url(forResource: name, withExtension: "json") else { return nil }
        #else
        let url = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
            .appending(path: "../../server/preview/" + name + ".json")
        #endif
        guard let data = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(T.self, from: data)
    }
}

struct MuscleAtlas: Decodable, Sendable {
    struct Part: Decodable, Sendable {
        let name: String
        let both: String?
        let front: String?
        let back: String?
    }
    struct Rule: Decodable, Sendable {
        let words: [String]
        let primary: [String]
        let support: [String]
    }

    let outline: String
    let parts: [Part]
    let rules: [Rule]
    static let shared: MuscleAtlas? = Catalog.load("muscles")

    func rule(for name: String) -> Rule? {
        let key = name.lowercased().split { !$0.isLetter && !$0.isNumber }.joined(separator: " ")
        return rules.first { rule in
            rule.words.contains { word in (" " + key).contains(" " + word) }
        }
    }
}

struct MuscleTargets: Equatable {
    let primary: [String]
    let support: [String]

    init(_ names: [String]) {
        let matches = names.compactMap { MuscleAtlas.shared?.rule(for: $0) }
        let main = matches.flatMap(\.primary).reduce(into: [String]()) { if !$0.contains($1) { $0.append($1) } }
        primary = main
        support = matches.flatMap(\.support).reduce(into: [String]()) {
            if !main.contains($1) && !$0.contains($1) { $0.append($1) }
        }
    }
}
