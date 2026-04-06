# Due Diligence Report — Affiliations (DDRS-AFF) — Standard Operating Procedure

**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All analysts producing Affiliations Due Diligence Reports
**Tool Key:** ddrs_affiliations
**SOP Type:** sop
**Estimated Minutes:** 90

---

## 1. Purpose

An Affiliations Due Diligence Report (DDRS-AFF) is a structured intelligence product used to map and assess the professional, organisational, and personal affiliations of a named individual or entity. It identifies current and historical connections, evaluates the risk associated with each affiliation, and flags any notorious or sanctioned associations. The report is produced within TriveraCore using the DDRS module with the Affiliations report type selected.

---

## 2. Scope

This SOP applies to all analysts responsible for conducting affiliation-based due diligence assessments. It covers the end-to-end process from receiving a request through to delivering the completed report.

---

## 3. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| Analyst | Map and document all relevant affiliations. Assess risk for each connection. Complete all report sections. Submit for review. |
| Senior Analyst / SME | Review affiliation mapping for completeness. Validate risk assessments. Advance workflow. |
| Manager / RTL | Approve reports with high-risk or notorious affiliations. Authorise final delivery. |

---

## 4. When to Raise a DDRS-AFF

Raise a DDRS-AFF when:
- A subject's network of connections needs to be formally mapped and assessed.
- An individual or entity has been flagged for potential links to sanctioned, debarred, or controversial parties.
- A Due Diligence-Individual or DDRS-Entity report has identified affiliations that require deeper investigation.
- A client requests a dedicated affiliation mapping exercise.
- A periodic review identifies new or changed affiliations that require assessment.

Do not raise a DDRS-AFF for:
- General background checks on individuals (use DDRS-Individual).
- Corporate structure analysis (use DDRS-Entity).
- Human rights supply chain assessments (use DDRS-Human Rights).

---

## 5. Required Information Before Starting

| Field | Required | Notes |
|-------|----------|-------|
| Subject name (individual or entity) | Yes | The person or organisation whose affiliations are being mapped |
| Known affiliations | Recommended | Any connections already identified by the requester |
| Industry / sector | Recommended | Helps focus affiliation research |
| Geographic scope | Recommended | Jurisdictions of interest |
| Case reference | Yes (if linked) | From the Case Management System |
| GDPR lawful basis | Yes | Must be confirmed before starting |

---

## 6. Process Steps

### 6.1 Create a New DDRS-AFF Report

1. Navigate to the **DDRS Report** module from the sidebar menu.
2. Click the **+ New Report** button.
3. In the report builder, select the **Affiliations** report type (identified by the link icon).
4. Enter the subject name and any initial details.
5. Click **Create**. The system assigns a unique reference with the prefix DDRS_AFF_ (e.g., DDRS_AFF_0001).

### 6.2 Complete Report Sections

The Affiliations DDRS has four main sections:

**Section 1: Current Affiliations**

Document all current professional, organisational, and personal affiliations:
- Company directorships and officer positions currently held.
- Board memberships and advisory roles.
- Professional association memberships.
- Political party affiliations or government advisory roles.
- Non-profit and charitable organisation involvement.
- Joint ventures and business partnerships.
- For each affiliation, document: organisation name, role held, start date, nature of the relationship, and any risk indicators.

OSINT sources for this section:
- LinkedIn (professional network and current positions)
- OpenCorporates (current directorships and company associations)
- Crunchbase (investment and advisory relationships)
- Google (general search for public affiliations)

**Section 2: Past Affiliations**

Document all historical affiliations that are no longer active:
- Former directorships and officer positions.
- Previous employment at organisations of interest.
- Expired board memberships or advisory roles.
- Former political or government connections.
- Dissolved business partnerships or joint ventures.
- For each affiliation, document: organisation name, role held, start and end dates, reason for departure (if known), and any risk indicators from the period of association.

OSINT sources for this section:
- LinkedIn (employment history)
- OpenCorporates (historical directorships, dissolved companies)
- Companies House / local registry (historical filings)
- Wayback Machine (archived web pages showing past associations)

**Section 3: Past Notorious Affiliations**

Document any historical connections to individuals, organisations, or activities that are considered notorious, sanctioned, or high-risk:
- Associations with sanctioned individuals or entities (OFAC, EU, UN, HMT).
- Connections to individuals convicted of financial crime, fraud, or corruption.
- Links to organisations involved in money laundering, terrorism financing, or organised crime.
- Associations with Politically Exposed Persons (PEPs) in high-risk jurisdictions.
- Connections to entities on debarment or exclusion lists.
- For each notorious affiliation, document: the nature of the connection, the period of association, the specific risk (sanctions, criminal, regulatory), and whether the association is ongoing or severed.

OSINT sources for this section:
- OFAC Sanctions Search (US sanctions list)
- EU Sanctions Map (EU restrictive measures)
- Google News (adverse media on associated parties)
- PACER (US federal court records)
- World Bank Debarment List

**Section 4: LinkedIn Appendix**

Provide a structured summary of the subject's LinkedIn profile and network:
- Profile summary and headline.
- Full employment history as listed on LinkedIn.
- Education history.
- Skills and endorsements.
- Recommendations received and given.
- Notable connections (mutual connections with other subjects of interest).
- Groups and associations listed.
- Content published or shared (if relevant to the assessment).

OSINT sources for this section:
- LinkedIn (primary source)
- Google (cached LinkedIn profiles, LinkedIn posts indexed by search engines)

### 6.3 Using the AI Writing Assistant

Each section editor includes an AI writing assistant. Click the brain icon to access grammar check, spelling check, and sentence improvement tools.

### 6.4 Mark Sections as Complete

Click the checkbox next to each section header as you complete it. The progress indicator updates to show completion percentage.

### 6.5 Set the Risk Rating

| Rating | Criteria |
|--------|----------|
| Low | No concerning affiliations identified, all connections are low-risk |
| Medium | Some affiliations require monitoring, minor concerns identified |
| High | Affiliations with high-risk individuals or entities, significant concerns |
| Critical | Direct links to sanctioned, debarred, or criminally convicted parties |

---

## 7. Workflow and Review Process

The Due Diligence-AFF follows the standard DDRS case workflow: Requested, GDPR Confirmed, Assigned, Research, Sanctions Check, Adverse Media, Drafting, QC Review, Delivered.

### 7.1 Review Checklist

- All four sections are complete with substantive content.
- Current and past affiliations have been cross-referenced against sanctions lists.
- Notorious affiliations are clearly distinguished from routine connections.
- The LinkedIn appendix is complete and up to date.
- Sources are cited within the text.
- Risk rating is justified by the findings.

---

## 8. Delivery

1. Click the **Export PDF** button in the report toolbar.
2. The system generates a formatted PDF and uploads it to secure storage.
3. The requester receives a notification with a portal link to view and download the report.
4. The report status is updated to "Delivered" in the Case Management System.

---

## 9. Common Pitfalls

- Not distinguishing between current and past affiliations — timing matters for risk assessment.
- Failing to cross-reference affiliations against sanctions lists — every named entity and individual should be screened.
- Treating all affiliations as equal risk — prioritise and categorise by risk level.
- Not documenting the absence of notorious affiliations — explicitly state "no notorious affiliations identified" if none are found.
- Relying solely on LinkedIn — cross-reference with corporate registries and news sources.

---

## 10. Related Documents

- SOP: Due Diligence Report — Individual (Due Diligence-IND)
- SOP: Due Diligence Report — Entity (DDRS-ENT)
- SOP: Due Diligence Report — Human Rights (DDRS-HRA)
- SOP: Online Risk Profile (ORP)
- Guide: Writing Style and Language Standards

---

## 11. Revision History

| Version | Date | Changes | Prepared By |
|---------|------|---------|-------------|
| 1.0 | Q2 2026 | Initial creation for TriveraCore platform | Security Operations |
