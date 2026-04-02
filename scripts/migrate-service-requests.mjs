import mysql from "mysql2/promise";
import * as dotenv from "dotenv";
dotenv.config();

const db = await mysql.createConnection(process.env.DATABASE_URL);

await db.execute(`
  CREATE TABLE IF NOT EXISTS service_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    requestRef VARCHAR(32) NOT NULL,
    requesterId INT,
    requesterName VARCHAR(128) NOT NULL,
    requesterEmail VARCHAR(320),
    requesterDepartment VARCHAR(128),
    requestType VARCHAR(64) NOT NULL,
    priority ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
    region VARCHAR(32),
    subjectName VARCHAR(256),
    subjectType VARCHAR(64),
    subjectRegion VARCHAR(64),
    requestDetails JSON,
    businessJustification TEXT,
    gdprLawfulBasis VARCHAR(128),
    gdprDataCategories JSON,
    gdprRetentionDays INT,
    gdprConfirmedAt TIMESTAMP NULL,
    gdprConfirmedBy INT,
    assignedAnalystId INT,
    assignedAnalystName VARCHAR(128),
    status ENUM('pending_gdpr','pending_approval','approved','active','completed','rejected') NOT NULL DEFAULT 'pending_gdpr',
    reviewedById INT,
    reviewedByName VARCHAR(128),
    managerNotes TEXT,
    reviewedAt TIMESTAMP NULL,
    linkedCaseId INT,
    dueDate TIMESTAMP NULL,
    completedAt TIMESTAMP NULL,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )
`);
console.log("✓ service_requests table created");

await db.execute(`
  CREATE TABLE IF NOT EXISTS service_request_comments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    requestId INT NOT NULL,
    authorId INT,
    authorName VARCHAR(128) NOT NULL,
    content TEXT NOT NULL,
    isInternal TINYINT(1) NOT NULL DEFAULT 0,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`);
console.log("✓ service_request_comments table created");

await db.end();
console.log("Migration complete.");
