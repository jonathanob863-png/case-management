# Due Diligence Report — Entity (DDRS-ENT) — Standard Operating Procedure

**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All analysts producing Entity Due Diligence Reports
**Tool Key:** ddrs_entity
**SOP Type:** sop
**Estimated Minutes:** 120

---

## 1. Purpose

An Entity Due Diligence Report (DDRS-ENT) is a structured intelligence product used to assess the background, corporate structure, regulatory standing, and risk profile of a named company or organisation. It is produced when a decision-maker requires an evidence-based risk assessment before entering into a commercial, contractual, or operational relationship with an entity. The report is produced within TriveraCore using the DDRS module with the Entity report type selected.

---

## 2. Scope

This SOP applies to all analysts responsible for conducting entity-level due diligence assessments. It covers the end-to-end process from receiving a request through to delivering the completed report.

---

## 3. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| Analyst | Conduct due diligence research on the named entity. Complete all report sections. Use OSINT sources to gather and verify information. Submit for review. |
| Senior Analyst / SME | Review and validate findings. Provide feedback on report quality. Advance workflow. |
| Manager / RTL | Approve high-risk reports. Oversee quality control. Authorise final delivery. |

---

## 4. When to Raise a DDRS-ENT

Raise a DDRS-ENT when:
- A company is being considered as a vendor, supplier, or business partner
- An entity is being assessed as part of a merger, acquisition, or investment
- A periodic review of an existing commercial relationship is due
- A red flag or adverse indicator has been identified about an entity during routine monitoring
- A client requests a corporate background check on a third party

Do not raise a DDRS-ENT for:
- Individual persons (use DDRS-Individual instead)
- Affiliation mapping (use DDRS-Affiliations instead)
- Human rights supply chain assessments (use DDRS-Human Rights instead)

---

## 5. Required Information Before Starting

| Field | Required | Notes |
|-------|----------|-------|
| Full legal entity name | Yes | Including any trading names or DBAs |
| Country of incorporation | Yes | For jurisdictional risk assessment |
| Registration / company number | Recommended | For corporate registry verification |
| Known directors / officers | Recommended | For individual-level cross-checks |
| Known addresses (registered / operational) | Recommended | For property and location research |
| Industry / sector | Recommended | For sector-specific risk factors |
| Case reference | Yes (if linked) | From the Case Management System |
| GDPR lawful basis | Yes | Must be confirmed before starting |

---

## 6. Process Steps

### 6.1 Create a New DDRS-ENT Report

1. Navigate to the **DDRS Report** module from the sidebar menu.
2. Click the **+ New Report** button.
3. In the report builder, select the **Entity** report type (identified by the building icon).
4. Enter the entity name and any initial details.
5. Click **Create**. The system assigns a unique reference with the prefix DDRS_ENT_ (e.g., DDRS_ENT_0001).

### 6.2 Complete Report Sections

The Entity DDRS has three main sections:

**Section 1: Executive Summary**

Write a concise overview of the entity and the risk assessment. Include:
- Full legal name and trading names of the entity.
- Country of incorporation and operational jurisdictions.
- Purpose of the due diligence assessment.
- Summary of key findings across all research areas.
- Overall risk level and justification.
- Any immediate concerns or recommendations.

OSINT sources for this section:
- Google (general search with entity name)
- Internal Database (check for prior reports on this entity)

**Section 2: Company Profile**

Document the entity's corporate background in detail:
- Full legal name, registration number, date of incorporation.
- Registered address and operational addresses.
- Corporate structure — parent companies, subsidiaries, joint ventures.
- Directors, officers, and key personnel (names, roles, appointment dates).
- Beneficial ownership structure (where available).
- Industry classification and principal activities.
- Financial overview — revenue, employee count, credit rating (where available).
- Regulatory licences and authorisations.
- Historical corporate events — name changes, mergers, restructurings.

OSINT sources for this section:
- OpenCorporates (corporate registry data)
- Companies House / local registry (official filings)
- Crunchbase (funding, investors, key personnel)
- LinkedIn (company page, employee count, recent hires)
- Google Maps (verify registered and operational addresses)

**Section 3: Risk Profile**

Assess the entity's risk level based on findings:
- Sanctions screening results (OFAC, EU, UN, HMT lists).
- Adverse media analysis — categorised by severity and recency.
- Court records and legal proceedings (civil and criminal).
- Regulatory actions, fines, or enforcement notices.
- Jurisdictional risk — country risk ratings for all operational locations.
- Industry risk — sector-specific risk factors (e.g., high-risk sectors for money laundering).
- Financial risk indicators — CCJs, insolvency filings, credit warnings.
- Environmental, Social, and Governance (ESG) risk indicators.
- Overall risk rating with justification.

OSINT sources for this section:
- Google News (recent news coverage)
- OFAC Sanctions Search (US sanctions list)
- EU Sanctions Map (EU restrictive measures)
- World Bank Debarment List (procurement sanctions)
- PACER (US federal court records)

### 6.3 Using the AI Writing Assistant

Each section editor includes an AI writing assistant:
1. Write your initial content in the section.
2. Click the **AI** button (brain icon) in the section toolbar.
3. Select an action: Grammar check, Spelling check, or Improve sentence structure.
4. Review the AI suggestion and accept or reject it.

### 6.4 Mark Sections as Complete

Click the checkbox next to each section header as you complete it. The progress indicator updates to show completion percentage.

### 6.5 Set the Risk Rating

| Rating | Criteria |
|--------|----------|
| Low | Clean corporate record, no adverse findings, low-risk jurisdiction |
| Medium | Minor concerns identified, moderate jurisdictional risk, requires monitoring |
| High | Significant adverse findings, high-risk jurisdiction, regulatory concerns |
| Critical | Sanctions match, active criminal proceedings, recommend against engagement |

---

## 7. Workflow and Review Process

The Due Diligence-ENT follows the standard DDRS case workflow: Requested, GDPR Confirmed, Assigned, Research, Sanctions Check, Adverse Media, Drafting, QC Review, Delivered.

### 7.1 Review Checklist

- All three sections are complete with substantive content.
- Sanctions screening has been conducted across all relevant lists and results documented.
- Corporate structure has been mapped with beneficial ownership where available.
- Sources are cited within the text.
- Risk rating is justified by the findings.
- Writing follows the style guide (active voice, British English).
- No team names or sensitive operational details are included.

---

## 8. Delivery

1. Click the **Export PDF** button in the report toolbar.
2. The system generates a formatted PDF and uploads it to secure storage.
3. The requester receives a notification with a portal link to view and download the report.
4. The report status is updated to "Delivered" in the Case Management System.

Reports are delivered through the portal. They are not emailed directly.

---

## 9. Common Pitfalls

- Not verifying the entity name against the official corporate registry — always confirm the exact legal name.
- Confusing entities with similar names — use registration numbers for disambiguation.
- Not mapping the full corporate structure — subsidiaries and parent companies may carry separate risks.
- Failing to check multiple sanctions lists — OFAC alone is insufficient; check EU, UN, and HMT lists.
- Not distinguishing between verified regulatory actions and unverified media allegations.

---

## 10. Related Documents

- SOP: Due Diligence Report — Individual (Due Diligence-IND)
- SOP: Due Diligence Report — Affiliations (DDRS-AFF)
- SOP: Due Diligence Report — Human Rights (DDRS-HRA)
- SOP: Online Risk Profile (ORP)
- Guide: Writing Style and Language Standards

---

## 11. Revision History

| Version | Date | Changes | Prepared By |
|---------|------|---------|-------------|
| 1.0 | Q2 2026 | Initial creation for TriveraCore platform | Security Operations |
