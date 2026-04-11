# Compliance Features — User Guide

> **TriveraCore Team Operations Portal**
> Last updated: April 2026

This guide covers all compliance-related features available in the TriveraCore portal, including the Compliance Audit Log, Scorecard, Calendar, and Webhook integrations. These tools are designed to support GDPR compliance workflows, evidence management, and automated monitoring.

---

## Table of Contents

1. [Compliance Audit Log](#compliance-audit-log)
2. [Compliance Scorecard](#compliance-scorecard)
3. [Evidence Integrity Checks](#evidence-integrity-checks)
4. [DPIA Management](#dpia-management)
5. [SLA Breach Monitoring](#sla-breach-monitoring)
6. [Data Retention & Archival](#data-retention--archival)
7. [Dashboard Presets](#dashboard-presets)

---

## Compliance Audit Log

The Compliance Audit Log is the central hub for all compliance-related events. Access it from the sidebar under **Investigations > Compliance Audit Log**.

### Navigating the Audit Log

The audit log displays events in reverse chronological order. Each entry shows the event type, severity, timestamp, and a brief description. Events are colour-coded by type for quick scanning.

| Event Type | Colour | Description |
|---|---|---|
| Integrity Check | Amber | Evidence hash verification results |
| SLA Breach | Red | Service level agreement violations |
| DPIA Review | Blue | Data Protection Impact Assessment decisions |
| Template Change | Purple | Compliance template modifications |
| Archival | Slate | Data retention and archival actions |
| Escalation | Orange | Alert escalation events |

### Filtering and Search

Use the search bar at the top to filter events by keyword. The severity filter allows you to narrow results to Critical, High, Medium, or Low events. Date range filters are available for time-bounded queries.

### Event Details

Click any event row to expand the detail drawer on the right side. The drawer shows the full event payload, associated metadata, and links to related records (e.g., the specific DPIA or SLA alert that triggered the event).

### Settings Tab

The Settings tab within the Audit Log allows administrators to configure retention policies, digest email schedules, and compliance thresholds. Changes to these settings are themselves logged as audit events.

---

## Compliance Scorecard

The Scorecard provides an executive-level summary of your organisation's compliance posture across three dimensions.

### Accessing the Scorecard

Navigate to the **Scorecard** tab within the Compliance Audit Log page. The scorecard aggregates data from SLA monitoring, DPIA workflows, and evidence integrity checks into a single weighted score.

### Score Calculation

The overall compliance score is calculated using the following weighted formula:

| Component | Weight | Metric |
|---|---|---|
| SLA Performance | 40% | Percentage of alerts resolved within SLA thresholds |
| DPIA Completion | 30% | Percentage of DPIAs approved out of total submitted |
| Evidence Integrity | 30% | Percentage of evidence items passing hash verification |

Scores above 90% display in green, 70-89% in amber, and below 70% in red.

### Date Range Filtering

Use the From and To date pickers to scope the scorecard to a specific period. Leave both empty to see all-time metrics.

### Exporting to PDF

Click the **Export PDF** button to generate a landscape A4 PDF with the full scorecard. The PDF includes a unique report ID, generation timestamp, and confidential watermark. The file downloads automatically with the naming pattern `compliance-scorecard-YYYY-MM-DD-RPT-XXXXX.pdf`.

---

## Evidence Integrity Checks

Evidence integrity checks verify that stored evidence files have not been tampered with since their original upload. The system computes SHA-256 hashes at upload time and periodically re-verifies them.

### How It Works

A background job runs integrity checks on a configurable schedule. Each run selects a batch of evidence items, recomputes their hashes, and compares against the stored originals. Any mismatch is flagged as a potential tamper event.

### Viewing Results

Integrity check results appear in the Compliance Audit Log with the "Integrity Check" event type. Each event shows the number of items checked, passed, and failed. Failed items include the evidence ID and the expected vs actual hash values.

### Tamper Alerts

When a tamper is detected, the system automatically creates a high-severity compliance event, dispatches webhook notifications to configured SIEM/SOAR endpoints, and sends an email alert to the compliance team.

---

## DPIA Management

Data Protection Impact Assessments (DPIAs) track the review and approval of data processing activities that may pose risks to individual privacy.

### Creating a DPIA

Navigate to **Investigations > DPIA Registry** to create a new assessment. Fill in the processing activity name, description, data categories, and risk assessment. Submit for review.

### Review Workflow

Submitted DPIAs appear in the review queue. Authorised reviewers can approve or reject each DPIA with comments. Both actions are logged in the Compliance Audit Log and trigger webhook notifications if configured.

### DPIA Calendar Events

Approved DPIAs with review dates automatically appear in the Compliance Calendar as blue markers. The system sends email reminders before upcoming review deadlines based on your reminder configuration.

---

## SLA Breach Monitoring

The SLA monitoring system tracks response and resolution times for alerts across all severity levels.

### Breach Detection

A background job continuously monitors open alerts against their configured SLA thresholds. When an alert exceeds its response or resolution deadline, a breach event is created.

### Escalation Workflow

SLA breaches follow a two-tier escalation model. First-tier escalation notifies the assigned analyst and their manager. If the breach remains unresolved, second-tier escalation notifies senior management and creates a high-priority compliance event.

### SLA Calendar Events

Active SLA breaches appear in the Compliance Calendar as red markers, making it easy to identify deadline pressure at a glance.

---

## Data Retention & Archival

The retention system automatically archives and purges compliance data based on configurable policies.

### Retention Policies

Configure retention periods in the Settings tab of the Compliance Audit Log. Policies define how long different event types are retained before archival. Archived events are moved to cold storage and can be restored on demand.

### Archival Events

Each archival action is logged in the Compliance Audit Log and triggers webhook notifications to configured endpoints. This ensures a complete chain of custody for compliance data.

---

## Dashboard Presets

Administrators can configure default dashboard layouts for different user roles, ensuring that analysts, managers, and admins each see the most relevant widgets when they first access the portal.

### Managing Presets (Admin Only)

On the **My Dashboard** page, administrators will see a **Role Presets** button (crown icon) in the header. Clicking it opens the preset management dialog where you can:

1. **Select a role** (Admin, Manager, Analyst, User) from the dropdown.
2. **View the current preset** — see which widgets are active and who last modified it.
3. **Save current layout as preset** — your personal dashboard layout becomes the default for the selected role.
4. **Push to all users** — overwrite all personal layouts for users of that role with the preset.
5. **Reset to default** — restore the built-in default layout for that role.

### How Presets Apply

When a user visits My Dashboard for the first time (or has no saved personal layout), the system checks for a role preset. If one exists, it is applied automatically. Users can then customise their layout, which takes priority over the role preset. A "Using role preset" indicator appears when the active layout comes from a preset rather than personal configuration.
