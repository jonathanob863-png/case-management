/**
 * Seed Demo Data — populates the database with realistic cases, team members,
 * case templates, and scorecard targets across all 4 regions.
 *
 * Usage: node server/seed-demo.mjs
 */
import mysql from "mysql2/promise";
import dotenv from "dotenv";
import { randomUUID } from "crypto";

dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const pool = mysql.createPool(DATABASE_URL);

// ─── HELPERS ─────────────────────────────────────────────────────────────────
function weeksBefore(n) {
  const d = new Date();
  d.setDate(d.getDate() - n * 7);
  return d;
}
function daysBefore(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
function caseRef() {
  return `TC-${new Date().getFullYear()}-${String(randomInt(1000, 9999))}`;
}

// ─── CASE TEMPLATES (Product Types) ──────────────────────────────────────────
const TEMPLATES = [
  { name: "Online Risk Profile (ORP)", category: "Intelligence", defaultPhc: 8, reviewPhc: 2, slaNormalPri: "5 business days", slaHiPri: "48 hours" },
  { name: "Due Diligence Report (DDRS)", category: "Intelligence", defaultPhc: 12, reviewPhc: 3, slaNormalPri: "7 business days", slaHiPri: "72 hours" },
  { name: "Investigation Report (IR)", category: "Investigations", defaultPhc: 20, reviewPhc: 4, slaNormalPri: "10 business days", slaHiPri: "5 business days" },
  { name: "Travel Risk Assessment (TRA)", category: "Intelligence", defaultPhc: 6, reviewPhc: 1.5, slaNormalPri: "3 business days", slaHiPri: "24 hours" },
  { name: "Event Risk Assessment (ERA)", category: "Intelligence", defaultPhc: 10, reviewPhc: 2, slaNormalPri: "5 business days", slaHiPri: "48 hours" },
  { name: "Financial Crime Report", category: "FinCrime", defaultPhc: 16, reviewPhc: 3, slaNormalPri: "7 business days", slaHiPri: "72 hours" },
  { name: "Crypto Investigation", category: "FinCrime", defaultPhc: 14, reviewPhc: 3, slaNormalPri: "7 business days", slaHiPri: "72 hours" },
  { name: "HR Investigation", category: "Investigations", defaultPhc: 18, reviewPhc: 4, slaNormalPri: "10 business days", slaHiPri: "5 business days" },
  { name: "Monitoring Service", category: "Monitoring", defaultPhc: 4, reviewPhc: 1, slaNormalPri: "Ongoing", slaHiPri: "Ongoing" },
  { name: "Ad-Hoc Request", category: "Other", defaultPhc: 5, reviewPhc: 1, slaNormalPri: "5 business days", slaHiPri: "48 hours" },
];

// ─── TEAM MEMBERS ────────────────────────────────────────────────────────────
const TEAM = [
  // EMEA
  { name: "Sarah Mitchell", email: "sarah.mitchell@triveracore.com", region: "EMEA", role: "analyst", team: "Intel", hourlyRate: 45, smeProducts: "ORP,DDRS,TRA" },
  { name: "James Thornton", email: "james.thornton@triveracore.com", region: "EMEA", role: "analyst", team: "Intel", hourlyRate: 42, smeProducts: "DDRS,ERA" },
  { name: "Elena Vasquez", email: "elena.vasquez@triveracore.com", region: "EMEA", role: "analyst", team: "Investigations", hourlyRate: 50, smeProducts: "IR,FinCrime" },
  { name: "David Chen", email: "david.chen@triveracore.com", region: "EMEA", role: "som", team: "Intel", hourlyRate: 55, smeProducts: "ORP,DDRS,TRA,ERA" },
  // APAC
  { name: "Priya Sharma", email: "priya.sharma@triveracore.com", region: "APAC", role: "analyst", team: "Intel", hourlyRate: 38, smeProducts: "ORP,TRA" },
  { name: "Kenji Tanaka", email: "kenji.tanaka@triveracore.com", region: "APAC", role: "analyst", team: "Investigations", hourlyRate: 40, smeProducts: "IR,Crypto" },
  { name: "Mei Lin Wong", email: "mei.wong@triveracore.com", region: "APAC", role: "som", team: "Intel", hourlyRate: 48, smeProducts: "ORP,DDRS,ERA" },
  // AMER
  { name: "Michael Rodriguez", email: "michael.rodriguez@triveracore.com", region: "AMER", role: "analyst", team: "Intel", hourlyRate: 52, smeProducts: "ORP,DDRS" },
  { name: "Jessica Park", email: "jessica.park@triveracore.com", region: "AMER", role: "analyst", team: "FinCrime", hourlyRate: 55, smeProducts: "FinCrime,Crypto" },
  { name: "Robert Williams", email: "robert.williams@triveracore.com", region: "AMER", role: "analyst", team: "Investigations", hourlyRate: 50, smeProducts: "IR,HR Investigation" },
  { name: "Amanda Foster", email: "amanda.foster@triveracore.com", region: "AMER", role: "som", team: "Intel", hourlyRate: 60, smeProducts: "ORP,DDRS,TRA,ERA,IR" },
  // LATAM
  { name: "Carlos Mendez", email: "carlos.mendez@triveracore.com", region: "LATAM", role: "analyst", team: "Intel", hourlyRate: 35, smeProducts: "ORP,TRA,ERA" },
  { name: "Isabella Santos", email: "isabella.santos@triveracore.com", region: "LATAM", role: "analyst", team: "Investigations", hourlyRate: 38, smeProducts: "IR,DDRS" },
  { name: "Diego Ramirez", email: "diego.ramirez@triveracore.com", region: "LATAM", role: "som", team: "Intel", hourlyRate: 45, smeProducts: "ORP,DDRS,TRA" },
];

// ─── CASE SUBJECTS ───────────────────────────────────────────────────────────
const SUBJECTS = [
  "Nexus Holdings Ltd", "Apex Capital Partners", "Meridian Logistics Group",
  "Quantum Ventures LLC", "Pinnacle Resources Corp", "Atlas Security Solutions",
  "Zenith Financial Services", "Vanguard Technology Inc", "Titan Infrastructure",
  "Orion Consulting Group", "Eclipse Energy Partners", "Summit Real Estate",
  "Horizon Media Group", "Catalyst Innovation Labs", "Vertex Mining Corp",
  "Aegis Defence Systems", "Nova Pharmaceuticals", "Prism Data Analytics",
  "Cobalt Maritime Services", "Sapphire Investments Ltd", "Ironclad Security",
  "Emerald Trading Co", "Sterling Advisory Group", "Obsidian Capital",
  "Falcon Aerospace Inc", "Coral Bay Developments", "Granite Construction",
  "Jade Technologies", "Platinum Wealth Management", "Diamond Logistics"
];

// ─── SEED FUNCTIONS ──────────────────────────────────────────────────────────

async function seedCaseTemplates(conn) {
  console.log("Seeding case templates...");
  for (const t of TEMPLATES) {
    await conn.execute(
      `INSERT IGNORE INTO case_templates (tenantId, name, category, description, defaultPhc, reviewPhc, slaNormalPri, slaHiPri, isActive, createdAt, updatedAt)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, 1, NOW(), NOW())`,
      [t.name, t.category, `${t.name} product template`, t.defaultPhc, t.reviewPhc, t.slaNormalPri, t.slaHiPri]
    );
  }
  console.log(`  ✓ ${TEMPLATES.length} templates seeded`);
}

async function seedTeamMembers(conn) {
  console.log("Seeding team members...");
  for (const m of TEAM) {
    await conn.execute(
      `INSERT IGNORE INTO team_members (tenantId, name, email, region, role, team, hourlyRate, smeProducts, isActive, weeklyCapacityHours, ptoAllowance, createdAt, updatedAt)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, 1, 36, 25, NOW(), NOW())`,
      [m.name, m.email, m.region, m.role, m.team, m.hourlyRate, m.smeProducts]
    );
  }
  console.log(`  ✓ ${TEAM.length} team members seeded`);
}

async function seedCases(conn) {
  console.log("Seeding demo cases...");
  const regions = ["EMEA", "APAC", "AMER", "LATAM"];
  const statuses = ["new", "in_progress", "in_review", "completed", "completed", "completed"]; // bias toward completed
  const priorities = ["regular", "regular", "regular", "high"];
  let count = 0;

  // Generate 60 cases spread across last 12 weeks
  for (let i = 0; i < 60; i++) {
    const region = pick(regions);
    const template = pick(TEMPLATES);
    const status = pick(statuses);
    const priority = pick(priorities);
    const regionTeam = TEAM.filter(t => t.region === region && t.role === "analyst");
    const analyst = regionTeam.length > 0 ? pick(regionTeam) : pick(TEAM.filter(t => t.role === "analyst"));
    const reviewer = TEAM.find(t => t.region === region && t.role === "som") || pick(TEAM.filter(t => t.role === "som"));
    const subject = pick(SUBJECTS);
    const ref = `TC-${new Date().getFullYear()}-${String(1000 + i).padStart(4, "0")}`;
    const createdDaysAgo = randomInt(3, 84);
    const createdAt = daysBefore(createdDaysAgo);
    const phc = template.defaultPhc + randomInt(-2, 3);
    const ahc = status === "completed" ? phc + randomInt(-3, 5) : (status === "in_review" ? phc + randomInt(-2, 2) : 0);
    const completedDate = status === "completed" ? daysBefore(randomInt(0, createdDaysAgo - 2)) : null;
    const dueDate = new Date(createdAt);
    dueDate.setDate(dueDate.getDate() + randomInt(5, 14));

    try {
      await conn.execute(
        `INSERT IGNORE INTO cases (tenantId, caseRef, title, template, status, priority, region, analyst, analystEmail, reviewer, phc, ahc, dueDate, completedDate, notes, createdAt, updatedAt)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          ref,
          `${template.name} — ${subject}`,
          template.name,
          status,
          priority,
          region,
          analyst.name,
          analyst.email,
          reviewer.name,
          phc,
          ahc,
          dueDate,
          completedDate,
          `Demo case for ${subject}`,
          createdAt,
        ]
      );
      count++;
    } catch (e) {
      // skip duplicate caseRef
    }
  }
  console.log(`  ✓ ${count} cases seeded`);
}

async function seedScorecardTargets(conn) {
  console.log("Seeding scorecard targets...");
  const targets = [
    { metricKey: "weekly_completions", targetValue: 15 },
    { metricKey: "avg_completion_days", targetValue: 5 },
    { metricKey: "sla_compliance_pct", targetValue: 95 },
    { metricKey: "utilization_pct", targetValue: 80 },
    { metricKey: "review_pass_rate", targetValue: 90 },
    { metricKey: "cost_per_orp", targetValue: 360 },
    { metricKey: "cost_per_ddrs", targetValue: 540 },
    { metricKey: "cost_per_ir", targetValue: 1000 },
    { metricKey: "cost_per_tra", targetValue: 270 },
    { metricKey: "cost_per_era", targetValue: 450 },
    { metricKey: "cost_per_fincrime", targetValue: 800 },
    { metricKey: "cost_per_crypto", targetValue: 700 },
  ];
  const now = Date.now();
  for (const t of targets) {
    await conn.execute(
      `INSERT INTO scorecard_targets (tenantId, metricKey, targetValue, updatedAt)
       VALUES (1, ?, ?, ?) ON DUPLICATE KEY UPDATE targetValue = VALUES(targetValue), updatedAt = VALUES(updatedAt)`,
      [t.metricKey, t.targetValue, now]
    );
  }
  console.log(`  ✓ ${targets.length} scorecard targets seeded`);
}

async function seedServiceRequests(conn) {
  console.log("Seeding service requests...");
  const types = ["ORP", "DDRS", "IR", "TRA", "ERA", "FinCrime", "Monitoring"];
  const requesters = [
    { name: "Legal Department", email: "legal@clientcorp.com", team: "Legal" },
    { name: "Compliance Team", email: "compliance@globalbank.com", team: "Compliance" },
    { name: "Security Operations", email: "secops@techfirm.com", team: "Security" },
    { name: "HR Department", email: "hr@enterprise.com", team: "HR" },
    { name: "Executive Office", email: "exec@holdingco.com", team: "Executive" },
  ];
  let count = 0;

  for (let i = 0; i < 20; i++) {
    const type = pick(types);
    const requester = pick(requesters);
    const subject = pick(SUBJECTS);
    const region = pick(["EMEA", "APAC", "AMER", "LATAM"]);
    const status = pick(["pending", "approved", "in_progress", "completed", "completed"]);

    try {
      await conn.execute(
        `INSERT INTO service_requests (tenantId, requestType, subjectName, subjectRegion, requestDetails, requesterName, requesterEmail, requesterTeam, status, createdAt, updatedAt)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [type, subject, region, JSON.stringify({ notes: `Demo service request for ${subject}`, context: type }), requester.name, requester.email, requester.team, status, daysBefore(randomInt(1, 60))]
      );
      count++;
    } catch (e) {
      // skip if table structure doesn't match
      console.log(`  ⚠ SR insert error: ${e.message}`);
    }
  }
  console.log(`  ✓ ${count} service requests seeded`);
}

// ─── MAIN ────────────────────────────────────────────────────────────────────
async function main() {
  console.log("═══════════════════════════════════════════════");
  console.log("  TriveraCore Demo Data Seeder");
  console.log("═══════════════════════════════════════════════\n");

  const conn = await pool.getConnection();
  try {
    await seedCaseTemplates(conn);
    await seedTeamMembers(conn);
    await seedCases(conn);
    await seedScorecardTargets(conn);
    await seedServiceRequests(conn);

    console.log("\n✅ All demo data seeded successfully!");
    console.log("   Refresh the dashboard to see the data.");
  } catch (err) {
    console.error("❌ Seed error:", err.message);
  } finally {
    conn.release();
    await pool.end();
  }
}

main();
