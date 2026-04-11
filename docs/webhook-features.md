# Webhook & Integration Features — User Guide

> **TriveraCore Team Operations Portal**
> Last updated: April 2026

This guide covers all webhook and external integration features, including SIEM/SOAR webhook subscriptions, the delivery dashboard, payload customisation, alerting thresholds, rate limiting, and the compliance calendar.

---

## Table of Contents

1. [Webhook Subscriptions](#webhook-subscriptions)
2. [Webhook Delivery Dashboard](#webhook-delivery-dashboard)
3. [Payload Customisation](#payload-customisation)
4. [Payload Templates](#payload-templates)
5. [Alerting Thresholds](#alerting-thresholds)
6. [Rate Limiting](#rate-limiting)
7. [Delivery Retry](#delivery-retry)
8. [Compliance Calendar](#compliance-calendar)
9. [Calendar Subscriptions (iCal)](#calendar-subscriptions-ical)
10. [Calendar Event Notes](#calendar-event-notes)
11. [Calendar Email Reminders](#calendar-email-reminders)

---

## Webhook Subscriptions

Webhook subscriptions allow you to push compliance events to external systems such as SIEM platforms (Splunk, Elastic), SOAR tools (Palo Alto XSOAR, Swimlane), or custom integrations.

### Creating a Webhook

Navigate to the **Webhooks** tab in the Compliance Audit Log page. Click **Add Webhook** and fill in:

| Field | Description | Required |
|---|---|---|
| URL | The HTTPS endpoint that will receive POST requests | Yes |
| Secret | A shared secret used for HMAC-SHA256 signature verification | Yes |
| Event Types | Which compliance events trigger this webhook | Yes (at least one) |

Available event types are: SLA Breach, DPIA Approval, DPIA Rejection, Integrity Tamper, Escalation, and Archival.

### Webhook Payload

Each webhook delivery sends a JSON POST request with the following structure:

```json
{
  "event_type": "sla_breach",
  "severity": "high",
  "title": "SLA breach detected for alert #1234",
  "description": "Response time exceeded 4h threshold",
  "timestamp": "2026-04-11T10:30:00.000Z",
  "source": "TriveraCore Compliance",
  "metadata": {
    "alertId": 1234,
    "region": "EMEA"
  }
}
```

### Signature Verification

Every delivery includes an `X-Webhook-Signature` header containing an HMAC-SHA256 hash of the request body, computed using your shared secret. Verify this signature on your receiving end to ensure the payload has not been tampered with in transit.

### Testing a Webhook

Click the **Send** (paper plane) icon on any webhook card to dispatch a test payload. Test deliveries use the event type "test" and contain sample data. Check your endpoint's response to confirm connectivity.

### Enabling and Disabling

Use the toggle switch on each webhook card to enable or disable deliveries without deleting the subscription. Disabled webhooks retain their configuration and delivery history.

---

## Webhook Delivery Dashboard

The Delivery Dashboard provides aggregate visibility into webhook performance. Access it from the sidebar under **Investigations > Webhook Dashboard** or via the link on the Compliance Audit Log page.

### KPI Cards

The top row displays five key metrics for the selected time period:

- **Total Deliveries** — all delivery attempts
- **Delivered** — successful deliveries (HTTP 2xx)
- **Failed** — deliveries that returned errors or timed out
- **Avg Latency** — mean response time across all deliveries
- **Success Rate** — percentage of successful deliveries

### Charts

Two visualisations are provided:

1. **Delivery Trend** — a daily bar chart showing delivered vs failed counts over the selected period
2. **Event Type Distribution** — a doughnut chart breaking down deliveries by compliance event type

### Per-Webhook Breakdown

Below the charts, a table lists each webhook endpoint with its individual success rate, total deliveries, average latency, and last delivery timestamp. Use this to identify underperforming endpoints.

### Time Range Filter

Select from 7, 14, 30, or 90 day windows using the buttons in the header. The dashboard auto-refreshes data when the range changes.

---

## Payload Customisation

Control which fields are included in webhook payloads on a per-subscription basis.

### Configuration Modes

Each webhook supports three payload modes:

| Mode | Behaviour |
|---|---|
| All Fields | Send the complete payload (default) |
| Include Only | Send only the fields you select |
| Exclude | Send all fields except the ones you select |

### Configuring Fields

Click the **Pencil** icon on a webhook card to open the payload configuration editor. Select your mode and check/uncheck individual fields: `event_type`, `severity`, `title`, `description`, `metadata`, `timestamp`, `source`.

A live JSON preview shows exactly what the receiving endpoint will see based on your current configuration.

### Creating with Custom Payload

When creating a new webhook, expand the "Payload Configuration" section in the create form to set the field filter before the first delivery.

---

## Payload Templates

For advanced integrations that require a specific JSON structure, payload templates let you define a custom output format using Handlebars-style variables.

### Writing a Template

Click the **FileText** icon on a webhook card to open the template editor. Write your template using `{{variable}}` placeholders:

```json
{
  "alert": {
    "type": "{{event_type}}",
    "level": "{{severity}}",
    "message": "{{title}}: {{description}}"
  },
  "source_system": "TriveraCore",
  "received_at": "{{timestamp}}"
}
```

### Available Variables

All standard payload fields are available as template variables: `event_type`, `severity`, `title`, `description`, `timestamp`, `source`, and all keys within `metadata`.

### Preview

Click **Preview** to see the rendered output with sample data. This helps verify your template before saving.

### Priority

When both a payload template and field customisation are configured, the template takes priority. The field filter is only applied when no template is set.

---

## Alerting Thresholds

Configure automatic alerts when a webhook's failure rate exceeds acceptable levels.

### Setting a Threshold

Click the **AlertTriangle** icon on a webhook card to configure:

- **Failure Rate (%)** — the percentage of failed deliveries that triggers an alert (e.g., 20%)
- **Window (minutes)** — the rolling time window to evaluate (e.g., 60 minutes)

When the failure rate within the window exceeds your threshold, the system sends a notification to the portal owner with the webhook URL, current failure rate, and the number of failures.

### Clearing a Threshold

Set both values to 0 or leave them empty to disable threshold alerting for that webhook.

---

## Rate Limiting

Prevent overwhelming external endpoints by configuring per-webhook delivery rate limits.

### Configuration

Click the **Clock** icon on a webhook card to set the maximum number of deliveries per minute. When the limit is reached, excess deliveries are recorded with a `rate_limited` status and shown with an amber indicator in the delivery history.

### Recommended Settings

For most SIEM integrations, a limit of 60-120 deliveries per minute is appropriate. For development or testing endpoints, consider lower limits (10-30/min) to avoid flooding.

---

## Delivery Retry

Failed webhook deliveries are automatically retried using exponential backoff: 1 minute, 5 minutes, 30 minutes, 2 hours, and 12 hours. After 5 consecutive failures, the delivery is marked as permanently failed.

### Auto-Disable

If a webhook accumulates 10 consecutive failures across all deliveries, it is automatically disabled to prevent continued failures. Re-enable it manually after resolving the endpoint issue.

### Manual Retry

In the delivery history (expand any webhook card), failed deliveries show a **Retry** button. Click it to immediately re-attempt the delivery. The result (success or failure) is shown in a toast notification, and the delivery history refreshes automatically.

---

## Compliance Calendar

The Compliance Calendar provides a monthly view of all compliance-related deadlines and events. Access it from the sidebar under **Investigations > Compliance Calendar**.

### Event Types

The calendar displays four categories of events, each with a distinct colour:

| Colour | Event Type | Source |
|---|---|---|
| Blue | DPIA Review | Upcoming DPIA review deadlines |
| Red | SLA Breach | Active SLA breach alerts |
| Green | Integrity Check | Scheduled and completed integrity check runs |
| Amber | Digest | Scheduled compliance digest emails |

### Navigation

Use the left/right arrows to move between months. The **Today** button returns to the current month. Event type filter toggles in the sidebar let you show or hide specific categories.

### Event Details

Click any date with events to expand the detail sidebar on the right. Each event card shows the title, description, severity, and a link to the source record. Click the link to navigate directly to the related DPIA, SLA alert, or integrity check.

---

## Calendar Subscriptions (iCal)

Subscribe to compliance events in your preferred calendar application (Outlook, Google Calendar, Apple Calendar) using the iCal feed.

### Subscribing

Click the **Subscribe** button in the calendar header to open the subscription dialog. Configure:

- **Lookahead Period** — how many months of future events to include (1-12 months)
- **Event Types** — optionally filter to specific event types (leave empty for all)

Copy the generated URL and add it as a calendar subscription in your application.

### How to Add in Calendar Apps

**Google Calendar:** Settings > Add calendar > From URL > paste the URL

**Outlook:** File > Account Settings > Internet Calendars > New > paste the URL

**Apple Calendar:** File > New Calendar Subscription > paste the URL

The feed updates automatically. Your calendar app will periodically poll the URL for new events (typically every 12-24 hours depending on the app).

---

## Calendar Event Notes

Add personal annotations to any compliance calendar event for context, reminders, or follow-up actions.

### Adding a Note

Click any event in the calendar detail sidebar to expand it. Click the **Add Note** (message icon) button to open the note editor. Type your note and click **Save**.

### Editing and Viewing

Existing notes display below the event details. Click the note text to edit it. Notes are saved per-user and per-event, so each team member can maintain their own annotations without affecting others.

---

## Calendar Email Reminders

Receive email notifications before upcoming compliance deadlines.

### How It Works

A background job runs hourly to check for upcoming compliance events. When an event falls within the configured reminder window, an email is sent to the compliance team with the event details, deadline, and a direct link to the relevant page.

### Reminder Windows

The system checks for events occurring within 1 day, 3 days, and 7 days. Each reminder is sent only once per event to avoid duplicate notifications.

### Configuration

Reminder settings are managed through the Compliance Audit Log Settings tab. Configure which event types trigger reminders and the email recipients.
