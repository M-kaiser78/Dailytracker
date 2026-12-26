import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { GlassSurface } from "@/components/ledger/glass";
import { AuthGate } from "@/components/auth-gate";
import { ScreenContainer } from "@/components/screen-container";
import { usePalette } from "@/lib/palette";
import { trpc } from "@/lib/trpc";

type Role = "user" | "assistant";
type ChatMessage = { role: Role; content: string };

const MAX_MESSAGE_LENGTH = 600;
const MAX_RECENT_MESSAGES = 16;
const MAX_REQUEST_MESSAGES = 8;
const STARTERS = [
  "Help me make my habits feel easier this week.",
  "What’s one small routine I could build on?",
  "How can I get back on track after a missed day?",
];

function boundedHistory(messages: ChatMessage[]): ChatMessage[] {
  const recent = messages
    .slice(-MAX_RECENT_MESSAGES)
    .map(({ role, content }) => ({
      role,
      content: content.slice(0, MAX_MESSAGE_LENGTH),
    }));
  // Keep a full set of recent turns, starting with a user message where possible.
  if (recent[0]?.role === "assistant") recent.shift();
  return recent;
}

function boundedRequestHistory(messages: ChatMessage[]): ChatMessage[] {
  const recent = messages
    .slice(-MAX_REQUEST_MESSAGES)
    .map(({ role, content }) => ({
      role,
      content: content.slice(0, MAX_MESSAGE_LENGTH),
    }));
  if (recent[0]?.role === "assistant") recent.shift();
  return recent;
}

export default function CoachScreen() {
  const p = usePalette();
  const router = useRouter();
  const listRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [consented, setConsented] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [retryMessages, setRetryMessages] = useState<ChatMessage[] | null>(
    null,
  );
  const [requestFailed, setRequestFailed] = useState(false);
  const coachMutation = trpc.tracker.coachChat.useMutation({
    gcTime: 0,
    retry: false,
  });

  useEffect(() => {
    if (messages.length || coachMutation.isPending) {
      const timer = setTimeout(
        () => listRef.current?.scrollToEnd({ animated: true }),
        80,
      );
      return () => clearTimeout(timer);
    }
  }, [messages, coachMutation.isPending]);

  const sendMessages = async (outgoing: ChatMessage[]) => {
    const safeMessages = boundedRequestHistory(outgoing);
    setRetryMessages(safeMessages);
    setRequestFailed(false);
    try {
      const result = await coachMutation.mutateAsync({
        consent: true,
        messages: safeMessages,
      });
      const reply = result.reply.trim();
      if (!reply) throw new Error("empty_reply");
      setMessages((current) =>
        boundedHistory([
          ...current,
          { role: "assistant", content: reply.slice(0, MAX_MESSAGE_LENGTH) },
        ]),
      );
      setRetryMessages(null);
    } catch {
      setRequestFailed(true);
    }
  };

  const sendDraft = () => {
    const content = draft.trim().slice(0, MAX_MESSAGE_LENGTH);
    if (!content || coachMutation.isPending || !consented) return;
    Keyboard.dismiss();
    setDraft("");
    const outgoing = boundedHistory([...messages, { role: "user", content }]);
    setMessages(outgoing);
    void sendMessages(outgoing);
  };

  const selectStarter = (content: string) => {
    if (!consented || coachMutation.isPending) return;
    const outgoing = boundedHistory([
      ...messages,
      { role: "user", content: content.slice(0, MAX_MESSAGE_LENGTH) },
    ]);
    setMessages(outgoing);
    void sendMessages(outgoing);
  };

  const retry = () => {
    if (!retryMessages || coachMutation.isPending) return;
    void sendMessages(retryMessages);
  };

  const resetChat = () => {
    if (coachMutation.isPending) return;
    setMessages([]);
    setDraft("");
    setConsented(false);
    setRetryMessages(null);
    setRequestFailed(false);
    coachMutation.reset();
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/insights");
  };

  return (
    <AuthGate>
      <ScreenContainer edges={["top", "bottom", "left", "right"]}>
        <KeyboardAvoidingView
          style={styles.fill}
          behavior={
            Platform.OS === "ios"
              ? "padding"
              : Platform.OS === "android"
                ? "height"
                : undefined
          }
          keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
        >
          <View style={styles.screen}>
            <View style={styles.header}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                onPress={goBack}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.headerButton,
                  {
                    borderColor: p.glassBorder,
                    backgroundColor: p.glassFill,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <MaterialIcons
                  name="arrow-back"
                  size={22}
                  color={p.foreground}
                />
              </Pressable>
              <View style={styles.headerTitle}>
                <View
                  style={[styles.coachMark, { backgroundColor: p.glassAccent }]}
                >
                  <MaterialIcons
                    name="auto-awesome"
                    size={19}
                    color={p.primary}
                  />
                </View>
                <View>
                  <Text
                    style={[
                      styles.title,
                      { color: p.foreground, fontFamily: p.display.semibold },
                    ]}
                  >
                    Daytrack Coach
                  </Text>
                  <Text style={{ color: p.muted, fontSize: 12 }}>
                    Small steps, shaped around you
                  </Text>
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear chat and reset consent"
                accessibilityState={{ disabled: coachMutation.isPending }}
                disabled={coachMutation.isPending}
                onPress={resetChat}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.headerButton,
                  {
                    borderColor: p.glassBorder,
                    backgroundColor: p.glassFill,
                    opacity: coachMutation.isPending ? 0.4 : pressed ? 0.72 : 1,
                  },
                ]}
              >
                <MaterialIcons name="refresh" size={21} color={p.muted} />
              </Pressable>
            </View>

            <ScrollView
              ref={listRef}
              style={styles.messagesScroll}
              contentContainerStyle={styles.messagesContent}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={
                Platform.OS === "ios" ? "interactive" : "on-drag"
              }
              onContentSizeChange={() =>
                listRef.current?.scrollToEnd({ animated: true })
              }
            >
              {!consented ? (
                <GlassSurface
                  style={styles.consentCard}
                  intensity={38}
                  borderRadius={24}
                >
                  <View style={styles.consentHeading}>
                    <View
                      style={[
                        styles.consentIcon,
                        { backgroundColor: p.glassAccent },
                      ]}
                    >
                      <MaterialIcons
                        name="lock-outline"
                        size={20}
                        color={p.primary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.consentTitle,
                          {
                            color: p.foreground,
                            fontFamily: p.display.semibold,
                          },
                        ]}
                      >
                        Your choice, before we begin
                      </Text>
                      <Text
                        style={{
                          color: p.muted,
                          fontSize: 13,
                          lineHeight: 19,
                          marginTop: 4,
                        }}
                      >
                        Coach only sends a message after you choose to continue
                        and ask something.
                      </Text>
                    </View>
                  </View>
                  <View
                    style={[
                      styles.disclosureRule,
                      { backgroundColor: p.paperRule },
                    ]}
                  />
                  <Disclosure
                    icon="send"
                    text="Your message and a compact summary of your recent tracker activity (up to 7 days) go to Manus AI."
                    p={p}
                  />
                  <Disclosure
                    icon="notes"
                    text="Journal-note text is excluded. Daytrack does not persist this chat transcript; messages stay in memory on this screen."
                    p={p}
                  />
                  <Disclosure
                    icon="toll"
                    text="Each send or retry is a new AI request. It uses the project’s AI allowance and may use paid Webdev balance if that allowance is exhausted."
                    p={p}
                  />
                  <Disclosure
                    icon="health-and-safety"
                    text="This is general habit coaching, not medical or mental-health advice."
                    p={p}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="I understand and consent to send my messages to Manus AI"
                    onPress={() => setConsented(true)}
                    style={({ pressed }) => [
                      styles.consentButton,
                      {
                        backgroundColor: p.primary,
                        borderColor: p.glassHighlight,
                        opacity: pressed ? 0.84 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.consentButtonText,
                        { fontFamily: p.display.semibold },
                      ]}
                    >
                      I understand — continue
                    </Text>
                    <MaterialIcons
                      name="arrow-forward"
                      size={18}
                      color="#FFFFFF"
                    />
                  </Pressable>
                </GlassSurface>
              ) : (
                <>
                  {messages.length === 0 ? (
                    <View style={styles.welcome}>
                      <Text
                        style={[
                          styles.welcomeTitle,
                          {
                            color: p.foreground,
                            fontFamily: p.display.regular,
                          },
                        ]}
                      >
                        What would make this week feel a little easier?
                      </Text>
                      <Text
                        style={{
                          color: p.muted,
                          fontSize: 14,
                          lineHeight: 21,
                          marginTop: 8,
                        }}
                      >
                        Choose a starting point, or ask about a small next step.
                      </Text>
                      <View style={styles.starters}>
                        {STARTERS.map((prompt) => (
                          <Pressable
                            key={prompt}
                            accessibilityRole="button"
                            accessibilityLabel={`Ask Coach: ${prompt}`}
                            accessibilityState={{
                              disabled: coachMutation.isPending,
                            }}
                            disabled={coachMutation.isPending}
                            onPress={() => selectStarter(prompt)}
                            style={({ pressed }) => [
                              styles.starterPressable,
                              {
                                opacity: coachMutation.isPending
                                  ? 0.45
                                  : pressed
                                    ? 0.72
                                    : 1,
                              },
                            ]}
                          >
                            <GlassSurface
                              pointerEvents="none"
                              intensity={22}
                              borderRadius={17}
                              style={[
                                styles.starterCard,
                                { borderColor: p.glassBorder },
                              ]}
                            >
                              <Text
                                style={{
                                  flex: 1,
                                  color: p.foreground,
                                  fontSize: 14,
                                  lineHeight: 20,
                                }}
                              >
                                {prompt}
                              </Text>
                              <MaterialIcons
                                name="north-west"
                                size={17}
                                color={p.primary}
                              />
                            </GlassSurface>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  ) : (
                    <View style={styles.chat}>
                      {messages.map((message, index) => (
                        <View
                          key={`${index}-${message.role}`}
                          style={[
                            styles.messageRow,
                            message.role === "user"
                              ? styles.userRow
                              : styles.assistantRow,
                          ]}
                        >
                          {message.role === "assistant" ? (
                            <View
                              style={[
                                styles.smallMark,
                                { backgroundColor: p.glassAccent },
                              ]}
                            >
                              <MaterialIcons
                                name="auto-awesome"
                                size={14}
                                color={p.primary}
                              />
                            </View>
                          ) : null}
                          <GlassSurface
                            accessibilityLabel={`${message.role === "user" ? "You said" : "Coach replied"}: ${message.content}`}
                            style={[
                              styles.messageBubble,
                              message.role === "user"
                                ? {
                                    backgroundColor: p.primary,
                                    borderColor: p.glassHighlight,
                                  }
                                : { borderColor: p.glassBorder },
                            ]}
                            borderRadius={20}
                            intensity={message.role === "user" ? 12 : 28}
                          >
                            <Text
                              style={{
                                color:
                                  message.role === "user"
                                    ? "#FFFFFF"
                                    : p.foreground,
                                fontSize: 15,
                                lineHeight: 22,
                              }}
                            >
                              {message.content}
                            </Text>
                          </GlassSurface>
                        </View>
                      ))}
                      {coachMutation.isPending ? (
                        <View
                          accessibilityLiveRegion="polite"
                          accessibilityLabel="Coach is thinking"
                          style={[
                            styles.loadingRow,
                            {
                              borderColor: p.glassBorder,
                              backgroundColor: p.glassFill,
                            },
                          ]}
                        >
                          <ActivityIndicator size="small" color={p.primary} />
                          <Text style={{ color: p.muted, fontSize: 14 }}>
                            Thinking about a helpful next step…
                          </Text>
                        </View>
                      ) : null}
                      {requestFailed ? (
                        <GlassSurface
                          accessibilityLiveRegion="polite"
                          style={[
                            styles.errorCard,
                            { borderColor: p.glassBorder },
                          ]}
                          intensity={22}
                          borderRadius={18}
                        >
                          <MaterialIcons
                            name="cloud-off"
                            size={19}
                            color={p.muted}
                          />
                          <View style={{ flex: 1 }}>
                            <Text
                              style={{
                                color: p.foreground,
                                fontSize: 14,
                                fontWeight: "600",
                              }}
                            >
                              That didn’t go through.
                            </Text>
                            <Text
                              style={{
                                color: p.muted,
                                fontSize: 13,
                                lineHeight: 18,
                                marginTop: 3,
                              }}
                            >
                              Your message is still here. You can try sending it
                              again.
                            </Text>
                          </View>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Retry sending the same message"
                            accessibilityState={{
                              disabled: coachMutation.isPending,
                            }}
                            disabled={coachMutation.isPending}
                            onPress={retry}
                            hitSlop={6}
                            style={({ pressed }) => [
                              styles.retryButton,
                              {
                                backgroundColor: p.glassAccent,
                                opacity: pressed ? 0.7 : 1,
                              },
                            ]}
                          >
                            <Text
                              style={{
                                color: p.primary,
                                fontSize: 13,
                                fontWeight: "700",
                              }}
                            >
                              Retry
                            </Text>
                          </Pressable>
                        </GlassSurface>
                      ) : null}
                    </View>
                  )}
                </>
              )}
            </ScrollView>

            {consented ? (
              <View
                style={[styles.composerWrap, { borderColor: p.glassBorder }]}
              >
                <GlassSurface
                  style={styles.composer}
                  intensity={34}
                  borderRadius={24}
                >
                  <TextInput
                    accessibilityLabel="Message Daytrack Coach"
                    accessibilityHint="Messages are sent to Manus AI when you tap Send. Maximum 600 characters."
                    value={draft}
                    onChangeText={(value) =>
                      setDraft(value.slice(0, MAX_MESSAGE_LENGTH))
                    }
                    placeholder="Ask about a small next step…"
                    placeholderTextColor={p.muted}
                    multiline
                    maxLength={MAX_MESSAGE_LENGTH}
                    editable={!coachMutation.isPending && !requestFailed}
                    returnKeyType="default"
                    blurOnSubmit={false}
                    style={[styles.input, { color: p.foreground }]}
                    onSubmitEditing={sendDraft}
                    textAlignVertical="center"
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Send message"
                    accessibilityState={{
                      disabled:
                        !draft.trim() ||
                        coachMutation.isPending ||
                        requestFailed,
                    }}
                    disabled={
                      !draft.trim() || coachMutation.isPending || requestFailed
                    }
                    onPress={sendDraft}
                    style={({ pressed }) => [
                      styles.sendButton,
                      {
                        backgroundColor: p.primary,
                        opacity:
                          !draft.trim() ||
                          coachMutation.isPending ||
                          requestFailed
                            ? 0.45
                            : pressed
                              ? 0.82
                              : 1,
                      },
                    ]}
                  >
                    {coachMutation.isPending ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <MaterialIcons
                        name="arrow-upward"
                        size={22}
                        color="#FFFFFF"
                      />
                    )}
                  </Pressable>
                </GlassSurface>
                <Text
                  style={{
                    color: p.muted,
                    fontSize: 11,
                    marginTop: 6,
                    marginHorizontal: 8,
                  }}
                >
                  Up to 600 characters · chat isn’t saved
                </Text>
              </View>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </ScreenContainer>
    </AuthGate>
  );
}

function Disclosure({
  icon,
  text,
  p,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>["name"];
  text: string;
  p: ReturnType<typeof usePalette>;
}) {
  return (
    <View style={styles.disclosureRow}>
      <MaterialIcons name={icon} size={17} color={p.primary} />
      <Text
        style={{ flex: 1, color: p.foreground, fontSize: 13, lineHeight: 19 }}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  screen: { flex: 1, width: "100%", maxWidth: 640, alignSelf: "center" },
  header: {
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 12,
  },
  headerButton: {
    width: 42,
    height: 42,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  coachMark: {
    width: 38,
    height: 38,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 18, letterSpacing: -0.2 },
  messagesScroll: { flex: 1 },
  messagesContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 18,
    flexGrow: 1,
  },
  consentCard: { padding: 19 },
  consentHeading: { flexDirection: "row", alignItems: "flex-start", gap: 11 },
  consentIcon: {
    width: 38,
    height: 38,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  consentTitle: { fontSize: 18, lineHeight: 24 },
  disclosureRule: { height: StyleSheet.hairlineWidth, marginVertical: 15 },
  disclosureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 12,
  },
  consentButton: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingHorizontal: 16,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 5,
  },
  consentButtonText: { color: "#FFFFFF", fontSize: 15 },
  welcome: { paddingTop: 18, paddingBottom: 14 },
  welcomeTitle: { fontSize: 28, lineHeight: 35, letterSpacing: -0.55 },
  starters: { gap: 9, marginTop: 22 },
  starterPressable: { borderRadius: 17 },
  starterCard: {
    minHeight: 60,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  chat: { gap: 14, paddingVertical: 8 },
  messageRow: { flexDirection: "row", alignItems: "flex-end", gap: 7 },
  userRow: { justifyContent: "flex-end", paddingLeft: 34 },
  assistantRow: { justifyContent: "flex-start", paddingRight: 20 },
  smallMark: {
    width: 25,
    height: 25,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 3,
  },
  messageBubble: {
    maxWidth: "88%",
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  loadingRow: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginLeft: 32,
  },
  errorCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
  },
  retryButton: {
    minWidth: 54,
    minHeight: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  composerWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  composer: {
    minHeight: 54,
    maxHeight: 132,
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 6,
    paddingLeft: 15,
  },
  input: {
    flex: 1,
    maxHeight: 112,
    minHeight: 40,
    paddingVertical: 9,
    paddingRight: 8,
    fontSize: 15,
    lineHeight: 21,
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 5,
  },
});
