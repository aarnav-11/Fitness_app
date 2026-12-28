import Foundation

@main struct CheckSync {
    static func main() async throws {
        let env = ProcessInfo.processInfo.environment
        let connection = Connection(url: URL(string: env["TEST_ORIGIN"]!)!, key: env["TEST_KEY"]!)
        let storage = Storage(folder: URL(fileURLWithPath: env["TEST_FOLDER"]!))
        var (journal, _) = try storage.load()
        func sync(expectedConflicts: Set<String> = []) async throws {
            repeat {
                let request = journal.request
                let response = try await connection.sync(request)
                journal.merge(response, sent: request)
                try storage.save(journal)
            } while !journal.request.changes.isEmpty
            precondition(Set(journal.conflicts.keys) == expectedConflicts)
        }
        let date = ISO8601DateFormatter().date(from: "2026-12-27T09:00:00Z")!
        switch CommandLine.arguments[1] {
        case "first":
            precondition(journal.setAccountEmail("Lifter+test@example.com"))
            journal.save(Entry(.weight(WeighIn(kg: 80.75)), at: date))
            try await sync()
            precondition(journal.registeredEmail == "lifter+test@example.com")
        case "reopen":
            precondition(journal.registeredEmail == "lifter+test@example.com")
            var different = Journal()
            precondition(different.setAccountEmail("another@example.com"))
            do {
                _ = try await connection.sync(different.request)
                preconditionFailure("Expected a different account")
            } catch SyncFailure.accountMismatch {}
            precondition(journal.entries.count == 1)
            journal.save(Entry(.weight(WeighIn(kg: 80)), at: date.addingTimeInterval(90)))
            try await sync()
            let entries = journal.entries
            precondition(entries.weights.count == 3)
            precondition(entries.meals.first?.meal?.calories == 570)
            precondition(journal.goals.protein == 130)
            let daily = entries.nutritionByDay()
            let macros = daily.values.first!.macros(toward: journal.goals)
            precondition(macros.map(\.grams) == [40, 60, 18])
            precondition(macros.map(\.fraction) == [40.0 / 130, 0, 0])
            precondition(entries.workoutDays().isEmpty)
            let later = date.addingTimeInterval(3 * 86400)
            let plan = journal.planned(on: later).first!.routine!
            let preset = CreatorPreset.source(plan.sourceURL)!
            var expected = preset.training
            expected.schedule(later)
            precondition(preset.id == "bumstead-pull" && plan == expected)
            precondition(plan.exercises.allSatisfy { preset.demo(for: $0.name) != nil })
            var starter = Training.presets[3]
            starter.schedule(later.addingTimeInterval(86400))
            journal.save(Entry(.routine(starter)))
            let routine = journal.planned(on: date).first!
            precondition(routine.routine?.creator == "Test coach")
            precondition(routine.routine!.exercises[0].sets.map(\.kg) == [42.5, 45])
            var workout = WorkoutDraft(plan: routine.routine!, routineID: routine.id, unit: .lb, start: date)
            precondition(workout.creator == "Test coach")
            let clip = workout.exercises[0].youtube?.demo(for: "Row")
            precondition(clip?.watchURL.absoluteString == "https://www.youtube.com/watch?v=DXL18E7QRbk&t=184s")
            precondition(clip?.end == 215)
            precondition(workout.exercises[0].restSeconds == 75)
            workout.exercises[0].sets[0].done = true
            workout.exercises[0].sets[0].reps = "11"
            journal.save(Entry(.workout(workout.completed(at: date.addingTimeInterval(1200))!), at: date))
            journal.save(Entry(.face, at: date))
            let face = entries.compactMap(\.faceRoutine).first!
            precondition(face.moves == ["Brow fan", "Temple circles"])
            let draft = WorkoutDraft(face: face, start: date)
            precondition(draft.exercises.first?.sets.first?.seconds == "36")
            journal.save(Entry(.faceWorkout(FaceRoutine(name: face.name, moves: [face.moves[0]])), at: date))
            var meal = entries.meals.first!
            var nutrition = meal.meal!
            nutrition.calories = 620
            meal.content = .meal(nutrition)
            journal.save(meal)
            try await sync()
            precondition(journal.planned(on: date).isEmpty)
            precondition(journal.entries.workoutDays() == [Calendar.current.startOfDay(for: date)])
        case "final":
            precondition(journal.entries.faceDays() == [Calendar.current.startOfDay(for: date)])
            let openedRoutine = journal.entries.routines.first { $0.routine?.name == "Pull" }!
            var goals = journal.goals
            goals.calories = 2150
            journal.save(Entry(.goals(goals)))
            for i in 0..<60 {
                journal.save(Entry(.weight(WeighIn(kg: Double(i) / 10 + 75)), at: date.addingTimeInterval(-86400 - Double(i))))
            }
            try await sync(expectedConflicts: ["goals"])
            precondition(journal.entries.pendingWorkoutDays == ["2026-12-29", "2026-12-30"])
            precondition(journal.goals.calories == 2150)
            precondition(journal.entries.weights.count == 63)
            journal.resolve("goals", useLocal: false)
            precondition(journal.entries.workouts.count == 1)
            precondition(journal.goals.calories == 2300)
            precondition(journal.goals.protein == 130)
            var editedPlan = openedRoutine.routine!
            editedPlan.name = "Pull session"
            var edited = openedRoutine
            edited.content = .routine(editedPlan)
            journal.save(edited, replacing: openedRoutine)
            precondition(journal.conflicts[edited.id]?.routine?.scheduledDays?.count == 2)
            journal.resolve(edited.id, useLocal: false)
            journal.remove(journal.entries.meals.first!)
            try await sync()
            precondition(journal.entries.meals.isEmpty)
            precondition(journal.entries.nutritionByDay().isEmpty && journal.entries.workoutDays().count == 1)
        default: preconditionFailure("Unknown test stage")
        }
    }
}
