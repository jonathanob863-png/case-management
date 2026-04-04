import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// 1. compliance_documents table — document vault with versioning & expiry
await conn.execute(`
  CREATE TABLE IF NOT EXISTS compliance_documents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenantId INT NOT NULL DEFAULT 1,
    title VARCHAR(512) NOT NULL,
    category VARCHAR(128) NOT NULL DEFAULT 'General',
    subcategory VARCHAR(128),
    description TEXT,
    fileUrl TEXT NOT NULL,
    fileKey VARCHAR(512) NOT NULL,
    fileName VARCHAR(512) NOT NULL,
    fileSize INT DEFAULT 0,
    mimeType VARCHAR(128),
    version INT NOT NULL DEFAULT 1,
    parentDocId INT,
    status ENUM('active','archived','expired','draft') NOT NULL DEFAULT 'active',
    expiryDate TIMESTAMP NULL,
    expiryAlertDays INT DEFAULT 30,
    tags JSON,
    uploadedById INT,
    uploadedByName VARCHAR(128),
    approvedById INT,
    approvedByName VARCHAR(128),
    approvedAt TIMESTAMP NULL,
    notes TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deletedAt TIMESTAMP NULL,
    INDEX idx_cd_tenant (tenantId),
    INDEX idx_cd_category (category),
    INDEX idx_cd_status (status),
    INDEX idx_cd_expiry (expiryDate),
    INDEX idx_cd_parent (parentDocId)
  )
`);
console.log("✅ compliance_documents table created");

// 2. Add teamId column to case_templates for team-scoped catalogues
try {
  await conn.execute(`ALTER TABLE case_templates ADD COLUMN teamId INT DEFAULT NULL`);
  console.log("✅ Added teamId to case_templates");
} catch (e) {
  if (e.code === "ER_DUP_FIELDNAME") {
    console.log("⏭ teamId already exists on case_templates");
  } else throw e;
}

// 3. Add teamName column for display
try {
  await conn.execute(`ALTER TABLE case_templates ADD COLUMN teamName VARCHAR(128) DEFAULT NULL`);
  console.log("✅ Added teamName to case_templates");
} catch (e) {
  if (e.code === "ER_DUP_FIELDNAME") {
    console.log("⏭ teamName already exists on case_templates");
  } else throw e;
}

// 4. Add linkedCaseRef to service_requests if not present (for linking back)
try {
  await conn.execute(`ALTER TABLE service_requests ADD COLUMN linkedCaseRef VARCHAR(64) DEFAULT NULL`);
  console.log("✅ Added linkedCaseRef to service_requests");
} catch (e) {
  if (e.code === "ER_DUP_FIELDNAME") {
    console.log("⏭ linkedCaseRef already exists on service_requests");
  } else throw e;
}

// 5. Add autoCreateCase flag to service_requests
try {
  await conn.execute(`ALTER TABLE service_requests ADD COLUMN autoCreatedCase BOOLEAN DEFAULT FALSE`);
  console.log("✅ Added autoCreatedCase to service_requests");
} catch (e) {
  if (e.code === "ER_DUP_FIELDNAME") {
    console.log("⏭ autoCreatedCase already exists on service_requests");
  } else throw e;
}

// 6. Seed some sample compliance documents categories
const categories = [
  "Policies & Procedures",
  "Audit Reports",
  "Certifications",
  "Risk Assessments",
  "Training Records",
  "Incident Reports",
  "Regulatory Filings",
  "Due Diligence Records",
  "Board Minutes",
  "SOP / Working Instructions",
];
console.log("📁 Document categories available:", categories.join(", "));

await conn.end();
console.log("✅ Migration v19 complete");
