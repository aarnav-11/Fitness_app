import SwiftUI

struct FaceScreen: View {
    @State private var area = "All"
    @State private var query = ""
    @State private var selected: FaceLibrary.Move?
    @State private var showSafety = false

    var body: some View {
        if let library = FaceLibrary.shared {
            let results = library.results(area: area, query: query)
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 12) {
                    ScreenHeader(title: "Facial exercises") {
                        Button { showSafety = true } label: { RoundIcon(system: "info") }
                            .accessibilityLabel("Before you start")
                    }
                    FaceCheckIn()
                    featured(library)
                    Hint(text: "Use a light touch. Avoid your eyes and stop if it hurts.")
                    HStack {
                        SectionTitle(title: "Exercises")
                        Text("\(results.count)").monospacedDigit().foregroundStyle(Color.muted)
                    }.padding(.top, 6)
                    filters(library.areas)
                    if results.isEmpty { ContentUnavailableView.search(text: query) }
                    ForEach(results) { move in
                        Button { selected = move } label: {
                            HStack(spacing: 12) {
                                diagram(library, move).frame(width: 48, height: 48)
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(move.name).font(.headline)
                                    Text(move.area).font(.subheadline).foregroundStyle(Color.muted)
                                }
                                Spacer(minLength: 0)
                                Label(move.duration.clockText, systemImage: "play.fill")
                                    .font(.subheadline.weight(.medium).monospacedDigit()).foregroundStyle(Color.lime)
                            }.padding(14).card(radius: 20)
                        }.accessibilityLabel("Watch \(move.name), \(move.area), \(move.duration) seconds")
                    }
                }.padding(.horizontal, 18).padding(.bottom, 24)
            }
            .background(Color.canvas)
            .buttonStyle(.plain).multilineTextAlignment(.leading)
            .scrollDismissesKeyboard(.interactively)
            .alert("Before you start", isPresented: $showSafety) {
                Button("OK") {}
            } message: { Text(library.safety) }
            .sheet(item: $selected) { move in
                if let demo = move.youtube.demo(for: move.name, channel: library.instructor) {
                    DemoSheet(demo: demo, faceCue: move.cue)
                }
            }
        } else {
            ContentUnavailableView("Facial exercises unavailable", systemImage: "face.smiling")
        }
    }

    private func featured(_ library: FaceLibrary) -> some View {
        let move = library.featured
        return Button { selected = move } label: {
            HStack {
                VStack(alignment: .leading, spacing: 5) {
                    Text("Guided massage").font(.subheadline.weight(.medium)).foregroundStyle(Color.lime)
                    Text(move.name).font(.title2.bold()).tracking(-0.6)
                    Text(library.instructor).font(.subheadline).foregroundStyle(Color.muted)
                    Label("Play · " + move.duration.clockText, systemImage: "play.fill")
                        .font(.subheadline.bold()).foregroundStyle(.black)
                        .padding(.horizontal, 18).frame(minHeight: 42)
                        .background(Color.lime, in: Capsule()).padding(.top, 10)
                }
                Spacer(minLength: 0)
                diagram(library, move, large: true).frame(maxWidth: 118)
            }.padding(18).card()
        }
    }

    private func filters(_ areas: [String]) -> some View {
        VStack(spacing: 12) {
            HStack {
                Image(systemName: "magnifyingglass").foregroundStyle(Color.muted)
                TextField("Search exercises", text: $query).textFieldStyle(.plain)
                if !query.isEmpty {
                    Button { query = "" } label: { Image(systemName: "xmark.circle.fill") }
                        .accessibilityLabel("Clear search").foregroundStyle(Color.muted)
                }
            }.padding(.horizontal, 14).frame(minHeight: 46).card(radius: 14)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 7) {
                    ForEach(areas, id: \.self) { item in
                        Button { area = item } label: {
                            Text(item).font(.subheadline.weight(.medium))
                                .foregroundStyle(area == item ? Color.black : .white)
                                .padding(.horizontal, 13).frame(minHeight: 36)
                                .background(area == item ? Color.lime : .panel, in: Capsule())
                        }.accessibilityAddTraits(area == item ? .isSelected : [])
                    }
                }
            }
        }
    }

    private func diagram(_ library: FaceLibrary, _ move: FaceLibrary.Move, large: Bool = false) -> some View {
        Canvas { context, size in
            context.scaleBy(x: size.width / 120, y: size.height / 120)
            context.stroke(contour(library.outline), with: .color(large ? .white.opacity(0.82) : .muted),
                           style: StrokeStyle(lineWidth: large ? 2 : 3.5, lineCap: .round, lineJoin: .round))
            context.stroke(contour(move.highlight), with: .color(.lime),
                           style: StrokeStyle(lineWidth: large ? 3.3 : 6, lineCap: .round, lineJoin: .round))
        }.aspectRatio(1, contentMode: .fit).accessibilityHidden(true)
    }
}

struct FaceCheckIn: View {
    @Environment(AppStore.self) private var store

    var body: some View {
        let entries = store.entries.on(store.today)
        let trained = entries.contains { $0.workout != nil }
        let done = entries.contains { $0.content == .face }
        let status = HStack(spacing: 10) {
            MacroPills(macros: [], workout: trained, face: done).frame(width: 40, height: 40)
            VStack(alignment: .leading, spacing: 4) {
                Text("Today’s exercise").font(.headline)
                HStack(spacing: 8) {
                    Label("Workout", systemImage: trained ? "checkmark.circle.fill" : "circle")
                        .foregroundStyle(Color.workoutTrack)
                    Label("Face", systemImage: done ? "checkmark.circle.fill" : "circle")
                        .foregroundStyle(Color.faceTrack)
                }.font(.caption.weight(.medium))
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Today’s exercise")
            .accessibilityValue((trained ? "Workout done" : "Workout pending") + (done ? ", face done" : ", face pending"))
        }
        let action = Button(done ? "Undo face" : "Mark face done") {
            store.setFaceCompleted(!done)
        }
        .font(.subheadline.weight(.semibold)).foregroundStyle(Color.lime)
        .frame(minHeight: 44).buttonStyle(.plain)
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 10) {
                status.fixedSize(horizontal: true, vertical: false)
                Spacer(minLength: 0)
                action
            }
            VStack(alignment: .leading, spacing: 0) {
                status.frame(maxWidth: .infinity, alignment: .leading)
                action
            }
        }.padding(.horizontal, 14).padding(.vertical, 8).card(radius: 20)
    }
}
