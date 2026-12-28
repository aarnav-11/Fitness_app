import SwiftUI
import WebKit

struct CreatorWorkouts: View {
    @Environment(AppStore.self) private var store
    @State private var query = ""
    @State private var showSplits = false

    private var personal: [Entry] {
        let words = query.lowercased().split(whereSeparator: \.isWhitespace)
        return store.entries.routines.filter { entry in
            guard let plan = entry.routine, let creator = plan.creator else { return false }
            let text = ([creator, plan.name] + plan.exercises.map(\.name)).joined(separator: " ").lowercased()
            return words.allSatisfy { text.contains($0) }
        }
    }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 14) {
                Picker("Show", selection: $showSplits) {
                    Text("Workouts").tag(false)
                    Text("Training splits").tag(true)
                }.pickerStyle(.segmented)
                if showSplits {
                    let filtered = TrainingSplit.ranked.filter { $0.matches(query) }
                    if filtered.isEmpty { ContentUnavailableView.search(text: query) }
                    ForEach(filtered) { split in
                        NavigationLink { SplitDetail(split: split) } label: {
                            VStack(alignment: .leading, spacing: 9) {
                                Text(split.byline).font(.subheadline).foregroundStyle(Color.muted)
                                HStack {
                                    Text(split.title).font(.headline)
                                    Spacer()
                                    Chevron()
                                }
                                HStack(spacing: 5) {
                                    ForEach(split.days.indices, id: \.self) { i in
                                        Capsule().fill(split.days[i] == "Rest" ? Color.raised : Color.lime).frame(height: 5)
                                    }
                                }.accessibilityHidden(true)
                                Text(split.days.map { split.session($0)?.title ?? $0 }.joined(separator: " · "))
                                    .font(.subheadline).foregroundStyle(Color.muted)
                            }.padding(18).card(radius: 20)
                        }
                    }
                } else {
                    let saved = personal
                    if query.trimmed.isEmpty {
                        ForEach(CreatorPreset.picks) { preset in
                            Button { query = preset.creator } label: {
                                HStack(spacing: 13) {
                                    #if os(iOS)
                                    if let path = Bundle.main.path(forResource: preset.id, ofType: "jpg", inDirectory: "portraits"),
                                       let portrait = UIImage(contentsOfFile: path) {
                                        Image(uiImage: portrait).resizable().scaledToFill()
                                            .frame(width: 60, height: 60).clipShape(Circle()).accessibilityHidden(true)
                                    }
                                    #endif
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text(preset.creator).font(.headline)
                                        Text(CreatorPreset.all.filter { $0.creator == preset.creator }.count.counted("workout"))
                                            .font(.subheadline).foregroundStyle(Color.muted)
                                    }
                                    Spacer()
                                    Chevron()
                                }.padding(14).card(radius: 21)
                            }
                        }
                    } else {
                        let results = CreatorPreset.search(query)
                        if results.isEmpty && saved.isEmpty { ContentUnavailableView.search(text: query) }
                        ForEach(results) { result in
                            let preset = result.preset
                            NavigationLink { TrainingDetail(training: preset.training) } label: {
                                HStack(spacing: 13) {
                                    MuscleMap(targets: preset.targets).frame(width: 64, height: 72)
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text(preset.creator).font(.subheadline).foregroundStyle(Color.muted)
                                        Text(preset.title).font(.headline)
                                        Text(result.movement ?? preset.exercises.count.counted("exercise"))
                                            .font(.caption).foregroundStyle(Color.muted)
                                    }
                                    Spacer(minLength: 0)
                                    Chevron()
                                }.padding(14).card(radius: 21)
                            }
                        }
                    }
                    if !saved.isEmpty {
                        SectionTitle(title: "Yours")
                        ForEach(saved) { entry in
                            if let plan = entry.routine {
                                NavigationLink { TrainingDetail(entry: entry, training: plan) } label: {
                                    TrainingRow(training: plan).padding(.horizontal, 16).card(radius: 20)
                                }
                            }
                        }
                    }
                    NavigationLink {
                        Form {
                            Section {
                                Text("Connect your iPhone and assistant to the same Setline server. Share a workout video, transcript or exercise list with your assistant.")
                                Text("“Save this as a creator workout in Setline. Include the creator’s name, source link, sets, reps and rest times.”")
                                    .textSelection(.enabled)
                            } footer: {
                                Text("After sync, the routine appears under Yours. Only your journal gets a copy.")
                            }
                            AssistantLinks()
                            ConnectionSection()
                        }
                        .formBackground().pageTitle("Add with MCP")
                    } label: {
                        Label("Add with MCP", systemImage: "plus")
                            .font(.subheadline.weight(.medium)).foregroundStyle(Color.lime)
                            .frame(maxWidth: .infinity, minHeight: 44)
                    }
                }
            }.padding(18)
        }
        .buttonStyle(.plain).multilineTextAlignment(.leading)
        .background(Color.canvas)
        #if os(iOS)
        .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always),
                    prompt: showSplits ? "Creator or split" : "Creator, goal or exercise")
        #endif
        .pageTitle("Creator workouts")
    }
}

struct SplitDetail: View {
    let split: TrainingSplit
    @Environment(AppStore.self) private var store
    @State private var start = Date()
    @State private var scheduled = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 15) {
                Hint(text: split.byline)
                Text(split.title).font(.title.bold())
                Hint(text: split.notes)
                VStack(spacing: 0) {
                    ForEach(split.days.indices, id: \.self) { i in
                        let day = split.days[i]
                        let session = split.session(day)
                        HStack(spacing: 12) {
                            Text(String(i + 1)).font(.subheadline.monospacedDigit())
                                .foregroundStyle(day == "Rest" ? Color.muted : .lime)
                                .frame(width: 28, height: 28).background(Color.canvas, in: Circle())
                            if let session {
                                NavigationLink { TrainingDetail(training: session.training) } label: {
                                    HStack {
                                        VStack(alignment: .leading, spacing: 3) {
                                            Text(session.title).font(.headline)
                                            Text(session.exercises.count.counted("exercise"))
                                                .font(.caption).foregroundStyle(Color.muted)
                                        }
                                        Spacer()
                                        Chevron()
                                    }.contentShape(Rectangle())
                                }
                            } else {
                                Text(day).foregroundStyle(day == "Rest" ? Color.muted : .white)
                                Spacer()
                            }
                        }.frame(minHeight: 53)
                        if i + 1 < split.days.count { Divider() }
                    }
                }.padding(.horizontal, 16).card(radius: 20)
                if !split.source.isEmpty, let source = URL(string: split.source) {
                    TrainingSource(url: source, title: "Original split", name: split.title, channel: split.creator)
                }
                if split.complete {
                    DatePicker("First day", selection: $start, in: Calendar.current.startOfDay(for: Date())...,
                               displayedComponents: .date).onChange(of: start) { scheduled = false }
                    MainAction(title: scheduled ? "Scheduled" : "Schedule these days") {
                        scheduled = store.schedule(split, starting: start)
                        if scheduled { store.historyDate = start }
                    }.disabled(scheduled)
                }
            }.padding(18)
        }.buttonStyle(.plain).background(Color.canvas).pageTitle("Training split")
    }
}

struct TrainingSource: View {
    let url: URL
    let title: String
    let name: String
    let channel: String?

    var body: some View {
        if let demo = ExerciseDemo.source(url, name: name, channel: channel) {
            DemoButton(demo: demo, caption: title)
        } else {
            Link(title + " ↗", destination: url).font(.subheadline.weight(.medium)).lineLimit(1)
        }
    }
}

struct DemoButton: View {
    let demo: ExerciseDemo
    var caption: String?
    @State private var showing = false
    private var title: String {
        if let caption { return caption }
        if let duration = demo.shortSeconds { return "Short · " + duration.clockText }
        return (demo.shared ? "Sequence" : "Watch") + " · " + demo.start.clockText
    }

    var body: some View {
        Button { showing = true } label: {
            Label(title, systemImage: "play.fill")
                .font(.subheadline.weight(.medium).monospacedDigit())
                .foregroundStyle(Color.lime).frame(minHeight: 44)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Watch \(demo.name), \(title)")
        .sheet(isPresented: $showing) { DemoSheet(demo: demo) }
    }
}

struct DemoSheet: View {
    let demo: ExerciseDemo
    var faceCue: String?
    @Environment(\.dismiss) private var dismiss
    @State private var full = false
    @State private var copied = false

    var body: some View {
        let playing = full ? demo.fullVideo : demo
        ScrollView {
            VStack(spacing: 16) {
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(demo.name).font(.headline)
                        Text(demo.channel.map { $0 + " · YouTube" } ?? "YouTube")
                            .font(.subheadline).foregroundStyle(Color.muted)
                    }
                    Spacer()
                    Button { dismiss() } label: { RoundIcon(system: "xmark") }
                        .buttonStyle(.plain).accessibilityLabel("Close video")
                }.padding(.horizontal, 18)
                Color.black.aspectRatio(playing.short == nil ? 16 / 9 : 9 / 16, contentMode: .fit)
                    .frame(minHeight: 200, maxHeight: 530)
                    .overlay { YouTubePlayer(url: playing.embedURL).id(playing.id) }
                HStack {
                    if let end = playing.shortSeconds ?? playing.end {
                        Text((playing.short == nil ? playing.start : 0).clockText + " – " + end.clockText)
                            .font(.caption.monospacedDigit()).foregroundStyle(Color.muted)
                    } else {
                        Text(playing.start == 0 ? "Full video" : "From " + playing.start.clockText)
                            .font(.caption.monospacedDigit()).foregroundStyle(Color.muted)
                    }
                    Spacer(minLength: 0)
                    if demo.end != nil {
                        Button(full ? "Back to clip" : "Full video") {
                            full.toggle()
                            copied = false
                        }.frame(minHeight: 44)
                    }
                    Button {
                        let link = playing.short.map { "https://www.youtube.com/shorts/" + $0 } ?? playing.watchURL.absoluteString
                        #if os(iOS)
                        UIPasteboard.general.string = link
                        #else
                        NSPasteboard.general.clearContents()
                        NSPasteboard.general.setString(link, forType: .string)
                        #endif
                        copied = true
                    } label: {
                        Label(copied ? "Link copied" : "Copy link", systemImage: copied ? "checkmark" : "doc.on.doc")
                            .labelStyle(.iconOnly).frame(width: 44, height: 44)
                    }
                }.font(.subheadline.weight(.medium)).padding(.horizontal, 18)
                if let faceCue {
                    Text(faceCue).frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 18)
                    FaceCheckIn().padding(.horizontal, 18)
                }
            }.padding(.vertical, 24)
        }
        .background(Color.canvas)
        .presentationDetents(demo.short == nil ? [faceCue == nil ? .medium : .fraction(0.78), .large] : [.large])
        .presentationDragIndicator(.visible)
    }
}

@MainActor struct YouTubePlayer {
    let url: URL

    func player() -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .nonPersistent()
        #if os(iOS)
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        #endif
        let view = WKWebView(frame: .zero, configuration: configuration)
        var request = URLRequest(url: url)
        if let id = Bundle.main.bundleIdentifier {
            request.setValue("https://" + id.lowercased(), forHTTPHeaderField: "Referer")
        }
        view.load(request)
        return view
    }
}

#if os(iOS)
extension YouTubePlayer: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView { player() }
    func updateUIView(_ view: WKWebView, context: Context) {}
}
#else
extension YouTubePlayer: NSViewRepresentable {
    func makeNSView(context: Context) -> WKWebView { player() }
    func updateNSView(_ view: WKWebView, context: Context) {}
}
#endif
