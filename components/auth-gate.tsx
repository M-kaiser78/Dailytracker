import { useEffect, useState } from "react";
import { ActivityIndicator, AppState, Platform, StyleSheet, Text, View } from "react-native";

import { PrimaryButton, SunriseMark, Wordmark } from "@/components/ledger/primitives";
import { useAuth } from "@/hooks/use-auth";
import { usePalette } from "@/lib/palette";
import { startOAuthLogin } from "@/constants/oauth";
import { todayKey, formatLong } from "@/shared/date";

function LoadingPaper() {
  const p = usePalette();
  return (
    <View style={[styles.full, { backgroundColor: p.background, justifyContent: "center" }]}>
      <Wordmark size={26} />
      <ActivityIndicator style={{ marginTop: 24 }} color={p.primary} />
    </View>
  );
}

export function LoginScreen() {
  const p = usePalette();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signIn = async () => {
    setError(null);
    setBusy(true);
    try {
      await startOAuthLogin();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start sign-in");
    } finally {
      if (Platform.OS === "web") setBusy(false);
    }
  };

  return (
    <View style={[styles.full, { backgroundColor: p.background, paddingHorizontal: 32, justifyContent: "center" }]}>
      <View pointerEvents="none" style={[styles.marginLine, { backgroundColor: p.primary + "40" }]} />
      <View style={{ gap: 8 }}>
        <SunriseMark size={54} />
        <Wordmark size={44} />
        <Text style={[styles.tagline, { color: p.foreground, fontFamily: p.display.italic }]}>
          Your day, in ink.
        </Text>
        <Text style={[styles.date, { color: p.muted }]}>{formatLong(todayKey())}</Text>
      </View>
      <Text style={[styles.body, { color: p.muted }]}>
        Check off habits, note your mood and water, and watch the days add up. Everything is saved to
        your account, so your ledger follows you to any device.
      </Text>
      <View style={{ marginTop: 32, gap: 14 }}>
        <PrimaryButton label={busy ? "Opening sign-in…" : "Sign in"} onPress={signIn} disabled={busy} fullWidth icon="login" />
        {error ? <Text style={[styles.error, { color: p.error }]}>{error}</Text> : null}
        <Text style={[styles.fine, { color: p.muted }]}>Sign-in opens in your browser and returns you here.</Text>
      </View>
    </View>
  );
}

/** Renders the app only for signed-in users; otherwise the login screen. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading, refresh } = useAuth();

  // After browser-based sign-in returns to the app, re-check the session.
  useEffect(() => {
    if (Platform.OS === "web" || user) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => sub.remove();
  }, [user, refresh]);

  if (loading) return <LoadingPaper />;
  if (!user) return <LoginScreen />;
  return <>{children}</>;
}

const styles = StyleSheet.create({
  full: { flex: 1 },
  marginLine: { position: "absolute", left: 22, top: 0, bottom: 0, width: 1 },
  tagline: { fontSize: 22, marginTop: 10 },
  date: { fontSize: 12, fontWeight: "600", letterSpacing: 1.4, textTransform: "uppercase" },
  body: { fontSize: 16, lineHeight: 24, marginTop: 24 },
  error: { fontSize: 14 },
  fine: { fontSize: 12 },
});
