import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const tables = [
  "ir_reports",
  "ddrs_reports",
  "orp_profiles",
  "ra_reports",
  "fincrime_reports",
  "crypto_reports",
];

async function run() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);
  for (const table of tables) {
    const [cols] = await conn.execute(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = ? AND COLUMN_NAME IN ('caseId', 'caseRef')`,
      [table]
    );
    const existing = cols.map((c) => c.COLUMN_NAME);
    const hasCaseId = existing.includes("caseId");
    const hasCaseRef = existing.includes("caseRef");

    if (hasCaseId && hasCaseRef) {
      console.log(`✓ ${table} already has both caseId + caseRef`);
      continue;
    }

    const alterParts = [];
    if (!hasCaseId) alterParts.push("ADD COLUMN caseId INT NULL");
    if (!hasCaseRef) alterParts.push("ADD COLUMN caseRef VARCHAR(64) NULL");

    await conn.execute(`ALTER TABLE \`${table}\` ${alterParts.join(", ")}`);

    // Add index on caseId if we just added it
    if (!hasCaseId) {
      try {
        await conn.execute(
          `ALTER TABLE \`${table}\` ADD INDEX idx_${table}_caseId (caseId)`
        );
      } catch (e) {
        // Index may already exist
      }
    }
    console.log(`✓ ${table} — added ${alterParts.length === 2 ? "caseId + caseRef" : !hasCaseId ? "caseId" : "caseRef"}`);
  }
  console.log("\n✓ Migration complete — all 6 report tables now have case linkage");
  await conn.end();
}

run().catch((e) => {
  console.error("Migration failed:", e.message);
  process.exit(1);
});
