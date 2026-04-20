/**
 * cache.ts
 * Unified caching layer with two modes:
 *  - Redis (when REDIS_URL is set): distributed, survives restarts
 *  - In-process LRU map (fallback): fast, single-node, cleared on restart
 *
 * Usage:
 *   import { cacheGet, cacheSet, cacheDel, cacheWrap } from "./cache";
 *
 *   // Wrap a DB call with a 60-second TTL
 *   const data = await cacheWrap(`cases:${tenantId}`, 60, () => fetchCasesFromDb(tenantId));
 *
 *   // Invalidate on mutation
 *   await cacheDel(`cases:${tenantId}`);
 */
import Redis from "ioredis";
import { logger } from "./logger";

// ─── Redis client (optional) ──────────────────────────────────────────────────
let redis: Redis | null = null;

export async function initCache(): Promise<void> {
  if (process.env.REDIS_URL) {
    try {
      redis = new Redis(process.env.REDIS_URL, {
        maxRetriesPerRequest: 2,
        connectTimeout: 3000,
        lazyConnect: true,
        enableOfflineQueue: false,
      });
      redis.on("error", (err) => {
        // Log but don't crash — fall through to in-process cache
        logger.warn({ err: err.message }, "[Cache] Redis error, falling back to in-process cache:");
        redis = null;
      });
      await redis.connect().catch(() => {
        logger.warn("[Cache] Redis unavailable — using in-process cache");
        redis = null;
      });
      if (redis) logger.info({ err: process.env.REDIS_URL }, "[Cache] Redis connected:");
    } catch {
      redis = null;
    }
  } else {
    logger.info("[Cache] REDIS_URL not set — using in-process LRU cache");
  }
}

// ─── In-process LRU fallback ──────────────────────────────────────────────────
interface CacheEntry {
  value: string;
  expiresAt: number; // unix ms
}
const lru = new Map<string, CacheEntry>();
const LRU_MAX = 500;

function lruGet(key: string): string | null {
  const entry = lru.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    lru.delete(key);
    return null;
  }
  return entry.value;
}

function lruSet(key: string, value: string, ttlSeconds: number): void {
  // Evict oldest entries when at capacity
  if (lru.size >= LRU_MAX) {
    const oldest = lru.keys().next().value;
    if (oldest) lru.delete(oldest);
  }
  lru.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
}

function lruDel(key: string): void {
  lru.delete(key);
}

// ─── Public API ───────────────────────────────────────────────────────────────

/** Get a cached value. Returns null on miss or expiry. */
export async function cacheGet(key: string): Promise<string | null> {
  if (redis) {
    try {
      return await redis.get(key);
    } catch {
      return lruGet(key);
    }
  }
  return lruGet(key);
}

/** Set a cached value with a TTL in seconds. */
export async function cacheSet(key: string, value: string, ttlSeconds: number): Promise<void> {
  if (redis) {
    try {
      await redis.setex(key, ttlSeconds, value);
      return;
    } catch {
      // fall through
    }
  }
  lruSet(key, value, ttlSeconds);
}

/** Delete a cached value (use after mutations). */
export async function cacheDel(key: string): Promise<void> {
  if (redis) {
    try {
      await redis.del(key);
    } catch {
      // fall through
    }
  }
  lruDel(key);
}

/** Delete all keys matching a pattern (e.g. "cases:42:*"). Redis only. */
export async function cacheDelPattern(pattern: string): Promise<void> {
  if (redis) {
    try {
      const keys = await redis.keys(pattern);
      if (keys.length > 0) await redis.del(...keys);
    } catch {
      // fall through
    }
  }
  // In-process: iterate and delete matching keys
  for (const key of Array.from(lru.keys())) {
    if (key.startsWith(pattern.replace("*", ""))) {
      lru.delete(key);
    }
  }
}

/**
 * Wrap an async function with caching.
 * @param key   Cache key (include tenantId for tenant isolation)
 * @param ttl   TTL in seconds
 * @param fn    Async function that returns the data to cache
 */
export async function cacheWrap<T>(
  key: string,
  ttl: number,
  fn: () => Promise<T>
): Promise<T> {
  const cached = await cacheGet(key);
  if (cached !== null) {
    try {
      return JSON.parse(cached) as T;
    } catch {
      // corrupted cache entry — fall through to DB
    }
  }
  const result = await fn();
  await cacheSet(key, JSON.stringify(result), ttl);
  return result;
}

/** Cache TTL constants (seconds) */
export const TTL = {
  LIVE_METRICS: 30,       // dashboard live metrics — 30s
  CASES_LIST: 60,         // cases list — 1 min
  SOPS: 300,              // SOPs — 5 min (rarely change)
  COUNTRY_RISK: 600,      // country risk register — 10 min
  TRAINING: 120,          // training progress — 2 min
  NOTIFICATIONS: 30,      // in-app notifications — 30s
  SERVICE_REQUESTS: 60,   // service requests list — 1 min
} as const;
