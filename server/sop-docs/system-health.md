# System Health — Standard Operating Procedure

**Version:** 1.0  
**Owner:** Security Operations  
**Last Reviewed:** Q2 2026  
**Classification:** Internal Use Only

---

### 1. Purpose

The System Health module provides a centralized dashboard for monitoring the real-time operational status of the TriveraCore platform. It is designed to ensure platform stability, performance, and compliance by running a series of automated diagnostic checks. The module's primary purpose is to enable proactive issue detection and streamline troubleshooting, thereby minimizing downtime and operational impact.

---

### 2. Scope

This SOP applies to all personnel responsible for the administration, monitoring, and operational oversight of the TriveraCore platform, including Platform Administrators and Security Analysts.

---

### 3. Roles and Responsibilities

| Role                  | Responsibility                                                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Platform Administrator| - Monitor system health and address any failed checks.<br>- Perform troubleshooting based on self-diagnosis documentation.<br>- Escalate unresolved issues to the engineering team. |
| Security Analyst      | - Review ISO compliance status and RAZOR alerts.<br>- Investigate security-related anomalies flagged by the health checks.<br>- Ensure GDPR and legal compliance requirements are met. |

---

### 4. Working Instructions

#### 4.1 Accessing the System Health Module

1.  Log in to the TriveraCore platform.
2.  Navigate to the main dashboard.
3.  In the left-hand navigation menu, click on **System Health** or navigate directly to `/system-health`.

#### 4.2 Interpreting Diagnostic Checks

The System Health dashboard displays the status of eight automated checks. A green status indicates normal operation, while a red status indicates an issue that requires attention.

1.  **Cases:** Verifies that the case management system is processing new cases correctly.
2.  **SLA Breaches:** Monitors for any breaches of Service Level Agreements (SLAs).
3.  **RAZOR Alerts:** Checks the status of the RAZOR alerting system.
4.  **ISO Compliance Status:** Confirms that the platform meets all ISO compliance requirements.
5.  **Active Escalations:** Tracks the number of active escalations and their status.
6.  **Country Risk Data:** Ensures that the country risk data feed is up-to-date.
7.  **Dashboard Statistics:** Validates the accuracy of the statistics displayed on the main dashboard.
8.  **Self-Diagnosis Documentation:** Confirms that the self-diagnosis documentation is accessible.

#### 4.3 Troubleshooting

1.  If a check has a red status, click on the check for more details.
2.  Refer to the **Self-Diagnosis Documentation** for troubleshooting steps.
3.  If the issue cannot be resolved, escalate to the Platform Administrator.

#### 4.4 Auto-Refresh

The dashboard is equipped with an auto-refresh capability that updates the status of the checks every 5 minutes. To manually refresh the data, click the **Refresh** button at the top of the page.

---

### 5. GDPR and Legal Compliance

- The System Health module primarily processes operational and system-level data. It does not directly handle personal data.
- All data processed and displayed within this module must be handled in accordance with the company's data protection policies and GDPR.
- Audit trails of actions taken within the System Health module are logged and retained for security and compliance purposes.

---

### 6. Data Retention

| Data Type                 | Retention Period |
| ------------------------- | ---------------- |
| Diagnostic Check Results  | 90 days          |
| System Logs               | 1 year           |
| Audit Trails              | 7 years          |

---

### 7. Related Documents

-   Incident Response SOP
-   Data Protection Policy
-   Platform Administration Guide

---

*For queries about this SOP, contact the Security Operations team.*
