# Financial Investigations — Standard Operating Procedure

**Version:** 1.0  
**Owner:** Security Operations  
**Last Reviewed:** Q2 2026  
**Classification:** Internal Use Only

---

### 1. Purpose

The Financial Investigations module is a critical component of the TriveraCore platform, designed to manage and streamline the process of investigating financial crime. It provides a centralized system for tracking due diligence reports, conducting PEP (Politically Exposed Person) screenings, and checking against official sanctions lists (OFAC, EU, UN). The module facilitates case management for the Money Laundering Reporting Officer (MLRO), ensures compliance with regulatory frameworks, and maintains a comprehensive audit trail of all activities. It also includes functionality for generating draft Suspicious Activity Reports (SARs) for regulatory submission.

---

### 2. Scope

This SOP applies to all personnel involved in financial crime prevention and investigation, including members of the Security Operations team, compliance officers, and the designated Money Laundering Reporting Officer (MLRO).

---

### 3. Roles and Responsibilities

| Role                      | Responsibility                                                                                                                                                                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Security Analyst**      | - Conduct initial due diligence and PEP screenings.<br>- Monitor transactions for suspicious activity.<br>- Escalate potential financial crime cases to the Senior Security Analyst.                                                              |
| **Senior Security Analyst** | - Conduct in-depth investigations on escalated cases.<br>- Perform sanctions checks against OFAC, EU, and UN lists.<br>- Prepare and manage case files within the module.<br>- Draft SARs for MLRO review.                                           |
| **MLRO**                  | - Review and approve all SARs before submission to regulatory authorities.<br>- Oversee the financial investigations process to ensure regulatory compliance.<br>- Act as the final point of escalation for all financial crime-related matters. |

---

### 4. Working Instructions

#### 4.1 Accessing the Module

1.  Log in to the TriveraCore platform.
2.  Navigate to the main dashboard.
3.  Click on the **Financial Investigations** link in the left-hand navigation menu (URL: `/financial-investigations`).

#### 4.2 Conducting a Due Diligence Check

1.  From the Financial Investigations dashboard, click the **New Investigation** button.
2.  Enter the subject's details (name, date of birth, nationality).
3.  Select **Due Diligence Report** from the investigation type dropdown.
4.  Click **Initiate Check**. The system will automatically screen for PEP status and other risk factors.
5.  Review the generated report and attach it to the case file.

#### 4.3 Performing a Sanctions Check

1.  In an active case, navigate to the **Sanctions** tab.
2.  Click the **Run Sanctions Check** button.
3.  The system will cross-reference the subject's details against the latest OFAC, EU, and UN sanctions lists.
4.  Review the results. If a potential match is found, escalate the case to the MLRO immediately.

#### 4.4 Managing an MLRO Case

1.  When a case is escalated, the MLRO will receive a notification.
2.  Open the case from the **MLRO Queue** on the dashboard.
3.  Review all investigation details, reports, and analyst notes.
4.  Use the **MLRO Decision** dropdown to select the appropriate action (e.g., **Submit SAR**, **Close Case**, **Request Further Information**).

#### 4.5 Generating a Suspicious Activity Report (SAR)

1.  In a case requiring regulatory reporting, navigate to the **SAR** tab.
2.  Click the **Generate Draft SAR** button.
3.  The system will populate a draft SAR with relevant case information.
4.  Review and edit the draft as necessary.
5.  Click **Submit for MLRO Review**. The draft will be sent to the MLRO for final approval.

---

### 5. GDPR and Legal Compliance

- All data processed within the Financial Investigations module is classified as sensitive and must be handled in accordance with GDPR and other applicable data protection laws.
- Access to this module is restricted to authorized personnel on a need-to-know basis.
- All actions performed within the module are recorded in a tamper-proof audit trail to ensure accountability and support regulatory reviews.
- Data must not be exported from the system unless explicitly required for legal or regulatory purposes and with approval from the MLRO.

---

### 6. Data Retention

| Data Type                 | Retention Period                                     |
| ------------------------- | ---------------------------------------------------- |
| **Case Files**            | 7 years after case closure                           |
| **Due Diligence Reports** | 7 years from the date of creation                    |
| **Sanctions Check Results** | 7 years from the date of the check                   |
| **Audit Trail Logs**      | 10 years                                             |

---

### 7. Related Documents

-   Data Protection & Privacy Policy
-   Incident Response SOP
-   User Access Management SOP

---

*For queries about this SOP, contact the Security Operations team.*
