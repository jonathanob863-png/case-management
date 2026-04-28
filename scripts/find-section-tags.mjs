import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const pool = mysql.createPool(process.env.DATABASE_URL);

async function main() {
  // Find all SOPs with tags that look like section headings (numbered patterns)
  const [rows] = await pool.query(
    `SELECT id, title, tags FROM sops WHERE deletedAt IS NULL AND tags IS NOT NULL AND tags != ''`
  );

  const sectionPattern = /^\d+\.\s+/;
  let totalSectionTags = 0;
  let affectedSops = 0;
  const tagFreq = new Map();

  for (const row of rows) {
    const tags = row.tags.split(",").map(t => t.trim()).filter(Boolean);
    const sectionTags = tags.filter(t => sectionPattern.test(t));
    if (sectionTags.length > 0) {
      affectedSops++;
      totalSectionTags += sectionTags.length;
      for (const t of sectionTags) {
        tagFreq.set(t, (tagFreq.get(t) || 0) + 1);
      }
    }
  }

  console.log(`\nTotal SOPs with section-heading tags: ${affectedSops}`);
  console.log(`Total section-heading tag instances: ${totalSectionTags}`);
  console.log(`\nTop section-heading tags:`);
  const sorted = [...tagFreq.entries()].sort((a, b) => b[1] - a[1]);
  for (const [tag, count] of sorted.slice(0, 20)) {
    console.log(`  "${tag}" — ${count} SOPs`);
  }

  // Show some sample SOPs
  console.log(`\nSample affected SOPs:`);
  for (const row of rows.slice(0, 5)) {
    const tags = row.tags.split(",").map(t => t.trim()).filter(Boolean);
    const sectionTags = tags.filter(t => sectionPattern.test(t));
    if (sectionTags.length > 0) {
      console.log(`  ID ${row.id}: "${row.title}"`);
      console.log(`    Section tags: ${sectionTags.join(", ")}`);
      console.log(`    Good tags: ${tags.filter(t => !sectionPattern.test(t)).join(", ")}`);
    }
  }

  await pool.end();
}

main().catch(console.error);
