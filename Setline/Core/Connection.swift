import Foundation

struct Connection: Codable, Equatable {
    var url: URL
    var key: String

    var mcpURL: URL { url.appending(path: "mcp") }

    var codexCommand: String {
        let endpoint = mcpURL.absoluteString.replacingOccurrences(of: "'", with: "'\\''")
        return "codex mcp add setline --url '\(endpoint)'"
    }

    var claudeInstallURL: URL? {
        guard url.scheme == "https", let host = url.host?.lowercased(),
              !["localhost", "127.0.0.1", "[::1]"].contains(host), !host.hasSuffix(".local"),
              let endpoint = mcpURL.absoluteString.addingPercentEncoding(withAllowedCharacters: .alphanumerics)
        else { return nil }
        return URL(string: "https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Setline&connectorUrl=" + endpoint)
    }

    static func origin(_ text: String) -> URL? {
        guard var parts = URLComponents(string: text.trimmed),
              let host = parts.host, !host.isEmpty,
              parts.user == nil, parts.password == nil, parts.query == nil, parts.fragment == nil,
              ["", "/", "/mcp", "/mcp/"].contains(parts.path),
              parts.scheme == "https" || (parts.scheme == "http" && ["localhost", "127.0.0.1"].contains(host))
        else { return nil }
        parts.path = ""
        return parts.url
    }

    func sync(_ payload: SyncRequest) async throws -> SyncResponse {
        var request = URLRequest(url: url.appending(path: "v1/sync"), timeoutInterval: 15)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("Bearer " + key, forHTTPHeaderField: "Authorization")
        request.httpBody = try JSONEncoder().encode(payload)
        let (data, response) = try await Self.session.data(for: request)
        switch (response as? HTTPURLResponse)?.statusCode {
        case 200: return try JSONDecoder().decode(SyncResponse.self, from: data)
        case 401: throw SyncFailure.invalidKey
        case 409:
            let error = try? JSONDecoder().decode([String: String].self, from: data)
            if error?["code"] == "account_mismatch" { throw SyncFailure.accountMismatch }
            throw SyncFailure.differentJournal
        case 400: throw SyncFailure.invalidEntry
        default: throw SyncFailure.unavailable
        }
    }

    private static let session = URLSession(configuration: .ephemeral, delegate: NoRedirects(), delegateQueue: nil)
}

private final class NoRedirects: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

enum SyncFailure: LocalizedError {
    case invalidKey, differentJournal, accountMismatch, invalidEntry, unavailable

    var errorDescription: String? {
        switch self {
        case .invalidKey: return "Check your app key. The server rejected it."
        case .differentJournal: return "The server has a different journal. Reconnect to your original server."
        case .accountMismatch: return "This journal uses another email. Check Account and your server address."
        case .invalidEntry: return "The server couldn’t save an entry. Your changes are still on this device."
        case .unavailable: return "Couldn’t reach Setline. Check the server address and try again."
        }
    }
}
