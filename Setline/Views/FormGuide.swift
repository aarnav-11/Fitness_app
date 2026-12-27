import SwiftUI
import WebKit

struct FormGuideButton: View {
    let name: String
    @State private var showing = false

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
                    FormPlayer(name: name)
                }
                .background(Color(red: 0.082, green: 0.082, blue: 0.106))
                .presentationDragIndicator(.visible)
            }
        }
    }
}

@MainActor private struct FormPlayer {
    let name: String

    func player() -> WKWebView {
        let view = WKWebView()
        #if os(iOS)
        let file = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "form")!
        view.isOpaque = false
        #else
        let file = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
            .appending(path: "../../server/preview/form/index.html")
        #endif
        var page = URLComponents(url: file, resolvingAgainstBaseURL: true)!
        page.fragment = name
        view.loadFileURL(page.url!, allowingReadAccessTo: file.deletingLastPathComponent())
        return view
    }
}

#if os(iOS)
extension FormPlayer: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView { player() }
    func updateUIView(_ view: WKWebView, context: Context) {}
}
#else
extension FormPlayer: NSViewRepresentable {
    func makeNSView(context: Context) -> WKWebView { player() }
    func updateNSView(_ view: WKWebView, context: Context) {}
}
#endif
