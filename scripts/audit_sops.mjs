import mysql from 'mysql2/promise';

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const [rows] = await conn.execute(
  'SELECT id, title, category, version, LENGTH(content) as len, LEFT(content, 200) as preview FROM sops WHERE deletedAt IS NULL ORDER BY category, title'
);

console.log(`\n=== SOP CONTENT AUDIT (${rows.length} total) ===\n`);

const thin = [];
const ok = [];

for (const r of rows) {
  const len = r.len ?? 0;
  const status = len < 500 ? '❌ THIN' : len < 1500 ? '⚠️  SHORT' : '✅ OK';
  if (len < 1500) thin.push(r);
  else ok.push(r);
  console.log(`${status} [${len} chars] v${r.version} — ${r.title} (${r.category})`);
  if (len < 500) {
    console.log(`   Preview: ${r.preview?.replace(/\n/g, ' ').substring(0, 150)}...`);
  }
}

console.log(`\n=== SUMMARY ===`);
console.log(`✅ Adequate (≥1500 chars): ${ok.length}`);
console.log(`⚠️  Short (500-1499 chars): ${thin.filter(r => (r.len ?? 0) >= 500).length}`);
console.log(`❌ Thin (<500 chars): ${thin.filter(r => (r.len ?? 0) < 500).length}`);
console.log(`\nSOPs needing rewrite (< 1500 chars):`);
thin.forEach(r => console.log(`  - [${r.len} chars] ${r.title}`));

await conn.end();
