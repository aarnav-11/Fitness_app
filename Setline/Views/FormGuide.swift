import SwiftUI
import WebKit

struct FormGuideButton: View {
    let name: String
    @State private var showing = false
    @State private var video: ExerciseDemo?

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
                    FormPlayer(name: name) { video = $0 }
                }
                .background(Color(red: 0.082, green: 0.082, blue: 0.106))
                .presentationDragIndicator(.visible)
                .sheet(item: $video) { DemoSheet(demo: $0) }
            }
        }
    }
}

@MainActor private struct FormPlayer {
    let name: String
    let play: (ExerciseDemo) -> Void

    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
        let play: (ExerciseDemo) -> Void

        init(play: @escaping (ExerciseDemo) -> Void) { self.play = play }

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame, message.webView?.url?.isFileURL == true,
                  let data = message.body as? [String: String], let name = data["name"],
                  let source = data["url"], let url = URL(string: source),
                  let demo = ExerciseDemo.source(url, name: name, channel: data["publisher"]) else { return }
            play(demo)
        }

        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
            action.request.url?.isFileURL == true ? .allow : .cancel
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator(play: play) }

    func player(_ coordinator: Coordinator) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.userContentController.add(coordinator, name: "formVideo")
        #if os(iOS)
        let file = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "form")!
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
