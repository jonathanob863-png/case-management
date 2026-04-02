import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const tables = [
  // AI analyst profiles (system accounts)
  `CREATE TABLE IF NOT EXISTS ai_analysts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tier ENUM('L1','L2','L3') NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    fullName VARCHAR(150) NOT NULL,
    role VARCHAR(200) NOT NULL,
    autonomy ENUM('autonomous','semi-autonomous','advisory') NOT NULL,
    description TEXT,
    capabilities JSON,
    isActive TINYINT(1) DEFAULT 1,
    totalDecisions INT DEFAULT 0,
    totalOverrides INT DEFAULT 0,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,

  // AI decisions log — every action AI analysts take
  `CREATE TABLE IF NOT EXISTS ai_decisions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    caseId INT,
    tier ENUM('L1','L2','L3') NOT NULL,
    decisionType ENUM('triage','escalate','close_fp','investigate','recommend','advisory','handoff') NOT NULL,
    verdict VARCHAR(50),
    confidence INT,
    reasoning TEXT,
    killChainStage VARCHAR(100),
    recommendedAction TEXT,
    mitreTechniques JSON,
    blastRadius VARCHAR(50),
    soarActions JSON,
    status ENUM('pending','executed','overridden','approved') DEFAULT 'pending',
    overriddenBy VARCHAR(255),
    overrideReason TEXT,
    overriddenAt TIMESTAMP NULL,
    executedAt TIMESTAMP NULL,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,

  // Override tracking for ML feedback
  `CREATE TABLE IF NOT EXISTS ai_decision_overrides (
    id INT AUTO_INCREMENT PRIMARY KEY,
    decisionId INT NOT NULL,
    analystId VARCHAR(255) NOT NULL,
    analystName VARCHAR(255),
    originalVerdict VARCHAR(50),
    correctedVerdict VARCHAR(50),
    reason TEXT,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
];

// Seed the three AI analyst profiles
const seedAnalysts = [
  {
    tier: 'L1',
    name: 'AI-L1',
    fullName: 'AI-L1 Triage Analyst',
    role: 'Triage & False Positive Closure',
    autonomy: 'autonomous',
    description: 'Handles all info, low, and medium severity alerts. Auto-closes false positives at 85%+ confidence. Escalates true positives to AI-L2 with a full context package.',
    capabilities: JSON.stringify(['kill_chain_analysis', 'fp_probability', 'priority_classification', 'auto_close', 'escalate_to_l2']),
  },
  {
    tier: 'L2',
    name: 'AI-L2',
    fullName: 'AI-L2 Investigation Analyst',
    role: 'Investigation & Response',
    autonomy: 'semi-autonomous',
    description: 'Receives escalations from AI-L1. Runs deep investigation — entity mapping, blast radius, root cause hypothesis. Drafts structured reports and recommends SOAR actions.',
    capabilities: JSON.stringify(['entity_mapping', 'blast_radius', 'root_cause', 'report_drafting', 'soar_recommendations', 'playbook_execution']),
  },
  {
    tier: 'L3',
    name: 'AI-L3',
    fullName: 'AI-L3 Threat Hunter',
    role: 'Threat Hunting Advisory',
    autonomy: 'advisory',
    description: 'Advisory only — never changes case status or executes actions. Provides hunting hypotheses, MITRE kill chain coverage analysis, and investigation pivot suggestions for human L3 analysts.',
    capabilities: JSON.stringify(['hunting_hypotheses', 'mitre_analysis', 'investigation_pivots', 'kill_chain_coverage']),
  },
];

try {
  for (const sql of tables) {
    const tableName = sql.match(/CREATE TABLE IF NOT EXISTS (\w+)/)?.[1];
    await conn.execute(sql);
    console.log(`✓ ${tableName}`);
  }

  // Seed AI analyst profiles
  for (const a of seedAnalysts) {
    await conn.execute(
      `INSERT INTO ai_analysts (tier, name, fullName, role, autonomy, description, capabilities)
       VALUES (?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE name=VALUES(name)`,
      [a.tier, a.name, a.fullName, a.role, a.autonomy, a.description, a.capabilities]
    );
    console.log(`✓ Seeded ${a.fullName}`);
  }

  console.log('\nAI Analyst schema migration complete.');
} catch (e) {
  console.error('Migration error:', e.message);
} finally {
  await conn.end();
}
