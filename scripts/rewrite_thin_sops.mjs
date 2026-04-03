import mysql from 'mysql2/promise';

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const rewrites = [
  {
    title: 'Case Management Intake & Triage Procedure',
    version: '2.5',
    content: `# Case Management Intake & Triage Procedure
**Version:** 2.5 | **Category:** Case Management | **Owner:** Senior Operations Manager

---

## 1. Purpose
This procedure governs the intake, classification, and triage of all new cases submitted to the operations team via the TriveraCore Case Management system. It ensures every case is correctly categorised, assigned, and actioned within defined service level timelines.

---

## 2. Scope
Applies to all analysts, coordinators, and managers handling case intake across all regions (EMEA, APAC, MPK). Covers cases originating from: Service Request Portal, direct client referrals, RAZOR escalations, HR/Legal referrals, and internal escalations.

---

## 3. Case Intake Channels

| Channel | Entry Point in TriveraCore | Initial Owner |
|---|---|---|
| Service Request Portal | Cases → New (auto-created) | Duty Coordinator |
| RAZOR Escalation | RAZOR → Escalate → Case | Escalating Analyst |
| HR / Legal Referral | Cases → New → Source: Internal | SOM |
| Client Direct | Cases → New → Source: Client | Account Lead |
| Internal Escalation | Cases → Escalate from existing | Case Owner |

---

## 4. Triage Classification

### 4.1 Priority Matrix

| Priority | Criteria | SLA — First Action | SLA — Resolution |
|---|---|---|---|
| **P1 — Critical** | Active threat to personnel, imminent legal risk, regulatory breach in progress | 15 minutes | 4 hours |
| **P2 — High** | Significant reputational risk, active investigation with time pressure | 2 hours | 24 hours |
| **P3 — Medium** | Ongoing monitoring required, no immediate threat | 4 hours | 5 business days |
| **P4 — Low** | Background research, no deadline | Next business day | 15 business days |

### 4.2 Case Type Classification

- **Due Diligence (DD):** Pre-hire, pre-partnership, or periodic review screening
- **Investigation (INV):** Active misconduct, fraud, or security incident investigation
- **Monitoring (MON):** Ongoing subject or entity monitoring with periodic reporting
- **Risk Assessment (RA):** Threat or vulnerability assessment for a person, location, or asset
- **Online Risk Profile (ORP):** Digital footprint analysis for executive protection or screening
- **Financial Crime (FCR):** AML, sanctions, or financial fraud investigation

---

## 5. Intake Procedure — Step by Step

### Step 1: Receive and Log the Case
1. Navigate to **Cases → New Case** in TriveraCore
2. Enter: Case title, client/requestor name, case type, source channel
3. Set initial priority based on the triage matrix above
4. Attach any intake documents (referral email, brief, supporting evidence)
5. Set **Due Date** based on SLA for the assigned priority

### Step 2: Initial Assessment (within 30 minutes of intake)
1. Review all intake documents provided
2. Confirm case type is correctly classified — amend if required
3. Check for **duplicate cases**: search by subject name and client before proceeding
4. If duplicate found: link cases using the "Related Cases" field and notify original case owner
5. Check subject against **Watchlist** — flag any existing entries to SOM immediately

### Step 3: Assign the Case
1. Assess current team workload via **Workload View** on the Hub dashboard
2. Assign to the most appropriate analyst based on: availability, regional expertise, case type specialisation
3. If no analyst available within SLA window: escalate to SOM for surge resource
4. Notify assigned analyst via the @mention feature in the case notes

### Step 4: Kickoff Actions
1. Assigned analyst acknowledges case within 1 hour of assignment
2. Analyst reviews intake brief and confirms scope with requestor if unclear
3. Analyst creates initial **Case Plan** in the notes field: key sources, methodology, milestones
4. Set case status to **In Progress**

---

## 6. Escalation Triggers
Escalate to SOM immediately if any of the following are identified during triage:
- Subject is a Politically Exposed Person (PEP) or appears on a sanctions list
- Case involves allegations against a senior employee or client executive
- Legal privilege or regulatory reporting obligations may apply
- Subject has previously been associated with violence or threats
- Case has cross-border jurisdiction implications

---

## 7. Quality Checks
- All P1 and P2 cases must be reviewed by SOM within 1 hour of intake
- Triage decisions are logged automatically in the **Audit Log** (Admin → Audit Log)
- Weekly triage review meeting: every Monday 09:00 — SOM reviews all open P1/P2 cases

---

## 8. Related SOPs & Platform Links
- **Case Management System SOP** — full lifecycle management
- **RAZOR Intelligence SOP** — for cases originating from RAZOR escalations
- **Periodic Reviews SOP** — for scheduled monitoring cases
- **Reports Dashboard SOP** — for report generation at case closure
- **Scorecard Dashboard SOP** — case metrics and KPI tracking
`
  },
  {
    title: 'Digital Forensics Investigation Procedure',
    version: '3.2',
    content: `# Digital Forensics Investigation Procedure
**Version:** 3.2 | **Category:** Investigations | **Owner:** Senior Operations Manager

---

## 1. Purpose
This procedure establishes the standards and workflow for conducting digital forensics investigations within TriveraCore. It ensures evidence is collected, preserved, and analysed in a forensically sound manner that maintains chain of custody and supports potential legal proceedings.

---

## 2. Scope
Applies to all digital forensics activities including: device imaging, email forensics, social media analysis, network log review, cryptocurrency tracing, and open-source digital evidence collection. All work is conducted within the TriveraCore Case Management and RAZOR Intelligence platforms.

---

## 3. Pre-Investigation Requirements

### 3.1 Authorisation
- Written authorisation from SOM required before commencing any digital forensics work
- For employee investigations: HR and Legal sign-off required
- For client investigations: signed engagement letter must be on file
- All authorisations stored as attachments in the case record

### 3.2 Evidence Handling Principles (ACPO Guidelines)
1. **No alteration:** Original data must not be altered in any way
2. **Competence:** Only trained personnel access original evidence
3. **Audit trail:** All actions documented with timestamp and analyst ID
4. **Legal compliance:** Evidence collection complies with applicable jurisdiction law

---

## 4. Investigation Workflow

### Phase 1: Evidence Identification & Preservation
1. Open or locate the case in **TriveraCore → Cases**
2. Document all known evidence sources in the case notes: devices, accounts, platforms, cloud services
3. For physical devices: photograph device, record serial number, place in evidence bag
4. For digital accounts: capture screenshots with timestamps before any interaction
5. For social media: use RAZOR to archive public profiles before they can be deleted
6. Record all evidence in the **Evidence Log** section of the case

### Phase 2: Collection & Imaging
1. **Device imaging:** Use approved forensic tools (FTK Imager, Cellebrite) to create verified bit-for-bit copy
2. **Hash verification:** Record MD5 and SHA-256 hashes of all images immediately after capture
3. **Email forensics:** Export PST/MBOX files; do not open originals
4. **Cloud data:** Use platform-native export tools; document export method and timestamp
5. Upload all evidence files to case record via the **Evidence Upload** button (stored in S3 with immutable audit trail)

### Phase 3: Analysis
1. Work only on forensic copies — never original evidence
2. Document every analytical step in case notes with timestamps
3. Use RAZOR for OSINT analysis of digital identities, social media, and online presence
4. For financial data: use the **Financial Investigations** workflow (see related SOP)
5. Cross-reference findings against **Watchlist** and **Entity Register**
6. Document findings as they emerge — do not wait until analysis is complete

### Phase 4: Reporting
1. Compile findings into an **Investigation Report (IR)** via Reports Dashboard
2. Include: Evidence log, methodology, findings, timeline, chain of custody declaration
3. Peer review by second analyst before submission
4. SOM sign-off required for all digital forensics reports
5. Export to Google Docs and share with authorised recipients only

---

## 5. Chain of Custody

Every evidence item must have a complete chain of custody record:

| Field | Required |
|---|---|
| Evidence ID | Auto-generated by system |
| Description | What it is and where it came from |
| Collected by | Analyst name and ID |
| Collection date/time | UTC timestamp |
| Collection method | How it was obtained |
| Hash values | MD5 + SHA-256 |
| Storage location | S3 path or physical location |
| Access log | Every person who accessed the evidence |

---

## 6. Specialist Techniques

### 6.1 Cryptocurrency Tracing
- Use blockchain explorer tools to trace transaction flows
- Document wallet addresses, transaction IDs, and exchange interactions
- Cross-reference against sanctions lists via the **Watchlist** module
- Record findings in the Financial Investigations section of the case

### 6.2 Social Media & OSINT
- All OSINT conducted through RAZOR to maintain audit trail
- Archive profiles using RAZOR's monitoring function before analysis
- Document methodology: what was searched, when, and what was found
- Distinguish between public and private information in all reports

### 6.3 Dark Web Monitoring
- Dark web monitoring alerts routed through RAZOR
- Do not interact with dark web content — observation only
- Escalate any active threat indicators to SOM within 15 minutes

---

## 7. Quality Assurance
- All digital forensics cases require peer review before report submission
- SOM conducts quarterly audit of 10% of closed digital forensics cases
- Annual training requirement: 8 hours CPD in digital forensics for all practitioners
- Forensic tools version log maintained by IT — check before each investigation

---

## 8. Related SOPs & Platform Links
- **Investigation Report (IR) SOP** — for report writing standards
- **RAZOR Intelligence SOP** — for OSINT and monitoring
- **Financial Investigations SOP** — for cryptocurrency and financial crime
- **Case Management SOP** — for case lifecycle management
- **Evidence Upload** — Cases → [Case] → Evidence tab → Upload
`
  },
  {
    title: 'Team Schedule & PTO Management Guide',
    version: '1.6',
    content: `# Team Schedule & PTO Management Guide
**Version:** 1.6 | **Category:** Operations | **Owner:** Senior Operations Manager

---

## 1. Purpose
This guide covers the management of team schedules, shift patterns, PTO (Paid Time Off), and public holiday calendars within the TriveraCore Schedule dashboard. It ensures operational coverage is maintained at all times and that leave is managed fairly and transparently.

---

## 2. Accessing the Schedule Dashboard
Navigate to **Schedule** in the left sidebar. The dashboard has four main tabs:
- **Team Schedule** — weekly view of all coordinators' working days and leave
- **PTO Calendar** — monthly leave overview with regional holiday overlays
- **Hours Tracker** — weekly hours logged per coordinator
- **Capacity Planner** — forward-looking resource availability view

---

## 3. Team Roster Configuration

### 3.1 Coordinator Profiles
Each team member has a profile in the Schedule system containing:
- Full name, region, and role
- Standard working hours (e.g., 37.5 hrs/week)
- Annual PTO entitlement (days)
- PTO days used and remaining balance
- Regional public holiday calendar assignment

### 3.2 Regional Holiday Calendars

| Region | Calendars Applied |
|---|---|
| **EMEA** | UK, Ireland, Germany, France, Netherlands public holidays |
| **APAC** | Singapore, Australia, Japan, India public holidays |
| **MPK** | US Federal holidays + California state holidays |
| **Custom** | Configurable per coordinator — contact SOM to set up |

Public holidays are automatically applied to each coordinator's schedule based on their region. They appear as non-working days in the PTO Calendar view.

---

## 4. PTO Request & Approval Process

### 4.1 Submitting a PTO Request
1. Navigate to **Schedule → PTO Calendar**
2. Click **+ Request PTO** (top right)
3. Select: Start date, end date, leave type (Annual, Sick, Compassionate, TOIL)
4. Add optional notes (e.g., "Family holiday — pre-booked")
5. Submit — this notifies the SOM automatically

### 4.2 SOM Approval Workflow
1. SOM receives notification of pending PTO request
2. Check **Capacity Planner** to verify coverage during requested period:
   - Minimum 2 analysts must be available per shift at all times
   - P1/P2 cases must have a named cover analyst
3. Approve or decline with reason via the Schedule dashboard
4. Analyst is notified of decision automatically
5. Approved leave updates the PTO Calendar and deducts from balance

### 4.3 PTO Balance Rules
- Annual leave accrues monthly (entitlement ÷ 12 per month)
- Maximum carry-over: 5 days into the next leave year
- Negative balances require SOM and HR approval
- Sick leave does not count against annual entitlement

---

## 5. Shift Patterns & Coverage

### 5.1 Standard Shift Hours

| Region | Shift Hours | Timezone |
|---|---|---|
| EMEA | 07:00 – 16:00 | GMT / BST |
| APAC | 08:00 – 17:00 | SGT |
| MPK | 09:00 – 18:00 | PST |

### 5.2 On-Call Rotation
- 24/7 on-call rotation covers out-of-hours P1 escalations
- On-call schedule published monthly in the Schedule dashboard
- On-call analyst must respond within 15 minutes of P1 alert
- TOIL accrues at 1.5x for on-call hours worked

### 5.3 Surge Capacity
When capacity falls below minimum coverage:
1. SOM reviews **Capacity Planner** for the affected period
2. Options: Overtime (with analyst agreement), contractor support, cross-regional cover
3. All surge decisions documented in the case management system

---

## 6. Hours Tracking

### 6.1 Logging Hours
1. Navigate to **Schedule → Hours Tracker**
2. Click **+ Log Hours** for the relevant week
3. Enter hours worked per day (including any overtime or on-call hours)
4. Add case reference numbers for billable work
5. Submit for SOM review

### 6.2 SOM Review & Approval
- SOM reviews submitted hours every Friday by 17:00
- Discrepancies flagged to analyst for correction
- Approved hours feed into the **Scorecard Dashboard** capacity metrics
- Monthly hours summary exported to payroll by SOM on last working day of month

---

## 7. Reporting & Metrics
The Schedule dashboard feeds the following Hub KPIs:
- **Team Capacity %** — available hours vs. scheduled hours this week
- **PTO Usage** — team-wide leave utilisation rate
- **Hours Logged** — weekly total vs. target

---

## 8. Related SOPs & Platform Links
- **Hub Dashboard SOP** — for capacity KPI interpretation
- **Scorecard Dashboard SOP** — for analyst performance metrics
- **Case Management SOP** — for case assignment based on availability
- **Hours Capacity Management SOP** — for detailed capacity planning
`
  },
  {
    title: 'RAZOR Intelligence Platform — Analyst Guide',
    version: '1.8',
    content: `# RAZOR Intelligence Platform — Analyst Guide
**Version:** 1.8 | **Category:** RAZOR | **Owner:** Senior Operations Manager

---

## 1. Overview
RAZOR is TriveraCore's open-source intelligence (OSINT) monitoring and analysis platform. It aggregates signals from social media, news feeds, dark web sources, and proprietary intelligence feeds into a unified dashboard. This guide covers the daily analyst workflow, alert triage, monitor configuration, and escalation procedures.

---

## 2. Dashboard Layout

The RAZOR dashboard has five main sections:

| Section | Purpose |
|---|---|
| **Central Command** | Live intelligence feed — all active monitors in real time |
| **Monitor Library** | Configure and manage keyword/entity monitors |
| **Escalations** | Track and manage escalated intelligence items |
| **Shift Brief** | Current shift summary — key developments and active escalations |
| **Watchlist** | Named subjects and entities under active monitoring |

---

## 3. Daily Analyst Workflow

### Morning Brief (08:00 Local Time)
1. Open **RAZOR → Central Command**
2. Review all new entries since last shift (filter: "Since last login")
3. Triage each entry using the severity matrix below
4. Escalate any Critical or High entries immediately (see Section 5)
5. Update the **Shift Brief** with: overnight developments, active escalations, key intelligence
6. Check **Watchlist** for new hits — review and action any flagged entries
7. Review **Monitor Library** for any monitors with high false-positive rates — adjust keywords if needed

### During Shift
- Check Central Command feed every 30 minutes
- Respond to system alerts for Critical entries within 15 minutes
- Log all analytical actions in the relevant case record
- Update Shift Brief at mid-shift with any significant developments

### End of Shift
1. Update Shift Brief with end-of-shift summary
2. Hand over active escalations to incoming analyst verbally and in writing
3. Ensure all P1/P2 entries are assigned and being actioned
4. Export Shift Brief if required for leadership distribution

---

## 4. Alert Triage & Severity Classification

| Severity | Definition | Required Action | SLA |
|---|---|---|---|
| **Critical** | Immediate threat to personnel, assets, or operations | Escalate to SOM + create case | 15 minutes |
| **High** | Significant risk requiring same-day response | Escalate + notify case owner | 2 hours |
| **Medium** | Developing situation requiring monitoring | Log + monitor closely | 4 hours |
| **Low** | Background intelligence, no immediate action | Log for awareness | Next shift |
| **Noise** | False positive or irrelevant entry | Mark as noise + review monitor | N/A |

### Triage Decision Process
1. Read the full entry — do not triage based on headline alone
2. Cross-reference subject against **Watchlist** and **Entity Register**
3. Check for related existing cases in **Case Management**
4. Assign severity based on the matrix above
5. If uncertain: default to the higher severity and consult SOM

---

## 5. Escalation Procedure

### Creating a Case from RAZOR
1. Open the intelligence entry in Central Command
2. Click the **Case** button (escalate icon) on the entry card
3. Complete the pre-filled escalation dialog:
   - Confirm or edit case title
   - Set priority (pre-filled from severity)
   - Add notes with context
   - Select region
4. Click **Create Case** — this creates a linked case in Case Management and marks the entry as escalated
5. The RAZOR sidebar badge updates automatically to show active escalation count

### Notifying SOM
- For Critical: call SOM directly + create case + update Shift Brief
- For High: Teams message + create case + update Shift Brief
- For Medium/Low: case creation only, SOM reviews at next check-in

---

## 6. Monitor Configuration

### 6.1 Creating a New Monitor
1. Navigate to **RAZOR → Monitor Library → + New Monitor**
2. Configure:
   - **Name:** Descriptive label (e.g., "Subject: John Smith — Social Media")
   - **Keywords:** Primary terms + Boolean operators (AND, OR, NOT)
   - **Sources:** Select relevant source categories
   - **Region:** Geographic filter if applicable
   - **Frequency:** 5 min (default), 15 min, 1 hour, daily
3. Submit for SOM approval — new monitors require sign-off
4. Test monitor with a known historical query before going live

### 6.2 Monitor Review
- All monitors reviewed monthly by region leads
- Monitors with >80% noise rate must be refined or deactivated
- Keyword sets updated when subject circumstances change (e.g., new alias, new role)

### 6.3 Watchlist Integration
- Add subjects to the **Watchlist** to enable cross-platform monitoring
- Watchlist entries trigger alerts across RAZOR, Case Management, and Entity Register
- PEP and sanctions screening runs automatically against all Watchlist entries nightly

---

## 7. Shift Brief Management

The Shift Brief is the primary handover document between shifts:

**Required sections:**
1. **Active Escalations** — list all open escalations with status and owner
2. **Key Intelligence** — top 3–5 significant developments from the shift
3. **Personnel Advisories** — any travel or personal security alerts
4. **Monitor Alerts** — notable monitor hits requiring follow-up
5. **Actions Required** — specific tasks for the incoming shift

**Distribution:**
- Shift Brief auto-distributes to SOM and leadership at shift end if configured
- Manual export available via **Shift Brief → Export → Google Slides / PDF**

---

## 8. Quality Standards
- All triage decisions logged with analyst ID and timestamp (automatic)
- Minimum 95% of Critical entries actioned within SLA — tracked in Scorecard Dashboard
- Monthly RAZOR performance review: false positive rate, escalation accuracy, monitor coverage
- Annual OSINT methodology review by SOM

---

## 9. Related SOPs & Platform Links
- **RAZOR Intelligence SOP** — full platform operating procedure
- **Case Management Intake SOP** — for creating cases from RAZOR escalations
- **Digital Forensics SOP** — for deep-dive investigation of RAZOR-identified subjects
- **Watchlist** — RAZOR → Watchlist
- **Escalations** — RAZOR → Escalations
- **Shift Brief** — RAZOR → Shift Brief
`
  },
  {
    title: 'Investigation Report (IR) — Writing Standards',
    version: '2.3',
    content: `# Investigation Report (IR) — Writing Standards
**Version:** 2.3 | **Category:** Reports | **Owner:** Senior Operations Manager

---

## 1. Purpose
This document establishes the writing standards, quality requirements, and style guidelines for all Investigation Reports (IRs) produced by the operations team. Adherence to these standards ensures reports are legally defensible, professionally presented, and clearly understood by non-technical audiences.

---

## 2. Core Writing Principles

### 2.1 Objectivity
- Report only what the evidence shows — never speculate or express personal opinion
- Use passive voice for findings: "Evidence was found indicating..." not "I found..."
- Distinguish clearly between **facts**, **inferences**, and **recommendations**
- If a finding is inconclusive, state it explicitly: "The evidence is insufficient to determine..."

### 2.2 Clarity
- Target reading age: 12 (use plain English)
- Avoid jargon, acronyms, and technical terms without explanation
- Define all abbreviations on first use: "Due Diligence (DD)"
- Use short sentences (max 25 words) and short paragraphs (max 5 sentences)
- Use active voice where possible in recommendations: "We recommend that Legal review..."

### 2.3 Accuracy
- Every factual claim must be supported by a source reference
- Use precise dates and times (UTC where applicable)
- Quote directly from source material where accuracy is critical — use quotation marks
- Do not paraphrase in a way that changes the meaning of source material

---

## 3. Report Structure

### Section 1: Cover Page (Required)
- Report title and reference number (auto-generated by TriveraCore)
- Subject name(s) and case type
- Prepared by (analyst name and ID)
- Reviewed by (peer reviewer name)
- Approved by (SOM name)
- Classification: CONFIDENTIAL / RESTRICTED / INTERNAL
- Date of report

### Section 2: Executive Summary (Required — Max 250 Words)
- What was investigated and why
- Key finding in one sentence
- Recommended action in one sentence
- Written for a non-technical senior leadership audience
- No jargon, no acronyms, no source references in this section

### Section 3: Basis of Investigation
- How the matter was referred (source channel)
- Date referral received and by whom
- Scope of investigation as defined at outset
- Any scope limitations or constraints encountered

### Section 4: Methodology
- Investigative techniques used (OSINT, interviews, document review, digital forensics)
- Sources consulted — list all with access dates
- Tools used (RAZOR, TriveraCore Case Management, specialist forensic tools)
- Any sources that were unavailable or refused access

### Section 5: Findings
- Numbered list format (Finding 1, Finding 2, etc.)
- Each finding: statement of fact + supporting evidence reference
- Classification: Substantiated | Unsubstantiated | Inconclusive
- Do not include recommendations in this section

### Section 6: Timeline of Events
- Chronological table of key events
- Columns: Date/Time | Event | Source | Significance
- Include only events directly relevant to the investigation scope

### Section 7: Recommendations
- Numbered list of specific, actionable recommendations
- Each recommendation: action + owner + timeframe
- Distinguish: Immediate (within 24 hours) | Short-term (within 30 days) | Long-term (within 90 days)
- Do not recommend actions outside the team's remit without flagging to Legal/HR

### Section 8: Appendices
- Evidence log (auto-generated from case record)
- Supporting documents, screenshots, or data extracts
- Chain of custody declaration (for digital forensics cases)

---

## 4. Language & Style Guide

### Do Use
- "The investigation identified..." / "Evidence indicates..."
- "Subject A was observed to..." / "Records show that..."
- "It is recommended that..." / "The team advises..."
- Precise dates: "14 March 2025" not "last month"
- Specific quantities: "47 transactions" not "numerous transactions"

### Do Not Use
- "I believe..." / "In my opinion..." / "It seems..."
- "Obviously..." / "Clearly..." / "It is evident that..."
- Emotive language: "shocking," "disturbing," "alarming"
- Unverified superlatives: "the largest," "the most significant"
- Present tense for past events: use past tense consistently

---

## 5. Quality Assurance Process

### Peer Review (All Reports)
1. Analyst completes first draft and marks as "Ready for Review" in TriveraCore
2. Peer reviewer assigned by SOM checks: accuracy, structure, writing standards compliance
3. Reviewer returns with tracked changes or comments within 4 hours (P1/P2) or 24 hours (P3/P4)
4. Analyst addresses all comments and resubmits

### SOM Sign-Off (P1/P2 and All High-Profile Cases)
1. SOM reviews final draft for: legal risk, factual accuracy, recommendation appropriateness
2. SOM approves or returns for amendment
3. Approved reports are locked in TriveraCore — no further edits without SOM authorisation

### Export & Distribution
1. Export via **Reports Dashboard → IR → Export to Google Docs**
2. Share only with authorised recipients listed in the case record
3. Do not email report as attachment — use Google Docs share link with view-only access
4. Record distribution in the case notes

---

## 6. Common Errors to Avoid

| Error | Correct Approach |
|---|---|
| Mixing findings and recommendations | Keep in separate sections |
| Unsupported factual claims | Every claim needs a source reference |
| Inconsistent subject naming | Use full legal name on first mention, then consistent short form |
| Passive voice for recommendations | Use active voice: "Legal should review..." |
| Missing timeline | All IR reports require a timeline section |
| Vague recommendations | Specific action + owner + timeframe required |

---

## 7. Related SOPs & Platform Links
- **Investigation Report (IR) SOP** — full procedure for creating and managing IRs
- **Reports Dashboard SOP** — for exporting and distributing reports
- **Digital Forensics SOP** — for evidence handling standards
- **Case Management SOP** — for case lifecycle and status management
- **Reports Dashboard** — Reports → Investigation Report
`
  },
  {
    title: 'Online Risk Profile (ORP) — Completion Guide',
    version: '2.1',
    content: `# Online Risk Profile (ORP) — Completion Guide
**Version:** 2.1 | **Category:** Reports | **Owner:** Senior Operations Manager

---

## 1. Purpose
The Online Risk Profile (ORP) documents an individual's digital footprint, online presence, and associated risk indicators. This guide provides step-by-step instructions for completing an ORP using TriveraCore's Reports Dashboard and RAZOR Intelligence platform.

---

## 2. When to Complete an ORP

| Use Case | Trigger | Priority |
|---|---|---|
| Executive Protection | Travel to elevated-risk location | P2 — High |
| Pre-Employment Screening | Offer made for sensitive role | P3 — Medium |
| Investigation Support | Subject identified in active case | Matches case priority |
| Periodic Review | Scheduled review cycle (quarterly/annual) | P3 — Medium |
| Threat Assessment | Named individual in threat report | P1/P2 — Critical/High |
| Client Due Diligence | Pre-partnership or pre-investment screening | P3 — Medium |

---

## 3. Required Information Before Starting

Gather the following before opening the ORP template:
- Subject's full legal name and any known aliases
- Date of birth (if available and legally permissible to use)
- Last known location / country of residence
- Professional role and employer (if known)
- Case reference number (link ORP to the originating case)
- Requestor name and authorisation reference

---

## 4. Step-by-Step Completion Guide

### Step 1: Create the ORP Record
1. Navigate to **Reports Dashboard → Online Risk Profile → + New ORP**
2. Link to the originating case using the case reference field
3. Enter subject details in the header section
4. Set classification level: CONFIDENTIAL (default for all ORPs)
5. Assign to yourself or the designated analyst

### Step 2: Subject Identification & Verification
1. Verify the subject's full legal name using at least two independent sources
2. Record all known aliases, former names, and screen names
3. Confirm date of birth and nationality where possible
4. Document professional history: current and previous roles, company affiliations
5. Note any company directorships via Companies House / equivalent registry
6. Record all known email addresses and phone numbers (from legitimate sources only)

### Step 3: Social Media Analysis (via RAZOR)
1. Open **RAZOR → Monitor Library → + New Monitor** for the subject
2. Search across: LinkedIn, Twitter/X, Facebook, Instagram, YouTube, TikTok, Reddit
3. For each platform found:
   - Record profile URL and username
   - Note account creation date and activity level
   - Analyse content: professional, personal, concerning
   - Screenshot and archive any concerning content immediately
   - Assess network: key connections, group memberships, affiliations
4. Flag any of the following for immediate escalation:
   - Extremist content or associations
   - Threats of violence (direct or indirect)
   - Connections to sanctioned individuals or entities
   - Evidence of deception (false credentials, fake identity)

### Step 4: Media & Public Records Review
1. Search news databases for subject name (use RAZOR news monitoring)
2. Categorise media coverage: Positive | Neutral | Negative | Concerning
3. Search court records: civil litigation, criminal proceedings, regulatory actions
4. Check insolvency registers and county court judgements (CCJs)
5. Review published articles, interviews, and public statements
6. Document all findings with source URLs and access dates

### Step 5: Adverse Media & Risk Indicators
Specifically search for and document:
- **Financial crime:** fraud, money laundering, tax evasion allegations
- **Regulatory actions:** FCA, SEC, or equivalent regulatory sanctions
- **Reputational risk:** misconduct allegations, harassment claims, public controversies
- **Security risk:** extremist associations, criminal convictions, threat-related content
- **Integrity risk:** false credentials, undisclosed conflicts of interest, deception

### Step 6: PEP & Sanctions Screening
1. Run subject name through the **Watchlist** module (automatic PEP/sanctions check)
2. Check: UN Sanctions, OFAC SDN, EU Consolidated List, HMT Financial Sanctions
3. Check PEP databases: is the subject a current or former government official?
4. Document screening results — record "No match found" explicitly if clean
5. Any match: escalate to SOM immediately before proceeding

### Step 7: Risk Assessment & Rating

| Rating | Criteria |
|---|---|
| **Low** | No adverse findings; clean media; no PEP/sanctions match |
| **Medium** | Minor adverse media; some reputational concerns; limited negative associations |
| **High** | Significant adverse media; regulatory action; concerning associations |
| **Critical** | Active sanctions match; criminal conviction; direct threat indicators |

1. Assign overall risk rating based on the matrix above
2. List the top 3–5 key risk indicators that drove the rating
3. Provide recommended actions specific to the use case (e.g., "Do not proceed with hire," "Enhanced monitoring recommended")

### Step 8: Quality Review & Export
1. Mark ORP as "Ready for Review" in TriveraCore
2. Peer reviewer checks: completeness, source quality, risk rating justification
3. SOM sign-off required for High and Critical ratings
4. Export via **Reports Dashboard → ORP → Export to Google Docs**
5. Share with requestor via Google Docs link (view-only) — do not email as attachment
6. Record distribution in the case notes

---

## 5. Source Quality Standards

| Source Tier | Examples | Weight |
|---|---|---|
| **Tier 1 — Primary** | Official registries, court records, regulatory databases | Highest |
| **Tier 2 — Secondary** | Established news outlets, professional databases | High |
| **Tier 3 — Tertiary** | Social media, personal websites, forums | Use with caution |
| **Unacceptable** | Anonymous sources, unverified claims, dark web | Do not cite |

---

## 6. Legal & Compliance Considerations
- ORPs must comply with GDPR and applicable data protection law
- Only process personal data that is necessary and proportionate to the stated purpose
- Retain ORP records in accordance with the data retention policy (default: 7 years)
- Subject access requests (SARs): refer to Legal immediately
- Do not share ORP content with unauthorised parties under any circumstances

---

## 7. Related SOPs & Platform Links
- **ORP SOP** — full procedure for ORP lifecycle management
- **RAZOR Intelligence SOP** — for OSINT methodology
- **Digital Forensics SOP** — for deep-dive digital analysis
- **Reports Dashboard SOP** — for export and distribution
- **Watchlist** — for PEP and sanctions screening
- **Reports Dashboard** — Reports → Online Risk Profile
`
  }
];

console.log(`Updating ${rewrites.length} SOPs...`);

for (const sop of rewrites) {
  const [rows] = await conn.execute(
    'SELECT id FROM sops WHERE title = ? AND deletedAt IS NULL LIMIT 1',
    [sop.title]
  );
  if (rows[0]) {
    await conn.execute(
      'UPDATE sops SET content = ?, version = ?, updatedAt = NOW() WHERE id = ?',
      [sop.content, sop.version, rows[0].id]
    );
    console.log(`✅ Updated: ${sop.title} (${sop.content.length} chars)`);
  } else {
    console.log(`❌ Not found: ${sop.title}`);
  }
}

await conn.end();
console.log('\nDone!');
