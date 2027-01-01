import { describe, expect, it } from "vitest";

import {
  convertMinorUnits,
  currencyDigits,
  formatCurrencyMinorUnits,
  parseAmountMinorUnits,
  validateCachedExchangeRates,
  validateCurrencyApiRates,
  validateExchangeRates,
  validateFrankfurterRates,
  SUPPORTED_CURRENCY_CODES,
} from "../shared/currency";

describe("currency amounts and conversion", () => {
  const rates = validateExchangeRates({
    base_code: "USD",
    time_last_update_utc: "2026-12-31 00:00:01",
    conversion_rates: { USD: 1, MYR: 4, JPY: 150, KWD: 0.31 },
  })!;

  it("parses minor units using each currency's fraction digits", () => {
    expect(parseAmountMinorUnits("12.34", "MYR")).toBe(1234);
    expect(parseAmountMinorUnits("12", "JPY")).toBe(12);
    expect(parseAmountMinorUnits("12.345", "KWD")).toBe(12345);
    expect(parseAmountMinorUnits("12.3", "JPY")).toBeNull();
    expect(parseAmountMinorUnits("12.3456", "MYR")).toBeNull();
  });

  it("converts between currencies and formats their native minor units", () => {
    expect(convertMinorUnits(1000, "MYR", "JPY", rates)).toBe(375);
    expect(convertMinorUnits(1000, "MYR", "MYR")).toBe(1000);
    expect(convertMinorUnits(1000, "XXX", "MYR", rates)).toBeNull();
    expect(currencyDigits("JPY")).toBe(0);
    expect(formatCurrencyMinorUnits(1234, "MYR")).toContain("12.34");
  });

  it("rejects malformed or unusable rate data", () => {
    expect(validateExchangeRates(null)).toBeNull();
    expect(validateExchangeRates({ base_code: "EUR", conversion_rates: { EUR: 1 } })).toBeNull();
    expect(validateCachedExchangeRates(rates)).toMatchObject({ stale: true });
  });

  it("normalizes alternate public rate-provider formats", () => {
    expect(validateFrankfurterRates({
      amount: 1,
      base: "USD",
      date: "2026-12-31",
      rates: { EUR: 0.9, MYR: 4 },
    })).toMatchObject({ rates: { USD: 1, EUR: 0.9, MYR: 4 }, stale: false });
    expect(validateCurrencyApiRates({
      date: "2026-12-31",
      usd: { eur: 0.9, myr: 4 },
    })).toMatchObject({ rates: { USD: 1, EUR: 0.9, MYR: 4 }, stale: false });
    expect(SUPPORTED_CURRENCY_CODES).toContain("MYR");
    expect(SUPPORTED_CURRENCY_CODES).toContain("JPY");
  });
});
