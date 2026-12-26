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
