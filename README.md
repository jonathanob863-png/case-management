# TriveraCore — Intelligence, Investigations & Audit Platform

TriveraCore is a unified, full-stack operations platform built for intelligence, investigations, executive protection, compliance, and case management teams. It consolidates over 160 operational modules — including case lifecycle management, OSINT monitoring, regulatory compliance across 9 frameworks (ISO 27001, ISO 27009, DORA, GDPR, NIST CSF 2.0, SOX, SOC 2, ITIL 4, COBIT), financial crime analysis, sanctions screening, identity governance, HR investigations, KYC/AML due diligence, automated training with quizzes, project management, AI-powered reporting, security investigation playbooks, KQL query library, MITRE ATT&CK coverage matrix, IoC lookup with live threat intel enrichment, STIX/TAXII feed ingestion, SIEM/SOAR webhook integrations, compliance scorecard PDF export, and multi-language support — into a single authenticated web application with 7 dedicated workspaces and 120+ sidebar navigation items.

The platform ships with 192 routes, 91 tRPC routers, 85 standard operating procedures, 81 reusable UI components, 595 automated tests across 28 test suites, 17 scheduled background jobs, 150+ pre-seeded compliance controls, 303 curated RSS feeds from 20 countries, a 6,583-domain US news outlet reference dataset, 27 verified KQL queries, 7 investigation playbooks, and a MITRE ATT&CK technique library. All modules share a common authentication layer, notification system, activity audit log, tenant isolation, role-based access control, and i18n language switching (7 languages with AI auto-translate).

**Codebase:** ~185,000 lines of TypeScript across 460+ source files (70K server, 110K client, 5K schema).

---

## Table of Contents

1. [Overview](#overview)
2. [Tech Stack](#tech-stack)
3. [Workspace Architecture](#workspace-architecture)
4. [Module Reference](#module-reference)
5. [Security Investigator Suite](#security-investigator-suite)
6. [Feed Intelligence](#feed-intelligence)
7. [Internationalisation](#internationalisation)
8. [Partner Programme](#partner-programme)
9. [Pricing & Stripe Integration](#pricing--stripe-integration)
10. [Architecture](#architecture)
11. [Database](#database)
12. [Authentication](#authentication)
13. [Scheduled Jobs](#scheduled-jobs)
14. [Notification Rules Engine](#notification-rules-engine)
15. [Email Drip Sequences](#email-drip-sequences)
16. [File Storage](#file-storage)
17. [LLM Integration](#llm-integration)
18. [Report System](#report-system)
19. [Template Manager](#template-manager)
20. [Training System](#training-system)
21. [Project Management](#project-management)
22. [Detection Engine](#detection-engine)
23. [GDPR Biometric & Evidence Compliance](#gdpr-biometric--evidence-compliance)
24. [Security Architecture](#security-architecture)
25. [Multi-Tenancy](#multi-tenancy)
26. [Public Marketing Pages](#public-marketing-pages)
27. [Multi-Currency Support](#multi-currency-support)
28. [Development Setup](#development-setup)
29. [Environment Variables](#environment-variables)
30. [Testing](#testing)
31. [Deployment](#deployment)
32. [Roadmap](#roadmap)

---

## Overview

TriveraCore is designed for operational teams that need a single pane of glass across:

- **Case management** — intake via service request forms, triage, SLA tracking with breach escalation, analyst assignment with shift-aware scheduling, kanban workflow (Requested through Delivered), template-driven checklists, @mention notifications, AI-powered weekly recap generation, and Google Slides export
- **OSINT and intelligence** — RAZOR feed monitoring with 9 customisable monitors (user-renamable), RSS ingestion with AI threat classification from 313 feed sources (10 built-in + 303 curated regional feeds from 20 countries via awesome-rss-feeds), Cyber Recon Quick-Launch panel (10 tools with search history and replay), live threat intel polling from AlienVault OTX, NVD, and Hybrid Analysis, US News Outlets domain validation (6,583 domains), geo-intel mapping with country risk choropleth, subject profiling, intel collection planning, saved search scheduling, shift briefs, and watchlist management
- **Regulatory compliance** — ISO 27001, ISO 27009, GDPR, NIST CSF 2.0, SOX, SOC 2, ITIL 4, DORA, and COBIT audit tracking with findings registers, corrective action management, MCA/RCSA attestation workflows, document vault, and periodic review scheduling
- **Financial crime** — PEP/sanctions screening via OpenSanctions API, MLRO workflows, crypto investigation reporting with on-chain toolkit, SAR drafting, and transaction monitoring review
- **Executive protection** — executive intelligence monitoring, online risk profiling, PII exposure tracking with data broker removal across 21 platforms, digital footprint scanning across 51 platforms in 8 categories, sentiment analysis, and impersonation detection
- **Investigations** — HR workplace investigations with 5W methodology (10 complaint types, 7 statuses, 6 outcomes), supply chain risk assessment, background investigations (court, insurance, employment, asset trace, missing person), entity relationship graphing, and country risk profiling
- **KYC/AML** — customer due diligence profiles, risk scoring, enhanced due diligence workflows, corporate registry lookup via Companies House API, and compliance reporting
- **Identity and access** — role-based access control, JML lifecycle (Joiner/Mover/Leaver), access reviews with expiry tracking, and SIEM event monitoring
- **Operational analytics** — team workload distribution, hours capacity planning, scorecard KPIs with anomaly detection, cost-per-case analytics, automated report generation with approval pipeline, and project management with Kanban and Gantt views
- **Training** — automated training plan generation from SOPs, progressive lifecycle scheduling (Learn through Sign-off), day-by-day calendars with SOP links, quiz builder with auto-scoring and attempt tracking, and progress tracking

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Wouter, Chart.js, Three.js (3D globe), i18next (7 languages) |
| **Backend** | Express 4, tRPC 11, Superjson, Node.js 22 |
| **Database** | MySQL 8+ / TiDB (Drizzle ORM + raw mysql2 pool) |
| **Auth** | bcryptjs + JWT cookies (local) or OAuth 2.0 / SSO |
| **AI** | OpenAI-compatible LLM via `invokeLLM` helper (pluggable: OpenAI, Anthropic, Azure, Ollama, custom) |
| **Storage** | S3-compatible (AWS S3, Cloudflare R2, MinIO) |
| **Maps** | Google Maps JavaScript API (geocoding, directions, drawing, Places) |
| **Payments** | Stripe Checkout with webhook handling (5 event types) |
| **Email** | SMTP with HTML templates + 4-trigger drip sequence engine |
| **Testing** | Vitest (595 tests across 28 suites) |
| **Build** | Vite (frontend) + esbuild (server) |
| **Typography** | Playfair Display (headings), Inter (body), JetBrains Mono (code) via Google Fonts |

---

## Workspace Architecture

The platform is organised into 7 workspace groups plus an Admin section and a Support section:

| Workspace | Focus | Key Modules |
|---|---|---|
| **Core** | Case management and daily operations | Dashboard, Exec Summary, Case Management, Analyst Queue, Search Builder, Report Templates, Review Workflow, Service Requests, RAZOR Intelligence, SOP Bot, Training, Activity Log, Case Stream, Team Updates, Product Catalogue |
| **Intelligence** | OSINT, monitoring, and analysis | Intel Hub, Geo Intel Map, Monitoring Searches, Monitoring Escalation, Intel Collection Plan, Country Risk, Periodic Reviews, RAZOR AI, Regulatory Monitor, Globe Intel (3D), Financial Intelligence |
| **Operations** | Team management, reporting, and projects | T&D Dashboard, Team Dashboard, Project Dashboard, Team Workload, Hours Capacity, Schedule, Scorecard, Cost Scorecard, Automated Reports, Weekly/Monthly Reports, Weekly Recap, Saved Snapshots, Analyst Schedules, Coverage Report, Bulk Team Upload |
| **Executive Protection** | Executive risk and digital footprint | Online Risk Profile, Subject Monitoring, PII Removal, Exec Intel Dashboard, Digital Footprint Scanner (51 platforms), Location Monitor |
| **Financial Intelligence** | Financial crime and sanctions | Financial Investigations, KYC/AML Hub, Sanctions Screening, Corporate Registry, Crypto Reports, Financial Crime Reports |
| **Compliance** | Multi-framework regulatory compliance | Compliance Hub, MCA/RCSA Attestation, AI Governance, ISO/ITIL/NIST/SOC 2/SOX Audits, GDPR Compliance, GDPR Breach Register, GDPR Case Gating, Document Vault, Periodic Reviews, PII Removal, Detection Engine |
| **Platform** | Configuration and knowledge | SOP Bot (85 SOPs), Platform Docs, Help Centre, Knowledge Base, Training Portal, Videos, System Presentation, MCP Security, Build Your Own |
| **Admin** | System administration | Admin Console, System Health, Security Log, Identity Governance, SaaS Clients, AI Analysts, Template Manager, Notification Rules, Integrations, API Keys, Deployment Settings, Team Analytics, Exec Summary |
| **Support** | Help and documentation | Help Centre (22 FAQs), Keyboard Shortcuts, Platform Docs, Knowledge Base |

---

## Module Reference

### Case Management

| Module | Path | Description |
|---|---|---|
| **Dashboard (Hub)** | `/hub` | Unified KPI dashboard — open cases, SLA breaches, RAZOR alerts, ISO compliance, sanctions hits, PEP matches, MLRO queue. Manager portal with approval queue, team capacity, and live case stream. |
| **Case Management** | `/cms` | Full case lifecycle — create from 139 templates, assign with shift-aware scheduling, SLA tracking with breach escalation (1st-tier notification + 2nd-tier SOM escalation at 24h), priority flags, @mention notifications, comment threads, AI weekly recap generation, and Google Slides export. Sub-portals: Admin, Analyst, Archive, PTO, Schedule, SOM, Team. |
| **Analyst Queue** | `/analyst-queue` | Personal analyst case queue with priority sorting, status filters, workload indicators, and report type picker (IR/DDRS/ORP/RA/FinCrime/Crypto). |
| **Case Stream** | `/case-stream` | Kanban workflow board with 7 columns (Requested through Delivered), drag-and-drop case advancement, and service type filtering. |
| **Review Workflow** | `/review-workflow` | Manager review and approval queue for completed cases with status tracking and reviewer assignment. |
| **Service Requests** | `/service-requests` | Intake form for service requests with SLA tracking, GDPR confirmation, template auto-population, approval workflow, and auto-case creation on approval. |
| **Requester Portal** | `/request-status` | External-facing request tracking dashboard with status timeline, request details, and delivery preferences. |

### RAZOR Intelligence

| Module | Path | Description |
|---|---|---|
| **RAZOR Dashboard** | `/razor` | OSINT feed aggregator — RSS ingestion, AI-scored articles, escalation queue, keyword filtering, source management, and auto-refresh. Sub-views: Central Command (with Cyber Recon Quick-Launch panel and search history log), 9 customisable Monitors (user-renamable tiles), Geo Map, Search Builder, RAZOR AI (Sentinel), Escalations, Shift Brief, Watchlist, Feed Sources. |
| **Geo Intel Map** | `/geo-intel` | Google Maps integration with RAZOR entry plotting, country risk choropleth overlay, geospatial filtering (region, threat type, date range, severity), and click-to-drill-down country risk profiles. |
| **Globe Intel** | `/globe-intel` | Full 3D globe interface (Three.js) with conflict layers, RAZOR intelligence feed, critical watchlist, breaking news panel, and layer controls. |
| **Monitoring Searches** | `/monitoring-searches` | Saved search management with cadence scheduling (manual/hourly/daily/weekly), Person of Interest profiles, watchlist, and AI-suggested search term expansion. |
| **Monitoring Escalation** | `/monitoring-escalation` | Alert escalation management by category — create, update status, and track resolution across escalation tiers with owner notifications and Slack/Teams webhooks. |
| **Intel Collection Plan** | `/intel-collection-plan` | Structured intelligence collection planning with requirements, sources, and tasking. |
| **Regulatory Monitor** | `/regulatory-monitor` | AI-powered regulatory change monitoring — RSS feed ingestion, AI relevance scoring, framework cross-mapping (AML, FATF, FCA, FinCEN, ISO 27001, SOX, GDPR, DORA, ITIL), and action tracking. |

### Executive Protection

| Module | Path | Description |
|---|---|---|
| **Online Risk Profile** | `/online-risk-profile` | Subject digital footprint profiling — generates targeted search URLs, tracks exposure findings, and exports to Google Docs. AI-assisted per-section drafting. |
| **Subject Monitoring** | `/subject-monitoring` | Data subject request tracking — SARs, erasure requests, rectification, and response deadline management. |
| **PII Removal** | `/pii-removal` | PII exposure tracking — AI-powered analysis, per-platform removal requests across 21 data broker platforms, status tracking, and opt-out URL generation. |
| **Exec Intel Dashboard** | `/exec-intel` | Executive intelligence monitoring — company and executive profiles (AES-256 encrypted PII), sentiment analysis with trend charts, negative findings tracking, PII gap analysis, cadence configuration, automated search scheduling, approval workflows, and daily/weekly/monthly/quarterly sentiment reports with email delivery. |
| **Digital Footprint Scanner** | `/digital-footprint` | AI-powered username/platform search across 51 platforms in 8 categories (social media, professional, messaging, forums, media, crypto, dark web, data brokers). GDPR consent gating. |
| **Location Monitor** | `/location-monitor` | Location-based risk monitoring with geofencing and travel advisory integration. |

### Financial Intelligence

| Module | Path | Description |
|---|---|---|
| **Financial Investigations** | `/financial-investigations` | Financial crime investigation workspace with transaction analysis, fund flow mapping, and case linking. |
| **KYC/AML Hub** | `/kyc-aml` | Customer due diligence profiles, risk scoring, EDD workflows, and compliance reporting. |
| **Sanctions Screening** | `/sanctions-screening` | PEP/sanctions screening via OpenSanctions API with automated rescreening and match resolution. |
| **Corporate Registry** | `/corporate-registry` | Companies House API integration for UK company lookup, officer search, and filing history. |
| **Watchlist Scanner** | `/watchlist-scanner` | Multi-list watchlist scanning with match scoring and alert generation. |
| **Entity Register** | `/entity-register` | Centralised entity management with relationship mapping and risk indicators. |

### Investigations

| Module | Path | Description |
|---|---|---|
| **HR Investigations** | `/hr-investigations` | Workplace investigation management — 10 complaint types (Misconduct, Harassment, Discrimination, Bullying, Fraud/Theft, Policy Violation, Whistleblower, Conflict of Interest, Data Breach, Other), 7-stage workflow, 6 outcome types, 5W methodology, and AI-assisted findings. |
| **Background Investigations** | `/background-investigations` | 5 case templates: Court Records, Insurance, Employment Verification, Asset Trace, Missing Person. |
| **Supply Chain Risk** | `/supply-chain` | Supply chain risk assessment with incident tracking, vendor risk scoring, and mitigation planning. |
| **Entity Graph** | `/entity-graph` | Visual entity relationship mapping with link analysis and network visualisation. |
| **Country Risk Assessment** | `/country-risk-assessment` | Country/location risk ratings that feed into ERA/TRA auto-population. |
| **Search Builder** | `/search-builder` | OSINT search query builder with platform-specific templates and bulk execution. |

### Compliance & Governance

| Module | Path | Description |
|---|---|---|
| **Compliance Hub** | `/compliance` | Multi-framework compliance dashboard — 9 frameworks (ISO 27001, ISO 27009, DORA, GDPR, NIST CSF 2.0, SOX, ITIL 4, SOC 2, COBIT), control registers, audit scheduling, and compliance scoring. |
| **ISO Audit Tracker** | `/iso-audit` | ISO 27001/27009 audit management with findings, corrective actions, and evidence pack export. Pre-seeded with 8 ISO 27001 controls and 23 ISO 27009 sector-specific controls. |
| **DORA Controls** | `/iso-audit` | 25 DORA articles with seedable control register. |
| **GDPR Controls** | `/iso-audit` | 10 GDPR articles with seedable control register. |
| **NIST CSF 2.0** | `/nist-audit` | 37 controls across 6 functions (Govern, Identify, Protect, Detect, Respond, Recover). |
| **SOX Audit** | `/sox-audit` | 20 controls across Sections 302, 404, 409, 802, and 906. |
| **ITIL 4 Audit** | `/itil-audit` | 30 ITIL service management practices. |
| **SOC 2 Audit** | `/soc2-audit` | SOC 2 Type II audit management with trust service criteria tracking and evidence collection. |
| **MCA/RCSA Attestation** | `/mca-rcsa` | Management Control Assessment and Risk & Control Self-Assessment workflows. |
| **AI Governance** | `/ai-governance` | AI usage logging, model risk management, and 8-scenario red teaming. |
| **GDPR Compliance** | `/gdpr-compliance` | ROPA, lawful basis tracking, DPA register, and compliance scoring. |
| **GDPR Breach Register** | `/gdpr-breach` | Data breach incident register with ICO reporting deadline tracking. |
| **GDPR Case Gating** | `/gdpr-case-gating` | GDPR compliance gating — approved analyst/region registry, manager-level legal approval, and self-reporting tool. |
| **Detection Engine** | `/detection-engine` | 17 automated detection rules covering fraud threat paths, AML transaction monitoring, and screening patterns. |
| **Document Vault** | `/document-vault` | Secure document storage with categorisation, access control, and retention policies. |
| **Periodic Reviews** | `/periodic-reviews` | Structured recurring intelligence reviews with version history and AI-generated delta analysis. |

### Operations & Team

| Module | Path | Description |
|---|---|---|
| **T&D Dashboard** | `/td-dashboard` | Task and development dashboard — task creation, assignment, status tracking, kanban view, and AI-powered weekly recap generation. |
| **Project Dashboard** | `/projects` | Operational project management — Kanban board, Gantt/timeline view with dependencies, 7 operational categories, pre-built templates, task checklists, and project summary report export. CMS integration: auto-creates project when "Project" type case is created. |
| **Team Workload** | `/team-workload` | Analyst workload distribution — active cases, high priority counts, overdue tracking, hours logged, and workload history. |
| **Hours Capacity** | `/hours-capacity` | Weekly hours logging, capacity planning per analyst, bulk import from team data, and utilisation tracking. |
| **Scorecard** | `/scorecard` | Team performance scorecard — 7 KPIs across dynamic regions, trend charts, target tracking, AI narrative generation, anomaly detection, and CSV bulk import. |
| **Cost Scorecard** | `/cost-scorecard` | Cost tracking — average cost per product, analyst hourly rates (hourlyRate x AHC), and cost efficiency metrics. |
| **Report Builder** | `/automated-reports` | AI-generated report suite — Daily Brief, Weekly Ops, Monthly Summary, and QBR Pack. Full approval pipeline (draft, approved, sent) with approve/reject/send workflow, email delivery on approval, and regeneration of rejected drafts. |
| **Weekly Recap** | `/weekly-recap` | DST-aware automated weekly recap — per-region schedule configuration, unified report covering T&D tasks, projects, and case operations. Standalone section printing and consolidated generation. |

### Knowledge Base

| Module | Path | Description |
|---|---|---|
| **SOP Bot** | `/sop-bot` | RAG-powered chatbot that answers questions against 85 Standard Operating Procedures. Categorised card layout with collapsible sections, search filtering, and category filter buttons. Includes Advanced AI Multi-Step Resolver and Gap Analyser. |
| **Platform Docs** | `/platform-docs` | Comprehensive platform documentation with 18 sections covering architecture, modules, and configuration. |
| **Help Centre** | `/help` | FAQ (22 entries across 7 categories), How-To Guides, Keyboard Shortcuts, and Knowledge Base CMS with article authoring. |
| **Training Centre** | `/training` | Automated training plan generation, quiz builder with auto-scoring and attempt tracking, and progress dashboard. |
| **MCP Security** | `/mcp-security` | Zero-trust access controls for AI connections to external enterprise data sources. |

### Administration

| Module | Path | Description |
|---|---|---|
| **Admin Console** | `/admin` | User management, role assignment, system configuration, and platform settings. |
| **System Health** | `/system-health` | Server health monitoring with database, storage, and API connectivity checks. |
| **Security Log** | `/security-log` | SIEM-compatible event logging with structured event types. |
| **Identity Governance** | `/identity-governance` | JML lifecycle (Joiner/Mover/Leaver), access reviews, and expiry tracking. |
| **SaaS Clients** | `/saas-admin` | Multi-tenant administration — tenant onboarding, invite management, and usage monitoring. |
| **Template Manager** | `/template-manager` | Copy-on-write template system — 139 case templates, report templates, IR playbooks, SOP templates, and search configs. |
| **Notification Rules** | `/notification-rules` | Configurable notification rule engine with event triggers, condition matching, and delivery channels. |

---

## Security Investigator Suite

Integrated from the [SCStelz/security-investigator](https://github.com/SCStelz/security-investigator) methodology, TriveraCore includes a full security investigation toolkit:

| Module | Path | Description |
|---|---|---|
| **KQL Query Library** | `/kql-library` | Searchable library of 27 verified KQL queries across 5 domains (cloud, email, endpoint, identity, network). Copy-to-clipboard, MITRE technique mapping, Sentinel table references, and domain/severity filtering. |
| **MITRE ATT&CK Coverage Matrix** | `/mitre-matrix` | Interactive tactic-vs-technique heatmap showing detection coverage. Click any technique to see linked detection rules and KQL queries. Coverage gap analysis with technique-level drill-down. |
| **IoC Lookup** | `/ioc-lookup` | Unified indicator-of-compromise analyser for IPs, domains, URLs, and file hashes. Live enrichment from 6+ public APIs (abuse.ch URLhaus/MalwareBazaar/ThreatFox, ip-api.com GeoIP, Google DNS, blocklist.de). Optional VirusTotal API integration for premium scanning. AI-powered verdict with confidence scoring and MITRE technique mapping. |
| **Investigation Playbooks** | `/investigation-playbooks` | 7 codified investigation workflows: Incident Triage, User Investigation, Device Investigation, IoC Analysis, Authentication Forensics, Scope Drift Detection, and Honeypot Analysis. Each playbook has step-by-step instructions with embedded KQL templates and MITRE ATT&CK IDs. |
| **STIX/TAXII Feed Manager** | `/stix-feeds` | TAXII 2.1 feed ingestion from MISP, OpenCTI, and custom TAXII servers. Configure collection URLs, polling intervals, and auto-import IoCs into the lookup history. |
| **Threat Reports** | `/threat-reports` | AI-generated threat intelligence reports in 3 formats: Executive Summary, Technical Analysis, and IoC List. Generate from individual or batch IoC lookup results with MITRE mapping and enrichment data. |
| **Investigation Timeline** | `/investigation-timeline` | Unified chronological view of all security events — IoC lookups, threat reports, feed alerts, STIX imports, and RAZOR escalations — with filtering by event type, severity, and date range. |

---

## Feed Intelligence

The RSS feed intelligence system provides comprehensive feed management and analysis:

| Module | Path | Description |
|---|---|---|
| **Manage Feeds** | `/manage-feeds` | Feed source management with CRUD operations, OPML import/export, bulk actions, and monitor assignment. 303 curated feeds from 20 countries pre-seeded. |
| **Feed Quality Scoring** | `/feed-quality` | Composite 0–100 quality score per feed based on frequency (40pts), freshness (30pts), and reliability (30pts). Letter grades A–F, sortable table, top/bottom performer cards, and filter by grade or monitor. |
| **Regional Feed Dashboard** | `/regional-feeds` | Regional feed coverage analysis with gap detection across monitors and geographies. |
| **Feed Deduplication** | `/feed-deduplication` | Duplicate feed detection with similarity scoring and merge/remove actions. |
| **Feed Onboarding Wizard** | `/feed-onboarding` | Step-by-step wizard for adding new feeds with URL validation, auto-detection, and category assignment. |
| **Feed Health Alerts** | `/feed-alerts` | Configurable alert thresholds for stale feeds (no new articles in N hours) and failed polls. Owner email notifications with acknowledge/resolve workflow. |
| **Feed Coverage Heatmap** | RAZOR Central Command | Live monitor-vs-region grid on the RAZOR dashboard showing article volume intensity in the last 24 hours with feed counts and row/column totals. |

---

## Internationalisation

TriveraCore supports 7 languages with both static and AI-powered translation:

| Feature | Description |
|---|---|
| **Language Switcher** | Globe icon in the top navigation bar with dropdown for language selection. Persists preference across sessions via localStorage. |
| **Supported Languages** | English (🇬🇧), Spanish (🇪🇸), French (🇫🇷), German (🇩🇪), Portuguese (🇧🇷), Chinese (🇨🇳), Arabic (🇸🇦 with RTL support) |
| **Static Labels** | Navigation items, common UI labels, and section headings translated via i18next resource bundles |
| **AI Auto-Translate** | Toggle in the language switcher enables LLM-powered translation of dynamic page content. Caches translations to avoid redundant API calls. |
| **Translate All Pages** | Bulk mode that pre-caches translations for the entire navigation tree in the selected language with a progress indicator. |

The i18n system uses `i18next` with `react-i18next` bindings and a `i18next-browser-languagedetector` plugin for automatic language detection.

---

## Partner Programme

TriveraCore includes a built-in **Partner Programme** with three tiers, providing an additional revenue stream through channel partnerships:

| Tier | Commission | Revenue Example | Key Benefits |
|---|---|---|---|
| **Referral Partner** | 15% recurring commission | A single Enterprise referral = £3,225/mo recurring (£38,700/yr) | Deal registration, co-branded collateral, quarterly payouts, partner portal |
| **Reseller Partner** | 25% margin on all sales | Reselling 5 Enterprise licences = £16,125/mo margin (£193,500/yr) | Volume discounts, dedicated account manager, sales enablement, priority support |
| **White-Label / OEM** | Custom negotiated revenue share | Multi-tenant deployment with your branding, your clients, your pricing | Full white-label rights, custom branding, API access, dedicated infrastructure |

**Partner Programme Features:**

- Public-facing partner page at `/partners` with tier comparison, benefits breakdown, and application form
- Partner application submission with owner notification (company name, contact, tier, regions, existing clients)
- Partner portal dashboard tracking leads, deals, commissions, and client health scores
- Co-branded marketing materials and sales enablement resources
- Dedicated partner onboarding and training

The partner programme represents a significant revenue multiplier — a reseller with 10 Enterprise clients generates £387,000/yr in recurring margin, while the platform earns £2,580,000/yr in subscription revenue from those same clients.

---

## Pricing & Stripe Integration

TriveraCore uses **Stripe Checkout** for subscription billing with three pricing tiers:

| Plan | Monthly | Annual (per month) | Replaces | Saving |
|---|---|---|---|---|
| **Professional** | £8,500/mo | £7,080/mo (£85K/yr) | ~£11,000/mo tool stack | 23% |
| **Enterprise** | £21,500/mo | £17,900/mo (£215K/yr) | ~£29,000/mo tool stack | 26% |
| **Intelligence** | £45,000/mo | £37,500/mo (£450K/yr) | ~£62,000/mo tool stack | 27% |

**Competitor stack cost comparison:**

| Scenario | Competitor Stack | Annual Cost | TriveraCore | Saving |
|---|---|---|---|---|
| OSINT + Case Mgmt | Dataminr + Kaseware | ~£132K/yr | Professional — £85K/yr | 23% |
| Full GRC Stack | Dataminr + Kaseware + ServiceNow GRC + World-Check | ~£348K/yr | Enterprise — £215K/yr | 26% |
| Enterprise Full Stack | Dataminr + Kaseware + ServiceNow/Archer + Recorded Future + World-Check + custom integrations | ~£744K/yr | Intelligence — £450K/yr | 27% |

**Stripe integration handles:**

- Checkout session creation with customer pre-fill and metadata linking
- 5 webhook event types: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`
- Subscription lifecycle management (create, update, cancel)
- Multi-currency support (20 currencies via Frankfurter API)
- Promotion code support (`allow_promotion_codes: true`)

**Test card:** `4242 4242 4242 4242` for Stripe test mode.

---

## Architecture

### Platform Architecture

![Platform Architecture](https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/architecture_a8c165e2.png)

### Investigation Workflow

![Investigation Workflow](https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/investigation-workflow_7e977ea9.png)

### Feed Intelligence Pipeline

![Feed Intelligence Pipeline](https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/feed-intelligence-workflow_ccf296fb.png)

### Data Flow

![Data Flow](https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/data-flow_cb5511d1.png)

### Directory Structure

```
client/
  src/
    pages/                  ← 157 page-level components
    components/             ← 80+ shared UI components (incl. LanguageSwitcher, WorkspaceLayout)
    contexts/               ← React contexts
    hooks/                  ← 10 custom hooks (useAuth, useRegions, useReportExport, useDebounce, useCurrency, useAutoTranslate, etc.)
    i18n.ts                 ← i18next config (EN, ES, FR, DE, PT, ZH, AR)
    lib/trpc.ts             ← tRPC client binding
server/
  _core/                    ← Framework plumbing (OAuth, context, LLM, image gen, maps, notifications, voice transcription)
  routers/                  ← 91 tRPC feature routers (incl. securityInvestigator, translation)
  routers.ts                ← Root router (merges all feature routers)
  db.ts                     ← Drizzle query helpers
  rawDb.ts                  ← mysql2 connection pool for non-Drizzle tables (tenant-scoped helpers included)
  sop-docs/                 ← 85 Standard Operating Procedures (Markdown)
docs/
  compliance-features.md    ← User guide: Compliance Audit Log, Scorecard, DPIA, SLA, Retention, Calendar
  webhook-features.md       ← User guide: Webhook Subscriptions, Dashboard, Templates, Alerting, Retry
  training/                 ← Training curriculum (50 modules, 46 assignments, quiz bank)
  encryption.ts             ← AES-256-GCM field-level encryption for executive PII
  emailNotifications.ts     ← SMTP email delivery with HTML templates
  emailDrip.ts              ← 4-trigger drip sequence engine
  notificationEvaluator.ts  ← Standalone notification rule evaluator
  stripeProducts.ts         ← Pricing tiers and competitor comparison data
  stripeIntegration.ts      ← Stripe Checkout sessions and webhook handler
  regulatoryMonitor.ts      ← AI-powered regulatory change monitoring
drizzle/
  schema.ts                 ← Drizzle ORM schema (89+ table definitions)
  migrations/               ← Auto-generated migration files
shared/
  const.ts                  ← Shared constants (error messages, timeouts)
  types.ts                  ← Shared TypeScript types
scripts/
  seed-demo.mjs             ← Demo data seeding script (pnpm seed:demo)
```

**Request flow:**

```
Browser → Vite dev proxy → Express → tRPC router → Drizzle/rawDb → MySQL/TiDB
                                   ↓
                              ctx.user (JWT session cookie)
                              ctx.tenantId (automatic tenant isolation)
```

All API calls go through `/api/trpc` as tRPC batch requests. Authentication context is injected per-request via `server/_core/context.ts`. Protected procedures reject unauthenticated requests with a typed error that the frontend intercepts to redirect to login. Tenant isolation is enforced via `tenantProcedure` middleware and `rawQueryScoped` helpers.

---

## Database

The platform uses two database access patterns:

**Drizzle ORM** (for schema-managed tables in `drizzle/schema.ts`):
100+ table definitions including `users`, `notifications`, `helpCentreArticles`, `cases`, `team_members`, `projects`, `project_tasks`, `training_plans`, `training_plan_days`, `platform_templates`, `tenant_templates`, `sla_notifications_sent`, `case_stage_transitions`, `case_schedules`, and more.

**Raw mysql2 pool** (`server/rawDb.ts`) for additional tables:
Tables are created with `CREATE TABLE IF NOT EXISTS` inside their respective router files. Uses a 20-connection pool with automatic retry logic (up to 5 attempts), health checks, and graceful shutdown. Tenant-scoped query helpers (`rawQueryScoped`, `rawExecuteScoped`) automatically inject `AND tenantId = ?` into queries.

**Database indexes:** 120+ non-primary-key indexes across all tables on frequently queried columns (status, analyst, region, createdAt, tenantId, caseRef, severity, category).

**Transaction wrapping:** Critical multi-table operations (case creation + audit log, entity graph deletion, financial investigation deletion, etc.) are wrapped in database transactions.

To push Drizzle schema changes:

```bash
pnpm db:push
```

---

## Authentication

TriveraCore supports two authentication modes:

### Option A: Email + Password (self-hosted, recommended)

Set `LOCAL_AUTH_ENABLED=true` in your environment. Users register at `/login`. The **first user to register is automatically assigned the `admin` role** — all subsequent registrations default to `user`. Includes forgot password and reset password flows.

- `POST /api/auth/register` — create account (`name`, `email`, `password`)
- `POST /api/auth/login` — sign in, sets JWT session cookie
- `POST /api/auth/logout` — clears session cookie
- `GET /api/trpc/auth.me` — returns current user from session cookie
- `GET /api/trpc/auth.config` — returns `{ localAuthEnabled, oauthEnabled }` flags

Passwords are hashed with **bcryptjs** (12 rounds). Sessions are signed **JWT cookies** using `JWT_SECRET`. Rate limiting is enforced: 300 req/min general API, 20 req/15min auth endpoints, 10 req/5min public mutations.

Registration can be disabled by setting `ALLOW_REGISTRATION=false` — existing accounts continue to work, but the register form is disabled with a "Registration is currently closed" message.

### Option B: OAuth 2.0 / SSO

1. Frontend redirects to `getLoginUrl()` which encodes `window.location.origin` in the OAuth state parameter
2. After login, `/api/oauth/callback` sets a signed JWT session cookie
3. Every tRPC request rebuilds `ctx.user` from the cookie via `server/_core/context.ts`

This mode activates automatically when `VITE_APP_ID` and `OAUTH_SERVER_URL` are set.

**Role-based access:**

| Role | Access Level |
|---|---|
| `admin` | Full access including Admin Console, user management, template management, and system configuration |
| `manager` | Standard access plus approval workflows, team management, and public page management |
| `user` | Standard analyst access to all operational modules |
| `requester` | Limited access to Service Requests and request status tracking only |

---

## Scheduled Jobs

14 background jobs run on managed intervals:

| Job | Interval | Description |
|---|---|---|
| SLA Breach Check | 5 min | Scans open cases for SLA breaches and sends tiered notifications |
| Notification Digest | 15 min | Batches and delivers pending notifications |
| RAZOR Feed Refresh | 30 min | Ingests new RSS articles and runs AI threat classification |
| Regulatory Monitor | 1 hr | Checks regulatory feeds for changes and runs AI relevance scoring |
| Sanctions Rescreen | 6 hr | Rescreens active subjects against updated sanctions lists |
| PEP Rescreen | 6 hr | Rescreens active PEP subjects for status changes |
| SOP Expiry Digest | 24 hr | Checks SOP review dates and sends expiry digest to owners |
| Soft Delete Purge | 24 hr | Hard-deletes records past 90-day retention |
| Email Drip Processor | 15 min | Processes pending drip emails and sends via SMTP |
| Compliance Score Refresh | 1 hr | Recalculates compliance scores across all frameworks |
| Training Reminder | 24 hr | Sends reminders for upcoming training deadlines |
| Threat Intel Poller | 4 hr | Polls AlienVault OTX, NVD (NIST), and Hybrid Analysis feeds for new IOCs and CVEs; AI-triages severity and notifies owner on critical/high items |
| Alert SLA Breach Scanner | 5 min | Scans unacknowledged subject alerts past their SLA window, auto-escalates severity, and sends targeted in-app notifications to assigned analysts and owner |
| Evidence Integrity Check | Configurable (daily default) | Automated daily re-hash of all evidence items via SHA-256, stores pass/fail results in `integrity_check_runs`, and notifies owner with tamper summary |
| Compliance Digest | 30 min poll (daily/weekly send) | Generates and sends compliance summaries (breach counts, DPIA status, integrity results, template changes) to owner on configured frequency |
| Retention Archive | 60 min poll (daily archival) | Auto-archives audit events older than configurable retention period into `compliance_audit_archive`, notifies owner with archival summary |

---

## Notification Rules Engine

The notification evaluator (`server/notificationEvaluator.ts`) processes events against configurable rules:

- **Event types:** case_created, case_updated, case_sla_breach, case_escalated, sanctions_hit, pep_match, compliance_score_change, gdpr_breach, training_overdue, sop_expiry, and more
- **Condition matching:** field-level conditions (equals, contains, greater_than, less_than) with AND/OR logic
- **Delivery channels:** in-app notifications, email (SMTP), owner push notifications, Slack/Teams webhooks
- **Rule management:** admin UI for creating, editing, enabling/disabling rules

---

## Email Drip Sequences

The email drip engine (`server/emailDrip.ts`) supports 4 trigger events:

| Trigger | Description |
|---|---|
| `whitepaper_download` | Fires when a visitor downloads the TriveraCore white paper |
| `demo_booking` | Fires when a visitor books a demo via the booking form |
| `trial_signup` | Fires when a new user registers for a trial |
| `inquiry` | Fires when a visitor submits a general enquiry |

Each trigger enqueues a multi-step email sequence with configurable delays. Emails use branded HTML templates with TriveraCore styling. When SMTP is not configured, emails are logged to console for development.

---

## File Storage

File uploads use S3-compatible storage via `storagePut` and `storageGet` helpers in `server/storage.ts`. Report PDFs, training certificates, evidence attachments, and document vault files all use this pattern.

Configure storage with `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, and `S3_BUCKET_NAME`. For Cloudflare R2 or MinIO, also set `S3_ENDPOINT`.

---

## LLM Integration

AI features use the `invokeLLM` helper from `server/_core/llm.ts`. The AI Writing Assistant supports pluggable providers (built-in, OpenAI, Anthropic, Azure, custom OpenAI-compatible endpoints).

**AI-powered features across the platform:**

| Feature | Module | Description |
|---|---|---|
| Weekly Recap Generation | CMS | AI-generated weekly operational summary from case data |
| SAR Draft Generation | Financial Crime | Suspicious Activity Report narrative drafting |
| SOP Bot RAG | Knowledge Base | Question answering against 85 SOPs |
| Search Term Expansion | RAZOR | AI-suggested search term variations |
| PII Exposure Analysis | Executive Protection | Automated PII gap identification |
| Report Auto-Population | All Report Types | AI pre-drafts all empty sections from case data |
| Per-Section AI Assist | IR, DDRS, ORP, RA | Section-level AI drafting for report content |
| AI Writing Assistant | All Reports | Grammar, spelling, section drafting, improvement, and summarisation |
| AI Timeline from Video | Investigation Report | Upload CCTV video (up to 500MB), LLM vision analysis generates chronological timeline with timestamps, camera names, locations, and descriptions; automatic frame extraction at each event |
| AI Timeline from Images | Investigation Report | Upload up to 200 CCTV screenshots, batch LLM vision analysis (10 per batch) generates timeline entries with camera identification and event descriptions |
| Timestamp Annotation Overlay | Investigation Report | Interactive video player with clickable timestamp markers, seek-to-event, and manual analyst annotations on each AI-generated timeline entry |
| Multi-Camera Correlation | Investigation Report | Automatic grouping of timeline entries by camera name with filterable side-by-side correlation view across multiple CCTV feeds |
| Evidence Chain Linking | Investigation Report | Auto-register AI timeline entries as chain-of-custody evidence with SHA-256 hashing, classification, retention periods, and GDPR lawful basis tracking |
| Facial Recognition Tagging | Investigation Report | GDPR-gated face detection via LLM vision with mandatory biometric consent, DPIA enforcement for EU/UK, session-only processing (no biometric templates stored) |
| Timeline Comparison | Investigation Report | Side-by-side comparison of two investigation timelines with AI-generated pattern analysis, common subjects, and divergence detection |
| Evidence Analytics Dashboard | Evidence Analytics | Chart.js visualisations of evidence integrity, classification breakdown, category distribution, GDPR lawful basis usage, and retention compliance |
| DPIA Report Generator | DPIA Generator | LLM-generated Data Protection Impact Assessment with risk matrix, mitigation measures, data subject rights, and DPO recommendation |
| Subject Network Analysis | Subject Graph | D3.js force-directed graph linking subjects across incidents with AI-powered network analysis, risk scoring, and repeat offender detection |
| Evidence Chain PDF Export | Evidence Analytics | Court-ready PDF with SHA-256 hash verification stamps, classification, retention status, and full chain-of-custody audit trail |
| Subject Graph Alerting | Subject Graph | Automatic repeat offender detection (3+ incidents) with severity-based alerts, acknowledge/escalate/dismiss workflow, and owner notifications |
| DPIA Approval Workflow | DPIA Generator | 3-stage sequential sign-off pipeline (DPO → Legal → Management) with approve/reject, reviewer comments, and email notifications |
| Threat Classification | RAZOR | AI-scored threat level for OSINT articles |
| Scorecard Narrative | Scorecard | AI-generated performance narrative with anomaly detection |
| Shift Brief Generation | RAZOR | AI-generated shift handover brief from recent activity |
| AI Investigation Agent | Platform Assistant | Multi-step research plan, parallel search, and draft report generation |
| AI Red Teaming | AI Governance | 8 adversarial test scenarios against TriveraCore's AI features |
| Platform Assistant | Global | Floating AI help bot for SOP questions, navigation, and bug reporting |
| Regulatory Analysis | Regulatory Monitor | AI relevance scoring and framework cross-mapping for regulatory changes |
| Digital Footprint Analysis | Executive Protection | AI-powered platform presence assessment |
| HR Investigation Findings | HR Investigations | AI-assisted investigation findings and recommendations |
| IoC Threat Assessment | IoC Lookup | AI-powered indicator analysis with verdict, confidence, and MITRE mapping |
| Threat Report Generation | Threat Reports | AI-generated executive, technical, and IoC list reports from lookup results |
| Auto-Translate | Internationalisation | LLM-powered dynamic page content translation across 7 languages |
| Feed Quality Analysis | Feed Intelligence | AI-assisted feed reliability and freshness scoring |

Always call `invokeLLM` from server-side tRPC procedures — never from the frontend.

---

## Report System

TriveraCore includes 6 standalone report types, each with its own database table, tRPC router, and frontend editor:

| Report Type | Sub-Types | Key Features |
|---|---|---|
| **Investigation Report (IR)** | Single | Structured sections, AI per-section assist, auto-populate from case, PDF export, **AI Timeline from Video/Images** (see below) |
| **DDRS Report** | Individual, Entity, Affiliations, Human Rights | 4 separate templates with type-specific sections, AI assist, auto-populate, PDF export |
| **Online Risk Profile (ORP)** | Single | Digital footprint sections, AI assist, auto-populate, PDF export |
| **Risk Assessment (RA)** | TRA, ERA | Travel/event/geopolitical sections, AI assist, auto-populate, PDF export |
| **Financial Crime Report** | Single | AML/sanctions/KYC sections, AI assist, PDF export |
| **Crypto Investigation Report** | Single | Wallet analysis, transaction tracing, PDF export |

**CMS-to-Report Bridge:** When an analyst picks up a case, the system detects the case template's `serviceType` and offers the matching report type. The `createFromCase` mutation auto-populates subject, reference, investigator, dates, region, and category from the case record.

**AI Timeline from Video / Images (Investigation Report):**

The Investigation Report editor includes an embedded AI Timeline panel between the Timeline of Events and Findings sections. This feature enables analysts to:

1. **Video Analysis** — Upload a CCTV video file (MP4/MOV/AVI, up to 500MB). The LLM vision model analyses the entire footage and generates a chronological timeline with timestamps, video positions (seconds), camera names, locations, and event descriptions. Frames are automatically extracted from the video at each identified event position using HTML5 canvas.
2. **Image Analysis** — Upload up to 200 CCTV screenshots (JPEG/PNG/WebP). Images are processed in batches of 10 through the LLM vision model, generating timeline entries with camera identification and event descriptions.
3. **Analysis Guidance** — Free-text input to direct the AI (e.g., "Track the red pencil case", "Focus on the person entering from the east door").
4. **Person Identification** — Structured label/description pairs (e.g., "Subject 1: male, 6ft, blue jacket") injected into the LLM prompt for consistent person tracking.
5. **Timestamp Annotation Overlay** — Interactive video player with clickable timestamp markers that seek to each event. Analysts can add manual annotations to any AI-generated entry.
6. **Bulk Export** — Export the full AI-generated timeline to CSV or PDF (via jsPDF), including all annotations.
7. **Multi-Camera Correlation** — When entries span multiple cameras, a correlation view groups entries by camera name with a filterable side-by-side timeline for cross-camera subject tracking.
8. **Report Integration** — Insert individual entries or the entire AI timeline into the Investigation Report's Timeline of Events section with a single click.
9. **Evidence Chain Linking** — Register any AI-generated timeline entry as formal chain-of-custody evidence. Each entry is hashed (SHA-256) and stored with classification level (Unclassified through Top Secret), evidence category (CCTV, Digital, Forensic, etc.), GDPR lawful basis, data retention period, and region. A full audit trail records every registration, verification, and access event. Evidence integrity can be verified at any time by re-computing the hash.
10. **Facial Recognition Tagging** — GDPR-compliant face detection powered by LLM vision analysis. Before activation, the system enforces biometric consent collection with configurable lawful basis (Explicit Consent, Substantial Public Interest, Legal Obligation, Vital Interests, or Law Enforcement under the LED). For EU/UK regions, a Data Protection Impact Assessment (DPIA) reference is mandatory. All face analysis is session-only — no biometric templates are stored, and results are discarded after the session. Detected persons include bounding box coordinates, confidence scores, and optional identity labels.
11. **Timeline Comparison Mode** — Load two investigation timelines side-by-side for pattern analysis. The AI compares both timelines and generates a structured report identifying common subjects, overlapping timeframes, matching locations, behavioural patterns, and key divergences. Comparisons can be saved to the database for future reference and loaded from a comparison history list.
12. **Evidence Chain Analytics Dashboard** (`/evidence-analytics`) — Chart.js visualisations showing evidence integrity status distribution, classification breakdown (Unclassified through Top Secret), evidence category distribution, GDPR lawful basis usage, and data retention compliance. Includes integrity verification status (verified/pending/failed), retention overdue alerts, and a chronological audit trail timeline. All charts are interactive with tooltips and responsive layouts.
13. **Automated DPIA Report Generator** (`/dpia-generator`) — One-click generation of a pre-filled Data Protection Impact Assessment document. Inputs include project name, data controller, DPO details, and optional processing description. The LLM generates a structured DPIA with processing description, necessity and proportionality assessment, risk matrix (likelihood/severity/overall risk), mitigation measures with implementation status, data subject rights analysis, supervisory authority consultation recommendation, review schedule, and DPO recommendation. Reports can be exported as formatted text.
14. **Cross-Incident Subject Graph** (`/subject-graph`) — D3.js force-directed network visualisation linking subjects detected across multiple timeline comparisons. Subject nodes (sized by incident count) connect to incident nodes via "appeared in" edges. Includes subject search filter, date range filter, AI-powered network analysis (identifying key subjects, risk levels, and recommendations), and statistics panel showing total subjects, incidents, connections, and repeat offenders. Nodes are draggable with zoom/pan controls.
15. **Evidence Chain PDF Export** — One-click generation of a court-ready PDF document containing the full chain-of-custody audit trail. Each evidence item includes SHA-256 hash verification stamps, classification level, GDPR lawful basis, retention status (with days remaining or overdue alert), and a chronological audit trail of all actions (registration, access, verification, modification). The PDF includes a cover page with case metadata, a summary statistics section, and a detailed evidence register with hash integrity verification for each item.
16. **Subject Graph Alerting** — Automatic repeat offender detection that scans the subject network for individuals appearing in 3+ incidents. Generates alerts with severity levels (critical for 5+, high for 4, medium for 3) that can be acknowledged, escalated (with owner notification), or dismissed. Includes a dedicated Alerts panel with filtering by status (active/acknowledged/escalated/dismissed), severity, and date range. The "Scan Repeat Offenders" button triggers on-demand analysis with configurable threshold. Alert history is persisted in the database for audit purposes.
17. **DPIA Approval Workflow** — Multi-step sign-off pipeline for generated DPIA reports with three sequential stages: DPO Review, Legal Review, and Management Approval. Each stage enforces sequential ordering — a step cannot be reviewed until all previous steps are approved. Reviewers can approve or reject with comments, and rejected DPIAs can be revised and resubmitted. The workflow tracks submission timestamps, reviewer identity, decision dates, and review comments. Overall DPIA status is automatically calculated (pending/in_review/approved/rejected) based on the aggregate step states. Email notifications are triggered at each stage transition.
18. **Bulk Evidence Integrity Check** — One-click "Run Integrity Check" button on Evidence Analytics that re-hashes all evidence items via SHA-256 and compares against stored hashes. Returns per-item pass/fail with tampered IDs list. Tamper alert banner displays when mismatches are detected, with summary stats (total checked, passed, failed). Owner is auto-notified on any integrity failure.
19. **DPIA Template Library** — Pre-built DPIA templates for 5 common processing activities (CCTV Surveillance, Employee Monitoring, Biometric Access Control, Cross-Border Data Transfer, Social Media Monitoring). Template selector dropdown on the DPIA Generator page auto-populates all form fields with one click. Each template includes description, risk level indicator, and pre-filled data categories, subjects, retention periods, and security measures.
20. **Alert SLA Configuration & Auto-Escalation** — Configurable SLA time windows per severity level (Critical, High, Medium, Low) in the Alert Config dialog. Background scanner runs every 5 minutes to detect unacknowledged alerts past their SLA window, auto-escalates severity, and sends targeted notifications. Each active alert displays a live countdown timer with SLA breach indicators (red badge) on overdue alerts.
21. **Analyst SLA Notifications** — Per-alert "Notify Analyst" button opens a dialog to select a team member and send them a targeted in-app notification about the SLA breach. Extends beyond owner-only notifications to support analyst-specific routing.
22. **DPIA Custom Template Editor** — Full CRUD for custom DPIA templates: create new templates via a form dialog, edit existing ones, delete them, and load them into the DPIA form alongside built-in templates. Custom templates are stored in a dedicated `dpia_custom_templates` table.
23. **Scheduled Daily Integrity Check** — Configurable automated evidence integrity scanning with enable/disable toggle and time picker (UTC). Background job runs at the configured time, stores results in `integrity_check_runs` table, and notifies the owner with a summary report. Recent check history is displayed on the Evidence Analytics page.
24. **SLA Breach Dashboard** (`/sla-breach-dashboard`) — Dedicated real-time monitoring page with severity cards (critical/high/medium/low), breach trend chart, and recent escalations table. Auto-refreshes every 30 seconds. Added as a widget tile on MyDashboard under a Compliance category.
25. **DPIA Template Versioning** — Editing a custom template auto-saves the previous state as a version in `dpia_template_versions`. Each template has a History button showing all past versions with actor name, timestamp, change summary, and risk level. Restore button allows reverting to any previous version.
26. **Integrity Check Export (CSV/PDF)** — CSV and PDF export buttons on the integrity check history panel. PDF generates a compliance-ready audit report with executive summary, per-run pass/fail status, tampered item IDs, and compliance footer.
27. **Template Diff Viewer** — Side-by-side field-level comparison between any two DPIA template versions. Radio button selectors in the version history dialog allow choosing version A and B. The diff viewer dialog shows version metadata, changed/total field counts, and a field-by-field comparison table with changed cells highlighted in amber, additions in green, and removals in red.
28. **Role-Based SLA Access Control** — RBAC gating on SLA configuration: admin and manager roles get full edit access to SLA thresholds, while regular users see read-only values with a "Read Only" badge. The SLA Breach Dashboard displays a role indicator badge (Admin/Read Only). Backend enforces the check via `adminProcedure` on `saveAlertSlaConfig`.

**Automated Reports:** The Report Builder generates Daily Brief, Weekly Ops, Monthly Summary, and QBR Pack reports with a full approval pipeline (draft, approved, sent, archived).

---

## Template Manager

The Template Manager implements a **copy-on-write** system for team-editable templates:

- **System templates** (`platform_templates` table) are read-only defaults shipped with the platform
- **Tenant templates** (`tenant_templates` table) are team-editable copies created on first edit
- Template resolution follows: tenant template > system template fallback
- Teams can create brand new templates from scratch
- Tenant edits never impact system defaults or other tenants

Supported template categories: Case Templates (139 templates across all products), Report Templates, IR Playbooks (10 pre-built: data breach, insider threat, executive threat, fraud, sanctions hit, cyber incident, DDoS, account compromise, supply chain, physical security), SOP Templates, and Search Configs.

---

## Training System

The Training Centre provides automated training plan generation powered by the platform's 85 SOPs:

1. **Plan Creation** — input trainee name, mentor, and duration (4, 8, or 12 weeks)
2. **Auto-Generation** — the system pulls relevant SOPs by `toolKey`, schedules them across Mon-Fri 8hr days (9am-5pm) with a 1hr lunch break
3. **Day-by-Day View** — calendar showing SOP links as learning material for each day
4. **Quiz Builder** — create quizzes with auto-scoring, attempt tracking, retake policies, and analytics
5. **Progress Tracking** — per-trainee progress dashboard with completion percentages

The training curriculum includes 50 modules and 46 practice assignments.

---

## Project Management

The Project Dashboard provides operational project management with:

- **Kanban Board** — project cards by status (Not Started, In Progress, On Hold, Completed, Archived)
- **Gantt/Timeline View** — task dependencies and milestones visualisation
- **7 Operational Categories** — T&D, Audits, Reviews, SOPs, Process Improvements, Compliance, Training
- **Pre-built Templates** — each category has auto-populated task checklists
- **CMS Integration** — when a "Project" type case is created, a project is auto-created in the Project Dashboard
- **Report Integration** — project data feeds into the unified weekly recap

---

## Detection Engine

The automated detection engine integrates fraud threat paths, AML transaction monitoring patterns, and screening rules:

- **17 detection rules** covering fraud, AML, and compliance scenarios
- Inspired by FLAME Fraud framework, AML Alert Engine, and Seekr OSINT patterns
- Sigma-based rule format for SIEM compatibility
- Alert generation with severity scoring and escalation workflows

---

## GDPR Biometric & Evidence Compliance

TriveraCore's AI Timeline features process two categories of sensitive data that require specific regulatory treatment: **biometric data** (facial recognition) and **digital evidence** (CCTV footage, screenshots). The platform implements controls aligned with the following regulatory frameworks:

| Regulation | Relevant Articles | Platform Implementation |
|---|---|---|
| **GDPR** | Art. 9 (special category data), Art. 35 (DPIA), Art. 6 (lawful basis) | Explicit consent collection before facial analysis, mandatory DPIA reference for EU/UK, lawful basis selection per evidence item |
| **EU AI Act** | Art. 5 (prohibited practices), Art. 6 (high-risk classification) | Real-time biometric identification prohibited; post-event analysis permitted with consent; no biometric templates stored |
| **UK GDPR / DPA 2018** | Schedule 1, Part 1 (sensitive processing conditions) | Substantial public interest and law enforcement bases available; DPIA mandatory |
| **Law Enforcement Directive (LED)** | Art. 10 (special categories in law enforcement) | LED Art. 10 available as lawful basis for law enforcement use cases |
| **EDPB Guidelines 05/2022** | Facial recognition in law enforcement | Session-only processing; no persistent biometric database; purpose limitation enforced |

**Biometric Consent Lifecycle:**

1. **Pre-Analysis Gate** — Facial recognition is disabled by default. Before activation, the analyst must complete a consent form selecting lawful basis, region, and purpose.
2. **DPIA Enforcement** — For EU and UK regions, a DPIA reference number is mandatory before consent can be granted. Non-EU regions may proceed without DPIA.
3. **Session-Only Processing** — Face detection results (bounding boxes, confidence scores, labels) exist only in the browser session. No biometric templates, embeddings, or facial geometry data are persisted to any database or storage.
4. **Consent Withdrawal** — Analysts can withdraw consent at any time, which triggers immediate purge of all session data and prevents further facial analysis until consent is re-granted.
5. **Audit Trail** — Every consent grant, withdrawal, and facial analysis request is logged to the `biometric_consent` table with actor, timestamp, lawful basis, and region.

**Evidence Chain of Custody:**

1. **Registration** — Any AI-generated timeline entry can be registered as formal evidence with classification (Unclassified, Restricted, Confidential, Secret, Top Secret), evidence category (CCTV, Digital Evidence, Forensic Report, Witness Statement, etc.), and GDPR metadata.
2. **Integrity Verification** — Each evidence record is hashed using SHA-256 at registration. Verification re-computes the hash and compares it against the stored value to detect tampering.
3. **Immutable Audit Log** — The `evidence_chain_audit` table records every action (registered, verified, accessed, exported, purged) with actor, timestamp, and details. Audit records cannot be modified or deleted.
4. **Data Retention** — Each evidence item has a configurable retention period (30 days to 10 years). Region-aware retention rules account for jurisdictional requirements (e.g., UK ICO guidance, EU member state variations).
5. **GDPR Lawful Basis per Item** — Every evidence record tracks its lawful basis independently (Consent, Contract, Legal Obligation, Vital Interests, Public Task, Legitimate Interests), enabling granular compliance reporting.

**Database Tables:**

| Table | Purpose |
|---|---|
| `evidence_chain` | Evidence records with SHA-256 hash, classification, category, GDPR metadata, retention period, and soft-delete support |
| `evidence_chain_audit` | Immutable audit trail for all evidence lifecycle events |
| `biometric_consent` | Consent records with lawful basis, region, DPIA reference, purpose, and grant/withdrawal timestamps |
| `timeline_comparisons` | Saved timeline comparison analyses for cross-incident pattern detection |
| `dpia_custom_templates` | User-created DPIA templates with full CRUD and version tracking |
| `dpia_template_versions` | Immutable version history for custom DPIA templates with actor, change summary, and restore capability |
| `integrity_check_runs` | Scheduled and manual integrity check results with pass/fail counts and tampered item IDs |
| `alert_sla_config` | SLA escalation time windows per severity level (Critical/High/Medium/Low) |

**Advanced Compliance Features:**

6. **Bulk Integrity Check** — One-click SHA-256 re-verification of all evidence items with tamper alert banners and per-item pass/fail reporting.
7. **DPIA Template Library** — 5 built-in templates (CCTV Surveillance, Employee Monitoring, Biometric Access, Cross-Border Transfer, Social Media) plus custom template CRUD with version history and side-by-side diff viewer.
8. **Alert SLA Configuration** — Configurable escalation time windows per severity level with countdown timers, automatic breach detection, and analyst-targeted in-app notifications.
9. **Compliance Audit Log Viewer** — Consolidated timeline aggregating integrity checks, SLA breaches, DPIA approvals, and template changes with event type filters, severity filters, date range picker, text search, pagination, and CSV export.
10. **Role-Based SLA Access Control** — SLA threshold editing restricted to admin/manager roles; analysts see read-only views with role indicator badges.
11. **Compliance Email Digest** — Configurable daily/weekly compliance summaries sent to owner including breach counts, pending DPIAs, integrity check results, and template changes.
12. **Audit Log Detail Drawer** — Expandable event detail panel showing full metadata, related items, and navigation links to source pages (Evidence Analytics, DPIA Generator, Subject Graph).
13. **Audit Log Retention & Archival** — Configurable retention policies with auto-archival of events older than N days, archive viewer with search and restore capability, and background job running daily.

---

## Security Architecture

TriveraCore implements defence-in-depth across multiple layers:

| Layer | Implementation |
|---|---|
| **Authentication** | bcryptjs (12 rounds), JWT session cookies, brute-force protection (5 attempts/15min) |
| **Authorisation** | Role-based access (admin/manager/user/requester), `protectedProcedure`, `adminProcedure`, route-level guards |
| **Input Validation** | Zod validation on all tRPC procedure inputs |
| **Rate Limiting** | express-rate-limit: 300/min API, 20/15min auth, 10/5min public mutations |
| **Tenant Isolation** | `tenantProcedure` middleware, `rawQueryScoped` helpers, tenantId on all data tables |
| **Encryption** | AES-256-GCM field-level encryption for executive PII (email, LinkedIn, Twitter, notes) |
| **XSS Prevention** | React auto-escaping, DOMPurify for user HTML, Helmet CSP headers |
| **CSRF Protection** | httpOnly, secure, sameSite cookie settings |
| **Soft Delete** | 90-day retention with nightly hard-delete purge |
| **Audit Trail** | Immutable activity log across all modules |
| **Biometric Data Protection** | GDPR Art. 9 / AI Act compliance: explicit consent before facial analysis, DPIA enforcement for EU/UK, session-only processing with no biometric template storage, consent withdrawal with immediate data purge |
| **Evidence Chain of Custody** | SHA-256 integrity hashing, classification levels (Unclassified–Top Secret), immutable audit trail, configurable retention periods, GDPR lawful basis per evidence item |
| **Compliance Audit Log** | Consolidated timeline of all compliance actions (integrity checks, SLA breaches, DPIA approvals, template changes) with filtering, search, and CSV export |
| **Data Retention Enforcement** | Per-evidence retention periods with automated purge scheduling, soft-delete with 90-day hard-delete, region-aware retention rules |
| **SIEM Integration** | Structured event logging compatible with external SIEM systems |

---

## Multi-Tenancy

TriveraCore supports multi-tenant deployments:

- `tenantId` column on all data tables for automatic data isolation
- `tenantProcedure` middleware injects `ctx.tenantId` into all queries
- `rawQueryScoped` and `rawExecuteScoped` helpers automatically append `AND tenantId = ?`
- 6 tenant management tables for SaaS administration
- Tenant onboarding flow with invite management
- Template system ensures tenant edits never impact other tenants

---

## Public Marketing Pages

TriveraCore ships with 11 public-facing marketing pages that work without authentication:

| Page | Path | Description |
|---|---|---|
| **Landing** | `/` | Hero section, feature highlights, social proof, and CTA |
| **Pricing** | `/pricing` | 3-tier pricing comparison with annual/monthly toggle and multi-currency support (20 currencies) |
| **Compare** | `/compare` | Side-by-side comparison against competitor tool stacks |
| **Partners** | `/partners` | Partner programme overview with 3 tiers, revenue examples, and application form |
| **Case Studies** | `/case-studies` | Customer success stories and use case examples |
| **ROI Calculator** | `/roi-calculator` | Interactive calculator showing cost savings vs current tool stack |
| **Book a Demo** | `/book-demo` | Demo booking form with calendar integration and email drip trigger |
| **White Paper** | `/white-paper` | Gated white paper download with email capture and drip sequence trigger |
| **FAQ** | `/faq` | Frequently asked questions organised by category |
| **How It Works** | `/how-it-works` | Platform walkthrough with feature explanations |
| **Demo Mode** | `/demo` | Interactive demo showcasing platform capabilities |

---

## Multi-Currency Support

The pricing page supports **20 currencies** with live exchange rates via the Frankfurter API:

GBP, USD, EUR, AUD, CAD, CHF, JPY, SGD, HKD, AED, ZAR, NZD, SEK, NOK, DKK, INR, BRL, MXN, PLN, CZK

Currency selection is persisted across sessions via the `useCurrency` hook.

---

## Development Setup

### Prerequisites

- Node.js 22+
- pnpm
- MySQL 8+ or TiDB (connection string in `DATABASE_URL`)

### Install and run

```bash
# Clone the repository
git clone https://github.com/jonathanob863-png/team-portal-showcase.git
cd team-portal-showcase

# Install dependencies
pnpm install

# Push database schema
pnpm db:push

# Seed demo data (optional)
pnpm seed:demo

# Start development server (frontend + backend)
pnpm dev
```

The Vite dev server proxies `/api/*` to the Express backend. Both run in the same process via `server/_core/vite.ts`.

### Build for production

```bash
pnpm build
```

Outputs:
- `dist/` — server bundle (esbuild, ESM)
- `dist/client/` — frontend bundle (Vite)

---

## Environment Variables

Create a `.env` file in the project root with the variables below. See `server/_core/env.ts` for the full validated schema.

### Required

| Variable | Description |
|---|---|
| `DATABASE_URL` | MySQL/TiDB connection string, e.g. `mysql://user:pass@host:3306/db` |
| `JWT_SECRET` | Random secret for signing JWT session cookies (min 32 chars) |

### Authentication — choose one

| Variable | Description |
|---|---|
| `LOCAL_AUTH_ENABLED=true` | Enable email + password auth (self-hosted, recommended) |
| `ALLOW_REGISTRATION` | Set to `false` to disable new user registration (existing accounts still work) |
| `VITE_APP_ID` | OAuth app ID (for OAuth 2.0 / SSO mode) |
| `OAUTH_SERVER_URL` | OAuth backend URL (for OAuth 2.0 / SSO mode) |
| `VITE_OAUTH_PORTAL_URL` | OAuth login portal URL shown to the browser (for OAuth 2.0 / SSO mode) |

### Stripe Payments (optional)

| Variable | Description |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe secret key (test or live) |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Stripe publishable key (test or live) |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |

### LLM / AI (optional)

| Variable | Description |
|---|---|
| `OPENAI_API_KEY` | OpenAI API key |
| `OPENAI_API_URL` | Override API base URL — Azure OpenAI, Ollama, LM Studio, etc. (optional) |

### File Storage (optional)

| Variable | Description |
|---|---|
| `AWS_ACCESS_KEY_ID` | AWS / Cloudflare R2 / MinIO access key |
| `AWS_SECRET_ACCESS_KEY` | AWS / Cloudflare R2 / MinIO secret key |
| `AWS_REGION` | S3 region (e.g. `us-east-1`) |
| `S3_BUCKET_NAME` | Target S3 bucket name |
| `S3_ENDPOINT` | Custom endpoint URL for MinIO or Cloudflare R2 (optional) |

### Email Notifications (optional)

| Variable | Description |
|---|---|
| `SMTP_HOST` | SMTP server hostname (e.g. `smtp.gmail.com`) |
| `SMTP_PORT` | SMTP port — `587` (TLS) or `465` (SSL) |
| `SMTP_USER` | SMTP username / sender address |
| `SMTP_PASS` | SMTP password or app password |
| `SMTP_FROM` | Sender display name and address (optional, defaults to `SMTP_USER`) |
| `NOTIFY_EMAIL` | Recipient email for owner/admin notifications |

### Maps (optional)

| Variable | Description |
|---|---|
| `VITE_GOOGLE_MAPS_API_KEY` | Google Maps JavaScript API key |
| `GOOGLE_MAPS_API_KEY` | Google Maps server-side API key (for geocoding/directions in tRPC procedures) |

### Threat Intelligence (optional)

| Variable | Description |
|---|---|
| `VIRUSTOTAL_API_KEY` | VirusTotal API key for premium IoC scanning (free tier: 4 req/min, 500 req/day) |

### Owner Info (optional)

| Variable | Description |
|---|---|
| `OWNER_NAME` | Platform owner display name (used in notification emails) |
| `OWNER_OPEN_ID` | Platform owner user ID (used to target owner notifications) |

---

## Testing

```bash
pnpm test
```

Tests use **Vitest** and are located in `server/*.test.ts`. The test suite includes **539 tests across 28 test files**:

| Test File | Coverage |
|---|---|
| `auth.logout.test.ts` | Logout flow and session cookie clearing |
| `auth.registration.test.ts` | Email + password registration flow |
| `auth.verifySession.test.ts` | Session verification and JWT validation |
| `automatedReports.test.ts` | Report generation, approval pipeline (approve/reject/send), and email delivery |
| `caseToReport.test.ts` | CMS-to-report bridge (auto-populate from case data) |
| `demo.submitLead.test.ts` | Demo lead submission and tracking |
| `domainManagement.test.ts` | Domain management CRUD, verification, activation, and setup guide |
| `encryption.test.ts` | AES-256-GCM encryption/decryption for executive PII |
| `enhancements.test.ts` | Cross-module enhancement tests |
| `globalSearch.test.ts` | Unified search across 10 data sources |
| `hub.liveMetrics.test.ts` | Dashboard live metrics and KPI calculations |
| `newModules.security.test.ts` | Security audit for new module backends |
| `notificationEvaluator.test.ts` | Notification rule evaluation (all trigger types, condition matching) |
| `projects.test.ts` | Project CRUD, task management, and CMS integration |
| `rawTransaction.test.ts` | Raw database transaction handling |
| `serviceRequests.test.ts` | Service request submission, approval, and case creation |
| `sopExpiryDigest.test.ts` | SOP expiry digest generation and delivery |
| `templateManager.test.ts` | Copy-on-write template system |
| `tenantScoping.test.ts` | Multi-tenant data isolation |
| `trainingQuiz.test.ts` | Training quiz CRUD, scoring, retake policies, and statistics |
| `trpcErrors.test.ts` | TRPCError compliance across all routers |
| `weeklyRecap.test.ts` | DST-aware weekly recap generation |
| `analystSchedule.test.ts` | Analyst schedule management and coverage |
| `feedIntelBatch4.test.ts` | Feed quality scoring, coverage heatmap, and OPML export |
| `securityInvestigator.test.ts` | KQL library, MITRE matrix, IoC lookup, and investigation playbooks |
| `followupFeatures.test.ts` | AI auto-translate, OPML import, and live threat intel enrichment |
| `enhancementBatch2.test.ts` | VirusTotal integration, STIX/TAXII, threat reports, feed alerts, investigation timeline |
| `aiTimeline.test.ts` | AI Timeline analysis, annotations, CSV/PDF export, multi-camera correlation, evidence chain linking, biometric consent, facial recognition, timeline comparison, GDPR purge, evidence analytics, DPIA generation, subject graph, evidence PDF export, subject alerting, DPIA approval workflow, bulk integrity check, DPIA templates, SLA configuration, analyst notifications, template versioning, integrity export, template diff viewer, RBAC role checks, SLA breach dashboard |

All tests mock the database layer and run without a live DB connection.

---

## Deployment

### Self-Hosted (Docker / VPS / Railway / Render)

```bash
# 1. Clone the repository
git clone https://github.com/jonathanob863-png/team-portal-showcase.git
cd team-portal-showcase

# 2. Install dependencies
pnpm install

# 3. Configure environment
cp .env.example .env
# Edit .env — at minimum set: DATABASE_URL, JWT_SECRET, LOCAL_AUTH_ENABLED=true

# 4. Push database schema
pnpm db:push

# 5. Seed demo data (optional)
pnpm seed:demo

# 6. Build
pnpm build

# 7. Start production server
node dist/index.js
```

The server listens on `PORT` (default `3000`). Serve behind a reverse proxy (nginx, Caddy) with HTTPS for production use.

**Docker example:**

```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY . .
RUN npm install -g pnpm && pnpm install && pnpm build
EXPOSE 3000
CMD ["node", "dist/index.js"]
```

---

## Roadmap

### Completed

- RA Sub-Types (TRA / ERA) — Travel and Event risk assessment with type-specific sections
- Training Plan Enhancements — Progressive lifecycle, 4/8/12-week templates, assessment blocks, sign-off workflow
- AI Bots Powered by SOPs — SOP Bot RAG and Platform Assistant both use real SOP content
- Background Investigations — 5 case templates (Court, Insurance, Employment, Asset Trace, Missing Person)
- Training Quizzes — Quiz builder, auto-scoring, attempt tracking, analytics
- Domain Management — Showcase UI with verification, SSL, DNS records, and setup wizard
- Email Confirmation on Service Requests — Requester receives confirmation email on submission
- Partner Programme — 3-tier partner programme with application form and revenue tracking
- Stripe Integration — Checkout sessions, webhook handling, subscription lifecycle management
- Multi-Currency Pricing — 20 currencies with live exchange rates
- Email Drip Sequences — 4-trigger automated email sequences
- Detection Engine — 25 automated detection rules for fraud, AML, compliance, and cyber threat enrichment (NVD/OTX/Hybrid Analysis/DNSDumpster)
- 3D Globe Intel — Three.js globe with conflict layers and RAZOR feed overlay
- HR Investigations — 10 complaint types, 7-stage workflow, 5W methodology
- OSINT Tool Expansion — 13 new search launchers (DNSDumpster, FOFA, MXToolbox, CentralOps, Lookyloo, Hybrid Analysis, NVD, PullPush, Censys) across MonitoringSearches, OnlineRiskProfile, and OSINT Search Builder
- Threat Intel Feeds — 4 new feeds (AlienVault OTX, NVD, Hybrid Analysis, DNSDumpster) with live API polling every 4 hours and AI triage
- Cyber Recon Quick-Launch — 10-tool rapid investigation panel on RAZOR Central Command with domain/IP/hash/CVE support, search history log, and one-click replay
- RAZOR Monitor Tile Customisation — User-renamable monitor tiles with per-tenant persistence
- Cyber Threat Detection Rules — 4 new detection rules (DL-0022–025) for NVD CVE enrichment, OTX IOC correlation, Hybrid Analysis sandbox, and DNS infrastructure
- Regional RSS Feed Expansion — 303 curated feeds from 20 countries (US, UK, Germany, France, Italy, Spain, Ireland, Poland, Ukraine, Russia, South Africa, Nigeria, Australia, India, Japan, Philippines, Indonesia, Brazil, Mexico, Canada) auto-seeded into RAZOR feed sources via awesome-rss-feeds OPML import
- US News Outlets Dataset — 6,583 unique domains from the CHOUAKIsalim/US_News_Outlets_Dataset integrated as a server-side reference for OSINT domain validation and news source enrichment
- Feed Intelligence Resource Hub — RSSHub, FreshRSS, Selfoss, RSS Monster, and PROXY-List added to the Advanced Tools resource hub for analyst self-service feed discovery and infrastructure
- Feed Quality Scoring — Composite 0–100 score per feed (frequency, freshness, reliability) with letter grades A–F
- Feed Coverage Heatmap — Live monitor-vs-region grid on RAZOR Central Command
- OPML Export/Import — Full OPML round-trip for feed library management
- Security Investigator Integration — KQL Query Library (27 queries), MITRE ATT&CK Coverage Matrix, IoC Lookup with live threat intel enrichment (6 public APIs + optional VirusTotal), and 7 Investigation Playbooks
- Language Switcher — 7-language support (EN, ES, FR, DE, PT, ZH, AR) with AI auto-translate and bulk translate mode
- STIX/TAXII Feed Ingestion — TAXII 2.1 feed management for MISP/OpenCTI IoC import
- Threat Reports — AI-generated threat intelligence reports (Executive, Technical, IoC List formats)
- Feed Health Alerting — Configurable stale feed detection with email notifications
- Investigation Timeline — Unified chronological view of all security events
- AI Timeline from Video/Images — LLM vision-powered CCTV video and image analysis with automatic timeline generation, frame extraction, person identification, and report integration
- Timestamp Annotation Overlay — Interactive video player with seek-to-event markers and manual analyst annotations on AI-generated timeline entries
- Bulk Timeline Export — CSV and PDF export of AI-generated investigation timelines with annotations
- Multi-Camera Correlation — Cross-camera timeline grouping and filtering for multi-feed CCTV investigations
- Evidence Chain Linking — Auto-register AI timeline entries as chain-of-custody evidence with SHA-256 hashing, classification, retention, and GDPR lawful basis tracking across 4 new database tables
- GDPR-Compliant Facial Recognition — LLM vision face detection with mandatory biometric consent, DPIA enforcement for EU/UK, session-only processing (no biometric templates stored), and consent withdrawal with data purge
- Timeline Comparison Mode — Side-by-side investigation timeline comparison with AI-generated pattern analysis, common subjects, overlapping timeframes, and divergence detection
- GDPR Biometric Data Compliance — Full Article 9 / AI Act alignment: lawful basis selection (6 options including LED Art. 10), region-aware DPIA requirements, consent lifecycle management, and immutable audit logging
- Evidence Chain Analytics Dashboard — Chart.js visualisations of evidence integrity status, classification breakdown, category distribution, GDPR lawful basis usage, and data retention compliance with interactive charts and audit trail timeline
- Automated DPIA Report Generator — LLM-powered Data Protection Impact Assessment generation with structured risk matrix, mitigation measures, data subject rights analysis, and DPO recommendation; exportable as formatted text
- Cross-Incident Subject Graph — D3.js force-directed network visualisation linking subjects across timeline comparisons with AI-powered network analysis, risk scoring, repeat offender detection, and interactive drag/zoom controls
- Evidence Chain PDF Export — Court-ready PDF with SHA-256 hash verification stamps, classification, retention status, and full chain-of-custody audit trail per evidence item
- Subject Graph Alerting — Automatic repeat offender detection (3+ incidents) with severity levels, acknowledge/escalate/dismiss workflow, owner notifications, and persistent alert history
- DPIA Approval Workflow — 3-stage sequential sign-off pipeline (DPO → Legal → Management) with approve/reject actions, reviewer comments, and email notifications at each stage transition
- Bulk Evidence Integrity Check — One-click SHA-256 re-hash of all evidence items with tamper detection, alert banner, and owner notification
- DPIA Template Library — 5 pre-built templates (CCTV, Employee Monitoring, Biometric, Cross-Border, Social Media) with one-click form population
- Alert SLA Configuration & Auto-Escalation — Configurable SLA windows per severity with 5-minute background scanner, auto-escalation, and countdown timers
- Analyst SLA Notifications — Per-alert analyst notification routing with in-app notification delivery
- DPIA Custom Template Editor — Full CRUD for custom DPIA templates with form dialog and template library integration
- Scheduled Daily Integrity Check — Configurable automated evidence scanning with background job, result persistence, and owner summary reports
- SLA Breach Dashboard — Real-time severity cards, trend chart, and escalation table with 30-second auto-refresh
- DPIA Template Versioning — Auto-save version history on edit with actor tracking, change summaries, and one-click restore
- Integrity Check Export — CSV and PDF audit report export for compliance documentation
- Template Diff Viewer — Side-by-side field-level comparison between template versions with change highlighting
- Role-Based SLA Access Control — Admin/manager edit access vs read-only for regular users, enforced on both frontend and backend
- Compliance Audit Log Viewer — Consolidated timeline aggregating integrity checks, SLA breaches, DPIA approvals, and template changes with event type filters, severity filters, date range picker, text search, pagination, and CSV export; accessible via /compliance-audit-log and MyDashboard widget
- Compliance Email Digest — Configurable daily/weekly compliance summaries with breach counts, DPIA status, integrity results, and template changes; background job polls every 30 minutes and sends on configured frequency
- Audit Log Detail Drawer — Expandable event detail panel with full metadata table, related items, and one-click navigation to source pages
- Audit Log Retention & Archival — Configurable retention policies (N days), auto-archival background job, archive viewer with search and admin restore, and owner notification on archival runs
- Compliance Scorecard PDF Export — Executive-ready PDF with weighted SLA (40%), DPIA (30%), and integrity (30%) scores, date range filtering, and one-click jsPDF generation
- SIEM/SOAR Webhook Notifications — Full CRUD webhook subscription management with HMAC-SHA256 signed payloads, 6 event types (SLA breach, DPIA approval/rejection, integrity tamper, escalation, archival), test delivery, and delivery history log
- Compliance Calendar — Monthly grid view of DPIA reviews, SLA deadlines, integrity checks, and digest schedules with color-coded markers, event type filters, and detail sidebar; accessible via /compliance-calendar
- Live Webhook Dispatch — Webhooks fire automatically on SLA breach, integrity tamper, DPIA approval/rejection, 2nd-tier escalation, and archival events
- Webhook Retry with Exponential Backoff — Failed deliveries retry at 1/5/30/120/720-minute intervals with auto-disable after 10 consecutive failures; background job runs every 2 minutes
- iCal Calendar Export — RFC 5545 .ics file generation for Outlook/Google Calendar/Apple Calendar subscription with configurable lookahead and event type filtering
- Webhook Delivery Dashboard — Chart.js visualisations of delivery success rate, daily trend, event type distribution, and per-webhook performance cards with date range filtering; accessible via /webhook-dashboard
- Persistent iCal Subscription Feed — Express route at /api/compliance-calendar.ics for auto-updating calendar subscriptions with months and types query parameters
- Webhook Payload Customisation — Per-subscription include/exclude field configuration with live JSON preview in both create and edit flows
- Webhook Alerting Thresholds — Configurable failure rate percentage and rolling window per webhook with automatic owner notification when threshold is exceeded
- Calendar Email Reminders — Background job (hourly) sends email reminders for upcoming DPIA reviews, SLA deadlines, and integrity checks within configurable lead time (1/3/7 days)
- Webhook Payload Templates — Handlebars-style custom JSON templates per webhook with {{variable}} interpolation and live preview
- Webhook Rate Limiting — Per-webhook configurable max deliveries per minute with automatic skip and rate_limited status logging
- Calendar Event Notes — Per-user notes on calendar events with save/edit/retrieve via dedicated database table
- Compliance Health Summary — Aggregated compliance health score (SLA 40%, DPIA 30%, integrity 30%) with trend direction and category breakdowns
- Dashboard Presets per Role — Admin-configurable default widget layouts per role (analyst/manager/admin/user) with save, push-to-all, and reset; personal layouts take priority over presets
- Webhook Delivery Retry UI — Manual retry button on failed deliveries in webhook history with loading state and toast feedback; rate-limited deliveries show amber status
- UI/UX Refinements — Skeleton loading states on Webhook Dashboard, Compliance Calendar, and Scorecard panel; improved empty states with illustrations and CTAs; enhanced PDF export with report ID, watermark, and generation timestamp
- User Documentation — Comprehensive guides at docs/compliance-features.md and docs/webhook-features.md covering all compliance and webhook features with step-by-step instructions

### Planned

- **Global Search** — Unified search bar across cases, RAZOR entries, IoC history, KQL queries, and feeds
- **Scheduled Threat Digest** — Auto-generated daily/weekly threat intelligence digest via email
- **Chart.js Visualisations in Reports** — WoW trend charts in weekly and monthly reports
- **Mobile App** — React Native companion app for field analysts
- **SSO Providers** — SAML 2.0 and OpenID Connect for enterprise SSO

---

## Contributing

Follow the four-touch-point build loop:

1. Update schema in `drizzle/schema.ts` → run `pnpm db:push`
2. Add query helpers in `server/db.ts`
3. Add/extend procedures in `server/routers/<feature>.ts`
4. Build UI in `client/src/pages/<Feature>.tsx` using `trpc.*.useQuery/useMutation`

Keep router files under ~150 lines — split into `server/routers/<feature>.ts` once they grow. Cover changes with Vitest specs before submitting.

---

## License

Proprietary. All rights reserved.

Copyright 2024-2026 TriveraCore Ltd.
