import AsyncStorage from "@react-native-async-storage/async-storage";

import { addDays, isValidDateKey, parseDateKey, rangeKeys, todayKey } from "../shared/date";
import { convertMinorUnits, type ExchangeRates } from "../shared/currency";
import {
  DEFAULT_HABITS,
  WATER_GOAL,
  computeScheduledStreak,
  type DaySummary,
} from "../shared/tracker";

const STORAGE_KEY = "daytrack-local-data-v1";

type LocalHabit = {
  id: number;
  name: string;
  weekdays: number[];
  sortOrder: number;
  archived: boolean;
  createdAt: string;
};

type LocalLog = {
  mood: number | null;
  moodLabel: string | null;
  water: number;
  note: string | null;
  reminderTimes: string[];
};

export type MoneyTransaction = {
  id: number;
  description: string;
  amountCents: number;
  currency: string;
  type: "income" | "expense";
  date: string;
};

type LocalState = {
  version: 1;
  nextHabitId: number;
  nextMoneyTransactionId: number;
  habits: LocalHabit[];
  checks: Record<string, number[]>;
  logs: Record<string, LocalLog>;
  transactions: MoneyTransaction[];
  moneyCurrency: string;
  preferences: { enabled: boolean; time: string; weekdays: number[] };
};

const allWeekdays = [0, 1, 2, 3, 4, 5, 6];
const emptyLog = (): LocalLog => ({ mood: null, moodLabel: null, water: 0, note: null, reminderTimes: [] });
const createInitialState = (): LocalState => ({
  version: 1,
  nextHabitId: DEFAULT_HABITS.length + 1,
  nextMoneyTransactionId: 1,
  habits: DEFAULT_HABITS.map((name, index) => ({
    id: index + 1,
    name,
    weekdays: allWeekdays,
    sortOrder: index,
    archived: false,
    createdAt: new Date().toISOString(),
  })),
  checks: {},
  logs: {},
  transactions: [],
  moneyCurrency: "MYR",
  preferences: { enabled: false, time: "20:00", weekdays: allWeekdays },
});

let cachedState: LocalState | undefined;
let loadingState: Promise<LocalState> | undefined;
let writeQueue: Promise<void> = Promise.resolve();

async function loadState(): Promise<LocalState> {
  if (cachedState) return cachedState;
  if (!loadingState) {
    loadingState = (async () => {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      if (!saved) {
        const initial = createInitialState();
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
        cachedState = initial;
        return initial;
      }
      const parsed = JSON.parse(saved) as Partial<LocalState>;
      if (parsed.version !== 1 || !Array.isArray(parsed.habits) || !parsed.checks || !parsed.logs) {
        throw new Error("The saved Daytrack data is not in a supported format.");
      }
      if (parsed.transactions !== undefined && !Array.isArray(parsed.transactions)) {
        throw new Error("The saved Daytrack data is not in a supported format.");
      }
      const transactions = (parsed.transactions ?? []).map((transaction) => ({
        ...transaction,
        currency: transaction.currency ?? "MYR",
      }));
      const storedNextId = parsed.nextMoneyTransactionId;
      const nextMoneyTransactionId =
        typeof storedNextId === "number" && Number.isSafeInteger(storedNextId) && storedNextId > 0
          ? storedNextId
          : transactions.reduce((max, transaction) => Math.max(max, transaction.id), 0) + 1;
      const state: LocalState = {
        ...parsed as LocalState,
        transactions,
        moneyCurrency: parsed.moneyCurrency ?? "MYR",
        nextMoneyTransactionId,
      };
      cachedState = state;
      return state;
    })().finally(() => {
      loadingState = undefined;
    });
  }
  return loadingState;
}

function updateState<T>(update: (state: LocalState) => { state: LocalState; result: T }): Promise<T> {
  const operation = writeQueue.then(async () => {
    const current = await loadState();
    const { state, result } = update(current);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    cachedState = state;
    return result;
  });
  writeQueue = operation.then(() => undefined, () => undefined);
  return operation;
}

function dateChecks(state: LocalState, date: string): Set<number> {
  return new Set(state.checks[date] ?? []);
}

function habitStreak(state: LocalState, habit: LocalHabit, today: string) {
  const dates = Object.entries(state.checks)
    .filter(([, ids]) => ids.includes(habit.id))
    .map(([date]) => date);
  return computeScheduledStreak(dates, today, habit.weekdays);
}

export async function getTrackerDay(date: string) {
  const state = await loadState();
  const weekday = parseDateKey(date).getDay();
  const doneIds = dateChecks(state, date);
  const active = state.habits.filter((habit) => !habit.archived);
  const visible = [
    ...active.filter((habit) => habit.weekdays.includes(weekday)),
    ...state.habits.filter((habit) => habit.archived && doneIds.has(habit.id) && habit.weekdays.includes(weekday)),
  ].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  const log = state.logs[date] ?? emptyLog();

  return {
    habits: visible.map((habit) => ({
      id: habit.id,
      name: habit.name,
      archived: habit.archived,
      weekdays: habit.weekdays,
      scheduled: habit.weekdays.includes(weekday),
      done: doneIds.has(habit.id),
      streak: habitStreak(state, habit, todayKey()),
    })),
    log,
    waterGoal: WATER_GOAL,
  };
}

export async function getTrackerRange(from: string, to: string): Promise<DaySummary[]> {
  if (to < from) throw new Error("Range end before start.");
  const state = await loadState();
  return rangeKeys(from, to).map((date) => {
    const weekday = parseDateKey(date).getDay();
    const active = state.habits.filter((habit) => !habit.archived && habit.weekdays.includes(weekday));
    const checked = dateChecks(state, date);
    const log = state.logs[date] ?? emptyLog();
    return {
      date,
      done: active.filter((habit) => checked.has(habit.id)).length,
      total: active.length,
      mood: log.mood,
      moodLabel: log.moodLabel,
      water: log.water,
      note: log.note,
    };
  });
}

export async function getTrackerStats(days: 7 | 30 | 90) {
  const today = todayKey();
  const state = await loadState();
  const active = state.habits.filter((habit) => !habit.archived);
  return {
    days: await getTrackerRange(addDays(today, 1 - days), today),
    habitStreaks: active.map((habit) => ({
      id: habit.id,
      name: habit.name,
      streak: habitStreak(state, habit, today),
    })),
  };
}

export async function getPreferences() {
  return (await loadState()).preferences;
}

export async function getMoneyTransactions(): Promise<MoneyTransaction[]> {
  const state = await loadState();
  return [...state.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

export async function getMoneyCurrency(): Promise<string> {
  return (await loadState()).moneyCurrency;
}

export function setMoneyCurrency(currency: string, rates?: ExchangeRates) {
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error("Choose a valid currency.");
  return updateState((state) => ({
    state: {
      ...state,
      moneyCurrency: currency,
      transactions: state.transactions.map((transaction) => {
        const amountCents = convertMinorUnits(transaction.amountCents, transaction.currency, currency, rates);
        if (amountCents === null) {
          throw new Error(`Exchange rates are unavailable for ${transaction.currency}. No transactions were changed.`);
        }
        return { ...transaction, amountCents, currency };
      }),
    },
    result: currency,
  }));
}

function validateMoneyInput(input: Omit<MoneyTransaction, "id">): Omit<MoneyTransaction, "id"> {
  const description = input.description.trim();
  if (!description || description.length > 100) {
    throw new Error("Give this transaction a description (up to 100 characters).");
  }
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) {
    throw new Error("Enter an amount greater than zero.");
  }
  if (!/^[A-Z]{3}$/.test(input.currency)) throw new Error("Choose a valid currency.");
  if (input.type !== "income" && input.type !== "expense") {
    throw new Error("Choose income or expense.");
  }
  if (!isValidDateKey(input.date)) {
    throw new Error("Choose a valid transaction date.");
  }
  return { ...input, description };
}

export function addMoneyTransaction(input: Omit<MoneyTransaction, "id">) {
  const validated = validateMoneyInput(input);
  return updateState((state) => {
    const transaction: MoneyTransaction = { ...validated, id: state.nextMoneyTransactionId };
    return {
      state: {
        ...state,
        nextMoneyTransactionId: state.nextMoneyTransactionId + 1,
        transactions: [...state.transactions, transaction],
      },
      result: transaction,
    };
  });
}

export function updateMoneyTransaction(id: number, input: Omit<MoneyTransaction, "id">) {
  const validated = validateMoneyInput(input);
  return updateState((state) => {
    if (!state.transactions.some((transaction) => transaction.id === id)) {
      throw new Error("Transaction not found.");
    }
    const updated: MoneyTransaction = { ...validated, id };
    return {
      state: {
        ...state,
        transactions: state.transactions.map((transaction) => (transaction.id === id ? updated : transaction)),
      },
      result: updated,
    };
  });
}

export function deleteMoneyTransaction(id: number) {
  return updateState((state) => {
    if (!state.transactions.some((transaction) => transaction.id === id)) {
      throw new Error("Transaction not found.");
    }
    return {
      state: {
        ...state,
        transactions: state.transactions.filter((transaction) => transaction.id !== id),
      },
      result: id,
    };
  });
}

export function toggleHabit(habitId: number, date: string) {
  return updateState((state) => {
    const habit = state.habits.find((item) => item.id === habitId);
    if (!habit) throw new Error("Habit not found.");
    if (!habit.weekdays.includes(parseDateKey(date).getDay())) {
      throw new Error("This habit is not scheduled for that day.");
    }
    const checks = dateChecks(state, date);
    if (checks.has(habitId)) checks.delete(habitId);
    else checks.add(habitId);
    return {
      state: { ...state, checks: { ...state.checks, [date]: [...checks] } },
      result: { done: checks.has(habitId) },
    };
  });
}

export function setDayLog(date: string, patch: Partial<LocalLog>) {
  return updateState((state) => ({
    state: { ...state, logs: { ...state.logs, [date]: { ...(state.logs[date] ?? emptyLog()), ...patch } } },
    result: { ok: true as const },
  }));
}

export function addHabit(name: string) {
  const cleanName = name.trim();
  if (!cleanName || cleanName.length > 120) throw new Error("Give it a name (up to 120 characters).");
  return updateState((state) => {
    const habit: LocalHabit = {
      id: state.nextHabitId,
      name: cleanName,
      weekdays: allWeekdays,
      sortOrder: state.habits.reduce((max, item) => Math.max(max, item.sortOrder), -1) + 1,
      archived: false,
      createdAt: new Date().toISOString(),
    };
    return { state: { ...state, nextHabitId: state.nextHabitId + 1, habits: [...state.habits, habit] }, result: { ok: true as const } };
  });
}

export function updateHabit(habitId: number, patch: Partial<Pick<LocalHabit, "name" | "weekdays" | "archived">>) {
  return updateState((state) => {
    if (!state.habits.some((habit) => habit.id === habitId)) throw new Error("Habit not found.");
    return {
      state: { ...state, habits: state.habits.map((habit) => (habit.id === habitId ? { ...habit, ...patch } : habit)) },
      result: { ok: true as const },
    };
  });
}

export function setPreferences(preferences: LocalState["preferences"]) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(preferences.time) || !preferences.weekdays.length) {
    throw new Error("Choose a valid time and at least one reminder day.");
  }
  return updateState((state) => ({
    state: { ...state, preferences: { ...preferences, weekdays: [...new Set(preferences.weekdays)].sort() } },
    result: { ok: true as const },
  }));
}
