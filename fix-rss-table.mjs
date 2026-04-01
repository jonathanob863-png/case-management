import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const statements = [
  // Add feed_url column if it doesn't exist
  `ALTER TABLE rss_feed_sources ADD COLUMN IF NOT EXISTS feed_url TEXT`,
  // Add monitor_id column if it doesn't exist
  `ALTER TABLE rss_feed_sources ADD COLUMN IF NOT EXISTS monitor_id VARCHAR(100)`,
  // Copy url to feed_url where feed_url is null
  `UPDATE rss_feed_sources SET feed_url = url WHERE feed_url IS NULL AND url IS NOT NULL`,
];

for (const sql of statements) {
  try {
    await conn.execute(sql);
    console.log("✓ OK:", sql.substring(0, 60));
  } catch (e) {
    console.error("✗ Error:", e.message, "SQL:", sql.substring(0, 60));
  }
}

await conn.end();
console.log("Done.");
