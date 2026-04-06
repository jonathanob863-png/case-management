# Investigation Report (IR) — Standard Operating Procedure

**Version:** 3.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All analysts producing Investigation Reports
**Tool Key:** ir
**SOP Type:** sop
**Estimated Minutes:** 180

---

## 1. Purpose

An Investigation Report (IR) is a comprehensive intelligence product that documents the findings of a structured investigation into a specific subject, incident, or allegation. It is the most detailed report type produced by the team and follows a rigorous research, analysis, and review process. The IR is produced within TriveraCore using the Investigation Report module.

---

## 2. Scope

This SOP applies to all analysts responsible for producing Investigation Reports. It covers the end-to-end process from scoping the investigation through to delivering the completed report.

---

## 3. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| Lead Analyst | Scope the investigation. Conduct primary research. Draft all report sections. Manage evidence chain. Submit for review. |
| Supporting Analyst | Assist with specific research tasks as delegated by the lead. |
| Senior Analyst / SME | Review report for accuracy, completeness, and analytical rigour. Provide feedback. Advance workflow. |
| Manager / RTL | Approve investigation scope. Oversee quality control. Authorise final delivery. Escalate legal or compliance issues. |

---

## 4. When to Raise an IR

Raise an IR when:
- A case has been escalated from Case Management to formal investigation status.
- A serious incident (fraud, data breach, misconduct, threat) requires formal documentation.
- Legal, compliance, or regulatory proceedings may follow.
- A client has commissioned a formal investigation.
- An internal matter requires a documented, defensible record.
- A RAZOR intelligence item has been escalated to a full investigation.

Do not raise an IR for:
- Routine monitoring alerts (use Monitoring Escalation).
- Standard due diligence checks (use DDRS).
- Routine digital footprint assessments (use ORP).
- Informal enquiries that do not meet the threshold for formal investigation.

---

## 5. Required Information Before Starting

| Field | Required | Notes |
|-------|----------|-------|
| Case reference number | Yes | Must be linked to an active CMS case |
| Investigation type | Yes | Fraud, Data Breach, Misconduct, Threat, Other |
| Subject(s) of investigation | Yes | Full names and roles |
| Date of incident / discovery | Yes | When the matter was identified |
| Reporting party | Yes | Who raised the original concern |
| Investigating analyst | Yes | Named analyst responsible for the IR |
| Senior reviewer | Yes | Must be assigned before starting |
| Legal hold status | Yes | Is evidence subject to legal hold? |
| GDPR lawful basis | Yes | Must be confirmed before starting |

---

## 6. Process Steps

### 6.1 Create a New Investigation Report

1. Navigate to the **Investigation Report** module from the sidebar menu.
2. Click the **+ New Report** button.
3. In the creation dialog, enter:
   - **Case Name** (required) — descriptive name for the investigation.
   - **Subject Name** — the individual or entity being investigated.
   - **Priority** — toggle high priority if urgent.
4. Click **Create**. The system assigns a unique reference (e.g., IR-0001).

### 6.2 Complete Report Sections

The Investigation Report has nine sections. Each section has a rich text editor with AI writing assistance and archive capability. Complete each section in order:

**Section 1: Executive Summary**
Write a concise overview of the investigation, including the purpose, key findings, and conclusions. This section should stand alone — a reader should understand the investigation's outcome from the executive summary alone.

**Section 2: Background and Scope**
Document the background to the investigation: what triggered it, what questions it seeks to answer, and the boundaries of the investigation scope. Include any terms of reference agreed with the requester. Document what is explicitly out of scope to prevent scope creep. Note any limitations (e.g., unavailable evidence, uncooperative parties, jurisdictional constraints).

**Section 3: Methodology**
Describe the research methods used: which OSINT sources were consulted, what databases were searched, what time period was covered, and any limitations or constraints on the research.

**Section 4: Subject Profile**
Provide a detailed profile of the investigation subject (individual or entity). Include biographical or corporate information, known associations, and any prior intelligence held.

**Section 5: Findings**
Present the investigation findings in a structured, evidence-based format. Organise findings by theme or chronology. For each finding, cite the source and date. Distinguish clearly between confirmed facts, reasonable inferences, and unverified allegations. Note any exculpatory evidence.

**Section 6: Analysis**
Provide analytical assessment of the findings. Draw connections between data points. Assess the significance and reliability of the evidence. Identify patterns, trends, or anomalies. Apply structured analytical techniques where appropriate.

**Section 7: Risk Assessment**
Assess the risk implications of the findings. Categorise risks by type (reputational, legal, financial, operational, physical). Rate each risk by likelihood and impact. Provide an overall risk rating.

**Section 8: Conclusions**
State clearly whether the allegation or concern has been substantiated, partially substantiated, unsubstantiated, or inconclusive. Summarise the key findings that led to this conclusion. Note any matters that require further investigation.

**Section 9: Recommendations**
Provide specific, actionable recommendations based on the conclusions. Recommendations should be proportionate to the risk level and practical to implement. Suggest follow-up actions, monitoring requirements, or escalation paths as appropriate. Assign each recommendation to a responsible owner with a target completion date where possible.

### 6.3 Using the AI Writing Assistant

Each section editor includes an AI writing assistant:
1. Write your initial content in the section.
2. Click the **AI** button (brain icon) in the section toolbar.
3. Select an action: Grammar check, Spelling check, or Improve sentence structure.
4. Review the AI suggestion and accept or reject it.
5. The AI drafts must be critically reviewed against the evidence — do not accept AI-generated content without verification.

### 6.4 Archive Section Snapshots

Before making significant changes to a section, use the **Archive** button to save a snapshot. This creates a versioned backup that can be restored from the archive history drawer.

### 6.5 Mark Sections as Complete

Click the checkbox next to each section header as you complete it. The progress indicator updates to show completion percentage.

### 6.6 Set the Risk Rating

| Rating | Criteria |
|--------|----------|
| Low | Minor procedural breach, no financial loss, no external impact |
| Medium | Policy violation, limited financial loss, or reputational risk |
| High | Significant financial loss, regulatory breach, or serious misconduct |
| Critical | Criminal activity, major regulatory breach, or significant reputational damage |

---

## 7. Workflow and Review Process

The IR follows a nine-stage case workflow:

| Stage | Description |
|-------|-------------|
| Requested | Service request submitted and pending approval |
| GDPR Confirmed | Lawful basis confirmed and documented |
| Assigned | Lead analyst assigned |
| Scoping | Investigation scope and objectives defined |
| Research | Deep investigation and evidence gathering |
| Analysis | Evidence analysis and findings synthesis |
| Drafting | Investigation report being written |
| QC Review | Quality control and legal review |
| Delivered | Report delivered to requester |

The internal report workflow follows four stages: Analyst Draft, SME Review, Analyst Accept, Ready for Completion.

### 7.1 Review Checklist

- All nine sections are complete with substantive content.
- Scope was followed and any deviations are documented.
- Methodology section clearly describes sources and limitations.
- Findings are evidence-based with source citations.
- Confirmed facts are clearly distinguished from inferences.
- Analysis draws meaningful conclusions from the evidence.
- Risk assessment is structured and proportionate.
- Conclusions answer the investigation questions and are supported by the evidence.
- Recommendations are specific and actionable.
- Writing follows the style guide (active voice, British English).
- No team names or sensitive operational details are included.
- GDPR compliance is maintained throughout.

### 7.2 Legal Review

All High and Critical rated IRs must be reviewed by Legal before delivery. Legal review focuses on:
- Whether conclusions are defensible.
- Whether evidence handling meets legal standards.
- Whether any regulatory notification obligations are triggered.

---

## 8. Evidence Handling

- Identify all potential evidence sources: digital records, communications, financial data, witness accounts, system logs.
- Collect evidence in a forensically sound manner — do not alter original evidence.
- Apply a legal hold to all relevant data if legal proceedings are anticipated.
- Log every piece of evidence: description, source, date collected, chain of custody.
- Store evidence in the designated secure repository — not on personal drives or email.

---

## 9. Delivery

1. Senior Reviewer must formally approve the report before delivery.
2. Legal must approve High and Critical rated reports.
3. Click the **Export PDF** button in the report toolbar.
4. The system generates a formatted PDF and uploads it to secure storage.
5. The requester receives a notification with a portal link to view and download the report.
6. The report status is updated to "Delivered" in the Case Management System.
7. All deliveries are logged in the case record.

Reports are delivered through the portal notification and download system. They are not emailed directly.

---

## 10. GDPR Compliance

- **Lawful Basis:** IRs involving personal data typically rely on legitimate interests or legal obligation. Document the basis before starting.
- **Data Minimisation:** Include only personal data necessary for the investigation.
- **Accuracy:** All personal data must be accurate and current.
- **Special Category Data:** If the investigation involves health, religion, ethnicity, or other special category data, obtain DPO sign-off before processing.
- **Retention:** Follow the organisation's data retention policy.
- **Subject Rights:** If a subject requests access to the report, escalate to the DPO and Legal immediately. Do not share directly.

---

## 11. Escalation Paths

| Situation | Action |
|-----------|--------|
| Evidence of criminal activity | Escalate to Legal immediately. Consider law enforcement referral. |
| Regulatory breach identified | Escalate to Compliance. Regulatory notification may be required. |
| Data breach confirmed | Activate the Data Breach Response Plan. Notify DPO within 24 hours. |
| Subject is a senior employee or executive | Escalate to HR Director and Legal before proceeding. |
| Conflict of interest identified | Reassign investigation to an independent analyst. |
| Legal proceedings anticipated | Apply legal hold immediately. Engage Legal. |

---

## 12. Common Pitfalls

- Starting research before the investigation scope is agreed — always confirm terms of reference first.
- Presenting findings without analysis — raw data is not intelligence; always provide analytical assessment.
- Failing to distinguish between verified facts and unverified allegations.
- Not documenting the methodology — reviewers and readers need to understand how the investigation was conducted.
- Writing conclusions that are not supported by the documented evidence.
- Providing vague recommendations — recommendations should be specific and actionable.

---

## 13. Related Documents

- SOP: Online Risk Profile (ORP)
- SOP: Due Diligence Report — Individual (Due Diligence-IND)
- SOP: Due Diligence Report — Entity (DDRS-ENT)
- SOP: Case Management
- SOP: Risk Assessment (RA)
- Guide: Writing Style and Language Standards

---

## 14. Revision History

| Version | Date | Changes | Prepared By |
|---------|------|---------|-------------|
| 1.0 | Q1 2025 | Initial creation | Security Operations |
| 2.0 | Q4 2025 | Updated for TriveraCore platform | Security Operations |
| 2.2 | Q1 2026 | Added evidence handling and legal review sections | Security Operations |
| 3.0 | Q2 2026 | Revised to reflect current portal workflow, AI assistant, and export process | Security Operations |
