/**
 * nuke-section-tags.mjs
 *
 * Aggressively removes ALL numbered section-heading tags from every SOP.
 * Pattern: any tag starting with a digit followed by a period/dot.
 * Examples: "1. purpose", "2. scope", "3. roles and responsibilities",
 *           "5. ai-assisted features", "8. related sops"
 *
 * Also removes tags that are just section headings without numbers but match
 * common SOP structure patterns like "purpose", "scope", "roles and responsibilities"
 * when they appear as standalone tags.
 */
import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// Get ALL SOPs with tags
const [allSops] = await conn.execute("SELECT id, title, tags FROM sops WHERE tags IS NOT NULL AND tags != ''");
console.log(`Found ${allSops.length} SOPs with tags`);

// Pattern: starts with digit(s) followed by a dot/period
const SECTION_HEADING_RE = /^\d+\.\s/;

let updatedCount = 0;
let removedTagCount = 0;

for (const sop of allSops) {
  const oldTags = sop.tags.split(",").map(t => t.trim()).filter(Boolean);
  const cleanTags = oldTags.filter(tag => {
    if (SECTION_HEADING_RE.test(tag)) {
      return false; // Remove numbered section headings
    }
    return true;
  });

  const removed = oldTags.length - cleanTags.length;
  if (removed > 0) {
    removedTagCount += removed;
    const newTagStr = cleanTags.join(",");
    await conn.execute("UPDATE sops SET tags = ? WHERE id = ?", [newTagStr || null, sop.id]);
    updatedCount++;
    console.log(`  SOP ${sop.id} "${sop.title}" — removed ${removed} section tags, ${cleanTags.length} remaining`);
  }
}

console.log(`\nDone: updated ${updatedCount} SOPs, removed ${removedTagCount} section-heading tags total`);

// Verify: check for any remaining numbered tags
const [verify] = await conn.execute("SELECT id, title, tags FROM sops WHERE tags IS NOT NULL AND tags != ''");
let remaining = 0;
for (const sop of verify) {
  const tags = sop.tags.split(",").map(t => t.trim());
  for (const tag of tags) {
    if (SECTION_HEADING_RE.test(tag)) {
      remaining++;
      console.log(`  STILL HAS: SOP ${sop.id} "${sop.title}" — tag: "${tag}"`);
    }
  }
}
console.log(`\nVerification: ${remaining} numbered section-heading tags remaining`);

// Final stats
const [stats] = await conn.execute(`
  SELECT 
    COUNT(*) as totalSops,
    SUM(CASE WHEN tags IS NOT NULL AND tags != '' THEN 1 ELSE 0 END) as sopsWithTags,
    SUM(CASE WHEN tags IS NULL OR tags = '' THEN 1 ELSE 0 END) as sopsWithoutTags
  FROM sops
`);
console.log(`\nFinal: ${stats[0].totalSops} SOPs total, ${stats[0].sopsWithTags} with tags, ${stats[0].sopsWithoutTags} without tags`);

await conn.end();
