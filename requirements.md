# Daily Tracker — Requirements

Daily Tracker is an account-backed daily habit and reflection app. User logs and routine preferences follow the signed-in account across devices; phone-specific reminders and launcher widgets are rendered locally on each Android device. Version 2 is designed for Android with an iPhone-inspired visual language while respecting Android navigation, system prompts, and accessibility.

## Account and daily logging

1. **Accounts** — Use Clerk for sign-in and server-verified sessions; do not use Manus OAuth for app users. Android automatically opens Clerk hosted sign-in when signed out, then opens the tracker directly on later launches; if sign-in is canceled or fails, show a retry. Web uses Clerk's sign-in UI. The backend keys new tracker accounts by the verified Clerk user ID and keeps all tracker records cloud-backed and account-scoped. Do not link accounts by email or migrate identities: existing Manus-keyed rows remain untouched, and a person signing in with Clerk receives a separate account. Google/Gmail appears only if explicitly enabled in the Clerk instance.
2. **Today** — Show the selected local calendar day, week strip, completion progress, scheduled habit checklist, mood, water, notes, and a one-off reminder for that date. A full month calendar from Today lets users choose any past, current, or future date; notes remain available for any selected date. Preserve one-thumb actions.
3. **Habits and tasks** — Users can add, rename, archive, and check items. A habit has a recurring weekly schedule; all seven days are selected by default. Today lists and allows completion only for active habits scheduled on the selected date; unscheduled habits remain manageable in Settings, and stored history is preserved. Archived items remain visible in relevant history.
4. **Mood, water, and notes** — Preserve the 1–5 mood scale and optional label, water increments and the existing daily goal, plus a per-day journal note editable by selecting any date in the Today month calendar.
5. **Streaks** — Calculate current/best streaks over scheduled occurrences, skipping non-scheduled days. An unchecked scheduled day breaks the run; an unchecked current day does not prematurely erase a streak.

## Reminders and routines

6. **Local reminders** — Keep the existing recurring daily check-in reminder with a local time and selected weekdays. Additionally, allow one date-specific reminder per calendar day from Today, with a local time and Android local notification. Date-specific reminder times sync with the account; scheduled notification instances remain device-local. Do not cancel date-specific notifications when recurring reminder preferences are updated. No server heartbeat or push-notification service is required. Respect Android notification permission and system delivery restrictions; show the reminder state clearly when permission is denied.
7. **Weekly routine** — Each habit can be assigned any combination of weekdays. Routine settings are account-backed and visible in Settings; scheduled completion behavior is consistent across Today, history, streaks, and analytics.

## Widgets, quick actions, and data portability

8. **Android home-screen widget** — Provide a compact widget showing today's completion progress. It is implemented with Expo SDK 58's Android widget support and therefore requires an Android development/native build; Expo Go cannot load the widget module. Widget data is a read-only snapshot refreshed by the signed-in app, not a live server query from the isolated widget runtime. Android widget tap actions are not implemented.
9. **Quick actions** — Provide an in-app one-tap action for a small daily update (such as adding a glass of water), saved through the authenticated API. The action remains available when the home-screen widget is absent.
10. **Export / backup** — Users can export a portable JSON backup containing their habits (including archived items and schedules), day logs, habit completion history, and reminder preferences. Share it with Android's system share sheet or download it on web. Export is read-only; importing/restoring or overwriting account data is not part of this request.

## History and analytics

11. **History** — Preserve month calendar and day detail; expand recent entries so users can inspect a longer period and filter the history window.
12. **Insights** — Compare 7-, 30-, and 90-day periods; show completion, mood and water trends; include recent-versus-previous-period comparisons and scheduled habit streaks. Avoid implying a trend where data is absent.
13. **AI Coach** — Add an optional, user-initiated Daytrack Coach for supportive routine ideas, reflections, and realistic next steps based on the signed-in user's recent seven-day habit, mood, and water summary. Before the first request, explain that the message and compact summary are sent to Manus AI and that responses use the project's AI allowance (and potentially paid Webdev balance). Exclude journal-note text, never call in the background, and do not persist chat history in Daytrack; keep it only for the current screen session. The coach is not medical or mental-health advice.

## Visual and interaction design

14. **Full UI refresh** — Use a cohesive Apple-inspired visual language as a style direction, not a claim to reproduce an unreleased iOS 28 specification. Keep Daytrack’s ledger identity, clear large titles, a restrained blue accent, quiet ambient backgrounds, readable system typography, grouped high-contrast content surfaces, and subtle borders. Reserve blur and translucent Liquid Glass treatments for floating navigation and purposeful functional controls; content cards and writing surfaces remain calm and legible. Align page headings, margins, section labels, and touch targets across Today, History, Insights, Settings, Coach, and sign-in. Keep all four tab destinations, their stacked 20px icon and visible 10px label, and the selected frosted-glass pill that follows horizontal finger drags with spring motion and light haptics before navigating on release. The 62px tab bar floats 18px from the horizontal edges above the safe-area inset, with the requested dark smoked-glass material and bright-blue active state in both app themes. Optimize motion for up to 120Hz on capable displays; the device, OS, build mode, and workload determine the actual frame rate, so 120 FPS is not guaranteed. The Today screen retains the black dark canvas, circular weekly completion indicators, daily progress ring, grouped checklist, visible completion, and warm streak labels. Preserve Android status/navigation areas, native back behavior, native permission dialogs, and touch-target/accessibility conventions. Where native blur is unavailable, use a legible translucent fallback.
15. **Light/dark appearance** — Keep both system-aware light and dark themes, with adequate contrast and the same information hierarchy.
16. **Motion and feedback** — Keep interactive movement on the native/UI animation path where available, prefer transforms over per-frame layout changes, and target smooth playback up to 120Hz when the device supports it. Use subtle, brief transitions and haptics for important actions; never depend on motion to communicate state.
17. **Daytrack branding** — Use the supplied green hourglass mark consistently for launcher icons and in-app branding. Remove the pale surround outside the green tile; retain the “daytrack” wordmark text where the shared wordmark appears.
18. **Destructive confirmation** — Habit removal and sign-out use a theme-aware, app-owned glass confirmation with a clear consequence, an explicit Cancel action, and a visually distinct destructive action. Android Back and tapping outside cancel it; native permission dialogs remain OS-owned. Web may retain its browser confirmation.

## Out of scope

- Remote/server-scheduled reminders or push notifications.
- Restoring/importing a backup over existing account data.
- iOS home-screen widgets or Live Activities.
