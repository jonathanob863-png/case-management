import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { InsertUser, users } from "../drizzle/schema";
import { ENV } from './_core/env';
import { logger, dbLog } from "./logger";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _db: any = null;
let _connection: mysql.Connection | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
// NOTE: We use createConnection (not createPool/URL string) to avoid a TiDB
// limitation where prepared-statement LIMIT placeholders (execute()) are
// rejected with "Incorrect arguments to LIMIT". When drizzle is initialised
// with a raw URL string it creates a pool whose session calls execute();
// a single connection uses query() which TiDB accepts.
async function createDbConnection() {
  const connection = await mysql.createConnection(process.env.DATABASE_URL!);
  // Keep-alive: ping every 4 minutes to prevent idle connection timeout
  setInterval(async () => {
    try {
      await connection.ping();
    } catch {
      // Connection dropped — reset so next getDb() call reconnects
      dbLog.warn("[Database] Keep-alive ping failed, resetting connection");
      _db = null;
      _connection = null;
    }
  }, 4 * 60 * 1000);
  return connection;
}

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _connection = await createDbConnection();
      _db = drizzle(_connection);
    } catch (error) {
      dbLog.warn({ err: error }, "[Database] Failed to connect:");
      _db = null;
      _connection = null;
    }
  }
  // If connection was closed externally, reconnect
  if (_db && _connection) {
    try {
      await _connection.ping();
    } catch {
      dbLog.warn("[Database] Connection closed, reconnecting...");
      _db = null;
      _connection = null;
      try {
        _connection = await createDbConnection();
        _db = drizzle(_connection);
      } catch (reconnectError) {
        dbLog.warn({ err: reconnectError }, "[Database] Reconnect failed:");
        _db = null;
        _connection = null;
      }
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    dbLog.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod", "passwordHash"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    dbLog.error({ err: error }, "[Database] Failed to upsert user:");
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    dbLog.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// TODO: add feature queries here as your schema grows.
