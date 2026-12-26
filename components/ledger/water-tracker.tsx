import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { tapHaptic } from "@/lib/haptics";
import { usePalette } from "@/lib/palette";
import { WATER_GOAL, waterProgress } from "@/shared/tracker";

/** Tap-to-add glasses with a daily goal bar. */
export function WaterTracker({
  water,
  goal = WATER_GOAL,
  onChange,
}: {
  water: number;
  goal?: number;
  onChange: (next: number) => void;
}) {
  const p = usePalette();
  const progress = waterProgress(water, goal);
  const shown = Math.max(goal, Math.min(water, goal + 4));
  const remaining = Math.max(goal - water, 0);

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.row}>
        {Array.from({ length: shown }).map((_, index) => {
          const filled = index < water;
          return (
            <Pressable
              key={index}
              accessibilityRole="button"
              accessibilityLabel={filled ? `Remove glass ${index + 1}` : `Add glass ${index + 1}`}
              hitSlop={4}
              onPress={() => {
                tapHaptic();
                onChange(index < water ? index : index + 1);
              }}
              style={({ pressed }) => [styles.glass, { transform: [{ scale: pressed ? 0.85 : 1 }] }]}
            >
              <MaterialIcons
                name={filled ? "water-drop" : "water-drop"}
                size={28}
                color={filled ? p.primary : p.glassBorder}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.barRow}>
        <View style={[styles.bar, { backgroundColor: p.paperRule }]}>
          <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: p.primary }]} />
        </View>
        <Text style={[styles.count, { color: p.foreground, fontFamily: p.display.medium }]}>
          {water}
          <Text style={{ color: p.muted, fontFamily: p.fonts?.sans }}> / {goal}</Text>
        </Text>
      </View>
      <Text style={[styles.caption, { color: p.muted }]}>
        {remaining === 0 ? "Goal reached. Nice pour." : `${remaining} ${remaining === 1 ? "glass" : "glasses"} to go.`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  glass: { padding: 2 },
  barRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  bar: { flex: 1, height: 8, borderRadius: 4, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4 },
  count: { fontSize: 16 },
  caption: { fontSize: 13, marginTop: -6 },
});
