/**
 * rawDb.ts
 * Provides a shared raw mysql2 connection for tables that are NOT in the Drizzle schema
 * (e.g. ai_analysts, ai_decisions, service_requests, tenants, etc.)
 *
 * Usage:
 *   import { rawQuery, rawExecute } from "./rawDb";
 *   const [rows] = await rawQuery("SELECT * FROM ai_analysts");
 *   await rawExecute("INSERT INTO ai_analysts (name) VALUES (?)", ["AI-L1"]);
 */
import mysql from "mysql2/promise";

let _conn: mysql.Connection | null = null;

async function getConn(): Promise<mysql.Connection> {
  if (_conn) {
    try {
      await _conn.ping();
      return _conn;
    } catch {
      _conn = null;
    }
  }
  _conn = await mysql.createConnection(process.env.DATABASE_URL!);
  // Keep-alive ping every 4 minutes
  setInterval(async () => {
    try { await _conn?.ping(); }
    catch { _conn = null; }
  }, 4 * 60 * 1000);
  return _conn;
}

/** Run a SELECT — returns [rows, fields] */
export async function rawQuery<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  const conn = await getConn();
  const [rows] = await conn.query(sql, params);
  return rows as T[];
}

/** Run an INSERT/UPDATE/DELETE — returns the ResultSetHeader */
export async function rawExecute(sql: string, params: any[] = []): Promise<mysql.ResultSetHeader> {
  const conn = await getConn();
  const [result] = await conn.execute(sql, params);
  return result as mysql.ResultSetHeader;
}
