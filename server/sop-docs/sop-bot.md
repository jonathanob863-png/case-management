# SOP BOT — Standard Operating Procedure & Working Instructions

**Version:** 1.0  
**Owner:** Security Operations  
**Last Reviewed:** Q1 2026  
**Classification:** Internal Use Only

---

## 1. Purpose

This document describes how to use the SOP BOT — the team's AI-powered knowledge base for Standard Operating Procedures and Working Instructions. It covers how to add, manage, and query SOPs, and how to use the advanced AI features for complex scenario resolution and library gap analysis.

---

## 2. Scope

Applicable to all team members with access to the Operations Portal. The SOP BOT is the single source of truth for all team procedures and working instructions.

---

## 3. Adding a New SOP

1. Navigate to **SOP BOT** in the sidebar.
2. Click **Add SOP**.
3. Complete all fields:
   - **Title:** Clear, descriptive name (e.g., "Handling Subject Access Requests")
   - **Category:** Select the most appropriate category
   - **Content:** Full procedure text or a summary with a link to the full document
   - **Tags:** Comma-separated keywords to aid search (e.g., `GDPR, SAR, data subject`)
   - **Version:** Use semantic versioning (e.g., `v1.0`, `v2.3`)
   - **Owner:** The team or individual responsible for this SOP
   - **Google Drive URL:** Link to the full document in Google Drive (if applicable)
4. Click **Save SOP**.

---

## 4. Searching and Using SOPs

### 4.1 Keyword Search
- Use the search bar to find SOPs by title or keyword.
- Filter by tag using the tag cloud below the search bar.

### 4.2 Asking SOP BOT
1. Type a question in the **Ask SOP BOT** field.
2. Press Enter or click the bot icon.
3. The AI will search the SOP library and provide a contextual answer.
4. **Important:** AI answers are based on the content in the SOP library. If the library is incomplete, answers may be incomplete. Always verify critical procedures against the source document.

---

## 5. Advanced AI Features — Working Instructions

### 5.1 Multi-Step SOP Resolver
**Purpose:** For complex operational scenarios that span multiple SOPs.

**When to use:**
- When a situation involves multiple procedures (e.g., a data breach that also involves a subject of investigation)
- When the standard SOP does not fully address the scenario
- When a new analyst needs step-by-step guidance for an unfamiliar situation

**How to use:**
1. Expand the **Advanced AI** panel.
2. Enter a detailed description of the scenario in the resolver input.
3. Click **Resolve**.
4. The AI will:
   - Search the SOP library for relevant procedures
   - Cross-reference multiple SOPs
   - Produce a step-by-step resolution plan
   - Flag if escalation is required
5. Review the output with a senior analyst before acting.

### 5.2 SOP Library Gap Analyser
**Purpose:** Identifies missing, outdated, or incomplete SOPs in the library.

**When to use:**
- Quarterly SOP library review
- After a significant incident to check if the response was covered by existing SOPs
- When onboarding new team members

**How to use:**
1. Expand the **Advanced AI** panel.
2. Click **Analyse Gaps**.
3. The AI will scan all SOPs and return:
   - Coverage gaps (common operations areas without SOPs)
   - Potentially outdated SOPs
   - Recommended new SOPs to create
4. Review findings with the supervisor and create a remediation plan.

---

## 6. SOP Maintenance Standards

| Activity | Frequency | Responsible |
|----------|-----------|-------------|
| Review all SOPs for accuracy | Quarterly | SOP Owner |
| Run Gap Analyser | Quarterly | Senior Analyst |
| Version update after process change | Within 5 days of change | SOP Owner |
| Full library audit | Annually | Supervisor |

---

## 7. SOP Quality Standards

- All SOPs must have a clear **Purpose**, **Scope**, and **Procedure** section.
- Steps must be numbered and actionable.
- SOPs must reference related documents.
- Version history must be maintained.
- SOPs must be reviewed and approved by a supervisor before publication.

---

## 8. Related Documents

- All team SOPs are stored in this system and in Google Drive.
- ISO 27001 Control Reference: A.5.37 (Documented operating procedures)
- DORA Reference: Article 11 (ICT Business Continuity Management)

---

*For queries about this SOP, contact the Security Operations team.*
