import { describe, expect, it } from "vitest";

import { buildDateReminderTrigger, formatReminderTimeInput } from "../shared/reminders";

describe("date reminder scheduling", () => {
  it("formats numeric keyboard input as a 24-hour time", () => {
    expect(formatReminderTimeInput("1730")).toBe("17:30");
    expect(formatReminderTimeInput("17:30")).toBe("17:30");
    expect(formatReminderTimeInput("173012")).toBe("17:30");
  });

  it("creates a local notification time for the selected calendar date", () => {
    const now = new Date(2026, 11, 30, 8, 0);
    const trigger = buildDateReminderTrigger("2026-12-31", "17:45", now);

    expect(trigger.getFullYear()).toBe(2026);
    expect(trigger.getMonth()).toBe(11);
    expect(trigger.getDate()).toBe(31);
    expect(trigger.getHours()).toBe(17);
    expect(trigger.getMinutes()).toBe(45);
  });

  it("rejects malformed or already-passed times", () => {
    const now = new Date(2026, 11, 31, 18, 0);

    expect(() => buildDateReminderTrigger("2026-12-31", "17:45", now)).toThrow("future");
    expect(() => buildDateReminderTrigger("2026-12-31", "25:00", now)).toThrow("HH:mm");
  });
});
