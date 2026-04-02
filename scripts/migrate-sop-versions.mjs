import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

try {
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS sop_versions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      sop_id INT NOT NULL,
      version VARCHAR(32),
      title VARCHAR(512) NOT NULL,
      content TEXT,
      tags VARCHAR(512),
      drive_url VARCHAR(1024),
      owner VARCHAR(256),
      edited_by_id INT,
      edited_by_name VARCHAR(256),
      change_note VARCHAR(512),
      created_at BIGINT NOT NULL
    )
  `);
  console.log("✅ sop_versions table created");
} catch (e) {
  console.error("Error:", e.message);
} finally {
  await conn.end();
}
