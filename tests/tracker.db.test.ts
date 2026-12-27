import { afterAll, describe, expect, it } from "vitest";

import { appRouter } from "../server/routers";
import { getDb } from "../server/db";
import type { TrpcContext } from "../server/_core/context";
import { dayLogs, habitChecks, habits } from "../drizzle/schema";
import { eq, inArray } from "drizzle-orm";
import { addDays, todayKey } from "../shared/date";

/**
 * Exercises the real tracker procedures against the (isolated) database.
 * Only run inside `manus-webdev-test` so the shared managed DB is never touched.
 */
const RUN = process.env.MANUS_WEBDEV_TEST_ACTIVE === "1";
const maybe = RUN ? describe : describe.skip;

function userCtx(id: number, openId: string): TrpcContext {
  return {
    user: {
      id,
      openId,
      email: `${openId}@example.com`,
      name: "Test Ledger",
      loginMethod: "manus",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
      reminderEnabled: false,
      reminderTime: "20:00",
      reminderWeekdays: "0,1,2,3,4,5,6",
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined } as unknown as TrpcContext["res"],
  };
}

maybe("tracker API against the database", () => {
  const userId = 900001;
  const caller = appRouter.createCaller(userCtx(userId, "test-user-daytrack"));
  const today = todayKey();

  afterAll(async () => {
    const db = await getDb();
    if (!db) return;
    await db.delete(habitChecks).where(eq(habitChecks.userId, userId));
    await db.delete(dayLogs).where(eq(dayLogs.userId, userId));
    await db.delete(habits).where(eq(habits.userId, userId));
  });

  it("seeds default habits on first read", async () => {
    const day = await caller.tracker.day({ date: today });
    expect(day.habits.length).toBeGreaterThan(0);
    expect(day.habits.every((h) => !h.done)).toBe(true);
    expect(day.log).toEqual({ mood: null, moodLabel: null, water: 0, note: null, reminderTime: null });
  });

  it("toggles habits, tracks streaks and logs mood, water and notes", async () => {
    const { habits: seeded } = await caller.tracker.day({ date: today });
    const [first] = seeded;

    // Check the first habit for three consecutive days ending today.
    for (const offset of [-2, -1, 0]) {
      const res = await caller.tracker.toggleHabit({ habitId: first.id, date: addDays(today, offset) });
      expect(res.done).toBe(true);
    }

    await caller.tracker.setMood({ date: today, mood: 4, moodLabel: "steady" });
    await caller.tracker.setWater({ date: today, water: 5 });
    await caller.tracker.setNote({ date: today, note: "A good day." });
    await caller.tracker.setDayReminder({ date: today, reminderTime: "18:45" });

    const day = await caller.tracker.day({ date: today });
    const checked = day.habits.find((h) => h.id === first.id);
    expect(checked?.done).toBe(true);
    expect(checked?.streak).toEqual({ current: 3, best: 3 });
    expect(day.log).toEqual({ mood: 4, moodLabel: "steady", water: 5, note: "A good day.", reminderTime: "18:45" });

    const past = await caller.tracker.day({ date: addDays(today, -1) });
    expect(past.habits.find((h) => h.id === first.id)?.done).toBe(true);

    // Toggling again unchecks it.
    const off = await caller.tracker.toggleHabit({ habitId: first.id, date: today });
    expect(off.done).toBe(false);
    const after = await caller.tracker.day({ date: today });
    expect(after.habits.find((h) => h.id === first.id)?.done).toBe(false);
    // Still counts yesterday backwards.
    expect(after.habits.find((h) => h.id === first.id)?.streak.current).toBe(2);
  });

  it("summarizes ranges and stats", async () => {
    const range = await caller.tracker.range({ from: addDays(today, -2), to: today });
    expect(range.map((d) => d.date)).toEqual([addDays(today, -2), addDays(today, -1), today]);
    const todayRow = range[2];
    expect(todayRow.mood).toBe(4);
    expect(todayRow.water).toBe(5);
    expect(todayRow.note).toBe("A good day.");

    const stats = await caller.tracker.stats();
    expect(stats.days).toHaveLength(30);
    expect(stats.habitStreaks.length).toBeGreaterThan(0);
  });

  it("persists a routine schedule and exports only the caller’s tracker records", async () => {
    const seeded = await caller.tracker.day({ date: today });
    const first = seeded.habits[0]!;
    const todayWeekday = new Date(`${today}T12:00:00`).getDay();
    await caller.tracker.setHabitSchedule({ habitId: first.id, weekdays: [todayWeekday] });
    const scheduled = await caller.tracker.day({ date: today });
    expect(scheduled.habits.find((habit) => habit.id === first.id)).toMatchObject({ weekdays: [todayWeekday], scheduled: true });
    const nextDate = addDays(today, 1);
    const nextWeekday = new Date(`${nextDate}T12:00:00`).getDay();
    expect((await caller.tracker.day({ date: nextDate })).habits.some((habit) => habit.id === first.id)).toBe(false);
    await expect(caller.tracker.toggleHabit({ habitId: first.id, date: nextDate })).rejects.toMatchObject({ code: "BAD_REQUEST" });

    const backup = await caller.tracker.exportData();
    expect(backup.format).toBe("daytrack-backup");
    expect(backup.habits.find((habit) => habit.id === first.id)?.weekdays).toEqual([todayWeekday]);
    expect(backup.dayLogs.some((log) => log.date === today)).toBe(true);

    await caller.tracker.setHabitSchedule({ habitId: first.id, weekdays: [0, 1, 2, 3, 4, 5, 6] });
  });

  it("adds, renames and removes habits while keeping past checks", async () => {
    await caller.tracker.addHabit({ name: "Write 3 lines" });
    let day = await caller.tracker.day({ date: today });
    const added = day.habits.find((h) => h.name === "Write 3 lines");
    expect(added).toBeDefined();

    await caller.tracker.renameHabit({ habitId: added!.id, name: "Write 5 lines" });
    await caller.tracker.toggleHabit({ habitId: added!.id, date: addDays(today, -1) });
    await caller.tracker.removeHabit({ habitId: added!.id });

    // Today: archived habits are gone from the checklist.
    day = await caller.tracker.day({ date: today });
    expect(day.habits.some((h) => h.id === added!.id)).toBe(false);
    // Yesterday: it was checked, so it still appears, marked archived.
    const yesterday = await caller.tracker.day({ date: addDays(today, -1) });
    const archived = yesterday.habits.find((h) => h.id === added!.id);
    expect(archived?.archived).toBe(true);
    expect(archived?.done).toBe(true);
    expect(archived?.name).toBe("Write 5 lines");
  });

  it("does not let one user touch another user's habits", async () => {
    const other = appRouter.createCaller(userCtx(userId + 1, "test-user-daytrack-other"));
    const mine = await caller.tracker.day({ date: today });
    const theirs = await other.tracker.day({ date: today });
    expect(theirs.habits.map((h) => h.id)).not.toContain(mine.habits[0].id);
    await expect(
      other.tracker.toggleHabit({ habitId: mine.habits[0].id, date: today }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(other.tracker.renameHabit({ habitId: mine.habits[0].id, name: "hijack" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    const db = await getDb();
    if (db) {
      const leftover = await db.select().from(habits).where(eq(habits.userId, userId + 1));
      const ids = leftover.map((h) => h.id);
      if (ids.length) await db.delete(habits).where(inArray(habits.id, ids));
    }
  });
});
