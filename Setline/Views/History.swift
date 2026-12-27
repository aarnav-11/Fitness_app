import SwiftUI

struct HistoryScreen: View {
    @Environment(AppStore.self) private var store
    private var day: Date { store.historyDate }

    var body: some View {
        @Bindable var store = store
        let rings = store.ringCalendar
        let entries = store.entries.on(day).filter { $0.meal != nil || $0.workout != nil || (!rings && $0.weight != nil) }
        let planned = rings ? [] : store.journal.planned(on: day)
        let daily = rings ? store.entries.nutritionByDay() : nil
        let canLog = Date.logRange.contains(day) || Calendar.current.isDateInToday(day)
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    ScreenHeader(title: "Calendar") {
                        Button("Today") { store.historyDate = Date() }
                            .font(.subheadline.weight(.medium)).foregroundStyle(Color.lime).frame(minHeight: 44)
                        if rings && canLog {
                            Button { store.panel = .meal(nil, day) } label: { RoundIcon(system: "plus") }
                                .accessibilityLabel("Log meal")
                        } else if canLog {
                            Menu {
                                Button("Log workout", systemImage: "dumbbell") {
                                    store.panel = .editWorkout(Entry(.workout(Training(name: "Workout", exercises: [])), at: min(day, Date())))
                                }
                                Button("Log meal", systemImage: "fork.knife") { store.panel = .meal(nil, day) }
                                Button("Log weight", systemImage: "scalemass") { store.panel = .weight(nil, day) }
                            } label: { RoundIcon(system: "plus") }
                            .accessibilityLabel("Add an entry")
                        }
                    }
                    Picker("Calendar", selection: $store.ringCalendar) {
                        Text("Log").tag(false)
                        Text("Rings").tag(true)
                    }
                    .pickerStyle(.segmented)
                    .labelsHidden()
                    .onChange(of: rings) {
                        if rings && day > Date() { store.historyDate = Date() }
                    }
                    MonthCalendar(day: $store.historyDate, entries: store.entries,
                                  daily: daily, goals: store.journal.goals)
                    HStack {
                        SectionTitle(title: day.formatted(.dateTime.weekday(.wide).day().month(.abbreviated)))
                        if let totals = daily?[Calendar.current.startOfDay(for: day)] {
                            Text(totals.calories.number + " kcal").font(.subheadline).foregroundStyle(Color.muted).fixedSize()
                        }
                    }.padding(.top, 8)
                    if entries.isEmpty && planned.isEmpty {
                        Hint(text: rings ? "No meals or workouts logged." : "No entries for this day.")
                        if rings && canLog {
                            MainAction(title: "Log meal") { store.panel = .meal(nil, day) }
                        }
                    }
                    ForEach(planned) { entry in
                        if let routine = entry.routine {
                            NavigationLink { TrainingDetail(entry: entry, training: routine) } label: {
                                VStack(alignment: .leading, spacing: 0) {
                                    Text("Planned").font(.caption.weight(.semibold)).foregroundStyle(Color.lime)
                                    TrainingRow(training: routine)
                                }.padding(.horizontal, 17).padding(.top, 15).card(radius: 21)
                            }
                        }
                    }
                    ForEach(entries) { entry in
                        if let training = entry.workout {
                            NavigationLink { TrainingDetail(entry: entry, training: training) } label: {
                                TrainingRow(training: training).padding(.horizontal, 17).card(radius: 21)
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

struct MonthCalendar: View {
    @Binding var day: Date
    @State private var overview = false
    let entries: [Entry]
    let daily: [Date: Nutrition]?
    let goals: Goals
    private var calendar: Calendar {
        var calendar = Calendar.current
        if daily != nil { calendar.firstWeekday = 2 }
        return calendar
    }

    var body: some View {
        let start = calendar.dateInterval(of: .month, for: day)!.start
        let training = entries.workoutDays()
        VStack(spacing: 10) {
            HStack {
                monthButton(-1)
                Spacer()
                Text(start, format: .dateTime.month(.wide).year()).font(.headline)
                    .lineLimit(1).minimumScaleFactor(0.7)
                if daily != nil {
                    Button { overview = true } label: {
                        Image(systemName: "minus.magnifyingglass")
                            .foregroundStyle(Color.lime).frame(width: 44, height: 44).contentShape(Circle())
                    }.accessibilityLabel("Zoom out to ring history")
                }
                Spacer()
                monthButton(1)
            }
            if let daily {
                grid(start) { date in
                    RingDay(date: date, selected: calendar.isDate(date, inSameDayAs: day),
                            trained: training.contains(date), totals: daily[date], goals: goals, size: 30) {
                        day = date
                    }
                }
                Divider().padding(.top, 3)
                macroLegend(daily[calendar.startOfDay(for: day)])
                Text("Blue shows a completed workout. Macros use current goals.")
                    .font(.caption).foregroundStyle(Color.muted)
            } else {
                let planned = Set(entries.compactMap(\.routine).flatMap { $0.scheduledDays ?? [] })
                let other = Set(entries.filter { $0.meal != nil || $0.weight != nil }.map { calendar.startOfDay(for: $0.at) })
                grid(start) { date in
                    dayButton(date, hasWorkout: training.contains(date),
                              isPlanned: planned.contains(date.dayKey()), hasOther: other.contains(date))
                }
            }
        }
        .padding(.horizontal, 12).padding(.top, 5).padding(.bottom, 15).card()
        .sheet(isPresented: $overview) {
            RingHistory(day: $day, training: training, daily: daily ?? [:], goals: goals)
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

    private func macroLegend(_ totals: Nutrition?) -> some View {
        let macros = (totals ?? Nutrition([])).macros(toward: goals)
        return HStack(alignment: .top, spacing: 6) {
            ForEach(macros.indices, id: \.self) { index in
                let macro = macros[index]
                VStack(alignment: .leading, spacing: 4) {
                    MacroKey(name: macro.name, index: index)
                    if totals != nil {
                        macro.gramText.font(.subheadline.bold()).lineLimit(1).minimumScaleFactor(0.6)
                        if macro.over > 0 {
                            Text(macro.over.number + " g over").font(.caption).foregroundStyle(Color.muted)
                        }
                    }
                }
                .frame(maxWidth: .infinity)
                .accessibilityElement(children: .combine)
            }
        }
    }

    private func monthButton(_ step: Int) -> some View {
        Button { day = calendar.date(byAdding: .month, value: step, to: day) ?? day } label: {
            Image(systemName: step > 0 ? "chevron.right" : "chevron.left")
                .font(.subheadline.bold()).frame(width: 44, height: 44).contentShape(Circle())
        }
        .disabled(daily != nil && step > 0 && calendar.isDate(day, equalTo: Date(), toGranularity: .month))
        .accessibilityLabel(step > 0 ? "Next month" : "Previous month")
    }

    private func dayButton(_ date: Date, hasWorkout: Bool, isPlanned: Bool, hasOther: Bool) -> some View {
        let selected = calendar.isDate(date, inSameDayAs: day)
        let label = hasWorkout ? "Workout" : isPlanned ? "Planned workout" : hasOther ? "Logged" : ""
        return Button { day = date } label: {
            VStack(spacing: 3) {
                Text(String(calendar.component(.day, from: date)))
                    .font(.body.weight(hasWorkout || selected ? .semibold : .regular))
                    .foregroundStyle(selected ? Color.black : hasWorkout ? .lime : .white)
                    .frame(width: 31, height: 31)
                    .background(selected ? Color.lime : .clear, in: Circle())
                    .overlay {
                        if !selected && calendar.isDateInToday(date) {
                            Circle().strokeBorder(.white.opacity(0.7), lineWidth: 1)
                        }
                    }
                Circle().fill(isPlanned && !hasWorkout ? Color.lime : hasOther ? .muted : .clear)
                    .frame(width: 4, height: 4)
            }
            .frame(maxWidth: .infinity).contentShape(Rectangle())
        }
        .accessibilityLabel(date.formatted(date: .complete, time: .omitted))
        .accessibilityValue(label)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

private struct RingDay: View {
    let date: Date
    let selected: Bool
    let trained: Bool
    let totals: Nutrition?
    let goals: Goals
    let size: CGFloat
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
                    if trained || totals != nil {
                        MacroRings(macros: macros, workout: trained)
                    } else {
                        Circle().fill(Color.muted.opacity(0.4)).frame(width: 5, height: 5)
                    }
                }.frame(width: size, height: size)
            }.frame(maxWidth: .infinity).contentShape(Rectangle())
        }
        .disabled(date > Date()).opacity(date > Date() ? 0.35 : 1)
        .accessibilityLabel(date.formatted(date: .complete, time: .omitted))
        .accessibilityValue((trained ? "Workout completed, " : "") + description)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

struct RingHistory: View {
    @Binding var day: Date
    let training: Set<Date>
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
        let first = min(training.min() ?? today, daily.keys.min() ?? today, yearAgo, day)
        let start = monday(calendar.dateInterval(of: .month, for: first)!.start)
        let count = calendar.dateComponents([.day], from: start, to: today).day! / 7
        ScrollViewReader { proxy in
            VStack(spacing: 9) {
                HStack {
                    Button("Close") { dismiss() }.foregroundStyle(Color.lime)
                    Spacer()
                    Text("Ring history").font(.headline)
                    Spacer()
                    Button("Today") { proxy.scrollTo(monday(today), anchor: .bottom) }.foregroundStyle(Color.lime)
                }.font(.subheadline).padding(.horizontal, 14).frame(height: 48)
                HStack(spacing: 0) {
                    HStack(spacing: 5) {
                        Circle().fill(Color.workoutRing).frame(width: 7, height: 7)
                        Text("Workout").foregroundStyle(Color.muted)
                    }.frame(maxWidth: .infinity)
                    let labels = ["Protein", "Carbs", "Fat"]
                    ForEach(labels.indices, id: \.self) { index in
                        MacroKey(name: labels[index], index: index)
                            .frame(maxWidth: .infinity)
                    }
                }.font(.subheadline)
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
                    RingDay(date: date, selected: calendar.isDate(date, inSameDayAs: day),
                            trained: training.contains(date), totals: daily[date], goals: goals, size: size) {
                        day = date
                        dismiss()
                    }.opacity(date <= today ? 1 : 0)
                }
            }
        }
    }
}
