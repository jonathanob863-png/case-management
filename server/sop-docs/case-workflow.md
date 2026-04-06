# Case Workflow — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All analysts and managers working with reports and reviews
**Tool Key:** case_workflow
**SOP Type:** sop
**Estimated Minutes:** 50
---
## 1. Purpose
This SOP covers the case workflow engine including report templates, search builder, review workflow, analyst queue, bulk team upload, audit trail export, and template-populated reports.
---
## 2. Scope
Applies to all case-related workflow activities from report creation through to delivery.
---
## 3. Report Template Engine
### 3.1 Launching a Report
1. Open a case and click **Launch Report**.
2. Select the report template (ORP, IR, DDRS, RA, etc.).
3. The system auto-populates template sections with case data.
4. The case workflow stage auto-advances past "assigned".
5. Begin completing each section of the report.

### 3.2 Template Sections
Templates contain pre-defined sections based on the product type:
| Product | Key Sections |
|---------|-------------|
| ORP | Subject Overview, Social Media, Digital Footprint, Risk Assessment |
| IR | Executive Summary, Methodology, Findings, Analysis, Recommendations |
| Due Diligence | Subject Profile, Sanctions Check, Adverse Media, Corporate Records, Risk Rating |
---
## 4. Search Builder
1. When a report is launched, the Search Builder auto-configures based on the template's search requirements.
2. Navigate to the **Search Builder** tab on the case.
3. Complete each search set:
   - Click the search URL to open the source.
   - Record findings in the result field.
   - Mark as completed.
4. Track progress with the completion percentage indicator.
---
## 5. Review Workflow
### 5.1 Submitting for Review
1. Complete all report sections.
2. Click **Submit for Review**.
3. The system assigns a reviewer and creates a review queue entry.
4. The case workflow stage auto-advances to "qc".

### 5.2 Conducting a Review
1. Navigate to the **Review Queue** (accessible from the sidebar).
2. Open a review item.
3. Complete the QC checklist:
   - Factual accuracy verified
   - Sources properly cited
   - Writing quality acceptable
   - Risk rating justified
4. Approve or reject with comments.
5. On approval, the case auto-advances to "delivered".
---
## 6. Analyst Queue
- The Analyst Queue shows all cases assigned to the current user.
- Sort by priority, due date, or workflow stage.
- Quick-action buttons for common tasks (update status, log hours, open report).
---
## 7. Audit Trail Export
1. Navigate to **Admin → Audit Trail**.
2. Set date range and filters.
3. Click **Export** to download the audit log as CSV.
---
## 8. Related SOPs
- Case Management SOP
- Workflow Stages SOP
- Stream View SOP
