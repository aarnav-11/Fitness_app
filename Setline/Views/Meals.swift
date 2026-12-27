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
                                  workouts: entries.workouts.count, face: entries.contains { $0.content == .face }) {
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

extension Color {
    static let workoutTrack = Color(red: 101 / 255, green: 215 / 255, blue: 1)
    static let faceTrack = Color(red: 1, green: 139 / 255, blue: 191 / 255)
}

private let macroColors = [
    Color(red: 211 / 255, green: 250 / 255, blue: 114 / 255),
    Color(red: 182 / 255, green: 161 / 255, blue: 1),
    Color(red: 1, green: 167 / 255, blue: 120 / 255)
]

struct MacroSummary: View {
    let macros: [MacroProgress]
    let workouts: Int
    let face: Bool

    var body: some View {
        VStack(spacing: 16) {
            MacroPills(macros: macros, workout: workouts > 0, face: face, large: true)
                .overlay {
                    GeometryReader { bounds in
                        HStack(spacing: 0) {
                            status("Face", face ? "Done" : "Pending", .faceTrack)
                            Divider()
                            status("Workout", workouts > 0 ? "\(workouts) logged" : "Pending", .workoutTrack)
                        }
                        .frame(width: bounds.size.width * 0.59, height: bounds.size.height * 0.28)
                        .position(x: bounds.size.width / 2, y: bounds.size.height / 2)
                    }
                }
            HStack(alignment: .top, spacing: 5) {
                ForEach(macros.indices, id: \.self) { index in
                    let macro = macros[index]
                    VStack(spacing: 3) {
                        Text(macro.name).font(.subheadline.weight(.semibold)).foregroundStyle(macroColors[index])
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

    private func status(_ name: String, _ value: String, _ color: Color) -> some View {
        VStack(spacing: 2) {
            Text(name).font(.caption.weight(.medium)).foregroundStyle(color)
            Text(value).font(.caption2).foregroundStyle(Color.muted)
        }
        .frame(maxWidth: .infinity)
        .lineLimit(1).minimumScaleFactor(0.7)
        .accessibilityElement(children: .combine)
    }
}

struct MacroPills: View {
    let macros: [MacroProgress]
    let workout: Bool
    let face: Bool
    var large = false

    var body: some View {
        let width: CGFloat = large ? 312 : 236
        Canvas { context, size in
            context.scaleBy(x: size.width / width, y: size.height / 160)
            let left = CGPoint(x: 80, y: 80), right = CGPoint(x: width - 80, y: 80)
            let mid = width / 2
            for (center, color, done) in [(left, Color.faceTrack, face), (right, Color.workoutTrack, workout)] {
                let x = mid + (center == left ? -6 : 6)
                var half = Path()
                half.move(to: CGPoint(x: x, y: 6))
                half.addArc(center: center, radius: 74, startAngle: .degrees(-90),
                            endAngle: .degrees(90), clockwise: center == left)
                half.addLine(to: CGPoint(x: x, y: 154))
                context.stroke(half, with: .color(color.opacity(done ? 1 : 0.18)),
                               style: StrokeStyle(lineWidth: large ? 4 : 8, lineCap: .round))
            }

            for index in macros.indices {
                let radius: CGFloat = large ? 61 - CGFloat(index) * 15 : 57 - CGFloat(index) * 18
                let line: CGFloat = large ? 10 : 13
                let color = macroColors[index]
                // Start at the top center so every target reaches the halfway mark at the bottom center.
                var track = Path()
                track.move(to: CGPoint(x: mid, y: 80 - radius))
                track.addArc(center: right, radius: radius, startAngle: .degrees(-90), endAngle: .degrees(90), clockwise: false)
                track.addArc(center: left, radius: radius, startAngle: .degrees(90), endAngle: .degrees(270), clockwise: false)
                track.closeSubpath()
                context.stroke(track, with: .color(color.opacity(0.15)), lineWidth: line)
                let fraction = macros[index].fraction
                if fraction > 0 {
                    context.stroke(track.trimmedPath(from: 0, to: fraction), with: .color(color), lineWidth: line)
                }
            }
        }
        .aspectRatio(width / 160, contentMode: .fit)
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
