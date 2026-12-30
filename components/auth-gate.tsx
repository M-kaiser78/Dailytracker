import { useHostedAuth } from "@clerk/expo/hosted-auth";
import { useCallback, useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";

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
  busyMode,
  error,
  onSignIn,
  onSignUp,
}: {
  busy: boolean;
  busyMode: "sign-in" | "sign-up" | null;
  error: string | null;
  onSignIn: () => void;
  onSignUp: () => void;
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
            ) : (
              <>
                {busy ? (
                  <View style={styles.signInProgress} accessibilityLiveRegion="polite">
                    <ActivityIndicator color={p.primary} />
                    <Text style={[styles.fine, { color: p.muted }]}>Opening secure account {busyMode === "sign-up" ? "sign-up" : "sign-in"}…</Text>
                  </View>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={onSignIn}
                  style={[styles.nativeButton, { backgroundColor: p.primary, opacity: busy ? 0.6 : 1 }]}
                >
                  <Text style={styles.nativeButtonText}>Sign in</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={onSignUp}
                  style={[styles.secondaryButton, { borderColor: p.primary, opacity: busy ? 0.6 : 1 }]}
                >
                  <Text style={[styles.secondaryButtonText, { color: p.primary }]}>Create account</Text>
                </Pressable>
              </>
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

/** Uses Clerk's hosted Account Portal for native sign-in and sign-up. */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { startHostedAuth } = useHostedAuth();
  const [signInBusy, setSignInBusy] = useState(false);
  const [busyMode, setBusyMode] = useState<"sign-in" | "sign-up" | null>(null);
  const [signInError, setSignInError] = useState<string | null>(null);

  const openAuth = useCallback(async (mode: "sign-in" | "sign-up") => {
    setSignInError(null);
    setSignInBusy(true);
    setBusyMode(mode);
    try {
      const result = await startHostedAuth({ mode });
      if (!result.createdSessionId) {
        setSignInError(`${mode === "sign-up" ? "Sign-up" : "Sign-in"} was closed before it finished. Try again when you’re ready.`);
      }
    } catch {
      setSignInError(`Couldn't open account ${mode === "sign-up" ? "sign-up" : "sign-in"}. Check your connection and try again.`);
    } finally {
      setSignInBusy(false);
      setBusyMode(null);
    }
  }, [startHostedAuth]);

  if (loading) return <LoadingPaper />;
  if (!user) {
    return (
      <LoginScreen
        busy={signInBusy}
        busyMode={busyMode}
        error={signInError}
        onSignIn={() => void openAuth("sign-in")}
        onSignUp={() => void openAuth("sign-up")}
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
  nativeButton: { overflow: "hidden", borderRadius: 18, paddingHorizontal: 20, paddingVertical: 14 },
  nativeButtonText: { color: "#FFFFFF", textAlign: "center", fontWeight: "700" },
  secondaryButton: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 20, paddingVertical: 13 },
  secondaryButtonText: { textAlign: "center", fontWeight: "700" },
  tagline: { fontSize: 22, marginTop: 10 },
  date: { fontSize: 12, fontWeight: "600", letterSpacing: 1.4, textTransform: "uppercase" },
  body: { fontSize: 16, lineHeight: 24, marginTop: 24 },
  error: { fontSize: 14 },
  fine: { fontSize: 12, lineHeight: 17, textAlign: "center" },
});
