import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { GlassSurface } from "@/components/ledger/glass";
import { usePalette } from "@/lib/palette";
import { tapHaptic } from "@/lib/haptics";

type MaterialName = ComponentProps<typeof MaterialIcons>["name"];

export function SectionLabel({ label, trailing }: { label: string; trailing?: React.ReactNode }) {
  const p = usePalette();
  return <View style={styles.sectionLabel}><Text style={[styles.sectionText, { color: p.muted }]}>{label.toUpperCase()}</Text><View style={{ flex: 1 }} />{trailing}</View>;
}
export function LedgerCard({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; marginRule?: boolean }) {
  return <GlassSurface intensity={34} borderRadius={24} style={[styles.card, style]}>{children}</GlassSurface>;
}
export function SunriseMark({ size = 22 }: { size?: number }) {
  const p = usePalette();
  return <Svg width={size} height={size * 0.62} viewBox="0 0 32 20"><Path d="M4 17 A12 12 0 0 1 28 17 Z" fill={p.primary} /><Path d="M1 17.5 H31" stroke={p.foreground} strokeWidth={2.4} strokeLinecap="round" /></Svg>;
}
export function Wordmark({ size = 22 }: { size?: number }) {
  const p = usePalette();
  return <View style={styles.wordmark}><SunriseMark size={size * 1.1} /><Text style={{ fontFamily: p.display.semibold, fontSize: size, color: p.foreground, letterSpacing: -0.4, marginLeft: 6, lineHeight: size * 1.15 }}>daytrack</Text></View>;
}
export function HDivider({ inset = 0 }: { inset?: number }) {
  const p = usePalette();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: p.paperRule, marginLeft: inset }} />;
}
export function IconButton({ name, onPress, size = 20, label, disabled, tone = "ink" }: { name: MaterialName; onPress: () => void; size?: number; label: string; disabled?: boolean; tone?: "ink" | "coral" | "muted" }) {
  const p = usePalette();
  const color = tone === "coral" ? p.primary : tone === "muted" ? p.muted : p.foreground;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { if (!disabled) { tapHaptic(); onPress(); } }} hitSlop={8} style={({ pressed }) => [styles.iconButtonPress, { opacity: disabled ? 0.35 : pressed ? 0.72 : 1 }]}><GlassSurface pointerEvents="none" intensity={18} borderRadius={19} style={styles.iconButton}><MaterialIcons name={name} size={size} color={color} /></GlassSurface></Pressable>;
}
export function PrimaryButton({ label, onPress, icon, disabled, fullWidth }: { label: string; onPress: () => void; icon?: MaterialName; disabled?: boolean; fullWidth?: boolean }) {
  const p = usePalette();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={() => { tapHaptic(); onPress(); }} style={({ pressed }) => [styles.primaryButton, { backgroundColor: p.primary, opacity: disabled ? 0.5 : pressed ? 0.85 : 1, alignSelf: fullWidth ? "stretch" : "flex-start" }]}>{icon ? <MaterialIcons name={icon} size={18} color="#FFFFFF" /> : null}<Text style={[styles.primaryLabel, { fontFamily: p.display.semibold }]}>{label}</Text></Pressable>;
}
export function GhostButton({ label, onPress, icon, tone = "ink" }: { label: string; onPress: () => void; icon?: MaterialName; tone?: "ink" | "muted" | "error" }) {
  const p = usePalette();
  const color = tone === "error" ? p.error : tone === "muted" ? p.muted : p.foreground;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { tapHaptic(); onPress(); }} style={({ pressed }) => [styles.ghostPress, { opacity: pressed ? 0.7 : 1 }]}><GlassSurface pointerEvents="none" intensity={20} borderRadius={14} style={styles.ghostButton}>{icon ? <MaterialIcons name={icon} size={18} color={color} /> : null}<Text style={[styles.ghostLabel, { color }]}>{label}</Text></GlassSurface></Pressable>;
}
const styles = StyleSheet.create({
  sectionLabel: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  sectionText: { fontSize: 12, fontWeight: "600", letterSpacing: 0.7 },
  card: { borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, padding: 16, overflow: "hidden" },
  wordmark: { flexDirection: "row", alignItems: "flex-end" },
  iconButtonPress: { width: 38, height: 38 },
  iconButton: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
  primaryButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, paddingHorizontal: 22, borderRadius: 17, borderWidth: StyleSheet.hairlineWidth, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 2 },
  primaryLabel: { color: "#FFFFFF", fontSize: 16 },
  ghostPress: { alignSelf: "flex-start" },
  ghostButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 11, paddingHorizontal: 16 },
  ghostLabel: { fontSize: 14, fontWeight: "500" },
});
