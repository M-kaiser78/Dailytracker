/**
 * Pure tracker logic shared by the API server and the app.
 */

import { addDays } from "./date";

export const WATER_GOAL = 8;
export const MOOD_SCALE = 1;
export const MOOD_MAX = 5;

export type Streak = { current: number; best: number };

/**
 * Current streak counts consecutive checked days ending today (or yesterday,
 * so an unchecked "today" doesn't zero the streak before the day is over).
 * Best streak is the longest consecutive run in history.
 */
export function computeStreak(dates: Iterable<string>, today: string): Streak {
  const set = new Set(dates);
  let best = 0;

  for (const date of Array.from(set)) {
    if (set.has(addDays(date, -1))) continue; // only count runs from their start
    let len = 0;
    let cursor = date;
    while (set.has(cursor)) {
      len += 1;
      cursor = addDays(cursor, 1);
    }
    if (len > best) best = len;
  }

  let current = 0;
  let cursor = set.has(today) ? today : addDays(today, -1);
  while (set.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  return { current, best: Math.max(best, current) };
}

export function completionRate(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(1, done / total));
}

/** 0..1 progress toward the daily water goal. */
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

/** Average completion across days that have at least one active habit. */
export function averageCompletion(days: DaySummary[]): number {
  const eligible = days.filter((d) => d.total > 0);
  if (eligible.length === 0) return 0;
  const sum = eligible.reduce((acc, d) => acc + completionRate(d.done, d.total), 0);
  return sum / eligible.length;
}

/** Average mood over days with a mood recorded, or null if none. */
export function averageMood(days: DaySummary[]): number | null {
  const moods = days.map((d) => d.mood).filter((m): m is number => typeof m === "number");
  if (moods.length === 0) return null;
  return moods.reduce((a, b) => a + b, 0) / moods.length;
}

export function averageWater(days: DaySummary[]): number {
  if (days.length === 0) return 0;
  return days.reduce((a, b) => a + b.water, 0) / days.length;
}

export const MOOD_OPTIONS: { value: number; label: string; emoji: string }[] = [
  { value: 1, label: "Rough", emoji: "😞" },
  { value: 2, label: "Low", emoji: "😕" },
  { value: 3, label: "Okay", emoji: "😐" },
  { value: 4, label: "Good", emoji: "🙂" },
  { value: 5, label: "Great", emoji: "😄" },
];

export const DEFAULT_HABITS = [
  "Morning stretch",
  "Read 10 pages",
  "Move for 30 min",
  "Plan tomorrow",
];
