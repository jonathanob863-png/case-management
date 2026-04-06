# Subject Monitoring — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** Analysts managing ongoing subject monitoring
**Tool Key:** subject_monitoring
**SOP Type:** sop
**Estimated Minutes:** 45
---
## 1. Purpose
Subject Monitoring provides ongoing surveillance of subjects across multiple data sources, including alert triggers, monitoring schedules, scrub cycles, and 360-degree monitoring profiles.
---
## 2. Scope
Applies to all ongoing monitoring engagements where subjects require continuous or periodic screening.
---
## 3. Roles and Responsibilities
| Role | Responsibility |
|------|---------------|
| Analyst | Configure monitoring profiles. Review alerts. Conduct scrub cycles. |
| Senior Analyst | Approve monitoring configurations. Validate alert escalations. |
| Manager | Oversee monitoring portfolio. Manage scrub schedules. |
---
## 4. Monitoring Profile Setup
1. Navigate to **Subject Monitoring** from the sidebar.
2. Click **+ New Monitor**.
3. Configure the profile:
   - **Subject Name** and identifiers
   - **Data Sources** — select which sources to monitor (sanctions lists, adverse media, court records, social media, etc.)
   - **Alert Sensitivity** — Low, Medium, High
   - **Scrub Frequency** — Daily, Weekly, Monthly, Quarterly
   - **Linked Case** — associate with an existing case
4. Click **Activate** to begin monitoring.
---
## 5. Scrub Cycles
| Frequency | Use Case |
|-----------|----------|
| Daily | High-risk subjects, active investigations |
| Weekly | Standard ongoing monitoring |
| Monthly | Low-risk periodic reviews |
| Quarterly | Compliance-driven periodic screening |

During each scrub cycle, the system automatically checks all configured data sources and flags new findings.
---
## 6. 360-Degree Monitoring
The 360-degree view consolidates all monitoring data for a subject:
- Sanctions screening results
- Adverse media mentions
- Social media activity
- Court and legal filings
- Corporate registry changes
- Watchlist matches
---
## 7. Alert Management
- New alerts appear in the **Alert Queue** with severity ratings.
- Click an alert to review the finding and take action.
- Actions: Acknowledge, Escalate, Dismiss (with reason), Link to Case.
---
## 8. Related SOPs
- Location Monitor SOP
- Watchlist Management SOP
- Monitoring Searches SOP
