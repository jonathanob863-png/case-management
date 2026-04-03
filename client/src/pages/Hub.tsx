// Hub.tsx — TriveraCore Dashboard (redesigned v2)
import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  Search, ArrowRight, AlertTriangle, CheckCircle2, TrendingUp,
  Briefcase, Shield, BookOpen, Activity, Layers, Inbox,
  Globe, Map, Network, Eye, MapPin, RefreshCw, FileSearch,
  BarChart2, Users, FileText, Calendar, Clock, TrendingDown,
  CheckSquare, Lock, ShieldAlert, ExternalLink, Bell, Zap,
  Video, HeartPulse, Building2, GraduationCap, HelpCircle,
  ChevronRight, AlertCircle, Download, FileDown
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

// ── Tool registry ────────────────────────────────────────────────────────────
const CORE_TOOLS = [
  { icon: Briefcase,    label: "Case Management",   path: "/cms",                desc: "End-to-end case tracking with status pipelines, analyst workload, and audit trail.", tier: "core" },
  { icon: Inbox,        label: "Service Requests",  path: "/service-requests",   desc: "Intake, triage, and approve service requests with GDPR compliance gates.", tier: "core" },
  { icon: Shield,       label: "RAZOR Intelligence",path: "/razor",              desc: "Live OSINT feed, 9 monitor data feeds, AI chat, escalations, and watchlist.", tier: "live" },
  { icon: BookOpen,     label: "SOP Bot",           path: "/sop-bot",            desc: "AI-powered natural language search across all SOPs and work instructions.", tier: "ai" },
  { icon: Activity,     label: "Activity Log",      path: "/activity-log",       desc: "Full audit trail of all platform actions across all modules.", tier: "core" },
  { icon: Layers,       label: "Case Stream",       path: "/case-stream",        desc: "Kanban-style real-time view of all cases across the team.", tier: "core" },
];

const INTEL_TOOLS = [
  { icon: Search,       label: "Monitoring Searches",  path: "/monitoring-searches",   desc: "One-click OSINT launcher across 25+ sources and 6 browsers including Tor." },
  { icon: AlertTriangle,label: "Escalations",          path: "/monitoring-escalation", desc: "Log, triage, and escalate monitoring alerts with severity levels." },
  { icon: Eye,          label: "Subject Monitoring",   path: "/subject-monitoring",    desc: "Persistent monitoring profiles for persons, entities, and topics." },
  { icon: MapPin,       label: "Location Monitor",     path: "/location-monitor",      desc: "Geo-fenced monitoring for operational locations and travel routes." },
  { icon: Globe,        label: "Country Risk",         path: "/country-risk",          desc: "Authoritative country threat ratings feeding ERA/TRA auto-population." },
  { icon: Network,      label: "Entity Register",      path: "/entity-register",       desc: "Central graph of persons, orgs, locations, vessels, and domains of interest." },
  { icon: Map,          label: "Geo Intel Map",        path: "/geo-intel-map",         desc: "Live map overlaying RAZOR entries, cases, and country risk ratings." },
  { icon: RefreshCw,    label: "Periodic Reviews",     path: "/periodic-reviews",      desc: "Structured recurring intelligence reviews with AI delta analysis." },
  { icon: FileSearch,   label: "Intel Reports",        path: "/intel-report",          desc: "AI-assisted investigation reports, DDRS, and risk assessments." },
];

const OPS_TOOLS = [
  { icon: BarChart2,    label: "T&D Dashboard",     path: "/td-dashboard",       desc: "Task tracking, QC status, and AI weekly recap generator." },
  { icon: Users,        label: "Onboarding Portal", path: "/onboarding",         desc: "13-week curriculum, quiz engine, competency matrix, and badges." },
  { icon: FileText,     label: "Reports Dashboard", path: "/reports",            desc: "Centralised report management with Google Docs export." },
  { icon: Calendar,     label: "Schedule",          path: "/cms/schedule",       desc: "Full-year shift schedule with region filters and PTO sync." },
  { icon: Clock,        label: "Hours Capacity",    path: "/hours-capacity",     desc: "Weekly capacity planning and hours-per-case tracking." },
  { icon: TrendingUp,   label: "Report Builder",    path: "/automated-reports",  desc: "AI-generated daily briefs, weekly ops summaries, and QBR packs." },
  { icon: BarChart2,    label: "Scorecard",         path: "/scorecard",          desc: "Week-over-week analyst performance metrics with chart views." },
];

const COMPLIANCE_TOOLS = [
  { icon: CheckSquare,  label: "ISO Audit Tracker",    path: "/iso-audit",        desc: "ISO 27001 audit schedule, corrective actions, and evidence tracking." },
  { icon: Lock,         label: "GDPR Compliance",      path: "/gdpr-compliance",  desc: "GDPR obligations register, DPA tracking, and lawful basis management." },
  { icon: ShieldAlert,  label: "GDPR Breach Register", path: "/gdpr-breach",      desc: "Data breach log with ICO notification timelines and impact assessment." },
  { icon: Shield,       label: "Compliance Hub",       path: "/compliance",       desc: "Multi-framework GRC: COBIT, NIST, SOC, DORA, PSR/PSD3 readiness." },
];

const PLATFORM_TOOLS = [
  { icon: ExternalLink, label: "Stakeholder Portals",  path: "/stakeholder-portals",     desc: "Token-based read-only portals for external stakeholders." },
  { icon: Bell,         label: "Notification Rules",   path: "/notification-rules",      desc: "Automated alert triggers for RAZOR, SLA, ISO, and country risk." },
  { icon: Zap,          label: "Integrations",         path: "/workspace-integrations",  desc: "Slack, Teams, and Google Chat webhook configuration." },
  { icon: Video,        label: "Videos",               path: "/videos",                  desc: "Training and reference video library." },
  { icon: GraduationCap,label: "Training Portal",      path: "/training",                desc: "Structured learning paths, quizzes, and practice assignments." },
  { icon: HelpCircle,   label: "Help Centre",          path: "/help",                    desc: "Searchable FAQ, guides, and platform documentation." },
];

// Tier colours
const TIER_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  core: { label: "Core",    color: "oklch(0.620 0.230 250)",  bg: "oklch(0.620 0.230 250 / 12%)" },
  live: { label: "Live",    color: "oklch(0.680 0.220 35)",   bg: "oklch(0.680 0.220 35 / 12%)" },
  ai:   { label: "AI",      color: "oklch(0.680 0.180 145)",  bg: "oklch(0.680 0.180 145 / 12%)" },
};

// ── Section component ────────────────────────────────────────────────────────
function ToolSection({
  title,
  tools,
  onNavigate,
}: {
  title: string;
  tools: { icon: React.ElementType; label: string; path: string; desc: string; tier?: string }[];
  onNavigate: (path: string) => void;
}) {
  return (
    <section>
      <h2 style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "oklch(0.540 0.012 250)", marginBottom: 12 }}>
        {title}
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {tools.map(tool => {
          const tier = tool.tier ? TIER_CONFIG[tool.tier] : null;
          return (
            <button
              key={tool.path}
              onClick={() => onNavigate(tool.path)}
              style={{
                background: "oklch(0.130 0.012 250)",
                border: "1px solid oklch(1 0 0 / 7%)",
                borderRadius: 8,
                padding: "14px 16px",
                textAlign: "left",
                cursor: "pointer",
                transition: "border-color 0.15s, background 0.15s",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLElement).style.borderColor = "oklch(0.620 0.230 250 / 40%)";
                (e.currentTarget as HTMLElement).style.background = "oklch(0.145 0.014 250)";
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLElement).style.borderColor = "oklch(1 0 0 / 7%)";
                (e.currentTarget as HTMLElement).style.background = "oklch(0.130 0.012 250)";
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{
                  width: 32, height: 32, borderRadius: 7,
                  background: tier ? tier.bg : "oklch(0.620 0.230 250 / 10%)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  <tool.icon style={{ width: 15, height: 15, color: tier ? tier.color : "oklch(0.620 0.230 250)" }} />
                </div>
                {tier && (
                  <span style={{
                    fontSize: 9, fontWeight: 700, letterSpacing: "0.06em",
                    textTransform: "uppercase", padding: "2px 7px", borderRadius: 4,
                    background: tier.bg, color: tier.color,
                  }}>
                    {tier.label}
                  </span>
                )}
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.920 0.004 250)", marginBottom: 3 }}>{tool.label}</div>
                <div style={{ fontSize: 11, color: "oklch(0.540 0.012 250)", lineHeight: 1.55 }}>{tool.desc}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 600, color: "oklch(0.620 0.230 250)", marginTop: "auto" }}>
                Open <ArrowRight style={{ width: 11, height: 11 }} />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ── KPI card ─────────────────────────────────────────────────────────────────
function KpiCard({
  label, value, status, trend, delta, onClick,
}: {
  label: string;
  value: string | number;
  status: "ok" | "warn" | "alert" | "neutral";
  trend?: number[]; // 7-day history for sparkline
  delta?: number | null; // week-over-week change
  onClick?: () => void;
}) {
  const statusStyles = {
    ok:      { topColor: "oklch(0.680 0.180 145)", valueColor: "oklch(0.760 0.150 145)" },
    warn:    { topColor: "oklch(0.720 0.190 65)",  valueColor: "oklch(0.800 0.160 65)" },
    alert:   { topColor: "oklch(0.580 0.240 27)",  valueColor: "oklch(0.700 0.200 27)" },
    neutral: { topColor: "oklch(0.620 0.230 250)", valueColor: "oklch(0.720 0.180 250)" },
  };
  const s = statusStyles[status];

  // Build sparkline path
  let sparklinePath = "";
  if (trend && trend.length > 1) {
    const width = 60;
    const height = 16;
    const max = Math.max(...trend, 1);
    const min = Math.min(...trend, 0);
    const range = max - min || 1;
    const points = trend.map((v, i) => {
      const x = (i / (trend.length - 1)) * width;
      const y = height - ((v - min) / range) * height;
      return `${x},${y}`;
    });
    sparklinePath = `M ${points.join(" L ")}`;
  }

  return (
    <div onClick={onClick} style={{
      background: "oklch(0.130 0.012 250)",
      border: "1px solid oklch(1 0 0 / 7%)",
      borderRadius: 8,
      padding: "16px 18px",
      position: "relative",
      overflow: "hidden",
      flex: "1 1 120px",
      minWidth: 110,
      cursor: onClick ? "pointer" : "default",
    }}>
      {/* Top accent line */}
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: s.topColor, borderRadius: "8px 8px 0 0" }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
        <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "oklch(0.540 0.012 250)" }}>
          {label}
        </div>
        {sparklinePath && (
          <svg width="60" height="16" style={{ opacity: 0.6 }}>
            <path d={sparklinePath} fill="none" stroke={s.valueColor} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <div style={{ fontSize: 26, fontWeight: 800, color: s.valueColor, lineHeight: 1, letterSpacing: "-0.02em" }}>
          {value}
        </div>
        {delta !== undefined && delta !== null && (
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 2,
            fontSize: 9, fontWeight: 700, letterSpacing: "0.04em",
            color: delta > 0 ? "oklch(0.700 0.200 27)" : delta < 0 ? "oklch(0.760 0.150 145)" : "oklch(0.540 0.012 250)",
            background: delta > 0 ? "oklch(0.700 0.200 27 / 15%)" : delta < 0 ? "oklch(0.760 0.150 145 / 15%)" : "oklch(0.540 0.012 250 / 10%)",
            borderRadius: 4, padding: "2px 5px",
          }}>
            <span style={{ fontSize: 8 }}>{delta > 0 ? "▲" : delta < 0 ? "▼" : "●"}</span>
            <span>{Math.abs(delta)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
const MANAGER_TOOLS = [
  { icon: Users,        label: "Workload View",       path: "/cms/team",           desc: "Per-analyst task distribution, capacity, and utilisation at a glance." },
  { icon: Clock,        label: "Approval Queue",      path: "/service-requests",   desc: "Review and approve pending service requests with GDPR compliance gates." },
  { icon: TrendingUp,   label: "Scorecard",           path: "/scorecard",          desc: "Week-over-week analyst performance metrics with chart views." },
  { icon: BarChart2,    label: "Report Builder",      path: "/automated-reports",  desc: "AI-generated daily briefs, weekly ops summaries, and QBR packs." },
  { icon: Calendar,     label: "Schedule",            path: "/cms/schedule",       desc: "Full-year shift schedule with region filters and PTO sync." },
  { icon: HeartPulse,   label: "System Health",       path: "/system-health",      desc: "Platform health metrics, uptime, and error monitoring." },
  { icon: Shield,       label: "Admin Console",       path: "/admin",              desc: "User management, role assignments, and platform configuration." },
  { icon: Lock,         label: "Security Log",        path: "/security-log",       desc: "SIEM event log, anomaly detection, and webhook forwarding." },
];

export default function Hub() {
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [recentExports, setRecentExports] = useState<Array<{ id: string; type: string; timestamp: string; filename: string }>>([]);
  const [showSchedulePanel, setShowSchedulePanel] = useState(false);
  const [scheduleCadence, setScheduleCadence] = useState<string>("none");
  const [scheduleFormat, setScheduleFormat] = useState<string>("csv");
  const [scheduleSaved, setScheduleSaved] = useState(false);
  const [notificationThreshold, setNotificationThreshold] = useState<number>(5);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [hasShownAlert, setHasShownAlert] = useState(false);
  const [showPrintView, setShowPrintView] = useState(false);
  const [sendingToSlack, setSendingToSlack] = useState(false);
  const [sendingToTeams, setSendingToTeams] = useState(false);
  const [trendRange, setTrendRange] = useState<7 | 30 | 90>(30);
  const { user } = useAuth();
  const isManager = user?.role === "admin" || (user as any)?.role === "manager";

  // Load prefs from DB on mount
  const { data: hubPrefs } = trpc.hub.getPrefs.useQuery(undefined, { enabled: isManager });
  const savePrefsMutation = trpc.hub.savePrefs.useMutation();
  const saveSnapshotMutation = trpc.hub.saveSnapshot.useMutation();

  useEffect(() => {
    if (hubPrefs && !prefsLoaded) {
      setScheduleCadence(hubPrefs.exportCadence ?? "none");
      setScheduleFormat(hubPrefs.exportFormat ?? "csv");
      setNotificationThreshold(hubPrefs.notificationThreshold ?? 5);
      setRecentExports(hubPrefs.recentExports ?? []);
      setPrefsLoaded(true);
    }
  }, [hubPrefs, prefsLoaded]);

  const sendToSlackMutation = trpc.workspaceIntegrations.sendNotification.useMutation();
  const { data: razorStats } = trpc.razor.getDashboardStats.useQuery(undefined, { refetchInterval: 60000 });
  const { data: liveMetrics } = trpc.hub.getLiveMetrics.useQuery(undefined, { refetchInterval: 30000 });
  const { data: managerMetrics } = trpc.hub.getManagerMetrics.useQuery(undefined, { refetchInterval: 30000, enabled: isManager });
  const { data: srStats } = trpc.serviceRequests.getStats.useQuery(undefined, { refetchInterval: 60000 });
  const { data: slaData } = trpc.serviceRequests.getSlaStatus.useQuery(undefined, { refetchInterval: 60000 });
  const { data: finInvStats } = trpc.finInvestigations.getDashboardStats.useQuery(undefined, { refetchInterval: 120000 });

  const openEscalationCount = razorStats?.activeEscalations ?? 0;
  const srPendingCount = Number(srStats?.pendingApproval ?? 0) + Number(srStats?.pendingGdpr ?? 0);
  const srBreachingCount = slaData?.breaching ?? 0;
  const srApproachingCount = slaData?.approaching ?? 0;

  // Flatten all tools for search
  const allTools = [
    ...CORE_TOOLS.map(t => ({ ...t })),
    ...INTEL_TOOLS.map(t => ({ ...t })),
    ...OPS_TOOLS.map(t => ({ ...t })),
    ...COMPLIANCE_TOOLS.map(t => ({ ...t })),
    ...PLATFORM_TOOLS.map(t => ({ ...t })),
  ];

  const filtered = search.trim()
    ? allTools.filter(t =>
        t.label.toLowerCase().includes(search.toLowerCase()) ||
        t.desc.toLowerCase().includes(search.toLowerCase())
      )
    : null;

  // Notification bell: fire toast when approval queue exceeds threshold
  const alertFiredRef = useRef(false);
  useEffect(() => {
    if (!isManager || !managerMetrics) return;
    const queueDepth = managerMetrics.approvalQueueDepth;
    if (queueDepth >= notificationThreshold && !alertFiredRef.current) {
      alertFiredRef.current = true;
      // Show a browser notification if permitted, else use a visible toast
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        new Notification("TriveraCore Manager Alert", {
          body: `Approval queue has ${queueDepth} pending request${queueDepth !== 1 ? "s" : ""} (threshold: ${notificationThreshold})`,
          icon: "/favicon.ico",
        });
      }
      setHasShownAlert(true);
      // Auto-dismiss after 8 seconds
      setTimeout(() => setHasShownAlert(false), 8000);
    } else if (queueDepth < notificationThreshold) {
      alertFiredRef.current = false;
    }
  }, [managerMetrics?.approvalQueueDepth, notificationThreshold, isManager]);

  const managerKpis = managerMetrics && isManager ? [
    { label: "Approval Queue",     value: managerMetrics.approvalQueueDepth,     status: (managerMetrics.approvalQueueDepth > 5 ? "warn" : "ok") as "ok" | "warn" | "alert" | "neutral" },
    { label: "SLA Breaches",       value: managerMetrics.slaBreaches,            status: (managerMetrics.slaBreaches > 0 ? "alert" : "ok") as "ok" | "warn" | "alert" | "neutral" },
    { label: "Team Capacity",      value: managerMetrics.teamCapacityPct !== null ? `${managerMetrics.teamCapacityPct}%` : "—", status: ((managerMetrics.teamCapacityPct ?? 0) > 80 ? "warn" : "ok") as "ok" | "warn" | "alert" | "neutral" },
  ] : [];

  const kpis = liveMetrics ? [
    { label: "SR Pending",          value: srPendingCount,             status: (srPendingCount > 5 ? "warn" : "ok") as "ok" | "warn" | "alert" | "neutral" },
    { label: "SR SLA Breaches",     value: srBreachingCount,           status: (srBreachingCount > 0 ? "alert" : "ok") as "ok" | "warn" | "alert" | "neutral" },
    { label: "Open Cases",         value: liveMetrics.openCases,          status: (liveMetrics.openCases > 10 ? "warn" : "ok") as "ok" | "warn" | "alert" | "neutral" },
    { label: "SLA Breaches",       value: liveMetrics.slaCases,           status: (liveMetrics.slaCases > 0 ? "alert" : "ok") as "ok" | "warn" | "alert" | "neutral" },
    { label: "RAZOR Alerts (24h)", value: liveMetrics.razorAlerts24h,     status: (liveMetrics.razorAlerts24h > 5 ? "warn" : "neutral") as "ok" | "warn" | "alert" | "neutral" },
    { label: "ISO Compliance",     value: liveMetrics.isoCompliancePercent !== null ? `${liveMetrics.isoCompliancePercent}%` : "—", status: ((liveMetrics.isoCompliancePercent ?? 100) >= 80 ? "ok" : "alert") as "ok" | "warn" | "alert" | "neutral" },
    { label: "Overdue CAs",        value: liveMetrics.overdueCorrectiveActions, status: (liveMetrics.overdueCorrectiveActions > 0 ? "alert" : "ok") as "ok" | "warn" | "alert" | "neutral" },
    { label: "High-Risk Countries",value: liveMetrics.highRiskCountries,  status: (liveMetrics.highRiskCountries > 3 ? "warn" : "neutral") as "ok" | "warn" | "alert" | "neutral" },
    ...(finInvStats ? [
      { label: "DD Reports",          value: (finInvStats as any).total_reports ?? 0,   status: "neutral" as const },
      { label: "PEP Matches",         value: (finInvStats as any).pep_matches ?? 0,      status: ((finInvStats as any).pep_matches > 0 ? "warn" : "ok") as "ok" | "warn" | "alert" | "neutral" },
      { label: "Sanctions Hits",      value: (finInvStats as any).sanctions_matches ?? 0,   status: ((finInvStats as any).sanctions_matches > 0 ? "alert" : "ok") as "ok" | "warn" | "alert" | "neutral" },
      { label: "MLRO Pending",        value: (finInvStats as any).pending_mlro_signoff ?? 0, status: ((finInvStats as any).pending_mlro_signoff > 0 ? "warn" : "ok") as "ok" | "warn" | "alert" | "neutral", onClick: () => navigate("/financial-investigations?mlroPending=1") },
    ] : []),
  ] : [];

  // Save a full metric snapshot to DB
  const saveMetricSnapshot = (label: string) => {
    if (!managerMetrics) return;
    saveSnapshotMutation.mutate({
      id: Date.now().toString(),
      savedAt: Date.now(),
      label,
      metrics: {
        approvalQueueDepth: managerMetrics.approvalQueueDepth,
        slaBreaches: managerMetrics.slaBreaches,
        slaApproaching: managerMetrics.slaApproaching,
        openCases: managerMetrics.openCases,
        highPriorityCases: managerMetrics.highPriorityCases,
        closedThisWeek: managerMetrics.closedThisWeek,
        activeServiceRequests: managerMetrics.activeServiceRequests,
        teamCapacityPct: managerMetrics.teamCapacityPct,
      },
    });
  };

  // Export helpers — persist to DB
  const saveExportToHistory = (type: string, filename: string) => {
    const newExport = {
      id: Date.now().toString(),
      type,
      timestamp: new Date().toISOString(),
      filename,
    };
    const updated = [newExport, ...recentExports].slice(0, 5);
    setRecentExports(updated);
    savePrefsMutation.mutate({ recentExports: updated });
  };

  const handleExportCsv = () => {
    if (!managerMetrics) return;
    setExportingCsv(true);
    try {
      const timestamp = new Date().toISOString().split('T')[0];
      const filename = `manager-metrics-${timestamp}.csv`;
      const rows = [
        ["Metric", "Value"],
        ["Approval Queue Depth", managerMetrics.approvalQueueDepth],
        ["SLA Breaches", managerMetrics.slaBreaches],
        ["SLA Approaching", managerMetrics.slaApproaching],
        ["Active Cases", managerMetrics.openCases],
        ["High Priority Cases", managerMetrics.highPriorityCases],
        ["Completed This Week", managerMetrics.closedThisWeek],
        ["Active Service Requests", managerMetrics.activeServiceRequests],
        ["Team Capacity %", managerMetrics.teamCapacityPct ?? "N/A"],
        ["", ""],
        ["Generated", new Date().toISOString()],
      ];
      const csv = rows.map(r => r.join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      saveExportToHistory("CSV", filename);
      saveMetricSnapshot(`CSV Export — ${timestamp}`);
    } finally {
      setTimeout(() => setExportingCsv(false), 1000);
    }
  };

  const handleSaveSchedule = () => {
    savePrefsMutation.mutate({ exportCadence: scheduleCadence, exportFormat: scheduleFormat });
    setScheduleSaved(true);
    setTimeout(() => setScheduleSaved(false), 2500);
  };

  const handleExportPdf = () => {
    if (!managerMetrics) return;
    setExportingPdf(true);
    try {
      const timestamp = new Date().toISOString().split('T')[0];
      const filename = `manager-metrics-${timestamp}.txt`;
      const content = `
TriveraCore Manager Portal — Live Metrics
Generated: ${new Date().toLocaleString()}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

APPROVAL QUEUE
  Pending Approvals: ${managerMetrics.approvalQueueDepth}

SLA TRACKING
  SLA Breaches: ${managerMetrics.slaBreaches}
  SLA Approaching: ${managerMetrics.slaApproaching}

CASE METRICS
  Active Cases: ${managerMetrics.openCases}
  High Priority Cases: ${managerMetrics.highPriorityCases}
  Completed This Week: ${managerMetrics.closedThisWeek}

SERVICE REQUESTS
  Active Service Requests: ${managerMetrics.activeServiceRequests}

TEAM CAPACITY
  Current Capacity: ${managerMetrics.teamCapacityPct !== null ? `${managerMetrics.teamCapacityPct}%` : "N/A"}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

This report was auto-generated from live database metrics.
For detailed analysis, visit the Manager Portal in TriveraCore Hub.
      `.trim();
      const blob = new Blob([content], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      saveExportToHistory("Report", filename);
      saveMetricSnapshot(`Report Export — ${new Date().toISOString().split('T')[0]}`);
    } finally {
      setTimeout(() => setExportingPdf(false), 1000);
    }
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "oklch(0.095 0.010 250)",
      color: "oklch(0.920 0.004 250)",
      fontFamily: "'Inter', -apple-system, sans-serif",
    }}>
      <div className="max-w-[1280px] mx-auto px-4 sm:px-8" style={{ paddingTop: 36, paddingBottom: 64 }}>

        {/* ── Header ─────────────────────────────────────────────────────────── */}
        <div style={{ marginBottom: 36 }}>
          {/* Status pill */}
          <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 20, flexWrap: "wrap" }}>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: 7,
              background: "oklch(0.680 0.180 145 / 10%)",
              border: "1px solid oklch(0.680 0.180 145 / 25%)",
              borderRadius: 20, padding: "4px 12px",
            }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: "oklch(0.680 0.180 145)", boxShadow: "0 0 6px oklch(0.680 0.180 145)" }} />
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "oklch(0.760 0.150 145)" }}>
                All Systems Operational
              </span>
            </div>
            {openEscalationCount > 0 && (
              <div style={{
                display: "inline-flex", alignItems: "center", gap: 7,
                background: "oklch(0.580 0.240 27 / 10%)",
                border: "1px solid oklch(0.580 0.240 27 / 25%)",
                borderRadius: 20, padding: "4px 12px",
              }}>
                <AlertCircle style={{ width: 11, height: 11, color: "oklch(0.700 0.200 27)" }} />
                <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "oklch(0.700 0.200 27)" }}>
                  {openEscalationCount} RAZOR Escalation{openEscalationCount !== 1 ? "s" : ""} Open
                </span>
              </div>
            )}
          </div>

          {/* Page title */}
          <h1 style={{ fontSize: 32, fontWeight: 800, letterSpacing: "-0.025em", color: "oklch(0.920 0.004 250)", marginBottom: 6, lineHeight: 1.1 }}>
            TriveraCore Dashboard
          </h1>
          <p style={{ fontSize: 14, color: "oklch(0.540 0.012 250)", lineHeight: 1.6, maxWidth: 560, marginBottom: 0 }}>
            Your team's unified platform for case management, intelligence monitoring, compliance, and operational analytics.
          </p>
        </div>

        {/* ── SLA warning banner ─────────────────────────────────────────────── */}
        {(srBreachingCount > 0 || srApproachingCount > 0) && (
          <div style={{
            background: srBreachingCount > 0 ? "oklch(0.580 0.240 27 / 10%)" : "oklch(0.720 0.190 65 / 10%)",
            border: `1px solid ${srBreachingCount > 0 ? "oklch(0.580 0.240 27 / 30%)" : "oklch(0.720 0.190 65 / 30%)"}`,
            borderRadius: 10, padding: "12px 16px", marginBottom: 16,
            display: "flex", alignItems: "center", gap: 10,
          }}>
            <AlertTriangle style={{ width: 14, height: 14, color: srBreachingCount > 0 ? "oklch(0.700 0.200 27)" : "oklch(0.800 0.160 65)", flexShrink: 0 }} />
            <span style={{ fontSize: 12, color: srBreachingCount > 0 ? "oklch(0.700 0.200 27)" : "oklch(0.800 0.160 65)", fontWeight: 600 }}>
              {srBreachingCount > 0
                ? `${srBreachingCount} service request${srBreachingCount !== 1 ? "s" : ""} have breached their SLA — immediate review required.`
                : `${srApproachingCount} service request${srApproachingCount !== 1 ? "s" : ""} approaching SLA deadline — review soon.`
              }
            </span>
            <button
              onClick={() => (window.location.href = "/service-requests")}
              style={{ marginLeft: "auto", fontSize: 11, fontWeight: 600, color: "oklch(0.620 0.230 250)", background: "none", border: "none", cursor: "pointer", whiteSpace: "nowrap" }}
            >
              View Requests →
            </button>
          </div>
        )}

        {/* ── KPI strip ──────────────────────────────────────────────────────── */}
        {kpis.length > 0 && (
          <div style={{ marginBottom: 36 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {kpis.map(kpi => (
                <KpiCard key={kpi.label} label={kpi.label} value={kpi.value} status={kpi.status} onClick={(kpi as any).onClick} />
              ))}
            </div>
            {/* Exec Summary drill-through */}
            <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 6 }}>
              <button
                onClick={() => navigate("/exec-summary")}
                style={{
                  display: "inline-flex", alignItems: "center", gap: 5,
                  fontSize: 11, fontWeight: 600, color: "oklch(0.620 0.230 250)",
                  background: "oklch(0.620 0.230 250 / 8%)",
                  border: "1px solid oklch(0.620 0.230 250 / 20%)",
                  borderRadius: 6, padding: "4px 10px", cursor: "pointer",
                }}
              >
                <TrendingUp style={{ width: 11, height: 11 }} />
                View Full Executive Summary
                <ArrowRight style={{ width: 10, height: 10 }} />
              </button>
              <span style={{ fontSize: 10, color: "oklch(0.400 0.008 250)" }}>8 KPIs · 3 charts · auto-refreshes every 60s</span>
            </div>
          </div>
        )}

        {/* ── Search ─────────────────────────────────────────────────────────── */}
        <div style={{ position: "relative", maxWidth: 400, marginBottom: 40 }}>
          <Search style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", width: 14, height: 14, color: "oklch(0.540 0.012 250)" }} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search tools..."
            style={{
              width: "100%", boxSizing: "border-box",
              background: "oklch(0.130 0.012 250)",
              border: "1px solid oklch(1 0 0 / 8%)",
              borderRadius: 8, padding: "9px 12px 9px 36px",
              color: "oklch(0.920 0.004 250)", fontSize: 13,
              outline: "none", fontFamily: "inherit",
              transition: "border-color 0.15s",
            }}
            onFocus={e => (e.target.style.borderColor = "oklch(0.620 0.230 250 / 60%)")}
            onBlur={e => (e.target.style.borderColor = "oklch(1 0 0 / 8%)")}
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: "oklch(0.540 0.012 250)", cursor: "pointer", fontSize: 16, lineHeight: 1 }}
            >×</button>
          )}
        </div>

        {/* ── Search results ──────────────────────────────────────────────────── */}
        {filtered && (
          <div>
            <p style={{ fontSize: 12, color: "oklch(0.540 0.012 250)", marginBottom: 16 }}>
              {filtered.length} result{filtered.length !== 1 ? "s" : ""} for &ldquo;{search}&rdquo;
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {filtered.map(tool => (
                <button
                  key={tool.path}
                  onClick={() => navigate(tool.path)}
                  style={{
                    background: "oklch(0.130 0.012 250)",
                    border: "1px solid oklch(1 0 0 / 7%)",
                    borderRadius: 8, padding: "14px 16px",
                    textAlign: "left", cursor: "pointer",
                    transition: "border-color 0.15s",
                    display: "flex", flexDirection: "column", gap: 6,
                  }}
                  onMouseEnter={e => ((e.currentTarget as HTMLElement).style.borderColor = "oklch(0.620 0.230 250 / 40%)")}
                  onMouseLeave={e => ((e.currentTarget as HTMLElement).style.borderColor = "oklch(1 0 0 / 7%)")}
                >
                  <div style={{ width: 30, height: 30, borderRadius: 6, background: "oklch(0.620 0.230 250 / 10%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <tool.icon style={{ width: 14, height: 14, color: "oklch(0.620 0.230 250)" }} />
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.920 0.004 250)" }}>{tool.label}</div>
                  <div style={{ fontSize: 11, color: "oklch(0.540 0.012 250)", lineHeight: 1.5 }}>{tool.desc}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── Tool sections ───────────────────────────────────────────────────── */}
        {!filtered && (
          <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>

            {/* ── Manager Portal section (role-gated) ─────────────────────────── */}
            {isManager && (
              <section>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                  <div style={{ height: 1, flex: 1, background: "oklch(0.620 0.230 250 / 20%)" }} />
                  <div style={{
                    display: "inline-flex", alignItems: "center", gap: 7,
                    background: "oklch(0.620 0.230 250 / 10%)",
                    border: "1px solid oklch(0.620 0.230 250 / 25%)",
                    borderRadius: 20, padding: "4px 14px",
                  }}>
                    <Building2 style={{ width: 11, height: 11, color: "oklch(0.720 0.180 250)" }} />
                    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "oklch(0.720 0.180 250)" }}>
                      Manager Portal
                    </span>
                  </div>
                  {/* Threshold configuration input */}
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 20, padding: "3px 10px 3px 8px" }}>
                    <Bell style={{ width: 10, height: 10, color: "oklch(0.800 0.160 65)" }} />
                    <span style={{ fontSize: 9, color: "oklch(0.540 0.012 250)", letterSpacing: "0.04em" }}>Alert when queue &gt;</span>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={notificationThreshold}
                      onChange={e => {
                        const v = Math.max(1, Math.min(50, Number(e.target.value)));
                        setNotificationThreshold(v);
                        savePrefsMutation.mutate({ notificationThreshold: v });
                      }}
                      style={{
                        width: 36, fontSize: 10, fontWeight: 700,
                        background: "oklch(0.160 0.010 250)",
                        border: "1px solid oklch(1 0 0 / 15%)",
                        borderRadius: 4, padding: "2px 4px",
                        color: "oklch(0.800 0.160 65)", textAlign: "center",
                        outline: "none",
                      }}
                    />
                  </div>
                  <div style={{ height: 1, flex: 1, background: "oklch(0.620 0.230 250 / 20%)" }} />
                </div>

                {/* Notification bell alert toast */}
                {hasShownAlert && managerMetrics && (
                  <div style={{
                    display: "flex", alignItems: "center", gap: 10,
                    background: "oklch(0.720 0.190 65 / 12%)",
                    border: "1px solid oklch(0.720 0.190 65 / 35%)",
                    borderRadius: 8, padding: "10px 14px", marginBottom: 12,
                  }}>
                    <Bell style={{ width: 14, height: 14, color: "oklch(0.800 0.160 65)", flexShrink: 0 }} />
                    <span style={{ fontSize: 12, color: "oklch(0.860 0.080 65)", flex: 1 }}>
                      <strong>Approval queue alert:</strong> {managerMetrics.approvalQueueDepth} pending request{managerMetrics.approvalQueueDepth !== 1 ? "s" : ""} — threshold of {notificationThreshold} reached.
                    </span>
                    <button
                      onClick={() => setHasShownAlert(false)}
                      style={{ background: "none", border: "none", cursor: "pointer", color: "oklch(0.600 0.050 65)", fontSize: 14, padding: "0 2px" }}
                    >✕</button>
                  </div>
                )}

                {/* Manager KPI strip + export controls */}
                {managerMetrics && (
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                      {managerKpis.map(kpi => (
                        <KpiCard key={kpi.label} label={kpi.label} value={kpi.value} status={kpi.status} onClick={(kpi as any).onClick} />
                      ))}
                      <KpiCard label="SLA Approaching" value={managerMetrics.slaApproaching} status={managerMetrics.slaApproaching > 0 ? "warn" : "ok"} trend={managerMetrics.slaBreachTrend} delta={managerMetrics.deltaSlaBreaches} />
                      <KpiCard label="Active Cases" value={managerMetrics.openCases} status={managerMetrics.openCases > 15 ? "warn" : "ok"} trend={managerMetrics.openCasesTrend} delta={managerMetrics.deltaOpenCases} />
                      <KpiCard label="High Priority" value={managerMetrics.highPriorityCases} status={managerMetrics.highPriorityCases > 3 ? "alert" : "ok"} delta={managerMetrics.deltaHighPriority} />
                      <KpiCard label="Completed This Wk" value={managerMetrics.closedThisWeek} status="neutral" trend={managerMetrics.completedTrend} delta={managerMetrics.deltaClosedThisWeek} />
                      <KpiCard label="Active SRs" value={managerMetrics.activeServiceRequests} status="neutral" trend={managerMetrics.srTrend} delta={managerMetrics.deltaActiveServiceRequests} />
                    </div>
                    {/* Export buttons */}
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 10, color: "oklch(0.400 0.010 250)", letterSpacing: "0.04em" }}>Live data · refreshes every 30s</span>
                      <div style={{ flex: 1 }} />
                      <button
                        onClick={() => setShowSchedulePanel(!showSchedulePanel)}
                        style={{
                          display: "flex", alignItems: "center", gap: 6,
                          fontSize: 11, fontWeight: 600,
                          color: showSchedulePanel ? "oklch(0.800 0.160 65)" : "oklch(0.540 0.012 250)",
                          background: showSchedulePanel ? "oklch(0.720 0.190 65 / 12%)" : "oklch(0.200 0.010 250)",
                          border: `1px solid ${showSchedulePanel ? "oklch(0.720 0.190 65 / 30%)" : "oklch(1 0 0 / 10%)"}`,
                          borderRadius: 6, padding: "5px 12px", cursor: "pointer",
                          transition: "all 0.15s",
                        }}
                        onMouseEnter={e => { if (!showSchedulePanel) { (e.currentTarget as HTMLElement).style.background = "oklch(0.200 0.010 250)"; (e.currentTarget as HTMLElement).style.borderColor = "oklch(1 0 0 / 20%)"; } }}
                        onMouseLeave={e => { if (!showSchedulePanel) { (e.currentTarget as HTMLElement).style.background = "oklch(0.200 0.010 250)"; (e.currentTarget as HTMLElement).style.borderColor = "oklch(1 0 0 / 10%)"; } }}
                      >
                        <Calendar style={{ width: 11, height: 11 }} />
                        {scheduleCadence !== "none" ? "Scheduled" : "Schedule"}
                      </button>
                      <button
                        onClick={handleExportCsv}
                        disabled={exportingCsv}
                        style={{
                          display: "flex", alignItems: "center", gap: 6,
                          fontSize: 11, fontWeight: 600,
                          color: exportingCsv ? "oklch(0.400 0.010 250)" : "oklch(0.720 0.180 250)",
                          background: "oklch(0.620 0.230 250 / 8%)",
                          border: "1px solid oklch(0.620 0.230 250 / 25%)",
                          borderRadius: 6, padding: "5px 12px", cursor: exportingCsv ? "default" : "pointer",
                          transition: "all 0.15s",
                        }}
                        onMouseEnter={e => { if (!exportingCsv) (e.currentTarget as HTMLElement).style.background = "oklch(0.620 0.230 250 / 15%)"; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "oklch(0.620 0.230 250 / 8%)"; }}
                      >
                        <Download style={{ width: 11, height: 11 }} />
                        {exportingCsv ? "Exporting…" : "Export CSV"}
                      </button>
                      <button
                        onClick={handleExportPdf}
                        disabled={exportingPdf}
                        style={{
                          display: "flex", alignItems: "center", gap: 6,
                          fontSize: 11, fontWeight: 600,
                          color: exportingPdf ? "oklch(0.400 0.010 250)" : "oklch(0.760 0.150 145)",
                          background: "oklch(0.680 0.180 145 / 8%)",
                          border: "1px solid oklch(0.680 0.180 145 / 25%)",
                          borderRadius: 6, padding: "5px 12px", cursor: exportingPdf ? "default" : "pointer",
                          transition: "all 0.15s",
                        }}
                        onMouseEnter={e => { if (!exportingPdf) (e.currentTarget as HTMLElement).style.background = "oklch(0.680 0.180 145 / 15%)"; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "oklch(0.680 0.180 145 / 8%)"; }}
                      >
                        <FileDown style={{ width: 11, height: 11 }} />
                        {exportingPdf ? "Exporting…" : "Export Report"}
                      </button>
                      <button
                        onClick={() => setShowPrintView(true)}
                        style={{
                          display: "flex", alignItems: "center", gap: 6,
                          fontSize: 11, fontWeight: 600,
                          color: "oklch(0.540 0.012 250)",
                          background: "oklch(0.200 0.010 250)",
                          border: "1px solid oklch(1 0 0 / 10%)",
                          borderRadius: 6, padding: "5px 12px", cursor: "pointer",
                          transition: "all 0.15s",
                        }}
                        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = "oklch(1 0 0 / 20%)"; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "oklch(1 0 0 / 10%)"; }}
                      >
                        <ExternalLink style={{ width: 11, height: 11 }} />
                        Print / Share
                      </button>
                      <button
                        onClick={() => navigate("/saved-snapshots")}
                        style={{
                          display: "flex", alignItems: "center", gap: 6,
                          fontSize: 11, fontWeight: 600,
                          color: "oklch(0.720 0.190 65)",
                          background: "oklch(0.720 0.190 65 / 8%)",
                          border: "1px solid oklch(0.720 0.190 65 / 25%)",
                          borderRadius: 6, padding: "5px 12px", cursor: "pointer",
                          transition: "all 0.15s",
                        }}
                        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "oklch(0.720 0.190 65 / 15%)"; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "oklch(0.720 0.190 65 / 8%)"; }}
                      >
                        <TrendingUp style={{ width: 11, height: 11 }} />
                        Saved Snapshots
                      </button>
                    </div>

                    {/* Schedule configuration panel */}
                    {showSchedulePanel && (
                      <div style={{ marginTop: 14, background: "oklch(0.115 0.010 250)", border: "1px solid oklch(0.720 0.190 65 / 30%)", borderRadius: 8, padding: "14px 16px" }}>
                        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "oklch(0.540 0.012 250)", marginBottom: 12 }}>Scheduled Export</div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                          <div>
                            <label style={{ display: "block", fontSize: 10, fontWeight: 600, color: "oklch(0.540 0.012 250)", marginBottom: 6 }}>Cadence</label>
                            <select
                              value={scheduleCadence}
                              onChange={e => setScheduleCadence(e.target.value)}
                              style={{ width: "100%", background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 6, padding: "6px 10px", fontSize: 11, color: "oklch(0.920 0.004 250)", cursor: "pointer" }}
                            >
                              <option value="none">None (manual only)</option>
                              <option value="weekly">Weekly (Monday 9am)</option>
                              <option value="biweekly">Bi-weekly (every 2 weeks)</option>
                              <option value="monthly">Monthly (1st of month)</option>
                            </select>
                          </div>
                          <div>
                            <label style={{ display: "block", fontSize: 10, fontWeight: 600, color: "oklch(0.540 0.012 250)", marginBottom: 6 }}>Format</label>
                            <select
                              value={scheduleFormat}
                              onChange={e => setScheduleFormat(e.target.value)}
                              style={{ width: "100%", background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 6, padding: "6px 10px", fontSize: 11, color: "oklch(0.920 0.004 250)", cursor: "pointer" }}
                            >
                              <option value="csv">CSV</option>
                              <option value="report">Report (TXT)</option>
                            </select>
                          </div>
                        </div>
                        <button
                          onClick={handleSaveSchedule}
                          style={{
                            display: "flex", alignItems: "center", gap: 6,
                            fontSize: 11, fontWeight: 600,
                            color: scheduleSaved ? "oklch(0.760 0.150 145)" : "oklch(0.800 0.160 65)",
                            background: scheduleSaved ? "oklch(0.680 0.180 145 / 12%)" : "oklch(0.720 0.190 65 / 12%)",
                            border: `1px solid ${scheduleSaved ? "oklch(0.680 0.180 145 / 30%)" : "oklch(0.720 0.190 65 / 30%)"}`,
                            borderRadius: 6, padding: "6px 14px", cursor: "pointer",
                            transition: "all 0.2s",
                          }}
                        >
                          {scheduleSaved ? <><CheckCircle2 style={{ width: 11, height: 11 }} /> Saved!</> : <>Save Schedule</>}
                        </button>
                        <div style={{ fontSize: 10, color: "oklch(0.400 0.010 250)", marginTop: 10, lineHeight: 1.5 }}>
                          Scheduled export preferences are saved to your account and persist across devices.
                        </div>
                      </div>
                    )}

                    {/* Recent Exports history */}
                    {recentExports.length > 0 && (
                      <div style={{ marginTop: 14, background: "oklch(0.115 0.010 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 8, padding: "12px 14px" }}>
                        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "oklch(0.540 0.012 250)", marginBottom: 10 }}>Recent Exports</div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                          {recentExports.map(exp => {
                            const date = new Date(exp.timestamp);
                            const timeAgo = (() => {
                              const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
                              if (seconds < 60) return "Just now";
                              const minutes = Math.floor(seconds / 60);
                              if (minutes < 60) return `${minutes}m ago`;
                              const hours = Math.floor(minutes / 60);
                              if (hours < 24) return `${hours}h ago`;
                              const days = Math.floor(hours / 24);
                              return `${days}d ago`;
                            })();
                            return (
                              <div key={exp.id} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 11, color: "oklch(0.720 0.004 250)" }}>
                                <div style={{ width: 50, fontSize: 9, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: exp.type === "CSV" ? "oklch(0.720 0.180 250)" : "oklch(0.760 0.150 145)" }}>{exp.type}</div>
                                <div style={{ flex: 1, fontFamily: "monospace", fontSize: 10, color: "oklch(0.540 0.012 250)" }}>{exp.filename}</div>
                                <div style={{ fontSize: 10, color: "oklch(0.400 0.010 250)" }}>{timeAgo}</div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <ToolSection title="Management Tools" tools={MANAGER_TOOLS} onNavigate={navigate} />
              </section>
            )}

            <ToolSection title="Core Workflow" tools={CORE_TOOLS} onNavigate={navigate} />
            <ToolSection title="Intelligence & Monitoring" tools={INTEL_TOOLS} onNavigate={navigate} />
            <ToolSection title="Operations & Reporting" tools={OPS_TOOLS} onNavigate={navigate} />
            <ToolSection title="Compliance & Governance" tools={COMPLIANCE_TOOLS} onNavigate={navigate} />
            <ToolSection title="Platform & Integrations" tools={PLATFORM_TOOLS} onNavigate={navigate} />
          </div>
        )}
      </div>

      {/* Print/Share view modal */}
      {showPrintView && managerMetrics && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 9999,
          background: "white", overflow: "auto",
          padding: "40px 60px",
        }}>
          <div style={{ maxWidth: 900, margin: "0 auto" }}>
            {/* Header with close button */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 30, borderBottom: "2px solid #222", paddingBottom: 16 }}>
              <div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "#111", letterSpacing: "-0.02em" }}>TriveraCore Manager Portal</div>
                <div style={{ fontSize: 13, color: "#666", marginTop: 4 }}>Metrics Snapshot — {new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })} at {new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <button
                  onClick={async () => {
                    setSendingToSlack(true);
                    try {
                      await sendToSlackMutation.mutateAsync({
                        eventType: "manager_metrics",
                        title: "TriveraCore Manager Portal — Metrics Snapshot",
                        message: `Approval Queue: ${managerMetrics.approvalQueueDepth} | SLA Breaches: ${managerMetrics.slaBreaches} | Active Cases: ${managerMetrics.openCases} | Completed This Week: ${managerMetrics.closedThisWeek}`,
                        severity: "info",
                      });
                      toast.success("Metrics sent to Slack!");
                    } catch (err: any) {
                      toast.error(`Failed to send to Slack: ${err.message}`);
                    } finally {
                      setSendingToSlack(false);
                    }
                  }}
                  disabled={sendingToSlack}
                  style={{
                    display: "flex", alignItems: "center", gap: 6,
                    background: sendingToSlack ? "#e0e0e0" : "#4A154B",
                    color: sendingToSlack ? "#999" : "white",
                    border: "none", borderRadius: 6,
                    padding: "8px 16px", fontSize: 12, fontWeight: 600,
                    cursor: sendingToSlack ? "default" : "pointer",
                  }}
                >
                  {sendingToSlack ? "Sending..." : "Send to Slack"}
                </button>
                <button
                  onClick={async () => {
                    setSendingToTeams(true);
                    try {
                      await sendToSlackMutation.mutateAsync({
                        eventType: "manager_metrics",
                        title: "TriveraCore Manager Portal — Metrics Snapshot",
                        message: `Approval Queue: ${managerMetrics.approvalQueueDepth} | SLA Breaches: ${managerMetrics.slaBreaches} | Active Cases: ${managerMetrics.openCases} | Completed This Week: ${managerMetrics.closedThisWeek}`,
                        severity: "info",
                      });
                      toast.success("Metrics sent to Teams!");
                    } catch (err: any) {
                       toast.error(`Failed to send to Teams: ${err.message}`);
                    } finally {
                      setSendingToTeams(false);
                    }
                  }}
                  disabled={sendingToTeams}
                  style={{
                    display: "flex", alignItems: "center", gap: 6,
                    background: sendingToTeams ? "#e0e0e0" : "#6264A7",
                    color: sendingToTeams ? "#999" : "white",
                    border: "none", borderRadius: 6,
                    padding: "8px 16px", fontSize: 12, fontWeight: 600,
                    cursor: sendingToTeams ? "default" : "pointer",
                  }}
                >
                  {sendingToTeams ? "Sending..." : "Send to Teams"}
                </button>
                <button
                  onClick={() => setShowPrintView(false)}
                  style={{
                    background: "#f5f5f5", border: "1px solid #ddd", borderRadius: 6,
                    padding: "8px 16px", fontSize: 12, fontWeight: 600, color: "#333", cursor: "pointer",
                  }}
                >Close</button>
              </div>
            </div>

            {/* KPI grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16, marginBottom: 30 }}>
              {[
                { label: "Approval Queue", value: managerMetrics.approvalQueueDepth, delta: null },
                { label: "SLA Breaches", value: managerMetrics.slaBreaches, delta: managerMetrics.deltaSlaBreaches },
                { label: "SLA Approaching", value: managerMetrics.slaApproaching, delta: managerMetrics.deltaSlaBreaches },
                { label: "Active Cases", value: managerMetrics.openCases, delta: managerMetrics.deltaOpenCases },
                { label: "High Priority", value: managerMetrics.highPriorityCases, delta: managerMetrics.deltaHighPriority },
                { label: "Completed This Week", value: managerMetrics.closedThisWeek, delta: managerMetrics.deltaClosedThisWeek },
                { label: "Active Service Requests", value: managerMetrics.activeServiceRequests, delta: managerMetrics.deltaActiveServiceRequests },
                { label: "Team Capacity", value: managerMetrics.teamCapacityPct !== null ? `${managerMetrics.teamCapacityPct}%` : "—", delta: null },
              ].map(kpi => (
                <div key={kpi.label} style={{ background: "#fafafa", border: "1px solid #e0e0e0", borderRadius: 8, padding: 16 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#888", marginBottom: 8 }}>{kpi.label}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ fontSize: 32, fontWeight: 800, color: "#111", lineHeight: 1 }}>{kpi.value}</div>
                    {kpi.delta !== undefined && kpi.delta !== null && (
                      <div style={{
                        display: "inline-flex", alignItems: "center", gap: 3,
                        fontSize: 10, fontWeight: 700,
                        color: kpi.delta > 0 ? "#d32f2f" : kpi.delta < 0 ? "#388e3c" : "#666",
                        background: kpi.delta > 0 ? "#ffebee" : kpi.delta < 0 ? "#e8f5e9" : "#f5f5f5",
                        borderRadius: 4, padding: "3px 6px",
                      }}>
                        <span>{kpi.delta > 0 ? "▲" : kpi.delta < 0 ? "▼" : "●"}</span>
                        <span>{Math.abs(kpi.delta)}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* 30-day trend chart */}
            {(managerMetrics.trend30Completed || managerMetrics.trend30SlaBreaches) && (() => {
              const completed = managerMetrics.trend30Completed ?? [];
              const slaBreaches = managerMetrics.trend30SlaBreaches ?? [];
              const maxVal = Math.max(
                ...completed.map((d: { date: string; value: number }) => d.value),
                ...slaBreaches.map((d: { date: string; value: number }) => d.value),
                1
              );
              const chartH = 120;
              const chartW = 800;
              const pts = 30;
              const barW = Math.floor(chartW / pts) - 2;

              const toBar = (arr: Array<{ date: string; value: number }>, color: string, offsetX: number) =>
                arr.map((d, i) => {
                  const h = Math.max(2, Math.round((d.value / maxVal) * chartH));
                  const x = i * (chartW / pts) + offsetX;
                  const y = chartH - h;
                  return <rect key={d.date} x={x} y={y} width={barW / 2} height={h} fill={color} rx={1} opacity={0.85} />;
                });

              // X-axis labels: show every 5th day
              const labels = completed.map((d: { date: string; value: number }, i: number) => {
                if (i % 5 !== 0) return null;
                const x = i * (chartW / pts) + barW / 2;
                const label = new Date(d.date).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
                return <text key={d.date} x={x} y={chartH + 14} fontSize={8} fill="#aaa" textAnchor="middle">{label}</text>;
              });

              // Slice data based on selected range
              const sliceData = (arr: Array<{ date: string; value: number }>) => arr.slice(-trendRange);
              const displayCompleted = sliceData(completed);
              const displaySlaBreaches = sliceData(slaBreaches);
              const displayMaxVal = Math.max(
                ...displayCompleted.map(d => d.value),
                ...displaySlaBreaches.map(d => d.value),
                1
              );
              const displayPts = trendRange;
              const displayBarW = Math.floor(chartW / displayPts) - 2;

              const displayToBar = (arr: Array<{ date: string; value: number }>, color: string, offsetX: number) =>
                arr.map((d, i) => {
                  const h = Math.max(2, Math.round((d.value / displayMaxVal) * chartH));
                  const x = i * (chartW / displayPts) + offsetX;
                  const y = chartH - h;
                  return <rect key={d.date} x={x} y={y} width={displayBarW / 2} height={h} fill={color} rx={1} opacity={0.85} />;
                });

              const displayLabels = displayCompleted.map((d, i) => {
                const skipInterval = trendRange === 7 ? 1 : trendRange === 30 ? 5 : 10;
                if (i % skipInterval !== 0) return null;
                const x = i * (chartW / displayPts) + displayBarW / 2;
                const label = new Date(d.date).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
                return <text key={d.date} x={x} y={chartH + 14} fontSize={8} fill="#aaa" textAnchor="middle">{label}</text>;
              });

              return (
                <div style={{ marginBottom: 30 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#333" }}>{trendRange}-Day Trend</div>
                    <div style={{ display: "flex", gap: 6 }}>
                      {([7, 30, 90] as const).map(r => (
                        <button
                          key={r}
                          onClick={() => setTrendRange(r)}
                          style={{
                            background: trendRange === r ? "#4A154B" : "#f5f5f5",
                            color: trendRange === r ? "white" : "#666",
                            border: "1px solid #ddd", borderRadius: 4,
                            padding: "4px 10px", fontSize: 10, fontWeight: 600, cursor: "pointer",
                          }}
                        >{r}d</button>
                      ))}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 16, marginBottom: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, color: "#555" }}>
                      <div style={{ width: 10, height: 10, background: "#388e3c", borderRadius: 2 }} /> Completed Cases
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, color: "#555" }}>
                      <div style={{ width: 10, height: 10, background: "#d32f2f", borderRadius: 2 }} /> SLA Breaches
                    </div>
                  </div>
                  <svg width="100%" viewBox={`0 0 ${chartW} ${chartH + 20}`} style={{ overflow: "visible" }}>
                    {/* Grid lines */}
                    {[0.25, 0.5, 0.75, 1].map(pct => (
                      <line key={pct} x1={0} y1={chartH - pct * chartH} x2={chartW} y2={chartH - pct * chartH} stroke="#e0e0e0" strokeWidth={0.5} />
                    ))}
                    {displayToBar(displayCompleted, "#388e3c", 0)}
                    {displayToBar(displaySlaBreaches, "#d32f2f", displayBarW / 2 + 1)}
                    {displayLabels}
                  </svg>
                </div>
              );
            })()}

            {/* Footer instructions */}
            <div style={{ fontSize: 12, color: "#999", textAlign: "center", marginTop: 40, paddingTop: 20, borderTop: "1px solid #e0e0e0" }}>
              Use your browser's print function (Ctrl+P / Cmd+P) to print or save as PDF. Screenshot this view to share via email or Slack.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
