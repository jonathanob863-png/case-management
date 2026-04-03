/**
 * rawDb.ts
 * Provides a shared raw mysql2 connection pool for tables that are NOT in the Drizzle schema
 * (e.g. ai_analysts, ai_decisions, service_requests, tenants, etc.)
 *
 * Uses a connection pool for resilience — individual connections are automatically recycled
 * on error, preventing "closed state" failures after server restarts or idle timeouts.
 *
 * Usage:
 *   import { rawQuery, rawExecute } from "./rawDb";
 *   const [rows] = await rawQuery("SELECT * FROM ai_analysts");
 *   await rawExecute("INSERT INTO ai_analysts (name) VALUES (?)", ["AI-L1"]);
 */
import mysql from "mysql2/promise";

let _pool: mysql.Pool | null = null;

function getPool(): mysql.Pool {
  if (_pool) return _pool;
  _pool = mysql.createPool({
    uri: process.env.DATABASE_URL!,
    connectionLimit: 50,
    waitForConnections: true,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
  });
  return _pool;
}

/** Run a SELECT — returns rows array */
export async function rawQuery<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  const pool = getPool();
  const [rows] = await pool.query(sql, params);
  return rows as T[];
}

/** Run an INSERT/UPDATE/DELETE — returns the ResultSetHeader */
export async function rawExecute(sql: string, params: any[] = []): Promise<mysql.ResultSetHeader> {
  const pool = getPool();
  const [result] = await pool.execute(sql, params);
  return result as mysql.ResultSetHeader;
}
