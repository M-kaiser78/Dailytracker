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
const isDateReminder = (request: Notifications.NotificationRequest, date: string) => {
  const data = request.content.data as { daytrackReminderType?: string; date?: string } | undefined;
  return data?.daytrackReminderType === "date" && data.date === date;
};

export function DateReminder({ date, value, saving, onSave }: {
  date: string;
  value: string | null;
  saving: boolean;
  onSave: (time: string | null) => Promise<unknown>;
}) {
  const p = usePalette();
  const [draft, setDraft] = useState({ date, time: value ?? "" });
  const time = draft.date === date ? draft.time : value ?? "";

  const save = async () => {
    if (Platform.OS === "web") { if (typeof window !== "undefined") window.alert("Open Daytrack on Android to schedule a device reminder."); return; }
    let trigger: Date;
    try { trigger = buildDateReminderTrigger(date, time); }
    catch (error) { Alert.alert("Check the reminder time", error instanceof Error ? error.message : "Enter a valid time."); return; }
    try {
      const permission = await Notifications.requestPermissionsAsync();
      if (permission.status !== "granted") throw new Error("Allow notifications in Android settings to schedule a reminder.");
      if (Platform.OS === "android") await Notifications.setNotificationChannelAsync(CHANNEL, { name: "Daily reminders", importance: AndroidImportance.DEFAULT });
      const existing = (await Notifications.getAllScheduledNotificationsAsync()).filter((request) => isDateReminder(request, date));
      const identifier = await Notifications.scheduleNotificationAsync({
        content: { title: `Daytrack · ${formatShort(date)}`, body: "A little reminder for the day you planned.", data: { daytrackReminderType: "date", date } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: trigger, channelId: CHANNEL },
      });
      try {
        await onSave(time);
        await Promise.all(existing.map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)));
        Alert.alert("Reminder set", `You’ll get a reminder on ${formatShort(date)} at ${time}.`);
      } catch (error) {
        await Notifications.cancelScheduledNotificationAsync(identifier);
        throw error;
      }
    } catch (error) { Alert.alert("Couldn’t set reminder", error instanceof Error ? error.message : "Try again."); }
  };

  const remove = async () => {
    try {
      await onSave(null);
      const existing = (await Notifications.getAllScheduledNotificationsAsync()).filter((request) => isDateReminder(request, date));
      await Promise.all(existing.map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)));
      setDraft({ date, time: "" });
    } catch (error) { Alert.alert("Couldn’t remove reminder", error instanceof Error ? error.message : "Try again."); }
  };

  return <LedgerCard>
    <View style={styles.row}>
      <View style={[styles.icon, { backgroundColor: p.glassAccent }]}><MaterialIcons name="notifications-none" size={20} color={p.primary} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: p.foreground, fontSize: 15, fontWeight: "600" }}>One-time reminder</Text>
        <Text style={{ color: p.muted, fontSize: 12, marginTop: 2 }}>{value ? `Set for ${value} · this device` : "Choose a time for this date"}</Text>
      </View>
      <TextInput accessibilityLabel="Reminder time in 24-hour format" value={time} onChangeText={(next) => setDraft({ date, time: next })} keyboardType="numbers-and-punctuation" maxLength={5} placeholder="17:30" placeholderTextColor={p.muted} style={[styles.input, { color: p.foreground, borderColor: p.glassBorder, backgroundColor: p.glassFill }]} />
    </View>
    <View style={styles.actions}>
      <Pressable disabled={saving || !time.trim()} accessibilityRole="button" onPress={() => { tapHaptic(); void save(); }} style={[styles.primary, { backgroundColor: p.primary, opacity: saving || !time.trim() ? 0.55 : 1 }]}>
        <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "600" }}>{saving ? "Saving…" : value ? "Update reminder" : "Set reminder"}</Text>
      </Pressable>
      {value ? <Pressable disabled={saving} accessibilityRole="button" onPress={() => { tapHaptic(); void remove(); }} style={[styles.remove, { borderColor: p.glassBorder }]}><Text style={{ color: p.muted, fontSize: 13, fontWeight: "600" }}>Remove</Text></Pressable> : null}
    </View>
  </LedgerCard>;
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  icon: { width: 38, height: 38, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  input: { width: 72, borderWidth: StyleSheet.hairlineWidth, borderRadius: 11, paddingVertical: 8, textAlign: "center", fontSize: 14 },
  actions: { flexDirection: "row", gap: 8, marginTop: 14 },
  primary: { minHeight: 40, borderRadius: 13, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" },
  remove: { minHeight: 40, borderRadius: 13, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" },
});
