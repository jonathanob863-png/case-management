import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// OSINT entries table
await conn.execute(`DROP TABLE IF EXISTS razor_osint_entries`);
await conn.execute(`
  CREATE TABLE razor_osint_entries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    monitor_id VARCHAR(50) NOT NULL,
    title VARCHAR(500) NOT NULL,
    summary TEXT,
    source VARCHAR(200),
    source_url TEXT,
    region VARCHAR(50),
    severity ENUM('low','medium','high','critical') DEFAULT 'low',
    category VARCHAR(100),
    location VARCHAR(200),
    lat DECIMAL(10,6),
    lng DECIMAL(10,6),
    escalated TINYINT(1) DEFAULT 0,
    dismissed TINYINT(1) DEFAULT 0,
    analyst VARCHAR(200),
    created_at BIGINT NOT NULL,
    INDEX idx_monitor (monitor_id),
    INDEX idx_severity (severity),
    INDEX idx_region (region),
    INDEX idx_created (created_at),
    INDEX idx_escalated (escalated)
  )
`);

// Watchlist table
await conn.execute(`DROP TABLE IF EXISTS razor_watchlist`);
await conn.execute(`
  CREATE TABLE razor_watchlist (
    id INT AUTO_INCREMENT PRIMARY KEY,
    subject VARCHAR(500) NOT NULL,
    category ENUM('person','location','organisation','keyword','vessel','vehicle') NOT NULL,
    description TEXT,
    aliases TEXT,
    region VARCHAR(50),
    priority ENUM('low','medium','high','critical') DEFAULT 'medium',
    linked_monitors TEXT,
    status ENUM('active','inactive','archived') DEFAULT 'active',
    created_by VARCHAR(200),
    created_at BIGINT NOT NULL,
    INDEX idx_category (category),
    INDEX idx_status (status),
    INDEX idx_priority (priority)
  )
`);

// Shift briefs table
await conn.execute(`DROP TABLE IF EXISTS razor_shift_briefs`);
await conn.execute(`
  CREATE TABLE razor_shift_briefs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    shift_type VARCHAR(100) NOT NULL,
    content TEXT NOT NULL,
    generated_by VARCHAR(200),
    created_at BIGINT NOT NULL,
    INDEX idx_created (created_at)
  )
`);

console.log('RAZOR tables created');

// Seed sample OSINT entries
const now = Date.now();
const sampleEntries = [
  ['protest', 'Anti-AI Protest Planned Outside Meta HQ', 'A group of approximately 200 protesters has announced plans to gather outside Meta HQ in Menlo Park on Friday to protest AI development practices.', 'Twitter/X', null, 'MPK', 'medium', 'Physical Security', 'Menlo Park, CA', 37.4845, -122.1477, 0, 0, 'System', now - 2*3600000],
  ['idc', 'Suspicious Network Activity Detected at IDC-EMEA', 'Anomalous outbound traffic patterns detected from IDC-EMEA subnet. Possible data exfiltration attempt. Under investigation.', 'Internal SIEM', null, 'EMEA', 'high', 'Infrastructure', 'Dublin, Ireland', 53.3498, -6.2603, 1, 0, 'System', now - 4*3600000],
  ['worldleaders', 'EU Commission President Statement on Tech Regulation', 'EU Commission President announced new AI regulation framework expected to impact tech companies operating in EU by Q3 2026.', 'Reuters', 'https://reuters.com', 'EMEA', 'medium', 'Geopolitical', 'Brussels, Belgium', 50.8503, 4.3517, 0, 0, 'System', now - 6*3600000],
  ['marketplace', 'Bulk Sale of Meta Employee Badges on Dark Web Forum', 'Intelligence indicates a threat actor is advertising Meta employee access credentials and physical badges on a dark web marketplace.', 'OSINT', null, 'GLOBAL', 'critical', 'Marketplace', null, null, null, 1, 0, 'System', now - 8*3600000],
  ['cyber', 'Phishing Campaign Targeting Meta Employees', 'A coordinated spear-phishing campaign targeting Meta employees has been identified. Emails impersonate IT support and request credential verification.', 'Threat Intel Feed', null, 'GLOBAL', 'high', 'Cyber', null, null, null, 1, 0, 'System', now - 10*3600000],
  ['schoolthreats', 'Threat Posted on Social Media Against Bay Area School', 'An anonymous social media post has made vague threats against a school within 2km of Meta MPK campus. Local law enforcement notified.', 'Social Media Monitor', null, 'MPK', 'high', 'Physical Security', 'Menlo Park, CA', 37.4500, -122.1800, 1, 0, 'System', now - 12*3600000],
  ['elections', 'Disinformation Campaign Detected Around French Elections', 'Coordinated inauthentic behaviour detected on Meta platforms targeting French election discourse. CIB team engaged.', 'Internal', null, 'EMEA', 'medium', 'Geopolitical', 'Paris, France', 48.8566, 2.3522, 0, 0, 'System', now - 14*3600000],
  ['naval', 'Vessel Tracking Anomaly in South China Sea', 'AIS data shows unusual vessel movement patterns near contested waters in the South China Sea. Possible military exercise or territorial incursion.', 'MarineTraffic', null, 'APAC', 'medium', 'Geopolitical', 'South China Sea', 15.0000, 115.0000, 0, 0, 'System', now - 16*3600000],
  ['protest', 'Labour Union Strike at Singapore Data Centre', 'Workers at a Singapore data centre have announced a 48-hour strike beginning Monday. Potential impact on APAC operations.', 'Local News', null, 'APAC', 'medium', 'Physical Security', 'Singapore', 1.3521, 103.8198, 0, 0, 'System', now - 20*3600000],
  ['idc', 'Power Outage Risk at EMEA Data Centre', 'National grid operator has issued a warning about potential rolling power outages in the Dublin area due to high demand. Backup generators on standby.', 'Internal Facilities', null, 'EMEA', 'low', 'Infrastructure', 'Dublin, Ireland', 53.3498, -6.2603, 0, 0, 'System', now - 24*3600000],
];

for (const entry of sampleEntries) {
  await conn.execute(`
    INSERT INTO razor_osint_entries
      (monitor_id, title, summary, source, source_url, region, severity, category, location, lat, lng, escalated, dismissed, analyst, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, entry);
}
console.log(`Seeded ${sampleEntries.length} OSINT entries`);

// Seed watchlist entries
const watchlistEntries = [
  ['Threat Actor: APT-SHADOW', 'organisation', 'Advanced persistent threat group known to target tech companies in APAC region', 'Shadow Group, APT-SH', 'APAC', 'critical', 'cyber,idc', 'active', 'System', now],
  ['John Doe (Insider Risk)', 'person', 'Former employee flagged for data exfiltration attempt. Access revoked. Monitor for physical access attempts.', null, 'MPK', 'high', 'insider,idc', 'active', 'System', now],
  ['Meta HQ - Menlo Park', 'location', 'Primary campus. Monitor for protest activity, physical threats, and perimeter breaches.', 'MPK, Hacker Way', 'MPK', 'high', 'protest,schoolthreats', 'active', 'System', now],
  ['#MetaProtest', 'keyword', 'Monitor social media for this hashtag as an indicator of planned protest activity.', '#BoycottMeta, #AIProtest', 'GLOBAL', 'medium', 'protest', 'active', 'System', now],
  ['MV Pacific Star', 'vessel', 'Vessel of interest flagged for irregular AIS patterns near APAC cable infrastructure.', null, 'APAC', 'medium', 'naval', 'active', 'System', now],
];

for (const entry of watchlistEntries) {
  await conn.execute(`
    INSERT INTO razor_watchlist
      (subject, category, description, aliases, region, priority, linked_monitors, status, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, entry);
}
console.log(`Seeded ${watchlistEntries.length} watchlist entries`);

await conn.end();
console.log('RAZOR migration complete!');
