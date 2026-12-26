export type CoachDay = {
  date: string;
  done: number;
  total: number;
  mood: number | null;
  water: number;
};

export type CoachHabit = {
  name: string;
  weekdays: number[];
};

export const COACH_SUMMARY_MAX_CHARS = 4000;

const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** Formats only the seven most recent daily aggregates and active habit metadata. */
export function formatCoachSummary(days: CoachDay[], habits: CoachHabit[]): string {
  const recentDays = days.slice(-7);
  const completedTotal = recentDays.reduce((sum, day) => sum + day.done, 0);
  const scheduledTotal = recentDays.reduce((sum, day) => sum + day.total, 0);
  const moodValues = recentDays
    .map((day) => day.mood)
    .filter((mood): mood is number => typeof mood === "number");
  const moodAverage = moodValues.length
    ? (moodValues.reduce((sum, mood) => sum + mood, 0) / moodValues.length).toFixed(1)
    : "unavailable";
  const waterTotal = recentDays.reduce((sum, day) => sum + day.water, 0);

  const lines = [
    `Recent days: ${recentDays.length} (most recent 7 available)`,
    `Totals: habits ${completedTotal}/${scheduledTotal} scheduled completions; mood average ${moodAverage}${moodValues.length ? ` from ${moodValues.length} logged days` : " (no numeric entries)"}; water ${waterTotal} total`,
    "Daily (date: completed/scheduled, numeric mood, water):",
    ...recentDays.map(
      (day) => `${day.date}: ${day.done}/${day.total}, mood=${day.mood ?? "unavailable"}, water=${day.water}`,
    ),
    "Active habits (schedule):",
    ...habits.map((habit) => {
      const name = habit.name.replace(/\s+/g, " ").trim();
      const schedule = habit.weekdays.map((weekday) => weekdayNames[weekday]).filter(Boolean).join(",") || "none";
      return `${name}: ${schedule}`;
    }),
  ];

  const summary = lines.join("\n");
  if (summary.length <= COACH_SUMMARY_MAX_CHARS) return summary;
  const marker = "\n[Summary truncated to fit]";
  return `${summary.slice(0, COACH_SUMMARY_MAX_CHARS - marker.length).trimEnd()}${marker}`;
}
