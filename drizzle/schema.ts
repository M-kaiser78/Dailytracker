import {
  boolean,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
  reminderEnabled: boolean("reminderEnabled").default(false).notNull(),
  reminderTime: varchar("reminderTime", { length: 5 }).default("20:00").notNull(),
  reminderWeekdays: varchar("reminderWeekdays", { length: 16 }).default("0,1,2,3,4,5,6").notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/** Checklist items (habits and tasks share one concept). Archived items keep their history. */
export const habits = mysqlTable("habits", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  /** Comma-separated JavaScript weekdays (0=Sunday … 6=Saturday); all days by default. */
  weekdays: varchar("weekdays", { length: 16 }).default("0,1,2,3,4,5,6").notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  archived: boolean("archived").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Habit = typeof habits.$inferSelect;

/** One log per user per calendar day (date is a local `YYYY-MM-DD` key). */
export const dayLogs = mysqlTable(
  "day_logs",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    date: varchar("date", { length: 10 }).notNull(),
    mood: int("mood"),
    moodLabel: varchar("moodLabel", { length: 64 }),
    water: int("water").default(0).notNull(),
    note: text("note"),
    reminderTime: varchar("reminderTime", { length: 5 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [uniqueIndex("day_logs_user_date").on(table.userId, table.date)],
);

export type DayLog = typeof dayLogs.$inferSelect;

/** A row's presence means the habit was completed that day. */
export const habitChecks = mysqlTable(
  "habit_checks",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    habitId: int("habitId").notNull(),
    date: varchar("date", { length: 10 }).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("habit_checks_habit_date").on(table.habitId, table.date)],
);

export type HabitCheck = typeof habitChecks.$inferSelect;
