# Online Risk Profile (ORP) — Standard Operating Procedure

**Version:** 3.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All analysts producing Online Risk Profiles
**Tool Key:** orp
**SOP Type:** sop
**Estimated Minutes:** 120

---

## 1. Purpose

An Online Risk Profile (ORP) is an intelligence product that maps and assesses an individual's digital footprint, online presence, and associated risk indicators. It is used to understand reputational exposure, identify potential threats, and support informed decision-making about online risk. The ORP is produced within the TriveraCore platform using the Online Risk Profile module.

---

## 2. Scope

This SOP applies to all analysts within the Security Operations team who are responsible for conducting online risk assessments using the TriveraCore Online Risk Profile module. It covers the end-to-end process from receiving a request through to delivering the completed report.

---

## 3. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| Analyst | Conduct online risk assessments. Generate and review targeted search URLs. Identify and document exposure findings. Complete all report sections. Submit for review. |
| Senior Analyst / SME | Review and validate exposure findings and severity ratings. Provide feedback on report quality. Advance workflow to next stage. |
| Manager / RTL | Approve high-severity reports. Oversee quality control. Authorise final delivery. |

---

## 4. When to Raise an ORP

Raise an ORP when:
- A subject requires a focused digital footprint assessment
- Reputational risk from online content needs to be quantified
- A Due Diligence requires supplementary digital intelligence
- A monitoring alert has identified significant online activity requiring formal assessment
- A subject is being assessed for a public-facing or sensitive role
- A client requests an assessment of their own digital exposure

Do not raise an ORP for:
- Subjects already covered by an active Investigation Report (use the IR module instead)
- Routine monitoring hits that do not require a formal report (use Monitoring Escalation)
- Subjects where no lawful basis for processing has been confirmed

---

## 5. Required Information Before Starting

| Field | Required | Notes |
|-------|----------|-------|
| Full legal name | Yes | Including any known aliases or AKAs |
| Date of birth | Yes (if individual) | For disambiguation |
| Known residential address | Recommended | For property and neighbourhood research |
| Known business address | Recommended | For corporate association research |
| Known phone numbers | Recommended | For reverse lookup searches |
| Known email addresses | Recommended | For breach and account searches |
| Known social media handles | Recommended | For platform-specific searches |
| Spouse / partner name | Optional | If relevant and lawful to process |
| Case reference | Yes (if linked) | From the Case Management System |
| GDPR lawful basis | Yes | Must be confirmed before starting |

---

## 6. Process Steps

### 6.1 Create a New Profile

1. Navigate to the **Online Risk Profile** module from the sidebar menu.
2. Click the **+ New Profile** button in the top-right corner.
3. In the creation dialog, enter:
   - **Subject Name** (required) — full legal name of the subject.
   - **Title / Company** — the subject's role and organisation if known.
   - **Case Reference** — link to an existing case if applicable.
4. Click **Create** to generate the profile. The system automatically assigns a unique profile reference (e.g., ORP-0001).

### 6.2 Complete the PII Panel

The left sidebar of the profile editor contains the PII (Personally Identifiable Information) panel. Complete the following fields as information is gathered during research:

- **AKA / Aliases** — any known alternative names.
- **Date of Birth** — format as DD/MM/YYYY.
- **Residential Address** — current known residential address.
- **Business Address** — current known business address.
- **Phone Numbers** — all known phone numbers.
- **Email Addresses** — all known email addresses.
- **Spouse / Partner** — name of spouse or partner if relevant.
- **Children** — names and ages if relevant and lawful to record.

These fields are updated progressively as research reveals new information.

### 6.3 Conduct Research Using OSINT Sources

The right sidebar contains the **OSINT Reference Library** organised by category. Use the search bar at the top to filter sources. For each category, click the source link to open it in a new tab with the subject's name pre-populated in the search query.

**People Search** — TruePeopleSearch, WhitePages, FastPeopleSearch, PeekYou, Spokeo, FamilyTreeNow, WebMii. Use these to verify identity details, find associated addresses, phone numbers, and relatives.

**Social Media** — Facebook, Instagram, LinkedIn, Twitter/X, TikTok, Sherlock (username search). Document each platform: handle, follower count, posting frequency, privacy settings, sentiment of content.

**Negative Media** — Google News, Factiva, LexisNexis, PACER (US courts). Search for adverse media mentions, court records, regulatory actions.

**Property** — Zillow, Realtor.com, County Assessor, Google Maps. Verify addresses, property ownership, lot size, estimated value.

**Cyber / Breach** — HaveIBeenPwned, DeHashed, WiGLE (router data). Check for data breach exposure, compromised credentials, network information.

### 6.4 Complete Report Sections

The main content area contains seven sections. Each section has a rich text editor with AI writing assistance. Complete each section in order:

**Section 1: Executive Summary** — Write a concise overview of the subject's digital footprint and overall risk assessment. Include who the subject is, a summary of key findings, the overall risk rating justification, and any immediate concerns or recommendations.

**Section 2: Subject Profile** — Document additional profile notes beyond the PII panel. Include context about the subject's professional background, public persona, and any notable characteristics relevant to the risk assessment.

**Section 3: Address and Property** — Document property details including lot size, bedrooms/bathrooms, property taxes, neighbourhood crime data, and any other relevant property intelligence. Cross-reference addresses found in people search databases.

**Section 4: Social Media Presence** — For each platform where the subject has a presence, document the platform name and handle/URL, account privacy settings, follower/following count, posting frequency and content themes, sentiment analysis, any concerning content or associations, and whether the account appears authentic.

**Section 5: Negative Media and Affiliations** — Document any adverse media mentions, court records, regulatory actions, or controversial affiliations. For each finding, note the source, date, and relevance to the risk assessment.

**Section 6: Family and Associates** — Document family connections and close associates identified during research. Note any individuals who may present a risk by association. Only include information relevant to the risk assessment with a lawful basis for processing.

**Section 7: Cyber Risk** — Document any data breach exposure, compromised credentials, router information (from WiGLE), or other cyber-related findings. Note the severity of any exposures and whether credentials appear to be current.

### 6.5 Using the AI Writing Assistant

Each section editor includes an AI writing assistant accessible via the brain icon in the toolbar:
1. Write your initial content in the section.
2. Click the **AI** button (brain icon).
3. Select an action: Grammar check, Spelling check, or Improve sentence structure.
4. Review the AI suggestion and accept or reject it.
5. The assistant follows the organisation's writing style guide.

### 6.6 Archive Section Snapshots

Before making significant changes to a section, use the **Archive** button to save a snapshot of the current content. This creates a versioned backup that can be restored later from the archive history drawer.

### 6.7 Mark Sections as Complete

As you finish each section, click the checkbox next to the section header to mark it as complete. The progress indicator at the top of the profile updates to show completion percentage (e.g., 5/7 sections complete).

### 6.8 Set the Risk Rating

Once all sections are complete, set the overall risk rating using the dropdown at the top of the profile:

| Rating | Criteria |
|--------|----------|
| Low | Minimal digital footprint, no adverse findings, no breach exposure |
| Medium | Moderate digital presence, minor concerns identified, limited breach exposure |
| High | Significant digital exposure, adverse findings present, multiple breach exposures |
| Critical | Severe risk indicators, active threats identified, immediate action recommended |
| Unassessed | Research not yet complete (default) |

---

## 7. Workflow and Review Process

The ORP follows a four-stage internal workflow displayed in the progress bar at the top of the profile:

| Stage | Description | Action Required |
|-------|-------------|-----------------|
| Analyst Draft | Initial research and writing | Complete all sections, set risk rating |
| SME Review | Senior analyst reviews the report | SME reviews findings, provides feedback |
| Analyst Accept | Analyst addresses feedback | Incorporate review comments, finalise content |
| Ready for Completion | Report approved for delivery | Export and deliver to requester |

The case-level workflow (visible in the Case Management System) follows a broader lifecycle: Requested, GDPR Confirmed, Assigned, Research, Drafting, QC Review, Delivered.

### 7.1 Review Checklist (for SME Reviewers)

- All PII fields are populated where information was available.
- All seven sections are complete with substantive content.
- Sources are cited within the text (hyperlinked where possible).
- Risk rating is justified by the findings.
- Writing follows the style guide (active voice, British English spelling).
- No team names, internal jargon, or sensitive operational details are included.
- GDPR compliance is maintained throughout.
- Conclusions are supported by documented evidence.

---

## 8. Delivery

1. Click the **Export PDF** button in the profile toolbar.
2. The system generates a formatted PDF report and uploads it to secure storage.
3. The report is available for download via a secure portal link.
4. The requester receives a notification with a link to view and download the report from the portal.
5. The report status is updated to "Delivered" in the Case Management System.

Reports are delivered through the portal notification and download system. They are not emailed directly.

---

## 9. Time Tracking

The ORP module includes an automatic time tracker. The timer starts when you open a profile and pauses when you navigate away. The total time spent is displayed in the profile header and is recorded against the case for capacity planning and scorecard metrics.

---

## 10. GDPR Compliance

- Confirm lawful basis before starting any research on a named individual.
- Apply data minimisation — include only information relevant to the stated purpose.
- Note the date of each check for accuracy purposes.
- Follow the organisation's data retention policy.
- Escalate any subject access requests to the DPO immediately.

---

## 11. Escalation Paths

| Situation | Action |
|-----------|--------|
| Active criminal investigation found | Escalate to Senior Analyst and Legal immediately |
| Confirmed impersonation or fraud | Escalate to client and consider law enforcement referral |
| Significant credential compromise | Escalate to client's security team immediately |
| Subject requests access to report | Escalate to DPO immediately |
| Critical risk rating assigned | Notify Manager / RTL before delivery |

---

## 12. Common Pitfalls

- Failing to check all OSINT categories — ensure every category is searched, even if initial results are sparse.
- Not documenting negative findings — if a search returns no results, note "No adverse findings identified" rather than leaving the section blank.
- Copying and pasting raw search results — always synthesise findings into analytical prose.
- Forgetting to set the risk rating before submitting for review.
- Not archiving section content before making major revisions.
- Including information without a lawful basis for processing.

---

## 13. Related Documents

- SOP: Due Diligence Report — Individual (Due Diligence-IND)
- SOP: Due Diligence Report — Entity (DDRS-ENT)
- SOP: Monitoring Searches
- SOP: Case Management
- Guide: Writing Style and Language Standards

---

## 14. Revision History

| Version | Date | Changes | Prepared By |
|---------|------|---------|-------------|
| 1.0 | Q1 2025 | Initial creation | Security Operations |
| 2.0 | Q4 2025 | Updated for TriveraCore platform | Security Operations |
| 3.0 | Q2 2026 | Revised to reflect current portal workflow, AI assistant, OSINT library, and export process | Security Operations |
