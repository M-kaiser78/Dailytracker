import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import Svg, { Circle, G, Path } from "react-native-svg";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Animated, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { LoadingSkeleton } from "@/components/ledger/loading-skeleton";
import { HDivider, LedgerCard, PageHeading, PrimaryButton, SectionLabel } from "@/components/ledger/primitives";
import { ScreenContainer } from "@/components/screen-container";
import {
  useAddMoneyTransaction,
  useDeleteMoneyTransaction,
  useExchangeRates,
  useMoneyCurrency,
  useMoneyTransactions,
  useSetMoneyCurrency,
  useUpdateMoneyTransaction,
} from "@/hooks/use-tracker";
import { useMinimumLoading } from "@/hooks/use-minimum-loading";
import { tapHaptic } from "@/lib/haptics";
import { usePalette } from "@/lib/palette";
import { formatLong, isValidDateKey, todayKey } from "@/shared/date";
import {
  amountInputValue,
  convertMinorUnits,
  currencyDigits,
  formatCurrencyMinorUnits,
  parseAmountMinorUnits,
  SUPPORTED_CURRENCY_CODES,
} from "@/shared/currency";

type TransactionType = "income" | "expense";

const currencyNames = typeof Intl.DisplayNames === "undefined"
  ? null
  : new Intl.DisplayNames(undefined, { type: "currency" });
const SWIPE_ACTION_WIDTH = 144;

export default function MoneyScreen() {
  const p = usePalette();
  const transactions = useMoneyTransactions();
  const currency = useMoneyCurrency();
  const rates = useExchangeRates();
  const setCurrency = useSetMoneyCurrency();
  const addTransaction = useAddMoneyTransaction();
  const deleteTransaction = useDeleteMoneyTransaction();
  const updateTransaction = useUpdateMoneyTransaction();
  const showLoading = useMinimumLoading(transactions.isLoading, 300);
  const [composerOpen, setComposerOpen] = useState(false);
  const [currencyPickerOpen, setCurrencyPickerOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [openTransactionId, setOpenTransactionId] = useState<number | null>(null);
  const [type, setType] = useState<TransactionType>("expense");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [composerCurrency, setComposerCurrency] = useState("MYR");
  const [date, setDate] = useState(todayKey());
  const [currencySearch, setCurrencySearch] = useState("");
  const handleTransactionOpen = useCallback((id: number | null) => setOpenTransactionId(id), []);

  const items = transactions.data ?? [];
  const selectedCurrency = currency.data ?? "MYR";
  const convertedAmounts = items.map((item) =>
    convertMinorUnits(item.amountCents, item.currency, selectedCurrency, rates.data),
  );
  const canConvertAll = convertedAmounts.every((value) => value !== null);
  const income = canConvertAll
    ? items.reduce((sum, item, index) => {
      const converted = convertedAmounts[index];
      return sum + (item.type === "income" && converted !== null ? converted : 0);
    }, 0)
    : null;
  const expenses = canConvertAll
    ? items.reduce((sum, item, index) => {
      const converted = convertedAmounts[index];
      return sum + (item.type === "expense" && converted !== null ? converted : 0);
    }, 0)
    : null;
  const balance = income === null || expenses === null ? null : income - expenses;
  const isSaving = addTransaction.isPending || updateTransaction.isPending;
  const isEditing = editingId !== null;

  const removeTransaction = async (item: (typeof items)[number]) => {
    const confirmed = Platform.OS === "web"
      ? typeof window !== "undefined" && window.confirm(`Delete "${item.description}"?`)
      : await new Promise<boolean>((resolve) => {
        Alert.alert("Delete transaction?", `Delete "${item.description}"? This can’t be undone.`, [
          { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
          { text: "Delete", style: "destructive", onPress: () => resolve(true) },
        ], { cancelable: true, onDismiss: () => resolve(false) });
      });
    if (!confirmed) return;
    try {
      await deleteTransaction.mutateAsync(item.id);
      setOpenTransactionId(null);
    } catch (error) {
      alertMessage("Couldn’t delete transaction", error instanceof Error ? error.message : "Try again.");
    }
  };

  const closeComposer = () => {
    setComposerOpen(false);
    setEditingId(null);
    setDescription("");
    setAmount("");
    setComposerCurrency(selectedCurrency);
    setDate(todayKey());
  };

  const openAddComposer = () => {
    setEditingId(null);
    setType("expense");
    setDescription("");
    setAmount("");
    setComposerCurrency(selectedCurrency);
    setDate(todayKey());
    setComposerOpen(true);
  };

  const openEditComposer = (item: (typeof items)[number]) => {
    setEditingId(item.id);
    setType(item.type);
    setDescription(item.description);
    const converted = convertMinorUnits(item.amountCents, item.currency, selectedCurrency, rates.data);
    const editCurrency = converted === null ? item.currency : selectedCurrency;
    setComposerCurrency(editCurrency);
    setAmount(amountInputValue(converted ?? item.amountCents, editCurrency));
    setDate(item.date);
    setComposerOpen(true);
  };

  const saveTransaction = async () => {
    const amountCents = parseAmountMinorUnits(amount, composerCurrency);
    const cleanDescription = description.trim();
    if (!cleanDescription || cleanDescription.length > 100) {
      alertMessage("Add a description", "Enter a description up to 100 characters.");
      return;
    }
    if (amountCents === null) {
      const digits = currencyDigits(composerCurrency);
      alertMessage("Check the amount", `Enter a valid ${composerCurrency} amount${digits ? ` with up to ${digits} decimal places` : ""}.`);
      return;
    }
    if (!isValidDateKey(date)) {
      alertMessage("Check the date", "Enter a valid date in YYYY-MM-DD format.");
      return;
    }

    try {
      const transaction = { description: cleanDescription, amountCents, currency: composerCurrency, type, date };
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

  const chooseCurrency = async (code: string) => {
    try {
      await setCurrency.mutateAsync({ currency: code, rates: rates.data });
      setCurrencyPickerOpen(false);
      setCurrencySearch("");
    } catch (error) {
      alertMessage("Couldn’t change currency", error instanceof Error ? error.message : "Try again.");
    }
  };

  const currencyOptions = [...new Set([selectedCurrency, ...SUPPORTED_CURRENCY_CODES])]
    .filter((code) => {
      const name = currencyNames?.of(code) ?? code;
      const query = currencySearch.trim().toLowerCase();
      return !query || code.toLowerCase().includes(query) || name.toLowerCase().includes(query);
    })
    .sort();
  const canConvertTo = (code: string) =>
    code === selectedCurrency ||
    (items.length === 0 && !rates.data) ||
    items.every((item) => convertMinorUnits(item.amountCents, item.currency, code, rates.data) !== null);

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <PageHeading title="Money" subtitle="Your balance, income and spending." />
        <View style={styles.balanceCard}>
          <View style={styles.balanceCardMetal}>
            <Svg pointerEvents="none" style={StyleSheet.absoluteFill} viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice">
              {Array.from({ length: 10 }, (_, ring) => {
                const radius = 15 + ring * 17;
                const count = 5 + ring * 3;
                return Array.from({ length: count }, (_, point) => {
                  const angle = (208 + (124 * point) / (count - 1)) * (Math.PI / 180);
                  const x = 200 + Math.cos(angle) * radius;
                  const y = 257 + Math.sin(angle) * radius;
                  const size = 1.5 + ring * 0.43;
                  const rotation = (angle * 180) / Math.PI + 90;
                  return (
                    <G key={`${ring}-${point}`}>
                      <Circle cx={x} cy={y} r={size} fill={ring % 3 === 0 ? "#A66D72" : "#C78389"} opacity={0.14 + ring * 0.025} />
                      {size > 2.8 ? (
                        <G transform={`translate(${x} ${y}) rotate(${rotation})`}>
                          <Path d="M -2.2 1.1 L 0 -1.7 L 2.2 1.1 M 0 -1.7 L 0 2.3" fill="none" stroke="#F0A0A5" strokeWidth="0.8" strokeLinecap="round" strokeLinejoin="round" opacity="0.58" />
                        </G>
                      ) : null}
                    </G>
                  );
                });
              })}
            </Svg>
            <View style={styles.balanceCardContent}>
              <View style={styles.balanceHeading}>
                <View style={styles.cardBrand}>
                  <View style={styles.cardMark}>
                    <MaterialIcons name="account-balance-wallet" size={18} color="#E5E5E8" />
                  </View>
                  <Text style={styles.cardBrandText}>DAYTRACK · BALANCE</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Currency: ${selectedCurrency}. Change currency`}
                  onPress={() => {
                    tapHaptic();
                    setCurrencyPickerOpen(true);
                  }}
                  style={styles.currencyButton}
                >
                  <Text style={styles.currencyButtonText}>{selectedCurrency}</Text>
                  <MaterialIcons name="expand-more" size={17} color="#FFFFFF" />
                </Pressable>
              </View>
              <Text style={styles.balanceLabel}>AVAILABLE BALANCE</Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.65}
                style={[styles.balance, { color: balance === null ? "#D5D5D8" : balance >= 0 ? "#FFFFFF" : "#FFB4B4", fontFamily: p.display.regular }]}
              >
                {balance === null ? (rates.isLoading ? "…" : "—") : formatCurrencyMinorUnits(balance, selectedCurrency)}
              </Text>
              <View style={styles.cardDetails}>
                <View style={styles.chip}>
                  <View style={styles.chipLine} />
                  <View style={[styles.chipLine, styles.chipLineShort]} />
                </View>
                <Text style={styles.cardCurrencyCaption}>{selectedCurrency} · LOCAL LEDGER</Text>
                <MaterialIcons name="contactless" size={23} color="#D0D0D3" />
              </View>
              <View style={styles.summaryRow}>
                <View style={styles.summaryItem}>
                  <MaterialIcons name="south-west" size={18} color="#8DE1A8" />
                  <View>
                    <Text style={styles.summaryLabel}>Income</Text>
                    <Text style={styles.summaryValue}>{income === null ? "—" : formatCurrencyMinorUnits(income, selectedCurrency)}</Text>
                  </View>
                </View>
                <View style={styles.summaryItem}>
                  <MaterialIcons name="north-east" size={18} color="#D99098" />
                  <View>
                    <Text style={styles.summaryLabel}>Expenses</Text>
                    <Text style={styles.summaryValue}>{expenses === null ? "—" : formatCurrencyMinorUnits(expenses, selectedCurrency)}</Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </View>
        {rates.data ? (
          <View style={{ marginTop: 10, gap: 3 }}>
            <Text style={{ color: p.muted, fontSize: 11 }}>
              {rates.data.stale ? "Offline · saved rates from " : "Rates updated "}
              {rates.data.updatedAt}
            </Text>
            <Text style={{ color: p.muted, fontSize: 11 }}>Rates update online; transaction details stay on this device.</Text>
          </View>
        ) : rates.error ? (
          <Pressable accessibilityRole="button" onPress={() => void rates.refetch()} style={styles.rateWarning}>
            <MaterialIcons name="sync" size={15} color="#FFD08A" />
            <Text style={styles.rateWarningText}>Rates unavailable · tap to retry</Text>
          </Pressable>
        ) : null}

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
                <View key={item.id} style={styles.swipeRowClip}>
                  {index > 0 ? <HDivider inset={46} /> : null}
                  <SwipeableTransactionRow
                    item={item}
                    isIncome={isIncome}
                    amount={formatCurrencyMinorUnits(convertedAmounts[index] ?? item.amountCents, convertedAmounts[index] === null ? item.currency : selectedCurrency)}
                    isOpen={openTransactionId === item.id}
                    onOpen={handleTransactionOpen}
                    onEdit={() => {
                      setOpenTransactionId(null);
                      openEditComposer(item);
                    }}
                    onDelete={() => void removeTransaction(item)}
                  />
                </View>
              );
            })}
          </LedgerCard>
        )}
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add transaction"
        onPress={openAddComposer}
        style={({ pressed }) => [styles.floatingAddButton, { backgroundColor: p.primary, opacity: pressed ? 0.84 : 1 }]}
      >
        <MaterialIcons name="add" size={28} color="#FFFFFF" />
      </Pressable>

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
            <Text style={[styles.fieldLabel, { color: p.muted }]}>Amount ({composerCurrency})</Text>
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
      <Modal
        visible={currencyPickerOpen}
        transparent
        animationType="slide"
        statusBarTranslucent={Platform.OS === "android"}
        onRequestClose={() => setCurrencyPickerOpen(false)}
      >
        <View style={[styles.currencyBackdrop, { backgroundColor: p.isDark ? "rgba(0,0,0,0.65)" : "rgba(21,24,34,0.4)" }]}>
          <Pressable accessibilityLabel="Close currency picker" onPress={() => setCurrencyPickerOpen(false)} style={StyleSheet.absoluteFill} />
          <View style={[styles.currencyPanel, { backgroundColor: p.surface, borderColor: p.border }]}>
            <Text accessibilityRole="header" style={[styles.modalTitle, { color: p.foreground, fontFamily: p.display.semibold }]}>
              Choose currency
            </Text>
            <TextInput
              value={currencySearch}
              onChangeText={setCurrencySearch}
              placeholder="Search currencies"
              placeholderTextColor={p.muted}
              autoCapitalize="characters"
              style={[styles.input, { color: p.foreground, borderColor: p.border }]}
            />
            {rates.error && !rates.data ? (
              <Pressable accessibilityRole="button" onPress={() => void rates.refetch()} style={[styles.retryRates, { borderColor: p.border }]}>
                <MaterialIcons name="sync" size={17} color={p.primary} />
                <Text style={{ color: p.primary, fontWeight: "600" }}>Retry exchange rates</Text>
              </Pressable>
            ) : null}
            <Text style={{ color: p.muted, fontSize: 12 }}>
              Choosing a currency converts and saves all transactions. {rates.data?.stale ? "Using saved rates while offline." : ""}
            </Text>
            <ScrollView keyboardShouldPersistTaps="handled" style={styles.currencyList}>
              {currencyOptions.map((code) => {
                const name = currencyNames?.of(code) ?? code;
                const selected = code === selectedCurrency;
                const canConvert = canConvertTo(code);
                return (
                  <Pressable
                    key={code}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: !canConvert || setCurrency.isPending }}
                    onPress={() => void chooseCurrency(code)}
                    disabled={!canConvert || setCurrency.isPending}
                    style={[styles.currencyOption, { borderBottomColor: p.border, opacity: canConvert ? 1 : 0.45 }]}
                  >
                    <Text style={{ color: p.foreground, fontSize: 15, fontWeight: "600" }}>{code}</Text>
                    <Text numberOfLines={1} style={{ color: p.muted, flex: 1, marginLeft: 12 }}>{name}</Text>
                    {selected ? (
                      <MaterialIcons name="check" size={18} color={p.primary} />
                    ) : !canConvert ? (
                      <Text style={{ color: p.muted, fontSize: 11 }}>Rate unavailable</Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
            {!rates.data && items.length > 0 ? (
              <Text style={{ color: p.error, fontSize: 12 }}>
                Reconnect to load rates before converting existing transactions.
              </Text>
            ) : null}
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

function SwipeableTransactionRow({
  item,
  isIncome,
  amount,
  isOpen,
  onOpen,
  onEdit,
  onDelete,
}: {
  item: { id: number; description: string; date: string };
  isIncome: boolean;
  amount: string;
  isOpen: boolean;
  onOpen: (id: number | null) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const p = usePalette();
  const [translateX] = useState(() => new Animated.Value(isOpen ? -SWIPE_ACTION_WIDTH : 0));

  useEffect(() => {
    Animated.spring(translateX, {
      toValue: isOpen ? -SWIPE_ACTION_WIDTH : 0,
      useNativeDriver: false,
      tension: 80,
      friction: 12,
    }).start();
  }, [isOpen, translateX]);

  const responder = useMemo(() => {
    let startX = isOpen ? -SWIPE_ACTION_WIDTH : 0;
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.25,
      onPanResponderGrant: () => {
        translateX.stopAnimation((value) => {
          startX = value;
        });
      },
      onPanResponderMove: (_, gesture) => {
        translateX.setValue(Math.max(-SWIPE_ACTION_WIDTH, Math.min(0, startX + gesture.dx)));
      },
      onPanResponderRelease: (_, gesture) => {
        const shouldOpen = startX + gesture.dx < -SWIPE_ACTION_WIDTH / 2;
        onOpen(shouldOpen ? item.id : null);
      },
      onPanResponderTerminate: () => onOpen(null),
    });
  }, [isOpen, item.id, onOpen, translateX]);

  return (
    <View style={styles.swipeRow}>
      <View style={styles.swipeActions}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${item.description}`} onPress={onEdit} style={[styles.swipeActionButton, styles.swipeEdit]} pointerEvents={isOpen ? "auto" : "none"} accessibilityElementsHidden={!isOpen} importantForAccessibility={isOpen ? "auto" : "no-hide-descendants"}>
          <MaterialIcons name="edit" size={18} color="#FFFFFF" />
          <Text style={styles.swipeActionLabel}>Edit</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${item.description}`} onPress={onDelete} style={[styles.swipeActionButton, styles.swipeDelete]} pointerEvents={isOpen ? "auto" : "none"} accessibilityElementsHidden={!isOpen} importantForAccessibility={isOpen ? "auto" : "no-hide-descendants"}>
          <MaterialIcons name="delete-outline" size={19} color="#FFFFFF" />
          <Text style={styles.swipeActionLabel}>Delete</Text>
        </Pressable>
      </View>
      <Animated.View
        {...responder.panHandlers}
        style={[styles.transactionRowSurface, { backgroundColor: p.surface, transform: [{ translateX }] }]}
      >
        <View style={styles.transactionRow}>
          <View style={[styles.transactionIcon, { backgroundColor: isIncome ? `${p.success}18` : p.glassAccent }]}>
            <MaterialIcons name={isIncome ? "south-west" : "north-east"} size={19} color={isIncome ? p.success : p.primary} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ color: p.foreground, fontSize: 15, fontWeight: "500" }}>{item.description}</Text>
            <Text style={{ color: p.muted, fontSize: 12, marginTop: 3 }}>{formatLong(item.date)}</Text>
          </View>
          <Text style={{ color: isIncome ? p.success : p.foreground, fontSize: 15, fontWeight: "600" }}>
            {isIncome ? "+" : "−"}{amount}
          </Text>
        </View>
      </Animated.View>
    </View>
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
  balanceCard: { overflow: "hidden", backgroundColor: "#B7BAC0", borderColor: "#E1E3E7", borderWidth: 1, padding: 1.5, borderRadius: 29, shadowColor: "#000000", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.18, shadowRadius: 12, elevation: 4 },
  balanceCardMetal: { overflow: "hidden", backgroundColor: "#111112", borderRadius: 27, padding: 16, aspectRatio: 1.58, justifyContent: "center" },
  balanceCardContent: { flex: 1, justifyContent: "center" },
  balanceHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardBrand: { flexDirection: "row", alignItems: "center", gap: 9 },
  cardMark: { width: 32, height: 32, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: "#36363A", borderWidth: 1, borderColor: "#77797E" },
  cardBrandText: { color: "#D4D4D7", fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  currencyButton: { minHeight: 36, flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 10, borderRadius: 11, backgroundColor: "#38383D", borderWidth: 1, borderColor: "#696A70" },
  currencyButtonText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  balanceLabel: { color: "#C9C9CD", fontSize: 11, fontWeight: "600", letterSpacing: 1.1, marginTop: 11 },
  balance: { fontSize: 34, lineHeight: 40, letterSpacing: -0.5, marginTop: 3, fontWeight: "600" },
  cardDetails: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8 },
  chip: { width: 34, height: 25, borderWidth: 1, borderColor: "#A7A8AD", borderRadius: 6, padding: 4, justifyContent: "center", gap: 3, backgroundColor: "rgba(151,153,159,0.12)" },
  chipLine: { height: 1, backgroundColor: "#A7A8AD" },
  chipLineShort: { width: "65%" },
  cardCurrencyCaption: { flex: 1, color: "#C9C9CD", fontSize: 10, letterSpacing: 1 },
  summaryRow: { flexDirection: "row", gap: 12, marginTop: 8 },
  summaryItem: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  summaryLabel: { color: "#C9C9CD", fontSize: 12 },
  summaryValue: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  rateWarning: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 13 },
  rateWarningText: { color: "#FFD08A", fontSize: 11 },
  transactionCard: { paddingVertical: 4, paddingHorizontal: 14 },
  swipeRowClip: { overflow: "hidden" },
  swipeRow: { position: "relative", overflow: "hidden" },
  swipeActions: { ...StyleSheet.absoluteFill, flexDirection: "row", justifyContent: "flex-end" },
  swipeActionButton: { width: SWIPE_ACTION_WIDTH / 2, alignItems: "center", justifyContent: "center", gap: 3 },
  swipeEdit: { backgroundColor: "#64666D" },
  swipeDelete: { backgroundColor: "#A73F4B" },
  swipeActionLabel: { color: "#FFFFFF", fontSize: 11, fontWeight: "600" },
  transactionRowSurface: { width: "100%" },
  transactionRow: { minHeight: 72, flexDirection: "row", alignItems: "center", gap: 12 },
  transactionIcon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  floatingAddButton: { position: "absolute", right: 24, bottom: 88, width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#F5C2C5", shadowColor: "#000000", shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.28, shadowRadius: 9, elevation: 8 },
  modalBackdrop: { flex: 1, justifyContent: "flex-end", padding: 12 },
  modalPanel: { width: "100%", maxWidth: 560, alignSelf: "center", padding: 22, borderWidth: StyleSheet.hairlineWidth, borderRadius: 28, gap: 12 },
  currencyBackdrop: { flex: 1, justifyContent: "flex-end", padding: 12 },
  currencyPanel: { width: "100%", maxWidth: 560, maxHeight: "78%", alignSelf: "center", padding: 22, borderWidth: StyleSheet.hairlineWidth, borderRadius: 28, gap: 12 },
  currencyList: { maxHeight: 430 },
  currencyOption: { minHeight: 48, flexDirection: "row", alignItems: "center", borderBottomWidth: StyleSheet.hairlineWidth },
  retryRates: { minHeight: 42, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  modalTitle: { fontSize: 22, lineHeight: 28, marginBottom: 2 },
  typePicker: { flexDirection: "row", gap: 10, marginBottom: 4 },
  typeButton: { flex: 1, minHeight: 44, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center" },
  fieldLabel: { fontSize: 13, fontWeight: "600", marginTop: 4 },
  input: { minHeight: 48, borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, paddingHorizontal: 14, fontSize: 16 },
});
