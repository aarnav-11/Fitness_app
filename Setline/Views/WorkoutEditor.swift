import SwiftUI

struct WorkoutScreen: View {
    @Environment(AppStore.self) private var store
    @Binding var draft: WorkoutDraft
    @State private var confirmDiscard = false
    @State private var confirmPartial = false
    private var itemName: String { draft.isFace == true ? "exercises" : "sets" }

    var body: some View {
        NavigationStack {
            Group {
                if draft.isFace == true, let library = FaceLibrary.shared {
                    FaceSession(draft: $draft, library: library) { confirmDiscard = true }
                } else {
                    TrainingEditor(draft: $draft, live: true) {
                        Button("Discard workout", role: .destructive) { confirmDiscard = true }
                            .frame(maxWidth: .infinity, minHeight: 48)
                    }
                }
            }
            .safeAreaInset(edge: .top, spacing: 0) {
                if draft.totalSets > 0 {
                    HStack(spacing: 12) {
                        Capsule().fill(Color.line).frame(height: 4)
                            .overlay {
                                Capsule().fill(Color.lime)
                                    .scaleEffect(x: CGFloat(draft.doneCount) / CGFloat(draft.totalSets), anchor: .leading)
                            }
                            .accessibilityHidden(true)
                        Text("\(draft.doneCount) / \(draft.totalSets) \(itemName)")
                            .font(.caption.monospacedDigit()).foregroundStyle(Color.muted)
                            .contentTransition(.numericText())
                    }
                    .padding(.horizontal, 19).padding(.vertical, 6).background(Color.canvas)
                }
            }
            .safeAreaInset(edge: .bottom) {
                if draft.restUntil != nil || draft.timedSetID != nil {
                    RestBar(draft: $draft)
                }
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button { store.showWorkout = false } label: { Image(systemName: "chevron.down") }
                        .accessibilityLabel("Minimize workout")
                }
                ToolbarItem(placement: .principal) {
                    TimelineView(.periodic(from: .now, by: 1)) { time in
                        Text(Int(time.date.timeIntervalSince(draft.start)).clockText)
                            .font(.headline.monospacedDigit()).foregroundStyle(.white)
                            .accessibilityLabel("Elapsed time")
                    }
                }
                ToolbarItem(placement: .primaryAction) {
                    HStack(spacing: 16) {
                        Menu {
                            ForEach([30, 60, 90, 120, 180, 300], id: \.self) { seconds in
                                Button(seconds.clockText) { draft.rest(seconds) }
                            }
                        } label: { Image(systemName: "timer") }
                        .accessibilityLabel("Start rest timer")
                        Button("Finish") {
                            if draft.doneCount < draft.totalSets { confirmPartial = true }
                            else { store.finish() }
                        }
                        .fontWeight(.semibold)
                        .disabled(draft.completed(at: Date()) == nil)
                    }
                }
            }
            .confirmationDialog("Discard this workout?", isPresented: $confirmDiscard, titleVisibility: .visible) {
                Button("Discard workout", role: .destructive) { store.endSession() }
            }
            .confirmationDialog("Save \(draft.doneCount) of \(draft.totalSets) \(itemName)?", isPresented: $confirmPartial, titleVisibility: .visible) {
                Button("Save completed \(itemName)") { store.finish() }
            } message: { Text("Unchecked \(itemName) won’t be logged.") }
        }
        .interactiveDismissDisabled()
    }
}

struct RestBar: View {
    @Binding var draft: WorkoutDraft

    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { time in
            let seconds = draft.remaining(at: time.date)
            let timed = draft.timedSetID != nil
            HStack(spacing: 9) {
                Text(timed ? (seconds == 0 ? "Time’s up" : "Set " + seconds.clockText)
                     : (seconds == 0 ? "Rest complete" : "Rest " + seconds.clockText))
                    .font(.headline.monospacedDigit()).foregroundStyle(Color.lime)
                Spacer(minLength: 2)
                if !timed && seconds > 0 {
                    Button("−15") { draft.adjustRest(-15) }
                        .frame(minWidth: 42, minHeight: 44)
                        .accessibilityLabel("Shorten rest by 15 seconds")
                    Button("+15") { draft.adjustRest(15) }
                        .frame(minWidth: 42, minHeight: 44)
                        .accessibilityLabel("Extend rest by 15 seconds")
                }
                Button(timed ? (seconds > 0 ? "Cancel" : "Close") : (seconds > 0 ? "Skip" : "Done")) { draft.rest(0) }
                    .foregroundStyle(Color.lime).frame(minHeight: 44)
            }
            .buttonStyle(.plain).font(.subheadline.bold())
            .padding(.horizontal, 16).padding(.vertical, 6)
            .card(radius: 21, color: .raised)
            .padding(.horizontal, 14).padding(.bottom, 8)
            .sensoryFeedback(.success, trigger: seconds == 0) { !$0 && $1 }
        }
    }
}

struct EditTrainingScreen: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    private let entry: Entry?
    private let scheduledDays: [String]
    @State private var draft: WorkoutDraft
    @State private var duration: String

    init(entry: Entry?, plan: Training, unit: MassUnit) {
        self.entry = entry
        scheduledDays = plan.scheduledDays ?? []
        _draft = State(initialValue: WorkoutDraft(plan: plan, routineID: plan.routineID, unit: unit, start: entry?.at ?? Date()))
        _duration = State(initialValue: String((plan.durationSeconds ?? 0) / 60))
    }

    private var isWorkout: Bool { entry?.workout != nil }
    private var isNewLog: Bool { entry?.workout?.exercises.isEmpty == true }

    var body: some View {
        NavigationStack {
            TrainingEditor(draft: $draft, live: false) {
                if isWorkout {
                    VStack(spacing: 12) {
                        DatePicker("Date", selection: $draft.start, in: Date.logRange)
                        HStack {
                            Text("Duration")
                            Spacer()
                            TextField("0", text: $duration)
                                .numberPad(decimal: false).multilineTextAlignment(.trailing)
                            Text("min").foregroundStyle(Color.muted)
                        }
                    }.padding(18).card(radius: 20)
                }
            }
            .pageTitle(isWorkout ? (isNewLog ? "Log workout" : "Edit workout") : (entry == nil ? "New routine" : "Edit routine"))
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") { save() }.disabled(!canSave)
                }
            }
        }
        .interactiveDismissDisabled()
    }

    private var canSave: Bool {
        draft.training(checkedOnly: false) != nil && (!isWorkout || (0...10080).contains(Int(duration) ?? -1))
    }

    private func save() {
        guard var plan = draft.training(checkedOnly: false) else { return }
        var result = entry ?? Entry(.routine(plan.asRoutine))
        if isWorkout {
            plan.routineID = draft.routineID
            let seconds = entry?.workout?.durationSeconds ?? 0
            plan.durationSeconds = duration == String(seconds / 60) ? seconds : (Int(duration) ?? 0) * 60
            result.at = draft.start
            result.content = .workout(plan)
        } else {
            plan.scheduledDays = scheduledDays
            result.content = .routine(plan)
        }
        if store.save(result, replacing: isNewLog ? nil : entry) { dismiss() }
    }
}

struct TrainingEditor<Footer: View>: View {
    @Environment(AppStore.self) private var store
    @Binding var draft: WorkoutDraft
    let live: Bool
    @ViewBuilder var footer: Footer
    @State private var choosing = false
    @State private var removing: UUID?

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    VStack(alignment: .leading, spacing: 8) {
                        TextField(live ? "Workout name" : "Name", text: $draft.name, axis: .vertical)
                            .font(.title.bold()).tracking(-0.7).lineLimit(1...3)
                        TextField("Add a note", text: $draft.notes, axis: .vertical)
                            .font(.subheadline).foregroundStyle(Color.muted).lineLimit(1...6)
                    }
                    .textFieldStyle(.plain)
                    .padding(.horizontal, 3).padding(.top, 12)
                    ForEach($draft.exercises) { $exercise in
                        let index = draft.exercises.firstIndex { $0.id == exercise.id } ?? 0
                        ExerciseEditor(exercise: $exercise, unit: draft.unit, live: live,
                                       demo: exercise.youtube?.demo(for: exercise.name, channel: draft.creator) ?? CreatorPreset.source(draft.sourceURL)?.demo(for: exercise.name),
                                       previous: store.entries.previousSets(for: exercise.name, timed: exercise.isTimed) ?? [],
                                       timedSetID: draft.timedSetID,
                                       toggleTimer: { draft.toggleTimer(for: $0) },
                                       first: index == 0, last: index == draft.exercises.count - 1,
                                       move: { delta in draft.exercises.swapAt(index, index + delta) },
                                       remove: { removing = exercise.id },
                                       rest: { set, seconds in draft.setCompletionChanged(set, seconds: seconds) })
                        .id(exercise.id)
                    }
                    if draft.exercises.count < 50 {
                        Button { choosing = true } label: {
                            Label("Add exercise", systemImage: "plus")
                                .font(.headline).foregroundStyle(Color.lime)
                                .frame(maxWidth: .infinity, minHeight: 54)
                                .card(radius: 17)
                        }
                        .buttonStyle(.plain)
                    }
                    if draft.name.utf16.count > 120 || draft.notes.utf16.count > 2000 {
                        Hint(text: "Use up to 120 characters for the name and 2,000 for notes.")
                    } else if live && draft.doneCount == 0 && !draft.exercises.isEmpty {
                        Hint(text: "Check off a set to log it and start your rest.")
                    }
                    footer
                }
                .padding(.horizontal, 16).padding(.bottom, 30)
            }
            .background(Color.canvas)
            .scrollDismissesKeyboard(.interactively)
            .keyboardDone()
            .sheet(isPresented: $choosing) {
                ExercisePicker(selected: draft.exercises.map(\.name)) { item in
                    draft.exercises.append(DraftExercise(item, unit: draft.unit))
                }
            }
            .onChange(of: draft.exercises.count) { old, new in
                if new > old, let last = draft.exercises.last {
                    withAnimation { proxy.scrollTo(last.id, anchor: .center) }
                }
            }
            .confirmationDialog("Remove this exercise?", isPresented: Binding(get: { removing != nil }, set: { if !$0 { removing = nil } }),
                                titleVisibility: .visible, presenting: removing) { id in
                Button("Remove exercise", role: .destructive) {
                    draft.removeExercise(id)
                }
            }
        }
    }
}

struct ExerciseEditor: View {
    @Binding var exercise: DraftExercise
    let unit: MassUnit
    let live: Bool
    let demo: ExerciseDemo?
    let previous: [LiftSet]
    let timedSetID: UUID?
    var toggleTimer: (DraftSet) -> Void
    let first: Bool
    let last: Bool
    var move: (Int) -> Void
    var remove: () -> Void
    var rest: (DraftSet, Int) -> Void
    @State private var addingNote = false

    var body: some View {
        VStack(alignment: .leading, spacing: 9) {
            HStack(spacing: 8) {
                TextField("Exercise", text: $exercise.name, axis: .vertical)
                    .font(.headline).lineLimit(1...3)
                Menu {
                    ForEach([0, 10, 15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300], id: \.self) { seconds in
                        Button(seconds == 0 ? "Rest off" : seconds.clockText) { exercise.restSeconds = seconds }
                    }
                } label: {
                    Text(exercise.restSeconds > 0 ? "Rest " + exercise.restSeconds.clockText : "Rest off")
                        .font(.caption.weight(.medium).monospacedDigit()).foregroundStyle(Color.muted)
                        .fixedSize().frame(minHeight: 40)
                }.accessibilityLabel("Rest between sets")
                Menu {
                    Button("Add note", systemImage: "note.text") { addingNote = true }
                    if !first { Button("Move up", systemImage: "arrow.up") { move(-1) } }
                    if !last { Button("Move down", systemImage: "arrow.down") { move(1) } }
                    Button("Remove exercise", systemImage: "trash", role: .destructive, action: remove)
                } label: {
                    Image(systemName: "ellipsis").frame(width: 32, height: 40)
                }.accessibilityLabel("Exercise options")
            }
            HStack(spacing: 12) {
                FormGuideButton(name: exercise.name)
                if let demo { DemoButton(demo: demo) }
                MuscleButton(names: [exercise.name])
            }
            if addingNote || !exercise.notes.isEmpty {
                TextField("Exercise note", text: $exercise.notes, axis: .vertical)
                    .font(.subheadline).foregroundStyle(Color.muted).padding(.bottom, 3)
            }
            if exercise.name.nonempty == nil || exercise.name.utf16.count > 120 || exercise.notes.utf16.count > 2000 {
                Hint(text: "Add a name up to 120 characters and keep notes under 2,000.")
            }
            HStack(spacing: 8) {
                Text("Set").frame(width: 31)
                if live { Text("Previous").frame(maxWidth: .infinity) }
                Text(exercise.isTimed ? "Seconds" : "Weight (\(unit.rawValue))")
                    .lineLimit(1).minimumScaleFactor(0.75).frame(maxWidth: .infinity)
                if !exercise.isTimed || live {
                    Text(exercise.isTimed ? "Timer" : "Reps").frame(maxWidth: .infinity)
                }
                if live { Image(systemName: "checkmark").frame(width: 40) }
            }
            .font(.caption.weight(.medium)).foregroundStyle(Color.muted)
            ForEach($exercise.sets) { $set in
                let setID = set.id
                let index = exercise.sets.firstIndex { $0.id == setID } ?? 0
                SetRow(set: $set, index: index, unit: unit, live: live,
                       previous: previous.indices.contains(index) ? previous[index] : nil,
                       timing: timedSetID == setID, toggleTimer: toggleTimer,
                       canRemove: exercise.sets.count > 1,
                       remove: {
                           var removed = set
                           removed.done = false
                           if live { rest(removed, exercise.restSeconds) }
                           exercise.sets.removeAll { $0.id == setID }
                       },
                       checked: { rest($0, exercise.restSeconds) })
            }
            if exercise.sets.count < 50 {
                Button { exercise.addSet() } label: {
                    Label("Add set", systemImage: "plus")
                        .font(.subheadline.weight(.medium)).frame(maxWidth: .infinity, minHeight: 40)
                        .background(.white.opacity(0.06), in: RoundedRectangle(cornerRadius: 11))
                }.padding(.top, 4)
            }
        }
        .buttonStyle(.plain).textFieldStyle(.plain)
        .padding(.horizontal, 14).padding(.top, 8).padding(.bottom, 14)
        .card(radius: 22)
    }
}

struct SetRow: View {
    @Binding var set: DraftSet
    let index: Int
    let unit: MassUnit
    let live: Bool
    let previous: LiftSet?
    let timing: Bool
    var toggleTimer: (DraftSet) -> Void
    let canRemove: Bool
    var remove: () -> Void
    var checked: (DraftSet) -> Void

    var body: some View {
        let valid = set.value(in: unit) != nil
        HStack(spacing: 8) {
            Menu {
                if let previous, !timing {
                    Button("Use previous set") { apply(previous) }
                }
                if canRemove { Button("Remove set", systemImage: "trash", role: .destructive, action: remove) }
            } label: {
                HStack(spacing: 2) {
                    Text(String(index + 1)).font(.subheadline.weight(.semibold))
                    if canRemove || (previous != nil && !timing) {
                        Image(systemName: "chevron.down").font(.system(size: 8, weight: .bold))
                            .foregroundStyle(Color.muted)
                    }
                }
                .lineLimit(1).minimumScaleFactor(0.7)
                .frame(width: 31, height: 44).contentShape(Rectangle())
            }
            .disabled(!canRemove && (previous == nil || timing))
            .accessibilityLabel("Set \(index + 1) options")
            if live {
                if let previous {
                    Button { apply(previous) } label: {
                        Text(previous.seconds.map { $0.clockText } ?? (unit.text(previous.kg) + " × " + String(previous.reps)))
                            .lineLimit(1).minimumScaleFactor(0.6).font(.caption.monospacedDigit())
                            .foregroundStyle(Color.muted).frame(maxWidth: .infinity, minHeight: 40)
                    }.disabled(timing).accessibilityHint("Copy the previous set")
                } else {
                    Text("—").font(.caption).foregroundStyle(Color.muted).frame(maxWidth: .infinity)
                }
            }
            if let seconds = Binding($set.seconds) {
                field("–", text: seconds, label: "Seconds", decimal: false).disabled(timing)
                if live {
                    Button { toggleTimer(set) } label: {
                        Image(systemName: timing ? "stop.fill" : "play.fill")
                            .font(.subheadline).foregroundStyle(Color.lime)
                            .frame(maxWidth: .infinity, minHeight: 40)
                            .background(Color.raised, in: RoundedRectangle(cornerRadius: 11))
                    }
                    .disabled(!valid || set.done)
                    .opacity(valid && !set.done ? 1 : 0.35)
                    .accessibilityLabel((timing ? "Cancel" : "Start") + " timer for set \(index + 1)")
                }
            } else {
                field("0", text: $set.load, label: "Weight " + unit.rawValue, decimal: true)
                field("–", text: $set.reps, label: "Reps", decimal: false)
            }
            if live {
                Button {
                    set.done.toggle()
                    checked(set)
                } label: {
                    Image(systemName: "checkmark").font(.body.bold())
                        .foregroundStyle(set.done ? Color.black : .white.opacity(0.6))
                        .frame(width: 40, height: 40)
                        .background(set.done ? Color.lime : Color.raised, in: RoundedRectangle(cornerRadius: 11))
                }
                .disabled(!valid && !set.done)
                .sensoryFeedback(.impact(weight: .light), trigger: set.done)
                .accessibilityLabel(set.done ? "Uncheck set \(index + 1)" : "Complete set \(index + 1)")
            }
        }
        .foregroundStyle(valid ? Color.white : .orange)
    }

    private func field(_ placeholder: String, text: Binding<String>, label: String, decimal: Bool) -> some View {
        TextField(placeholder, text: text)
            .numberPad(decimal: decimal).multilineTextAlignment(.center)
            .font(.body.weight(.medium).monospacedDigit()).minimumScaleFactor(0.65)
            .frame(maxWidth: .infinity, minHeight: 40)
            .background(Color.canvas.opacity(0.5), in: RoundedRectangle(cornerRadius: 10))
            .accessibilityLabel("Set \(index + 1) \(label)")
    }

    private func apply(_ previous: LiftSet) {
        var copy = DraftSet(previous, unit: unit)
        copy.id = set.id
        copy.done = set.done
        set = copy
    }
}
