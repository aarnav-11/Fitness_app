import SwiftUI
import WebKit

struct CreatorWorkouts: View {
    @State private var query = ""
    @State private var category = "All"
    private enum Mode { case featured, latest, splits }
    @State private var mode = Mode.featured

    private var showPicks: Bool { mode == .featured && query.trimmed.isEmpty }

    private func split(for preset: CreatorPreset) -> TrainingSplit? {
        guard query.trimmed.isEmpty else { return nil }
        if showPicks { return TrainingSplit.all.first { $0.id == preset.featured?.split } }
        guard preset.source != nil else { return nil }
        return TrainingSplit.all.first { $0.days.contains(preset.id) }
    }

    private var results: [CreatorPreset.Result] {
        if showPicks { return CreatorPreset.picks.map { .init(preset: $0) } }
        if !query.trimmed.isEmpty { return CreatorPreset.search(query, category: mode == .latest ? category : "All") }
        return CreatorPreset.all.compactMap { preset in
            guard preset.published != nil, preset.matchesCategory(category) else { return nil }
            if let cycle = split(for: preset), cycle.days.first(where: { $0 != "Rest" }) != preset.id { return nil }
            return .init(preset: preset)
        }
    }

    private var shortcuts: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 7) {
                ForEach(["CBum", "Upper chest", "Treadmill", "Diamond Gym"], id: \.self) { term in
                    Button { query = term } label: {
                        Label(term, systemImage: "magnifyingglass")
                            .font(.subheadline.weight(.medium))
                            .padding(.horizontal, 13).frame(height: 36)
                            .background(Color.panel, in: Capsule())
                    }
                }
            }
        }
    }

    private var categoryPicker: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 7) {
                ForEach(CreatorPreset.categories, id: \.self) { item in
                    Button { category = item } label: {
                        Text(item).font(.subheadline.weight(.medium))
                            .foregroundStyle(category == item ? Color.black : .white)
                            .padding(.horizontal, 13).frame(height: 36)
                            .background(category == item ? Color.lime : .panel, in: Capsule())
                    }.accessibilityAddTraits(category == item ? .isSelected : [])
                }
            }
        }
    }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 14) {
                Picker("Show", selection: $mode) {
                    Text("Featured").tag(Mode.featured)
                    Text("Latest").tag(Mode.latest)
                    Text("Training splits").tag(Mode.splits)
                }.pickerStyle(.segmented)
                let filtered = mode == .splits ? TrainingSplit.ranked.filter { $0.matches(query) } : []
                if !filtered.isEmpty {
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
                    let sessions = results
                    if showPicks { shortcuts }
                    if mode == .latest { categoryPicker }
                    if mode == .splits && !sessions.isEmpty { Hint(text: "Individual workouts") }
                    if sessions.isEmpty { ContentUnavailableView.search(text: query) }
                    ForEach(sessions) { result in
                        let preset = result.preset
                        let split = split(for: preset)
                        NavigationLink {
                            if let split { SplitDetail(split: split) }
                            else { TrainingDetail(training: preset.training) }
                        } label: {
                            HStack(spacing: 13) {
                                if showPicks, let path = Bundle.main.path(forResource: preset.id, ofType: "jpg", inDirectory: "portraits"),
                                   let portrait = UIImage(contentsOfFile: path) {
                                    Image(uiImage: portrait).resizable().scaledToFill()
                                        .frame(width: 60, height: 60).clipShape(Circle()).accessibilityHidden(true)
                                } else {
                                    MuscleMap(targets: preset.targets).frame(width: 64, height: 72)
                                }
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(preset.creator).font(.subheadline).foregroundStyle(Color.muted)
                                    Text(split?.title ?? preset.title).font(.headline)
                                    let detail = split.map { $0.days.count.counted("day") } ?? preset.exercises.count.counted("exercise")
                                    let source = showPicks ? (split == nil ? "Workout" : "Training split") : (preset.published ?? "Week 1")
                                    Text(result.movement ?? (source + "  ·  " + detail))
                                        .font(.caption).foregroundStyle(Color.muted)
                                }
                                Spacer(minLength: 0)
                                Chevron()
                            }.padding(14).card(radius: 21)
                        }
                    }
                }
            }.padding(18)
        }
        .buttonStyle(.plain).multilineTextAlignment(.leading)
        .background(Color.canvas)
        .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always),
                    prompt: mode == .splits ? "Creator or split" : "Creator, goal or exercise")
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
                if let source = URL(string: split.source) {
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
