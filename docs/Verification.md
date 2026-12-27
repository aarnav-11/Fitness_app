# Local verification

These checks ran with synthetic records and disposable test credentials. The ZIP contains source, tests and documentation. It excludes local keys, dependencies, journals and build products.

## Reproduce the main checks

On a Mac with Xcode 16 or newer and Node 22.16 or newer, use a clean copy of the source.

```sh
cd server
npm ci --ignore-scripts
npm run setup
npm test
cd ..
swift test
./scripts/check-sync.sh
```

| Check | Verified locally |
| --- | --- |
| 26 Node tests | Ten MCP tools, creator search and scheduling, custom exercise video validation, per-set weights, user consent, PKCE, access renewal, revocation, retries, sync and SQLite persistence. Tested with Node 22.20 and 24.24. |
| 37 Swift checks | Setup, kg/lb conversion, meal and goal validation, history, matching exercise videos, imported demos, exercise weights, rest timers, recovery after relaunch and offline conflicts. The first 25 passed in XCTest. All 37 passed in a standalone Swift assertion runner after the Xcode update. |
| End-to-end script | A Swift client writes and exits. An MCP client saves a row at 42.5 kg with a 45 kg second set, food, body weight and goals. Swift reopens in lb, checks both loads and records just the first set. It also corrects the meal, handles an offline conflict and syncs a backlog. The test uses a temporary database. |

## Nutrition and calendar

- The Swift checks cover local midnight, days without meals, missing goals, overages and completed workouts. A planned routine leaves the workout half of the outline empty. Multiple completions on one day still count as one workout day.
- The local MCP test writes an estimated meal and a protein goal while Swift is closed. On reopen, Swift checks 40 g of protein toward 130 g, 60 g of carbs and 18 g of fat. Logging the completed workout fills the blue half for that day. Deleting the meal clears the macro pills and preserves the workout.
- Preview DOM tests used a temporary journal to edit a meal, exceed a target, clear and restore a goal, and add food to a workout-only day and an empty day. A separate run checked 392 consecutive dates, month labels, training indicators and selecting an earlier date in [daily history](Nutrition.png). The Workouts card showed 61 dates across November and December and counted 33 distinct workout days in the preview journal. Two-month checks covered a year boundary, both lengths of February and multiple workouts on one day. The selected day showed the workout and all three macros. A separate check confirmed that marking or undoing Face updates the outline independently of workouts across Nutrition, Calendar and the Workouts mini-calendar. The same calendar also opened planned sessions and allowed past meals, workouts and weigh-ins to be added.

## Creator workout checks

- Checked upload channel and duration metadata for all 40 sessions and 12 creator Shorts. All 303 movement entries have [links](CreatorWorkouts.md), with 285 distinct time ranges in the full uploads. Some movements share a sequence. Fourteen entries also offer a Short. Three cardio workouts use estimated interval offsets.
- Preview DOM tests selected each movement on its muscle map, checked each player’s video ID and time range, followed the fallback link target and exercised a blocked player. No player was loaded before selection. The tests also covered creator and category filters, search, back navigation and logging one 42-second interval.
- Scheduling each of the three complete splits twice preserved the dates and open rest days. The five Sulek training days produced three saved routines. Partially sourced splits leave scheduling of the full sequence unavailable.
- With the Swift process closed, a local MCP client scheduled Bumstead’s Olympia back workout. Swift reopened and checked all eight movements, rest times and demo references. A custom row exercise with its own YouTube segment also survived editing, logging and sync.
- A macOS SwiftUI host rendered [the library and a preset](Creators.png), [the split and timer](Splits.png) and [the progress pills](Nutrition.png) at 320 and 393 points. Automatic approval review denied Safari access. Live video playback and the exact frames at the chosen timestamps remain unverified.

## Exercise weight checks

In the phone preview, the live workout and routine editors both showed the chosen unit on the column heading and one weight field per set. DOM tests checked independent loads of 45.5 and 50 kg or 105 and 115 lb, including resuming the active workout and saving. Timed sets show seconds. MCP supports defaults on individual exercises and overriding the weight per set.

The updated SwiftUI screens compiled with the standalone Swift 6 compiler. The current Xcode license prompt blocked a fresh iPhone build and XCTest run for this update.

## Additional checks during development

- Two authenticated MCP clients and the Swift app data layer synced over local HTTP, with the Swift process closed during assistant writes. A separate run covered 2,009 entries across a year, a second device, an incorrect key, a refused redirect and an unrelated server.
- Four concurrent local MCP processes submitted 960 meal calls with 240 unique request IDs. Exactly 240 meals were saved. A SQLite online backup passed its integrity check and restored the same journal ID, cursor and records.
- A live backup of 365 records and the final backup of 427 records both opened on the updated server with new keys. Retrying the first weight entry kept the original ID. After the Swift app finished a scheduled workout offline and corrected a meal, another authenticated client read both changes.
- An independent Python MCP client used OAuth discovery and wrote through HTTP. A local stdio client read the meal and wrote a weight that the remote client retrieved. This also passed with production dependencies only.
- A macOS SwiftUI host exercised goal setup, kg/lb changes, saving and restarting, adding sets, checking off a set, adjusting and skipping rest, copying earlier lifts, opening a meal and selecting a sync conflict resolution. The [main](Preview.png) and [training](Training.png) previews show sample data.
- Before the exercise weight update, Xcode compiled and linked the Simulator test build and an unsigned iPhone Release build using a command-line exclusion for the asset catalog. The source also compiled with Swift 6 strict concurrency checks. Apple’s asset tool inspected the icon and color definitions separately. The project still includes the complete catalog.
- Docker Compose configuration validated. The Node service and Caddy ran locally over HTTPS, outside Docker. No AWS resources were created.

## Overnight checks

All three runs used local test clients with real elapsed time and short-lived access tokens. The first two started on the earlier 2025 protocol implementation. The HTTPS run exercised the dual-protocol server.

| Run | What happened |
| --- | --- |
| Writes and retries, 7 h 6 min | Each of 427 writes was sent twice with the same request ID. The phone sync returned exactly 142 meals, 142 routines and 143 weigh-ins. The journal reopened after seven token renewals. The final SQLite integrity check passed. |
| Two independent sign-ins, 6 h 10 min | Two MCP clients alternated 75 goal writes and checked each other’s updates. Their combined 12 automatic renewals required only the two initial approvals. |
| HTTPS, 6 h 8 min | Clients using MCP `2025-11-25` and `2026-07-28` completed 185 cycles of meal logging, retrying from the other client, reading and checking phone sync. They renewed access 12 times. The Node service restarted seven times without losing its journal identity or sync position. |

## Final device and account checks

The local environment could not reach CoreSimulator. Automatic approval review also denied interaction with Simulator. A full iOS asset build, device signing, notifications, Keychain access on iPhone and live vendor account linking remain unverified. The MCP tests used protocol clients on loopback. No request was sent to an actual ChatGPT or Claude callback.

1. In Xcode, run the **Setline** scheme on iOS 17 or newer. Verify the icon, launch color, numeric keyboard and Done action. Save goals, quit and reopen.
2. Start a preset, enter a weight under **Weight (kg)** or **Weight (lb)** and check off a set. Lock the phone and check the alert if enabled. Resume and enter a different weight on the next row. Finish and confirm both loads in **Calendar**.
3. Follow the [hosting and connection guide](Hosting.md) for your chosen host. Connect the phone, reopen it and verify the app key is remembered.
4. With the app closed, ask a linked assistant to schedule a routine for today. Reopen Setline and look for **Planned for today**. Finish it and ask the assistant for today’s log. It should show a completed workout with no outstanding plan for that routine.
5. Ask for a meal estimate from a photo. Check the portion assumptions, approve the log and correct the calories on the phone. Confirm the next read shows the correction once.
6. In **Creator workouts**, open **Chris Bumstead → Olympia chest & triceps**. Check its 37-second **Short**, switch to **Full video** at 0:52 and tap **Back to clip**. Open a video from **Form** and one from **Face**. Confirm that each plays inside Setline and closing the player preserves the current step, weight and timer.
7. In **Nutrition**, check the three nested pills. Open **Calendar**, zoom out and pick a day. Check that logging a workout fills the right half in blue and scheduling one leaves it dim. Mark **Face** done and confirm that only the pink half changes.
