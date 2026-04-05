import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const tables = [
  `CREATE TABLE IF NOT EXISTS sanctions_screenings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    subjectType ENUM('person','company','vessel','other') NOT NULL DEFAULT 'person',
    subjectName VARCHAR(512) NOT NULL,
    caseId INT,
    ddrsReportId INT,
    matchCount INT DEFAULT 0,
    highestScore INT DEFAULT 0,
    result ENUM('clear','potential_match','confirmed_match','review_required') NOT NULL DEFAULT 'clear',
    matchDetails JSON,
    dataSources TEXT,
    gdprConsent BOOLEAN DEFAULT FALSE,
    screenedBy VARCHAR(256),
    screenedByUserId INT,
    reviewNotes TEXT,
    reviewedBy VARCHAR(256),
    reviewedAt TIMESTAMP NULL,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS country_risk_profiles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    countryCode VARCHAR(3) NOT NULL,
    countryName VARCHAR(256) NOT NULL,
    compositeScore INT DEFAULT 0,
    categoryScores JSON,
    riskLevel ENUM('low','medium','high','critical') NOT NULL DEFAULT 'low',
    travelAdvisory ENUM('normal','exercise_caution','reconsider_travel','do_not_travel') DEFAULT 'normal',
    sanctionsRegimes TEXT,
    keyRiskFactors TEXT,
    dataSources JSON,
    lastRefreshed TIMESTAMP NULL,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS corporate_registry_lookups (
    id INT AUTO_INCREMENT PRIMARY KEY,
    companyName VARCHAR(512) NOT NULL,
    companyNumber VARCHAR(64),
    jurisdiction VARCHAR(64) DEFAULT 'GB',
    ddrsReportId INT,
    profileData JSON,
    officersData JSON,
    pscData JSON,
    filingHistory JSON,
    riskFlags JSON,
    gdprConsent BOOLEAN DEFAULT FALSE,
    lookupBy VARCHAR(256),
    lookupByUserId INT,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS digital_footprint_scans (
    id INT AUTO_INCREMENT PRIMARY KEY,
    searchQuery VARCHAR(256) NOT NULL,
    searchType ENUM('username','email','phone','name') NOT NULL DEFAULT 'username',
    orpProfileId INT,
    platformsChecked INT DEFAULT 0,
    accountsFound INT DEFAULT 0,
    results JSON,
    presenceSummary TEXT,
    gdprConsent BOOLEAN DEFAULT FALSE,
    scannedBy VARCHAR(256),
    scannedByUserId INT,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS playbook_templates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(512) NOT NULL,
    category ENUM('data_breach','insider_threat','executive_threat','fraud_investigation','sanctions_hit','cyber_incident','physical_security','supply_chain','other') NOT NULL DEFAULT 'other',
    mitreAttackIds TEXT,
    steps JSON,
    caseTemplateId INT,
    slaMilestones JSON,
    checklist JSON,
    description TEXT,
    createdBy VARCHAR(256),
    isActive BOOLEAN DEFAULT TRUE,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL
  )`
];

for (const sql of tables) {
  const tableName = sql.match(/CREATE TABLE IF NOT EXISTS (\w+)/)?.[1];
  try {
    await conn.execute(sql);
    console.log(`✅ Created table: ${tableName}`);
  } catch (e) {
    console.log(`⚠️  Table ${tableName}: ${e.message}`);
  }
}

await conn.end();
console.log("Done — all enhancement tables created.");
