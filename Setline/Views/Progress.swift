import SwiftUI
import Charts

struct ProgressScreen: View {
    @Environment(AppStore.self) private var store

    var body: some View {
        let workouts = store.entries.workouts
        let weights = store.entries.weights
        let records = workouts.bestLifts
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    ScreenHeader(title: "Progress") {
                        Button("Goals") { store.panel = .goals }
                            .font(.subheadline.weight(.medium)).foregroundStyle(Color.lime).frame(minHeight: 44)
                            .accessibilityLabel("Edit goals")
                        Button { store.panel = .weight(nil, Date()) } label: { RoundIcon(system: "plus") }
                            .accessibilityLabel("Log weight")
                    }
                    WeightChart(weights: weights, unit: store.unit, target: store.journal.goals.targetWeightKg)
                        .id(store.today)
                    if !weights.isEmpty {
                        NavigationLink {
                            List(weights) { entry in
                                if let kg = entry.weight {
                                    Button { store.panel = .weight(entry, entry.at) } label: {
                                        WeightRow(kg: kg, at: entry.at, unit: store.unit)
                                    }.buttonStyle(.plain)
                                }
                            }
                            .formBackground().pageTitle("Weight history")
                        } label: {
                            HStack {
                                Text("Weight history").font(.headline)
                                Spacer()
                                Chevron()
                            }.padding(.horizontal, 18).padding(.vertical, 16).card(radius: 19)
                        }
                    }
                    VolumeChart(workouts: workouts, unit: store.unit, now: Date()).id(store.today)
                    SectionTitle(title: "Personal bests").padding(.top, 8)
                    if records.isEmpty {
                        Hint(text: "Your best sets will appear here after your first workout.")
                    } else {
                        VStack(spacing: 0) {
                            ForEach(records, id: \.name) { item in
                                HStack {
                                    Text(item.name).font(.body.weight(.medium))
                                    Spacer()
                                    Text(item.set.kg == 0 ? item.set.reps.counted("rep") :
                                            "\(store.unit.text(item.set.kg)) \(store.unit.rawValue) × \(item.set.reps)")
                                        .font(.subheadline.monospacedDigit()).foregroundStyle(Color.muted)
                                }
                                .padding(.vertical, 16)
                                if item.name != records.last?.name { Divider() }
                            }
                        }
                        .padding(.horizontal, 17).card(radius: 22)
                    }
                }
                .padding(.horizontal, 18).padding(.bottom, 24)
            }
            .buttonStyle(.plain).background(Color.canvas)
            .refreshable { await store.sync() }
        }
    }
}

struct WeightChart: View {
    let weights: [Entry]
    let unit: MassUnit
    let target: Double?

    var body: some View {
        let recent = weights.lastDays(30, through: Date()).reversed()
        let values = recent.compactMap { $0.weight.map(unit.display) }
        VStack(alignment: .leading, spacing: 15) {
            HStack {
                Text("Body weight").font(.headline)
                Spacer()
                Text("Last 30 days").font(.caption).foregroundStyle(Color.muted)
            }
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                Text(weights.first?.weight.map(unit.text) ?? "—")
                    .font(.system(size: 38, weight: .semibold, design: .rounded))
                Text(unit.rawValue).font(.title3).foregroundStyle(Color.muted)
                Spacer()
                if let target {
                    Text("Goal \(unit.text(target)) \(unit.rawValue)").font(.subheadline).foregroundStyle(Color.muted)
                }
            }.lineLimit(1).minimumScaleFactor(0.65)
            if let low = values.min(), let high = values.max(), values.count > 1 {
                let pad = max(1, (high - low) * 0.15)
                Chart(Array(recent)) { entry in
                    if let kg = entry.weight {
                        LineMark(x: .value("Date", entry.at), y: .value(unit.rawValue, unit.display(kg)))
                            .foregroundStyle(Color.lime).lineStyle(StrokeStyle(lineWidth: 2.5))
                        PointMark(x: .value("Date", entry.at), y: .value(unit.rawValue, unit.display(kg)))
                            .foregroundStyle(Color.lime).symbolSize(22)
                    }
                }
                .chartYScale(domain: (low - pad)...(high + pad))
                .frame(height: 140)
                .accessibilityLabel("Body weight history")
            } else {
                Hint(text: "Add two weigh-ins in the last 30 days to see your trend.")
            }
        }
        .padding(19).card()
    }
}

struct VolumeChart: View {
    let workouts: [Entry]
    let unit: MassUnit
    let now: Date

    var body: some View {
        let week = workouts.lastDays(7, through: now)
        let days = (-6...0).map { Calendar.current.date(byAdding: .day, value: $0, to: now)! }
        let loads = days.map { unit.display(week.on($0).volume) }
        let peak = max(1, loads.max() ?? 0)
        VStack(alignment: .leading, spacing: 16) {
            HStack {
                Text("Volume lifted").font(.headline)
                Spacer()
                Text("Last 7 days").font(.caption).foregroundStyle(Color.muted)
            }
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                Text(unit.display(week.volume).formatted(.number.precision(.fractionLength(0))))
                    .font(.system(.largeTitle, design: .rounded, weight: .semibold))
                Text(unit.rawValue).foregroundStyle(Color.muted)
            }
            HStack(alignment: .bottom, spacing: 12) {
                ForEach(days.indices, id: \.self) { index in
                    VStack(spacing: 9) {
                        RoundedRectangle(cornerRadius: 5, style: .continuous)
                            .fill(loads[index] == 0 ? Color.white.opacity(0.15) : .lime)
                            .frame(height: max(4, 86 * loads[index] / peak))
                        Text(days[index], format: .dateTime.weekday(.narrow))
                            .font(.caption).foregroundStyle(Color.muted)
                    }
                    .frame(maxWidth: .infinity)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(days[index].formatted(date: .complete, time: .omitted))
                    .accessibilityValue(loads[index].number + " " + unit.rawValue)
                }
            }.frame(height: 115, alignment: .bottom)
        }
        .padding(19).card()
    }
}

struct WeightRow: View {
    let kg: Double
    let at: Date
    let unit: MassUnit

    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 5) {
                Text("Body weight").font(.headline)
                Text(at.formatted(date: .abbreviated, time: .shortened))
                    .font(.caption).foregroundStyle(Color.muted)
            }
            Spacer()
            Text(unit.text(kg) + " " + unit.rawValue).font(.headline.monospacedDigit())
            Chevron()
        }
    }
}
