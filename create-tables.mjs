import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const tables = [
  `CREATE TABLE IF NOT EXISTS rss_feed_sources (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    url TEXT NOT NULL,
    category VARCHAR(100),
    is_active TINYINT(1) DEFAULT 1,
    last_fetched_at DATETIME,
    fetch_interval_mins INT DEFAULT 60,
    created_by VARCHAR(255),
    created_at DATETIME DEFAULT NOW(),
    updated_at DATETIME DEFAULT NOW() ON UPDATE NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS country_risk_register (
    id INT AUTO_INCREMENT PRIMARY KEY,
    country_name VARCHAR(255) NOT NULL,
    iso_code VARCHAR(3),
    risk_rating ENUM('LOW','MEDIUM','HIGH','CRITICAL','UNASSESSED') DEFAULT 'UNASSESSED',
    threat_summary TEXT,
    political_stability TEXT,
    security_environment TEXT,
    crime_level VARCHAR(50),
    health_risks TEXT,
    travel_advisory VARCHAR(100),
    key_threats TEXT,
    last_reviewed_at DATETIME,
    reviewed_by VARCHAR(255),
    created_by VARCHAR(255),
    created_at DATETIME DEFAULT NOW(),
    updated_at DATETIME DEFAULT NOW() ON UPDATE NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS subject_entities (
    id INT AUTO_INCREMENT PRIMARY KEY,
    entity_ref VARCHAR(50) UNIQUE,
    name VARCHAR(255) NOT NULL,
    entity_type ENUM('person','organisation','location','vessel','vehicle','domain','other') DEFAULT 'person',
    risk_level ENUM('LOW','MEDIUM','HIGH','CRITICAL','UNKNOWN') DEFAULT 'UNKNOWN',
    aliases TEXT,
    nationality VARCHAR(100),
    dob VARCHAR(50),
    summary TEXT,
    linked_case_ids TEXT,
    linked_razor_ids TEXT,
    linked_orp_ids TEXT,
    linked_ddrs_ids TEXT,
    watchlist_status ENUM('active','inactive','cleared') DEFAULT 'inactive',
    created_by VARCHAR(255),
    created_at DATETIME DEFAULT NOW(),
    updated_at DATETIME DEFAULT NOW() ON UPDATE NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS periodic_reviews (
    id INT AUTO_INCREMENT PRIMARY KEY,
    review_ref VARCHAR(50) UNIQUE,
    title VARCHAR(255) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    review_type ENUM('country','subject','topic','incident') DEFAULT 'country',
    review_frequency ENUM('weekly','monthly','quarterly','ad_hoc') DEFAULT 'monthly',
    status ENUM('draft','in_review','approved','published') DEFAULT 'draft',
    sections_json LONGTEXT,
    analyst VARCHAR(255),
    version_number INT DEFAULT 1,
    created_by VARCHAR(255),
    created_at DATETIME DEFAULT NOW(),
    updated_at DATETIME DEFAULT NOW() ON UPDATE NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS periodic_review_versions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    review_id INT NOT NULL,
    version_number INT NOT NULL,
    sections_json LONGTEXT,
    analyst VARCHAR(255),
    change_summary TEXT,
    created_at DATETIME DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS stakeholder_portals (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    recipient_name VARCHAR(255),
    recipient_org VARCHAR(255),
    recipient_email VARCHAR(255),
    token VARCHAR(128) UNIQUE NOT NULL,
    expose_razor TINYINT(1) DEFAULT 0,
    expose_country_risk TINYINT(1) DEFAULT 0,
    expose_periodic_reviews TINYINT(1) DEFAULT 0,
    razor_min_severity VARCHAR(20) DEFAULT 'HIGH',
    allowed_countries TEXT,
    allowed_review_ids TEXT,
    expires_at DATETIME,
    notes TEXT,
    is_active TINYINT(1) DEFAULT 1,
    access_count INT DEFAULT 0,
    last_accessed_at DATETIME,
    created_by VARCHAR(255),
    created_at DATETIME DEFAULT NOW(),
    updated_at DATETIME DEFAULT NOW() ON UPDATE NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS notification_rules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    trigger_type VARCHAR(100) NOT NULL,
    trigger_value VARCHAR(255),
    notify_via_in_app TINYINT(1) DEFAULT 1,
    notify_via_owner TINYINT(1) DEFAULT 0,
    is_global TINYINT(1) DEFAULT 0,
    is_active TINYINT(1) DEFAULT 1,
    created_by VARCHAR(255),
    created_at DATETIME DEFAULT NOW(),
    updated_at DATETIME DEFAULT NOW() ON UPDATE NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS notification_rule_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    rule_id INT,
    event_type VARCHAR(100),
    event_data TEXT,
    fired_at DATETIME DEFAULT NOW()
  )`,
];

for (const sql of tables) {
  try {
    await conn.execute(sql);
    const match = sql.match(/CREATE TABLE IF NOT EXISTS (\w+)/);
    console.log("✓ Created:", match ? match[1] : "unknown");
  } catch (e) {
    console.error("✗ Error:", e.message);
  }
}

await conn.end();
console.log("Done.");
