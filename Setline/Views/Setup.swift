import SwiftUI

struct AccountScreen: View {
    @Environment(AppStore.self) private var store
    @State private var email = ""
    @State private var error: String?
    @FocusState private var focused: Bool
    var fromSettings = false
    let close: () -> Void

    var body: some View {
        let editing = store.journal.accountEmail != nil
        VStack(spacing: 0) {
            HStack {
                Text("Setline").font(.title2.bold().italic()).tracking(-0.8).foregroundStyle(Color.lime)
                Spacer()
                Button(fromSettings ? "Cancel" : "Skip for now", action: close)
                    .font(.subheadline).foregroundStyle(Color.muted).frame(minHeight: 44)
            }
            .padding(.vertical, 12)
            GeometryReader { space in
                ScrollView {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(editing ? "Edit email" : "Create account")
                            .font(.largeTitle.bold()).tracking(-1.2).accessibilityAddTraits(.isHeader)
                        Text(store.connection == nil
                             ? "Your journal stays on this iPhone until you connect a server."
                             : "This email will be linked to your connected journal when it syncs.")
                            .foregroundStyle(Color.muted).padding(.top, 8)
                        Text("Email address").font(.subheadline.weight(.medium)).padding(.top, 32)
                        TextField("you@example.com", text: $email)
                            .accessibilityLabel("Email address")
                            .autocorrectionDisabled()
                            #if os(iOS)
                            .textContentType(.emailAddress).keyboardType(.emailAddress)
                            .textInputAutocapitalization(.never)
                            #endif
                            .focused($focused).submitLabel(.continue).onSubmit(save)
                            .onChange(of: email) { _, _ in error = nil }
                            .textFieldStyle(.plain).padding(.horizontal, 16).frame(minHeight: 56)
                            .card(radius: 17)
                            .overlay(RoundedRectangle(cornerRadius: 17, style: .continuous)
                                .strokeBorder(error != nil ? Color.orange : focused ? Color.lime : .clear))
                            .padding(.top, 10)
                        if let error {
                            Text(error).font(.footnote).foregroundStyle(.orange).padding(.top, 8)
                        }
                        MainAction(title: editing ? "Save email" : "Create account", action: save)
                            .disabled(store.isSyncing).padding(.top, 20)
                    }
                    .padding(.vertical, 20)
                    .frame(minHeight: space.size.height * 0.85)
                }
                .scrollDismissesKeyboard(.interactively)
            }
        }
        .padding(.horizontal, 24).background(Color.canvas)
        .onAppear { email = store.journal.accountEmail ?? "" }
    }

    private func save() {
        guard !store.isSyncing else { return }
        if store.saveAccount(email) {
            close()
        } else {
            error = store.message ?? "Enter a valid email address."
            focused = true
        }
    }
}

struct SetupScreen: View {
    @Environment(AppStore.self) private var store
    @State private var draft: SetupDraft
    @State private var step = 0
    @State private var connecting = false
    let close: () -> Void

    init(unit: MassUnit, goals: Goals, close: @escaping () -> Void) {
        _draft = State(initialValue: SetupDraft(unit: unit, goals: goals))
        self.close = close
    }

    var body: some View {
        let canContinue = step == 0 ? draft.trainingValid : draft.valid
        VStack(spacing: 0) {
            HStack {
                if step > 0 {
                    Button { step -= 1 } label: { Image(systemName: "chevron.left").frame(width: 44, height: 44) }
                        .accessibilityLabel("Back")
                }
                Text("Setline").font(.headline)
                Spacer()
                Button("Skip setup", action: close).font(.subheadline).foregroundStyle(Color.muted)
                    .frame(minHeight: 44)
            }
            .padding(.top, 6)
            HStack(spacing: 6) {
                ForEach(0..<3, id: \.self) { i in
                    Capsule().fill(i <= step ? Color.lime : .raised).frame(height: 3)
                }
            }
            .accessibilityElement(children: .ignore).accessibilityLabel("Step \(step + 1) of 3")
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    SetupFields(draft: $draft, step: step)
                    if step == 0 && store.connection == nil {
                        Button { connecting = true } label: {
                            Text("Connect an existing journal")
                                .font(.subheadline.weight(.medium)).foregroundStyle(Color.lime)
                                .frame(minHeight: 44)
                        }.buttonStyle(.plain)
                    }
                    if !canContinue {
                        Hint(text: step == 0 ? "Use positive weights and 1 to 21 workouts per week, or leave a field blank."
                                           : "Enter positive values or leave unused goals blank.")
                    }
                }
                .padding(.top, 30).padding(.bottom, 24)
            }
            .id(step)
            .scrollDismissesKeyboard(.interactively)
            MainAction(title: step == 2 ? "Save and finish" : "Continue") {
                if step < 2 { step += 1 }
                else if store.setUp(draft) { close() }
            }
            .disabled(!canContinue).opacity(canContinue ? 1 : 0.45)
            .padding(.vertical, 12)
            if step == 0 { AssistantLinks(afterConnect: refreshGoals) }
        }
        .padding(.horizontal, 20)
        .background(Color.canvas)
        .keyboardDone()
        .sheet(isPresented: $connecting, onDismiss: refreshGoals) {
            NavigationStack {
                Form { ConnectionSection() }
                    .formBackground().pageTitle("Connect journal")
                    .toolbar {
                        ToolbarItem(placement: .confirmationAction) {
                            Button("Done") { connecting = false }.disabled(store.isSyncing)
                        }
                    }
            }
            .interactiveDismissDisabled(store.isSyncing)
        }
    }

    private func refreshGoals() {
        if store.connection != nil && draft.targets.initial != store.journal.goals {
            let current = draft.current
            draft = SetupDraft(unit: draft.unit, goals: store.journal.goals)
            draft.current = current
        }
    }
}

struct SetupFields: View {
    @Binding var draft: SetupDraft
    let step: Int

    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            switch step {
            case 0:
                heading("Weight & training", "Choose your unit for body weight and lifts. Add a weigh-in and a weekly workout goal, or leave them blank.")
                Picker("Weight unit", selection: Binding(get: { draft.unit }, set: { draft.changeUnit($0) })) {
                    Text("Kilograms").tag(MassUnit.kg)
                    Text("Pounds").tag(MassUnit.lb)
                }.pickerStyle(.segmented)
                VStack(spacing: 0) {
                    AmountRow("Current weight", draft.unit.rawValue, $draft.current).frame(minHeight: 56)
                    Divider()
                    AmountRow("Goal weight", draft.unit.rawValue, $draft.targets.weight).frame(minHeight: 56)
                    Divider()
                    AmountRow("Workouts per week", "", $draft.targets.workouts, decimal: false).frame(minHeight: 56)
                }
                .textFieldStyle(.plain).padding(.horizontal, 16).card(radius: 21)
                Hint(text: "Your current weight is saved as a new weigh-in for today.")
            case 1:
                heading("Daily nutrition", "Enter your daily calorie target and macros in grams. You can track meals even if you skip these goals.")
                VStack(spacing: 0) {
                    AmountRow("Calories", "kcal", $draft.targets.calories).frame(minHeight: 56)
                    Divider()
                    AmountRow("Protein", "g", $draft.targets.protein).frame(minHeight: 56)
                    Divider()
                    AmountRow("Carbs", "g", $draft.targets.carbs).frame(minHeight: 56)
                    Divider()
                    AmountRow("Fat", "g", $draft.targets.fat).frame(minHeight: 56)
                }
                .textFieldStyle(.plain).padding(.horizontal, 16).card(radius: 21)
                Hint(text: "You’ll see your daily totals alongside these targets in Nutrition.")
            default:
                heading("Review your goals", "You can change these anytime in Settings.")
                VStack(spacing: 15) {
                    row("Weight unit", draft.unit.rawValue)
                    if !draft.current.isEmpty { row("Today’s weight", draft.current + " " + draft.unit.rawValue) }
                    if !draft.targets.weight.isEmpty { row("Goal weight", draft.targets.weight + " " + draft.unit.rawValue) }
                    if !draft.targets.workouts.isEmpty { row("Workouts per week", draft.targets.workouts) }
                    if !draft.targets.calories.isEmpty { row("Daily calories", draft.targets.calories + " kcal") }
                    if !draft.targets.protein.isEmpty { row("Protein", draft.targets.protein + " g") }
                    if !draft.targets.carbs.isEmpty { row("Carbs", draft.targets.carbs + " g") }
                    if !draft.targets.fat.isEmpty { row("Fat", draft.targets.fat + " g") }
                }
                .padding(18).card(radius: 21)
                Hint(text: "To log with ChatGPT or Claude, connect your server under Settings → Sync.")
            }
        }
    }

    private func heading(_ title: String, _ detail: String) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(title).font(.largeTitle.bold()).tracking(-1.2).accessibilityAddTraits(.isHeader)
            Text(detail).foregroundStyle(Color.muted).fixedSize(horizontal: false, vertical: true)
        }
    }

    private func row(_ name: String, _ value: String) -> some View {
        HStack {
            Text(name).foregroundStyle(Color.muted)
            Spacer()
            Text(value).fontWeight(.medium)
        }
    }
}

struct SuggestionsScreen: View {
    @Environment(AppStore.self) private var store
    var faceOnly = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                if !faceOnly {
                    if let goal = store.journal.goals.weeklyWorkouts,
                       let split = TrainingSplit.suggested(weeklyWorkouts: goal) {
                        SectionTitle(title: "Your week")
                        NavigationLink { SplitDetail(split: split) } label: {
                            VStack(alignment: .leading, spacing: 10) {
                                Label("Matches your goal of \(goal) workouts a week", systemImage: "calendar")
                                    .font(.subheadline.weight(.medium)).foregroundStyle(Color.lime)
                                HStack {
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text(split.title).font(.headline)
                                        Text(split.creator).font(.subheadline).foregroundStyle(Color.muted)
                                    }
                                    Spacer()
                                    Chevron()
                                }
                                HStack(spacing: 5) {
                                    ForEach(split.days.indices, id: \.self) { index in
                                        Capsule().fill(split.days[index] == "Rest" ? Color.muted.opacity(0.35) : Color.lime)
                                            .frame(height: 5)
                                    }
                                }.accessibilityHidden(true)
                                Hint(text: "Preview the workouts and choose a start date.")
                            }.padding(18).card(radius: 22)
                        }
                    }
                    SectionTitle(title: "Single workouts")
                    VStack(spacing: 0) {
                        ForEach(Training.presets.filter { ["Full body", "Bodyweight"].contains($0.name) }, id: \.name) { plan in
                            if plan.name == "Bodyweight" { Divider() }
                            NavigationLink { TrainingDetail(training: plan) } label: {
                                TrainingRow(training: plan, title: plan.name == "Full body" ? "Full body · Gym" : "Bodyweight · No equipment")
                            }
                        }
                    }.padding(.horizontal, 18).card(radius: 22)
                }
                if let library = FaceLibrary.shared {
                    FaceSuggestion(library: library)
                } else if faceOnly {
                    ContentUnavailableView("Facial exercises unavailable", systemImage: "face.smiling")
                }
            }.padding(18)
        }
        .buttonStyle(.plain).multilineTextAlignment(.leading)
        .background(Color.canvas).pageTitle("For you")
    }
}
