# Analyst Schedules — Standard Operating Procedure

**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only

---

### 1. Purpose

This document outlines the standard operating procedure for the Analyst Schedules module in the TriveraCore platform. The module is designed to facilitate the management of analyst shifts and ensure adequate operational coverage. Its primary purpose is to provide a centralized system for assigning shifts, monitoring weekly coverage, and maintaining a clear overview of team availability.

---

### 2. Scope

This SOP applies to all personnel responsible for managing analyst teams and schedules within the Security Operations department. This includes, but is not limited to, Security Operations Managers and Team Leads.

---

### 3. Roles and Responsibilities

| Role                      | Responsibility                                                                                                                                      |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Security Operations Manager | - Overall responsibility for ensuring adequate analyst coverage.<br>- Configuring the minimum coverage threshold.<br>- Reviewing and approving weekly schedules. |
| Team Lead                 | - Assigning daily shifts to analysts (AM, PM, Full Day, Off).<br>- Bulk importing schedule data via CSV.<br>- Monitoring the weekly coverage grid for gaps.      |
| Analyst                   | - Viewing their assigned schedule.                                                                                                                  |

---

### 4. Working Instructions

#### 4.1 Accessing the Analyst Schedules Module

1.  Log in to the TriveraCore platform.
2.  Navigate to the main dashboard.
3.  From the left-hand navigation menu, click on **Analyst Schedules** (`/analyst-schedules`).

#### 4.2 Configuring Minimum Coverage Threshold

1.  In the Analyst Schedules module, locate the **Settings** button in the top-right corner.
2.  Click on **Settings** to open the configuration panel.
3.  Enter the desired number for the minimum coverage threshold in the **Minimum Analysts per Shift** field.
4.  Click **Save Changes** to apply the new threshold.

#### 4.3 Assigning Individual Shifts

1.  From the weekly coverage grid, identify the analyst and the day for which a shift needs to be assigned.
2.  Click on the corresponding cell in the grid.
3.  A dropdown menu will appear with the following options: **AM**, **PM**, **Full Day**, **Off**.
4.  Select the appropriate shift for the analyst.
5.  The grid will automatically update to reflect the new assignment.

#### 4.4 Bulk Importing Schedules via CSV

1.  Prepare a CSV file with the schedule data. The file must contain the following columns in order: `AnalystID`, `Date`, `Shift`.
2.  In the Analyst Schedules module, click on the **Import Schedule** button.
3.  In the dialog box that appears, click **Choose File** and select your prepared CSV file.
4.  Click **Upload** to import the schedule data. The system will validate the data and update the weekly coverage grid accordingly.

---

### 5. GDPR and Legal Compliance

-   All data within the Analyst Schedules module is classified as **Internal Use Only** and must be handled in accordance with the company's data protection policies.
-   Personally Identifiable Information (PII) is limited to analyst names and their assigned shifts.
-   Access to this module is restricted to authorized personnel and all actions are recorded in the system's audit trail for compliance and security monitoring.
-   Data must not be exported or shared with unauthorized individuals or external parties.

---

### 6. Data Retention

| Data Type              | Retention Period |
| ---------------------- | ---------------- |
| Analyst Shift Data     | 24 months        |
| Coverage Threshold Log | 36 months        |
| CSV Import History     | 12 months        |

---

### 7. Related Documents

-   Incident Response SOP
-   Security Monitoring SOP
-   Data Protection Policy

---

*For queries about this SOP, contact the Security Operations team.*
