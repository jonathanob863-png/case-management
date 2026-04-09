# TriveraCore — Feature Inventory Report

**Version:** 2.0 | **Date:** 9 April 2026 | **Classification:** Internal

---

## Executive Summary

TriveraCore is a unified intelligence operations platform comprising **157 pages**, **91 tRPC routers**, **175 routes**, **100+ database tables**, **355 automated tests**, and approximately **170,000 lines of TypeScript**. The platform is organised into **7 workspaces** with **120+ sidebar navigation items**, serving intelligence analysts, investigators, compliance officers, and operations managers.

This document provides a complete inventory of every module, grouped by workspace.

---

## Platform Statistics

| Metric | Count |
|---|---|
| Total Pages | 157 |
| tRPC Routers | 91 |
| Routes | 175 |
| Database Tables | 100+ |
| Automated Tests | 355 |
| Test Suites | 27 |
| Source Files | 451 |
| Lines of Code | ~170,000 |
| SOPs | 85 |
| UI Components | 80+ |
| Custom Hooks | 10 |
| Scheduled Jobs | 12 |
| RSS Feed Sources | 303 |
| KQL Queries | 27 |
| Investigation Playbooks | 7 |
| Supported Languages | 7 |
| Compliance Frameworks | 9 |
| Detection Rules | 25 |

---

## Workspace 1: Core Operations

The Core Operations workspace handles day-to-day case management, team coordination, and project tracking.

| Module | Route | Key Capabilities |
|---|---|---|
| Dashboard | `/hub` | KPI cards, case pipeline, recent activity, quick actions |
| Case Management | `/cases` | Full lifecycle (create, assign, investigate, close), 139 templates, 7-stage workflow |
| Team Directory | `/team` | Member profiles, role assignments, availability tracking |
| Project Management | `/projects` | Kanban boards, task assignment, milestone tracking, Gantt charts |
| Calendar | `/calendar` | Team calendar with PTO tracking, regional holidays, shift scheduling |
| Scorecard | `/scorecard` | Performance metrics, AI-generated narratives, analyst benchmarking |
| Weekly Recap | `/weekly-recap` | AI-generated weekly summary, Google Slides export, DST-aware scheduling |
| Monthly Report | `/monthly-report` | Monthly performance report with trend analysis |
| Shift Handover | `/shift-handover` | Structured shift briefing with AI-generated summaries |
| Activity Log | `/activity-log` | Platform-wide audit trail with user, action, and timestamp tracking |
| Notifications | `/notifications` | In-app notification centre with read/unread management |
| Help Centre | `/help` | Searchable knowledge base with article management |
| Platform Docs | `/platform-docs` | Comprehensive platform documentation and user guide |

---

## Workspace 2: Intelligence

The Intelligence workspace provides OSINT monitoring, threat analysis, and feed management capabilities.

| Module | Route | Key Capabilities |
|---|---|---|
| RAZOR Central Command | `/razor` | Unified intelligence dashboard with 12+ monitor tiles, feed overlay, 3D globe |
| OSINT Search Builder | `/osint-search` | Multi-engine search launcher (13 tools), query builder, search history |
| Online Risk Profile | `/online-risk` | Digital footprint assessment, platform presence analysis |
| Monitoring Searches | `/monitoring` | Automated search scheduling, alert configuration |
| Threat Intel Feeds | `/threat-intel` | 4 live feeds (AlienVault OTX, NVD, Hybrid Analysis, DNSDumpster), AI triage |
| Cyber Recon Quick-Launch | RAZOR panel | 10-tool rapid investigation panel, search history, one-click replay |
| Manage Feeds | `/manage-feeds` | Feed CRUD, OPML import/export, bulk actions, 303 pre-seeded feeds |
| Feed Quality Scoring | `/feed-quality` | Composite 0–100 quality score, letter grades A–F, top/bottom performers |
| Regional Feed Dashboard | `/regional-feeds` | Regional coverage analysis, gap detection across monitors and geographies |
| Feed Deduplication | `/feed-deduplication` | Duplicate detection, similarity scoring, merge/remove actions |
| Feed Onboarding Wizard | `/feed-onboarding` | Step-by-step wizard, URL validation, auto-detection, category assignment |
| Feed Health Alerts | `/feed-alerts` | Configurable stale feed thresholds, email notifications, acknowledge workflow |
| Feed Coverage Heatmap | RAZOR panel | Live monitor-vs-region grid, article volume intensity, row/column totals |

---

## Workspace 3: Investigations & Compliance

The Investigations workspace handles security investigations, compliance frameworks, and regulatory monitoring.

| Module | Route | Key Capabilities |
|---|---|---|
| KQL Query Library | `/kql-library` | 27 verified KQL queries, 5 domains, copy-to-clipboard, MITRE mapping |
| MITRE ATT&CK Matrix | `/mitre-matrix` | Interactive tactic/technique heatmap, coverage tracking, gap analysis |
| IoC Lookup | `/ioc-lookup` | IP/domain/URL/hash analysis, 6+ API enrichment, AI verdict, VirusTotal |
| Investigation Playbooks | `/investigation-playbooks` | 7 playbooks (incident triage, user/device/IoC, auth forensics, scope drift, honeypot) |
| STIX/TAXII Feed Manager | `/stix-feeds` | TAXII 2.1 ingestion, MISP/OpenCTI support, auto-import IoCs |
| Threat Reports | `/threat-reports` | AI-generated reports (executive, technical, IoC list), batch generation |
| Investigation Timeline | `/investigation-timeline` | Chronological event view, filtering by type/severity/date |
| Detection Engine | `/detection-engine` | 25 automated rules, fraud/AML/compliance/cyber, real-time alerting |
| HR Investigations | `/hr-investigations` | 10 complaint types, 7-stage workflow, 5W methodology |
| Compliance Hub | `/compliance` | 9 frameworks (ISO 27001, DORA, GDPR, NIST CSF, SOX, SOC 2, ITIL 4, COBIT, ISO 27009) |
| Regulatory Monitor | `/regulatory-monitor` | AI-powered regulatory change tracking, framework cross-mapping |
| Identity Governance | `/identity-governance` | Access reviews, privilege management, identity lifecycle |
| Security Log | `/security-log` | Security event logging, incident tracking |
| MCP Security | `/mcp-security` | Security configuration and policy management |

---

## Workspace 4: Operations

The Operations workspace covers financial operations, sanctions screening, and due diligence.

| Module | Route | Key Capabilities |
|---|---|---|
| Financial Crime | `/financial-crime` | Transaction monitoring, suspicious activity reporting |
| Sanctions Screening | `/sanctions` | Real-time screening against sanctions lists, batch processing |
| KYC/AML Due Diligence | `/kyc-aml` | Customer due diligence workflows, risk scoring |
| Entity Graph | `/entity-graph` | Relationship mapping, network visualisation |
| Executive Protection | `/executive-protection` | Digital footprint analysis, AI-powered risk assessment |

---

## Workspace 5: Admin & Configuration

The Admin workspace provides platform administration, tenant management, and system configuration.

| Module | Route | Key Capabilities |
|---|---|---|
| SaaS Admin | `/saas-admin` | Multi-tenant administration, tenant onboarding, usage monitoring |
| Template Manager | `/template-manager` | 139 templates, copy-on-write system, version control |
| Training System | `/training` | Training plans, quizzes, progress tracking, SOP-based curriculum |
| Notification Rules | `/notification-rules` | Event triggers, condition matching, delivery channels |
| SOP Library | `/sop-library` | 85 standard operating procedures, search, version management |
| AI Governance | `/ai-governance` | 8 adversarial test scenarios, AI red teaming |
| Workspace Sharing | `/workspace-sharing` | Cross-tenant workspace access management |
| IAM | `/iam` | Identity and access management, role-based permissions |

---

## Workspace 6: Marketing & Public Pages

The Marketing workspace handles public-facing content, partner management, and lead generation.

| Module | Route | Key Capabilities |
|---|---|---|
| Landing Page | `/` | Public marketing page with feature showcase, pricing, testimonials |
| Pricing | `/pricing` | 3-tier pricing (Starter/Professional/Enterprise), Stripe Checkout |
| Partner Programme | `/partners` | 3-tier partner programme (Referral/Silver/Gold), commission tracking |
| Demo Booking | `/demo` | Calendar-based demo scheduling, lead capture |
| Whitepaper | `/whitepaper` | Gated content download, lead generation |
| CMS | `/cms` | Content management for blog posts and articles |

---

## Cross-Cutting Capabilities

These features span all workspaces and are available platform-wide.

| Feature | Description |
|---|---|
| **Authentication** | JWT + OAuth 2.0, role-based access (admin/user), session management |
| **Multi-Tenancy** | Tenant isolation via `tenantId` column, scoped queries, workspace sharing |
| **Internationalisation** | 7 languages, AI auto-translate, bulk translate mode |
| **AI Engine** | 20+ AI-powered features via `invokeLLM` helper |
| **Notification System** | In-app + email notifications, configurable rules engine |
| **Audit Trail** | Platform-wide activity logging with user attribution |
| **File Storage** | S3-compatible storage with presigned URLs |
| **Scheduled Jobs** | 12 background jobs (RSS polling, report generation, alert scanning) |
| **Stripe Payments** | Checkout sessions, webhook handling, subscription management |
| **Google Maps** | Geocoding, directions, Places API, drawing tools |

---

## Test Coverage Summary

| Test Suite | Tests | Coverage Area |
|---|---|---|
| auth.logout.test.ts | Session management | Logout flow, cookie clearing |
| auth.verifySession.test.ts | Authentication | Session verification, JWT validation |
| caseLifecycle.test.ts | Case Management | Full case lifecycle CRUD |
| complianceFramework.test.ts | Compliance | Framework controls, assessments |
| detectionEngine.test.ts | Detection | Rule execution, alert generation |
| emailDrip.test.ts | Email | Drip sequence triggers, delivery |
| enhancements.test.ts | Platform | Cross-cutting enhancements |
| enhancementBatch2.test.ts | Security | VirusTotal, STIX, threat reports, alerts, timeline |
| feedIntelBatch4.test.ts | Feed Intel | Quality scoring, heatmap, OPML export |
| financialInvestigation.test.ts | Financial Crime | Transaction analysis, SAR generation |
| followupFeatures.test.ts | Follow-ups | Auto-translate, OPML import, threat enrichment |
| hrInvestigation.test.ts | HR | Complaint workflows, 5W methodology |
| notificationRules.test.ts | Notifications | Rule engine, condition matching |
| projectManagement.test.ts | Projects | Task CRUD, milestone tracking |
| razorMonitors.test.ts | RAZOR | Monitor management, tile customisation |
| reportGeneration.test.ts | Reports | Weekly/monthly report generation |
| saasAdmin.test.ts | Admin | Tenant management, onboarding |
| sanctionsScreening.test.ts | Sanctions | Screening workflows, batch processing |
| securityInvestigator.test.ts | Security | KQL library, MITRE matrix, IoC lookup, playbooks |
| sopExpiryDigest.test.ts | SOPs | Expiry tracking, digest generation |
| templateManager.test.ts | Templates | Copy-on-write, version control |
| tenantScoping.test.ts | Multi-Tenancy | Data isolation, scoped queries |
| trainingQuiz.test.ts | Training | Quiz CRUD, scoring, retake policies |
| trpcErrors.test.ts | Platform | Error handling compliance |
| weeklyRecap.test.ts | Reports | DST-aware recap generation |
| analystSchedule.test.ts | Scheduling | Analyst schedule management |
| auth.logout.test.ts | Auth | Logout and session clearing |

**Total: 355 tests across 27 suites — all passing.**

---

*Report generated by TriveraCore Documentation System — 9 April 2026*
