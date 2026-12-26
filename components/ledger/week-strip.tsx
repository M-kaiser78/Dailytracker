import { Pressable, StyleSheet, Text, View } from "react-native";

import { IconButton } from "@/components/ledger/primitives";
import { tapHaptic } from "@/lib/haptics";
import { usePalette } from "@/lib/palette";
import { monthName, parseDateKey, weekdayShort, weekDays, addDays } from "@/shared/date";
import { completionRate } from "@/shared/tracker";

/**
 * Seven-day strip for the week containing `date`. Each day shows a tiny
 * completion ring dot; tapping selects that day.
 */
export function WeekStrip({
  date,
  today,
  summaries,
  onSelect,
}: {
  date: string;
  today: string;
  summaries: Map<string, { done: number; total: number }>;
  onSelect: (key: string) => void;
}) {
  const p = usePalette();
  const days = weekDays(date);
  const monthLabel = (() => {
    const first = parseDateKey(days[0]).getMonth();
    const last = parseDateKey(days[6]).getMonth();
    const year = parseDateKey(days[0]).getFullYear();
    return first === last
      ? `${monthName(first)} ${year}`
      : `${monthName(first).slice(0, 3)} – ${monthName(last).slice(0, 3)} ${year}`;
  })();

  return (
    <View>
      <View style={styles.header}>
        <Text style={[styles.month, { color: p.muted, fontFamily: p.display.medium }]}>
          {monthLabel}
        </Text>
        <View style={styles.arrows}>
          <IconButton
            name="chevron-left"
            label="Previous week"
            size={18}
            tone="muted"
            onPress={() => onSelect(addDays(date, -7))}
          />
          <IconButton
            name="chevron-right"
            label="Next week"
            size={18}
            tone="muted"
            onPress={() => onSelect(addDays(date, 7))}
          />
        </View>
      </View>
      <View style={styles.row}>
        {days.map((key) => {
          const selected = key === date;
          const isToday = key === today;
          const future = key > today;
          const summary = summaries.get(key);
          const ratio = summary ? completionRate(summary.done, summary.total) : 0;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={`${weekdayShort(key)} ${parseDateKey(key).getDate()}`}
              onPress={() => {
                tapHaptic();
                onSelect(key);
              }}
              style={({ pressed }) => [styles.day, { opacity: pressed ? 0.6 : future ? 0.4 : 1 }]}
            >
              <Text style={[styles.weekday, { color: selected ? p.primary : p.muted }]}>
                {weekdayShort(key).slice(0, 2).toUpperCase()}
              </Text>
              <View
                style={[
                  styles.numWrap,
                  selected && { backgroundColor: p.primary, borderColor: p.glassBorder, borderWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <Text
                  style={[
                    styles.num,
                    { color: selected ? "#FFFFFF" : p.foreground, fontFamily: p.display.medium },
                  ]}
                >
                  {parseDateKey(key).getDate()}
                </Text>
              </View>
              <View style={[styles.dot, { backgroundColor: p.paperRule }]}>
                <View
                  style={[
                    styles.dotFill,
                    {
                      backgroundColor: ratio >= 1 ? p.primary : ratio > 0 ? p.primary + "80" : "transparent",
                    },
                  ]}
                />
              </View>
              <Text style={[styles.todayMark, { color: p.primary }]}>{isToday ? "•" : " "}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 },
  month: { fontSize: 15 },
  arrows: { flexDirection: "row", gap: 8 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  day: { alignItems: "center", flex: 1, gap: 6, paddingVertical: 4 },
  weekday: { fontSize: 10, fontWeight: "600", letterSpacing: 1 },
  numWrap: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  num: { fontSize: 17 },
  dot: { width: 22, height: 4, borderRadius: 2, overflow: "hidden" },
  dotFill: { height: 4, width: "100%" },
  todayMark: { fontSize: 10, height: 12, lineHeight: 12 },
});
