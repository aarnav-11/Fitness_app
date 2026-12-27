import SwiftUI

struct TrainingDetail: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    var entry: Entry?
    let training: Training
    @State private var confirmDelete = false

    private var record: Entry? { entry.flatMap { store.journal.entry($0.id) } }
    private var workout: Bool { entry?.workout != nil }
    private var plan: Training { record?.workout ?? record?.routine ?? training }
    private var preset: CreatorPreset? { CreatorPreset.source(plan.sourceURL) }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                VStack(alignment: .leading, spacing: 4) {
                    if entry == nil, let preset { Hint(text: preset.creator) }
                    Text(entry == nil ? preset?.title ?? plan.name : plan.name)
                        .font(.largeTitle.bold()).tracking(-1)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                metadata
                MuscleButton(names: plan.exercises.map(\.name), summary: true)
                if let notes = plan.notes?.nonempty { Text(notes).foregroundStyle(Color.muted) }
                if let source = plan.sourceURL, let url = URL(string: source), url.scheme == "https" {
                    Link(destination: url) {
                        Text((preset?.sourceLabel ?? url.host ?? "Source") + " ↗")
                            .font(.subheadline.weight(.medium)).lineLimit(1)
                    }
                }
                if store.active == nil {
                    MainAction(title: workout ? "Repeat workout" : "Start workout") {
                        store.start(plan, routineID: workout ? plan.routineID : record?.id)
                    }
                } else {
                    MainAction(title: "Resume current workout") { store.showWorkout = true }
                }
                if let record, !workout {
                    Button {
                        store.panel = .schedule(record)
                    } label: {
                        HStack {
                            Text("Schedule")
                            Spacer()
                            if let day = plan.scheduledDays?.first(where: { $0 >= Date().dayKey() }) {
                                Text(day).foregroundStyle(Color.muted).font(.subheadline)
                            }
                            Chevron()
                        }
                        .padding(16).card(radius: 18)
                    }.buttonStyle(.plain)
                } else {
                    Button { store.panel = .routine(nil, plan.asRoutine) } label: {
                        Text("Save as routine")
                            .font(.subheadline.weight(.semibold)).frame(maxWidth: .infinity, minHeight: 38)
                    }
                }
                ForEach(Array(plan.exercises.enumerated()), id: \.offset) { _, exercise in
                    ExerciseSummary(exercise: exercise, unit: store.unit,
                                    demo: exercise.youtube?.demo(for: exercise.name) ?? preset?.demo(for: exercise.name),
                                    compact: entry == nil && preset != nil,
                                    filmed: entry == nil && preset?.loggingDefaults == true)
                }
                if record != nil {
                    Button(workout ? "Delete workout" : "Delete routine", role: .destructive) { confirmDelete = true }
                        .frame(maxWidth: .infinity, minHeight: 46)
                }
            }
            .padding(.horizontal, 18).padding(.bottom, 22)
        }
        .background(Color.canvas)
        .pageTitle(workout ? "Workout" : (entry == nil ? "Preset" : "Routine"))
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                Button("Edit") {
                    if let record, workout { store.panel = .editWorkout(record) }
                    else { store.panel = .routine(record, plan) }
                }
            }
        }
        .confirmationDialog("Delete “\(plan.name)”?", isPresented: $confirmDelete, titleVisibility: .visible) {
            Button("Delete", role: .destructive) {
                if let record { store.remove(record) }
                dismiss()
            }
        } message: {
            Text(workout ? "This also removes its sets from your history." : "Completed workouts will stay in your history.")
        }
    }

    @ViewBuilder private var metadata: some View {
        VStack(alignment: .leading, spacing: 7) {
            if let record, workout {
                Text(record.at.formatted(date: .abbreviated, time: .shortened))
                HStack(spacing: 14) {
                    if let seconds = plan.durationSeconds, seconds > 0 {
                        Text("Time " + seconds.clockText)
                    }
                    Text("Volume " + store.unit.text(plan.volume) + " " + store.unit.rawValue)
                }
            }
            if entry == nil && preset?.loggingDefaults == true {
                let kind = preset?.video == nil ? "Published program" : (preset?.source == nil ? "Filmed session" : "Creator video")
                Text(plan.exercises.count.counted("exercise") + "  ·  " + kind)
            } else {
                Text(plan.exercises.count.counted("exercise") + "  ·  " + plan.setCount.counted("set"))
            }
        }
        .font(.subheadline).foregroundStyle(Color.muted)
    }
}

struct ExerciseSummary: View {
    let exercise: Exercise
    let unit: MassUnit
    var demo: ExerciseDemo?
    var compact = false
    var filmed = false
    @State private var showMuscles = false

    private var scheme: String {
        let reps = exercise.sets.map { String($0.seconds ?? $0.reps) }
        let counts = Set(reps).count == 1 ? "\(reps.count) × " + (reps.first ?? "") : reps.joined(separator: " / ")
        let unit = exercise.sets.first?.seconds == nil ? " reps" : " sec"
        return counts + unit + " · " + (exercise.restSeconds == 0 ? "Rest off" : "Rest " + exercise.restSeconds.clockText)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                let mapped = !MuscleTargets([exercise.name]).primary.isEmpty
                Button { showMuscles = true } label: {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(exercise.name).font(.headline)
                        if compact && !filmed { Text(scheme).font(.subheadline).foregroundStyle(Color.muted) }
                    }.multilineTextAlignment(.leading).frame(minHeight: 44)
                }.buttonStyle(.plain).disabled(!mapped)
                    .accessibilityHint(mapped ? "Show muscles worked" : "")
                    .sheet(isPresented: $showMuscles) { MuscleDetail(names: [exercise.name]) }
                Spacer()
                FormGuideButton(name: exercise.name)
            }
            HStack {
                if let demo {
                    if filmed {
                        Link("Watch at " + demo.start.clockText + " ↗", destination: demo.watchURL)
                            .font(.subheadline.weight(.medium).monospacedDigit())
                            .foregroundStyle(Color.lime).frame(minHeight: 44)
                    } else {
                        DemoButton(demo: demo)
                    }
                }
                if !compact, exercise.restSeconds > 0 {
                    Text("Rest " + exercise.restSeconds.clockText)
                        .font(.caption.monospacedDigit()).foregroundStyle(Color.muted)
                }
            }
            if let notes = exercise.notes?.nonempty { Hint(text: notes) }
            if !compact {
                ForEach(Array(exercise.sets.enumerated()), id: \.offset) { index, set in
                    HStack {
                        Text("Set \(index + 1)").foregroundStyle(Color.muted)
                        Spacer()
                        if set.kg != 0 { Text(unit.text(set.kg) + " " + unit.rawValue + "  ×") }
                        Text(set.seconds.map { "\($0) sec" } ?? set.reps.counted("rep"))
                    }
                    .font(.subheadline.monospacedDigit())
                }
            }
        }.padding(18).card(radius: 21)
    }
}

struct ScheduleScreen: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    let entry: Entry
    @State private var date = Date()

    private var plan: Training? { store.journal.entry(entry.id)?.routine }

    var body: some View {
        NavigationStack {
            Form {
                if let plan {
                    Section(plan.name) {
                        DatePicker("Workout day", selection: $date, in: Calendar.current.startOfDay(for: Date())...,
                                   displayedComponents: .date)
                            .datePickerStyle(.graphical)
                        Button("Schedule workout") {
                            var next = plan
                            next.schedule(date)
                            if save(next) {
                                store.historyDate = date
                                dismiss()
                            }
                        }.disabled(plan.scheduledDays?.contains(date.dayKey()) == true)
                    }
                    let upcoming = (plan.scheduledDays ?? []).filter { $0 >= Date().dayKey() }
                    if !upcoming.isEmpty {
                        Section("Upcoming") {
                            ForEach(upcoming, id: \.self) { day in
                                HStack {
                                    Text(day)
                                    Spacer()
                                    Button("Remove", role: .destructive) {
                                        var next = plan
                                        next.scheduledDays?.removeAll { $0 == day }
                                        _ = save(next)
                                    }
                                }
                            }
                        }
                    }
                }
            }
            .formBackground().pageTitle("Schedule")
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
        }
    }

    private func save(_ plan: Training) -> Bool {
        var next = entry
        next.content = .routine(plan)
        return store.save(next)
    }
}

struct ExercisePicker: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var query = ""
    let selected: [String]
    var add: (Exercise) -> Void

    var body: some View {
        let recent = store.entries.flatMap { ($0.workout ?? $0.routine)?.exercises.map(\.name) ?? [] }
        let options = Training.exerciseNames.union(recent)
        let picks = query.trimmed.isEmpty ? store.entries.suggestedExercises(after: selected, at: Date()) : []
        let suggested = Set(picks.map { $0.trimmed.lowercased() })
        let filtered = options.filter {
            query.trimmed.isEmpty ? !suggested.contains($0.trimmed.lowercased()) : $0.localizedCaseInsensitiveContains(query.trimmed)
        }.sorted()
        NavigationStack {
            List {
                if !picks.isEmpty {
                    Section(selected.last.map { "Often after " + $0 } ?? "Often first") {
                        ForEach(picks, id: \.self) { exerciseRow($0) }
                    }
                }
                if let name = query.nonempty, name.utf16.count <= 120,
                   !options.contains(where: { $0.caseInsensitiveCompare(name) == .orderedSame }) {
                    exerciseRow(name, create: true)
                }
                Section("Exercises") {
                    ForEach(filtered, id: \.self) { name in
                        exerciseRow(name)
                    }
                }
            }
            .formBackground()
            .searchable(text: $query, prompt: "Find or create an exercise")
            .pageTitle("Add exercise")
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
        }
    }

    private func exerciseRow(_ name: String, create: Bool = false) -> some View {
        HStack {
            Button { select(name) } label: {
                Label(create ? "Add “\(name)”" : name, systemImage: "plus")
                    .foregroundStyle(create ? Color.lime : .white)
                    .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                    .contentShape(Rectangle())
            }.buttonStyle(.plain)
            FormGuideButton(name: name)
        }
    }

    private func select(_ name: String) {
        let sets = store.entries.previousSets(for: name) ?? Array(repeating: LiftSet(kg: 0, reps: 8), count: 3)
        add(Exercise(name: name, sets: sets))
        dismiss()
    }
}
