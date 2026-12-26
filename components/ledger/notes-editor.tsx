import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { GlassSurface } from "@/components/ledger/glass";
import { usePalette } from "@/lib/palette";

/** Ruled-paper notes field that saves on blur with a quiet status line. */
export function NotesEditor({
  value,
  onSave,
  saving,
}: {
  value: string;
  onSave: (note: string) => void;
  saving?: boolean;
}) {
  const p = usePalette();
  const [text, setText] = useState(value);
  const [status, setStatus] = useState<"idle" | "dirty" | "saved">("idle");
  const [lastValue, setLastValue] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Adopt server-side changes (e.g. switching days) during render.
  if (value !== lastValue) {
    setLastValue(value);
    setText(value);
    setStatus("idle");
  }

  const commit = (next: string) => {
    if (timer.current) clearTimeout(timer.current);
    if (next === value) {
      setStatus("idle");
      return;
    }
    onSave(next);
    setStatus("saved");
  };

  const onChange = (next: string) => {
    setText(next);
    setStatus("dirty");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => commit(next), 1200);
  };

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const lines = Math.max(4, text.split("\n").length + 1);

  return (
    <View>
      <GlassSurface style={[styles.paper, { borderColor: p.glassBorder }]} borderRadius={18} intensity={30}>
        {Array.from({ length: lines + 1 }).map((_, i) => (
          <View
            key={i}
            pointerEvents="none"
            style={[styles.rule, { top: 30 + i * 28, backgroundColor: p.primary + "22" }]}
          />
        ))}
        <View pointerEvents="none" style={[styles.margin, { backgroundColor: p.primary + "40" }]} />
        <TextInput
          value={text}
          onChangeText={onChange}
          onBlur={() => commit(text)}
          multiline
          placeholder="A line or two about today…"
          placeholderTextColor={p.muted}
          maxLength={4000}
          textAlignVertical="top"
          style={[styles.input, { color: p.foreground, height: 28 * lines + 18 }]}
        />
      </GlassSurface>
      <Text style={[styles.status, { color: p.muted }]}>
        {saving ? "Saving…" : status === "saved" ? "Saved to your ledger" : status === "dirty" ? "Writing…" : " "}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth * 2, overflow: "hidden" },
  rule: { position: "absolute", left: 0, right: 0, height: StyleSheet.hairlineWidth * 2 },
  margin: { position: "absolute", top: 0, bottom: 0, left: 38, width: 1 },
  input: { paddingHorizontal: 48, paddingTop: 12, fontSize: 16, lineHeight: 28 },
  status: { fontSize: 12, marginTop: 6, marginLeft: 4, minHeight: 16 },
});
