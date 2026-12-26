# Daily Tracker — Architecture

## Stack

- Managed Mobile Dev: Expo Router + React Native + TypeScript + NativeWind (fixed starter).
- Backend: Express + tRPC (`server/routers.ts`) on port 3000, Expo Metro/Web on 8081.
- Database: managed MySQL via Drizzle (`drizzle/schema.ts`), migrations in `drizzle/`.
- Auth: Manus OAuth (starter flow, `lib/_core/api.ts` `startOAuthLogin`, `hooks/use-auth.ts`).
- Pure shared logic in `shared/` (date keys, streak math, stats) used by both server and client; tested with Vitest.

## Data model (per user, all rows carry `userId`)

- `habits` — id, userId, name, sortOrder, archived, createdAt/updatedAt. Habits and tasks are one checklist concept; archiving keeps history.
- `day_logs` — id, userId, date `YYYY-MM-DD` (unique with userId), mood 1–5 (nullable), moodLabel (nullable), water glasses int, note text (nullable).
- `habit_checks` — id, userId, habitId, date (unique with habitId). Presence = done that day.

Dates are local calendar keys computed on the client (`shared/date.ts`), so "today" follows the device timezone.

## API (tRPC, protected)

- `tracker.day({ date })` → habits with done flag + current/best streak, day log.
- `tracker.range({ from, to })` → per-day summary (done count, active habit count, mood, water, note) for history/stats.
- `tracker.stats()` → last 14 days summaries plus streaks.
- `tracker.addHabit / renameHabit / removeHabit` (archive) — default habits seeded on first fetch.
- `tracker.toggleHabit({ habitId, date })`, `tracker.setMood`, `tracker.setWater`, `tracker.setNote`.

## Screens (tabs)

- Today — date header, week strip, progress ring, habit checklist with streaks, mood picker, water tracker with goal bar, notes.
- History — month calendar with per-day dots, selected-day detail card, recent days list.
- Insights — weekly completion rate, mood trend, water average, habit streaks.
- Settings — profile, habit management (add/rename/archive), sign out.
- Login gate — brand wordmark + sign in when not authenticated.

A `SelectedDateProvider` shares the browsed date between tabs.

## Design — Morning Ledger (selected)

- **Design Movement**: Editorial stationery — mid-century ledger books and sunrise planners.
- **Core Principles**: calm focus over gamification; one hand, one thumb, one column; paper warmth; generous whitespace.
- **Color Philosophy**: warm off-white paper (#F6F1E7) as the page, ink-navy (#1F2740) as the pen, one coral (#E8604C) reserved for "done" and primary actions so completion feels like a mark in ink.
- **Layout Paradigm**: a single ledger column; rules and margin lines instead of boxes; date as a large serif masthead; sections separated by hairline rules with small caps labels.
- **Signature Elements**: the double left margin line (ledger red rule), coral hand-check circles, sunrise semicircle mark in the wordmark.
- **Interaction Philosophy**: gentle tactile feedback (light haptics), check-ins animate like ink being drawn, never scolding.
- **Animation**: 150–250 ms ease-out fades and scales for checks; progress ring animates value changes; no bounce excess.
- **Typography System**: Fraunces (serif) for masthead, numbers, section titles; system sans for body and controls; small-caps-ish uppercase labels at 11–12 px with letter spacing.
- **Brand Essence**: A calm morning check-in ledger for busy people who want to see their day add up. Focused, gentle, honest.
- **Brand Voice**: Quiet, second person, short. Examples: "What got done today?", "Every glass counts."
- **Wordmark & Logo**: lowercase "daytrack" in Fraunces with a coral sunrise semicircle over the "a".
- **Signature Brand Color**: Ledger Coral #E8604C.

Dark theme: deep ink-navy page (#14182B) with cream ink text, same coral accent.
