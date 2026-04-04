# Analyst Queue — Standard Operating Procedure

**Version:** 1.0  
**Effective Date:** April 2026  
**Owner:** Operations Manager  
**Review Cycle:** Quarterly

---

## 1. Purpose

The Analyst Queue provides each analyst with a real-time view of their assigned cases, enabling them to launch report templates, initiate search workflows, and track case progress from a single dashboard. This SOP defines how analysts interact with the queue and how cases flow through the system.

## 2. Scope

Applicable to all analysts, senior analysts, and team leads who receive case assignments through the platform.

## 3. Accessing the Analyst Queue

1. Navigate to **Operations → Analyst Queue** in the sidebar
2. The queue displays two tabs:
   - **My Queue** — cases assigned to the logged-in analyst
   - **All Cases** — full case list with status and analyst filters (manager view)

## 4. Queue Card Information

Each case card displays:

| Field | Description |
|-------|-------------|
| Case Reference | Unique identifier (e.g., CASE-ABC123) |
| Title | Subject name and service type |
| Product/Template | The service product linked to this case |
| Priority | Regular or High (high-priority cases appear first) |
| Status | New, In Progress, In Review, On Hold, Completed |
| Due Date | Target completion date |
| Report Count | Number of reports attached to this case |
| Latest Report Status | Draft, In Progress, Pending Review, Approved, Finalised |

## 5. Launching a Report Template

When a case is assigned and ready to work:

1. Click the **Launch Template** button on the case card
2. A dialog confirms the case details (reference, product, projected hours)
3. Click **Create Report** — the system automatically:
   - Finds the matching report template for the product type
   - Pre-populates the report with case data (subject name, region, reference, priority)
   - Sets the case status to "In Progress"
   - For monitoring products, auto-creates a Search Builder configuration
4. The report opens in the embedded Report Viewer

## 6. Working on a Report

Within the Report Viewer:

1. Each section from the template is displayed as an expandable panel
2. Fill in each section with research findings
3. Mark sections as complete using the checkbox
4. Progress is saved automatically on each section update
5. When all sections are complete, click **Submit for Review**

## 7. Search Builder Integration

For monitoring and screening cases:

1. The Search Builder is auto-created when the report template is launched
2. Click **Search Builder** on the case card to view required searches
3. Each search opens in a new browser tab with the subject pre-populated
4. Mark searches as complete and record findings
5. Search completion feeds back into the report

## 8. Case Status Flow

```
New → In Progress → In Review → Completed
                  ↗ On Hold (manual)
```

- **New**: Case assigned but not started
- **In Progress**: Report template launched, analyst working
- **In Review**: Report submitted for reviewer approval
- **On Hold**: Temporarily paused (manual status change)
- **Completed**: Review approved, report finalised

## 9. Priority Handling

- High-priority cases always appear at the top of the queue
- High-priority cases are highlighted with a red indicator
- SLA targets differ by priority (see Analyst Workflow SOP)

## 10. Related Documents

- [Analyst Workflow SOP](analyst-workflow.md)
- [Report Templates SOP](report-templates.md)
- [Search Builder SOP](search-builder.md)
- [Review Workflow SOP](review-workflow.md)
