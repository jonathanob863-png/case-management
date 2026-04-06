# Case Management — Standard Operating Procedure

**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All team members using the Case Management System (CMS)
**Tool Key:** case_management
**SOP Type:** sop
**Estimated Minutes:** 45

---

## 1. Purpose

The Case Management System (CMS) in TriveraCore is the central hub for tracking all operational work. Every report, assessment, investigation, and monitoring task is linked to a case. This SOP defines how to create, manage, track, and close cases, and how to link reports and other work products to cases.

---

## 2. Scope

This SOP applies to all team members who create, manage, or work on cases within TriveraCore.

---

## 3. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| Analyst | Create cases from service requests. Update case status. Link reports to cases. Log time against cases. |
| Senior Analyst / SME | Review case progress. Validate case closure. Reassign cases as needed. |
| Manager / RTL | Approve case creation for complex matters. Monitor SLA compliance. Oversee case workload distribution. |

---

## 4. Case Lifecycle

| Stage | Description |
|-------|-------------|
| Open | Case has been created and is active |
| In Progress | Work is actively being conducted on the case |
| Pending Review | Case work is complete and awaiting review |
| On Hold | Case is paused (awaiting information, legal hold, etc.) |
| Closed | Case is complete and all deliverables have been shipped |

---

## 5. Process Steps

### 5.1 Creating a New Case

1. Navigate to the **Cases** module from the sidebar menu.
2. Click the **+ New Case** button.
3. Complete the case creation form:
   - **Case Title** (required) — descriptive name summarising the matter.
   - **Case Type** — select the appropriate type (Due Diligence, Investigation, Risk Assessment, Monitoring, Financial Crime, Other).
   - **Priority** — Low, Medium, High, or Critical.
   - **Assigned Analyst** — who will work on the case.
   - **Due Date** — based on the SLA for the case type.
   - **Description** — brief summary of the case background and objectives.
4. Click **Create**. The system assigns a unique case reference (e.g., CASE-0001).

### 5.2 Linking Reports to Cases

Cases serve as the parent container for all related reports and work products:
1. Open the case from the Cases dashboard.
2. Click the **Link Report** button.
3. Select the report type to create (ORP, DDRS, IR, RA, FCR, Crypto).
4. The new report is automatically linked to the case and inherits the case reference.

Alternatively, when creating a report from any report module, you can link it to an existing case using the Case Reference field.

### 5.3 Managing Case Status

Update the case status as work progresses:
1. Open the case from the Cases dashboard.
2. Use the status dropdown to update the current stage.
3. Add a comment explaining the status change (e.g., "Moving to Pending Review — all sections complete, submitted for QC").
4. The system logs the status change with timestamp and user for the audit trail.

### 5.4 Case Comments and Collaboration

Use the case comments section for all case-related communication:
1. Open the case and scroll to the comments section.
2. Type your comment in the text field.
3. Use @mentions to tag specific team members who need to see the comment.
4. Tagged team members receive a notification in TriveraCore.
5. Comments are timestamped and attributed to the author.

### 5.5 Closing a Case

A case can be closed when:
- All linked reports have been completed and delivered.
- All deliverables have been shipped to the requester.
- The case has been reviewed and approved for closure.

To close a case:
1. Open the case and verify all linked reports are in "Delivered" status.
2. Change the case status to "Closed".
3. Add a closing comment summarising the outcome.
4. The system records the closure date and calculates the total case duration.

---

## 6. SLA Management

| Case Type | Standard SLA | Urgent SLA |
|-----------|-------------|------------|
| Due Diligence (Due Diligence) | 5 business days | 2 business days |
| Online Risk Profile (ORP) | 3 business days | 1 business day |
| Investigation Report (IR) | Per scope agreement | As directed |
| Risk Assessment (RA) | 3 business days | 1 business day |
| Financial Crime Report (FCR) | 5 business days | As directed |
| Crypto Report | 5 business days | 2 business days |

The system tracks SLA compliance and displays visual indicators:
- Green — on track, within SLA.
- Amber — approaching SLA deadline (within 24 hours).
- Red — SLA breached.

---

## 7. Watchlist Integration

Cases can be linked to watchlist entries for ongoing monitoring:
1. Open the case and click **Add to Watchlist**.
2. The subject is added to the monitoring watchlist.
3. Any new intelligence matching the watchlist criteria triggers a notification.
4. Watchlist entries can be managed from the Watchlist module.

---

## 8. Quality Standards

- Every piece of operational work must be linked to a case — no orphaned reports.
- Case statuses must be kept up to date — stale statuses undermine team visibility.
- Case comments must be professional and factual — they form part of the audit trail.
- SLA deadlines must be monitored and breaches escalated before they occur, not after.

---

## 9. Common Pitfalls

- Creating reports without linking them to a case — all work must be traceable through the CMS.
- Not updating case status — team leads rely on accurate statuses for workload management.
- Using external communication channels instead of case comments — all case-related communication should be in the portal for audit purposes.
- Not closing cases when work is complete — open cases distort workload metrics.
- Not setting realistic due dates — SLAs should be agreed at case creation, not adjusted retroactively.

---

## 10. Related Documents

- All report-specific SOPs (ORP, DDRS, IR, RA, FCR, Crypto)
- SOP: Analyst Routines
- SOP: Intel Monitoring
- Guide: Writing Style and Language Standards

---

## 11. Revision History

| Version | Date | Changes | Prepared By |
|---------|------|---------|-------------|
| 1.0 | Q2 2026 | Initial creation for TriveraCore platform | Security Operations |
