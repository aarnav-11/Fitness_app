import SwiftUI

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
        }
        .padding(.horizontal, 20)
        .background(Color.canvas)
        .keyboardDone()
        .sheet(isPresented: $connecting, onDismiss: {
            if store.connection != nil && draft.targets.initial != store.journal.goals {
                let current = draft.current
                draft = SetupDraft(unit: draft.unit, goals: store.journal.goals)
                draft.current = current
            }
        }) {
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
