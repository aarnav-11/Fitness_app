import SwiftUI

struct WorkoutsScreen: View {
    @Environment(AppStore.self) private var store

    var body: some View {
        @Bindable var store = store
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    ScreenHeader(title: "Workouts") {
                        Button { store.showSuggestions = true } label: { RoundIcon(system: "sparkles") }
                            .accessibilityLabel("Suggested for you")
                        Button { store.panel = .settings } label: { RoundIcon(system: "slider.horizontal.3") }
                            .accessibilityLabel("Settings and sync")
                        Menu {
                            Button("New routine", systemImage: "square.and.pencil") { newRoutine() }
                            Button("Log weight", systemImage: "scalemass") { store.panel = .weight(nil, Date()) }
                            Button("Log meal", systemImage: "fork.knife") { store.panel = .meal(nil, Date()) }
                        } label: { RoundIcon(system: "plus") }
                        .accessibilityLabel("Add")
                    }
                    if store.syncIssue != nil || !store.journal.conflicts.isEmpty {
                        Button { store.panel = .settings } label: {
                            Label(store.journal.conflicts.isEmpty ? "Offline · Saved on this iPhone" : "Review sync conflicts",
                                  systemImage: "icloud.slash")
                                .font(.subheadline).foregroundStyle(Color.muted)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                    TimelineView(.everyMinute) { _ in
                        TrainingOverview(entries: store.entries, targets: store.journal.goals, unit: store.unit,
                                         now: Date(), goals: { store.panel = .goals },
                                         weighIn: { store.panel = .weight(nil, Date()) },
                                         history: { store.historyDate = Date(); store.tab = .history },
                                         progress: { store.tab = .progress })
                    }
                    if store.active == nil {
                        TimelineView(.everyMinute) { _ in
                            WorkoutActions(now: Date())
                        }
                    }
                    RoutineList(routines: store.entries.routines, newRoutine: newRoutine)
                }
                .padding(.horizontal, 18).padding(.bottom, 24)
            }
            .background(Color.canvas)
            .buttonStyle(.plain)
            .refreshable { await store.sync() }
            .navigationDestination(isPresented: $store.showSuggestions) { SuggestionsScreen() }
        }
    }

    private func newRoutine() {
        store.panel = .routine(nil, Training(name: "", exercises: []))
    }
}

struct TrainingOverview: View {
    let entries: [Entry]
    let targets: Goals
    private var target: Int? { targets.weeklyWorkouts }
    let unit: MassUnit
    let now: Date
    let goals: () -> Void
    let weighIn: () -> Void
    let history: () -> Void
    let progress: () -> Void
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let workouts = entries.workouts
        let count = workouts.thisWeek(through: now).count
        let latest = entries.weights.first
        let volume = unit.display(workouts.lastDays(7, through: now).volume)
        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(spacing: 12)) : AnyLayout(HStackLayout(spacing: 12))
        VStack(spacing: 15) {
            layout {
                Button(action: goals) {
                    SummaryTile(title: "This week", subtitle: target.map { "Goal of " + $0.counted("workout") } ?? "Set a weekly goal") {
                        MetricRing(value: count, target: target)
                    }
                }
                Button(action: weighIn) {
                    SummaryTile(title: "Body weight", subtitle: latest.map { relative($0.at) } ?? "Log a weigh-in") {
                        HStack(alignment: .firstTextBaseline, spacing: 4) {
                            Text(latest?.weight.map(unit.text) ?? "—")
                                .font(.system(size: 42, weight: .semibold, design: .rounded))
                                .tracking(-1.5)
                            Text(unit.rawValue).font(.title3.weight(.medium)).foregroundStyle(Color.muted)
                        }.lineLimit(1).minimumScaleFactor(0.54)
                    }
                }
            }
            Button(action: history) {
                ActivityGrid(now: now, entries: entries, goals: targets)
            }
            Button(action: progress) {
                HStack(spacing: 12) {
                    VStack(alignment: .leading, spacing: 3) {
                        Text("Volume lifted").font(.headline)
                        Text("Last 7 days").font(.subheadline).foregroundStyle(Color.muted)
                    }
                    Spacer(minLength: 2)
                    HStack(alignment: .firstTextBaseline, spacing: 5) {
                        Text(volume.formatted(.number.precision(.fractionLength(0))))
                            .font(.system(.title, design: .rounded, weight: .semibold)).tracking(-0.5)
                        Text(unit.rawValue).font(.callout.weight(.medium)).foregroundStyle(Color.muted)
                    }.lineLimit(1).minimumScaleFactor(0.6)
                    Chevron()
                }
                .padding(.horizontal, 19).padding(.vertical, 15)
                .card(radius: 23, color: Color.white.opacity(0.065))
            }
        }
        .buttonStyle(.plain)
        .foregroundStyle(.white)
    }

    private func relative(_ date: Date) -> String {
        let format = RelativeDateTimeFormatter()
        format.unitsStyle = .abbreviated
        return format.localizedString(for: date, relativeTo: now)
    }
}

private struct SummaryTile<Metric: View>: View {
    let title: String
    let subtitle: String
    @ViewBuilder var metric: Metric

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            metric.frame(maxWidth: .infinity, minHeight: 68, alignment: .leading)
            Spacer(minLength: 17)
            Text(title).font(.headline).tracking(-0.3).lineLimit(1).minimumScaleFactor(0.75)
            Text(subtitle).font(.subheadline).foregroundStyle(Color.muted)
                .lineLimit(1).minimumScaleFactor(0.7).padding(.top, 3)
        }
        .frame(maxWidth: .infinity, minHeight: 128, alignment: .leading)
        .padding(17)
        .card()
        .accessibilityElement(children: .combine)
    }
}

struct ActivityGrid: View {
    let now: Date
    let entries: [Entry]
    let goals: Goals

    var body: some View {
        let calendar = Calendar.current
        let month = calendar.dateInterval(of: .month, for: now)!.start
        let months = [calendar.date(byAdding: .month, value: -1, to: month)!, month]
        let recent = entries.filter { $0.at >= months[0] && $0.at <= now }
        let active = recent.workoutDays()
        let faceDays = recent.faceDays()
        let daily = recent.nutritionByDay()
        VStack(spacing: 17) {
            HStack(alignment: .top, spacing: 10) {
                ForEach(months, id: \.self) { start in
                    VStack(spacing: 12) {
                        Text(start, format: .dateTime.month(.abbreviated)).font(.caption.weight(.semibold))
                        MonthPills(start: start, active: active, faceDays: faceDays, daily: daily, goals: goals, now: now)
                    }
                }
            }
            .accessibilityHidden(true)
            HStack(spacing: 13) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Workout days").font(.headline).tracking(-0.3)
                    Text("Last 2 months").font(.subheadline).foregroundStyle(Color.muted)
                }
                Spacer(minLength: 4)
                Text(active.count.formatted()).font(.system(.title2, design: .rounded, weight: .semibold))
                Chevron()
            }
        }
        .padding(.horizontal, 19).padding(.top, 20).padding(.bottom, 18)
        .card()
        .accessibilityElement(children: .combine)
        .accessibilityHint("Open calendar")
    }
}

private struct MonthPills: View {
    let start: Date
    let active: Set<Date>
    let faceDays: Set<Date>
    let daily: [Date: Nutrition]
    let goals: Goals
    let now: Date

    var body: some View {
        let calendar = Calendar.current
        let offset = (calendar.component(.weekday, from: start) + 5) % 7
        let days = calendar.range(of: .day, in: .month, for: start)!.count
        let rowHeight: CGFloat = 20
        GeometryReader { proxy in
            let step = proxy.size.width / 7
            ForEach(0..<days, id: \.self) { index in
                let date = calendar.date(byAdding: .day, value: index, to: start)!
                let slot = offset + index
                let trained = active.contains(date)
                let face = faceDays.contains(date)
                Group {
                    if trained || face || daily[date] != nil {
                        ProgressMark(macros: daily[date]?.macros(toward: goals) ?? [], workout: trained, face: face)
                            .frame(width: min(24, step * 0.9), height: rowHeight - 2)
                    } else {
                        Circle().fill(.white.opacity(date > now ? 0.055 : 0.2)).frame(width: 4.5, height: 4.5)
                    }
                }
                .position(x: (CGFloat(slot % 7) + 0.5) * step, y: (CGFloat(slot / 7) + 0.5) * rowHeight)
            }
        }.frame(height: CGFloat((offset + days + 6) / 7) * rowHeight)
    }
}

private struct WorkoutActions: View {
    @Environment(AppStore.self) private var store
    let now: Date

    var body: some View {
        let planned = store.journal.planned(on: now)
        let next = store.entries.suggestedWorkout(at: now, planned: planned)
        VStack(spacing: 12) {
            if !planned.isEmpty {
                ScheduledList(entries: planned)
            } else if next != nil {
                Text("Based on your recent workouts").font(.subheadline.weight(.medium)).foregroundStyle(Color.muted)
            }
            if let next, let plan = next.routine ?? next.workout {
                let suffix = plan.name.lowercased().hasSuffix("workout") ? "" : " workout"
                MainAction(title: "Start your \(plan.name)\(suffix)") {
                    store.start(plan, routineID: next.routine == nil ? nil : next.id)
                }.lineLimit(2).multilineTextAlignment(.center)
            } else if planned.isEmpty {
                MainAction(title: "Start workout") { store.start() }
            }
            HStack(spacing: 20) {
                if next != nil || !planned.isEmpty {
                    Button("Start an empty workout") { store.start() }.foregroundStyle(Color.muted).frame(minHeight: 44)
                }
                if planned.isEmpty, let recent = store.entries.first(where: { $0.workout != nil }),
                   recent.id != next?.id, let last = recent.workout {
                    Button("Repeat \(last.name)") { store.start(last) }.foregroundStyle(Color.lime).lineLimit(1).frame(minHeight: 44)
                }
            }
            .font(.subheadline.weight(.medium)).multilineTextAlignment(.center)
            .padding(.vertical, -6)
        }
    }
}

struct ScheduledList: View {
    @Environment(AppStore.self) private var store
    var entries: [Entry]

    var body: some View {
        VStack(spacing: 12) {
            SectionTitle(title: "Planned for today")
            ForEach(entries) { entry in
                if let plan = entry.routine {
                    HStack {
                        NavigationLink { TrainingDetail(entry: entry, training: plan) } label: {
                            TrainingRow(training: plan, showChevron: entries.count == 1)
                        }
                        if entries.count > 1 {
                            Button { store.start(plan, routineID: entry.id) } label: {
                                RoundIcon(system: "play.fill", active: true)
                            }.accessibilityLabel("Start " + plan.name)
                        }
                    }
                    .padding(.horizontal, 16).padding(.vertical, 10).card(radius: 21)
                }
            }
        }
    }
}

struct RoutineList: View {
    let routines: [Entry]
    var newRoutine: () -> Void

    var body: some View {
        VStack(spacing: 12) {
            HStack {
                SectionTitle(title: "Routines")
                Button("New", action: newRoutine).font(.subheadline.weight(.semibold))
                    .foregroundStyle(Color.lime).frame(minHeight: 44)
            }
            if !CreatorPreset.all.isEmpty {
                NavigationLink { CreatorWorkouts() } label: {
                    HStack(spacing: 12) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Creator workouts").font(.headline)
                            Text(CreatorPreset.all.count.counted("preset") + " · " + CreatorPreset.creators.count.counted("creator"))
                                .font(.subheadline).foregroundStyle(Color.muted)
                        }
                        Spacer()
                        Chevron()
                    }
                    .padding(16).card(radius: 22)
                }
            }
            if !routines.isEmpty {
                VStack(spacing: 0) {
                    ForEach(routines) { entry in
                        if let plan = entry.routine {
                            NavigationLink { TrainingDetail(entry: entry, training: plan) } label: {
                                TrainingRow(training: plan)
                            }
                            if entry.id != routines.last?.id { Divider() }
                        }
                    }
                }.padding(.horizontal, 18).card(radius: 22)
                Hint(text: "Presets").padding(.top, 6)
            }
            VStack(spacing: 0) {
                ForEach(Training.presets, id: \.name) { plan in
                    NavigationLink { TrainingDetail(training: plan) } label: {
                        TrainingRow(training: plan)
                    }
                    if plan.name != Training.presets.last?.name { Divider() }
                }
            }.padding(.horizontal, 18).card(radius: 22)
        }
    }
}

struct TrainingRow: View {
    let training: Training
    var showChevron = true
    var title: String?
    var body: some View {
        HStack(spacing: 10) {
            VStack(alignment: .leading, spacing: 5) {
                Text(title ?? training.creator.map { $0 + " · " + training.name } ?? training.name).font(.headline).lineLimit(2).multilineTextAlignment(.leading)
                Text(training.exercises.count.counted("exercise") + "  ·  " + training.setCount.counted("set"))
                    .font(.subheadline).foregroundStyle(Color.muted)
            }
            Spacer(minLength: 0)
            if showChevron { Chevron() }
        }
        .padding(.vertical, 15).contentShape(Rectangle())
    }
}
