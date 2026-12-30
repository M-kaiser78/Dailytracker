import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { LedgerCard } from "@/components/ledger/primitives";
import { tapHaptic } from "@/lib/haptics";
import { usePalette } from "@/lib/palette";
import { formatShort } from "@/shared/date";
import { buildDateReminderTrigger } from "@/shared/reminders";

const CHANNEL = "daily-reminders";
const isDateReminder = (request: Notifications.NotificationRequest, date: string, time?: string) => {
  const data = request.content.data as { daytrackReminderType?: string; date?: string; time?: string } | undefined;
  return data?.daytrackReminderType === "date" && data.date === date && (time === undefined || data.time === time);
};

export function DateReminder({
  date,
  value,
  saving,
  onSave,
}: {
  date: string;
  value: string[];
  saving: boolean;
  onSave: (times: string[]) => Promise<unknown>;
}) {
  const p = usePalette();
  const [draft, setDraft] = useState({ date, time: "" });
  const time = draft.date === date ? draft.time : "";
  const times = [...value].sort();

  const add = async () => {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined") window.alert("Open Daytrack on Android to schedule a device reminder.");
      return;
    }
    if (times.includes(time.trim())) {
      Alert.alert("Reminder already set", `There is already a reminder at ${time.trim()}.`);
      return;
    }

    let trigger: Date;
    try {
      trigger = buildDateReminderTrigger(date, time.trim());
    } catch (error) {
      Alert.alert("Check the reminder time", error instanceof Error ? error.message : "Enter a valid time.");
      return;
    }

    let identifier: string | undefined;
    try {
      const permission = await Notifications.requestPermissionsAsync();
      if (permission.status !== "granted") throw new Error("Allow notifications in Android settings to schedule a reminder.");
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync(CHANNEL, {
          name: "Daily reminders",
          importance: AndroidImportance.DEFAULT,
        });
      }
      const cleanTime = time.trim();
      identifier = await Notifications.scheduleNotificationAsync({
        content: {
          title: `Daytrack · ${formatShort(date)}`,
          body: `A little reminder for ${cleanTime}.`,
          data: { daytrackReminderType: "date", date, time: cleanTime },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: trigger, channelId: CHANNEL },
      });
      await onSave([...times, cleanTime].sort());
      setDraft({ date, time: "" });
      Alert.alert("Reminder set", `You’ll get a reminder on ${formatShort(date)} at ${cleanTime}.`);
    } catch (error) {
      if (identifier) await Notifications.cancelScheduledNotificationAsync(identifier);
      Alert.alert("Couldn’t set reminder", error instanceof Error ? error.message : "Try again.");
    }
  };

  const remove = async (removedTime: string) => {
    try {
      await onSave(times.filter((timeValue) => timeValue !== removedTime));
      if (Platform.OS !== "web") {
        const existing = (await Notifications.getAllScheduledNotificationsAsync()).filter((request) =>
          isDateReminder(request, date, removedTime),
        );
        await Promise.all(existing.map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)));
      }
    } catch (error) {
      Alert.alert("Couldn’t remove reminder", error instanceof Error ? error.message : "Try again.");
    }
  };

  return (
    <LedgerCard>
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: p.glassAccent }]}>
          <MaterialIcons name="notifications-none" size={20} color={p.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: p.foreground, fontSize: 15, fontWeight: "600" }}>One-time reminders</Text>
          <Text style={{ color: p.muted, fontSize: 12, marginTop: 2 }}>
            {times.length ? `${times.length} set for this date · this device` : "Add one or more times for this date"}
          </Text>
        </View>
      </View>
      {times.map((reminderTime) => (
        <View key={reminderTime} style={[styles.savedTime, { borderColor: p.glassBorder, backgroundColor: p.glassFill }]}>
          <MaterialIcons name="notifications-active" size={17} color={p.primary} />
          <Text style={{ flex: 1, color: p.foreground, fontSize: 14, fontWeight: "600" }}>{reminderTime}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove reminder at ${reminderTime}`}
            disabled={saving}
            onPress={() => {
              tapHaptic();
              void remove(reminderTime);
            }}
            hitSlop={8}
          >
            <MaterialIcons name="close" size={19} color={p.muted} />
          </Pressable>
        </View>
      ))}
      <View style={styles.addRow}>
        <TextInput
          accessibilityLabel="Reminder time in 24-hour format"
          value={time}
          onChangeText={(next) => setDraft({ date, time: next })}
          keyboardType="numbers-and-punctuation"
          maxLength={5}
          placeholder="17:30"
          placeholderTextColor={p.muted}
          style={[styles.input, { color: p.foreground, borderColor: p.glassBorder, backgroundColor: p.glassFill }]}
        />
        <Pressable
          disabled={saving || !time.trim()}
          accessibilityRole="button"
          onPress={() => {
            tapHaptic();
            void add();
          }}
          style={[styles.primary, { backgroundColor: p.primary, opacity: saving || !time.trim() ? 0.55 : 1 }]}
        >
          <MaterialIcons name="add" size={18} color="#FFFFFF" />
          <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "600" }}>
            {saving ? "Saving…" : "Add reminder"}
          </Text>
        </Pressable>
      </View>
    </LedgerCard>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  icon: { width: 38, height: 38, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  savedTime: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
    paddingHorizontal: 12,
    minHeight: 40,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  addRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14 },
  input: {
    width: 80,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 11,
    paddingVertical: 9,
    textAlign: "center",
    fontSize: 14,
  },
  primary: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 13,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
});
