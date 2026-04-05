import { rawQuery, rawExecute } from "./server/rawDb";

async function main() {
  try {
    const cols = await rawQuery("SHOW COLUMNS FROM case_templates");
    console.log("Columns:", (cols as any[]).map((c: any) => c.Field).join(', '));
    
    // Try insert
    const result = await rawExecute(
      `INSERT INTO case_templates (name, category, subCategory, serviceType, description, defaultPhc, reviewPhc, slaNormalPri, slaHiPri, priorityDefault, estimatedDays, searchRequirements, reviewChecklist, isActive)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      ['TEST_TPL_DELETE', 'Test', 'SubTest', 'DDRS', 'Test desc', 4, 1, '3 days', '2 days', 'regular', 3, 'Test search', 'Test checklist']
    );
    console.log("Insert OK:", result.affectedRows);
    
    await rawExecute("DELETE FROM case_templates WHERE name = 'TEST_TPL_DELETE'");
    console.log("Cleanup OK");
  } catch (e: any) {
    console.error("Error:", e.message);
    console.error("Code:", e.code);
    console.error("SQL:", e.sql?.substring(0, 100));
  }
  process.exit(0);
}
main();
