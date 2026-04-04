import { useState } from "react";
import { Play, ExternalLink } from "lucide-react";

const CDN = "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo";

// ─── Video data ──────────────────────────────────────────────────────────────

const OVERVIEW_VIDEO = {
  url: `${CDN}/overview_5ccbe22f.mp4`,
  thumbnail: `${CDN}/overview_thumb_4d46f654.jpg`,
  title: "Full Portal Overview",
  description:
    "A complete walkthrough of the TriveraCore platform — navigating through all core dashboards including Case Management, RAZOR Intelligence, T&D, ISO Audit Tracker, Reports, Scorecard, and more.",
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
    url: `${CDN}/hub_c9e57f99.mp4`,
    thumbnail: `${CDN}/hub_thumb_f2b17254.jpg`,
    duration: "~25 sec",
    tag: "CORE",
    tagColor: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  },
  {
    id: "cms",
    title: "Case Management",
    description: "Full case lifecycle — create, assign, track, and close cases with kanban board, analyst workload view, AI summariser, and comms drafter.",
    url: `${CDN}/cms_b3e2725d.mp4`,
    thumbnail: `${CDN}/cms_thumb_2b8f8339.jpg`,
    duration: "~18 sec",
    tag: "CORE",
    tagColor: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  },
  {
    id: "schedule",
    title: "Team Schedule",
    description: "Monthly shift calendar with region filters, analyst assignments, PTO/LOA tracking, and public holiday support.",
    url: `${CDN}/schedule_12af611a.mp4`,
    thumbnail: `${CDN}/schedule_thumb_ab39ac1a.jpg`,
    duration: "~25 sec",
    tag: "CORE",
    tagColor: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  },
  {
    id: "razor",
    title: "RAZOR Intelligence",
    description: "Live open source intelligence feed — monitors, escalations, watchlist, shift brief, geo-intel map, and AI-powered Sentinel chat.",
    url: `${CDN}/razor_54ef3403.mp4`,
    thumbnail: `${CDN}/razor_thumb_5b369ec6.jpg`,
    duration: "~18 sec",
    tag: "AI POWERED",
    tagColor: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  },
  {
    id: "td",
    title: "T&D Task Dashboard",
    description: "Track coordinator tasks, workload distribution, QC status, hours tracking, and generate AI-powered weekly recap reports.",
    url: `${CDN}/td_a7acbf15.mp4`,
    thumbnail: `${CDN}/td_thumb_f9d96a9f.jpg`,
    duration: "~18 sec",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
  },
];

const REPORTS_VIDEOS: VideoEntry[] = [
  {
    id: "reports",
    title: "Reports Dashboard",
    description: "Build and export Investigation Reports, DDRS, Online Risk Profiles, Risk Assessments, Crypto Reports, and Financial Crime Reports to Google Docs.",
    url: `${CDN}/reports_b0f95803.mp4`,
    thumbnail: `${CDN}/reports_thumb_8eb27f3e.jpg`,
    duration: "~18 sec",
    tag: "EXPORT",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  },
  {
    id: "orp",
    title: "Online Risk Profile",
    description: "Structured report builder for online risk assessments — subject profiling, risk scoring, and Google Docs export.",
    url: `${CDN}/orp_08c6e704.mp4`,
    thumbnail: `${CDN}/orp_thumb_458df27f.jpg`,
    duration: "~18 sec",
    tag: "REPORTS",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  },
  {
    id: "financial-inv",
    title: "Financial Investigations",
    description: "Due diligence and financial intelligence reports — PEP & sanctions screening, AI-generated narratives, and PDF export.",
    url: `${CDN}/financial_inv_a900018d.mp4`,
    thumbnail: `${CDN}/financial_inv_thumb_38073a99.jpg`,
    duration: "~18 sec",
    tag: "REPORTS",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  },
  {
    id: "automated-reports",
    title: "Automated Report Builder",
    description: "Generate structured operational reports (Daily Brief, Weekly Ops, Monthly Summary) from live platform data with one click.",
    url: `${CDN}/automated_reports_917e9693.mp4`,
    thumbnail: `${CDN}/automated_reports_thumb_8ab4558c.jpg`,
    duration: "~18 sec",
    tag: "EXPORT",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  },
];

const ANALYTICS_VIDEOS: VideoEntry[] = [
  {
    id: "scorecard",
    title: "Scorecard Dashboard",
    description: "Regional KPI scorecards with trend charts, target tracking, analyst drill-down, and automated weekly summary emails.",
    url: `${CDN}/scorecard_91948318.mp4`,
    thumbnail: `${CDN}/scorecard_thumb_8efd6735.jpg`,
    duration: "~18 sec",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
  },
  {
    id: "exec-summary",
    title: "Executive Summary",
    description: "Single-page executive dashboard — live KPIs, 30-day case trends, status distribution charts, and an operational scorecard table for senior stakeholders.",
    url: `${CDN}/exec_summary_8baf09a5.mp4`,
    thumbnail: `${CDN}/exec_summary_thumb_d630c072.jpg`,
    duration: "~18 sec",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
  },
  {
    id: "hours",
    title: "Hours & Capacity",
    description: "Analyst availability vs hours logged — utilisation percentages, capacity gaps, and weekly hours tracking per team member.",
    url: `${CDN}/hours_b386b224.mp4`,
    thumbnail: `${CDN}/hours_thumb_5eac8b3f.jpg`,
    duration: "~18 sec",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
  },
];

const COMPLIANCE_VIDEOS: VideoEntry[] = [
  {
    id: "iso-audit",
    title: "ISO Audit Tracker",
    description: "Manage ISO 27001/27009 audits, record control findings with evidence file uploads, track corrective actions, and monitor DORA & GDPR compliance.",
    url: `${CDN}/iso_audit_46ba8fe0.mp4`,
    thumbnail: `${CDN}/iso_audit_thumb_bd2347d7.jpg`,
    duration: "~25 sec",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  },
  {
    id: "gdpr-compliance",
    title: "GDPR Compliance Dashboard",
    description: "Manage Records of Processing Activities (RoPA), track Data Subject Access Requests (DSARs) with 30-day countdown timers, and monitor GDPR obligations.",
    url: `${CDN}/gdpr_compliance_fbcc8927.mp4`,
    thumbnail: `${CDN}/gdpr_compliance_thumb_a72b9a3a.jpg`,
    duration: "~18 sec",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  },
  {
    id: "gdpr-breach",
    title: "GDPR Breach Register",
    description: "Report and track personal data breaches — 72-hour countdown timers, severity assessment, supervisory authority notification tracking, and breach closure.",
    url: `${CDN}/gdpr_breach_08765264.mp4`,
    thumbnail: `${CDN}/gdpr_breach_thumb_b912f727.jpg`,
    duration: "~18 sec",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  },
  {
    id: "audit-frameworks",
    title: "Audit Frameworks",
    description: "NIST CSF, ITIL 4, SOC 2, and SOX control assessments — maturity scoring, AI gap analysis, and cross-framework compliance tracking.",
    url: `${CDN}/audit_frameworks_414509e3.mp4`,
    thumbnail: `${CDN}/audit_frameworks_thumb_6bdf2278.jpg`,
    duration: "~25 sec",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  },
  {
    id: "pii-removal",
    title: "PII Removal",
    description: "AI-powered personal data exposure analysis — scan for data broker exposure, track opt-out requests, and manage GDPR erasure obligations.",
    url: `${CDN}/pii_removal_59924046.mp4`,
    thumbnail: `${CDN}/pii_removal_thumb_0db9ff9b.jpg`,
    duration: "~18 sec",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  },
];

const INTELLIGENCE_VIDEOS: VideoEntry[] = [
  {
    id: "monitoring",
    title: "Monitoring Searches",
    description: "One-click open source search launcher across 25+ sources — Google, LinkedIn, dark web, company registries, and 6 browser options.",
    url: `${CDN}/monitoring_4de57736.mp4`,
    thumbnail: `${CDN}/monitoring_thumb_a38777cd.jpg`,
    duration: "~18 sec",
    tag: "INTELLIGENCE",
    tagColor: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
  },
  {
    id: "country-risk",
    title: "Country Risk Register",
    description: "Maintain a structured country risk register with risk ratings, threat assessments, and regional risk scoring for operational decision-making.",
    url: `${CDN}/country_risk_f74f1429.mp4`,
    thumbnail: `${CDN}/country_risk_thumb_4cda9aa9.jpg`,
    duration: "~18 sec",
    tag: "INTELLIGENCE",
    tagColor: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
  },
  {
    id: "entity-register",
    title: "Entity Register",
    description: "Centralised register of monitored entities — individuals, organisations, and assets — with risk profiles and linked case references.",
    url: `${CDN}/entity_register_ce49d307.mp4`,
    thumbnail: `${CDN}/entity_register_thumb_4bf56afb.jpg`,
    duration: "~18 sec",
    tag: "INTELLIGENCE",
    tagColor: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
  },
  {
    id: "subject-monitoring",
    title: "Subject Monitoring",
    description: "Automated monitoring of subjects across open source channels — alert thresholds, monitoring categories, and escalation triggers.",
    url: `${CDN}/subject_monitoring_330de728.mp4`,
    thumbnail: `${CDN}/subject_monitoring_thumb_797d3b15.jpg`,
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
];

const PLATFORM_VIDEOS: VideoEntry[] = [
  {
    id: "sop",
    title: "SOP Knowledge Bot",
    description: "AI-powered Q&A across all SOPs, Work Instructions, and Procedures — voice input, fuzzy search, source citations, and library gap analysis.",
    url: `${CDN}/sop_7864f1dc.mp4`,
    thumbnail: `${CDN}/sop_thumb_cf5d1d7a.jpg`,
    duration: "~18 sec",
    tag: "AI POWERED",
    tagColor: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  },
  {
    id: "identity-governance",
    title: "Identity Governance",
    description: "Role management, access assignments, and periodic access reviews — least-privilege enforcement and access certification workflows.",
    url: `${CDN}/identity_governance_7650c2d0.mp4`,
    thumbnail: `${CDN}/identity_governance_thumb_2a468f2b.jpg`,
    duration: "~18 sec",
    tag: "PLATFORM",
    tagColor: "bg-slate-500/20 text-muted-foreground border-slate-500/30",
  },
  {
    id: "notification-rules",
    title: "Notification Rules",
    description: "Configurable event-driven notification engine — set rules for case escalations, overdue actions, RAZOR alerts, and more with Slack/Teams/email delivery.",
    url: `${CDN}/notification_rules_f49c5d8d.mp4`,
    thumbnail: `${CDN}/notification_rules_thumb_34490ef4.jpg`,
    duration: "~18 sec",
    tag: "PLATFORM",
    tagColor: "bg-slate-500/20 text-muted-foreground border-slate-500/30",
  },
  {
    id: "workspace-integrations",
    title: "Workspace Integrations",
    description: "Connect the platform to Slack, Microsoft Teams, and Google Chat for real-time operational alerts and service request notifications.",
    url: `${CDN}/workspace_integrations_9f8df9b6.mp4`,
    thumbnail: `${CDN}/workspace_integrations_thumb_bfaa8085.jpg`,
    duration: "~18 sec",
    tag: "PLATFORM",
    tagColor: "bg-slate-500/20 text-muted-foreground border-slate-500/30",
  },
  {
    id: "service-requests",
    title: "Service Request Portal",
    description: "Intake portal for intelligence and investigation requests — GDPR-compliant submission, manager approval workflow, and analyst assignment.",
    url: `${CDN}/service_requests_9c29d25e.mp4`,
    thumbnail: `${CDN}/service_requests_thumb_ede5fec0.jpg`,
    duration: "~18 sec",
    tag: "PLATFORM",
    tagColor: "bg-slate-500/20 text-muted-foreground border-slate-500/30",
  },
];

// ─── Section definitions ─────────────────────────────────────────────────────
const SECTIONS = [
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
    <div className="rounded-xl overflow-hidden border border-white/10 bg-[#111827] flex flex-col">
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
    <div className="min-h-screen bg-[#0a0f1e] text-foreground">
      <div className="max-w-7xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 text-xs text-foreground/40 uppercase tracking-widest mb-3">
            <span className="w-4 h-px bg-white/20" />
            TriveraCore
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
        <div className="mb-12 rounded-2xl overflow-hidden border border-white/10 bg-[#111827]">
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
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-blue-500/20 text-blue-400 border-blue-500/30">OVERVIEW</span>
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
