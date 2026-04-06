# Regulatory Monitor — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** Compliance officers and senior analysts
**Tool Key:** regulatory_monitor
**SOP Type:** sop
**Estimated Minutes:** 30
---
## 1. Purpose
The Regulatory Monitor provides automated monitoring of regulatory changes through RSS feed aggregation, jurisdiction tracking, compliance impact assessment, and alert notifications.
---
## 2. Scope
Covers all regulatory monitoring activities across jurisdictions relevant to the organisation's operations.
---
## 3. Feed Management
### 3.1 Adding RSS Feeds
1. Navigate to **Regulatory Monitor** from the sidebar.
2. Click **+ Add Feed**.
3. Enter the RSS feed URL and assign a jurisdiction.
4. Set the polling frequency (hourly, daily).
5. Click **Save** — the system begins polling immediately.

### 3.2 Pre-Configured Feeds
The system ships with feeds for major regulators:
| Jurisdiction | Regulator | Feed |
|-------------|-----------|------|
| UK | FCA | Regulatory news and updates |
| EU | EBA | Banking authority publications |
| US | FinCEN | Financial crimes enforcement |
| Global | FATF | AML/CFT guidance |
---
## 4. Alert Processing
1. New regulatory items appear in the **Alert Queue**.
2. Review each item and assess relevance.
3. Tag with impact level: None, Low, Medium, High.
4. For High-impact items, create a compliance action item.
5. Link to affected SOPs or procedures that may need updating.
---
## 5. Compliance Impact Assessment
- For significant regulatory changes, complete a full impact assessment.
- Document which processes, SOPs, and controls are affected.
- Create action items with deadlines for required changes.
- Track completion through the Regulatory Monitor dashboard.
---
## 6. Related SOPs
- ISO Audit Tracker SOP
- GDPR Compliance SOP
