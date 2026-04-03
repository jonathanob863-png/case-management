import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// Check which tables exist
const [rows] = await conn.execute("SHOW TABLES");
const existingTables = rows.map((r) => Object.values(r)[0]);

const toCheck = ["dora_controls", "gdpr_controls", "stakeholder_tokens"];
for (const t of toCheck) {
  console.log(`${t}: ${existingTables.includes(t) ? "EXISTS" : "MISSING"}`);
}

// Check column name for assignedTo in cases
const [cols] = await conn.execute("SHOW COLUMNS FROM cases");
const assignedCol = cols.find((c) => c.Field.toLowerCase().includes("assign"));
console.log("Assigned column in cases:", assignedCol?.Field ?? "not found");

// Fix: create the correct index using the actual column name
if (assignedCol) {
  try {
    await conn.execute(`CREATE INDEX IF NOT EXISTS idx_cases_assignedTo ON cases(\`${assignedCol.Field}\`)`);
    console.log(`Created index on cases.${assignedCol.Field}`);
  } catch (e) {
    console.log(`Index error: ${e.message}`);
  }
}

// Remove tenantId from schema for tables that don't exist in DB
const missingTables = toCheck.filter((t) => !existingTables.includes(t));
console.log("\nMissing tables (will remove tenantId from schema):", missingTables);

await conn.end();
