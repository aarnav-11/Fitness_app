import SwiftUI
import WebKit

struct FormGuideButton: View {
    let name: String
    @State private var showing = false
    @State private var video: URL?
    @Environment(\.openURL) private var openURL

    var body: some View {
        if !name.trimmed.isEmpty {
            Button { showing = true } label: {
                Label("Form", systemImage: "figure.strengthtraining.traditional")
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(Color.lime).fixedSize()
                    .frame(minHeight: 44)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Form guide for " + name)
            .sheet(isPresented: $showing) {
                VStack(spacing: 0) {
                    HStack {
                        Text("Form guide").font(.headline)
                        Spacer()
                        Button { showing = false } label: { RoundIcon(system: "xmark") }
                            .buttonStyle(.plain).accessibilityLabel("Close form guide")
                    }.padding(.horizontal, 18).padding(.vertical, 10)
                    ZStack {
                        FormPlayer(name: name) { url in
                            if url.host == "www.youtube-nocookie.com" {
                                video = url
                            } else {
                                openURL(url)
                            }
                        }
                        .accessibilityHidden(video != nil)
                        if let video {
                            VStack(spacing: 12) {
                                YouTubePlayer(url: video)
                                Button("Back to form guide") { self.video = nil }
                                    .foregroundStyle(Color.lime).frame(minHeight: 44)
                            }
                            .background(Color.black)
                        }
                    }
                }
                .background(Color(red: 0.082, green: 0.082, blue: 0.106))
                .presentationDragIndicator(.visible)
                .onDisappear { video = nil }
            }
        }
    }
}

@MainActor private struct FormPlayer {
    let name: String
    let open: (URL) -> Void

    final class Coordinator: NSObject, WKNavigationDelegate {
        let open: (URL) -> Void

        init(open: @escaping (URL) -> Void) { self.open = open }

        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
            guard let url = action.request.url else { return .cancel }
            if url.isFileURL { return .allow }
            if action.navigationType == .linkActivated, url.scheme == "https",
               ["www.youtube-nocookie.com", "www.youtube.com", "ymove.app"].contains(url.host ?? "") {
                open(url)
            }
            return .cancel
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator(open: open) }

    func player(_ coordinator: Coordinator) -> WKWebView {
        let config = WKWebViewConfiguration()
        #if os(iOS)
        let file = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "form")!
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = .audio
        #else
        let file = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
            .appending(path: "../../server/preview/form/index.html")
        #endif
        // The file player cannot fetch JSON outside its own resource folder.
        let catalog = file.deletingLastPathComponent().deletingLastPathComponent().appending(path: "creators.json")
        if let json = try? String(contentsOf: catalog, encoding: .utf8) {
            config.userContentController.addUserScript(WKUserScript(source: "window.formSessions = " + json,
                injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = coordinator
        #if os(iOS)
        view.isOpaque = false
        #endif
        var page = URLComponents(url: file, resolvingAgainstBaseURL: true)!
        page.fragment = name
        view.loadFileURL(page.url!, allowingReadAccessTo: file.deletingLastPathComponent())
        return view
    }
}

#if os(iOS)
extension FormPlayer: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView { player(context.coordinator) }
    func updateUIView(_ view: WKWebView, context: Context) {}
}
#else
extension FormPlayer: NSViewRepresentable {
    func makeNSView(context: Context) -> WKWebView { player(context.coordinator) }
    func updateNSView(_ view: WKWebView, context: Context) {}
}
#endif
