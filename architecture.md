# Daily Tracker — Architecture

## Stack and persistence

- Expo Router, React Native, TypeScript, NativeWind, and Expo SDK 58.
- Tracker data is stored locally with AsyncStorage. There is no backend, database, account, sign-in flow, cloud sync, JSON export, or online backup.
- `lib/local-tracker.ts` owns the persisted local state and serializes writes. React Query hooks in `hooks/use-tracker.ts` expose local day, range, and insight queries to the screens.
- Shared local-date, recurrence, streak, and analytics logic lives in `shared/` and is tested with Vitest.
- Expo local notifications schedule reminders on the device. Expo Widgets displays an app-refreshed, read-only Android snapshot; widget interaction is not implemented.
- `expo-glass-effect` provides native iOS glass chrome and compact controls; Android/Web use `expo-blur` with a translucent tint and accessible fallback.

## Local data model

AsyncStorage keeps one versioned Daytrack state with:

- Habits: local numeric ID, name, weekday schedule, sort order, archive state, and creation time.
- Daily checks keyed by local `YYYY-MM-DD` dates.
- Daily logs keyed by date: mood, optional label, water count, note, and a list of one-off reminder times.
- Money transactions: local numeric ID, description, amount in cents, income/expense type, and local date.
- Recurring reminder preferences: enabled state, local time, and selected weekdays.

Dates are local calendar keys computed with `shared/date.ts`. Streaks count scheduled occurrences and ignore non-scheduled weekdays. Existing checks remain visible when a habit is archived. A fresh install seeds the default habits; app data remains on the current device and is not recoverable from a cloud account.

## Screens and navigation

Five bottom tabs: Today, Money, History, Insights, and You/Settings. A `SelectedDateProvider` shares the browsed date.

- Today — local date header, week strip, completion progress, scheduled checklist, mood, water, notes, one-off local reminder, and quick water action.
- Money — MYR income and expense entries, with a balance summary; all transactions stay on the device.
- History — month calendar, period selector, recent entries, and day detail.
- Insights — 7/30/90-day completion, mood, and water trends plus schedule-aware streaks.
- Settings — per-habit weekday schedules, local recurring reminder time/days, Android widget quick-start, and light/dark/system appearance. Habit removal preserves checked history.
- Android widget — read-only daily completion snapshot refreshed by the app. Expo Go does not include `expo-widgets`; a native/development build is required to validate it.

The custom `LiquidTabBar` retains the translucent native glass / Android-Web blur treatment, spring indicator, drag selection, and haptic feedback. Preserve Android-native navigation, permission prompts, readable contrast, and accessible touch targets.

## Native preview boundary

The Android launcher widget requires a development/native build and is not available in Expo Go. No device build or widget behavior is claimed until that flow is run.
