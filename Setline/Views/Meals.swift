import SwiftUI

struct MealsScreen: View {
    @Environment(AppStore.self) private var store

    var body: some View {
        @Bindable var store = store
        let day = store.mealDate
        let meals = store.entries.meals.on(day)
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
                    NutritionCard(totals: Nutrition(meals.compactMap(\.meal)), goals: store.journal.goals) {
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
            MacroSummary(macros: totals.macros(toward: goals))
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

extension Color {
    static let workoutRing = Color(red: 101 / 255, green: 215 / 255, blue: 1)
    static let faceRing = Color(red: 1, green: 139 / 255, blue: 191 / 255)
}

private let ringColors = [
    Color(red: 211 / 255, green: 250 / 255, blue: 114 / 255),
    Color(red: 182 / 255, green: 161 / 255, blue: 1),
    Color(red: 1, green: 167 / 255, blue: 120 / 255)
]

struct MacroSummary: View {
    let macros: [MacroProgress]
    var workouts: Int? = nil
    var face = false

    var body: some View {
        HStack(spacing: 20) {
            MacroRings(macros: macros, workout: workouts.map { $0 > 0 }, face: face)
                .frame(minWidth: 80, maxWidth: workouts == nil ? 126 : 150)
            VStack(alignment: .leading, spacing: 11) {
                if let workouts {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Exercise").font(.headline)
                        Label(workouts.counted("workout"), systemImage: "circle.righthalf.filled")
                            .foregroundStyle(Color.workoutRing)
                        Label(face ? "Face done" : "Face pending", systemImage: "circle.lefthalf.filled")
                            .foregroundStyle(Color.faceRing)
                    }.font(.subheadline.weight(.medium)).lineLimit(2).minimumScaleFactor(0.9)
                        .accessibilityElement(children: .combine)
                }
                ForEach(macros.indices, id: \.self) { index in
                    let macro = macros[index]
                    VStack(alignment: .leading, spacing: 2) {
                        Text(macro.name).font(.subheadline.weight(.semibold)).foregroundStyle(ringColors[index])
                        macro.gramText.font(.system(.headline, design: .rounded))
                        if macro.over > 0 {
                            Text(macro.over.number + " g over").font(.caption).foregroundStyle(Color.muted)
                        }
                    }.accessibilityElement(children: .combine)
                }
            }.lineLimit(1).minimumScaleFactor(0.65).frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

struct MacroRings: View {
    let macros: [MacroProgress]
    var workout: Bool? = nil
    var face = false

    var body: some View {
        Canvas { context, size in
            let side = min(size.width, size.height)
            let line = side * (workout == nil ? 0.105 : 0.09)
            let center = CGPoint(x: size.width / 2, y: size.height / 2)
            if let workout {
                for (start, color, done) in [(-90.0, Color.workoutRing, workout), (90.0, Color.faceRing, face)] {
                    var half = Path()
                    half.addArc(center: center, radius: (side - line) / 2,
                                startAngle: .degrees(start + 2), endAngle: .degrees(start + 178), clockwise: false)
                    context.stroke(half, with: .color(color.opacity(done ? 1 : 0.18)), lineWidth: line)
                }
            }
            for index in macros.indices {
                let level = index + (workout == nil ? 0 : 1)
                let radius = (side - line) / 2 - CGFloat(level) * line * 1.235
                let bounds = CGRect(x: center.x - radius, y: center.y - radius, width: radius * 2, height: radius * 2)
                context.stroke(Path(ellipseIn: bounds), with: .color(ringColors[index].opacity(0.15)), lineWidth: line)
                let fraction = macros[index].fraction
                guard fraction > 0 else { continue }
                var arc = Path()
                arc.addArc(center: center, radius: radius, startAngle: .degrees(-90),
                           endAngle: .degrees(fraction * 360 - 90), clockwise: false)
                context.stroke(arc, with: .color(ringColors[index]), style: StrokeStyle(lineWidth: line, lineCap: .round))
            }
        }
        .aspectRatio(1, contentMode: .fit)
        .accessibilityHidden(true)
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
