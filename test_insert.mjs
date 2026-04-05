import { createPool } from 'mysql2/promise';
import { readFileSync } from 'fs';

// Read DATABASE_URL from the env file
const envContent = readFileSync('/home/ubuntu/team-portal-showcase/.env', 'utf8');
const dbUrl = envContent.match(/DATABASE_URL="?([^"\n]+)"?/)?.[1];
if (!dbUrl) { console.error('No DATABASE_URL found'); process.exit(1); }

const pool = createPool(dbUrl);

try {
  // Check columns
  const [cols] = await pool.query("SHOW COLUMNS FROM case_templates");
  console.log("Columns:", cols.map(c => c.Field).join(', '));
  
  // Try a simple insert
  const [result] = await pool.execute(
    `INSERT INTO case_templates (name, category, subCategory, serviceType, description, defaultPhc, reviewPhc, slaNormalPri, slaHiPri, priorityDefault, estimatedDays, searchRequirements, reviewChecklist, isActive)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    ['TEST_TEMPLATE_DELETE_ME', 'Test', 'SubTest', 'DDRS', 'Test desc', 4, 1, '3 days', '2 days', 'regular', 3, 'Test search', 'Test checklist']
  );
  console.log("Insert OK:", result);
  
  // Cleanup
  await pool.execute("DELETE FROM case_templates WHERE name = 'TEST_TEMPLATE_DELETE_ME'");
  console.log("Cleanup OK");
} catch (e) {
  console.error("Error:", e.message);
  console.error("Code:", e.code);
  console.error("SQL State:", e.sqlState);
}

await pool.end();
