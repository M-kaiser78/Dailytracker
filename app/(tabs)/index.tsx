import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useEffect, useState } from "react";

import { useSelectedDate } from "@/context/selected-date";
import { ScreenContainer } from "@/components/screen-container";
import { AddHabitRow, HabitRow } from "@/components/ledger/habit-list";
import { MoodPicker } from "@/components/ledger/mood-picker";
import { NotesEditor } from "@/components/ledger/notes-editor";
import { HDivider, LedgerCard, SectionLabel } from "@/components/ledger/primitives";
import { ProgressRing } from "@/components/ledger/progress-ring";
import { WaterTracker } from "@/components/ledger/water-tracker";
import { WeekStrip } from "@/components/ledger/week-strip";
import { CalendarPicker } from "@/components/ledger/calendar-picker";
import { DateReminder } from "@/components/ledger/date-reminder";
import {
  useAddHabit,
  useSetMood,
  useSetNote,
  useSetDayReminder,
  useSetWater,
  useToggleHabit,
  useTrackerDay,
} from "@/hooks/use-tracker";
import { successHaptic } from "@/lib/haptics";
import { usePalette } from "@/lib/palette";
import { trpc } from "@/lib/trpc";
import { formatLong, weekDays } from "@/shared/date";
import { completionRate } from "@/shared/tracker";

export default function TodayScreen() {
  const p = usePalette();
  const { date, today, setDate, goToToday } = useSelectedDate();
  const day = useTrackerDay(date);
  const toggle = useToggleHabit(date);
  const setMood = useSetMood(date);
  const setWater = useSetWater(date);
  const setNote = useSetNote(date);
  const setDayReminder = useSetDayReminder(date);
  const addHabit = useAddHabit();
  const [calendarOpen, setCalendarOpen] = useState(false);

  const week = weekDays(date);
  const range = trpc.tracker.range.useQuery({ from: week[0], to: week[6] });
  const weekSummary = new Map(range.data?.map((d) => [d.date, { done: d.done, total: d.total }]));

  const data = day.data;
  useEffect(() => {
    if (!data || date !== today || Platform.OS !== "android") return;
    void import("@/widgets/daytrack-widget").then(({ default: widget }) => {
      widget.updateSnapshot({ done: data.habits.filter((habit) => habit.done).length, total: data.habits.length, water: data.log.water, date: "Today" });
    });
  }, [data, date, today]);
  const habits = data?.habits ?? [];
  const doneCount = habits.filter((h) => h.done).length;
  const total = habits.length;
  const progress = completionRate(doneCount, total);
  const isToday = date === today;
  const remaining = total - doneCount;

  const onToggle = (habitId: number, wasDone: boolean) => {
    if (!wasDone && remaining === 1) successHaptic();
    toggle.mutate({ habitId, date });
  };

  return (
    <ScreenContainer>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={day.isRefetching}
            onRefresh={() => {
              day.refetch();
              range.refetch();
            }}
            tintColor={p.primary}
          />
        }
      >
        <View style={styles.masthead}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={styles.titleRow}>
              <Text style={[styles.dayName, { color: p.foreground, fontFamily: p.display.regular }]}>
                {isToday ? "Today" : formatLong(date).split(", ")[0]}
              </Text>
              {!isToday ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Back to today"
                  onPress={goToToday}
                  style={({ pressed }) => [styles.todayPill, { borderColor: p.primary, backgroundColor: p.glassAccent, opacity: pressed ? 0.75 : 1 }]}
                >
                  <Text style={{ color: p.primary, fontSize: 12, fontWeight: "600" }}>Today</Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={[styles.dateLine, { color: p.muted }]}>{formatLong(date)}</Text>
          </View>
          <ProgressRing size={82} stroke={7} progress={progress} label={`${Math.round(progress * 100)}%`} />
        </View>

        <LedgerCard style={styles.weekCard}>
          <WeekStrip date={date} today={today} summaries={weekSummary} onSelect={setDate} onOpenCalendar={() => setCalendarOpen(true)} />
        </LedgerCard>

        <View style={{ height: 22 }} />
        <SectionLabel
          label="Checklist"
          trailing={
            <Text style={{ color: p.muted, fontSize: 12 }}>
              {total === 0 ? "" : remaining === 0 ? "All done" : `${remaining} left`}
            </Text>
          }
        />
        {day.isLoading ? (
          <ActivityIndicator style={{ marginVertical: 32 }} color={p.primary} />
        ) : day.error ? (
          <LedgerCard>
            <Text style={{ color: p.error }}>Couldn’t load this day.</Text>
            <Pressable onPress={() => day.refetch()} style={{ marginTop: 8 }}>
              <Text style={{ color: p.primary, fontWeight: "600" }}>Try again</Text>
            </Pressable>
          </LedgerCard>
        ) : (
          <LedgerCard>
            <View>
              {habits.map((habit, index) => (
                <View key={habit.id}>
                  {index > 0 ? <HDivider /> : null}
                  <HabitRow
                    habit={habit}
                    busy={toggle.isPending && toggle.variables?.habitId === habit.id}
                    onToggle={() => onToggle(habit.id, habit.done)}
                  />
                </View>
              ))}
              {habits.length === 0 ? <Text style={{ color: p.muted, fontSize: 14, paddingVertical: 10 }}>Nothing scheduled for this day.</Text> : null}
              {habits.length > 0 ? <HDivider /> : null}
              <AddHabitRow onAdd={(name) => addHabit.mutateAsync({ name })} pending={addHabit.isPending} />
              {habits.length > 0 && remaining === 0 && isToday ? (
                <Text style={[styles.marginNote, { color: p.muted, fontFamily: p.display.italic }]}>
                  Every line checked. A clean page.
                </Text>
              ) : null}
            </View>
          </LedgerCard>
        )}

        <View style={{ height: 30 }} />
        <SectionLabel label="Mood" />
        {data ? (
          <LedgerCard marginRule>
            <View style={{ paddingLeft: 12 }}>
              <MoodPicker
                mood={data.log.mood}
                moodLabel={data.log.moodLabel}
                onChangeMood={(mood) => setMood.mutate({ date, mood, moodLabel: data.log.moodLabel })}
                onChangeLabel={(moodLabel) => setMood.mutate({ date, mood: data.log.mood, moodLabel })}
              />
            </View>
          </LedgerCard>
        ) : null}

        <View style={{ height: 30 }} />
        <SectionLabel label="Water" trailing={data ? <Pressable accessibilityRole="button" accessibilityLabel="Add one glass of water" disabled={data.log.water >= 30} onPress={() => setWater.mutate({ date, water: data.log.water + 1 })}><Text style={{ color: p.primary, fontSize: 13, fontWeight: "600" }}>+ 1 glass</Text></Pressable> : null} />
        {data ? (
          <LedgerCard marginRule>
            <View style={{ paddingLeft: 12 }}>
              <WaterTracker
                water={data.log.water}
                goal={data.waterGoal}
                onChange={(water) => setWater.mutate({ date, water })}
              />
            </View>
          </LedgerCard>
        ) : null}

        <View style={{ height: 30 }} />
        <SectionLabel label="Reminder" />
        {data ? <DateReminder date={date} value={data.log.reminderTime} saving={setDayReminder.isPending} onSave={async (reminderTime) => { await setDayReminder.mutateAsync({ date, reminderTime }); }} /> : null}

        <View style={{ height: 30 }} />
        <SectionLabel label="Notes" />
        {data ? (
          <NotesEditor value={data.log.note ?? ""} saving={setNote.isPending} onSave={(note) => setNote.mutate({ date, note })} />
        ) : null}
      </ScrollView>
      <CalendarPicker key={`${calendarOpen ? "open" : "closed"}-${date}`} visible={calendarOpen} date={date} today={today} onSelect={setDate} onClose={() => setCalendarOpen(false)} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 132,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  masthead: { flexDirection: "row", alignItems: "center", marginTop: 8, marginBottom: 20, gap: 12 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  todayPill: { borderWidth: StyleSheet.hairlineWidth * 2, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5 },
  weekCard: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 22 },
  dayName: { fontSize: 40, lineHeight: 46, letterSpacing: -0.8 },
  dateLine: { fontSize: 15, marginTop: 2 },
  marginNote: { fontSize: 15, marginTop: 4, marginLeft: 40 },
});
