# Background Investigations — Standard Operating Procedure
**Version:** 1.0  
**Owner:** Security Operations  
**Last Reviewed:** Q2 2026  
**Classification:** Internal Use Only

---

### 1. Purpose
The Background Investigations module provides a centralised case management system for conducting private investigations, court-ordered investigations, and insurance fraud investigations. It enables investigators to manage the full lifecycle of a case — from intake and assignment through evidence collection, analysis, and final report delivery. The module integrates AI-powered investigation planning and findings generation to accelerate case throughput while maintaining evidentiary standards.

---

### 2. Scope
This SOP applies to all personnel involved in background investigation activities, including private investigators, case managers, and senior analysts responsible for court and insurance investigation work.

---

### 3. Roles and Responsibilities
| Role | Responsibility |
| --- | --- |
| **Investigator** | - Conduct field investigations, interviews, and surveillance.<br>- Collect and log evidence in the case file.<br>- Complete search templates and document findings. |
| **Case Manager** | - Assign cases to investigators based on workload and expertise.<br>- Monitor case progress and ensure deadlines are met.<br>- Review investigation reports before client delivery. |
| **Senior Analyst** | - Oversee complex or high-priority investigations.<br>- Review AI-generated investigation plans for accuracy.<br>- Approve final findings reports and recommendations. |
| **Admin** | - Create and configure new cases in the system.<br>- Manage billing status and client communications.<br>- Ensure GDPR compliance and data retention policies are followed. |

---

### 4. Working Instructions

#### 4.1 Accessing the Module
1. Log in to the TriveraCore platform.
2. Navigate to the main dashboard.
3. Click on **Background Investigations** in the left-hand navigation menu under the Investigations workspace (URL: `/background-investigations`).

#### 4.2 Creating a New Case
1. Click the **New Case** button in the top-right corner.
2. Fill in the required fields:
   - **Title**: A descriptive case title (e.g., "Pre-Employment Background Check — John Smith").
   - **Case Type**: Select from PI Case, Court Investigation, Insurance Investigation, Pre-Employment, Tenant Screening, or Due Diligence.
   - **Severity**: Set the severity level (low, medium, high, critical).
   - **Priority**: Set the priority (low, medium, high, urgent).
3. Add client information: client name, type, reference number, contact details, and email.
4. Add subject information: name, date of birth, address, phone, employer, and any relevant notes.
5. Click **Save** to create the case. The system will generate a unique case reference (format: BGI-YYYYMMDD-XXXX).

#### 4.3 Using AI Investigation Planning
1. Open an existing case and click the **Generate Investigation Plan** button.
2. The AI will generate a structured plan covering:
   - Immediate research steps (database searches, public records)
   - OSINT strategy
   - Field investigation plan
   - Interview strategy
   - Surveillance plan
   - Document collection checklist
   - Evidence preservation steps
   - Report and delivery timeline
   - Legal considerations and compliance notes
3. Review the generated plan carefully — it is a starting point, not a final plan.
4. Modify the plan based on jurisdiction-specific requirements and case specifics.

#### 4.4 Conducting the Investigation
1. Use the **Search Templates** tab to access pre-built search checklists for the case type.
2. Each template includes clickable links to relevant databases and search engines.
3. Document all searches completed in the **Searches Completed** field.
4. Log all evidence in the **Evidence Log** field with dates, sources, and descriptions.
5. Record interview notes in the **Interview Notes** field.
6. If surveillance is conducted, log details in the **Surveillance Log** field.

#### 4.5 Generating Findings Report
1. Once all investigation activities are complete, click **Generate Findings Report**.
2. Provide the following inputs:
   - Who was involved
   - What happened
   - Where it occurred
   - Evidence collected
   - Interview notes
   - Searches completed
   - Surveillance observations
3. The AI will generate a professional findings report suitable for court submission or insurance claim review.
4. Review and edit the generated report before finalising.

#### 4.6 Case Closure and Billing
1. Update the case status to **Delivered** or **Closed**.
2. Record hours worked, hourly rate, expenses, and total billed.
3. Update the billing status (unbilled, invoiced, paid, write-off).
4. If GDPR applies, set the retention date for data deletion.

---

### 5. Search Templates
The module includes pre-built search templates for common investigation types:
- **PI Case**: Court records, property records, social media, corporate registry, vehicle records, criminal records
- **Court Investigation**: Court filings, witness records, expert witness databases, legal precedent search
- **Insurance Investigation**: Claims history, medical records, social media surveillance, property valuation, weather/incident reports
- **Pre-Employment**: Employment verification, education verification, criminal background, credit check, professional license verification
- **Tenant Screening**: Rental history, eviction records, credit check, criminal background, employment verification
- **Due Diligence**: Corporate registry, UBO search, sanctions screening, adverse media, litigation search

---

### 6. Security and Compliance
- All write operations (create, update, delete) require **Admin** role access.
- Read-only access is available to all authenticated users.
- All SQL queries use parameterised inputs to prevent injection attacks.
- GDPR retention dates should be set for all cases involving EU subjects.
- Evidence logs should be maintained with chain-of-custody documentation.
- AI-generated content must always be reviewed by a qualified investigator before use.

---

### 7. Troubleshooting
| Issue | Resolution |
| --- | --- |
| Case not appearing in list | Check the status filter — it may be filtering out the case status. Reset filters to "All". |
| AI plan generation fails | Ensure the case has a title and case type set. Try again — the AI service may be temporarily unavailable. |
| Cannot edit a case | Verify you have Admin role access. Contact the system administrator if needed. |
| Search template links not working | The links open external databases. Ensure your browser allows pop-ups from the platform. |
