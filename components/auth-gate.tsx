import { useEffect, useState } from "react";
import { ActivityIndicator, AppState, Platform, StyleSheet, Text, View } from "react-native";

import { GlassSurface } from "@/components/ledger/glass";
import { DaytrackMark, PrimaryButton, Wordmark } from "@/components/ledger/primitives";
import { ScreenContainer } from "@/components/screen-container";
import { useAuth } from "@/hooks/use-auth";
import { usePalette } from "@/lib/palette";
import { startOAuthLogin } from "@/constants/oauth";
import { todayKey, formatLong } from "@/shared/date";

function LoadingPaper() {
  const p = usePalette();
  return (
    <ScreenContainer edges={["top", "bottom", "left", "right"]} className="items-center justify-center">
      <GlassSurface style={styles.loadingSurface}>
        <Wordmark size={26} />
        <ActivityIndicator style={{ marginTop: 24 }} color={p.primary} />
      </GlassSurface>
    </ScreenContainer>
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
    <ScreenContainer edges={["top", "bottom", "left", "right"]} className="justify-center">
      <View style={styles.loginFrame}>
        <GlassSurface style={styles.loginCard} intensity={42}>
          <View style={{ gap: 8 }}>
            <DaytrackMark size={48} />
            <Wordmark size={38} />
            <Text style={[styles.tagline, { color: p.foreground, fontFamily: p.display.italic }]}>Your day, in ink.</Text>
            <Text style={[styles.date, { color: p.muted }]}>{formatLong(todayKey())}</Text>
          </View>
          <Text style={[styles.body, { color: p.muted }]}>
            Check off habits, note your mood and water, and watch the days add up. Everything is saved to
            your account, so your ledger follows you to any device.
          </Text>
          <View style={{ marginTop: 8, gap: 14 }}>
            <PrimaryButton label={busy ? "Opening sign-in…" : "Sign in"} onPress={signIn} disabled={busy} fullWidth icon="login" />
            {error ? <Text style={[styles.error, { color: p.error }]}>{error}</Text> : null}
            <Text style={[styles.fine, { color: p.muted }]}>Sign-in opens in your browser and returns you here.</Text>
          </View>
        </GlassSurface>
      </View>
    </ScreenContainer>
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
  loginFrame: { width: "100%", maxWidth: 480, alignSelf: "center", paddingHorizontal: 22 },
  loginCard: { gap: 18, padding: 26, borderRadius: 30 },
  loadingSurface: { alignItems: "center", padding: 28, borderRadius: 28, minWidth: 220 },
  tagline: { fontSize: 22, marginTop: 10 },
  date: { fontSize: 12, fontWeight: "600", letterSpacing: 1.4, textTransform: "uppercase" },
  body: { fontSize: 16, lineHeight: 24, marginTop: 24 },
  error: { fontSize: 14 },
  fine: { fontSize: 12 },
});
