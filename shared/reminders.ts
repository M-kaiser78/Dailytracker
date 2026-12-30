import { isValidDateKey, parseDateKey } from "./date";

export function formatReminderTimeInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
}

export type ReminderPlatform = "android" | "ios";

export type WeeklyReminderTrigger<TWeekly extends string, TCalendar extends string> =
  | {
      type: TWeekly;
      weekday: number;
      hour: number;
      minute: number;
      channelId: string;
    }
  | {
      type: TCalendar;
      weekday: number;
      hour: number;
      minute: number;
      repeats: true;
    };

export function buildWeeklyReminderTrigger<TWeekly extends string, TCalendar extends string>(
  platform: ReminderPlatform,
  javascriptWeekday: number,
  hour: number,
  minute: number,
  types: { weekly: TWeekly; calendar: TCalendar },
  channelId: string,
): WeeklyReminderTrigger<TWeekly, TCalendar> {
  if (!Number.isInteger(javascriptWeekday) || javascriptWeekday < 0 || javascriptWeekday > 6) {
    throw new RangeError("Weekday must be between 0 (Sunday) and 6 (Saturday).");
  }
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    throw new RangeError("Hour must be between 0 and 23.");
  }
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
    throw new RangeError("Minute must be between 0 and 59.");
  }

  const weekday = javascriptWeekday + 1;
  if (platform === "android") {
    return { type: types.weekly, weekday, hour, minute, channelId };
  }
  return { type: types.calendar, weekday, hour, minute, repeats: true };
}

/** Creates a local Date trigger and rejects malformed or already-passed reminders. */
export function buildDateReminderTrigger(dateKey: string, time: string, now: Date = new Date()): Date {
  if (!isValidDateKey(dateKey)) throw new RangeError("Reminder date must be YYYY-MM-DD.");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new RangeError("Reminder time must be HH:mm.");
  const [hour, minute] = time.split(":").map(Number);
  const date = parseDateKey(dateKey);
  date.setHours(hour, minute, 0, 0);
  if (date.getTime() <= now.getTime()) throw new RangeError("Choose a time in the future.");
  return date;
}
