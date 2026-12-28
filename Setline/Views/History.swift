import SwiftUI

struct HistoryScreen: View {
    @Environment(AppStore.self) private var store
    private var day: Date { store.historyDate }

    var body: some View {
        @Bindable var store = store
        let entries = store.entries.on(day).filter { $0.meal != nil || $0.workout != nil || $0.weight != nil || $0.faceWorkout != nil }
        let planned = store.journal.planned(on: day)
        let daily = store.entries.nutritionByDay()
        let calendarDay = Calendar.current.startOfDay(for: day)
        let faceDays = store.entries.faceDays()
        let face = faceDays.contains(calendarDay)
        let canLog = Date.logRange.contains(day) || Calendar.current.isDateInToday(day)
        let canPlan = calendarDay >= Calendar.current.startOfDay(for: Date())
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    ScreenHeader(title: "Calendar") {
                        Button("Today") { store.historyDate = Date() }
                            .font(.subheadline.weight(.medium)).foregroundStyle(Color.lime).frame(minHeight: 44)
                        if canLog {
                            Menu {
                                if canPlan {
                                    Button("Plan workout", systemImage: "calendar.badge.plus") { store.panel = .planWorkout(day) }
                                }
                                Button("Log workout", systemImage: "dumbbell") {
                                    store.panel = .editWorkout(Entry(.workout(Training(name: "Workout", exercises: [])), at: min(day, Date())))
                                }
                                if !entries.contains(where: { $0.faceWorkout != nil }) {
                                    Button(face ? "Undo face exercise" : "Mark face done", systemImage: "face.smiling") {
                                        store.setFaceCompleted(!face, on: min(day, Date()))
                                    }
                                }
                                Button("Log meal", systemImage: "fork.knife") { store.panel = .meal(nil, day) }
                                Button("Log weight", systemImage: "scalemass") { store.panel = .weight(nil, day) }
                            } label: { RoundIcon(system: "plus") }
                            .accessibilityLabel("Add an entry")
                        } else if canPlan {
                            Button { store.panel = .planWorkout(day) } label: { RoundIcon(system: "plus") }
                                .accessibilityLabel("Plan workout")
                        }
                    }
                    MonthCalendar(day: $store.historyDate, entries: store.entries, faceDays: faceDays,
                                  daily: daily, goals: store.journal.goals)
                    HStack {
                        SectionTitle(title: day.formatted(.dateTime.weekday(.wide).day().month(.abbreviated)))
                        if let totals = daily[calendarDay] {
                            Text(totals.calories.number + " kcal").font(.subheadline).foregroundStyle(Color.muted).fixedSize()
                        }
                    }.padding(.top, 8)
                    if canPlan && planned.isEmpty {
                        Button { store.panel = .planWorkout(day) } label: {
                            Label("Plan workout", systemImage: "plus")
                                .font(.headline).foregroundStyle(Color.lime)
                                .frame(maxWidth: .infinity, minHeight: 52).card(radius: 18)
                        }
                    } else if entries.isEmpty && planned.isEmpty && !face {
                        Hint(text: "No entries for this day.")
                    }
                    ForEach(planned) { entry in
                        if let routine = entry.routine {
                            PlannedWorkout(entry: entry, routine: routine, day: day)
                        }
                    }
                    let completed = entries.workouts.count
                    if let totals = daily[calendarDay] ?? (completed > 0 || face ? Nutrition([]) : nil) {
                        MacroSummary(macros: totals.macros(toward: store.journal.goals), workouts: completed, face: face)
                            .padding(18).card()
                    }
                    ForEach(entries) { entry in
                        if let training = entry.workout {
                            NavigationLink { TrainingDetail(entry: entry, training: training) } label: {
                                TrainingRow(training: training).padding(.horizontal, 17).card(radius: 21)
                            }
                        } else if let session = entry.faceWorkout, let library = FaceLibrary.shared {
                            NavigationLink { FaceRoutineDetail(library: library, routine: session, entry: entry) } label: {
                                HStack {
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text(session.name).font(.headline)
                                        Hint(text: "Face · " + session.moves.count.counted("exercise"))
                                    }
                                    Spacer()
                                    Chevron()
                                }.padding(17).card(radius: 21)
                            }
                        } else if let meal = entry.meal {
                            Button { store.panel = .meal(entry, entry.at) } label: { MealRow(meal: meal, time: entry.at) }
                        } else if let kg = entry.weight {
                            Button { store.panel = .weight(entry, entry.at) } label: {
                                WeightRow(kg: kg, at: entry.at, unit: store.unit).padding(17).card(radius: 21)
                            }
                        }
                    }
                }.padding(.horizontal, 18).padding(.bottom, 20)
            }
            .buttonStyle(.plain).background(Color.canvas)
            .refreshable { await store.sync() }
        }
    }
}

private struct PlannedWorkout: View {
    @Environment(AppStore.self) private var store
    @State private var confirmRemoval = false
    let entry: Entry
    let routine: Training
    let day: Date

    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Text("Planned").font(.caption.weight(.semibold)).foregroundStyle(Color.lime)
                Spacer()
                Button("Remove") { confirmRemoval = true }
                    .font(.subheadline).foregroundStyle(Color.muted).frame(minHeight: 44)
                    .confirmationDialog("Remove \(routine.name) from \(day.formatted(date: .abbreviated, time: .omitted))?",
                                        isPresented: $confirmRemoval, titleVisibility: .visible) {
                        Button("Remove from day", role: .destructive) { store.unschedule(entry, day: day.dayKey()) }
                    }
            }
            Divider()
            NavigationLink { TrainingDetail(entry: entry, training: routine) } label: { TrainingRow(training: routine) }
        }.padding(.horizontal, 17).card(radius: 21)
    }
}

struct PlanWorkoutScreen: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var query = ""
    let day: Date

    var body: some View {
        let saved = store.entries.routines
        let routines = saved.filter { $0.routine.map(matches) == true }
        let templates = saved.compactMap(\.routine).map { plan in
            var copy = plan
            copy.scheduledDays = []
            return copy
        }
        let basics = Training.presets.filter { matches($0) && !templates.contains($0) }
        let creators = CreatorPreset.all.map(\.training).filter { matches($0) && !templates.contains($0) }
        let done = Set(store.entries.on(day).compactMap { $0.workout?.routineID })
        NavigationStack {
            List {
                Section(day.formatted(date: .complete, time: .omitted)) {
                    Button("New workout", systemImage: "plus") {
                        store.panel = .routine(nil, Training(name: "", exercises: [], scheduledDays: [day.dayKey()]))
                    }
                }
                if !routines.isEmpty {
                    Section("Saved routines") {
                        ForEach(routines) { entry in
                            if let routine = entry.routine {
                                choice(routine, entry: entry, completed: done.contains(entry.id))
                            }
                        }
                    }
                }
                if !basics.isEmpty {
                    Section("Presets") { ForEach(basics, id: \.name) { choice($0) } }
                }
                if !creators.isEmpty {
                    Section("Creator workouts") { ForEach(creators, id: \.name) { choice($0) } }
                }
                if routines.isEmpty && basics.isEmpty && creators.isEmpty { Text("No matches").foregroundStyle(Color.muted) }
            }
            .formBackground().pageTitle("Plan workout")
            .searchable(text: $query, prompt: "Workout, creator or exercise")
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
        }
    }

    private func matches(_ routine: Training) -> Bool {
        let term = query.trimmed
        return term.isEmpty || routine.name.localizedCaseInsensitiveContains(term)
            || routine.creator?.localizedCaseInsensitiveContains(term) == true
            || routine.exercises.contains { $0.name.localizedCaseInsensitiveContains(term) }
    }

    private func choice(_ routine: Training, entry: Entry? = nil, completed: Bool = false) -> some View {
        let added = completed || routine.scheduledDays?.contains(day.dayKey()) == true
        return Button {
            if store.schedule(entry ?? Entry(.routine(routine)), on: day) { dismiss() }
        } label: {
            HStack {
                TrainingRow(training: routine, showChevron: false)
                if added {
                    Text(completed ? "Done" : "Planned").font(.caption).foregroundStyle(Color.muted)
                } else {
                    Image(systemName: "plus").foregroundStyle(Color.lime)
                }
            }
        }.buttonStyle(.plain).disabled(added)
    }
}

struct MonthCalendar: View {
    @Binding var day: Date
    @State private var overview = false
    let entries: [Entry]
    let faceDays: Set<Date>
    let daily: [Date: Nutrition]
    let goals: Goals
    private var calendar: Calendar {
        var calendar = Calendar.current
        calendar.firstWeekday = 2
        return calendar
    }

    var body: some View {
        let start = calendar.dateInterval(of: .month, for: day)!.start
        let training = entries.workoutDays()
        let planned = entries.pendingWorkoutDays
        VStack(spacing: 10) {
            HStack {
                monthButton(-1)
                Spacer()
                Text(start, format: .dateTime.month(.wide).year()).font(.headline)
                    .lineLimit(1).minimumScaleFactor(0.7)
                Button { overview = true } label: {
                    Image(systemName: "minus.magnifyingglass")
                        .foregroundStyle(Color.lime).frame(width: 44, height: 44).contentShape(Circle())
                }.accessibilityLabel("Zoom out to daily history")
                Spacer()
                monthButton(1)
            }
            grid(start) { date in
                CalendarDay(date: date, selected: calendar.isDate(date, inSameDayAs: day),
                        trained: training.contains(date), face: faceDays.contains(date), totals: daily[date], goals: goals, size: 30,
                        planned: planned.contains(date.dayKey())) {
                    day = date
                }
            }
        }
        .padding(.horizontal, 12).padding(.top, 5).padding(.bottom, 15).card()
        .sheet(isPresented: $overview) {
            DailyHistory(day: $day, training: training, faceDays: faceDays, daily: daily, goals: goals)
        }
    }

    private func grid<Cell: View>(_ start: Date, @ViewBuilder cell: @escaping (Date) -> Cell) -> some View {
        let offset = (calendar.component(.weekday, from: start) - calendar.firstWeekday + 7) % 7
        let count = calendar.range(of: .day, in: .month, for: start)!.count
        return Grid(horizontalSpacing: 0, verticalSpacing: 3) {
            GridRow {
                ForEach(0..<7, id: \.self) { index in
                    Text(calendar.veryShortStandaloneWeekdaySymbols[(calendar.firstWeekday - 1 + index) % 7])
                        .font(.caption).foregroundStyle(Color.muted).frame(maxWidth: .infinity)
                }
            }
            ForEach(0..<((offset + count + 6) / 7), id: \.self) { row in
                GridRow {
                    ForEach(0..<7, id: \.self) { column in
                        let index = row * 7 + column - offset
                        if index >= 0 && index < count {
                            let date = calendar.date(byAdding: .day, value: index, to: start)!
                            cell(date)
                        } else { Color.clear.frame(height: 38) }
                    }
                }
            }
        }
    }

    private func monthButton(_ step: Int) -> some View {
        Button { day = calendar.date(byAdding: .month, value: step, to: day) ?? day } label: {
            Image(systemName: step > 0 ? "chevron.right" : "chevron.left")
                .font(.subheadline.bold()).frame(width: 44, height: 44).contentShape(Circle())
        }
        .accessibilityLabel(step > 0 ? "Next month" : "Previous month")
    }
}

private struct CalendarDay: View {
    let date: Date
    let selected: Bool
    let trained: Bool
    let face: Bool
    let totals: Nutrition?
    let goals: Goals
    let size: CGFloat
    var planned = false
    let choose: () -> Void

    var body: some View {
        let macros = totals?.macros(toward: goals) ?? []
        let description = macros.isEmpty ? "No meals" : macros.map { $0.name + " " + $0.grams.number + " g" }.joined(separator: ", ")
        Button(action: choose) {
            VStack(spacing: 2) {
                Text(date, format: .dateTime.day())
                    .font(.system(size: 14, weight: .medium, design: .rounded))
                    .foregroundStyle(selected ? Color.black : .white).frame(width: 21, height: 21)
                    .background(selected ? Color.lime : .clear, in: Circle())
                Group {
                    if trained || face || totals != nil {
                        ProgressMark(macros: macros, workout: trained, face: face)
                    } else {
                        Circle().fill(Color.muted.opacity(0.4)).frame(width: 5, height: 5)
                    }
                }.frame(maxWidth: 42).frame(height: size).padding(.horizontal, 2)
                    .overlay(alignment: .topTrailing) {
                        if planned {
                            Circle().fill(Color.lime).frame(width: 5, height: 5)
                        }
                    }
            }.frame(maxWidth: .infinity).contentShape(Rectangle())
        }
        .opacity(date > Date() && !planned ? 0.42 : 1)
        .accessibilityLabel(date.formatted(date: .complete, time: .omitted))
        .accessibilityValue((trained ? "Workout completed, " : "") + (planned ? "Workout planned, " : "") +
                            (face ? "Facial exercise completed, " : "") + description)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

struct DailyHistory: View {
    @Binding var day: Date
    let training: Set<Date>
    let faceDays: Set<Date>
    let daily: [Date: Nutrition]
    let goals: Goals
    @Environment(\.dismiss) private var dismiss
    private let calendar = Calendar.current

    private func monday(_ date: Date) -> Date {
        let offset = (calendar.component(.weekday, from: date) + 5) % 7
        return calendar.date(byAdding: .day, value: -offset, to: calendar.startOfDay(for: date))!
    }

    var body: some View {
        let today = calendar.startOfDay(for: Date())
        let yearAgo = calendar.date(byAdding: .year, value: -1, to: today)!
        let first = min(training.min() ?? today, faceDays.min() ?? today, daily.keys.min() ?? today, yearAgo, day)
        let start = monday(calendar.dateInterval(of: .month, for: first)!.start)
        let count = calendar.dateComponents([.day], from: start, to: today).day! / 7
        ScrollViewReader { proxy in
            VStack(spacing: 9) {
                HStack {
                    Button("Close") { dismiss() }.foregroundStyle(Color.lime)
                    Spacer()
                    Text("Daily history").font(.headline)
                    Spacer()
                    Button("Today") { proxy.scrollTo(monday(today), anchor: .bottom) }.foregroundStyle(Color.lime)
                }.font(.subheadline).padding(.horizontal, 14).frame(height: 48)
                HStack(spacing: 0) {
                    ForEach(0..<7, id: \.self) { index in
                        Text(calendar.veryShortStandaloneWeekdaySymbols[(index + 1) % 7])
                            .font(.caption).foregroundStyle(Color.muted).frame(maxWidth: .infinity)
                    }
                }
                Divider()
                GeometryReader { bounds in
                    ScrollView {
                        LazyVStack(spacing: 4) {
                            ForEach(0...count, id: \.self) { index in
                                let week = calendar.date(byAdding: .day, value: 7 * index, to: start)!
                                weekRow(week, today: today, size: min(40, bounds.size.width / 7 - 5)).id(week)
                            }
                        }
                        .padding(.bottom, 16)
                    }.scrollIndicators(.hidden)
                    .onAppear { proxy.scrollTo(monday(min(day, today)), anchor: .center) }
                }
            }
        }
        .buttonStyle(.plain).padding(.horizontal, 5).background(Color.canvas)
    }

    private func weekRow(_ start: Date, today: Date, size: CGFloat) -> some View {
        let dates = (0..<7).map { calendar.date(byAdding: .day, value: $0, to: start)! }
        return VStack(spacing: 4) {
            if let first = dates.first(where: { calendar.component(.day, from: $0) == 1 && $0 <= today }) {
                HStack(spacing: 0) {
                    ForEach(dates, id: \.self) { date in
                        VStack(spacing: 0) {
                            Text(first, format: .dateTime.month(.abbreviated)).font(.headline)
                            if calendar.component(.month, from: first) == 1 {
                                Text(first, format: .dateTime.year()).font(.caption).foregroundStyle(Color.muted)
                            }
                        }.frame(maxWidth: .infinity).opacity(first == date ? 1 : 0)
                    }
                }.padding(.top, 14)
            }
            HStack(spacing: 0) {
                ForEach(dates, id: \.self) { date in
                    CalendarDay(date: date, selected: calendar.isDate(date, inSameDayAs: day),
                            trained: training.contains(date), face: faceDays.contains(date), totals: daily[date], goals: goals, size: size) {
                        day = date
                        dismiss()
                    }.opacity(date <= today ? 1 : 0)
                }
            }
        }
    }
}
