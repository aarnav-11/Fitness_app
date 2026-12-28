import XCTest
@testable import Setline

final class ModelTests: XCTestCase {
    func testVideoSourcesStayInThePlayerAtTheRightTime() throws {
        let sources = CreatorPreset.all.map(\.sourceURL) + TrainingSplit.all.map(\.source)
        for source in sources {
            let url = try XCTUnwrap(URL(string: source))
            let demo = ExerciseDemo.source(url, name: "Session")
            guard url.host == "www.youtube.com" else {
                XCTAssertNil(demo)
                continue
            }
            let video = try XCTUnwrap(demo)
            let params = try XCTUnwrap(URLComponents(string: source)?.queryItems)
            let id = try XCTUnwrap(params.first { $0.name == "v" }?.value)
            let time = params.first { $0.name == "t" }?.value ?? "0s"
            XCTAssertEqual(video.embedURL.host, "www.youtube-nocookie.com")
            XCTAssertEqual(video.embedURL.path, "/embed/" + id)
            XCTAssertEqual("\(video.start)s", time)
            XCTAssertTrue(video.embedURL.absoluteString.contains("playsinline=1"))
            XCTAssertNil(video.end)
        }
    }

    func testFormClipsAndShortsCanSwitchToTheirFullVideo() throws {
        let url = try XCTUnwrap(URL(string: "https://www.youtube-nocookie.com/embed/unpNp3Wi2Gk?start=733&end=812"))
        let form = try XCTUnwrap(ExerciseDemo.source(url, name: "Chest press"))
        XCTAssertEqual(form.start, 733)
        XCTAssertEqual(form.end, 812)
        XCTAssertTrue(form.fullVideo.embedURL.absoluteString.contains("start=733&playsinline=1"))
        let preset = try XCTUnwrap(CreatorPreset.all.first { $0.id == "bumstead-push" })
        let move = try XCTUnwrap(preset.exercises.first { $0.short != nil })
        let short = try XCTUnwrap(preset.demo(for: move.name))
        XCTAssertNotEqual(short.embedURL, short.fullVideo.embedURL)
        XCTAssertEqual(short.fullVideo.embedURL.path, "/embed/" + short.video)
        XCTAssertNil(short.fullVideo.end)
        XCTAssertEqual(short.fullVideo.start, short.start)
        let shared = try XCTUnwrap(URL(string: "https://youtu.be/unpNp3Wi2Gk?t=733"))
        XCTAssertEqual(ExerciseDemo.source(shared, name: "Press")?.embedURL, form.fullVideo.embedURL)
    }

    func testOnlyValidYouTubeSourcesCanBecomePlayerURLs() throws {
        for source in ["https://www.youtube.com.invalid/watch?v=unpNp3Wi2Gk", "https://example.com/watch?v=unpNp3Wi2Gk",
                       "https://www.youtube.com/@example", "http://youtu.be/unpNp3Wi2Gk",
                       "https://www.youtube.com/watch?v=invalid", "https://youtu.be/unpNp3Wi2Gk?start=12&end=11"] {
            XCTAssertNil(ExerciseDemo.source(try XCTUnwrap(URL(string: source)), name: "Source"), source)
        }
    }

    func testFacialExercisesHaveDistinctGuidedSegments() throws {
        let library = try XCTUnwrap(FaceLibrary.shared)
        XCTAssertEqual(library.instructor, "Danielle Collins")
        XCTAssertEqual(library.exercises.count, 76)
        let moves = [library.featured] + library.exercises
        XCTAssertEqual(Set(moves.map(\.id)).count, moves.count)
        var links = Set<URL>()
        for move in moves {
            XCTAssertFalse(move.cue.isEmpty)
            XCTAssertFalse(move.highlight.isEmpty)
            let demo = try XCTUnwrap(move.youtube.demo(for: move.name, channel: library.instructor))
            XCTAssertEqual(demo.channel, library.instructor)
            XCTAssertEqual(demo.embedURL.host, "www.youtube-nocookie.com")
            XCTAssertTrue(demo.embedURL.absoluteString.contains("start=\(move.youtube.start)&end=\(move.youtube.end)&playsinline=1"))
            XCTAssertTrue(links.insert(demo.watchURL).inserted)
        }
    }

    func testFacialExerciseSearchAndAreaFiltersCombine() throws {
        let library = try XCTUnwrap(FaceLibrary.shared)
        XCTAssertEqual(library.areas, ["All", "Puffiness", "Cheeks", "Jaw", "Eyes", "Brows", "Forehead", "Mouth", "Relaxation"])
        XCTAssertEqual(library.results(area: "All", query: "  ").count, library.exercises.count)
        XCTAssertEqual(library.results(area: "All", query: "bloating").map(\.id), library.results(area: "Puffiness", query: "").map(\.id))
        XCTAssertEqual(library.results(area: "Puffiness", query: "  SWEEP  under-eye ").map(\.name), ["Under-eye sweep"])
        XCTAssertEqual(library.results(area: "Cheeks", query: "fascia").count, 4)
        XCTAssertEqual(library.results(area: "Eyes", query: "hands-free").count, 4)
        XCTAssertTrue(library.results(area: "Jaw", query: "under-eye").isEmpty)
    }

    func testFeaturedWorkoutsAndGoalSearch() throws {
        let picks = CreatorPreset.picks
        XCTAssertEqual(Set(picks.map(\.creator)).count, picks.count)
        XCTAssertEqual(picks.prefix(3).map(\.id), ["bumstead-2020-chest", "alex-eubank", "cutler-legs"])
        XCTAssertEqual(TrainingSplit.ranked.first?.id, "bumstead-olympia")
        for preset in picks {
            if let id = preset.featured?.split {
                let split = try XCTUnwrap(TrainingSplit.all.first { $0.id == id })
                XCTAssertTrue(split.complete && split.days.contains(preset.id))
            }
        }
        XCTAssertEqual(CreatorPreset.search("CBomb").count, 13)
        XCTAssertEqual(CreatorPreset.search("Alex Eubank's chess").first?.id, "alex-eubank")
        XCTAssertEqual(CreatorPreset.search("back").first?.id, "sulek-back")
        XCTAssertEqual(CreatorPreset.search("legs").first?.id, "cutler-legs")
        let chest = CreatorPreset.search("upper chest activation")
        XCTAssertTrue(chest.contains { $0.id == "bumstead-2020-chest" })
        XCTAssertTrue(chest.allSatisfy { $0.movement != nil && $0.preset.targets.primary.contains("Chest") })
        XCTAssertFalse(chest.contains { $0.id == "alex-eubank" })
        XCTAssertEqual(chest.map(\.id), CreatorPreset.search("I want to target my upper pecs").map(\.id))
        let cardio = CreatorPreset.search("fat burn on treadmill")
        XCTAssertEqual(cardio.prefix(3).map(\.id), ["treadchic-incline", "ibx-tempo", "sunny-walk-jog"])
        XCTAssertEqual(cardio.prefix(3).compactMap(\.movement), ["33 min on treadmill", "30 min on treadmill", "10 min on treadmill"])
        XCTAssertEqual(CreatorPreset.search("treadmill", category: "Cardio").count, 3)
        XCTAssertTrue(CreatorPreset.search("upper chest activation", category: "Cardio").isEmpty)
        let written = try XCTUnwrap(CreatorPreset.all.first { $0.published == nil })
        XCTAssertTrue(CreatorPreset.search(written.creator).contains { $0.id == written.id })
    }

    func testCreatorLibraryAndExerciseVideos() throws {
        XCTAssertEqual(CreatorPreset.all.count, 271)
        XCTAssertEqual(CreatorPreset.creators.count, 72)
        XCTAssertEqual(CreatorPreset.all.flatMap(\.exercises).count, 1634)
        XCTAssertEqual(CreatorPreset.search("CBum   Pull").map(\.id), ["bumstead-pull"])
        XCTAssertEqual(CreatorPreset.search("Chris Bumstead's push day").map(\.id), ["bumstead-push"])
        XCTAssertEqual(CreatorPreset.search("Jeff Nippard Pull B").map(\.id), ["nippard-pull-b"])
        XCTAssertEqual(CreatorPreset.search("Jeff’s push A").map(\.id), ["nippard-push-a"])
        XCTAssertEqual(CreatorPreset.search("Nippard Kroc row").map(\.id), ["nippard-pull-b"])
        for preset in CreatorPreset.all {
            let plan = preset.training
            XCTAssertTrue(plan.scheduledDays?.isEmpty == true)
            XCTAssertEqual(CreatorPreset.source(plan.sourceURL)?.id, preset.id)
            for exercise in plan.exercises {
                XCTAssertFalse(MuscleTargets([exercise.name]).primary.isEmpty)
                XCTAssertTrue(exercise.sets.allSatisfy { $0.kg == 0 && ($0.seconds ?? $0.reps) > 0 })
                guard let video = preset.video else {
                    let source = try XCTUnwrap(URL(string: preset.sourceURL))
                    if preset.id.hasPrefix("will-tennyson-upper-lower-") {
                        XCTAssertEqual(ExerciseDemo.source(source, name: preset.title)?.video, "zi36FsaPsBY")
                        XCTAssertNotNil(source.fragment)
                    } else {
                        XCTAssertEqual(source.host, "www.boostcamp.app")
                    }
                    XCTAssertNil(preset.demo(for: exercise.name))
                    continue
                }
                let demo = try XCTUnwrap(preset.demo(for: exercise.name))
                let end = try XCTUnwrap(demo.end)
                XCTAssertTrue(demo.start < end)
                XCTAssertEqual(demo.watchURL.absoluteString, "https://www.youtube.com/watch?v=\(video)&t=\(demo.start)s")
                XCTAssertEqual(demo.embedURL.host, "www.youtube-nocookie.com")
                XCTAssertEqual(demo.embedURL.path, "/embed/" + (demo.short ?? video))
                XCTAssertTrue(demo.embedURL.absoluteString.contains("start=\(demo.short == nil ? demo.start : 0)&end=\(demo.shortSeconds ?? end)&playsinline=1"))
            }
        }
        XCTAssertNil(CreatorPreset.source("https://example.invalid/?v=Ea5KbgVDdWQ"))
        XCTAssertNil(CreatorPreset.source(nil))
    }

    func testCreatorVideosRemainWithTheirMovementsThroughEditsAndLogging() throws {
        let preset = try XCTUnwrap(CreatorPreset.all.first { $0.id == "bumstead-trisets" })
        var draft = WorkoutDraft(plan: preset.training.asRoutine, unit: .kg)
        draft.exercises.swapAt(0, 6)
        draft.exercises[0].sets[0].load = "45"
        draft.exercises[0].sets[0].done = true
        let reopened = try JSONDecoder().decode(WorkoutDraft.self, from: JSONEncoder().encode(draft))
        let log = try XCTUnwrap(reopened.completed(at: Date()))
        let source = try XCTUnwrap(CreatorPreset.source(log.sourceURL))
        XCTAssertEqual(log.exercises.count, 1)
        XCTAssertEqual(log.exercises[0].sets.first?.kg, 45)
        XCTAssertEqual(source.demo(for: log.exercises[0].name)?.start, 1246)
        XCTAssertTrue(source.demo(for: " T-BAR ROW ")?.shared == true)
        XCTAssertNil(source.demo(for: "Changed movement"))
    }

    func testMusclesAndSchedules() throws {
        let press = MuscleTargets(["Incline dumbbell press"])
        XCTAssertEqual(press.primary, ["Chest"])
        XCTAssertEqual(press.support, ["Shoulders", "Triceps"])
        XCTAssertEqual(MuscleTargets(["Unknown move"]).primary, [])
        let full = MuscleTargets(["Bench press", "Shoulder press"])
        XCTAssertTrue(full.primary.contains("Shoulders"))
        XCTAssertFalse(full.support.contains("Shoulders"))
        let split = try XCTUnwrap(TrainingSplit.all.first { $0.id == "nippard-ppl" })
        XCTAssertEqual(split.days.last, "Rest")
        XCTAssertEqual(split.plans(starting: Date()).count, 6)
        let prep = try XCTUnwrap(TrainingSplit.all.first { $0.id == "bumstead-olympia" })
        XCTAssertTrue(prep.matches("CBum’s split"))
        XCTAssertTrue(prep.matches("Bumstead chest"))
        let first = try XCTUnwrap(prep.session(prep.days[0]))
        XCTAssertEqual(first.video, "yFdbirlDYsY")
        XCTAssertEqual(first.exercises.count, 7)
        let prepStart = Date()
        let prepDays = prep.plans(starting: prepStart)
        XCTAssertEqual(prepDays.map { $0.exercises.count }, [7, 8, 10, 6, 7, 7])
        XCTAssertEqual(prepDays.compactMap { $0.scheduledDays?.first },
                       [0, 1, 2, 4, 5, 6].map { Calendar.current.date(byAdding: .day, value: $0, to: prepStart)!.dayKey() })
        let later = try XCTUnwrap(TrainingSplit.all.first { $0.id == "sulek-return" })
        XCTAssertTrue(later.matches("Sam Sulek back"))
        XCTAssertEqual(later.session(later.days[2])?.video, "TFcyHiQt52k")
        XCTAssertEqual(later.plans(starting: prepStart)[2].setCount, 9)
        XCTAssertTrue(split.matches("Jeff Nippard PPL"))
        let bulk = try XCTUnwrap(TrainingSplit.all.first { $0.id == "sulek-rebirth" })
        let start = Date()
        let plans = bulk.plans(starting: start)
        XCTAssertEqual(plans.map { $0.scheduledDays?.count }, [1, 1, 1, 1, 1])
        XCTAssertTrue(bulk.plans(starting: start, existing: plans).isEmpty)
        XCTAssertTrue(MuscleTargets(["Rower"]).primary.contains("Quads"))
        XCTAssertTrue(MuscleTargets(["Diamond push-up"]).support.contains("Chest"))
    }

    func testGymCollectionsAndDocumentedPrograms() throws {
        let gym = CreatorPreset.all.filter { $0.matchesCategory("Diamond Gym") }
        XCTAssertEqual(gym.map(\.creator), ["Jesse James West", "Ashton Hall", "Will Tennyson"])
        XCTAssertEqual(CreatorPreset.search("Unc").map(\.id), gym.map(\.id))
        XCTAssertEqual(CreatorPreset.search("Trent Twins").map(\.preset.creator), ["The Tren Twins"])
        XCTAssertEqual(Set(CreatorPreset.all.filter { $0.matchesCategory("YoungLA") }.map(\.creator)).count, 6)
        let will = try XCTUnwrap(TrainingSplit.all.first { $0.matches("Will Terenician") })
        XCTAssertEqual(will.plans(starting: Date()).map { $0.exercises.count }, [6, 7, 6, 7])
        let patty = try XCTUnwrap(TrainingSplit.all.first { $0.matches("Lean Beef Patty") })
        XCTAssertEqual(patty.plans(starting: Date()).map { $0.exercises.count }, [5, 5, 4, 5])
        XCTAssertTrue(patty.matches("YoungLA"))
    }

    func testSharedSourcesKeepEachTrainingDayAndReuseOnlyRepeatedSessions() throws {
        let start = Date()
        for split in TrainingSplit.all where split.complete {
            let plans = split.plans(starting: start)
            let days = split.days.filter { $0 != "Rest" }
            XCTAssertEqual(plans.count, Set(days).count)
            XCTAssertEqual(plans.flatMap { $0.scheduledDays ?? [] }.count, days.count)
            XCTAssertTrue(split.plans(starting: start, existing: plans).isEmpty)
        }
        let rotation = try XCTUnwrap(TrainingSplit.all.first { $0.id == "athlean-x" })
        XCTAssertEqual(rotation.plans(starting: start).map { $0.scheduledDays?.count }, [3, 3])
        let phul = try XCTUnwrap(TrainingSplit.all.first { $0.id == "brandon-campbell" })
        XCTAssertEqual(phul.plans(starting: start).count, 4)
    }

    func testImportedExerciseDemoSurvivesDraftAndHasOnlyTrustedURLs() throws {
        let clip = YouTubeSegment(id: "DXL18E7QRbk", start: 184, end: 215)
        let row = Exercise(name: "One-arm row", sets: [LiftSet(kg: 20, reps: 10)], youtube: clip)
        var draft = WorkoutDraft(plan: Training(name: "Custom pull", exercises: [row]), unit: .lb)
        draft.exercises[0].sets[0].done = true
        let reopened = try JSONDecoder().decode(WorkoutDraft.self, from: JSONEncoder().encode(draft))
        let result = try XCTUnwrap(reopened.completed(at: Date())?.exercises.first)
        XCTAssertEqual(result.youtube, clip)
        XCTAssertEqual(result.youtube?.demo(for: result.name)?.watchURL.absoluteString,
                       "https://www.youtube.com/watch?v=DXL18E7QRbk&t=184s")
        XCTAssertNil(YouTubeSegment(id: "../bad/path", start: 0, end: 12).demo(for: "Row"))
        XCTAssertNil(YouTubeSegment(id: clip.id, start: 12, end: 12).demo(for: "Row"))
        draft.exercises[0].name = "Biceps curl"
        XCTAssertNil(draft.exercises[0].youtube)
    }

    func testIndividualSetWeightsPersistThroughLogging() throws {
        var draft = WorkoutDraft(plan: Training.presets[0], unit: .kg)
        draft.exercises[0].sets[0].load = "60"
        XCTAssertEqual(draft.exercises[0].sets.map(\.load), ["60", "", ""])
        draft.exercises[0].sets[0].done = true
        draft.exercises[0].sets[1].load = "65"
        draft.exercises[0].sets[2].load = "62.5"
        draft.exercises[0].addSet()
        XCTAssertEqual(draft.exercises[0].sets.map(\.load), ["60", "65", "62.5", "62.5"])
        draft.exercises[0].sets[1].done = true
        let saved = try JSONDecoder().decode(WorkoutDraft.self, from: JSONEncoder().encode(draft))
        let workout = try XCTUnwrap(saved.completed(at: Date()))
        XCTAssertEqual(workout.exercises[0].sets.map(\.kg), [60, 65])
        XCTAssertEqual(workout.volume, 1000)
    }

    func testSetWeightSupportsPoundsAndBodyweight() throws {
        var draft = WorkoutDraft(plan: Training.presets[1], unit: .lb)
        draft.exercises[0].sets[0].load = "135"
        draft.exercises[0].sets[0].done = true
        draft.exercises[0].sets[1].load = ""
        let plan = try XCTUnwrap(draft.training(checkedOnly: false))
        XCTAssertEqual(plan.exercises[0].sets[0].kg, 61.23496995, accuracy: 0.00001)
        XCTAssertEqual(plan.exercises[0].sets[1].kg, 0)
        draft.exercises[0].sets[1].load = "-1"
        XCTAssertNil(draft.training(checkedOnly: false))
    }

    func testUnitsAndDecimalEntry() {
        XCTAssertEqual(MassUnit.lb.kilograms(135), 61.23496995, accuracy: 0.00001)
        XCTAssertEqual(MassUnit.lb.display(70), 154.32358, accuracy: 0.0001)
        XCTAssertEqual(MassUnit.kg.display(70), 70)
        XCTAssertEqual("72,5".decimal, 72.5)
        XCTAssertEqual("72.25".decimal, 72.25)
        XCTAssertEqual(2300.formatted().decimal, 2300)
        XCTAssertEqual(12345.5.formatted().decimal, 12345.5)
        for invalid in ["-5", "NaN", "5,2.3", "10kg", "1e3", ""] {
            XCTAssertNil(invalid.decimal)
        }
    }

    func testUndoOnlyCancelsRestForItsOwnSet() {
        var draft = WorkoutDraft(plan: Training.presets[1], unit: .kg)
        var first = draft.exercises[0].sets[0]
        var second = draft.exercises[0].sets[1]
        first.done = true
        draft.setCompletionChanged(first, seconds: 90)
        XCTAssertNotNil(draft.restUntil)
        second.done = true
        draft.setCompletionChanged(second, seconds: 60)
        first.done = false
        draft.setCompletionChanged(first, seconds: 90)
        XCTAssertNotNil(draft.restUntil)
        second.done = false
        draft.setCompletionChanged(second, seconds: 60)
        XCTAssertNil(draft.restUntil)
    }

    func testTrainingLogSumsActualSets() {
        let plan = Training(name: "Push", exercises: [
            Exercise(name: "Press", sets: [LiftSet(kg: 60, reps: 8), LiftSet(kg: 65, reps: 6)]),
            Exercise(name: "Dip", sets: [LiftSet(kg: 0, reps: 12)])
        ])
        XCTAssertEqual(plan.setCount, 3)
        XCTAssertEqual(plan.volume, 870)
        let start = Date(timeIntervalSince1970: 1_700_000_000)
        var draft = WorkoutDraft(plan: plan, unit: .lb, start: start)
        XCTAssertNil(draft.completed(at: start))
        draft.exercises[0].sets[0].done = true
        let result = draft.completed(at: start.addingTimeInterval(82))
        XCTAssertEqual(result?.durationSeconds, 82)
        XCTAssertEqual(result?.exercises.count, 1)
        XCTAssertEqual(result?.exercises.first?.sets, [LiftSet(kg: 60, reps: 8)])
        XCTAssertEqual(result?.volume, 480)
    }

    func testTrendsUseLocalDaysAcrossDaylightSavingAndIgnoreFutureSessions() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try XCTUnwrap(TimeZone(identifier: "America/New_York"))
        calendar.firstWeekday = 2
        let now = try XCTUnwrap(calendar.date(from: DateComponents(year: 2026, month: 3, day: 10, hour: 8)))
        let first = try XCTUnwrap(calendar.date(from: DateComponents(year: 2026, month: 3, day: 4)))
        let plan = Training(name: "Pull", exercises: [Exercise(name: "Row", sets: [LiftSet(kg: 40, reps: 8)])])
        let sessions = [now.addingTimeInterval(90), now, first, first.addingTimeInterval(-1)].map {
            Entry(.workout(plan), at: $0)
        }
        XCTAssertEqual(sessions.lastDays(7, through: now, calendar: calendar).volume, 640)
        XCTAssertEqual(sessions.thisWeek(through: now, calendar: calendar).count, 1)
    }

    func testLatestSetsAndBestLiftsIgnoreCaseAndUnfinishedPlans() {
        func training(_ name: String, _ kg: Double, _ reps: Int) -> Training {
            Training(name: "Push", exercises: [Exercise(name: name, sets: [LiftSet(kg: kg, reps: reps)])])
        }
        let sessions = [Entry(.routine(training("Press", 100, 10))),
                        Entry(.workout(training("Press", 40, 8))),
                        Entry(.workout(training("press", 50, 5))),
                        Entry(.workout(training("PRESS", 50, 6)))]
        XCTAssertEqual(sessions.previousSets(for: " press "), [LiftSet(kg: 40, reps: 8)])
        XCTAssertEqual(sessions.bestLifts.map(\.set), [LiftSet(kg: 50, reps: 6)])
        let totals = Nutrition([
            Meal(name: "Lunch", calories: 510, protein: 39.5, carbs: 50, fat: 17, estimated: true),
            Meal(name: "Milk", calories: 120, protein: 8.5, carbs: 12, fat: 4, estimated: false)
        ])
        XCTAssertEqual([totals.calories, totals.protein, totals.carbs, totals.fat], [630, 48, 62, 21])
    }

    func testAdjustingRestKeepsTheLinkToItsSetAndRemovingTheExerciseCancelsIt() {
        let start = Date(timeIntervalSince1970: 1_700_000_000)
        var draft = WorkoutDraft(plan: Training.presets[1], unit: .kg, start: start)
        let exercise = draft.exercises[0]
        draft.rest(90, at: start, after: exercise.sets[0].id)
        draft.adjustRest(15, at: start.addingTimeInterval(5))
        XCTAssertEqual(draft.remaining(at: start.addingTimeInterval(5)), 100)
        draft.removeExercise(draft.exercises[1].id)
        XCTAssertNotNil(draft.restUntil)
        draft.removeExercise(exercise.id)
        XCTAssertNil(draft.restUntil)
        draft.rest(10, at: start)
        draft.adjustRest(-15, at: start)
        XCTAssertNil(draft.restUntil)
    }

    func testTimedSetsValidateSecondsAndSurviveDraftRestoration() throws {
        let interval = LiftSet(kg: 0, reps: 0, seconds: 30)
        let plan = Training(name: "Core", exercises: [Exercise(name: "Plank", sets: [interval])])
        var draft = WorkoutDraft(plan: plan, unit: .lb)
        XCTAssertTrue(draft.exercises[0].isTimed)
        for invalid in ["", "0", "-1", "1.5", "10000"] {
            draft.exercises[0].sets[0].seconds = invalid
            XCTAssertNil(draft.training(checkedOnly: false))
        }
        for valid in [1, 9999, 30] {
            draft.exercises[0].sets[0].seconds = String(valid)
            XCTAssertEqual(draft.training(checkedOnly: false)?.exercises.first?.sets.first?.seconds, valid)
        }
        draft.exercises[0].sets[0].done = true
        draft.exercises[0].addSet()
        let restored = try JSONDecoder().decode(WorkoutDraft.self, from: JSONEncoder().encode(draft))
        XCTAssertEqual(restored.exercises[0].sets[1].seconds, "30")
        XCTAssertFalse(restored.exercises[0].sets[1].done)
        XCTAssertEqual(restored.completed(at: Date())?.exercises[0].sets, [interval])
        let legacy = try JSONDecoder().decode(LiftSet.self, from: Data(#"{"reps":8,"kg":10}"#.utf8))
        XCTAssertNil(legacy.seconds)
    }

    func testWorkCountdownCancelsAndNeverLogsAnIntervalAutomatically() throws {
        let start = Date(timeIntervalSince1970: 1_700_000_000)
        let interval = LiftSet(kg: 0, reps: 0, seconds: 30)
        let plan = Training(name: "Core", exercises: [Exercise(name: "Plank", sets: [interval])])
        var draft = WorkoutDraft(plan: plan, unit: .kg, start: start)
        var set = draft.exercises[0].sets[0]
        draft.rest(60, at: start)
        draft.toggleTimer(for: set, at: start)
        XCTAssertNil(draft.restUntil)
        XCTAssertEqual(draft.timedSetID, set.id)
        let restored = try JSONDecoder().decode(WorkoutDraft.self, from: JSONEncoder().encode(draft))
        XCTAssertEqual(restored.remaining(at: start.addingTimeInterval(10)), 20)
        XCTAssertEqual(restored.remaining(at: start.addingTimeInterval(30)), 0)
        XCTAssertNil(restored.completed(at: start.addingTimeInterval(31)))
        draft.toggleTimer(for: set, at: start)
        XCTAssertNil(draft.timedSetID)
        XCTAssertEqual(draft.remaining(at: start), 0)
        draft.toggleTimer(for: set, at: start)
        set.done = true
        draft.setCompletionChanged(set, seconds: 15)
        XCTAssertNil(draft.timedSetID)
        XCTAssertNotNil(draft.restUntil)
        set.done = false
        draft.toggleTimer(for: set, at: start)
        draft.removeExercise(draft.exercises[0].id)
        XCTAssertEqual(draft.remaining(at: start), 0)
    }

    func testLiftHistoryCombinesBlocksAndSeparatesIntervals() throws {
        let first = LiftSet(kg: 50, reps: 8)
        let second = LiftSet(kg: 50, reps: 10)
        let best = LiftSet(kg: 55, reps: 5)
        let timed = LiftSet(kg: 0, reps: 0, seconds: 30)
        let recent = Entry(.workout(Training(name: "Pull", exercises: [
            Exercise(name: "Row", sets: [first]), Exercise(name: "Row", sets: [timed]),
            Exercise(name: " ROW ", sets: [second])])))
        let older = Entry(.workout(Training(name: "Upper", exercises: [Exercise(name: "row", sets: [best])])))
        let record = try XCTUnwrap([recent, older].bestLifts.first)
        XCTAssertEqual(record.name, "Row")
        XCTAssertEqual(record.set, best)
        XCTAssertEqual(record.sessions.map(\.id), [recent.id, older.id])
        XCTAssertEqual(record.sessions.first?.sets, [first, second])
        XCTAssertEqual(record.sessions.first?.top, second)
        XCTAssertEqual(record.sessions.last?.workout, "Upper")
    }

    func testRepeatKeepsLoadsAndIntervalsWithFreshTimersAndProgress() throws {
        let lift = LiftSet(kg: 42.5, reps: 10)
        let hold = LiftSet(kg: 0, reps: 0, seconds: 45)
        let workout = Training(name: "Full body", exercises: [
            Exercise(name: "Press", restSeconds: 60, sets: [lift]),
            Exercise(name: "Plank", sets: [hold])], routineID: UUID().uuidString, durationSeconds: 1200)
        for unit in MassUnit.allCases {
            let draft = WorkoutDraft(plan: workout, unit: unit)
            XCTAssertEqual(draft.exercises[0].sets[0].value(in: unit), lift)
            XCTAssertEqual(draft.exercises[1].sets[0].value(in: unit), hold)
            XCTAssertEqual(draft.exercises[0].restSeconds, 60)
            XCTAssertEqual(draft.doneCount, 0)
            XCTAssertEqual(draft.totalSets, 2)
            XCTAssertNil(draft.routineID)
            XCTAssertNil(draft.restUntil)
            XCTAssertNil(draft.timedSetID)
            XCTAssertNil(draft.completed(at: Date()))
        }
    }

    func testTimedMovementsUseCompatibleHistoryAndStayOutOfBestLifts() {
        let timed = LiftSet(kg: 0, reps: 0, seconds: 30)
        let reps = LiftSet(kg: 0, reps: 10)
        let entries = [
            Entry(.workout(Training(name: "Core", exercises: [
                Exercise(name: "Crunch", sets: [timed]), Exercise(name: "Plank", sets: [timed])]))),
            Entry(.workout(Training(name: "Abs", exercises: [Exercise(name: "Crunch", sets: [reps])])))
        ]
        XCTAssertEqual(entries.previousSets(for: "Crunch", timed: true), [timed])
        XCTAssertEqual(entries.previousSets(for: "Crunch", timed: false), [reps])
        XCTAssertNil(entries.previousSets(for: "Plank", timed: false))
        XCTAssertEqual(entries.bestLifts.map(\.set), [reps])
        XCTAssertEqual(entries.volume, 0)
    }
}
