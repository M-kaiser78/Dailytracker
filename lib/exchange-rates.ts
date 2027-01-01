import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  validateCachedExchangeRates,
  validateCurrencyApiRates,
  validateExchangeRates,
  validateFrankfurterRates,
  type ExchangeRates,
} from "@/shared/currency";

const RATE_CACHE_KEY = "daytrack-exchange-rates-v1";
const RATE_SOURCES = [
  {
    url: "https://open.er-api.com/v6/latest/USD",
    parse: validateExchangeRates,
  },
  {
    url: "https://api.frankfurter.dev/v1/latest?base=USD",
    parse: validateFrankfurterRates,
  },
  {
    url: "https://latest.currency-api.pages.dev/v1/currencies/usd.json",
    parse: validateCurrencyApiRates,
  },
];

export async function getExchangeRates(): Promise<ExchangeRates> {
  const cachedValue = await AsyncStorage.getItem(RATE_CACHE_KEY);
  let cachedRates: ExchangeRates | null = null;
  if (cachedValue) {
    try {
      cachedRates = validateCachedExchangeRates(JSON.parse(cachedValue));
    } catch {
      cachedRates = null;
    }
  }

  const errors: string[] = [];
  for (const source of RATE_SOURCES) {
    try {
      const response = await fetch(source.url);
      if (!response.ok) {
        errors.push(`${source.url} returned ${response.status}`);
        continue;
      }
      const rates = source.parse(await response.json());
      if (!rates) {
        errors.push(`${source.url} returned invalid rate data`);
        continue;
      }
      await AsyncStorage.setItem(RATE_CACHE_KEY, JSON.stringify(rates));
      return rates;
    } catch (error) {
      errors.push(error instanceof Error ? error.message : "Exchange rate request failed.");
    }
  }
  if (cachedRates) return cachedRates;
  throw new Error(errors.join("; ") || "Couldn’t load exchange rates.");
}
