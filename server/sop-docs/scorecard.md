# Scorecard Dashboard — Standard Operating Procedure

**Version:** 1.1  
**Owner:** Security Operations  
**Last Reviewed:** Q1 2026  
**Classification:** Internal Use Only

---

## 1. Purpose

This SOP defines how the Scorecard Dashboard is used to track, report, and improve team performance metrics. It covers metric entry, target management, AI narrative generation, anomaly detection, and reporting workflows.

---

## 2. Scope

Applicable to all analysts, supervisors, and managers who use the Scorecard Dashboard for performance tracking and reporting.

---

## 3. Metric Entry — Working Instructions

### 3.1 Weekly Metric Submission
1. Navigate to **Scorecard Dashboard**.
2. Select the current week from the week picker.
3. Click **Add Metric** for each metric type.
4. Enter the value and select the region.
5. Submit by end of business on **Friday** each week.

### 3.2 Metric Types
| Metric | Description | Target |
|--------|-------------|--------|
| Cases Opened | New cases created this week | Per team target |
| Cases Closed | Cases closed this week | Per team target |
| Escalations | Cases escalated to RAZOR | Per team target |
| OSINT Hits | Significant monitoring hits | Per team target |
| SOP Queries | SOP BOT queries resolved | Per team target |
| Training Hours | Training completed | Per team target |

---

## 4. AI-Assisted Reporting

### 4.1 AI Narrative Generator
1. Select the week and region.
2. Click **Generate Narrative**.
3. The AI will produce a 3-4 paragraph performance narrative covering:
   - Overall performance summary
   - Strong areas
   - Areas needing attention
   - Recommended actions for next week
4. Review and edit before including in management reports.
5. Supervisor must approve the narrative before distribution.

### 4.2 AI Anomaly Detector
1. Click **Detect Anomalies**.
2. The AI will compare the current week against the last 8 weeks and flag:
   - Metrics deviating more than 2 standard deviations from the average
   - Direction of deviation (above/below target)
   - Risk score for each anomaly
3. Investigate all **High** and **Critical** anomalies before the weekly review meeting.

---

## 5. Target Management

1. Targets are set quarterly by the supervisor in the **Targets** tab.
2. Targets must be reviewed and confirmed at the start of each quarter.
3. Target changes must be documented with a rationale.

---

## 6. Reporting Cadence

| Report | Frequency | Audience | Deadline |
|--------|-----------|----------|---------|
| Weekly Scorecard | Weekly | Team | Monday 09:00 |
| Monthly Summary | Monthly | Management | 1st of month |
| Quarterly Review | Quarterly | Leadership | End of quarter |

---

## 7. Related Documents

- Reports Dashboard SOP
- T&D Task Dashboard SOP
- ISO Audit Tracker SOP

---

*For queries about this SOP, contact the Security Operations team.*
