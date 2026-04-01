/**
 * Migration script: Drop old cases/case_notes tables and create new CMS schema
 * Run with: node scripts/migrate_cases.mjs
 */
import mysql from "mysql2/promise";
import * as dotenv from "dotenv";
dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const conn = await mysql.createConnection(DATABASE_URL);

console.log("Connected to database");

// Drop old tables that will be replaced
const dropStatements = [
  "DROP TABLE IF EXISTS case_notes",
  "DROP TABLE IF EXISTS cases",
];

for (const sql of dropStatements) {
  console.log(`Executing: ${sql}`);
  await conn.execute(sql);
}

console.log("Old tables dropped. Running Drizzle migration next...");
await conn.end();
console.log("Done. Now run: pnpm drizzle-kit generate && pnpm drizzle-kit migrate");
