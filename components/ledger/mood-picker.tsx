import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { tapHaptic } from "@/lib/haptics";
import { usePalette } from "@/lib/palette";
import { MOOD_OPTIONS } from "@/shared/tracker";

/** Five-level mood check-in with an optional one-word label. */
export function MoodPicker({
  mood,
  moodLabel,
  onChangeMood,
  onChangeLabel,
}: {
  mood: number | null;
  moodLabel: string | null;
  onChangeMood: (mood: number | null) => void;
  onChangeLabel: (label: string) => void;
}) {
  const p = usePalette();
  const [label, setLabel] = useState(moodLabel ?? "");
  const [lastMoodLabel, setLastMoodLabel] = useState(moodLabel);

  // Adopt server-side changes during render.
  if (moodLabel !== lastMoodLabel) {
    setLastMoodLabel(moodLabel);
    setLabel(moodLabel ?? "");
  }

  const selected = MOOD_OPTIONS.find((option) => option.value === mood);

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.row}>
        {MOOD_OPTIONS.map((option) => {
          const active = option.value === mood;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityLabel={`Mood: ${option.label}`}
              onPress={() => {
                tapHaptic();
                onChangeMood(active ? null : option.value);
              }}
              style={({ pressed }) => [
                styles.option,
                {
                  borderColor: active ? p.primary : p.border,
                  backgroundColor: active ? p.primary + "18" : "transparent",
                  transform: [{ scale: pressed ? 0.94 : active ? 1.04 : 1 }],
                },
              ]}
            >
              <Text style={styles.emoji}>{option.emoji}</Text>
              <Text style={[styles.label, { color: active ? p.primary : p.muted }]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {mood !== null ? (
        <TextInput
          value={label}
          onChangeText={setLabel}
          onBlur={() => {
            if (label.trim() !== (moodLabel ?? "")) onChangeLabel(label.trim());
          }}
          onSubmitEditing={() => onChangeLabel(label.trim())}
          placeholder={selected ? `Why "${selected.label.toLowerCase()}"? One word…` : "One word…"}
          placeholderTextColor={p.muted}
          maxLength={64}
          returnKeyType="done"
          style={[styles.input, { color: p.foreground, borderColor: p.border, fontFamily: p.display.italic }]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  option: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth * 2,
    gap: 4,
  },
  emoji: { fontSize: 24 },
  label: { fontSize: 11, fontWeight: "600" },
  input: {
    borderBottomWidth: StyleSheet.hairlineWidth * 2,
    paddingVertical: 8,
    fontSize: 16,
  },
});
