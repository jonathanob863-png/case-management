# TriveraCore — Unified Intelligence, Investigations & Compliance Platform

TriveraCore is a full-stack operations platform built for intelligence, investigations, executive protection, financial crime, and compliance teams. It consolidates over 160 operational modules into a single authenticated web application with 9 dedicated workspaces and 135 sidebar navigation items, covering the complete lifecycle from case intake through regulatory audit to executive reporting.

The platform ships with 200+ routes, 110 tRPC routers, 137+ database tables, 124 standard operating procedures (319 keyword tags), 90 reusable UI components, 192 page-level views, 1,594+ automated tests across 76 test suites, 22 scheduled background jobs, and 7-language internationalisation with AI auto-translate. Compliance coverage spans 9 regulatory frameworks: ISO 27001, ISO 27009, DORA, GDPR, NIST CSF 2.0, SOX, SOC 2, ITIL 4, and COBIT.

**Codebase:** ~254,000 lines of TypeScript across 609 source files (90K+ server, 140K+ client, 3K schema).

---

## Table of Contents

1. [Tech Stack](#tech-stack)
2. [Workspace Architecture](#workspace-architecture)
3. [Core Modules](#core-modules)
4. [RAZOR Intelligence](#razor-intelligence)
5. [Compliance & Governance](#compliance--governance)
6. [Financial Intelligence](#financial-intelligence)
7. [Executive Protection](#executive-protection)
8. [Investigations](#investigations)
9. [Operations & Team](#operations--team)
10. [Security Investigator Suite](#security-investigator-suite)
11. [Feed Intelligence](#feed-intelligence)
12. [AI-Powered Features](#ai-powered-features)
13. [Report System](#report-system)
14. [Training System](#training-system)
15. [Internationalisation](#internationalisation)
16. [Security Architecture](#security-architecture)
17. [Multi-Tenancy](#multi-tenancy)
18. [Architecture Diagrams](#architecture-diagrams)
19. [Database](#database)
20. [Authentication](#authentication)
21. [Scheduled Jobs](#scheduled-jobs)
22. [File Storage](#file-storage)
23. [Public Marketing Pages](#public-marketing-pages)
24. [Development Setup](#development-setup)
25. [Environment Variables](#environment-variables)
26. [Testing](#testing)
27. [Deployment](#deployment)
28. [Roadmap](#roadmap)
29. [Contributing](#contributing)
30. [License](#license)

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, TypeScript 5.9, Tailwind CSS 4, shadcn/ui, Wouter, Chart.js, D3.js, Three.js (3D globe), Globe.gl, i18next (7 languages) |
| **Backend** | Express 4, tRPC 11, Superjson, Node.js 22 |
| **Database** | MySQL 8+ / TiDB (Drizzle ORM, 135+ tables) |
| **Auth** | bcryptjs + JWT cookies (local) or OAuth 2.0 / SSO |
| **AI** | OpenAI-compatible LLM via `invokeLLM` helper (pluggable: OpenAI, Anthropic, Azure, Ollama, custom) |
| **Storage** | S3-compatible (AWS S3, Cloudflare R2, MinIO) |
| **Maps** | Google Maps JavaScript API (geocoding, directions, drawing, Places, choropleth) |
| **Payments** | Stripe Checkout with webhook handling |
| **Email** | SMTP with HTML templates + 4-trigger drip sequence engine |
| **Testing** | Vitest (1,571+ tests across 73 suites) |
| **Build** | Vite 6 (frontend) + esbuild (server) |
| **Typography** | Playfair Display (headings), Inter (body), JetBrains Mono (code) via Google Fonts |

---

## Workspace Architecture

The platform is organised into 9 workspace groups plus a Home dashboard:

| Workspace | Focus | Key Modules |
|---|---|---|
| **Home** | Unified KPI dashboard | Hub, Exec Summary, My Dashboard, Custom Dashboard |
| **Case Management** | Case lifecycle and daily operations | Cases (Kanban), Analyst Queue, Case Stream, Review Workflow, Service Requests, Requester Portal, Report Templates, SOP Bot, Training |
| **RAZOR Intelligence** | OSINT, monitoring, and threat analysis | RAZOR Dashboard (9 monitors), Geo Intel Map, Globe Intel (3D), Intel Hub, Monitoring Searches, Escalations, Watchlist, Shift Brief, Search Builder, OSINT Tool Registry (61 tools), RAZOR AI (Sentinel), Feed Sources, Regional Feed Dashboard |
| **Executive Protection** | Executive risk and digital footprint | Online Risk Profile, Subject Monitoring, PII Removal (21 data brokers), Exec Intel Dashboard, Digital Footprint Scanner (51 platforms), Location Monitor |
| **Financial Intelligence** | Financial crime and sanctions | Financial Investigations, KYC/AML Hub, Sanctions Screening, Corporate Registry, Crypto Reports, Financial Crime Reports, SAR Generator |
| **Investigations** | HR, supply chain, and background investigations | HR Investigations (10 complaint types), Background Investigations (5 case types), Supply Chain Risk, Entity Graph, Entity Register, Country Risk Profiling |
| **Compliance & Governance** | Multi-framework regulatory compliance | Compliance Hub, ISO 27001/27009 Audit, DORA Audit, NIST CSF 2.0 Audit, SOC 2 Audit, SOX Audit, ITIL 4 Audit, COBIT Audit, GDPR Compliance, GDPR Breach Register, MCA/RCSA Attestation, AI Governance, Document Vault, Findings Register, Detection Engine |
| **Operations & Team** | Team management, reporting, and projects | T&D Dashboard, Team Dashboard, Project Dashboard, Team Workload, Hours Capacity, Schedule, Scorecard, Cost Scorecard, Automated Reports, Weekly/Monthly Reports, Analyst Schedules, Coverage Report |
| **Knowledge Base** | SOPs, training, and documentation | SOP Bot (124 SOPs, 319 keyword tags, AI auto-tag suggestions), Tag Analytics Dashboard (synonym detection, recommendation analytics, usage tracking), Platform Docs, Help Centre (22 FAQs), Training Portal, Training Quizzes, Videos, Knowledge Base, Cybersecurity Skills KB (754 skills) |
| **Administration** | System administration | Admin Console, System Health, Security Log, Identity Governance, SaaS Clients, AI Analysts, Template Manager, Notification Rules, Integrations, API Keys, Deployment Settings, Team Analytics |

---

## Core Modules

### Case Management

The case management system supports the full case lifecycle from intake to delivery. Cases are created from 139 templates, assigned with shift-aware scheduling, and tracked through a 7-column Kanban workflow (Requested, Assigned, In Progress, Review, QC, Approved, Delivered). SLA tracking includes breach escalation with 1st-tier notification and 2nd-tier SOM escalation at 24 hours. Features include @mention notifications, comment threads, AI-powered weekly recap generation, and Google Slides export.

| Module | Path | Description |
|---|---|---|
| **Cases** | `/cms` | Full case lifecycle with Kanban board, SLA tracking, priority flags, and AI assistant |
| **Analyst Queue** | `/analyst-queue` | Personal case queue with priority sorting and report type picker |
| **Case Stream** | `/case-stream` | Drag-and-drop Kanban workflow board with 7 status columns |
| **Review Workflow** | `/review-workflow` | Manager review and approval queue for completed cases |
| **Service Requests** | `/service-requests` | Intake form with SLA tracking, GDPR confirmation, and auto-case creation |
| **Requester Portal** | `/request-status` | External-facing request tracking dashboard with status timeline |

### Hub Dashboard

The Hub (`/hub`) provides a unified KPI dashboard showing open cases, SLA breaches, RAZOR alerts, ISO compliance scores, sanctions hits, PEP matches, and MLRO queue depth. It includes a manager portal with approval queue, team capacity overview, and live case stream.

---

## RAZOR Intelligence

RAZOR is the platform's OSINT feed aggregation and threat monitoring engine. It ingests articles from 303+ curated RSS feeds across 20 countries, applies AI threat classification and scoring, and routes high-severity items to the escalation queue. The dashboard includes 9 customisable monitor tiles (user-renamable), a Cyber Recon Quick-Launch panel with 10 tools and search history, and a Geo Intel Map with country risk choropleth overlay and click-to-drill-down country profiles.

| Module | Path | Description |
|---|---|---|
| **RAZOR Dashboard** | `/razor` | Central Command with OSINT feed, monitors, escalations, shift brief, and watchlist |
| **Geo Intel Map** | `/geo-intel` | Google Maps with RAZOR entry plotting, country risk choropleth, and drill-down side panel |
| **Globe Intel** | `/globe-intel` | Three.js 3D globe with conflict layers and RAZOR feed overlay |
| **Intel Hub** | `/intel-hub` | Intelligence collection and analysis workspace |
| **Monitoring Searches** | `/monitoring-searches` | Configurable search queries with scheduling and result management |
| **Regional Feed Dashboard** | `/regional-feed-dashboard` | Choropleth world map with country-level feed analysis and drill-down |
| **Search Builder** | `/search-builder` | Advanced OSINT search query builder with boolean logic and category-based OSINT tool suggestions |
| **OSINT Tool Registry** | `/osint-tool-registry` | 61 curated tools across 12 categories with analyst favourites, search, filtering, and one-click launch |
| **RAZOR AI (Sentinel)** | `/razor` (AI tab) | AI-powered threat analysis and shift brief generation |

---

## Compliance & Governance

TriveraCore provides audit tracking across 9 regulatory frameworks, each with its own dedicated page, control library, findings register, and AI gap assessment. All frameworks share a common pattern: seed controls, track status (Effective / Needs Improvement / Deficient), compute compliance scores, and generate AI-powered gap analysis reports.

| Framework | Path | Controls | Key Features |
|---|---|---|---|
| **ISO 27001** | `/iso-audit` | 93 | Annex A controls, findings register, corrective actions, evidence upload, audit calendar |
| **DORA** | `/dora-audit` | 22 | ICT risk management, incident reporting, resilience testing |
| **NIST CSF 2.0** | `/nist-audit` | 31 | 6 core functions (Govern, Identify, Protect, Detect, Respond, Recover) |
| **SOC 2** | `/soc2-audit` | 33 | 5 Trust Service Categories (Security, Availability, Processing Integrity, Confidentiality, Privacy) |
| **SOX** | `/sox-audit` | 15 | Financial controls, ICFR compliance |
| **ITIL 4** | `/itil-audit` | 16 | Service management practices |
| **COBIT** | `/cobit-audit` | — | IT governance framework |
| **ISO 27009** | `/iso-audit` | — | Sector-specific extensions to ISO 27001 |
| **GDPR** | `/gdpr-compliance` | — | Data protection, breach register, case gating, biometric compliance |

Additional compliance modules include MCA/RCSA Attestation (`/attestation`), AI Governance (`/ai-governance`), Document Vault (`/compliance-vault`), Compliance Calendar (`/compliance-calendar`), Compliance Audit Log (`/compliance-audit-log`), and Detection Engine (`/detection-engine`) with 25+ automated detection rules.

---

## Financial Intelligence

| Module | Path | Description |
|---|---|---|
| **Financial Investigations** | `/financial-investigations` | AML/sanctions/KYC investigation management |
| **KYC/AML Hub** | `/kyc-aml` | Customer due diligence profiles, risk scoring, enhanced due diligence |
| **Sanctions Screening** | `/sanctions-screening` | PEP/sanctions screening via OpenSanctions API |
| **Corporate Registry** | `/corporate-registry` | Companies House API lookup for corporate entity verification |
| **Financial Crime Reports** | `/fincrime-report/:id` | AML/sanctions/KYC investigation report builder with AI assist |
| **Crypto Investigation** | `/crypto-report/:id` | Wallet analysis, transaction tracing, on-chain toolkit |
| **SAR Generator** | `/sar-generator` | AI-assisted Suspicious Activity Report drafting |

---

## Executive Protection

| Module | Path | Description |
|---|---|---|
| **Online Risk Profile** | `/orp/:id` | Digital footprint sections with AI assist and PDF export |
| **Subject Monitoring** | `/subject-monitoring` | Continuous executive monitoring with cadence scheduling |
| **PII Removal** | `/pii-removal` | Data broker removal tracking across 21 platforms |
| **Exec Intel Dashboard** | `/exec-intel` | Executive intelligence monitoring with sentiment analysis |
| **Digital Footprint Scanner** | `/digital-footprint` | Platform presence assessment across 51 platforms in 8 categories |
| **Location Monitor** | `/location-monitor` | Geographic risk monitoring for executive travel |

---

## Investigations

| Module | Path | Description |
|---|---|---|
| **HR Investigations** | `/hr-investigations` | 10 complaint types, 7-stage workflow, 5W methodology, 6 outcomes |
| **Background Investigations** | `/background-investigations` | Court, Insurance, Employment, Asset Trace, Missing Person |
| **Supply Chain Risk** | `/supply-chain` | Supply chain risk assessment and vendor due diligence |
| **Entity Graph** | `/entity-graph` | D3.js force-directed relationship visualisation |
| **Entity Register** | `/entity-register` | Centralised entity management with risk scoring |
| **Country Risk** | `/country-risk-assessment` | AI-powered country risk profiling with 6 risk dimensions |

---

## Operations & Team

| Module | Path | Description |
|---|---|---|
| **T&D Dashboard** | `/td-dashboard` | Training & development overview with weekly recap generation |
| **Team Workload** | `/team-workload` | Per-person task distribution with capacity indicators |
| **Hours Capacity** | `/hours-capacity` | Weekly hours logging with approval workflow and running totals |
| **Schedule** | `/cms/schedule` | Analyst shift grid with month selector and region filter |
| **Scorecard** | `/scorecard` | Regional KPIs with anomaly detection, trend charts, and CSV import |
| **Project Dashboard** | `/projects` | Kanban and Gantt views for project management |
| **Automated Reports** | `/automated-reports` | Report generation with approval pipeline and email delivery |
| **Ops Health Dashboard** | `/ops-health` | 9-tab infrastructure dashboard (see below) |

### Ops Health Dashboard

The Ops Health Dashboard (`/ops-health`) provides real-time infrastructure monitoring across 9 tabs and 33+ tRPC procedures:

| Tab | Features |
|---|---|
| **Health Score** | Composite 0–100 score (4 dimensions: response time, slow queries, error rate, alert status), letter grade A–F, hourly history chart with 1d–30d range selector, anomaly detection (auto-escalates on >15-point drops), downloadable PDF report, email digest configuration |
| **Response Time** | Per-endpoint p50/p95/p99 latency, global stats, latency history ring buffer with purge, configurable alert thresholds (per-role overrides), breach tracking |
| **Slow Queries** | Live slow query ring buffer, AI-powered index suggestions with auto-apply toggle, query pattern analysis, alert configuration |
| **Safety Guardrails** | Built-in + custom guardrail rules, guardrail tester, audit log, guardrail history |
| **Canary Deployments** | Canary status tracking, rollback controls, deployment history |
| **Circuit Breakers** | LLM circuit breaker state, failure tracking, manual reset |
| **Compliance Digest** | Compliance framework status summary, scheduled digest emails |
| **Audit Log** | Full audit trail of all ops health actions |
| **Index Suggestions** | Database index recommendations with priority scoring, one-click apply, auto-apply scheduler (5-minute cycle for high-priority suggestions) |

**Anomaly Detection** — The hourly snapshot scheduler compares each new health score against the previous snapshot. If the score drops by 15 or more points, the system automatically notifies the project owner and the shift handover email list, and logs the anomaly to the `health_score_anomalies` table.

**Email Digest** — Configurable daily or weekly HTML email summarising the composite health score, top 5 slowest endpoints, and active alerts. Sent to the shift handover notify-emails list at 07:00 UTC.

**PDF Report** — On-demand downloadable report combining the health score card, 7-day score trend table, anomaly history, and index suggestions. Opens in a print-ready HTML window for Save as PDF.

---

## Security Investigator Suite

The Security Investigator integration provides four interconnected modules for security operations centre (SOC) workflows:

**KQL Query Library** (`/kql-library`) — 27 verified Kusto Query Language queries organised by MITRE ATT&CK tactic, with syntax highlighting, copy-to-clipboard, and detection rule linking.

**MITRE ATT&CK Coverage Matrix** (`/mitre-matrix`) — Interactive tactic/technique heatmap showing detection coverage, with drill-down to linked detection rules and KQL queries.

**IoC Lookup** (`/ioc-lookup`) — Indicator of Compromise analysis with live enrichment from 6 public APIs (AbuseIPDB, VirusTotal, URLScan, Shodan, AlienVault OTX, GreyNoise) plus optional premium VirusTotal scanning. AI-powered verdict, confidence scoring, and MITRE technique mapping.

**Investigation Playbooks** (`/playbooks`) — 7 step-by-step investigation playbooks (Phishing, Malware, Insider Threat, DDoS, Ransomware, Data Exfiltration, Account Compromise) with checklist tracking, evidence attachment, and timeline integration.

---

## Feed Intelligence

TriveraCore's feed intelligence pipeline processes RSS content through multiple stages:

1. **Ingestion** — 303 curated feeds from 20 countries (US, UK, Germany, France, Italy, Spain, Ireland, Poland, Ukraine, Russia, South Africa, Nigeria, Australia, India, Japan, Philippines, Indonesia, Brazil, Mexico, Canada) plus custom user feeds
2. **AI Classification** — Threat scoring, category tagging, and relevance ranking via LLM
3. **Deduplication** — Content fingerprinting to eliminate duplicate articles across sources
4. **Quality Scoring** — Composite 0–100 score per feed (frequency, freshness, reliability) with A–F letter grades
5. **Alerting** — Configurable stale feed detection with email notifications
6. **Distribution** — Monitor tile routing, escalation queue, and shift brief generation

Additional feed tools include OPML import/export, feed discovery wizard, US News Outlets domain validation (6,583 domains), and a Feed Health Monitor dashboard.

---

## AI-Powered Features

TriveraCore integrates AI across 30+ features using the pluggable `invokeLLM` helper (supports OpenAI, Anthropic, Azure, Ollama, and custom OpenAI-compatible endpoints):

| Feature | Module | Description |
|---|---|---|
| Weekly Recap Generation | CMS | AI-generated weekly operational summary from case data |
| SAR Draft Generation | Financial Crime | Suspicious Activity Report narrative drafting |
| SOP Bot RAG | Knowledge Base | Question answering against 124 SOPs with 319 keyword tags |
| SOP Tag Analytics | Knowledge Base | Tag usage statistics, coverage gaps, documentation health, admin tag management (rename, merge, delete), and SOP usage tracking (views by source, trending, never-viewed) |
| Contextual SOP Recommendations | Case Management, Reports | Tag-based SOP suggestions on case detail views and all 6 report editors, ranked by keyword overlap with feedback-adjusted scoring |
| SOP Recommendation Feedback | Case Management, Reports | Thumbs-up/down feedback loop on SOP recommendations to tune relevance scoring |
| AI Auto-Tag Suggestions | Knowledge Base | LLM-powered keyword tag suggestions when creating or editing SOPs, based on title, category, and content |
| Tag Synonym Detection | Knowledge Base | AI-powered detection of semantically equivalent tags (e.g. "KYC" and "know your customer") with one-click merge |
| Recommendation Analytics | Knowledge Base | Feedback analytics dashboard showing total votes, upvotes, downvotes, approval rate, and top/bottom SOPs by analyst feedback |
| AI Writing Assistant | All Reports | Grammar, spelling, section drafting, improvement, and summarisation |
| AI Timeline from Video | Investigation Report | LLM vision analysis of CCTV footage with automatic timeline generation |
| AI Timeline from Images | Investigation Report | Batch image analysis (up to 200 screenshots) for timeline creation |
| Facial Recognition Tagging | Investigation Report | GDPR-gated face detection via LLM vision with biometric consent |
| Timeline Comparison | Investigation Report | Side-by-side timeline comparison with AI pattern analysis |
| DPIA Report Generator | Compliance | LLM-generated Data Protection Impact Assessment |
| Subject Network Analysis | Investigations | AI-powered cross-incident network analysis and risk scoring |
| Threat Classification | RAZOR | AI-scored threat level for OSINT articles |
| Scorecard Narrative | Scorecard | AI-generated performance narrative with anomaly detection |
| Shift Brief Generation | RAZOR | AI-generated shift handover brief from recent activity |
| SOC 2 Gap Assessment | Compliance | AI analysis of control deficiencies with remediation recommendations |
| Country Risk Assessment | Intelligence | AI-powered country risk profiling with 6 risk dimensions |
| Digital Footprint Analysis | Executive Protection | AI-powered platform presence assessment |
| IoC Threat Assessment | Security | AI-powered indicator analysis with MITRE mapping |
| Threat Report Generation | Security | AI-generated executive, technical, and IoC list reports |
| Auto-Translate | i18n | LLM-powered dynamic page content translation across 7 languages |
| Report Auto-Population | All Report Types | AI pre-drafts all empty sections from case data |
| Per-Section AI Assist | IR, DDRS, ORP, RA | Section-level AI drafting for report content |
| Regulatory Analysis | Compliance | AI relevance scoring and framework cross-mapping |
| HR Investigation Findings | Investigations | AI-assisted investigation findings and recommendations |
| Platform Assistant | Global | Floating AI help bot for SOP questions and navigation |

---

## Report System

TriveraCore includes 6 standalone report types, each with its own database table, tRPC router, and frontend editor:

| Report Type | Sub-Types | Key Features |
|---|---|---|
| **Investigation Report (IR)** | Single | Structured sections, AI per-section assist, auto-populate from case, PDF export, AI Timeline from Video/Images, evidence chain linking |
| **DDRS Report** | Individual, Entity, Affiliations, Human Rights | 4 separate templates with type-specific sections |
| **Online Risk Profile (ORP)** | Single | Digital footprint sections, AI assist, PDF export |
| **Risk Assessment (RA)** | TRA, ERA | Travel/event/geopolitical sections |
| **Financial Crime Report** | Single | AML/sanctions/KYC sections |
| **Crypto Investigation Report** | Single | Wallet analysis, transaction tracing |

All report types support AI writing assistance, Google Docs export, and PDF generation. The CMS-to-Report bridge auto-populates subject, reference, investigator, dates, region, and category from case records.

---

## Training System

The training system generates personalised training plans from the platform's 85 SOPs. Plans follow a progressive lifecycle (Learn, Practice, Assess, Certify, Sign-off) with day-by-day calendars, SOP links, and configurable durations (4/8/12 weeks). The quiz builder supports multiple question types with auto-scoring, attempt tracking, retake policies, and analytics.

---

## Internationalisation

TriveraCore supports 7 languages with full RTL support for Arabic:

| Language | Code | Direction |
|---|---|---|
| English | `en` | LTR |
| Español | `es` | LTR |
| Français | `fr` | LTR |
| Deutsch | `de` | LTR |
| Português | `pt` | LTR |
| 中文 | `zh` | LTR |
| العربية | `ar` | RTL |

The AI auto-translate feature uses the LLM to dynamically translate page content. A bulk translate mode is available for translating all pages at once.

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
| **Evidence Chain of Custody** | SHA-256 integrity hashing, classification levels (Unclassified–Top Secret), immutable audit trail |
| **Biometric Data Protection** | GDPR Art. 9 / AI Act compliance: explicit consent, DPIA enforcement, session-only processing |
| **SIEM Integration** | SIEM/SOAR webhook notifications with HMAC-SHA256 signed payloads |

---

## Multi-Tenancy

TriveraCore supports multi-tenant deployments with automatic data isolation. Every data table includes a `tenantId` column, and the `tenantProcedure` middleware injects `ctx.tenantId` into all queries. The `rawQueryScoped` and `rawExecuteScoped` helpers automatically append tenant filtering. Six tenant management tables support SaaS administration with invite-based onboarding, custom domain binding, and per-tenant template isolation.

---

## Architecture Diagrams

![Platform Architecture](https://manus-storage.oss-cn-beijing.aliyuncs.com/user-uploads/virtu-e2e7c8/TriveraCore-Architecture.png)

![Investigation Workflow](https://manus-storage.oss-cn-beijing.aliyuncs.com/user-uploads/virtu-e2e7c8/TriveraCore-Investigation-Flow.png)

![Feed Intelligence Pipeline](https://manus-storage.oss-cn-beijing.aliyuncs.com/user-uploads/virtu-e2e7c8/TriveraCore-Feed-Pipeline.png)

![Data Flow](https://manus-storage.oss-cn-beijing.aliyuncs.com/user-uploads/virtu-e2e7c8/TriveraCore-Data-Flow.png)

---

## Database

The platform uses 135 MySQL tables managed by Drizzle ORM (3,166 lines of schema). Key table groups include:

| Group | Tables | Purpose |
|---|---|---|
| **Auth & Users** | `users`, `password_reset_tokens`, `sessions` | Authentication and user management |
| **Cases** | `cases`, `case_templates`, `case_archive`, `case_comments`, `case_evidence` | Case lifecycle management |
| **Reports** | `investigation_reports`, `ddrs_reports`, `orp_reports`, `risk_assessments`, `fincrime_reports`, `crypto_reports` | 6 report types |
| **RAZOR** | `razor_entries`, `razor_monitors`, `razor_escalations`, `razor_watchlist` | OSINT feed management |
| **Compliance** | `iso_controls`, `nist_controls`, `sox_controls`, `soc2_controls`, `itil_controls`, `dora_controls`, `findings`, `corrective_actions` | Multi-framework audit tracking |
| **Intelligence** | `country_risk_register`, `intel_collection_plans`, `entity_register` | Intelligence management |
| **Financial** | `sanctions_entities`, `kyc_profiles`, `fincrime_cases` | Financial crime tracking |
| **Operations** | `scorecard_metrics`, `schedule_entries`, `hours_entries`, `projects`, `project_tasks` | Team operations |
| **Training** | `sops`, `training_plans`, `training_quizzes`, `quiz_attempts` | Training and knowledge |
| **Ops Health** | `health_score_snapshots`, `health_score_anomalies`, `ops_auto_apply_config`, `ops_health_digest_config` | Infrastructure monitoring |
| **Platform** | `tenants`, `notification_rules`, `activity_log`, `webhooks`, `api_keys` | Platform infrastructure |

---

## Authentication

TriveraCore supports two authentication modes that work independently or together:

**Local Auth** (recommended for self-hosted) — Email + password registration with bcryptjs hashing (12 rounds), JWT session cookies, brute-force protection (5 attempts per 15 minutes), password reset via email, and optional registration disable. Set `LOCAL_AUTH_ENABLED=true` to activate. The first registered user automatically becomes admin.

**OAuth 2.0 / SSO** (optional) — External identity provider integration via configurable OAuth endpoints. The callback at `/api/oauth/callback` handles token exchange and session creation. Only active when `OAUTH_SERVER_URL` and `VITE_OAUTH_PORTAL_URL` are configured.

**Google OAuth** (optional) — Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to enable "Sign in with Google" alongside email/password.

### Standalone Deployment (No External OAuth Required)

The platform is fully functional without any external OAuth provider. When deployed standalone:

- `getLoginUrl()` returns `null` when `VITE_OAUTH_PORTAL_URL` is not set — no SSO button appears
- `useAuth()` defaults `redirectPath` to `/login` (email/password page)
- The global unauthorized handler in `main.tsx` redirects to `/login`
- `authenticateRequest()` skips external user sync when `LOCAL_AUTH_ENABLED=true` or no `OAUTH_SERVER_URL`
- The `/api/oauth/callback` route is harmless if unused (returns 400 without valid code/state)
- The Setup Wizard displays "Standalone Deployment" mode label when OAuth is not configured

This means the app works perfectly with just email/password + optional Google OAuth. The SSO button automatically appears when deployed on a platform with OAuth configured, and disappears when self-hosted.

Both modes use `protectedProcedure` for authenticated routes and `adminProcedure` for admin-only operations. The `useAuth()` hook provides frontend auth state.

---

## Scheduled Jobs

The platform runs 21 background jobs via `managedInterval`:

| Job | Interval | Purpose |
|---|---|---|
| DB Keep-Alive | 2 min | Prevent MySQL connection timeout |
| RSS Feed Polling | 15 min | Ingest new articles from 303+ feed sources |
| RAZOR Auto-Refresh | Configurable | Poll OSINT feeds for Central Command |
| SLA Breach Scanner | 5 min | Detect cases approaching SLA breach, auto-escalate |
| SLA 2nd-Tier Escalation | 30 min | Escalate cases overdue 24+ hours to regional lead |
| Compliance Digest | Hourly | Send daily/weekly compliance email summaries |
| Webhook Retry | 5 min | Retry failed webhook deliveries with exponential backoff |
| Calendar Reminders | 30 min | Email reminders for upcoming compliance deadlines |
| Corrective Action Scan | Daily (08:00 UTC) | Flag overdue ISO audit corrective actions |
| Weekly Recap Scheduler | 15 min | DST-aware per-region weekly recap generation |
| Monthly Compliance Report | Hourly (1st of month, 08:00 UTC) | Compliance summary email to admin users |
| Weekly SOP Expiry Digest | Hourly (Monday 08:00 UTC) | SOPs expiring within 30 days digest to owner |
| Daily SOP Review Reminder | Hourly (08:00 UTC) | Reminders for SOPs due for review within 7 days |
| Performance Report | Hourly (Mon 08:00 / 1st 08:00 UTC) | Weekly and monthly performance PDF reports |
| OSINT Health Cleanup | Daily | Prune OSINT health history rows older than 30 days |
| Nightly Soft-Delete Purge | Daily (02:30 UTC) | Hard-delete records with `deletedAt` older than 90 days |
| GDPR Notification | 15 min | Data retention and GDPR compliance alerts |
| Cadence Work Scheduler | 10 min | Auto-create cases from templates based on cadence schedules |
| Ops Health Digest | 1 min (checks 07:00 UTC) | Daily/weekly HTML email digest of health score, top 5 slowest endpoints, active alerts |
| Health Score Snapshot | Hourly | Persist composite health score with anomaly detection (>15-point drops trigger escalation) |
| Index Auto-Apply | 5 min | Auto-create high-priority database indexes from slow query analysis; notifies owner on each apply |

---

## File Storage

File uploads use S3-compatible storage via `storagePut` and `storageGet` helpers in `server/storage.ts`. Report PDFs, training certificates, evidence attachments, and document vault files all use this pattern. Metadata (path, URL, owner, mime type, size) is stored in the database; S3 holds the file bytes.

---

## Public Marketing Pages

TriveraCore ships with 11 public-facing marketing pages that work without authentication:

| Page | Path | Description |
|---|---|---|
| **Landing** | `/` | Hero section, feature highlights, social proof, and CTA |
| **Pricing** | `/pricing` | 3-tier pricing with annual/monthly toggle and 20-currency support |
| **Compare** | `/compare` | Side-by-side comparison against competitor tool stacks |
| **Partners** | `/partners` | Partner programme with 3 tiers and application form |
| **Case Studies** | `/case-studies` | Customer success stories and use case examples |
| **ROI Calculator** | `/roi-calculator` | Interactive cost savings calculator |
| **Book a Demo** | `/book-demo` | Demo booking form with calendar integration |
| **White Paper** | `/white-paper` | Gated white paper download with email capture |
| **FAQ** | `/faq` | Frequently asked questions by category |
| **How It Works** | `/how-it-works` | Platform walkthrough with feature explanations |
| **Demo Mode** | `/demo` | Interactive demo showcasing platform capabilities |

---

## Development Setup

### Prerequisites

- Node.js 22+
- pnpm
- MySQL 8+ or TiDB (connection string in `DATABASE_URL`)

### Install and Run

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

### Build for Production

```bash
pnpm build
```

Outputs:
- `dist/` — server bundle (esbuild, ESM)
- `dist/client/` — frontend bundle (Vite)

---

## Environment Variables

Create a `.env` file in the project root. See `server/_core/env.ts` for the full validated schema.

### Required

| Variable | Description |
|---|---|
| `DATABASE_URL` | MySQL/TiDB connection string, e.g. `mysql://user:pass@host:3306/db` |
| `JWT_SECRET` | Random secret for signing JWT session cookies (min 32 chars) |

### Authentication — Choose One

| Variable | Description |
|---|---|
| `LOCAL_AUTH_ENABLED=true` | Enable email + password auth (self-hosted, recommended) |
| `ALLOW_REGISTRATION` | Set to `false` to disable new user registration |
| `VITE_APP_ID` | OAuth app ID (for OAuth 2.0 / SSO mode) |
| `OAUTH_SERVER_URL` | OAuth backend URL (for OAuth 2.0 / SSO mode) |
| `VITE_OAUTH_PORTAL_URL` | OAuth login portal URL (for OAuth 2.0 / SSO mode) |

### Stripe Payments (Optional)

| Variable | Description |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe secret key (test or live) |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Stripe publishable key (test or live) |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |

### LLM / AI (Optional)

| Variable | Description |
|---|---|
| `OPENAI_API_KEY` | OpenAI API key |
| `OPENAI_API_URL` | Override API base URL for Azure OpenAI, Ollama, LM Studio, etc. |

### File Storage (Optional)

| Variable | Description |
|---|---|
| `AWS_ACCESS_KEY_ID` | AWS / Cloudflare R2 / MinIO access key |
| `AWS_SECRET_ACCESS_KEY` | AWS / Cloudflare R2 / MinIO secret key |
| `AWS_REGION` | S3 region (e.g. `us-east-1`) |
| `S3_BUCKET_NAME` | Target S3 bucket name |
| `S3_ENDPOINT` | Custom endpoint URL for MinIO or Cloudflare R2 |

### Email Notifications (Optional)

| Variable | Description |
|---|---|
| `SMTP_HOST` | SMTP server hostname (e.g. `smtp.gmail.com`) |
| `SMTP_PORT` | SMTP port — `587` (TLS) or `465` (SSL) |
| `SMTP_USER` | SMTP username / sender address |
| `SMTP_PASS` | SMTP password or app password |
| `SMTP_FROM` | Sender display name and address |
| `NOTIFY_EMAIL` | Recipient email for owner/admin notifications |

### Maps (Optional)

| Variable | Description |
|---|---|
| `VITE_GOOGLE_MAPS_API_KEY` | Google Maps JavaScript API key |
| `GOOGLE_MAPS_API_KEY` | Google Maps server-side API key |

### Threat Intelligence (Optional)

| Variable | Description |
|---|---|
| `VIRUSTOTAL_API_KEY` | VirusTotal API key for premium IoC scanning |

### Owner Info (Optional)

| Variable | Description |
|---|---|
| `OWNER_NAME` | Platform owner display name |
| `OWNER_OPEN_ID` | Platform owner user ID for targeted notifications |

---

## Testing

```bash
pnpm test
```

Tests use **Vitest** and are located in `server/*.test.ts`. The test suite includes **1,335+ tests across 63 test files**. Key test files include:

| Test File | Coverage |
|---|---|
| `auth.logout.test.ts` | Logout flow and session cookie clearing |
| `auth.registration.test.ts` | Email + password registration flow |
| `auth.verifySession.test.ts` | Session verification and JWT validation |
| `automatedReports.test.ts` | Report generation, approval pipeline, and email delivery |
| `caseToReport.test.ts` | CMS-to-report bridge (auto-populate from case data) |
| `cms.test.ts` | Case management CRUD and workflow |
| `demo.submitLead.test.ts` | Demo lead submission and tracking |
| `domainManagement.test.ts` | Domain management CRUD, verification, and activation |
| `encryption.test.ts` | AES-256-GCM encryption/decryption for executive PII |
| `enhancements.test.ts` | Cross-module enhancement tests |
| `globalSearch.test.ts` | Unified search across 10 data sources |
| `hub.liveMetrics.test.ts` | Dashboard live metrics and KPI calculations |
| `hub.test.ts` | Hub dashboard procedures |
| `newFeatures.test.ts` | New feature integration tests |
| `newModules.security.test.ts` | Security audit for new module backends |
| `notificationEvaluator.test.ts` | Notification rule evaluation and condition matching |
| `projects.test.ts` | Project CRUD, task management, and CMS integration |
| `qualityPass.test.ts` | Quality assurance pass tests |
| `rawTransaction.test.ts` | Raw database transaction handling |
| `razor.test.ts` | RAZOR intelligence procedures |
| `routers.batch.test.ts` | Batch router tests |
| `monitoringGroups.test.ts` | Monitoring group management |
| `serviceRequests.test.ts` | Service request submission and approval |
| `soc2.test.ts` | SOC 2 audit procedures (seed, list, update, stats, AI gap assessment) |
| `sopExpiryDigest.test.ts` | SOP expiry digest generation |
| `templateManager.test.ts` | Copy-on-write template system |
| `tenantScoping.test.ts` | Multi-tenant data isolation |
| `trainingQuiz.test.ts` | Training quiz CRUD, scoring, and retake policies |
| `trpcErrors.test.ts` | TRPCError compliance across all routers |
| `weeklyRecap.test.ts` | DST-aware weekly recap generation |
| `analystSchedule.test.ts` | Analyst schedule management and coverage |
| `feedIntelBatch4.test.ts` | Feed quality scoring, coverage heatmap, and OPML export |
| `securityInvestigator.test.ts` | KQL library, MITRE matrix, IoC lookup, and playbooks |
| `followupFeatures.test.ts` | AI auto-translate, OPML import, and live threat intel |
| `enhancementBatch2.test.ts` | VirusTotal, STIX/TAXII, threat reports, feed alerts |
| `aiTimeline.test.ts` | AI Timeline analysis, evidence chain, facial recognition, DPIA workflow |
| `aiTimeline.extended.test.ts` | Extended AI timeline features |
| `aiTimeline.integration.test.ts` | AI timeline integration tests |
| `opsHealthDigest.test.ts` | Ops health digest, anomaly detection, PDF report, auto-apply, and health score snapshots |

All tests mock the database layer and run without a live DB connection.

---

## Deployment

### One-Click Deploy to Railway

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/new/template?template=https://github.com/jonathanob863-png/team-portal-showcase)

The fastest way to get a staging environment running. Railway will:
1. Clone the repository
2. Provision a MySQL database automatically
3. Build and deploy the application

After deployment, set these environment variables in the Railway dashboard:

| Variable | Required | Description |
|---|---|---|
| `JWT_SECRET` | Yes | Min 32-character secret for session signing |
| `LOCAL_AUTH_ENABLED` | Yes | Set to `true` to enable email/password login |
| `OPENAI_API_KEY` | Optional | For AI-powered features (reports, analysis) |
| `SMTP_HOST` | Optional | SMTP server for email notifications |
| `SMTP_USER` | Optional | SMTP username |
| `SMTP_PASS` | Optional | SMTP password |
| `NOTIFY_EMAIL` | Optional | Owner email for health alerts |

`DATABASE_URL` is automatically injected by Railway when you add a MySQL addon.

**Verify your deployment:**

```bash
./scripts/test-railway-deploy.sh https://your-app.up.railway.app
```

See [STANDALONE_DEPLOY.md](./STANDALONE_DEPLOY.md) for detailed Railway, Docker Compose, and bare metal deployment guides.

### Self-Hosted (Docker Compose)

```bash
# 1. Clone the repository
git clone https://github.com/jonathanob863-png/team-portal-showcase.git
cd team-portal-showcase

# 2. Configure environment
cp .env.example .env
# Edit .env — at minimum set: JWT_SECRET, LOCAL_AUTH_ENABLED=true

# 3. Start with Docker Compose (includes MySQL + MinIO)
docker compose up -d

# The app will be available at http://localhost:3000
```

### Self-Hosted (Manual)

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

### Health Check Alerting

TriveraCore includes built-in proactive health monitoring. When the server starts, it polls `/api/health` every 5 minutes and sends notifications via `notifyOwner()` when any check transitions from `ok` to `error` or `warn`. Recovery alerts are also sent when checks return to `ok`.

Configure alerting with environment variables:

| Variable | Default | Description |
|---|---|---|
| `HEALTH_CHECK_INTERVAL_MS` | `300000` (5 min) | Polling interval |
| `HEALTH_ALERT_COOLDOWN_MS` | `1800000` (30 min) | Minimum time between alerts for the same check |
| `SMTP_HOST` + `SMTP_USER` + `SMTP_PASS` + `NOTIFY_EMAIL` | — | Required for email delivery (otherwise logs to console) |

---

## Roadmap

### Planned

- **Agentic AI Orchestration** — Autonomous research + section writing via tool-calling for all report types
- **RAZOR AI Enhancements** — Auto-classify threats, suggest escalation, generate shift brief
- **External API Integrations** — OpenCorporates, OFAC/UN/EU sanctions, Etherscan, Blockchain.com
- **Mobile App** — React Native companion app for field analysts
- **SSO Providers** — SAML 2.0 and OpenID Connect for enterprise SSO
- **Shift Brief → Google Slides** — Push AI-generated brief to formatted Google Slides deck

### Recently Shipped

- **OSINT Tool Registry** — 61 curated tools across 12 categories (People Search, Username & Social, Domain & Infrastructure, Threat Intelligence, Email & Communication, Image & Video, Dark Web & Leaks, Geolocation, Company & Corporate, Government & Public Records, Wireless & Network, Social Media Viewers) with analyst favourites, search, filtering by category/access/platform, and one-click launch. Category-based tool suggestions are surfaced inside the Search Builder dialog. The Social Media Viewers (SOCMINT) category includes privacy-preserving frontends for YouTube, Twitter/X, Reddit, Instagram, Bluesky, and Facebook.
- **Cybersecurity Knowledge Base** — 754 structured cybersecurity skills ingested from the Anthropic Cybersecurity Skills repository, mapped to MITRE ATT&CK techniques and NIST CSF 2.0 functions. Skills are queryable via a dedicated router and automatically injected into Platform Assistant responses when analysts ask security-related questions.
- **UK/EU People Search Tools** — 5 validated UK/EU-specific OSINT tools added to the registry: 192.com (UK electoral roll), UK-OSINT People Search, data.europa.eu (EU open data), Trace Anyone UK, and EU Sanctions Map.
- **React Error Boundary Reporting** — ErrorBoundary and RouteErrorBoundary enhanced with structured error reporting via `system.reportClientError` tRPC mutation; errors are logged with pino and trigger owner notifications.
- **Choropleth Activity Tab** — CountryRiskPanel on Geo Intel Map now includes an Activity tab showing recent OSINT events for the selected country with severity badges, category icons, and navigation to RAZOR feed.
- **Agent Security Scanning SOP** — Standard operating procedure for running snyk/agent-scan against agentic AI pipelines, with CI integration guidance and remediation workflow.
- **Skill Architecture Pattern** — SKILL.yaml metadata standard documented for standardising TriveraCore agent skill definitions, following the progressive disclosure pattern from scientific-agent-skills.
- **SOP Tag Cleanup** — Comprehensive cleanup of all 154 SOPs: removed 1,000+ section-heading tags (e.g. "1. Purpose", "2. Scope") and replaced with 319 proper keyword tags (e.g. compliance, forensics, GDPR, KYC, OSINT). Zero SOPs remain without tags, zero section headings remain.
- **Tag Analytics Dashboard** — New `/sop-tag-analytics` page with 4 KPI cards (total SOPs, unique tags, avg tags/SOP, SOPs without tags), top-30 tags bar chart, category coverage doughnut chart with breakdown table, documentation gaps section, full tag distribution with search, and low-frequency tags section. Click any tag to view all SOPs using it, with admin actions to rename, merge, or delete tags.
- **Contextual SOP Recommendations** — Tag-based SOP recommendation engine integrated into the CMS case detail view and all 6 report editors (IR, DDRS, ORP, FinCrime, Crypto, RA). SOPs are ranked by keyword overlap with case context (title, template, service type, notes), with feedback-adjusted scoring. Each recommendation shows matching tags, category, and author.
- **SOP Recommendation Feedback** — Thumbs-up/down feedback buttons on every SOP recommendation. Feedback is stored in `sop_recommendation_feedback` table and used to boost/penalise SOPs in future recommendation scoring. Feedback stats are available via `sop.getFeedbackStats` procedure.
- **AI Auto-Tag Suggestions** — LLM-powered "Suggest" button on the SOP create and edit forms. Analyses the SOP title, category, and content to generate 3–8 relevant keyword tags, merging with any existing tags. Uses structured JSON schema output for reliable parsing.
- **Tag Synonym Detection** — AI-powered synonym scanner on the Tag Analytics dashboard. Analyses all 319 tags to detect semantically equivalent pairs (e.g. "KYC" / "know your customer", "AML" / "anti-money laundering") and presents them with one-click merge. Uses the existing `sop.mergeTag` procedure for execution.
- **Recommendation Analytics** — Feedback analytics section on the Tag Analytics dashboard showing total votes, upvotes, downvotes, unique voters, approval rate, and top/bottom SOPs ranked by analyst feedback. Includes empty state guidance for teams that haven't started rating recommendations yet.
- **Tag Auto-Complete** — Typeahead tag input component (`TagAutoComplete`) on both SOP create and edit forms. Queries all existing tags with usage counts, filters as you type, supports keyboard navigation (arrow keys, Enter, Escape, Backspace to remove), and displays tags as removable badges. Reduces duplicates and enforces consistency across the 319-tag vocabulary.
- **SOP Usage Tracking** — Automatic view tracking when analysts open SOPs from recommendations, the SOP library, or search. Tag Analytics dashboard includes a new "SOP Usage Tracking" section with KPI cards (total views, unique SOPs viewed, unique viewers), daily views line chart (30 days), views-by-source doughnut chart (recommendation, browse, search, direct), most viewed SOPs (all time), trending SOPs (last 7 days), and collapsible never-viewed SOPs list.
- **Bulk Tag Operations** — Multi-select mode on the Full Tag Distribution section of the Tag Analytics dashboard. Admins click "Bulk Select" to enter selection mode, check multiple tags, then bulk-delete or bulk-merge into a target tag with confirmation dialogs. Backend supports `bulkDeleteTags`, `bulkMergeTags`, and `bulkRenameTags` procedures with deduplication and case-insensitive matching.
- **Tag Governance** — Compliance monitoring for SOP tag quality. Configurable minimum-tags threshold (2/3/4/5) with real-time compliance rate, category breakdown, and non-compliant SOP list. Each non-compliant SOP has an inline "Suggest Tags" button that calls the LLM to auto-generate and apply keyword tags. KPI cards show compliance rate, compliant/non-compliant counts, and average tags per SOP.
- **SOP Version History** — Full audit trail for SOP changes via the `sopRecommendations` router. Four backend procedures: `getSopHistory` (timeline for a specific SOP), `getSopVersion` (full content snapshot), `compareSopVersions` (field-by-field diff with content change detection), and `getRecentSopChanges` (cross-SOP activity feed). The SOP Bot library page already has an inline version history panel with diff viewer; the Tag Analytics dashboard now includes a "Recent SOP Changes" section showing the latest 20 changes across all SOPs with change type badges, author attribution, and timestamps. The standalone `SopVersionHistory` component provides a dialog-based timeline with expandable version details, two-version comparison mode, and change type colour coding (created, updated, tags changed, deleted, restored).
- **Export Tag Analytics to CSV/PDF** — Two export buttons on the Tag Analytics dashboard header. CSV export downloads the full tag distribution table (tag name + SOP count) as a date-stamped `.csv` file. PDF Report opens a print-ready HTML document in a new tab containing all analytics sections: KPI summary cards, top 30 tags table, category coverage breakdown, documentation gaps, SOPs without tags, full tag distribution, and low-frequency tags. Users save via browser Print → Save as PDF. Both exports follow the established client-side blob download pattern used across the platform. 1,571 tests across 73 suites.
- **SOP Usage Stats Export** — CSV and PDF export buttons on the SOP Usage Tracking section of Tag Analytics. CSV downloads a date-stamped file with most-viewed, trending, by-source, and never-viewed SOP data. PDF opens a print-ready HTML report with KPI cards (total views, SOPs viewed, unique viewers), views-by-source table, most-viewed/trending rankings, daily views chart data, and never-viewed list. Both exports are gated behind `totalViews > 0` to avoid empty exports.
- **Version History Notifications** — Automatic owner notifications on SOP create, update, and delete. Each mutation in the `sop` router now calls `notifyOwner()` with the SOP title, change type, actor name, and relevant details (fields changed, change note, timestamp). Notifications fire asynchronously (`.catch(() => {})`) so they never block the mutation response.
- **Tag Governance Scheduled Weekly Report** — New `POST /api/scheduled/tag-governance-report` endpoint that generates a weekly compliance summary and sends it to the project owner via `notifyOwner`. The report includes compliance rate, total SOPs, unique tag count, average tags per SOP, category-level compliance breakdown, and a list of non-compliant SOPs (up to 20). Accepts an optional `minTags` body parameter (default 3). 6 new tests in `tagGovernanceReport.test.ts`. Ready for Manus scheduled task integration.
- **SOP Review Reminder Notifications** — New `POST /api/scheduled/sop-review-reminders` endpoint that checks all SOPs with a `nextReviewDate` and notifies the project owner when reviews are overdue or approaching (within a configurable warning window, default 7 days). The notification includes overdue count, upcoming count, SOP titles, categories, assigned reviewers, and days overdue/until due. Sorted by urgency. 6 new tests in `sopReviewReminders.test.ts`.
- **Tag Trend Analytics** — Weekly tag usage tracking via `tag_usage_snapshots` table. New `POST /api/scheduled/tag-trend-snapshot` endpoint captures current tag distribution for historical comparison. New `sopRecommendations.getTagTrends` procedure returns trend data with direction (growing/declining/stable/new/removed), change percentage, and sparkline values. TagTrendSection on the Tag Analytics dashboard features a full Chart.js multi-line chart showing top 10 tags over time with interactive tooltips, plus a collapsible detail table with inline SVG sparklines. 6 new tests in `tagTrendSnapshot.test.ts` + 5 in `sopRecommendations.test.ts`.
- **SOP Mark as Reviewed Workflow** — "Mark as Reviewed" button on SOP cards in the SOP Bot library (visible when `nextReviewDate` is set). Calls the existing `sop.completeReview` procedure which auto-advances `nextReviewDate` based on the review cycle (quarterly → +3 months, semi-annual → +6 months, annual → +12 months), logs a version snapshot to `sop_versions`, and supports role-based access (admin, manager, or delegated reviewer). SOP cards now display next review date, review cycle, and last reviewer. Toast confirms the new next review date.
- **Ops Health Anomaly Detection** — Hourly health score snapshots with automatic anomaly detection. When the composite score drops by 15+ points between consecutive snapshots, the system auto-escalates to the project owner and shift handover email list, and logs the event to `health_score_anomalies` for audit.
- **Ops Health Email Digest** — Configurable daily or weekly HTML email summarising the composite health score (with 4-dimension breakdown), top 5 slowest endpoints, and active alerts. Includes DigestConfigPanel with enable toggle, frequency selector, and Send Now button.
- **Ops Health PDF Report** — On-demand downloadable report combining health score card, 7-day score trend table, anomaly history, and index suggestions. Opens in a print-ready HTML window for browser Save as PDF.
- **Index Auto-Apply** — Toggle in the Suggested Indexes tab that enables automatic creation of high-priority database indexes every 5 minutes, with owner notification on each apply.
- **Health Score History** — Hourly persistence of composite score to `health_score_snapshots` table with 30-day retention. HealthScoreHistoryPanel with collapsible chart/table toggle and 1d/3d/7d/14d/30d range selector. Canvas-based chart with grade-colored line, area fill, and grid bands.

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
