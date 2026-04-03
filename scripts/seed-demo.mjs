/**
 * Demo Data Seeding Script
 * Usage: pnpm seed:demo
 *
 * Populates the database with realistic demo data for leadership presentations.
 * Safe to run multiple times — uses INSERT IGNORE / ON DUPLICATE KEY UPDATE where possible.
 */

import mysql from "mysql2/promise";
import { randomBytes } from "crypto";

const DB_URL = process.env.DATABASE_URL;
if (!DB_URL) {
  console.error("❌ DATABASE_URL is not set");
  process.exit(1);
}

const conn = await mysql.createConnection(DB_URL);
console.log("✅ Connected to database\n");

// ─── Helpers ──────────────────────────────────────────────────────────────────
const uid = () => randomBytes(4).toString("hex").toUpperCase();
const daysAgo = (n) => new Date(Date.now() - n * 86400000);
const daysFromNow = (n) => new Date(Date.now() + n * 86400000);

async function run(label, fn) {
  try {
    await fn();
    console.log(`  ✓ ${label}`);
  } catch (e) {
    console.warn(`  ⚠ ${label}: ${e.message}`);
  }
}

// ─── 1. Cases ─────────────────────────────────────────────────────────────────
console.log("📁 Seeding Cases...");
const CASES = [
  { ref: "CASE-2026-001", title: "Enhanced Due Diligence — Meridian Capital Partners", serviceType: "ORP", status: "in_progress", priority: "high", region: "EMEA", analyst: "Sarah Chen", analystEmail: "s.chen@ops.internal", phc: 8, ahc: 5.5 },
  { ref: "CASE-2026-002", title: "Adverse Media Review — Viktor Sokolov", serviceType: "ORP", status: "in_review", priority: "high", region: "EMEA", analyst: "James Okafor", analystEmail: "j.okafor@ops.internal", phc: 6, ahc: 6 },
  { ref: "CASE-2026-003", title: "Crypto Transaction Tracing — Wallet 0x7f3a", serviceType: "Crypto", status: "in_progress", priority: "high", region: "APAC", analyst: "Priya Nair", analystEmail: "p.nair@ops.internal", phc: 12, ahc: 7 },
  { ref: "CASE-2026-004", title: "Financial Crime Investigation — Shell Company Network", serviceType: "FinCrime", status: "new", priority: "high", region: "EMEA", analyst: "Marcus Webb", analystEmail: "m.webb@ops.internal", phc: 20, ahc: 0 },
  { ref: "CASE-2026-005", title: "Incident Report — Unauthorised Data Access", serviceType: "IR", status: "in_progress", priority: "high", region: "EMEA", analyst: "Sarah Chen", analystEmail: "s.chen@ops.internal", phc: 4, ahc: 2 },
  { ref: "CASE-2026-006", title: "Risk Assessment — Lagos Office Expansion", serviceType: "RA", status: "completed", priority: "regular", region: "EMEA", analyst: "James Okafor", analystEmail: "j.okafor@ops.internal", phc: 6, ahc: 5.5 },
  { ref: "CASE-2026-007", title: "Due Diligence — Apex Logistics Group", serviceType: "ORP", status: "in_progress", priority: "regular", region: "APAC", analyst: "Priya Nair", analystEmail: "p.nair@ops.internal", phc: 8, ahc: 3 },
  { ref: "CASE-2026-008", title: "DDRS Review — Politically Exposed Person", serviceType: "DDRS", status: "in_review", priority: "regular", region: "EMEA", analyst: "Marcus Webb", analystEmail: "m.webb@ops.internal", phc: 5, ahc: 4.5 },
  { ref: "CASE-2026-009", title: "Monitoring Alert — Watchlist Hit: Chen Wei", serviceType: "Monitoring", status: "new", priority: "high", region: "APAC", analyst: "Priya Nair", analystEmail: "p.nair@ops.internal", phc: 3, ahc: 0 },
  { ref: "CASE-2026-010", title: "GDPR Breach Assessment — Employee Data Exposure", serviceType: "GDPR", status: "in_progress", priority: "high", region: "EMEA", analyst: "Sarah Chen", analystEmail: "s.chen@ops.internal", phc: 6, ahc: 2 },
  { ref: "CASE-2026-011", title: "Enhanced Due Diligence — Quantum Ventures Ltd", serviceType: "ORP", status: "completed", priority: "regular", region: "EMEA", analyst: "James Okafor", analystEmail: "j.okafor@ops.internal", phc: 8, ahc: 7.5 },
  { ref: "CASE-2026-012", title: "Adverse Media — Sanjay Mehta Group", serviceType: "ORP", status: "on_hold", priority: "regular", region: "APAC", analyst: "Priya Nair", analystEmail: "p.nair@ops.internal", phc: 6, ahc: 2 },
  { ref: "CASE-2026-013", title: "Financial Intelligence — Trade-Based Money Laundering", serviceType: "FinCrime", status: "in_progress", priority: "high", region: "EMEA", analyst: "Marcus Webb", analystEmail: "m.webb@ops.internal", phc: 15, ahc: 8 },
  { ref: "CASE-2026-014", title: "Location Monitor Alert — Travel Risk: Nairobi", serviceType: "LocationMonitor", status: "completed", priority: "regular", region: "EMEA", analyst: "Sarah Chen", analystEmail: "s.chen@ops.internal", phc: 2, ahc: 2 },
  { ref: "CASE-2026-015", title: "Crypto Investigation — Ransomware Payment Tracing", serviceType: "Crypto", status: "in_review", priority: "high", region: "EMEA", analyst: "James Okafor", analystEmail: "j.okafor@ops.internal", phc: 10, ahc: 9 },
];

for (const c of CASES) {
  await run(`Case: ${c.ref}`, async () => {
    await conn.execute(
      `INSERT INTO cases (caseRef, title, serviceType, status, priority, region, analyst, analystEmail, phc, ahc, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE title=VALUES(title), status=VALUES(status)`,
      [c.ref, c.title, c.serviceType, c.status, c.priority, c.region, c.analyst, c.analystEmail, c.phc, c.ahc, daysAgo(Math.floor(Math.random() * 30)), new Date()]
    );
  });
}

// ─── 2. RAZOR OSINT Entries ───────────────────────────────────────────────────
console.log("\n🔍 Seeding RAZOR Intelligence Entries...");
const RAZOR_ENTRIES = [
  { title: "Escalating Cartel Violence — Sinaloa Region", summary: "Intelligence sources report a significant escalation in cartel-related violence across the Sinaloa region. Multiple incidents involving armed confrontations between rival factions have been recorded in the past 72 hours. Travel advisory elevated to HIGH.", category: "Security", severity: "HIGH", region: "LATAM", location: "Sinaloa, Mexico" },
  { title: "Ransomware Attack — European Financial Sector", summary: "A sophisticated ransomware campaign targeting European financial institutions has been identified. The threat actor, assessed with moderate confidence to be linked to a state-sponsored group, has compromised at least three mid-tier banks. Data exfiltration confirmed in two cases.", category: "Cyber", severity: "CRITICAL", region: "EMEA", location: "Frankfurt, Germany" },
  { title: "PEP Adverse Media — Minister Linked to Corruption Probe", summary: "Credible reporting from two independent sources indicates that a senior government minister is under investigation for alleged corruption related to infrastructure procurement contracts. The investigation is at an early stage and no charges have been filed.", category: "Corruption", severity: "HIGH", region: "EMEA", location: "Warsaw, Poland" },
  { title: "Port Disruption — Shipping Delays Expected", summary: "Industrial action at the Port of Felixstowe is expected to cause significant disruption to container shipping over the next 10-14 days. Supply chain impacts assessed as moderate for EMEA-based clients with UK import dependencies.", category: "Logistics", severity: "MEDIUM", region: "EMEA", location: "Felixstowe, UK" },
  { title: "Civil Unrest — Protest Activity Near Client Office", summary: "Large-scale protests against government economic policies are planned for central Lagos this weekend. Protest organisers claim expected attendance of 50,000+. Security forces are on standby. Recommend clients avoid the Victoria Island area on Saturday.", category: "Civil Unrest", severity: "MEDIUM", region: "EMEA", location: "Lagos, Nigeria" },
  { title: "Sanctions Update — OFAC Designations: 12 New Entities", summary: "The US Treasury's Office of Foreign Assets Control (OFAC) has designated 12 new entities under existing sanctions programmes. Entities span Russia, Iran, and North Korea. Compliance teams should screen existing counterparty lists immediately.", category: "Sanctions", severity: "HIGH", region: "Global", location: "Washington DC, USA" },
  { title: "Terrorist Financing Network Disrupted — INTERPOL Operation", summary: "INTERPOL Operation Blackfish has successfully disrupted a terrorist financing network operating across Southeast Asia. 23 individuals arrested across 5 jurisdictions. Cryptocurrency wallets totalling $4.2M seized. Network had links to known extremist organisations.", category: "Terrorism", severity: "HIGH", region: "APAC", location: "Southeast Asia" },
  { title: "Crypto Exchange Hack — $180M Stolen", summary: "A major cryptocurrency exchange has confirmed a security breach resulting in the theft of approximately $180 million in digital assets. The attack vector is believed to be a compromised private key. Blockchain analysis indicates funds are being laundered through multiple mixing services.", category: "Cyber", severity: "CRITICAL", region: "APAC", location: "Singapore" },
  { title: "Geopolitical Tension — South China Sea Incident", summary: "Chinese coast guard vessels have conducted an aggressive intercept of a Philippine supply vessel in the South China Sea, resulting in minor injuries to crew members. Regional tensions are elevated. US Navy has increased patrol frequency in the area.", category: "Geopolitical", severity: "HIGH", region: "APAC", location: "South China Sea" },
  { title: "Flood Risk — Bangladesh Monsoon Season", summary: "Meteorological forecasts indicate above-average rainfall for the 2026 monsoon season in Bangladesh. Flood risk is assessed as HIGH for coastal and low-lying areas. Business continuity plans should be reviewed for operations in Dhaka and Chittagong.", category: "Natural Hazard", severity: "MEDIUM", region: "APAC", location: "Bangladesh" },
  { title: "Money Laundering Typology — Real Estate Sector Alert", summary: "Financial intelligence units across the EU have identified a new money laundering typology involving the use of shell companies to purchase high-value real estate. The scheme exploits gaps in beneficial ownership transparency requirements.", category: "Financial Crime", severity: "MEDIUM", region: "EMEA", location: "Europe" },
  { title: "Kidnap for Ransom — Executive Abduction: Bogotá", summary: "A senior executive of a multinational corporation was abducted in the Chapinero district of Bogotá. The incident occurred at 0630 local time. A ransom demand has been received. Local law enforcement and specialist crisis response teams are engaged.", category: "Security", severity: "CRITICAL", region: "LATAM", location: "Bogotá, Colombia" },
];

for (const e of RAZOR_ENTRIES) {
  await run(`RAZOR: ${e.title.slice(0, 50)}`, async () => {
    await conn.execute(
      `INSERT INTO razor_osint_entries (monitor_id, title, summary, category, severity, region, location, escalated, dismissed, analyst, created_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, 0, 0, 'RAZOR System', ?)`,
      [e.title, e.summary, e.category, e.severity.toLowerCase(), e.region.toLowerCase().slice(0,6), e.location, daysAgo(Math.floor(Math.random() * 14))]
    );
  });
}

// ─── 3. Scorecard Metrics ────────────────────────────────────────────────────
console.log("\n📊 Seeding Scorecard Metrics...");
const WEEKS = ["2026-W10", "2026-W11", "2026-W12", "2026-W13"];
const METRIC_TYPES = [
  { type: "cases_opened", values: [12, 15, 11, 14] },
  { type: "cases_closed", values: [10, 13, 12, 11] },
  { type: "avg_turnaround_hours", values: [18.5, 16.2, 19.1, 17.8] },
  { type: "high_priority_cases", values: [4, 6, 3, 5] },
  { type: "overdue_cases", values: [2, 1, 3, 2] },
  { type: "sop_compliance_pct", values: [94, 96, 92, 95] },
];

for (const week of WEEKS) {
  for (const metric of METRIC_TYPES) {
    const idx = WEEKS.indexOf(week);
    await run(`Scorecard: ${week} / ${metric.type}`, async () => {
      await conn.execute(
        `INSERT INTO scorecard_metrics (weekKey, metricType, value, createdAt)
         VALUES (?, ?, ?, NOW())
         ON DUPLICATE KEY UPDATE value=VALUES(value)`,
        [week, metric.type, metric.values[idx]]
      );
    });
  }
}

// ─── 4. Subject Entities (correct column names: entity_ref, entity_type, risk_level) ─────────────────────────────────────────────────────────────────────────────
console.log("\n👤 Seeding Subject Entities...");
const ENTITIES = [
  { ref: `ENT-${uid()}`, type: "person", name: "Viktor Sokolov", riskLevel: "HIGH", aliases: "Victor Sokolov, V. Sokolov", summary: "Russian national. Adverse media: alleged links to organised crime. PEP screening positive. Enhanced due diligence required." },
  { ref: `ENT-${uid()}`, type: "organisation", name: "Meridian Capital Partners", riskLevel: "MEDIUM", aliases: "Meridian Capital, MCP Holdings", summary: "Cayman Islands-registered investment vehicle. Complex ownership structure. Beneficial owner identified as Cayman resident." },
  { ref: `ENT-${uid()}`, type: "person", name: "Chen Wei", riskLevel: "HIGH", aliases: "Wei Chen, C. Wei", summary: "Chinese national. Watchlist hit: OFAC SDN list. Cryptocurrency wallet linked to sanctioned entity." },
  { ref: `ENT-${uid()}`, type: "organisation", name: "Apex Logistics Group", riskLevel: "MEDIUM", aliases: "Apex Logistics, ALG International", summary: "Dubai-based logistics company. Operates in high-risk jurisdictions. Beneficial ownership partially verified." },
  { ref: `ENT-${uid()}`, type: "person", name: "Sanjay Mehta", riskLevel: "MEDIUM", aliases: "S. Mehta, Sanjay Kumar Mehta", summary: "Indian national. Adverse media: regulatory investigation in 2024 (resolved). No current sanctions." },
];

for (const e of ENTITIES) {
  await run(`Entity: ${e.name}`, async () => {
    await conn.execute(
      `INSERT INTO subject_entities (entity_ref, entity_type, name, risk_level, aliases, summary, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [e.ref, e.type, e.name, e.riskLevel, e.aliases, e.summary]
    );
  });
}

// ─── 5. Analyst Capacity ─────────────────────────────────────────────────────
console.log("\n📅 Seeding Analyst Capacity...");
const ANALYSTS = [
  { name: "Sarah Chen", email: "s.chen@ops.internal", region: "EMEA" },
  { name: "James Okafor", email: "j.okafor@ops.internal", region: "EMEA" },
  { name: "Priya Nair", email: "p.nair@ops.internal", region: "APAC" },
  { name: "Marcus Webb", email: "m.webb@ops.internal", region: "AMER" },
  { name: "Anna Kowalski", email: "a.kowalski@ops.internal", region: "EMEA" },
  { name: "Rafael Santos", email: "r.santos@ops.internal", region: "LATAM" },
];

for (const week of WEEKS) {
  for (const a of ANALYSTS) {
    await run(`Capacity: ${a.name} / ${week}`, async () => {
      const pto = Math.random() > 0.8 ? 8 : 0;
      await conn.execute(
        `INSERT INTO analyst_capacity (analystName, analystEmail, region, weekStart, totalCapacityHours, ptoHours, trainingHours, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, 40, ?, ?, NOW(), NOW())
         ON DUPLICATE KEY UPDATE ptoHours=VALUES(ptoHours)`,
        [a.name, a.email, a.region, week, pto, 2]
      );
    });
  }
}

// ─── 6. Watchlist Entries (correct columns: name, company, reason, sentiment, addedBy) ──────────────────────────────────────────────────────────────────────────
console.log("\n⚠️ Seeding Watchlist Entries...");
const WATCHLIST = [
  { name: "Viktor Sokolov", company: "Sokolov Holdings LLC", reason: "Adverse media: alleged links to organised crime network. PEP screening positive.", sentiment: "negative", addedBy: "James Okafor" },
  { name: "Chen Wei", company: "Wei Capital Group", reason: "OFAC SDN list designation. Cryptocurrency wallet linked to sanctioned entity.", sentiment: "negative", addedBy: "Priya Nair" },
  { name: "Sanjay Mehta Group", company: "Mehta Industries", reason: "Regulatory investigation in 2024 (resolved). Ongoing monitoring recommended.", sentiment: "negative", addedBy: "Marcus Webb" },
  { name: "Apex Logistics Group", company: "Apex Logistics Group", reason: "Operations in FATF grey-listed jurisdictions. Enhanced due diligence applied.", sentiment: "negative", addedBy: "Sarah Chen" },
];

for (const w of WATCHLIST) {
  await run(`Watchlist: ${w.name}`, async () => {
    await conn.execute(
      `INSERT INTO watchlist (name, company, reason, sentiment, addedBy, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, NOW(), NOW())`,
      [w.name, w.company, w.reason, w.sentiment, w.addedBy]
    );
  });
}

// ─── 7. ORP Profiles (correct columns: profileRef, subjectName, riskCategory, workflowStatus) ──────────────────────────────────────────────────────────────────────────
console.log("\n🔎 Seeding ORP Profiles...");
const ORPS = [
  { ref: "ORP-2026-001", subject: "Meridian Capital Partners", riskCategory: "MEDIUM", status: "analyst_draft" },
  { ref: "ORP-2026-002", subject: "Viktor Sokolov", riskCategory: "HIGH", status: "ready" },
  { ref: "ORP-2026-003", subject: "Apex Logistics Group", riskCategory: "MEDIUM", status: "analyst_draft" },
  { ref: "ORP-2026-004", subject: "Quantum Ventures Ltd", riskCategory: "LOW", status: "ready" },
];

for (const o of ORPS) {
  await run(`ORP: ${o.ref}`, async () => {
    await conn.execute(
      `INSERT INTO orp_profiles (profileRef, subjectName, riskCategory, workflowStatus, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, NOW(), NOW())
       ON DUPLICATE KEY UPDATE workflowStatus=VALUES(workflowStatus)`,
      [o.ref, o.subject, o.riskCategory, o.status]
    );
  });
}

// ─── 8. IR Reports (correct columns: reportRef, subjectName, workflowStatus) ──────────────────────────────────────────────────────────────────────────
console.log("\n🚨 Seeding Incident Reports...");
const IR_REPORTS = [
  { ref: "IR-2026-001", subject: "Unauthorised Data Access — Employee Records", status: "analyst_draft" },
  { ref: "IR-2026-002", subject: "Phishing Campaign — Finance Team Targeted", status: "ready" },
  { ref: "IR-2026-003", subject: "Physical Security Breach — Server Room Access", status: "ready" },
  { ref: "IR-2026-004", subject: "Insider Threat — Suspected Data Exfiltration", status: "analyst_draft" },
];

for (const ir of IR_REPORTS) {
  await run(`IR: ${ir.ref}`, async () => {
    await conn.execute(
      `INSERT INTO ir_reports (reportRef, subjectName, workflowStatus, createdAt, updatedAt)
       VALUES (?, ?, ?, NOW(), NOW())
       ON DUPLICATE KEY UPDATE workflowStatus=VALUES(workflowStatus)`,
      [ir.ref, ir.subject, ir.status]
    );
  });
}

// ─── 9. ISO Audit (if table exists) ─────────────────────────────────────────
console.log("\n🛡️ Seeding ISO Audit...");
await run("ISO Audit record", async () => {
  const [existing] = await conn.execute("SELECT id FROM iso_audits LIMIT 1");
  if (existing.length === 0) {
    await conn.execute(
      `INSERT INTO iso_audits (title, standard, scope, auditor, status, auditDate, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      ["ISO 27001:2022 Annual Audit", "ISO 27001:2022", "All information assets and processing facilities", "External Auditor — SecureAudit Ltd", "in_progress", daysAgo(30)]
    );
  }
});

// ─── 10. Country Risk Register (already seeded by app, just add a few more) ──
console.log("\n🌍 Seeding Country Risk entries...");
const COUNTRIES = [
  { name: "Kenya", code: "KE", region: "EMEA", rating: "High", trend: "Stable", terrorism: 55, crime: 60, civil: 50, health: 40, disaster: 30, transport: 45, summary: "High crime rate in urban areas. Terrorism risk from Al-Shabaab in northern regions. Political tensions during election cycles." },
  { name: "Colombia", code: "CO", region: "LATAM", rating: "High", trend: "Improving", terrorism: 45, crime: 70, civil: 50, health: 30, disaster: 35, transport: 35, summary: "Significant improvement in security since peace agreement. Residual risk from FARC dissident groups and drug trafficking organisations. Kidnap for ransom risk remains elevated." },
  { name: "UAE", code: "AE", region: "EMEA", rating: "Low", trend: "Stable", terrorism: 25, crime: 15, civil: 10, health: 15, disaster: 20, transport: 10, summary: "Very low crime rate. Strict rule of law. Regional terrorism risk. Excellent infrastructure and emergency response capability." },
];

for (const c of COUNTRIES) {
  await run(`Country: ${c.name}`, async () => {
    await conn.execute(
      `INSERT INTO country_risk_register (country_name, iso_code, risk_rating, threat_summary, travel_advisory, key_threats, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())
       ON DUPLICATE KEY UPDATE risk_rating=VALUES(risk_rating)`,
      [c.name, c.code, c.rating.toUpperCase(), c.summary, 'Exercise caution', c.summary.slice(0, 200)]
    );
  });
}

// ─── Done ─────────────────────────────────────────────────────────────────────
await conn.end();
console.log("\n🎉 Demo data seeding complete!\n");
console.log("Summary:");
console.log(`  • ${CASES.length} cases seeded`);
console.log(`  • ${RAZOR_ENTRIES.length} RAZOR intelligence entries`);
console.log(`  • ${WEEKS.length * METRIC_TYPES.length} scorecard metrics`);
console.log(`  • ${ENTITIES.length} subject entities`);
console.log(`  • ${ANALYSTS.length * WEEKS.length} analyst capacity records`);
console.log(`  • ${WATCHLIST.length} watchlist entries`);
console.log(`  • ${ORPS.length} ORP profiles`);
console.log(`  • ${IR_REPORTS.length} incident reports`);
console.log(`  • ${COUNTRIES.length} country risk entries`);
