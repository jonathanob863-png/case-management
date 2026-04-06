# Due Diligence Report — Human Rights (DDRS-HRA) — Standard Operating Procedure

**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All analysts producing Human Rights Due Diligence Reports
**Tool Key:** ddrs_human_rights
**SOP Type:** sop
**Estimated Minutes:** 150

---

## 1. Purpose

A Human Rights Due Diligence Report (DDRS-HRA) is a structured intelligence product used to assess an entity's exposure to human rights risks across its operations, supply chain, and business relationships. It is produced when an organisation needs to evaluate compliance with international human rights standards, identify potential human rights abuses, and assess reputational and legal risk. The report is produced within TriveraCore using the Due Diligence module with the HRSA Entity (Human Rights) report type selected.

---

## 2. Scope

This SOP applies to all analysts responsible for conducting human rights due diligence assessments. It covers the end-to-end process from receiving a request through to delivering the completed report.

---

## 3. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| Analyst | Conduct human rights due diligence research. Map supply chain risks. Complete all report sections. Submit for review. |
| Senior Analyst / SME | Review and validate findings against international standards. Provide feedback. Advance workflow. |
| Manager / RTL | Approve reports with severe human rights findings. Oversee quality control. Authorise final delivery. |

---

## 4. When to Raise a DDRS-HRA

Raise a DDRS-HRA when:
- An entity's supply chain or operations are being assessed for human rights compliance.
- A vendor or supplier operates in a jurisdiction with known human rights concerns.
- A client requires a human rights impact assessment as part of ESG due diligence.
- Adverse media has identified potential human rights issues linked to an entity.
- A periodic review of an existing relationship requires human rights reassessment.
- Regulatory requirements mandate human rights due diligence (e.g., Modern Slavery Act, EU Corporate Sustainability Due Diligence Directive).

Do not raise a Due Diligence-HRA for:
- General corporate background checks (use DDRS-Entity).
- Individual person assessments (use DDRS-Individual).
- Affiliation mapping without a human rights focus (use DDRS-Affiliations).

---

## 5. Required Information Before Starting

| Field | Required | Notes |
|-------|----------|-------|
| Full legal entity name | Yes | Including trading names |
| Country of operations | Yes | All jurisdictions where the entity operates |
| Industry / sector | Yes | Critical for identifying sector-specific human rights risks |
| Supply chain overview | Recommended | Known suppliers, sub-contractors, sourcing regions |
| Products / services | Recommended | For product-specific risk assessment |
| Case reference | Yes (if linked) | From the Case Management System |
| GDPR lawful basis | Yes | Must be confirmed before starting |

---

## 6. Process Steps

### 6.1 Create a New DDRS-HRA Report

1. Navigate to the **DDRS Report** module from the sidebar menu.
2. Click the **+ New Report** button.
3. In the report builder, select the **HRSA Entity** report type (identified by the hospital/shield icon).
4. Enter the entity name and any initial details.
5. Click **Create**. The system assigns a unique reference with the prefix DDRS_HRA_ (e.g., DDRS_HRA_0001).

### 6.2 Complete Report Sections

The Human Rights DDRS has five main sections:

**Section 1: Executive Summary**

Write a concise overview of the entity and the human rights risk assessment. Include:
- Full legal name and principal activities of the entity.
- Geographic scope of operations and supply chain.
- Purpose of the human rights due diligence assessment.
- Summary of key findings across all research areas.
- Overall human rights risk level and justification.
- Immediate concerns or recommendations.

OSINT sources for this section:
- Google (general search with entity name and human rights keywords)
- Internal Database (check for prior reports on this entity)

**Section 2: Company Profile**

Document the entity's corporate background with a focus on operational footprint:
- Full legal name, registration, date of incorporation.
- Corporate structure — parent companies, subsidiaries, joint ventures.
- Geographic presence — all countries of operation, manufacturing, and sourcing.
- Industry classification and principal products or services.
- Workforce overview — employee count, contractor usage, seasonal labour.
- Supply chain structure — key suppliers, sub-contractors, sourcing regions.
- Published human rights policies, modern slavery statements, ESG reports.

OSINT sources for this section:
- OpenCorporates (corporate registry data)
- Company website (published policies, ESG reports, modern slavery statements)
- LinkedIn (employee count, operational locations)
- Google Maps (verify operational addresses and facility locations)

**Section 3: Human Rights Specialised Analysis**

Conduct a detailed assessment of human rights risks specific to the entity's operations and supply chain:

- **Forced Labour and Modern Slavery** — assess risk of forced labour in the entity's supply chain, particularly in high-risk sectors (agriculture, mining, garment manufacturing, construction, electronics). Review any modern slavery statements published by the entity.
- **Child Labour** — assess risk of child labour in sourcing regions, particularly in artisanal mining, agriculture, and informal manufacturing.
- **Working Conditions** — assess reports of unsafe working conditions, excessive working hours, wage theft, or denial of freedom of association in the entity's operations or supply chain.
- **Land Rights and Indigenous Peoples** — assess risk of land grabbing, displacement of indigenous communities, or failure to obtain free, prior, and informed consent (FPIC) for operations affecting indigenous lands.
- **Environmental Human Rights** — assess environmental impacts that affect human rights, including pollution affecting local communities, water contamination, and deforestation.
- **Conflict Minerals and Conflict-Affected Areas** — assess whether the entity sources materials from conflict-affected or high-risk areas (as defined by OECD guidance).
- **Privacy and Digital Rights** — assess whether the entity's products or services are used for surveillance, censorship, or other digital rights violations.

OSINT sources for this section:
- Business and Human Rights Resource Centre (company profiles and allegations)
- US Department of Labor ILAB (forced labour and child labour lists by country and product)
- Know The Chain (supply chain benchmarking)
- Global Slavery Index (country-level forced labour prevalence)

**Section 4: Human Rights Related Issues**

Document specific human rights issues, incidents, and allegations:
- Documented allegations of human rights abuses linked to the entity.
- NGO reports, investigative journalism, and whistleblower accounts.
- Government enforcement actions related to human rights violations.
- Litigation — lawsuits filed against the entity for human rights abuses.
- Regulatory investigations or sanctions related to human rights.
- Responses by the entity to allegations (remediation, denial, silence).
- For each issue, document: the nature of the allegation, the source, the date, the severity, and the entity's response.

OSINT sources for this section:
- Google News (recent news coverage with human rights keywords)
- Amnesty International (country and company reports)
- Human Rights Watch (investigations and reports)
- OHCHR (UN human rights documentation)

**Section 5: Risk Profile**

Assess the entity's overall human rights risk level:
- Country risk — human rights risk ratings for all operational jurisdictions (using Freedom House, ITUC Global Rights Index, Transparency International CPI).
- Sector risk — industry-specific human rights risk factors.
- Supply chain risk — depth of supply chain visibility and risk in lower tiers.
- Regulatory risk — exposure to mandatory human rights due diligence legislation.
- Reputational risk — severity and recency of human rights allegations.
- Sanctions and restrictions — any sanctions or trade restrictions related to human rights.
- Overall risk rating with justification.

OSINT sources for this section:
- OFAC Sanctions Search (US sanctions list)
- EU Sanctions Map (EU restrictive measures)
- Freedom House (country freedom ratings)
- Transparency International CPI (corruption perception index)

### 6.3 Using the AI Writing Assistant

Each section editor includes an AI writing assistant. Click the brain icon to access grammar check, spelling check, and sentence improvement tools.

### 6.4 Mark Sections as Complete

Click the checkbox next to each section header as you complete it. The progress indicator updates to show completion percentage.

### 6.5 Set the Risk Rating

| Rating | Criteria |
|--------|----------|
| Low | No human rights concerns identified, operations in low-risk jurisdictions, transparent supply chain |
| Medium | Some human rights risks identified in supply chain or operational jurisdictions, entity has mitigation measures in place |
| High | Significant human rights concerns, operations in high-risk jurisdictions, limited supply chain visibility, documented allegations |
| Critical | Severe human rights abuses documented, active litigation or enforcement, sanctions exposure, recommend against engagement |

---

## 7. Workflow and Review Process

The Due Diligence-HRA follows the standard DDRS case workflow: Requested, GDPR Confirmed, Assigned, Research, Sanctions Check, Adverse Media, Drafting, QC Review, Delivered.

### 7.1 Review Checklist

- All five sections are complete with substantive content.
- Human rights risks have been assessed against international standards (UN Guiding Principles, OECD Guidelines).
- Supply chain risks have been mapped to specific tiers and sourcing regions.
- Sanctions screening has been conducted and results documented.
- Specific allegations are documented with sources, dates, and entity responses.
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

- Focusing only on the entity's direct operations and ignoring supply chain risks — lower-tier suppliers often carry the highest human rights risk.
- Not distinguishing between verified allegations and unverified claims — clearly categorise the credibility of each source.
- Failing to check sector-specific risk factors — some industries (mining, agriculture, garment manufacturing) carry inherently higher human rights risk.
- Not reviewing the entity's own published policies and statements — these provide context for assessing their awareness and mitigation efforts.
- Ignoring the entity's response to allegations — remediation efforts are relevant to the overall risk assessment.

---

## 10. Related Documents

- SOP: Due Diligence Report — Individual (Due Diligence-IND)
- SOP: Due Diligence Report — Entity (DDRS-ENT)
- SOP: Due Diligence Report — Affiliations (DDRS-AFF)
- SOP: Online Risk Profile (ORP)
- Guide: Writing Style and Language Standards

---

## 11. Revision History

| Version | Date | Changes | Prepared By |
|---------|------|---------|-------------|
| 1.0 | Q2 2026 | Initial creation for TriveraCore platform | Security Operations |
