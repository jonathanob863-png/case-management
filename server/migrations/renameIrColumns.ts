/**
 * Migration: Drop legacy ccnGsoc/ccnGsii columns from ir_reports.
 *
 * The table already has a `caseRef` column (varchar 128) that holds the data.
 * The old ccnGsoc/ccnGsii columns are empty (0 rows with data).
 * We also need to add `secondaryRef` if it doesn't exist yet.
 *
 * Idempotent — checks column existence before altering.
 */
import { rawQuery, rawExecute } from "../rawDb";

export async function renameIrColumns(): Promise<void> {
  const tag = "[Migration:RenameIrColumns]";
  try {
    const cols = await rawQuery<{ COLUMN_NAME: string }>(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ir_reports'
       AND COLUMN_NAME IN ('ccnGsoc', 'ccnGsii', 'secondaryRef')`,
      []
    );
    const colNames = cols.map((c: any) => c.COLUMN_NAME);

    // Drop the empty legacy ccnGsoc column (caseRef already exists with data)
    if (colNames.includes("ccnGsoc")) {
      await rawExecute(`ALTER TABLE ir_reports DROP COLUMN ccnGsoc`, []);
      console.log(`${tag} Dropped legacy ccnGsoc column`);
    }

    // Drop the empty legacy ccnGsii column
    if (colNames.includes("ccnGsii")) {
      // Add secondaryRef first if it doesn't exist
      if (!colNames.includes("secondaryRef")) {
        await rawExecute(
          `ALTER TABLE ir_reports ADD COLUMN secondaryRef VARCHAR(64) DEFAULT NULL AFTER caseRef`,
          []
        );
        console.log(`${tag} Added secondaryRef column`);
      }
      await rawExecute(`ALTER TABLE ir_reports DROP COLUMN ccnGsii`, []);
      console.log(`${tag} Dropped legacy ccnGsii column`);
    }

    console.log(`${tag} Migration complete`);
  } catch (e: any) {
    console.error(`${tag} Error:`, e?.message);
  }
}
