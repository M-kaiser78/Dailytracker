import { trpc } from "@/lib/trpc";

export function useTrackerDay(date: string) {
  return trpc.tracker.day.useQuery({ date }, { staleTime: 15_000 });
}

export function useToggleHabit(date: string) {
  const utils = trpc.useUtils();
  return trpc.tracker.toggleHabit.useMutation({
    onMutate: async ({ habitId }) => {
      const key = { date };
      await utils.tracker.day.cancel(key);
      const previous = utils.tracker.day.getData(key);
      utils.tracker.day.setData(key, (data) =>
        data
          ? {
              ...data,
              habits: data.habits.map((h) => (h.id === habitId ? { ...h, done: !h.done } : h)),
            }
          : data,
      );
      return { previous, key };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) utils.tracker.day.setData(ctx.key, ctx.previous);
    },
    onSettled: () => {
      utils.tracker.day.invalidate();
      utils.tracker.range.invalidate();
      utils.tracker.stats.invalidate();
    },
  });
}

export function useSetWater(date: string) {
  const utils = trpc.useUtils();
  return trpc.tracker.setWater.useMutation({
    onMutate: async ({ water }) => {
      const key = { date };
      await utils.tracker.day.cancel(key);
      const previous = utils.tracker.day.getData(key);
      utils.tracker.day.setData(key, (data) => (data ? { ...data, log: { ...data.log, water } } : data));
      return { previous, key };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) utils.tracker.day.setData(ctx.key, ctx.previous);
    },
    onSuccess: () => {
      utils.tracker.range.invalidate();
      utils.tracker.stats.invalidate();
    },
    onSettled: () => {
      utils.tracker.day.invalidate();
    },
  });
}

export function useSetMood(date: string) {
  const utils = trpc.useUtils();
  return trpc.tracker.setMood.useMutation({
    onMutate: async ({ mood, moodLabel }) => {
      const key = { date };
      await utils.tracker.day.cancel(key);
      const previous = utils.tracker.day.getData(key);
      utils.tracker.day.setData(key, (data) =>
        data
          ? {
              ...data,
              log: {
                ...data.log,
                mood,
                moodLabel: mood === null ? null : (moodLabel ?? data.log.moodLabel ?? null),
              },
            }
          : data,
      );
      return { previous, key };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) utils.tracker.day.setData(ctx.key, ctx.previous);
    },
    onSettled: () => {
      utils.tracker.day.invalidate();
      utils.tracker.range.invalidate();
      utils.tracker.stats.invalidate();
    },
  });
}

export function useSetNote(date: string) {
  const utils = trpc.useUtils();
  return trpc.tracker.setNote.useMutation({
    onMutate: async ({ note }) => {
      const key = { date };
      await utils.tracker.day.cancel(key);
      const previous = utils.tracker.day.getData(key);
      utils.tracker.day.setData(key, (data) => (data ? { ...data, log: { ...data.log, note } } : data));
      return { previous, key };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) utils.tracker.day.setData(ctx.key, ctx.previous);
    },
    onSettled: () => {
      utils.tracker.day.invalidate();
      utils.tracker.range.invalidate();
    },
  });
}

export function useSetDayReminder(date: string) {
  const utils = trpc.useUtils();
  return trpc.tracker.setDayReminder.useMutation({
    onMutate: async ({ reminderTime }) => {
      const key = { date };
      await utils.tracker.day.cancel(key);
      const previous = utils.tracker.day.getData(key);
      utils.tracker.day.setData(key, (data) => data ? { ...data, log: { ...data.log, reminderTime } } : data);
      return { previous, key };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) utils.tracker.day.setData(context.key, context.previous);
    },
    onSettled: () => utils.tracker.day.invalidate(),
  });
}

export function useAddHabit() {
  const utils = trpc.useUtils();
  return trpc.tracker.addHabit.useMutation({
    onSettled: () => {
      utils.tracker.day.invalidate();
      utils.tracker.range.invalidate();
      utils.tracker.stats.invalidate();
    },
  });
}

export function useRenameHabit() {
  const utils = trpc.useUtils();
  return trpc.tracker.renameHabit.useMutation({
    onSettled: () => {
      utils.tracker.day.invalidate();
      utils.tracker.range.invalidate();
      utils.tracker.stats.invalidate();
    },
  });
}

export function useRemoveHabit() {
  const utils = trpc.useUtils();
  return trpc.tracker.removeHabit.useMutation({
    onSettled: () => {
      utils.tracker.day.invalidate();
      utils.tracker.range.invalidate();
      utils.tracker.stats.invalidate();
    },
  });
}
