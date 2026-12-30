# Daily Tracker — Architecture

## Stack

- Managed Mobile Dev: Expo Router + React Native + TypeScript + NativeWind (fixed starter, Expo SDK 58).
- Backend: Express + tRPC (`server/routers.ts`) on port 3000; Expo Metro/Web on 8081.
- Database: managed MySQL via Drizzle (`drizzle/schema.ts`), additive migrations in `drizzle/`.
- Auth: Clerk (`@clerk/expo`) owns native hosted and Web sign-in, secure session caching, and client session tokens. Express verifies tokens with `@clerk/backend` and the server-only Clerk secret before account-scoped tRPC access. New `users.openId` values are the verified Clerk `sub`; no email-based account linking or migration occurs, and existing Manus-keyed records remain untouched. The existing `users.openId` column accommodates Clerk IDs without a schema change. Manus-signed internal task JWT verification remains isolated to the scheduled-task callback path only.
- Pure shared date, recurrence, streak, export-shape and analytics logic in `shared/`, tested with Vitest.
- Native extras: Expo local notifications for scheduled on-device reminders; Expo Widgets plus `@expo/ui` for an Android launcher widget. The widget runs in an isolated runtime and displays an app-refreshed, read-only snapshot; Android widget interaction is not implemented. The Today screen includes an in-app one-tap `+1 glass` action.
- UI materials: `expo-glass-effect` for native iOS 26+ glass chrome and compact controls; Android/Web keep `expo-blur` with a translucent tint and accessible non-glass fallback.
- Export: a protected tRPC procedure returns the requesting account's complete data; Expo FileSystem creates a JSON file and Expo Sharing invokes the Android share sheet. Web uses a local download. No restore write path is implemented.

## Data model and rules

All persisted user data is scoped by `userId`.

- `habits` — existing id, userId, name, sortOrder, archived, timestamps; add `weekdays` as a comma-separated list of JavaScript weekdays (0 = Sunday through 6 = Saturday; default all seven). All-seven-days remains backward-compatible for existing habits.
- `day_logs` — local `YYYY-MM-DD` key, mood 1–5, optional label, water count, note, and optional one-off `reminderTime` (`HH:mm`), unique per user/date.
- `habit_checks` — existing presence row means completed on that local date.
- `users` — add reminder enabled flag, local reminder time (`HH:mm`), and comma-separated reminder weekdays (0–6), defaulting to disabled and all days. The app syncs preferences, while each device owns the actual notification permission and schedule.
- Dates are local calendar keys computed with `shared/date.ts`. Habit recurrence/streak math ignores unplanned weekdays; an uncompleted scheduled day breaks the streak. Completion may still be logged on an unplanned day.
- Migrations are additive. Managed development and publication share MySQL; validate database writes and migrations through `manus-webdev-test`, never against shared production rows.

## API (tRPC, protected)

- `tracker.day({ date })` → only active habits scheduled for that date (plus relevant archived checked history), weekday schedules, done flag, schedule-aware streaks, and the date's log/reminder.
- `tracker.range({ from, to })` → daily summaries for history and analytics.
- `tracker.stats({ days: 7 | 30 | 90 })` → summaries for the selected period and schedule-aware habit streaks.
- `tracker.addHabit / renameHabit / removeHabit / setHabitSchedule` — account-owned routine management; removal archives.
- `tracker.toggleHabit({ habitId, date })`, `tracker.setMood`, `tracker.setWater`, `tracker.setNote`, `tracker.setDayReminder` — per-date logging; completion is rejected when a habit is not scheduled on that date.
- `tracker.preferences / setPreferences` — retrieve and update account reminder preferences; local notification scheduling remains in the device app.
- `tracker.exportData` — read-only complete account export (habits, weekday schedules, day logs including one-off reminder times, checks, and recurring reminder preferences); no cross-account IDs or private auth/session data.
- `tracker.coachChat` — protected, user-triggered AI response. The server constructs a compact seven-day summary using only the authenticated account's active habit names/schedules and recent completion, mood, and water aggregates; journal notes and all-time streak data are excluded. It passes a bounded user/assistant transcript to the server-only built-in LLM helper and returns plain text. Each explicit Send/Retry action makes at most one model request; automatic retries and page-load/background calls are disabled.

## AI Coach

- `app/coach.tsx` is a full-screen route linked from Insights, with a calm glass chat surface, prompt starters, retry/clear controls, and loading/error states. Message state is in memory only and is discarded when the screen unmounts.
- Before the first request in a screen session, the user sees what account summary and message text will be sent, that Daytrack does not persist the transcript, and that model use spends the project's Manus AI allowance and may use paid Webdev balance after that allowance.
- Use the currently available `gpt-6-luna` model through `server/_core/llm.ts`, with a low reasoning effort and a short output cap. The request includes only a bounded recent transcript and the server-derived tracker summary; it has no tools or authority to change tracker data. The authenticated tRPC procedure does not accept caller-provided tracker context.
- Do not store prompts or model replies in logs or the database. Keep user prompts out of error messages; handle empty/error responses with a safe retryable UI state.

## Screens and navigation

Four bottom tabs remain: Today, History, Insights, and You/Settings. A `SelectedDateProvider` shares the browsed date.

- The Expo Router custom `LiquidTabBar` renders each destination with its icon above a visible label. It uses native `expo-glass-effect` on supported iOS and an `expo-blur` dark-glass fallback on Android/Web, plus a spring-animated blue indicator and Gesture Handler pan recognizer; dragging previews slots and gives one light haptic per crossed slot, while release emits the standard preventable `tabPress` event and navigates to that destination.
- Today — local date header, week strip, completion progress, scheduled-only checklist, mood, water, per-date journal note and one-off local reminder, plus quick water action. A month-picker modal selects any past, current, or future date.
- History — month calendar, period selector, recent entries, day detail.
- Insights — 7/30/90-day period selector, completion/mood/water trends, period comparison, best streaks, and an entry point to the optional AI Coach.
- Coach — user-initiated, session-only chat for routine support; summarizes recent tracker signals without including journal-note text.
- Settings — profile, per-habit weekday schedule, account reminder time/days, Android widget quick-start, light/dark/system appearance, portable JSON export, sign out. Habit removal and sign-out use a reusable theme-aware glass confirmation; Android Back and outside-tap cancel, while system permission dialogs remain native. Web keeps `window.confirm`.
- Authentication gate — Android presents explicit Clerk hosted sign-in and sign-up actions when no Clerk session exists; a persistent Clerk session opens the tracker directly on later launches. Cancel/failure provides a retry. Web uses Clerk's embedded `SignIn` component. Available providers are those enabled in Clerk; Google/Gmail requires separate configuration in the Clerk instance. Native deployment requires enabling Clerk Native API and registering the Android application before building; the `@clerk/expo` config plugin registers the native callback integration.
- Android widget — shows a daily completion snapshot; Today has the in-app `+1 glass` quick action. Snapshot refreshes when Today loads or its data changes; widget taps are not implemented.

## Design — iOS-inspired liquid glass, Android-native

- **Design Movement**: Contemporary Apple-inspired interface craft, interpreted cautiously because no official iOS 28 visual specification is established. Use translucent Liquid Glass for functional chrome and floating controls, not as a blanket treatment for content; preserve Android-native navigation and affordances.
- **Core Principles**: focused and glanceable; one-thumb reach; softly layered but calm; native system behavior and readable contrast win over cosmetic imitation.
- **Color Philosophy**: bright neutral light surfaces and an OLED-black dark canvas with graphite cards, subtle ambient color, and restrained blue progress/selection accents; streaks use warm orange while text remains high-contrast.
- **Layout Paradigm**: edge-to-edge scroll views with consistent 20px side insets, reusable large page headings on secondary tabs, and a distinct Today masthead paired with daily progress. Group checklist rows, calendar, analytics, settings, and notes on readable theme-aware content surfaces; retain a raised translucent bottom tab bar that respects Android safe areas.
- **Signature Elements**: large consistent headings; circular weekly/daily progress rings; clear grouped ledger cards with warm streak labels; and a 62px floating dark smoked-glass navigation bar with vertically stacked icons, always-visible labels, a sliding frosted pill, bright-blue active state, and fine specular rim.
- **Interaction Philosophy**: direct, predictable controls with native Android permission prompts and back navigation; every control retains a readable label and generous touch target. Finger-dragging across the tab bar previews destinations and selects the final slot on release.
- **Animation**: the selection pill follows horizontal drags with spring physics and scales to 1.04 while dragging; a light haptic fires once per newly entered slot. Reanimated worklets keep the indicator's translate/scale animation on the UI thread and avoid per-frame layout changes. iOS sets `CADisableMinimumFrameDurationOnPhone` for ProMotion-capable devices. Android uses its native adaptive refresh behavior when available; the OS, display, release/debug mode, and workload control the actual rate, so 120 FPS is a target rather than a guarantee. Controls retain brief 150–220 ms opacity/scale feedback. No decorative bouncing or motion-dependent state.
- **Typography System**: Android system sans family for both headings and body; strong size/weight hierarchy inspired by iOS, avoiding reliance on downloaded display fonts.
- **Brand Essence**: A calm, modern daily companion that makes routines easy to see and finish. Clear, gentle, dependable.
- **Brand Voice**: concise, supportive, plain-language prompts. Examples: “A little progress adds up.” and “Your day, at a glance.”
- **Wordmark & Logo**: use the supplied green hourglass mark throughout the launcher and app; keep the wordmark text in the existing shared wordmark.
- **Signature Brand Color**: Daytrack Blue (#0A84FF), with an Android-tuned contrast pairing in dark mode.

Glass is a material treatment, not a loss of clarity: use native `GlassView` for supported iOS chrome and compact controls, while Android/Web use `expo-blur` where available with translucent tint and a subtle border/highlight. On unsupported iOS, `GlassView` falls back to a regular view with a legible tint. Keep content cards and writing surfaces calm, preserve text contrast and visible pressed states, and retain Android-native status/navigation areas, back behavior, permission dialogs, and accessible touch targets.

## Native preview boundary

Expo Go remains useful for the core app, but does not include `expo-widgets`; validating the Android launcher widget requires a native/development build that includes the module. The widget is read-only; Android widget tap actions are not supported by this implementation. No build artifact or on-device widget behavior will be claimed until that device/build flow is run.
