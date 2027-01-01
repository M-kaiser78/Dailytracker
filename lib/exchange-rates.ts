import AsyncStorage from "@react-native-async-storage/async-storage";

import { validateCachedExchangeRates, validateExchangeRates, type ExchangeRates } from "@/shared/currency";

const RATE_CACHE_KEY = "daytrack-exchange-rates-v1";
const RATES_URL = "https://open.er-api.com/v6/latest/USD";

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

  try {
    const response = await fetch(RATES_URL);
    if (!response.ok) throw new Error(`Exchange rate service returned ${response.status}.`);
    const rates = validateExchangeRates(await response.json());
    if (!rates) throw new Error("Exchange rate service returned invalid data.");
    await AsyncStorage.setItem(RATE_CACHE_KEY, JSON.stringify(rates));
    return rates;
  } catch (error) {
    if (cachedRates) return { ...cachedRates, stale: true };
    throw new Error(error instanceof Error ? error.message : "Couldn’t load exchange rates.");
  }
}
