import SwiftUI
#if os(iOS)
import PhotosUI
import Vision
#endif

struct FaceScreen: View {
    @State private var area = "All"
    @State private var query = ""
    @State private var selected: FaceLibrary.Move?
    @State private var showSafety = false
    @State private var creating = false

    var body: some View {
        NavigationStack { content }
    }

    @ViewBuilder private var content: some View {
        if let library = FaceLibrary.shared {
            let results = library.results(area: area, query: query)
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 12) {
                    ScreenHeader(title: "Facial exercises") {
                        NavigationLink { SuggestionsScreen(faceOnly: true) } label: { RoundIcon(system: "sparkles") }
                            .accessibilityLabel("Suggested Face routine")
                        Button { showSafety = true } label: { RoundIcon(system: "info") }
                            .accessibilityLabel("Before you start")
                    }
                    FaceCheckIn()
                    FaceRoutines(library: library) { creating = true }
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
                                Self.diagram(library, move).frame(width: 48, height: 48)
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
            .sheet(isPresented: $creating) {
                FaceRoutineEditor(library: library, routine: FaceRoutine())
            }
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
                Self.diagram(library, move, large: true).frame(maxWidth: 118)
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

    fileprivate static func diagram(_ library: FaceLibrary, _ move: FaceLibrary.Move, large: Bool = false) -> some View {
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
    @Environment(\.progressDesign) private var design
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        let entries = store.entries.on(store.today)
        let trained = entries.contains { $0.workout != nil }
        let done = entries.contains(where: \.isFace)
        let logged = entries.contains { $0.faceWorkout != nil }
        let status = HStack(spacing: 10) {
            ProgressMark(macros: [], workout: trained, face: done).frame(width: 40, height: 40)
            VStack(alignment: .leading, spacing: 4) {
                Text("Today’s exercise").font(.headline)
                HStack(spacing: 8) {
                    Label("Workout", systemImage: trained ? "checkmark.circle.fill" : "circle")
                        .foregroundStyle(design.workout)
                    Label("Face", systemImage: done ? "checkmark.circle.fill" : "circle")
                        .foregroundStyle(design.face)
                }.font(.caption.weight(.medium))
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Today’s exercise")
            .accessibilityValue((trained ? "Workout done" : "Workout pending") + (done ? ", face done" : ", face pending"))
        }
        let action = Button(logged ? "View log" : done ? "Undo face" : "Mark face done") {
            if logged {
                dismiss()
                store.historyDate = store.today
                store.tab = .history
            } else {
                store.setFaceCompleted(!done)
            }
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

private extension FaceRoutine {
    var summary: String { moves.count.counted("exercise") + " · " + seconds.clockText }
}

struct FaceSuggestion: View {
    let library: FaceLibrary
    @AppStorage("faceFocus") private var focus = "All"

    var body: some View {
        SectionTitle(title: "Face routine")
        VStack(spacing: 0) {
            HStack {
                Text("Focus").font(.subheadline).foregroundStyle(Color.muted)
                Spacer()
                Picker("Focus", selection: $focus) {
                    ForEach(library.areas, id: \.self) { area in
                        Text(area == "All" ? "Time of day" : area).tag(area)
                    }
                }.labelsHidden().tint(.lime)
            }.frame(minHeight: 50)
            Divider()
            if let routine = library.suggested(focus: focus, hour: Calendar.current.component(.hour, from: Date())) {
                NavigationLink {
                    FaceRoutineDetail(library: library, routine: routine, entry: nil)
                } label: {
                    HStack(spacing: 12) {
                        if let first = routine.exercises.first {
                            FaceScreen.diagram(library, first).frame(width: 50, height: 50)
                        }
                        VStack(alignment: .leading, spacing: 4) {
                            Text(routine.name).font(.headline)
                            Text(routine.summary).font(.subheadline).foregroundStyle(Color.muted)
                        }
                        Spacer()
                        Chevron()
                    }.padding(.vertical, 14).contentShape(Rectangle())
                }
            }
        }.padding(.horizontal, 16).card(radius: 22)
        #if os(iOS)
        JawOutlinePicker(focus: $focus)
        #endif
    }
}

#if os(iOS)
private struct JawOutlinePicker: View {
    @Binding var focus: String
    @State private var photo: PhotosPickerItem?
    @State private var outline: JawOutline?
    @State private var failed = false

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            PhotosPicker(selection: $photo, matching: .images) {
                Label("Estimate jaw outline from a selfie", systemImage: "photo")
                    .font(.subheadline.weight(.semibold)).foregroundStyle(Color.lime).frame(minHeight: 44)
            }.disabled(photo != nil)
            if photo != nil {
                ProgressView("Reading outline…")
            } else if let outline {
                HStack(spacing: 14) {
                    Canvas { context, size in
                        var trace = Path()
                        trace.addLines(outline.points)
                        let bounds = trace.boundingRect
                        let scale = min((size.width - 6) / bounds.width, (size.height - 6) / bounds.height)
                        context.translateBy(x: size.width / 2, y: size.height / 2)
                        context.scaleBy(x: scale, y: -scale)
                        context.translateBy(x: -bounds.midX, y: -bounds.midY)
                        context.stroke(trace, with: .color(.white), lineWidth: 2 / scale)
                        var width = Path()
                        width.addLines(outline.jaw)
                        context.stroke(width, with: .color(.lime), lineWidth: 3 / scale)
                    }.frame(width: 92, height: 80).accessibilityHidden(true)
                    Hint(text: outline.taperPercent == 0 ? "The outline stays about the same width down to the lower jaw."
                         : "In this photo, the outline narrows by about \(outline.taperPercent)% from the widest point to the lower jaw.")
                }
                Hint(text: "Camera angle and expression affect this estimate. Choose the area you want to exercise.")
                HStack {
                    if focus != "Jaw" {
                        Button("Focus on jaw & cheeks") { focus = "Jaw" }.foregroundStyle(Color.lime)
                    }
                    Spacer()
                    Button("Clear") { self.outline = nil }.foregroundStyle(Color.muted)
                }.font(.subheadline.weight(.medium)).frame(minHeight: 44)
            } else {
                if failed {
                    Text("Couldn’t read a clear outline. Try a different photo or choose a focus above.")
                        .font(.subheadline).foregroundStyle(.orange)
                }
                Hint(text: "Optional. Choose a front-facing photo of just you. Setline processes it on this iPhone without saving or uploading it.")
            }
        }
        .task(id: photo) {
            guard let photo else { return }
            outline = nil
            failed = false
            let data = try? await photo.loadTransferable(type: Data.self)
            guard !Task.isCancelled else { return }
            let estimate = await Self.estimate(data)
            guard !Task.isCancelled else { return }
            outline = estimate
            failed = estimate == nil
            self.photo = nil
        }
    }

    nonisolated private static func estimate(_ data: Data?) async -> JawOutline? {
        let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true,
                                       kCGImageSourceCreateThumbnailWithTransform: true,
                                       kCGImageSourceThumbnailMaxPixelSize: 1280]
        guard let data, let source = CGImageSourceCreateWithData(data as CFData, nil),
              let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return nil }
        let request = VNDetectFaceLandmarksRequest()
        do { try VNImageRequestHandler(cgImage: image).perform([request]) }
        catch { return nil }
        guard let faces = request.results, faces.count == 1, let face = faces.first,
              face.boundingBox.width * CGFloat(image.width) >= 160,
              let yaw = face.yaw, let roll = face.roll, abs(yaw.doubleValue) < 0.2, abs(roll.doubleValue) < 0.15,
              abs(face.pitch?.doubleValue ?? 0) < 0.25,
              let contour = face.landmarks?.faceContour else { return nil }
        return JawOutline(contour.pointsInImage(imageSize: CGSize(width: image.width, height: image.height)))
    }
}
#endif

struct FaceRoutines: View {
    @Environment(AppStore.self) private var store
    let library: FaceLibrary
    let create: () -> Void

    var body: some View {
        HStack {
            SectionTitle(title: "Routines")
            Button("New", action: create).foregroundStyle(Color.lime)
                .font(.subheadline.weight(.semibold)).frame(minHeight: 44)
        }
        VStack(spacing: 0) {
            ForEach(store.entries.filter { $0.faceRoutine != nil }) { entry in
                if let routine = entry.faceRoutine {
                    row(routine, entry: entry)
                    Divider()
                }
            }
            ForEach(library.routines, id: \.name) { routine in
                row(routine, entry: nil)
                if routine != library.routines.last { Divider() }
            }
        }.padding(.horizontal, 17).card(radius: 22)
    }

    private func row(_ routine: FaceRoutine, entry: Entry?) -> some View {
        NavigationLink {
            FaceRoutineDetail(library: library, routine: routine, entry: entry)
        } label: {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(routine.name).font(.headline)
                    Text(routine.summary).font(.subheadline).foregroundStyle(Color.muted)
                }
                Spacer()
                Chevron()
            }.padding(.vertical, 14).contentShape(Rectangle())
        }
    }
}

struct FaceRoutineDetail: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    let library: FaceLibrary
    let routine: FaceRoutine
    @State var entry: Entry?
    @State private var editing = false
    @State private var deleting = false

    var body: some View {
        let saved = entry.flatMap { store.journal.entry($0.id) }
        let plan = saved?.faceRoutine ?? routine
        let logged = entry?.faceWorkout != nil
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text(plan.name).font(.largeTitle.bold()).tracking(-1)
                Hint(text: plan.summary)
                if store.active == nil {
                    MainAction(title: logged ? "Repeat workout" : "Start workout") { store.startFace(plan) }
                        .disabled(!plan.valid)
                } else {
                    Hint(text: "Finish your current workout before starting another.")
                }
                ForEach(plan.exercises) { move in
                    HStack(spacing: 12) {
                        FaceScreen.diagram(library, move).frame(width: 44, height: 44)
                        VStack(alignment: .leading, spacing: 4) {
                            Text(move.name).font(.headline)
                            Hint(text: move.area + " · " + move.duration.clockText)
                        }
                        Spacer(minLength: 0)
                        if let demo = move.youtube.demo(for: move.name, channel: library.instructor) {
                            DemoButton(demo: demo, caption: "Watch")
                        }
                    }.padding(14).card(radius: 20)
                }
                Hint(text: "Use a light touch. Avoid your eyes and stop if it hurts.")
                if saved != nil {
                    Button(logged ? "Delete workout" : "Delete routine", role: .destructive) { deleting = true }
                        .frame(maxWidth: .infinity, minHeight: 44)
                }
            }.padding(18)
        }
        .background(Color.canvas).pageTitle(logged ? "Face workout" : "Face routine")
        .toolbar {
            if !logged {
                Button(saved == nil ? "Customize" : "Edit") { editing = true }
            }
        }
        .sheet(isPresented: $editing) {
            FaceRoutineEditor(library: library, entry: saved, routine: plan) { entry = $0 }
        }
        .confirmationDialog("Delete \(plan.name)?", isPresented: $deleting, titleVisibility: .visible) {
            if let saved {
                Button("Delete", role: .destructive) { store.remove(saved); dismiss() }
            }
        }
    }
}

private struct FaceRoutineEditor: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    let library: FaceLibrary
    var entry: Entry?
    @State var routine: FaceRoutine
    var didSave: ((Entry) -> Void)?
    @State private var query = ""

    var body: some View {
        NavigationStack {
            List {
                Section {
                    TextField("Routine name", text: $routine.name)
                }
                if !routine.moves.isEmpty {
                    Section(routine.summary) {
                        ForEach(routine.moves, id: \.self) { name in
                            HStack {
                                Text(name)
                                Spacer()
                                Button { routine.moves.removeAll { $0 == name } } label: {
                                    Image(systemName: "minus.circle").foregroundStyle(Color.muted)
                                }.accessibilityLabel("Remove \(name)")
                            }
                        }.onMove { routine.moves.move(fromOffsets: $0, toOffset: $1) }
                    }
                }
                Section("Exercises") {
                    TextField("Search by name or area", text: $query)
                    ForEach(library.results(area: "All", query: query)) { move in
                        let picked = routine.moves.contains(move.name)
                        Button {
                            if picked { routine.moves.removeAll { $0 == move.name } }
                            else { routine.moves.append(move.name) }
                        } label: {
                            HStack {
                                FaceScreen.diagram(library, move).frame(width: 38, height: 38)
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(move.name)
                                    Hint(text: move.area + " · " + move.duration.clockText)
                                }
                                Spacer()
                                Image(systemName: picked ? "checkmark.circle.fill" : "plus.circle")
                                    .foregroundStyle(Color.lime)
                            }.contentShape(Rectangle())
                        }
                        .disabled(!picked && routine.moves.count == 50)
                        .accessibilityAddTraits(picked ? .isSelected : [])
                    }
                }
            }
            .formBackground().buttonStyle(.plain).textFieldStyle(.plain)
            .scrollDismissesKeyboard(.interactively)
            .pageTitle(entry == nil ? "New routine" : "Edit routine")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        routine.name = routine.name.trimmed
                        var value = entry ?? Entry(.faceRoutine(routine))
                        value.content = .faceRoutine(routine)
                        if store.save(value, replacing: entry) {
                            didSave?(value)
                            dismiss()
                        }
                    }.disabled(!routine.valid)
                }
            }
        }
    }
}

struct FaceSession: View {
    @Binding var draft: WorkoutDraft
    let library: FaceLibrary
    let discard: () -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text(draft.name).font(.title.bold())
                Hint(text: "Use a light touch. Avoid your eyes and stop if it hurts.")
                ForEach($draft.exercises) { $exercise in
                    let set = exercise.sets[0]
                    let timing = draft.timedSetID == set.id
                    VStack(alignment: .leading, spacing: 10) {
                        HStack {
                            if let move = library.exercises.first(where: { $0.name == exercise.name }) {
                                FaceScreen.diagram(library, move).frame(width: 44, height: 44)
                            }
                            Text(exercise.name).font(.headline)
                            Spacer()
                            Button {
                                exercise.sets[0].done.toggle()
                                draft.setCompletionChanged(exercise.sets[0], seconds: 0)
                            } label: {
                                Image(systemName: set.done ? "checkmark.circle.fill" : "circle")
                                    .font(.title2).foregroundStyle(set.done ? Color.lime : Color.muted)
                                    .frame(width: 44, height: 44)
                            }.accessibilityLabel((set.done ? "Uncheck " : "Complete ") + exercise.name)
                        }
                        Hint(text: exercise.notes)
                        HStack {
                            if let demo = exercise.youtube?.demo(for: exercise.name, channel: library.instructor) {
                                DemoButton(demo: demo, caption: "Watch")
                            }
                            Spacer()
                            Button { draft.toggleTimer(for: set) } label: {
                                Label(timing ? "Stop" : (Int(set.seconds ?? "") ?? 0).clockText,
                                      systemImage: timing ? "stop.fill" : "timer")
                                    .font(.subheadline.weight(.medium).monospacedDigit())
                                    .padding(.horizontal, 14).frame(minHeight: 44)
                                    .background(Color.raised, in: Capsule())
                            }.disabled(set.done)
                        }
                    }.padding(15).card(radius: 21)
                }
                Button("Discard workout", role: .destructive, action: discard)
                    .foregroundStyle(.red).frame(maxWidth: .infinity, minHeight: 48)
            }.padding(16)
        }.background(Color.canvas).buttonStyle(.plain)
    }
}
