import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, gte, inArray, lte } from "drizzle-orm";
import { z } from "zod";

import { dayLogs, habitChecks, habits, users, type DayLog, type Habit } from "../drizzle/schema";
import { addDays, isValidDateKey, parseDateKey, rangeKeys, todayKey } from "../shared/date";
import {
  DEFAULT_HABITS,
  MOOD_MAX,
  MOOD_SCALE,
  WATER_GOAL,
  computeScheduledStreak,
  parseWeekdays,
  type DaySummary,
} from "../shared/tracker";
import { getDb } from "./db";
import { protectedProcedure, router } from "./_core/trpc";

const dateKey = z
  .string()
  .refine(isValidDateKey, { message: "Expected a YYYY-MM-DD date" })
  .transform((value) => value);

async function requireDb() {
  const db = await getDb();
  if (!db) {
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
  }
  return db;
}

/** Active (non-archived) habits for a user, seeding defaults on first use. */
async function listActiveHabits(userId: number): Promise<Habit[]> {
  const db = await requireDb();
  let rows = await db
    .select()
    .from(habits)
    .where(and(eq(habits.userId, userId), eq(habits.archived, false)))
    .orderBy(asc(habits.sortOrder), asc(habits.id));

  if (rows.length === 0) {
    const anyHabit = await db.select({ id: habits.id }).from(habits).where(eq(habits.userId, userId)).limit(1);
    if (anyHabit.length === 0) {
      await db.insert(habits).values(
        DEFAULT_HABITS.map((name, index) => ({ userId, name, sortOrder: index })),
      );
      rows = await db
        .select()
        .from(habits)
        .where(and(eq(habits.userId, userId), eq(habits.archived, false)))
        .orderBy(asc(habits.sortOrder), asc(habits.id));
    }
  }
  return rows;
}

async function getOwnedHabit(userId: number, habitId: number): Promise<Habit> {
  const db = await requireDb();
  const [habit] = await db
    .select()
    .from(habits)
    .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
    .limit(1);
  if (!habit) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Habit not found" });
  }
  return habit;
}

async function getLogsForRange(userId: number, from: string, to: string): Promise<DayLog[]> {
  const db = await requireDb();
  return db
    .select()
    .from(dayLogs)
    .where(and(eq(dayLogs.userId, userId), gte(dayLogs.date, from), lte(dayLogs.date, to)));
}

/** Insert-or-update a day log, creating it with defaults when absent. */
async function patchLog(userId: number, date: string, patch: Partial<Pick<DayLog, "mood" | "moodLabel" | "water" | "note">>) {
  const db = await requireDb();
  const [existing] = await db
    .select({ id: dayLogs.id })
    .from(dayLogs)
    .where(and(eq(dayLogs.userId, userId), eq(dayLogs.date, date)))
    .limit(1);

  if (existing) {
    await db
      .update(dayLogs)
      .set(patch)
      .where(and(eq(dayLogs.id, existing.id), eq(dayLogs.userId, userId)));
  } else {
    await db.insert(dayLogs).values({ userId, date, water: 0, ...patch });
  }
  return db
    .select()
    .from(dayLogs)
    .where(and(eq(dayLogs.userId, userId), eq(dayLogs.date, date)))
    .limit(1)
    .then((rows) => rows[0]);
}

async function streaksFor(userId: number, habitRows: Pick<Habit, "id" | "weekdays">[], today: string) {
  const habitIds = habitRows.map((habit) => habit.id);
  if (habitIds.length === 0) return new Map<number, { current: number; best: number }>();
  const db = await requireDb();
  const checks = await db
    .select({ habitId: habitChecks.habitId, date: habitChecks.date })
    .from(habitChecks)
    .where(and(eq(habitChecks.userId, userId), inArray(habitChecks.habitId, habitIds)));

  const byHabit = new Map<number, string[]>();
  for (const check of checks) {
    const list = byHabit.get(check.habitId) ?? [];
    list.push(check.date);
    byHabit.set(check.habitId, list);
  }
  const result = new Map<number, { current: number; best: number }>();
  for (const habit of habitRows) {
    result.set(habit.id, computeScheduledStreak(byHabit.get(habit.id) ?? [], today, parseWeekdays(habit.weekdays)));
  }
  return result;
}

const habitName = z.string().trim().min(1, "Give it a name").max(120);

export const trackerRouter = router({
  day: protectedProcedure.input(z.object({ date: dateKey })).query(async ({ ctx, input }) => {
    const db = await requireDb();
    const userId = ctx.user.id;
    const active = await listActiveHabits(userId);

    // A browsed past day also shows habits that have since been archived but were checked then.
    let visible = active;
    const [log] = await db
      .select()
      .from(dayLogs)
      .where(and(eq(dayLogs.userId, userId), eq(dayLogs.date, input.date)))
      .limit(1);

    const checks = await db
      .select({ habitId: habitChecks.habitId })
      .from(habitChecks)
      .where(and(eq(habitChecks.userId, userId), eq(habitChecks.date, input.date)));
    const doneIds = new Set(checks.map((c) => c.habitId));

    const activeIds = new Set(active.map((h) => h.id));
    const archivedDone = Array.from(doneIds).filter((id) => !activeIds.has(id));
    if (archivedDone.length > 0) {
      const archived = await db
        .select()
        .from(habits)
        .where(and(eq(habits.userId, userId), inArray(habits.id, archivedDone)));
      visible = [...active, ...archived];
    }

    const streaks = await streaksFor(userId, visible, todayKey());

    return {
      habits: visible.map((h) => ({
        id: h.id,
        name: h.name,
        archived: h.archived,
        weekdays: parseWeekdays(h.weekdays),
        scheduled: parseWeekdays(h.weekdays).includes(parseDateKey(input.date).getDay()),
        done: doneIds.has(h.id),
        streak: streaks.get(h.id) ?? { current: 0, best: 0 },
      })),
      log: log
        ? { mood: log.mood, moodLabel: log.moodLabel, water: log.water, note: log.note }
        : { mood: null, moodLabel: null, water: 0, note: null },
      waterGoal: WATER_GOAL,
    };
  }),

  range: protectedProcedure
    .input(z.object({ from: dateKey, to: dateKey }))
    .query(async ({ ctx, input }) => {
      if (input.to < input.from) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Range end before start" });
      }
      const span = rangeKeys(input.from, input.to);
      if (span.length > 366) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Range too large" });
      }
      return summarize(ctx.user.id, span);
    }),

  stats: protectedProcedure.input(z.object({ days: z.union([z.literal(7), z.literal(30), z.literal(90)]).optional() }).optional()).query(async ({ ctx, input }) => {
    const today = todayKey();
    const days = input?.days ?? 30;
    const from = addDays(today, 1 - days);
    const summaries = await summarize(ctx.user.id, rangeKeys(from, today));

    const active = await listActiveHabits(ctx.user.id);
    const streaks = await streaksFor(ctx.user.id, active, today);
    return {
      days: summaries,
      habitStreaks: active.map((h) => ({
        id: h.id,
        name: h.name,
        streak: streaks.get(h.id) ?? { current: 0, best: 0 },
      })),
    };
  }),

  preferences: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const [user] = await db.select({ reminderEnabled: users.reminderEnabled, reminderTime: users.reminderTime, reminderWeekdays: users.reminderWeekdays }).from(users).where(eq(users.id, ctx.user.id)).limit(1);
    return { enabled: user?.reminderEnabled ?? false, time: user?.reminderTime ?? "20:00", weekdays: parseWeekdays(user?.reminderWeekdays ?? "0,1,2,3,4,5,6") };
  }),

  setPreferences: protectedProcedure.input(z.object({ enabled: z.boolean(), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7) })).mutation(async ({ ctx, input }) => {
    const db = await requireDb();
    await db.update(users).set({ reminderEnabled: input.enabled, reminderTime: input.time, reminderWeekdays: [...new Set(input.weekdays)].sort().join(",") }).where(eq(users.id, ctx.user.id));
    return { ok: true } as const;
  }),

  exportData: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const userId = ctx.user.id;
    const [userRows, allHabits, logs, checks] = await Promise.all([
      db.select({ name: users.name, email: users.email, reminderEnabled: users.reminderEnabled, reminderTime: users.reminderTime, reminderWeekdays: users.reminderWeekdays }).from(users).where(eq(users.id, userId)).limit(1),
      db.select().from(habits).where(eq(habits.userId, userId)).orderBy(asc(habits.sortOrder), asc(habits.id)),
      db.select().from(dayLogs).where(eq(dayLogs.userId, userId)).orderBy(asc(dayLogs.date)),
      db.select().from(habitChecks).where(eq(habitChecks.userId, userId)).orderBy(asc(habitChecks.date)),
    ]);
    const user = userRows[0];
    return { format: "daytrack-backup", version: 1, exportedAt: new Date().toISOString(),
      profile: user ? { name: user.name, email: user.email } : null,
      reminderPreferences: user ? { enabled: user.reminderEnabled, time: user.reminderTime, weekdays: parseWeekdays(user.reminderWeekdays) } : null,
      habits: allHabits.map(({ id, name, weekdays, archived, sortOrder, createdAt }) => ({ id, name, weekdays: parseWeekdays(weekdays), archived, sortOrder, createdAt })),
      dayLogs: logs.map(({ date, mood, moodLabel, water, note }) => ({ date, mood, moodLabel, water, note })),
      habitChecks: checks.map(({ habitId, date }) => ({ habitId, date })),
    };
  }),

  setHabitSchedule: protectedProcedure.input(z.object({ habitId: z.number().int(), weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7) })).mutation(async ({ ctx, input }) => {
    const habit = await getOwnedHabit(ctx.user.id, input.habitId);
    const db = await requireDb();
    await db.update(habits).set({ weekdays: [...new Set(input.weekdays)].sort().join(",") }).where(eq(habits.id, habit.id));
    return { ok: true } as const;
  }),

  addHabit: protectedProcedure.input(z.object({ name: habitName })).mutation(async ({ ctx, input }) => {
    const db = await requireDb();
    const existing = await db
      .select({ sortOrder: habits.sortOrder })
      .from(habits)
      .where(eq(habits.userId, ctx.user.id))
      .orderBy(desc(habits.sortOrder))
      .limit(1);
    const sortOrder = (existing[0]?.sortOrder ?? -1) + 1;
    await db.insert(habits).values({ userId: ctx.user.id, name: input.name, sortOrder });
    return { ok: true } as const;
  }),

  renameHabit: protectedProcedure
    .input(z.object({ habitId: z.number().int(), name: habitName }))
    .mutation(async ({ ctx, input }) => {
      const habit = await getOwnedHabit(ctx.user.id, input.habitId);
      const db = await requireDb();
      await db.update(habits).set({ name: input.name }).where(eq(habits.id, habit.id));
      return { ok: true } as const;
    }),

  removeHabit: protectedProcedure
    .input(z.object({ habitId: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const habit = await getOwnedHabit(ctx.user.id, input.habitId);
      const db = await requireDb();
      await db.update(habits).set({ archived: true }).where(eq(habits.id, habit.id));
      return { ok: true } as const;
    }),

  toggleHabit: protectedProcedure
    .input(z.object({ habitId: z.number().int(), date: dateKey }))
    .mutation(async ({ ctx, input }) => {
      const habit = await getOwnedHabit(ctx.user.id, input.habitId);
      const db = await requireDb();
      const where = and(
        eq(habitChecks.habitId, habit.id),
        eq(habitChecks.date, input.date),
      );
      const [existing] = await db.select({ id: habitChecks.id }).from(habitChecks).where(where).limit(1);
      if (existing) {
        await db.delete(habitChecks).where(eq(habitChecks.id, existing.id));
        return { done: false };
      }
      await db.insert(habitChecks).values({ userId: ctx.user.id, habitId: habit.id, date: input.date });
      return { done: true };
    }),

  setMood: protectedProcedure
    .input(
      z.object({
        date: dateKey,
        mood: z.number().int().min(MOOD_SCALE).max(MOOD_MAX).nullable(),
        moodLabel: z.string().trim().max(64).nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const label = input.mood === null ? null : (input.moodLabel ?? null);
      await patchLog(ctx.user.id, input.date, { mood: input.mood, moodLabel: label });
      return { ok: true } as const;
    }),

  setWater: protectedProcedure
    .input(z.object({ date: dateKey, water: z.number().int().min(0).max(30) }))
    .mutation(async ({ ctx, input }) => {
      await patchLog(ctx.user.id, input.date, { water: input.water });
      return { ok: true } as const;
    }),

  setNote: protectedProcedure
    .input(z.object({ date: dateKey, note: z.string().max(4000) }))
    .mutation(async ({ ctx, input }) => {
      await patchLog(ctx.user.id, input.date, { note: input.note });
      return { ok: true } as const;
    }),
});

async function summarize(userId: number, dates: string[]): Promise<DaySummary[]> {
  const db = await requireDb();
  const from = dates[0];
  const to = dates[dates.length - 1];
  const active = await listActiveHabits(userId);
  const activeIds = active.map((h) => h.id);

  const [logs, checks] = await Promise.all([
    getLogsForRange(userId, from, to),
    activeIds.length === 0
      ? Promise.resolve([] as { habitId: number; date: string }[])
      : db
          .select({ habitId: habitChecks.habitId, date: habitChecks.date })
          .from(habitChecks)
          .where(
            and(
              eq(habitChecks.userId, userId),
              gte(habitChecks.date, from),
              lte(habitChecks.date, to),
              inArray(habitChecks.habitId, activeIds),
            ),
          ),
  ]);

  const logByDate = new Map(logs.map((log) => [log.date, log]));
  const doneByDate = new Map<string, number>();
  const habitById = new Map(active.map((habit) => [habit.id, habit]));
  for (const check of checks) {
    const habit = habitById.get(check.habitId);
    if (habit && parseWeekdays(habit.weekdays).includes(parseDateKey(check.date).getDay())) {
      doneByDate.set(check.date, (doneByDate.get(check.date) ?? 0) + 1);
    }
  }

  return dates.map((date) => {
    const log = logByDate.get(date);
    const weekday = parseDateKey(date).getDay();
    const scheduledTotal = active.filter((habit) => parseWeekdays(habit.weekdays).includes(weekday)).length;
    const done = Math.min(doneByDate.get(date) ?? 0, scheduledTotal);
    return {
      date,
      done,
      total: scheduledTotal,
      mood: log?.mood ?? null,
      moodLabel: log?.moodLabel ?? null,
      water: log?.water ?? 0,
      note: log?.note ?? null,
    };
  });
}
