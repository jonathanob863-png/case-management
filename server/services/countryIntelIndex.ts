/**
 * Country Intelligence Index — WorldMonitor-inspired
 *
 * Composite risk scoring across 12 signal categories.
 * Aggregates data from RAZOR OSINT entries, country risk register,
 * and external signals to produce a per-country intelligence score.
 *
 * Signal categories:
 * 1. Political Stability    7. Infrastructure
 * 2. Economic Risk          8. Sanctions Exposure
 * 3. Military Activity      9. Terrorism Threat
 * 4. Cyber Threat          10. Civil Unrest
 * 5. Climate/Disaster      11. Media Freedom
 * 6. Health Risk           12. Corruption
 */

import { rawQuery, rawExecute } from "../rawDb";
import { safeLLM } from "../llmCircuitBreaker";

// ── 12 Signal Categories ─────────────────────────────────────────────
export const SIGNAL_CATEGORIES = [
  "political_stability",
  "economic_risk",
  "military_activity",
  "cyber_threat",
  "climate_disaster",
  "health_risk",
  "infrastructure",
  "sanctions_exposure",
  "terrorism_threat",
  "civil_unrest",
  "media_freedom",
  "corruption",
] as const;

export type SignalCategory = (typeof SIGNAL_CATEGORIES)[number];

export interface SignalScore {
  category: SignalCategory;
  score: number;       // 0-100 (higher = more risk)
  trend: "improving" | "stable" | "deteriorating";
  eventCount: number;  // number of recent events driving this score
  lastUpdated: number;
}

export interface CountryIntelProfile {
  countryCode: string;
  countryName: string;
  compositeScore: number;  // 0-100 weighted average
  riskLevel: "low" | "medium" | "high" | "critical";
  signals: SignalScore[];
  eventCount24h: number;
  eventCount7d: number;
  topThreats: string[];
  lastRefreshed: number;
}

// ── OSINT category → signal mapping ──────────────────────────────────
const OSINT_TO_SIGNAL: Record<string, SignalCategory> = {
  geopolitics: "political_stability",
  elections: "political_stability",
  military: "military_activity",
  cyber: "cyber_threat",
  terrorism: "terrorism_threat",
  civil_unrest: "civil_unrest",
  climate: "climate_disaster",
  health: "health_risk",
  infrastructure: "infrastructure",
  finance: "economic_risk",
  energy: "economic_risk",
  maritime: "military_activity",
  aviation: "infrastructure",
  sanctions: "sanctions_exposure",
  technology: "cyber_threat",
};

// ── Severity → score multiplier ──────────────────────────────────────
const SEVERITY_WEIGHT: Record<string, number> = {
  critical: 25,
  high: 15,
  medium: 8,
  low: 3,
};

/**
 * Calculate the Country Intelligence Index for a given country.
 * Aggregates OSINT events from the last 30 days and combines with
 * existing country risk register data.
 */
export async function calculateCountryIndex(countryCode: string): Promise<CountryIntelProfile | null> {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  // Get country name from risk register
  const countryRows = (await rawQuery(
    `SELECT countryName, riskRating, terrorismScore, crimeScore, civilUnrestScore,
     healthScore, naturalDisasterScore, transportScore, summary
     FROM country_risk_register WHERE countryCode = ? LIMIT 1`,
    [countryCode]
  )) as any[];

  if (!countryRows.length) return null;
  const country = countryRows[0];

  // Get OSINT events mentioning this country (by region or location) in last 30 days
  const events = (await rawQuery(
    `SELECT severity, COALESCE(ai_category, category) as cat, created_at
     FROM razor_osint_entries
     WHERE dismissed = 0 AND created_at >= ?
     AND (LOWER(location) LIKE ? OR LOWER(region) LIKE ?)
     ORDER BY created_at DESC LIMIT 500`,
    [now - 30 * day, `%${country.countryName.toLowerCase()}%`, `%${countryCode.toLowerCase()}%`]
  )) as any[];

  // Count events per signal category
  const signalCounts: Record<SignalCategory, { count: number; weightedScore: number }> = {} as any;
  for (const cat of SIGNAL_CATEGORIES) {
    signalCounts[cat] = { count: 0, weightedScore: 0 };
  }

  for (const evt of events) {
    const signal = OSINT_TO_SIGNAL[evt.cat] ?? "political_stability";
    signalCounts[signal].count++;
    signalCounts[signal].weightedScore += SEVERITY_WEIGHT[evt.severity] ?? 5;
  }

  // Blend OSINT scores with existing risk register scores
  const registerScores: Partial<Record<SignalCategory, number>> = {
    terrorism_threat: country.terrorismScore ?? 0,
    corruption: country.crimeScore ?? 0,
    civil_unrest: country.civilUnrestScore ?? 0,
    health_risk: country.healthScore ?? 0,
    climate_disaster: country.naturalDisasterScore ?? 0,
    infrastructure: country.transportScore ?? 0,
  };

  // Build signal scores
  const signals: SignalScore[] = SIGNAL_CATEGORIES.map((cat) => {
    const osintScore = Math.min(100, signalCounts[cat].weightedScore);
    const registerScore = registerScores[cat] ?? 0;
    // Blend: 60% OSINT-driven, 40% register baseline (if available)
    const blended = registerScore > 0
      ? Math.round(osintScore * 0.6 + registerScore * 0.4)
      : osintScore;

    // Determine trend by comparing last 7 days vs previous 7 days
    const recent7d = events.filter(
      (e: any) => e.created_at >= now - 7 * day && (OSINT_TO_SIGNAL[e.cat] ?? "political_stability") === cat
    ).length;
    const prev7d = events.filter(
      (e: any) => e.created_at >= now - 14 * day && e.created_at < now - 7 * day && (OSINT_TO_SIGNAL[e.cat] ?? "political_stability") === cat
    ).length;

    let trend: "improving" | "stable" | "deteriorating" = "stable";
    if (recent7d > prev7d * 1.3) trend = "deteriorating";
    else if (recent7d < prev7d * 0.7) trend = "improving";

    return {
      category: cat,
      score: Math.min(100, blended),
      trend,
      eventCount: signalCounts[cat].count,
      lastUpdated: now,
    };
  });

  // Composite score: weighted average of all signals
  const compositeScore = Math.round(
    signals.reduce((sum, s) => sum + s.score, 0) / signals.length
  );

  const riskLevel: "low" | "medium" | "high" | "critical" =
    compositeScore >= 75 ? "critical" :
    compositeScore >= 50 ? "high" :
    compositeScore >= 25 ? "medium" : "low";

  // Top threats: categories with highest scores
  const topThreats = signals
    .filter((s) => s.score > 20)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((s) => s.category.replace(/_/g, " "));

  const eventCount24h = events.filter((e: any) => e.created_at >= now - day).length;
  const eventCount7d = events.filter((e: any) => e.created_at >= now - 7 * day).length;

  return {
    countryCode,
    countryName: country.countryName,
    compositeScore,
    riskLevel,
    signals,
    eventCount24h,
    eventCount7d,
    topThreats,
    lastRefreshed: now,
  };
}

/**
 * Get a global overview of all countries with their composite scores.
 * Returns a lightweight list for choropleth rendering.
 */
export async function getGlobalRiskOverview(): Promise<
  Array<{ countryCode: string; countryName: string; compositeScore: number; riskLevel: string; eventCount7d: number }>
> {
  const now = Date.now();
  const week = 7 * 24 * 60 * 60 * 1000;

  // Get all countries from risk register
  const countries = (await rawQuery(
    `SELECT countryCode, countryName, riskRating,
     terrorismScore, crimeScore, civilUnrestScore, healthScore, naturalDisasterScore, transportScore
     FROM country_risk_register ORDER BY countryName`,
    []
  )) as any[];

  // Get event counts per country location in last 7 days
  const eventCounts = (await rawQuery(
    `SELECT LOWER(location) as loc, COUNT(*) as cnt
     FROM razor_osint_entries
     WHERE dismissed = 0 AND created_at >= ? AND location IS NOT NULL
     GROUP BY LOWER(location)`,
    [now - week]
  )) as any[];

  const eventMap: Record<string, number> = {};
  for (const e of eventCounts) {
    if (e.loc) eventMap[e.loc] = Number(e.cnt);
  }

  return countries.map((c: any) => {
    const baseScore = Math.round(
      ((c.terrorismScore ?? 0) + (c.crimeScore ?? 0) + (c.civilUnrestScore ?? 0) +
       (c.healthScore ?? 0) + (c.naturalDisasterScore ?? 0) + (c.transportScore ?? 0)) / 6
    );
    const eventBoost = Math.min(30, (eventMap[c.countryName.toLowerCase()] ?? 0) * 3);
    const compositeScore = Math.min(100, baseScore + eventBoost);

    const riskLevel =
      compositeScore >= 75 ? "critical" :
      compositeScore >= 50 ? "high" :
      compositeScore >= 25 ? "medium" : "low";

    return {
      countryCode: c.countryCode,
      countryName: c.countryName,
      compositeScore,
      riskLevel,
      eventCount7d: eventMap[c.countryName.toLowerCase()] ?? 0,
    };
  });
}

/**
 * AI-powered country risk narrative generation.
 * Generates a brief intelligence summary for a country based on recent signals.
 */
export async function generateCountryBrief(countryCode: string): Promise<string> {
  const profile = await calculateCountryIndex(countryCode);
  if (!profile) return "No data available for this country.";

  const topSignals = profile.signals
    .filter((s) => s.score > 10)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  try {
    const resp = await safeLLM({
      messages: [
        {
          role: "system",
          content: `You are a senior intelligence analyst. Write a concise 3-paragraph country risk brief.
Paragraph 1: Current threat landscape overview.
Paragraph 2: Key risk signals and trends.
Paragraph 3: Recommended actions and watch items.
Be specific, factual, and avoid speculation. Use professional intelligence language.`,
        },
        {
          role: "user",
          content: `Country: ${profile.countryName} (${profile.countryCode})
Composite Risk Score: ${profile.compositeScore}/100 (${profile.riskLevel})
Events (24h): ${profile.eventCount24h} | Events (7d): ${profile.eventCount7d}
Top Signals:
${topSignals.map((s) => `- ${s.category}: ${s.score}/100 (${s.trend}, ${s.eventCount} events)`).join("\n")}
Top Threats: ${profile.topThreats.join(", ") || "None identified"}`,
        },
      ],
    });
    return String(resp.choices?.[0]?.message?.content ?? "Brief generation failed.").trim();
  } catch {
    return "Unable to generate brief — AI service temporarily unavailable.";
  }
}
