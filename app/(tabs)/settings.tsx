import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { AddHabitRow } from "@/components/ledger/habit-list";
import { GhostButton, HDivider, LedgerCard, SectionLabel, SunriseMark, Wordmark } from "@/components/ledger/primitives";
import { useSelectedDate } from "@/context/selected-date";
import { useAuth } from "@/hooks/use-auth";
import { useAddHabit, useRemoveHabit, useRenameHabit, useTrackerDay } from "@/hooks/use-tracker";
import { useThemeContext } from "@/lib/theme-provider";
import { tapHaptic } from "@/lib/haptics";
import { usePalette } from "@/lib/palette";

function confirmAsync(title: string, message: string, confirmLabel: string): Promise<boolean> {
  if (Platform.OS === "web") {
    return Promise.resolve(
      typeof window !== "undefined" ? window.confirm(`${title}\n\n${message}`) : false,
    );
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: confirmLabel, style: "destructive", onPress: () => resolve(true) },
    ]);
  });
}

export default function SettingsScreen() {
  const p = usePalette();
  const { user, logout } = useAuth();
  const { today } = useSelectedDate();
  const { colorScheme, setColorScheme } = useThemeContext();
  const day = useTrackerDay(today);
  const addHabit = useAddHabit();
  const renameHabit = useRenameHabit();
  const removeHabit = useRemoveHabit();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");

  const habits = (day.data?.habits ?? []).filter((h) => !h.archived);
  const initial = (user?.name ?? user?.email ?? "?").trim().charAt(0).toUpperCase();

  const saveRename = async (habitId: number) => {
    const name = editName.trim();
    setEditingId(null);
    if (name) await renameHabit.mutateAsync({ habitId, name });
  };

  const remove = async (habitId: number, name: string) => {
    const ok = await confirmAsync(
      `Remove "${name}"?`,
      "It disappears from your checklist. Days you already checked it stay in your history.",
      "Remove",
    );
    if (ok) removeHabit.mutate({ habitId });
  };

  const signOut = async () => {
    const ok = await confirmAsync("Sign out?", "Your logs stay safe on your account.", "Sign out");
    if (ok) await logout();
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Wordmark />
        <Text style={[styles.title, { color: p.foreground, fontFamily: p.display.regular }]}>You</Text>

        <View style={{ height: 20 }} />
        <LedgerCard>
          <View style={styles.profile}>
            <View style={[styles.avatar, { backgroundColor: p.primary }]}>
              <Text style={[styles.avatarText, { fontFamily: p.display.semibold }]}>{initial}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: p.foreground, fontSize: 18, fontFamily: p.display.medium }} numberOfLines={1}>
                {user?.name ?? "Signed in"}
              </Text>
              {user?.email ? (
                <Text style={{ color: p.muted, fontSize: 13 }} numberOfLines={1}>
                  {user.email}
                </Text>
              ) : null}
            </View>
          </View>
        </LedgerCard>

        <View style={{ height: 32 }} />
        <SectionLabel label="Your habits & tasks" />
        <LedgerCard marginRule>
          <View style={{ paddingLeft: 12 }}>
            {habits.map((habit, index) => (
              <View key={habit.id}>
                {index > 0 ? <HDivider inset={8} /> : null}
                {editingId === habit.id ? (
                  <View style={styles.manageRow}>
                    <TextInput
                      value={editName}
                      onChangeText={setEditName}
                      autoFocus
                      maxLength={120}
                      returnKeyType="done"
                      onSubmitEditing={() => saveRename(habit.id)}
                      onBlur={() => saveRename(habit.id)}
                      style={[styles.input, { color: p.foreground, borderColor: p.border }]}
                    />
                    <Pressable accessibilityLabel="Save name" onPress={() => saveRename(habit.id)} hitSlop={8}>
                      <MaterialIcons name="check" size={22} color={p.primary} />
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.manageRow}>
                    <Text style={{ flex: 1, color: p.foreground, fontSize: 16 }} numberOfLines={1}>
                      {habit.name}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Rename ${habit.name}`}
                      hitSlop={8}
                      onPress={() => {
                        tapHaptic();
                        setEditingId(habit.id);
                        setEditName(habit.name);
                      }}
                      style={styles.iconHit}
                    >
                      <MaterialIcons name="edit" size={20} color={p.muted} />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${habit.name}`}
                      hitSlop={8}
                      onPress={() => {
                        tapHaptic();
                        remove(habit.id, habit.name);
                      }}
                      style={styles.iconHit}
                    >
                      <MaterialIcons name="delete-outline" size={20} color={p.muted} />
                    </Pressable>
                  </View>
                )}
              </View>
            ))}
            {habits.length > 0 ? <HDivider inset={8} /> : null}
            <AddHabitRow onAdd={(name) => addHabit.mutateAsync({ name })} pending={addHabit.isPending} />
          </View>
        </LedgerCard>

        <View style={{ height: 32 }} />
        <SectionLabel label="Appearance" />
        <View style={styles.segment}>
          {(["light", "dark"] as const).map((scheme) => {
            const active = colorScheme === scheme;
            return (
              <Pressable
                key={scheme}
                accessibilityRole="button"
                accessibilityLabel={`${scheme} theme`}
                onPress={() => {
                  tapHaptic();
                  setColorScheme(scheme);
                }}
                style={({ pressed }) => [
                  styles.segmentItem,
                  {
                    backgroundColor: active ? p.foreground : "transparent",
                    borderColor: p.border,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <MaterialIcons
                  name={scheme === "light" ? "wb-sunny" : "nightlight-round"}
                  size={16}
                  color={active ? p.background : p.muted}
                />
                <Text style={{ color: active ? p.background : p.foreground, fontSize: 14, fontWeight: "500" }}>
                  {scheme === "light" ? "Paper" : "Ink"}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ height: 32 }} />
        <SectionLabel label="About" />
        <View style={styles.about}>
          <SunriseMark size={26} />
          <Text style={{ color: p.muted, fontSize: 14, lineHeight: 21 }}>
            daytrack keeps one ledger for your habits, mood, water and notes. Everything is saved to your
            account and synced across devices. Version 1.0.
          </Text>
        </View>

        <View style={{ marginTop: 28 }}>
          <GhostButton label="Sign out" icon="logout" tone="muted" onPress={signOut} />
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 48, width: "100%", maxWidth: 560, alignSelf: "center" },
  title: { fontSize: 38, letterSpacing: -0.8, marginTop: 22 },
  profile: { flexDirection: "row", alignItems: "center", gap: 14 },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#FFFDF8", fontSize: 22 },
  manageRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14 },
  input: { flex: 1, fontSize: 16, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth * 2 },
  iconHit: { padding: 2 },
  segment: { flexDirection: "row", gap: 10 },
  segmentItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  about: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
});
