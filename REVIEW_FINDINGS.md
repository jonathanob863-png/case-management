# TriveraCore — Comprehensive Site Review: Automation & Enhancement Opportunities

**Date:** 14 April 2026  
**Scope:** Full codebase review of the Team Operations Portal (175 pages, 98 routers, 135 DB tables, 215K+ lines of TypeScript)

---

## Executive Summary

TriveraCore is a deeply featured intelligence operations platform with **2,139 completed feature items**, 17 managed background jobs, 35+ public API integrations, and comprehensive workspace coverage across Case Management, RAZOR Intelligence, Executive Protection, Financial Intelligence, Investigations, Compliance, and Operations. The platform already has strong automation foundations including SLA breach monitoring, cadence-based case creation, scheduled reporting, and AI-assisted analysis across all major modules.

This review identifies **high-impact automation and enhancement opportunities** that would further reduce manual work, improve data flow between modules, and strengthen the platform's operational intelligence capabilities.

---

## 1. Cross-Module Automation Gaps

### 1.1 Playbook → Case Auto-Creation
**Current state:** Investigation Playbooks run as standalone sessions with no link back to Case Management.  
**Enhancement:** When a playbook session completes, offer a "Create Case from Findings" button that:
- Auto-populates case title, description, and priority from the playbook report
- Attaches the generated report as case evidence
- Links the entity/subject to the case's entity register entry
- Pre-fills the service type based on the playbook category (e.g., STRIDE → Threat Assessment, Due Diligence → DD case)

### 1.2 STIX Feed → Detection Engine → Case Pipeline
**Current state:** STIX feeds are ingested and displayed, and the Detection Engine has rules/alerts, but there is no automated pipeline connecting IoC matches to case creation.  
**Enhancement:** Wire a background job that:
- Runs detection rules against new STIX indicators every 15 minutes
- Auto-creates RAZOR escalations for high-confidence matches
- Optionally auto-creates cases for critical severity matches
- Enriches matched IoCs with the existing public API functions (VirusTotal, AbuseIPDB, Shodan equivalents via the 35+ API library)

### 1.3 Entity Register → Continuous Enrichment
**Current state:** Entity data is manually entered. No scheduled re-enrichment.  
**Enhancement:** Add a cadence-based entity enrichment job:
- Re-run OpenCorporates, sanctions screening, and adverse media checks on all active entities weekly
- Flag changes (new filings, sanctions hits, negative news) as entity alerts
- Surface alerts on the Entity Graph and in the notification centre

### 1.4 Watchlist → Automated Alert Workflow
**Current state:** Watchlist entries exist but lack automated scanning against incoming data.  
**Enhancement:** Connect watchlist subjects to:
- RAZOR OSINT feed ingestion (match against RSS/news items)
- STIX feed IoC matching
- Case creation triggers when a watchlist hit exceeds a configurable threshold

---

## 2. Workflow Automation Enhancements

### 2.1 Case Stage Transition Hooks
**Current state:** Case stage transitions are logged but don't trigger automated actions beyond notifications.  
**Enhancement:** Add configurable workflow hooks per stage transition:
- **New → In Progress:** Auto-assign analyst based on Smart Assign algorithm (already built) + auto-launch playbook for the case's service type
- **In Progress → QC:** Auto-run AI quality check on the case report, flag gaps
- **QC → Complete:** Auto-archive after retention period, auto-generate closure summary via LLM
- **Any → Escalated:** Auto-notify RAZOR dashboard + create escalation record + trigger workspace integrations (Slack/Teams/Email)

### 2.2 Report Auto-Generation on Case Completion
**Current state:** Case-to-Report flow exists but requires manual initiation.  
**Enhancement:** When a case reaches "Complete" status with sufficient data:
- Auto-generate a draft report using the agentic pipeline (already built for all report types)
- Attach to the case and notify the assigned analyst for review
- Pre-fill the report with all case notes, evidence, and enrichment data

### 2.3 Scheduled Entity Risk Re-Assessment
**Current state:** Country Risk Assessments are manual.  
**Enhancement:** Add a monthly scheduled job that:
- Re-runs country risk scoring for all countries with active cases or monitored entities
- Compares scores against previous month
- Generates a "Risk Landscape Change Report" and sends via notifyOwner
- Flags any countries that crossed risk thresholds

---

## 3. AI-Powered Automation Opportunities

### 3.1 Auto-Classification of Incoming Intelligence
**Current state:** RSS feeds and OSINT items are ingested but require manual triage.  
**Enhancement:** Add an LLM classification layer to the RSS feed ingestion pipeline:
- Auto-tag incoming items with threat categories (cyber, physical, financial, reputational)
- Auto-assign severity (critical/high/medium/low) based on content analysis
- Auto-route to relevant workspace (RAZOR for threats, Compliance for regulatory, Financial for sanctions)
- Flag items matching active case subjects or watchlist entries

### 3.2 Predictive SLA Breach Warning
**Current state:** SLA breach detection runs every 15 minutes and alerts when breaches occur.  
**Enhancement:** Add a predictive layer:
- Analyse case velocity (time per stage) and predict which cases will breach SLA 24-48 hours before it happens
- Send "at risk" warnings with suggested actions (reassign, escalate, request extension)
- Display a "SLA Risk Heatmap" on the Case Dashboard

### 3.3 AI-Powered Weekly Intelligence Brief
**Current state:** Weekly recap is generated for T&D tasks.  
**Enhancement:** Expand to a comprehensive "Weekly Intelligence Brief" that:
- Summarises all RAZOR escalations, new threats, and resolved incidents
- Highlights key entity changes and watchlist hits
- Provides a sentiment analysis of the week's intelligence landscape
- Auto-generates executive talking points for leadership briefings
- Exports to Google Slides (infrastructure already exists for RAZOR shift brief export)

### 3.4 Smart Search Suggestions
**Current state:** Search Builder is manual.  
**Enhancement:** Based on the current case or investigation context:
- Auto-suggest relevant searches from the 35+ API library
- Pre-populate search parameters from case/entity metadata
- Show "Searches You Haven't Run Yet" recommendations based on the playbook methodology

---

## 4. Integration & Connectivity Enhancements

### 4.1 Bi-Directional Workspace Integration Events
**Current state:** Workspace integrations (Slack/Teams/Google Chat/Email) send outbound notifications for 11 event types.  
**Enhancement:** Add inbound webhook handlers:
- Receive Slack/Teams commands to update case status, add notes, or trigger searches
- Parse email replies to case notifications and auto-add as case comments
- Support "/triveracore" slash commands for quick case lookup and status updates

### 4.2 Stakeholder Portal Auto-Updates
**Current state:** Stakeholder portals exist but require manual content curation.  
**Enhancement:** Auto-populate stakeholder portal sections:
- Pull relevant case summaries (sanitised) based on the stakeholder's access scope
- Auto-update risk dashboards with latest country/entity risk scores
- Schedule periodic stakeholder reports (weekly/monthly) with configurable content sections

### 4.3 Training Auto-Assignment
**Current state:** Training portal has courses and quizzes but no auto-assignment.  
**Enhancement:** Trigger training assignments based on:
- New team member onboarding (auto-assign core courses)
- Role changes (assign role-specific training)
- Compliance audit findings (assign remediation training)
- Certification expiry (auto-assign renewal courses 30 days before expiry)

---

## 5. Data Quality & Operational Improvements

### 5.1 Drizzle ORM Migration (Deferred but High-Value)
**Current state:** Many routers still use raw SQL queries. The todo.md lists 20+ routers pending migration.  
**Impact:** Migrating to Drizzle ORM would:
- Enforce type safety across all database operations
- Enable automatic tenant scoping (preventing cross-tenant data leaks)
- Simplify maintenance and reduce SQL injection risk
- Recommendation: Prioritise the 5 most-used routers first (cms, razor, securityInvestigator, compliance, isoAudit)

### 5.2 Test Coverage Expansion
**Current state:** 47 test files with 1,035 tests (all passing). Strong coverage on core modules.  
**Gap:** Several high-value routers lack dedicated tests:
- `caseWorkflow.ts` — critical business logic for case stage transitions
- `detectionEngine.ts` — automated threat detection rules
- `financialInvestigations.ts` — financial crime workflows
- `kycAml.ts` — compliance-critical KYC/AML procedures
- `workspaceIntegrations.ts` — notification delivery reliability

### 5.3 SMTP Configuration for Full Email Delivery
**Current state:** SMTP env vars are defined but not configured. Email notifications fall back to notifyOwner.  
**Enhancement:** Once SMTP is configured, enable:
- Direct email delivery for case alerts, SLA warnings, and escalations
- Password reset flow (already built, awaiting SMTP)
- Scheduled report delivery to distribution lists
- @mention email notifications (infrastructure already built)

---

## 6. UI/UX Automation Enhancements

### 6.1 Contextual Quick Actions
**Enhancement:** Add a "Quick Actions" panel to each workspace that suggests the most relevant next action:
- Case Management: "3 cases approaching SLA — Review now"
- RAZOR: "5 unread escalations — Triage"
- Compliance: "2 audits overdue — Schedule"
- Scorecard: "This week's metrics not yet logged — Log now"

### 6.2 Dashboard Auto-Refresh with Change Highlighting
**Current state:** RAZOR has auto-refresh. Other dashboards are static.  
**Enhancement:** Add configurable auto-refresh to all dashboards with:
- Visual highlighting of changed values since last refresh
- Configurable refresh interval per dashboard
- "Changes since you last visited" summary on dashboard load

### 6.3 Bulk Operations Across Modules
**Enhancement:** Add bulk action capabilities:
- Bulk case reassignment (select multiple cases → reassign to analyst)
- Bulk entity enrichment (select entities → run all available API checks)
- Bulk report generation (select cases → generate reports for all)
- Bulk archive (select completed items → archive with retention tagging)

---

## 7. Priority Recommendations (Ranked by Impact)

| Priority | Enhancement | Effort | Impact |
|----------|-------------|--------|--------|
| **P1** | Playbook → Case auto-creation | Low | High — connects investigation methodology to case management |
| **P1** | Auto-classification of incoming intelligence | Medium | High — reduces manual triage by 60-80% |
| **P1** | Case stage transition hooks | Medium | High — automates the most common manual workflows |
| **P2** | STIX Feed → Detection → Case pipeline | Medium | High — creates automated threat response |
| **P2** | Entity continuous enrichment | Low | Medium — keeps entity data current without manual effort |
| **P2** | Predictive SLA breach warning | Medium | Medium — prevents breaches before they happen |
| **P3** | Smart search suggestions | Low | Medium — improves analyst efficiency |
| **P3** | AI weekly intelligence brief | Medium | Medium — saves 2-3 hours of manual report writing |
| **P3** | Bi-directional workspace integrations | High | Medium — enables workflow from Slack/Teams |
| **P4** | Training auto-assignment | Low | Low — nice-to-have for onboarding |
| **P4** | Dashboard auto-refresh | Low | Low — quality-of-life improvement |

---

## 8. Current Automation Inventory (Already Built)

For reference, these automated systems are already operational:

| System | Frequency | Description |
|--------|-----------|-------------|
| SLA Breach Scanner | Every 15 min | Checks cases approaching/exceeding SLA deadlines |
| 2nd-Tier SLA Escalation | Every 30 min | Escalates unresolved SLA breaches to management |
| Cadence Work Scheduler | Every 10 min | Auto-creates recurring cases from templates |
| RSS Feed Ingestion | Every 30 min | Polls configured RSS feeds for new intelligence |
| Threat Intel Poller | Every 30 min | Polls OTX and NVD for new threat indicators |
| Regulatory Change Monitor | Every 60 min | Scans for regulatory updates |
| Weekly Recap Generator | Friday 17:00 | Auto-generates T&D weekly summary |
| Monthly Compliance Report | 1st of month | Sends compliance status report |
| Weekly Performance Report | Monday 08:00 | Sends team performance metrics |
| Monthly Performance Report | 1st of month | Sends monthly performance summary |
| SOP Expiry Digest | Monday 08:00 | Alerts on SOPs approaching review date |
| Daily SOP Review Reminder | Daily 08:00 | Reminds reviewers of pending SOP reviews |
| ISO Audit Overdue Scan | Daily | Flags overdue corrective actions |
| GDPR Auto-Purge | Daily | Purges data past retention period |
| Soft-Delete Purge | Daily 02:30 | Hard-deletes records past 90-day soft-delete |
| Compliance Webhook Retry | Every 5 min | Retries failed webhook deliveries |
| Calendar Reminder | Every 30 min | Sends upcoming calendar event reminders |

---

*This review covers the full codebase as synced to GitHub. All 1,035 tests pass. The platform is feature-rich with strong automation foundations — the recommendations above focus on connecting existing capabilities into tighter automated workflows.*
