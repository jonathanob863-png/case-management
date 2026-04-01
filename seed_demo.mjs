import mysql from 'mysql2/promise';

const conn = await mysql.createConnection(process.env.DATABASE_URL);
const now = Date.now();
const daysAgo = (d) => new Date(Date.now() - d * 86400000);
const daysFromNow = (d) => new Date(Date.now() + d * 86400000);

console.log('🌱 Seeding demo data...\n');

// ─── TEAM MEMBERS ─────────────────────────────────────────────────────────────
console.log('👥 Seeding team members...');
const teamMembers = [
  { name: 'Sarah Chen', email: 'sarah.chen@example.com', region: 'APAC', role: 'analyst', smeProducts: 'RAZOR,CMS', ptoAllowance: 25, ptoUsed: 8, weeklyCapacityHours: 40 },
  { name: 'Marcus Webb', email: 'marcus.webb@example.com', region: 'EMEA', role: 'analyst', smeProducts: 'Reports,Scorecard', ptoAllowance: 25, ptoUsed: 5, weeklyCapacityHours: 40 },
  { name: 'Priya Nair', email: 'priya.nair@example.com', region: 'EMEA', role: 'analyst', smeProducts: 'CMS,ORP', ptoAllowance: 25, ptoUsed: 12, weeklyCapacityHours: 40 },
  { name: 'James Okafor', email: 'james.okafor@example.com', region: 'APAC', role: 'analyst', smeProducts: 'RAZOR,Monitoring', ptoAllowance: 25, ptoUsed: 3, weeklyCapacityHours: 40 },
  { name: 'Elena Vasquez', email: 'elena.vasquez@example.com', region: 'MPK', role: 'analyst', smeProducts: 'T&D,Reports', ptoAllowance: 25, ptoUsed: 6, weeklyCapacityHours: 40 },
  { name: 'Tom Brennan', email: 'tom.brennan@example.com', region: 'MPK', role: 'som', smeProducts: 'All', ptoAllowance: 25, ptoUsed: 2, weeklyCapacityHours: 40 },
];
for (const m of teamMembers) {
  await conn.query(
    `INSERT IGNORE INTO team_members (name, email, region, role, smeProducts, ptoAllowance, ptoUsed, isActive, weeklyCapacityHours) VALUES (?,?,?,?,?,?,?,1,?)`,
    [m.name, m.email, m.region, m.role, m.smeProducts, m.ptoAllowance, m.ptoUsed, m.weeklyCapacityHours]
  );
}
console.log('  ✅ 6 team members');

// ─── CASES ────────────────────────────────────────────────────────────────────
console.log('📁 Seeding cases...');
const analysts = ['Sarah Chen', 'Marcus Webb', 'Priya Nair', 'James Okafor', 'Elena Vasquez'];
const casesData = [
  { caseRef: 'CASE-2025-0142', title: 'Workplace Misconduct — Senior Engineer', template: 'Workplace Investigation', status: 'completed', priority: 'high', region: 'EMEA', analyst: 'Marcus Webb', phc: 8.5, ahc: 9.0, daysAgo: 45, completedDaysAgo: 10 },
  { caseRef: 'CASE-2025-0143', title: 'Data Exfiltration Allegation — Finance Team', template: 'Digital Forensics', status: 'in_review', priority: 'high', region: 'MPK', analyst: 'Elena Vasquez', phc: 12.0, ahc: 10.5, daysAgo: 30, completedDaysAgo: null },
  { caseRef: 'CASE-2025-0144', title: 'Vendor Fraud Investigation', template: 'Financial Investigation', status: 'in_progress', priority: 'high', region: 'APAC', analyst: 'Sarah Chen', phc: 16.0, ahc: 7.0, daysAgo: 20, completedDaysAgo: null },
  { caseRef: 'CASE-2025-0145', title: 'Harassment Complaint — Remote Team', template: 'Workplace Investigation', status: 'in_progress', priority: 'regular', region: 'EMEA', analyst: 'Priya Nair', phc: 6.0, ahc: 4.5, daysAgo: 18, completedDaysAgo: null },
  { caseRef: 'CASE-2025-0146', title: 'Suspicious Access Patterns — Cloud Infrastructure', template: 'Digital Forensics', status: 'new', priority: 'high', region: 'MPK', analyst: 'Elena Vasquez', phc: 10.0, ahc: 0, daysAgo: 5, completedDaysAgo: null },
  { caseRef: 'CASE-2025-0147', title: 'IP Theft — Competitor Recruitment', template: 'Intellectual Property', status: 'in_progress', priority: 'high', region: 'APAC', analyst: 'James Okafor', phc: 20.0, ahc: 8.0, daysAgo: 14, completedDaysAgo: null },
  { caseRef: 'CASE-2025-0148', title: 'Background Check Discrepancy — Executive Hire', template: 'Background Investigation', status: 'completed', priority: 'regular', region: 'EMEA', analyst: 'Marcus Webb', phc: 4.0, ahc: 3.5, daysAgo: 60, completedDaysAgo: 35 },
  { caseRef: 'CASE-2025-0149', title: 'Social Media Policy Violation', template: 'Policy Violation', status: 'in_review', priority: 'regular', region: 'MPK', analyst: 'Sarah Chen', phc: 3.0, ahc: 2.5, daysAgo: 12, completedDaysAgo: null },
  { caseRef: 'CASE-2025-0150', title: 'Physical Security Breach — Data Centre', template: 'Physical Security', status: 'in_progress', priority: 'high', region: 'EMEA', analyst: 'Priya Nair', phc: 8.0, ahc: 5.0, daysAgo: 8, completedDaysAgo: null },
  { caseRef: 'CASE-2025-0151', title: 'Conflict of Interest — Procurement Manager', template: 'Financial Investigation', status: 'new', priority: 'regular', region: 'APAC', analyst: 'James Okafor', phc: 6.0, ahc: 0, daysAgo: 3, completedDaysAgo: null },
  { caseRef: 'CASE-2025-0152', title: 'Insider Threat Assessment — Engineering', template: 'Insider Threat', status: 'on_hold', priority: 'high', region: 'MPK', analyst: 'Elena Vasquez', phc: 14.0, ahc: 6.0, daysAgo: 25, completedDaysAgo: null },
  { caseRef: 'CASE-2025-0153', title: 'Retaliation Complaint Post-Investigation', template: 'Workplace Investigation', status: 'in_progress', priority: 'regular', region: 'EMEA', analyst: 'Marcus Webb', phc: 5.0, ahc: 3.0, daysAgo: 10, completedDaysAgo: null },
  { caseRef: 'CASE-2025-0154', title: 'Third-Party Contractor Misconduct', template: 'Vendor Investigation', status: 'completed', priority: 'regular', region: 'APAC', analyst: 'Sarah Chen', phc: 7.0, ahc: 6.5, daysAgo: 50, completedDaysAgo: 20 },
  { caseRef: 'CASE-2025-0155', title: 'Whistleblower Report — Safety Violations', template: 'Workplace Investigation', status: 'in_progress', priority: 'high', region: 'MPK', analyst: 'Tom Brennan', phc: 18.0, ahc: 9.0, daysAgo: 7, completedDaysAgo: null },
  { caseRef: 'CASE-2025-0156', title: 'Account Takeover — Executive Email', template: 'Digital Forensics', status: 'new', priority: 'high', region: 'EMEA', analyst: 'Priya Nair', phc: 8.0, ahc: 0, daysAgo: 1, completedDaysAgo: null },
  { caseRef: 'CASE-2025-0157', title: 'Expense Fraud — Sales Division', template: 'Financial Investigation', status: 'in_review', priority: 'regular', region: 'APAC', analyst: 'James Okafor', phc: 5.0, ahc: 4.0, daysAgo: 22, completedDaysAgo: null },
  { caseRef: 'CASE-2025-0158', title: 'Discrimination Allegation — Hiring Process', template: 'Workplace Investigation', status: 'completed', priority: 'regular', region: 'MPK', analyst: 'Elena Vasquez', phc: 6.0, ahc: 5.5, daysAgo: 40, completedDaysAgo: 15 },
  { caseRef: 'CASE-2025-0159', title: 'Ransomware Incident Response Support', template: 'Digital Forensics', status: 'in_progress', priority: 'high', region: 'EMEA', analyst: 'Marcus Webb', phc: 24.0, ahc: 18.0, daysAgo: 6, completedDaysAgo: null },
  { caseRef: 'CASE-2025-0160', title: 'Unauthorised Software Installation', template: 'Policy Violation', status: 'completed', priority: 'regular', region: 'APAC', analyst: 'Sarah Chen', phc: 3.0, ahc: 2.0, daysAgo: 55, completedDaysAgo: 30 },
  { caseRef: 'CASE-2025-0161', title: 'Travel Security Incident — Field Team', template: 'Physical Security', status: 'in_progress', priority: 'high', region: 'EMEA', analyst: 'Priya Nair', phc: 10.0, ahc: 4.0, daysAgo: 4, completedDaysAgo: null },
];
for (const c of casesData) {
  const due = daysFromNow(14);
  const completed = c.completedDaysAgo ? daysAgo(c.completedDaysAgo) : null;
  await conn.query(
    `INSERT IGNORE INTO cases (caseRef, title, template, status, priority, region, analyst, phc, ahc, dueDate, completedDate, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [c.caseRef, c.title, c.template, c.status, c.priority, c.region, c.analyst, c.phc, c.ahc, due, completed, daysAgo(c.daysAgo), daysAgo(Math.max(0, c.daysAgo - 2))]
  );
}
console.log('  ✅ 20 cases');

// ─── RAZOR OSINT ENTRIES (supplement existing 10) ─────────────────────────────
console.log('🔍 Seeding RAZOR intelligence entries...');
const razorEntries = [
  { title: 'Protest Activity Near HQ — Downtown District', summary: 'Coordinated protest group planning demonstration outside corporate headquarters. Estimated 200-300 participants. Police liaison engaged. Low threat to personnel.', source: 'Social Media Monitor', region: 'MPK', severity: 'medium', category: 'Civil Unrest', location: 'San Francisco, CA', escalated: 1 },
  { title: 'Phishing Campaign Targeting Executive Accounts', summary: 'Sophisticated spear-phishing campaign detected targeting C-suite and VP-level accounts. Spoofed IT helpdesk domain. 3 accounts compromised before detection. Credentials reset.', source: 'Threat Intelligence Feed', region: 'EMEA', severity: 'critical', category: 'Cyber Threat', location: 'Global', escalated: 1 },
  { title: 'Violent Incident Near APAC Office — Street Crime', summary: 'Armed robbery reported 200m from Singapore office. No company personnel involved. Local police response within 8 minutes. Situational awareness advisory issued to staff.', source: 'Local News Monitor', region: 'APAC', severity: 'high', category: 'Physical Security', location: 'Singapore', escalated: 1 },
  { title: 'Social Media Threat — Disgruntled Former Employee', summary: 'Former employee posting threatening content on LinkedIn and Twitter targeting specific managers by name. Legal and HR notified. Account reported to platforms.', source: 'Social Media Monitor', region: 'MPK', severity: 'high', category: 'Insider Threat', location: 'Remote', escalated: 1 },
  { title: 'Supply Chain Disruption — Key Vendor Bankruptcy', summary: 'Primary hardware vendor filed for Chapter 11 protection. Potential 6-8 week disruption to procurement pipeline. Procurement team activated contingency suppliers.', source: 'Business Intelligence', region: 'EMEA', severity: 'medium', category: 'Business Continuity', location: 'Germany', escalated: 0 },
  { title: 'Natural Disaster Watch — Typhoon Approaching APAC Region', summary: 'Typhoon Haikui forecast to make landfall near Manila within 72 hours. Category 3 strength. 45 company personnel in affected area. Emergency protocols activated.', source: 'Weather Intelligence', region: 'APAC', severity: 'critical', category: 'Natural Disaster', location: 'Philippines', escalated: 1 },
  { title: 'Dark Web Credential Dump — Company Domain Detected', summary: 'Credential dump containing 12 @company.com email addresses found on dark web forum. Passwords appear to be from third-party breach. Affected accounts identified and reset.', source: 'Dark Web Monitor', region: 'EMEA', severity: 'high', category: 'Cyber Threat', location: 'Global', escalated: 0 },
  { title: 'Labour Strike — Logistics Partner', summary: 'Logistics partner employees voting on strike action. 72-hour notice period begins tomorrow. Contingency freight arrangements being assessed. Moderate impact expected.', source: 'Business Intelligence', region: 'EMEA', severity: 'low', category: 'Business Continuity', location: 'UK', escalated: 0 },
];
for (const e of razorEntries) {
  const ts = Date.now() - Math.floor(Math.random() * 7 * 86400000);
  await conn.query(
    `INSERT INTO razor_osint_entries (monitor_id, title, summary, source, region, severity, category, location, escalated, dismissed, analyst, created_at) VALUES (?,?,?,?,?,?,?,?,?,0,?,?)`,
    [`MON-${Math.floor(Math.random()*9000+1000)}`, e.title, e.summary, e.source, e.region, e.severity, e.category, e.location, e.escalated ? 1 : 0, 'System', ts]
  );
}
console.log('  ✅ 8 RAZOR intelligence entries added');

// ─── ESCALATIONS ──────────────────────────────────────────────────────────────
console.log('⚠️  Seeding escalations...');
const escalationsData = [
  { subject: 'Executive Phishing — Credentials Compromised', description: 'Three executive accounts compromised via spear-phishing. Immediate credential reset required. Forensic review of email access logs underway.', severity: 'critical', status: 'in_progress', platform: 'Email', assignedTo: 'Marcus Webb' },
  { subject: 'Typhoon Haikui — Personnel Safety Protocol', description: '45 personnel in Manila area. Emergency comms established. Evacuation of non-essential staff from field offices initiated. Shelter-in-place for remaining staff.', severity: 'critical', status: 'in_progress', platform: 'Field Operations', assignedTo: 'Tom Brennan' },
  { subject: 'Former Employee Threat — Social Media', description: 'Credible threat posted by terminated employee. Physical security at MPK campus alerted. HR and Legal engaged. Restraining order being assessed.', severity: 'high', status: 'open', platform: 'Social Media', assignedTo: 'Elena Vasquez' },
  { subject: 'APAC Office — Armed Robbery Proximity', description: 'Incident 200m from Singapore office. Staff safety confirmed. Building security review scheduled. Temporary access restriction to ground floor implemented.', severity: 'high', status: 'open', platform: 'Physical', assignedTo: 'James Okafor' },
];
for (const e of escalationsData) {
  await conn.query(
    `INSERT INTO escalations (subject, description, severity, status, platform, assignedTo, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?)`,
    [e.subject, e.description, e.severity, e.status, e.platform, e.assignedTo, daysAgo(2), daysAgo(0)]
  );
}
console.log('  ✅ 4 escalations');

// ─── T&D TASKS ────────────────────────────────────────────────────────────────
console.log('📋 Seeding T&D tasks...');
const weekKey = new Date().toISOString().slice(0, 10).replace(/-/g, '').slice(0, 6) + '01';
const tdTasksData = [
  { name: 'Q3 Scorecard Review — EMEA Region', assignee: 'Marcus Webb', status: 'completed', priority: 'high', areaOfFocus: 'Analytics', hoursSpent: 4.5, estimatedHours: 4.0 },
  { name: 'SOP Update — Digital Forensics Procedures', assignee: 'Elena Vasquez', status: 'in_progress', priority: 'medium', areaOfFocus: 'Documentation', hoursSpent: 2.0, estimatedHours: 6.0 },
  { name: 'New Analyst Onboarding — APAC Cohort', assignee: 'Sarah Chen', status: 'in_progress', priority: 'high', areaOfFocus: 'Training', hoursSpent: 8.0, estimatedHours: 12.0 },
  { name: 'RAZOR Monitor Configuration — New Keywords', assignee: 'James Okafor', status: 'completed', priority: 'medium', areaOfFocus: 'RAZOR', hoursSpent: 1.5, estimatedHours: 2.0 },
  { name: 'Case Management Workflow Review', assignee: 'Tom Brennan', status: 'completed', priority: 'high', areaOfFocus: 'Process Improvement', hoursSpent: 3.0, estimatedHours: 3.0 },
  { name: 'Weekly Recap Report — EMEA', assignee: 'Marcus Webb', status: 'completed', priority: 'medium', areaOfFocus: 'Reporting', hoursSpent: 1.5, estimatedHours: 1.5 },
  { name: 'Threat Intelligence Briefing Prep', assignee: 'Priya Nair', status: 'in_progress', priority: 'high', areaOfFocus: 'RAZOR', hoursSpent: 3.5, estimatedHours: 5.0 },
  { name: 'Vendor Risk Assessment — Q3 Batch', assignee: 'Elena Vasquez', status: 'not_started', priority: 'medium', areaOfFocus: 'Risk', hoursSpent: 0, estimatedHours: 8.0 },
  { name: 'Monitoring Search Library Audit', assignee: 'James Okafor', status: 'in_progress', priority: 'low', areaOfFocus: 'Monitoring', hoursSpent: 1.0, estimatedHours: 3.0 },
  { name: 'Quarterly Metrics Presentation — Leadership', assignee: 'Tom Brennan', status: 'not_started', priority: 'critical', areaOfFocus: 'Analytics', hoursSpent: 0, estimatedHours: 6.0 },
  { name: 'Case Template Standardisation', assignee: 'Priya Nair', status: 'completed', priority: 'medium', areaOfFocus: 'Process Improvement', hoursSpent: 2.5, estimatedHours: 3.0 },
  { name: 'APAC Region Risk Register Update', assignee: 'Sarah Chen', status: 'in_progress', priority: 'high', areaOfFocus: 'Risk', hoursSpent: 4.0, estimatedHours: 5.0 },
];
for (const t of tdTasksData) {
  const due = daysFromNow(7);
  const completed = t.status === 'completed' ? daysAgo(2) : null;
  await conn.query(
    `INSERT INTO td_tasks (name, assignee, status, priority, areaOfFocus, dueDate, completedDate, hoursSpent, estimatedHours, weekKey, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [t.name, t.assignee, t.status, t.priority, t.areaOfFocus, due, completed, t.hoursSpent, t.estimatedHours, weekKey, daysAgo(7), daysAgo(1)]
  );
}
console.log('  ✅ 12 T&D tasks');

// ─── T&D HOURS ────────────────────────────────────────────────────────────────
console.log('⏱  Seeding T&D hours...');
const hoursData = [
  { coordinator: 'Sarah Chen', weekOf: '2025-W38', monday: 8.5, tuesday: 7.0, wednesday: 9.0, thursday: 8.0, friday: 6.5 },
  { coordinator: 'Marcus Webb', weekOf: '2025-W38', monday: 7.0, tuesday: 8.5, wednesday: 7.5, thursday: 9.0, friday: 7.0 },
  { coordinator: 'Priya Nair', weekOf: '2025-W38', monday: 8.0, tuesday: 8.0, wednesday: 8.5, thursday: 7.5, friday: 8.0 },
  { coordinator: 'James Okafor', weekOf: '2025-W38', monday: 9.0, tuesday: 7.5, wednesday: 8.0, thursday: 8.5, friday: 7.0 },
  { coordinator: 'Elena Vasquez', weekOf: '2025-W38', monday: 7.5, tuesday: 8.0, wednesday: 9.0, thursday: 8.0, friday: 7.5 },
  { coordinator: 'Tom Brennan', weekOf: '2025-W38', monday: 8.0, tuesday: 8.0, wednesday: 8.0, thursday: 8.0, friday: 8.0 },
];
for (const h of hoursData) {
  const total = h.monday + h.tuesday + h.wednesday + h.thursday + h.friday;
  await conn.query(
    `INSERT INTO td_hours (coordinator, weekOf, monday, tuesday, wednesday, thursday, friday, total, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE total=total`,
    [h.coordinator, h.weekOf, h.monday, h.tuesday, h.wednesday, h.thursday, h.friday, total, daysAgo(2), daysAgo(1)]
  ).catch(() => {});
}
console.log('  ✅ Hours logged for 6 coordinators');

// ─── SOPS ─────────────────────────────────────────────────────────────────────
console.log('📚 Seeding SOPs...');
const sopsData = [
  {
    title: 'Digital Forensics Investigation Procedure',
    category: 'Investigations',
    tags: 'forensics,digital,evidence,chain-of-custody',
    version: 'v3.2',
    owner: 'Marcus Webb',
    content: `# Digital Forensics Investigation Procedure\n\n## Purpose\nThis procedure outlines the standard methodology for conducting digital forensics investigations, ensuring evidence integrity and legal admissibility.\n\n## Scope\nApplies to all digital forensics investigations including device seizure, data acquisition, analysis, and reporting.\n\n## Procedure\n\n### 1. Evidence Identification\n- Identify all relevant digital devices (laptops, phones, USB drives, cloud accounts)\n- Document device serial numbers, make, model, and current state\n- Photograph devices in situ before any handling\n- Establish chain of custody documentation\n\n### 2. Evidence Preservation\n- Use write-blockers for all physical media\n- Create forensic images using FTK Imager or dd\n- Verify hash values (MD5 + SHA256) before and after imaging\n- Store originals in secure evidence locker\n\n### 3. Analysis\n- Work only on forensic copies, never originals\n- Document all analysis steps in case notes\n- Use approved tools: FTK, Cellebrite, Magnet AXIOM\n- Maintain detailed timeline of findings\n\n### 4. Reporting\n- Complete IR Report template within 5 business days\n- Include executive summary, methodology, findings, and recommendations\n- Peer review required before finalisation\n- Export to Google Docs via Reports Dashboard\n\n## Key Contacts\n- Digital Forensics Lead: Marcus Webb\n- Legal Liaison: Contact via case management system\n- IT Security: security@example.com`
  },
  {
    title: 'Case Management Intake & Triage Procedure',
    category: 'Case Management',
    tags: 'case,intake,triage,assignment,priority',
    version: 'v2.5',
    owner: 'Tom Brennan',
    content: `# Case Management Intake & Triage Procedure\n\n## Purpose\nDefines the standard process for receiving, triaging, and assigning new investigation cases to ensure timely and appropriate response.\n\n## Triage Criteria\n\n### Priority Classification\n| Priority | Criteria | Response Time |\n|---|---|---|\n| High | Executive involvement, legal exposure, active threat | 2 hours |\n| Regular | Standard workplace matters, policy violations | 24 hours |\n\n### Region Assignment\n- **EMEA**: Europe, Middle East, Africa offices\n- **APAC**: Asia Pacific offices\n- **MPK**: Menlo Park and US headquarters\n\n## Intake Steps\n1. Receive referral via case management system or email\n2. Assign unique case reference (CASE-YYYY-XXXX format)\n3. Select appropriate case template\n4. Assign lead analyst based on region and workload\n5. Set due date (High: 30 days, Regular: 45 days)\n6. Notify assigned analyst via system notification\n7. Log initial case notes with referral details\n\n## Escalation Triggers\n- Any case involving VP-level or above\n- Cases with potential criminal liability\n- Cross-border investigations\n- Media risk identified\n\n## Quality Control\n- SOM review required for all High priority cases\n- Weekly case review meeting every Monday 09:00 EMEA`
  },
  {
    title: 'RAZOR Intelligence Platform — Analyst Guide',
    category: 'RAZOR',
    tags: 'razor,intelligence,osint,monitoring,escalation',
    version: 'v1.8',
    owner: 'James Okafor',
    content: `# RAZOR Intelligence Platform — Analyst Guide\n\n## Overview\nRAZOR is the team's open source intelligence (OSINT) monitoring and analysis platform. It aggregates signals from social media, news, dark web, and proprietary feeds into a unified dashboard.\n\n## Daily Workflow\n\n### Morning Brief (08:00 local)\n1. Review overnight intelligence feed\n2. Triage new entries by severity\n3. Escalate Critical/High items immediately\n4. Update Shift Brief with key developments\n5. Check watchlist for new hits\n\n### Entry Classification\n| Severity | Definition | Action |\n|---|---|---|\n| Critical | Immediate threat to personnel or operations | Escalate within 15 min |\n| High | Significant risk requiring same-day response | Escalate within 2 hours |\n| Medium | Developing situation requiring monitoring | Log and monitor |\n| Low | Background intelligence, no immediate action | Log for awareness |\n\n## Monitor Configuration\n- Monitors run every 5 minutes by default\n- Keyword sets reviewed monthly by region leads\n- New monitors require SOM approval\n\n## Escalation Process\n1. Mark entry as Escalated in RAZOR\n2. Create corresponding Escalation record\n3. Notify on-call SOM via Teams\n4. Update every 2 hours until resolved\n\n## Shift Brief\n- Updated at start and end of each shift\n- Covers: Active escalations, key intelligence, personnel advisories\n- Distributed to SOM and leadership via automated email`
  },
  {
    title: 'Online Risk Profile (ORP) — Completion Guide',
    category: 'Reports',
    tags: 'orp,online,risk,profile,report,social-media',
    version: 'v2.1',
    owner: 'Priya Nair',
    content: `# Online Risk Profile (ORP) — Completion Guide\n\n## Purpose\nThe Online Risk Profile documents an individual's digital footprint and associated risk indicators. Used for executive protection, pre-employment screening, and investigation support.\n\n## When to Complete an ORP\n- Executive travel to high-risk locations\n- Pre-hire screening for sensitive roles\n- Active investigation subject profiling\n- Threat assessment support\n\n## Required Sections\n\n### 1. Subject Identification\n- Full legal name and known aliases\n- Date of birth (if available)\n- Known email addresses and phone numbers\n- Professional history summary\n\n### 2. Social Media Presence\n- LinkedIn, Twitter/X, Facebook, Instagram profiles\n- Content analysis: professional, personal, concerning\n- Network analysis: key connections, affiliations\n- Historical post review (flag concerning content)\n\n### 3. Media & Public Records\n- News mentions (positive, neutral, negative)\n- Court records and legal proceedings\n- Company directorships and business affiliations\n- Published articles or public statements\n\n### 4. Risk Assessment\n- Overall risk rating: Low / Medium / High / Critical\n- Key risk indicators identified\n- Recommended actions\n\n## Export\n- Complete all sections before exporting\n- Use Reports Dashboard → ORP → Export to Google Docs\n- Share link with requestor via case management system\n- Retain copy in case file`
  },
  {
    title: 'Scorecard Metrics — Definitions & Calculation Guide',
    category: 'Analytics',
    tags: 'scorecard,metrics,kpi,targets,analytics',
    version: 'v1.4',
    owner: 'Elena Vasquez',
    content: `# Scorecard Metrics — Definitions & Calculation Guide\n\n## Overview\nThe Scorecard Dashboard tracks operational KPIs across EMEA, APAC, and MPK regions. This guide defines each metric and explains how values are calculated.\n\n## Core Metrics\n\n### Case Completion Rate\n**Definition**: Percentage of cases completed within their due date\n**Formula**: (Cases completed on time / Total cases completed) × 100\n**Target**: ≥ 90%\n\n### Average Case Duration\n**Definition**: Mean number of days from case creation to completion\n**Formula**: Sum of (completedDate - createdDate) / Count of completed cases\n**Target**: ≤ 21 days (High priority), ≤ 35 days (Regular)\n\n### SLA Compliance\n**Definition**: Percentage of cases where first analyst action occurred within SLA window\n**Formula**: (Cases with first action within SLA / Total cases) × 100\n**Target**: ≥ 95%\n\n### RAZOR Response Time\n**Definition**: Mean time from intelligence entry creation to analyst acknowledgment\n**Formula**: Average of (firstActionTimestamp - createdAt) for all entries\n**Target**: Critical ≤ 15 min, High ≤ 2 hours\n\n### Report Quality Score\n**Definition**: Percentage of reports passing peer review on first submission\n**Formula**: (Reports approved first attempt / Total reports submitted) × 100\n**Target**: ≥ 85%\n\n## Reporting Cadence\n- Weekly: SOM review every Monday\n- Monthly: Regional leads review with leadership\n- Quarterly: Full scorecard presentation to senior leadership\n\n## Target Updates\n- Targets reviewed quarterly\n- Changes require SOM approval and 2-week notice before implementation`
  },
  {
    title: 'Monitoring Searches — Source Library & Usage Guide',
    category: 'Monitoring',
    tags: 'monitoring,osint,search,sources,investigation',
    version: 'v3.0',
    owner: 'James Okafor',
    content: `# Monitoring Searches — Source Library & Usage Guide\n\n## Overview\nThe Monitoring Searches tool provides one-click access to 25+ pre-configured OSINT search templates. This guide explains each source category and appropriate use cases.\n\n## Source Categories\n\n### General Web\n- **Google** — Primary web search, use for general background\n- **Bing** — Alternative index, often surfaces different results\n- **DuckDuckGo** — Privacy-focused, useful for unfiltered results\n\n### Professional Networks\n- **LinkedIn** — Employment history, connections, company affiliations\n- **Companies House** — UK company directorships and filings\n- **SEC EDGAR** — US public company filings\n\n### Social Media\n- **Twitter/X** — Real-time posts, historical content\n- **Facebook** — Personal profiles, groups, events\n- **Instagram** — Photo/video content, location data\n- **TikTok** — Video content, younger demographic focus\n\n### Dark Web & Specialist\n- **Tor Browser** — Dark web access (use only on approved devices)\n- **Shodan** — Internet-connected device search\n- **HaveIBeenPwned** — Credential breach checking\n\n### News & Media\n- **Google News** — Aggregated news search\n- **LexisNexis** — Premium news archive (requires credentials)\n- **Local news portals** — Region-specific sources\n\n## Browser Options\nSearches can be launched in: Chrome, Firefox, Edge, Brave, Opera, Tor Browser\n\n## Usage Guidelines\n- Always document searches in case notes\n- Screenshot relevant findings immediately\n- Do not interact with subjects' profiles during investigation\n- Dark web searches require SOM pre-approval`
  },
  {
    title: 'Investigation Report (IR) — Writing Standards',
    category: 'Reports',
    tags: 'investigation,report,writing,standards,ir',
    version: 'v2.3',
    owner: 'Tom Brennan',
    content: `# Investigation Report (IR) — Writing Standards\n\n## Purpose\nEstablishes consistent standards for investigation report writing across all regions and case types.\n\n## Report Structure\n\n### 1. Executive Summary (Required)\n- 3-5 sentences maximum\n- State: what was investigated, key finding, recommended action\n- Written for non-technical leadership audience\n- Avoid jargon and acronyms\n\n### 2. Basis of Investigation\n- How the matter was referred (HR, Legal, anonymous tip, etc.)\n- Date referral received\n- Scope of investigation as defined at outset\n\n### 3. Summary of Investigation\n- Chronological account of investigative steps taken\n- Sources consulted (interviews, digital evidence, documents)\n- Methodology used\n\n### 4. Findings\n- Factual findings only — no opinions or speculation\n- Each finding supported by evidence reference\n- Use numbered list format\n- Distinguish between substantiated, unsubstantiated, and inconclusive\n\n### 5. Timeline\n- Key events in chronological order\n- Include dates, times, and actors\n\n### 6. Recommendations\n- Specific, actionable recommendations\n- Assign ownership where possible\n- Distinguish between immediate and longer-term actions\n\n## Quality Standards\n- Peer review by another analyst before submission\n- SOM sign-off required for High priority cases\n- Plain English — reading age 12 target\n- No personal opinions or emotive language\n- All claims supported by evidence`
  },
  {
    title: 'Team Schedule & PTO Management Guide',
    category: 'Operations',
    tags: 'schedule,pto,leave,rota,capacity',
    version: 'v1.6',
    owner: 'Tom Brennan',
    content: `# Team Schedule & PTO Management Guide\n\n## Overview\nThe Team Schedule dashboard manages shift assignments, PTO requests, and regional capacity planning across EMEA, APAC, and MPK.\n\n## PTO Request Process\n1. Submit request via Schedule Dashboard → PTO tab\n2. Minimum 5 business days notice for planned leave\n3. SOM reviews and approves/declines within 2 business days\n4. Approved PTO automatically blocks capacity in scheduling\n5. Requestor notified via in-app notification and email\n\n## Coverage Requirements\n- Minimum 2 analysts per region at all times\n- At least 1 senior analyst (SOM/SME) available per shift\n- Public holidays: refer to regional holiday calendar in system\n\n## Regional Holiday Calendars\n- **EMEA**: UK, Ireland, Germany, France, Netherlands public holidays\n- **APAC**: Singapore, Australia, Japan, India public holidays\n- **MPK**: US Federal holidays + California state holidays\n\n## Capacity Planning\n- Weekly capacity reviewed every Friday by SOM\n- Cases assigned based on available hours and SME expertise\n- Surge capacity: escalate to SOM for contractor support\n\n## Shift Patterns\n- EMEA: 07:00–16:00 GMT\n- APAC: 08:00–17:00 SGT\n- MPK: 09:00–18:00 PST\n- 24/7 on-call rotation: see on-call schedule in Teams`
  },
];
for (const s of sopsData) {
  await conn.query(
    `INSERT INTO sops (title, category, content, tags, version, owner, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?)`,
    [s.title, s.category, s.content, s.tags, s.version, s.owner, daysAgo(90), daysAgo(7)]
  );
}
console.log('  ✅ 8 SOPs');

// ─── IR REPORTS ───────────────────────────────────────────────────────────────
console.log('📄 Seeding IR reports...');
const irData = [
  {
    reportRef: 'IR-2025-0089',
    subjectName: 'Alex Morrison',
    titleCompany: 'Senior Engineer, Technology Division',
    caseRef: 'CASE-2025-0142',
    reportDate: '2025-09-15',
    workflowStatus: 'ready',
    analyst: 'Marcus Webb',
    execSummary: 'Investigation into allegations of workplace misconduct by a senior engineer was substantiated. Subject made inappropriate comments to three colleagues over a period of six weeks. Immediate disciplinary action recommended.',
    summaryOfInvestigation: 'Conducted interviews with complainant, two corroborating witnesses, and subject. Reviewed email correspondence and Slack message history. Digital evidence corroborated witness accounts.',
    findings: '1. Subject made inappropriate comments on three confirmed occasions (July 12, July 28, August 9). 2. Two additional witnesses corroborated pattern of behaviour. 3. Subject acknowledged making comments but disputed intent. 4. No prior disciplinary record found.',
    recommendations: '1. Formal written warning to be issued by HR. 2. Mandatory respectful workplace training within 30 days. 3. 6-month monitoring period with monthly check-ins. 4. Consider team reassignment to reduce proximity to complainant.',
    basisOfInvestigation: 'Referral received from HR Business Partner on September 1, 2025, following formal complaint submitted by a team member regarding inappropriate conduct by a senior colleague.',
    timeSpentSeconds: 32400,
    doneExec: 1, doneSubject: 1, doneAddress: 0, doneSocial: 1, doneMedia: 0, doneFamily: 0, doneCyber: 0,
  },
  {
    reportRef: 'IR-2025-0090',
    subjectName: 'Finance Team — Expense Audit',
    titleCompany: 'Sales Division',
    caseRef: 'CASE-2025-0157',
    reportDate: '2025-09-20',
    workflowStatus: 'sme_review',
    analyst: 'James Okafor',
    execSummary: 'Review of expense submissions from Sales Division identified irregular patterns consistent with expense fraud. Three individuals identified with anomalous submissions totalling approximately $14,200 over 8 months.',
    summaryOfInvestigation: 'Analysed 18 months of expense data using anomaly detection methodology. Cross-referenced receipts against vendor records and travel logs. Interviewed Finance team and relevant managers.',
    findings: '1. Three employees submitted duplicate receipts on 7 occasions combined. 2. One employee submitted personal expenses totalling $4,800 as business expenses. 3. Approval controls bypassed on 4 occasions due to manager absence.',
    recommendations: '1. Refer three individuals to HR for disciplinary review. 2. Implement automated duplicate receipt detection in expense system. 3. Review approval delegation policy. 4. Mandatory expense policy training for Sales Division.',
    basisOfInvestigation: 'Referral received from Finance Director on September 10, 2025, following routine audit flagging anomalous expense submission patterns in the Sales Division.',
    timeSpentSeconds: 18000,
    doneExec: 1, doneSubject: 1, doneAddress: 0, doneSocial: 0, doneMedia: 0, doneFamily: 0, doneCyber: 0,
  },
  {
    reportRef: 'IR-2025-0091',
    subjectName: 'Jordan Kim',
    titleCompany: 'Data Centre Operations Manager',
    caseRef: 'CASE-2025-0150',
    reportDate: '2025-09-22',
    workflowStatus: 'analyst_draft',
    analyst: 'Priya Nair',
    execSummary: 'Investigation into physical security breach at primary data centre is ongoing. Unauthorised access to restricted server room detected via access control logs. Investigation in progress.',
    summaryOfInvestigation: 'Reviewing CCTV footage, access control logs, and badge reader data. Interviewing data centre staff and security personnel. Digital forensics review of server access logs requested.',
    findings: '1. Unauthorised badge swipe detected at Server Room B at 02:34 on September 18. 2. CCTV footage shows individual in data centre uniform. 3. Badge used belongs to terminated employee — deactivation failure identified. 4. No evidence of data access or equipment tampering at this stage.',
    recommendations: 'Preliminary: 1. Immediate audit of all terminated employee access credentials. 2. Review badge deactivation process with IT Security. 3. Enhanced CCTV coverage for server room entrances.',
    basisOfInvestigation: 'Referral received from Physical Security team on September 18, 2025, following access control system alert detecting badge swipe from a terminated employee credential at a restricted server room.',
    timeSpentSeconds: 9000,
    doneExec: 1, doneSubject: 1, doneAddress: 0, doneSocial: 0, doneMedia: 0, doneFamily: 0, doneCyber: 1,
  },
];
for (const r of irData) {
  await conn.query(
    `INSERT IGNORE INTO ir_reports (reportRef, subjectName, titleCompany, caseRef, reportDate, workflowStatus, analyst, execSummary, basisOfInvestigation, summaryOfInvestigation, findings, evidence, timeSpentSeconds, doneExec, doneSubject, doneAddress, doneSocial, doneMedia, doneFamily, doneCyber, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [r.reportRef, r.subjectName, r.titleCompany, r.caseRef, r.reportDate, r.workflowStatus, r.analyst, r.execSummary, r.basisOfInvestigation, r.summaryOfInvestigation, r.findings, r.recommendations, r.timeSpentSeconds, r.doneExec, r.doneSubject, r.doneAddress, r.doneSocial, r.doneMedia, r.doneFamily, r.doneCyber, daysAgo(14), daysAgo(2)]
  );
}
console.log('  ✅ 3 IR reports');

// ─── IN-APP NOTIFICATIONS ─────────────────────────────────────────────────────
console.log('🔔 Seeding notifications...');
const notifs = [
  { type: 'sla_alert', title: 'SLA Warning — CASE-2025-0144', message: 'Case CASE-2025-0144 (Vendor Fraud Investigation) is due in 3 days and is still In Progress. Assigned to Sarah Chen.', severity: 'warning', link: '/cms' },
  { type: 'case_update', title: 'New High Priority Case Assigned', message: 'CASE-2025-0156 (Account Takeover — Executive Email) has been assigned to you. Priority: High. Due in 14 days.', severity: 'error', link: '/cms' },
  { type: 'weekly_recap', title: 'Weekly Recap Ready — EMEA W38', message: 'AI-generated weekly recap for EMEA region (W38) is ready for review. 12 tasks completed, 4 in progress.', severity: 'success', link: '/td' },
  { type: 'export', title: 'Report Exported Successfully', message: 'IR-2025-0089 (Alex Morrison) has been exported to Google Docs by Marcus Webb.', severity: 'info', link: '/reports' },
  { type: 'sla_alert', title: 'SLA Breach — CASE-2025-0147', message: 'Case CASE-2025-0147 (IP Theft — Competitor Recruitment) has exceeded its SLA target. Immediate review required.', severity: 'error', link: '/cms' },
  { type: 'case_update', title: 'Case Moved to Review — CASE-2025-0149', message: 'CASE-2025-0149 (Social Media Policy Violation) has been moved to In Review by Sarah Chen. SME review required.', severity: 'info', link: '/cms' },
];
for (const n of notifs) {
  await conn.query(
    `INSERT INTO in_app_notifications (type, title, message, severity, \`read\`, link, createdAt) VALUES (?,?,?,?,0,?,?)`,
    [n.type, n.title, n.message, n.severity, n.link, daysAgo(Math.floor(Math.random() * 3))]
  );
}
console.log('  ✅ 6 notifications');

// ─── REPORT EXPORTS HISTORY ───────────────────────────────────────────────────
console.log('📤 Seeding report export history...');
const exports = [
  { reportType: 'ir', title: 'IR-2025-0089 — Alex Morrison', docsUrl: 'https://docs.google.com/document/d/demo1', exportedBy: 'Marcus Webb', exportedByEmail: 'marcus.webb@example.com' },
  { reportType: 'ir', title: 'IR-2025-0088 — Background Check Discrepancy', docsUrl: 'https://docs.google.com/document/d/demo2', exportedBy: 'Marcus Webb', exportedByEmail: 'marcus.webb@example.com' },
  { reportType: 'td_recap', title: 'T&D Weekly Recap — EMEA W38', docsUrl: 'https://docs.google.com/document/d/demo3', exportedBy: 'Tom Brennan', exportedByEmail: 'tom.brennan@example.com' },
  { reportType: 'orp', title: 'ORP — Executive Travel Assessment', docsUrl: 'https://docs.google.com/document/d/demo4', exportedBy: 'Priya Nair', exportedByEmail: 'priya.nair@example.com' },
];
for (const e of exports) {
  await conn.query(
    `INSERT INTO report_exports (reportType, title, docsUrl, exportedBy, exportedByEmail, fileCount, createdAt) VALUES (?,?,?,?,?,1,?)`,
    [e.reportType, e.title, e.docsUrl, e.exportedBy, e.exportedByEmail, daysAgo(Math.floor(Math.random() * 14))]
  );
}
console.log('  ✅ 4 report exports');

await conn.end();
console.log('\n✅ All demo data seeded successfully!');
