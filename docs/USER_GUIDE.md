# TriveraCore — User Guide

**Version:** 2.0 | **Date:** 9 April 2026 | **Audience:** Analysts, Investigators, Compliance Officers, Operations Managers

---

## Getting Started

### Logging In

Navigate to the platform URL and click **Sign In**. You will be redirected to the authentication portal. After successful login, you will land on the **Dashboard** (`/hub`) which provides an overview of your active cases, recent activity, and key performance indicators.

### Navigation

The platform is organised into **7 workspaces**, accessible via the sidebar navigation on the left. Each workspace groups related modules. The sidebar can be collapsed for more screen space.

The **top bar** contains:
- **Search** — Quick access to platform-wide search
- **Language Switcher** — Globe icon to change the interface language (7 languages supported)
- **Notifications** — Bell icon showing unread notification count
- **User Menu** — Profile, settings, and logout

### Changing Language

Click the **globe icon** in the top bar to open the language switcher. Select your preferred language from the dropdown. The interface labels will update immediately.

To translate dynamic page content, enable the **Auto-Translate** toggle in the language dropdown. This uses AI to translate page content in real time. You can also click **Translate All Pages** to pre-cache translations for the entire platform in your selected language.

---

## Core Operations

### Case Management

The Case Management module (`/cases`) provides full lifecycle management for investigations, incidents, and operational tasks.

**Creating a Case:** Click the **New Case** button. Select a template from the 139 available templates or start from scratch. Fill in the case details (title, description, priority, assigned analyst, due date) and click **Create**.

**Case Workflow:** Each case progresses through stages: Open, In Progress, Under Review, Escalated, Pending Approval, Closed, and Archived. Use the stage controls to advance the case through the workflow.

**Case Templates:** Templates pre-populate case fields, checklists, and SOPs based on the investigation type. Templates are managed in the Template Manager (`/template-manager`).

### Weekly Recap

The Weekly Recap (`/weekly-recap`) generates an AI-powered summary of the week's activity. Click **Generate Recap** to create a formatted report. The recap can be exported to Google Slides with one click.

### Scorecard

The Scorecard (`/scorecard`) tracks analyst performance metrics including case completion rates, response times, and quality scores. AI-generated narratives highlight trends and anomalies.

---

## Intelligence Operations

### RAZOR Central Command

RAZOR Central Command (`/razor`) is the unified intelligence dashboard. It displays:

- **Monitor Tiles** — 12+ configurable tiles showing real-time data from different intelligence domains (cyber, financial crime, regulatory, geopolitical, executive protection)
- **Feed Coverage Heatmap** — Live grid showing article volume across monitors and regions
- **3D Globe** — Interactive globe with conflict layers and feed overlay
- **Cyber Recon Quick-Launch** — 10-tool rapid investigation panel for domain, IP, hash, and CVE lookups

**Customising Monitors:** Click the settings icon on any monitor tile to rename it. Changes persist across sessions.

### Managing RSS Feeds

The Manage Feeds page (`/manage-feeds`) provides full control over the platform's 303+ RSS feed sources.

**Adding Feeds:** Use the **Feed Onboarding Wizard** for guided setup, or click **Import** to upload an OPML file for bulk import.

**Exporting Feeds:** Click the **OPML** button to download the entire feed library as a standards-compliant OPML file.

**Feed Quality:** The Feed Quality Scoring page (`/feed-quality`) shows each feed's composite score (0–100) based on frequency, freshness, and reliability. Feeds scoring below grade C should be reviewed or replaced.

**Feed Alerts:** Configure alert thresholds on the Feed Alert Settings page (`/feed-alerts`). When a feed goes stale (no new articles within the threshold period), the platform owner receives an email notification.

---

## Security Investigations

### IoC Lookup

The IoC Lookup tool (`/ioc-lookup`) analyses indicators of compromise (IPs, domains, URLs, file hashes). Enter an indicator and click **Analyse**. The tool will:

1. Query 6+ public threat intelligence APIs in parallel
2. Retrieve GeoIP data, DNS resolution, blocklist status, and malware signatures
3. Optionally query VirusTotal (if API key configured)
4. Generate an AI-powered verdict with confidence score and MITRE ATT&CK technique mapping

Results are saved to the lookup history for future reference.

### KQL Query Library

The KQL Query Library (`/kql-library`) contains 27 verified Kusto Query Language queries for Microsoft Sentinel. Queries are organised by domain (cloud, email, endpoint, identity, network) and include:

- Query name and description
- Full KQL code with copy-to-clipboard
- MITRE ATT&CK technique mapping
- Sentinel table references
- Severity classification

### MITRE ATT&CK Coverage Matrix

The MITRE Matrix page (`/mitre-matrix`) displays an interactive tactic-vs-technique grid. Colour intensity indicates detection coverage. Click any technique to see linked detection rules and KQL queries. Use this to identify coverage gaps in your detection strategy.

### Investigation Playbooks

The Investigation Playbooks page (`/investigation-playbooks`) provides 7 step-by-step investigation workflows:

| Playbook | Use Case |
|---|---|
| **Incident Triage** | Initial assessment of security incidents |
| **User Investigation** | Investigating suspicious user behaviour |
| **Device Investigation** | Analysing compromised endpoints |
| **IoC Analysis** | Deep-dive into indicators of compromise |
| **Authentication Forensics** | Tracing authentication anomalies |
| **Scope Drift Detection** | Identifying lateral movement |
| **Honeypot Analysis** | Analysing honeypot interactions |

Each playbook includes KQL query templates that can be copied and executed in your SIEM.

### STIX/TAXII Feeds

The STIX Feed Manager (`/stix-feeds`) allows you to configure TAXII 2.1 feed sources from MISP, OpenCTI, or custom TAXII servers. Configure the collection URL, authentication, and polling interval. Imported IoCs are automatically added to the IoC Lookup history.

### Threat Reports

The Threat Reports page (`/threat-reports`) generates AI-powered threat intelligence reports from IoC lookup results. Three formats are available:

- **Executive Summary** — High-level overview for leadership
- **Technical Analysis** — Detailed technical breakdown for analysts
- **IoC List** — Structured list of indicators with enrichment data

### Investigation Timeline

The Investigation Timeline (`/investigation-timeline`) provides a unified chronological view of all security events including IoC lookups, threat reports, feed alerts, STIX imports, and RAZOR escalations. Filter by event type, severity, and date range.

---

## Compliance

### Compliance Hub

The Compliance Hub (`/compliance`) supports 9 regulatory frameworks:

| Framework | Focus |
|---|---|
| ISO 27001 | Information security management |
| ISO 27009 | Sector-specific ISMS |
| DORA | Digital operational resilience |
| GDPR | Data protection and privacy |
| NIST CSF 2.0 | Cybersecurity framework |
| SOX | Financial reporting controls |
| SOC 2 | Service organisation controls |
| ITIL 4 | IT service management |
| COBIT | IT governance |

Each framework includes pre-seeded controls, assessment workflows, and evidence management.

### Detection Engine

The Detection Engine (`/detection-engine`) runs 25 automated detection rules covering fraud, AML, compliance, and cyber threat domains. Rules execute on a 4-hour cycle and generate alerts with severity classification.

---

## Administration

### Training System

The Training System (`/training`) provides SOP-based training plans with quizzes. Training plans are built from the platform's 85 standard operating procedures and working instructions. Quizzes support multiple question types, scoring, and retake policies.

### Template Manager

The Template Manager (`/template-manager`) provides a copy-on-write template system with 139 templates covering case templates, report templates, IR playbooks, SOP templates, and search configurations.

### Notification Rules

The Notification Rules page (`/notification-rules`) allows configuration of automated notifications based on event triggers (case status changes, SLA breaches, compliance deadlines, feed alerts) with condition matching and delivery channel selection (in-app, email).

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl + K` | Open global search |
| `Ctrl + N` | Create new case |
| `Ctrl + /` | Toggle sidebar |
| `Esc` | Close modal/dialog |

---

## Getting Help

- **Platform Docs** (`/platform-docs`) — Comprehensive in-app documentation
- **Help Centre** (`/help`) — Searchable knowledge base
- **SOP Library** (`/sop-library`) — 85 standard operating procedures
- **Platform Assistant** — AI-powered help bot (floating icon in bottom-right)

---

*User Guide generated by TriveraCore Documentation System — 9 April 2026*
