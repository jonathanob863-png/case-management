import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// ── 1. Insert a completed ISO 27001 audit ────────────────────────────────────
// Real schema: id, tenantId, title, standard, scope, status(enum: planned/in_progress/completed/overdue),
//              auditDate, auditor, findings(int), createdAt, updatedAt, deletedAt, complianceScore(float)
const auditDate = new Date(); auditDate.setDate(auditDate.getDate() - 2);

const [auditResult] = await conn.execute(`
  INSERT INTO iso_audits
    (title, standard, scope, status, auditDate, auditor, findings, complianceScore, createdAt, updatedAt)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
`, [
  "ISO 27001:2022 Annual Internal Audit — Q1 2026",
  "ISO 27001",
  "Information Security Management System — all in-scope systems, processes, and personnel across EMEA and APAC operations",
  "completed",
  auditDate.toISOString().split("T")[0],
  "Jonathan O'Brien",
  6,
  94,
]);
const auditId = auditResult.insertId;
console.log("✅ Audit created, id:", auditId);

// ── 2. Insert findings ────────────────────────────────────────────────────────
// Real schema: id, tenantId, auditId, controlRef, controlTitle, owner, dueDate, evidenceUrl, evidenceKey,
//              standard, title, description, severity(minor/major/critical), status(open/in_progress/closed),
//              createdAt, updatedAt, deletedAt, evidenceFileName
const findings = [
  {
    controlRef: "A.9.2.3",
    controlTitle: "Management of privileged access rights",
    title: "Privileged Access Review Overdue",
    description: "Quarterly privileged access review for production systems was not completed within the required 90-day window. Three service accounts retain elevated permissions beyond their operational need.",
    severity: "major",
    status: "in_progress",
    owner: "IT Security Team",
    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
  },
  {
    controlRef: "A.15.1.1",
    controlTitle: "Information security policy for supplier relationships",
    title: "Supplier Security Policy Not Signed",
    description: "Two third-party data processors have not returned signed copies of the updated Information Security Policy (v3.2). Previous signed versions are on file but do not reflect current data handling requirements.",
    severity: "minor",
    status: "open",
    owner: "Procurement / Legal",
    dueDate: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
  },
  {
    controlRef: "A.12.6.1",
    controlTitle: "Management of technical vulnerabilities",
    title: "Patch Management — Critical Patches Applied",
    description: "All critical security patches applied within the 72-hour SLA. Patch compliance rate for the quarter: 98.6%. Two non-critical patches deferred with documented business justification.",
    severity: "minor",
    status: "closed",
    owner: "IT Operations",
    dueDate: null,
  },
  {
    controlRef: "A.16.1.2",
    controlTitle: "Reporting information security events",
    title: "Security Incident Reporting Procedure Followed",
    description: "All security incidents during the audit period were reported through the correct channel within the required 4-hour window. Incident log reviewed — 7 incidents, all closed within SLA.",
    severity: "minor",
    status: "closed",
    owner: "Security Operations",
    dueDate: null,
  },
  {
    controlRef: "A.7.2.2",
    controlTitle: "Information security awareness, education and training",
    title: "Security Awareness Training — 91% Completion",
    description: "Annual information security awareness training completion rate: 91% (target: 100%). 12 staff members have not completed the mandatory module. Three are on extended leave; nine have not responded to reminders.",
    severity: "minor",
    status: "in_progress",
    owner: "HR / Training",
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
  },
  {
    controlRef: "A.18.1.3",
    controlTitle: "Protection of records",
    title: "Data Retention Schedule Compliant",
    description: "Data retention schedule reviewed against GDPR Article 5(1)(e) and internal policy. All data categories are within defined retention windows. Automated deletion jobs running successfully.",
    severity: "minor",
    status: "closed",
    owner: "Data Protection Officer",
    dueDate: null,
  },
];

const findingIds = [];
for (const f of findings) {
  const [res] = await conn.execute(`
    INSERT INTO iso_findings
      (auditId, controlRef, controlTitle, title, description, severity, status, owner, dueDate, standard, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
  `, [auditId, f.controlRef, f.controlTitle, f.title, f.description, f.severity, f.status, f.owner, f.dueDate, "ISO 27001"]);
  findingIds.push(res.insertId);
}
console.log(`✅ ${findings.length} findings created`);

// ── 3. Insert corrective actions for open/in-progress findings ───────────────
// Real schema: id, tenantId, findingId, title, description, assignee, dueDate, status(open/in_progress/completed/overdue),
//              createdAt, updatedAt, deletedAt, rootCause, actionOwner, targetDate, closedDate, priority, evidence, standard, auditId
const cas = [
  {
    findingId: findingIds[0],
    title: "Complete Privileged Access Review and Revoke Excess Permissions",
    description: "Conduct immediate review of all service accounts with elevated permissions. Revoke any that are not operationally required. Implement quarterly automated review reminders via ITSM ticketing system.",
    status: "in_progress",
    priority: "High",
    actionOwner: "IT Security Team",
    targetDate: new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
    rootCause: "Lack of automated access review scheduling. Manual process was missed during Q4 team restructure.",
  },
  {
    findingId: findingIds[1],
    title: "Obtain Signed Supplier Security Policies",
    description: "Issue formal written request to both suppliers. Track responses in supplier management register. Escalate to contract management at 30-day mark if unsigned.",
    status: "open",
    priority: "Medium",
    actionOwner: "Procurement",
    targetDate: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
    rootCause: "Policy update was not communicated to supplier relationship managers in a timely manner.",
  },
  {
    findingId: findingIds[4],
    title: "Complete Outstanding Security Awareness Training",
    description: "Issue final reminder to 9 non-compliant staff. Escalate to line managers. Set system access renewal dependency on training completion.",
    status: "open",
    priority: "Medium",
    actionOwner: "HR / Training",
    targetDate: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
    rootCause: "Training platform reminder emails were filtered as spam by some mail clients.",
  },
];

for (const ca of cas) {
  await conn.execute(`
    INSERT INTO iso_corrective_actions
      (findingId, auditId, title, description, status, priority, actionOwner, targetDate, rootCause, standard, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
  `, [ca.findingId, auditId, ca.title, ca.description, ca.status, ca.priority, ca.actionOwner, ca.targetDate, ca.rootCause, "ISO 27001"]);
}
console.log(`✅ ${cas.length} corrective actions created`);

await conn.end();
console.log("\n🎉 ISO audit seed complete!");
console.log("   Hub ISO Compliance KPI should now show 94%.");
console.log("   ISO Audit Tracker → Audits tab should show 1 completed audit.");
console.log("   Findings Register should show 6 findings (3 closed, 2 in-progress, 1 open).");
console.log("   Corrective Actions tab should show 3 actions.");
