import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { GlassSurface } from "@/components/ledger/glass";
import { usePalette } from "@/lib/palette";

export type ConfirmationIcon = "delete-outline" | "logout" | "warning-amber";

export type ConfirmationRequest = {
  title: string;
  message: string;
  confirmLabel: string;
  icon: ConfirmationIcon;
};

type ConfirmationDialogProps = {
  request: ConfirmationRequest | null;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmationDialog({ request, onCancel, onConfirm }: ConfirmationDialogProps) {
  const p = usePalette();

  if (!request) return null;

  const confirmBackground = p.isDark ? "#A91E2C" : p.error;
  const confirmHint = request.confirmLabel.toLowerCase() === "remove"
    ? "Removes this item from your active checklist. Existing checked days stay in your history."
    : "Confirms this action and continues.";

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent={Platform.OS === "android"}
      onRequestClose={onCancel}
    >
      <View
        accessibilityViewIsModal
        style={[
          styles.backdrop,
          { backgroundColor: p.isDark ? "rgba(0, 0, 0, 0.66)" : "rgba(21, 24, 34, 0.40)" },
        ]}
      >
        <Pressable
          accessible={false}
          onPress={onCancel}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.dialogShadow}>
          <GlassSurface
            accessibilityViewIsModal
            borderRadius={28}
            nativeGlass
            intensity={42}
            style={styles.panel}
          >
            <View style={[styles.iconBadge, { backgroundColor: `${p.error}1A` }]}>
              <MaterialIcons name={request.icon} size={23} color={p.error} />
            </View>
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: p.foreground, fontFamily: p.display.semibold }]}
            >
              {request.title}
            </Text>
            <Text style={[styles.message, { color: p.foreground }]}>
              {request.message}
            </Text>

            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel"
                accessibilityHint="Dismiss without making changes."
                onPress={onCancel}
                style={({ pressed }) => [
                  styles.action,
                  {
                    backgroundColor: p.isDark ? "rgba(255, 255, 255, 0.07)" : "rgba(28, 28, 30, 0.04)",
                    borderColor: p.glassBorder,
                    opacity: pressed ? 0.74 : 1,
                  },
                ]}
              >
                <Text style={[styles.actionText, { color: p.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={request.confirmLabel}
                accessibilityHint={confirmHint}
                onPress={onConfirm}
                style={({ pressed }) => [
                  styles.action,
                  {
                    backgroundColor: confirmBackground,
                    borderColor: p.isDark ? "#C44955" : p.error,
                    opacity: pressed ? 0.82 : 1,
                  },
                ]}
              >
                <Text style={[styles.actionText, styles.confirmText]}>{request.confirmLabel}</Text>
              </Pressable>
            </View>
          </GlassSurface>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 22,
  },
  dialogShadow: {
    width: "100%",
    maxWidth: 440,
    borderRadius: 28,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.28,
    shadowRadius: 28,
    elevation: 24,
  },
  panel: {
    padding: 24,
    borderWidth: StyleSheet.hairlineWidth,
  },
  iconBadge: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.25,
  },
  message: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: 10,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 24,
  },
  action: {
    minHeight: 48,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actionText: {
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
  confirmText: {
    color: "#FFFFFF",
  },
});
