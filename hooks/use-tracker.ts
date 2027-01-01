import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getExchangeRates } from "@/lib/exchange-rates";
import type { ExchangeRates } from "@/shared/currency";
import {
  addHabit,
  addMoneyTransaction,
  deleteMoneyTransaction,
  getMoneyTransactions,
  getMoneyCurrency,
  getPreferences,
  getTrackerDay,
  getTrackerRange,
  getTrackerStats,
  setDayLog,
  setMoneyCurrency,
  setPreferences,
  toggleHabit,
  updateHabit,
  updateMoneyTransaction,
  type MoneyTransaction,
} from "@/lib/local-tracker";

function useInvalidateTracker() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ["tracker"] });
}

export function useTrackerDay(date: string) {
  return useQuery({ queryKey: ["tracker", "day", date], queryFn: () => getTrackerDay(date), staleTime: 15_000 });
}

export function useTrackerRange(from: string, to: string) {
  return useQuery({ queryKey: ["tracker", "range", from, to], queryFn: () => getTrackerRange(from, to) });
}

export function useTrackerStats(days: 7 | 30 | 90) {
  return useQuery({ queryKey: ["tracker", "stats", days], queryFn: () => getTrackerStats(days) });
}

export function useTrackerPreferences() {
  return useQuery({ queryKey: ["tracker", "preferences"], queryFn: getPreferences });
}

export function useMoneyTransactions() {
  return useQuery({ queryKey: ["tracker", "money"], queryFn: getMoneyTransactions });
}

export function useMoneyCurrency() {
  return useQuery({ queryKey: ["tracker", "money-currency"], queryFn: getMoneyCurrency });
}

export function useExchangeRates() {
  return useQuery({ queryKey: ["tracker", "exchange-rates"], queryFn: getExchangeRates, staleTime: 60 * 60 * 1000 });
}

export function useSetMoneyCurrency() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ currency, rates }: { currency: string; rates?: ExchangeRates }) => setMoneyCurrency(currency, rates),
    onSuccess: async (currency) => {
      queryClient.setQueryData(["tracker", "money-currency"], currency);
      await queryClient.invalidateQueries({ queryKey: ["tracker", "money"] });
    },
  });
}

export function useAddMoneyTransaction() {
  const invalidate = useInvalidateTracker();
  return useMutation({
    mutationFn: (input: Omit<MoneyTransaction, "id">) => addMoneyTransaction(input),
    onSuccess: invalidate,
  });
}

export function useUpdateMoneyTransaction() {
  const invalidate = useInvalidateTracker();
  return useMutation({
    mutationFn: ({ id, transaction }: { id: number; transaction: Omit<MoneyTransaction, "id"> }) =>
      updateMoneyTransaction(id, transaction),
    onSuccess: invalidate,
  });
}

export function useDeleteMoneyTransaction() {
  const invalidate = useInvalidateTracker();
  return useMutation({
    mutationFn: (id: number) => deleteMoneyTransaction(id),
    onSuccess: invalidate,
  });
}

export function useToggleHabit() {
  const invalidate = useInvalidateTracker();
  return useMutation({
    mutationFn: ({ habitId, date }: { habitId: number; date: string }) => toggleHabit(habitId, date),
    onSuccess: invalidate,
  });
}

export function useSetWater() {
  const invalidate = useInvalidateTracker();
  return useMutation({
    mutationFn: ({ date, water }: { date: string; water: number }) => setDayLog(date, { water }),
    onSuccess: invalidate,
  });
}

export function useSetMood() {
  const invalidate = useInvalidateTracker();
  return useMutation({
    mutationFn: ({ date, mood, moodLabel }: { date: string; mood: number | null; moodLabel?: string | null }) =>
      setDayLog(date, { mood, moodLabel: mood === null ? null : moodLabel ?? null }),
    onSuccess: invalidate,
  });
}

export function useSetNote() {
  const invalidate = useInvalidateTracker();
  return useMutation({
    mutationFn: ({ date, note }: { date: string; note: string | null }) => setDayLog(date, { note }),
    onSuccess: invalidate,
  });
}

export function useSetDayReminders() {
  const invalidate = useInvalidateTracker();
  return useMutation({
    mutationFn: ({ date, reminderTimes }: { date: string; reminderTimes: string[] }) =>
      setDayLog(date, { reminderTimes: [...new Set(reminderTimes)].sort() }),
    onSuccess: invalidate,
  });
}

export function useAddHabit() {
  const invalidate = useInvalidateTracker();
  return useMutation({ mutationFn: ({ name }: { name: string }) => addHabit(name), onSuccess: invalidate });
}

export function useRenameHabit() {
  const invalidate = useInvalidateTracker();
  return useMutation({
    mutationFn: ({ habitId, name }: { habitId: number; name: string }) => updateHabit(habitId, { name }),
    onSuccess: invalidate,
  });
}

export function useRemoveHabit() {
  const invalidate = useInvalidateTracker();
  return useMutation({
    mutationFn: ({ habitId }: { habitId: number }) => updateHabit(habitId, { archived: true }),
    onSuccess: invalidate,
  });
}

export function useSetHabitSchedule() {
  const invalidate = useInvalidateTracker();
  return useMutation({
    mutationFn: ({ habitId, weekdays }: { habitId: number; weekdays: number[] }) =>
      updateHabit(habitId, { weekdays: [...new Set(weekdays)].sort() }),
    onSuccess: invalidate,
  });
}

export function useSetPreferences() {
  const invalidate = useInvalidateTracker();
  return useMutation({
    mutationFn: setPreferences,
    onSuccess: invalidate,
  });
}
