/**
 * Seed empty core tables with realistic demo data.
 * Run: node server/seedCoreTables.mjs
 */
import mysql from "mysql2/promise";
import { randomUUID } from "crypto";
import dotenv from "dotenv";
dotenv.config();

const DB_URL = process.env.DATABASE_URL;
if (!DB_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const ANALYSTS = [
  { name: "Sarah Chen", email: "sarah.chen@triveracore.com" },
  { name: "Marcus Webb", email: "marcus.webb@triveracore.com" },
  { name: "Elena Vasquez", email: "elena.vasquez@triveracore.com" },
  { name: "Priya Nair", email: "priya.nair@triveracore.com" },
  { name: "James Okafor", email: "james.okafor@triveracore.com" },
  { name: "Tom Brennan", email: "tom.brennan@triveracore.com" },
  { name: "Priya Sharma", email: "priya.sharma@triveracore.com" },
  { name: "Michael Rodriguez", email: "michael.rodriguez@triveracore.com" },
  { name: "Jessica Park", email: "jessica.park@triveracore.com" },
  { name: "Robert Williams", email: "robert.williams@triveracore.com" },
  { name: "Carlos Mendez", email: "carlos.mendez@triveracore.com" },
  { name: "Isabella Santos", email: "isabella.santos@triveracore.com" },
  { name: "Kenji Tanaka", email: "kenji.tanaka@triveracore.com" },
  { name: "James Thornton", email: "james.thornton@triveracore.com" },
];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};
const tsMs = (d) => d.getTime();

async function main() {
  const conn = await mysql.createConnection(DB_URL);
  console.log("Connected to database");

  // ─── 1. Case Notes ────────────────────────────────────────────────────────
  console.log("Seeding case_notes...");
  const [cases] = await conn.execute(
    "SELECT id, caseRef, analyst FROM cases ORDER BY id LIMIT 40"
  );

  const noteTemplates = [
    { type: "note", content: "Initial review completed. Subject identified across 3 open-source databases. No immediate red flags but further screening recommended for beneficial ownership structure." },
    { type: "note", content: "Analyst reviewed corporate registry filings. Company incorporated 2019, registered in BVI with nominee directors. Flagged for enhanced due diligence." },
    { type: "update", content: "Status updated from New to In Progress. Assigned additional screening tasks for PEP and sanctions checks." },
    { type: "escalation", content: "Escalated to senior analyst. Subject has connections to politically exposed persons in the target jurisdiction. Requires Level 2 review." },
    { type: "note", content: "Adverse media screening complete. 2 articles found referencing subject in connection with regulatory investigation (2023). Articles saved to case file." },
    { type: "passdown", content: "Shift handover: Case requires follow-up on UBO verification. Awaiting response from corporate registry in Luxembourg. Expected turnaround 3-5 business days." },
    { type: "update", content: "PEP screening returned negative. Sanctions screening clear across OFAC, EU, UN, and HMT lists. Proceeding with standard due diligence." },
    { type: "note", content: "Financial analysis completed. Transaction patterns show regular cross-border transfers to high-risk jurisdictions. Recommended for MLRO review." },
    { type: "mention", content: "@SarahChen — can you review the beneficial ownership chart? The structure has 4 layers and I want a second pair of eyes before we sign off." },
    { type: "note", content: "Court records search completed for all named directors. One director has a spent conviction (fraud, 2018, UK). Noted in risk assessment." },
    { type: "update", content: "Report draft completed and submitted for peer review. Awaiting QC sign-off before delivery to requester." },
    { type: "note", content: "Source verification: Confirmed subject's LinkedIn profile matches corporate registry data. Employment history consistent with declared information." },
    { type: "escalation", content: "Escalated to compliance team. Subject entity appears on internal watchlist. Cross-referencing with existing monitoring profiles." },
    { type: "note", content: "Open-source intelligence review: No social media presence found for subject. This is unusual for a public-facing executive and has been noted as a risk indicator." },
    { type: "passdown", content: "End of shift notes: All urgent cases updated. TC-2026-1057 requires priority attention tomorrow — SLA breach in 6 hours." },
    { type: "note", content: "Crypto wallet analysis complete. 3 wallets identified linked to subject. Transaction volume $2.3M over 12 months. No direct links to sanctioned entities." },
    { type: "update", content: "Case moved to In Review. All sections complete. Peer reviewer assigned: James Thornton." },
    { type: "note", content: "Geographic risk assessment: Operating in 3 high-risk jurisdictions (Myanmar, Venezuela, Iran). Enhanced monitoring recommended." },
  ];

  let noteCount = 0;
  for (const c of cases) {
    const numNotes = randInt(2, 5);
    for (let i = 0; i < numNotes; i++) {
      const template = pick(noteTemplates);
      const analyst = pick(ANALYSTS);
      const createdAt = daysAgo(randInt(1, 30));
      await conn.execute(
        `INSERT INTO case_notes (caseId, content, type, authorName, authorEmail, createdAt)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [c.id, template.content, template.type, analyst.name, analyst.email, createdAt]
      );
      noteCount++;
    }
  }
  console.log(`  → ${noteCount} case notes created`);

  // ─── 2. Case Audit Log ────────────────────────────────────────────────────
  console.log("Seeding case_audit_log...");
  const auditActions = [
    { action: "case.created", level: "INFO", detail: "New case created and assigned" },
    { action: "case.status_changed", level: "INFO", detail: "Status changed from New to In Progress" },
    { action: "case.status_changed", level: "INFO", detail: "Status changed from In Progress to In Review" },
    { action: "case.assigned", level: "INFO", detail: "Case reassigned to new analyst" },
    { action: "case.priority_changed", level: "WARN", detail: "Priority escalated to High" },
    { action: "case.note_added", level: "INFO", detail: "New case note added" },
    { action: "case.report_generated", level: "INFO", detail: "Investigation report generated and exported" },
    { action: "case.escalated", level: "WARN", detail: "Case escalated to senior analyst for review" },
    { action: "case.sla_warning", level: "WARN", detail: "SLA breach approaching — 4 hours remaining" },
    { action: "case.completed", level: "INFO", detail: "Case completed and moved to archive" },
    { action: "case.gdpr_gate", level: "SECURITY", detail: "GDPR compliance gate triggered — lawful basis verified" },
    { action: "case.deleted", level: "WARN", detail: "Case moved to recycle bin" },
    { action: "case.viewed", level: "INFO", detail: "Case details viewed" },
    { action: "report.exported", level: "INFO", detail: "Report exported to Google Docs" },
    { action: "razor.escalated", level: "WARN", detail: "RAZOR entry escalated to case" },
  ];

  let auditCount = 0;
  for (const c of cases) {
    const numLogs = randInt(3, 8);
    for (let i = 0; i < numLogs; i++) {
      const template = pick(auditActions);
      const analyst = pick(ANALYSTS);
      const createdAt = daysAgo(randInt(0, 30));
      await conn.execute(
        `INSERT INTO case_audit_log (caseRef, userEmail, userName, action, level, detail, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [c.caseRef, analyst.email, analyst.name, template.action, template.level, template.detail, createdAt]
      );
      auditCount++;
    }
  }
  console.log(`  → ${auditCount} audit log entries created`);

  // ─── 3. T&D Hours ────────────────────────────────────────────────────────
  console.log("Seeding td_hours...");
  let hoursCount = 0;
  const weekKeys = [];
  for (let w = 0; w < 8; w++) {
    const d = new Date();
    d.setDate(d.getDate() - w * 7);
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    weekKeys.push(`${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`);
  }

  for (const analyst of ANALYSTS.slice(0, 10)) {
    for (const wk of weekKeys) {
      const hours = (30 + Math.random() * 15).toFixed(1);
      await conn.execute(
        `INSERT INTO td_hours (coordinator, weekKey, hours, notes) VALUES (?, ?, ?, ?)`,
        [analyst.name, wk, hours, `Standard working week — ${randInt(8, 15)} cases handled`]
      );
      hoursCount++;
    }
  }
  console.log(`  → ${hoursCount} hours entries created`);

  // ─── 4. T&D PTO ──────────────────────────────────────────────────────────
  console.log("Seeding td_pto...");
  let ptoCount = 0;
  const ptoTypes = ["annual", "sick", "public_holiday", "other"];
  for (const analyst of ANALYSTS.slice(0, 10)) {
    const numPto = randInt(1, 3);
    for (let i = 0; i < numPto; i++) {
      const startDay = randInt(5, 60);
      const duration = randInt(1, 5);
      const start = daysAgo(startDay);
      const end = daysAgo(startDay - duration);
      await conn.execute(
        `INSERT INTO td_pto (coordinator, startDate, endDate, type, notes) VALUES (?, ?, ?, ?, ?)`,
        [analyst.name, start, end, pick(ptoTypes), "Approved leave"]
      );
      ptoCount++;
    }
  }
  console.log(`  → ${ptoCount} PTO entries created`);

  // ─── 5. T&D QC Status ────────────────────────────────────────────────────
  console.log("Seeding td_qc_status...");
  let qcCount = 0;
  const products = [
    "Due Diligence Report (DDRS)",
    "Investigation Report (IR)",
    "Online Risk Profile (ORP)",
    "Travel Risk Assessment (TRA)",
    "Event Risk Assessment (ERA)",
    "Financial Crime Report",
    "Crypto Investigation",
    "HR Investigation",
    "Monitoring Service",
  ];
  const qcStatuses = ["pass", "pass", "pass", "fail", "pending"];

  for (const wk of weekKeys.slice(0, 4)) {
    for (const product of products) {
      await conn.execute(
        `INSERT INTO td_qc_status (product, status, notes, weekKey) VALUES (?, ?, ?, ?)`,
        [product, pick(qcStatuses), `QC review for ${wk}`, wk]
      );
      qcCount++;
    }
  }
  console.log(`  → ${qcCount} QC status entries created`);

  // ─── 6. Entity Graphs ─────────────────────────────────────────────────────
  console.log("Seeding entity_graphs, graph_nodes, graph_edges...");
  const graphs = [
    {
      name: "Apex Capital Partners — UBO Network",
      desc: "Beneficial ownership structure for Apex Capital Partners including nominee directors and shell entities",
      nodes: [
        { label: "Apex Capital Partners", type: "organisation", color: "#2563eb" },
        { label: "John Morrison", type: "person", color: "#16a34a" },
        { label: "Sarah Liu", type: "person", color: "#16a34a" },
        { label: "Apex Holdings BVI", type: "organisation", color: "#2563eb" },
        { label: "Morrison Family Trust", type: "organisation", color: "#9333ea" },
        { label: "Cayman Islands", type: "location", color: "#f59e0b" },
      ],
      edges: [
        { from: 0, to: 1, label: "Director", rel: "directorship" },
        { from: 0, to: 2, label: "Secretary", rel: "directorship" },
        { from: 0, to: 3, label: "Parent Company", rel: "ownership" },
        { from: 3, to: 4, label: "Beneficial Owner", rel: "ownership" },
        { from: 3, to: 5, label: "Registered In", rel: "location" },
        { from: 4, to: 1, label: "Settlor", rel: "ownership" },
      ],
    },
    {
      name: "Emerald Trading Co — Transaction Network",
      desc: "Cross-border transaction flow analysis for suspicious activity report",
      nodes: [
        { label: "Emerald Trading Co", type: "organisation", color: "#2563eb" },
        { label: "Dubai Free Zone Entity", type: "organisation", color: "#dc2626" },
        { label: "Lagos Import Co", type: "organisation", color: "#2563eb" },
        { label: "Swiss Bank Account", type: "financial", color: "#f59e0b" },
        { label: "Ahmed Hassan", type: "person", color: "#16a34a" },
        { label: "Unknown Intermediary", type: "person", color: "#6b7280" },
      ],
      edges: [
        { from: 0, to: 1, label: "$1.2M Transfer", rel: "financial" },
        { from: 1, to: 2, label: "Trade Invoice", rel: "financial" },
        { from: 0, to: 3, label: "Account Holder", rel: "financial" },
        { from: 4, to: 0, label: "Director", rel: "directorship" },
        { from: 4, to: 1, label: "Beneficial Owner", rel: "ownership" },
        { from: 5, to: 2, label: "Agent", rel: "association" },
      ],
    },
    {
      name: "Vanguard Technology — Supply Chain Risk",
      desc: "Supply chain entity mapping for technology components sourcing risk assessment",
      nodes: [
        { label: "Vanguard Technology Inc", type: "organisation", color: "#2563eb" },
        { label: "Shenzhen Components Ltd", type: "organisation", color: "#dc2626" },
        { label: "Taiwan Semiconductor", type: "organisation", color: "#2563eb" },
        { label: "Myanmar Minerals Corp", type: "organisation", color: "#dc2626" },
        { label: "Singapore Logistics Hub", type: "location", color: "#f59e0b" },
      ],
      edges: [
        { from: 0, to: 1, label: "Tier 1 Supplier", rel: "supply_chain" },
        { from: 0, to: 2, label: "Tier 1 Supplier", rel: "supply_chain" },
        { from: 1, to: 3, label: "Raw Materials", rel: "supply_chain" },
        { from: 1, to: 4, label: "Ships Via", rel: "logistics" },
        { from: 2, to: 4, label: "Ships Via", rel: "logistics" },
      ],
    },
  ];

  for (const g of graphs) {
    const graphId = randomUUID();
    const analyst = pick(ANALYSTS);
    const now = Date.now();
    await conn.execute(
      `INSERT INTO entity_graphs (id, name, description, created_by, created_by_name, node_count, edge_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [graphId, g.name, g.desc, analyst.email, analyst.name, g.nodes.length, g.edges.length, now, now]
    );

    const nodeIds = [];
    for (let i = 0; i < g.nodes.length; i++) {
      const nodeId = randomUUID();
      nodeIds.push(nodeId);
      const n = g.nodes[i];
      await conn.execute(
        `INSERT INTO graph_nodes (id, graph_id, label, entity_type, x, y, color, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [nodeId, graphId, n.label, n.type, 100 + i * 150, 100 + (i % 3) * 120, n.color, now]
      );
    }

    for (const e of g.edges) {
      const edgeId = randomUUID();
      await conn.execute(
        `INSERT INTO graph_edges (id, graph_id, from_node_id, to_node_id, label, relationship_type, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [edgeId, graphId, nodeIds[e.from], nodeIds[e.to], e.label, e.rel, now]
      );
    }
  }
  console.log(`  → 3 entity graphs with ${graphs.reduce((s, g) => s + g.nodes.length, 0)} nodes and ${graphs.reduce((s, g) => s + g.edges.length, 0)} edges`);

  // ─── 7. Notification Rules ────────────────────────────────────────────────
  console.log("Seeding notification_rules...");
  const rules = [
    { name: "SLA Breach Warning", trigger_type: "sla_approaching", trigger_value: "4h", in_app: 1, owner: 1, global: 1 },
    { name: "RAZOR Critical Alert", trigger_type: "razor_severity", trigger_value: "critical", in_app: 1, owner: 1, global: 1 },
    { name: "New High Priority Case", trigger_type: "case_priority", trigger_value: "high", in_app: 1, owner: 0, global: 1 },
    { name: "ISO Audit Overdue", trigger_type: "iso_overdue", trigger_value: "1d", in_app: 1, owner: 1, global: 0 },
    { name: "GDPR Retention Warning", trigger_type: "gdpr_retention", trigger_value: "14d", in_app: 1, owner: 1, global: 1 },
    { name: "Country Risk Change", trigger_type: "country_risk_change", trigger_value: "upgrade", in_app: 1, owner: 0, global: 1 },
    { name: "New Escalation", trigger_type: "escalation_created", trigger_value: null, in_app: 1, owner: 1, global: 0 },
    { name: "Case Completed", trigger_type: "case_completed", trigger_value: null, in_app: 1, owner: 0, global: 0 },
  ];

  for (const r of rules) {
    await conn.execute(
      `INSERT INTO notification_rules (name, trigger_type, trigger_value, notify_via_in_app, notify_via_owner, is_global, is_active, created_by)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      [r.name, r.trigger_type, r.trigger_value, r.in_app, r.owner, r.global, pick(ANALYSTS).email]
    );
  }
  console.log(`  → ${rules.length} notification rules created`);

  // ─── 8. Periodic Reviews ──────────────────────────────────────────────────
  console.log("Seeding periodic_reviews...");
  const reviews = [
    {
      ref: "PR-2026-001", title: "Russia-Ukraine Conflict — Q1 2026 Review",
      subject: "Russia-Ukraine Conflict", type: "country", freq: "quarterly", status: "published",
      sections: JSON.stringify([
        { title: "Executive Summary", content: "The conflict continues to impact global energy markets and supply chains. NATO allies have increased defence spending commitments." },
        { title: "Key Developments", content: "Major offensive operations in Donetsk region. New sanctions packages targeting Russian energy sector. Grain corridor agreement renewed." },
        { title: "Risk Assessment", content: "Risk level remains HIGH for EMEA operations. Travel restrictions in effect for Ukraine, Belarus, and western Russia." },
        { title: "Recommendations", content: "Maintain enhanced monitoring. Review supply chain dependencies on affected regions. Update business continuity plans." },
      ]),
    },
    {
      ref: "PR-2026-002", title: "Iran Geopolitical Situation — Monthly Review",
      subject: "Iran", type: "country", freq: "monthly", status: "in_review",
      sections: JSON.stringify([
        { title: "Executive Summary", content: "Escalating tensions following military strikes. Impact on Strait of Hormuz shipping routes. Oil price volatility increasing." },
        { title: "Key Developments", content: "Military operations in multiple theatres. Nuclear facility incidents. Regional proxy activities intensifying." },
        { title: "Risk Assessment", content: "Risk level CRITICAL for MENA operations. Energy sector exposure requires immediate review." },
      ]),
    },
    {
      ref: "PR-2026-003", title: "Cryptocurrency Regulatory Landscape — Q1 2026",
      subject: "Crypto Regulation", type: "topic", freq: "quarterly", status: "draft",
      sections: JSON.stringify([
        { title: "Executive Summary", content: "MiCA implementation in EU progressing. US regulatory framework remains fragmented. APAC markets introducing new licensing requirements." },
        { title: "Key Changes", content: "EU MiCA enforcement began January 2026. Singapore MAS updated digital asset guidelines. UK FCA consulting on stablecoin regulation." },
      ]),
    },
    {
      ref: "PR-2026-004", title: "PEP Screening Effectiveness — Monthly Review",
      subject: "PEP Screening", type: "subject", freq: "monthly", status: "approved",
      sections: JSON.stringify([
        { title: "Screening Metrics", content: "Total screens: 847. True positives: 23. False positives: 312. Hit rate: 2.7%. False positive rate reduced 15% from previous month." },
        { title: "Notable Findings", content: "3 new PEP connections identified in LATAM region. 1 sanctions match requiring immediate escalation." },
        { title: "Recommendations", content: "Refine matching algorithms for LATAM name variants. Schedule training on new PEP database updates." },
      ]),
    },
  ];

  for (const r of reviews) {
    const analyst = pick(ANALYSTS);
    await conn.execute(
      `INSERT INTO periodic_reviews (review_ref, title, subject, review_type, review_frequency, status, sections_json, analyst, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [r.ref, r.title, r.subject, r.type, r.freq, r.status, r.sections, analyst.name, analyst.email]
    );
  }
  console.log(`  → ${reviews.length} periodic reviews created`);

  // ─── Done ─────────────────────────────────────────────────────────────────
  await conn.end();
  console.log("\nSeeding complete!");
}

main().catch((e) => {
  console.error("Seed error:", e);
  process.exit(1);
});
