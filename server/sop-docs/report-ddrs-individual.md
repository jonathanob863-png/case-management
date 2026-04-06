# Due Diligence Report — Individual (DDRS-IND) — Standard Operating Procedure

**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All analysts producing Individual Due Diligence Reports
**Tool Key:** ddrs_individual
**SOP Type:** sop
**Estimated Minutes:** 90

---

## 1. Purpose

An Individual Due Diligence Report (DDRS-IND) is a structured intelligence product used to assess the background, risk profile, and suitability of a named individual. It is produced when a decision-maker requires an evidence-based risk assessment before entering into a professional, contractual, or operational relationship with a person. The report is produced within the TriveraCore platform using the DDRS module with the Individual report type selected.

---

## 2. Scope

This SOP applies to all analysts within the Security Operations team who are responsible for conducting individual due diligence assessments. It covers the end-to-end process from receiving a request through to delivering the completed report.

---

## 3. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| Analyst | Conduct due diligence research on the named individual. Complete all report sections. Use OSINT sources to gather and verify information. Submit for review. |
| Senior Analyst / SME | Review and validate findings. Provide feedback on report quality. Advance workflow to next stage. |
| Manager / RTL | Approve high-risk reports. Oversee quality control. Authorise final delivery. |

---

## 4. When to Raise a DDRS-IND

Raise a DDRS-IND when:
- A person of interest is being considered for a senior or sensitive role
- An individual is being assessed as part of a vendor or partner onboarding process
- A key person in a transaction requires background verification
- A periodic review of an existing relationship is due
- A red flag or adverse indicator has been identified about an individual during routine monitoring

Do not raise a DDRS-IND for:
- Internal staff (use HR investigation processes)
- Subjects already covered by an active Investigation Report (use the IR module)
- Company-level assessments (use DDRS-Entity instead)
- Routine monitoring hits that do not require a formal report (use Monitoring Escalation)

---

## 5. Required Information Before Starting

| Field | Required | Notes |
|-------|----------|-------|
| Full legal name | Yes | Including any known aliases |
| Date of birth | Yes | For disambiguation and age verification |
| Nationality | Recommended | For sanctions and PEP screening |
| Known employer / role | Recommended | For corporate association research |
| Known addresses | Recommended | For property and neighbourhood research |
| Known email addresses | Recommended | For breach and account searches |
| Case reference | Yes (if linked) | From the Case Management System |
| GDPR lawful basis | Yes | Must be confirmed before starting |
| Requester name and purpose | Yes | For audit trail |

---

## 6. Process Steps

### 6.1 Create a New DDRS-IND Report

1. Navigate to the **DDRS Report** module from the sidebar menu.
2. Click the **+ New Report** button.
3. In the report builder, select the **Individual** report type (identified by the person icon).
4. Enter the subject name and any initial details.
5. Click **Create** to generate the report. The system assigns a unique reference with the prefix DDRS_IND_ (e.g., DDRS_IND_0001).

### 6.2 Complete Report Sections

The Individual DDRS has three main sections, each with its own rich text editor and AI writing assistant:

**Section 1: Executive Summary**
Write a concise overview of the individual's background and risk assessment. Include:
- Who the individual is (full name, role, organisation)
- Purpose of the due diligence assessment
- Summary of key findings across all research areas
- Overall risk level and justification
- Any immediate concerns or recommendations

OSINT sources for this section:
- Google (general search with subject name)
- Internal Database (check for prior reports on this individual)

**Section 2: Individual Profile**
Document the individual's background in detail:
- Full name, date of birth, nationality
- Current and previous employment history
- Educational background and qualifications
- Professional affiliations and memberships
- Known associates and business relationships
- Public records (property, court, regulatory)
- Social media presence summary
- Any adverse media findings

OSINT sources for this section:
- Google (general search)
- LinkedIn (professional profile and network)
- OpenCorporates (directorship and company associations)
- Crunchbase (startup and investment connections)

**Section 3: Risk Profile**
Assess the individual's risk level based on findings:
- Sanctions screening results (OFAC, EU, UN lists)
- Politically Exposed Person (PEP) status
- Adverse media analysis (categorised by severity)
- Court records and legal proceedings
- Regulatory actions or enforcement
- Financial risk indicators
- Reputational risk assessment
- Overall risk rating with justification

OSINT sources for this section:
- Google News (recent news coverage)
- OFAC Sanctions Search (US sanctions list)
- PACER (US federal court records)

### 6.3 Using the AI Writing Assistant

Each section editor includes an AI writing assistant:
1. Write your initial content in the section.
2. Click the **AI** button (brain icon) in the section toolbar.
3. Select an action: Grammar check, Spelling check, or Improve sentence structure.
4. Review the AI suggestion and accept or reject it.
5. The assistant follows the organisation's writing style guide.

### 6.4 Mark Sections as Complete

As you finish each section, click the checkbox next to the section header to mark it as complete. The progress indicator updates to show completion percentage.

### 6.5 Set the Risk Rating

Set the overall risk rating using the dropdown:
- **Low** — no adverse findings, clean sanctions and PEP screening
- **Medium** — minor concerns identified, requires monitoring
- **High** — significant adverse findings, elevated risk
- **Critical** — severe risk indicators, recommend against engagement

---

## 7. Workflow and Review Process

The Due Diligence-IND follows the standard DDRS workflow:

| Stage | Description |
|-------|-------------|
| Requested | Service request submitted and pending approval |
| GDPR Confirmed | Lawful basis confirmed and documented |
| Assigned | Analyst assigned and case created |
| Research | Due diligence research in progress |
| Sanctions Check | OFAC/EU/UN sanctions screening completed |
| Adverse Media | Adverse media and PEP screening completed |
| Drafting | Due diligence report being written |
| QC Review | Quality control review |
| Delivered | Report delivered to requester |

### 7.1 Review Checklist

When reviewing a DDRS-IND, verify:
- All three sections are complete with substantive content
- Sanctions screening has been conducted and results documented
- PEP status has been checked and documented
- Sources are cited within the text
- Risk rating is justified by the findings
- Writing follows the style guide (active voice, British English)
- No team names or sensitive operational details are included
- GDPR compliance is maintained

---

## 8. Delivery

1. Click the **Export PDF** button in the report toolbar.
2. The system generates a formatted PDF and uploads it to secure storage.
3. The requester receives a notification with a portal link to view and download the report.
4. The report status is updated to "Delivered" in the Case Management System.

Reports are delivered through the portal. They are not emailed directly.

---

## 9. GDPR Compliance

- Confirm lawful basis before starting any research on a named individual.
- Apply data minimisation — include only information relevant to the stated purpose.
- Note the date of each check for accuracy purposes.
- Follow the organisation's data retention policy.
- Escalate any subject access requests to the DPO immediately.

---

## 10. Common Pitfalls

- Not conducting sanctions screening before completing the risk profile section
- Failing to check for prior reports on the same individual in the internal database
- Presenting unverified allegations as established facts
- Not distinguishing between the individual and others with the same name (disambiguation)
- Leaving sections blank rather than documenting "no adverse findings identified"

---

## 11. Related Documents

- SOP: Due Diligence Report — Entity (Due Diligence-ENT)
- SOP: Due Diligence Report — Affiliations (DDRS-AFF)
- SOP: Due Diligence Report — Human Rights (DDRS-HRA)
- SOP: Online Risk Profile (ORP)
- Guide: Writing Style and Language Standards

---

## 12. Revision History

| Version | Date | Changes | Prepared By |
|---------|------|---------|-------------|
| 1.0 | Q2 2026 | Initial creation for TriveraCore platform | Security Operations |
