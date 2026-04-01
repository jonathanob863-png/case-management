/**
 * Direct SQL migration for Case Management System tables
 * Run: node scripts/migrate_cms.mjs
 */
import mysql from "mysql2/promise";
import * as dotenv from "dotenv";
dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const conn = await mysql.createConnection(DATABASE_URL);
console.log("Connected to database");

const migrations = [
  // 1. Case Templates
  `CREATE TABLE IF NOT EXISTS case_templates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(256) NOT NULL UNIQUE,
    category VARCHAR(128),
    description TEXT,
    defaultPhc FLOAT DEFAULT 0,
    reviewPhc FLOAT DEFAULT 0,
    slaNormalPri VARCHAR(64),
    slaHiPri VARCHAR(64),
    isActive BOOLEAN DEFAULT TRUE,
    createdAt TIMESTAMP NOT NULL DEFAULT NOW(),
    updatedAt TIMESTAMP NOT NULL DEFAULT NOW() ON UPDATE NOW()
  )`,

  // 2. Team Members
  `CREATE TABLE IF NOT EXISTS team_members (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(256) NOT NULL,
    email VARCHAR(320) NOT NULL UNIQUE,
    region ENUM('EMEA','APAC','MPK') NOT NULL,
    role ENUM('analyst','som','admin') DEFAULT 'analyst',
    smeProducts TEXT,
    ptoAllowance FLOAT DEFAULT 25,
    ptoUsed FLOAT DEFAULT 0,
    isActive BOOLEAN DEFAULT TRUE,
    weeklyCapacityHours FLOAT DEFAULT 36,
    createdAt TIMESTAMP NOT NULL DEFAULT NOW(),
    updatedAt TIMESTAMP NOT NULL DEFAULT NOW() ON UPDATE NOW()
  )`,

  // 3. Cases (new schema - already dropped old version)
  `CREATE TABLE IF NOT EXISTS cases (
    id INT AUTO_INCREMENT PRIMARY KEY,
    caseRef VARCHAR(64) NOT NULL UNIQUE,
    title VARCHAR(512) NOT NULL,
    template VARCHAR(256),
    status ENUM('new','in_progress','in_review','on_hold','completed') DEFAULT 'new',
    priority ENUM('regular','high') DEFAULT 'regular',
    region ENUM('EMEA','APAC','MPK') NOT NULL,
    analyst VARCHAR(256),
    analystEmail VARCHAR(320),
    supporting TEXT,
    reviewer VARCHAR(256),
    phc FLOAT DEFAULT 0,
    ahc FLOAT DEFAULT 0,
    dueDate TIMESTAMP NULL,
    completedDate TIMESTAMP NULL,
    notes TEXT,
    isMonitoring BOOLEAN DEFAULT FALSE,
    isLis BOOLEAN DEFAULT FALSE,
    createdBy INT,
    createdAt TIMESTAMP NOT NULL DEFAULT NOW(),
    updatedAt TIMESTAMP NOT NULL DEFAULT NOW() ON UPDATE NOW()
  )`,

  // 4. Case Notes
  `CREATE TABLE IF NOT EXISTS case_notes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    caseId INT NOT NULL,
    content TEXT NOT NULL,
    type ENUM('note','passdown','update','escalation','mention') DEFAULT 'note',
    authorName VARCHAR(256),
    authorEmail VARCHAR(320),
    createdBy INT,
    createdAt TIMESTAMP NOT NULL DEFAULT NOW()
  )`,

  // 5. Case Archive
  `CREATE TABLE IF NOT EXISTS case_archive (
    id INT AUTO_INCREMENT PRIMARY KEY,
    caseRef VARCHAR(64) NOT NULL,
    title VARCHAR(512) NOT NULL,
    template VARCHAR(256),
    priority ENUM('regular','high') DEFAULT 'regular',
    region ENUM('EMEA','APAC','MPK') NOT NULL,
    analyst VARCHAR(256),
    analystEmail VARCHAR(320),
    supporting TEXT,
    reviewer VARCHAR(256),
    phc FLOAT DEFAULT 0,
    ahc FLOAT DEFAULT 0,
    isMonitoring BOOLEAN DEFAULT FALSE,
    isLis BOOLEAN DEFAULT FALSE,
    notes TEXT,
    completedDate TIMESTAMP NULL,
    archivedAt TIMESTAMP NOT NULL DEFAULT NOW(),
    weekKey VARCHAR(16),
    createdAt TIMESTAMP NOT NULL
  )`,

  // 6. PTO Requests
  `CREATE TABLE IF NOT EXISTS pto_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    memberEmail VARCHAR(320) NOT NULL,
    memberName VARCHAR(256),
    region ENUM('EMEA','APAC','MPK'),
    startDate TIMESTAMP NOT NULL,
    endDate TIMESTAMP NOT NULL,
    days FLOAT DEFAULT 1,
    type ENUM('annual','sick','public_holiday','wfh','other') DEFAULT 'annual',
    status ENUM('pending','approved','rejected') DEFAULT 'pending',
    notes TEXT,
    approvedBy VARCHAR(256),
    createdAt TIMESTAMP NOT NULL DEFAULT NOW(),
    updatedAt TIMESTAMP NOT NULL DEFAULT NOW() ON UPDATE NOW()
  )`,

  // 7. SOM Passdowns
  `CREATE TABLE IF NOT EXISTS som_passdowns (
    id INT AUTO_INCREMENT PRIMARY KEY,
    somName VARCHAR(256) NOT NULL,
    somEmail VARCHAR(320),
    region ENUM('EMEA','APAC','MPK') NOT NULL,
    weekKey VARCHAR(16) NOT NULL,
    content TEXT NOT NULL,
    highlights TEXT,
    escalations TEXT,
    staffingNotes TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT NOW(),
    updatedAt TIMESTAMP NOT NULL DEFAULT NOW() ON UPDATE NOW()
  )`,

  // 8. Case Audit Log
  `CREATE TABLE IF NOT EXISTS case_audit_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    caseRef VARCHAR(64),
    userEmail VARCHAR(320),
    userName VARCHAR(256),
    action VARCHAR(256) NOT NULL,
    level ENUM('INFO','WARN','ERROR','SECURITY') DEFAULT 'INFO',
    detail TEXT,
    metadata TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
];

// Seed default templates
const seedTemplates = `
INSERT IGNORE INTO case_templates (name, category, defaultPhc, reviewPhc, slaNormalPri, slaHiPri) VALUES
  ('Monitoring', 'Monitoring', 1.0, 0.5, '5 days', '24 hours'),
  ('Due Diligence - Standard', 'Due Diligence', 8.0, 2.0, '10 days', '3 days'),
  ('Due Diligence - Enhanced', 'Due Diligence', 16.0, 4.0, '15 days', '5 days'),
  ('Investigation - Standard', 'Investigation', 12.0, 3.0, '14 days', '3 days'),
  ('Investigation - Complex', 'Investigation', 24.0, 6.0, '21 days', '5 days'),
  ('TRA - Travel Risk Assessment', 'Risk Assessment', 4.0, 1.0, '5 days', '24 hours'),
  ('ERA - Event Risk Assessment', 'Risk Assessment', 6.0, 1.5, '7 days', '48 hours'),
  ('ORP - Online Risk Profile', 'Risk Assessment', 8.0, 2.0, '10 days', '3 days'),
  ('LIS - Legal Information Sharing', 'Legal', 2.0, 0.5, '3 days', '24 hours'),
  ('Hi-Pri Monitoring', 'Monitoring', 2.0, 0.5, '24 hours', '4 hours')
`;

for (const sql of migrations) {
  const tableName = sql.match(/CREATE TABLE IF NOT EXISTS (\w+)/)?.[1];
  console.log(`Creating table: ${tableName}`);
  await conn.execute(sql);
}

console.log("Seeding default templates...");
await conn.execute(seedTemplates);

await conn.end();
console.log("✅ All CMS tables created and seeded successfully!");
