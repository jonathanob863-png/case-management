import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const pool = mysql.createPool(process.env.DATABASE_URL);

async function main() {
  // Fix Crypto Report — got PTO/leave tags because 'pto' is a substring of 'crypto'
  await pool.execute(
    `UPDATE sops SET tags = ? WHERE id = ?`,
    ["cryptocurrency,blockchain,crypto report,financial crime,report", 210007]
  );
  console.log("Fixed Crypto Report (210007)");

  // Final verification
  const [total] = await pool.query(`SELECT COUNT(*) as cnt FROM sops WHERE deletedAt IS NULL`);
  const [withTags] = await pool.query(`SELECT COUNT(*) as cnt FROM sops WHERE deletedAt IS NULL AND tags IS NOT NULL AND tags != ''`);
  const [noSection] = await pool.query(`SELECT COUNT(*) as cnt FROM sops WHERE deletedAt IS NULL AND tags REGEXP '^[0-9]+\\\\.'`);
  
  console.log(`\nFinal stats: ${total[0].cnt} total, ${withTags[0].cnt} with tags, ${noSection[0].cnt} with section-heading tags`);
  
  // Count unique tags
  const [allSops] = await pool.query(`SELECT tags FROM sops WHERE deletedAt IS NULL AND tags IS NOT NULL AND tags != ''`);
  const uniqueTags = new Set();
  for (const row of allSops) {
    for (const tag of row.tags.split(",").map(t => t.trim().toLowerCase()).filter(Boolean)) {
      uniqueTags.add(tag);
    }
  }
  console.log(`Unique tags: ${uniqueTags.size}`);
  
  await pool.end();
}

main().catch(console.error);
