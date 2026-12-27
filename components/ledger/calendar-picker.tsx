import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { IconButton } from "@/components/ledger/primitives";
import { tapHaptic } from "@/lib/haptics";
import { usePalette } from "@/lib/palette";
import { monthCalendarCells, monthName, parseDateKey } from "@/shared/date";

export function CalendarPicker({ visible, date, today, onSelect, onClose }: {
  visible: boolean;
  date: string;
  today: string;
  onSelect: (key: string) => void;
  onClose: () => void;
}) {
  const p = usePalette();
  const [month, setMonth] = useState(() => parseDateKey(date));
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const cells = useMemo(() => monthCalendarCells(year, monthIndex), [year, monthIndex]);
  const move = (by: number) => setMonth((current) => new Date(current.getFullYear(), current.getMonth() + by, 1));
  const choose = (key: string) => { tapHaptic(); onSelect(key); onClose(); };

  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close calendar">
      <Pressable onPress={() => undefined} style={[styles.panel, { backgroundColor: p.surface, borderColor: p.glassBorder }]}>
        <View style={styles.header}>
          <Text style={{ color: p.foreground, fontSize: 20, fontFamily: p.display.medium }}>Choose a day</Text>
          <IconButton name="close" label="Close calendar" onPress={onClose} size={18} tone="muted" />
        </View>
        <View style={styles.monthRow}>
          <IconButton name="chevron-left" label="Previous month" onPress={() => move(-1)} size={20} tone="muted" />
          <Text accessibilityRole="header" style={{ color: p.foreground, fontSize: 17, fontWeight: "600" }}>{monthName(monthIndex)} {year}</Text>
          <IconButton name="chevron-right" label="Next month" onPress={() => move(1)} size={20} tone="muted" />
        </View>
        <View style={styles.grid}>
          {["M", "T", "W", "T", "F", "S", "S"].map((label, i) => <Text key={`${label}-${i}`} style={[styles.weekday, { color: p.muted }]}>{label}</Text>)}
          {cells.map((key, i) => {
            if (!key) return <View key={`empty-${i}`} style={styles.cell} />;
            const selected = key === date;
            const isToday = key === today;
            return <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={parseDateKey(key).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })} onPress={() => choose(key)} style={[styles.cell, styles.dateCell, selected && { backgroundColor: p.primary }, isToday && !selected && { borderColor: p.primary, borderWidth: 1 }]}>
              <Text style={{ color: selected ? "#FFFFFF" : p.foreground, fontSize: 15, fontWeight: selected || isToday ? "700" : "400" }}>{parseDateKey(key).getDate()}</Text>
              {isToday && !selected ? <View style={[styles.todayDot, { backgroundColor: p.primary }]} /> : null}
            </Pressable>;
          })}
        </View>
        <Pressable accessibilityRole="button" onPress={() => choose(today)} style={[styles.todayButton, { borderColor: p.glassBorder }]}>
          <MaterialIcons name="today" size={17} color={p.primary} />
          <Text style={{ color: p.primary, fontSize: 14, fontWeight: "600" }}>Go to Today</Text>
        </Pressable>
      </Pressable>
    </Pressable>
  </Modal>;
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", padding: 18 },
  panel: { width: "100%", maxWidth: 390, alignSelf: "center", borderRadius: 26, borderWidth: StyleSheet.hairlineWidth * 2, padding: 18, elevation: 18 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8, marginBottom: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  weekday: { width: `${100 / 7}%`, textAlign: "center", fontSize: 12, fontWeight: "600", paddingVertical: 8 },
  cell: { width: `${100 / 7}%`, height: 44, alignItems: "center", justifyContent: "center" },
  dateCell: { borderRadius: 22 },
  todayDot: { position: "absolute", bottom: 3, width: 4, height: 4, borderRadius: 2 },
  todayButton: { marginTop: 14, height: 44, borderRadius: 15, borderWidth: StyleSheet.hairlineWidth, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
});
