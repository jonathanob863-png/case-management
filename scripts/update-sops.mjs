/**
 * SOP Library Update Script — April 12, 2026
 * Updates existing SOPs with new platform capabilities and creates new SOPs for uncovered features.
 * Preserves version history via the sop_versions table.
 */
import mysql from "mysql2/promise";

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// Helper: update an existing SOP (snapshots old version first)
async function updateSop(id, updates) {
  const [rows] = await conn.execute("SELECT * FROM sops WHERE id = ?", [id]);
  if (!rows.length) { console.log(`  SKIP: SOP ${id} not found`); return; }
  const old = rows[0];
  // Snapshot current version
  await conn.execute(
    `INSERT INTO sop_versions (sop_id, version, title, content, tags, drive_url, owner, edited_by_id, edited_by_name, change_note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, old.version, old.title, old.content, old.tags, old.driveUrl, old.owner, 1, "Platform Engineering", updates.changeNote || "SOP library audit — April 2026", Date.now()]
  );
  // Build SET clause
  const sets = [];
  const vals = [];
  if (updates.content) { sets.push("content = ?"); vals.push(updates.content); }
  if (updates.version) { sets.push("version = ?"); vals.push(updates.version); }
  if (updates.tags) { sets.push("tags = ?"); vals.push(updates.tags); }
  if (updates.category) { sets.push("category = ?"); vals.push(updates.category); }
  if (updates.sopType) { sets.push("sopType = ?"); vals.push(updates.sopType); }
  if (updates.toolKey) { sets.push("toolKey = ?"); vals.push(updates.toolKey); }
  sets.push("updatedAt = NOW()");
  vals.push(id);
  await conn.execute(`UPDATE sops SET ${sets.join(", ")} WHERE id = ?`, vals);
  console.log(`  UPDATED: [${id}] ${old.title}`);
}

// Helper: create a new SOP
async function createSop({ title, category, content, tags, version, owner, sopType, toolKey, estimatedMinutes }) {
  await conn.execute(
    `INSERT INTO sops (tenantId, title, category, content, tags, version, owner, sopType, toolKey, estimatedMinutes) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [title, category || "General", content, tags || null, version || "1.0", owner || "Security Operations", sopType || "sop", toolKey || null, estimatedMinutes || 30]
  );
  console.log(`  CREATED: ${title}`);
}

// ═══════════════════════════════════════════════════════════════════════════════
// PART 1: UPDATE EXISTING SOPs
// ═══════════════════════════════════════════════════════════════════════════════

console.log("\n=== UPDATING EXISTING SOPs ===\n");

// 1. Case Management SOP (210002) — add AI features, @mentions, case-to-report
await updateSop(210002, {
  version: "2.0",
  tags: "case management,cms,cases,sla,reports,ai,mentions,comms,investigation",
  changeNote: "v2.0: Added AI Summariser, Comms Drafter, @mentions with email notifications, case-to-report pipeline, agentic investigation",
  content: `# Case Management — Standard Operating Procedure
**Version:** 2.0
**Owner:** Security Operations
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All team members using the Case Management System (CMS)

---

## 1. Purpose

The Case Management System (CMS) in TriveraCore is the central hub for tracking all operational work. Every report, assessment, investigation, and monitoring task is linked to a case. This SOP defines how to create, manage, track, and close cases, and how to use the AI-powered tools built into the CMS.

---

## 2. Scope

This SOP applies to all team members who create, manage, or work on cases within TriveraCore.

---

## 3. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| Analyst | Create cases from service requests. Update case status. Link reports to cases. Log time against cases. Use AI tools to draft communications and summaries. |
| Senior Analyst / SME | Review case progress. Validate case closure. Reassign cases as needed. Review AI-generated content before sending. |
| Manager / RTL | Approve case creation for complex matters. Monitor SLA compliance. Oversee case workload distribution. Use AI Smart Assign for optimal allocation. |

---

## 4. Case Lifecycle

| Stage | Description |
|-------|-------------|
| Open | Case has been created and is active |
| In Progress | Work is actively being conducted on the case |
| Pending Review | Case work is complete and awaiting review |
| On Hold | Case is paused (awaiting information, legal hold, etc.) |
| Closed | Case is complete and all deliverables have been shipped |

---

## 5. Process Steps

### 5.1 Creating a New Case

1. Navigate to the **Cases** module from the sidebar menu.
2. Click the **+ New Case** button.
3. Complete the case creation form:
   - **Case Title** (required) — descriptive name summarising the matter.
   - **Case Type** — select the appropriate type (Due Diligence, Investigation, Risk Assessment, Monitoring, Financial Crime, Crypto, Other).
   - **Priority** — Low, Medium, High, or Critical.
   - **Assigned Analyst** — who will work on the case. Use **AI Smart Assign** (lightning bolt icon) to get an AI recommendation based on analyst workload, region, and subject matter expertise.
   - **Due Date** — based on the SLA for the case type.
   - **Description** — brief summary of the case background and objectives.
4. Click **Create**. The system assigns a unique case reference (e.g., CASE-0001).

### 5.2 AI Smart Assign

When assigning a case, click the **AI Smart Assign** button to receive an AI-powered recommendation:
1. The system analyses current analyst workloads, open case counts, overdue items, and capacity.
2. It considers the case type and region to match subject matter expertise.
3. A recommendation card appears showing the suggested analyst, their current workload, and the reasoning.
4. Accept the recommendation or override it manually.

### 5.3 Linking Reports to Cases

Cases serve as the parent container for all related reports and work products:
1. Open the case from the Cases dashboard.
2. Click the **Link Report** button.
3. Select the report type to create (ORP, DDRS, IR, RA, FCR, Crypto).
4. The new report is automatically linked to the case and inherits the case reference.

Alternatively, when creating a report from any report module, you can link it to an existing case using the Case Reference field.

### 5.4 Case-to-Report Pipeline

To generate a report directly from case data:
1. Open the case and click **Generate Report**.
2. Select the report type (ORP, DDRS, IR, RA, FCR, Crypto).
3. The system pre-populates the report with case data (subject, background, evidence).
4. Review and edit the generated report sections.
5. The report is automatically linked to the case.

### 5.5 AI Case Tools

Each case has three AI-powered tools accessible from the case detail panel:

**AI Summariser:**
1. Click the **AI Summarise** button on any case.
2. The AI analyses the case title, description, status, linked reports, and comments.
3. A concise summary is generated covering: current status, key findings, outstanding actions, and risk level.
4. Click **Save to Case Notes** to append the summary to the case record.

**AI Next Actions:**
1. Click the **Suggest Next Steps** button.
2. The AI reviews the case context and suggests 3–5 recommended next actions.
3. Each suggestion includes a rationale and estimated effort.
4. Click **Save to Case Notes** to record the suggestions.

**AI Comms Drafter:**
1. Click the **Draft Communication** button.
2. Select the communication type: Update, Escalation, Closure, Interview Request, or Referral.
3. The AI drafts a professional communication based on the case context and selected type.
4. Review, edit, and copy the draft for sending.
5. Click **Save to Case Notes** to record the communication.

### 5.6 Case Comments and @Mentions

Use the case comments section for all case-related communication:
1. Open the case and scroll to the comments section.
2. Type your comment in the text field.
3. Use **@mentions** to tag specific team members (type @ followed by the name).
4. Tagged team members receive:
   - An in-app notification in the Notification Centre.
   - An email notification (when SMTP is configured).
5. Comments are timestamped and attributed to the author.
6. All comments form part of the permanent audit trail.

### 5.7 Managing Case Status

Update the case status as work progresses:
1. Open the case from the Cases dashboard.
2. Use the status dropdown to update the current stage.
3. Add a comment explaining the status change.
4. The system logs the status change with timestamp and user for the audit trail.

### 5.8 Closing a Case

A case can be closed when:
- All linked reports have been completed and delivered.
- All deliverables have been shipped to the requester.
- The case has been reviewed and approved for closure.

To close a case:
1. Open the case and verify all linked reports are in "Delivered" status.
2. Change the case status to "Closed".
3. Add a closing comment summarising the outcome.
4. The system records the closure date and calculates the total case duration.
5. Closed cases are automatically archived after the retention period.

---

## 6. SLA Management

| Case Type | Standard SLA | Urgent SLA |
|-----------|-------------|------------|
| Due Diligence (DDRS) | 5 business days | 2 business days |
| Online Risk Profile (ORP) | 3 business days | 1 business day |
| Investigation Report (IR) | Per scope agreement | As directed |
| Risk Assessment (RA) | 3 business days | 1 business day |
| Financial Crime Report (FCR) | 5 business days | As directed |
| Crypto Report | 5 business days | 2 business days |

The system tracks SLA compliance and displays visual indicators:
- **Green** — on track, within SLA.
- **Amber** — approaching SLA deadline (within 24 hours).
- **Red** — SLA breached.

SLA breach alerts are sent automatically to the assigned analyst and their manager.

---

## 7. Watchlist Integration

Cases can be linked to watchlist entries for ongoing monitoring:
1. Open the case and click **Add to Watchlist**.
2. The subject is added to the monitoring watchlist.
3. Any new intelligence matching the watchlist criteria triggers a notification.
4. Watchlist entries can be managed from the Watchlist module.

---

## 8. RAZOR Escalation

To escalate a case to RAZOR Intelligence:
1. Open the case and click **Escalate to RAZOR**.
2. The case details are forwarded to the RAZOR Central Command.
3. A RAZOR escalation badge appears on the case card.
4. The escalation is tracked in both the CMS and RAZOR dashboards.
5. Click **View in RAZOR** on the case card to jump to the RAZOR entry.

---

## 9. Quality Standards

- Every piece of operational work must be linked to a case — no orphaned reports.
- Case statuses must be kept up to date — stale statuses undermine team visibility.
- Case comments must be professional and factual — they form part of the audit trail.
- SLA deadlines must be monitored and breaches escalated before they occur, not after.
- AI-generated content must be reviewed by a human before being sent externally.
- @mentions should be used for all case-related communication to maintain the audit trail.

---

## 10. Related Documents

- All report-specific SOPs (ORP, DDRS, IR, RA, FCR, Crypto)
- SOP: Analyst Routines
- SOP: Intel Monitoring
- SOP: RAZOR Intelligence
- SOP: Platform AI Assistant
- Guide: Writing Style and Language Standards`
});

// 2. RAZOR Intelligence SOP (210006) — add AI classification, monitoring groups
await updateSop(210006, {
  version: "2.0",
  tags: "razor,intelligence,osint,monitoring,threats,feeds,escalation,ai,classification,watchlist",
  changeNote: "v2.0: Added AI threat classification, monitoring groups, escalation tracking, shift brief generation",
  content: `# RAZOR Intelligence — Standard Operating Procedure
**Version:** 2.0
**Owner:** Security Operations
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All team members using the RAZOR Intelligence module

---

## 1. Purpose

RAZOR Intelligence is TriveraCore's real-time threat monitoring and intelligence analysis hub. It aggregates OSINT feeds, manages watchlists, classifies threats using AI, tracks escalations, and generates shift briefs. This SOP defines how to use RAZOR for daily intelligence operations.

---

## 2. Scope

This SOP applies to all analysts, intelligence officers, and managers who use RAZOR for threat monitoring, feed management, and intelligence analysis.

---

## 3. Key Components

| Component | Purpose |
|-----------|---------|
| Central Command | Real-time dashboard with stats bar, OSINT feed, and threat map |
| OSINT Feed | Paginated feed of intelligence items with search and filters |
| Watchlist | Monitored subjects with automated alerting |
| Threat Feeds | External threat intelligence feed management |
| Monitoring Groups | Grouped monitoring configurations for different operations |
| AI Classification | Automated threat categorisation and severity assessment |
| Escalations | Tracking and managing escalated intelligence items |
| Shift Brief | AI-generated handover briefs for shift changes |
| Search Builder | Advanced search across all RAZOR data |
| RAZOR AI (Sentinel) | AI-powered chat for intelligence analysis |

---

## 4. Daily Operations

### 4.1 Shift Start

1. Open **RAZOR > Central Command** from the sidebar.
2. Review the stats bar for current threat levels, open escalations, and feed health.
3. Check the **Shift Brief** for the previous shift's handover notes.
4. Review any new escalations in the Escalations tab.
5. Check the OSINT feed for new items since the last shift.

### 4.2 OSINT Feed Monitoring

1. Navigate to **RAZOR > Central Command** to view the live OSINT feed.
2. The feed displays intelligence items with source, timestamp, and AI-assigned severity.
3. Use the search bar and filters to narrow results by keyword, source, date range, or severity.
4. Click any item to view full details and take action (escalate, classify, add to watchlist).
5. The feed auto-refreshes at a configurable interval (default: 5 minutes).

### 4.3 AI Threat Classification

When a new intelligence item arrives:
1. The AI automatically classifies the threat by category (cyber, physical, reputational, geopolitical, financial).
2. A severity score is assigned (Low, Medium, High, Critical).
3. Items above the threshold are flagged for analyst review.
4. Analysts can override the AI classification if needed.
5. Overrides train the system to improve future classifications.

### 4.4 Watchlist Management

1. Navigate to **RAZOR > Watchlist**.
2. Click **+ Add to Watchlist** to add a new subject.
3. Enter the subject name, type (person, organisation, location, topic), and monitoring criteria.
4. The system automatically matches new OSINT items against watchlist entries.
5. Matches trigger notifications to the assigned analyst.
6. Watchlist entries can also be created from CMS cases (see Case Management SOP).

### 4.5 Monitoring Groups

Monitoring groups allow you to organise monitoring configurations:
1. Navigate to **RAZOR > Monitoring Groups**.
2. Create a group (e.g., "Executive Protection — EMEA", "Supply Chain — APAC").
3. Add monitoring rules, keywords, and sources to the group.
4. The group executor runs automatically every 10 minutes.
5. Results are aggregated and displayed in the group dashboard.

### 4.6 Escalation Management

To escalate an intelligence item:
1. Click **Escalate** on any OSINT feed item or search result.
2. Select the escalation severity and add a brief justification.
3. The escalation appears in the Escalations tab and triggers a notification.
4. Cases can also be escalated from the CMS (see Case Management SOP, Section 8).
5. Track escalation status (Open, In Progress, Resolved, Closed).

### 4.7 Shift Brief Generation

At the end of each shift:
1. Navigate to **RAZOR > Shift Brief**.
2. Click **Generate Shift Brief**.
3. The AI compiles a summary of the shift's activities: new items, escalations, watchlist hits, and key events.
4. Review and edit the brief as needed.
5. The brief is saved and available for the incoming shift.

---

## 5. RAZOR AI (Sentinel)

The Sentinel AI chat is available in the RAZOR AI tab:
1. Ask questions about current threats, intelligence trends, or specific subjects.
2. Request analysis of specific OSINT items or patterns.
3. The AI has access to all RAZOR data and can cross-reference with watchlists and monitoring groups.
4. Use Sentinel for rapid threat assessment during incidents.

---

## 6. Quality Standards

- All escalations must include a justification — do not escalate without context.
- Watchlist entries must be reviewed monthly for relevance.
- AI classifications should be spot-checked regularly — override incorrect classifications to improve accuracy.
- Shift briefs must be generated at every shift change — they are the primary handover mechanism.
- OSINT feed items should be actioned within the shift they are identified.

---

## 7. Related Documents

- SOP: Case Management (for escalation from CMS)
- SOP: Watchlist Management
- SOP: Intel Monitoring
- SOP: Analyst Routines`
});

// 3. Scorecard SOP (210012) — add AI narrative, anomaly detection, targets
await updateSop(210012, {
  version: "2.0",
  tags: "scorecard,metrics,kpi,performance,targets,ai,narrative,anomaly,regional",
  changeNote: "v2.0: Added AI narrative generation, anomaly detection, target management, Alert SOM, compare-weeks mode",
  content: `# Scorecard and Performance Metrics — Standard Operating Procedure
**Version:** 2.0
**Owner:** Security Operations
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All team members responsible for logging and reviewing performance metrics

---

## 1. Purpose

The Scorecard module tracks weekly operational performance metrics across all regions (Global, APAC, EMEA, MPK). It provides KPI cards, trend charts, AI-generated narratives, anomaly detection, and target management. This SOP defines how to log metrics, review performance, and use the AI-powered analysis tools.

---

## 2. Scope

This SOP applies to all analysts who log weekly metrics and all managers who review team performance.

---

## 3. Key Performance Indicators (KPIs)

| KPI | Description | Target Direction |
|-----|-------------|-----------------|
| High Priority Cases | Number of high/critical priority cases completed | Lower is better |
| Average Completion Time | Mean time to complete cases (hours) | Lower is better |
| Threats Identified | Number of new threats identified via RAZOR | Higher is better |
| Customer Satisfaction | Client satisfaction score (1–10) | Higher is better |
| SLA Compliance | Percentage of cases completed within SLA | Higher is better |
| Report Quality Score | Average quality score from QC reviews | Higher is better |
| Training Hours | Hours spent on professional development | Higher is better |

---

## 4. Process Steps

### 4.1 Logging Weekly Metrics

1. Navigate to **Scorecard** from the sidebar.
2. Click **Log Metric** in the header.
3. Select the **Week** (defaults to current week).
4. Select the **Region** (APAC, EMEA, MPK, or Global).
5. Enter values for each KPI.
6. Click **Submit**. The entry is saved and immediately reflected in the dashboard.

### 4.2 Reviewing the Dashboard

The Scorecard dashboard displays:
- **Region Cards** — one card per region showing all 7 KPIs with current values and week-over-week trends.
- **Trend Charts** — 4 charts showing weekly trends for key metrics.
- **Target Progress Bars** — colour-coded bars showing progress toward targets (green = on track, amber = approaching, red = below target).
- **Analyst Drill-Down** — toggle to see per-analyst breakdown within each region.

### 4.3 AI Narrative Generation

1. Click the **AI Insights** button on any region card.
2. The AI analyses the region's metrics, trends, and targets.
3. A narrative summary is generated covering: performance highlights, areas of concern, week-over-week changes, and recommended actions.
4. The narrative can be copied or included in weekly reports.

### 4.4 Anomaly Detection

The AI automatically flags anomalies:
- Metrics that deviate significantly from the 4-week moving average.
- Regions with 3 or more KPIs below 70% of their target.
- Sudden changes in trend direction.

Flagged anomalies appear as warning badges on the affected region card.

### 4.5 Alert SOM (Shift Operations Manager)

When a region is underperforming:
1. An **Alert SOM** button appears on the region card.
2. Click it to send a notification to the Shift Operations Manager.
3. The notification includes the region, underperforming KPIs, and current values vs. targets.

### 4.6 Target Management

1. Click **Manage Targets** in the Scorecard header.
2. Set target values for each KPI by region.
3. Targets are saved and used for progress bar calculations and anomaly detection.
4. Targets can be updated at any time — changes take effect immediately.

### 4.7 Compare Weeks Mode

1. Click the **Compare** toggle in the trend charts section.
2. Select a second week to overlay on the current week's data.
3. The charts display both weeks side-by-side for direct comparison.

### 4.8 Bulk CSV Import

For importing historical data:
1. Click the **Import CSV** button.
2. Upload a CSV file with columns: week, region, kpiType, value.
3. The system validates and imports the data.
4. Existing entries for the same week/region/KPI are updated.

### 4.9 Weekly Summary Email

1. Click **Send Summary Email** in the Scorecard header.
2. The system generates an HTML email covering all 4 regions.
3. The email is sent to the configured distribution list.

---

## 5. Quality Standards

- Metrics must be logged weekly by the end of each Friday.
- All 7 KPIs should be logged for each active region.
- AI narratives should be reviewed before sharing externally.
- Targets should be reviewed and updated quarterly.

---

## 6. Related Documents

- SOP: Analyst Routines
- SOP: Weekly Recap Generation
- SOP: Case Management`
});

// 4. Admin Console SOP (180001) — add RBAC, API keys, Job Monitor
await updateSop(180001, {
  version: "2.0",
  tags: "admin,rbac,roles,api keys,job monitor,feedback,onboarding,users",
  changeNote: "v2.0: Added RBAC, API key management, Job Monitor, platform feedback, onboarding wizard",
  content: `# Admin Console — Standard Operating Procedure
**Version:** 2.0
**Owner:** Platform Engineering
**Last Reviewed:** April 2026
**Classification:** Internal Use Only — Admin Access Required
**Applies To:** Platform administrators and team leads with admin role

---

## 1. Purpose

The Admin Console provides centralised management of users, roles, API keys, background jobs, and platform feedback. This SOP defines how to use each admin function.

---

## 2. Access Requirements

Only users with the **admin** role can access the Admin Console. The first user to sign in becomes the platform owner. Additional admins are promoted via the User Management section.

---

## 3. User Management

### 3.1 Viewing Users
1. Navigate to **Admin > Users** from the sidebar.
2. The user table shows all registered users with name, email, role, last sign-in, and status.
3. Use the search bar to find specific users.

### 3.2 Promoting to Admin
1. Click the role badge next to a user's name.
2. Select **Admin** from the dropdown.
3. Confirm the change. The user now has full admin access.

### 3.3 Deactivating Users
1. Click the status toggle next to a user's name.
2. Deactivated users cannot sign in but their data is preserved.

---

## 4. Role-Based Access Control (RBAC)

| Role | Access Level |
|------|-------------|
| User | Standard access to all operational modules (CMS, RAZOR, Reports, Scorecard, etc.) |
| Admin | Full access including Admin Console, user management, API keys, and system settings |

Admin-only features:
- User management (promote, deactivate)
- API key generation and rotation
- Job Monitor access
- Platform feedback review
- System health monitoring
- Onboarding wizard configuration

---

## 5. API Key Management

1. Navigate to **Admin > API Keys**.
2. Click **Generate Key** to create a new API key.
3. Set a name, expiry date, and permissions scope.
4. The key is displayed once — copy it immediately.
5. Keys can be rotated (generate new, revoke old) without downtime.
6. Usage statistics show request counts per key.

---

## 6. Job Monitor

The Job Monitor shows all 22 registered background jobs:
1. Navigate to **Admin > Job Monitor**.
2. Each job shows: name, schedule, last run time, duration, status, run count, and error count.
3. Jobs are categorised: compliance, monitoring, intelligence, notifications, maintenance.
4. Click a job to see detailed run history and error logs.
5. Jobs run automatically on their configured intervals — no manual intervention needed.

---

## 7. Platform Feedback

1. Navigate to **Admin > Feedback**.
2. Review bug reports, feature requests, and feedback submitted via the floating AI assistant.
3. Each item shows: type, severity, title, description, submitter, page, and timestamp.
4. Update status (Open, In Progress, Resolved, Closed) to track resolution.

---

## 8. System Health

1. Navigate to **Admin > System Health**.
2. View server status, database connectivity, and background job health.
3. Check recent error logs and performance metrics.

---

## 9. Related Documents

- SOP: Platform AI Assistant
- SOP: Security Log
- SOP: Activity Log`
});

// 5. Analyst Routines SOP (210001) — add floating bot, new dashboards
await updateSop(210001, {
  version: "2.0",
  tags: "analyst,routines,daily,workflow,hub,bot,assistant,navigation",
  changeNote: "v2.0: Added floating AI assistant usage, new dashboards (FinCrime, Crypto, Compliance), navigation assistant",
  content: `# Analyst Routines — Standard Operating Procedure
**Version:** 2.0
**Owner:** Security Operations
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All analysts using TriveraCore

---

## 1. Purpose

This SOP defines the daily, weekly, and ad-hoc routines that analysts should follow when using TriveraCore. It covers the standard workflow from shift start to shift end, including the use of AI-powered tools.

---

## 2. Daily Routine

### 2.1 Shift Start (First 15 Minutes)

1. **Sign in** to TriveraCore.
2. **Check the Hub Dashboard** — review your assigned cases, upcoming deadlines, and any new notifications.
3. **Check the Notification Centre** (bell icon in the sidebar) — review any @mentions, SLA alerts, or escalation notifications.
4. **Check RAZOR Central Command** — review the OSINT feed for overnight intelligence and any new escalations.
5. **Review the Shift Brief** (if applicable) — read the handover notes from the previous shift.

### 2.2 During the Shift

1. **Work assigned cases** — update case statuses as you progress. Use the AI tools (Summariser, Next Actions, Comms Drafter) to accelerate your work.
2. **Monitor RAZOR** — keep the OSINT feed visible or check periodically for new intelligence.
3. **Log time** — record hours worked against cases in the Hours Tracking module.
4. **Use the AI Assistant** — the floating bot (bottom-right corner) is available on every page. Use it to:
   - Ask questions about SOPs and procedures.
   - Find the right page for your task (click the compass icon).
   - Report bugs or submit feedback (click the bug icon).
   - Get help with report writing or investigation steps.

### 2.3 Shift End

1. **Update all case statuses** — ensure every case you worked on reflects its current state.
2. **Log your hours** for the day.
3. **Generate a shift brief** (if you are the last analyst on shift) via RAZOR > Shift Brief.
4. **Check for overdue items** — escalate anything approaching SLA breach.

---

## 3. Weekly Routine

| Day | Task |
|-----|------|
| Monday | Review weekly targets in Scorecard. Check PTO calendar for the week. |
| Tuesday–Thursday | Standard case work and monitoring. |
| Friday | Log weekly Scorecard metrics. Review the AI-generated Weekly Recap. Submit any pending reports. |

---

## 4. Using the Platform AI Assistant

The floating AI assistant (blue bot icon, bottom-right) is available on every page:

### Ask Mode (Default)
- Type any question about SOPs, procedures, platform navigation, or compliance.
- The AI searches the SOP library and provides contextual answers.
- Suggested prompts are available for common questions.

### Navigate Mode (Compass Icon)
- Describe what you're looking for (e.g., "KYC checks", "case management", "OSINT tools").
- The AI suggests the most relevant pages with direct links.
- Quick links are available for frequently accessed modules.

### Bug Report Mode (Bug Icon)
- Select the type: Bug Report, Feature Request, Question, or Feedback.
- Set severity (for bugs): Low, Medium, High, Critical.
- Enter a title and description.
- The current page is automatically captured.
- Submissions are sent to the admin team.

---

## 5. Report Writing

When writing reports (ORP, DDRS, IR, RA, FCR, Crypto):
1. Create or open the report from the relevant module.
2. Use the **AI Writing Assistant** in each section to draft, improve, or summarise content.
3. Use the **Run Full Investigation** button to trigger the agentic AI pipeline (8–12 automated research steps).
4. Review all AI-generated content before finalising.
5. Export to Google Docs or PDF as required.

---

## 6. Related Documents

- SOP: Case Management
- SOP: RAZOR Intelligence
- SOP: Scorecard and Performance Metrics
- SOP: Platform AI Assistant
- Guide: Writing Style and Language Standards`
});

// 6. Platform Overview SOP (150007) — major update
await updateSop(150007, {
  version: "3.0",
  tags: "platform,overview,triveracore,modules,navigation,features",
  changeNote: "v3.0: Complete rewrite reflecting all current platform modules and capabilities",
  content: `# TriveraCore — Intelligence Operations Platform Overview
**Version:** 3.0
**Owner:** Platform Engineering
**Last Reviewed:** April 2026
**Classification:** Internal Use Only

---

## 1. Purpose

TriveraCore is a unified intelligence operations platform for security, investigations, compliance, and risk management teams. This document provides an overview of all platform modules and how they connect.

---

## 2. Platform Modules

### 2.1 Core Operations

| Module | Path | Purpose |
|--------|------|---------|
| Hub Dashboard | /hub | Central landing page with module cards and quick stats |
| Case Management (CMS) | /cms | Case lifecycle management with AI tools |
| RAZOR Intelligence | /razor | Real-time threat monitoring, OSINT feeds, watchlists |
| Scorecard | /scorecard | Weekly performance metrics with AI analysis |
| Schedule | /cms/schedule | Team scheduling with shift management |

### 2.2 Report Writing

| Module | Path | Purpose |
|--------|------|---------|
| Online Risk Profile (ORP) | /orp | Digital footprint and online risk assessments |
| Due Diligence (DDRS) | /ddrs | Entity, individual, affiliations, and human rights due diligence |
| Investigation Report (IR) | /ir | Comprehensive investigation reports |
| Risk Assessment (RA) | /ra | Travel, event, and geopolitical risk assessments |
| Financial Crime (FCR) | /fincrime | Financial crime investigation and SAR generation |
| Crypto Investigations | /crypto | Cryptocurrency investigation and wallet tracing |

### 2.3 Compliance & Governance

| Module | Path | Purpose |
|--------|------|---------|
| SOC 2 Type II | /soc2 | 33 controls across 5 Trust Services Criteria |
| DORA | /dora | 23 controls across 5 chapters |
| ISO 27001/27009 | /iso-audit | Audit management with findings register |
| NIST/SOX/ITIL | /nist, /sox, /itil | Framework-specific audit tracking |
| MCA/RCSA | /mca-rcsa | Risk Control Self-Assessment attestation |
| GDPR | /gdpr | DSAR, breach register, retention, DPIA, case gating |
| Compliance Vault | /compliance-vault | Document management with audit trail |
| Compliance Calendar | /compliance-calendar | Event scheduling with ICS export |

### 2.4 Intelligence & Monitoring

| Module | Path | Purpose |
|--------|------|---------|
| SOP Bot | /sop-bot | RAG-powered Q&A against the SOP library |
| Entity Register | /entities | Entity tracking with relationship mapping |
| Entity Graph | /entity-graph | Network visualisation of entity relationships |
| Country Risk | /country-risk | 50-country risk register with Geo Intel Map |
| Detection Engine | /detection-engine | SIGMA-style detection rule management |
| Monitoring Searches | /monitoring | Saved search execution and result tracking |
| Intel Collection Plans | /intel-collection | Collection plan creation and requirement tracking |
| Executive Intelligence | /exec-intel | Executive monitoring dashboard |

### 2.5 Team Management

| Module | Path | Purpose |
|--------|------|---------|
| Hours Tracking | /hours | Weekly hours logging with approval workflow |
| PTO Calendar | /pto | Leave management with regional public holidays |
| Workload View | /workload | Per-person task distribution |
| Training Portal | /training | LMS courses, enrollment, completion tracking |
| Weekly Recap | /recap | AI-generated weekly summaries |

### 2.6 Administration

| Module | Path | Purpose |
|--------|------|---------|
| Admin Console | /admin | User management, RBAC, API keys |
| Job Monitor | /admin (tab) | Background job monitoring |
| Activity Log | /activity-log | User action audit trail |
| Security Log | /security-log | Authentication and security events |
| Notification Centre | Sidebar bell icon | In-app notifications |

### 2.7 AI-Powered Tools

| Tool | Where | Purpose |
|------|-------|---------|
| Floating AI Assistant | Every page (bottom-right) | SOP Q&A, navigation, bug reporting |
| AI Case Summariser | CMS case detail | Auto-summarise case context |
| AI Comms Drafter | CMS case detail | Draft professional communications |
| AI Smart Assign | CMS new case | Recommend optimal analyst assignment |
| AI Threat Classifier | RAZOR | Auto-classify threat severity |
| AI Narrative Generator | Scorecard | Generate performance narratives |
| AI Writing Assistant | All report editors | Draft, improve, summarise sections |
| Agentic Investigation | All report types | 8–12 step automated research pipeline |
| AI Shift Brief | RAZOR | Generate shift handover briefs |
| AI Analysts | /ai-analysts | Simulated analyst personas for research |

---

## 3. Navigation

The platform uses a sidebar navigation with collapsible sections. The floating AI assistant (bottom-right) can help you find any page — click the compass icon and describe what you're looking for.

---

## 4. Related Documents

- SOP: Analyst Routines
- SOP: Case Management
- SOP: RAZOR Intelligence
- All module-specific SOPs`
});

// 7. GDPR SOPs (240007) — add DPIA, breach register, retention
await updateSop(240007, {
  version: "2.0",
  tags: "gdpr,data protection,dsar,breach,retention,dpia,consent,privacy",
  changeNote: "v2.0: Added DPIA auto-review, breach register, data retention scanner, consent tracking, case gating",
  content: `# GDPR Compliance — Standard Operating Procedure
**Version:** 2.0
**Owner:** Data Protection / Compliance
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All team members handling personal data

---

## 1. Purpose

TriveraCore includes a comprehensive GDPR compliance suite covering Data Subject Access Requests (DSARs), breach management, data retention, Data Protection Impact Assessments (DPIAs), and case gating. This SOP defines how to use each component.

---

## 2. DSAR Management

### 2.1 Receiving a DSAR
1. Navigate to **GDPR > DSARs** from the sidebar.
2. Click **+ New DSAR** to log a new request.
3. Enter the data subject's details, request type (access, rectification, erasure, portability, restriction, objection), and deadline.
4. The system calculates the statutory deadline (30 days from receipt).

### 2.2 Processing a DSAR
1. Assign the DSAR to an analyst.
2. Identify all systems containing the data subject's personal data.
3. Collect and compile the data.
4. Review for exemptions (legal privilege, third-party data, trade secrets).
5. Prepare the response package.
6. Submit for review and approval.
7. Send the response to the data subject.
8. Update the DSAR status to "Completed".

---

## 3. Breach Register

### 3.1 Logging a Breach
1. Navigate to **GDPR > Breach Register**.
2. Click **+ Log Breach** to record a new data breach.
3. Enter: breach description, date discovered, data categories affected, number of data subjects, severity, and root cause.
4. The system timestamps the entry and starts the 72-hour notification clock.

### 3.2 Breach Assessment
1. Assess whether the breach requires notification to the supervisory authority (within 72 hours).
2. Assess whether data subjects need to be notified (high risk to rights and freedoms).
3. Document the assessment rationale.
4. Record any notifications sent and their dates.

---

## 4. Data Retention

### 4.1 Retention Policies
1. Navigate to **GDPR > Data Retention**.
2. View all active retention policies with their schedules.
3. Each policy defines: data category, retention period, legal basis, and disposal method.

### 4.2 Retention Scanner
The automated retention scanner runs daily and:
- Identifies records that have exceeded their retention period.
- Flags them for review and disposal.
- Generates a retention report for compliance review.
- Records all disposals in the audit trail.

---

## 5. Data Protection Impact Assessment (DPIA)

### 5.1 Creating a DPIA
1. Navigate to **GDPR > DPIA**.
2. Click **+ New DPIA** to start a new assessment.
3. Enter: project name, description, data processing activities, and risk assessment.
4. The system guides you through the DPIA template sections.

### 5.2 Auto-Review
The DPIA module includes an automated review process:
1. **DPO Review Stage** — the Data Protection Officer reviews and approves/rejects.
2. **Legal Review Stage** — legal counsel reviews for regulatory compliance.
3. Each stage has an automated reminder if not completed within the configured timeframe.
4. The system tracks all review decisions with timestamps and rationale.

---

## 6. Case Gating

GDPR case gating ensures that cases involving personal data have appropriate data protection controls:
1. When creating a case that involves personal data, the system prompts for GDPR classification.
2. Cases are tagged with data processing categories.
3. Consent status is tracked per case.
4. Cases cannot be closed without confirming data protection obligations have been met.

---

## 7. Related Documents

- SOP: Case Management
- SOP: Compliance Vault
- SOP: Data Classification
- SOP: Security Log`
});

// 8. Weekly Recap SOP (210016) — add automated Friday generation
await updateSop(210016, {
  version: "2.0",
  tags: "weekly recap,summary,ai,automated,email,google slides,friday",
  changeNote: "v2.0: Added automated Friday generation, Google Slides export, email distribution",
  content: `# Weekly Recap Generation — Standard Operating Procedure
**Version:** 2.0
**Owner:** Security Operations
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All team leads and managers

---

## 1. Purpose

The Weekly Recap module generates AI-powered summaries of the week's operational activities. Recaps can be generated manually or are automatically produced every Friday at 5pm. This SOP defines how to use, review, and distribute weekly recaps.

---

## 2. Automated Generation

The system automatically generates a weekly recap every Friday at 5pm:
1. The AI analyses the week's data: cases opened/closed, RAZOR intelligence, scorecard metrics, escalations, and notable events.
2. The recap is saved to the Weekly Recap module.
3. An email notification is sent to the configured distribution list (requires SMTP).
4. The recap is available for review and editing.

---

## 3. Manual Generation

To generate a recap manually:
1. Navigate to **Weekly Recap** from the sidebar.
2. Click **Generate Recap**.
3. Select the week and any specific focus areas.
4. The AI generates the recap within 10–30 seconds.
5. Review and edit as needed.

---

## 4. Export Options

### Google Docs Export
1. Click **Export to Google Docs** on any recap.
2. The recap is formatted and pushed to Google Docs.
3. A link to the document is provided.

### Google Slides Export
1. Click **Export to Slides** on any recap.
2. The recap is formatted into a slide deck.
3. Suitable for team meetings and management briefings.

### PDF Export
1. Click **Export to PDF** for a formatted PDF version.

---

## 5. Quality Standards

- Review all AI-generated recaps before distributing externally.
- Ensure the recap covers all regions and key metrics.
- Add manual notes for context that the AI may have missed.

---

## 6. Related Documents

- SOP: Scorecard and Performance Metrics
- SOP: Case Management
- SOP: RAZOR Intelligence`
});

console.log("\n=== EXISTING SOP UPDATES COMPLETE ===\n");

// ═══════════════════════════════════════════════════════════════════════════════
// PART 2: CREATE NEW SOPs
// ═══════════════════════════════════════════════════════════════════════════════

console.log("=== CREATING NEW SOPs ===\n");

// 1. Platform AI Assistant
await createSop({
  title: "Platform AI Assistant — Standard Operating Procedure",
  category: "General",
  sopType: "sop",
  toolKey: "ai_assistant",
  estimatedMinutes: 15,
  tags: "ai,assistant,bot,chat,navigation,bug report,sop,help",
  content: `# Platform AI Assistant — Standard Operating Procedure
**Version:** 1.0
**Owner:** Platform Engineering
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All authenticated users

---

## 1. Purpose

The Platform AI Assistant is a floating chat widget available on every page of TriveraCore. It provides three modes: AI Q&A (ask questions about SOPs and procedures), Navigation (find the right page for your task), and Bug Reporting (submit structured feedback to the admin team). This SOP defines how to use each mode effectively.

---

## 2. Accessing the Assistant

The assistant appears as a blue bot icon in the bottom-right corner of every page. It is only visible to authenticated (logged-in) users. Click the icon to open the chat panel.

---

## 3. Ask Mode (Default)

### 3.1 Asking Questions
1. Click the bot icon to open the assistant.
2. Type your question in the text field and press Enter (or click Send).
3. The AI searches the SOP library and provides a contextual answer.
4. Follow-up questions maintain conversation context (up to 6 messages).

### 3.2 Suggested Prompts
When the chat is empty, suggested prompts appear for common questions:
- "How do I create a new case?"
- "What is MCA/RCSA?"
- "How do I escalate a RAZOR entry?"
- "Where can I find the KYC/AML hub?"

Click any prompt to send it immediately.

### 3.3 Best Practices
- Be specific in your questions — "How do I export an ORP to Google Docs?" is better than "How do I export?".
- The AI answers based on the SOP library — if an answer seems incomplete, the relevant SOP may need updating.
- Use the clear button (rotate icon) to start a fresh conversation.

---

## 4. Navigate Mode

### 4.1 Finding Pages
1. Click the **compass icon** in the assistant header.
2. Type a description of what you're looking for (e.g., "KYC checks", "case management", "OSINT tools").
3. The AI matches your query against all platform pages and returns the most relevant results.
4. Click any result to navigate directly to that page.

### 4.2 Quick Links
The Navigate mode also shows quick links to frequently accessed modules:
- Dashboard, Cases, RAZOR, SOPs, Reports, Admin.

---

## 5. Bug Report Mode

### 5.1 Submitting a Report
1. Click the **bug icon** in the assistant header.
2. Select the type: Bug Report, Feature Request, Question, or Feedback.
3. For bugs, select severity: Low, Medium, High, or Critical.
4. Enter a title and detailed description.
5. The current page is automatically captured.
6. Click **Submit**.

### 5.2 What Happens Next
- The submission is saved to the platform feedback database.
- The admin team is notified.
- Admins can view and manage all submissions in Admin > Feedback.

---

## 6. Related Documents

- SOP: Analyst Routines
- SOP: TriveraCore Platform Overview`
});

// 2. Financial Crime Investigations
await createSop({
  title: "Financial Crime Investigations — Standard Operating Procedure",
  category: "Investigations",
  sopType: "sop",
  toolKey: "fincrime",
  estimatedMinutes: 60,
  tags: "financial crime,fincrime,sar,aml,kyc,investigation,sanctions,pep",
  content: `# Financial Crime Investigations — Standard Operating Procedure
**Version:** 1.0
**Owner:** Financial Crime Unit
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All analysts conducting financial crime investigations

---

## 1. Purpose

The Financial Crime module in TriveraCore provides tools for investigating financial crime matters including money laundering, fraud, sanctions violations, and terrorist financing. This SOP defines the investigation workflow, AI pipeline usage, and SAR generation process.

---

## 2. Scope

This SOP applies to all analysts and investigators who create, manage, or review financial crime cases and reports.

---

## 3. Investigation Workflow

### 3.1 Creating a Financial Crime Case
1. Navigate to **Financial Crime** from the sidebar.
2. Click **+ New Investigation**.
3. Complete the form: subject name, case type (AML, Fraud, Sanctions, Terrorist Financing, Other), priority, and background.
4. The system creates a case with a unique reference.

### 3.2 Investigation Sections
Each financial crime report contains the following sections:
- **Executive Summary** — high-level overview of findings.
- **Subject Profile** — identity, background, and known associations.
- **Transaction Analysis** — suspicious transaction patterns and flows.
- **Sanctions Screening** — results from sanctions database checks (OFAC, UN, EU).
- **PEP Screening** — Politically Exposed Persons check results.
- **Adverse Media** — negative news and media coverage.
- **Risk Assessment** — overall risk rating with justification.
- **Recommendations** — recommended actions and next steps.

### 3.3 AI Investigation Pipeline
1. Click **Run Full Investigation** on any financial crime case.
2. The agentic AI executes an 8–12 step pipeline:
   - Step 1: Subject identification and background research.
   - Step 2: Corporate structure analysis.
   - Step 3: Sanctions screening.
   - Step 4: PEP screening.
   - Step 5: Adverse media search.
   - Step 6: Transaction pattern analysis.
   - Step 7: Risk indicator identification.
   - Step 8: Preliminary risk assessment.
   - Steps 9–12: Deep-dive on flagged areas.
3. Each step's output is saved and visible in the investigation timeline.
4. Review all AI-generated content before finalising.

### 3.4 SAR Generation
1. Click **Generate SAR** on a completed investigation.
2. The AI drafts a Suspicious Activity Report based on the investigation findings.
3. Review and edit the SAR for accuracy and completeness.
4. Export to PDF or Google Docs for filing.

---

## 4. Quality Standards

- All financial crime investigations must be linked to a CMS case.
- Sanctions and PEP screenings must be documented even if results are negative.
- AI-generated content must be reviewed by a qualified analyst before submission.
- SARs must follow the regulatory format for the relevant jurisdiction.

---

## 5. Related Documents

- SOP: Case Management
- SOP: Crypto Investigations
- SOP: KYC/AML Hub`
});

// 3. Crypto Investigations
await createSop({
  title: "Crypto Investigations — Standard Operating Procedure",
  category: "Investigations",
  sopType: "sop",
  toolKey: "crypto",
  estimatedMinutes: 60,
  tags: "crypto,cryptocurrency,blockchain,wallet,tracing,investigation",
  content: `# Crypto Investigations — Standard Operating Procedure
**Version:** 1.0
**Owner:** Financial Crime Unit
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All analysts conducting cryptocurrency investigations

---

## 1. Purpose

The Crypto Investigations module in TriveraCore provides tools for investigating cryptocurrency-related matters including wallet tracing, transaction analysis, and blockchain forensics. This SOP defines the investigation workflow and AI pipeline usage.

---

## 2. Investigation Workflow

### 2.1 Creating a Crypto Investigation
1. Navigate to **Crypto Investigations** from the sidebar.
2. Click **+ New Investigation**.
3. Complete the form: subject/wallet address, blockchain type (Bitcoin, Ethereum, Other), case type, and background.

### 2.2 Investigation Sections
- **Executive Summary** — high-level overview.
- **Wallet Analysis** — wallet address details, balance, transaction history.
- **Transaction Flow** — visual representation of fund flows.
- **Cluster Analysis** — related wallets and addresses.
- **Exchange Identification** — known exchange addresses involved.
- **Risk Indicators** — mixing services, darknet markets, sanctioned addresses.
- **Attribution** — linking wallets to real-world entities.
- **Recommendations** — recommended actions.

### 2.3 AI Investigation Pipeline
1. Click **Run Full Investigation** to trigger the agentic pipeline.
2. The AI executes automated research steps including wallet analysis, transaction tracing, and risk assessment.
3. Review all outputs before finalising.

---

## 3. Quality Standards

- All crypto investigations must be linked to a CMS case.
- Wallet addresses must be verified before investigation.
- AI-generated analysis must be validated against available blockchain data.

---

## 4. Related Documents

- SOP: Financial Crime Investigations
- SOP: Case Management`
});

// 4. Agentic AI Investigation Pipeline
await createSop({
  title: "Agentic AI Investigation Pipeline — Standard Operating Procedure",
  category: "General",
  sopType: "sop",
  toolKey: "agentic_pipeline",
  estimatedMinutes: 30,
  tags: "agentic,ai,investigation,pipeline,automation,research,multi-step",
  content: `# Agentic AI Investigation Pipeline — Standard Operating Procedure
**Version:** 1.0
**Owner:** Platform Engineering
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All analysts using the "Run Full Investigation" feature

---

## 1. Purpose

The Agentic AI Investigation Pipeline is an automated multi-step research system built into all six report types (ORP, DDRS, IR, RA, FCR, Crypto). When triggered, it executes 8–12 sequential research steps, each building on the previous step's findings. This SOP defines how to use the pipeline, what to expect, and how to review the output.

---

## 2. How It Works

### 2.1 Triggering the Pipeline
1. Open any report in edit mode.
2. Click the **Run Full Investigation** button.
3. The system begins the multi-step pipeline. Progress is shown in real-time.

### 2.2 Pipeline Steps (Typical)
| Step | Name | Description |
|------|------|-------------|
| 1 | Subject Identification | Verify and expand subject details |
| 2 | Background Research | Compile background information |
| 3 | Corporate/Entity Analysis | Analyse corporate structure and relationships |
| 4 | Sanctions & PEP Screening | Check sanctions lists and PEP databases |
| 5 | Adverse Media Search | Search for negative news coverage |
| 6 | Risk Indicator Analysis | Identify and assess risk indicators |
| 7 | Preliminary Assessment | Generate initial risk assessment |
| 8 | Deep Dive | Investigate flagged areas in detail |
| 9–12 | Report-Specific Steps | Additional steps based on report type |

Steps vary by report type. For example, Crypto reports include wallet analysis and transaction tracing steps.

### 2.3 Reviewing Output
1. Each step's output appears in the investigation timeline.
2. Click any step to expand and review the AI's findings.
3. Findings are automatically populated into the relevant report sections.
4. **All AI-generated content must be reviewed and validated by the analyst before the report is finalised.**

---

## 3. Quality Standards

- The pipeline is a research accelerator, not a replacement for analyst judgement.
- Always verify key facts and figures independently.
- Flag any AI outputs that seem inaccurate or incomplete.
- The pipeline uses the platform's LLM — results depend on the quality of the subject information provided.

---

## 4. Related Documents

- All report-specific SOPs (ORP, DDRS, IR, RA, FCR, Crypto)
- SOP: Case Management`
});

// 5. Compliance Vault
await createSop({
  title: "Compliance Vault — Standard Operating Procedure",
  category: "Compliance",
  sopType: "sop",
  toolKey: "compliance_vault",
  estimatedMinutes: 20,
  tags: "compliance,vault,documents,audit,versioning,upload,evidence",
  content: `# Compliance Vault — Standard Operating Procedure
**Version:** 1.0
**Owner:** Compliance
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All team members managing compliance documentation

---

## 1. Purpose

The Compliance Vault is TriveraCore's secure document management system for compliance-related files. It provides versioning, audit trails, and access control for policies, procedures, evidence, and audit documentation.

---

## 2. Uploading Documents

1. Navigate to **Compliance Vault** from the sidebar.
2. Click **+ Upload Document**.
3. Select the file(s) to upload (supports PDF, DOCX, XLSX, images).
4. Enter metadata: title, category, description, and classification level.
5. Click **Upload**. Files are stored in S3 with metadata in the database.

---

## 3. Version Management

- Each document maintains a version history.
- When uploading a new version, the previous version is preserved.
- Click **Version History** on any document to view all versions with timestamps and uploaders.
- Previous versions can be downloaded for comparison.

---

## 4. Audit Trail

- All actions (upload, download, view, delete) are logged in the audit trail.
- The audit trail shows: action, user, timestamp, and document details.
- Audit trails are immutable and cannot be edited or deleted.

---

## 5. Access Control

- Documents inherit the platform's RBAC model.
- Admin users can set document-level access restrictions.
- Sensitive documents can be restricted to specific roles or users.

---

## 6. Related Documents

- SOP: GDPR Compliance
- SOP: ISO Audit Management
- SOP: SOC 2 Type II`
});

// 6. SOC 2 Type II
await createSop({
  title: "SOC 2 Type II Audit Management — Standard Operating Procedure",
  category: "Compliance",
  sopType: "sop",
  toolKey: "soc2",
  estimatedMinutes: 45,
  tags: "soc2,audit,controls,tsc,security,availability,processing,confidentiality,privacy",
  content: `# SOC 2 Type II Audit Management — Standard Operating Procedure
**Version:** 1.0
**Owner:** Compliance
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** Compliance officers and audit managers

---

## 1. Purpose

TriveraCore includes a SOC 2 Type II audit management module covering 33 controls across the 5 Trust Services Criteria (TSCs). This SOP defines how to manage SOC 2 audits, track control effectiveness, and prepare for external audits.

---

## 2. Trust Services Criteria

| TSC | Controls | Focus |
|-----|----------|-------|
| Security (CC) | 12 controls | Logical and physical access, system operations, change management |
| Availability (A) | 5 controls | System availability, disaster recovery, capacity planning |
| Processing Integrity (PI) | 5 controls | Data processing accuracy, completeness, timeliness |
| Confidentiality (C) | 5 controls | Data classification, encryption, access restrictions |
| Privacy (P) | 6 controls | Personal information collection, use, retention, disposal |

---

## 3. Managing Controls

1. Navigate to **SOC 2** from the Compliance section in the sidebar.
2. Each control shows: ID, description, TSC category, status (Effective, Partially Effective, Not Effective, Not Assessed), evidence status, and last review date.
3. Click a control to view details, add evidence, and update status.
4. Use the filter bar to view controls by TSC, status, or review date.

---

## 4. Evidence Collection

1. Click **Add Evidence** on any control.
2. Upload supporting documentation (policies, screenshots, logs, reports).
3. Files are stored in the Compliance Vault with automatic versioning.
4. Evidence is linked to the specific control for audit reference.

---

## 5. Audit Preparation

1. Review all controls and ensure evidence is current.
2. Use the dashboard to identify controls that need attention (Not Assessed, Not Effective).
3. Generate an audit readiness report for management review.
4. Schedule the external audit via the Compliance Calendar.

---

## 6. Related Documents

- SOP: Compliance Vault
- SOP: DORA Compliance
- SOP: ISO Audit Management`
});

// 7. DORA Compliance
await createSop({
  title: "DORA Compliance — Standard Operating Procedure",
  category: "Compliance",
  sopType: "sop",
  toolKey: "dora",
  estimatedMinutes: 45,
  tags: "dora,digital operational resilience,ict,risk,incident,testing,third party",
  content: `# DORA Compliance — Standard Operating Procedure
**Version:** 1.0
**Owner:** Compliance
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** Compliance officers and risk managers

---

## 1. Purpose

TriveraCore includes a DORA (Digital Operational Resilience Act) compliance module covering 23 controls across 5 chapters. This SOP defines how to manage DORA compliance, track ICT risk management, and prepare for regulatory assessments.

---

## 2. DORA Chapters

| Chapter | Controls | Focus |
|---------|----------|-------|
| ICT Risk Management | 7 controls | Risk identification, protection, detection, response, recovery |
| ICT Incident Management | 5 controls | Incident classification, reporting, communication |
| Digital Operational Resilience Testing | 4 controls | Testing programme, threat-led penetration testing |
| ICT Third-Party Risk | 4 controls | Third-party oversight, concentration risk, exit strategies |
| Information Sharing | 3 controls | Threat intelligence sharing, cooperation |

---

## 3. Managing Controls

1. Navigate to **DORA** from the Compliance section in the sidebar.
2. Each control shows: ID, description, chapter, status, evidence status, and last review date.
3. Click a control to view details, add evidence, and update status.

---

## 4. Related Documents

- SOP: SOC 2 Type II
- SOP: Compliance Vault
- SOP: ISO Audit Management`
});

// 8. Country Risk Register & Geo Intel Map
await createSop({
  title: "Country Risk Register and Geo Intel Map — Standard Operating Procedure",
  category: "General",
  sopType: "sop",
  toolKey: "country_risk",
  estimatedMinutes: 20,
  tags: "country risk,geo intel,map,travel advisory,risk register,choropleth",
  content: `# Country Risk Register and Geo Intel Map — Standard Operating Procedure
**Version:** 1.0
**Owner:** Intelligence Operations
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All analysts and risk managers

---

## 1. Purpose

The Country Risk Register provides risk profiles for 50 countries with risk scores, travel advisories, and regional risk aggregation. The Geo Intel Map provides a visual choropleth representation with drill-down capability. This SOP defines how to use these tools for risk assessment and travel planning.

---

## 2. Country Risk Register

1. Navigate to **Country Risk** from the sidebar.
2. The register displays all 50 countries with: risk score (1–10), risk level (Low/Medium/High/Critical), travel advisory status, and last updated date.
3. Click any country to view the full risk profile including: political stability, security environment, economic indicators, health risks, and infrastructure.
4. Use filters to view countries by risk level or region.

---

## 3. Geo Intel Map

1. Navigate to **Geo Intel Map** from the sidebar.
2. The choropleth map colour-codes countries by risk level.
3. Click any country on the map to drill down to its risk profile.
4. The map supports zoom and pan for regional analysis.

---

## 4. Using in Reports

Country risk data can be referenced in Risk Assessment (RA) reports:
1. When writing a travel or event risk assessment, reference the Country Risk Register for the relevant country.
2. The AI investigation pipeline automatically includes country risk data when relevant.

---

## 5. Related Documents

- SOP: Risk Assessment Reports
- SOP: RAZOR Intelligence`
});

// 9. Entity Register & Entity Graph
await createSop({
  title: "Entity Register and Entity Graph — Standard Operating Procedure",
  category: "General",
  sopType: "sop",
  toolKey: "entity_register",
  estimatedMinutes: 20,
  tags: "entity,register,graph,network,relationships,mapping,visualisation",
  content: `# Entity Register and Entity Graph — Standard Operating Procedure
**Version:** 1.0
**Owner:** Intelligence Operations
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All analysts tracking entities and relationships

---

## 1. Purpose

The Entity Register tracks persons, organisations, and other entities of interest. The Entity Graph provides a network visualisation of relationships between entities. This SOP defines how to manage entities and use the graph for analysis.

---

## 2. Entity Register

1. Navigate to **Entity Register** from the sidebar.
2. Click **+ Add Entity** to create a new entry.
3. Enter: name, type (person, organisation, vessel, location), description, and risk level.
4. Add relationships to other entities (associate, subsidiary, director, beneficial owner, etc.).
5. Entities can be linked to cases, reports, and watchlist entries.

---

## 3. Entity Graph

1. Navigate to **Entity Graph** from the sidebar.
2. The graph displays all entities and their relationships as a network diagram.
3. Click any node to view entity details.
4. Use the graph to identify hidden connections and relationship patterns.
5. The graph supports zoom, pan, and filtering by entity type.

---

## 4. Related Documents

- SOP: Case Management
- SOP: RAZOR Intelligence
- SOP: Due Diligence Reports`
});

// 10. Notification Centre
await createSop({
  title: "Notification Centre — Standard Operating Procedure",
  category: "General",
  sopType: "sop",
  toolKey: "notifications",
  estimatedMinutes: 10,
  tags: "notifications,alerts,bell,mentions,read,unread",
  content: `# Notification Centre — Standard Operating Procedure
**Version:** 1.0
**Owner:** Platform Engineering
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All users

---

## 1. Purpose

The Notification Centre provides in-app notifications for @mentions, SLA alerts, escalations, and system events. This SOP defines how to use the notification system.

---

## 2. Accessing Notifications

1. Click the **bell icon** in the sidebar header.
2. A red badge shows the count of unread notifications.
3. The notification panel displays all notifications with timestamps.

---

## 3. Notification Types

| Type | Trigger |
|------|---------|
| @Mention | Someone tagged you in a case comment |
| SLA Alert | A case is approaching or has breached its SLA deadline |
| Escalation | A case or RAZOR item has been escalated |
| Assignment | A case has been assigned to you |
| System | Platform updates, job failures, security events |

---

## 4. Managing Notifications

- Click a notification to navigate to the relevant page.
- Click **Mark as Read** to clear the unread badge.
- Click **Delete** to remove a notification.
- Notification preferences can be configured in user settings.

---

## 5. Related Documents

- SOP: Case Management
- SOP: Analyst Routines`
});

// 11. Activity Log & Security Events
await createSop({
  title: "Activity Log and Security Events — Standard Operating Procedure",
  category: "Security",
  sopType: "sop",
  toolKey: "activity_log",
  estimatedMinutes: 15,
  tags: "activity log,audit trail,security events,login,tracking",
  content: `# Activity Log and Security Events — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** April 2026
**Classification:** Internal Use Only — Admin Access Required
**Applies To:** Administrators and security officers

---

## 1. Purpose

TriveraCore maintains two audit systems: the Activity Log (tracks all user actions) and Security Events (tracks authentication and security-related events). This SOP defines how to use these systems for audit and security monitoring.

---

## 2. Activity Log

1. Navigate to **Activity Log** from the sidebar.
2. The log shows all user actions with: timestamp, user, action type, target, and details.
3. Use filters to narrow by user, action type, date range, or module.
4. The activity log is immutable — entries cannot be edited or deleted.

---

## 3. Security Events

1. Navigate to **Security Log** from the sidebar.
2. Security events include: login attempts (successful and failed), session creation, password changes, role changes, and suspicious activity.
3. Each event shows: timestamp, user, event type, IP address, user agent, and outcome.
4. Failed login attempts are highlighted for investigation.

---

## 4. Related Documents

- SOP: Admin Console
- SOP: Identity Governance`
});

// 12. Report PDF and Google Docs Export
await createSop({
  title: "Report Export (PDF and Google Docs) — Working Instruction",
  category: "Reports",
  sopType: "wi",
  toolKey: "report_export",
  estimatedMinutes: 10,
  tags: "export,pdf,google docs,reports,download",
  content: `# Report Export (PDF and Google Docs) — Working Instruction
**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All analysts who export reports

---

## 1. Purpose

This working instruction covers how to export reports from TriveraCore to PDF and Google Docs formats.

---

## 2. PDF Export

1. Open any completed report (ORP, DDRS, IR, RA, FCR, Crypto).
2. Click the **Export to PDF** button in the report header.
3. The system generates a formatted PDF server-side.
4. The PDF downloads automatically to your browser.

---

## 3. Google Docs Export

1. Open any completed report.
2. Click the **Export to Google Docs** button.
3. The report is formatted and pushed to Google Docs.
4. A link to the Google Doc is provided — click to open.
5. The export is logged in the Recent Exports panel (Reports sidebar).

---

## 4. Batch Export

1. Navigate to **Reports > Recent Exports** in the sidebar.
2. Select multiple reports using the checkboxes.
3. Click **Open Selected** to open all selected reports in new tabs.
4. The batch operation is logged.

---

## 5. Related Documents

- All report-specific SOPs
- SOP: Case Management`
});

// 13. Projects & Task Management
await createSop({
  title: "Projects and Task Management — Standard Operating Procedure",
  category: "Operations",
  sopType: "sop",
  toolKey: "projects",
  estimatedMinutes: 20,
  tags: "projects,tasks,kanban,milestones,assignment,tracking",
  content: `# Projects and Task Management — Standard Operating Procedure
**Version:** 1.0
**Owner:** Operations
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All team members managing projects

---

## 1. Purpose

The Projects module provides Kanban-style project management with task assignment, milestone tracking, and progress monitoring. This SOP defines how to create and manage projects.

---

## 2. Creating a Project

1. Navigate to **Projects** from the sidebar.
2. Click **+ New Project**.
3. Enter: project name, description, start date, target completion date, and team members.
4. Click **Create**.

---

## 3. Managing Tasks

1. Open a project to view the Kanban board.
2. Tasks are organised in columns: To Do, In Progress, Review, Done.
3. Click **+ Add Task** to create a new task.
4. Assign the task to a team member, set priority and due date.
5. Drag tasks between columns to update status.

---

## 4. Milestones

1. Click **Milestones** tab within a project.
2. Add milestones with target dates.
3. Link tasks to milestones for progress tracking.
4. The milestone progress bar shows completion percentage.

---

## 5. Related Documents

- SOP: Case Management
- SOP: Hours Tracking`
});

// 14. Intel Collection Plans
await createSop({
  title: "Intel Collection Plans — Standard Operating Procedure",
  category: "Monitoring",
  sopType: "sop",
  toolKey: "intel_collection",
  estimatedMinutes: 25,
  tags: "intel,collection,plan,requirements,intelligence,gathering",
  content: `# Intel Collection Plans — Standard Operating Procedure
**Version:** 1.0
**Owner:** Intelligence Operations
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** Intelligence analysts and collection managers

---

## 1. Purpose

Intel Collection Plans define structured intelligence gathering requirements. Each plan contains collection requirements, sources, methods, and timelines. This SOP defines how to create and manage collection plans.

---

## 2. Creating a Collection Plan

1. Navigate to **Intel Collection Plans** from the sidebar.
2. Click **+ New Plan**.
3. Enter: plan name, objective, priority, and timeframe.
4. Add collection requirements — each requirement specifies: what information is needed, potential sources, collection method, and deadline.

---

## 3. Managing Requirements

1. Open a collection plan to view its requirements.
2. Each requirement shows: status (Open, In Progress, Collected, Validated), assigned analyst, and deadline.
3. Update requirement status as intelligence is gathered.
4. Attach collected intelligence to the requirement.

---

## 4. Related Documents

- SOP: RAZOR Intelligence
- SOP: Monitoring Searches
- SOP: Case Management`
});

// 15. MCA/RCSA Attestation
await createSop({
  title: "MCA/RCSA Attestation — Standard Operating Procedure",
  category: "Compliance",
  sopType: "sop",
  toolKey: "mca_rcsa",
  estimatedMinutes: 30,
  tags: "mca,rcsa,risk control,self assessment,attestation,compliance",
  content: `# MCA/RCSA Attestation — Standard Operating Procedure
**Version:** 1.0
**Owner:** Compliance
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All team members completing risk control self-assessments

---

## 1. Purpose

The MCA/RCSA (Management Control Assessment / Risk Control Self-Assessment) module enables teams to assess and attest to the effectiveness of their risk controls. This SOP defines the attestation process.

---

## 2. Attestation Process

1. Navigate to **MCA/RCSA** from the Compliance section in the sidebar.
2. Review the list of controls assigned to your team.
3. For each control, assess: effectiveness (Effective, Partially Effective, Not Effective), evidence availability, and any gaps.
4. Add comments and evidence for each assessment.
5. Submit the attestation for review.

---

## 3. Review and Approval

1. Managers review submitted attestations.
2. Approve or return for revision with comments.
3. Approved attestations are recorded in the compliance register.

---

## 4. Related Documents

- SOP: SOC 2 Type II
- SOP: DORA Compliance
- SOP: Compliance Vault`
});

// 16. LMS / Training Plans
await createSop({
  title: "Learning Management System (LMS) — Standard Operating Procedure",
  category: "General",
  sopType: "sop",
  toolKey: "lms",
  estimatedMinutes: 20,
  tags: "lms,training,courses,enrollment,completion,learning",
  content: `# Learning Management System (LMS) — Standard Operating Procedure
**Version:** 1.0
**Owner:** Training & Development
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All team members

---

## 1. Purpose

The LMS provides course management, enrollment tracking, and completion monitoring. Courses are built from SOPs and working instructions to provide practical, task-focused training. This SOP defines how to use the LMS.

---

## 2. Accessing Courses

1. Navigate to **Training Portal** from the sidebar.
2. View available courses organised by category.
3. Each course shows: title, description, estimated duration, and completion status.

---

## 3. Enrollment and Completion

1. Click **Enroll** on any course to begin.
2. Complete the course materials (SOP reading, working instructions, practical exercises).
3. Mark each section as complete.
4. The system tracks your progress and records completion dates.

---

## 4. Training Plans

Managers can create training plans:
1. Navigate to **Training Plans** in the Training Portal.
2. Create a plan with: name, description, required courses, and deadline.
3. Assign the plan to team members.
4. Track completion progress on the plan dashboard.

---

## 5. Related Documents

- SOP: Analyst Routines
- All module-specific SOPs (used as course content)`
});

// 17. Compliance Calendar
await createSop({
  title: "Compliance Calendar — Standard Operating Procedure",
  category: "Compliance",
  sopType: "sop",
  toolKey: "compliance_calendar",
  estimatedMinutes: 15,
  tags: "compliance,calendar,events,scheduling,ics,reminders,deadlines",
  content: `# Compliance Calendar — Standard Operating Procedure
**Version:** 1.0
**Owner:** Compliance
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** Compliance officers and audit managers

---

## 1. Purpose

The Compliance Calendar provides scheduling and tracking for compliance-related events including audits, reviews, certifications, and regulatory deadlines. This SOP defines how to use the calendar.

---

## 2. Viewing the Calendar

1. Navigate to **Compliance Calendar** from the sidebar.
2. The calendar displays events in month, year, or list view.
3. Events are colour-coded by type: audits (blue), reviews (green), deadlines (red), certifications (purple).

---

## 3. Creating Events

1. Click **+ New Event** or click a date on the calendar.
2. Enter: title, type, date/time, description, and assigned team.
3. Set reminders (1 day, 1 week, 1 month before).
4. Click **Save**.

---

## 4. ICS Export

1. Click **Export to ICS** to download the calendar in ICS format.
2. Import the ICS file into your preferred calendar application (Outlook, Google Calendar, etc.).

---

## 5. Related Documents

- SOP: SOC 2 Type II
- SOP: DORA Compliance
- SOP: ISO Audit Management`
});

// 18. Service Requests
await createSop({
  title: "Service Requests — Standard Operating Procedure",
  category: "Operations",
  sopType: "sop",
  toolKey: "service_requests",
  estimatedMinutes: 15,
  tags: "service requests,submissions,tracking,status,intake",
  content: `# Service Requests — Standard Operating Procedure
**Version:** 1.0
**Owner:** Operations
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All team members submitting or managing service requests

---

## 1. Purpose

The Service Request Portal provides a structured intake process for new work requests. Requests are tracked from submission through to completion. This SOP defines how to submit and manage service requests.

---

## 2. Submitting a Request

1. Navigate to **Service Requests** from the sidebar.
2. Click **+ New Request**.
3. Complete the form: title, type (Due Diligence, Investigation, Risk Assessment, Monitoring, Other), priority, description, and requester details.
4. Click **Submit**. The request is assigned a reference number.

---

## 3. Request Lifecycle

| Status | Description |
|--------|-------------|
| Submitted | Request received and pending review |
| Accepted | Request approved and assigned to an analyst |
| In Progress | Work has begun |
| Completed | Deliverables ready |
| Closed | Request fully resolved |

---

## 4. Converting to a Case

Once a service request is accepted:
1. Click **Convert to Case** on the request.
2. The request details are pre-populated into a new CMS case.
3. The case is linked to the original service request for traceability.

---

## 5. Related Documents

- SOP: Case Management
- SOP: Analyst Routines`
});

// 19. GDPR DPIA (standalone)
await createSop({
  title: "GDPR Data Protection Impact Assessment (DPIA) — Standard Operating Procedure",
  category: "Compliance",
  sopType: "sop",
  toolKey: "gdpr_dpia",
  estimatedMinutes: 30,
  tags: "gdpr,dpia,data protection,impact assessment,privacy,review",
  content: `# GDPR Data Protection Impact Assessment (DPIA) — Standard Operating Procedure
**Version:** 1.0
**Owner:** Data Protection
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** Data Protection Officers, compliance teams, and project managers

---

## 1. Purpose

A Data Protection Impact Assessment (DPIA) is required under GDPR Article 35 for processing activities that are likely to result in a high risk to individuals' rights and freedoms. TriveraCore's DPIA module provides a structured assessment workflow with automated review stages. This SOP defines the complete DPIA process.

---

## 2. When a DPIA Is Required

A DPIA must be conducted when:
- Introducing new data processing activities involving personal data.
- Using new technologies that process personal data.
- Large-scale processing of special category data.
- Systematic monitoring of public areas.
- Automated decision-making with legal or significant effects.

---

## 3. Creating a DPIA

1. Navigate to **GDPR > DPIA** from the sidebar.
2. Click **+ New DPIA**.
3. Complete the assessment sections:
   - **Processing Description** — what data is processed, why, and how.
   - **Necessity and Proportionality** — legal basis and data minimisation.
   - **Risk Assessment** — identify risks to data subjects.
   - **Mitigation Measures** — controls to reduce identified risks.
   - **Consultation** — whether supervisory authority consultation is needed.

---

## 4. Review Stages

The DPIA module includes two automated review stages:

### 4.1 DPO Review
1. After submission, the DPIA is routed to the Data Protection Officer.
2. The DPO reviews the assessment and either approves or returns for revision.
3. Automated reminders are sent if the review is not completed within the configured timeframe.

### 4.2 Legal Review
1. After DPO approval, the DPIA is routed to legal counsel.
2. Legal reviews for regulatory compliance and advises on any additional requirements.
3. The review decision is recorded with rationale and timestamp.

---

## 5. Related Documents

- SOP: GDPR Compliance
- SOP: Data Classification
- SOP: Compliance Vault`
});

// 20. GDPR Breach Register (standalone)
await createSop({
  title: "GDPR Breach Register — Standard Operating Procedure",
  category: "Compliance",
  sopType: "sop",
  toolKey: "gdpr_breach",
  estimatedMinutes: 20,
  tags: "gdpr,breach,register,notification,72 hours,data breach,incident",
  content: `# GDPR Breach Register — Standard Operating Procedure
**Version:** 1.0
**Owner:** Data Protection
**Last Reviewed:** April 2026
**Classification:** Internal Use Only
**Applies To:** All team members who identify or manage data breaches

---

## 1. Purpose

The GDPR Breach Register provides a structured process for logging, assessing, and managing personal data breaches in compliance with GDPR Article 33 (72-hour notification requirement). This SOP defines the breach management process.

---

## 2. Logging a Breach

1. Navigate to **GDPR > Breach Register** from the sidebar.
2. Click **+ Log Breach**.
3. Enter: breach description, date/time discovered, data categories affected, estimated number of data subjects, severity assessment, and root cause.
4. The system timestamps the entry and starts the 72-hour notification clock.

---

## 3. Breach Assessment

Within 72 hours of discovery:
1. Assess whether the breach requires notification to the supervisory authority.
2. Assess whether data subjects need to be notified (high risk to rights and freedoms).
3. Document the assessment rationale in the breach record.
4. If notification is required, record the notification date and recipient.

---

## 4. Containment and Remediation

1. Document containment actions taken.
2. Record remediation steps to prevent recurrence.
3. Update the breach status as actions are completed.
4. Close the breach record when all actions are complete.

---

## 5. Related Documents

- SOP: GDPR Compliance
- SOP: Security Log
- SOP: Activity Log`
});

// 21. API Key Management
await createSop({
  title: "API Key Management — Standard Operating Procedure",
  category: "General",
  sopType: "sop",
  toolKey: "api_keys",
  estimatedMinutes: 15,
  tags: "api,keys,generation,rotation,usage,tracking,security",
  content: `# API Key Management — Standard Operating Procedure
**Version:** 1.0
**Owner:** Platform Engineering
**Last Reviewed:** April 2026
**Classification:** Internal Use Only — Admin Access Required
**Applies To:** Administrators managing API integrations

---

## 1. Purpose

TriveraCore provides API key management for external integrations. This SOP defines how to generate, rotate, and monitor API keys.

---

## 2. Generating a Key

1. Navigate to **Admin > API Keys**.
2. Click **Generate Key**.
3. Enter: key name, description, and expiry date.
4. The key is displayed once — copy it immediately and store securely.
5. The key cannot be retrieved after this screen is closed.

---

## 3. Key Rotation

1. Generate a new key with the same permissions.
2. Update the external integration with the new key.
3. Verify the integration works with the new key.
4. Revoke the old key.

---

## 4. Usage Monitoring

- The API Keys page shows request counts per key.
- Monitor for unusual activity (spikes in usage, requests from unknown IPs).
- Revoke compromised keys immediately.

---

## 5. Related Documents

- SOP: Admin Console
- SOP: Security Log`
});

// 22. Job Monitor
await createSop({
  title: "Job Monitor — Standard Operating Procedure",
  category: "General",
  sopType: "sop",
  toolKey: "job_monitor",
  estimatedMinutes: 15,
  tags: "jobs,monitor,background,scheduler,cron,interval,automation",
  content: `# Job Monitor — Standard Operating Procedure
**Version:** 1.0
**Owner:** Platform Engineering
**Last Reviewed:** April 2026
**Classification:** Internal Use Only — Admin Access Required
**Applies To:** Administrators monitoring platform health

---

## 1. Purpose

TriveraCore runs 22 background jobs that handle automated tasks such as SLA monitoring, feed polling, compliance scanning, and notification delivery. The Job Monitor provides visibility into all registered jobs. This SOP defines how to use the Job Monitor.

---

## 2. Accessing the Job Monitor

1. Navigate to **Admin** from the sidebar.
2. Click the **Job Monitor** tab.

---

## 3. Job Information

Each job displays:
- **Name** — descriptive job name.
- **Category** — compliance, monitoring, intelligence, notifications, or maintenance.
- **Schedule** — interval (e.g., every 5 minutes) or cron expression.
- **Last Run** — timestamp of the most recent execution.
- **Duration** — how long the last run took.
- **Status** — success or error.
- **Run Count** — total number of executions.
- **Error Count** — total number of failures.
- **Next Run** — when the job will run next.

---

## 4. Troubleshooting

- If a job shows repeated errors, check the error details by clicking the job.
- Common issues: database connectivity, external API timeouts, SMTP configuration.
- Jobs automatically retry on the next scheduled interval.

---

## 5. Key Jobs

| Job | Interval | Purpose |
|-----|----------|---------|
| SLA Breach Scanner | 5 min | Check cases approaching SLA deadlines |
| RAZOR Feed Poller | 5 min | Poll external OSINT feeds |
| RSS Feed Poller | 15 min | Poll RSS feeds for new items |
| Retention Scanner | 24 hr | Flag records exceeding retention periods |
| Compliance Digest | 24 hr | Generate daily compliance summary |
| Email Drip Processor | 2 min | Process email queue (requires SMTP) |

---

## 6. Related Documents

- SOP: Admin Console
- SOP: System Health`
});

console.log("\n=== NEW SOP CREATION COMPLETE ===\n");

// Final count
const [finalCount] = await conn.execute("SELECT COUNT(*) as total FROM sops WHERE deletedAt IS NULL");
console.log(`Total SOPs after update: ${finalCount[0].total}`);

await conn.end();
console.log("Done.");
