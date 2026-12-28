# Setline

A personal iPhone workout and meal log with an MCP server for ChatGPT, Claude and other assistants. The app works offline. A connected assistant can save a routine, meal or weigh-in while the iPhone app is closed. The iPhone picks up those changes the next time it connects.

![Workouts, Nutrition and Calendar with nested progress pills](docs/Preview.png)

*SwiftUI layout previews with example data and system bars omitted. A new journal starts empty.*

## Try the phone preview on your laptop

With Node.js 22.16 or newer, run the following commands from the project folder. The first command installs dependencies on a fresh copy.

```sh
npm --prefix server ci --ignore-scripts
npm --prefix server run preview
```

Open [Create account](http://localhost:4173/?account), [the phone preview](http://localhost:4173/) or [the setup walkthrough](http://localhost:4173/?setup). Scroll inside the phone. Try a preset, check off a set, adjust the timer and tap **Finish**. Use **Workouts → Settings → Reset sample journal** to start over.

The browser version recreates the SwiftUI screens and calls Setline’s MCP tools locally. It runs on loopback with a separate, in-memory sample journal. No account, app key or cloud connection is needed. Completed entries survive a page reload and disappear when you stop the preview with **Control-C**. The selected unit and unfinished workout stay in that browser. Use sample data only. Native iOS notifications, Keychain and server connection settings are available in the iPhone app.

## Open the app

1. Open [Setline.xcodeproj](Setline.xcodeproj) in Xcode 16 or newer. Choose **Setline** and an iPhone simulator running iOS 17 or later. Press **⌘R**.
2. For a physical iPhone, select your team in **Signing & Capabilities**. Use a unique bundle identifier if Xcode reports a conflict. Choose the device as the run destination.
3. Enter your email or tap **Skip for now**. The three goal screens follow. You can use **Skip setup** to start logging immediately.

### Your Setline account

![Create account and goal setup in SwiftUI](docs/Account.png)

Setline keeps one owner per journal. On iPhone, your email is saved locally with the journal. You can add or correct it in **Workouts → Settings → Account** until the first successful pairing. The laptop preview keeps a sample email only in the browser. **Reset sample journal** clears it.

Use the updated server before pairing. **Connect and sync** registers the email using your app key. A different email stops the sync before any entries are merged. To reconnect on another device, skip signup, choose **Connect an existing journal** and enter the server URL and app key. The paired address loads with your journal. There is no email verification, password reset or sign-in link.

### Add to Codex or Claude

After email signup, tap **Add to Codex** or **Add to Claude** under **Continue**. The same links are in **Workouts → Settings → Account**. If you skipped signup, add an email in Settings first.

- **On iPhone**, pair your server when prompted. Codex provides a command to run on your Mac. Claude opens a connector form for your hosted journal. [Finish authorization](docs/Hosting.md#link-codex) on your Setline server.
- **In the laptop preview**, choose **This Mac** to copy the local command or Claude Desktop configuration. Both use the private local journal. They do not use the preview’s sample entries. Choose **Hosted** to enter your public HTTPS address. Only the server endpoint is included in the Claude link.

### How MCP works

The Model Context Protocol (MCP) lets an assistant call Setline’s tools. Connect each assistant to your server’s `/mcp` address and approve its access on Setline’s own page. The app key is for the phone. The owner key is for approving the assistant. Your email alone grants no access.

For example, attach a lunch photo in chat and ask the assistant to estimate and log it. The assistant sends the estimated numbers to `log_meal`. Setline saves them in the same journal your phone syncs with. A workout plan goes through `create_routine` and `schedule_workout` and stays uncompleted until you train. The server can accept both while the phone is closed. Reopen the app or pull down to refresh after syncing is configured.

### Set your goals

If you already have a Setline server, choose **Connect an existing journal** first. This loads its saved goals. To start offline, just enter what you want to track.

| Screen | What to enter |
| --- | --- |
| **Weight & training** | Choose kg or lb for both lifting and body weight. Current weight adds a new weigh-in. Goal weight is a target. Enter your desired workouts per week. |
| **Daily nutrition** | Enter daily calories in kcal and protein, carbs and fat in grams. All targets are optional. Blank targets stay unset. |
| **Review your goals** | Check the units and numbers, use Back to change anything, then tap **Save and finish**. |

Revisit **Workouts → sliders → Walk through setup** or **Edit goals** anytime. Leave the current weight field blank when you only want to change targets. Clearing a target in **Edit goals** removes that target.

### Find a routine

**Save and finish** opens **For you**. Reopen it with the sparkle button in Workouts, or use the sparkle in Face for just the facial routine. For goals of two to five workouts per week, Setline suggests a sample week built from individual Jeff Nippard sessions. The six-day option follows Nippard’s published push, pull, legs split. Review the exercises and rest days before choosing a start date. Nothing goes on your calendar until you tap **Schedule these days**. Single gym and bodyweight workouts are available with any goal, including a blank one.

The Face suggestion defaults to **Morning massage** from 5 am until noon, **Jaw & cheeks** from noon until 5 pm and **Evening reset** otherwise. Choose a focus area to override it on this device. You can preview, customize or start the routine.

On iPhone, **Estimate jaw outline from a selfie** is optional. Pick a clear, straight-on photo of one person. Setline compares the width of the visible outline near the chin with its widest point, rounding the difference to the nearest five percentage points. Camera position and expression affect the result. It describes the photo only. Setline doesn’t upload or save the photo or outline. Tap **Focus on jaw & cheeks** to choose that routine, or select any other focus without using a photo.

### Plan a workout

Open [Calendar](http://localhost:4173/?calendar), select today or a future date, then tap **Plan workout**. Choose a saved routine, a preset or **New workout**. Saving a new workout adds its routine to your library. Use **+** to add another workout on the same day.

A dot marks dates with unfinished plans. Open a plan to start training. Finishing it counts the completed sets for the day you trained. **Remove** takes just that plan off the selected date and keeps your routine, other dates and history.

With an assistant connected to the same journal, try “Add my saved Pull routine to Setline Calendar for Friday and show me what’s planned.” The assistant can also schedule a preset or build a new workout while the app is closed. Reopen the app or pull down on Calendar to sync.

### Use it at the gym

- Choose a preset under **Routines**, save a customized version, or tap **Start workout** to start empty. Search **Add exercise** to find a lift or create your own.
- A scheduled routine gets a start button for the day. If you planned several, choose one from **Planned for today**.
- On an unplanned day, Workouts can offer **Start your Push workout**. Setline looks for two matching rounds of 2–7 workouts in the last four weeks, using the first session each day. It waits for the same gap between sessions as last time. Without a repeating split, it can still recognize a workout you do on the same weekday, such as a Monday swim.
- Suggestions appear within 90 minutes of your usual start. Three matching sessions on the same weekday let Setline learn that day’s timing separately. Training today or taking more than a week off hides the suggestion.
- **Add exercise** shows movements you often start with or do right after the last exercise in your draft. Search still opens the full list, including movements you’ve already added.
- Tap **Repeat** on an unplanned day to reuse your last completed session. It keeps each set’s weight, reps or interval and the exercise’s rest setting. The timer and checkmarks start fresh.
- To change dates from **Workouts**, open a saved routine and tap **Schedule**.
- Enter each load directly in its set row under **Weight (kg)** or **Weight (lb)**. Leave the field blank or use zero for bodyweight.
- Enter reps or tap a previous result to reuse its weight and reps. Check off each set to start the exercise’s rest timer. Change rest using the timer beside the exercise, or start one manually from the top bar. Rest alerts are optional in Settings.
- Minimize with the down arrow to use another tab. **Finish** saves only completed sets. **Calendar** shows past logs and upcoming training days. Select a past day and use **+** to backfill a session.
- In **Nutrition → +**, search for a food, dish or brand. Pick a result and change its quantity, or switch to grams or milliliters. Setline recalculates calories, protein, carbs and fat. Check the values against your recipe or label, edit any field and tap **Save**. You can also enter meals manually or search while editing a meal.
- The [offline food catalog](Catalog/README.md) includes common foods, Indian dishes and packaged products. Search stays on your device. The log saves the portion in the meal name and the calculated totals in the usual nutrition fields.
- The meal form also offers meals you often log at the selected time. Tap one to reuse its latest calories and macros. Changing the time updates the suggestions. Meals already logged in that window stay out of the suggestions.
- Meal and exercise suggestions need two separate days of history in the last four weeks. The top three appear in order of frequency, with the most recent first for ties.
- Tap **Body weight** in [Progress](http://localhost:4173/?progress) to open your weigh-ins. Volume is external weight multiplied by completed reps. The Workouts grid counts distinct workout days in the previous and current calendar months.
- In **Personal bests**, tap a lift and drag across the chart to see each session’s top set. The heaviest load wins, with reps breaking ties. Bodyweight movements track reps. Timed intervals stay in your workout log.

![Progress, bench press history and live set counter in a SwiftUI preview](docs/Progress.png)

[Preview a scheduled chest workout, the live set tracker with its rest timer, and Progress](docs/Training.png). These layouts use sample data in a macOS SwiftUI host. The iPhone supplies its own navigation controls and keyboard.

### Reminders on iPhone

Open **Workouts → sliders → Notifications** and turn on just the alerts you want. Tap a reminder to open Workouts, Face or today’s Nutrition log. Rest alerts work independently.

- Scheduled workouts get one reminder on the planned day, about 30 minutes before your usual start. The initial reminder is at 5:30 pm. Starting or completing a plan updates the queue.
- The facial routine reminder starts at 7:30 am. Enable **Use morning movement** and allow Motion & Fitness access to shift it later if you usually get up later. Setline estimates your wake time from the median first walk or run with your iPhone between 4 am and noon over the previous six mornings. It needs at least three mornings and keeps motion data on the device. It can’t detect the exact moment you pick up your phone. **Mark face done** fills the pink half of your daily progress outline and cancels today’s pending reminder.
- Breakfast, lunch and dinner start at 8:30 am, 12:30 pm and 7 pm. Setline groups logs by local time, from 5 am to 11 am, 11 am to 4 pm and 4 pm to 11 pm. Logging in a window cancels its reminder for the day.
- **Ring encouragement** uses today’s meals and your own nutrition goals. At 10:30 am it recognizes progress from 25% to under 80%. At 8:30 pm it highlights one ring from 80% to just under full, with protein first. A nearly full ring takes priority over the morning message. Setline skips closed rings and stays quiet while the app is open, within 20 minutes of another scheduled reminder or once you reach your calorie goal. Tap to open today’s Nutrition log.

After three days of logs, Setline uses the median first log time for each meal or workout over the past four weeks. Daily reminders stay between 7 am and 9 pm, at least 20 minutes apart. The phone queues up to 60 reminders over the next 60 days and refreshes them when you open the app or change the journal. Assistant edits take effect after sync. Timing and preferences stay on this device.

### Daily progress

Open **Workouts → Settings → Appearance → Design gallery** or [try the gallery](http://localhost:4173/?designs). Mix any of the [12 progress designs](docs/Designs.png) with any of eight palettes, or tap a color to edit it individually. Choose **Circles** and **Fitness** for circular gauges with [Apple’s published label colors](https://developer.apple.com/design/human-interface-guidelines/activity-rings). Changes save immediately on this device or browser. **Reset design** restores the original Setline pills and colors without changing your journal.

[Open Nutrition](http://localhost:4173/?nutrition). By default, each meal updates your daily calories and three nested pills. Lime tracks protein, lavender tracks carbs, and peach tracks fat. Each pill fills clockwise from the top until you reach your target. The totals still show any extra grams. Leave a goal blank to keep counting grams with an empty track.

Open **Calendar**, then the magnifying glass or **Zoom out** for [daily history](http://localhost:4173/?calendar=overview). The left indicator tracks Face and the right tracks workouts. With the default design these are the pink and blue halves of the outline. Tiles places both indicators in the bottom right when meals are logged. Each fills once per day. A lime dot marks a planned session. A gray dot means no exercise or meals were logged.

Tap a date to see both halves and macro totals, plus plans, meals, weigh-ins and completed sessions. Use **+** to mark or undo a facial exercise for that day. Past days use your current targets, so changing a goal also changes how earlier days look.

![Nutrition, Calendar and daily history](docs/Nutrition.png)

### Exercise form

Tap **Form** in the exercise picker, a routine or a workout. [Bench press](http://localhost:4173/form/index.html#Bench%20press) opens a guide with Jeff Nippard’s five-step tutorial. Tap **Play demonstration** or **Play sequence** to watch inside Setline. Closing the player returns you to the same step. The guides favor Jeff Nippard and Chris Bumstead where the movement matches. Other coaches cover variations and equipment that need a different demonstration. **Approx.** marks timing estimated from a workout schedule.

YouTube requires an internet connection. Where available, **Animated steps** works offline and keeps your current step. Some variations have only a YouTube demonstration. For a custom exercise, choose the matching movement without changing the name in your log.

The five starter routines emphasize controlled repetitions and supported exercises. The machine-based choices make it easier to concentrate on the target movement. Adjust the setup to fit you and leave about two or three good repetitions in reserve. The [ACSM guidance on resistance training](https://acsm.org/resistance-training-guidelines-update-2026/) covers effort and equipment choices. See [Mayo Clinic’s guidance on form and pain](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/weight-training/art-20045842) for tips on adjusting the load.

### Facial exercises

Open **Face** or [try the laptop preview](http://localhost:4173/?face). Choose **Morning massage**, **Jaw & cheeks** or **Evening reset**, then tap **Start workout**. Use **Watch** for a demonstration, tap the timer to count down and check off each exercise you finish. Minimize to resume later. **Finish** saves the checked exercises to Calendar and fills the pink half for that day. Gym workout counts and lifting totals stay separate.

Tap **New** beside **Routines** to name your own mix. Search 76 exercises by name or area, select them in order and tap **Save**. To change a preset, use **Customize** to save a copy. Open your own routine to edit or delete it. Deleting a routine keeps past sessions. Open a session in Calendar to repeat it or delete that log.

![Face routines, preset details and a workout in progress](docs/Face.png)

Every demonstration plays inside Setline at the relevant point in one of [Danielle Collins’s original videos](https://www.youtube.com/@FaceYogaExpert). Videos need internet access. The diagrams and written instructions work offline on iPhone. Opening a demo leaves your workout and journal unchanged.

For a quick check-in, tap **Mark face done** on the Face tab or under a standalone video. **Undo face** removes the manual check-in. If you’ve logged a routine, **View log** opens Calendar. If you sync, update the server and all paired apps together before saving Face routines.

[Gentle massage](https://health.clevelandclinic.org/can-doing-facial-exercises-help-you-look-younger-face-yoga) may briefly ease mild puffiness. [Fascia](https://my.clevelandclinic.org/health/body/23251-fascia) is normal connective tissue that supports your face. Tap the info button for precautions and [when to seek care for swelling](https://medlineplus.gov/ency/article/003105.htm).

### Creator workouts

Open **Workouts → Routines → Creator workouts** or [browse on your laptop](http://localhost:4173/?creators). Tap **Chris Bumstead** for 13 workouts or **Jeff Nippard** for 10. Search by creator, exercise, muscle or goal. Try [upper chest](http://localhost:4173/?creators&q=upper%20chest), [Bumstead’s back day](http://localhost:4173/?preset=bumstead-pull) or [Nippard’s Pull B](http://localhost:4173/?preset=nippard-pull-b).

**Add with MCP** shows how to connect your app and assistant to the same private Setline server. Give the assistant a workout, transcript or video it can access, then ask it to save a routine with the creator’s name. After sync, open **Creator workouts → Yours**. You can edit, schedule, start or delete that routine. It also appears under **Routines**. The built-in catalog stays the same for everyone. [See an example import](docs/CreatorWorkouts.md#adding-a-new-video-from-chat).

Tap **Muscles worked** or an exercise name. [Front and back views](docs/Muscles.png) highlight primary muscles in lime and supporting muscles in muted green. The maps use common exercise names and typical involvement. Technique and equipment can change the emphasis. An unrecognized movement can still be logged.

**Short** opens a short demonstration posted by the creator. **Watch** and **Sequence** play a timed portion of the original YouTube upload. Tap **Full video** to continue from that exercise in the original session, then **Back to clip** to replay the excerpt. Both play inside Setline. If YouTube blocks playback, **Copy link** saves the address to your clipboard. Only choosing a video contacts YouTube. The built-in workouts work offline.

Try [Training splits](http://localhost:4173/?splits). Choose the first day and tap **Schedule these days** on a complete sequence. Rest days stay open. A repeating session in the same sequence uses one routine with multiple dates. Open a workout day to see its exercise list. [Bumstead’s 2020 Olympia prep](http://localhost:4173/?splits=bumstead-olympia) follows his [eight-day rotation](https://www.youtube.com/watch?v=yFdbirlDYsY&t=911s) with six sessions filmed during that prep. The exercises varied across weeks.

[Nippard’s six-day split](http://localhost:4173/?splits=nippard-ppl) keeps day seven free. His [2025 transformation schedule](http://localhost:4173/?splits=nippard-year) links the two available workouts. You can schedule them individually.

In a **Filmed session**, the exercise notes describe the footage and identify confirmed counts. **Watch at** plays the movement inside Setline. The log uses editable entries where the video omits sets or reps. Rest timers start off for these sessions.

These are editable adaptations. Enter your own weights, set counts, reps, seconds and rest times. For timed sets, tap play for a countdown and check off the set when you finish. Only completed sets go into your log. Timed exercises do not add to lifting volume or personal bests.

[Creator library and personal import](docs/Creators.png) · [Training splits](docs/Splits.png) · [Source videos, dates and timestamps](docs/CreatorWorkouts.md)

## Run the private server locally

Use Node.js 22.16 or later with npm. Run these commands from the project folder.

```sh
cd server
npm ci --ignore-scripts
npm run setup
npm start
```

Setup creates two independent random keys in `server/.env` and preserves existing keys on repeat runs. It also prints a local MCP client configuration with absolute paths. Set `TIME_ZONE` to your IANA time zone, for example `Asia/Kolkata`, and restart the server after configuration changes.

1. In the **iPhone simulator**, open **Workouts → sliders → Sync**. Enter `http://127.0.0.1:8787` and the **APP_KEY** value from `server/.env`. Tap **Connect and sync**. The key is saved in the iPhone Keychain.
2. For a **local MCP client**, merge the `setline` entry printed by setup into its existing `mcpServers` configuration. Restart the client. Follow [Claude Desktop’s local server guide](https://modelcontextprotocol.io/docs/2026-07-28/develop/connect-local-servers) if your version supports local connections. The command starts a separate stdio process that uses the same SQLite file.
3. For **ChatGPT, Claude on the web, or a physical iPhone**, use the [HTTPS hosting and connection guide](docs/Hosting.md). The iPhone’s loopback address refers to the iPhone itself. A Mac-only server stops accepting calls when the Mac sleeps.

On macOS, `.env` is hidden in Finder. In a second terminal in the `server` folder, `open -e .env` opens the file in TextEdit. Paste only the part after `APP_KEY=` into the app. To check the server without sending a key, open [local health](http://127.0.0.1:8787/health). It should show `{"ok":true}`.

Only enter **OWNER_KEY** on the approval page at your own server address. Keep both keys out of chats, screenshots, source control and URLs. This is a single-owner journal. Anyone with direct access to its database or local stdio process can read and change its data.

## Try it from a chat

Attach a meal photo or supply a video transcript to the assistant you connected. The assistant interprets the content and calls Setline with structured values. The server stores records and optional source links. It does not retrieve videos, process images, or call a paid AI API.

> Estimate this meal’s calories and macros. Tell me what portion sizes you assumed, then log it in Setline.

> Find CBum’s pull day in Setline. Show me the sets and the video for the rows. Save the preset for Friday with the weights blank.

> Save this transcript as a reusable Push routine in Setline. Set `creator` to the coach’s name and keep the original YouTube link. Attach a demo to each exercise with a clear start and end time. Leave out any times you’d have to guess. Schedule it for Friday and leave it uncompleted.

> Log my bench press today. I did three sets of eight at 60 kg, 65 kg and 65 kg, then two sets of ten dumbbell rows at 25 kg.

> Show my last three bench press sessions in pounds. Compare them with my all-time best and use the most recent sets to draft a routine for Friday.

> Log my weight as 172 lb today. Change only my weekly workout goal to four.

> Show what I’ve eaten today, how it compares with my goals, and which workout is planned.

If the assistant cannot access the video, paste the relevant transcript or exercise list. Check photo estimates and review any proposed writes before approving them. To verify a connection, close the phone app, ask the assistant to create a routine, reopen the app and pull down on **Workouts**. It should appear under **Routines**, with a separate planned entry if scheduled.

### MCP tools

| Tool | Effect |
| --- | --- |
| `list_presets` | Finds the five `starters` by name or ID and searches creator sessions and splits by creator, category, muscle, day, exercise or ID. A single creator result includes reps or seconds, rest, muscle groups and any available video links. |
| `save_preset` | Saves a starter or creator workout by `preset_id`. With `scheduled_for`, adds the plan to Calendar and reuses an unchanged copy if available. |
| `create_routine` | Set `creator` to show a personal import under **Yours**. Saves exercises, per-set reps and loads, rest seconds, notes, optional HTTPS source and optional `scheduled_for` date. |
| `list_routines` | Reads saved gym routines and their IDs. Pass `creator` to filter private imports by name. Set `face` to `true` for Face presets, saved routines and available exercise names, areas and durations. |
| `create_face_routine` | Saves a reusable Face routine with a `name` and an ordered list of `moves` from the Face library. |
| `log_face_workout` | Logs only the facial exercises performed. Supply `name`, `moves` and an optional timestamp `at`. |
| `schedule_workout` | Adds a local calendar day to a saved routine. Repeating the same date keeps a single plan. |
| `unschedule_workout` | Removes just one `date` from a saved `routine_id`. Look up the plan with `get_log`. |
| `log_workout` | Records performed sets. Supply the scheduled `routine_id` to complete that day’s plan and retain its source link. |
| `log_meal` | Saves kcal, protein, carbs, fat and whether the values are estimates. Omitted macros count as zero. |
| `log_weight` | Saves a body weigh-in in kg or lb. |
| `set_goals` | Changes only the specified targets. Provide both `target_weight` and `unit` for weight goals. |
| `get_exercise_history` | Reads completed sets for an exact `exercise` name, ignoring case. Returns the all-time best and up to `limit` recent sessions (default 5, range 1–20). Timed sets are included but unranked. |
| `get_log` | Reads one local day of meals, totals, weigh-ins, workouts, Face sessions and check-ins, pending plans and current goals. |

For `create_routine` and `log_workout`, set `unit` to `kg` or `lb` for the workout. Each exercise accepts an optional `weight` that applies to all its sets. A set’s own `weight` overrides it, including `0` for a bodyweight set. When both are omitted, the set uses zero.

For timed movements, give each set a duration in whole seconds, for example `"sets": [{"seconds": 30}, {"seconds": 45}]`. Omit weight and reps for that exercise. You can mix timed exercises and lifts in one workout.

Try “Show me Jeff Nippard’s PPL split. Starting Monday, schedule its six linked workouts and leave day seven free.” The assistant can read the order with `list_presets`, save each distinct linked session using `save_preset` and add repeat dates with `schedule_workout`.

A new video can have exercise demos even if it is outside the catalog. Give the assistant the source link and timed chapters or transcript. An exercise’s optional `youtube` field takes an 11-character video ID and absolute start and end times in seconds. See the [worked example](docs/CreatorWorkouts.md#adding-a-new-video-from-chat).

Use `YYYY-MM-DD` for dates and an ISO timestamp with a UTC offset for optional `at` times. Dates default to the configured time zone. The server returns masses in kg and timestamps in Unix seconds. For retried writes, reuse the same `request_id` and arguments. Use a new ID for a different entry.

## Sync and privacy

The app saves to local storage first. It syncs at launch, when returning to the foreground, after edits, on pull-to-refresh, and periodically while open. Your active session stays on the device until you finish it. If two edits conflict, review both versions in **Settings → Sync**. Disconnecting the iPhone keeps the local copy. Reconnect to the same journal to resume.

Keep `server/data` private. The SQLite file contains personal information in readable form. Protect the host and its backups. The phone remembers the server’s database ID to prevent accidental mixing of journals. Follow the migration instructions before moving an existing local journal to another host.

## Verify

Run these from the project root after installing the server dependencies.

```sh
npm --prefix server test
swift test
./scripts/check-sync.sh
```

The last command uses temporary data, two real transports and separate Swift processes. It checks an offline journal, MCP writes, a reopened journal, a scheduled workout, meal corrections and deletion, multiple batches of weigh-ins, and competing calorie-goal edits. No ChatGPT, Claude or AWS credentials are needed.

See the [local test results and iPhone checklist](docs/Verification.md) for the overnight checks, backup recovery and remaining device tests.
