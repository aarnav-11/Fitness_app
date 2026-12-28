import SwiftUI

struct MealsScreen: View {
    @Environment(AppStore.self) private var store

    var body: some View {
        @Bindable var store = store
        let day = store.mealDate
        let entries = store.entries.on(day)
        let meals = entries.meals
        NavigationStack {
            ScrollView {
                VStack(spacing: 15) {
                    ScreenHeader(title: "Nutrition") {
                        Button("Calendar") {
                            store.historyDate = day
                            store.tab = .history
                        }.font(.subheadline.weight(.medium)).foregroundStyle(Color.lime).frame(minHeight: 44)
                            .accessibilityLabel("Open nutrition calendar")
                        Button { store.panel = .meal(nil, day) } label: { RoundIcon(system: "plus") }
                            .accessibilityLabel("Log meal")
                    }
                    DayControl(day: $store.mealDate)
                    NutritionCard(totals: Nutrition(meals.compactMap(\.meal)), goals: store.journal.goals,
                                  workouts: entries.workouts.count, face: entries.contains(where: \.isFace)) {
                        store.panel = .goals
                    }
                    if meals.isEmpty {
                        MainAction(title: "Log meal") { store.panel = .meal(nil, day) }
                    } else {
                        SectionTitle(title: "Food log").padding(.top, 8)
                        ForEach(meals) { entry in
                            if let meal = entry.meal {
                                Button { store.panel = .meal(entry, entry.at) } label: {
                                    MealRow(meal: meal, time: entry.at)
                                }
                            }
                        }
                    }
                }
                .padding(.horizontal, 18).padding(.bottom, 24)
            }
            .buttonStyle(.plain)
            .background(Color.canvas)
            .refreshable { await store.sync() }
        }
    }
}

struct NutritionCard: View {
    let totals: Nutrition
    let goals: Goals
    let workouts: Int
    let face: Bool
    var edit: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            VStack(alignment: .leading, spacing: 9) {
                HStack {
                    Text("Calories").font(.headline)
                    Spacer()
                    Button(action: edit) {
                        Text(goals.calories == nil ? "Set goals" : "Edit goals")
                            .font(.subheadline.weight(.medium)).foregroundStyle(Color.lime)
                    }
                }
                HStack(alignment: .firstTextBaseline, spacing: 7) {
                    Text(totals.calories.formatted(.number.precision(.fractionLength(0))))
                        .font(.system(size: 44, weight: .semibold, design: .rounded)).tracking(-1)
                    if let target = goals.calories {
                        Text("/ " + target.formatted(.number.precision(.fractionLength(0))) + " kcal")
                            .font(.headline).foregroundStyle(Color.muted)
                    } else {
                        Text("kcal").font(.title3.weight(.medium)).foregroundStyle(Color.muted)
                    }
                }.lineLimit(1).minimumScaleFactor(0.58)
                if let target = goals.calories {
                    ProgressView(value: min(totals.calories, target), total: target)
                        .progressViewStyle(GoalBar(color: .lime))
                        .accessibilityLabel("Calorie goal")
                    let difference = target - totals.calories
                    Text(abs(difference).formatted(.number.precision(.fractionLength(0))) + (difference < 0 ? " kcal over goal" : " kcal left"))
                        .font(.subheadline).foregroundStyle(Color.muted)
                }
            }
            Divider()
            MacroSummary(macros: totals.macros(toward: goals), workouts: workouts, face: face)
        }
        .padding(20).card()
    }

}

extension MacroProgress {
    var gramText: Text {
        let goal = target.map { " / " + $0.number } ?? ""
        return Text(grams.number) + Text(goal + " g").foregroundColor(.muted).fontWeight(.regular)
    }
}

struct MacroSummary: View {
    @Environment(\.progressDesign) private var design
    let macros: [MacroProgress]
    let workouts: Int
    let face: Bool

    var body: some View {
        VStack(spacing: 16) {
            ProgressMark(macros: macros, workout: workouts > 0, face: face, large: true)
                .frame(maxHeight: design.shape.wide ? nil : 160)
                .accessibilityElement()
                .accessibilityLabel((face ? "Face done, " : "Face pending, ") + workouts.counted("workout") + " logged")
            HStack(alignment: .top, spacing: 5) {
                ForEach(macros.indices, id: \.self) { index in
                    let macro = macros[index]
                    VStack(spacing: 3) {
                        Text(macro.name).font(.subheadline.weight(.semibold)).foregroundStyle(design[index])
                        macro.gramText.font(.system(.headline, design: .rounded))
                        if macro.over > 0 {
                            Text(macro.over.number + " g over").font(.caption).foregroundStyle(Color.muted)
                        }
                    }
                    .frame(maxWidth: .infinity)
                    .accessibilityElement(children: .combine)
                }
            }.lineLimit(1).minimumScaleFactor(0.65)
        }
    }
}

private struct GoalBar: ProgressViewStyle {
    let color: Color

    func makeBody(configuration: Configuration) -> some View {
        GeometryReader { proxy in
            Capsule().fill(.white.opacity(0.13)).overlay(alignment: .leading) {
                Capsule().fill(color).frame(width: proxy.size.width * (configuration.fractionCompleted ?? 0))
            }
        }
        .frame(height: 5)
    }
}

struct MealRow: View {
    let meal: Meal
    let time: Date
    var body: some View {
        VStack(alignment: .leading, spacing: 9) {
            HStack(alignment: .firstTextBaseline) {
                Text(meal.name).font(.headline).multilineTextAlignment(.leading)
                Spacer()
                Text(meal.calories.number + " kcal").font(.subheadline.weight(.medium)).fixedSize()
                Chevron()
            }
            Text("\(meal.protein.number)g protein · \(meal.carbs.number)g carbs · \(meal.fat.number)g fat")
                .font(.subheadline).foregroundStyle(Color.muted).multilineTextAlignment(.leading)
            HStack(spacing: 6) {
                Text(time, style: .time)
                if meal.estimated { Text("·  Estimated") }
            }
            .font(.caption).foregroundStyle(Color.muted)
        }
        .padding(17).card(radius: 21)
        .accessibilityElement(children: .combine)
    }
}
