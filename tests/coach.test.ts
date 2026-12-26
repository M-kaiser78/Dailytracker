import { describe, expect, it } from "vitest";

import { COACH_SUMMARY_MAX_CHARS, formatCoachSummary } from "../shared/coach";

const sampleDays = [
  { date: "2026-12-20", done: 1, total: 2, mood: 2, water: 4 },
  { date: "2026-12-21", done: 2, total: 2, mood: 4, water: 6 },
  { date: "2026-12-22", done: 0, total: 2, mood: null, water: 0 },
];

describe("Coach summary formatter", () => {
  it("reports seven-day completion, numeric mood, water, and active schedules", () => {
    const summary = formatCoachSummary(sampleDays, [
      { name: "Walk", weekdays: [1, 3, 5] },
    ]);

    expect(summary).toContain("Totals: habits 3/6 scheduled completions");
    expect(summary).toContain("mood average 3.0 from 2 logged days");
    expect(summary).toContain("water 10 total");
    expect(summary).toContain("2026-12-22: 0/2, mood=unavailable, water=0");
    expect(summary).toContain("Active habits (schedule):");
    expect(summary).toContain("Walk: Mon,Wed,Fri");
    expect(summary).not.toContain("streak=");
    expect(summary).not.toContain("moodLabel");
    expect(summary).not.toContain("note");
  });

  it("uses only the latest seven days and bounds the resulting summary", () => {
    const eightDays = Array.from({ length: 8 }, (_, index) => ({
      date: `2026-12-${String(index + 19).padStart(2, "0")}`,
      done: 1,
      total: 1,
      mood: index + 1,
      water: 1,
    }));
    const summary = formatCoachSummary(eightDays, []);
    expect(summary).toContain("Recent days: 7 (most recent 7 available)");
    expect(summary).not.toContain("2026-12-19:");
    expect(summary).toContain("2026-12-26:");

    const manyHabits = Array.from({ length: 100 }, (_, index) => ({
      name: `Habit ${index} ${"x".repeat(120)}`,
      weekdays: [0, 1, 2, 3, 4, 5, 6],
    }));
    const bounded = formatCoachSummary(eightDays, manyHabits);
    expect(bounded.length).toBeLessThanOrEqual(COACH_SUMMARY_MAX_CHARS);
    expect(bounded).toContain("[Summary truncated to fit]");
  });

  it("marks mood unavailable when no numeric mood was logged", () => {
    const summary = formatCoachSummary(
      [{ date: "2026-12-26", done: 0, total: 0, mood: null, water: 0 }],
      [],
    );
    expect(summary).toContain("mood average unavailable (no numeric entries)");
  });
});
