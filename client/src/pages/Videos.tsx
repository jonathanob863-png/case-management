import { useState } from "react";
import { Play, ExternalLink, Camera, AlertCircle } from "lucide-react";

const CDN = "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo";

// ─── Video data ──────────────────────────────────────────────────────────────
// Videos marked with needsRerecord: true are using old recordings that no longer
// reflect the current portal. Replace the `url` and `thumbnail` once re-recorded.

const OVERVIEW_VIDEO = {
  url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/overview_portal_304ca72b.mp4",
  thumbnail: `${CDN}/overview_portal_thumb_461ab62f.jpg`,
  title: "Full Portal Overview",
  description:
    "A complete walkthrough of the TriveraCore platform — navigating through all core dashboards including Case Management, RAZOR Intelligence, T&D, ISO Audit Tracker, Reports, Scorecard, and more.",
  duration: "~88 sec",
  needsRerecord: true,
};

type VideoEntry = {
  id: string;
  title: string;
  description: string;
  url?: string;
  thumbnail?: string;
  duration: string;
  tag: string;
  tagColor: string;
  needsRerecord?: boolean;
  recordingScript?: string;
};

const CORE_VIDEOS: VideoEntry[] = [
  {
    id: "hub",
    title: "Hub Dashboard",
    description: "Central command — live KPI strip (open cases, RAZOR alerts, ISO compliance %, overdue actions), quick-access tool cards, and saved metric snapshots.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/01_hub_c4f80488.mp4",
    thumbnail: `${CDN}/01_hub_thumb_ffd27fce.jpg`,
    duration: "~25 sec",
    tag: "CORE",
    tagColor: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    needsRerecord: true,
    recordingScript: "Show the Hub KPI strip → hover over each metric → scroll to tool cards → click 'Save Snapshot' → show the Snapshots panel.",
  },
  {
    id: "cms",
    title: "Case Management",
    description: "Full case lifecycle — create, assign, track, and close cases with kanban board, analyst workload view, AI summariser, and comms drafter.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/02_cms_2a703106.mp4",
    thumbnail: `${CDN}/02_cms_thumb_2b78f130.jpg`,
    duration: "~18 sec",
    tag: "CORE",
    tagColor: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    needsRerecord: true,
    recordingScript: "Open a case → show AI Summarise → click Recommend Next Action → show Draft Comms → switch to Kanban view → show Workload tab.",
  },
  {
    id: "schedule",
    title: "Team Schedule",
    description: "Monthly shift calendar with region filters, analyst assignments, PTO/LOA tracking, and public holiday support.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/03_schedule_13dccb05.mp4",
    thumbnail: `${CDN}/03_schedule_thumb_164810a4.jpg`,
    duration: "~25 sec",
    tag: "CORE",
    tagColor: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    needsRerecord: true,
    recordingScript: "Show the monthly calendar → filter by region → click a shift to expand → show PTO tab → show the analyst coverage summary.",
  },
  {
    id: "razor",
    title: "RAZOR Intelligence",
    description: "Live open source intelligence feed — monitors, escalations, watchlist, shift brief, geo-intel map, and AI-powered Sentinel chat.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/04_razor_3227696c.mp4",
    thumbnail: `${CDN}/04_razor_thumb_063ac3fe.jpg`,
    duration: "~18 sec",
    tag: "AI POWERED",
    tagColor: "bg-purple-500/20 text-purple-400 border-purple-500/30",
    needsRerecord: true,
    recordingScript: "Show the live feed → click an entry → show escalation flow → navigate to Watchlist → open Shift Brief → show Sentinel AI chat.",
  },
  {
    id: "td",
    title: "T&D Task Dashboard",
    description: "Track coordinator tasks, workload distribution, QC status, hours tracking, and generate AI-powered weekly recap reports.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/05_td_d53a2b5b.mp4",
    thumbnail: `${CDN}/05_td_thumb_f3a0521c.jpg`,
    duration: "~18 sec",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
    needsRerecord: true,
    recordingScript: "Show the task list → switch to Workload view → show QC Status tab → click 'Generate Weekly Recap' → show the AI-generated summary.",
  },
];

const REPORTS_VIDEOS: VideoEntry[] = [
  {
    id: "reports",
    title: "Reports Dashboard",
    description: "Build and export Investigation Reports, DDRS, Online Risk Profiles, Risk Assessments, Crypto Reports, and Financial Crime Reports to Google Docs.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/06_reports_ed4554b0.mp4",
    thumbnail: `${CDN}/06_reports_thumb_858137b5.jpg`,
    duration: "~18 sec",
    tag: "EXPORT",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
    needsRerecord: true,
    recordingScript: "Show the report type selector → create an IR → fill in subject details → click 'Export to Google Docs' → show the generated document.",
  },
  {
    id: "orp",
    title: "Online Risk Profile",
    description: "Structured report builder for online risk assessments — subject profiling, risk scoring, and Google Docs export.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/09_orp_b7daa458.mp4",
    thumbnail: `${CDN}/09_orp_thumb_b7d761d3.jpg`,
    duration: "~18 sec",
    tag: "REPORTS",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
    needsRerecord: true,
    recordingScript: "Create a new ORP → fill in subject details → show the risk scoring section → click Export to Google Docs.",
  },
  {
    id: "financial-inv",
    title: "Financial Investigations",
    description: "Due diligence and financial intelligence reports — PEP & sanctions screening, AI-generated narratives, and PDF export.",
    tag: "REPORTS",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
    duration: "~18 sec",
    needsRerecord: true,
    recordingScript: "Create a new report → enter subject details → click 'Run Screening' → show PEP/sanctions results → click 'Generate AI Narrative' → export PDF.",
  },
  {
    id: "automated-reports",
    title: "Automated Report Builder",
    description: "Generate structured operational reports (Daily Brief, Weekly Ops, Monthly Summary) from live platform data with one click.",
    tag: "EXPORT",
    tagColor: "bg-orange-500/20 text-orange-400 border-orange-500/30",
    duration: "~18 sec",
    needsRerecord: true,
    recordingScript: "Select 'Weekly Ops Report' → click Generate → show the auto-populated report with live data → show the export options.",
  },
];

const ANALYTICS_VIDEOS: VideoEntry[] = [
  {
    id: "scorecard",
    title: "Scorecard Dashboard",
    description: "Regional KPI scorecards with trend charts, target tracking, analyst drill-down, and automated weekly summary emails.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/07_scorecard_51b461ef.mp4",
    thumbnail: `${CDN}/07_scorecard_thumb_165ae6f2.jpg`,
    duration: "~18 sec",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
    needsRerecord: true,
    recordingScript: "Show the KPI overview → filter by region → click a metric to drill down → show the trend chart → show the weekly email preview.",
  },
  {
    id: "exec-summary",
    title: "Executive Summary",
    description: "Single-page executive dashboard — live KPIs, 30-day case trends, status distribution charts, and an operational scorecard table for senior stakeholders.",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
    duration: "~18 sec",
    needsRerecord: true,
    recordingScript: "Show the KPI grid → scroll to trend charts → show the donut chart → scroll to the operational scorecard table → click Refresh.",
  },
  {
    id: "hours",
    title: "Hours & Capacity",
    description: "Analyst availability vs hours logged — utilisation percentages, capacity gaps, and weekly hours tracking per team member.",
    tag: "ANALYTICS",
    tagColor: "bg-green-500/20 text-green-400 border-green-500/30",
    duration: "~18 sec",
    needsRerecord: true,
    recordingScript: "Show the capacity overview → click an analyst to expand their hours → show the utilisation % → demonstrate logging hours.",
  },
];

const COMPLIANCE_VIDEOS: VideoEntry[] = [
  {
    id: "iso-audit",
    title: "ISO Audit Tracker",
    description: "Manage ISO 27001/27009 audits, record control findings with evidence file uploads, track corrective actions, and monitor DORA & GDPR compliance.",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
    duration: "~25 sec",
    needsRerecord: true,
    recordingScript: "Create a new audit → add a finding → upload evidence file → create a corrective action → show the DORA tab → show the compliance score on the Hub KPI.",
  },
  {
    id: "gdpr-compliance",
    title: "GDPR Compliance Dashboard",
    description: "Manage Records of Processing Activities (RoPA), track Data Subject Access Requests (DSARs) with 30-day countdown timers, and monitor GDPR obligations.",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
    duration: "~18 sec",
    needsRerecord: true,
    recordingScript: "Show the RoPA table → create a processing record → navigate to DSARs → log a new DSAR → show the 30-day countdown timer.",
  },
  {
    id: "gdpr-breach",
    title: "GDPR Breach Register",
    description: "Report and track personal data breaches — 72-hour countdown timers, severity assessment, supervisory authority notification tracking, and breach closure.",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
    duration: "~18 sec",
    needsRerecord: true,
    recordingScript: "Click 'Report Breach' → fill in the form → show the 72-hour countdown → update the status → show the notification tracking fields.",
  },
  {
    id: "audit-frameworks",
    title: "Audit Frameworks",
    description: "NIST CSF, ITIL 4, SOC 2, and SOX control assessments — maturity scoring, AI gap analysis, and cross-framework compliance tracking.",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
    duration: "~25 sec",
    needsRerecord: true,
    recordingScript: "Show NIST CSF → assess a control → click AI Gap Analysis → navigate to SOC 2 → show the criteria scoring → navigate to SOX → show section filters.",
  },
  {
    id: "pii-removal",
    title: "PII Removal",
    description: "AI-powered personal data exposure analysis — scan for data broker exposure, track opt-out requests, and manage GDPR erasure obligations.",
    tag: "COMPLIANCE",
    tagColor: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
    duration: "~18 sec",
    needsRerecord: true,
    recordingScript: "Create a new analysis → enter subject details → click 'Run AI Analysis' → show the exposure results → navigate to Platforms tab → expand an opt-out procedure.",
  },
];

const INTELLIGENCE_VIDEOS: VideoEntry[] = [
  {
    id: "monitoring",
    title: "Monitoring Searches",
    description: "One-click open source search launcher across 25+ sources — Google, LinkedIn, dark web, company registries, and 6 browser options.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/08_monitoring_3ece01df.mp4",
    thumbnail: `${CDN}/08_monitoring_thumb_ee5f85db.jpg`,
    duration: "~18 sec",
    tag: "INTELLIGENCE",
    tagColor: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
    needsRerecord: true,
    recordingScript: "Enter a subject name → show the source grid → click a source to launch → show the browser selector → demonstrate a multi-source search.",
  },
  {
    id: "country-risk",
    title: "Country Risk Register",
    description: "Maintain a structured country risk register with risk ratings, threat assessments, and regional risk scoring for operational decision-making.",
    tag: "INTELLIGENCE",
    tagColor: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
    duration: "~18 sec",
    needsRerecord: true,
    recordingScript: "Show the country list → filter by risk rating → click a country to expand → show the risk assessment fields → demonstrate adding a new entry.",
  },
  {
    id: "entity-register",
    title: "Entity Register",
    description: "Centralised register of monitored entities — individuals, organisations, and assets — with risk profiles and linked case references.",
    tag: "INTELLIGENCE",
    tagColor: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
    duration: "~18 sec",
    needsRerecord: true,
    recordingScript: "Show the entity list → filter by type → open an entity → show the risk profile → show linked cases → demonstrate adding a new entity.",
  },
  {
    id: "subject-monitoring",
    title: "Subject Monitoring",
    description: "Automated monitoring of subjects across open source channels — alert thresholds, monitoring categories, and escalation triggers.",
    tag: "INTELLIGENCE",
    tagColor: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30",
    duration: "~18 sec",
    needsRerecord: true,
    recordingScript: "Show the monitored subjects list → open a subject → show the monitoring categories → demonstrate setting an alert threshold → show the alerts feed.",
  },
];

const PLATFORM_VIDEOS: VideoEntry[] = [
  {
    id: "sop",
    title: "SOP Knowledge Bot",
    description: "AI-powered Q&A across all SOPs, Work Instructions, and Procedures — voice input, fuzzy search, source citations, and library gap analysis.",
    url: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/10_sop_a2987465.mp4",
    thumbnail: `${CDN}/10_sop_thumb_a41cdcdb.jpg`,
    duration: "~18 sec",
    tag: "AI POWERED",
    tagColor: "bg-purple-500/20 text-purple-400 border-purple-500/30",
    needsRerecord: true,
    recordingScript: "Ask a question via text → show the AI answer with source citations → use voice input → show the SOP library → demonstrate adding a new SOP.",
  },
  {
    id: "identity-governance",
    title: "Identity Governance",
    description: "Role management, access assignments, and periodic access reviews — least-privilege enforcement and access certification workflows.",
    tag: "PLATFORM",
    tagColor: "bg-slate-500/20 text-slate-400 border-slate-500/30",
    duration: "~18 sec",
    needsRerecord: true,
    recordingScript: "Show the Roles tab → create a role → navigate to Assignments → assign a role to a user → navigate to Access Reviews → start a review → approve/revoke decisions.",
  },
  {
    id: "notification-rules",
    title: "Notification Rules",
    description: "Configurable event-driven notification engine — set rules for case escalations, overdue actions, RAZOR alerts, and more with Slack/Teams/email delivery.",
    tag: "PLATFORM",
    tagColor: "bg-slate-500/20 text-slate-400 border-slate-500/30",
    duration: "~18 sec",
    needsRerecord: true,
    recordingScript: "Show the rules list → create a new rule → select trigger event → set conditions → configure delivery channel → save and test the rule.",
  },
  {
    id: "workspace-integrations",
    title: "Workspace Integrations",
    description: "Connect the platform to Slack, Microsoft Teams, and Google Chat for real-time operational alerts and service request notifications.",
    tag: "PLATFORM",
    tagColor: "bg-slate-500/20 text-slate-400 border-slate-500/30",
    duration: "~18 sec",
    needsRerecord: true,
    recordingScript: "Show the integrations list → click 'Add Integration' → select Slack → paste the webhook URL → select event types → save and send a test message.",
  },
  {
    id: "service-requests",
    title: "Service Request Portal",
    description: "Intake portal for intelligence and investigation requests — GDPR-compliant submission, manager approval workflow, and analyst assignment.",
    tag: "PLATFORM",
    tagColor: "bg-slate-500/20 text-slate-400 border-slate-500/30",
    duration: "~18 sec",
    needsRerecord: true,
    recordingScript: "Show the requester portal → submit a new request → navigate to the manager view → approve and assign to an analyst → show the analyst receiving the request.",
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
function RecordingBadge() {
  return (
    <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[10px] font-bold">
      <Camera className="w-3 h-3" />
      NEEDS RE-RECORD
    </div>
  );
}

function PlaceholderThumbnail({ title }: { title: string }) {
  return (
    <div className="absolute inset-0 bg-gradient-to-br from-[#0f172a] to-[#1e293b] flex flex-col items-center justify-center gap-3 p-4">
      <AlertCircle className="w-8 h-8 text-amber-400/60" />
      <p className="text-white/40 text-xs text-center font-medium">{title}</p>
      <p className="text-amber-400/60 text-[10px] text-center">Recording pending</p>
    </div>
  );
}

function VideoCard({ video }: { video: VideoEntry }) {
  const [playing, setPlaying] = useState(false);
  const hasVideo = !!video.url;

  return (
    <div className="rounded-xl overflow-hidden border border-white/10 bg-[#111827] flex flex-col">
      {/* Video player */}
      <div className="relative aspect-video bg-black">
        {playing && hasVideo ? (
          <video
            className="w-full h-full object-contain"
            src={video.url}
            autoPlay
            controls
            onEnded={() => setPlaying(false)}
          />
        ) : (
          <div
            className={`w-full h-full flex items-center justify-center relative overflow-hidden ${hasVideo ? "cursor-pointer group" : "cursor-default"}`}
            onClick={() => hasVideo && setPlaying(true)}
          >
            {video.thumbnail ? (
              <img
                src={video.thumbnail}
                alt={video.title}
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            ) : (
              <PlaceholderThumbnail title={video.title} />
            )}
            {video.thumbnail && (
              <div className="absolute inset-0 bg-black/30 group-hover:bg-black/50 transition-colors" />
            )}
            {hasVideo && (
              <div className="relative z-10 flex flex-col items-center gap-3">
                <div className="w-14 h-14 rounded-full bg-white/20 border border-white/40 flex items-center justify-center group-hover:bg-white/30 group-hover:scale-110 transition-all duration-200 backdrop-blur-sm">
                  <Play className="w-6 h-6 text-white ml-1" fill="white" />
                </div>
                <span className="text-white/80 text-xs font-medium bg-black/40 px-2 py-0.5 rounded-full backdrop-blur-sm">{video.duration}</span>
              </div>
            )}
            {video.thumbnail && (
              <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/90 via-black/40 to-transparent">
                <p className="text-white font-semibold text-xs">{video.title}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-3 flex flex-col gap-2 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-white text-sm leading-snug flex-1">{video.title}</h3>
          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border shrink-0 ${video.tagColor}`}>
            {video.tag}
          </span>
        </div>
        <p className="text-white/55 text-xs leading-relaxed">{video.description}</p>
        {video.needsRerecord && (
          <div className="mt-1">
            <RecordingBadge />
            {video.recordingScript && (
              <p className="text-white/30 text-[10px] mt-1.5 leading-relaxed italic">
                Script: {video.recordingScript}
              </p>
            )}
          </div>
        )}
        {hasVideo && (
          <a
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-auto pt-1 text-xs text-white/30 hover:text-white/60 flex items-center gap-1 transition-colors w-fit"
          >
            <ExternalLink className="w-3 h-3" />
            Open in new tab
          </a>
        )}
      </div>
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────
export default function Videos() {
  const [overviewPlaying, setOverviewPlaying] = useState(false);
  const [showScripts, setShowScripts] = useState(false);

  const totalVideos = SECTIONS.reduce((sum, s) => sum + s.videos.length, 0) + 1;
  const needsRerecord = SECTIONS.reduce((sum, s) => sum + s.videos.filter(v => v.needsRerecord).length, 0)
    + (OVERVIEW_VIDEO.needsRerecord ? 1 : 0);

  return (
    <div className="min-h-screen bg-[#0a0f1e] text-white">
      <div className="max-w-7xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 text-xs text-white/40 uppercase tracking-widest mb-3">
            <span className="w-4 h-px bg-white/20" />
            TriveraCore
          </div>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h1 className="text-4xl font-bold text-white mb-3">Dashboard Videos</h1>
              <p className="text-white/50 text-base max-w-2xl">
                Short walkthroughs of every dashboard in the TriveraCore — from case management
                and intelligence monitoring to compliance, reporting, and analytics.
              </p>
            </div>
            <div className="flex flex-col gap-2 text-right shrink-0">
              <div className="text-white/40 text-sm">{totalVideos} videos total</div>
              {needsRerecord > 0 && (
                <div className="flex items-center gap-1.5 text-amber-400 text-sm">
                  <Camera className="w-4 h-4" />
                  {needsRerecord} need re-recording
                </div>
              )}
              <button
                onClick={() => setShowScripts(v => !v)}
                className="text-xs text-white/40 hover:text-white/70 underline transition-colors text-right"
              >
                {showScripts ? "Hide" : "Show"} recording scripts
              </button>
            </div>
          </div>
        </div>

        {/* Re-recording notice */}
        {needsRerecord > 0 && (
          <div className="mb-8 p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 flex items-start gap-3">
            <Camera className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-amber-300 font-semibold text-sm mb-1">Re-recording Required</p>
              <p className="text-amber-400/70 text-xs leading-relaxed">
                {needsRerecord} videos are marked for re-recording because the portal has been significantly updated since the original recordings were made.
                Cards without a video URL show a placeholder until the new recording is uploaded.
                Recording scripts are shown on each card to guide what to capture.
              </p>
            </div>
          </div>
        )}

        {/* Overview hero */}
        <div className="mb-12 rounded-2xl overflow-hidden border border-white/10 bg-[#111827]">
          <div
            className="relative aspect-video bg-black cursor-pointer group"
            onClick={() => OVERVIEW_VIDEO.url && setOverviewPlaying(v => !v)}
          >
            {overviewPlaying && OVERVIEW_VIDEO.url ? (
              <video
                className="w-full h-full object-contain"
                src={OVERVIEW_VIDEO.url}
                autoPlay
                controls
                onEnded={() => setOverviewPlaying(false)}
              />
            ) : OVERVIEW_VIDEO.thumbnail ? (
              <>
                <img
                  src={OVERVIEW_VIDEO.thumbnail}
                  alt="Full Portal Overview"
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-black/40 group-hover:bg-black/55 transition-colors" />
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
                  <div className="w-20 h-20 rounded-full bg-white/20 border-2 border-white/50 flex items-center justify-center group-hover:bg-white/30 group-hover:scale-110 transition-all duration-200 backdrop-blur-sm">
                    <Play className="w-9 h-9 text-white ml-1" fill="white" />
                  </div>
                  <div className="text-center">
                    <p className="text-white font-bold text-xl">{OVERVIEW_VIDEO.title}</p>
                    <p className="text-white/60 text-sm mt-1">{OVERVIEW_VIDEO.duration}</p>
                  </div>
                </div>
                <div className="absolute top-4 left-4 flex gap-2">
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-white/10 border border-white/20 text-white/80 backdrop-blur-sm">
                    FULL WALKTHROUGH
                  </span>
                  {OVERVIEW_VIDEO.needsRerecord && (
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-400 backdrop-blur-sm flex items-center gap-1">
                      <Camera className="w-3 h-3" /> NEEDS RE-RECORD
                    </span>
                  )}
                </div>
              </>
            ) : (
              <PlaceholderThumbnail title={OVERVIEW_VIDEO.title} />
            )}
          </div>
          <div className="p-6">
            <h2 className="text-xl font-bold text-white mb-2">{OVERVIEW_VIDEO.title}</h2>
            <p className="text-white/55 text-sm leading-relaxed">{OVERVIEW_VIDEO.description}</p>
          </div>
        </div>

        {/* Sections */}
        {SECTIONS.map(section => (
          <div key={section.label} className="mb-12">
            <div className="flex items-center gap-3 mb-5">
              <h2 className="text-lg font-bold text-white">{section.label}</h2>
              <div className="h-px flex-1 bg-white/10" />
              <span className="text-white/30 text-xs">{section.videos.length} clips</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {section.videos.map(video => (
                <VideoCard key={video.id} video={video} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
