import Svg, { Circle, G } from "react-native-svg";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { IconButton } from "@/components/ledger/primitives";
import { tapHaptic } from "@/lib/haptics";
import { usePalette } from "@/lib/palette";
import { monthName, parseDateKey, weekdayShort, weekDays, addDays } from "@/shared/date";
import { completionRate } from "@/shared/tracker";

/** Seven-day strip with compact completion rings; tapping selects a local date. */
export function WeekStrip({
  date,
  today,
  summaries,
  onSelect,
  onOpenCalendar,
}: {
  date: string;
  today: string;
  summaries: Map<string, { done: number; total: number }>;
  onSelect: (key: string) => void;
  onOpenCalendar: () => void;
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
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${monthLabel} calendar`} onPress={onOpenCalendar} style={styles.monthButton}>
          <Text style={[styles.month, { color: p.muted, fontFamily: p.display.medium }]}>{monthLabel}</Text>
          <MaterialIcons name="calendar-month" size={15} color={p.primary} />
        </Pressable>
        <View style={styles.arrows}>
          <IconButton
            name="chevron-left"
            label="Previous week"
            size={16}
            tone="muted"
            onPress={() => onSelect(addDays(date, -7))}
          />
          <IconButton
            name="chevron-right"
            label="Next week"
            size={16}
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
          const ringSize = 38;
          const stroke = 3;
          const radius = (ringSize - stroke) / 2;
          const circumference = 2 * Math.PI * radius;
          const complete = Boolean(summary && summary.total > 0 && ratio >= 1);
          const ringColor = selected ? p.primary : complete ? p.success : p.primary;

          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${weekdayShort(key)} ${parseDateKey(key).getDate()}, ${Math.round(ratio * 100)} percent complete`}
              onPress={() => {
                tapHaptic();
                onSelect(key);
              }}
              style={({ pressed }) => [styles.day, { opacity: pressed ? 0.6 : future ? 0.42 : 1 }]}
            >
              <Text style={[styles.weekday, { color: selected ? p.primary : isToday ? p.success : p.muted }]}>
                {weekdayShort(key).slice(0, 1).toUpperCase()}
              </Text>
              <View style={styles.ringWrap}>
                <Svg width={ringSize} height={ringSize} style={StyleSheet.absoluteFill}>
                  <G rotation={-90} origin={`${ringSize / 2}, ${ringSize / 2}`}>
                    <Circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={radius}
                      stroke={p.paperRule}
                      strokeWidth={stroke}
                      fill="none"
                    />
                    {ratio > 0 ? (
                      <Circle
                        cx={ringSize / 2}
                        cy={ringSize / 2}
                        r={radius}
                        stroke={ringColor}
                        strokeWidth={stroke}
                        strokeLinecap="round"
                        strokeDasharray={`${circumference}, ${circumference}`}
                        strokeDashoffset={circumference * (1 - ratio)}
                        fill="none"
                      />
                    ) : null}
                  </G>
                </Svg>
                <View style={[styles.numberWrap, selected && { backgroundColor: p.primary }]}>
                  <Text style={[styles.num, { color: selected ? "#FFFFFF" : p.foreground, fontFamily: p.display.medium }]}>
                    {parseDateKey(key).getDate()}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 5 },
  monthButton: { minHeight: 32, flexDirection: "row", alignItems: "center", gap: 6 },
  month: { fontSize: 12, fontWeight: "600", letterSpacing: 0.25 },
  arrows: { flexDirection: "row", gap: 6 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  day: { alignItems: "center", flex: 1, gap: 5, paddingVertical: 3 },
  weekday: { fontSize: 10, fontWeight: "700", letterSpacing: 0.4 },
  ringWrap: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
  numberWrap: { width: 27, height: 27, borderRadius: 999, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  num: { fontSize: 16 },
});
