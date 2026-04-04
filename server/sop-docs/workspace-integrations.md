# Workspace Integrations — Standard Operating Procedure

**Version:** 1.0  
**Owner:** Security Operations  
**Last Reviewed:** Q2 2026  
**Classification:** Internal — Managers / Admins

---

## 1. Purpose

Workspace Integrations connect TriveraCore to your team's messaging platforms (Slack, Microsoft Teams, Google Chat) so that operational alerts, service request notifications, and RAZOR intelligence alerts are delivered directly to the relevant channels without requiring team members to monitor the portal continuously.

---

## 2. Supported Platforms

| Platform | Webhook Type | Supported Events |
|---|---|---|
| Slack | Incoming Webhook | All event types |
| Microsoft Teams | Incoming Webhook | All event types |
| Google Chat | Incoming Webhook | All event types |

---

## 3. Setting Up an Integration

1. Navigate to **Workspace Integrations** in the sidebar (Managers / Admins only)
2. Click **Add Integration**
3. Select the platform (Slack, Teams, or Google Chat)
4. Enter a descriptive **Name** (e.g. "Ops Team — Slack #intel-alerts")
5. Paste the **Webhook URL** from your messaging platform (see Section 4 for how to obtain this)
6. Select the **Event Types** to receive:
   - `new_case` — new service requests and case creations
   - `escalation` — RAZOR escalations and high-severity alerts
   - `alert` — monitoring proximity alerts and threshold breaches
   - `report` — completed report notifications
   - `system` — system health and error notifications
7. Click **Save Integration**
8. Click **Test** to send a test message and verify the connection

---

## 4. Obtaining Webhook URLs

### Slack
1. Go to **api.slack.com/apps** → Your App → **Incoming Webhooks**
2. Enable Incoming Webhooks
3. Click **Add New Webhook to Workspace**
4. Select the target channel
5. Copy the Webhook URL

### Microsoft Teams
1. In Teams, go to the target channel → **...** → **Connectors**
2. Search for **Incoming Webhook** → Configure
3. Enter a name and optional icon
4. Click **Create** and copy the URL

### Google Chat
1. In Google Chat, open the target Space → **Manage webhooks**
2. Click **Add webhook**
3. Enter a name and optional avatar URL
4. Click **Save** and copy the URL

---

## 5. Managing Integrations

- **Enable / Disable** — toggle an integration on or off without deleting it (useful for maintenance windows)
- **Edit** — update the webhook URL or event types
- **Delete** — permanently remove an integration (requires confirmation)
- **Test** — send a test message at any time to verify the connection is live

---

## 6. Event Routing Best Practice

Recommended channel structure:

| Channel | Event Types |
|---|---|
| `#intel-alerts` | escalation, alert |
| `#ops-requests` | new_case, report |
| `#ops-system` | system |

Avoid routing all events to a single high-traffic channel — alert fatigue reduces response effectiveness.

---

## 7. Troubleshooting

| Issue | Likely Cause | Resolution |
|---|---|---|
| Test message not received | Incorrect webhook URL | Re-copy the URL from the platform; check for trailing spaces |
| Integration shows as inactive | Webhook expired or revoked | Generate a new webhook URL and update the integration |
| Duplicate notifications | Multiple integrations for same channel | Review and remove duplicate integrations |
| Missing event types | Event type not selected | Edit the integration and enable the required event types |
