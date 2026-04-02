import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const tables = [
  // Core tenant table
  `CREATE TABLE IF NOT EXISTS tenants (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenantRef VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(64) NOT NULL UNIQUE,
    logoUrl TEXT,
    primaryDomain VARCHAR(255),
    industry VARCHAR(100),
    region VARCHAR(100),
    status ENUM('trial','active','suspended','cancelled') DEFAULT 'trial',
    planTier ENUM('starter','professional','enterprise') DEFAULT 'starter',
    seatCount INT DEFAULT 5,
    trialEndsAt TIMESTAMP NULL,
    billingEmail VARCHAR(255),
    notes TEXT,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`,

  // Tenant user memberships
  `CREATE TABLE IF NOT EXISTS tenant_users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenantId INT NOT NULL,
    userId VARCHAR(255) NOT NULL,
    userName VARCHAR(255),
    userEmail VARCHAR(255),
    role ENUM('owner','admin','analyst','viewer') DEFAULT 'analyst',
    status ENUM('active','suspended') DEFAULT 'active',
    joinedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    lastSeenAt TIMESTAMP NULL
  )`,

  // Invite links for onboarding
  `CREATE TABLE IF NOT EXISTS tenant_invites (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenantId INT NOT NULL,
    inviteToken VARCHAR(64) NOT NULL UNIQUE,
    email VARCHAR(255),
    role ENUM('owner','admin','analyst','viewer') DEFAULT 'analyst',
    invitedBy VARCHAR(255),
    status ENUM('pending','accepted','expired','revoked') DEFAULT 'pending',
    expiresAt TIMESTAMP NOT NULL,
    acceptedAt TIMESTAMP NULL,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,

  // Per-report billing records
  `CREATE TABLE IF NOT EXISTS tenant_billing (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenantId INT NOT NULL,
    reportType VARCHAR(100) NOT NULL,
    reportRef VARCHAR(64),
    amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'GBP',
    status ENUM('pending','invoiced','paid','waived') DEFAULT 'pending',
    analystId VARCHAR(255),
    analystName VARCHAR(255),
    notes TEXT,
    billedAt TIMESTAMP NULL,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,

  // Tenant autonomy config (for AI analysts)
  `CREATE TABLE IF NOT EXISTS tenant_ai_config (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenantId INT NOT NULL UNIQUE,
    l1AutoCloseFp TINYINT(1) DEFAULT 1,
    fpConfidenceThreshold INT DEFAULT 85,
    l1MaxSeverity ENUM('low','medium','high','critical') DEFAULT 'medium',
    l2AutoExecuteSoar TINYINT(1) DEFAULT 0,
    humanApprovalForCritical TINYINT(1) DEFAULT 1,
    aiAnalystsEnabled TINYINT(1) DEFAULT 1,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`,
];

try {
  for (const sql of tables) {
    const tableName = sql.match(/CREATE TABLE IF NOT EXISTS (\w+)/)?.[1];
    await conn.execute(sql);
    console.log(`✓ ${tableName}`);
  }
  console.log('\nSaaS tenant schema migration complete.');
} catch (e) {
  console.error('Migration error:', e.message);
} finally {
  await conn.end();
}
