// Hub.tsx — Operations Hub (redesigned)
import { useState } from "react";
import { motion } from "framer-motion";
import { useLocation } from "wouter";
import {
  Search, BarChart2, Star, ArrowRight,
  CheckCircle, ChevronRight, Zap, AlertTriangle
} from "lucide-react";
import { trpc } from "@/lib/trpc";

// ── Tool definitions ────────────────────────────────────────────────────────
const FEATURED = [
  {
    id: "case-management",
    path: "/cms",
    emoji: "📁",
    title: "Case Management",
    subtitle: "Full case lifecycle — assign, track, close",
    description:
      "End-to-end case tracking with status pipelines, analyst workload views, PTO calendar, SOM passdowns, archive analytics, and a full audit trail. Supports EMEA, APAC, and AMER regions.",
    features: ["Status pipeline & kanban", "Analyst workload & capacity", "PTO & leave management", "SOM passdowns", "Archive analytics", "Audit log"],
    badge: "Core Tool",
    badgeColor: "#9c5fff",
    accent: "#9c5fff",
    accentBg: "rgba(156,95,255,0.1)",
    accentBorder: "rgba(156,95,255,0.25)",
  },
  {
    id: "sop-bot",
    path: "/sop-bot",
    emoji: "🤖",
    title: "SOP Knowledge Bot",
    subtitle: "AI-powered SOP & procedure Q&A",
    description:
      "Natural language search across all SOPs, Work Instructions, and Procedures. Powered by Llama-4 with voice input, conversation history, fuzzy search, and source citations.",
    features: ["Llama-4 AI engine", "Voice input", "Conversation history", "Fuzzy search", "Source citations", "Google Docs export"],
    badge: "AI Powered",
    badgeColor: "#a8ff78",
    accent: "#a8ff78",
    accentBg: "rgba(168,255,120,0.1)",
    accentBorder: "rgba(168,255,120,0.25)",
  },
  {
    id: "monitoring-searches",
    path: "/monitoring-searches",
    emoji: "🔎",
    title: "Monitoring Searches",
    subtitle: "OSINT search launcher with 6 browsers",
    description:
      "One-click search launcher across 25+ OSINT sources — Google, Bing, LinkedIn, social platforms, and dark web. Supports Chrome, Firefox, Edge, Brave, Opera, and Tor Browser.",
    features: ["25+ OSINT sources", "6 browser options incl. Tor 🧅", "Dark web OSINT", "Batch search scripts", "Security tab", "Custom search sets"],
    badge: "Updated",
    badgeColor: "#00d4ff",
    accent: "#00d4ff",
    accentBg: "rgba(0,212,255,0.1)",
    accentBorder: "rgba(0,212,255,0.25)",
  },
];

const TOOLS = [
  {
    id: "monitoring-escalation",
    path: "/monitoring-escalation",
    emoji: "🚨",
    title: "Monitoring Escalation",
    subtitle: "Alert triage & escalation tracking",
    description: "Log, triage, and escalate monitoring alerts with severity levels, analyst assignment, and automatic on-call notifications when alerts are escalated.",
    tags: ["Alert Triage", "Live Notifications", "Severity Levels", "Escalation Alerts"],
    accent: "#ff4757",
    accentBg: "rgba(255,71,87,0.1)",
    accentBorder: "rgba(255,71,87,0.2)",
    badge: "Live Alerts",
  },
  {
    id: "reports",
    path: "/reports",
    emoji: "📝",
    title: "Report Builders",
    subtitle: "4 structured report types with AI & Docs export",
    description: "Investigation Reports, DDRS, Online Risk Profiles, and Risk Assessments — each with AI-assisted sections, draft management, and one-click Google Docs export.",
    tags: ["Investigation Report", "DDRS", "Risk Profile", "Google Docs Export"],
    accent: "#2ed573",
    accentBg: "rgba(46,213,115,0.1)",
    accentBorder: "rgba(46,213,115,0.2)",
    badge: "Docs Export Live",
  },
  {
    id: "td-dashboard",
    path: "/td-dashboard",
    emoji: "📊",
    title: "T&D Task Dashboard",
    subtitle: "Training & Development ops hub",
    description: "Task tracking, workload balancing, QC status, PTO calendar, hours logging, and AI weekly recap generator with Google Docs export.",
    tags: ["Task Tracking", "QC Status", "AI Recap", "Docs Export"],
    accent: "#1e90ff",
    accentBg: "rgba(30,144,255,0.1)",
    accentBorder: "rgba(30,144,255,0.2)",
    badge: "Recap Export Live",
  },
  {
    id: "onboarding",
    path: "/onboarding",
    emoji: "🎓",
    title: "Onboarding Portal",
    subtitle: "13-week structured training tracker",
    description: "Complete new hire onboarding with 13-week curriculum, quiz engine, competency matrix, readiness scoring, spaced-repetition review, and gamification badges.",
    tags: ["13-Week Curriculum", "Quiz Engine", "Competency Matrix", "Badges"],
    accent: "#ff6b9d",
    accentBg: "rgba(255,107,157,0.1)",
    accentBorder: "rgba(255,107,157,0.2)",
    badge: null,
  },
  {
    id: "scorecard",
    path: "/scorecard",
    emoji: "📈",
    title: "Scorecard Dashboard",
    subtitle: "Week-over-week performance metrics",
    description: "Log and visualise analyst performance metrics week over week — cards view and chart view with per-analyst breakdowns and regional filters.",
    tags: ["Weekly Metrics", "Chart View", "Per-Analyst", "Regional Filters"],
    accent: "#ffa502",
    accentBg: "rgba(255,165,2,0.1)",
    accentBorder: "rgba(255,165,2,0.2)",
    badge: null,
  },
  {
    id: "razor",
    path: "/razor",
    emoji: "🔪",
    title: "RAZOR Intelligence",
    subtitle: "Real-time threat intelligence & OSINT",
    description: "Central Command with live OSINT feed, 9 monitor data feeds, RAZOR AI chat, Search Builder, Escalations, Shift Brief generator, and Watchlist management.",
    tags: ["Central Command", "RAZOR AI", "9 Monitors", "Escalations", "Watchlist"],
    accent: "#ff4757",
    accentBg: "rgba(255,71,87,0.1)",
    accentBorder: "rgba(255,71,87,0.2)",
    badge: "Live",
  },
  {
    id: "schedule",
    path: "/cms/schedule",
    emoji: "📅",
    title: "Team Schedule",
    subtitle: "2026 analyst shift schedule",
    description: "Full year shift schedule for all analysts across APAC, EMEA, and AMER regions — month view, region filters, coverage stats, and PTO sync.",
    tags: ["Shift Grid", "Region Filter", "Coverage Stats", "PTO Sync"],
    accent: "#9c5fff",
    accentBg: "rgba(156,95,255,0.1)",
    accentBorder: "rgba(156,95,255,0.2)",
    badge: null,
  },
];

const INTEL_TOOLS = [
  {
    id: "country-risk",
    path: "/country-risk",
    emoji: "🌍",
    title: "Country Risk Register",
    subtitle: "Authoritative country threat ratings",
    description: "Maintain risk ratings for all countries of operational interest. AI-assisted drafting, feeds directly into ERA/TRA auto-population.",
    tags: ["Risk Ratings", "AI Draft", "ERA/TRA Feed", "Threat Summary"],
    accent: "#1e90ff",
    accentBg: "rgba(30,144,255,0.1)",
    accentBorder: "rgba(30,144,255,0.2)",
    badge: "New",
  },
  {
    id: "entity-register",
    path: "/entity-register",
    emoji: "🕵️",
    title: "Entity Register",
    subtitle: "Central subject & entity graph",
    description: "Single record for every person, org, location, vessel, or domain of interest. Links across Cases, RAZOR, ORP, DDRS, and Watchlist.",
    tags: ["Cross-Module Links", "Risk Levels", "Watchlist", "Aliases"],
    accent: "#9c5fff",
    accentBg: "rgba(156,95,255,0.1)",
    accentBorder: "rgba(156,95,255,0.2)",
    badge: "New",
  },
  {
    id: "geo-intel-map",
    path: "/geo-intel-map",
    emoji: "🗺️",
    title: "Geo Intelligence Map",
    subtitle: "Live geographic threat visualisation",
    description: "Interactive map overlaying RAZOR entries, open cases, monitored locations, and country risk ratings. Filter by severity, type, and date.",
    tags: ["RAZOR Overlay", "Case Pins", "Country Risk", "Live Filter"],
    accent: "#2ed573",
    accentBg: "rgba(46,213,115,0.1)",
    accentBorder: "rgba(46,213,115,0.2)",
    badge: "New",
  },
  {
    id: "periodic-reviews",
    path: "/periodic-reviews",
    emoji: "🔄",
    title: "Periodic Reviews",
    subtitle: "Recurring intelligence assessments",
    description: "Structured recurring reviews on countries, subjects, or topics. Version history, AI delta analysis showing what changed since last review.",
    tags: ["Version History", "AI Delta", "Country/Subject", "Distribution"],
    accent: "#00d4ff",
    accentBg: "rgba(0,212,255,0.1)",
    accentBorder: "rgba(0,212,255,0.2)",
    badge: "New",
  },
  {
    id: "stakeholder-portals",
    path: "/stakeholder-portals",
    emoji: "🔗",
    title: "Stakeholder Portals",
    subtitle: "Secure read-only client sharing",
    description: "Generate token-based read-only portals for external stakeholders. Control exactly what intelligence they see — RAZOR, country risk, or periodic reviews.",
    tags: ["Token Access", "Filtered View", "Expiry Control", "Access Log"],
    accent: "#ffa502",
    accentBg: "rgba(255,165,2,0.1)",
    accentBorder: "rgba(255,165,2,0.2)",
    badge: "New",
  },
  {
    id: "notification-rules",
    path: "/notification-rules",
    emoji: "🔔",
    title: "Notification Rules",
    subtitle: "Automated alert triggers",
    description: "Configure rules that fire when RAZOR entries hit severity thresholds, cases breach SLA, ISO actions go overdue, or country risk ratings change.",
    tags: ["RAZOR Triggers", "SLA Alerts", "ISO Alerts", "Rules Engine"],
    accent: "#ff6b9d",
    accentBg: "rgba(255,107,157,0.1)",
    accentBorder: "rgba(255,107,157,0.2)",
    badge: "New",
  },
];

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { duration: 0.45, delay: i * 0.07, ease: "easeOut" as const } }),
};

export default function Hub() {
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  // Live RAZOR escalation badge count
  const { data: razorStats } = trpc.razor.getDashboardStats.useQuery(undefined, { refetchInterval: 60000 });
  const openEscalationCount = razorStats?.activeEscalations ?? 0;
  // Live hub KPI metrics
  const { data: liveMetrics } = trpc.hub.getLiveMetrics.useQuery(undefined, { refetchInterval: 30000 });

  const allTools = [
    ...FEATURED.map(t => ({ ...t, isFeatured: true })),
    ...TOOLS.map(t => ({ ...t, isFeatured: false, features: [] as string[] })),
  ];

  const filtered = search.trim()
    ? allTools.filter(t =>
        t.title.toLowerCase().includes(search.toLowerCase()) ||
        t.subtitle.toLowerCase().includes(search.toLowerCase()) ||
        t.description.toLowerCase().includes(search.toLowerCase())
      )
    : null;

  return (
    <div style={{ minHeight: "100vh", background: "#0a0e14", fontFamily: "'Inter', 'Sora', sans-serif", color: "#e6edf3", position: "relative", overflowX: "hidden" }}>
      {/* Grid background */}
      <div style={{ position: "fixed", inset: 0, backgroundImage: "linear-gradient(rgba(30,144,255,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(30,144,255,0.03) 1px,transparent 1px)", backgroundSize: "60px 60px", pointerEvents: "none", zIndex: 0 }} />
      <div style={{ position: "fixed", width: 600, height: 600, borderRadius: "50%", background: "#1e90ff", filter: "blur(160px)", top: -200, left: -200, opacity: 0.06, pointerEvents: "none", zIndex: 0 }} />
      <div style={{ position: "fixed", width: 500, height: 500, borderRadius: "50%", background: "#9c5fff", filter: "blur(160px)", bottom: -150, right: -150, opacity: 0.06, pointerEvents: "none", zIndex: 0 }} />

      <div style={{ position: "relative", zIndex: 1, padding: "48px 64px 80px", maxWidth: 1400, margin: "0 auto" }}>

        {/* ── Hero ─────────────────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} style={{ marginBottom: 48 }}>
          {/* Status strip */}
          <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 24, flexWrap: "wrap" }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(46,213,115,0.1)", border: "1px solid rgba(46,213,115,0.25)", borderRadius: 20, padding: "4px 14px" }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#2ed573", boxShadow: "0 0 6px #2ed573" }} />
              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase" as const, color: "#2ed573" }}>All Systems Operational</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, color: "#8b949e", fontSize: 12 }}>
              <Zap size={12} color="#ffa502" />
              <span>10 tools active</span>
              <span style={{ color: "#30363d" }}>·</span>
              <CheckCircle size={12} color="#2ed573" />
              <span>Google Docs export on all report builders</span>
              <span style={{ color: "#30363d" }}>·</span>
              <Star size={12} color="#9c5fff" />
              <span>Case Management System live</span>
              {openEscalationCount > 0 && (
                <>
                  <span style={{ color: "#30363d" }}>·</span>
                  <AlertTriangle size={12} color="#ff4757" />
                  <span style={{ color: "#ff4757", fontWeight: 700 }}>{openEscalationCount} RAZOR escalation{openEscalationCount !== 1 ? "s" : ""} open</span>
                </>
              )}
            </div>
          </div>

          <h1 style={{ fontSize: 52, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.05, marginBottom: 14, maxWidth: 700 }}>
            <span style={{ background: "linear-gradient(90deg,#1e90ff,#9c5fff,#00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              Operations Hub
            </span>
          </h1>
          <p style={{ fontSize: 15, color: "#8b949e", lineHeight: 1.7, maxWidth: 560, marginBottom: 28 }}>
            Your team's unified platform for case management, intelligence monitoring, report building, onboarding, and operational analytics — all in one place.
          </p>

          {/* ── Live KPI command bar ─────────────────────────────────────── */}
          {liveMetrics && (
            <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 10, marginBottom: 28 }}>
              {[
                { label: "Open Cases", value: liveMetrics.openCases, color: "#1e90ff", alert: false },
                { label: "SLA Breaches", value: liveMetrics.slaCases, color: liveMetrics.slaCases > 0 ? "#ff4757" : "#2ed573", alert: liveMetrics.slaCases > 0 },
                { label: "RAZOR Alerts (24h)", value: liveMetrics.razorAlerts24h, color: liveMetrics.razorAlerts24h > 0 ? "#ffa502" : "#2ed573", alert: liveMetrics.razorAlerts24h > 0 },
                { label: "ISO Compliance", value: liveMetrics.isoCompliancePercent !== null ? `${liveMetrics.isoCompliancePercent}%` : "—", color: (liveMetrics.isoCompliancePercent ?? 100) >= 80 ? "#2ed573" : "#ff4757", alert: (liveMetrics.isoCompliancePercent ?? 100) < 80 },
                { label: "Overdue CAs", value: liveMetrics.overdueCorrectiveActions, color: liveMetrics.overdueCorrectiveActions > 0 ? "#ff4757" : "#2ed573", alert: liveMetrics.overdueCorrectiveActions > 0 },
                { label: "High-Risk Countries", value: liveMetrics.highRiskCountries, color: liveMetrics.highRiskCountries > 0 ? "#ffa502" : "#8b949e", alert: false },
              ].map(kpi => (
                <div key={kpi.label} style={{ background: "rgba(255,255,255,0.04)", border: `1px solid ${kpi.alert ? kpi.color + "55" : "rgba(255,255,255,0.08)"}`, borderRadius: 10, padding: "10px 16px", display: "flex", flexDirection: "column" as const, gap: 2, minWidth: 120 }}>
                  <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: 1.2, textTransform: "uppercase" as const, color: "#8b949e" }}>{kpi.label}</span>
                  <span style={{ fontSize: 22, fontWeight: 900, color: kpi.color, lineHeight: 1.1 }}>{kpi.value}</span>
                </div>
              ))}
            </div>
          )}

          {/* Search bar */}
          <div style={{ position: "relative", maxWidth: 440 }}>
            <Search size={15} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "#8b949e" }} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search tools..."
              style={{ width: "100%", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, padding: "10px 14px 10px 38px", color: "#e6edf3", fontSize: 13, outline: "none", fontFamily: "inherit", boxSizing: "border-box" as const }}
            />
            {search && (
              <button onClick={() => setSearch("")} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: "#8b949e", cursor: "pointer", fontSize: 16 }}>×</button>
            )}
          </div>
        </motion.div>

        {/* ── Search results ────────────────────────────────────────────────── */}
        {filtered && (
          <div style={{ marginBottom: 48 }}>
            <p style={{ fontSize: 12, color: "#8b949e", marginBottom: 16 }}>{filtered.length} result{filtered.length !== 1 ? "s" : ""} for "{search}"</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {filtered.map((tool, i) => (
                <motion.div key={tool.id} custom={i} variants={fadeUp} initial="hidden" animate="visible"
                  onClick={() => navigate(tool.path)}
                  style={{ background: "#111820", border: `1px solid ${tool.accentBorder}`, borderRadius: 14, padding: "20px 22px", cursor: "pointer" }}
                  whileHover={{ scale: 1.02, borderColor: tool.accent } as any}
                >
                  <div style={{ fontSize: 22, marginBottom: 10 }}>{tool.emoji}</div>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{tool.title}</div>
                  <div style={{ fontSize: 11, color: tool.accent, fontWeight: 600, marginBottom: 8 }}>{tool.subtitle}</div>
                  <p style={{ fontSize: 11, color: "#8b949e", lineHeight: 1.6 }}>{tool.description}</p>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* ── Featured tools ────────────────────────────────────────────────── */}
        {!filtered && (
          <>
            <div style={{ marginBottom: 40 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 20 }}>
                <Star size={13} color="#ffa502" />
                <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase" as const, color: "#8b949e" }}>Featured Tools</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {FEATURED.map((tool, i) => (
                  <motion.div key={tool.id} custom={i} variants={fadeUp} initial="hidden" animate="visible"
                    onClick={() => navigate(tool.path)}
                    style={{ background: "#111820", border: `1px solid ${tool.accentBorder}`, borderRadius: 16, padding: "26px 26px 22px", cursor: "pointer", position: "relative", overflow: "hidden" }}
                    whileHover={{ scale: 1.02, boxShadow: `0 8px 32px ${tool.accentBg}`, borderColor: tool.accent } as any}
                  >
                    <div style={{ position: "absolute", width: 180, height: 180, borderRadius: "50%", background: tool.accent, filter: "blur(70px)", top: -70, right: -50, opacity: 0.09, pointerEvents: "none" }} />
                    {tool.badge && (
                      <div style={{ position: "absolute", top: 16, right: 16, fontSize: 9, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase" as const, padding: "3px 8px", borderRadius: 4, background: `${tool.badgeColor}22`, color: tool.badgeColor, border: `1px solid ${tool.badgeColor}44` }}>
                        {tool.badge}
                      </div>
                    )}
                    <div style={{ width: 48, height: 48, borderRadius: 12, background: tool.accentBg, border: `1px solid ${tool.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, marginBottom: 14 }}>
                      {tool.emoji}
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 3, color: "#e6edf3" }}>{tool.title}</div>
                    <div style={{ fontSize: 11, color: tool.accent, fontWeight: 600, marginBottom: 12 }}>{tool.subtitle}</div>
                    <p style={{ fontSize: 12, color: "#8b949e", lineHeight: 1.65, marginBottom: 16 }}>{tool.description}</p>
                    <div style={{ display: "flex", flexDirection: "column" as const, gap: 5, marginBottom: 18 }}>
                      {tool.features.map(f => (
                        <div key={f} style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 11, color: "#c9d1d9" }}>
                          <CheckCircle size={10} color={tool.accent} />
                          {f}
                        </div>
                      ))}
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: tool.accent }}>
                      Open tool <ArrowRight size={13} />
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* ── All tools grid ─────────────────────────────────────────────── */}
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 20 }}>
                <BarChart2 size={13} color="#8b949e" />
                <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase" as const, color: "#8b949e" }}>All Tools</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[...TOOLS, ...INTEL_TOOLS].map((tool, i) => (
                  <motion.div key={tool.id} custom={i + 3} variants={fadeUp} initial="hidden" animate="visible"
                    onClick={() => navigate(tool.path)}
                    style={{ background: "#111820", border: `1px solid ${tool.accentBorder}`, borderRadius: 14, padding: "22px 22px 18px", cursor: "pointer", position: "relative", overflow: "hidden" }}
                    whileHover={{ scale: 1.02, borderColor: tool.accent } as any}
                  >
                    <div style={{ position: "absolute", width: 120, height: 120, borderRadius: "50%", background: tool.accent, filter: "blur(60px)", top: -50, right: -30, opacity: 0.07, pointerEvents: "none" }} />
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 12 }}>
                      <div style={{ width: 40, height: 40, borderRadius: 10, background: tool.accentBg, border: `1px solid ${tool.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
                        {tool.emoji}
                      </div>
                      {tool.badge && (
                        <div style={{ fontSize: 9, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase" as const, padding: "3px 8px", borderRadius: 4, background: `${tool.accent}22`, color: tool.accent, border: `1px solid ${tool.accent}44` }}>
                          {tool.badge}
                        </div>
                      )}
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 3, color: "#e6edf3" }}>{tool.title}</div>
                    <div style={{ fontSize: 11, color: tool.accent, fontWeight: 600, marginBottom: 10 }}>{tool.subtitle}</div>
                    <p style={{ fontSize: 11, color: "#8b949e", lineHeight: 1.6, marginBottom: 14 }}>{tool.description}</p>
                    <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 5, marginBottom: 14 }}>
                      {tool.tags.map(tag => (
                        <span key={tag} style={{ fontSize: 9, fontWeight: 700, padding: "2px 8px", borderRadius: 4, background: tool.accentBg, color: tool.accent, border: `1px solid ${tool.accentBorder}` }}>
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 700, color: tool.accent }}>
                      Open <ChevronRight size={12} />
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>


          </>
        )}
      </div>
    </div>
  );
}