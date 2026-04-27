/**
 * rawDb.ts
 * Provides a shared raw mysql2 connection pool for tables that are NOT in the Drizzle schema
 * (e.g. ai_analysts, ai_decisions, service_requests, tenants, etc.)
 *
 * Features:
 *  - Automatic retry on connection failure (up to 5 attempts, 3s delay)
 *  - Cached pool health status (avoids per-query getConnection+release overhead)
 *  - Graceful shutdown via closeDb()
 *  - Startup environment validation via validateEnvironment()
 *
 * Usage:
 *   import { rawQuery, rawExecute } from "./rawDb";
 *   const [rows] = await rawQuery("SELECT * FROM ai_analysts");
 *   await rawExecute("INSERT INTO ai_analysts (name) VALUES (?)", ["AI-L1"]);
 */
import mysql from "mysql2/promise";
import type { Pool } from "mysql2/promise";
import { logger, dbLog } from "./logger";

let pool: Pool | null = null;
let connectionAttempts = 0;
const MAX_RETRY_ATTEMPTS = 5;
const RETRY_DELAY_MS = 3000;

// ─── Pool health cache ────────────────────────────────────────────────────────
// Instead of calling getConnection+release on every single query,
// cache the health status and only re-check every 30 seconds.
let lastHealthCheck = 0;
let poolHealthy = false;
const HEALTH_CHECK_INTERVAL_MS = 30_000;

// ─── Pool management ──────────────────────────────────────────────────────────

/**
 * Get database pool with cached health check.
 * Only performs actual connection test every 30s instead of every query.
 */
export async function getRawDb(): Promise<Pool> {
  const now = Date.now();

  // Fast path: pool exists and was recently verified healthy
  if (pool && poolHealthy && (now - lastHealthCheck) < HEALTH_CHECK_INTERVAL_MS) {
    return pool;
  }

  // Pool exists but needs health re-check
  if (pool) {
    try {
      const connection = await pool.getConnection();
      connection.release();
      lastHealthCheck = now;
      poolHealthy = true;
      return pool;
    } catch {
      dbLog.warn("[DB] Pool connection failed, reinitialising...");
      pool = null;
      poolHealthy = false;
    }
  }

  return initializePool();
}

async function initializePool(): Promise<Pool> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL environment variable not set");

  try {
    dbLog.info("[DB] Initialising connection pool...");

    pool = mysql.createPool({
      uri: databaseUrl,
      // Production-tuned pool settings (Audit P1-B)
      connectionLimit: parseInt(process.env.DB_POOL_SIZE ?? "20", 10),
      enableKeepAlive: true,
      keepAliveInitialDelay: 10_000,  // 10s delay before first keep-alive probe
      decimalNumbers: true,
      waitForConnections: true,
      queueLimit: 200,               // Bound the queue to prevent unbounded memory growth
      idleTimeout: 60_000,           // Close idle connections after 60s
      maxIdle: 10,                   // Keep at most 10 idle connections
      connectTimeout: 10_000,        // 10s connect timeout
    });

    // Test the connection
    const testConnection = await pool.getConnection();
    await testConnection.ping();
    testConnection.release();

    logger.info("✅ Database pool initialised successfully\n");
    connectionAttempts = 0;
    lastHealthCheck = Date.now();
    poolHealthy = true;
    return pool;
  } catch (error) {
    connectionAttempts++;
    const msg = error instanceof Error ? error.message : String(error);
    logger.error(`\n❌ Database connection failed (attempt ${connectionAttempts}/${MAX_RETRY_ATTEMPTS}):`);
    logger.error(`   ${msg}\n`);
    pool = null;
    poolHealthy = false;

    if (connectionAttempts < MAX_RETRY_ATTEMPTS) {
      logger.info(`Retrying in ${RETRY_DELAY_MS / 1000} seconds...\n`);
      await sleep(RETRY_DELAY_MS);
      return initializePool();
    }

    throw new Error(
      `Failed to connect to database after ${MAX_RETRY_ATTEMPTS} attempts. ` +
      `Check DATABASE_URL and ensure your database is running.`
    );
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ─── Public query helpers ─────────────────────────────────────────────────────

// ─── Slow-query logger ──────────────────────────────────────────────────────
// Logs queries exceeding SLOW_QUERY_THRESHOLD_MS to an in-memory ring buffer
// and persists them to the slow_query_log table for admin review.
const SLOW_QUERY_THRESHOLD_MS = 500;
const SLOW_QUERY_RING_SIZE = 200;
interface SlowQueryEntry {
  sql: string;
  durationMs: number;
  timestamp: Date;
  caller: string;
}
const slowQueryRing: SlowQueryEntry[] = [];
let slowQueryTableReady = false;

async function ensureSlowQueryTable(): Promise<void> {
  if (slowQueryTableReady) return;
  try {
    const p = await getRawDb();
    await p.execute(`
      CREATE TABLE IF NOT EXISTS slow_query_log (
        id INT AUTO_INCREMENT PRIMARY KEY,
        sql_text TEXT NOT NULL,
        duration_ms INT NOT NULL,
        caller VARCHAR(255) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_slow_duration (duration_ms),
        INDEX idx_slow_created (created_at)
      )
    `);
    slowQueryTableReady = true;
  } catch {
    // Table creation failed — log to ring only
  }
}

function getCallerInfo(): string {
  const stack = new Error().stack || '';
  const lines = stack.split('\n');
  // Skip Error, logSlowQuery, rawQuery/rawExecute — find the actual caller
  for (let i = 3; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.includes('rawDb') || line.includes('node_modules')) continue;
    const match = line.match(/at\s+(?:async\s+)?([^\s(]+)/);
    if (match) return match[1].slice(0, 255);
  }
  return 'unknown';
}

// ─── Slow-query alerting ──────────────────────────────────────────────────
// Tracks slow query timestamps in a 5-minute sliding window.
// When count exceeds ALERT_THRESHOLD, sends an owner notification (with cooldown).
const SLOW_QUERY_ALERT_THRESHOLD = 10;
const SLOW_QUERY_ALERT_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const SLOW_QUERY_ALERT_COOLDOWN_MS = 30 * 60 * 1000; // 30 min cooldown between alerts
const slowQueryAlertWindow: number[] = []; // timestamps of recent slow queries
let lastSlowQueryAlertAt = 0;

async function checkSlowQueryAlert(): Promise<void> {
  const now = Date.now();
  slowQueryAlertWindow.push(now);
  // Prune entries outside the 5-minute window
  while (slowQueryAlertWindow.length > 0 && slowQueryAlertWindow[0] < now - SLOW_QUERY_ALERT_WINDOW_MS) {
    slowQueryAlertWindow.shift();
  }
  // Check threshold
  if (slowQueryAlertWindow.length >= SLOW_QUERY_ALERT_THRESHOLD && (now - lastSlowQueryAlertAt) > SLOW_QUERY_ALERT_COOLDOWN_MS) {
    lastSlowQueryAlertAt = now;
    try {
      const { notifyOwner } = await import('./_core/notification.js');
      const topCallers = getTopCallers(5);
      await notifyOwner({
        title: `\u26a0\ufe0f Slow Query Alert: ${slowQueryAlertWindow.length} slow queries in 5 minutes`,
        content: `${slowQueryAlertWindow.length} queries exceeded ${SLOW_QUERY_THRESHOLD_MS}ms in the last 5 minutes.\n\nTop callers:\n${topCallers.map(c => `  \u2022 ${c.caller} (${c.count}x, avg ${c.avgMs}ms)`).join('\n')}\n\nCheck Ops Health \u2192 Slow Queries tab for details.`,
      });
      dbLog.warn(`[SlowQueryAlert] Sent alert: ${slowQueryAlertWindow.length} slow queries in 5min window`);
    } catch {
      // Don't let alert failures affect the query
    }
  }
}

/** Get top N callers from the ring buffer for alerting */
function getTopCallers(n: number): { caller: string; count: number; avgMs: number }[] {
  const callerMap = new Map<string, { count: number; totalMs: number }>();
  for (const entry of slowQueryRing) {
    const existing = callerMap.get(entry.caller) || { count: 0, totalMs: 0 };
    existing.count++;
    existing.totalMs += entry.durationMs;
    callerMap.set(entry.caller, existing);
  }
  return Array.from(callerMap.entries())
    .map(([caller, { count, totalMs }]) => ({ caller, count, avgMs: Math.round(totalMs / count) }))
    .sort((a, b) => b.count - a.count)
    .slice(0, n);
}

/** Get alert status for the dashboard */
export function getSlowQueryAlertStatus() {
  const now = Date.now();
  const recentCount = slowQueryAlertWindow.filter(t => t > now - SLOW_QUERY_ALERT_WINDOW_MS).length;
  return {
    recentCount,
    threshold: SLOW_QUERY_ALERT_THRESHOLD,
    windowMinutes: SLOW_QUERY_ALERT_WINDOW_MS / 60_000,
    lastAlertAt: lastSlowQueryAlertAt ? new Date(lastSlowQueryAlertAt).toISOString() : null,
    cooldownMinutes: SLOW_QUERY_ALERT_COOLDOWN_MS / 60_000,
    alertActive: recentCount >= SLOW_QUERY_ALERT_THRESHOLD,
  };
}

async function logSlowQuery(sql: string, durationMs: number): Promise<void> {
  const caller = getCallerInfo();
  const entry: SlowQueryEntry = { sql: sql.slice(0, 2000), durationMs, timestamp: new Date(), caller };
  
  // Ring buffer
  slowQueryRing.push(entry);
  if (slowQueryRing.length > SLOW_QUERY_RING_SIZE) slowQueryRing.shift();
  
  dbLog.warn({ durationMs, caller, sql: sql.slice(0, 120) }, '[SlowQuery] Query exceeded threshold');
  
  // Check alert threshold (fire-and-forget)
  checkSlowQueryAlert().catch(() => {});
  
  // Persist to DB (fire-and-forget)
  try {
    await ensureSlowQueryTable();
    if (slowQueryTableReady) {
      const p = await getRawDb();
      await p.execute(
        'INSERT INTO slow_query_log (sql_text, duration_ms, caller) VALUES (?, ?, ?)',
        [sql.slice(0, 2000), Math.round(durationMs), caller]
      );
    }
  } catch {
    // Don't let logging failures affect the actual query
  }
}

/** Get recent slow queries from the in-memory ring buffer */
export function getSlowQueryRing(): SlowQueryEntry[] {
  return [...slowQueryRing];
}

// ─── Auto-Index Suggestions ──────────────────────────────────────────────────
// Analyzes slow queries to find repeated table+column patterns in WHERE/ORDER BY
// and suggests indexes that could improve performance.

interface IndexSuggestion {
  table: string;
  columns: string[];
  reason: string;
  queryCount: number;
  avgDurationMs: number;
  sampleQuery: string;
  priority: 'high' | 'medium' | 'low';
}

/** Parse a SQL query to extract table name and WHERE/ORDER BY columns */
function parseSqlPatterns(sql: string): { table: string; whereColumns: string[]; orderColumns: string[] } | null {
  const normalized = sql.replace(/\s+/g, ' ').trim().toUpperCase();
  
  // Extract table name from SELECT...FROM or UPDATE...SET or DELETE FROM
  let table = '';
  const fromMatch = sql.match(/FROM\s+([`'"]?)(\w+)\1/i);
  const updateMatch = sql.match(/UPDATE\s+([`'"]?)(\w+)\1/i);
  const deleteMatch = sql.match(/DELETE\s+FROM\s+([`'"]?)(\w+)\1/i);
  if (fromMatch) table = fromMatch[2];
  else if (updateMatch) table = updateMatch[2];
  else if (deleteMatch) table = deleteMatch[2];
  if (!table) return null;

  // Extract WHERE columns (simple patterns: col = ?, col IN (?), col LIKE ?)
  const whereColumns: string[] = [];
  const whereMatch = sql.match(/WHERE\s+(.+?)(?:ORDER|GROUP|LIMIT|HAVING|$)/is);
  if (whereMatch) {
    const whereClause = whereMatch[1];
    const colMatches = whereClause.matchAll(/([`'"]?)(\w+)\1\s*(?:=|IN|LIKE|>|<|>=|<=|!=|IS)\s/gi);
    for (const m of colMatches) {
      const col = m[2].toLowerCase();
      // Skip common non-column words
      if (!['and', 'or', 'not', 'null', 'true', 'false', 'select', 'from'].includes(col)) {
        whereColumns.push(col);
      }
    }
  }

  // Extract ORDER BY columns
  const orderColumns: string[] = [];
  const orderMatch = sql.match(/ORDER\s+BY\s+(.+?)(?:LIMIT|$)/is);
  if (orderMatch) {
    const orderClause = orderMatch[1];
    const colMatches = orderClause.matchAll(/([`'"]?)(\w+)\1(?:\s+(?:ASC|DESC))?/gi);
    for (const m of colMatches) {
      const col = m[2].toLowerCase();
      if (!['asc', 'desc'].includes(col)) {
        orderColumns.push(col);
      }
    }
  }

  return { table: table.toLowerCase(), whereColumns: [...new Set(whereColumns)], orderColumns: [...new Set(orderColumns)] };
}

/** Analyze slow queries and generate index suggestions */
export function getAutoIndexSuggestions(): IndexSuggestion[] {
  // Combine ring buffer entries
  const entries = [...slowQueryRing];
  if (entries.length === 0) return [];

  // Group by table+columns pattern
  const patternMap = new Map<string, {
    table: string;
    columns: string[];
    queries: { sql: string; durationMs: number }[];
  }>();

  for (const entry of entries) {
    const parsed = parseSqlPatterns(entry.sql);
    if (!parsed || parsed.whereColumns.length === 0) continue;

    const key = `${parsed.table}:${parsed.whereColumns.sort().join(',')}`;
    const existing = patternMap.get(key);
    if (existing) {
      existing.queries.push({ sql: entry.sql, durationMs: entry.durationMs });
    } else {
      patternMap.set(key, {
        table: parsed.table,
        columns: parsed.whereColumns,
        queries: [{ sql: entry.sql, durationMs: entry.durationMs }],
      });
    }
  }

  // Convert to suggestions, sorted by impact
  const suggestions: IndexSuggestion[] = [];
  for (const [, pattern] of patternMap) {
    const avgMs = Math.round(pattern.queries.reduce((s, q) => s + q.durationMs, 0) / pattern.queries.length);
    const count = pattern.queries.length;
    const priority = count >= 5 && avgMs >= 1000 ? 'high' : count >= 3 || avgMs >= 800 ? 'medium' : 'low';

    suggestions.push({
      table: pattern.table,
      columns: pattern.columns,
      reason: `${count} slow queries (avg ${avgMs}ms) filter on ${pattern.columns.join(', ')}`,
      queryCount: count,
      avgDurationMs: avgMs,
      sampleQuery: pattern.queries[0].sql.slice(0, 200),
      priority,
    });
  }

  return suggestions.sort((a, b) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    if (priorityOrder[a.priority] !== priorityOrder[b.priority]) return priorityOrder[a.priority] - priorityOrder[b.priority];
    return b.queryCount * b.avgDurationMs - a.queryCount * a.avgDurationMs;
  });
}

/** Run a SELECT — returns rows array */
export async function rawQuery<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  const p = await getRawDb();
  const start = performance.now();
  try {
    const [rows] = await p.query(sql, params);
    const elapsed = performance.now() - start;
    if (elapsed > SLOW_QUERY_THRESHOLD_MS) logSlowQuery(sql, elapsed);
    return rows as T[];
  } catch (err) {
    const elapsed = performance.now() - start;
    if (elapsed > SLOW_QUERY_THRESHOLD_MS) logSlowQuery(sql, elapsed);
    // Mark pool as needing re-check on next call
    poolHealthy = false;
    throw err;
  }
}

/**
 * Tenant-scoped SELECT — automatically injects AND tenantId = ? into the query.
 * Use this instead of rawQuery when the table has a tenantId column.
 * 
 * @param sql - The SQL query (SELECT)
 * @param params - Query parameters
 * @param tenantId - The tenant ID from ctx.user.tenantId
 */
export async function rawQueryScoped<T = any>(sql: string, params: any[], tenantId: number): Promise<T[]> {
  const upperSql = sql.toUpperCase();
  let scopedSql: string;
  
  if (upperSql.includes('WHERE')) {
    // Find the position after the WHERE clause conditions, before ORDER BY/LIMIT/GROUP BY
    const insertionKeywords = ['ORDER BY', 'LIMIT', 'GROUP BY'];
    let insertPos = sql.length;
    for (const kw of insertionKeywords) {
      const idx = upperSql.indexOf(kw);
      if (idx !== -1 && idx < insertPos) insertPos = idx;
    }
    scopedSql = `${sql.slice(0, insertPos)} AND tenantId = ? ${sql.slice(insertPos)}`;
  } else if (upperSql.includes('ORDER BY') || upperSql.includes('LIMIT') || upperSql.includes('GROUP BY')) {
    const insertionKeywords = ['ORDER BY', 'LIMIT', 'GROUP BY'];
    let insertPos = sql.length;
    for (const kw of insertionKeywords) {
      const idx = upperSql.indexOf(kw);
      if (idx !== -1 && idx < insertPos) insertPos = idx;
    }
    scopedSql = `${sql.slice(0, insertPos)} WHERE tenantId = ? ${sql.slice(insertPos)}`;
  } else {
    scopedSql = `${sql} WHERE tenantId = ?`;
  }
  
  return rawQuery<T>(scopedSql, [...params, tenantId]);
}

/**
 * Tenant-scoped INSERT/UPDATE/DELETE — automatically adds AND tenantId = ? to WHERE clause.
 * For INSERT, caller must include tenantId in the values.
 */
export async function rawExecuteScoped(sql: string, params: any[], tenantId: number): Promise<mysql.ResultSetHeader> {
  const upperSql = sql.toUpperCase();
  let scopedSql = sql;
  
  // Only add tenant filtering for UPDATE/DELETE with WHERE clause
  if ((upperSql.startsWith('UPDATE') || upperSql.startsWith('DELETE')) && upperSql.includes('WHERE')) {
    const insertionKeywords = ['ORDER BY', 'LIMIT'];
    let insertPos = sql.length;
    for (const kw of insertionKeywords) {
      const idx = upperSql.indexOf(kw);
      if (idx !== -1 && idx < insertPos) insertPos = idx;
    }
    scopedSql = `${sql.slice(0, insertPos)} AND tenantId = ? ${sql.slice(insertPos)}`;
    return rawExecute(scopedSql, [...params, tenantId]);
  }
  
  return rawExecute(sql, params);
}

/** Run an INSERT/UPDATE/DELETE — returns the ResultSetHeader */
export async function rawExecute(sql: string, params: any[] = []): Promise<mysql.ResultSetHeader> {
  const p = await getRawDb();
  const start = performance.now();
  try {
    const [result] = await p.execute(sql, params);
    const elapsed = performance.now() - start;
    if (elapsed > SLOW_QUERY_THRESHOLD_MS) logSlowQuery(sql, elapsed);
    return result as mysql.ResultSetHeader;
  } catch (err) {
    const elapsed = performance.now() - start;
    if (elapsed > SLOW_QUERY_THRESHOLD_MS) logSlowQuery(sql, elapsed);
    poolHealthy = false;
    throw err;
  }
}

/**
 * Run a series of SQL statements inside a single transaction.
 * Automatically commits on success and rolls back on error.
 * Returns the result of the callback.
 */
export async function rawTransaction<T>(
  fn: (conn: mysql.PoolConnection) => Promise<T>
): Promise<T> {
  const p = await getRawDb();
  const conn = await p.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// ─── Lifecycle helpers ────────────────────────────────────────────────────────

/**
 * Close database connections (for graceful shutdown).
 */
export async function closeDb(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    poolHealthy = false;
    dbLog.info("[DB] Database connections closed");
  }
}

// ─── Keep-alive ping ─────────────────────────────────────────────────────────
// TiDB serverless drops idle connections after ~4 minutes.
// Ping every 2 minutes to keep the pool warm.
// Also refreshes the health cache so subsequent queries skip the health check.
const KEEP_ALIVE_INTERVAL_MS = 2 * 60 * 1000;
let keepAliveTimer: ReturnType<typeof setInterval> | null = null;

function startKeepAlive() {
  if (keepAliveTimer) return;
  keepAliveTimer = setInterval(async () => {
    try {
      const p = await getRawDb();
      await p.query('SELECT 1');
      // Refresh health cache on successful ping
      lastHealthCheck = Date.now();
      poolHealthy = true;
    } catch (e) {
      poolHealthy = false;
      dbLog.warn({ err: (e as Error).message }, '[DB] Keep-alive ping failed:');
    }
  }, KEEP_ALIVE_INTERVAL_MS);
  dbLog.info('[DB] Keep-alive ping started (every 2 min)');
}

// Start keep-alive once pool is ready
getRawDb().then(() => startKeepAlive()).catch(() => {});

/**
 * Get pool status for health checks.
 */
export async function getDbHealth(): Promise<{ status: "healthy" | "unhealthy"; error?: string }> {
  try {
    const p = await getRawDb();
    const conn = await p.getConnection();
    await conn.ping();
    conn.release();
    lastHealthCheck = Date.now();
    poolHealthy = true;
    return { status: "healthy" };
  } catch (error) {
    poolHealthy = false;
    return {
      status: "unhealthy",
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

// ─── Table init cache ─────────────────────────────────────────────────────────
// Prevents repeated CREATE TABLE IF NOT EXISTS calls on every request.
// Once a table is created, it's cached for the process lifetime.
const _initializedTables = new Set<string>();

/**
 * Run a CREATE TABLE IF NOT EXISTS statement only once per process lifetime.
 * Subsequent calls with the same table name are no-ops.
 */
export async function ensureTable(tableName: string, createSql: string, params: any[] = []): Promise<void> {
  if (_initializedTables.has(tableName)) return;
  await rawExecute(createSql, params);
  _initializedTables.add(tableName);
}

// ─── Environment validation ───────────────────────────────────────────────────

/**
 * Validates all required environment variables on startup.
 * Prevents cryptic errors later by failing fast with clear messages.
 */
export function validateEnvironment(): void {
  const required = ["DATABASE_URL", "JWT_SECRET"];
  const optional = ["OPENAI_API_KEY", "SMTP_HOST", "AWS_ACCESS_KEY_ID", "VITE_GOOGLE_MAPS_API_KEY"];

  const missing: string[] = [];
  const warnings: string[] = [];

  for (const key of required) {
    if (!process.env[key]) {
      missing.push(key);
    } else if (key === "JWT_SECRET" && process.env[key]!.length < 32) {
      missing.push(`${key} (must be at least 32 characters)`);
    }
  }

  for (const key of optional) {
    if (!process.env[key]) warnings.push(key);
  }

  if (missing.length > 0) {
    logger.error("\n❌ STARTUP ERROR: Missing required environment variables:");
    missing.forEach(k => logger.error(`   - ${k}`));
    logger.error("\nSet these in your .env file and try again.\n");
    process.exit(1);
  }

  if (warnings.length > 0) {
    logger.warn("\n⚠️  WARNING: Optional features disabled (env vars not set):");
    warnings.forEach(k => logger.warn(`   - ${k} (some features will be limited)`));
    logger.warn("\nSee README.md for setup instructions.\n");
  }

  logger.info("✅ Environment validation passed\n");
}
