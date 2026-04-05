# Watchlist Management — Standard Operating Procedure

**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All analysts and managers managing watchlist entries
**Tool Key:** watchlist
**SOP Type:** sop
**Estimated Minutes:** 30

---

## 1. Purpose

The Watchlist module in TriveraCore provides ongoing monitoring of subjects of interest. Watchlist entries are linked to cases and trigger automated alerts when new intelligence matching the subject is identified through monitoring searches or RSS feeds. This SOP defines how to create, manage, and review watchlist entries.

---

## 2. Scope

This SOP applies to all team members who create, manage, or review watchlist entries within TriveraCore.

---

## 3. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| Analyst | Create watchlist entries from cases. Review triggered alerts. Update or remove entries as needed. |
| Senior Analyst / SME | Review watchlist coverage. Validate alert triage decisions. |
| Manager / RTL | Oversee watchlist strategy. Approve removal of high-priority entries. |

---

## 4. Process Steps

### 4.1 Adding a Subject to the Watchlist

1. Navigate to the **Watchlist** module from the sidebar menu.
2. Click the **+ Add Entry** button.
3. Complete the watchlist entry form:
   - **Subject Name** (required) — the individual or entity to monitor.
   - **Subject Type** — Individual or Entity.
   - **Keywords** — additional search terms to monitor (aliases, associated companies, etc.).
   - **Regions of Interest** — geographic areas to focus monitoring on.
   - **Risk Level** — the current assessed risk level of the subject.
   - **Linked Case** — the CMS case reference this entry relates to.
   - **Review Date** — when the entry should next be reviewed for continued relevance.
4. Click **Save**. The system begins monitoring for new intelligence matching the entry.

### 4.2 Reviewing Watchlist Alerts

When the system identifies new intelligence matching a watchlist entry:
1. A notification appears in the analyst's dashboard.
2. Open the alert to review the matched content.
3. Assess the relevance and significance of the match.
4. Take appropriate action:
   - **Relevant and significant** — escalate to the linked case, create a RAZOR item, or update the existing report.
   - **Relevant but not significant** — log the finding in the case comments for reference.
   - **Not relevant** — dismiss the alert with a brief note explaining why.

### 4.3 Updating Watchlist Entries

Review and update watchlist entries regularly:
1. Open the watchlist entry.
2. Update keywords, regions, or risk level as the intelligence picture changes.
3. Extend or bring forward the review date based on current activity levels.
4. Add notes documenting any changes and the rationale.

### 4.4 Removing a Watchlist Entry

Remove a watchlist entry when:
- The linked case has been closed and no ongoing monitoring is required.
- The subject is no longer of interest.
- The review date has passed and continued monitoring is not justified.

To remove:
1. Open the watchlist entry.
2. Click **Remove from Watchlist**.
3. Add a closing note explaining why monitoring is being discontinued.
4. The entry is archived (not deleted) for audit purposes.

---

## 5. Review Schedule

| Risk Level | Review Frequency |
|-----------|-----------------|
| Critical | Weekly |
| High | Fortnightly |
| Medium | Monthly |
| Low | Quarterly |

---

## 6. Quality Standards

- Every watchlist entry must be linked to a case — no orphaned entries.
- Keywords must be specific enough to generate relevant alerts without excessive noise.
- Alerts must be triaged within 24 hours of generation.
- Review dates must be respected — overdue reviews should be escalated.
- Removal decisions must be documented with rationale.

---

## 7. Common Pitfalls

- Setting keywords too broadly — generates excessive irrelevant alerts and causes alert fatigue.
- Not reviewing alerts promptly — time-sensitive intelligence loses value.
- Not updating entries as the intelligence picture changes — stale keywords miss relevant intelligence.
- Keeping entries active indefinitely — watchlist entries should have a defined review cycle.
- Not linking entries to cases — unlinked entries cannot be traced to their operational context.

---

## 8. Related Documents

- SOP: Intel Monitoring
- SOP: RAZOR Intelligence
- SOP: Case Management
- SOP: Analyst Routines

---

## 9. Revision History

| Version | Date | Changes | Prepared By |
|---------|------|---------|-------------|
| 1.0 | Q2 2026 | Initial creation for TriveraCore platform | Security Operations |
