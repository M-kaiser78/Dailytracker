import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, gte, inArray, lte } from "drizzle-orm";
import { z } from "zod";

import { dayLogs, habitChecks, habits, type DayLog, type Habit } from "../drizzle/schema";
import { addDays, isValidDateKey, rangeKeys, todayKey } from "../shared/date";
import {
  DEFAULT_HABITS,
  MOOD_MAX,
  MOOD_SCALE,
  WATER_GOAL,
  computeStreak,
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

async function streaksFor(userId: number, habitIds: number[], today: string) {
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
  for (const id of habitIds) result.set(id, computeStreak(byHabit.get(id) ?? [], today));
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

    const streaks = await streaksFor(userId, visible.map((h) => h.id), todayKey());

    return {
      habits: visible.map((h) => ({
        id: h.id,
        name: h.name,
        archived: h.archived,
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

  stats: protectedProcedure.query(async ({ ctx }) => {
    const today = todayKey();
    const from = addDays(today, -13); // last 14 days including today
    const summaries = await summarize(ctx.user.id, rangeKeys(from, today));

    const active = await listActiveHabits(ctx.user.id);
    const streaks = await streaksFor(ctx.user.id, active.map((h) => h.id), today);
    return {
      days: summaries,
      habitStreaks: active.map((h) => ({
        id: h.id,
        name: h.name,
        streak: streaks.get(h.id) ?? { current: 0, best: 0 },
      })),
    };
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
  for (const check of checks) doneByDate.set(check.date, (doneByDate.get(check.date) ?? 0) + 1);

  return dates.map((date) => {
    const log = logByDate.get(date);
    const done = Math.min(doneByDate.get(date) ?? 0, activeIds.length);
    return {
      date,
      done,
      total: activeIds.length,
      mood: log?.mood ?? null,
      moodLabel: log?.moodLabel ?? null,
      water: log?.water ?? 0,
      note: log?.note ?? null,
    };
  });
}
