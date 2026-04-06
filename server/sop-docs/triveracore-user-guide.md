# TriveraCore — Intelligence Operations Platform
## User Guide

**Version:** 2.0  
**Owner:** Security Operations  
**Last Reviewed:** Q2 2026  
**Classification:** Internal — All Users

---

## 1. Overview

TriveraCore is the intelligence operations platform for the Security Operations team. It consolidates case management, OSINT monitoring, regulatory compliance, financial crime analysis, executive protection, HR investigations, and operational reporting into a single authenticated web application. The platform is organised into 9 dedicated workspaces, each containing specialised tools for different operational functions.

TriveraCore provides three distinct access levels tailored to each user group:

| Access Level | Who It's For | Capabilities |
|---|---|---|
| **Admin** | Platform administrators, SOMs, Team Leads | Full access to all modules including Administration, user management, system configuration, and compliance dashboards |
| **Analyst** | Intelligence analysts, investigators | Access to all operational modules — cases, RAZOR, investigations, reports, compliance tools |
| **Requester** | External teams, supported business units | Limited access to Service Request submission and request status tracking |

---

## 2. Getting Access

### Requesters (External Teams)
Navigate directly to the TriveraCore landing page and click **Submit a Request** under the TriveraCore Request portal. You will be guided through the intake form. No account is required.

### Analysts
Contact your manager or platform administrator to have your account created and assigned the **Analyst** role. You will receive a login link via email.

### Managers / Admins
Contact the platform administrator to have your account assigned the **Admin** role. Admin accounts have full visibility including metrics, compliance dashboards, approval queues, and system configuration.

---

## 3. Logging In

1. Navigate to the TriveraCore landing page.
2. Click **Sign In** to access the login screen.
3. Enter your email and password (or authenticate via your organisational SSO if configured).
4. You will be redirected to the Hub dashboard.

The first user to register on a new deployment is automatically assigned the Admin role. All subsequent registrations default to the Analyst role.

---

## 4. Navigation

TriveraCore uses a workspace-based navigation system. The platform is divided into 9 workspaces, each accessible from the top navigation bar. Within each workspace, a sidebar provides access to all tools in that workspace.

### 4.1 Workspaces

| Workspace | Purpose | Key Tools |
|---|---|---|
| **Case Management** | Full case lifecycle from intake to closure | Cases, Analyst Queue, Case Stream, Review Workflow, Service Requests |
| **RAZOR Intelligence** | OSINT monitoring, threat analysis, and intelligence collection | Central Command, 9 Monitors, Geo Map, Search Builder, RAZOR AI, Escalations, Shift Brief, Watchlist |
| **Executive Protection** | Executive risk monitoring and digital footprint analysis | Online Risk Profile, Subject Monitoring, PII Removal, Exec Intel Dashboard |
| **Financial Intelligence** | Financial crime investigation and sanctions screening | Financial Investigations, KYC/AML Hub, Financial Crime Reports, Crypto Reports |
| **Investigations** | Cross-functional investigation tools | HR Investigations, Supply Chain, Investigation Case Files, Entity Graph, Entity Register, Country Risk, Reports |
| **Compliance & Governance** | Multi-framework regulatory compliance | Compliance Hub, MCA/RCSA Attestation, AI Governance, ISO/ITIL/NIST/SOC 2/SOX Audits, GDPR |
| **Operations & Team** | Team management, scheduling, and reporting | T&D Dashboard, Team Workload, Hours Capacity, Schedule, Scorecard, Report Builder, Activity Log |
| **Knowledge Base** | Documentation, training, and support | SOP Bot, Platform Docs, Help Centre, Training Portal, Training Centre, Videos |
| **Administration** | Platform configuration and system governance | Admin Console, System Health, Security Log, Identity Governance, SaaS Clients, API Keys, Integrations |

### 4.2 Quick Navigation

The top bar provides quick access to the Dashboard button (returns to the Hub from any workspace), the workspace selector (switch between workspaces), the notification bell (view in-app notifications), and the user menu (profile, settings, and logout). The sidebar within each workspace shows all available tools. Click any tool to navigate directly to it. The sidebar collapses on mobile devices into a hamburger menu.

---

## 5. The Hub

The Hub (`/hub`) is your operational dashboard. It provides a unified view of platform activity across all workspaces, including live KPIs (active cases, pending service requests, SLA breaches, RAZOR alerts, ISO compliance status, sanctions hits, PEP matches, and MLRO queue depth), quick actions (create a new case, submit a service request, or add a RAZOR entry), the manager portal (approval queue, team capacity overview, and live case stream for Admin/Manager only), and tool shortcuts providing direct links to all major platform tools.

---

## 6. Key Workflows

### 6.1 Submitting a Service Request (Requester)
See: [Service Request Portal SOP](./service-requests.md)

### 6.2 Managing Cases (Analyst)
See: [Case Management SOP](./case-management.md)

### 6.3 RAZOR Intelligence (Analyst)
See: [RAZOR Intelligence SOP](./razor-intelligence.md)

### 6.4 Monitoring Searches (Analyst)
See: [Monitoring Searches SOP](./monitoring-searches.md)

### 6.5 HR Investigations (Analyst/Investigator)
See: [HR Investigations SOP](./hr-investigations.md)

### 6.6 KYC/AML Due Diligence (Analyst)
See: [KYC/AML Hub SOP](./kyc-aml-hub.md)

### 6.7 Financial Investigations (Analyst)
See: [Financial Investigations SOP](./financial-investigations.md)

### 6.8 Executive Protection (Analyst)
See: [Online Risk Profile SOP](./online-risk-profile.md) and [Exec Intel Dashboard SOP](./exec-intel-dashboard.md)

### 6.9 Approving Requests (Manager)
See: [Service Request Portal SOP](./service-requests.md) — Section 4.2

### 6.10 Scorecard and Metrics (Manager)
See: [Scorecard Dashboard SOP](./scorecard.md)

### 6.11 Capacity Management (Manager)
See: [Hours Capacity SOP](./hours-capacity.md)

### 6.12 Report Generation (Analyst / Manager)
See: [Automated Report Builder SOP](./automated-reports.md)

### 6.13 Compliance and Audit (Compliance Officer)
See: [ISO Audit Tracker SOP](./iso-audit-tracker.md) and [AI Governance SOP](./ai-governance-dashboard.md)

### 6.14 Identity and Access Management (Admin)
See: [Identity Governance SOP](./identity-governance.md)

### 6.15 System Administration (Admin)
See: [Admin Console SOP](./admin-console.md) and [System Health SOP](./system-health.md)

### 6.16 Workspace Notifications (Admin)
See: [Notification Rules SOP](./notification-rules.md) and [Workspace Integrations SOP](./workspace-integrations.md)

---

## 7. Report Types

TriveraCore supports multiple report types, each designed for a specific operational purpose:

| Report | Path | Purpose |
|---|---|---|
| **Online Risk Profile (ORP)** | `/online-risk-profile` | Digital footprint and exposure assessment |
| **Investigation Report (IR)** | `/investigation-report` | Structured investigation findings |
| **Due Diligence Report** | `/ddrs-report` | Due Diligence Research Summary |
| **Financial Crime Report (FCR)** | `/financial-crime-report` | Financial crime investigation findings |
| **Crypto Report (CR)** | `/crypto-report` | Cryptocurrency investigation analysis |
| **Risk Assessment (RA)** | `/risk-assessment` | Travel, event, or geopolitical risk assessment |
| **Weekly Report** | `/weekly-report` | Auto-generated weekly operational summary |
| **Monthly Report** | `/monthly-report` | Monthly operational summary with trends |
| **Automated Reports** | `/automated-reports` | AI-generated Daily Brief, Weekly Ops, Monthly Summary, QBR Pack |

All reports support Google Docs export and can be generated using AI assistance.

---

## 8. Compliance Frameworks

TriveraCore tracks compliance across 6 regulatory frameworks:

| Framework | Module | Key Features |
|---|---|---|
| **ISO 27001** | ISO Audit | Control library, findings, corrective actions, evidence tracking |
| **GDPR** | GDPR Compliance | ROPA, lawful basis, DPA register, breach register, case gating |
| **NIST CSF** | NIST Audit | Cybersecurity framework control assessment and gap analysis |
| **SOC 2** | SOC 2 Audit | Trust service criteria tracking and evidence collection |
| **SOX** | SOX Audit | Financial control assessment and compliance tracking |
| **ITIL** | ITIL Audit | Service management controls and compliance tracking |

The MCA/RCSA Attestation module (`/attestation`) provides a unified self-assessment workflow across all frameworks, tracking 12 controls across 8 categories.

---

## 9. AI Features

TriveraCore integrates AI across multiple modules. All AI outputs are advisory and require human validation before action.

| Feature | Module | What It Does |
|---|---|---|
| **RAZOR AI (Sentinel)** | RAZOR Intelligence | Automated threat classification, pattern analysis, and escalation suggestions |
| **Weekly Recap** | Case Management | AI-generated weekly case summary for Google Slides export |
| **SOP Bot** | Knowledge Base | RAG-powered chatbot answering questions against 46 SOPs |
| **Report Auto-Population** | All Reports | AI-assisted content generation for investigation reports |
| **Scorecard Narrative** | Scorecard | AI-generated performance narrative and anomaly detection |
| **SAR Draft** | Financial Intelligence | AI-assisted Suspicious Activity Report drafting |
| **PII Analysis** | PII Removal | AI-powered exposure analysis across digital platforms |
| **Search Expansion** | Monitoring Searches | AI-suggested search term expansion for monitoring |

AI usage is tracked and governed through the AI Governance Dashboard (`/ai-governance`).

---

## 10. Mobile Access

TriveraCore is fully mobile-responsive. All features are accessible on smartphones and tablets. The sidebar collapses to a hamburger menu on mobile, forms and tables scroll horizontally where needed, and the Service Request intake form is optimised for mobile submission. For the best mobile experience, add TriveraCore to your home screen (iOS: Share > Add to Home Screen; Android: Browser menu > Add to Home Screen).

---

## 11. Getting Help

The platform provides several support channels. The **SOP Bot** (`/sop-bot`) allows you to ask any operational question in natural language and receive answers sourced from all 46 SOPs and working instructions. The **Help Centre** (`/help`) contains 22 FAQ entries across 7 categories, How-To Guides, and Keyboard Shortcuts. **Platform Docs** (`/platform-docs`) provides comprehensive documentation with 18 sections covering architecture, modules, and configuration. The **Training Centre** (`/training`) offers 23 training modules with 46 downloadable documents and a 13-week onboarding curriculum. For platform issues, contact your platform administrator or raise a ticket via the internal helpdesk.

---

## 12. Data Handling and Security

All data in TriveraCore is classified as **Confidential — Internal**. Users must not share screenshots, exports, or report content with unauthorised parties. GDPR-regulated data (personal information on subjects) must only be processed with a documented lawful basis. Session cookies expire after 24 hours of inactivity, and users should always log out on shared devices. All user actions are recorded in the Activity Log (`/activity-log`) for audit purposes, and security events are tracked in the Security Log (`/security-log`) with SIEM integration. Any suspected data breach or unauthorised access must be reported to the DPO and platform administrator immediately.

---

## 13. Complete SOP Library

The following SOPs are available in the SOP Bot and Training Centre:

| SOP | Module |
|---|---|
| [Case Management](./case-management.md) | Case Management |
| [RAZOR Intelligence](./razor-intelligence.md) | RAZOR Intelligence |
| [Service Requests](./service-requests.md) | Service Requests |
| [HR Investigations](./hr-investigations.md) | Investigations |
| [KYC/AML Hub](./kyc-aml-hub.md) | Financial Intelligence |
| [Financial Investigations](./financial-investigations.md) | Financial Intelligence |
| [Online Risk Profile](./online-risk-profile.md) | Executive Protection |
| [Exec Intel Dashboard](./exec-intel-dashboard.md) | Executive Protection |
| [Monitoring Searches](./monitoring-searches.md) | RAZOR Intelligence |
| [Scorecard Dashboard](./scorecard.md) | Operations |
| [Hours Capacity](./hours-capacity.md) | Operations |
| [Automated Reports](./automated-reports.md) | Operations |
| [ISO Audit Tracker](./iso-audit-tracker.md) | Compliance |
| [AI Governance](./ai-governance-dashboard.md) | Compliance |
| [Identity Governance](./identity-governance.md) | Administration |
| [Admin Console](./admin-console.md) | Administration |
| [Security Log](./security-log.md) | Administration |
| [System Health](./system-health.md) | Administration |
| [Notification Rules](./notification-rules.md) | Administration |
| [Workspace Integrations](./workspace-integrations.md) | Administration |
| [Analyst Queue](./analyst-queue.md) | Case Management |
| [Review Workflow](./review-workflow.md) | Case Management |
| [Entity Register](./entity-register.md) | Investigations |
| [Country Risk Register](./country-risk-register.md) | Investigations |
| [Supply Chain Investigations](./supply-chain-investigations.md) | Investigations |
| [Search Builder](./search-builder.md) | RAZOR Intelligence |
| [Periodic Reviews](./periodic-reviews.md) | Compliance |
| [Report Templates](./report-templates.md) | Operations |
| [Cost Scorecard](./cost-scorecard.md) | Operations |
| [Analyst Schedules](./analyst-schedules.md) | Operations |
| [Saved Snapshots](./saved-snapshots.md) | Operations |
| [Team Analytics](./team-analytics.md) | Administration |
| [Exec Summary](./exec-summary.md) | Administration |
| [Bulk Team Upload](./bulk-team-upload.md) | Operations |
| [SOP Bot](./sop-bot.md) | Knowledge Base |
| [Stakeholder Portal](./stakeholder-portal.md) | Administration |

---

*For queries about this guide, contact the Security Operations team.*
