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
                    let chart = WeightChart(weights: weights, unit: store.unit, target: store.journal.goals.targetWeightKg)
                        .id(store.today)
                    if weights.isEmpty {
                        chart
                    } else {
                        NavigationLink {
                            List(weights) { entry in
                                if let kg = entry.weight {
                                    Button { store.panel = .weight(entry, entry.at) } label: {
                                        WeightRow(kg: kg, at: entry.at, unit: store.unit)
                                    }.buttonStyle(.plain)
                                }
                            }
                            .formBackground().pageTitle("Weight history")
                        } label: { chart }
                        .accessibilityHint("Open weight history")
                    }
                    VolumeChart(workouts: workouts, unit: store.unit, now: Date()).id(store.today)
                    SectionTitle(title: "Personal bests").padding(.top, 8)
                    if records.isEmpty {
                        Hint(text: "Your best sets will appear here after your first workout.")
                    } else {
                        VStack(spacing: 0) {
                            ForEach(records, id: \.name) { item in
                                NavigationLink {
                                    LiftHistory(record: item, unit: store.unit)
                                } label: {
                                    HStack(spacing: 12) {
                                        VStack(alignment: .leading, spacing: 4) {
                                            Text(item.name).font(.headline).multilineTextAlignment(.leading)
                                            Text(item.set.summary(store.unit))
                                                .font(.subheadline.monospacedDigit()).foregroundStyle(Color.muted)
                                        }
                                        Spacer(minLength: 0)
                                        if item.sessions.count > 1 {
                                            LiftTrend(record: item, unit: store.unit, compact: true)
                                                .frame(width: 74, height: 28).accessibilityHidden(true)
                                        }
                                        Chevron()
                                    }
                                    .padding(.vertical, 14).contentShape(Rectangle())
                                }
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

private extension LiftSet {
    func summary(_ unit: MassUnit) -> String {
        kg == 0 ? reps.counted("rep") : "\(unit.text(kg)) \(unit.rawValue) × \(reps)"
    }
}

struct LiftHistory: View {
    let record: LiftRecord
    let unit: MassUnit

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(record.name).font(.largeTitle.bold()).tracking(-1)
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        Text("Personal best").font(.headline)
                        Spacer()
                        Text(record.sessions.count.counted("session")).font(.caption).foregroundStyle(Color.muted)
                    }
                    Text(record.set.summary(unit))
                        .font(.system(.largeTitle, design: .rounded, weight: .semibold))
                        .lineLimit(1).minimumScaleFactor(0.6)
                    if record.sessions.count > 1 {
                        LiftTrend(record: record, unit: unit)
                    }
                }
                .padding(19).card()
                SectionTitle(title: "Sessions")
                LazyVStack(alignment: .leading, spacing: 0) {
                    ForEach(record.sessions) { session in
                        VStack(alignment: .leading, spacing: 6) {
                            HStack(alignment: .firstTextBaseline) {
                                Text(session.workout).font(.headline)
                                Spacer()
                                Text(session.at, format: .dateTime.day().month().year())
                                    .font(.caption).foregroundStyle(Color.muted)
                            }
                            Text(session.sets.map { $0.summary(unit) }.joined(separator: "  ·  "))
                                .font(.subheadline.monospacedDigit()).foregroundStyle(Color.muted)
                        }.padding(.vertical, 14)
                        if session.id != record.sessions.last?.id { Divider() }
                    }
                }
                .padding(.horizontal, 17).card(radius: 22)
            }
            .padding(.horizontal, 18).padding(.bottom, 24)
        }
        .background(Color.canvas).pageTitle("Exercise history")
    }
}

private struct LiftTrend: View {
    let record: LiftRecord
    let unit: MassUnit
    var compact = false
    @State private var selection: Int?

    var body: some View {
        let sessions = Array(record.sessions.prefix(compact ? 12 : record.sessions.count).reversed())
        let index = min(max(0, selection ?? sessions.count - 1), sessions.count - 1)
        let weighted = record.set.kg > 0
        let values = sessions.map { weighted ? unit.display($0.top.kg) : Double($0.top.reps) }
        let low = values.min() ?? 0
        let high = values.max() ?? 0
        let pad = max(1, (high - low) * 0.15)
        let trend = Chart(sessions.indices, id: \.self) { i in
            let x = PlottableValue.value("Session", i)
            let y = PlottableValue.value(weighted ? unit.rawValue : "Reps", values[i])
            AreaMark(x: x, yStart: .value("Base", low - pad), yEnd: y)
                .foregroundStyle(.linearGradient(colors: [.lime.opacity(0.22), .clear], startPoint: .top, endPoint: .bottom))
            LineMark(x: x, y: y)
                .foregroundStyle(Color.lime).lineStyle(StrokeStyle(lineWidth: compact ? 1.8 : 2.5, lineJoin: .round))
            if !compact && i == index {
                RuleMark(x: x).foregroundStyle(Color.lime.opacity(0.4))
                PointMark(x: x, y: y).symbolSize(65).foregroundStyle(Color.lime)
            }
        }
        .chartYScale(domain: (low - pad)...(high + pad))
        .chartXScale(range: .plotDimension(padding: compact ? 0 : 8))
        .chartXAxis(.hidden).chartYAxis(compact ? .hidden : .automatic)
        if compact {
            trend
        } else {
            HStack {
                Text(weighted ? "Top weight" : "Most reps")
                Spacer()
                Text(sessions[index].at, format: .dateTime.day().month().year())
            }.font(.caption).foregroundStyle(Color.muted)
            trend.chartXSelection(value: $selection).frame(height: 136)
            Text(sessions[index].top.summary(unit)).font(.headline.monospacedDigit()).foregroundStyle(Color.lime)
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
                if !weights.isEmpty { Chevron() }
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
            if let low = values.min(), let high = values.max(), values.count > 1,
               let first = recent.first, let last = recent.last {
                let pad = max(1, (high - low) * 0.15)
                Chart(Array(recent)) { entry in
                    if let kg = entry.weight {
                        AreaMark(x: .value("Date", entry.at), yStart: .value("Base", low - pad),
                                 yEnd: .value(unit.rawValue, unit.display(kg)))
                            .foregroundStyle(.linearGradient(colors: [.lime.opacity(0.18), .clear], startPoint: .top, endPoint: .bottom))
                        LineMark(x: .value("Date", entry.at), y: .value(unit.rawValue, unit.display(kg)))
                            .foregroundStyle(Color.lime).lineStyle(StrokeStyle(lineWidth: 2.5))
                        PointMark(x: .value("Date", entry.at), y: .value(unit.rawValue, unit.display(kg)))
                            .foregroundStyle(Color.lime).symbolSize(22)
                    }
                }
                .chartYScale(domain: (low - pad)...(high + pad))
                .chartXAxis(.hidden).frame(height: 116)
                .accessibilityLabel("Body weight history")
                HStack {
                    Text(first.at, format: .dateTime.month().day())
                    Spacer()
                    Text(last.at, format: .dateTime.month().day())
                }.font(.caption).foregroundStyle(Color.muted)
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
