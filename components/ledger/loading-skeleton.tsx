import { BlurView } from "expo-blur";
import { StyleSheet, View } from "react-native";

import { usePalette } from "@/lib/palette";

type SkeletonKind = "page" | "list" | "calendar";

export function LoadingSkeleton({ kind = "page" }: { kind?: SkeletonKind }) {
  const p = usePalette();
  const blockColor = p.isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(28, 28, 30, 0.08)";

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading content"
      style={styles.root}
    >
      {kind === "page" ? (
        <>
          <View style={styles.heading}>
            <View style={[styles.block, { width: "58%", height: 38, backgroundColor: blockColor }]} />
            <View style={[styles.block, { width: "78%", height: 14, backgroundColor: blockColor }]} />
          </View>
          <View style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]}>
            <View style={[styles.block, { width: "36%", height: 14, backgroundColor: blockColor }]} />
            <View style={[styles.block, { width: "62%", height: 36, backgroundColor: blockColor }]} />
            <View style={[styles.block, { width: "88%", height: 14, backgroundColor: blockColor }]} />
          </View>
          <View style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]}>
            <SkeletonRows blockColor={blockColor} count={3} />
          </View>
        </>
      ) : kind === "calendar" ? (
        <View style={styles.calendar}>
          <View style={styles.calendarRow}>
            {Array.from({ length: 7 }, (_, index) => (
              <View key={index} style={[styles.block, styles.calendarDot, { backgroundColor: blockColor }]} />
            ))}
          </View>
          {Array.from({ length: 5 }, (_, row) => (
            <View key={row} style={styles.calendarRow}>
              {Array.from({ length: 7 }, (_, column) => (
                <View key={column} style={[styles.block, styles.calendarDot, { backgroundColor: blockColor }]} />
              ))}
            </View>
          ))}
        </View>
      ) : (
        <View style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]}>
          <SkeletonRows blockColor={blockColor} count={4} />
        </View>
      )}
      <BlurView
        pointerEvents="none"
        intensity={14}
        tint={p.isDark ? "dark" : "light"}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

function SkeletonRows({ blockColor, count }: { blockColor: string; count: number }) {
  return (
    <View>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={styles.row}>
          <View style={[styles.block, styles.rowIcon, { backgroundColor: blockColor }]} />
          <View style={styles.rowText}>
            <View style={[styles.block, { width: "72%", height: 15, backgroundColor: blockColor }]} />
            <View style={[styles.block, { width: "46%", height: 11, backgroundColor: blockColor }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14, overflow: "hidden" },
  heading: { gap: 10, paddingVertical: 8 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 24, padding: 16, gap: 14, overflow: "hidden" },
  calendar: { gap: 6, paddingVertical: 8 },
  block: { borderRadius: 8 },
  row: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12 },
  rowIcon: { width: 34, height: 34, borderRadius: 17 },
  rowText: { flex: 1, gap: 7 },
  calendarRow: { flexDirection: "row", justifyContent: "space-between", marginVertical: 3 },
  calendarDot: { width: 30, height: 30, borderRadius: 15 },
});
