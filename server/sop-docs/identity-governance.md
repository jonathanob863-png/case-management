# Identity Governance — Standard Operating Procedure

**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only

---

### 1. Purpose

This document outlines the standard operating procedures for the Identity Governance module within the TriveraCore platform. The module provides a centralized system for Identity and Access Management (IAM), enabling the effective governance of user access to platform resources. Its primary purpose is to automate and standardize the management of user lifecycles (Joiner, Mover, Leaver), enforce role-based access control (RBAC), and ensure that access rights are regularly reviewed and compliant with security and legal requirements.

---

### 2. Scope

This SOP applies to all personnel involved in managing user access to the TriveraCore platform, including System Administrators, IT support staff, and members of the Security Operations team. It covers all functionalities within the `/identity-governance` section of the platform.

---

### 3. Roles and Responsibilities

| Role      | Responsibility                                                                                                                                                              |
| :-------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Admin**   | Full control over the Identity Governance module. Can manage roles, assign user-role mappings, initiate access reviews, and oversee the entire JML lifecycle process.          |
| **Analyst** | Can view all data within the module, including roles, assignments, and access review reports. Can also initiate JML processes for new and departing employees.             |
| **Manager** | Can review and approve access requests for their direct reports. Can view the access rights of their team members and participate in periodic access reviews.                  |
| **Viewer**  | Read-only access to view their own access rights and the status of their access requests.                                                                                   |
| **API**     | System-level role for programmatic access. Used for integrating the Identity Governance module with other internal systems, such as HR information systems (HRIS).          |

---

### 4. Working Instructions

#### 4.1 Managing Roles

1.  Navigate to the **Identity Governance** module from the main dashboard.
2.  Click on the **Roles** tab.
3.  To create a new role, click the **Create Role** button, fill in the role name and description, and assign the necessary permissions.
4.  To modify an existing role, select the role from the list and click the **Edit** button.

#### 4.2 Managing User-Role Assignments

1.  Navigate to the **Assignments** tab.
2.  To assign a role to a user, click the **New Assignment** button.
3.  Search for the user and select the desired role from the dropdown menu.
4.  Specify the **Start Date** and **End Date** for the assignment. If the access is permanent, leave the End Date blank.
5.  Click **Save** to confirm the assignment. An audit trail is automatically generated.

#### 4.3 Conducting Access Reviews

1.  Navigate to the **Access Reviews** tab.
2.  To start a new review, click **Initiate Review**. Define the scope of the review (e.g., by role, user, or application).
3.  The system will generate a list of access rights to be reviewed. Managers will be notified to review the access of their team members.
4.  Track the progress of the review from the dashboard. The system tracks expiry dates and sends automated reminders.

#### 4.4 JML Lifecycle Management

1.  Navigate to the **JML Lifecycle** tab.
2.  **Joiner:** When a new employee joins, their profile is automatically created via HRIS integration, or can be manually created by clicking **New Joiner**. Assign initial roles as per their job function.
3.  **Mover:** When an employee changes roles, navigate to their profile, end their existing role assignments, and create new assignments corresponding to their new role.
4.  **Leaver:** When an employee leaves the organization, their departure date is entered. On this date, the system automatically revokes all access rights and disables the account.

---

### 5. GDPR and Legal Compliance

- All access management activities are logged to create a comprehensive audit trail, which is retained for legal and security analysis.
- Personal data processed within this module is limited to what is strictly necessary for identity and access management.
- Role assignments and access reviews must respect the principle of least privilege, ensuring users have access only to the information required for their roles.
- All data handling must comply with the General Data Protection Regulation (GDPR) and other relevant data protection laws.

---

### 6. Data Retention

| Data Type             | Retention Period                                  |
| :-------------------- | :------------------------------------------------ |
| User-Role Assignments | 7 years after the assignment ends                 |
| Access Review Logs    | 7 years                                           |
| JML Lifecycle Records | 7 years after the employee's departure            |
| System Audit Trails   | 1 year                                            |

---

### 7. Related Documents

- Data Classification Policy
- Incident Response Plan
- HR Onboarding and Offboarding Procedure

---

*For queries about this SOP, contact the Security Operations team.*
