import mysql from 'mysql2/promise';

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const dupTitles = [
  'Investigation Report (IR) — Writing Standards',
  'Online Risk Profile (ORP) — Completion Guide',
  'RAZOR Intelligence Platform — Analyst Guide',
  'Digital Forensics Investigation Procedure',
  'Monitoring Searches — Source Library & Usage Guide',
  'Scorecard Metrics — Definitions & Calculation Guide',
  'Team Schedule & PTO Management Guide',
  'Case Management Intake & Triage Procedure'
];

for (const title of dupTitles) {
  const [rows] = await conn.execute(
    'SELECT id FROM sops WHERE title = ? AND deletedAt IS NULL ORDER BY updatedAt DESC',
    [title]
  );
  if (rows.length > 1) {
    for (let i = 1; i < rows.length; i++) {
      await conn.execute('UPDATE sops SET deletedAt = NOW() WHERE id = ?', [rows[i].id]);
    }
    console.log(`Removed ${rows.length - 1} duplicates of: ${title}`);
  }
}

// Fix version strings with double "v" prefix (e.g. "vv2.5" → "v2.5")
const [versionRows] = await conn.execute(
  "SELECT id, version FROM sops WHERE version LIKE 'vv%' AND deletedAt IS NULL"
);
for (const row of versionRows) {
  const fixed = row.version.replace(/^vv/, 'v');
  await conn.execute('UPDATE sops SET version = ? WHERE id = ?', [fixed, row.id]);
}
console.log(`Fixed ${versionRows.length} version strings with double-v prefix`);

// Set all draft SOPs to approved (they are reviewed content)
await conn.execute(
  "UPDATE sops SET approvalStatus = 'approved', approvedAt = NOW() WHERE approvalStatus = 'draft' AND deletedAt IS NULL"
);

const [[{ cnt }]] = await conn.execute('SELECT COUNT(*) as cnt FROM sops WHERE deletedAt IS NULL');
console.log('Total active SOPs after cleanup:', cnt);

await conn.end();
