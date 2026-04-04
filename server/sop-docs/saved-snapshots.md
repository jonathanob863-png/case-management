# Saved Snapshots — Standard Operating Procedure

**Version:** 1.0  
**Owner:** Security Operations  
**Last Reviewed:** Q2 2026  
**Classification:** Internal Use Only

---

## 1. Purpose

The Saved Snapshots module provides a robust system for preserving the state of KPI dashboards at specific points in time. This functionality is critical for tracking performance trends, preparing period-over-period reports, and conducting historical analysis. The module allows users to capture, label, and annotate snapshots, set baselines for comparison, and compare historical KPI states to identify patterns and deviations.

---

## 2. Scope

This SOP applies to all personnel who utilize the TriveraCore platform for performance monitoring, business intelligence, and strategic planning. This includes, but is not limited to, Business Analysts, Data Analysts, and Department Heads who rely on accurate historical data for their reporting and decision-making processes.

---

## 3. Roles and Responsibilities

| Role                  | Responsibility                                                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **System Administrator**  | Manages user access to the module and ensures its proper configuration and maintenance.                                                     |
| **Data Analyst**          | Captures, labels, and annotates dashboard snapshots. Sets baselines and performs historical comparisons to generate insights and reports.     |
| **Department Head**       | Reviews historical performance data and reports generated from snapshots to inform strategic decisions and track team performance over time. |

---

## 4. Working Instructions

### 4.1 Capturing a Snapshot

1.  Navigate to the desired KPI dashboard within the TriveraCore platform.
2.  Ensure the dashboard is configured with the correct filters and data range you wish to preserve.
3.  Click the **Save Snapshot** button located in the top-right corner of the dashboard view.
4.  A dialog box will appear. Enter a descriptive **Snapshot Name** and add any relevant notes in the **Annotation** field.
5.  Click **Save** to capture the current state of the dashboard.

### 4.2 Viewing and Managing Snapshots

1.  From the main navigation menu, go to **Dashboards > Saved Snapshots**.
2.  You will see a list of all saved snapshots, sortable by name, date, or creator.
3.  To view a snapshot, click on its name in the list. The platform will render the dashboard exactly as it was at the time of capture.
4.  To delete a snapshot, select it from the list and click the **Delete** button. A confirmation will be required.

### 4.3 Setting a Baseline

1.  In the **Saved Snapshots** list, locate the snapshot you wish to use as a performance baseline.
2.  Click the **More Options** (three dots) icon next to the snapshot name and select **Set as Baseline**.
3.  This snapshot will now be marked with a 'Baseline' tag and will be used as the default for comparison.

### 4.4 Comparing Snapshots

1.  Open any saved snapshot or a live dashboard.
2.  Click the **Compare** button in the top toolbar.
3.  Select a baseline snapshot and another snapshot from the list to compare against.
4.  The platform will display a side-by-side or overlay view, highlighting the differences in KPI values between the two selected points in time.

---

## 5. GDPR and Legal Compliance

- All snapshot data is considered an extension of the original dashboard data and is subject to the same data protection and privacy policies.
- Annotations and labels must not contain any Personal Identifiable Information (PII) unless explicitly required for the analysis and permitted under GDPR guidelines.
- Access to and modifications of snapshots are logged in the system's audit trail to ensure accountability and compliance. All audit logs are retained as per the platform's central data retention policy.

---

## 6. Data Retention

| Data Type             | Retention Period                                                              |
| --------------------- | ----------------------------------------------------------------------------- |
| **Snapshot Data**       | 5 years from the date of creation, unless required for ongoing legal holds.   |
| **Snapshot Metadata**   | 7 years from the date of creation to maintain a historical record of activity. |
| **Audit Trail Logs**    | 7 years, in line with regulatory and compliance requirements.                 |

---

## 7. Related Documents

-   *KPI Dashboard Management SOP*
-   *Data Classification and Handling Policy*
-   *User Access Control SOP*

---

*For queries about this SOP, contact the Security Operations team.*
