/** Pure tracker logic shared by the API server and app. */
import { addDays, parseDateKey } from "./date";

export const WATER_GOAL = 8;
export const MOOD_SCALE = 1;
export const MOOD_MAX = 5;
export type Streak = { current: number; best: number };

export function parseWeekdays(value: string): number[] {
  const parsed = value.split(",").map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6);
  return parsed.length ? [...new Set(parsed)].sort() : [0, 1, 2, 3, 4, 5, 6];
}

/** Streak length counts scheduled occurrences, not calendar days. */
export function computeScheduledStreak(dates: Iterable<string>, today: string, weekdays: number[]): Streak {
  const checks = new Set(dates);
  const scheduled = new Set(weekdays);
  const checkedScheduled = [...checks].filter((date) => scheduled.has(parseDateKey(date).getDay())).sort();
  if (!scheduled.size || !checkedScheduled.length) return { current: 0, best: 0 };

  let best = 0;
  let run = 0;
  let cursor = checkedScheduled[0];
  const last = checkedScheduled[checkedScheduled.length - 1];
  while (cursor <= last) {
    if (scheduled.has(parseDateKey(cursor).getDay())) {
      if (checks.has(cursor)) run += 1;
      else run = 0;
      best = Math.max(best, run);
    }
    cursor = addDays(cursor, 1);
  }

  let current = 0;
  cursor = today;
  // An unchecked scheduled occurrence today is still in progress until tomorrow.
  if (scheduled.has(parseDateKey(today).getDay()) && !checks.has(today)) cursor = addDays(today, -1);
  for (let i = 0; i < 7; i += 1) {
    if (scheduled.has(parseDateKey(cursor).getDay())) {
      if (!checks.has(cursor)) break;
      current += 1;
    }
    cursor = addDays(cursor, -1);
  }
  return { current, best: Math.max(best, current) };
}

/** Legacy daily streak helper retained for callers without a schedule. */
export function computeStreak(dates: Iterable<string>, today: string): Streak {
  return computeScheduledStreak(dates, today, [0, 1, 2, 3, 4, 5, 6]);
}
export function completionRate(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(1, done / total));
}
export function waterProgress(glasses: number, goal: number = WATER_GOAL): number {
  if (goal <= 0) return 0;
  return Math.max(0, Math.min(1, glasses / goal));
}
export type DaySummary = {
  date: string;
  done: number;
  total: number;
  mood: number | null;
  moodLabel: string | null;
  water: number;
  note: string | null;
};
export function averageCompletion(days: DaySummary[]): number {
  const eligible = days.filter((d) => d.total > 0);
  if (!eligible.length) return 0;
  return eligible.reduce((sum, d) => sum + completionRate(d.done, d.total), 0) / eligible.length;
}
export function averageMood(days: DaySummary[]): number | null {
  const moods = days.map((d) => d.mood).filter((m): m is number => typeof m === "number");
  return moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : null;
}
export function averageWater(days: DaySummary[]): number {
  return days.length ? days.reduce((a, b) => a + b.water, 0) / days.length : 0;
}
export const MOOD_OPTIONS: { value: number; label: string; emoji: string }[] = [
  { value: 1, label: "Rough", emoji: "😞" },
  { value: 2, label: "Low", emoji: "😕" },
  { value: 3, label: "Okay", emoji: "😐" },
  { value: 4, label: "Good", emoji: "🙂" },
  { value: 5, label: "Great", emoji: "😄" },
];
export const DEFAULT_HABITS = ["Morning stretch", "Read 10 pages", "Move for 30 min", "Plan tomorrow"];
