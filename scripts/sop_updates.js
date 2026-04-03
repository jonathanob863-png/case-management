// SOP update script — run with: node scripts/sop_updates.js
const mysql = require('mysql2/promise');

const ISO_AUDIT_SOP = `# ISO Audit Tracker — Standard Operating Procedure
**Version:** 2.0  
**Owner:** Security Operations / Compliance  
**Last Reviewed:** Q2 2026  
**Classification:** Internal Use Only

---

## 1. Purpose
This SOP governs the use of the ISO Audit Tracker for managing ISO 27001 and ISO 27009 audit programmes, tracking DORA compliance obligations, and monitoring GDPR control status. It ensures that all compliance activities are documented, tracked, and evidenced for internal and external audit purposes.

---

## 2. Scope
Applicable to all compliance officers, security managers, and auditors responsible for maintaining ISO 27001/27009 certification and demonstrating DORA and GDPR compliance.

---

## 3. Roles & Access Levels

| Role | Permissions |
|------|-------------|
| Admin / Manager | Full access — create, edit, delete audits, findings, and corrective actions; upload evidence; scan overdue actions |
| Analyst | Read access — view audits, findings, and corrective actions; upload evidence files |
| User | Read-only — view dashboards and compliance summaries |

> **Note:** Destructive actions (Delete Audit, Delete Finding) are restricted to Admin and Manager roles only. The "Scan Overdue" and "New Corrective Action" buttons are also Admin/Manager-only.

---

## 4. ISO 27001 & ISO 27009 Audit Management

### 4.1 Audit Planning
1. Navigate to **ISO Audit Tracker → Audits**.
2. Click **New Audit** to schedule an audit.
3. Complete:
   - **Audit Name:** Descriptive title (e.g., "ISO 27001 Internal Audit Q2 2026")
   - **Standard:** ISO 27001 or ISO 27009
   - **Audit Type:** Internal / External / Surveillance / Certification
   - **Scheduled Date:** Target completion date
   - **Lead Auditor:** Assigned auditor
4. Add audit scope and objectives in the notes field.

### 4.2 Control Assessment
1. Navigate to the audit and click **Add Finding**.
2. For each control assessed:
   - Select the **Control Domain** (e.g., A.5 Organisational Controls)
   - Select the **Control Reference** (e.g., A.5.1 Policies for information security)
   - Assign a **Status**: Compliant / Partial / Non-Compliant / Not Applicable
   - Record the **Evidence** reference in the text field
   - Add **Finding Notes** describing the current state
   - Assign a **Risk Rating**: Critical / High / Medium / Low
3. **Uploading Evidence Files:** Click the **Upload** button on any finding row to attach a supporting file (PDF, Word, image, CSV — max 16 MB). The file is stored securely in cloud storage and a link appears beneath the finding.
4. For non-compliant or partial findings, create a **Corrective Action** (see Section 5).

### 4.3 Audit Completion
1. Once all controls are assessed, change the audit status to **Complete**.
2. Enter the **Compliance Score** (0–100%) to record the overall audit result.
3. Generate the **Audit Summary Report** using the export function.
4. Distribute to management and the certification body as required.
5. Schedule the follow-up audit for any open corrective actions.

---

## 5. Corrective Action Management

### 5.1 Creating a Corrective Action
1. Navigate to **ISO Audit Tracker → Corrective Actions**.
2. Click **New Corrective Action** (Admin/Manager only).
3. Complete:
   - **Description:** Clear statement of what needs to be corrected
   - **Root Cause:** Why the non-conformance occurred
   - **Action Owner:** Responsible person
   - **Target Date:** Realistic completion date
   - **Priority:** Critical / High / Medium / Low
4. The corrective action will appear in the **Corrective Actions** tab.

### 5.2 Corrective Action Review
- Review all open corrective actions weekly.
- Update the status as work progresses: Open → In Progress → Pending Verification → Closed.
- **Uploading Closure Evidence:** Click the **Evidence** button on any corrective action row to attach a closure document (PDF, Word, image, CSV — max 16 MB). Evidence must be attached before marking an action as Closed.
- Overdue corrective actions must be escalated to the supervisor.
- Use **Scan Overdue** (Admin/Manager only) to automatically identify and flag actions that have passed their target date.

### 5.3 Overdue Actions
- The system automatically highlights overdue actions in red.
- Overdue actions trigger a notification to the platform owner.
- Escalate all Critical overdue actions within 24 hours.

---

## 6. DORA Compliance Tracking

### 6.1 DORA Overview
The Digital Operational Resilience Act (DORA) applies to financial entities and their ICT third-party service providers. Key requirements tracked in this dashboard:

| DORA Article | Requirement | Review Frequency |
|-------------|-------------|-----------------|
| Article 5-10 | ICT Risk Management Framework | Quarterly |
| Article 11 | ICT Business Continuity Management | Quarterly |
| Article 17 | ICT-related Incident Management | Monthly |
| Article 19 | Major ICT Incident Reporting | As required |
| Article 24-27 | Digital Operational Resilience Testing | Annually |
| Article 28-44 | ICT Third-Party Risk Management | Quarterly |

### 6.2 DORA Control Assessment
1. Navigate to **ISO Audit Tracker → DORA**.
2. For each DORA article, record:
   - **Compliance Status:** Compliant / Partial / Non-Compliant / In Progress
   - **Evidence:** Reference to supporting documentation
   - **Last Reviewed:** Date of last assessment
   - **Next Review:** Scheduled next review date
   - **Owner:** Responsible team or individual
3. Non-compliant DORA controls must have a corrective action created immediately.

### 6.3 DORA Incident Reporting
- Major ICT incidents must be reported to the competent authority within the DORA-prescribed timeframes.
- Initial notification: within 4 hours of classification as major incident.
- Intermediate report: within 72 hours.
- Final report: within 1 month.
- Use the **Reports Dashboard → Incident Report** to generate the formal notification.

---

## 7. GDPR Control Tracking

### 7.1 GDPR Controls Overview
The GDPR tracker monitors compliance with key data protection obligations:

| GDPR Article | Requirement | Review Frequency |
|-------------|-------------|-----------------|
| Article 5 | Data Processing Principles | Quarterly |
| Article 6 | Lawful Basis for Processing | Quarterly |
| Article 12-23 | Data Subject Rights | Monthly |
| Article 25 | Data Protection by Design | Quarterly |
| Article 30 | Records of Processing Activities | Quarterly |
| Article 32 | Security of Processing | Quarterly |
| Article 33-34 | Breach Notification | As required |
| Article 35 | Data Protection Impact Assessment | As required |

### 7.2 GDPR Breach Notification
- Data breaches must be assessed within 72 hours of discovery.
- If the breach is likely to result in risk to individuals, notify the supervisory authority within 72 hours.
- If the breach is likely to result in high risk to individuals, notify affected data subjects without undue delay.
- Document all breach assessments, even where notification is not required.
- Use the **GDPR Breach Register** dashboard for formal breach documentation and 72-hour countdown tracking.

---

## 8. Dashboard Metrics & KPIs

| Metric | Target | Review |
|--------|--------|--------|
| ISO 27001 Compliance Rate | ≥ 95% | Monthly |
| ISO 27009 Compliance Rate | ≥ 95% | Monthly |
| DORA Compliance Rate | 100% | Monthly |
| GDPR Compliance Rate | 100% | Monthly |
| Open Corrective Actions (Critical) | 0 | Weekly |
| Open Corrective Actions (High) | < 5 | Weekly |
| Average Corrective Action Closure Time | < 30 days | Monthly |

> **Hub KPI:** The ISO Compliance % shown on the main Hub dashboard reflects the average compliance score across all completed audits that have a recorded score. A score of 0% or N/A indicates no completed audits with scores have been recorded yet.

---

## 9. Audit Evidence Standards
- All evidence must be dated and reference the specific control it supports.
- Evidence files must be uploaded via the **Upload** button on each finding or corrective action row — do not link to external locations.
- Evidence must be retained for a minimum of 3 years after the audit.
- Evidence of DORA compliance must be retained for 5 years.

---

## 10. Related Documents
- ISO 27001:2022 Standard
- ISO 27009:2019 Standard
- DORA Regulation (EU) 2022/2554
- GDPR (EU) 2016/679
- GDPR Breach Register SOP
- Information Security Policy
- Business Continuity Plan
- Data Protection Impact Assessment Template
- Records of Processing Activities Register

---

*For queries about this SOP, contact the Compliance team.*`;

const EXEC_SUMMARY_SOP = `# Executive Summary Dashboard — Standard Operating Procedure
**Version:** 1.0  
**Owner:** Security Operations  
**Last Reviewed:** Q2 2026  
**Classification:** Internal — Managers / Admins / Executives

---

## 1. Purpose
The Executive Summary Dashboard provides a single-page operational overview of the platform's key performance indicators, designed for senior management and executive stakeholders. It aggregates live data from all core dashboards into a concise, printable view.

---

## 2. Scope
Applicable to Managers, SOMs, and Admins. The dashboard is also accessible to unauthenticated users in a limited read-only mode for demo and stakeholder sharing purposes.

---

## 3. Dashboard Sections

### 3.1 KPI Grid
The top section displays four primary KPIs:
- **Open Cases** — total active cases in the Case Management System
- **RAZOR Alerts (7d)** — high/critical intelligence alerts in the last 7 days
- **ISO Compliance %** — average compliance score across completed ISO audits
- **Overdue Actions** — corrective actions past their target date

### 3.2 Trend Charts
Two trend charts display:
- **Case Volume (30d)** — daily case creation trend over the last 30 days
- **Case Status Distribution** — donut chart showing open/in-progress/closed split

### 3.3 Operational Scorecard Table
A detailed table showing current status and trend for:
- Open Cases
- SLA Compliance (30-day)
- ISO / Quality Score
- RAZOR Alerts (7d)
- SOP Compliance
- Analyst Coverage
- High-Risk Countries

### 3.4 Refresh & Navigation
- Click the **Refresh** button to reload all live metrics.
- Use the **Back** button to return to the previous page.

---

## 4. Sharing with Stakeholders
- The Executive Summary page is accessible without login for demo purposes.
- For internal sharing, direct stakeholders to the authenticated URL.
- For external sharing, use the Stakeholder Portal instead to control access.

---

## 5. Data Sources
All metrics are pulled live from the platform database. There is no manual data entry on this page — all figures reflect the current state of the system.

---

*For queries about this dashboard, contact the Security Operations team.*`;

const GDPR_BREACH_SOP = `# GDPR Breach Register — Standard Operating Procedure
**Version:** 1.0  
**Owner:** Data Protection Officer / Compliance  
**Last Reviewed:** Q2 2026  
**Classification:** Internal — Compliance / DPO / Managers

---

## 1. Purpose
This SOP governs the use of the GDPR Breach Register for documenting, tracking, and managing personal data breaches in accordance with GDPR Articles 33 and 34. It ensures that all breaches are assessed, reported within statutory timeframes, and properly evidenced.

---

## 2. Scope
Applicable to all staff involved in identifying, assessing, or reporting personal data breaches. The DPO has overall responsibility for breach management.

---

## 3. Breach Severity Levels

| Severity | Description | Notification Required |
|----------|-------------|----------------------|
| Critical | High risk to individuals — likely significant harm | Supervisory authority + data subjects |
| High | Risk to individuals — possible harm | Supervisory authority within 72 hours |
| Medium | Limited risk — unlikely to result in harm | Document only; notify authority if uncertain |
| Low | No risk to individuals | Document only |

---

## 4. Reporting a Breach

### 4.1 Initial Report
1. Navigate to **GDPR Breach Register**.
2. Click **Report Breach**.
3. Complete the form:
   - **Title:** Brief description of the breach
   - **Severity:** Critical / High / Medium / Low
   - **Breach Type:** Confidentiality / Integrity / Availability
   - **Description:** Full account of what happened, when, and what data was affected
   - **Affected Individuals:** Estimated number of people affected
   - **Data Categories:** Types of personal data involved
4. Submit the report — the 72-hour countdown timer starts automatically.

### 4.2 72-Hour Countdown
- The system displays a live countdown from the time of breach discovery.
- If the countdown reaches zero without a supervisory authority notification being recorded, the breach is flagged as **Overdue**.
- Critical and High severity breaches must have a notification decision recorded before the timer expires.

---

## 5. Breach Assessment & Notification

### 5.1 Assessment Steps
1. Open the breach record.
2. Update the **Status** as the assessment progresses: Reported → Under Assessment → Notified → Closed.
3. Record the **Root Cause** and **Containment Actions** taken.
4. Determine whether supervisory authority notification is required (see Section 3).

### 5.2 Supervisory Authority Notification
- If notification is required, submit via the relevant national supervisory authority portal.
- Record the submission reference number in the breach record.
- Update the breach status to **Notified**.

### 5.3 Data Subject Notification
- If the breach poses a high risk to individuals, notify affected data subjects without undue delay.
- Draft the notification using the **Reports Dashboard → Incident Report** function.
- Record the date and method of notification in the breach record.

---

## 6. Breach Closure
1. Once all notifications are complete and containment measures are in place, update the status to **Closed**.
2. Record the **Lessons Learned** and any process improvements implemented.
3. Retain the breach record for a minimum of 5 years.

---

## 7. Related Documents
- GDPR Compliance Dashboard SOP
- ISO Audit Tracker SOP
- Incident Response Plan
- Data Retention Policy

---

*For queries about this SOP, contact the Data Protection Officer.*`;

const GDPR_COMPLIANCE_SOP = `# GDPR Compliance Dashboard — Standard Operating Procedure
**Version:** 1.0  
**Owner:** Data Protection Officer / Compliance  
**Last Reviewed:** Q2 2026  
**Classification:** Internal — Compliance / DPO / Managers

---

## 1. Purpose
This SOP governs the use of the GDPR Compliance Dashboard for managing Records of Processing Activities (RoPA), Data Subject Access Requests (DSARs), and ongoing GDPR compliance monitoring.

---

## 2. Scope
Applicable to the DPO, compliance officers, and any staff responsible for managing data subject rights or maintaining processing records.

---

## 3. Records of Processing Activities (RoPA)

### 3.1 Creating a Processing Record
1. Navigate to **GDPR Compliance Dashboard → Processing Records**.
2. Click **New Record**.
3. Complete all required fields:
   - **Processing Activity Name**
   - **Purpose of Processing**
   - **Lawful Basis** (Article 6 basis)
   - **Data Categories** processed
   - **Data Subjects** affected
   - **Retention Period**
   - **Third-Party Recipients** (if any)
4. Save the record — it will appear in the RoPA table.

### 3.2 Maintaining the RoPA
- Review all processing records quarterly.
- Update records when processing activities change.
- Records must be available for inspection by the supervisory authority on request.

---

## 4. Data Subject Access Requests (DSARs)

### 4.1 Logging a DSAR
1. Navigate to **GDPR Compliance Dashboard → DSARs**.
2. Click **New DSAR**.
3. Record:
   - **Request Type:** Access (SAR) / Erasure / Rectification / Portability / Objection
   - **Data Subject Name**
   - **Date Received**
   - **Description** of the request
4. The system calculates the **30-day response deadline** automatically.

### 4.2 DSAR Response Workflow
- Acknowledge receipt within 5 working days.
- Complete the response within 30 calendar days of receipt.
- If an extension is required (complex/numerous requests), notify the data subject within the initial 30 days.
- Record the response date and outcome in the DSAR record.

---

## 5. Compliance Monitoring
- Review the compliance dashboard monthly.
- Ensure all DSARs are closed within the 30-day deadline.
- Escalate overdue DSARs to the DPO immediately.
- Cross-reference with the GDPR Breach Register for any breaches that may trigger DSAR obligations.

---

## 6. Related Documents
- GDPR Breach Register SOP
- ISO Audit Tracker SOP (GDPR section)
- Data Retention Policy
- Privacy Notice

---

*For queries about this SOP, contact the Data Protection Officer.*`;

const IDENTITY_GOVERNANCE_SOP = `# Identity Governance — Standard Operating Procedure
**Version:** 1.0  
**Owner:** IT Security / Compliance  
**Last Reviewed:** Q2 2026  
**Classification:** Internal — Admins / Managers

---

## 1. Purpose
This SOP governs the use of the Identity Governance module for managing roles, access assignments, and periodic access reviews. It ensures that access to the platform is granted on a least-privilege basis and reviewed regularly.

---

## 2. Scope
Applicable to Admins and Managers responsible for user access management and access certification.

---

## 3. Role Management

### 3.1 Creating a Role
1. Navigate to **Identity Governance → Roles**.
2. Click **New Role**.
3. Enter:
   - **Role Name** (e.g., "Senior Analyst", "RAZOR Viewer")
   - **Description** of the role's purpose and access level
4. Save the role.

### 3.2 Editing and Deleting Roles
- Only Admins can delete roles.
- Before deleting a role, ensure no users are currently assigned to it.

---

## 4. Access Assignments

### 4.1 Assigning a Role to a User
1. Navigate to **Identity Governance → Assignments**.
2. Click **Assign Role**.
3. Select the **User** and the **Role** to assign.
4. Add **Notes** explaining the business justification for the access.
5. Save the assignment.

### 4.2 Revoking Access
- Click the **Revoke** button next to any assignment to remove it immediately.
- Revoking access takes effect immediately — the user will lose the associated permissions on their next action.
- Record the reason for revocation in the notes field.

---

## 5. Access Reviews

### 5.1 Creating an Access Review
1. Navigate to **Identity Governance → Access Reviews**.
2. Click **New Review**.
3. Enter the **Review Name** and **Scope** (which roles/users to review).
4. Assign a **Reviewer** and set the **Due Date**.

### 5.2 Completing an Access Review
1. Click **Start** to begin the review.
2. For each user-role assignment, select **Approve** (retain access) or **Revoke** (remove access).
3. Once all decisions are recorded, click **Complete** to finalise the review.
4. Revoked assignments are removed automatically upon completion.

---

## 6. Review Frequency
| Access Level | Review Frequency |
|-------------|-----------------|
| Admin | Quarterly |
| Manager | Quarterly |
| Analyst | Semi-annually |
| User / Requester | Annually |

---

## 7. Related Documents
- Admin Console SOP
- Case Management SOP
- ISO Audit Tracker SOP

---

*For queries about this SOP, contact the IT Security team.*`;

const PII_REMOVAL_SOP = `# PII Removal & Data Exposure — Standard Operating Procedure
**Version:** 1.0  
**Owner:** Data Protection Officer / Compliance  
**Last Reviewed:** Q2 2026  
**Classification:** Internal — Compliance / Analysts

---

## 1. Purpose
This SOP governs the use of the PII Removal module for identifying personal data exposure across data brokers and platforms, and for tracking opt-out and removal requests.

---

## 2. Scope
Applicable to analysts and compliance officers conducting personal data exposure assessments on behalf of clients or internal data subjects.

---

## 3. Running a PII Analysis

### 3.1 Creating an Analysis
1. Navigate to **PII Removal**.
2. Click **New Analysis**.
3. Enter the subject's details:
   - **Full Name**
   - **Email Address** (if known)
   - **Phone Number** (if known)
   - **Location** (city/country)
4. Click **Run AI Analysis** — the system will scan known data broker patterns and generate an exposure report.

### 3.2 Reviewing Results
- The AI analysis identifies likely data exposure across known data brokers and platforms.
- Review each identified exposure and assess the risk level.
- Results are indicative — verify findings before initiating removal requests.

---

## 4. Opt-Out & Removal Tracking

### 4.1 Platform Opt-Outs Tab
1. Navigate to the **Platforms** tab.
2. Expand any platform to view its opt-out procedure.
3. Follow the platform-specific opt-out steps (direct link provided where available).
4. Record the opt-out submission date and reference.

### 4.2 Monitoring Removal Progress
- Data broker removals typically take 2–8 weeks to process.
- Re-run the analysis after 30 days to verify removal.
- If a platform does not honour the opt-out request, escalate to the DPO.

---

## 5. GDPR Considerations
- PII removal requests initiated under GDPR Article 17 (Right to Erasure) must be logged in the **GDPR Compliance Dashboard → DSARs**.
- Retain records of all removal requests for a minimum of 3 years.
- Do not share subject PII with third parties beyond what is strictly necessary for the removal process.

---

## 6. Related Documents
- GDPR Compliance Dashboard SOP
- GDPR Breach Register SOP
- Data Retention Policy

---

*For queries about this SOP, contact the Data Protection Officer.*`;

const NIST_SOC2_SOX_ITIL_SOP = `# Audit Frameworks — Standard Operating Procedure
**Version:** 1.0  
**Owner:** Security Operations / Compliance  
**Last Reviewed:** Q2 2026  
**Classification:** Internal — Compliance / Managers

---

## 1. Purpose
This SOP covers the use of the four supplementary audit framework dashboards: NIST CSF, ITIL 4, SOC 2, and SOX. Each provides a structured control assessment environment aligned to the respective framework.

---

## 2. Scope
Applicable to compliance officers, security managers, and auditors responsible for demonstrating compliance with NIST, ITIL, SOC 2, or SOX frameworks.

---

## 3. NIST Cybersecurity Framework (CSF)

### 3.1 Overview
The NIST CSF dashboard tracks implementation status across the five core functions: Identify, Protect, Detect, Respond, and Recover.

### 3.2 Assessing Controls
1. Navigate to **NIST Audit**.
2. For each control, set the **Implementation Status**: Not Started / Partial / Implemented / Not Applicable.
3. Add **Notes** describing the current state and evidence references.
4. The dashboard calculates a score per function and an overall maturity score.

### 3.3 AI Gap Analysis
- Click **AI Gap Analysis** to generate an AI-powered assessment of gaps and recommended remediation steps.
- Review the output and create corrective actions in the ISO Audit Tracker for any identified gaps.

---

## 4. ITIL 4 Service Management

### 4.1 Overview
The ITIL 4 dashboard tracks maturity across ITIL service management practices, scored on a 1–5 maturity scale.

### 4.2 Assessing Practices
1. Navigate to **ITIL Audit**.
2. For each practice, set the **Maturity Level** (1–5) and add supporting notes.
3. The dashboard calculates an overall maturity score and highlights areas below target.

---

## 5. SOC 2 Trust Services Criteria

### 5.1 Overview
The SOC 2 dashboard tracks compliance with the AICPA Trust Services Criteria across five categories: Security, Availability, Processing Integrity, Confidentiality, and Privacy.

### 5.2 Assessing Criteria
1. Navigate to **SOC 2 Audit**.
2. For each criterion, set the **Status**: Met / Partially Met / Not Met / Not Applicable.
3. Add **Evidence** references and notes.
4. The dashboard calculates a compliance percentage per category and overall.

---

## 6. SOX Internal Controls

### 6.1 Overview
The SOX dashboard tracks internal controls across Sections 302, 404, 409, 802, 906, and IT Controls.

### 6.2 Assessing Controls
1. Navigate to **SOX Audit**.
2. Filter by section using the section tabs.
3. For each control, set the **Effectiveness**: Effective / Partially Effective / Ineffective / Not Applicable.
4. Add **Notes** and evidence references.
5. Use **AI Analysis** to generate a structured assessment of control effectiveness for a selected section.

---

## 7. Cross-Framework Considerations
- Findings from NIST, ITIL, SOC 2, and SOX assessments should be linked to corrective actions in the ISO Audit Tracker where they overlap with ISO 27001 controls.
- Review all framework dashboards at least quarterly.
- Retain assessment records for a minimum of 3 years.

---

## 8. Related Documents
- ISO Audit Tracker SOP
- GDPR Compliance Dashboard SOP
- Information Security Policy

---

*For queries about this SOP, contact the Compliance team.*`;

const FINANCIAL_INVESTIGATIONS_SOP = `# Financial Investigations — Standard Operating Procedure
**Version:** 1.0  
**Owner:** Financial Intelligence Unit / Security Operations  
**Last Reviewed:** Q2 2026  
**Classification:** Internal — Analysts / Investigators

---

## 1. Purpose
This SOP governs the use of the Financial Investigations module for conducting structured financial intelligence investigations, including due diligence, PEP and sanctions screening, and AI-generated narrative reports.

---

## 2. Scope
Applicable to analysts and investigators conducting financial background checks, due diligence assessments, and financial crime investigations.

---

## 3. Creating a Financial Investigation Report

### 3.1 New Report
1. Navigate to **Financial Investigations**.
2. Click **New Report**.
3. Enter the subject details:
   - **Subject Name**
   - **Subject Type:** Individual / Corporate
   - **Nationality / Jurisdiction**
   - **Date of Birth** (for individuals)
   - **Report Type:** Due Diligence / Enhanced Due Diligence / PEP Screening / Sanctions Check
4. Save the report.

### 3.2 PEP & Sanctions Screening
1. Open the report.
2. Click **Run Screening** to perform automated PEP and sanctions checks.
3. Review the screening results — each hit is categorised by source and confidence level.
4. Record the analyst's assessment of each hit in the notes field.

### 3.3 AI Narrative Generation
1. Once screening is complete, click **Generate AI Narrative**.
2. The AI will produce a structured due diligence narrative based on the subject profile and screening results.
3. Review and edit the narrative before including it in the final report.
4. **Important:** AI output is a draft aid — the analyst remains responsible for accuracy and completeness.

### 3.4 PDF Export
- Click **Export PDF** to generate a formatted report for distribution.
- Ensure the report has been reviewed and approved by a senior analyst before export.

---

## 4. Data Quality Standards
- All subject information must be verified against primary sources before screening.
- Screening results must be reviewed within 24 hours of generation.
- Reports containing PEP or sanctions hits must be escalated to a senior analyst immediately.

---

## 5. GDPR Compliance
- Financial investigation reports contain personal data and must be handled in accordance with GDPR.
- Reports must only be created where there is a lawful basis for processing.
- Retain reports for the period specified in the Data Retention Policy.
- Subject access requests relating to investigation reports must be escalated to the DPO.

---

## 6. Related Documents
- Case Management SOP
- GDPR Compliance Dashboard SOP
- RAZOR Intelligence SOP
- Anti-Money Laundering Policy

---

*For queries about this SOP, contact the Financial Intelligence Unit.*`;

(async () => {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);
  
  // Update ISO Audit Tracker SOP (30002)
  await conn.execute('UPDATE sops SET content = ?, version = ?, updatedAt = NOW() WHERE id = 30002', [ISO_AUDIT_SOP, '2.0']);
  console.log('Updated SOP 30002: ISO Audit Tracker');
  
  // Insert new SOPs
  const newSops = [
    { title: 'Executive Summary Dashboard — Standard Operating Procedure', category: 'General', content: EXEC_SUMMARY_SOP, version: '1.0', tags: 'executive,summary,kpi,dashboard' },
    { title: 'GDPR Breach Register — Standard Operating Procedure', category: 'Compliance', content: GDPR_BREACH_SOP, version: '1.0', tags: 'gdpr,breach,data protection,notification' },
    { title: 'GDPR Compliance Dashboard — Standard Operating Procedure', category: 'Compliance', content: GDPR_COMPLIANCE_SOP, version: '1.0', tags: 'gdpr,ropa,dsar,compliance,data protection' },
    { title: 'Identity Governance — Standard Operating Procedure', category: 'Security', content: IDENTITY_GOVERNANCE_SOP, version: '1.0', tags: 'identity,access,roles,governance,rbac' },
    { title: 'PII Removal & Data Exposure — Standard Operating Procedure', category: 'Compliance', content: PII_REMOVAL_SOP, version: '1.0', tags: 'pii,data removal,gdpr,erasure,data broker' },
    { title: 'Audit Frameworks (NIST / ITIL / SOC 2 / SOX) — Standard Operating Procedure', category: 'Compliance', content: NIST_SOC2_SOX_ITIL_SOP, version: '1.0', tags: 'nist,itil,soc2,sox,audit,frameworks,compliance' },
    { title: 'Financial Investigations — Standard Operating Procedure', category: 'Investigations', content: FINANCIAL_INVESTIGATIONS_SOP, version: '1.0', tags: 'financial,investigations,due diligence,pep,sanctions,aml' },
  ];
  
  for (const sop of newSops) {
    // Check if already exists
    const [existing] = await conn.execute('SELECT id FROM sops WHERE title = ? AND deletedAt IS NULL', [sop.title]);
    if (existing.length > 0) {
      await conn.execute('UPDATE sops SET content = ?, version = ?, updatedAt = NOW() WHERE title = ? AND deletedAt IS NULL', [sop.content, sop.version, sop.title]);
      console.log('Updated existing SOP:', sop.title);
    } else {
      await conn.execute(
        'INSERT INTO sops (title, category, content, version, tags, owner, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())',
        [sop.title, sop.category, sop.content, sop.version, sop.tags, 'Security Operations']
      );
      console.log('Inserted new SOP:', sop.title);
    }
  }
  
  await conn.end();
  console.log('Done!');
})();
