/**
 * Apply tenant isolation migration directly to the database.
 * Adds tenantId column to all 63 tables and creates indexes.
 * Safe to run multiple times — uses ADD COLUMN IF NOT EXISTS.
 */
import { readFileSync } from "fs";
import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const connection = await mysql.createConnection(DATABASE_URL);

const sql = readFileSync("/tmp/tenant_migration.sql", "utf8");
const statements = sql
  .split("\n")
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith("--"));

console.log(`Applying ${statements.length} statements...`);

let ok = 0;
let skipped = 0;
let errors = 0;

for (const stmt of statements) {
  try {
    await connection.execute(stmt);
    ok++;
    if (ok % 10 === 0) process.stdout.write(`  ${ok}/${statements.length}\r`);
  } catch (err) {
    const msg = err.message || "";
    // "Duplicate column name" means already applied — safe to skip
    if (msg.includes("Duplicate column name") || msg.includes("already exists")) {
      skipped++;
    } else {
      console.error(`\nERROR on: ${stmt}`);
      console.error(`  ${msg}`);
      errors++;
    }
  }
}

await connection.end();
console.log(`\nDone: ${ok} applied, ${skipped} already existed, ${errors} errors`);
if (errors > 0) process.exit(1);
