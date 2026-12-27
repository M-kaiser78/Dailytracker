/**
 * Local calendar date keys in `YYYY-MM-DD` form. Dates are treated as plain
 * calendar days (no timezone math beyond the local device calendar).
 */

const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map((part) => parseInt(part, 10));
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function isValidDateKey(key: unknown): key is string {
  if (typeof key !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const parsed = parseDateKey(key);
  return toDateKey(parsed) === key;
}

export function todayKey(now: Date = new Date()): string {
  return toDateKey(now);
}

export function addDays(key: string, days: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

/** Whole-day difference `b - a` in calendar days. */
export function diffDays(a: string, b: string): number {
  const ms = parseDateKey(b).getTime() - parseDateKey(a).getTime();
  // Round to absorb DST shifts.
  return Math.round(ms / 86_400_000);
}

/** Consecutive date keys ending at `end` going backwards, oldest first. */
export function rangeKeys(from: string, to: string): string[] {
  const out: string[] = [];
  const span = diffDays(from, to);
  for (let i = 0; i <= span; i++) out.push(addDays(from, i));
  return out;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_LONG = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const weekdayShort = (key: string) => WEEKDAYS[parseDateKey(key).getDay()];
export const weekdayLong = (key: string) => WEEKDAYS_LONG[parseDateKey(key).getDay()];
export const monthName = (monthIndex: number) => MONTHS[((monthIndex % 12) + 12) % 12];

/** "Saturday, December 26" */
export function formatLong(key: string): string {
  const d = parseDateKey(key);
  return `${WEEKDAYS_LONG[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/** "Dec 26" */
export function formatShort(key: string): string {
  const d = parseDateKey(key);
  return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`;
}

/** "Today", "Yesterday", weekday name, or short date. */
export function relativeDayLabel(key: string, today: string = todayKey()): string {
  const delta = diffDays(today, key);
  if (delta === 0) return "Today";
  if (delta === -1) return "Yesterday";
  if (delta === 1) return "Tomorrow";
  return formatShort(key);
}

/** Monday-start week containing `key`. */
export function startOfWeek(key: string): string {
  const day = parseDateKey(key).getDay(); // 0 = Sunday
  const offset = day === 0 ? -6 : 1 - day;
  return addDays(key, offset);
}

export function weekDays(key: string): string[] {
  const start = startOfWeek(key);
  return rangeKeys(start, addDays(start, 6));
}

/** Monday-first calendar cells for a month; leading/trailing nulls keep a 7-column grid. */
export function monthCalendarCells(year: number, monthIndex: number): (string | null)[] {
  const first = toDateKey(new Date(year, monthIndex, 1));
  const last = toDateKey(new Date(year, monthIndex + 1, 0));
  const leading = (parseDateKey(first).getDay() + 6) % 7;
  const cells: (string | null)[] = [...Array(leading).fill(null), ...rangeKeys(first, last)];
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
