import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { GlassChip } from "@/components/ledger/glass";
import { GhostButton, HDivider, IconButton, LedgerCard, SectionLabel, Wordmark } from "@/components/ledger/primitives";
import { useSelectedDate } from "@/context/selected-date";
import { tapHaptic } from "@/lib/haptics";
import { usePalette } from "@/lib/palette";
import { trpc } from "@/lib/trpc";
import {
  addDays,
  formatLong,
  formatShort,
  monthName,
  parseDateKey,
  rangeKeys,
  relativeDayLabel,
  toDateKey,
} from "@/shared/date";
import { MOOD_OPTIONS, WATER_GOAL, completionRate, type DaySummary } from "@/shared/tracker";

export default function HistoryScreen() {
  const p = usePalette();
  const router = useRouter();
  const { date: browseDate, today, setDate } = useSelectedDate();
  const todayParsed = parseDateKey(today);
  const [cursor, setCursor] = useState({ year: todayParsed.getFullYear(), month: todayParsed.getMonth() });
  const [recentDays, setRecentDays] = useState<7 | 30 | 90>(30);

  const monthStart = toDateKey(new Date(cursor.year, cursor.month, 1));
  const monthEnd = toDateKey(new Date(cursor.year, cursor.month + 1, 0));
  const month = trpc.tracker.range.useQuery({ from: monthStart, to: monthEnd });
  const recent = trpc.tracker.range.useQuery({ from: addDays(today, 1 - recentDays), to: today });

  const byDate = useMemo(() => new Map(month.data?.map((d) => [d.date, d])), [month.data]);
  const cells = useMemo(() => buildCells(monthStart, monthEnd), [monthStart, monthEnd]);

  const selected: DaySummary | undefined = byDate.get(browseDate) ?? recent.data?.find((d) => d.date === browseDate);
  const isCurrentMonth = cursor.year === todayParsed.getFullYear() && cursor.month === todayParsed.getMonth();

  const shiftMonth = (delta: number) => {
    const d = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
  };

  const selectDay = (key: string) => {
    tapHaptic();
    setDate(key);
  };

  const openInToday = () => router.navigate("/");

  const entries = (recent.data ?? [])
    .filter((d) => d.done > 0 || d.mood !== null || d.water > 0 || (d.note ?? "").trim().length > 0)
    .reverse();

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.content}>
        <Wordmark />
        <Text style={[styles.title, { color: p.foreground, fontFamily: p.display.regular }]}>History</Text>
        <Text style={[styles.subtitle, { color: p.muted }]}>Your calendar and recent check-ins.</Text>

        <View style={{ height: 24 }} />
        <LedgerCard>
          <View style={styles.calHeader}>
            <IconButton name="chevron-left" label="Previous month" size={18} tone="muted" onPress={() => shiftMonth(-1)} />
            <Text style={[styles.calTitle, { color: p.foreground, fontFamily: p.display.medium }]}>
              {monthName(cursor.month)} {cursor.year}
            </Text>
            <IconButton
              name="chevron-right"
              label="Next month"
              size={18}
              tone="muted"
              disabled={isCurrentMonth}
              onPress={() => shiftMonth(1)}
            />
          </View>
          <View style={styles.weekRow}>
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <Text key={i} style={[styles.weekLabel, { color: p.muted }]}>
                {d}
              </Text>
            ))}
          </View>
          {month.isLoading ? (
            <ActivityIndicator style={{ marginVertical: 40 }} color={p.primary} />
          ) : (
            cells.map((week, wi) => (
              <View key={wi} style={styles.weekRow}>
                {week.map((key, di) => {
                  if (!key) return <View key={di} style={styles.cell} />;
                  const summary = byDate.get(key);
                  const ratio = summary ? completionRate(summary.done, summary.total) : 0;
                  const isSelected = key === browseDate;
                  const isToday = key === today;
                  const future = key > today;
                  return (
                    <Pressable
                      key={di}
                      accessibilityRole="button"
                      accessibilityLabel={formatLong(key)}
                      disabled={future}
                      onPress={() => selectDay(key)}
                      style={({ pressed }) => [styles.cell, { opacity: pressed ? 0.6 : future ? 0.3 : 1 }]}
                    >
                      <View
                        style={[
                          styles.cellInner,
                          isSelected && { backgroundColor: p.primary, borderColor: p.primary, borderWidth: 1.5 },
                          !isSelected && isToday && { borderColor: p.primary, borderWidth: 1.5 },
                        ]}
                      >
                        <Text style={[styles.cellNum, { color: isSelected ? "#FFFFFF" : p.foreground, fontFamily: p.display.medium }]}>
                          {parseDateKey(key).getDate()}
                        </Text>
                        <View style={[styles.dot, { backgroundColor: p.paperRule }]}>
                          <View style={[styles.dotFill, { width: `${ratio * 100}%`, backgroundColor: p.primary }]} />
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ))
          )}
        </LedgerCard>

        <View style={{ height: 24 }} />
        <SectionLabel label={relativeDayLabel(browseDate, today)} />
        <DayDetail summary={selected} date={browseDate} onOpen={openInToday} />

        <View style={{ height: 32 }} />
        <SectionLabel label="Recent entries" />
        <View style={styles.recentPicker}>
          {([7, 30, 90] as const).map((days) => (
            <GlassChip
              key={days}
              label={`${days} days`}
              selected={recentDays === days}
              onPress={() => setRecentDays(days)}
              style={{ flex: 1 }}
            />
          ))}
        </View>
        {recent.isLoading ? (
          <ActivityIndicator style={{ marginVertical: 24 }} color={p.primary} />
        ) : entries.length === 0 ? (
          <LedgerCard>
            <Text style={[styles.empty, { color: p.muted, fontFamily: p.display.italic }]}>Nothing written yet in the last {recentDays} days.</Text>
          </LedgerCard>
        ) : (
          <LedgerCard>
            <View>
              {entries.map((entry, index) => {
              const mood = MOOD_OPTIONS.find((m) => m.value === entry.mood);
              const ratio = completionRate(entry.done, entry.total);
              return (
                <View key={entry.date}>
                  {index > 0 ? <HDivider inset={64} /> : null}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${formatLong(entry.date)}`}
                    onPress={() => {
                      selectDay(entry.date);
                      const d = parseDateKey(entry.date);
                      if (d.getFullYear() !== cursor.year || d.getMonth() !== cursor.month) {
                        setCursor({ year: d.getFullYear(), month: d.getMonth() });
                      }
                    }}
                    style={({ pressed }) => [styles.entryRow, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <View style={[styles.dateBlock, { borderColor: p.glassBorder, backgroundColor: p.glassAccent }]}>
                      <Text style={[styles.dateMonth, { color: p.primary }]}>
                        {monthName(parseDateKey(entry.date).getMonth()).slice(0, 3).toUpperCase()}
                      </Text>
                      <Text style={[styles.dateNum, { color: p.foreground, fontFamily: p.display.semibold }]}>
                        {parseDateKey(entry.date).getDate()}
                      </Text>
                    </View>
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={styles.entryMeta}>
                        <Text style={{ color: p.foreground, fontSize: 14, fontWeight: "600" }}>
                          {entry.total > 0 ? `${entry.done}/${entry.total} habits` : "—"}
                        </Text>
                        <Text style={{ color: p.muted, fontSize: 13 }}>
                          · {entry.water} glasses {mood ? `· ${mood.emoji} ${mood.label}` : ""}
                        </Text>
                      </View>
                      {entry.note && entry.note.trim() ? (
                        <Text numberOfLines={2} style={{ color: p.muted, fontSize: 13, lineHeight: 18 }}>
                          {entry.note.trim()}
                        </Text>
                      ) : null}
                      <View style={[styles.miniBar, { backgroundColor: p.paperRule }]}>
                        <View style={[styles.miniFill, { width: `${ratio * 100}%`, backgroundColor: p.primary }]} />
                      </View>
                    </View>
                    <MaterialIcons name="chevron-right" size={20} color={p.muted} />
                  </Pressable>
                </View>
              );
              })}
            </View>
          </LedgerCard>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

function DayDetail({
  summary,
  date,
  onOpen,
}: {
  summary: DaySummary | undefined;
  date: string;
  onOpen: () => void;
}) {
  const p = usePalette();
  const mood = MOOD_OPTIONS.find((m) => m.value === summary?.mood);
  const ratio = summary ? completionRate(summary.done, summary.total) : 0;
  return (
    <LedgerCard marginRule>
      <View style={{ paddingLeft: 12, gap: 14 }}>
        <View>
          <Text style={{ color: p.foreground, fontSize: 20, fontFamily: p.display.medium }}>{formatLong(date)}</Text>
          <Text style={{ color: p.muted, fontSize: 13, marginTop: 2 }}>{formatShort(date)}</Text>
        </View>
        <View style={styles.statGrid}>
          <Stat label="Habits" value={summary && summary.total > 0 ? `${summary.done}/${summary.total}` : "—"} />
          <Stat label="Mood" value={mood ? `${mood.emoji} ${mood.label}` : "—"} />
          <Stat label="Water" value={`${summary?.water ?? 0}/${WATER_GOAL}`} />
        </View>
        <View style={[styles.bar, { backgroundColor: p.paperRule }]}>
          <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: p.primary }]} />
        </View>
        <View>
          <Text style={[styles.noteLabel, { color: p.muted }]}>NOTE</Text>
          <Text style={{ color: summary?.note?.trim() ? p.foreground : p.muted, fontSize: 15, lineHeight: 22 }}>
            {summary?.note?.trim() || "No note for this day."}
          </Text>
        </View>
        <GhostButton label="Open this day in Today" icon="edit-note" onPress={onOpen} />
      </View>
    </LedgerCard>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const p = usePalette();
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={{ color: p.muted, fontSize: 11, fontWeight: "600", letterSpacing: 1.2 }}>{label.toUpperCase()}</Text>
      <Text style={{ color: p.foreground, fontSize: 15, fontFamily: p.display.medium }}>{value}</Text>
    </View>
  );
}

/** Monday-start month grid; null marks leading/trailing blanks. */
function buildCells(monthStart: string, monthEnd: string): (string | null)[][] {
  const startDow = (parseDateKey(monthStart).getDay() + 6) % 7; // Mon = 0
  const days = rangeKeys(monthStart, monthEnd);
  const cells: (string | null)[] = [...Array(startDow).fill(null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 132, width: "100%", maxWidth: 560, alignSelf: "center" },
  title: { fontSize: 38, letterSpacing: -0.8, marginTop: 22 },
  subtitle: { fontSize: 15, marginTop: 2 },
  recentPicker: { flexDirection: "row", gap: 8, marginBottom: 12 },
  calHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  calTitle: { fontSize: 18 },
  weekRow: { flexDirection: "row" },
  weekLabel: { flex: 1, textAlign: "center", fontSize: 11, fontWeight: "600", marginBottom: 4 },
  cell: { flex: 1, alignItems: "center", paddingVertical: 3 },
  cellInner: {
    width: 38,
    height: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderWidth: 0,
    borderColor: "transparent",
  },
  cellNum: { fontSize: 15 },
  dot: { width: 22, height: 3, borderRadius: 2, overflow: "hidden" },
  dotFill: { height: 3 },
  empty: { fontSize: 15, lineHeight: 22 },
  entryRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  dateBlock: {
    width: 48,
    height: 52,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth * 2,
    alignItems: "center",
    justifyContent: "center",
  },
  dateMonth: { fontSize: 9, fontWeight: "700", letterSpacing: 1 },
  dateNum: { fontSize: 20 },
  entryMeta: { flexDirection: "row", flexWrap: "wrap", gap: 4, alignItems: "baseline" },
  miniBar: { height: 3, borderRadius: 2, overflow: "hidden", marginTop: 2 },
  miniFill: { height: 3 },
  statGrid: { flexDirection: "row", gap: 12 },
  bar: { height: 8, borderRadius: 4, overflow: "hidden" },
  fill: { height: 8 },
  noteLabel: { fontSize: 11, fontWeight: "600", letterSpacing: 1.2, marginBottom: 4 },
});
