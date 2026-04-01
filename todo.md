
- [x] Add Tor Browser as 6th browser option in Search Launcher with torbrowser-launcher executable path
- [x] Add notifyOwner() call when alerts are escalated in Monitoring Escalation (immediate notification)
- [x] Add Google Docs export button to Investigation Report builder
- [x] Add Google Docs export button to DDRS Report builder
- [x] Add Google Docs export button to Online Risk Profile builder
- [x] Add Google Docs export button to Risk Assessment builder
- [x] Add Google Docs export for T&D Weekly Recap generator in TdDashboard

## Case Management System
- [x] Design and migrate database schema (cases, team_members, case_templates, case_archive, pto_requests, som_passdowns, audit_logs)
- [x] Backend: cases tRPC procedures (list, get, create, update, delete, updateStatus, archive)
- [x] Backend: team tRPC procedures (list, get, workload, capacity)
- [x] Backend: templates tRPC procedures (list, get, create, update)
- [x] Backend: archive tRPC procedures (list, analytics, filterOptions)
- [x] Backend: PTO tRPC procedures (list, create, approve, reject, calendar)
- [x] Backend: SOM tRPC procedures (dashboard, passdowns, functions, performance)
- [x] Backend: admin tRPC procedures (roles, auditLogs, productTypes, aiAssign)
- [x] Frontend: Case Dashboard page (kanban board with status columns)
- [x] Frontend: Case Detail/Edit modal
- [x] Frontend: Analyst Portal page (personal KPIs + weekly/upcoming/previous tabs)
- [x] Frontend: Team Overview page (workload distribution by region)
- [x] Frontend: Archive Analytics page (charts + filters)
- [x] Frontend: PTO Calendar page (leave management)
- [x] Frontend: SOM Dashboard page (passdowns + performance)
- [x] Frontend: Admin page (roles, audit logs, product templates)
- [x] Wire Case Management nav into DashboardLayout sidebar

## Hub Redesign
- [x] Remove 15min/cost stats from Hub landing page
- [x] Audit all dashboards and redesign Hub with accurate feature descriptions and improvement suggestions

## Scorecard Dashboard (IIC Spec)
- [x] Add getScorecardDashboard backend procedure (pivot metrics into region KPI cards with trends)
- [x] Rewrite Scorecard.tsx with region cards (Global/APAC/EMEA/MPK), 7 KPIs each, trend indicators
- [x] Add 4 week-over-week trend charts (High Priority, Avg Time, Threats, Satisfaction)
- [x] Update Log Metric form to use 7 IIC-specific KPI types

## Scorecard Follow-ups
- [x] Seed 4 weeks of realistic historical IIC scorecard data for all 4 regions
- [x] Add bulk CSV import backend procedure (scorecard.bulkImport)
- [x] Add bulk CSV import UI button and upload flow in Scorecard.tsx
- [x] Add per-analyst drill-down toggle on each region card
- [x] Add analyst-level backend procedure (scorecard.getAnalystBreakdown)

## Scorecard Follow-ups Round 2
- [x] Add target progress bars on each KPI row in region cards with colour-coded status
- [x] Add regional target defaults and allow per-metric target configuration
- [x] Add compare-weeks mode with second week selector overlaid on trend charts
- [x] Add sendScorecardSummary backend procedure (HTML email for all 4 regions)
- [x] Add "Send Summary Email" button in Scorecard header

## Scorecard Follow-ups Round 3
- [x] Add scorecard_targets table via direct SQL migration
- [x] Add scorecard.getTargets and scorecard.saveTargets backend procedures
- [x] Wire persistent targets to Scorecard.tsx (load on mount, save on apply)
- [x] Add underperforming region detection (3+ KPIs below 70% of target)
- [x] Add "Alert SOM" button on underperforming region cards using notifyOwner()
- [x] Add Scorecard history table below trend charts showing all logged weeks

## CMS Schedule (IIC 2026 Schedule)
- [ ] Parse IIC Schedule Excel and import all months into schedule_entries DB table
- [ ] Build CmsSchedule.tsx with month selector, region filter, and analyst shift grid
- [ ] Add schedule nav link under Case Management in sidebar
- [ ] Wire /cms/schedule route in App.tsx

## RAZOR Intelligence Dashboard
- [ ] Build RAZOR backend router (monitor configs, OSINT feed, escalations, watchlist, shift brief)
- [ ] Build RAZOR frontend - Central Command view (stats bar, live map, OSINT feed)
- [ ] Build RAZOR frontend - Monitors view (9 monitor data feeds)
- [ ] Build RAZOR frontend - Search Builder view
- [ ] Build RAZOR frontend - RAZOR AI view (Sentinel chat)
- [ ] Build RAZOR frontend - Escalations view
- [ ] Build RAZOR frontend - Shift Brief view
- [ ] Build RAZOR frontend - Watchlist view
- [ ] Add RAZOR nav link in DashboardLayout sidebar
- [ ] Wire /razor route in App.tsx

## Branding & RAZOR Follow-ups
- [ ] Remove "IIC" from Hub landing page text
- [ ] Remove "IIC" from Schedule page title/labels
- [ ] Sync Schedule PTO/LOA entries to CMS PTO calendar with conflict detection
- [ ] Add RAZOR Central Command auto-refresh polling (configurable interval)
- [ ] Add "Escalate to RAZOR" button on CMS case cards

## 9-Feature Batch (Apr 2026)
- [ ] Rename "IIC Schedule" sidebar label to "Schedule"
- [ ] Add RAZOR escalation badge count on Hub RAZOR Intelligence card
- [x] Add "View in RAZOR" link on escalated CMS case rows
- [x] AI Smart Assign — auto-assign cases to best analyst by region/capacity/SME
- [x] SLA Deadline Alerts — notify on-call when cases approach SLA breach
- [x] Scheduled Weekly Recap — auto-generate T&D recap every Friday 5pm via email
- [x] Recent Exports History — show last 10 Google Docs exports across all report types (Reports sidebar panel)
- [x] Export history logging — all IR/DDRS/ORP/RA/T&D exports now tracked in report_exports DB table
- [ ] Batch Report Export — select multiple reports and export as combined Google Doc (deferred: needs Python script extension)
- [ ] Scorecard Trend Charts — team aggregate view and trend lines

## Videos Page (Apr 2026)
- [x] Create Videos page with overview video + 10 individual dashboard clips
- [x] Add Videos nav link to sidebar
- [x] Register /videos route in App.tsx

## Schedule Anonymisation + Video Embed (Apr 2026)
- [x] Find all real analyst names in schedule_entries, cms_analysts, and any seed data
- [x] Replace real names with sample names in the DB (10,980 rows updated across 30 analysts)
- [x] Update any hardcoded names in frontend/config files
- [x] Embed Schedule video on the Videos page (updated URL with new recording showing sample names)

## 12 Portal Improvements (Apr 2026)

### HIGH IMPACT
- [x] Due Date field on Cases — date picker in New/Edit Case form + Case Edit dialog
- [x] Scorecard Trend Charts — team aggregate toggle (All Regions Combined line)
- [x] Batch Report Export — multi-select recent reports, open all in tabs + batch log

### MEDIUM IMPACT
- [x] Video Thumbnails — real screenshot thumbnails on Videos page cards
- [x] Case Edit Form — full edit dialog for title, template, region, analyst, due date
- [x] Smart Assign Workload Detail — workload table (open/overdue/capacity) alongside suggestion

### MEDIUM/LOW IMPACT
- [x] Empty State Designs — richer empty states with CTAs on CMS dashboard
- [x] Archive Search & Filters — date range (from/to) and priority filters on Archive page
- [x] Export History Enhancements — exact timestamps, exporter name on Recent Exports panel

### LOW IMPACT
- [x] In-App Notification Centre — bell icon in sidebar header with unread badge, mark-read, delete
- [ ] Theme Toggle — dark/light toggle in sidebar footer (deferred)
- [ ] Mobile Responsiveness — collapsible mobile layout for CMS and Scorecard pages (deferred)

## Financial Crime & Crypto Report Templates (Apr 2026)
- [ ] Add Financial Crime Investigation report template (schema, backend, frontend)
- [ ] Add automated searches for FinCrime: OpenCorporates, OFAC/UN/EU Sanctions, adverse media, PEP screening
- [ ] Add Crypto Investigation report template (schema, backend, frontend)
- [ ] Add automated searches for Crypto: Etherscan, Blockchain.com, known scam/hack databases
- [ ] Seed demo data for both new report types

## Agentic AI Orchestration (Apr 2026)
- [ ] Build agentic orchestrator for all report types (autonomous research + section writing via tool-calling)
- [ ] Add "Run Full Investigation" button to DDRS, ORP, IR, RA, FinCrime, Crypto report editors
- [ ] Add agentic AI assistant to Case Management (auto-summarise case, suggest next steps, draft comms)
- [ ] Add agentic AI to RAZOR Intelligence (auto-classify threats, suggest escalation, generate shift brief)
- [ ] Add agentic AI to Scorecard (auto-generate regional narrative, flag anomalies, suggest actions)
- [ ] Add agentic AI to Monitoring Searches (auto-suggest new search terms, classify results)
- [ ] Add agentic AI to SOP Bot (improve answer quality with multi-step reasoning)

## Presentation Completion (Apr 2026)
- [ ] Complete Travel/Event/Geopolitical Risk Assessment slide (report_ra.html)
- [ ] Retake all dashboard screenshots with populated data
- [ ] Re-record all 11 videos against published domain in fullscreen
- [ ] Deliver final presentation

## Missing Features Batch (Apr 2026)

### New Dashboards
- [ ] PTO Calendar dashboard — team leave management with regional public holidays (EMEA, APAC, AMER, LATAM)
- [ ] Hours Tracking dashboard — weekly hours logging per coordinator with approval workflow and running totals
- [ ] Workload View — per-person task distribution drill-down cards with capacity indicators

### Case Management Enhancements
- [ ] Save AI output to case notes — "Save to Case" button on AI Summariser and Comms Drafter panels
- [ ] Comm type selector — dropdown in Comms Drafter (Update/Escalation/Closure/Interview Request/Referral)
- [ ] @Mentions & notifications — tag team members in case comments to trigger email notifications

### RAZOR Intelligence Enhancements
- [ ] Shift Brief → Google Slides export — push AI-generated brief to formatted Google Slides deck

### ISO Audit Tracker Enhancements
- [ ] Findings register per audit — log individual control-level findings against specific audit cycles
- [ ] Audit calendar view — visual calendar showing scheduled/overdue audits by month
- [ ] Evidence file upload — attach documents/files to findings and corrective actions via S3

### Platform Quality
- [ ] Role-based access control on UI — gate views/actions based on admin/user role
- [ ] Empty states / onboarding — first-time user guidance on all dashboards
- [ ] Global search — search across cases, RAZOR entries, SOPs, and reports from single input
- [ ] Audit trail / activity log — record of who changed what and when across all dashboards
- [ ] Report PDF export — download drafted reports as PDF from Reports dashboard

## Mobile Responsiveness (Apr 2026)
- [ ] DashboardLayout: collapsible mobile sidebar with overlay, hamburger menu in header
- [ ] GlobalSearch: full-width modal on mobile
- [ ] Hub: stat cards 2-col on mobile, charts scroll horizontally
- [ ] CmsDashboard: table scrolls horizontally, expanded case panel full-screen on mobile
- [ ] Razor: tabs scroll horizontally, feed cards stack vertically
- [ ] MonitoringSearches: tab bar scrolls, search builder stacks vertically
- [ ] Scorecard: KPI grid 2-col on mobile, charts full-width
- [ ] SopBot: chat panel full-height on mobile, AI panel stacks below
- [ ] Reports: report list stacks, form fields full-width
- [ ] IsoAuditTracker: tabs scroll, stat cards 2-col, findings table scrolls
- [ ] ActivityLog: table scrolls horizontally on mobile
- [ ] All pages: no horizontal overflow, touch-friendly tap targets (min 44px)

## UI Cleanup & SOP Integration (Apr 2026)
- [ ] Remove "Suggested improvements" / "Next steps" sections from all AI output panels
- [ ] Add SOP document links/downloads into ISO Audit Tracker (per-standard SOP reference panel)
- [ ] Add SOP links into Corrective Actions and Findings views

## 10-Gap Build — April 2026

- [ ] Gap 1: RSS/news auto-ingestion — background job polls RSS feeds per monitor config, auto-creates RAZOR entries with AI severity classification
- [ ] Gap 1: RAZOR "Feed Sources" tab — UI showing configured RSS sources, last polled time, entry count per source
- [ ] Gap 2: Country Risk Register — schema (countryRiskRegister table), router CRUD, full page with risk ratings, trend, last updated
- [ ] Gap 3: ERA/TRA auto-population — on ERA/TRA creation pull country risk register + recent RAZOR entries for region, AI pre-drafts all 9 sections
- [ ] Gap 4: Entity/Subject graph — schema (subjectEntities table), router, Subject Register page linking ORP/cases/DDRS/watchlist/RAZOR
- [ ] Gap 5: Geographic intel map — new /intel-map page with live map: RAZOR entries (lat/lng), cases by region, monitored locations, country risk overlays
- [ ] Gap 6: Periodic review product — schema (periodicReviews table), router, full page with templates, version history, AI delta analysis
- [ ] Gap 7: Stakeholder portal — schema (stakeholderTokens table), public /portal/:token route, filtered read-only view of intel products + reports
- [ ] Gap 8: Notification rules engine — schema (notificationRules table), background evaluator, UI to create/manage/test rules
- [ ] Gap 9: Full SOP content — detailed SOPs for ERA, TRA, ORP, DDRS, IR, Financial Crime Report, Crypto Report seeded into sops table
- [ ] Gap 10: Hub live metrics — command bar showing open cases, RAZOR alerts (24h), ISO compliance %, overdue CAs, analysts on shift today
- [ ] Wire all new pages into sidebar nav, Hub TOOLS array, and globalSearch router
