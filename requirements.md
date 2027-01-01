# Daily Tracker — Requirements

Daily Tracker is a local-only daily habit, reflection, and money tracking app. Habits, logs, routine preferences, reminders, and money transactions stay on the current device; there are no accounts, cloud sync, database, or online backup. Version 2 is designed for Android with an iPhone-inspired visual language while respecting Android navigation, system prompts, and accessibility.

## Local data and daily logging

1. **Local-only storage** — Do not require sign-in or an account. Persist tracker data on the device; do not send it to a backend or database. Clearly state that data does not sync across devices and can be lost if local app data is cleared or the app is removed.
2. **Today** — Show the selected local calendar day, week strip, completion progress, scheduled habit checklist, mood, water, notes, and multiple one-off reminders for that date. A full month calendar from Today lets users choose any past, current, or future date; notes remain available for any selected date. Preserve one-thumb actions.
3. **Money** — Provide a separate page to record income and expenses in a selectable currency, with the current balance displayed in a bank-card-inspired balance card. When the currency changes, convert and save every existing transaction in the newly selected currency using the latest available exchange rates; new transactions use that currency. Keep transaction data on-device, fetch public exchange rates without sending transaction details, and retain a local rate cache for offline conversions.
4. **Habits and tasks** — Users can add, rename, archive, and check items. A habit has a recurring weekly schedule; all seven days are selected by default. Today lists and allows completion only for active habits scheduled on the selected date; unscheduled habits remain manageable in Settings, and stored history is preserved. Archived items remain visible in relevant history.
5. **Mood, water, and notes** — Preserve the 1–5 mood scale and optional label, water increments and the existing daily goal, plus a per-day journal note editable by selecting any date in the Today month calendar.
6. **Streaks** — Calculate current/best streaks over scheduled occurrences, skipping non-scheduled days. An unchecked scheduled day breaks the run; an unchecked current day does not prematurely erase a streak.

## Reminders and routines

7. **Local reminders** — Keep the recurring daily check-in reminder with a local time and selected weekdays. Additionally, allow multiple date-specific reminders per calendar day from Today, each with a local time and device-local notification. Store reminder preferences and date-specific reminder times only on the device. Do not cancel date-specific notifications when recurring reminder preferences are updated. Respect Android notification permission and system delivery restrictions; show the reminder state clearly when permission is denied.
8. **Weekly routine** — Each habit can be assigned any combination of weekdays. Routine settings are local and visible in Settings; scheduled completion behavior is consistent across Today, history, streaks, and analytics.

## Widgets, quick actions, and data portability

9. **Android home-screen widget** — Provide a compact widget showing today's completion progress. It is implemented with Expo SDK 58's Android widget support and therefore requires an Android development/native build; Expo Go cannot load the widget module. Widget data is a read-only snapshot refreshed by the app, not a live server query from the isolated widget runtime. Android widget tap actions are not implemented.
10. **Quick actions** — Provide an in-app one-tap action for a small daily update (such as adding a glass of water), saved to local device storage. The action remains available when the home-screen widget is absent.
11. **Data portability** — Do not provide JSON export, restore, cloud backup, or account migration. Explain the local-only data boundary in Settings.

## History and analytics

12. **History** — Preserve month calendar and day detail; expand recent entries so users can inspect a longer period and filter the history window.
13. **Insights** — Compare 7-, 30-, and 90-day periods; show completion, mood and water trends; include recent-versus-previous-period comparisons and scheduled habit streaks. Avoid implying a trend where data is absent.
14. **AI Coach** — Out of scope. Do not retain a server-dependent coach UI or send local tracker data to an online AI service.

## Visual and interaction design

15. **Full UI refresh** — Use a cohesive Apple-inspired visual language as a style direction, not a claim to reproduce an unreleased iOS 28 specification. Keep Daytrack’s ledger identity, clear large titles, a restrained blue accent, quiet ambient backgrounds, readable system typography, grouped high-contrast content surfaces, and subtle borders. Reserve blur and translucent Liquid Glass treatments for floating navigation and purposeful functional controls; content cards and writing surfaces remain calm and legible. Align page headings, margins, section labels, and touch targets across Today, Money, History, Insights, and Settings. Keep all five tab destinations, their stacked 20px icon and visible 10px label, and the selected frosted-glass pill that follows horizontal finger drags with spring motion and light haptics before navigating on release. The 62px tab bar floats 18px from the horizontal edges above the safe-area inset, with the requested dark smoked-glass material and bright-blue active state in both app themes. Optimize motion for up to 120Hz on capable displays; the device, OS, build mode, and workload determine the actual frame rate, so 120 FPS is not guaranteed. The Today screen retains the black dark canvas, circular weekly completion indicators, daily progress ring, grouped checklist, visible completion, and warm streak labels. Preserve Android status/navigation areas, native back behavior, native permission dialogs, and touch-target/accessibility conventions. Where native blur is unavailable, use a legible translucent fallback.
16. **Light/dark appearance** — Keep both system-aware light and dark themes, with adequate contrast and the same information hierarchy.
17. **Motion and feedback** — Keep interactive movement on the native/UI animation path where available, prefer transforms over per-frame layout changes, and target smooth playback up to 120Hz when the device supports it. Use subtle, brief transitions and haptics for important actions; never depend on motion to communicate state.
18. **Daytrack branding** — Use the supplied green hourglass mark consistently for launcher icons and in-app branding. Remove the pale surround outside the green tile; retain the “daytrack” wordmark text where the shared wordmark appears.
19. **Destructive confirmation** — Habit removal uses a theme-aware, app-owned glass confirmation with a clear consequence, an explicit Cancel action, and a visually distinct destructive action. Android Back and tapping outside cancel it; native permission dialogs remain OS-owned. Web may retain its browser confirmation.
20. **Loading states** — Show a blurred skeleton placeholder while async screen data is loading, before replacing it with content.

## Out of scope

- Remote/server-scheduled reminders or push notifications.
- Accounts, cloud sync, and database storage.
- Exporting or restoring backup files.
- AI Coach and other server-dependent features.
- iOS home-screen widgets or Live Activities.
