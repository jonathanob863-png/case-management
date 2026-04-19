/**
 * Finance Signal Integration — Market Composite Indicators
 *
 * Provides financial stress signals per country by aggregating:
 * - Stock exchange volatility (from OSINT finance/energy entries)
 * - Commodity price movements (from feed normaliser events)
 * - Crypto market sentiment (from OSINT crypto/finance entries)
 * - Sanctions exposure (from sanctions-related entries)
 * - Currency stability indicators (from economic entries)
 *
 * Feeds into the Country Intelligence Index as the "economic_risk" signal.
 */

import { rawQuery } from "../rawDb";

// ── Finance Signal Categories ───────────────────────────────────────
export const FINANCE_SIGNAL_TYPES = [
  "equity_volatility",
  "commodity_shock",
  "crypto_sentiment",
  "sanctions_pressure",
  "currency_instability",
  "sovereign_debt",
  "trade_disruption",
  "capital_flight",
] as const;

export type FinanceSignalType = (typeof FINANCE_SIGNAL_TYPES)[number];

export interface FinanceSignal {
  type: FinanceSignalType;
  score: number;        // 0-100 (higher = more stress)
  eventCount: number;
  trend: "improving" | "stable" | "deteriorating";
  topEvents: Array<{ title: string; severity: string; createdAt: number }>;
}

export interface MarketComposite {
  countryCode: string;
  countryName: string;
  compositeScore: number;   // 0-100 weighted average
  stressLevel: "low" | "moderate" | "elevated" | "severe" | "critical";
  signals: FinanceSignal[];
  eventCount24h: number;
  eventCount7d: number;
  lastRefreshed: number;
}

// ── OSINT category → finance signal mapping ─────────────────────────
const CATEGORY_TO_FINANCE: Record<string, FinanceSignalType[]> = {
  finance: ["equity_volatility", "capital_flight"],
  energy: ["commodity_shock", "trade_disruption"],
  sanctions: ["sanctions_pressure"],
  crypto: ["crypto_sentiment"],
  geopolitics: ["currency_instability", "sovereign_debt"],
  elections: ["currency_instability"],
  trade: ["trade_disruption"],
  maritime: ["trade_disruption"],
};

// ── Severity → score contribution ───────────────────────────────────
const SEVERITY_SCORE: Record<string, number> = {
  critical: 30,
  high: 18,
  medium: 10,
  low: 4,
};

// ── Signal weights for composite calculation ────────────────────────
const SIGNAL_WEIGHTS: Record<FinanceSignalType, number> = {
  equity_volatility: 1.5,
  commodity_shock: 1.3,
  crypto_sentiment: 0.8,
  sanctions_pressure: 1.4,
  currency_instability: 1.6,
  sovereign_debt: 1.2,
  trade_disruption: 1.1,
  capital_flight: 1.1,
};

/**
 * Calculate the Market Composite for a given country.
 * Aggregates finance-related OSINT events from the last 30 days.
 */
export async function calculateMarketComposite(countryCode: string): Promise<MarketComposite | null> {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  // Get country name
  const countryRows = (await rawQuery(
    `SELECT countryName FROM country_risk_register WHERE countryCode = ? LIMIT 1`,
    [countryCode]
  )) as any[];

  if (!countryRows.length) return null;
  const countryName = countryRows[0].countryName;

  // Get finance-related OSINT events for this country (last 30 days)
  const financeCategories = Object.keys(CATEGORY_TO_FINANCE);
  const placeholders = financeCategories.map(() => "?").join(",");

  const events = (await rawQuery(
    `SELECT id, title, severity, COALESCE(ai_category, category) as cat, created_at
     FROM razor_osint_entries
     WHERE dismissed = 0 AND created_at >= ?
     AND COALESCE(ai_category, category) IN (${placeholders})
     AND (LOWER(location) LIKE ? OR LOWER(region) LIKE ?)
     ORDER BY created_at DESC LIMIT 300`,
    [now - 30 * day, ...financeCategories, `%${countryName.toLowerCase()}%`, `%${countryCode.toLowerCase()}%`]
  )) as any[];

  // Aggregate per finance signal type
  const signalData: Record<FinanceSignalType, { count: number; weighted: number; events: any[] }> = {} as any;
  for (const t of FINANCE_SIGNAL_TYPES) {
    signalData[t] = { count: 0, weighted: 0, events: [] };
  }

  for (const evt of events) {
    const financeTypes = CATEGORY_TO_FINANCE[evt.cat] ?? [];
    for (const ft of financeTypes) {
      signalData[ft].count++;
      signalData[ft].weighted += SEVERITY_SCORE[evt.severity] ?? 5;
      if (signalData[ft].events.length < 5) {
        signalData[ft].events.push({
          title: evt.title,
          severity: evt.severity,
          createdAt: Number(evt.created_at),
        });
      }
    }
  }

  // Build signals with trend analysis
  const signals: FinanceSignal[] = FINANCE_SIGNAL_TYPES.map((type) => {
    const data = signalData[type];
    const score = Math.min(100, data.weighted);

    // Trend: compare last 7d vs previous 7d
    const recent = events.filter(
      (e: any) => e.created_at >= now - 7 * day &&
        (CATEGORY_TO_FINANCE[e.cat] ?? []).includes(type)
    ).length;
    const prev = events.filter(
      (e: any) => e.created_at >= now - 14 * day && e.created_at < now - 7 * day &&
        (CATEGORY_TO_FINANCE[e.cat] ?? []).includes(type)
    ).length;

    let trend: "improving" | "stable" | "deteriorating" = "stable";
    if (recent > prev * 1.3) trend = "deteriorating";
    else if (recent < prev * 0.7) trend = "improving";

    return {
      type,
      score,
      eventCount: data.count,
      trend,
      topEvents: data.events,
    };
  });

  // Weighted composite score
  const totalWeight = Object.values(SIGNAL_WEIGHTS).reduce((a, b) => a + b, 0);
  const compositeScore = Math.round(
    signals.reduce((sum, s) => sum + s.score * SIGNAL_WEIGHTS[s.type], 0) / totalWeight
  );

  const stressLevel: MarketComposite["stressLevel"] =
    compositeScore >= 80 ? "critical" :
    compositeScore >= 60 ? "severe" :
    compositeScore >= 40 ? "elevated" :
    compositeScore >= 20 ? "moderate" : "low";

  const eventCount24h = events.filter((e: any) => e.created_at >= now - day).length;
  const eventCount7d = events.filter((e: any) => e.created_at >= now - 7 * day).length;

  return {
    countryCode,
    countryName,
    compositeScore,
    stressLevel,
    signals,
    eventCount24h,
    eventCount7d,
    lastRefreshed: now,
  };
}

/**
 * Get a global finance stress overview for all countries.
 * Returns lightweight data for dashboard/map rendering.
 */
export async function getGlobalFinanceOverview(): Promise<
  Array<{ countryCode: string; countryName: string; compositeScore: number; stressLevel: string; eventCount7d: number }>
> {
  const now = Date.now();
  const week = 7 * 24 * 60 * 60 * 1000;

  const countries = (await rawQuery(
    `SELECT countryCode, countryName FROM country_risk_register ORDER BY countryName`,
    []
  )) as any[];

  // Get finance-related event counts per country in last 7 days
  const financeCategories = Object.keys(CATEGORY_TO_FINANCE);
  const placeholders = financeCategories.map(() => "?").join(",");

  const eventCounts = (await rawQuery(
    `SELECT LOWER(location) as loc, COUNT(*) as cnt,
     SUM(CASE WHEN severity = 'critical' THEN 30 WHEN severity = 'high' THEN 18 WHEN severity = 'medium' THEN 10 ELSE 4 END) as weighted
     FROM razor_osint_entries
     WHERE dismissed = 0 AND created_at >= ?
     AND COALESCE(ai_category, category) IN (${placeholders})
     AND location IS NOT NULL
     GROUP BY LOWER(location)`,
    [now - week, ...financeCategories]
  )) as any[];

  const eventMap: Record<string, { count: number; weighted: number }> = {};
  for (const e of eventCounts) {
    if (e.loc) eventMap[e.loc] = { count: Number(e.cnt), weighted: Number(e.weighted) };
  }

  return countries.map((c: any) => {
    const key = c.countryName.toLowerCase();
    const data = eventMap[key] ?? { count: 0, weighted: 0 };
    const compositeScore = Math.min(100, data.weighted);

    const stressLevel =
      compositeScore >= 80 ? "critical" :
      compositeScore >= 60 ? "severe" :
      compositeScore >= 40 ? "elevated" :
      compositeScore >= 20 ? "moderate" : "low";

    return {
      countryCode: c.countryCode,
      countryName: c.countryName,
      compositeScore,
      stressLevel,
      eventCount7d: data.count,
    };
  });
}
