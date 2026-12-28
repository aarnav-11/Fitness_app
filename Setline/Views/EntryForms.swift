import SwiftUI

struct MealForm: View {
    @Environment(AppStore.self) private var store
    let entry: Entry?
    @State private var meal: MealFields
    @State private var date: Date
    @State private var query = ""
    @FocusState private var searching: Bool
    @State private var food: Food?
    @State private var portion: Food.Portion?
    @State private var quantity = ""

    init(entry: Entry?, day: Date) {
        self.entry = entry
        _meal = State(initialValue: MealFields(entry?.meal))
        _date = State(initialValue: entry?.at ?? day.atCurrentTime)
    }

    private var recent: [Meal] {
        var seen = Set<String>()
        return Array(store.entries.compactMap(\.meal).filter { seen.insert($0.name.lowercased()).inserted }.prefix(8))
    }

    var body: some View {
        let picking = !query.trimmed.isEmpty
        let valid = !picking && (food == nil || scaledMeal != nil)
        EntryForm(title: entry == nil ? "Log meal" : "Edit meal", entry: picking ? nil : entry,
                  value: valid ? meal.value.map(Entry.Content.meal) : nil, date: date) {
            Section {
                HStack {
                    Image(systemName: "magnifyingglass").foregroundStyle(Color.muted)
                    TextField("Search foods or brands", text: $query, prompt: Text("Search foods or brands"))
                        .labelsHidden().focused($searching).autocorrectionDisabled().submitLabel(.search)
                    if !query.isEmpty {
                        Button { query = "" } label: {
                            Image(systemName: "xmark.circle.fill").foregroundStyle(Color.muted)
                        }.buttonStyle(.plain).accessibilityLabel("Clear search")
                    }
                }
            }
            if picking {
                FoodResults(query: query.trimmed, choose: choose).id(query.trimmed)
            } else {
                mealDetails
            }
        }
    }

    private var scaledMeal: Meal? {
        guard let quantity = quantity.decimal else { return nil }
        return food?.meal(quantity: quantity, portion: portion)
    }

    private func choose(_ item: Food?) {
        searching = false
        food = item
        if let item {
            setPortion(item.portions.first)
        } else {
            meal = MealFields()
            meal.name = String(query.trimmed.prefix(120))
        }
        query = ""
    }

    private func setPortion(_ size: Food.Portion?) {
        portion = size
        setQuantity(size == nil ? "100" : "1")
    }

    private func setQuantity(_ text: String) {
        quantity = text
        if let scaledMeal { meal = MealFields(scaledMeal) }
    }

    @ViewBuilder private var mealDetails: some View {
        if let food {
            Section {
                if !food.portions.isEmpty {
                    Picker("Portion", selection: Binding(get: { portion }, set: setPortion)) {
                        ForEach(food.portions, id: \.self) { size in
                            Text("\(size.label) (\(size.size.number) \(food.unit))").tag(Optional(size))
                        }
                        Text(food.unit == "g" ? "Grams" : "Milliliters").tag(nil as Food.Portion?)
                    }
                }
                AmountRow("Quantity", portion == nil ? food.unit : "", Binding(get: { quantity }, set: setQuantity))
            } header: {
                Text(food.name)
            } footer: {
                if scaledMeal == nil {
                    Text("Enter a positive quantity for this portion.")
                } else {
                    Text(food.id.first?.isLetter == true ? "Indian Nutrient Databank · Recipe estimate" : "USDA FoodData Central")
                }
            }
        } else if entry == nil, let slot = ReminderKind.meal(at: Calendar.current.component(.hour, from: date)) {
            let suggestions = store.entries.suggestedMeals(at: date)
            if !suggestions.isEmpty {
                Section("Often at \(slot.rawValue)") {
                    ForEach(suggestions, id: \.name) { item in
                        Button { meal = MealFields(item) } label: {
                            HStack {
                                Text(item.name).multilineTextAlignment(.leading)
                                Spacer()
                                Text(item.calories.number + " kcal").font(.subheadline).foregroundStyle(Color.muted)
                            }
                        }.accessibilityHint("Fill in the meal for review")
                    }
                }
            }
        }
        Section {
            if entry == nil && !recent.isEmpty {
                Menu("Use a recent meal") {
                    ForEach(recent, id: \.name) { item in
                        Button(item.name) { food = nil; meal = MealFields(item) }
                    }
                }
            }
            TextField("Meal name", text: $meal.name)
            DatePicker("Time", selection: $date, in: Date.logRange)
        }
        Section {
            AmountRow("Calories", "kcal", $meal.calories)
            AmountRow("Protein", "g", $meal.protein)
            AmountRow("Carbs", "g", $meal.carbs)
            AmountRow("Fat", "g", $meal.fat)
        } footer: {
            Text("Enter a name and calories. Blank macros count as zero.")
        }
    }
}

private struct FoodResults: View {
    let query: String
    let choose: (Food?) -> Void
    @State private var matches: [Food]?
    @State private var limit = 20
    @State private var failed = false

    var body: some View {
        Section {
            if let matches {
                ForEach(matches.prefix(limit)) { food in
                    let size = food.portions.first?.size ?? 100
                    let factor = size / 100
                    let measurement = "\(size.number) \(food.unit)"
                    let serving = food.portions.first.map { "1 \($0.label) (\(measurement))" } ?? measurement
                    let protein = (food.protein * factor).number
                    let carbs = (food.carbs * factor).number
                    let fat = (food.fat * factor).number
                    Button { choose(food) } label: {
                        VStack(alignment: .leading, spacing: 5) {
                            HStack(alignment: .firstTextBaseline) {
                                Text(food.name).fontWeight(.medium)
                                Spacer()
                                Text("\((food.calories * factor).number) kcal")
                                    .font(.subheadline.weight(.semibold)).foregroundStyle(Color.lime).fixedSize()
                            }
                            Text("\(serving) · P \(protein) g · C \(carbs) g · F \(fat) g")
                                .font(.caption).foregroundStyle(Color.muted)
                                .accessibilityLabel("\(serving), protein \(protein) g, carbs \(carbs) g, fat \(fat) g")
                        }.multilineTextAlignment(.leading)
                    }.buttonStyle(.plain)
                }
                if matches.count > limit { Button("Show more foods") { limit += 20 } }
                if matches.isEmpty {
                    Text(failed ? "Food search is unavailable." : "No matching foods.").foregroundStyle(Color.muted)
                    Button("Enter manually") { choose(nil) }
                }
            } else {
                ProgressView("Searching foods")
            }
        }
        .task(id: limit) {
            do {
                try await Task.sleep(for: .milliseconds(120))
                matches = try await Food.search(query, limit: limit + 1)
            } catch {
                guard !Task.isCancelled else { return }
                failed = true
                matches = []
            }
        }
    }
}

struct WeightForm: View {
    let entry: Entry?
    @State private var date: Date
    @State private var amount: String
    @State private var unit: MassUnit

    init(entry: Entry?, day: Date, unit: MassUnit) {
        self.entry = entry
        _date = State(initialValue: entry?.at ?? day.atCurrentTime)
        _amount = State(initialValue: entry?.weight.map(unit.text) ?? "")
        _unit = State(initialValue: unit)
    }

    private var value: Entry.Content? {
        guard let input = amount.decimal else { return nil }
        let kg = unit.kilograms(input)
        guard kg > 0, kg <= 5000 else { return nil }
        if let original = entry?.weight, unit.text(original) == amount { return .weight(WeighIn(kg: original)) }
        return .weight(WeighIn(kg: kg))
    }

    var body: some View {
        EntryForm(title: entry == nil ? "Log weight" : "Edit weight", entry: entry, value: value, date: date) {
            Section {
                Picker("Unit", selection: $unit) {
                    ForEach(MassUnit.allCases, id: \.self) { Text($0.rawValue).tag($0) }
                }
                .pickerStyle(.segmented)
                .onChange(of: unit) { old, new in
                    if let input = amount.decimal { amount = new.text(old.kilograms(input)) }
                }
                AmountRow("Body weight", unit.rawValue, $amount)
                DatePicker("Time", selection: $date, in: Date.logRange)
            }
        }
    }
}

struct GoalsForm: View {
    @State private var goals: GoalFields
    let unit: MassUnit

    init(_ initial: Goals, unit: MassUnit) {
        self.unit = unit
        _goals = State(initialValue: GoalFields(initial, unit: unit))
    }

    var body: some View {
        EntryForm(title: "Goals", entry: Entry(.goals(goals.initial)), value: goals.value.map(Entry.Content.goals), date: Date()) {
            Section("Training") {
                AmountRow("Workouts per week", "", $goals.workouts, decimal: false)
                AmountRow("Target weight", unit.rawValue, $goals.weight)
            }
            Section {
                AmountRow("Calories", "kcal", $goals.calories)
                AmountRow("Protein", "g", $goals.protein)
                AmountRow("Carbs", "g", $goals.carbs)
                AmountRow("Fat", "g", $goals.fat)
            } header: {
                Text("Daily nutrition")
            } footer: {
                Text("Leave a goal blank to clear it.")
                if goals.value == nil { Text("Goals must be positive. Choose 1 to 21 workouts per week.") }
            }
        }
    }
}

struct AmountRow: View {
    let label: String
    let unit: String
    @Binding var amount: String
    @ScaledMetric private var unitWidth: CGFloat = 36
    let decimal: Bool

    init(_ label: String, _ unit: String, _ amount: Binding<String>, decimal: Bool = true) {
        self.label = label
        self.unit = unit
        _amount = amount
        self.decimal = decimal
    }

    var body: some View {
        HStack {
            Text(label).layoutPriority(1)
            Spacer(minLength: 8)
            TextField("—", text: $amount)
                .numberPad(decimal: decimal).multilineTextAlignment(.trailing)
                .accessibilityLabel(label + " " + unit)
            if !unit.isEmpty {
                Text(unit).foregroundStyle(Color.muted).frame(width: unitWidth, alignment: .leading)
            }
        }
    }
}

private struct EntryForm<Fields: View>: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    let title: String
    let entry: Entry?
    let value: Entry.Content?
    let date: Date
    @ViewBuilder var fields: Fields
    @State private var deleting = false

    var body: some View {
        NavigationStack {
            Form {
                fields
                if let entry, entry.id != "goals" {
                    Section { Button("Delete entry", role: .destructive) { deleting = true } }
                }
            }
            .formBackground().pageTitle(title).keyboardDone()
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        guard let value else { return }
                        var next = entry ?? Entry(value)
                        next.content = value
                        next.at = date
                        if store.save(next, replacing: entry) { dismiss() }
                    }
                    .disabled(value == nil)
                }
            }
            .confirmationDialog("Delete this entry?", isPresented: $deleting, titleVisibility: .visible) {
                Button("Delete", role: .destructive) {
                    if let entry { store.remove(entry) }
                    dismiss()
                }
            }
        }
    }
}

private extension Date {
    var atCurrentTime: Date {
        let now = Date()
        if Calendar.current.isDateInToday(self) { return now }
        let time = Calendar.current.dateComponents([.hour, .minute], from: now)
        return Calendar.current.date(bySettingHour: time.hour!, minute: time.minute!, second: 0, of: self) ?? self
    }
}
