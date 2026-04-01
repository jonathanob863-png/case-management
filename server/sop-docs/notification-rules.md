# Notification Rules Engine — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q1 2026
**Classification:** Internal Use Only
**Applies To:** All analysts configuring automated alerts

---

## 1. Purpose

The Notification Rules Engine allows analysts to configure automated alerts that fire when specific events occur across the platform. Rules eliminate the need to manually monitor all modules — instead, the system proactively notifies analysts when conditions they care about are met.

---

## 2. Available Triggers

| Trigger | When It Fires |
|---|---|
| RAZOR entry at or above severity | New RAZOR entry created at or above the configured severity threshold |
| RAZOR entry contains keyword | New RAZOR entry whose title or summary contains the configured keyword |
| RAZOR entry for monitored country | New RAZOR entry for a specific country |
| Case SLA breach | A case exceeds its SLA deadline without being resolved |
| Case status change | Any case changes to the configured status |
| Country risk rating change | A country's risk rating is updated |
| ISO overdue corrective action | A corrective action passes its due date without being completed |
| New high-priority case | A new case is created with HIGH or CRITICAL priority |

---

## 3. Creating a Notification Rule

1. Navigate to **Notification Rules** in the sidebar
2. Click **New Rule**
3. Enter a descriptive rule name (e.g. "Alert on CRITICAL RAZOR entries — London")
4. Select the trigger type
5. Enter the trigger value where required (e.g. severity threshold, keyword, country name)
6. Configure notification channels:
   - **In-App Notification** — appears in the notification bell in the portal header
   - **Owner Alert** — sends an email notification to the platform owner
7. Click **Create Rule**

---

## 4. Managing Rules

- Rules can be toggled on/off using the switch on each rule card
- Disabled rules do not fire but are retained for future use
- Delete rules that are no longer needed

---

## 5. Activity Log

The Activity Log shows all recent rule firings:
- Rule name
- Event type that triggered it
- Timestamp

Use the Activity Log to verify rules are working correctly and to audit alert history.

---

## 6. Recommended Rule Set

The following rules are recommended as a baseline for all deployments:

| Rule | Trigger | Value |
|---|---|---|
| Critical RAZOR alert | RAZOR severity | CRITICAL |
| High-priority case opened | New high-priority case | — |
| Case SLA breach | Case SLA breach | — |
| ISO overdue action | ISO overdue corrective action | — |

---

## 7. Quality Standards

- Do not create duplicate rules for the same condition
- Review active rules monthly and disable any that are no longer relevant
- Use descriptive rule names that clearly indicate what the rule monitors
- Test new rules by creating a test event to confirm they fire correctly
- Owner Alert rules should be used sparingly — reserve for genuinely critical conditions
