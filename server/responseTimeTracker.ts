/**
 * responseTimeTracker.ts
 * 
 * Express middleware that tracks API response times per endpoint.
 * Maintains a rolling window of latency samples and computes
 * p50/p95/p99 percentiles for the dashboard.
 * 
 * Only tracks /api/* routes to avoid noise from static asset serving.
 */
import type { Request, Response, NextFunction } from "express";

// ─── Configuration ───────────────────────────────────────────────────────────
const MAX_SAMPLES_PER_ENDPOINT = 500;  // Rolling window per endpoint
const MAX_ENDPOINTS = 100;             // Cap tracked endpoints
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000; // Hourly cleanup of stale endpoints

// ─── Types ───────────────────────────────────────────────────────────────────
interface EndpointStats {
  samples: number[];         // latency samples in ms
  totalRequests: number;
  totalErrors: number;       // 4xx/5xx count
  lastRequestAt: number;     // timestamp
}

interface PercentileResult {
  endpoint: string;
  method: string;
  p50: number;
  p95: number;
  p99: number;
  avg: number;
  min: number;
  max: number;
  totalRequests: number;
  totalErrors: number;
  errorRate: number;
  sampleCount: number;
  lastRequestAt: string;
}

// ─── State ───────────────────────────────────────────────────────────────────
const endpointMap = new Map<string, EndpointStats>();
let globalTotalRequests = 0;
let globalTotalErrors = 0;
const globalSamples: number[] = [];
const GLOBAL_MAX_SAMPLES = 2000;

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Normalize endpoint path: collapse IDs/UUIDs to :id */
function normalizeEndpoint(path: string): string {
  return path
    .replace(/\/\d+/g, '/:id')                              // numeric IDs
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:uuid') // UUIDs
    .replace(/\/[0-9a-f]{24}/g, '/:oid');                    // MongoDB-style ObjectIDs
}

/** Compute percentile from sorted array */
function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return Math.round(sorted[Math.max(0, idx)] * 100) / 100;
}

// ─── Middleware ───────────────────────────────────────────────────────────────

export function responseTimeMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Only track API routes
  if (!req.path.startsWith('/api/')) {
    next();
    return;
  }
  // Skip SSE streams (long-lived connections)
  if (req.path.includes('/sse/stream')) {
    next();
    return;
  }

  const start = performance.now();

  // Hook into response finish
  res.on('finish', () => {
    const elapsed = performance.now() - start;
    const method = req.method;
    const normalized = normalizeEndpoint(req.path);
    const key = `${method} ${normalized}`;
    const isError = res.statusCode >= 400;

    // Global tracking
    globalTotalRequests++;
    if (isError) globalTotalErrors++;
    globalSamples.push(elapsed);
    if (globalSamples.length > GLOBAL_MAX_SAMPLES) {
      globalSamples.splice(0, globalSamples.length - GLOBAL_MAX_SAMPLES);
    }

    // Per-endpoint tracking
    let stats = endpointMap.get(key);
    if (!stats) {
      // Cap total tracked endpoints
      if (endpointMap.size >= MAX_ENDPOINTS) {
        // Evict the least recently used endpoint
        let oldestKey = '';
        let oldestTime = Infinity;
        for (const [k, v] of endpointMap) {
          if (v.lastRequestAt < oldestTime) {
            oldestTime = v.lastRequestAt;
            oldestKey = k;
          }
        }
        if (oldestKey) endpointMap.delete(oldestKey);
      }
      stats = { samples: [], totalRequests: 0, totalErrors: 0, lastRequestAt: 0 };
      endpointMap.set(key, stats);
    }

    stats.samples.push(elapsed);
    if (stats.samples.length > MAX_SAMPLES_PER_ENDPOINT) {
      stats.samples.splice(0, stats.samples.length - MAX_SAMPLES_PER_ENDPOINT);
    }
    stats.totalRequests++;
    if (isError) stats.totalErrors++;
    stats.lastRequestAt = Date.now();
  });

  next();
}

// ─── Query API ───────────────────────────────────────────────────────────────

/** Get per-endpoint percentile breakdown */
export function getEndpointPercentiles(sortBy: 'p99' | 'p95' | 'p50' | 'avg' | 'totalRequests' = 'p99', limit = 50): PercentileResult[] {
  const results: PercentileResult[] = [];

  for (const [key, stats] of endpointMap) {
    const [method, ...endpointParts] = key.split(' ');
    const endpoint = endpointParts.join(' ');
    const sorted = [...stats.samples].sort((a, b) => a - b);
    const avg = sorted.length > 0 ? sorted.reduce((a, b) => a + b, 0) / sorted.length : 0;

    results.push({
      endpoint,
      method,
      p50: percentile(sorted, 50),
      p95: percentile(sorted, 95),
      p99: percentile(sorted, 99),
      avg: Math.round(avg * 100) / 100,
      min: sorted.length > 0 ? Math.round(sorted[0] * 100) / 100 : 0,
      max: sorted.length > 0 ? Math.round(sorted[sorted.length - 1] * 100) / 100 : 0,
      totalRequests: stats.totalRequests,
      totalErrors: stats.totalErrors,
      errorRate: stats.totalRequests > 0 ? Math.round((stats.totalErrors / stats.totalRequests) * 10000) / 100 : 0,
      sampleCount: sorted.length,
      lastRequestAt: new Date(stats.lastRequestAt).toISOString(),
    });
  }

  results.sort((a, b) => (b as any)[sortBy] - (a as any)[sortBy]);
  return results.slice(0, limit);
}

/** Get global latency overview */
export function getGlobalLatencyStats() {
  const sorted = [...globalSamples].sort((a, b) => a - b);
  const avg = sorted.length > 0 ? sorted.reduce((a, b) => a + b, 0) / sorted.length : 0;

  return {
    totalRequests: globalTotalRequests,
    totalErrors: globalTotalErrors,
    errorRate: globalTotalRequests > 0 ? Math.round((globalTotalErrors / globalTotalRequests) * 10000) / 100 : 0,
    p50: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    p99: percentile(sorted, 99),
    avg: Math.round(avg * 100) / 100,
    min: sorted.length > 0 ? Math.round(sorted[0] * 100) / 100 : 0,
    max: sorted.length > 0 ? Math.round(sorted[sorted.length - 1] * 100) / 100 : 0,
    sampleCount: sorted.length,
    trackedEndpoints: endpointMap.size,
  };
}

/** Reset all tracking data */
export function resetResponseTimeStats(): void {
  endpointMap.clear();
  globalTotalRequests = 0;
  globalTotalErrors = 0;
  globalSamples.length = 0;
}

// ─── Periodic cleanup of stale endpoints ─────────────────────────────────────
setInterval(() => {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000; // Remove endpoints not hit in 24h
  for (const [key, stats] of endpointMap) {
    if (stats.lastRequestAt < cutoff) {
      endpointMap.delete(key);
    }
  }
}, CLEANUP_INTERVAL_MS);
