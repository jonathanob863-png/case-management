/**
 * lazyJobRunner.ts — CloudRun-compatible background job scheduler
 * ─────────────────────────────────────────────────────────────────────────────
 * Production Audit P1-D
 *
 * Problem: setInterval timers fire continuously even when CloudRun scales to
 * zero, causing missed runs and wasted cold-start CPU. On scale-up, multiple
 * instances each start their own timers, leading to duplicate work.
 *
 * Solution: A hybrid approach that works in both environments:
 *
 * 1. **Request-triggered lazy execution** — on each incoming HTTP request,
 *    check which jobs are overdue and run them. This naturally piggybacks on
 *    traffic and works with scale-to-zero.
 *
 * 2. **Fallback interval** — if the server stays alive (dev mode or persistent
 *    deployment), a single low-frequency interval (every 60s) checks for
 *    overdue jobs. This ensures jobs still run during idle periods.
 *
 * 3. **Distributed lock via DB** — before running a job, acquire a row-level
 *    lock in `job_last_run` to prevent duplicate execution across instances.
 *
 * Usage:
 *   import { registerLazyJob, lazyJobMiddleware } from "./lazyJobRunner";
 *
 *   // Register a job
 *   registerLazyJob({
 *     name: "complianceDigest",
 *     intervalMs: 6 * 60 * 60 * 1000, // every 6 hours
 *     fn: runComplianceDigest,
 *   });
 *
 *   // Add middleware to Express (runs overdue jobs on each request)
 *   app.use(lazyJobMiddleware());
 */

import { logger } from "./logger";
import { rawQuery, rawExecute } from "./rawDb";
import type { Request, Response, NextFunction } from "express";

// ─── Types ───────────────────────────────────────────────────────────────────

interface LazyJob {
  name: string;
  /** Minimum interval between runs in milliseconds */
  intervalMs: number;
  /** The async function to execute */
  fn: () => Promise<void>;
  /** Last known run timestamp (in-memory cache) */
  lastRun: number;
  /** Whether the job is currently running (prevents overlap) */
  running: boolean;
}

// ─── Registry ────────────────────────────────────────────────────────────────

const _jobs = new Map<string, LazyJob>();

/**
 * Register a background job for lazy execution.
 */
export function registerLazyJob(opts: {
  name: string;
  intervalMs: number;
  fn: () => Promise<void>;
}): void {
  _jobs.set(opts.name, {
    name: opts.name,
    intervalMs: opts.intervalMs,
    fn: opts.fn,
    lastRun: 0,
    running: false,
  });
  logger.info(`[LazyJobs] Registered: "${opts.name}" (every ${Math.round(opts.intervalMs / 60_000)}m)`);
}

// ─── DB-backed distributed lock ──────────────────────────────────────────────

const JOB_TABLE = "job_last_run";

async function ensureJobTable(): Promise<void> {
  try {
    await rawExecute(`
      CREATE TABLE IF NOT EXISTS ${JOB_TABLE} (
        job_name VARCHAR(128) PRIMARY KEY,
        last_run_at BIGINT NOT NULL DEFAULT 0,
        instance_id VARCHAR(64) DEFAULT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
  } catch {
    // Table may already exist — ignore
  }
}

let tableReady = false;
const INSTANCE_ID = `${process.pid}-${Date.now().toString(36)}`;

/**
 * Try to acquire the job lock. Returns true if this instance should run the job.
 */
async function tryAcquireJobLock(name: string, intervalMs: number): Promise<boolean> {
  if (!tableReady) {
    await ensureJobTable();
    tableReady = true;
  }

  const now = Date.now();
  const cutoff = now - intervalMs;

  // Upsert: only update if last_run_at is older than the interval
  const result = await rawExecute(
    `INSERT INTO ${JOB_TABLE} (job_name, last_run_at, instance_id)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE
       last_run_at = IF(last_run_at < ?, VALUES(last_run_at), last_run_at),
       instance_id = IF(last_run_at < ?, VALUES(instance_id), instance_id)`,
    [name, now, INSTANCE_ID, cutoff, cutoff]
  );

  // affectedRows === 2 means the ON DUPLICATE KEY UPDATE actually changed the row
  return result.affectedRows === 2;
}

// ─── Execution engine ────────────────────────────────────────────────────────

async function runOverdueJobs(): Promise<void> {
  const now = Date.now();

  for (const job of _jobs.values()) {
    // Skip if still within interval or already running
    if (job.running) continue;
    if (now - job.lastRun < job.intervalMs) continue;

    // Try distributed lock
    try {
      const acquired = await tryAcquireJobLock(job.name, job.intervalMs);
      if (!acquired) {
        // Another instance ran it recently — update our cache
        job.lastRun = now;
        continue;
      }
    } catch (e: any) {
      // DB not ready yet — skip this cycle
      continue;
    }

    // Run the job
    job.running = true;
    job.lastRun = now;

    // Fire and forget — don't block the request
    (async () => {
      const start = performance.now();
      try {
        await job.fn();
        const elapsed = Math.round(performance.now() - start);
        logger.info(`[LazyJobs] ✓ "${job.name}" completed in ${elapsed}ms`);
      } catch (e: any) {
        logger.error({ err: e?.message }, `[LazyJobs] ✗ "${job.name}" failed:`);
      } finally {
        job.running = false;
      }
    })();
  }
}

// ─── Express middleware ──────────────────────────────────────────────────────

let lastMiddlewareRun = 0;
const MIDDLEWARE_THROTTLE_MS = 10_000; // Don't check more than once per 10s

/**
 * Express middleware that triggers overdue job checks on incoming requests.
 * Throttled to avoid running on every single request.
 */
export function lazyJobMiddleware() {
  return (_req: Request, _res: Response, next: NextFunction) => {
    const now = Date.now();
    if (now - lastMiddlewareRun >= MIDDLEWARE_THROTTLE_MS) {
      lastMiddlewareRun = now;
      // Fire and forget — don't delay the response
      runOverdueJobs().catch(() => {});
    }
    next();
  };
}

// ─── Fallback interval for persistent servers ────────────────────────────────

let fallbackTimer: ReturnType<typeof setInterval> | null = null;

/**
 * Start a low-frequency fallback timer (60s) for environments where the server
 * stays alive between requests. Safe to call multiple times.
 */
export function startFallbackTimer(): void {
  if (fallbackTimer) return;
  fallbackTimer = setInterval(() => {
    runOverdueJobs().catch(() => {});
  }, 60_000);
  // Unref so it doesn't keep the process alive during shutdown
  if (fallbackTimer && typeof fallbackTimer === "object" && "unref" in fallbackTimer) {
    (fallbackTimer as NodeJS.Timeout).unref();
  }
  logger.info("[LazyJobs] Fallback timer started (60s interval)");
}

/**
 * Stop the fallback timer and clear all job state.
 */
export function stopLazyJobs(): void {
  if (fallbackTimer) {
    clearInterval(fallbackTimer);
    fallbackTimer = null;
  }
  _jobs.clear();
  logger.info("[LazyJobs] All lazy jobs stopped");
}

/**
 * List all registered jobs with their status (for admin/health endpoint).
 */
export function listLazyJobs(): Array<{
  name: string;
  intervalMs: number;
  lastRun: number;
  running: boolean;
}> {
  return Array.from(_jobs.values()).map((j) => ({
    name: j.name,
    intervalMs: j.intervalMs,
    lastRun: j.lastRun,
    running: j.running,
  }));
}
