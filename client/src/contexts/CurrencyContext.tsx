/**
 * CurrencyContext — shared currency state with:
 * 1. Auto-detect visitor locale → default currency
 * 2. Live exchange rates from Frankfurter API (ECB source, no key required)
 * 3. Manual toggle override (GBP / USD / EUR)
 * 4. Formatting helper
 */
import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";

export type Currency = "GBP" | "USD" | "EUR";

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

const SYMBOLS: Record<Currency, string> = { GBP: "£", USD: "$", EUR: "€" };

// Fallback rates if the API is unreachable (Apr 2026 approximate)
const FALLBACK_RATES: Record<Currency, number> = { GBP: 1, USD: 1.27, EUR: 1.17 };

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

/** Detect likely currency from browser locale / timezone */
function detectCurrency(): Currency {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const lang = navigator.language || "";

    // US timezones or en-US locale → USD
    if (tz.startsWith("America/") || lang.startsWith("en-US")) return "USD";

    // European timezones (but not UK) → EUR
    if (tz.startsWith("Europe/") && !tz.includes("London") && !tz.includes("Belfast") && !tz.includes("Dublin")) return "EUR";

    // Explicit locale checks
    if (lang.startsWith("de") || lang.startsWith("fr") || lang.startsWith("es") || lang.startsWith("it") || lang.startsWith("nl") || lang.startsWith("pt")) return "EUR";

    // Default to GBP (home market)
    return "GBP";
  } catch {
    return "GBP";
  }
}

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrency] = useState<Currency>(() => {
    // Check localStorage for saved preference
    const saved = localStorage.getItem("triveracore-currency");
    if (saved && (saved === "GBP" || saved === "USD" || saved === "EUR")) return saved as Currency;
    return detectCurrency();
  });

  const [rates, setRates] = useState<Record<Currency, number>>(FALLBACK_RATES);
  const [loading, setLoading] = useState(true);

  // Fetch live rates from Frankfurter (ECB data, free, no key)
  useEffect(() => {
    let cancelled = false;
    async function fetchRates() {
      try {
        const res = await fetch("https://api.frankfurter.dev/v1/latest?base=GBP&symbols=USD,EUR");
        if (!res.ok) throw new Error("API error");
        const data = await res.json();
        if (!cancelled && data.rates) {
          setRates({
            GBP: 1,
            USD: data.rates.USD ?? FALLBACK_RATES.USD,
            EUR: data.rates.EUR ?? FALLBACK_RATES.EUR,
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
        currencies: ["GBP", "USD", "EUR"],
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
