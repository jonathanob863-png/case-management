/**
 * One-time migration: add passwordHash column to users table
 * Run: node scripts/add-password-hash.mjs
 */
import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const conn = await mysql.createConnection(url);
try {
  // Add passwordHash column if it doesn't exist
  await conn.execute(`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS passwordHash VARCHAR(256) NULL
  `);
  console.log("✅ passwordHash column added (or already exists)");
} catch (err) {
  // MySQL < 8.0 doesn't support IF NOT EXISTS on ALTER TABLE
  if (err.code === "ER_DUP_FIELDNAME") {
    console.log("✅ passwordHash column already exists — skipping");
  } else {
    throw err;
  }
} finally {
  await conn.end();
}
