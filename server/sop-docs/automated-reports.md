# Automated Report Builder — Standard Operating Procedure

**Version:** 1.0  
**Owner:** Security Operations  
**Last Reviewed:** Q2 2026  
**Classification:** Internal — Analysts / Managers

---

## 1. Purpose

The Automated Report Builder generates structured operational reports from live TriveraCore data — eliminating manual compilation and ensuring consistent, accurate outputs for internal and external distribution.

---

## 2. Report Types

| Report | Audience | Frequency | Data Sources |
|---|---|---|---|
| **Daily Brief** | SOMs / Managers | Daily | Cases (today), RAZOR alerts, monitoring escalations |
| **Weekly Ops Report** | Team / Management | Weekly | Cases (week), scorecard metrics, capacity, PTO |
| **Monthly Summary** | Senior Management | Monthly | Aggregated cases, trends, KPIs, top incidents |
| **QBR Pack** | Executive / Client | Quarterly | All of the above + year-on-year comparisons |

---

## 3. Generating a Report

1. Navigate to **Report Builder** in the sidebar
2. Select the **Report Type** from the dropdown
3. Set the **Date Range** (or select a predefined period: This Week, Last Week, This Month, etc.)
4. Select the **Region** (Global, APAC, EMEA, AMER, or All)
5. Click **Generate Report**
6. The AI assembles the report from live data — this takes 10–30 seconds
7. Review the generated report in the preview panel
8. Options:
   - **Copy** — copy the full text to clipboard
   - **Download** — export as Markdown (.md)
   - **Schedule** — set up automatic generation and delivery (see Section 4)

---

## 4. Scheduling Reports

Reports can be scheduled for automatic generation and delivery:

1. Click **Schedule** on any generated report
2. Set the **Frequency** (Daily, Weekly, Monthly)
3. Set the **Delivery Time** (e.g. 08:00 Monday)
4. Select **Recipients** (workspace channels or email)
5. Click **Save Schedule**

Scheduled reports run automatically and are delivered to the configured channels via Workspace Integrations.

---

## 5. Report Quality Standards

Before distributing any report externally:
- Verify all case counts and metrics against the live dashboard
- Confirm no PII is included unless the recipient has appropriate access and GDPR basis
- Have a second analyst or manager review the Executive Summary section
- Ensure the classification marking is appropriate for the audience

---

## 6. Data Sources and Accuracy

Reports pull from the following live data sources:

| Data | Source |
|---|---|
| Case counts and status | Case Management System |
| Scorecard metrics | Scorecard Dashboard |
| Analyst capacity | Hours & Capacity view |
| RAZOR intelligence | RAZOR Intelligence Platform |
| Monitoring alerts | Monitoring Searches |
| PTO and schedule | Team Schedule |

Reports reflect data at the time of generation. For historical accuracy, generate reports at the end of the relevant period.

---

## 7. Escalation

If a generated report contains anomalous data (e.g. case counts significantly different from expectation):
1. Do not distribute the report
2. Verify the underlying data in the relevant module
3. If data appears corrupted, escalate to the platform administrator
4. Document the anomaly in the case notes or incident log
