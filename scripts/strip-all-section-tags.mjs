import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const pool = mysql.createPool(process.env.DATABASE_URL);

async function main() {
  const sectionPattern = /^\d+\.\s+/;

  // Get ALL SOPs with tags
  const [rows] = await pool.query(
    `SELECT id, title, tags FROM sops WHERE deletedAt IS NULL AND tags IS NOT NULL AND tags != ''`
  );

  let updated = 0;
  let stripped = 0;

  for (const row of rows) {
    const tags = row.tags.split(",").map(t => t.trim()).filter(Boolean);
    const goodTags = tags.filter(t => !sectionPattern.test(t));
    const badTags = tags.filter(t => sectionPattern.test(t));

    if (badTags.length > 0) {
      const newTagStr = goodTags.join(",");
      await pool.execute(
        `UPDATE sops SET tags = ? WHERE id = ?`,
        [newTagStr || null, row.id]
      );
      updated++;
      stripped += badTags.length;
      console.log(`  [${row.id}] "${row.title}" — removed ${badTags.length} section tags, kept ${goodTags.length} keyword tags`);
    }
  }

  console.log(`\n✅ Done: updated ${updated} SOPs, stripped ${stripped} section-heading tags`);

  // Verify
  const [verify] = await pool.query(
    `SELECT id, tags FROM sops WHERE deletedAt IS NULL AND tags IS NOT NULL AND tags REGEXP '^[0-9]+\\\\.'`
  );
  // Double-check in JS
  const [allRows] = await pool.query(
    `SELECT id, tags FROM sops WHERE deletedAt IS NULL AND tags IS NOT NULL AND tags != ''`
  );
  let remaining = 0;
  for (const r of allRows) {
    const tags = r.tags.split(",").map(t => t.trim()).filter(Boolean);
    if (tags.some(t => sectionPattern.test(t))) remaining++;
  }
  console.log(`Remaining SOPs with section-heading tags: ${remaining}`);

  await pool.end();
}

main().catch(console.error);
