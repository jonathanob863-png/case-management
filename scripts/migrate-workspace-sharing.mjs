import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const statements = [
  `CREATE TABLE IF NOT EXISTS sop_clones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    source_sop_id INT NOT NULL,
    target_tenant_id INT NOT NULL DEFAULT 0,
    clone_ref VARCHAR(16) NOT NULL,
    title VARCHAR(500) NOT NULL,
    content LONGTEXT,
    category VARCHAR(100),
    cloned_by INT NOT NULL,
    cloned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_clone_ref (clone_ref),
    INDEX idx_target_tenant (target_tenant_id)
  )`,
  `CREATE TABLE IF NOT EXISTS workspace_share_links (
    id INT AUTO_INCREMENT PRIMARY KEY,
    token VARCHAR(64) NOT NULL,
    items JSON NOT NULL,
    created_by INT NOT NULL,
    expires_at DATETIME NOT NULL,
    used_at DATETIME,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_token (token)
  )`,
];

for (const sql of statements) {
  try {
    await conn.execute(sql);
    const tableName = sql.match(/CREATE TABLE IF NOT EXISTS (\w+)/)?.[1];
    console.log(`✓ Table ${tableName} ready`);
  } catch (err) {
    console.error("Error:", err.message);
  }
}

await conn.end();
console.log("✓ Workspace sharing migration complete");
