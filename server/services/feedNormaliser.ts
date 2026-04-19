/**
 * Multi-Source Feed Normaliser — WorldMonitor-inspired
 *
 * Merges RSS, API, and webhook sources into a unified event stream
 * with 15-category tagging, deduplication, and severity scoring.
 *
 * Categories mirror WorldMonitor's 15 feed categories:
 * geopolitics, military, cyber, terrorism, civil_unrest, climate,
 * health, infrastructure, finance, energy, maritime, aviation,
 * sanctions, elections, technology
 */

import { rawQuery, rawExecute } from "../rawDb";
import { safeLLM } from "../llmCircuitBreaker";

// ── 15 WorldMonitor-aligned feed categories ──────────────────────────
export const FEED_CATEGORIES = [
  "geopolitics",
  "military",
  "cyber",
  "terrorism",
  "civil_unrest",
  "climate",
  "health",
  "infrastructure",
  "finance",
  "energy",
  "maritime",
  "aviation",
  "sanctions",
  "elections",
  "technology",
] as const;

export type FeedCategory = (typeof FEED_CATEGORIES)[number];

// ── Monitor → Category mapping ──────────────────────────────────────
const MONITOR_TO_CATEGORY: Record<string, FeedCategory> = {
  worldleaders: "geopolitics",
  elections: "elections",
  cyber: "cyber",
  protest: "civil_unrest",
  naval: "maritime",
  idc: "infrastructure",
  insider: "cyber",
  terrorism: "terrorism",
  military: "military",
  climate: "climate",
  health: "health",
  finance: "finance",
  energy: "energy",
  aviation: "aviation",
  sanctions: "sanctions",
  technology: "technology",
};

// ── Normalised event shape ──────────────────────────────────────────
export interface NormalisedEvent {
  id: number;
  title: string;
  summary: string;
  source: string;
  sourceUrl: string;
  region: string;
  severity: "low" | "medium" | "high" | "critical";
  category: FeedCategory;
  monitorId: string;
  location: string | null;
  lat: number | null;
  lng: number | null;
  tags: string[];
  createdAt: number;
  escalated: boolean;
  aiCategory: string | null;
  aiConfidence: number | null;
}

// ── Category keyword maps for fast local classification ─────────────
const CATEGORY_KEYWORDS: Record<FeedCategory, string[]> = {
  geopolitics: ["diplomacy", "foreign policy", "summit", "bilateral", "treaty", "ambassador", "UN", "NATO", "G7", "G20"],
  military: ["military", "armed forces", "troops", "missile", "defense", "weapon", "army", "navy", "air force", "pentagon"],
  cyber: ["cyber", "hack", "malware", "ransomware", "phishing", "data breach", "vulnerability", "zero-day", "APT", "CISA"],
  terrorism: ["terrorist", "extremist", "bombing", "attack", "ISIS", "al-Qaeda", "radicali", "insurgent", "IED", "hostage"],
  civil_unrest: ["protest", "riot", "demonstration", "strike", "unrest", "uprising", "coup", "revolution", "martial law"],
  climate: ["earthquake", "hurricane", "flood", "wildfire", "tsunami", "drought", "tornado", "typhoon", "volcanic", "climate"],
  health: ["pandemic", "outbreak", "epidemic", "WHO", "vaccine", "disease", "virus", "quarantine", "health emergency"],
  infrastructure: ["power grid", "data center", "pipeline", "bridge", "dam", "blackout", "outage", "supply chain", "port"],
  finance: ["stock market", "recession", "inflation", "central bank", "GDP", "trade war", "tariff", "bond", "currency", "IMF"],
  energy: ["oil", "gas", "OPEC", "renewable", "nuclear", "solar", "wind energy", "coal", "LNG", "energy crisis"],
  maritime: ["shipping", "naval", "strait", "piracy", "port", "vessel", "maritime", "blockade", "sea lane", "coast guard"],
  aviation: ["airline", "aviation", "airport", "flight", "FAA", "ICAO", "airspace", "drone", "aircraft", "no-fly zone"],
  sanctions: ["sanctions", "embargo", "OFAC", "blacklist", "asset freeze", "trade restriction", "export control", "SDN"],
  elections: ["election", "vote", "ballot", "polling", "candidate", "campaign", "referendum", "inauguration", "parliament"],
  technology: ["AI", "artificial intelligence", "quantum", "semiconductor", "chip", "5G", "satellite", "space", "tech"],
};

/**
 * Fast local category classification using keyword matching.
 * Falls back to the monitor's default category if no keywords match.
 */
export function classifyCategory(
  title: string,
  summary: string,
  monitorId: string
): FeedCategory {
  const text = `${title} ${summary}`.toLowerCase();
  let bestCategory: FeedCategory = MONITOR_TO_CATEGORY[monitorId] ?? "geopolitics";
  let bestScore = 0;

  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    let score = 0;
    for (const kw of keywords) {
      if (text.includes(kw.toLowerCase())) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      bestCategory = cat as FeedCategory;
    }
  }

  return bestCategory;
}

/**
 * LLM-powered multi-category classification with confidence scoring.
 * Returns up to 3 categories ranked by relevance.
 */
export async function classifyCategoryAI(
  title: string,
  summary: string
): Promise<{ primary: FeedCategory; secondary: FeedCategory | null; confidence: number }> {
  try {
    const resp = await safeLLM({
      messages: [
        {
          role: "system",
          content: `You are an intelligence analyst. Classify this news item into categories.
Available categories: ${FEED_CATEGORIES.join(", ")}
Reply as JSON: {"primary":"<category>","secondary":"<category or null>","confidence":<0-100>}`,
        },
        { role: "user", content: `Title: ${title}\nSummary: ${(summary ?? "").slice(0, 500)}` },
      ],
    });
    const raw = String(resp.choices?.[0]?.message?.content ?? "").trim();
    const parsed = JSON.parse(raw);
    return {
      primary: FEED_CATEGORIES.includes(parsed.primary) ? parsed.primary : "geopolitics",
      secondary: parsed.secondary && FEED_CATEGORIES.includes(parsed.secondary) ? parsed.secondary : null,
      confidence: Math.min(100, Math.max(0, Number(parsed.confidence) || 50)),
    };
  } catch {
    return { primary: "geopolitics", secondary: null, confidence: 30 };
  }
}

/**
 * Fetch normalised events from the RAZOR OSINT feed with category enrichment.
 * Supports filtering by category, region, severity, and time range.
 */
export async function getNormalisedFeed(opts: {
  categories?: FeedCategory[];
  regions?: string[];
  severities?: string[];
  limit?: number;
  offset?: number;
  since?: number;
}): Promise<{ events: NormalisedEvent[]; total: number }> {
  const { categories, regions, severities, limit = 50, offset = 0, since } = opts;

  let countSql = `SELECT COUNT(*) as total FROM razor_osint_entries WHERE dismissed = 0`;
  let sql = `SELECT id, monitor_id, title, summary, source, source_url, region, severity,
    category, location, lat, lng, escalated, created_at, ai_category, ai_confidence, ai_tags
    FROM razor_osint_entries WHERE dismissed = 0`;
  const params: any[] = [];

  if (categories?.length) {
    const placeholders = categories.map(() => "?").join(",");
    const clause = ` AND (ai_category IN (${placeholders}) OR category IN (${placeholders}))`;
    sql += clause;
    countSql += clause;
    params.push(...categories, ...categories);
  }
  if (regions?.length) {
    const placeholders = regions.map(() => "?").join(",");
    sql += ` AND region IN (${placeholders})`;
    countSql += ` AND region IN (${placeholders})`;
    params.push(...regions);
  }
  if (severities?.length) {
    const placeholders = severities.map(() => "?").join(",");
    sql += ` AND severity IN (${placeholders})`;
    countSql += ` AND severity IN (${placeholders})`;
    params.push(...severities);
  }
  if (since) {
    sql += ` AND created_at >= ?`;
    countSql += ` AND created_at >= ?`;
    params.push(since);
  }

  const countParams = [...params];
  sql += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
  params.push(limit, offset);

  const [countRows, rows] = await Promise.all([
    rawQuery(countSql, countParams) as Promise<any[]>,
    rawQuery(sql, params) as Promise<any[]>,
  ]);

  const total = countRows?.[0]?.total ?? 0;

  const events: NormalisedEvent[] = rows.map((r: any) => {
    const category = (r.ai_category || r.category || classifyCategory(r.title, r.summary ?? "", r.monitor_id)) as FeedCategory;
    let tags: string[] = [];
    try { tags = r.ai_tags ? (typeof r.ai_tags === "string" ? JSON.parse(r.ai_tags) : r.ai_tags) : []; } catch { /* ignore */ }

    return {
      id: r.id,
      title: r.title,
      summary: r.summary ?? "",
      source: r.source ?? "Unknown",
      sourceUrl: r.source_url ?? "",
      region: r.region ?? "GLOBAL",
      severity: r.severity ?? "low",
      category,
      monitorId: r.monitor_id,
      location: r.location,
      lat: r.lat ? Number(r.lat) : null,
      lng: r.lng ? Number(r.lng) : null,
      tags,
      createdAt: r.created_at,
      escalated: r.escalated === 1,
      aiCategory: r.ai_category,
      aiConfidence: r.ai_confidence,
    };
  });

  return { events, total };
}

/**
 * Get category distribution stats for the feed.
 */
export async function getCategoryDistribution(since?: number): Promise<Record<FeedCategory, number>> {
  let sql = `SELECT COALESCE(ai_category, category, 'geopolitics') as cat, COUNT(*) as cnt
    FROM razor_osint_entries WHERE dismissed = 0`;
  const params: any[] = [];
  if (since) {
    sql += ` AND created_at >= ?`;
    params.push(since);
  }
  sql += ` GROUP BY cat ORDER BY cnt DESC`;

  const rows = (await rawQuery(sql, params)) as any[];
  const dist: Record<string, number> = {};
  for (const cat of FEED_CATEGORIES) dist[cat] = 0;
  for (const r of rows) {
    const cat = FEED_CATEGORIES.includes(r.cat as FeedCategory) ? r.cat : "geopolitics";
    dist[cat] = (dist[cat] || 0) + Number(r.cnt);
  }
  return dist as Record<FeedCategory, number>;
}

/**
 * Detect duplicate/near-duplicate entries by title similarity.
 * Returns pairs of entries that are likely duplicates.
 */
export async function detectDuplicates(hours = 24): Promise<Array<{ id1: number; id2: number; title1: string; title2: string; similarity: number }>> {
  const since = Date.now() - hours * 60 * 60 * 1000;
  const rows = (await rawQuery(
    `SELECT id, title FROM razor_osint_entries WHERE created_at >= ? AND dismissed = 0 ORDER BY created_at DESC LIMIT 500`,
    [since]
  )) as any[];

  const dupes: Array<{ id1: number; id2: number; title1: string; title2: string; similarity: number }> = [];

  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const sim = jaccardSimilarity(rows[i].title, rows[j].title);
      if (sim > 0.6) {
        dupes.push({
          id1: rows[i].id,
          id2: rows[j].id,
          title1: rows[i].title,
          title2: rows[j].title,
          similarity: Math.round(sim * 100),
        });
      }
    }
  }

  return dupes.sort((a, b) => b.similarity - a.similarity).slice(0, 50);
}

function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(a.toLowerCase().split(/\s+/));
  const setB = new Set(b.toLowerCase().split(/\s+/));
  const intersection = new Set([...setA].filter((x) => setB.has(x)));
  const union = new Set([...setA, ...setB]);
  return union.size === 0 ? 0 : intersection.size / union.size;
}
