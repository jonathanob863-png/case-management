/**
 * Creates the section_archives table for universal section archiving
 */
import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

await conn.execute(`
  CREATE TABLE IF NOT EXISTS section_archives (
    id INT AUTO_INCREMENT PRIMARY KEY,
    module VARCHAR(64) NOT NULL COMMENT 'Module name: investigation_case_files, hr_investigations, kyc_aml',
    record_id INT NOT NULL COMMENT 'ID of the parent record in the module',
    section_key VARCHAR(128) NOT NULL COMMENT 'Field/section key e.g. who_involved, findings, evidenceLog',
    content LONGTEXT NOT NULL COMMENT 'Archived content snapshot',
    archived_by VARCHAR(255) DEFAULT NULL COMMENT 'User who archived',
    archived_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    restored_at TIMESTAMP NULL DEFAULT NULL,
    restored_by VARCHAR(255) DEFAULT NULL,
    notes VARCHAR(512) DEFAULT NULL,
    INDEX idx_module_record (module, record_id),
    INDEX idx_section (module, record_id, section_key)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`);

console.log("✅ section_archives table created");
await conn.end();
