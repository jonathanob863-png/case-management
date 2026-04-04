# Admin Console — Standard Operating Procedure

**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only

---

### 1. Purpose

This document outlines the standard operating procedures for the Admin Console, the central hub for managing the TriveraCore platform. The Admin Console provides administrators with the tools to manage users, configure system settings, oversee tenant and AI analyst configurations, track demo leads, manage certificates, review report histories, and monitor the overall system health.

---

### 2. Scope

This SOP applies to all personnel with administrative access to the TriveraCore platform, including Platform Administrators and members of the Security Operations team.

---

### 3. Roles and Responsibilities

| Role                  | Responsibility                                                                                                                                      |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Platform Administrator| Manage users and roles, configure system and tenant settings, and ensure the platform's operational health.                                          |
| Security Operations   | Review and approve security configurations, manage digital certificates, monitor for compliance, and conduct regular audits of administrative actions. |

---

### 4. Working Instructions

#### 4.1 Accessing the Admin Console

1.  Navigate to the TriveraCore platform login page.
2.  Log in with your administrator credentials.
3.  From the main dashboard, navigate to the **/admin** URL to access the Admin Console.

#### 4.2 User Management

1.  Click on **User Management** in the left-hand navigation menu.
2.  To add a new user, click the **Add User** button and fill in the required details (name, email, role).
3.  To modify an existing user, locate the user in the list, click **Edit**, and update their information or role (admin, user, requester).
4.  To remove a user, select the user and click the **Delete** button. Confirm the action when prompted.

#### 4.3 System Configuration

1.  Select **System Configuration** from the navigation menu.
2.  Adjust platform-wide settings as needed, such as session timeouts, branding elements, and feature flags.
3.  Click **Save Configuration** to apply the changes.

#### 4.4 Tenant Management

1.  Go to the **Tenant Management** section.
2.  View the list of active tenants. To add a new tenant, click **Create Tenant** and complete the setup form.
3.  To configure an existing tenant, select it from the list and adjust its specific settings.

#### 4.5 AI Analyst Configuration

1.  Navigate to **AI Analyst Configuration**.
2.  Configure the parameters for the AI analyst models, such as data sources, analysis thresholds, and reporting formats.
3.  Save the configuration to update the AI analyst's behavior.

#### 4.6 Demo Lead Tracking

1.  Access the **Demo Lead Tracking** section.
2.  Review the list of leads generated from demo requests.
3.  Update the status of each lead as it moves through the sales pipeline.

#### 4.7 Certificate Management

1.  Go to **Certificate Management**.
2.  Upload new SSL/TLS certificates by clicking **Upload Certificate**.
3.  Monitor the expiration dates of existing certificates and renew them as needed.

#### 4.8 Report History

1.  Select **Report History** to view a log of all generated reports.
2.  Use the search and filter functions to locate specific reports.
3.  Download reports for auditing or archival purposes.

#### 4.9 System Health Overview

1.  Click on **System Health** in the navigation menu.
2.  Monitor key performance indicators (KPIs) such as server uptime, CPU utilization, and memory usage.
3.  Review system logs for any errors or warnings that require attention.

#### 4.10 First-Run Setup

1.  For new deployments, access the **First-Run Setup** checklist.
2.  Complete each item on the checklist to ensure the platform is correctly configured.
3.  Mark each step as complete as you proceed.

---

### 5. GDPR and Legal Compliance

*   All user data, including names, email addresses, and roles, must be handled in strict accordance with the General Data Protection Regulation (GDPR).
*   Role-based access control (RBAC) must be enforced to ensure users can only access data and functionality appropriate for their role.
*   All administrative actions performed within the Admin Console are logged to create a comprehensive audit trail. These logs must be reviewed regularly by the Security Operations team.

---

### 6. Data Retention

| Data Type               | Retention Period                                    |
| ----------------------- | --------------------------------------------------- |
| User Account Information| For the duration of the user's employment or contract.|
| System & Audit Logs     | 12 months, stored in a secure, tamper-proof archive.|
| Report History          | 5 years, as required for compliance and auditing.   |

---

### 7. Related Documents

*   User Access Management SOP
*   Incident Response Plan
*   Data Classification and Handling Policy

---

*For queries about this SOP, contact the Security Operations team.*
