import dotenv from 'dotenv';
dotenv.config();
import mysql from 'mysql2/promise';

const conn = await mysql.createConnection(process.env.DATABASE_URL);
await conn.execute(`
  CREATE TABLE IF NOT EXISTS case_evidence_files (
    id INT AUTO_INCREMENT PRIMARY KEY,
    caseId INT NOT NULL,
    caseRef VARCHAR(64) NOT NULL,
    fileName VARCHAR(512) NOT NULL,
    fileKey VARCHAR(1024) NOT NULL,
    fileUrl VARCHAR(2048) NOT NULL,
    fileSize INT DEFAULT 0,
    mimeType VARCHAR(128) DEFAULT 'application/octet-stream',
    category ENUM('witness_statement','cctv_footage','email_correspondence','financial_record','identity_document','contract','screenshot','audio_recording','forensic_report','legal_document','other') DEFAULT 'other',
    description TEXT,
    classification ENUM('UNCLASSIFIED','RESTRICTED','CONFIDENTIAL','SECRET') DEFAULT 'RESTRICTED',
    uploadedById VARCHAR(128) NOT NULL,
    uploadedByName VARCHAR(256) NOT NULL,
    isoAuditId INT,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    deletedAt TIMESTAMP NULL,
    INDEX idx_case_evidence_caseId (caseId),
    INDEX idx_case_evidence_caseRef (caseRef)
  )
`);
console.log('✅ case_evidence_files table created');

const [rows] = await conn.execute('SHOW TABLES LIKE "case_evidence_files"');
console.log('Verified:', rows.length > 0 ? 'exists' : 'NOT FOUND');
await conn.end();
