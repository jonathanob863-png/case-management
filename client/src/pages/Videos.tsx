import { useState } from "react";
import { Play, ExternalLink } from "lucide-react";

const CDN = "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo";

// ─── Video data ──────────────────────────────────────────────────────────────

const OVERVIEW_VIDEO = {
  url: `${CDN}/overview_final_410eca94.mp4`,
  thumbnail: `${CDN}/overview_thumb_4af657b2.jpg`,
  title: "Full Portal Overview",
  description:
    "A cinematic overview of the operations platform — showcasing the command center dashboard, real-time analytics, global intelligence map, case management board, and team collaboration across all core modules.",
  duration: "~30 sec",
};

type VideoEntry = {
  id: string;
  title: string;
  description: string;
  url: string;
  thumbnail: string;
  duration: string;
  tag: string;
  tagColor: string;
};

const CORE_VIDEOS: VideoEntry[] = [
  {
    id: "hub",
    title: "Hub Dashboard",
    description: "Central command — live KPI strip (open cases, RAZOR alerts, ISO compliance %, overdue actions), quick-access tool cards, and saved metric snapshots.",
    url: `${CDN}/hub_6cff1307.mp4`,
    thumbnail: `${CDN}/hub_thumb_abb1a9f8.jpg`,
    duration: "~25 sec",
    tag: "CORE",
    tagColor: "bg-blue-500/20 text-primary border-blue-500/30",
  },
  {
    id: "cms",
    title: "Case Management",
    description: "Full case lifecycle — kanban board with priority-coded cards, tabbed case detail (Overview/Investigation/Activity/Actions), evidence locker with S3-backed uploads, SLA countdown timers, and workflow auto-advance.",
    url: `${CDN}/casemgmt_final_ded994da.mp4`,
    thumbnail: `${CDN}/casemgmt_thumb_62d7ab74.jpg`,
    duration: "~30 sec",
    tag: "CORE",
    tagColor: "bg-blue-500/20 text-primary border-blue-500/30",
  },
  {
    id: "schedule",
    title: "Team Schedule",
    description: "Monthly shift calendar with region filters, analyst assignments, PTO/LOA tracking, and public holiday support.",
    url: `${CDN}/schedule_49d1451e.mp4`,
    thumbnail: `${CDN}/schedule_thumb_961b1860.jpg`,
    duration: "~25 sec",
    tag: "CORE",
    tagColor: "bg-blue-500/20 text-primary border-blue-500/30",
  },
  {
    id: "razor",
    title: "RAZOR Intelligence",
    description: "Live open source intelligence feed — monitors, escalations, watchlist, shift brief, geo-intel map, and AI-powered Sentinel chat.",
    url: `${CDN}/razor_15836b54.mp4`,
    thumbnail: `${CDN}/razor_thumb_57afaa46.jpg`,
    duration: "~18 sec",
    tag: "AI POWERED",
    tagColor: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  },
  {
    id: "case-evidence",
    title: "Case Evidence Locker",
    description: "Per-case S3-backed evidence folder — upload documents, screenshots, and witness statements with metadata (category, classification, description), download, and audit trail. Gated per tenant and case.",
    url: `${CDN}/case_evidence_overview.mp4`,
    thumbnail: `${CDN}/case_evidence_thumb.jpg`,
    duration: "~20 sec",
    tag: "NEW",
    tagColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  },
  {
    id: "agentic-investigation",
    title: "AI Full Investigation",
    description: "Agentic AI-powered investigation — one click runs a 6-step LLM chain (background research, risk assessment, evidence analysis, findings, recommendations, executive summary) with real-time progress, per-section regeneration, and PDF export.",
    url: `${CDN}/ai_investigation_final_498be31e.mp4`,
    thumbnail: `${CDN}/ai_investigation_thumb_d4f1f3bc.jpg`,
    duration: "~30 sec",
    tag: "AI POWERED",
    tagColor: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  },
  {
    id: "td",
    title: "T&D Task Dashboard",
    description: "Track coordinator tasks, workload distribution, QC status, hours tracking, and generate AI-powered weekly recap reports.",
    url: `${CDN}/td_7ee1aa7a.mp4`,
    thumbnail: `${CDN}/td_thumb_5a5ff112.jpg`,
    duration: "~18 sec",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
  },
];

const REPORTS_VIDEOS: VideoEntry[] = [
  {
    id: "reports",
    title: "Reports Dashboard",
    description: "Build and export Investigation Reports, Due Diligence, Online Risk Profiles, Risk Assessments, Crypto Reports, and Financial Crime Reports to Google Docs.",
    url: `${CDN}/reports_b7290fa8.mp4`,
    thumbnail: `${CDN}/reports_thumb_81e91e6d.jpg`,
    duration: "~18 sec",
    tag: "EXPORT",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  },
  {
    id: "orp",
    title: "Online Risk Profile",
    description: "Structured report builder for online risk assessments — subject profiling, risk scoring, and Google Docs export.",
    url: `${CDN}/orp_25a4a0f2.mp4`,
    thumbnail: `${CDN}/orp_thumb_d6f1d1b1.jpg`,
    duration: "~18 sec",
    tag: "REPORTS",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  },
  {
    id: "financial-inv",
    title: "Financial Investigations",
    description: "Due diligence and financial intelligence reports — PEP & sanctions screening, AI-generated narratives, and PDF export.",
    url: `${CDN}/financial_inv_83fb999a.mp4`,
    thumbnail: `${CDN}/financial_inv_thumb_452285ca.jpg`,
    duration: "~18 sec",
    tag: "REPORTS",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  },
  {
    id: "automated-reports",
    title: "Automated Report Builder",
    description: "Generate structured operational reports (Daily Brief, Weekly Ops, Monthly Summary) from live platform data with one click.",
    url: `${CDN}/automated_reports_7986bb0b.mp4`,
    thumbnail: `${CDN}/automated_reports_thumb_d09a4f19.jpg`,
    duration: "~18 sec",
    tag: "EXPORT",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  },
  {
    id: "due-diligence",
    title: "Due Diligence Report",
    description: "Structured due diligence report builder — subject profiling, corporate registry checks, adverse media screening, PEP/sanctions, risk scoring, and Google Docs export.",
    url: `${CDN}/due_diligence_overview.mp4`,
    thumbnail: `${CDN}/due_diligence_thumb.jpg`,
    duration: "~20 sec",
    tag: "REPORTS",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  },
];

const ANALYTICS_VIDEOS: VideoEntry[] = [
  {
    id: "scorecard",
    title: "Scorecard Dashboard",
    description: "Regional KPI scorecards with trend charts, target tracking, analyst drill-down, and automated weekly summary emails.",
    url: `${CDN}/scorecard_0868a120.mp4`,
    thumbnail: `${CDN}/scorecard_thumb_0f52ab1d.jpg`,
    duration: "~18 sec",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
  },
  {
    id: "exec-summary",
    title: "Executive Summary",
    description: "Single-page executive dashboard — live KPIs, 30-day case trends, status distribution charts, and an operational scorecard table for senior stakeholders.",
    url: `${CDN}/exec_summary_521e21d3.mp4`,
    thumbnail: `${CDN}/exec_summary_thumb_05fac5f0.jpg`,
    duration: "~18 sec",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
  },
  {
    id: "hours",
    title: "Hours & Capacity",
    description: "Analyst availability vs hours logged — utilisation percentages, capacity gaps, and weekly hours tracking per team member.",
    url: `${CDN}/hours_4ed1e784.mp4`,
    thumbnail: `${CDN}/hours_thumb_a11ed917.jpg`,
    duration: "~18 sec",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
  },
  {
    id: "operations-metrics",
    title: "Operations Metrics & Analytics",
    description: "Comprehensive operational metrics — case throughput, SLA compliance, regional distribution, analyst utilisation, WoW trend charts, and exportable performance data.",
    url: `${CDN}/operations_metrics_overview.mp4`,
    thumbnail: `${CDN}/operations_metrics_thumb.jpg`,
    duration: "~25 sec",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
  },
  {
    id: "custom-dashboard",
    title: "Custom Dashboard Builder",
    description: "Drag-and-drop dashboard builder — choose from 26 widgets across 5 categories, toggle visibility, reorder, and save personalised layouts with role-based presets.",
    url: `${CDN}/custom_dashboard_overview.mp4`,
    thumbnail: `${CDN}/custom_dashboard_thumb.jpg`,
    duration: "~20 sec",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
  },
];

const COMPLIANCE_VIDEOS: VideoEntry[] = [
  {
    id: "iso-audit",
    title: "ISO Audit Tracker",
    description: "Manage ISO 27001/27009 audits, record control findings with evidence file uploads, track corrective actions, and monitor DORA & GDPR compliance.",
    url: `${CDN}/iso_audit_247eed90.mp4`,
    thumbnail: `${CDN}/iso_audit_thumb_59e2fbab.jpg`,
    duration: "~25 sec",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  },
  {
    id: "gdpr-compliance",
    title: "GDPR Compliance Dashboard",
    description: "Manage Records of Processing Activities (RoPA), track Data Subject Access Requests (DSARs) with 30-day countdown timers, and monitor GDPR obligations.",
    url: `${CDN}/gdpr_compliance_4db24118.mp4`,
    thumbnail: `${CDN}/gdpr_compliance_thumb_e5b5e8ba.jpg`,
    duration: "~18 sec",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  },
  {
    id: "gdpr-breach",
    title: "GDPR Breach Register",
    description: "Report and track personal data breaches — 72-hour countdown timers, severity assessment, supervisory authority notification tracking, and breach closure.",
    url: `${CDN}/gdpr_breach_4c212a07.mp4`,
    thumbnail: `${CDN}/gdpr_breach_thumb_e229ca1d.jpg`,
    duration: "~18 sec",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  },
  {
    id: "audit-frameworks",
    title: "Audit Frameworks",
    description: "NIST CSF, ITIL 4, SOC 2, and SOX control assessments — maturity scoring, AI gap analysis, and cross-framework compliance tracking.",
    url: `${CDN}/audit_frameworks_41465a6e.mp4`,
    thumbnail: `${CDN}/audit_frameworks_thumb_bb824fda.jpg`,
    duration: "~25 sec",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  },
  {
    id: "pii-removal",
    title: "PII Removal",
    description: "AI-powered personal data exposure analysis — scan for data broker exposure, track opt-out requests, and manage GDPR erasure obligations.",
    url: `${CDN}/pii_removal_627ae554.mp4`,
    thumbnail: `${CDN}/pii_removal_thumb_3ab2514e.jpg`,
    duration: "~18 sec",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  },
  {
    id: "compliance-workspace",
    title: "Compliance Workspace",
    description: "Unified compliance hub — policy library, risk register, control assessments, compliance calendar, regulatory change tracker, and document vault with version history.",
    url: `${CDN}/compliance_workspace_overview.mp4`,
    thumbnail: `${CDN}/compliance_workspace_thumb.jpg`,
    duration: "~25 sec",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  },
  {
    id: "ai-governance",
    title: "AI Governance Dashboard",
    description: "AI model registry, bias monitoring, explainability reports, and compliance tracking — ensure responsible AI use across all platform AI features.",
    url: `${CDN}/ai_governance_overview.mp4`,
    thumbnail: `${CDN}/ai_governance_thumb.jpg`,
    duration: "~20 sec",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  },
];

const SECURITY_INVESTIGATOR_VIDEOS: VideoEntry[] = [
  {
    id: "kql-library",
    title: "KQL Query Library",
    description: "Searchable library of 27 pre-built KQL queries across 5 security domains \u2014 copy to clipboard, search Microsoft Sentinel, and view MITRE ATT&CK technique mappings.",
    url: `${CDN}/kql_library_05d53550.mp4`,
    thumbnail: `${CDN}/kql_library_6ad3ae50.png`,
    duration: "~6 sec",
    tag: "NEW",
    tagColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  },
  {
    id: "mitre-matrix",
    title: "MITRE ATT&CK Coverage Matrix",
    description: "Interactive tactic/technique grid with coverage tracking \u2014 identify detection gaps, map techniques to KQL queries, and track organisational coverage across the MITRE framework.",
    url: `${CDN}/mitre_matrix_2eb32a00.mp4`,
    thumbnail: `${CDN}/mitre_matrix_213408f4.png`,
    duration: "~6 sec",
    tag: "NEW",
    tagColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  },
  {
    id: "ioc-lookup",
    title: "IoC Lookup Tool",
    description: "AI-powered indicator of compromise analysis with live threat intel from 6 public APIs (abuse.ch, ip-api, Google DNS, blocklist.de, VirusTotal) \u2014 verdict, confidence, MITRE mapping, and lookup history.",
    url: `${CDN}/ioc_lookup_68cf6a82.mp4`,
    thumbnail: `${CDN}/ioc_lookup_adf5844c.png`,
    duration: "~6 sec",
    tag: "AI POWERED",
    tagColor: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  },
  {
    id: "investigation-playbooks",
    title: "Investigation Playbooks",
    description: "7 step-by-step investigation workflows with runnable KQL templates \u2014 phishing, malware, insider threat, data exfiltration, and more. Track progress and export findings.",
    url: `${CDN}/investigation_playbooks_c6ee59ff.mp4`,
    thumbnail: `${CDN}/investigation_playbooks_10bcf228.png`,
    duration: "~6 sec",
    tag: "NEW",
    tagColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  },
  {
    id: "stix-feeds",
    title: "STIX/TAXII Feed Manager",
    description: "Ingest threat intelligence from MISP and OpenCTI via STIX/TAXII protocol \u2014 manage feed connections, view indicators, and auto-correlate with IoC lookups.",
    url: `${CDN}/stix_feeds_cee295a1.mp4`,
    thumbnail: `${CDN}/stix_feeds_6b622f5e.png`,
    duration: "~6 sec",
    tag: "NEW",
    tagColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  },
  {
    id: "threat-reports",
    title: "AI Threat Reports",
    description: "AI-generated threat intelligence reports in three formats \u2014 executive summary, technical deep-dive, and IoC list. Auto-populated from platform data with one-click generation.",
    url: `${CDN}/threat_reports_17cff412.mp4`,
    thumbnail: `${CDN}/threat_reports_0f18eec1.png`,
    duration: "~6 sec",
    tag: "AI POWERED",
    tagColor: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  },
  {
    id: "feed-alerts",
    title: "Feed Health Alerting",
    description: "Configurable alerting for feed health \u2014 set thresholds for stale feeds, error rates, and quality scores. Automatic owner notifications and feed auto-disable.",
    url: `${CDN}/feed_alerts_2a6f05d8.mp4`,
    thumbnail: `${CDN}/feed_alerts_9266e4fe.png`,
    duration: "~6 sec",
    tag: "NEW",
    tagColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  },
  {
    id: "investigation-timeline",
    title: "Investigation Timeline",
    description: "Unified chronological view of all security events \u2014 IoC lookups, STIX indicators, threat reports, and feed alerts plotted on an interactive timeline with filtering and drill-down.",
    url: `${CDN}/investigation_timeline_c00013d0.mp4`,
    thumbnail: `${CDN}/investigation_timeline_8a59957f.png`,
    duration: "~6 sec",
    tag: "NEW",
    tagColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  },
  {
    id: "feed-quality",
    title: "Feed Quality Scoring",
    description: "Composite feed quality scoring (0\u2013100) with A\u2013F letter grades \u2014 frequency, freshness, and reliability metrics. Sortable table with top/bottom performers and filter by grade.",
    url: `${CDN}/feed_quality_0418797d.mp4`,
    thumbnail: `${CDN}/feed_quality_998bf8f8.png`,
    duration: "~6 sec",
    tag: "NEW",
    tagColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  },
  {
    id: "manage-feeds-opml",
    title: "OPML Import & Export",
    description: "Drag-and-drop OPML import with duplicate detection and selective import \u2014 plus standards-compliant OPML export of the entire feed library grouped by monitor category.",
    url: `${CDN}/manage_feeds_cb5f7de6.mp4`,
    thumbnail: `${CDN}/manage_feeds_e1c92bac.png`,
    duration: "~6 sec",
    tag: "NEW",
    tagColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  },
];

const INTELLIGENCE_VIDEOS: VideoEntry[] = [
  {
    id: "monitoring",
    title: "Monitoring Searches",
    description: "One-click open source search launcher across 25+ sources — Google, LinkedIn, dark web, company registries, and 6 browser options.",
    url: `${CDN}/monitoring_1854f6b6.mp4`,
    thumbnail: `${CDN}/monitoring_thumb_666d872a.jpg`,
    duration: "~18 sec",
    tag: "INTELLIGENCE",
    tagColor: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
  },
  {
    id: "country-risk",
    title: "Country Risk Register",
    description: "Maintain a structured country risk register with risk ratings, threat assessments, and regional risk scoring for operational decision-making.",
    url: `${CDN}/country_risk_3a2178e7.mp4`,
    thumbnail: `${CDN}/country_risk_thumb_6443f03d.jpg`,
    duration: "~18 sec",
    tag: "INTELLIGENCE",
    tagColor: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
  },
  {
    id: "entity-register",
    title: "Entity Register",
    description: "Centralised register of monitored entities — individuals, organisations, and assets — with risk profiles and linked case references.",
    url: `${CDN}/entity_register_b1f18753.mp4`,
    thumbnail: `${CDN}/entity_register_thumb_591fb8e7.jpg`,
    duration: "~18 sec",
    tag: "INTELLIGENCE",
    tagColor: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
  },
  {
    id: "subject-monitoring",
    title: "Subject Monitoring",
    description: "Automated monitoring of subjects across open source channels — alert thresholds, monitoring categories, and escalation triggers.",
    url: `${CDN}/subject_monitoring_e74404b1.mp4`,
    thumbnail: `${CDN}/subject_monitoring_thumb_69820836.jpg`,
    duration: "~18 sec",
    tag: "INTELLIGENCE",
    tagColor: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
  },
  {
    id: "intel-hub",
    title: "Intel Hub — Unified Intelligence Operations",
    description: "Full-screen Google Maps canvas with RAZOR incidents, monitored locations, personnel, proximity alerts, and country risk choropleth all plotted in real time. Includes MarkerClusterer clustering, proximity radius rings, heatmap density mode, bulk CSV/Excel location upload, and RAZOR deep-link navigation.",
    url: `${CDN}/intel_hub_overview.mp4`,
    thumbnail: `${CDN}/intel_hub_thumb.jpg`,
    duration: "~25 sec",
    tag: "INTELLIGENCE",
    tagColor: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
  },
  {
    id: "weekly-report",
    title: "Weekly Performance Report",
    description: "Auto-populated structured weekly report — Core Metrics with WoW variance, Regional Distribution, Hours Summary, Staffing vs Actual, Non-Core breakdown, Coming Week plan, and named case highlights. Data flows automatically from Schedule → Cases → Hours.",
    url: `${CDN}/weekly_report_overview.mp4`,
    thumbnail: `${CDN}/weekly_report_thumb.jpg`,
    duration: "~20 sec",
    tag: "INTELLIGENCE",
    tagColor: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
  },
  {
    id: "monthly-report",
    title: "Monthly Performance Report",
    description: "Auto-populated monthly performance report — Key Highlights KPIs, Regional Distribution, Time Allocation, Quality Indicators, Cross-Regional Collaboration routes, 6-week trend sparklines, Next Month Forecast, and Live Incident Support. PDF export with DSS-3 confidential header.",
    url: `${CDN}/monthly_report_overview.mp4`,
    thumbnail: `${CDN}/monthly_report_thumb.jpg`,
    duration: "~20 sec",
    tag: "INTELLIGENCE",
    tagColor: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
  },
  {
    id: "entity-graph",
    title: "Entity Graph Analysis",
    description: "Interactive entity relationship graph — visualise connections between subjects, organisations, locations, and cases with force-directed layout, filtering, and drill-down.",
    url: `${CDN}/entity_graph_overview.mp4`,
    thumbnail: `${CDN}/entity_graph_thumb.jpg`,
    duration: "~20 sec",
    tag: "INTELLIGENCE",
    tagColor: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
  },
  {
    id: "detection-engine",
    title: "Detection Engine",
    description: "Rule-based and AI-powered detection engine — define triggers across case data, RAZOR feeds, and monitoring results. Auto-escalation, alert grouping, and false-positive suppression.",
    url: `${CDN}/detection_engine_overview.mp4`,
    thumbnail: `${CDN}/detection_engine_thumb.jpg`,
    duration: "~20 sec",
    tag: "AI POWERED",
    tagColor: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  },
];

const PLATFORM_VIDEOS: VideoEntry[] = [
  {
    id: "sop",
    title: "SOP Knowledge Bot",
    description: "AI-powered Q&A across all SOPs, Work Instructions, and Procedures — voice input, fuzzy search, source citations, and library gap analysis.",
    url: `${CDN}/sop_114b8e4f.mp4`,
    thumbnail: `${CDN}/sop_thumb_8e21b53d.jpg`,
    duration: "~18 sec",
    tag: "AI POWERED",
    tagColor: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  },
  {
    id: "identity-governance",
    title: "Identity Governance",
    description: "Role management, access assignments, and periodic access reviews — least-privilege enforcement and access certification workflows.",
    url: `${CDN}/identity_governance_58a40231.mp4`,
    thumbnail: `${CDN}/identity_governance_thumb_b8794166.jpg`,
    duration: "~18 sec",
    tag: "PLATFORM",
    tagColor: "bg-muted/20 text-muted-foreground border-border/30",
  },
  {
    id: "notification-rules",
    title: "Notification Rules",
    description: "Configurable event-driven notification engine — set rules for case escalations, overdue actions, RAZOR alerts, and more with Slack/Teams/email delivery.",
    url: `${CDN}/notification_rules_d7070696.mp4`,
    thumbnail: `${CDN}/notification_rules_thumb_29a561b6.jpg`,
    duration: "~18 sec",
    tag: "PLATFORM",
    tagColor: "bg-muted/20 text-muted-foreground border-border/30",
  },
  {
    id: "workspace-integrations",
    title: "Workspace Integrations",
    description: "Connect the platform to Slack, Microsoft Teams, and Google Chat for real-time operational alerts and service request notifications.",
    url: `${CDN}/workspace_integrations_fa30b97f.mp4`,
    thumbnail: `${CDN}/workspace_integrations_thumb_2213d6da.jpg`,
    duration: "~18 sec",
    tag: "PLATFORM",
    tagColor: "bg-muted/20 text-muted-foreground border-border/30",
  },
  {
    id: "dashboard-presets",
    title: "Dashboard Presets (Admin)",
    description: "Role-based dashboard configuration — admins define default widget layouts for analyst, manager, and admin roles. Push presets to all users of a role with one click.",
    url: `${CDN}/dashboard_presets_overview.mp4`,
    thumbnail: `${CDN}/dashboard_presets_thumb.jpg`,
    duration: "~18 sec",
    tag: "NEW",
    tagColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  },
  {
    id: "domain-management",
    title: "Domain Management",
    description: "Custom domain configuration — manage auto-generated subdomains, purchase new domains, bind existing domains, and configure DNS settings for your platform instance.",
    url: `${CDN}/domain_management_overview.mp4`,
    thumbnail: `${CDN}/domain_management_thumb.jpg`,
    duration: "~18 sec",
    tag: "NEW",
    tagColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  },
  {
    id: "service-requests",
    title: "Service Request Portal",
    description: "Intake portal for intelligence and investigation requests — GDPR-compliant submission, manager approval workflow, and analyst assignment.",
    url: `${CDN}/service_requests_86b59f5a.mp4`,
    thumbnail: `${CDN}/service_requests_thumb_cb4d636e.jpg`,
    duration: "~18 sec",
    tag: "PLATFORM",
    tagColor: "bg-muted/20 text-muted-foreground border-border/30",
  },
];

// ─── Section definitions ─────────────────────────────────────────────────────
const SECTIONS = [
  { label: "Security & Threat Intel (NEW)", videos: SECURITY_INVESTIGATOR_VIDEOS },
  { label: "Core Operations", videos: CORE_VIDEOS },
  { label: "Reports & Exports", videos: REPORTS_VIDEOS },
  { label: "Analytics", videos: ANALYTICS_VIDEOS },
  { label: "Compliance & Audit", videos: COMPLIANCE_VIDEOS },
  { label: "Intelligence", videos: INTELLIGENCE_VIDEOS },
  { label: "Platform & Admin", videos: PLATFORM_VIDEOS },
];

// ─── Components ──────────────────────────────────────────────────────────────

function VideoCard({ video }: { video: VideoEntry }) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="rounded-xl overflow-hidden border border-white/10 bg-background flex flex-col">
      {/* Video player */}
      <div className="relative aspect-video bg-black">
        {playing ? (
          <video
            className="w-full h-full object-contain"
            src={video.url}
            autoPlay
            controls
            onEnded={() => setPlaying(false)}
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center relative overflow-hidden cursor-pointer group"
            onClick={() => setPlaying(true)}
          >
            <img
              src={video.thumbnail}
              alt={video.title}
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-black/30 group-hover:bg-black/50 transition-colors" />
            <div className="relative z-10 flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-full bg-white/20 border border-white/40 flex items-center justify-center group-hover:bg-white/30 group-hover:scale-110 transition-all duration-200 backdrop-blur-sm">
                <Play className="w-6 h-6 text-foreground ml-1" fill="white" />
              </div>
              <span className="text-foreground/80 text-xs font-medium bg-black/40 px-2 py-0.5 rounded-full backdrop-blur-sm">{video.duration}</span>
            </div>
            <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/90 via-black/40 to-transparent">
              <p className="text-foreground font-semibold text-xs">{video.title}</p>
            </div>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-3 flex flex-col gap-2 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-foreground text-sm leading-snug flex-1">{video.title}</h3>
          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border shrink-0 ${video.tagColor}`}>
            {video.tag}
          </span>
        </div>
        <p className="text-foreground/55 text-xs leading-relaxed">{video.description}</p>
        <a
          href={video.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto pt-1 text-xs text-foreground/30 hover:text-foreground/60 flex items-center gap-1 transition-colors w-fit"
        >
          <ExternalLink className="w-3 h-3" />
          Open in new tab
        </a>
      </div>
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────
export default function Videos() {
  const [overviewPlaying, setOverviewPlaying] = useState(false);

  const totalVideos = SECTIONS.reduce((sum, s) => sum + s.videos.length, 0) + 1;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-7xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 text-xs text-foreground/40 uppercase tracking-widest mb-3">
            <span className="w-4 h-px bg-white/20" />
            Operations Portal
          </div>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-4xl font-bold text-foreground mb-3">Dashboard Videos</h1>
              <p className="text-foreground/50 text-base max-w-2xl">
                Short screen recordings of every dashboard — click any card to play inline.
              </p>
            </div>
            <div className="flex items-center gap-3 text-sm text-foreground/40">
              <span className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10">
                {totalVideos} videos
              </span>
            </div>
          </div>
        </div>

        {/* Overview video */}
        <div className="mb-12 rounded-2xl overflow-hidden border border-white/10 bg-background">
          <div className="relative aspect-video bg-black max-h-[480px]">
            {overviewPlaying ? (
              <video
                className="w-full h-full object-contain"
                src={OVERVIEW_VIDEO.url}
                autoPlay
                controls
                onEnded={() => setOverviewPlaying(false)}
              />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center relative overflow-hidden cursor-pointer group"
                onClick={() => setOverviewPlaying(true)}
              >
                <img
                  src={OVERVIEW_VIDEO.thumbnail}
                  alt={OVERVIEW_VIDEO.title}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-black/40 group-hover:bg-black/55 transition-colors" />
                <div className="relative z-10 flex flex-col items-center gap-4">
                  <div className="w-20 h-20 rounded-full bg-white/20 border-2 border-white/40 flex items-center justify-center group-hover:bg-white/30 group-hover:scale-110 transition-all duration-200 backdrop-blur-sm">
                    <Play className="w-9 h-9 text-foreground ml-1" fill="white" />
                  </div>
                  <div className="text-center">
                    <p className="text-foreground font-bold text-xl mb-1">{OVERVIEW_VIDEO.title}</p>
                    <p className="text-foreground/60 text-sm">{OVERVIEW_VIDEO.duration}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="p-5">
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-lg font-bold text-foreground">{OVERVIEW_VIDEO.title}</h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-blue-500/20 text-primary border-blue-500/30">OVERVIEW</span>
            </div>
            <p className="text-foreground/50 text-sm">{OVERVIEW_VIDEO.description}</p>
          </div>
        </div>

        {/* Sections */}
        {SECTIONS.map((section) => (
          <div key={section.label} className="mb-12">
            <div className="flex items-center gap-3 mb-5">
              <h2 className="text-xl font-bold text-foreground">{section.label}</h2>
              <span className="text-foreground/30 text-sm">{section.videos.length} clips</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {section.videos.map((video) => (
                <VideoCard key={video.id} video={video} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
