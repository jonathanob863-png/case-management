/**
 * Sprint v18 Migration — Team Updates table + Seed 54 products into case_templates
 */
import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// ── 1. Team Updates table ──────────────────────────────────────────────────────
await conn.execute(`
  CREATE TABLE IF NOT EXISTS team_updates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenant_id INT NOT NULL DEFAULT 1,
    team_slug VARCHAR(128) NOT NULL DEFAULT 'general',
    title VARCHAR(512) NOT NULL,
    body TEXT NOT NULL,
    category ENUM('announcement','product_update','policy','shift_note','general') NOT NULL DEFAULT 'general',
    priority ENUM('normal','important','urgent') NOT NULL DEFAULT 'normal',
    is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
    is_archived BOOLEAN NOT NULL DEFAULT FALSE,
    author_name VARCHAR(256),
    author_id VARCHAR(256),
    attachments_json TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    archived_at TIMESTAMP NULL,
    INDEX idx_team_updates_tenant (tenant_id),
    INDEX idx_team_updates_team (team_slug),
    INDEX idx_team_updates_pinned (is_pinned)
  )
`);
console.log("✅ team_updates table created");

// ── 2. AI Provider Config table (ensure exists) ────────────────────────────────
await conn.execute(`
  CREATE TABLE IF NOT EXISTS ai_provider_config (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenant_id INT NOT NULL DEFAULT 1,
    config_json TEXT NOT NULL,
    updated_at BIGINT NOT NULL,
    updated_by VARCHAR(255),
    INDEX idx_ai_config_tenant (tenant_id)
  )
`);
console.log("✅ ai_provider_config table created/verified");

// ── 3. Seed 54 products into case_templates ────────────────────────────────────
const PRODUCTS = [
  ["Executive team Global Monitoring", 2.6, 0, "Monitoring"],
  ["360 Monitoring Travel", 0.55, 0, "Monitoring"],
  ["Weekly Admin Time", 1, 0, "Admin"],
  ["DDRS Affiliations", 6, 3, "DDRS"],
  ["DDRS Affiliations Report Review", 3, 0, "DDRS"],
  ["Badge Request", 0.7, 0, "Admin"],
  ["DDRS Entity", 7.4, 2.4, "DDRS"],
  ["DDRS Entity Review", 2.4, 0, "DDRS"],
  ["DDRS HRSA", 7.4, 1.9, "DDRS"],
  ["DDRS HRSA Review", 1.9, 0, "DDRS"],
  ["DDRS Individual", 5.5, 2.5, "DDRS"],
  ["DDRS Individual Review", 2.5, 0, "DDRS"],
  ["DOI", 8, 3, "Investigations"],
  ["DOI Review", 3, 0, "Investigations"],
  ["ERA", 5.8, 1.8, "Investigations"],
  ["ERA Review", 1.8, 0, "Investigations"],
  ["Event Scrub", 0.5, 0, "Events"],
  ["GSII tasks", 1, 0, "Admin"],
  ["Intel Monitoring", 0.65, 0, "Monitoring"],
  ["Internal Record Check", 0.25, 0, "Admin"],
  ["IDC Monitoring", 1.25, 0, "Monitoring"],
  ["LIS", 4, 0, "Legal"],
  ["LOD [Functions]", 5, 0, "Investigations"],
  ["Meeting", 0.5, 0, "Admin"],
  ["BOD Monitoring", 1.75, 0, "Monitoring"],
  ["New Hire Training", 8, 0, "Training"],
  ["Online Investigations", 3.5, 0, "Investigations"],
  ["OOI", 1.9, 0, "Investigations"],
  ["ORP", 8, 3, "ORP"],
  ["ORP (Complex)", 14, 6, "ORP"],
  ["ORP Review", 3, 0, "ORP"],
  ["ORP Review (Complex)", 6, 0, "ORP"],
  ["Periodic Review", 1.8, 0, "Reviews"],
  ["PII Removal [AdHoc]", 1, 0, "Compliance"],
  ["PII Removal Follow Up", 0.5, 0, "Compliance"],
  ["Potential Threat", 2.4, 0, "Investigations"],
  ["Product Review Sync", 0.5, 0, "Admin"],
  ["Projects", 2, 0, "Admin"],
  ["Protest Monitoring/VCC", 1.25, 0, "Monitoring"],
  ["RIScS", 0.8, 0, "Investigations"],
  ["TRA", 3.5, 1, "Investigations"],
  ["TRA Review", 1, 0, "Investigations"],
  ["Training", 1, 0, "Training"],
  ["VR Scrub", 1.5, 0, "Investigations"],
  ["VR/IR", 8, 1.5, "Investigations"],
  ["VR/IR (Complex)", 36, 5, "Investigations"],
  ["VR/IR Review", 1.5, 0, "Investigations"],
  ["VR/IR Review (Complex)", 5, 0, "Investigations"],
  ["CEO Daily Monitoring", 2.6, 0, "Monitoring"],
  ["Global Continuous Intel Monitoring (Primary)", 8, 0, "Monitoring"],
  ["Global Continuous Intel Monitoring (Support)", 2, 0, "Monitoring"],
  ["Financial Crime Investigation", 8, 3, "FinCrime"],
  ["Crypto Investigation", 6, 2, "Crypto"],
  ["Risk Assessment", 5, 1.5, "Risk"],
];

let seeded = 0;
for (const [name, phc, reviewPhc, category] of PRODUCTS) {
  // Upsert — skip if already exists
  const [existing] = await conn.execute(
    `SELECT id FROM case_templates WHERE name = ? LIMIT 1`,
    [name]
  );
  if ((existing).length === 0) {
    await conn.execute(
      `INSERT INTO case_templates (tenantId, name, category, defaultPhc, reviewPhc, isActive)
       VALUES (1, ?, ?, ?, ?, TRUE)`,
      [name, category, phc, reviewPhc]
    );
    seeded++;
  }
}
console.log(`✅ Seeded ${seeded} new products into case_templates (${PRODUCTS.length - seeded} already existed)`);

// ── 4. Seed sample team updates ────────────────────────────────────────────────
const [existingUpdates] = await conn.execute(`SELECT COUNT(*) as cnt FROM team_updates`);
if ((existingUpdates)[0].cnt === 0) {
  const updates = [
    {
      team_slug: "general",
      title: "New Product Launch: Global Continuous Intel Monitoring",
      body: "We are launching a new product line — Global Continuous Intel Monitoring. This covers both Primary (8 hrs) and Support (2 hrs) tiers. All analysts should familiarise themselves with the new SOP available in the SOP Bot.\n\nKey changes:\n- Primary tier includes full-spectrum open source monitoring across 12 regions\n- Support tier covers alert triage and escalation only\n- SLA: Primary = 4hr response, Support = 8hr response\n\nTraining sessions scheduled for next week — check the Schedule page for your slot.",
      category: "product_update",
      priority: "important",
      is_pinned: true,
      author_name: "Jonathan O'Brien",
    },
    {
      team_slug: "general",
      title: "Updated SLA Targets for Q2 2026",
      body: "Effective immediately, the following SLA targets have been updated:\n\n- High Priority cases: 24hr completion (was 48hr)\n- ORP Complex: 5 business days (was 7)\n- VR/IR Complex: 10 business days (was 14)\n\nThese changes reflect client feedback and our improved capacity. Please update your planning accordingly.",
      category: "policy",
      priority: "urgent",
      is_pinned: true,
      author_name: "Sarah Mitchell",
    },
    {
      team_slug: "general",
      title: "Shift Handover Notes — 03 Apr 2026",
      body: "Night shift summary:\n- 3 new high-priority DDRS cases assigned (EMEA region)\n- RAZOR escalation #24 resolved — false positive confirmed\n- CEO Daily Monitoring completed, no flags\n- 2 ORP reviews pending in queue for morning shift\n\nAction items for day shift:\n- Follow up on TRA-2026-0412 (awaiting client response)\n- Complete VR/IR review for case CMS-2026-0891",
      category: "shift_note",
      priority: "normal",
      is_pinned: false,
      author_name: "Alex Thompson",
    },
    {
      team_slug: "general",
      title: "System Maintenance Window — Saturday 05 Apr",
      body: "Scheduled maintenance window: Saturday 05 April, 02:00–06:00 UTC.\n\nAffected systems:\n- Database migration (zero downtime expected)\n- RAZOR feed refresh will be paused\n- Report exports may be delayed by up to 10 minutes\n\nNo action required from analysts. The on-call SOM will monitor throughout.",
      category: "announcement",
      priority: "normal",
      is_pinned: false,
      author_name: "Jonathan O'Brien",
    },
    {
      team_slug: "emea",
      title: "EMEA Team: New Regional Holiday Calendar",
      body: "The EMEA regional holiday calendar has been updated for 2026. Key additions:\n- UK Spring Bank Holiday: 25 May\n- Ireland June Bank Holiday: 1 June\n- Germany Unity Day: 3 October\n\nPlease check the PTO Calendar and ensure your leave requests don't conflict with peak coverage periods.",
      category: "announcement",
      priority: "normal",
      is_pinned: false,
      author_name: "Sarah Mitchell",
    },
  ];

  for (const u of updates) {
    await conn.execute(
      `INSERT INTO team_updates (tenant_id, team_slug, title, body, category, priority, is_pinned, author_name)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
      [u.team_slug, u.title, u.body, u.category, u.priority, u.is_pinned, u.author_name]
    );
  }
  console.log(`✅ Seeded ${updates.length} sample team updates`);
} else {
  console.log("⏭️  Team updates already seeded");
}

await conn.end();
console.log("✅ Sprint v18 migration complete");
