import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

console.log("Seeding GDPR Case Gating data...");

// Seed approved analysts
const analysts = [
  ["Sarah Mitchell", "sarah.mitchell@company.com", "EMEA", "2024-06-15 10:00:00"],
  ["James O'Brien", "james.obrien@company.com", "EMEA", "2024-07-01 10:00:00"],
  ["Anna Kowalski", "anna.kowalski@company.com", "EMEA,APAC", "2024-08-10 10:00:00"],
  ["David Chen", "david.chen@company.com", "APAC", "2024-09-01 10:00:00"],
  ["Maria Santos", "maria.santos@company.com", "LATAM,EMEA", "2024-10-15 10:00:00"],
];

for (const [name, email, regions, trainingDate] of analysts) {
  await conn.execute(
    `INSERT INTO gdpr_approved_analysts (analystName, analystEmail, approvedRegions, gdprTrainingCompletedAt, approvedBy, isActive)
     VALUES (?, ?, ?, ?, 'Admin', 1)
     ON DUPLICATE KEY UPDATE analystName = analystName`,
    [name, email, regions, trainingDate]
  );
}
console.log(`  ✓ ${analysts.length} approved analysts`);

// Seed self-reports
const reports = [
  ["2025-03-10 09:00:00", "Analyst accidentally accessed EU subject data without GDPR clearance during routine case review. Data was viewed but not exported.", "3 EU data subjects", "PII, financial records", "high", "Immediately logged out and reported to DPO. Access revoked pending review.", "submitted", "Sarah Mitchell", "sarah.mitchell@company.com"],
  ["2025-03-15 14:30:00", "Client request included personal data from German national. Analyst flagged as potential GDPR scope before processing.", "1 data subject", "PII, employment history", "medium", "Case paused and escalated to GDPR-approved analyst.", "investigating", "James O'Brien", "james.obrien@company.com"],
  ["2025-02-28 11:00:00", "Bulk data export from case management included EU-origin records that should have been filtered. Export was deleted and re-run with proper filters.", "12 data subjects", "PII, contact details, financial", "critical", "Export deleted. DPO notified. Process updated to include GDPR filter step.", "resolved", "Anna Kowalski", "anna.kowalski@company.com"],
  ["2025-03-20 16:45:00", "Received third-party intelligence report containing GDPR-protected information without proper data processing agreement in place.", "Unknown", "PII, location data", "high", "Report quarantined. Legal team contacted for DPA review.", "escalated", "David Chen", "david.chen@company.com"],
];

for (const [date, desc, subjects, categories, severity, actions, status, reporter, email] of reports) {
  await conn.execute(
    `INSERT INTO gdpr_self_reports (reportedBy, reporterEmail, incidentDate, description, dataSubjectsAffected, dataCategories, severity, immediateActions, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [reporter, email, date, desc, subjects, categories, severity, actions, status]
  );
}
console.log(`  ✓ ${reports.length} self-reports`);

// Seed case approvals
const approvals = [
  ["CASE-2025-0142", "Article 6(1)(f) — Legitimate interest", "GDPR-restricted case involving EU national. Requires approved analyst assignment.", "pending", "Sarah Mitchell"],
  ["CASE-2025-0156", "Article 6(1)(b) — Contractual necessity", "Due diligence on German company with personal data processing. GDPR clearance required.", "approved", "James O'Brien"],
  ["CASE-2025-0163", "Article 6(1)(f) — Legitimate interest", "Investigation involving French data subjects. Manager approval needed for GDPR scope.", "approved", "Anna Kowalski"],
  ["CASE-2025-0171", "Article 6(1)(c) — Legal obligation", "Case flagged for GDPR — subject is EU resident with data protection rights.", "rejected", "David Chen"],
  ["CASE-2025-0185", "Article 6(1)(f) — Legitimate interest", "Enhanced due diligence on EU-based entity. GDPR protocols must be followed.", "pending", "Maria Santos"],
];

let caseIdCounter = 100;
for (const [caseRef, lawfulBasis, justification, status, requestedBy] of approvals) {
  const approvedBy = status === "approved" ? "Admin" : status === "rejected" ? "Admin" : null;
  const approvedAt = status !== "pending" ? new Date().toISOString().slice(0, 19).replace("T", " ") : null;
  const rejectionReason = status === "rejected" ? "Analyst not GDPR-certified for this region. Reassign to approved analyst." : null;
  await conn.execute(
    `INSERT INTO gdpr_case_approvals (caseId, caseRef, requestedBy, lawfulBasis, justification, status, approvedBy, approvedAt, rejectionReason)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [caseIdCounter++, caseRef, requestedBy, lawfulBasis, justification, status, approvedBy, approvedAt, rejectionReason]
  );
}
console.log(`  ✓ ${approvals.length} case approvals`);

console.log("\nSeeding RAZOR Saved Searches...");

// Seed saved searches
const searches = [
  ["Dark Web Credential Monitoring", '{"keyword":"credential dump OR data breach","region":"global","severity":"critical"}', "hourly", 1],
  ["EMEA Sanctions Updates", '{"keyword":"sanctions list update EMEA","region":"emea","severity":"high"}', "daily", 1],
  ["Ransomware Group Tracking", '{"keyword":"ransomware gang OR threat actor","region":"global","severity":"critical"}', "daily", 1],
  ["Supply Chain Threat Intel", '{"keyword":"supply chain attack OR vendor compromise","region":"global","severity":"high"}', "weekly", 1],
  ["Geopolitical Risk — Eastern Europe", '{"keyword":"geopolitical risk Ukraine Russia Belarus","region":"emea","severity":"medium"}', "daily", 0],
  ["Cryptocurrency Fraud Alerts", '{"keyword":"crypto fraud OR cryptocurrency scam OR DeFi exploit","region":"global","severity":"high"}', "daily", 1],
];

for (const [name, query, cadence, isActive] of searches) {
  await conn.execute(
    `INSERT INTO razor_saved_searches (name, query_text, cadence, is_active, created_by, last_run_at, created_at)
     VALUES (?, ?, ?, ?, 'System Admin', ?, ?)`,
    [name, query, cadence, isActive, Date.now(), Date.now()]
  );
}
console.log(`  ✓ ${searches.length} saved searches`);

// Seed search results for each saved search
const [savedRows] = await conn.execute("SELECT id, name FROM razor_saved_searches");
for (const row of savedRows) {
  const resultCount = Math.floor(Math.random() * 20) + 5;
  const results = [];
  for (let i = 0; i < resultCount; i++) {
    results.push({
      title: `${row.name} — Result ${i + 1}`,
      source: ["OSINT Feed", "Dark Web Monitor", "News Wire", "Social Media", "Threat Intel"][Math.floor(Math.random() * 5)],
      severity: ["low", "medium", "high", "critical"][Math.floor(Math.random() * 4)],
      timestamp: new Date(Date.now() - Math.random() * 7 * 86400000).toISOString(),
    });
  }
  await conn.execute(
    `INSERT INTO razor_search_results (search_id, query_text, result_count, results_json, executed_by, executed_at)
     VALUES (?, ?, ?, ?, 'System Admin', ?)`,
    [row.id, row.name, resultCount, JSON.stringify(results), Date.now()]
  );
}
console.log(`  ✓ ${savedRows.length} search result sets`);

console.log("\n✅ All GDPR + RAZOR seed data complete!");
await conn.end();
