import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import * as Notifications from "expo-notifications";
import { useRef, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { LoadingSkeleton } from "@/components/ledger/loading-skeleton";
import { ConfirmationDialog, type ConfirmationIcon, type ConfirmationRequest } from "@/components/ledger/confirmation-dialog";
import { GlassSurface } from "@/components/ledger/glass";
import { AddHabitRow } from "@/components/ledger/habit-list";
import { DaytrackMark, HDivider, LedgerCard, PageHeading, SectionLabel } from "@/components/ledger/primitives";
import { useSelectedDate } from "@/context/selected-date";
import {
  useAddHabit,
  useRemoveHabit,
  useRenameHabit,
  useSetHabitSchedule,
  useSetPreferences,
  useTrackerDay,
  useTrackerPreferences,
} from "@/hooks/use-tracker";
import { useThemeContext } from "@/lib/theme-provider";
import { tapHaptic } from "@/lib/haptics";
import { usePalette } from "@/lib/palette";
import { buildWeeklyReminderTrigger } from "@/shared/reminders";
import { REMINDER_CHANNEL_ID, requestReminderPermissions } from "@/lib/reminder-notifications";

const WEEK = ["S", "M", "T", "W", "T", "F", "S"];

export default function SettingsScreen() {
  const p = usePalette();
  const { today } = useSelectedDate();
  const { colorScheme, setColorScheme } = useThemeContext();
  const day = useTrackerDay(today);
  const addHabit = useAddHabit();
  const renameHabit = useRenameHabit();
  const removeHabit = useRemoveHabit();
  const preferences = useTrackerPreferences();
  const updatePreferences = useSetPreferences();
  const updateSchedule = useSetHabitSchedule();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [confirmation, setConfirmation] = useState<ConfirmationRequest | null>(null);
  const pendingConfirmation = useRef<((confirmed: boolean) => void) | null>(null);
  const [reminderDraft, setReminderDraft] = useState<{ enabled: boolean; time: string; weekdays: number[] } | null>(null);
  const reminderEnabled = reminderDraft?.enabled ?? preferences.data?.enabled ?? false;
  const reminderTime = reminderDraft?.time ?? preferences.data?.time ?? "20:00";
  const reminderDays = reminderDraft?.weekdays ?? preferences.data?.weekdays ?? [0, 1, 2, 3, 4, 5, 6];
  const [savingReminder, setSavingReminder] = useState(false);
  const setReminderEnabled = (enabled: boolean) => setReminderDraft((draft) => ({ enabled, time: draft?.time ?? reminderTime, weekdays: draft?.weekdays ?? reminderDays }));
  const setReminderTime = (time: string) => setReminderDraft((draft) => ({ enabled: draft?.enabled ?? reminderEnabled, time, weekdays: draft?.weekdays ?? reminderDays }));
  const setReminderDays = (weekdays: number[]) => setReminderDraft((draft) => ({ enabled: draft?.enabled ?? reminderEnabled, time: draft?.time ?? reminderTime, weekdays }));

  const confirmAsync = (
    title: string,
    message: string,
    confirmLabel: string,
    icon: ConfirmationIcon = "warning-amber",
  ): Promise<boolean> => {
    if (Platform.OS === "web") {
      return Promise.resolve(
        typeof window !== "undefined" ? window.confirm(`${title}\n\n${message}`) : false,
      );
    }
    return new Promise<boolean>((resolve) => {
      pendingConfirmation.current = resolve;
      setConfirmation({ title, message, confirmLabel, icon });
    });
  };

  const resolveConfirmation = (confirmed: boolean) => {
    const resolve = pendingConfirmation.current;
    pendingConfirmation.current = null;
    setConfirmation(null);
    resolve?.(confirmed);
  };

  const habits = (day.data?.habits ?? []).filter((h) => !h.archived);

  const saveRename = async (habitId: number) => {
    const name = editName.trim();
    setEditingId(null);
    if (name) await renameHabit.mutateAsync({ habitId, name });
  };

  const remove = async (habitId: number, name: string) => {
    const ok = await confirmAsync(
      `Remove "${name}"?`,
      "It disappears from your checklist. Days you already checked it stay in your history.",
      "Remove",
      "delete-outline",
    );
    if (ok) removeHabit.mutate({ habitId });
  };

  if (day.isLoading || preferences.isLoading) {
    return (
      <ScreenContainer>
        <View style={styles.loading}>
          <LoadingSkeleton />
        </View>
      </ScreenContainer>
    );
  }

  const saveReminder = async () => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(reminderTime) || reminderDays.length === 0) {
      Alert.alert("Check your reminder", "Choose a valid 24-hour time and at least one day.");
      return;
    }
    setSavingReminder(true);
    try {
      if (Platform.OS !== "web") {
        if (reminderEnabled) await requestReminderPermissions();
        const scheduled = await Notifications.getAllScheduledNotificationsAsync();
        const weekly = scheduled.filter((request) => {
          const data = request.content.data as { daytrackReminderType?: string } | undefined;
          return data?.daytrackReminderType === "weekly" || request.content.title === "A little reminder";
        });
        await Promise.all(weekly.map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)));
        if (reminderEnabled) {
          const [hour, minute] = reminderTime.split(":").map(Number);
          await Promise.all(reminderDays.map((weekday) => Notifications.scheduleNotificationAsync({
            content: { title: "A little reminder", body: "Take a moment to check in with today.", data: { daytrackReminderType: "weekly" } },
            trigger: buildWeeklyReminderTrigger(
              Platform.OS === "android" ? "android" : "ios",
              weekday,
              hour,
              minute,
              {
                weekly: Notifications.SchedulableTriggerInputTypes.WEEKLY,
                calendar: Notifications.SchedulableTriggerInputTypes.CALENDAR,
              },
              REMINDER_CHANNEL_ID,
            ),
          })));
        }
      }
      await updatePreferences.mutateAsync({ enabled: reminderEnabled, time: reminderTime, weekdays: reminderDays });
      Alert.alert("Saved", Platform.OS === "web" ? "Reminder preferences saved. Device notifications are set up in the Android app." : "Your local reminders are scheduled on this device.");
    } catch (error) {
      Alert.alert("Couldn’t save reminder", error instanceof Error ? error.message : "Try again.");
    } finally {
      setSavingReminder(false);
    }
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <PageHeading title="You" subtitle="Your daily routine and preferences." />

        <View style={{ height: 20 }} />
        <SectionLabel label="Your habits & tasks" />
        <LedgerCard marginRule>
          <View style={{ paddingLeft: 12 }}>
            {habits.map((habit, index) => (
              <View key={habit.id}>
                {index > 0 ? <HDivider inset={8} /> : null}
                {editingId === habit.id ? (
                  <View style={styles.manageRow}>
                    <TextInput
                      value={editName}
                      onChangeText={setEditName}
                      autoFocus
                      maxLength={120}
                      returnKeyType="done"
                      onSubmitEditing={() => saveRename(habit.id)}
                      onBlur={() => saveRename(habit.id)}
                      style={[styles.input, { color: p.foreground, borderColor: p.border }]}
                    />
                    <Pressable accessibilityLabel="Save name" onPress={() => saveRename(habit.id)} hitSlop={8}>
                      <MaterialIcons name="check" size={22} color={p.primary} />
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.manageRow}>
                    <Text style={{ flex: 1, color: p.foreground, fontSize: 16 }} numberOfLines={1}>
                      {habit.name}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Rename ${habit.name}`}
                      hitSlop={8}
                      onPress={() => {
                        tapHaptic();
                        setEditingId(habit.id);
                        setEditName(habit.name);
                      }}
                      style={styles.iconHit}
                    >
                      <MaterialIcons name="edit" size={20} color={p.muted} />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${habit.name}`}
                      hitSlop={8}
                      onPress={() => {
                        tapHaptic();
                        remove(habit.id, habit.name);
                      }}
                      style={styles.iconHit}
                    >
                      <MaterialIcons name="delete-outline" size={20} color={p.muted} />
                    </Pressable>
                  </View>
                )}
                <View style={styles.scheduleRow}>
                  <Text style={{ color: p.muted, fontSize: 12 }}>Schedule</Text>
                  <View style={styles.weekSelector}>
                    {WEEK.map((label, weekday) => {
                      const active = habit.weekdays.includes(weekday);
                      return <Pressable key={weekday} accessibilityRole="checkbox" accessibilityLabel={`${habit.name}, ${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][weekday]}`} accessibilityState={{ checked: active }} onPress={() => {
                        const next = active ? habit.weekdays.filter((day) => day !== weekday) : [...habit.weekdays, weekday].sort();
                        if (next.length) updateSchedule.mutate({ habitId: habit.id, weekdays: next });
                      }} style={[styles.dayDot, { backgroundColor: active ? p.primary : p.glassFill, borderColor: active ? p.primary : p.glassBorder }]}><Text style={{ color: active ? "#FFFFFF" : p.muted, fontSize: 12, fontWeight: "600" }}>{label}</Text></Pressable>;
                    })}
                  </View>
                </View>
              </View>
            ))}
            {habits.length > 0 ? <HDivider inset={8} /> : null}
            <AddHabitRow onAdd={(name) => addHabit.mutateAsync({ name })} pending={addHabit.isPending} />
          </View>
        </LedgerCard>

        <View style={{ height: 32 }} />
        <SectionLabel label="Reminders" />
        <LedgerCard>
          <View style={styles.reminderTop}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: p.foreground, fontSize: 16, fontWeight: "600" }}>Daily check-in</Text>
              <Text style={{ color: p.muted, fontSize: 13, marginTop: 3 }}>
                {reminderEnabled ? "On · tap Save to apply this reminder schedule." : "Off · tap Save to cancel scheduled reminders."}
              </Text>
            </View>
            <Switch
              accessibilityLabel="Daily reminder"
              value={reminderEnabled}
              onValueChange={setReminderEnabled}
              trackColor={{ false: p.border, true: p.primary }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={p.border}
            />
          </View>
          <View style={styles.reminderRow}>
            <Text style={{ color: p.foreground, fontSize: 15 }}>Time</Text>
            <TextInput value={reminderTime} onChangeText={setReminderTime} keyboardType="numbers-and-punctuation" maxLength={5} placeholder="20:00" placeholderTextColor={p.muted} style={[styles.timeInput, { color: p.foreground, borderColor: p.glassBorder, backgroundColor: p.glassFill }]} />
          </View>
          <Text style={{ color: p.muted, fontSize: 12, marginBottom: 8 }}>Repeat</Text>
          <WeekdaySelector values={reminderDays} onChange={setReminderDays} p={p} />
          <Pressable disabled={savingReminder} onPress={saveReminder} style={[styles.saveReminder, { backgroundColor: p.primary, borderColor: p.glassHighlight, opacity: savingReminder ? 0.6 : 1 }]}><Text style={{ color: "#FFFFFF", fontWeight: "600" }}>{savingReminder ? "Saving…" : "Save reminder"}</Text></Pressable>
          {Platform.OS === "web" ? <Text style={{ color: p.muted, fontSize: 12, marginTop: 10 }}>Open the Android app to schedule device notifications.</Text> : null}
        </LedgerCard>

        <View style={{ height: 32 }} />
        <SectionLabel label="Appearance" />
        <GlassSurface style={styles.segment} borderRadius={18} intensity={26}>
          {(["light", "dark"] as const).map((scheme) => {
            const active = colorScheme === scheme;
            return (
              <Pressable
                key={scheme}
                accessibilityRole="button"
                accessibilityLabel={`${scheme} theme`}
                onPress={() => {
                  tapHaptic();
                  setColorScheme(scheme);
                }}
                style={({ pressed }) => [
                  styles.segmentItem,
                  {
                    backgroundColor: active ? p.primary : "transparent",
                    borderColor: active ? p.primary : "transparent",
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <MaterialIcons
                  name={scheme === "light" ? "wb-sunny" : "nightlight-round"}
                  size={16}
                  color={active ? "#FFFFFF" : p.muted}
                />
                <Text style={{ color: active ? "#FFFFFF" : p.foreground, fontSize: 14, fontWeight: "600" }}>
                  {scheme === "light" ? "Light" : "Dark"}
                </Text>
              </Pressable>
            );
          })}
        </GlassSurface>

        <View style={{ height: 32 }} />
        <SectionLabel label="About" />
        <LedgerCard style={styles.about}>
          <DaytrackMark size={26} />
          <Text style={{ color: p.muted, fontSize: 14, lineHeight: 21 }}>
            Daytrack keeps your habits, schedules, mood, water, notes and reminders on this device. Data is not synced to an account or backed up online. Build 3.0.
          </Text>
        </LedgerCard>
      </ScrollView>
      <ConfirmationDialog
        request={confirmation}
        onCancel={() => resolveConfirmation(false)}
        onConfirm={() => resolveConfirmation(true)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  loading: { paddingHorizontal: 20, paddingTop: 16, width: "100%", maxWidth: 560, alignSelf: "center" },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 132, width: "100%", maxWidth: 560, alignSelf: "center" },
  manageRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14 },
  input: { flex: 1, fontSize: 16, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth * 2 },
  iconHit: { padding: 2 },
  segment: { flexDirection: "row", gap: 8, padding: 5 },
  segmentItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  about: { flexDirection: "row", gap: 12, alignItems: "flex-start", padding: 16 },
  scheduleRow: { flexDirection: "column", alignItems: "flex-start", gap: 8, paddingBottom: 12 },
  weekSelector: { flexDirection: "row", gap: 2 },
  dayDot: { width: 36, height: 36, borderWidth: StyleSheet.hairlineWidth, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  reminderTop: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 18 },
  reminderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  timeInput: { minWidth: 74, textAlign: "center", borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, paddingVertical: 7, paddingHorizontal: 10, fontSize: 15 },
  saveReminder: { marginTop: 16, paddingVertical: 12, borderRadius: 16, alignItems: "center", borderWidth: StyleSheet.hairlineWidth },
});

function WeekdaySelector({ values, onChange, p }: { values: number[]; onChange: (days: number[]) => void; p: ReturnType<typeof usePalette> }) {
  return <View style={styles.weekSelector}>{WEEK.map((label, weekday) => {
    const active = values.includes(weekday);
    return <Pressable key={weekday} accessibilityRole="checkbox" accessibilityLabel={["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][weekday]} accessibilityState={{ checked: active }} onPress={() => {
      const next = active ? values.filter((day) => day !== weekday) : [...values, weekday].sort();
      if (next.length) onChange(next);
    }} style={[styles.dayDot, { backgroundColor: active ? p.primary : p.glassFill, borderColor: active ? p.primary : p.glassBorder }]}><Text style={{ color: active ? "#FFFFFF" : p.muted, fontSize: 12, fontWeight: "600" }}>{label}</Text></Pressable>;
  })}</View>;
}
