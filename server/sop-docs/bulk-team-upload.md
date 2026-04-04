# Bulk Team Upload — Standard Operating Procedure

**Version:** 1.0  
**Effective Date:** April 2026  
**Owner:** Operations Manager  
**Review Cycle:** Quarterly

---

## 1. Purpose

The Bulk Team Upload module enables managers to add, update, and manage team members in bulk via CSV import or manual entry. Team member data (name, email, region, role, hourly rate) is used across the platform for case assignment, cost calculations, and capacity planning.

## 2. Scope

Applicable to operations managers, team leads, and administrators responsible for maintaining the team roster.

## 3. Accessing Bulk Team Upload

Navigate to **Operations → Team Upload** in the sidebar.

## 4. CSV Import

### 4.1 CSV Format

The CSV file must contain the following columns:

| Column | Required | Description | Example |
|--------|----------|-------------|---------|
| name | Yes | Full name of the team member | Jane Smith |
| email | Yes | Email address (used as unique identifier) | jane.smith@company.com |
| role | No | Job role (defaults to "Analyst") | Senior Analyst |
| region | No | Operating region (defaults to "EMEA") | AMER |
| team | No | Team or department name | Intel Team |
| hourlyRate | No | Hourly rate for cost calculations (defaults to 0) | 45.00 |

### 4.2 Import Process

1. Click **Import CSV** on the Team Upload page
2. Select your CSV file
3. The system validates the file format and displays a preview
4. Review the preview — existing members (matched by email) will be updated, new members will be created
5. Click **Confirm Import**
6. The system reports the number of records imported/updated

### 4.3 Duplicate Handling

- Members are matched by **email address**
- If an email already exists, the record is **updated** with the new data
- If the email is new, a new team member record is **created**
- Deactivated members are **reactivated** if their email appears in the import

## 5. Manual Entry

1. Click **Add Member** on the Team Upload page
2. Fill in the required fields (name, email)
3. Select the region, role, and team
4. Enter the hourly rate
5. Click **Save**

## 6. Editing and Removing Members

- Click **Edit** on any team member row to update their details
- Click **Remove** to deactivate a member (they are soft-deleted, not permanently removed)
- Deactivated members no longer appear in assignment dropdowns or active team lists

## 7. Data Usage Across the Platform

Team member data is used in:

| Module | Usage |
|--------|-------|
| Case Management | Analyst assignment dropdowns |
| Cost ScoreCard | Hourly rate for cost-per-product calculations |
| Hours Capacity | Capacity planning and utilisation tracking |
| Analyst Queue | Matching cases to analysts by name/email |
| Performance Reports | Regional team distribution |

## 8. Hourly Rate Management

- Hourly rates are stored per team member
- Rates are used in the Cost ScoreCard to calculate cost-per-product
- Rate changes take effect immediately for new calculations
- Historical calculations retain the rate at the time of case completion

## 9. Region Assignments

Valid regions:
- **AMER** — Americas
- **LATAM** — Latin America
- **EMEA** — Europe, Middle East, and Africa
- **APAC** — Asia Pacific

## 10. Related Documents

- [Cost ScoreCard SOP](cost-scorecard.md)
- [Hours Capacity SOP](hours-capacity.md)
- [Analyst Workflow SOP](analyst-workflow.md)
- [Case Management SOP](case-management.md)
