import { describe, expect, it } from "vitest";

import { appRouter } from "../server/routers";
import type { TrpcContext } from "../server/_core/context";
import {
  addDays,
  diffDays,
  isValidDateKey,
  rangeKeys,
  relativeDayLabel,
  startOfWeek,
  toDateKey,
  weekDays,
  monthCalendarCells,
} from "../shared/date";
import {
  averageCompletion,
  averageMood,
  completionRate,
  computeStreak,
  computeScheduledStreak,
  parseWeekdays,
  waterProgress,
  type DaySummary,
} from "../shared/tracker";
import { buildDateReminderTrigger, buildWeeklyReminderTrigger } from "../shared/reminders";

const day = (n: number) => `2026-12-${String(n).padStart(2, "0")}`;

describe("computeStreak", () => {
  it("counts a run ending today", () => {
    expect(computeStreak([day(24), day(25), day(26)], day(26))).toEqual({ current: 3, best: 3 });
  });

  it("keeps yesterday's streak alive when today isn't checked yet", () => {
    expect(computeStreak([day(23), day(24), day(25)], day(26))).toEqual({ current: 3, best: 3 });
  });

  it("breaks the current streak after a missed day but keeps the best", () => {
    expect(computeStreak([day(20), day(21), day(22), day(24), day(25)], day(26))).toEqual({
      current: 2,
      best: 3,
    });
  });

  it("returns zero when the last check was two or more days ago", () => {
    expect(computeStreak([day(1), day(2), day(24)], day(26))).toEqual({ current: 0, best: 2 });
  });

  it("handles empty history and month boundaries", () => {
    expect(computeStreak([], day(26))).toEqual({ current: 0, best: 0 });
    expect(computeStreak(["2026-11-30", "2026-12-01", "2026-12-02"], "2026-12-02")).toEqual({
      current: 3,
      best: 3,
    });
  });

  it("dedupes repeated dates", () => {
    expect(computeStreak([day(25), day(25), day(26)], day(26))).toEqual({ current: 2, best: 2 });
  });
});

describe("scheduled routines", () => {
  it("counts consecutive scheduled occurrences across unscheduled days", () => {
    expect(computeScheduledStreak(["2026-12-21", "2026-12-23", "2026-12-25"], "2026-12-26", [1, 3, 5])).toEqual({ current: 3, best: 3 });
    expect(computeScheduledStreak(["2026-12-21", "2026-12-25"], "2026-12-26", [1, 3, 5])).toEqual({ current: 1, best: 1 });
  });

  it("parses weekday strings and defaults malformed schedules to all days", () => {
    expect(parseWeekdays("1,3,5")).toEqual([1, 3, 5]);
    expect(parseWeekdays("bad")).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe("platform weekly reminder triggers", () => {
  const types = { weekly: "weekly", calendar: "calendar" } as const;

  it("uses Android's weekly trigger and maps Sunday to weekday 1", () => {
    expect(buildWeeklyReminderTrigger("android", 0, 20, 30, types, "daily-reminders")).toEqual({
      type: "weekly",
      weekday: 1,
      hour: 20,
      minute: 30,
      channelId: "daily-reminders",
    });
  });

  it("uses a repeating calendar trigger on iOS and maps Saturday to weekday 7", () => {
    expect(buildWeeklyReminderTrigger("ios", 6, 8, 5, types, "daily-reminders")).toEqual({
      type: "calendar",
      weekday: 7,
      hour: 8,
      minute: 5,
      repeats: true,
    });
  });

  it("rejects weekdays outside JavaScript's Sunday-to-Saturday range", () => {
    expect(() => buildWeeklyReminderTrigger("android", 7, 20, 0, types, "daily-reminders")).toThrow(
      RangeError,
    );
  });
});

describe("date picker and one-off reminders", () => {
  it("builds a Monday-first full-month grid including leap day", () => {
    const cells = monthCalendarCells(2024, 1);
    expect(cells.length % 7).toBe(0);
    expect(cells[3]).toBe("2024-02-01");
    expect(cells).toContain("2024-02-29");
    expect(cells.at(-1)).toBeNull();
  });

  it("creates a local reminder trigger and rejects invalid or past times", () => {
    expect(buildDateReminderTrigger("2026-12-27", "18:30", new Date(2026, 11, 27, 17, 0))).toEqual(new Date(2026, 11, 27, 18, 30));
    expect(() => buildDateReminderTrigger("2026-12-27", "25:00", new Date(2026, 11, 27, 17, 0))).toThrow(RangeError);
    expect(() => buildDateReminderTrigger("2026-12-27", "16:00", new Date(2026, 11, 27, 17, 0))).toThrow(RangeError);
  });
});

describe("progress helpers", () => {
  it("clamps completion and water progress", () => {
    expect(completionRate(3, 4)).toBe(0.75);
    expect(completionRate(5, 0)).toBe(0);
    expect(waterProgress(16, 8)).toBe(1);
    expect(waterProgress(-1, 8)).toBe(0);
  });

  it("averages only days that have habits or moods", () => {
    const days: DaySummary[] = [
      { date: day(24), done: 2, total: 4, mood: 4, moodLabel: null, water: 4, note: null },
      { date: day(25), done: 4, total: 4, mood: 2, moodLabel: null, water: 6, note: null },
      { date: day(26), done: 0, total: 0, mood: null, moodLabel: null, water: 0, note: null },
    ];
    expect(averageCompletion(days)).toBeCloseTo(0.75);
    expect(averageMood(days)).toBe(3);
    expect(averageMood([days[2]])).toBeNull();
  });
});

describe("date keys", () => {
  it("adds days across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(diffDays("2026-12-01", "2026-12-26")).toBe(25);
  });

  it("builds inclusive ranges and weeks from Monday", () => {
    expect(rangeKeys("2026-12-24", "2026-12-26")).toEqual(["2026-12-24", "2026-12-25", "2026-12-26"]);
    // 2026-12-26 is a Saturday; its week starts Monday 21st.
    expect(startOfWeek("2026-12-26")).toBe("2026-12-21");
    expect(weekDays("2026-12-26")).toHaveLength(7);
    expect(weekDays("2026-12-27")[0]).toBe("2026-12-21"); // Sunday belongs to the previous Monday
  });

  it("validates and labels keys", () => {
    expect(isValidDateKey("2026-12-26")).toBe(true);
    expect(isValidDateKey("2026-13-40")).toBe(false);
    expect(isValidDateKey("today")).toBe(false);
    expect(relativeDayLabel("2026-12-26", "2026-12-26")).toBe("Today");
    expect(relativeDayLabel("2026-12-25", "2026-12-26")).toBe("Yesterday");
    expect(toDateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});

describe("tracker API access control", () => {
  const anonymousCtx: TrpcContext = {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined } as unknown as TrpcContext["res"],
  };

  it("rejects day reads without a signed-in user", async () => {
    const caller = appRouter.createCaller(anonymousCtx);
    await expect(caller.tracker.day({ date: "2026-12-26" })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(caller.tracker.toggleHabit({ habitId: 1, date: "2026-12-26" })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(caller.tracker.stats()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(
      caller.tracker.coachChat({ consent: true, messages: [{ role: "user", content: "Help me plan" }] }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
