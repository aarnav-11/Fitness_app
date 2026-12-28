import SwiftUI

@main
struct SetlineApp: App {
    private let store: AppStore
    private let notifications: AppNotifications

    init() {
        store = AppStore()
        notifications = AppNotifications(store: store)
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(store)
                .environment(notifications)
                .preferredColorScheme(.dark)
                .tint(.lime)
        }
    }
}

struct RootView: View {
    @Environment(AppStore.self) private var store
    @Environment(AppNotifications.self) private var notifications
    @Environment(\.timeZone) private var timeZone
    @Environment(\.scenePhase) private var phase
    @AppStorage("progressDesign") private var design = ProgressDesign()
    @AppStorage("didSetUp") private var didSetUp = false
    @State private var skippedAccount = false
    @AppStorage("restAlerts") private var restAlerts = false

    var body: some View {
        @Bindable var store = store
        Group {
            if store.loadFailed {
                ContentUnavailableView("Couldn’t open your journal", systemImage: "externaldrive.badge.exclamationmark",
                                       description: Text("Reopen the app to try again. Your files haven’t been changed."))
            } else if !didSetUp && !skippedAccount && store.journal.accountEmail == nil {
                AccountScreen { skippedAccount = true }
            } else if !didSetUp {
                NavigationStack {
                    SetupScreen(unit: store.unit, goals: store.journal.goals) { didSetUp = true }
                }
            } else {
                TabView(selection: $store.tab) {
                    WorkoutsScreen()
                        .safeAreaInset(edge: .bottom) { ResumeBar() }
                        .tabItem { Label("Workouts", systemImage: "square.grid.2x2") }.tag(AppTab.training)
                    MealsScreen()
                        .safeAreaInset(edge: .bottom) { ResumeBar() }
                        .tabItem { Label("Nutrition", systemImage: "fork.knife") }.tag(AppTab.meals)
                    HistoryScreen()
                        .safeAreaInset(edge: .bottom) { ResumeBar() }
                        .tabItem { Label("Calendar", systemImage: "calendar") }.tag(AppTab.history)
                    ProgressScreen()
                        .safeAreaInset(edge: .bottom) { ResumeBar() }
                        .tabItem { Label("Progress", systemImage: "chart.bar") }.tag(AppTab.progress)
                    FaceScreen()
                        .safeAreaInset(edge: .bottom) { ResumeBar() }
                        .tabItem { Label("Face", systemImage: "face.smiling") }.tag(AppTab.face)
                }
                .sheet(item: $store.panel) { panel in
                    switch panel {
                    case .settings: SettingsScreen(design: $design)
                    case .goals: GoalsForm(store.journal.goals, unit: store.unit)
                    case .weight(let entry, let date): WeightForm(entry: entry, day: date, unit: store.unit)
                    case .meal(let entry, let date): MealForm(entry: entry, day: date)
                    case .routine(let entry, let plan): EditTrainingScreen(entry: entry, plan: plan, unit: store.unit)
                    case .editWorkout(let entry):
                        if let workout = entry.workout { EditTrainingScreen(entry: entry, plan: workout, unit: store.unit) }
                    case .schedule(let entry): ScheduleScreen(entry: entry)
                    case .planWorkout(let date): PlanWorkoutScreen(day: date)
                    }
                }
                .fullScreenCover(isPresented: $store.showWorkout) {
                    if let draft = Binding($store.active) { WorkoutScreen(draft: draft) }
                }
            }
        }
        .environment(\.progressDesign, design)
        .alert("Setline", isPresented: Binding(get: { store.message != nil }, set: { if !$0 { store.message = nil } })) {
            Button("OK") { store.message = nil }
        } message: { Text(store.message ?? "") }
        .task(id: phase) {
            guard phase == .active else { return }
            notifications.refresh()
            if restAlerts { RestAlerts.update(deadline: store.active?.restUntil) }
            while !Task.isCancelled {
                store.refreshDay()
                if didSetUp && store.connection != nil && store.panel == nil { await store.sync() }
                do { try await Task.sleep(for: .seconds(30)) } catch { return }
            }
        }
        .onChange(of: store.entries) { notifications.refresh() }
        .onChange(of: store.active?.start) { notifications.refresh() }
        .onChange(of: store.today) { notifications.refresh() }
        .onChange(of: timeZone) { notifications.refresh() }
        .onChange(of: store.active?.restUntil) { _, deadline in
            if restAlerts { RestAlerts.update(deadline: deadline) }
        }
        .onChange(of: restAlerts) { _, enabled in
            RestAlerts.update(deadline: enabled ? store.active?.restUntil : nil)
        }
    }
}

struct ResumeBar: View {
    @Environment(AppStore.self) private var store

    var body: some View {
        if let workout = store.active {
            Button { store.showWorkout = true } label: {
                HStack(spacing: 12) {
                    Image(systemName: "play.fill").foregroundStyle(Color.lime)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(workout.name.nonempty ?? "Workout").font(.headline).lineLimit(1)
                        Text("Resume workout").font(.caption).foregroundStyle(Color.muted)
                    }
                    Spacer()
                    TimelineView(.periodic(from: .now, by: 1)) { context in
                        let remaining = workout.remaining(at: context.date)
                        let label = workout.timedSetID == nil ? "Rest " : "Set "
                        Text(remaining > 0 ? label + remaining.clockText : Int(context.date.timeIntervalSince(workout.start)).clockText)
                            .font(.subheadline.monospacedDigit()).foregroundStyle(Color.lime)
                    }
                }
                .padding(.horizontal, 18).padding(.vertical, 12).card(radius: 21, color: .raised)
            }
            .buttonStyle(.plain).padding(.horizontal, 12).padding(.bottom, 5)
        }
    }
}
