# Review Workflow — Standard Operating Procedure

**Version:** 1.0  
**Effective Date:** April 2026  
**Owner:** Quality Assurance Lead  
**Review Cycle:** Quarterly

---

## 1. Purpose

The Review Workflow ensures all completed reports undergo quality control before delivery. When an analyst submits a report for review, it automatically enters the review queue where designated reviewers can approve, request revisions, or escalate.

## 2. Scope

Applicable to all reviewers, senior analysts, team leads, and managers who perform quality control on completed reports.

## 3. How Reports Enter the Review Queue

Reports enter the review queue automatically when an analyst clicks **Submit for Review** in the Report Viewer:

1. The report status changes from "In Progress" to "Pending Review"
2. A review queue entry is created with:
   - The report details and sections
   - The assigned reviewer (from the case or manually selected)
   - The review checklist from the report template
3. The parent case status updates to "In Review"

## 4. Accessing the Review Queue

Navigate to **Operations → Review Workflow** in the sidebar.

Two views are available:
- **My Reviews** — reviews assigned to the logged-in user
- **All Reviews** — full queue with status filters (manager view)

## 5. Conducting a Review

1. Click on a review item to expand it
2. Review the report sections against the quality checklist
3. Check each item on the review checklist
4. Select a decision:

| Decision | Effect |
|----------|--------|
| **Approve** | Report marked as "Finalised", case marked as "Completed" with completion date |
| **Request Revision** | Report sent back to analyst as "Revision Requested" |
| **Escalate** | Report flagged for senior review, remains in queue |

5. Add decision notes explaining the rationale
6. Click **Submit Decision**

## 6. Review Checklist

Each review includes a template-defined checklist. Common items include:

- All required sections completed
- Subject details match case data
- Research sources properly cited
- Findings supported by evidence
- Grammar and formatting standards met
- Classification level appropriate
- GDPR compliance verified
- No sensitive information in wrong fields

## 7. Revision Flow

When a revision is requested:

1. The report status changes to "Revision Requested"
2. The analyst sees the report back in their queue with reviewer notes
3. The analyst makes corrections and re-submits
4. A new review queue entry is created

## 8. Approval and Completion

When a review is approved:

1. The report status changes to "Finalised" with a timestamp
2. The parent case status changes to "Completed" with a completion date
3. The case data (hours, completion date, product) automatically feeds into:
   - The Cost ScoreCard dashboard
   - Weekly and monthly performance reports
   - QBR metrics

## 9. Metrics and Reporting

The review workflow generates the following metrics:

- Average review turnaround time
- Revision rate (percentage of reports requiring revision)
- Reviewer workload distribution
- Quality scores by analyst and product type

## 10. Related Documents

- [Analyst Queue SOP](analyst-queue.md)
- [Report Templates SOP](report-templates.md)
- [Cost ScoreCard SOP](cost-scorecard.md)
- [Reports Dashboard SOP](reports-dashboard.md)
