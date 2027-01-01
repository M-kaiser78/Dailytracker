import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = vi.hoisted(() => new Map<string, string>());

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (key: string) => storage.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      storage.set(key, value);
    },
  },
}));

describe("local tracker storage", () => {
  beforeEach(() => {
    storage.clear();
    vi.resetModules();
  });

  it("persists tracker logs and recurring reminder preferences locally", async () => {
    const tracker = await import("../lib/local-tracker");

    const initialDay = await tracker.getTrackerDay("2026-12-30");
    expect(initialDay.habits).toHaveLength(4);
    expect(initialDay.log.water).toBe(0);

    await Promise.all([
      tracker.toggleHabit(1, "2026-12-30"),
      tracker.setDayLog("2026-12-30", {
        mood: 4,
        moodLabel: "Good",
        water: 2,
        note: "A good day",
        reminderTimes: ["08:30", "17:00"],
      }),
      tracker.setPreferences({ enabled: true, time: "19:30", weekdays: [1, 3, 5] }),
    ]);

    vi.resetModules();
    const reloaded = await import("../lib/local-tracker");
    const day = await reloaded.getTrackerDay("2026-12-30");
    expect(day.habits.find((habit) => habit.id === 1)?.done).toBe(true);
    expect(day.log).toMatchObject({
      mood: 4,
      moodLabel: "Good",
      water: 2,
      note: "A good day",
      reminderTimes: ["08:30", "17:00"],
    });
    expect(await reloaded.getPreferences()).toEqual({ enabled: true, time: "19:30", weekdays: [1, 3, 5] });
  });

  it("rejects completion on a day outside a habit schedule", async () => {
    const tracker = await import("../lib/local-tracker");
    await tracker.updateHabit(1, { weekdays: [1] });

    await expect(tracker.toggleHabit(1, "2026-12-27")).rejects.toThrow("not scheduled");
  });

  it("persists income and expense transactions in date order", async () => {
    const tracker = await import("../lib/local-tracker");
    await tracker.addMoneyTransaction({
      description: "Groceries",
      amountCents: 4599,
      currency: "MYR",
      type: "expense",
      date: "2026-12-30",
    });
    await tracker.addMoneyTransaction({
      description: "Pay",
      amountCents: 250000,
      currency: "MYR",
      type: "income",
      date: "2026-12-31",
    });

    vi.resetModules();
    const reloaded = await import("../lib/local-tracker");
    expect(await reloaded.getMoneyTransactions()).toEqual([
      { id: 2, description: "Pay", amountCents: 250000, currency: "MYR", type: "income", date: "2026-12-31" },
      { id: 1, description: "Groceries", amountCents: 4599, currency: "MYR", type: "expense", date: "2026-12-30" },
    ]);
  });

  it("updates an existing transaction including its historical date", async () => {
    const tracker = await import("../lib/local-tracker");
    const original = await tracker.addMoneyTransaction({
      description: "Groceries",
      amountCents: 4599,
      currency: "MYR",
      type: "expense",
      date: "2026-12-30",
    });

    await expect(tracker.updateMoneyTransaction(original.id, {
      description: "Refunded groceries",
      amountCents: 4599,
      currency: "MYR",
      type: "income",
      date: "2026-11-15",
    })).resolves.toEqual({
      id: original.id,
      description: "Refunded groceries",
      currency: "MYR",
      amountCents: 4599,
      type: "income",
      date: "2026-11-15",
    });
    expect(await tracker.getMoneyTransactions()).toMatchObject([
      { id: original.id, description: "Refunded groceries", date: "2026-11-15", type: "income" },
    ]);
  });

  it("defaults older transactions to MYR and persists the selected currency", async () => {
    const tracker = await import("../lib/local-tracker");
    await tracker.addMoneyTransaction({
      description: "Coffee",
      amountCents: 525,
      currency: "MYR",
      type: "expense",
      date: "2026-12-31",
    });
    await tracker.addMoneyTransaction({
      description: "Lunch",
      amountCents: 1000,
      currency: "MYR",
      type: "expense",
      date: "2026-12-31",
    });
    const stored = JSON.parse(storage.get("daytrack-local-data-v1")!) as Record<string, unknown>;
    const transactions = stored.transactions as Array<Record<string, unknown>>;
    transactions.forEach((transaction) => delete transaction.currency);
    delete stored.moneyCurrency;
    storage.set("daytrack-local-data-v1", JSON.stringify(stored));

    vi.resetModules();
    const reloaded = await import("../lib/local-tracker");
    expect(await reloaded.getMoneyTransactions()).toMatchObject([
      { description: "Lunch", currency: "MYR" },
      { description: "Coffee", currency: "MYR" },
    ]);
    expect(await reloaded.getMoneyCurrency()).toBe("MYR");
    await reloaded.setMoneyCurrency("JPY", {
      baseCode: "USD",
      updatedAt: "2026-12-31",
      rates: { USD: 1, MYR: 4, JPY: 150 },
      stale: false,
    });

    vi.resetModules();
    const afterReload = await import("../lib/local-tracker");
    expect(await afterReload.getMoneyCurrency()).toBe("JPY");
    expect(await afterReload.getMoneyTransactions()).toEqual([
      { id: 2, description: "Lunch", amountCents: 375, currency: "JPY", type: "expense", date: "2026-12-31" },
      { id: 1, description: "Coffee", amountCents: 197, currency: "JPY", type: "expense", date: "2026-12-31" },
    ]);
  });

  it("does not partially convert transactions if a required rate is missing", async () => {
    const tracker = await import("../lib/local-tracker");
    await tracker.addMoneyTransaction({
      description: "Coffee",
      amountCents: 525,
      currency: "MYR",
      type: "expense",
      date: "2026-12-31",
    });
    await tracker.addMoneyTransaction({
      description: "Other",
      amountCents: 200,
      currency: "XYZ",
      type: "expense",
      date: "2026-12-31",
    });

    await expect(tracker.setMoneyCurrency("JPY", {
      baseCode: "USD",
      updatedAt: "2026-12-31",
      rates: { USD: 1, MYR: 4, JPY: 150 },
      stale: false,
    })).rejects.toThrow("No transactions were changed");
    expect(await tracker.getMoneyCurrency()).toBe("MYR");
    expect(await tracker.getMoneyTransactions()).toMatchObject([
      { description: "Other", currency: "XYZ", amountCents: 200 },
      { description: "Coffee", currency: "MYR", amountCents: 525 },
    ]);
  });

  it("allows an empty ledger to change display currency without exchange rates", async () => {
    const tracker = await import("../lib/local-tracker");
    await expect(tracker.setMoneyCurrency("JPY")).resolves.toBe("JPY");
    expect(await tracker.getMoneyCurrency()).toBe("JPY");
  });

  it("migrates existing local tracker data without losing it", async () => {
    const tracker = await import("../lib/local-tracker");
    await tracker.getTrackerDay("2026-12-30");
    const stored = JSON.parse(storage.get("daytrack-local-data-v1")!) as Record<string, unknown>;
    delete stored.transactions;
    delete stored.nextMoneyTransactionId;
    storage.set("daytrack-local-data-v1", JSON.stringify(stored));

    vi.resetModules();
    const reloaded = await import("../lib/local-tracker");
    expect(await reloaded.getMoneyTransactions()).toEqual([]);
    await expect(reloaded.addMoneyTransaction({
      description: "Coffee",
      amountCents: 525,
      currency: "MYR",
      type: "expense",
      date: "2026-12-31",
    })).resolves.toMatchObject({ id: 1 });
    expect((await reloaded.getTrackerDay("2026-12-30")).habits).toHaveLength(4);
  });

  it("rejects invalid money amounts and dates", async () => {
    const tracker = await import("../lib/local-tracker");

    expect(() => tracker.addMoneyTransaction({
      description: "Coffee",
      amountCents: 0,
      currency: "MYR",
      type: "expense",
      date: "2026-12-31",
    })).toThrow("amount greater than zero");
    expect(() => tracker.addMoneyTransaction({
      description: "Coffee",
      amountCents: 525,
      currency: "MYR",
      type: "expense",
      date: "2026-02-30",
    })).toThrow("valid transaction date");
  });
});
