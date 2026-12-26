import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

/** Light tap feedback on native; no-op on web. */
export function tapHaptic() {
  if (Platform.OS === "web") return;
  Haptics.selectionAsync().catch(() => undefined);
}

/** Success feedback for completing something. */
export function successHaptic() {
  if (Platform.OS === "web") return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}
