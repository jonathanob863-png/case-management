import 'dotenv/config';
import mysql from 'mysql2/promise';

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// Get all SOPs with their tags
const [rows] = await conn.execute('SELECT id, title, tags FROM sops WHERE tags IS NOT NULL AND tags != "" ORDER BY id');

// Collect all tags with frequency
const tagFreq = {};
const tagToSops = {};
for (const row of rows) {
  const tags = row.tags.split(',').map(t => t.trim()).filter(Boolean);
  for (const tag of tags) {
    tagFreq[tag] = (tagFreq[tag] || 0) + 1;
    if (!tagToSops[tag]) tagToSops[tag] = [];
    tagToSops[tag].push(row.id);
  }
}

// Sort by frequency descending
const sorted = Object.entries(tagFreq).sort((a, b) => b[1] - a[1]);

console.log(`\n=== Total unique tags: ${sorted.length} ===\n`);
console.log('Tag | Count | SOP IDs');
console.log('--- | ----- | -------');
for (const [tag, count] of sorted) {
  const sopIds = tagToSops[tag].slice(0, 5).join(', ') + (tagToSops[tag].length > 5 ? '...' : '');
  console.log(`${tag} | ${count} | ${sopIds}`);
}

await conn.end();
