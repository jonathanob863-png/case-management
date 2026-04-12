# Changelog

All notable changes to TriveraCore are documented in this file. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [1.0.0] — 2026-04-12

First public release of TriveraCore. 197K lines of TypeScript, 895 tests across 38 suites, 132 database tables, 168 pages, 95 routers, 9 workspaces.

### Added — SOC 2 & Geo Intel (Apr 12)

- **SOC 2 Type II Readiness** — `soc2_controls` DB table, 33 seed controls across 5 Trust Service Categories (Security, Availability, Processing Integrity, Confidentiality, Privacy), CRUD + stats + AI gap assessment procedures, live evidence panels (SIEM audit log, access reviews, data retention), CSV export, Findings Register + SOP links
- **Geo Intel Map Choropleth Drill-Down** — Click any country risk circle to open a side panel with full risk profile: flag, composite score, 6 risk dimension bars, travel advisory, key threats, summary, and navigation to Country Risk Profile page
- **Comprehensive README Rewrite** — 30-section documentation with table of contents, accurate stats, architecture diagrams, and deployment instructions
- **CHANGELOG.md** — Versioned release history from project inception
- **docs/env-template.md** — Complete environment variable reference with descriptions and defaults
- **GitHub Actions CI** — Automated test suite on push and pull request

### Added — Audit Frameworks (Apr 11)

- **ISO 27001 Audit Tracker** — 93 Annex A controls with findings register, corrective actions, evidence upload, and audit calendar
- **DORA Audit** — 22 ICT risk management controls with incident reporting and resilience testing
- **NIST CSF 2.0 Audit** — 31 controls across 6 core functions (Govern, Identify, Protect, Detect, Respond, Recover)
- **SOX Audit** — 15 financial controls for ICFR compliance
- **ITIL 4 Audit** — 16 service management practice controls
- **Country Risk Register** — Persistent country risk profiles with 6 risk dimensions
- **Geo Intel Map Choropleth Layer** — Country risk overlay on Google Maps

### Added — Compliance & Webhooks (Apr 10)

- **Compliance Audit Log Viewer** — Consolidated timeline with event type filters, severity filters, date range picker, text search, pagination, and CSV export
- **Compliance Email Digest** — Configurable daily/weekly summaries with breach counts and DPIA status
- **Audit Log Detail Drawer** — Expandable event detail panel with full metadata and navigation links
- **Audit Log Retention & Archival** — Configurable retention policies with auto-archival and restore
- **Compliance Scorecard PDF Export** — Executive-ready PDF with weighted SLA (40%), DPIA (30%), integrity (30%) scores
- **SIEM/SOAR Webhook Notifications** — HMAC-SHA256 signed payloads with 6 event types
- **Compliance Calendar** — Monthly grid view with color-coded markers and event type filters
- **Live Webhook Dispatch** — Automatic firing on SLA breach, integrity tamper, DPIA approval/rejection, escalation, and archival
- **Webhook Retry with Exponential Backoff** — 1/5/30/120/720-minute intervals with auto-disable after 10 failures
- **iCal Calendar Export** — RFC 5545 .ics generation for Outlook/Google Calendar/Apple Calendar
- **Webhook Delivery Dashboard** — Chart.js visualisations of success rate, daily trend, and per-webhook performance
- **Webhook Payload Customisation** — Per-subscription include/exclude field configuration with live JSON preview
- **Webhook Alerting Thresholds** — Configurable failure rate percentage with automatic owner notification
- **Calendar Email Reminders** — Hourly background job for upcoming deadlines
- **Webhook Payload Templates** — Handlebars-style custom JSON templates with {{variable}} interpolation
- **Webhook Rate Limiting** — Per-webhook configurable max deliveries per minute
- **Calendar Event Notes** — Per-user notes on calendar events
- **Compliance Health Summary** — Aggregated health score with trend direction and category breakdowns
- **Dashboard Presets per Role** — Admin-configurable default widget layouts per role
- **Webhook Delivery Retry UI** — Manual retry button with loading state and toast feedback

### Added — AI Timeline & Evidence Chain (Apr 9–10)

- **AI Timeline from Video** — LLM vision-powered CCTV analysis with automatic timeline generation and frame extraction
- **AI Timeline from Images** — Batch image analysis (up to 200 screenshots) for timeline creation
- **Timestamp Annotation Overlay** — Interactive video player with seek-to-event markers and manual annotations
- **Bulk Timeline Export** — CSV and PDF export with annotations
- **Multi-Camera Correlation** — Cross-camera timeline grouping and filtering
- **Evidence Chain Linking** — SHA-256 hashing, classification levels (Unclassified–Top Secret), retention, GDPR lawful basis tracking across 4 new database tables
- **GDPR-Compliant Facial Recognition** — LLM vision face detection with mandatory biometric consent, DPIA enforcement for EU/UK, session-only processing
- **Timeline Comparison Mode** — Side-by-side comparison with AI pattern analysis, common subjects, and divergence detection
- **Evidence Chain Analytics** — Chart.js visualisations of integrity, classification, category, and GDPR compliance
- **Automated DPIA Report Generator** — LLM-powered Data Protection Impact Assessment with structured risk matrix
- **Cross-Incident Subject Graph** — D3.js force-directed network visualisation with AI risk scoring and repeat offender detection
- **Evidence Chain PDF Export** — Court-ready PDF with SHA-256 verification stamps and chain-of-custody audit trail
- **Subject Graph Alerting** — Repeat offender detection (3+ incidents) with severity levels and escalation workflow
- **DPIA Approval Workflow** — 3-stage sequential sign-off (DPO, Legal, Management) with email notifications
- **Bulk Evidence Integrity Check** — One-click SHA-256 re-verification with tamper detection and alert banner
- **DPIA Template Library** — 5 pre-built templates (CCTV, Employee Monitoring, Biometric, Cross-Border, Social Media)
- **Alert SLA Configuration** — Configurable escalation windows per severity with 5-minute background scanner
- **Analyst SLA Notifications** — Per-alert analyst notification routing with in-app delivery
- **DPIA Custom Template Editor** — Full CRUD for custom templates with form dialog
- **Scheduled Daily Integrity Check** — Automated evidence scanning with result persistence and owner reports
- **SLA Breach Dashboard** — Real-time severity cards, trend chart, and escalation table with 30-second auto-refresh
- **DPIA Template Versioning** — Auto-save version history with actor tracking and one-click restore
- **Integrity Check Export** — CSV and PDF audit report export
- **Template Diff Viewer** — Side-by-side field-level comparison between template versions with change highlighting
- **Role-Based SLA Access Control** — Admin/manager edit vs read-only for regular users

### Added — Security Investigator Suite (Apr 8–9)

- **KQL Query Library** — 27 verified Kusto Query Language queries organised by MITRE ATT&CK tactic
- **MITRE ATT&CK Coverage Matrix** — Interactive tactic/technique heatmap with drill-down to linked detection rules
- **IoC Lookup** — Indicator analysis with 6 public APIs (AbuseIPDB, VirusTotal, URLScan, Shodan, AlienVault OTX, GreyNoise) plus optional premium VirusTotal
- **Investigation Playbooks** — 7 step-by-step playbooks (Phishing, Malware, Insider Threat, DDoS, Ransomware, Data Exfiltration, Account Compromise)
- **STIX/TAXII Feed Ingestion** — TAXII 2.1 feed management for MISP/OpenCTI IoC import
- **Threat Reports** — AI-generated executive, technical, and IoC list reports
- **Investigation Timeline** — Unified chronological view of all security events
- **Language Switcher** — 7-language support (EN, ES, FR, DE, PT, ZH, AR) with AI auto-translate and bulk translate mode

### Added — RAZOR & Feed Intelligence (Apr 7–8)

- **Detection Engine** — 25 automated detection rules for fraud, AML, compliance, and cyber threat enrichment (NVD/OTX/Hybrid Analysis/DNSDumpster)
- **3D Globe Intel** — Three.js globe with conflict layers and RAZOR feed overlay
- **OSINT Tool Expansion** — 13 new search launchers (DNSDumpster, FOFA, MXToolbox, CentralOps, Lookyloo, Hybrid Analysis, NVD, PullPush, Censys)
- **Threat Intel Feeds** — 4 new feeds (AlienVault OTX, NVD, Hybrid Analysis, DNSDumpster) with live API polling every 4 hours
- **Cyber Recon Quick-Launch** — 10-tool rapid investigation panel with search history and one-click replay
- **Regional RSS Feed Expansion** — 303 curated feeds from 20 countries via awesome-rss-feeds OPML import
- **US News Outlets Dataset** — 6,583 unique domains for OSINT domain validation
- **Feed Quality Scoring** — Composite 0–100 score per feed with A–F letter grades
- **Feed Coverage Heatmap** — Live monitor-vs-region grid on Central Command
- **OPML Export/Import** — Full OPML round-trip for feed library management
- **Feed Health Alerting** — Configurable stale feed detection with email notifications
- **Feed Discovery Wizard** — Guided feed onboarding with category suggestions
- **Feed Deduplication** — Content fingerprinting to eliminate duplicate articles

### Added — Intelligence & Investigations (Apr 4–6)

- **Background Investigations** — 5 case templates (Court, Insurance, Employment, Asset Trace, Missing Person)
- **HR Investigations** — 10 complaint types, 7-stage workflow, 5W methodology, 6 outcomes
- **Supply Chain Risk** — Supply chain risk assessment and vendor due diligence
- **Executive Protection Suite** — Subject Monitoring, PII Removal (21 data brokers), Exec Intel Dashboard
- **Digital Footprint Scanner** — Platform presence assessment across 51 platforms in 8 categories
- **Location Monitor** — Geographic risk monitoring for executive travel
- **KYC/AML Hub** — Customer due diligence profiles, risk scoring, enhanced due diligence
- **Sanctions Screening** — PEP/sanctions screening via OpenSanctions API
- **Corporate Registry** — Companies House API lookup for corporate entity verification
- **SAR Generator** — AI-assisted Suspicious Activity Report drafting
- **Entity Graph** — D3.js force-directed relationship visualisation
- **Entity Register** — Centralised entity management with risk scoring
- **Country Risk Profiling** — AI-powered country risk assessment with 6 risk dimensions
- **Training Plans** — Progressive lifecycle (Learn, Practice, Assess, Certify, Sign-off) with 4/8/12-week templates
- **Training Quizzes** — Quiz builder with auto-scoring, attempt tracking, and analytics
- **Domain Management** — Showcase UI with verification, SSL, DNS records, and setup wizard
- **Stripe Integration** — Checkout sessions, webhook handling, subscription lifecycle management
- **Multi-Currency Pricing** — 20 currencies with live exchange rates via Frankfurter API
- **Email Drip Sequences** — 4-trigger automated email sequences
- **Partner Programme** — 3-tier partner programme with application form and revenue tracking

### Added — Core Expansion (Apr 1–3)

- **Local Authentication** — bcryptjs (12 rounds), JWT cookies, brute-force protection (5 attempts/15min), password reset via email
- **Role-Based Access Control** — admin/manager/user/requester roles with `protectedProcedure` and `adminProcedure`
- **Multi-Tenancy** — `tenantId` on all 132 tables, `tenantProcedure` middleware, `rawQueryScoped` helpers, 6 tenant management tables
- **AES-256-GCM Encryption** — Field-level encryption for executive PII (email, LinkedIn, Twitter, notes)
- **Rate Limiting** — express-rate-limit: 300/min API, 20/15min auth, 10/5min public mutations
- **DDRS Reports** — 4 sub-types (Individual, Entity, Affiliations, Human Rights)
- **Risk Assessments** — Travel Risk Assessment (TRA) and Event Risk Assessment (ERA)
- **Financial Crime Reports** — AML/sanctions/KYC investigation report builder
- **Crypto Investigation Reports** — Wallet analysis and transaction tracing
- **CMS-to-Report Bridge** — Auto-populate reports from case data
- **Google Docs Export** — Export any report to Google Docs
- **Service Requests** — Intake form with SLA tracking, GDPR confirmation, and auto-case creation
- **Requester Portal** — External-facing request tracking dashboard
- **Scorecard Dashboard** — Regional KPIs with anomaly detection and trend charts
- **Project Dashboard** — Kanban and Gantt views for project management
- **Automated Reports** — Report generation with approval pipeline and email delivery
- **Weekly/Monthly Reports** — Scheduled report generation with DST-aware timing

### Added — Platform Foundation (Mar 29–31)

- **Project Bootstrap** — React 19 + Express 4 + tRPC 11 + Tailwind 4 + Drizzle ORM scaffold
- **Case Management System** — Full case lifecycle with Kanban board, SLA tracking, and priority flags
- **RAZOR Intelligence Dashboard** — 9-monitor OSINT feed aggregation with Central Command
- **Monitoring Searches** — 7-category search launcher with 50+ sources, POI dossier builder, and watchlist
- **Monitoring Escalation** — 9 category cards with live map, 3-tab detail view, and escalation workflow
- **T&D Task Dashboard** — Task board with AI-powered weekly recap generation
- **Onboarding Portal** — 13-week curriculum with readiness dashboard
- **SOP Bot** — AI-powered question answering against 85 standard operating procedures
- **Online Risk Profile** — 7-section report editor with OSINT library and 25+ search launchers
- **Investigation Report Builder** — Structured sections with AI per-section assist and PDF export
- **Reports Dashboard** — Centralised report management across 6 report types
- **Hub Dashboard** — Unified KPI dashboard with manager portal and live case stream
- **11 Public Marketing Pages** — Landing, Pricing, Compare, Partners, Case Studies, ROI Calculator, Book a Demo, White Paper, FAQ, How It Works, Demo Mode

### Infrastructure

- 85 standard operating procedures auto-seeded from markdown files on server startup
- 14 scheduled background jobs (DB keep-alive, RSS polling, SLA scanner, compliance digest, integrity check, retention archive, email drip, GDPR notification, PEP rescreen, webhook retry, calendar reminders, monitoring digest, cron scheduler)
- Global search across 10 data sources
- Notification rules engine with configurable triggers
- API key management with rate limiting
- Help Centre with 22 FAQs
- In-app platform documentation
- Soft delete with 90-day retention and nightly hard-delete purge
- Immutable activity log across all modules

---

## [Unreleased]

### Planned

- Agentic AI Orchestration — Autonomous research + section writing via tool-calling for all report types
- External API Integrations — OpenCorporates, OFAC/UN/EU sanctions, Etherscan, Blockchain.com
- Mobile App — React Native companion for field analysts
- SSO Providers — SAML 2.0 and OpenID Connect
- Shift Brief to Google Slides — Push AI-generated brief to formatted deck
