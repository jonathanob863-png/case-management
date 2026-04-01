# Monitoring Searches — Standard Operating Procedure

**Version:** 1.2  
**Owner:** Security Operations  
**Last Reviewed:** Q1 2026  
**Classification:** Internal Use Only

---

## 1. Purpose

This SOP defines how monitoring searches are created, managed, executed, and reviewed within the Monitoring Searches dashboard. It ensures that all monitoring activities are lawful, proportionate, documented, and aligned with GDPR obligations.

---

## 2. Scope

Applicable to all analysts responsible for maintaining and executing monitoring searches across OSINT platforms, social media, dark web, and other intelligence sources.

---

## 3. Roles & Responsibilities

| Role | Responsibility |
|------|---------------|
| Analyst | Create and execute searches, log hits, manage search library |
| Senior Analyst | Review and approve new searches, validate AI suggestions |
| Supervisor | Quarterly search library audit, GDPR compliance review |

---

## 4. Creating a Monitoring Search

### 4.1 Standard Search Creation
1. Navigate to **Monitoring Searches → Saved Searches**.
2. Click **Add Search**.
3. Complete all required fields:
   - **Name:** Descriptive, unique identifier
   - **Query:** Boolean search string (see Section 5)
   - **Platforms:** Select all applicable platforms
   - **Category:** Assign to the correct category (Person, Organisation, Location, Keyword, Threat)
   - **Description:** Document the purpose and justification for this search
4. Submit for review if creating a search involving personal data.

### 4.2 GDPR Compliance Check
Before creating any search involving personal data (names, usernames, email addresses):
1. Document the **lawful basis** for processing (legitimate interest, legal obligation, etc.)
2. Confirm the search is **proportionate** to the risk being assessed
3. Obtain supervisor approval
4. Record the search in the **Data Processing Register**

---

## 5. Boolean Search Query Standards

### 5.1 Query Construction
- Use `AND` to narrow results: `"John Smith" AND fraud`
- Use `OR` to broaden results: `"data breach" OR "cyber attack"`
- Use `NOT` to exclude irrelevant results: `"security" NOT "home security"`
- Use quotes for exact phrases: `"insider threat"`
- Use wildcards where supported: `phish*` (matches phishing, phished, phisher)

### 5.2 AI Search Term Suggester
1. Navigate to the **AI Suggest** tab.
2. Enter the monitoring topic, region, and threat type.
3. Click **Generate Search Terms**.
4. Review the AI-generated boolean queries.
5. Test queries before adding to the saved search library.
6. Document which AI-suggested terms were adopted and any modifications made.

---

## 6. Executing Searches

1. Run saved searches at the frequency specified in the search record (daily / weekly / as required).
2. Log all significant hits in the relevant Case Management or RAZOR entry.
3. Apply the **3-source rule** before escalating any finding.
4. Document negative results (no hits) — this is equally important for audit purposes.

---

## 7. Hit Classification

| Classification | Description | Action |
|---------------|-------------|--------|
| Critical | Imminent threat to safety or security | Escalate immediately to supervisor and RAZOR |
| High | Significant threat requiring investigation | Create Case Management entry within 4 hours |
| Medium | Potential threat requiring monitoring | Log and review at next shift |
| Low | Background noise / false positive | Log and dismiss |

---

## 8. Search Library Maintenance

1. Review all saved searches quarterly.
2. Deactivate searches that are no longer relevant.
3. Update search queries when the threat landscape changes.
4. Run the **AI Gap Analyser** (SOP BOT) quarterly to identify monitoring blind spots.

---

## 9. Platform-Specific Guidelines

| Platform | Notes |
|----------|-------|
| Social Media | Public posts only. Do not create fake accounts. |
| Dark Web | Use approved tooling only. Document all access. |
| Company Registers | Publicly available data — no restrictions. |
| News/Media | Aggregate and verify before acting on single-source reports. |
| Satellite/Imagery | Sentinel Hub — document collection purpose and date. |

---

## 10. Data Retention

| Data Type | Retention Period |
|-----------|-----------------|
| Search records | 2 years from last execution |
| Hit logs | 12 months |
| Escalated hits | Per Case Management / RAZOR retention policy |

---

## 11. Related Documents

- RAZOR Intelligence SOP
- Case Management SOP
- GDPR Data Processing Register
- OSINT Collection Policy

---

*For queries about this SOP, contact the Security Operations team.*
