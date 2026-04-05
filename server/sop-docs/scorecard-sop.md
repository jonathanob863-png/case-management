# Scorecard and Performance Metrics — Standard Operating Procedure

**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All analysts and managers using the Scorecard module
**Tool Key:** scorecard
**SOP Type:** sop
**Estimated Minutes:** 20

---

## 1. Purpose

The Scorecard module in TriveraCore tracks individual and team performance metrics. It provides a real-time view of output, quality, and efficiency indicators that support workload management, performance reviews, and continuous improvement. This SOP defines how to use and interpret the scorecard.

---

## 2. Scope

This SOP applies to all team members who use the Scorecard module, either to view their own performance or to manage team performance.

---

## 3. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| Analyst | Review personal scorecard regularly. Ensure data inputs (hours, tasks, reports) are accurate and up to date. |
| Manager / RTL | Review team scorecards. Use metrics for workload balancing and performance discussions. |

---

## 4. Scorecard Metrics

### 4.1 Output Metrics

| Metric | Description | Source |
|--------|-------------|--------|
| Reports Completed | Total reports delivered in the period | Automatically counted from report status changes |
| Cases Closed | Total cases closed in the period | Automatically counted from case status changes |
| RAZOR Items Published | Total RAZOR intelligence items published | Automatically counted from RAZOR module |
| Monitoring Alerts Triaged | Total monitoring alerts reviewed and actioned | Automatically counted from Monitoring module |

### 4.2 Quality Metrics

| Metric | Description | Source |
|--------|-------------|--------|
| QC Pass Rate | Percentage of reports passing QC review on first submission | Calculated from review workflow data |
| Revision Rate | Average number of revisions per report before approval | Calculated from review workflow data |
| SLA Compliance | Percentage of cases delivered within SLA | Calculated from case due dates and delivery dates |

### 4.3 Efficiency Metrics

| Metric | Description | Source |
|--------|-------------|--------|
| Average Report Time | Average hours spent per report type | Calculated from hours logged against reports |
| Utilisation Rate | Percentage of available hours spent on productive work | Calculated from hours logged vs available hours |
| Hours Logged | Total hours logged in the period | From hours tracking module |

---

## 5. Using the Scorecard

### 5.1 Viewing Your Scorecard

1. Navigate to the **Scorecard** module from the sidebar menu.
2. Your personal scorecard is displayed by default.
3. Use the date range selector to view different periods (this week, this month, this quarter, custom range).
4. Metrics update in real time as you complete work and log hours.

### 5.2 Team Scorecard (Managers)

1. Navigate to the **Scorecard** module.
2. Select **Team View** to see all team members' metrics side by side.
3. Click on an individual team member to drill down into their detailed scorecard.
4. Use the comparison view to identify workload imbalances or performance trends.

### 5.3 Interpreting Metrics

- **High output, low quality** — analyst may be rushing. Review workload and provide quality-focused coaching.
- **Low output, high quality** — analyst may be over-researching. Review time management and scope discipline.
- **Low SLA compliance** — investigate root causes: workload, complexity, blockers, or skills gaps.
- **Low utilisation** — check for unlogged hours, training time, or insufficient task assignment.

---

## 6. Quality Standards

- Hours must be logged accurately and daily — the scorecard is only as good as its input data.
- Managers should review team scorecards at least weekly.
- Scorecard data should inform, not replace, qualitative performance assessment.
- Metrics should be discussed with analysts in regular one-to-one meetings.

---

## 7. Common Pitfalls

- Using scorecard metrics as the sole measure of performance — quality and complexity are not fully captured by numbers.
- Not logging hours consistently — incomplete data produces misleading metrics.
- Comparing analysts without accounting for case complexity — a complex FCR takes longer than a routine ORP.
- Ignoring trends — a single week's data is less meaningful than a trend over months.

---

## 8. Related Documents

- SOP: Analyst Routines
- SOP: Weekly Recap Generation
- SOP: Case Management

---

## 9. Revision History

| Version | Date | Changes | Prepared By |
|---------|------|---------|-------------|
| 1.0 | Q2 2026 | Initial creation for TriveraCore platform | Security Operations |
