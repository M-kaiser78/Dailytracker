import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useState } from "react";
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { LoadingSkeleton } from "@/components/ledger/loading-skeleton";
import { HDivider, LedgerCard, PageHeading, PrimaryButton, SectionLabel } from "@/components/ledger/primitives";
import { ScreenContainer } from "@/components/screen-container";
import { useAddMoneyTransaction, useMoneyTransactions, useUpdateMoneyTransaction } from "@/hooks/use-tracker";
import { useMinimumLoading } from "@/hooks/use-minimum-loading";
import { tapHaptic } from "@/lib/haptics";
import { usePalette } from "@/lib/palette";
import { formatLong, isValidDateKey, todayKey } from "@/shared/date";

type TransactionType = "income" | "expense";

const moneyFormat = new Intl.NumberFormat(undefined, { style: "currency", currency: "MYR" });

function formatMoney(amountCents: number) {
  return moneyFormat.format(amountCents / 100);
}

function parseAmountCents(value: string) {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
}

export default function MoneyScreen() {
  const p = usePalette();
  const transactions = useMoneyTransactions();
  const addTransaction = useAddMoneyTransaction();
  const updateTransaction = useUpdateMoneyTransaction();
  const showLoading = useMinimumLoading(transactions.isLoading, 300);
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [type, setType] = useState<TransactionType>("expense");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayKey());

  const items = transactions.data ?? [];
  const income = items.reduce((sum, item) => sum + (item.type === "income" ? item.amountCents : 0), 0);
  const expenses = items.reduce((sum, item) => sum + (item.type === "expense" ? item.amountCents : 0), 0);
  const balance = income - expenses;
  const isSaving = addTransaction.isPending || updateTransaction.isPending;
  const isEditing = editingId !== null;

  const closeComposer = () => {
    setComposerOpen(false);
    setEditingId(null);
    setDescription("");
    setAmount("");
    setDate(todayKey());
  };

  const openAddComposer = () => {
    setEditingId(null);
    setType("expense");
    setDescription("");
    setAmount("");
    setDate(todayKey());
    setComposerOpen(true);
  };

  const openEditComposer = (item: (typeof items)[number]) => {
    setEditingId(item.id);
    setType(item.type);
    setDescription(item.description);
    setAmount((item.amountCents / 100).toFixed(2));
    setDate(item.date);
    setComposerOpen(true);
  };

  const saveTransaction = async () => {
    const amountCents = parseAmountCents(amount);
    const cleanDescription = description.trim();
    if (!cleanDescription || cleanDescription.length > 100) {
      alertMessage("Add a description", "Enter a description up to 100 characters.");
      return;
    }
    if (amountCents === null) {
      alertMessage("Check the amount", "Enter an amount greater than zero with up to two decimal places.");
      return;
    }
    if (!isValidDateKey(date)) {
      alertMessage("Check the date", "Enter a valid date in YYYY-MM-DD format.");
      return;
    }

    try {
      const transaction = { description: cleanDescription, amountCents, type, date };
      if (editingId === null) {
        await addTransaction.mutateAsync(transaction);
      } else {
        await updateTransaction.mutateAsync({ id: editingId, transaction });
      }
      closeComposer();
    } catch (error) {
      alertMessage(isEditing ? "Couldn’t update transaction" : "Couldn’t save transaction", error instanceof Error ? error.message : "Try again.");
    }
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <PageHeading title="Money" subtitle="Keep track of income and spending." />
        <PrimaryButton label="Add transaction" icon="add" onPress={openAddComposer} />

        <View style={{ height: 24 }} />
        <LedgerCard style={styles.balanceCard}>
          <Text style={[styles.kicker, { color: p.muted }]}>CURRENT BALANCE · MYR</Text>
          <Text style={[styles.balance, { color: balance >= 0 ? p.success : p.error, fontFamily: p.display.regular }]}>
            {formatMoney(balance)}
          </Text>
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <MaterialIcons name="south-west" size={17} color={p.success} />
              <View>
                <Text style={{ color: p.muted, fontSize: 12 }}>Income</Text>
                <Text style={{ color: p.foreground, fontSize: 14, fontWeight: "600" }}>{formatMoney(income)}</Text>
              </View>
            </View>
            <View style={styles.summaryItem}>
              <MaterialIcons name="north-east" size={17} color={p.primary} />
              <View>
                <Text style={{ color: p.muted, fontSize: 12 }}>Expenses</Text>
                <Text style={{ color: p.foreground, fontSize: 14, fontWeight: "600" }}>{formatMoney(expenses)}</Text>
              </View>
            </View>
          </View>
        </LedgerCard>

        <View style={{ height: 30 }} />
        <SectionLabel label="Transactions" trailing={<Text style={{ color: p.muted, fontSize: 12 }}>{items.length}</Text>} />
        {showLoading && !transactions.error ? (
          <LoadingSkeleton kind="list" />
        ) : transactions.error ? (
          <LedgerCard>
            <Text style={{ color: p.error }}>Couldn’t load transactions.</Text>
            <Pressable onPress={() => transactions.refetch()} style={{ marginTop: 8 }}>
              <Text style={{ color: p.primary, fontWeight: "600" }}>Try again</Text>
            </Pressable>
          </LedgerCard>
        ) : items.length === 0 ? (
          <LedgerCard>
            <Text style={{ color: p.muted, fontFamily: p.display.italic }}>
              No transactions yet. Add income or an expense to get started.
            </Text>
          </LedgerCard>
        ) : (
          <LedgerCard style={styles.transactionCard}>
            {items.map((item, index) => {
              const isIncome = item.type === "income";
              return (
                <View key={item.id}>
                  {index > 0 ? <HDivider inset={46} /> : null}
                  <View style={styles.transactionRow}>
                    <View style={[styles.transactionIcon, { backgroundColor: isIncome ? `${p.success}18` : p.glassAccent }]}>
                      <MaterialIcons
                        name={isIncome ? "south-west" : "north-east"}
                        size={19}
                        color={isIncome ? p.success : p.primary}
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={1} style={{ color: p.foreground, fontSize: 15, fontWeight: "500" }}>
                        {item.description}
                      </Text>
                      <Text style={{ color: p.muted, fontSize: 12, marginTop: 3 }}>{formatLong(item.date)}</Text>
                    </View>
                    <View style={styles.transactionActions}>
                      <Text style={{ color: isIncome ? p.success : p.foreground, fontSize: 15, fontWeight: "600" }}>
                        {isIncome ? "+" : "−"}{formatMoney(item.amountCents)}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${item.description}`}
                        hitSlop={8}
                        onPress={() => openEditComposer(item)}
                        style={styles.editButton}
                      >
                        <MaterialIcons name="edit" size={14} color={p.primary} />
                        <Text style={{ color: p.primary, fontSize: 12, fontWeight: "600" }}>Edit</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            })}
          </LedgerCard>
        )}
      </ScrollView>

      <Modal
        visible={composerOpen}
        transparent
        animationType="slide"
        statusBarTranslucent={Platform.OS === "android"}
        onRequestClose={closeComposer}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={[styles.modalBackdrop, { backgroundColor: p.isDark ? "rgba(0,0,0,0.65)" : "rgba(21,24,34,0.4)" }]}
        >
          <Pressable accessibilityLabel="Close transaction form" onPress={closeComposer} style={StyleSheet.absoluteFill} />
          <View style={[styles.modalPanel, { backgroundColor: p.surface, borderColor: p.border }]}>
            <Text accessibilityRole="header" style={[styles.modalTitle, { color: p.foreground, fontFamily: p.display.semibold }]}>
              {isEditing ? "Edit transaction" : "Add transaction"}
            </Text>
            <View style={styles.typePicker}>
              {(["expense", "income"] as const).map((nextType) => {
                const selected = type === nextType;
                const label = nextType === "income" ? "Income" : "Expense";
                return (
                  <Pressable
                    key={nextType}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      tapHaptic();
                      setType(nextType);
                    }}
                    style={[
                      styles.typeButton,
                      {
                        backgroundColor: selected ? p.glassAccent : "transparent",
                        borderColor: selected ? p.primary : p.border,
                      },
                    ]}
                  >
                    <Text style={{ color: selected ? p.primary : p.muted, fontWeight: "600" }}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.fieldLabel, { color: p.muted }]}>Description</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="e.g. Groceries"
              placeholderTextColor={p.muted}
              maxLength={100}
              returnKeyType="next"
              style={[styles.input, { color: p.foreground, borderColor: p.border }]}
            />
            <Text style={[styles.fieldLabel, { color: p.muted }]}>Amount (MYR)</Text>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              placeholder="0.00"
              placeholderTextColor={p.muted}
              keyboardType="decimal-pad"
              returnKeyType="next"
              style={[styles.input, { color: p.foreground, borderColor: p.border }]}
            />
            <Text style={[styles.fieldLabel, { color: p.muted }]}>Date (YYYY-MM-DD)</Text>
            <TextInput
              value={date}
              onChangeText={setDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={p.muted}
              maxLength={10}
              autoCapitalize="none"
              returnKeyType="done"
              onSubmitEditing={saveTransaction}
              style={[styles.input, { color: p.foreground, borderColor: p.border }]}
            />
            <PrimaryButton
              label={isSaving ? (isEditing ? "Saving changes…" : "Saving…") : isEditing ? "Save changes" : "Save transaction"}
              onPress={() => void saveTransaction()}
              disabled={isSaving}
              fullWidth
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenContainer>
  );
}

function alertMessage(title: string, message: string) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 132, width: "100%", maxWidth: 560, alignSelf: "center" },
  balanceCard: { padding: 20 },
  kicker: { fontSize: 11, fontWeight: "600", letterSpacing: 1.2 },
  balance: { fontSize: 36, lineHeight: 44, letterSpacing: -0.5, marginTop: 8 },
  summaryRow: { flexDirection: "row", gap: 20, marginTop: 18 },
  summaryItem: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  transactionCard: { paddingVertical: 4, paddingHorizontal: 14 },
  transactionRow: { minHeight: 72, flexDirection: "row", alignItems: "center", gap: 12 },
  transactionIcon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  transactionActions: { alignItems: "flex-end", justifyContent: "center", gap: 5 },
  editButton: { minHeight: 26, flexDirection: "row", alignItems: "center", gap: 4 },
  modalBackdrop: { flex: 1, justifyContent: "flex-end", padding: 12 },
  modalPanel: { width: "100%", maxWidth: 560, alignSelf: "center", padding: 22, borderWidth: StyleSheet.hairlineWidth, borderRadius: 28, gap: 12 },
  modalTitle: { fontSize: 22, lineHeight: 28, marginBottom: 2 },
  typePicker: { flexDirection: "row", gap: 10, marginBottom: 4 },
  typeButton: { flex: 1, minHeight: 44, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center" },
  fieldLabel: { fontSize: 13, fontWeight: "600", marginTop: 4 },
  input: { minHeight: 48, borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, paddingHorizontal: 14, fontSize: 16 },
});
