/**
 * CurrencyContext — shared currency state with:
 * 1. Auto-detect visitor locale → default currency
 * 2. Live exchange rates from Frankfurter API (ECB source, no key required)
 * 3. Manual toggle override (GBP / USD / EUR / AUD / CAD / CHF)
 * 4. Formatting helper
 */
import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";

export type Currency = "GBP" | "USD" | "EUR" | "AUD" | "CAD" | "CHF";

interface CurrencyContextValue {
  currency: Currency;
  setCurrency: (c: Currency) => void;
  /** Convert a GBP amount to the active currency and return a formatted string */
  fx: (gbpAmount: number) => string;
  /** Convert a GBP amount to the active currency and return the raw number (rounded to nearest 100) */
  fxRaw: (gbpAmount: number) => number;
  /** The symbol for the active currency */
  symbol: string;
  /** Whether rates are still loading */
  loading: boolean;
  /** All supported currencies */
  currencies: Currency[];
}

const SYMBOLS: Record<Currency, string> = {
  GBP: "£", USD: "$", EUR: "€", AUD: "A$", CAD: "C$", CHF: "CHF ",
};

const ALL_CURRENCIES: Currency[] = ["GBP", "USD", "EUR", "AUD", "CAD", "CHF"];

// Fallback rates if the API is unreachable (Apr 2026 approximate)
const FALLBACK_RATES: Record<Currency, number> = {
  GBP: 1, USD: 1.27, EUR: 1.17, AUD: 1.92, CAD: 1.73, CHF: 1.10,
};

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

/** Detect likely currency from browser locale / timezone */
function detectCurrency(): Currency {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const lang = navigator.language || "";

    // US timezones or en-US locale → USD
    if (tz.startsWith("America/") && !tz.includes("Toronto") && !tz.includes("Vancouver") && !tz.includes("Montreal")) return "USD";
    if (lang.startsWith("en-US")) return "USD";

    // Canadian timezones or locale → CAD
    if (tz.includes("Toronto") || tz.includes("Vancouver") || tz.includes("Montreal") || tz.includes("Winnipeg") || tz.includes("Edmonton") || tz.includes("Halifax")) return "CAD";
    if (lang.startsWith("en-CA") || lang.startsWith("fr-CA")) return "CAD";

    // Australian timezones or locale → AUD
    if (tz.startsWith("Australia/") || lang.startsWith("en-AU")) return "AUD";

    // Swiss timezones or locale → CHF
    if (tz.includes("Zurich") || lang.startsWith("de-CH") || lang.startsWith("fr-CH") || lang.startsWith("it-CH")) return "CHF";

    // European timezones (but not UK/Ireland/Switzerland) → EUR
    if (tz.startsWith("Europe/") && !tz.includes("London") && !tz.includes("Belfast") && !tz.includes("Dublin") && !tz.includes("Zurich")) return "EUR";

    // Explicit locale checks for EUR countries
    if (lang.startsWith("de") || lang.startsWith("fr") || lang.startsWith("es") || lang.startsWith("it") || lang.startsWith("nl") || lang.startsWith("pt")) return "EUR";

    // Default to GBP (home market)
    return "GBP";
  } catch {
    return "GBP";
  }
}

function isValidCurrency(val: string): val is Currency {
  return ALL_CURRENCIES.includes(val as Currency);
}

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrency] = useState<Currency>(() => {
    // Check localStorage for saved preference
    const saved = localStorage.getItem("triveracore-currency");
    if (saved && isValidCurrency(saved)) return saved;
    return detectCurrency();
  });

  const [rates, setRates] = useState<Record<Currency, number>>(FALLBACK_RATES);
  const [loading, setLoading] = useState(true);

  // Fetch live rates from Frankfurter (ECB data, free, no key)
  useEffect(() => {
    let cancelled = false;
    async function fetchRates() {
      try {
        const res = await fetch("https://api.frankfurter.dev/v1/latest?base=GBP&symbols=USD,EUR,AUD,CAD,CHF");
        if (!res.ok) throw new Error("API error");
        const data = await res.json();
        if (!cancelled && data.rates) {
          setRates({
            GBP: 1,
            USD: data.rates.USD ?? FALLBACK_RATES.USD,
            EUR: data.rates.EUR ?? FALLBACK_RATES.EUR,
            AUD: data.rates.AUD ?? FALLBACK_RATES.AUD,
            CAD: data.rates.CAD ?? FALLBACK_RATES.CAD,
            CHF: data.rates.CHF ?? FALLBACK_RATES.CHF,
          });
        }
      } catch {
        // Keep fallback rates — no error shown to user
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchRates();
    return () => { cancelled = true; };
  }, []);

  // Persist preference
  useEffect(() => {
    localStorage.setItem("triveracore-currency", currency);
  }, [currency]);

  const fxRaw = useCallback(
    (gbpAmount: number) => Math.round((gbpAmount * rates[currency]) / 100) * 100,
    [currency, rates]
  );

  const fx = useCallback(
    (gbpAmount: number) => {
      const converted = fxRaw(gbpAmount);
      return `${SYMBOLS[currency]}${converted.toLocaleString()}`;
    },
    [currency, fxRaw]
  );

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        setCurrency,
        fx,
        fxRaw,
        symbol: SYMBOLS[currency],
        loading,
        currencies: ALL_CURRENCIES,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error("useCurrency must be used within CurrencyProvider");
  return ctx;
}
