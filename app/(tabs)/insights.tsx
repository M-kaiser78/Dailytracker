import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { GlassChip, GlassSurface } from "@/components/ledger/glass";
import { HDivider, LedgerCard, SectionLabel, Wordmark } from "@/components/ledger/primitives";
import { ProgressRing } from "@/components/ledger/progress-ring";
import { usePalette } from "@/lib/palette";
import { trpc } from "@/lib/trpc";
import { weekdayShort } from "@/shared/date";
import {
  MOOD_MAX,
  MOOD_OPTIONS,
  WATER_GOAL,
  averageCompletion,
  averageMood,
  averageWater,
} from "@/shared/tracker";

export default function InsightsScreen() {
  const p = usePalette();
  const router = useRouter();
  const [period, setPeriod] = useState<7 | 30 | 90>(7);
  const stats = trpc.tracker.stats.useQuery({ days: period });

  if (stats.isLoading || !stats.data) {
    return (
      <ScreenContainer className="items-center justify-center">
        {stats.error ? (
          <Text style={{ color: p.error }}>Couldn’t load insights.</Text>
        ) : (
          <ActivityIndicator color={p.primary} />
        )}
      </ScreenContainer>
    );
  }

  const all = stats.data.days;
  const week = all.slice(-7);
  const periodRate = averageCompletion(all);
  const moodAvg = averageMood(all);
  const waterAvg = averageWater(week);
  const maxStreak = stats.data.habitStreaks.reduce((m, h) => Math.max(m, h.streak.best), 0);
  const moodLabel = moodAvg === null ? null : MOOD_OPTIONS[Math.round(moodAvg) - 1];
  const bestDay = [...all].sort((a, b) => b.done / Math.max(b.total, 1) - a.done / Math.max(a.total, 1))[0];

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.content}>
        <Wordmark />
        <Text style={[styles.title, { color: p.foreground, fontFamily: p.display.regular }]}>Insights</Text>
        <Text style={[styles.subtitle, { color: p.muted }]}>Patterns across your scheduled routines.</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open Daytrack Coach, an optional AI habit coach"
          onPress={() => router.push("/coach")}
          style={({ pressed }) => [styles.coachEntryPress, { opacity: pressed ? 0.84 : 1 }]}
        >
          <GlassSurface pointerEvents="none" style={styles.coachEntry} intensity={40} borderRadius={22}>
            <View style={[styles.coachEntryIcon, { backgroundColor: p.glassAccent }]}>
              <MaterialIcons name="auto-awesome" size={21} color={p.primary} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ color: p.foreground, fontSize: 16, fontFamily: p.display.semibold }}>Meet Daytrack Coach</Text>
              <Text style={{ color: p.muted, fontSize: 13, lineHeight: 18 }}>Optional AI ideas for your next small step</Text>
            </View>
            <MaterialIcons name="arrow-forward-ios" size={16} color={p.primary} />
          </GlassSurface>
        </Pressable>

        <View style={styles.periodPicker}>
          {([7, 30, 90] as const).map((days) => (
            <GlassChip
              key={days}
              label={`${days} days`}
              selected={period === days}
              onPress={() => setPeriod(days)}
              style={{ flex: 1 }}
            />
          ))}
        </View>

        <View style={{ height: 24 }} />
        <LedgerCard marginRule>
          <View style={[styles.summaryRow, { paddingLeft: 12 }]}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={[styles.cardKicker, { color: p.muted }]}>{`LAST ${period} DAYS`}</Text>
              <Text style={[styles.bigNumber, { color: p.foreground, fontFamily: p.display.regular }]}>
                {Math.round(periodRate * 100)}%
              </Text>
              <Text style={{ color: p.muted, fontSize: 14 }}>
                of scheduled habit occurrences completed.
              </Text>
              {bestDay && bestDay.done > 0 ? (
                <Text style={{ color: p.primary, fontSize: 13, marginTop: 4, fontFamily: p.display.italic }}>
                  Best day: {weekdayShort(bestDay.date)} ({bestDay.done}/{bestDay.total})
                </Text>
              ) : (
                <Text style={{ color: p.muted, fontSize: 13, marginTop: 4 }}>Tick your first box to begin.</Text>
              )}
            </View>
            <ProgressRing progress={periodRate} size={92} stroke={8} label={`${Math.round(periodRate * 100)}`} />
          </View>
        </LedgerCard>

        <View style={{ height: 32 }} />
        <SectionLabel label="Completion by day" />
        <LedgerCard style={styles.chartCard}>
          <View style={styles.barChart}>
            {all.map((day) => {
              const ratio = day.total > 0 ? day.done / day.total : 0;
              return (
                <View key={day.date} style={styles.barCol}>
                  <View style={[styles.barTrack, { backgroundColor: p.paperRule }]}>
                    <View style={[styles.barFill, { height: `${Math.max(ratio * 100, 3)}%`, backgroundColor: p.primary }]} />
                  </View>
                  <Text style={{ color: p.muted, fontSize: 10, marginTop: 6 }}>{weekdayShort(day.date)[0]}</Text>
                </View>
              );
            })}
          </View>
        </LedgerCard>

        <View style={{ height: 32 }} />
        <SectionLabel label="Mood trend" />
        <LedgerCard style={styles.chartCard}>
          <View style={styles.barChart}>
            {all.map((day) => {
              const h = day.mood ? (day.mood / MOOD_MAX) * 100 : 3;
              return (
                <View key={day.date} style={styles.barCol}>
                  <View style={[styles.barTrack, { backgroundColor: p.paperRule, height: 84 }]}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          height: `${h}%`,
                          backgroundColor: day.mood ? p.foreground : "transparent",
                          opacity: day.mood ? 0.35 + day.mood * 0.13 : 0,
                        },
                      ]}
                    />
                  </View>
                  <Text style={{ color: p.muted, fontSize: 10, marginTop: 6 }}>{weekdayShort(day.date)[0]}</Text>
                </View>
              );
            })}
          </View>
          <Text style={{ color: p.muted, fontSize: 13, marginTop: 12 }}>
            {moodLabel
              ? `Most days averaged "${moodLabel.label.toLowerCase()}" ${moodLabel.emoji} (${moodAvg!.toFixed(1)} / 5)`
              : "No moods logged yet."}
          </Text>
        </LedgerCard>

        <View style={{ height: 32 }} />
        <SectionLabel label="Habit streaks" />
        <LedgerCard marginRule>
          <View style={{ paddingLeft: 12 }}>
            {stats.data.habitStreaks.length === 0 ? (
              <Text style={{ color: p.muted }}>Add a habit to start a streak.</Text>
            ) : (
              stats.data.habitStreaks.map((habit, index) => (
                <View key={habit.id}>
                  {index > 0 ? <HDivider /> : null}
                  <View style={styles.streakRow}>
                    <MaterialIcons
                      name="local-fire-department"
                      size={20}
                      color={habit.streak.current > 0 ? p.primary : p.paperRule}
                    />
                    <Text style={{ flex: 1, color: p.foreground, fontSize: 15 }} numberOfLines={1}>
                      {habit.name}
                    </Text>
                    <Text style={{ color: p.foreground, fontFamily: p.display.semibold, fontSize: 16 }}>
                      {habit.streak.current}d
                    </Text>
                    <Text style={{ color: p.muted, fontSize: 12, width: 64, textAlign: "right" }}>
                      best {habit.streak.best}d
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </LedgerCard>

        <View style={{ height: 32 }} />
        <View style={styles.tileRow}>
          <LedgerCard style={{ flex: 1 }}>
            <Text style={[styles.cardKicker, { color: p.muted }]}>WATER / DAY</Text>
            <Text style={[styles.tileNumber, { color: p.foreground, fontFamily: p.display.regular }]}>
              {waterAvg.toFixed(1)}
            </Text>
            <Text style={{ color: p.muted, fontSize: 13 }}>of {WATER_GOAL} glasses this week</Text>
          </LedgerCard>
          <LedgerCard style={{ flex: 1 }}>
            <Text style={[styles.cardKicker, { color: p.muted }]}>LONGEST STREAK</Text>
            <Text style={[styles.tileNumber, { color: p.foreground, fontFamily: p.display.regular }]}>{maxStreak}</Text>
            <Text style={{ color: p.muted, fontSize: 13 }}>days in a row</Text>
          </LedgerCard>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 132, width: "100%", maxWidth: 560, alignSelf: "center" },
  title: { fontSize: 38, letterSpacing: -0.8, marginTop: 22 },
  subtitle: { fontSize: 15, marginTop: 2 },
  coachEntryPress: { marginTop: 18, borderRadius: 22 },
  coachEntry: { minHeight: 82, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 15, paddingVertical: 14 },
  coachEntryIcon: { width: 42, height: 42, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  periodPicker: { flexDirection: "row", gap: 8, marginTop: 18 },
  chartCard: { padding: 16 },
  summaryRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardKicker: { fontSize: 11, fontWeight: "600", letterSpacing: 1.4 },
  bigNumber: { fontSize: 52, lineHeight: 58, letterSpacing: -1 },
  barChart: { flexDirection: "row", gap: 4, alignItems: "flex-end" },
  barCol: { flex: 1, alignItems: "center" },
  barTrack: { width: "100%", height: 64, borderRadius: 6, overflow: "hidden", justifyContent: "flex-end" },
  barFill: { width: "100%", borderRadius: 6 },
  streakRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 },
  tileRow: { flexDirection: "row", gap: 12 },
  tileNumber: { fontSize: 40, lineHeight: 48 },
});
