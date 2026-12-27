import { useHostedAuth } from "@clerk/expo/hosted-auth";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";

import { ClerkWebSignIn } from "@/components/clerk-web-sign-in";
import { LedgerCard, Wordmark } from "@/components/ledger/primitives";
import { ScreenContainer } from "@/components/screen-container";
import { useAuth } from "@/hooks/use-auth";
import { usePalette } from "@/lib/palette";
import { todayKey, formatLong } from "@/shared/date";

function LoadingPaper() {
  const p = usePalette();
  return (
    <ScreenContainer edges={["top", "bottom", "left", "right"]} className="items-center justify-center">
      <LedgerCard style={styles.loadingSurface}>
        <Wordmark size={26} />
        <ActivityIndicator style={{ marginTop: 24 }} color={p.primary} />
      </LedgerCard>
    </ScreenContainer>
  );
}

function LoginScreen({
  busy,
  error,
  isAndroid,
  onSignIn,
}: {
  busy: boolean;
  error: string | null;
  isAndroid: boolean;
  onSignIn: () => void;
}) {
  const p = usePalette();
  return (
    <ScreenContainer edges={["top", "bottom", "left", "right"]} className="justify-center">
      <View style={styles.loginFrame}>
        <LedgerCard style={styles.loginCard}>
          <View style={{ gap: 8 }}>
            <Wordmark size={38} />
            <Text style={[styles.tagline, { color: p.foreground, fontFamily: p.display.italic }]}>Your day, in ink.</Text>
            <Text style={[styles.date, { color: p.muted }]}>{formatLong(todayKey())}</Text>
          </View>
          <Text style={[styles.body, { color: p.muted }]}>
            Check off habits, note your mood and water, and watch the days add up. Your private account keeps
            your tracker synced across devices.
          </Text>
          <View style={{ marginTop: 8, gap: 14 }}>
            {Platform.OS === "web" ? (
              <ClerkWebSignIn />
            ) : busy ? (
              <View style={styles.signInProgress} accessibilityLiveRegion="polite">
                <ActivityIndicator color={p.primary} />
                <Text style={[styles.fine, { color: p.muted }]}>Opening secure account sign-in…</Text>
              </View>
            ) : (
              <Text accessibilityRole="button" onPress={onSignIn} style={[styles.nativeButton, { backgroundColor: p.primary }]}>
                {isAndroid ? "Try account sign-in again" : "Sign in"}
              </Text>
            )}
            {error ? <Text style={[styles.error, { color: p.error }]}>{error}</Text> : null}
            {Platform.OS !== "web" ? (
              <Text style={[styles.fine, { color: p.muted }]}>
                After you sign in once, Daytrack remembers your account and opens directly next time.
              </Text>
            ) : null}
          </View>
        </LedgerCard>
      </View>
    </ScreenContainer>
  );
}

/** Uses Clerk for app sign-in; Android opens hosted sign-in automatically on a signed-out launch. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { startHostedAuth } = useHostedAuth();
  const [autoSignInAttempted, setAutoSignInAttempted] = useState(false);
  const [signInBusy, setSignInBusy] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  const openSignIn = useCallback(async () => {
    setSignInError(null);
    setSignInBusy(true);
    try {
      const result = await startHostedAuth({ mode: "sign-in" });
      setSignInBusy(false);
      if (!result.createdSessionId) setSignInError("Sign-in was closed before it finished. Try again when you’re ready.");
    } catch {
      setSignInBusy(false);
      setSignInError("Couldn't open secure account sign-in. Please try again.");
    }
  }, [startHostedAuth]);

  useEffect(() => {
    if (Platform.OS !== "android" || loading || user || autoSignInAttempted) return;
    setAutoSignInAttempted(true);
    void openSignIn();
  }, [autoSignInAttempted, loading, openSignIn, user]);

  if (loading) return <LoadingPaper />;
  if (!user) {
    const launchingAutomatically = Platform.OS === "android" && !autoSignInAttempted;
    return (
      <LoginScreen
        busy={signInBusy || launchingAutomatically}
        error={signInError}
        isAndroid={Platform.OS === "android"}
        onSignIn={() => void openSignIn()}
      />
    );
  }
  return <>{children}</>;
}

const styles = StyleSheet.create({
  loginFrame: { width: "100%", maxWidth: 480, alignSelf: "center", paddingHorizontal: 22 },
  loginCard: { gap: 18, padding: 26, borderRadius: 30 },
  loadingSurface: { alignItems: "center", padding: 28, borderRadius: 28, minWidth: 220 },
  signInProgress: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  nativeButton: { overflow: "hidden", borderRadius: 18, paddingHorizontal: 20, paddingVertical: 14, color: "#FFFFFF", textAlign: "center", fontWeight: "700" },
  tagline: { fontSize: 22, marginTop: 10 },
  date: { fontSize: 12, fontWeight: "600", letterSpacing: 1.4, textTransform: "uppercase" },
  body: { fontSize: 16, lineHeight: 24, marginTop: 24 },
  error: { fontSize: 14 },
  fine: { fontSize: 12, lineHeight: 17, textAlign: "center" },
});
