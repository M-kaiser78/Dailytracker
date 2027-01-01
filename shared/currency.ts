export type ExchangeRates = {
  baseCode: "USD";
  updatedAt: string;
  rates: Record<string, number>;
  stale: boolean;
};

export function currencyDigits(currency: string): number {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

export function parseAmountMinorUnits(value: string, currency: string): number | null {
  const digits = currencyDigits(currency);
  const match = digits === 0
    ? /^(\d+)$/.exec(value.trim())
    : new RegExp(`^(\\d+)(?:[.,](\\d{1,${digits}}))?$`).exec(value.trim());
  if (!match) return null;
  const amount = Number(match[1]) * 10 ** digits + Number((match[2] ?? "").padEnd(digits, "0"));
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

export function formatCurrencyMinorUnits(amount: number, currency: string): string {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount / 10 ** currencyDigits(currency));
}

export function amountInputValue(amountMinorUnits: number, currency: string): string {
  return (amountMinorUnits / 10 ** currencyDigits(currency)).toFixed(currencyDigits(currency));
}

export function convertMinorUnits(
  amountMinorUnits: number,
  fromCurrency: string,
  toCurrency: string,
  rates?: ExchangeRates,
): number | null {
  if (fromCurrency === toCurrency) return amountMinorUnits;
  const fromRate = rates?.rates[fromCurrency];
  const toRate = rates?.rates[toCurrency];
  if (!fromRate || !toRate) return null;
  const amount = amountMinorUnits / 10 ** currencyDigits(fromCurrency);
  const converted = amount / fromRate * toRate * 10 ** currencyDigits(toCurrency);
  return Number.isFinite(converted) ? Math.round(converted) : null;
}

export function validateExchangeRates(value: unknown): ExchangeRates | null {
  if (typeof value !== "object" || value === null) return null;
  const payload = value as Record<string, unknown>;
  if (payload.base_code !== "USD" || typeof payload.time_last_update_utc !== "string") return null;
  if (typeof payload.conversion_rates !== "object" || payload.conversion_rates === null) return null;
  const rates: Record<string, number> = {};
  for (const [currency, rate] of Object.entries(payload.conversion_rates)) {
    if (/^[A-Z]{3}$/.test(currency) && typeof rate === "number" && Number.isFinite(rate) && rate > 0) {
      rates[currency] = rate;
    }
  }
  if (rates.USD !== 1 || Object.keys(rates).length === 0) return null;
  return { baseCode: "USD", updatedAt: payload.time_last_update_utc, rates, stale: false };
}

export function validateCachedExchangeRates(value: unknown): ExchangeRates | null {
  if (typeof value !== "object" || value === null) return null;
  const cached = value as Record<string, unknown>;
  if (cached.baseCode !== "USD" || typeof cached.updatedAt !== "string" || typeof cached.rates !== "object" || cached.rates === null) {
    return null;
  }
  const validated = validateExchangeRates({
    base_code: cached.baseCode,
    time_last_update_utc: cached.updatedAt,
    conversion_rates: cached.rates,
  });
  return validated ? { ...validated, stale: true } : null;
}
