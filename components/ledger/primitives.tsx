import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

import { usePalette } from "@/lib/palette";
import { tapHaptic } from "@/lib/haptics";

type MaterialName = ComponentProps<typeof MaterialIcons>["name"];

/** Small uppercase label with a hairline rule, like a ledger section heading. */
export function SectionLabel({
  label,
  trailing,
}: {
  label: string;
  trailing?: React.ReactNode;
}) {
  const p = usePalette();
  return (
    <View style={styles.sectionLabel}>
      <Text style={[styles.sectionText, { color: p.muted }]}>{label.toUpperCase()}</Text>
      <View style={[styles.sectionRule, { backgroundColor: p.paperRule }]} />
      {trailing}
    </View>
  );
}

/** Paper card with a thin margin rule down the left, the ledger's signature line. */
export function LedgerCard({
  children,
  style,
  marginRule = false,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  marginRule?: boolean;
}) {
  const p = usePalette();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: p.surface, borderColor: p.border },
        style,
      ]}
    >
      {marginRule ? (
        <View
          pointerEvents="none"
          style={[styles.marginRule, { backgroundColor: p.primary + "40" }]}
        />
      ) : null}
      {children}
    </View>
  );
}

/** The sunrise mark: a coral semicircle over an ink line. */
export function SunriseMark({ size = 22 }: { size?: number }) {
  const p = usePalette();
  return (
    <Svg width={size} height={size * 0.62} viewBox="0 0 32 20">
      <Path d="M4 17 A12 12 0 0 1 28 17 Z" fill={p.primary} />
      <Path d="M1 17.5 H31" stroke={p.foreground} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

/** Brand wordmark: sunrise + lowercase "daytrack" in Fraunces. */
export function Wordmark({ size = 22 }: { size?: number }) {
  const p = usePalette();
  return (
    <View style={styles.wordmark}>
      <SunriseMark size={size * 1.1} />
      <Text
        style={{
          fontFamily: p.display.semibold,
          fontSize: size,
          color: p.foreground,
          letterSpacing: -0.4,
          marginLeft: 6,
          lineHeight: size * 1.15,
        }}
      >
        daytrack
      </Text>
    </View>
  );
}

export function HDivider({ inset = 0 }: { inset?: number }) {
  const p = usePalette();
  return (
    <View style={{ height: StyleSheet.hairlineWidth * 2, backgroundColor: p.paperRule, marginLeft: inset }} />
  );
}

export function IconButton({
  name,
  onPress,
  size = 20,
  label,
  disabled,
  tone = "ink",
}: {
  name: MaterialName;
  onPress: () => void;
  size?: number;
  label: string;
  disabled?: boolean;
  tone?: "ink" | "coral" | "muted";
}) {
  const p = usePalette();
  const color = tone === "coral" ? p.primary : tone === "muted" ? p.muted : p.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        if (disabled) return;
        tapHaptic();
        onPress();
      }}
      hitSlop={8}
      style={({ pressed }) => [
        styles.iconButton,
        {
          borderColor: p.border,
          backgroundColor: pressed ? p.inkSoft : "transparent",
          opacity: disabled ? 0.35 : 1,
        },
      ]}
    >
      <MaterialIcons name={name} size={size} color={color} />
    </Pressable>
  );
}

export function PrimaryButton({
  label,
  onPress,
  icon,
  disabled,
  fullWidth,
}: {
  label: string;
  onPress: () => void;
  icon?: MaterialName;
  disabled?: boolean;
  fullWidth?: boolean;
}) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => {
        tapHaptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.primaryButton,
        {
          backgroundColor: p.primary,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          alignSelf: fullWidth ? "stretch" : "flex-start",
        },
      ]}
    >
      {icon ? <MaterialIcons name={icon} size={18} color="#FFFDF8" /> : null}
      <Text style={[styles.primaryLabel, { fontFamily: p.display.semibold }]}>{label}</Text>
    </Pressable>
  );
}

export function GhostButton({
  label,
  onPress,
  icon,
  tone = "ink",
}: {
  label: string;
  onPress: () => void;
  icon?: MaterialName;
  tone?: "ink" | "muted" | "error";
}) {
  const p = usePalette();
  const color = tone === "error" ? p.error : tone === "muted" ? p.muted : p.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tapHaptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.ghostButton,
        { borderColor: p.border, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      {icon ? <MaterialIcons name={icon} size={18} color={color} /> : null}
      <Text style={[styles.ghostLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  sectionText: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 1.6,
  },
  sectionRule: { flex: 1, height: StyleSheet.hairlineWidth * 2 },
  card: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    overflow: "hidden",
  },
  marginRule: { position: "absolute", left: 22, top: 0, bottom: 0, width: 1 },
  wordmark: { flexDirection: "row", alignItems: "flex-end" },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 999,
  },
  primaryLabel: { color: "#FFFDF8", fontSize: 16 },
  ghostButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  ghostLabel: { fontSize: 14, fontWeight: "500" },
});
