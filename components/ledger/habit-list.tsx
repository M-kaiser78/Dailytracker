import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { tapHaptic } from "@/lib/haptics";
import { usePalette } from "@/lib/palette";

export type DayHabit = {
  id: number;
  name: string;
  done: boolean;
  archived: boolean;
  streak: { current: number; best: number };
};

function CheckCircle({ done, delay = 0 }: { done: boolean; delay?: number }) {
  const p = usePalette();
  return (
    <Animated.View
      entering={FadeInDown.duration(160).delay(delay)}
      style={[
        styles.check,
        {
          borderColor: done ? p.primary : p.foreground + "55",
          backgroundColor: done ? p.primary : "transparent",
        },
      ]}
    >
      {done ? <MaterialIcons name="check" size={16} color="#FFFDF8" /> : null}
    </Animated.View>
  );
}

function StreakChip({ current, best }: { current: number; best: number }) {
  const p = usePalette();
  if (current === 0 && best === 0) return null;
  return (
    <View style={[styles.chipRow, { backgroundColor: p.glassAccent }]}>
      <MaterialIcons name="local-fire-department" size={13} color={current > 0 ? p.primary : p.muted} />
      <Text style={[styles.chip, { color: current > 0 ? p.primary : p.muted }]}>
        {current}d · best {best}d
      </Text>
    </View>
  );
}

export function HabitRow({
  habit,
  onToggle,
  busy,
}: {
  habit: DayHabit;
  onToggle: () => void;
  busy?: boolean;
}) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: habit.done }}
      accessibilityLabel={habit.name}
      onPress={() => {
        tapHaptic();
        onToggle();
      }}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.65 : 1 }]}
    >
      <View style={{ opacity: busy ? 0.6 : 1 }}>
        <CheckCircle done={habit.done} />
      </View>
      <View style={styles.rowText}>
        <Text
          style={[
            styles.name,
            {
              color: habit.done ? p.muted : p.foreground,
              textDecorationLine: habit.done ? "line-through" : "none",
              textDecorationColor: p.muted,
            },
          ]}
          numberOfLines={2}
        >
          {habit.name}
        </Text>
        <StreakChip current={habit.streak.current} best={habit.streak.best} />
      </View>
    </Pressable>
  );
}

/** Inline "add habit" row that expands into a text field. */
export function AddHabitRow({
  onAdd,
  pending,
}: {
  onAdd: (name: string) => Promise<unknown> | void;
  pending?: boolean;
}) {
  const p = usePalette();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setOpen(false);
      return;
    }
    await onAdd(trimmed);
    setName("");
    inputRef.current?.focus();
  };

  if (!open) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add a habit"
        onPress={() => {
          tapHaptic();
          setOpen(true);
        }}
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
      >
        <View style={[styles.check, { borderColor: "transparent" }]}>
          <MaterialIcons name="add" size={20} color={p.primary} />
        </View>
        <Text style={[styles.name, { color: p.primary }]}>Add a habit or task</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.row}>
      <View style={[styles.check, { borderColor: p.primary }]}>
        {pending ? <ActivityIndicator size="small" color={p.primary} /> : null}
      </View>
      <TextInput
        ref={inputRef}
        value={name}
        onChangeText={setName}
        placeholder="e.g. Write 3 lines"
        placeholderTextColor={p.muted}
        maxLength={120}
        returnKeyType="done"
        blurOnSubmit={false}
        onSubmitEditing={submit}
        onBlur={() => {
          if (!name.trim()) setOpen(false);
        }}
        style={[styles.name, styles.input, { color: p.foreground, borderColor: p.border }]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Save habit"
        onPress={submit}
        hitSlop={8}
        style={styles.done}
      >
        <Text style={[styles.doneText, { color: p.primary }]}>Add</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 13,
  },
  rowText: { flex: 1, gap: 3 },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.8,
    alignItems: "center",
    justifyContent: "center",
  },
  name: { fontSize: 16, flexShrink: 1 },
  chipRow: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10 },
  chip: { fontSize: 12, fontWeight: "600" },
  input: { flex: 1, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth * 2 },
  done: { paddingHorizontal: 6, paddingVertical: 4 },
  doneText: { fontSize: 15, fontWeight: "600" },
});
