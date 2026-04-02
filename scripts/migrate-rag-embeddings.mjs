import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

console.log("Creating case_embeddings table...");
await conn.execute(`
  CREATE TABLE IF NOT EXISTS case_embeddings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    case_id INT NOT NULL,
    case_type VARCHAR(50) NOT NULL DEFAULT 'case',
    embedding_text LONGTEXT NOT NULL,
    embedding_vector LONGTEXT NOT NULL,
    outcome VARCHAR(100),
    was_escalated TINYINT(1) DEFAULT 0,
    escalation_level VARCHAR(50),
    resolution_summary TEXT,
    severity VARCHAR(50),
    category VARCHAR(100),
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    INDEX idx_case_id (case_id),
    INDEX idx_case_type (case_type),
    INDEX idx_was_escalated (was_escalated)
  )
`);
console.log("✓ case_embeddings table created");

await conn.execute(`
  CREATE TABLE IF NOT EXISTS rag_recommendations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    target_case_id INT NOT NULL,
    target_type VARCHAR(50) NOT NULL DEFAULT 'case',
    escalation_probability DECIMAL(5,2) NOT NULL DEFAULT 0,
    recommended_action TEXT,
    confidence_score DECIMAL(5,2) NOT NULL DEFAULT 0,
    similar_case_ids TEXT,
    reasoning TEXT,
    generated_at BIGINT NOT NULL,
    analyst_override TINYINT(1) DEFAULT 0,
    override_reason TEXT,
    INDEX idx_target_case (target_case_id),
    INDEX idx_target_type (target_type)
  )
`);
console.log("✓ rag_recommendations table created");

await conn.end();
console.log("Migration complete.");
