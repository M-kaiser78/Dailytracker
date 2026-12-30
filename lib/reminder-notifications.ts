import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";

export const REMINDER_CHANNEL_ID = "daily-reminders";

export async function requestReminderPermissions(): Promise<void> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
      name: "Daily reminders",
      importance: AndroidImportance.DEFAULT,
    });
  }

  const notificationPermission = await Notifications.requestPermissionsAsync();
  if (notificationPermission.status !== "granted") {
    throw new Error("Allow notifications for Daytrack to schedule reminders.");
  }

  if (Platform.OS === "android") {
    const exactAlarmPermission = await Notifications.requestExactAlarmPermissionsAsync();
    if (exactAlarmPermission.status !== "granted") {
      throw new Error("Allow Alarms & reminders for Daytrack in Android settings to deliver reminders on time.");
    }
  }
}
