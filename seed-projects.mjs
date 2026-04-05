/**
 * Seed demo projects across all 7 operational categories.
 * Run: node seed-projects.mjs
 */
import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const db = await mysql.createConnection(process.env.DATABASE_URL);

// Clean existing demo projects
await db.execute("DELETE FROM project_tasks");
await db.execute("DELETE FROM projects");

const DEMO_PROJECTS = [
  // T&D
  {
    ref: "PRJ-0001", title: "Q2 Analyst Onboarding Programme", category: "t_and_d",
    description: "Structured 4-week onboarding for 3 new analysts joining EMEA region.",
    priority: "high", status: "in_progress", owner: "Sarah Mitchell", ownerEmail: "s.mitchell@example.com",
    templateKey: "td_onboarding", startDate: "2026-03-15", dueDate: "2026-04-12",
    tasks: [
      { section: "Pre-Arrival", title: "Set up system accounts and access", done: true },
      { section: "Pre-Arrival", title: "Prepare onboarding pack and reading materials", done: true },
      { section: "Pre-Arrival", title: "Assign mentor/buddy", done: true },
      { section: "Pre-Arrival", title: "Schedule induction meetings", done: true },
      { section: "Week 1", title: "Platform walkthrough and tool training", done: true },
      { section: "Week 1", title: "SOP and WI review session", done: true },
      { section: "Week 1", title: "Shadow experienced analyst on live case", done: false },
      { section: "Week 1", title: "Complete compliance e-learning modules", done: false },
      { section: "Week 2-4", title: "Supervised casework with mentor review", done: false },
      { section: "Week 2-4", title: "QC assessment on first 3 cases", done: false },
      { section: "Week 2-4", title: "Competency sign-off by supervisor", done: false },
    ],
  },
  {
    ref: "PRJ-0002", title: "Weekly Recap — W14 2026", category: "t_and_d",
    description: "Weekly recap generation for Week 14, covering all coordinator performance.",
    priority: "medium", status: "review", owner: "James Chen", ownerEmail: "j.chen@example.com",
    templateKey: "td_weekly_recap", startDate: "2026-03-31", dueDate: "2026-04-04",
    tasks: [
      { section: "Data Collection", title: "Collect task completion data from all coordinators", done: true },
      { section: "Data Collection", title: "Gather hours logged for the week", done: true },
      { section: "Data Collection", title: "Review overdue tasks and escalations", done: true },
      { section: "Data Collection", title: "Check QC status updates", done: true },
      { section: "Report Drafting", title: "Generate weekly recap summary", done: true },
      { section: "Report Drafting", title: "Compile coordinator performance highlights", done: true },
      { section: "Report Drafting", title: "Document blockers and risks", done: true },
      { section: "Report Drafting", title: "Draft recommendations for next week", done: true },
      { section: "Review & Distribution", title: "Peer review the recap document", done: true },
      { section: "Review & Distribution", title: "Manager sign-off", done: false },
      { section: "Review & Distribution", title: "Export to Google Slides", done: false },
      { section: "Review & Distribution", title: "Distribute to stakeholders", done: false },
    ],
  },
  // Audits
  {
    ref: "PRJ-0003", title: "ISO 27001 Surveillance Audit — April 2026", category: "audits",
    description: "Annual ISO 27001 surveillance audit covering information security controls.",
    priority: "critical", status: "in_progress", owner: "Emily Watson", ownerEmail: "e.watson@example.com",
    templateKey: "iso_audit", startDate: "2026-04-01", dueDate: "2026-04-30",
    tasks: [
      { section: "Pre-Audit", title: "Confirm audit scope and objectives with certification body", done: true },
      { section: "Pre-Audit", title: "Review previous audit findings and corrective actions", done: true },
      { section: "Pre-Audit", title: "Update ISMS documentation and policies", done: false },
      { section: "Pre-Audit", title: "Conduct internal pre-audit readiness check", done: false },
      { section: "Execution", title: "Opening meeting with auditor", done: false },
      { section: "Execution", title: "Evidence collection and control testing", done: false },
      { section: "Execution", title: "Staff interviews and process walkthroughs", done: false },
      { section: "Post-Audit", title: "Review audit findings report", done: false },
      { section: "Post-Audit", title: "Develop corrective action plan", done: false },
      { section: "Post-Audit", title: "Management review and sign-off", done: false },
    ],
  },
  {
    ref: "PRJ-0004", title: "Internal Audit — Data Handling Procedures", category: "audits",
    description: "Internal audit of data handling and retention procedures across all teams.",
    priority: "high", status: "backlog", owner: "David Park", ownerEmail: "d.park@example.com",
    templateKey: "internal_audit", startDate: "2026-04-14", dueDate: "2026-05-09",
    tasks: [
      { section: "Planning", title: "Define audit scope and criteria", done: false },
      { section: "Planning", title: "Select audit team and assign roles", done: false },
      { section: "Planning", title: "Prepare audit checklist and schedule", done: false },
      { section: "Fieldwork", title: "Document review and evidence gathering", done: false },
      { section: "Fieldwork", title: "Process observation and staff interviews", done: false },
      { section: "Fieldwork", title: "Control testing and sample checks", done: false },
      { section: "Reporting", title: "Draft findings and non-conformities", done: false },
      { section: "Reporting", title: "Root cause analysis for each finding", done: false },
      { section: "Reporting", title: "Management presentation and sign-off", done: false },
    ],
  },
  // Reviews
  {
    ref: "PRJ-0005", title: "Q1 Quality Control Review", category: "reviews",
    description: "Quarterly QC review of all report types — sampling 10% of completed work.",
    priority: "high", status: "completed", owner: "Lisa Thompson", ownerEmail: "l.thompson@example.com",
    templateKey: "quality_review", startDate: "2026-03-01", dueDate: "2026-03-28",
    tasks: [
      { section: "Sample Selection", title: "Select random sample of completed reports", done: true },
      { section: "Sample Selection", title: "Stratify by report type and analyst", done: true },
      { section: "Review Execution", title: "Review each report against quality criteria", done: true },
      { section: "Review Execution", title: "Score accuracy, completeness, and formatting", done: true },
      { section: "Review Execution", title: "Document deficiencies and patterns", done: true },
      { section: "Reporting", title: "Compile QC results summary", done: true },
      { section: "Reporting", title: "Identify training needs from findings", done: true },
      { section: "Reporting", title: "Present findings to management", done: true },
    ],
  },
  {
    ref: "PRJ-0006", title: "Team Performance Review — APAC", category: "reviews",
    description: "Bi-annual performance review for APAC team covering KPIs and development.",
    priority: "medium", status: "in_progress", owner: "Michael Tan", ownerEmail: "m.tan@example.com",
    templateKey: "team_performance_review", startDate: "2026-03-20", dueDate: "2026-04-10",
    tasks: [
      { section: "Preparation", title: "Gather KPI data for review period", done: true },
      { section: "Preparation", title: "Collect peer feedback and self-assessments", done: true },
      { section: "Preparation", title: "Schedule 1:1 review meetings", done: true },
      { section: "Execution", title: "Conduct individual performance discussions", done: false },
      { section: "Execution", title: "Agree development objectives for next period", done: false },
      { section: "Reporting", title: "Compile team performance summary", done: false },
      { section: "Reporting", title: "Submit to HR and management", done: false },
    ],
  },
  // SOPs
  {
    ref: "PRJ-0007", title: "SOP Update — Crypto Investigation Procedures", category: "sops",
    description: "Update crypto investigation SOP to include DeFi protocol analysis procedures.",
    priority: "medium", status: "in_progress", owner: "Alex Rivera", ownerEmail: "a.rivera@example.com",
    templateKey: "sop_creation", startDate: "2026-03-25", dueDate: "2026-04-15",
    tasks: [
      { section: "Research", title: "Review current SOP and identify gaps", done: true },
      { section: "Research", title: "Research DeFi protocol analysis best practices", done: true },
      { section: "Research", title: "Consult subject matter experts", done: false },
      { section: "Drafting", title: "Draft updated procedures", done: false },
      { section: "Drafting", title: "Create supporting diagrams and flowcharts", done: false },
      { section: "Review", title: "Peer review by senior analyst", done: false },
      { section: "Review", title: "Compliance team review", done: false },
      { section: "Approval", title: "Manager approval and sign-off", done: false },
      { section: "Approval", title: "Publish to SOP library", done: false },
    ],
  },
  // Process Improvements
  {
    ref: "PRJ-0008", title: "Case Triage Automation", category: "process_improvements",
    description: "Implement automated case triage using AI classification to reduce manual assignment time.",
    priority: "high", status: "backlog", owner: "Sarah Mitchell", ownerEmail: "s.mitchell@example.com",
    templateKey: "process_improvement", startDate: "2026-04-07", dueDate: "2026-05-02",
    tasks: [
      { section: "Analysis", title: "Map current triage process and pain points", done: false },
      { section: "Analysis", title: "Quantify time spent on manual triage", done: false },
      { section: "Analysis", title: "Define success criteria and KPIs", done: false },
      { section: "Design", title: "Design AI classification rules", done: false },
      { section: "Design", title: "Define fallback manual review triggers", done: false },
      { section: "Implementation", title: "Configure automated routing rules", done: false },
      { section: "Implementation", title: "Pilot with 20% of incoming cases", done: false },
      { section: "Validation", title: "Measure accuracy and time savings", done: false },
      { section: "Validation", title: "Full rollout and team training", done: false },
    ],
  },
  // Compliance
  {
    ref: "PRJ-0009", title: "GDPR Annual Compliance Assessment", category: "compliance",
    description: "Annual assessment of GDPR compliance across all data processing activities.",
    priority: "critical", status: "in_progress", owner: "Emily Watson", ownerEmail: "e.watson@example.com",
    templateKey: "compliance_assessment", startDate: "2026-03-10", dueDate: "2026-04-18",
    tasks: [
      { section: "Scoping", title: "Identify all data processing activities", done: true },
      { section: "Scoping", title: "Review data processing agreements", done: true },
      { section: "Scoping", title: "Map data flows and storage locations", done: true },
      { section: "Assessment", title: "Review consent mechanisms", done: true },
      { section: "Assessment", title: "Assess data retention compliance", done: false },
      { section: "Assessment", title: "Review breach notification procedures", done: false },
      { section: "Assessment", title: "Evaluate DPIA requirements", done: false },
      { section: "Reporting", title: "Document findings and recommendations", done: false },
      { section: "Reporting", title: "Present to DPO and management", done: false },
    ],
  },
  // Training
  {
    ref: "PRJ-0010", title: "Advanced OSINT Techniques Workshop", category: "training",
    description: "2-day workshop on advanced open source research techniques for senior analysts.",
    priority: "medium", status: "completed", owner: "James Chen", ownerEmail: "j.chen@example.com",
    templateKey: "training_session", startDate: "2026-03-17", dueDate: "2026-03-18",
    tasks: [
      { section: "Preparation", title: "Design workshop curriculum and exercises", done: true },
      { section: "Preparation", title: "Prepare training environment and datasets", done: true },
      { section: "Preparation", title: "Send calendar invites and pre-reading", done: true },
      { section: "Delivery", title: "Day 1: Social media and deep web techniques", done: true },
      { section: "Delivery", title: "Day 2: Geolocation and image analysis", done: true },
      { section: "Delivery", title: "Practical exercises and assessments", done: true },
      { section: "Follow-up", title: "Collect participant feedback", done: true },
      { section: "Follow-up", title: "Update competency records", done: true },
      { section: "Follow-up", title: "Share materials to knowledge base", done: true },
    ],
  },
];

let projectCount = 0;
for (const p of DEMO_PROJECTS) {
  await db.execute(
    `INSERT INTO projects (projectRef, title, category, description, priority, status, owner, ownerEmail, templateKey, startDate, dueDate, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
    [p.ref, p.title, p.category, p.description, p.priority, p.status, p.owner, p.ownerEmail, p.templateKey, p.startDate, p.dueDate]
  );
  const [[row]] = await db.execute("SELECT id FROM projects WHERE projectRef = ?", [p.ref]);
  const projectId = row.id;
  let sortOrder = 0;
  for (const t of p.tasks) {
    await db.execute(
      `INSERT INTO project_tasks (projectId, title, section, completed, sortOrder, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, NOW(), NOW())`,
      [projectId, t.title, t.section, t.done ? 1 : 0, sortOrder++]
    );
  }
  projectCount++;
  console.log(`✓ ${p.ref}: ${p.title} (${p.tasks.length} tasks)`);
}

console.log(`\nSeeded ${projectCount} demo projects.`);
await db.end();
