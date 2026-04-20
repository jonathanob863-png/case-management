/**
 * API Cache & Rate Limiter — Dual-layer (L1 in-memory + L2 MySQL) with usage analytics.
 *
 * L1: Fast in-memory Map with TTL + LRU eviction (same as before).
 * L2: MySQL `api_cache` table for persistence across restarts.
 * Usage: Every API call is logged to `api_usage_log` for the analytics dashboard.
 */

import { getDb } from "../db";
import { apiCache as apiCacheTable, apiUsageLog } from "../../drizzle/schema";
import { eq, and, gt, lt, sql, desc, count } from "drizzle-orm";
import crypto from "crypto";
import { logger } from "../logger";

// ── Types ────────────────────────────────────────────────────────────────────
interface CacheEntry<T = unknown> {
  data: T;
  expiresAt: number;
  createdAt: number;
}

interface RateLimitWindow {
  count: number;
  windowStart: number;
}

interface CacheStats {
  hits: number;
  misses: number;
  evictions: number;
  rateLimitBlocks: number;
  entries: number;
}

interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

// ── Default TTL per API tier (milliseconds) ──────────────────────────────────
const DEFAULT_TTL: Record<string, number> = {
  // Static/slow-changing data — cache 1 hour
  restCountries: 3600_000,
  clearbitLogo: 3600_000,
  holidays: 3600_000,
  fedTreasury: 3600_000,

  // Semi-static — cache 15 minutes
  secEdgar: 900_000,
  openCorporates: 900_000,
  binLookup: 900_000,
  disposableEmail: 900_000,
  ipGeo: 900_000,
  ip2proxy: 900_000,

  // Dynamic but not real-time — cache 5 minutes
  interpol: 300_000,
  fbi: 300_000,
  earthquakes: 300_000,
  weather: 300_000,
  airQuality: 300_000,
  ukPolice: 300_000,
  phoneValidation: 300_000,
  emailRep: 300_000,
  pulsedive: 300_000,
  phishStats: 300_000,
  linkPreview: 300_000,
  blockchain: 300_000,
  etherscan: 300_000,

  // Real-time / news — cache 2 minutes
  gnews: 120_000,
  newsdata: 120_000,
  guardian: 120_000,

  // Sensitive / auth-required — cache 3 minutes
  hibp: 180_000,
  securityTrails: 180_000,
  intelligenceX: 180_000,
  censys: 180_000,
  libreTranslate: 180_000,
};

// ── Default rate limits per API ──────────────────────────────────────────────
const DEFAULT_RATE_LIMITS: Record<string, RateLimitConfig> = {
  ipGeo: { maxRequests: 45, windowMs: 60_000 },
  hibp: { maxRequests: 10, windowMs: 60_000 },
  gnews: { maxRequests: 10, windowMs: 60_000 },
  newsdata: { maxRequests: 10, windowMs: 60_000 },
  phoneValidation: { maxRequests: 10, windowMs: 60_000 },
  etherscan: { maxRequests: 5, windowMs: 1_000 },
  restCountries: { maxRequests: 60, windowMs: 60_000 },
  interpol: { maxRequests: 30, windowMs: 60_000 },
  fbi: { maxRequests: 30, windowMs: 60_000 },
  secEdgar: { maxRequests: 10, windowMs: 1_000 },
  earthquakes: { maxRequests: 30, windowMs: 60_000 },
  weather: { maxRequests: 60, windowMs: 60_000 },
  ukPolice: { maxRequests: 15, windowMs: 60_000 },
  blockchain: { maxRequests: 30, windowMs: 60_000 },
  _default: { maxRequests: 30, windowMs: 60_000 },
};

// ── L1 In-Memory Cache Store ────────────────────────────────────────────────
const l1Cache = new Map<string, CacheEntry>();
const rateLimitWindows = new Map<string, RateLimitWindow>();
const stats: CacheStats = { hits: 0, misses: 0, evictions: 0, rateLimitBlocks: 0, entries: 0 };
const MAX_CACHE_ENTRIES = 2000;

// ── Helper: hash params for cache key ───────────────────────────────────────
function hashParams(params: Record<string, unknown>): string {
  const sorted = Object.keys(params).sort().map(k => `${k}=${JSON.stringify(params[k])}`).join("&");
  return crypto.createHash("sha256").update(sorted).digest("hex").slice(0, 32);
}

function buildKey(apiName: string, params: Record<string, unknown>): string {
  return `${apiName}:${hashParams(params)}`;
}

// ── L1 Eviction ─────────────────────────────────────────────────────────────
function evictIfNeeded() {
  if (l1Cache.size < MAX_CACHE_ENTRIES) return;
  const now = Date.now();
  for (const [key, entry] of l1Cache) {
    if (entry.expiresAt < now) { l1Cache.delete(key); stats.evictions++; }
  }
  if (l1Cache.size >= MAX_CACHE_ENTRIES) {
    const entries = [...l1Cache.entries()].sort((a, b) => a[1].createdAt - b[1].createdAt);
    const toRemove = Math.ceil(entries.length * 0.2);
    for (let i = 0; i < toRemove; i++) { l1Cache.delete(entries[i][0]); stats.evictions++; }
  }
  stats.entries = l1Cache.size;
}

// ── Rate Limiter ────────────────────────────────────────────────────────────
function checkRateLimit(apiName: string): boolean {
  const config = DEFAULT_RATE_LIMITS[apiName] ?? DEFAULT_RATE_LIMITS._default;
  const now = Date.now();
  const key = `rl:${apiName}`;
  const window = rateLimitWindows.get(key);
  if (!window || now - window.windowStart > config.windowMs) {
    rateLimitWindows.set(key, { count: 1, windowStart: now });
    return true;
  }
  if (window.count >= config.maxRequests) { stats.rateLimitBlocks++; return false; }
  window.count++;
  return true;
}

// ── L2 MySQL Cache ──────────────────────────────────────────────────────────
async function l2Get(key: string): Promise<unknown | null> {
  try {
    const db = await getDb();
    if (!db) return null;
    const rows = await db.select().from(apiCacheTable)
      .where(and(eq(apiCacheTable.cacheKey, key), gt(apiCacheTable.expiresAt, Date.now())))
      .limit(1);
    if (rows.length === 0) return null;
    return JSON.parse(rows[0].data);
  } catch { return null; }
}

async function l2Set(key: string, apiName: string, data: unknown, expiresAt: number): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    const serialised = JSON.stringify(data);
    await db.insert(apiCacheTable).values({
      cacheKey: key,
      apiName,
      data: serialised,
      expiresAt,
      createdAt: Date.now(),
    }).onDuplicateKeyUpdate({
      set: { data: serialised, expiresAt, createdAt: Date.now() },
    });
  } catch { /* non-critical — L1 still works */ }
}

async function l2Invalidate(apiName?: string): Promise<number> {
  try {
    const db = await getDb();
    if (!db) return 0;
    if (!apiName) {
      const result = await db.delete(apiCacheTable).where(gt(apiCacheTable.id, 0));
      return result[0]?.affectedRows ?? 0;
    }
    const result = await db.delete(apiCacheTable).where(eq(apiCacheTable.apiName, apiName));
    return result[0]?.affectedRows ?? 0;
  } catch { return 0; }
}

// ── Usage Logging ───────────────────────────────────────────────────────────
async function logUsage(entry: {
  apiName: string;
  userId?: number;
  responseTimeMs: number;
  statusCode?: number;
  cached: boolean;
  rateLimited: boolean;
  errorMessage?: string;
  inputHash?: string;
}): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.insert(apiUsageLog).values({
      apiName: entry.apiName,
      userId: entry.userId ?? null,
      responseTimeMs: entry.responseTimeMs,
      statusCode: entry.statusCode ?? null,
      cached: entry.cached,
      rateLimited: entry.rateLimited,
      errorMessage: entry.errorMessage ?? null,
      inputHash: entry.inputHash ?? null,
    });
  } catch { /* non-critical */ }
}

// ── Periodic L2 cleanup (remove expired rows every 10 min) ─────────────────
let cleanupInterval: ReturnType<typeof setInterval> | null = null;
function startCleanup() {
  if (cleanupInterval) return;
  cleanupInterval = setInterval(async () => {
    try {
      const db = await getDb();
      if (!db) return;
      await db.delete(apiCacheTable).where(lt(apiCacheTable.expiresAt, Date.now()));
    } catch { /* ignore */ }
  }, 600_000);
}
startCleanup();

// ── Public API ──────────────────────────────────────────────────────────────

/**
 * Wrap an API call with dual-layer caching, rate limiting, and usage logging.
 */
export async function cachedApiCall<T>(
  apiName: string,
  params: Record<string, unknown>,
  fetcher: () => Promise<T>,
  options?: { ttlMs?: number; skipCache?: boolean; skipRateLimit?: boolean; userId?: number }
): Promise<T> {
  const key = buildKey(apiName, params);
  const paramHash = hashParams(params);
  const now = Date.now();

  // ── L1 check ──
  if (!options?.skipCache) {
    const l1 = l1Cache.get(key);
    if (l1 && l1.expiresAt > now) {
      stats.hits++;
      logUsage({ apiName, userId: options?.userId, responseTimeMs: 0, cached: true, rateLimited: false, inputHash: paramHash });
      return l1.data as T;
    }
  }

  // ── L2 check ──
  if (!options?.skipCache) {
    const l2Data = await l2Get(key);
    if (l2Data !== null) {
      stats.hits++;
      const ttl = options?.ttlMs ?? DEFAULT_TTL[apiName] ?? 300_000;
      l1Cache.set(key, { data: l2Data, expiresAt: now + ttl, createdAt: now });
      stats.entries = l1Cache.size;
      logUsage({ apiName, userId: options?.userId, responseTimeMs: 1, cached: true, rateLimited: false, inputHash: paramHash });
      return l2Data as T;
    }
  }

  stats.misses++;

  // ── Rate limit check ──
  if (!options?.skipRateLimit && !checkRateLimit(apiName)) {
    const stale = l1Cache.get(key);
    if (stale) { stats.hits++; return stale.data as T; }
    logUsage({ apiName, userId: options?.userId, responseTimeMs: 0, cached: false, rateLimited: true, inputHash: paramHash });
    throw new Error(`Rate limit exceeded for ${apiName}. Please try again shortly.`);
  }

  // ── Fetch from upstream ──
  const start = Date.now();
  let data: T;
  try {
    data = await fetcher();
  } catch (err: any) {
    logUsage({
      apiName, userId: options?.userId,
      responseTimeMs: Date.now() - start,
      cached: false, rateLimited: false,
      errorMessage: err.message?.slice(0, 500),
      inputHash: paramHash,
    });
    throw err;
  }
  const elapsed = Date.now() - start;

  // ── Store in L1 + L2 ──
  evictIfNeeded();
  const ttl = options?.ttlMs ?? DEFAULT_TTL[apiName] ?? 300_000;
  const expiresAt = now + ttl;
  l1Cache.set(key, { data, expiresAt, createdAt: now });
  stats.entries = l1Cache.size;
  l2Set(key, apiName, data, expiresAt); // fire-and-forget

  logUsage({
    apiName, userId: options?.userId,
    responseTimeMs: elapsed, statusCode: 200,
    cached: false, rateLimited: false,
    inputHash: paramHash,
  });

  return data;
}

/**
 * Get cache + rate limit statistics
 */
export function getCacheStats(): CacheStats & {
  cacheSize: number;
  rateLimitWindows: number;
  ttlConfig: Record<string, number>;
  rateLimitConfig: Record<string, RateLimitConfig>;
} {
  return {
    ...stats,
    cacheSize: l1Cache.size,
    rateLimitWindows: rateLimitWindows.size,
    ttlConfig: DEFAULT_TTL,
    rateLimitConfig: DEFAULT_RATE_LIMITS,
  };
}

/**
 * Invalidate cache entries (L1 + L2)
 */
export function invalidateCache(apiName?: string): number {
  let l1Count: number;
  if (!apiName) {
    l1Count = l1Cache.size;
    l1Cache.clear();
    stats.entries = 0;
  } else {
    l1Count = 0;
    for (const key of l1Cache.keys()) {
      if (key.startsWith(`${apiName}:`)) { l1Cache.delete(key); l1Count++; }
    }
    stats.entries = l1Cache.size;
  }
  l2Invalidate(apiName); // fire-and-forget
  return l1Count;
}

/**
 * Get remaining rate limit for an API
 */
export function getRateLimitRemaining(apiName: string): { remaining: number; resetMs: number } {
  const config = DEFAULT_RATE_LIMITS[apiName] ?? DEFAULT_RATE_LIMITS._default;
  const key = `rl:${apiName}`;
  const window = rateLimitWindows.get(key);
  const now = Date.now();
  if (!window || now - window.windowStart > config.windowMs) {
    return { remaining: config.maxRequests, resetMs: 0 };
  }
  return {
    remaining: Math.max(0, config.maxRequests - window.count),
    resetMs: config.windowMs - (now - window.windowStart),
  };
}

/**
 * Get usage analytics data from the database
 */
export async function getUsageAnalytics(options?: {
  apiName?: string;
  hours?: number;
  limit?: number;
}): Promise<{
  totalCalls: number;
  cachedCalls: number;
  rateLimitedCalls: number;
  avgResponseTimeMs: number;
  errorCount: number;
  topApis: { apiName: string; callCount: number; avgMs: number; errorRate: number }[];
  hourlyBreakdown: { hour: string; calls: number; cached: number; errors: number }[];
  recentErrors: { apiName: string; errorMessage: string; createdAt: Date }[];
}> {
  const hours = options?.hours ?? 24;
  const since = new Date(Date.now() - hours * 3600_000);

  try {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    // Overall stats
    const [overall] = await db.select({
      totalCalls: count(),
      cachedCalls: sql<number>`SUM(CASE WHEN cached = 1 THEN 1 ELSE 0 END)`,
      rateLimitedCalls: sql<number>`SUM(CASE WHEN rateLimited = 1 THEN 1 ELSE 0 END)`,
      avgResponseTimeMs: sql<number>`COALESCE(AVG(responseTimeMs), 0)`,
      errorCount: sql<number>`SUM(CASE WHEN errorMessage IS NOT NULL THEN 1 ELSE 0 END)`,
    }).from(apiUsageLog)
      .where(gt(apiUsageLog.createdAt, since));

    // Top APIs by call count
    const topApis = await db!.select({
      apiName: apiUsageLog.apiName,
      callCount: count(),
      avgMs: sql<number>`COALESCE(AVG(responseTimeMs), 0)`,
      errorRate: sql<number>`COALESCE(SUM(CASE WHEN errorMessage IS NOT NULL THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 0)`,
    }).from(apiUsageLog)
      .where(gt(apiUsageLog.createdAt, since))
      .groupBy(apiUsageLog.apiName)
      .orderBy(desc(count()))
      .limit(options?.limit ?? 20);

    // Hourly breakdown
    const hourlyBreakdown = await db!.select({
      hour: sql<string>`DATE_FORMAT(createdAt, '%Y-%m-%d %H:00')`,
      calls: count(),
      cached: sql<number>`SUM(CASE WHEN cached = 1 THEN 1 ELSE 0 END)`,
      errors: sql<number>`SUM(CASE WHEN errorMessage IS NOT NULL THEN 1 ELSE 0 END)`,
    }).from(apiUsageLog)
      .where(gt(apiUsageLog.createdAt, since))
      .groupBy(sql`DATE_FORMAT(createdAt, '%Y-%m-%d %H:00')`)
      .orderBy(sql`DATE_FORMAT(createdAt, '%Y-%m-%d %H:00')`);

    // Recent errors
    const recentErrors = await db!.select({
      apiName: apiUsageLog.apiName,
      errorMessage: apiUsageLog.errorMessage,
      createdAt: apiUsageLog.createdAt,
    }).from(apiUsageLog)
      .where(and(
        gt(apiUsageLog.createdAt, since),
        sql`errorMessage IS NOT NULL`,
      ))
      .orderBy(desc(apiUsageLog.createdAt))
      .limit(20);

    return {
      totalCalls: overall.totalCalls ?? 0,
      cachedCalls: Number(overall.cachedCalls ?? 0),
      rateLimitedCalls: Number(overall.rateLimitedCalls ?? 0),
      avgResponseTimeMs: Math.round(Number(overall.avgResponseTimeMs ?? 0)),
      errorCount: Number(overall.errorCount ?? 0),
      topApis: topApis.map(a => ({
        apiName: a.apiName,
        callCount: a.callCount,
        avgMs: Math.round(Number(a.avgMs)),
        errorRate: Math.round(Number(a.errorRate) * 10) / 10,
      })),
      hourlyBreakdown: hourlyBreakdown.map(h => ({
        hour: String(h.hour),
        calls: h.calls,
        cached: Number(h.cached),
        errors: Number(h.errors),
      })),
      recentErrors: recentErrors.map(e => ({
        apiName: e.apiName,
        errorMessage: e.errorMessage ?? "",
        createdAt: e.createdAt,
      })),
    };
  } catch (err) {
    logger.error({ err: err }, "[apiCache] Analytics query failed:");
    return {
      totalCalls: 0, cachedCalls: 0, rateLimitedCalls: 0,
      avgResponseTimeMs: 0, errorCount: 0,
      topApis: [], hourlyBreakdown: [], recentErrors: [],
    };
  }
}

/**
 * Get L2 (MySQL) cache size
 */
export async function getL2CacheSize(): Promise<number> {
  try {
    const db = await getDb();
    if (!db) return 0;
    const [result] = await db.select({ cnt: count() }).from(apiCacheTable);
    return result.cnt;
  } catch { return 0; }
}
