import SwiftUI

struct SettingsScreen: View {
    @Binding var design: ProgressDesign
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var setup = false
    @State private var account = false
    @State private var editGoals = false

    var body: some View {
        @Bindable var store = store
        NavigationStack {
            Form {
                Section("Account") {
                    if let email = store.journal.registeredEmail {
                        Text(email).textSelection(.enabled)
                    } else {
                        Button { account = true } label: {
                            HStack {
                                Text(store.journal.accountEmail ?? "Create account")
                                Spacer()
                                if store.journal.accountEmail != nil { Text("Edit").foregroundStyle(Color.muted) }
                                Chevron()
                            }
                        }
                        .disabled(store.isSyncing)
                    }
                    AssistantLinks()
                }
                Section("Appearance") {
                    NavigationLink {
                        DesignGallery(design: $design) { dismiss() }
                    } label: {
                        HStack {
                            Text("Design gallery")
                            Spacer()
                            ProgressMark.sample().frame(width: 40, height: 28)
                        }
                    }
                }
                Section("Training") {
                    Picker("Weight unit", selection: $store.unit) {
                        Text("Kilograms").tag(MassUnit.kg)
                        Text("Pounds").tag(MassUnit.lb)
                    }
                    Button("Edit goals") { editGoals = true }
                    Button("Walk through setup") { setup = true }
                }
                NotificationSection()
                ConnectionSection()
            }
            .formBackground()
            .pageTitle("Settings")
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
            .sheet(isPresented: $account) {
                AccountScreen(fromSettings: true) { account = false }
            }
            .sheet(isPresented: $editGoals) {
                GoalsForm(store.journal.goals, unit: store.unit)
            }
            .sheet(isPresented: $setup) {
                SetupScreen(unit: store.unit, goals: store.journal.goals) { setup = false }
            }
        }
    }
}

private struct NotificationSection: View {
    @Environment(AppNotifications.self) private var notifications
    @AppStorage("restAlerts") private var restAlerts = false

    var body: some View {
        @Bindable var notifications = notifications
        Section {
            if notifications.blocked {
                Text("Notifications are off in iPhone Settings.").foregroundStyle(.orange)
                #if os(iOS)
                Link("Open notification settings", destination: URL(string: UIApplication.openNotificationSettingsURLString)!)
                #endif
            } else if notifications.failed {
                Button("Couldn’t schedule notifications. Try again") { notifications.refresh() }
            }
            Toggle("Rest alerts", isOn: permitted($restAlerts))
            ForEach(ReminderKind.allCases, id: \.self) { kind in
                Toggle(isOn: permitted(Binding(get: { notifications.enabled.contains(kind) }, set: { on in
                    if on { notifications.enabled.insert(kind) }
                    else { notifications.enabled.remove(kind) }
                }))) {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(kind.label)
                        if kind == .rings {
                            Text("Get a morning boost and an evening heads-up when a nutrition ring is almost full. Up to two a day.")
                                .font(.caption).foregroundStyle(Color.muted)
                        }
                        if let next = notifications.upcoming.first(where: { $0.kind == kind && $0.date > Date() }) {
                            Text("Next \(next.date.formatted(.dateTime.month().day().hour().minute()))")
                                .font(.caption).foregroundStyle(Color.muted)
                        }
                    }
                }
                #if os(iOS)
                if kind == .face && notifications.enabled.contains(.face) {
                    Toggle(isOn: $notifications.useMorningMovement) {
                        VStack(alignment: .leading, spacing: 3) {
                            Text("Use morning movement")
                            Text(notifications.useMorningMovement && notifications.motionUnavailable
                                 ? "Motion access unavailable. The reminder stays at 7:30 AM."
                                 : "Move the 7:30 AM reminder later if your first walk or run with your iPhone is usually later. Uses at least three recent mornings.")
                                .font(.caption).foregroundStyle(Color.muted)
                        }
                    }
                }
                #endif
            }
        } header: { Text("Notifications") } footer: {
            Text("On planned days, get a reminder about 30 minutes before your usual workout. Setline learns workout and meal times from three or more days of recent logs. Log a meal early to skip its reminder.")
        }
        .disabled(notifications.requesting)
    }

    private func permitted(_ value: Binding<Bool>) -> Binding<Bool> {
        Binding(get: { value.wrappedValue }, set: { on in
            if !on { value.wrappedValue = false }
            else {
                Task {
                    if await notifications.request() { value.wrappedValue = true }
                }
            }
        })
    }
}

struct AssistantLinks: View {
    @Environment(AppStore.self) private var store
    @State private var selected: Assistant?
    var afterConnect: () -> Void = {}

    enum Assistant: String, Identifiable {
        case codex = "Codex", claude = "Claude"
        var id: String { rawValue }
    }

    var body: some View {
        if store.journal.accountEmail != nil {
            HStack(spacing: 12) {
                Button("Add to Codex") { selected = .codex }.frame(minHeight: 44)
                Text("·").foregroundStyle(Color.muted).accessibilityHidden(true)
                if let link = store.connection?.claudeInstallURL {
                    Link("Add to Claude", destination: link).frame(minHeight: 44)
                } else {
                    Button("Add to Claude") { selected = .claude }.frame(minHeight: 44)
                }
            }
            .font(.subheadline.weight(.medium)).multilineTextAlignment(.center)
            .buttonStyle(.borderless).foregroundStyle(Color.lime).tint(.lime).frame(maxWidth: .infinity)
            .sheet(item: $selected, onDismiss: afterConnect) { assistant in
                AssistantSetup(assistant: assistant)
            }
        }
    }
}

struct AssistantSetup: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var copied = false
    let assistant: AssistantLinks.Assistant

    var body: some View {
        NavigationStack {
            Form {
                if let connection = store.connection {
                    if assistant == .codex {
                        Section {
                            Text(connection.codexCommand).font(.callout.monospaced()).textSelection(.enabled)
                            Button(copied ? "Copied" : "Copy command") {
                                #if os(iOS)
                                UIPasteboard.general.string = connection.codexCommand
                                #else
                                NSPasteboard.general.clearContents()
                                NSPasteboard.general.setString(connection.codexCommand, forType: .string)
                                #endif
                                copied = true
                            }
                        } header: { Text("Run in Terminal on your Mac") } footer: {
                            Text("Approve access on your Setline server, then restart Codex and type /mcp.")
                        }
                    } else if let link = connection.claudeInstallURL {
                        Link("Open Claude", destination: link)
                    } else {
                        Text("Claude needs a public HTTPS address. Connect this journal to your hosted Setline server first.")
                    }
                } else {
                    Text("Connect your journal first. You’ll approve \(assistant.rawValue) separately on your Setline server.")
                    ConnectionSection()
                }
            }
            .formBackground().pageTitle("Add to \(assistant.rawValue)")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }.disabled(store.isSyncing)
                }
            }
        }
        .interactiveDismissDisabled(store.isSyncing)
    }
}

struct ConnectionSection: View {
    @Environment(AppStore.self) private var store
    #if targetEnvironment(simulator)
    @State private var address = "http://127.0.0.1:8787"
    #else
    @State private var address = ""
    #endif
    @State private var key = ""
    @State private var disconnect = false

    var body: some View {
        Section {
            if let connection = store.connection {
                LabeledContent("Server", value: connection.url.host ?? "")
                if store.journal.accountEmail != nil {
                    ShareLink("Share MCP address", item: connection.mcpURL)
                }
                if let last = store.journal.lastSync {
                    LabeledContent("Last sync") { Text(last, style: .relative) + Text(" ago") }
                }
                Button("Sync now") { Task { await store.sync() } }.disabled(store.isSyncing)
                Button("Disconnect", role: .destructive) { disconnect = true }.disabled(store.isSyncing)
                    .confirmationDialog("Disconnect this iPhone?", isPresented: $disconnect, titleVisibility: .visible) {
                        Button("Disconnect", role: .destructive) { store.disconnect() }
                    } message: { Text("Your journal stays on this device and on the server. Assistants can still log to the server.") }
            } else {
                TextField("Server URL", text: $address)
                    .autocorrectionDisabled()
                    #if os(iOS)
                    .textInputAutocapitalization(.never).keyboardType(.URL)
                    #endif
                SecureField("App key", text: $key)
                    .autocorrectionDisabled()
                    #if os(iOS)
                    .textInputAutocapitalization(.never)
                    #endif
                if !address.trimmed.isEmpty && Connection.origin(address) == nil {
                    Text("Use your HTTPS server address without a key or query, such as https://fitness.example.com.")
                        .font(.footnote).foregroundStyle(.orange)
                }
                Button("Connect and sync") {
                    guard let url = Connection.origin(address) else { return }
                    Task {
                        await store.connect(Connection(url: url, key: key.trimmed))
                        if store.connection != nil { key = "" }
                    }
                }
                .disabled(store.isSyncing || Connection.origin(address) == nil || key.trimmed.isEmpty)
            }
            if store.isSyncing { ProgressView() }
            if let error = store.syncIssue { Text(error).font(.footnote).foregroundStyle(.orange) }
        } header: { Text("Sync") } footer: {
            if store.connection == nil {
                Text("Enter your server URL and APP_KEY, or keep logging offline. ChatGPT and Claude use the same URL with /mcp at the end.")
                #if os(iOS) && !targetEnvironment(simulator)
                Text("On iPhone, use your hosted HTTPS address. Localhost refers to this phone.")
                #endif
            } else {
                Text("This iPhone syncs when you open the app, save a change, or pull to refresh.")
            }
        }
        ForEach(store.journal.conflicts.values.sorted { $0.id < $1.id }) { remote in
            if let local = store.journal.entry(remote.id) {
                Section("Choose which change to keep") {
                    version("On this iPhone", local)
                    version("On the server", remote)
                    Button("Keep iPhone version") { store.resolve(remote.id, useLocal: true) }
                    Button("Use server version") { store.resolve(remote.id, useLocal: false) }
                }
            }
        }
    }

    private func version(_ label: String, _ entry: Entry) -> some View {
        VStack(alignment: .leading, spacing: 7) {
            Text(label).font(.caption).foregroundStyle(Color.muted)
            Text(summary(entry))
            if entry.weight != nil || entry.meal != nil || entry.workout != nil || entry.isFace {
                Text(entry.at.formatted(date: .abbreviated, time: .shortened))
                    .font(.subheadline).foregroundStyle(Color.muted)
            }
            if let plan = entry.routine ?? entry.workout {
                DisclosureGroup("Workout details") {
                    if let seconds = plan.durationSeconds { Text(seconds.clockText) }
                    if let notes = plan.notes { Text(notes) }
                    ForEach(Array(plan.exercises.enumerated()), id: \.offset) { _, exercise in
                        ExerciseSummary(exercise: exercise, unit: store.unit)
                    }
                }
            }
        }
    }

    private func summary(_ entry: Entry) -> String {
        switch entry.content {
        case .deleted: return "Deleted"
        case .face: return "Facial exercise"
        case .faceRoutine(let routine), .faceWorkout(let routine):
            return routine.name + " · " + routine.moves.joined(separator: ", ")
        case .weight(let weight): return store.unit.text(weight.kg) + " " + store.unit.rawValue
        case .meal(let meal):
            return meal.name + " · " + meal.calories.number + " kcal\n" +
                meal.protein.number + "g protein · " + meal.carbs.number + "g carbs · " + meal.fat.number + "g fat" +
                (meal.estimated ? " · Estimated" : "")
        case .workout(let plan), .routine(let plan):
            let days = plan.scheduledDays?.joined(separator: ", ") ?? ""
            return plan.name + " · " + plan.setCount.counted("set") + " " + days
        case .goals(let goals):
            if goals == Goals() { return "No goals set" }
            return [goals.weeklyWorkouts.map { $0.counted("workout") },
                    goals.targetWeightKg.map { store.unit.text($0) + " " + store.unit.rawValue },
                    goals.calories.map { $0.number + " kcal" },
                    goals.protein.map { $0.number + " g protein" }, goals.carbs.map { $0.number + " g carbs" },
                    goals.fat.map { $0.number + " g fat" }].compactMap { $0 }.joined(separator: " · ")
        }
    }
}
