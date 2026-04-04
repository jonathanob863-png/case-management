# Report Template Engine — Standard Operating Procedure

**Version:** 1.0  
**Effective Date:** April 2026  
**Owner:** Operations Manager  
**Review Cycle:** Quarterly

---

## 1. Purpose

The Report Template Engine allows managers to create, edit, and manage structured report templates linked to specific product types. When an analyst launches a template from the Analyst Queue, the report is automatically pre-populated with case data, ensuring consistency and reducing manual effort.

## 2. Scope

Applicable to team leads, managers, and administrators responsible for defining report structures and quality standards.

## 3. Accessing Report Template Management

Navigate to **Operations → Report Templates** in the sidebar.

## 4. Template Structure

Each report template contains:

| Field | Description |
|-------|-------------|
| Product Name | The service product this template applies to (e.g., ORP, DDRS, IR) |
| Template Type | Investigation or Monitoring |
| Title | Display name for the template |
| Description | Brief explanation of when to use this template |
| Sections | Ordered list of report sections with keys, labels, and guidance |
| Search Requirements | List of required searches for this product type |
| Review Checklist | Quality control checklist items for reviewers |

## 5. Creating a New Template

1. Click **New Template** on the Report Templates page
2. Select the **Product Name** from the dropdown
3. Choose the **Template Type** (Investigation or Monitoring)
4. Enter a **Title** and optional **Description**
5. Define **Sections** — each section needs:
   - **Key**: Machine-readable identifier (e.g., `subject_details`, `basis`, `findings`)
   - **Label**: Human-readable section name
   - **Type**: Text, Rich Text, Checklist, or JSON
   - **Guidance**: Instructions for the analyst filling in this section
6. Define **Search Requirements** — list of search source names that will auto-populate in the Search Builder
7. Define **Review Checklist** — quality control items the reviewer must verify
8. Click **Save**

## 6. Template-to-Case Linking

When an analyst clicks "Launch Template" in the Analyst Queue:

1. The system matches the case's product type to an active template
2. A new `case_report` record is created with:
   - All template sections pre-loaded
   - Subject details auto-populated from case data
   - Case notes copied to the basis section
3. If the product is a monitoring type, a Search Builder configuration is also created

## 7. Auto-Population Rules

The following case fields are automatically mapped to report sections:

| Case Field | Report Section | Mapping |
|-----------|---------------|---------|
| `title` | `subject_details.fullName` | Case title with service prefix stripped |
| `region` | `subject_details.region` | Direct copy |
| `caseRef` | `subject_details.caseRef` | Direct copy |
| `priority` | `subject_details.priority` | Direct copy |
| `notes` | `basis` | Full case notes copied |

## 8. Template Versioning

- Only one active template per product-type combination is allowed
- Editing a template updates it in place (existing reports retain their original sections)
- Deactivating a template prevents new reports from using it but does not affect existing reports

## 9. Best Practices

- Keep section names consistent across similar product types
- Include clear guidance text in each section to reduce analyst queries
- Define search requirements specific to the product — avoid generic lists
- Review checklist items should be measurable and verifiable
- Test new templates by creating a sample report before publishing

## 10. Related Documents

- [Analyst Queue SOP](analyst-queue.md)
- [Search Builder SOP](search-builder.md)
- [Review Workflow SOP](review-workflow.md)
- [Reports Dashboard SOP](reports-dashboard.md)
