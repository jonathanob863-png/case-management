import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { TcBadge } from "@/components/TcBadge";
import { useEffect, useState } from "react";
import {
  Shield, Users, Activity, Bot, Building2, AlertTriangle,
  CheckCircle, XCircle, RefreshCw, Settings, TrendingUp,
  Clock, Zap, Database, Eye, Lock, ChevronRight, BarChart2,
  UserCheck, Globe, FileText, ShieldAlert, LogIn, LogOut,
  FileDown, Gavel, ChevronDown, ChevronUp, Loader2, Mail,
  Download, Filter, Star, Award, History, Search, X, ShieldCheck, AlertCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { STALE_STABLE } from "../lib/queryConfig";

type Tab = "overview" | "users" | "tenants" | "ai" | "health" | "leads" | "certificates" | "reports";

// ── Per-user Security History Panel ──────────────────────────────────────────
function UserSecurityHistory({ openId, name }: { openId: string; name: string }) {
  const historyQ = trpc.siemEvents.userHistory.useQuery({ actor_id: openId, limit: 20 });
  const events = (historyQ.data as any)?.events ?? [];
  const summary = (historyQ.data as any)?.summary ?? {};

  const EVENT_ICONS: Record<string, React.ReactNode> = {
    "auth.login": <LogIn size={11} className="text-green-400" />,
    "auth.logout": <LogOut size={11} className="text-muted-foreground" />,
    "auth.failure": <XCircle size={11} className="text-red-400" />,
    "data.export": <FileDown size={11} className="text-primary" />,
    "mlro.decision": <Gavel size={11} className="text-teal-400" />,
  };

  const SEV_COLOR: Record<string, string> = {
    info: "#94a3b8", low: "#60a5fa", medium: "#fbbf24",
    high: "#fb923c", critical: "#f87171",
  };

  return (
    <div className="mt-3 border-t pt-3 px-5 pb-4" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
      <div className="flex items-center gap-2 mb-3">
        <ShieldAlert size={13} style={{ color: "var(--muted-foreground)" }} />
        <span className="text-xs font-semibold" style={{ color: "var(--muted-foreground)" }}>Security History — {name}</span>
      </div>
      {/* Summary row */}
      <div className="flex flex-wrap gap-5 mb-3">
        {[
          { label: "Total", value: summary.total, color: "var(--muted-foreground)" },
          { label: "Logins", value: summary.logins, color: "#4ade80" },
          { label: "Auth Failures", value: summary.auth_failures, color: "#f87171" },
          { label: "Exports", value: summary.exports, color: "#60a5fa" },
          { label: "MLRO Decisions", value: summary.mlro_decisions, color: "#2dd4bf" },
          { label: "High/Critical", value: summary.high_severity, color: "#fb923c" },
        ].map(s => (
          <div key={s.label} className="text-center">
            <div className="text-sm font-bold" style={{ color: s.color }}>{s.value ?? 0}</div>
            <div className="text-xs" style={{ color: "#475569" }}>{s.label}</div>
          </div>
        ))}
        {summary.last_seen && (
          <div className="ml-auto text-right">
            <div className="text-xs" style={{ color: "#475569" }}>Last Seen</div>
            <div className="text-xs" style={{ color: "var(--muted-foreground)" }}>{new Date(summary.last_seen).toLocaleString()}</div>
          </div>
        )}
      </div>
      {/* Event list */}
      {historyQ.isLoading ? (
        <div className="flex justify-center py-3"><Loader2 size={14} className="animate-spin" style={{ color: "#3b82f6" }} /></div>
      ) : events.length === 0 ? (
        <p className="text-xs text-center py-2" style={{ color: "#475569" }}>No security events recorded for {name}.</p>
      ) : (
        <div className="space-y-0.5 max-h-44 overflow-y-auto">
          {events.map((ev: any) => (
            <div key={ev.id} className="flex items-center gap-2 text-xs py-1.5 border-b" style={{ borderColor: "rgba(255,255,255,0.04)" }}>
              <span>{EVENT_ICONS[ev.event_type] ?? <ShieldAlert size={11} style={{ color: "var(--muted-foreground)" }} />}</span>
              <span className="font-mono" style={{ color: "var(--foreground)" }}>{ev.event_type}</span>
              <span style={{ color: SEV_COLOR[ev.severity] ?? "#94a3b8" }}>[{ev.severity}]</span>
              <span className="truncate max-w-xs" style={{ color: "var(--muted-foreground)" }}>{ev.action ?? ev.resource ?? ""}</span>
              <span className="ml-auto whitespace-nowrap" style={{ color: "#475569" }}>
                {ev.occurred_at ? new Date(ev.occurred_at).toLocaleString() : ""}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── First-Run Setup Checklist Component ─────────────────────────────────────
function SetupChecklist({ setLocation }: { setLocation: (path: string) => void }) {
  const { data: config } = trpc.system.deploymentConfig.useQuery(undefined, { staleTime: STALE_STABLE });
  const cfg = config as any;

  const steps = [
    {
      id: "db",
      label: "Database connected",
      done: cfg?.databaseConfigured,
      action: null,
      actionLabel: "",
      desc: "DATABASE_URL is set and reachable",
    },
    {
      id: "llm",
      label: "AI / LLM configured",
      done: cfg?.llmConfigured,
      action: () => setLocation("/deployment-settings"),
      actionLabel: "Configure",
      desc: "Required for weekly recap, SOP Bot, and IR drafting",
    },
    {
      id: "smtp",
      label: "Email (SMTP) configured",
      done: cfg?.smtpConfigured,
      action: () => setLocation("/deployment-settings"),
      actionLabel: "Configure",
      desc: "Required for @mention notifications and alerts",
    },
    {
      id: "countryRisk",
      label: "Country Risk defaults seeded",
      done: undefined, // checked via link
      action: () => setLocation("/country-risk"),
      actionLabel: "Seed now",
      desc: "Populate 30+ country risk ratings from the Country Risk page",
    },
    {
      id: "helpCentre",
      label: "Help Centre defaults seeded",
      done: undefined,
      action: () => setLocation("/help"),
      actionLabel: "Seed now",
      desc: "Populate the SOP knowledge base from the Help Centre page",
    },
    {
      id: "users",
      label: "Team members invited",
      done: undefined,
      action: () => setLocation("/saas-admin"),
      actionLabel: "Invite team",
      desc: "Invite coordinators and analysts via SaaS Tenant Admin",
    },
  ];

  const definitelyDone = steps.filter(s => s.done === true).length;
  const total = steps.length;
  const allKnownDone = cfg && definitelyDone >= 3; // db + llm + smtp at minimum

  if (allKnownDone && definitelyDone === total) return null; // hide when fully set up

  return (
    <div className="rounded-xl p-5" style={{ background: "rgba(37,99,235,0.06)", border: "1px solid rgba(37,99,235,0.2)" }}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Zap size={15} style={{ color: "#60a5fa" }} />
          <h2 className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>First-Run Setup Checklist</h2>
        </div>
        <span className="text-xs" style={{ color: "#475569" }}>{definitelyDone} of {total} confirmed</span>
      </div>
      <div className="space-y-2">
        {steps.map(step => (
          <div key={step.id} className="flex items-center gap-3 rounded-lg px-3 py-2" style={{ background: "rgba(255,255,255,0.03)" }}>
            {step.done === true ? (
              <CheckCircle size={14} style={{ color: "#4ade80", flexShrink: 0 }} />
            ) : step.done === false ? (
              <XCircle size={14} style={{ color: "#f87171", flexShrink: 0 }} />
            ) : (
              <Clock size={14} style={{ color: "#fbbf24", flexShrink: 0 }} />
            )}
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium" style={{ color: step.done === true ? "#4ade80" : step.done === false ? "#f87171" : "#e2e8f0" }}>{step.label}</div>
              <div className="text-xs" style={{ color: "#475569" }}>{step.desc}</div>
            </div>
            {step.action && (
              <button
                onClick={step.action}
                className="text-xs px-2 py-0.5 rounded"
                style={{ background: "rgba(37,99,235,0.15)", color: "#60a5fa", border: "1px solid rgba(37,99,235,0.3)", whiteSpace: "nowrap" }}
              >
                {step.actionLabel} →
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Compliance Trend Chart (pure SVG, no external charting library) ─────────────────────
function ComplianceTrendChart({
  labels, isoRates, doraRates, gdprRates, onDotClick
}: { labels: string[]; isoRates: number[]; doraRates: number[]; gdprRates: number[]; onDotClick?: (i: number) => void }) {
  const W = 700, H = 160, PAD = { top: 10, right: 20, bottom: 30, left: 36 };
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const n = labels.length;
  if (n < 2) return null;

  // Scale helpers
  const xPos = (i: number) => PAD.left + (i / (n - 1)) * innerW;
  const yPos = (v: number) => PAD.top + innerH - (Math.min(Math.max(v, 0), 100) / 100) * innerH;

  const polyline = (vals: number[], color: string) => {
    const pts = vals.map((v, i) => `${xPos(i)},${yPos(v)}`).join(' ');
    return <polyline key={color} points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />;
  };

  const dots = (vals: number[], color: string, onDotClick?: (i: number) => void) =>
    vals.map((v, i) => (
      <circle
        key={i}
        cx={xPos(i)}
        cy={yPos(v)}
        r={4}
        fill={color}
        stroke="#0d1117"
        strokeWidth={1.5}
        style={{ cursor: onDotClick ? 'pointer' : 'default' }}
        onClick={() => onDotClick?.(i)}
      >
        <title>{`${labels[i]}: ${v}%`}</title>
      </circle>
    ));

  // Y-axis grid lines at 0, 25, 50, 75, 100
  const gridLines = [0, 25, 50, 75, 100].map(v => (
    <g key={v}>
      <line x1={PAD.left} y1={yPos(v)} x2={W - PAD.right} y2={yPos(v)}
        stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
      <text x={PAD.left - 6} y={yPos(v) + 4} textAnchor="end" fontSize={9} fill="#475569">{v}%</text>
    </g>
  ));

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: H, display: 'block' }}>
        {gridLines}
        {polyline(isoRates, '#60a5fa')}
        {polyline(doraRates, '#34d399')}
        {polyline(gdprRates, '#f59e0b')}
        {dots(isoRates, '#60a5fa', onDotClick)}
        {dots(doraRates, '#34d399', onDotClick)}
        {dots(gdprRates, '#f59e0b', onDotClick)}
        {/* X-axis labels — clickable */}
        {labels.map((l, i) => (
          <text
            key={i}
            x={xPos(i)}
            y={H - 4}
            textAnchor="middle"
            fontSize={9}
            fill="#64748b"
            style={{ cursor: onDotClick ? 'pointer' : 'default' }}
            onClick={() => onDotClick?.(i)}
          >{l}</text>
        ))}
      </svg>
    </div>
  );
}

export default function AdminConsole() {
  const { user, loading } = useAuth();
  const [, setLocation] = useLocation();
  const [tab, setTab] = useState<Tab>("overview");
  const [expandedUserId, setExpandedUserId] = useState<number | null>(null);
  const [userSearch, setUserSearch] = useState("");
  const [healthData, setHealthData] = useState<any>(null);
  const [healthLoading, setHealthLoading] = useState(false);

  const role = (user as any)?.role ?? "user";

  // Redirect non-admins
  useEffect(() => {
    if (!loading && user && role !== "admin") {
      setLocation("/hub");
    }
    if (!loading && !user) {
      setLocation("/");
    }
  }, [loading, user, role, setLocation]);

  const { data: usersData } = trpc.admin.listUsers.useQuery(
    undefined, { staleTime: STALE_STABLE, enabled: tab === "users" || tab === "overview" });

  const [leadStatusFilter, setLeadStatusFilter] = useState<string>("all");
  const { data: leadsData, refetch: refetchLeads } = trpc.demo.listLeads.useQuery(
    undefined, { staleTime: STALE_STABLE, enabled: tab === "leads" });
  const updateLeadStatus = trpc.demo.updateLeadStatus.useMutation({
    onSuccess: () => { toast.success("Lead status updated"); refetchLeads(); },
    onError: (e) => toast.error(e.message),
  });

  const updateRole = trpc.admin.updateUserRole.useMutation({
    onSuccess: () => toast.success("Role updated"),
    onError: (e) => toast.error(e.message),
  });

  // ── Certificate Registry ──────────────────────────────────────────────────
  const [certSearch, setCertSearch] = useState("");
  const [verifyId, setVerifyId] = useState("");
  const [verifyResult, setVerifyResult] = useState<any>(null);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [expandedReport, setExpandedReport] = useState<number | null>(null);
  const [revokeId, setRevokeId] = useState("");
  const [revokeReason, setRevokeReason] = useState("");

  const { data: certsData, refetch: refetchCerts } = trpc.certificates.adminList.useQuery(
    { search: certSearch || undefined }, { staleTime: STALE_STABLE, enabled: tab === "certificates" });
  const revokeCert = trpc.certificates.revoke.useMutation({
    onSuccess: () => { toast.success("Certificate revoked"); refetchCerts(); setRevokeId(""); setRevokeReason(""); },
    onError: (e) => toast.error(e.message),
  });
  // ── Compliance Report History ─────────────────────────────────────────────────
  const { data: reportsData } = trpc.system.complianceReportHistory.useQuery(
    { limit: 50 }, { staleTime: STALE_STABLE, enabled: tab === "reports" });
  // ── Report Schedule Config ────────────────────────────────────────────────
  const { data: scheduleConfig, refetch: refetchSchedule } = trpc.admin.getReportScheduleConfig.useQuery(
    undefined, { staleTime: STALE_STABLE, enabled: tab === "reports" });
  const updateScheduleMut = trpc.admin.updateReportScheduleConfig.useMutation({
    onSuccess: () => { toast.success('Schedule updated'); refetchSchedule(); },
    onError: (e) => toast.error(e.message),
  });
  const triggerReportMut = trpc.admin.triggerReportNow.useMutation({
    onSuccess: (d) => toast.success(`Report sent to ${d.sent} recipient(s)`),
    onError: (e) => toast.error(e.message),
  });
  const [scheduleEdits, setScheduleEdits] = useState<Record<string, { enabled: boolean; recipients: string }>>({});

  const fetchHealth = async () => {
    setHealthLoading(true);
    try {
      const res = await fetch("/api/health");
      const data = await res.json();
      setHealthData(data);
    } catch {
      toast.error("Health check failed");
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    if (tab === "health") fetchHealth();
  }, [tab]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen" style={{ background: "#060a12" }}>
        <RefreshCw className="w-6 h-6 animate-spin" style={{ color: "#2563eb" }} />
      </div>
    );
  }

  const TABS: { id: Tab; label: string; icon: any }[] = [
    { id: "overview", label: "Overview", icon: BarChart2 },
    { id: "users", label: "Users & Roles", icon: Users },
    { id: "tenants", label: "Tenants", icon: Building2 },
    { id: "ai", label: "AI Analysts", icon: Bot },
    { id: "leads", label: "Demo Leads", icon: Mail },
    { id: "certificates", label: "Certificates", icon: Award },
    { id: "reports", label: "Report History", icon: History },
    { id: "health", label: "System Health", icon: Activity },
  ];

  const OVERVIEW_METRICS = [
    { label: "Total Users", value: (usersData as any[])?.length ?? "—", icon: Users, color: "#2563eb" },
    { label: "Active Tenants", value: "—", icon: Building2, color: "#9c5fff" },
    { label: "AI Decisions Today", value: "—", icon: Bot, color: "#06b6d4" },
    { label: "System Status", value: "Live", icon: Activity, color: "#10b981" },
  ];

  const QUICK_LINKS = [
    { label: "SaaS Tenant Admin", path: "/saas-admin", icon: Building2, desc: "Manage client tenants, invites, and billing" },
    { label: "AI Analyst Engine", path: "/ai-analysts", icon: Bot, desc: "View AI triage decisions and override rates" },
    { label: "System Health", path: "/system-health", icon: Activity, desc: "Full health diagnostics and DB checks" },
    { label: "Workspace Integrations", path: "/workspace-integrations", icon: Globe, desc: "Slack, Teams, webhook configuration" },
    { label: "Activity Log", path: "/activity-log", icon: Eye, desc: "Full audit trail of platform actions" },
    { label: "Notification Rules", path: "/notification-rules", icon: Zap, desc: "Configure alert thresholds and routing" },
    { label: "ISO Audit Tracker", path: "/iso-audit", icon: Lock, desc: "ISO 27001 compliance evidence and controls" },
    { label: "Automated Reports", path: "/automated-reports", icon: FileText, desc: "Scheduled report configuration" },
  ];

  return (
    <div
      className="min-h-screen"
      style={{
        background: "linear-gradient(160deg, #060a12 0%, #080c18 40%, #0a0f1e 100%)",
        color: "var(--foreground)",
        fontFamily: "'Inter', sans-serif",
      }}
    >
      {/* Top bar */}
      <header
        className="flex items-center justify-between px-8 py-4 sticky top-0 z-20"
        style={{
          background: "rgba(6,10,18,0.92)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <div className="flex items-center gap-3">
          <TcBadge size={32} colorStart="#7c3aed" colorEnd="#2563eb" />
          <div>
            <div className="text-sm font-bold tracking-widest" style={{ fontFamily: "'Playfair Display', serif", letterSpacing: "0.15em" }}>
              TriveraCore
            </div>
            <div className="text-xs" style={{ color: "#475569" }}>Admin Console</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge
            className="text-xs"
            style={{ background: "rgba(124,58,237,0.15)", border: "1px solid rgba(124,58,237,0.3)", color: "#a78bfa" }}
          >
            <Shield className="w-3 h-3 mr-1" /> Admin
          </Badge>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation("/hub")}
            className="text-xs"
            style={{ color: "var(--muted-foreground)" }}
          >
            Back to Hub
          </Button>
        </div>
      </header>

      {/* Page header */}
      <div className="px-8 pt-8 pb-4">
        <h1 className="text-2xl font-bold mb-1" style={{ fontFamily: "'Playfair Display', serif" }}>
          Admin Console
        </h1>
        <p className="text-sm" style={{ color: "#475569" }}>
          Platform administration, user management, tenant oversight, and system health.
        </p>
      </div>

      {/* Tabs */}
      <div className="px-8 mb-6">
        <div
          className="flex gap-1 p-1 rounded-xl w-fit"
          style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}
        >
          {TABS.map(t => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all"
                style={{
                  background: active ? "rgba(37,99,235,0.2)" : "transparent",
                  border: active ? "1px solid rgba(37,99,235,0.35)" : "1px solid transparent",
                  color: active ? "#60a5fa" : "#64748b",
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="px-8 pb-12">
        {/* ── Overview ── */}
        {tab === "overview" && (
          <div className="space-y-6">
            {/* Metric cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {OVERVIEW_METRICS.map(m => {
                const Icon = m.icon;
                return (
                  <div
                    key={m.label}
                    className="rounded-xl p-5"
                    style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs" style={{ color: "#475569" }}>{m.label}</span>
                      <Icon className="w-4 h-4" style={{ color: m.color }} />
                    </div>
                    <div className="text-2xl font-bold" style={{ color: m.color, fontFamily: "'Playfair Display', serif" }}>
                      {m.value}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick links */}
            <div>
              <h2 className="text-sm font-semibold mb-3" style={{ color: "var(--muted-foreground)" }}>Administration Tools</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {QUICK_LINKS.map(link => {
                  const Icon = link.icon;
                  return (
                    <button
                      key={link.label}
                      onClick={() => setLocation(link.path)}
                      className="text-left rounded-xl p-4 transition-all group"
                      style={{
                        background: "rgba(255,255,255,0.025)",
                        border: "1px solid rgba(255,255,255,0.06)",
                      }}
                      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = "rgba(37,99,235,0.3)"; (e.currentTarget as HTMLElement).style.background = "rgba(37,99,235,0.06)"; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.06)"; (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.025)"; }}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <Icon className="w-4 h-4" style={{ color: "#60a5fa" }} />
                        <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "#60a5fa" }} />
                      </div>
                      <div className="text-sm font-semibold mb-1" style={{ color: "var(--foreground)" }}>{link.label}</div>
                      <div className="text-xs leading-relaxed" style={{ color: "#475569" }}>{link.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── First-Run Setup Checklist ── */}
            <SetupChecklist setLocation={setLocation} />

            {/* Recent users */}
              {(usersData as any[])?.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold" style={{ color: "var(--muted-foreground)" }}>Recent Users</h2>
                  <button onClick={() => setTab("users")} className="text-xs" style={{ color: "#60a5fa" }}>View all →</button>
                </div>
                <div
                  className="rounded-xl overflow-hidden"
                  style={{ border: "1px solid rgba(255,255,255,0.07)" }}
                >
                  {(usersData as any[]).slice(0, 5).map((u: any, i: number) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between px-5 py-3"
                      style={{
                        borderBottom: i < 4 ? "1px solid rgba(255,255,255,0.05)" : "none",
                        background: "rgba(255,255,255,0.02)",
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                          style={{ background: "rgba(37,99,235,0.15)", color: "#60a5fa" }}
                        >
                          {u.name?.[0] ?? "?"}
                        </div>
                        <div>
                          <div className="text-sm font-medium" style={{ color: "var(--foreground)" }}>{u.name}</div>
                          <div className="text-xs" style={{ color: "#475569" }}>{u.email}</div>
                        </div>
                      </div>
                      <Badge
                        className="text-xs capitalize"
                        style={{
                          background: u.role === "admin" ? "rgba(124,58,237,0.15)" : u.role === "manager" ? "rgba(37,99,235,0.15)" : "rgba(255,255,255,0.06)",
                          border: u.role === "admin" ? "1px solid rgba(124,58,237,0.3)" : u.role === "manager" ? "1px solid rgba(37,99,235,0.3)" : "1px solid rgba(255,255,255,0.1)",
                          color: u.role === "admin" ? "#a78bfa" : u.role === "manager" ? "#60a5fa" : "#94a3b8",
                        }}
                      >
                        {u.role}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Users & Roles ── */}
        {tab === "users" && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold" style={{ color: "var(--foreground)" }}>
                Users & Role Management
              </h2>
              <span className="text-xs" style={{ color: "#475569" }}>
                {(usersData as any[])?.length ?? 0} users
              </span>
            </div>
            {/* Search bar */}
            <div className="relative mb-4">
              <UserCheck className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5" style={{ color: "#475569" }} />
              <input
                value={userSearch}
                onChange={e => setUserSearch(e.target.value)}
                placeholder="Search by name or email..."
                className="w-full h-9 pl-9 pr-4 rounded-lg text-sm outline-none"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--foreground)" }}
              />
            </div>
            <div
              className="rounded-xl overflow-hidden"
              style={{ border: "1px solid rgba(255,255,255,0.07)" }}
            >
              {((usersData as any[]) ?? []).filter((u: any) =>
                !userSearch || u.name?.toLowerCase().includes(userSearch.toLowerCase()) || u.email?.toLowerCase().includes(userSearch.toLowerCase())
              ).map((u: any, i: number) => (
                <div
                  key={u.id}
                  className="flex flex-col"
                  style={{
                    borderBottom: i < ((usersData as any[])?.length ?? 0) - 1 ? "1px solid rgba(255,255,255,0.05)" : "none",
                    background: "rgba(255,255,255,0.02)",
                  }}
                >
                  <div className="flex items-center justify-between px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold"
                        style={{ background: "rgba(37,99,235,0.15)", color: "#60a5fa" }}
                      >
                        {u.name?.[0] ?? "?"}
                      </div>
                      <div>
                        <div className="text-sm font-medium" style={{ color: "var(--foreground)" }}>{u.name}</div>
                        <div className="text-xs" style={{ color: "#475569" }}>{u.email}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <select
                        value={u.role}
                        onChange={e => updateRole.mutate({ userId: u.id, role: e.target.value as any })}
                        className="text-xs rounded-lg px-3 py-1.5 outline-none"
                        style={{
                          background: "rgba(255,255,255,0.06)",
                          border: "1px solid rgba(255,255,255,0.12)",
                          color: "var(--foreground)",
                        }}
                      >
                        <option value="user">User</option>
                        <option value="analyst">Analyst</option>
                        <option value="manager">Manager</option>
                        <option value="admin">Admin</option>
                        <option value="requester">Requester</option>
                      </select>
                      <button
                        className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg transition-colors"
                        style={{ background: expandedUserId === u.id ? "rgba(37,99,235,0.15)" : "rgba(255,255,255,0.05)", color: expandedUserId === u.id ? "#60a5fa" : "#94a3b8" }}
                        onClick={() => setExpandedUserId(expandedUserId === u.id ? null : u.id)}
                        title="View security history"
                      >
                        <ShieldAlert size={12} />
                        {expandedUserId === u.id ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                      </button>
                    </div>
                  </div>
                  {expandedUserId === u.id && u.openId && (
                    <UserSecurityHistory openId={u.openId} name={u.name ?? "User"} />
                  )}
                </div>
              ))}
              {(!(usersData as any[]) || (usersData as any[]).length === 0) && (
                <div className="px-5 py-8 text-center text-sm" style={{ color: "#475569" }}>
                  No users found
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Tenants ── */}
        {tab === "tenants" && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold" style={{ color: "var(--foreground)" }}>Tenant Management</h2>
              <Button size="sm" onClick={() => setLocation("/saas-admin")} className="text-xs gap-1.5">
                <Building2 className="w-3.5 h-3.5" /> Open SaaS Admin
              </Button>
            </div>
            <div
              className="rounded-xl p-8 text-center"
              style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
            >
              <Building2 className="w-10 h-10 mx-auto mb-3" style={{ color: "#9c5fff" }} />
              <div className="text-sm font-semibold mb-1" style={{ color: "var(--foreground)" }}>Full Tenant Management</div>
              <p className="text-xs mb-4" style={{ color: "#475569" }}>
                Create tenants, send invite links, manage billing plans, and configure per-tenant AI settings in the dedicated SaaS Admin panel.
              </p>
              <Button size="sm" onClick={() => setLocation("/saas-admin")}>
                Open SaaS Admin <ChevronRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* ── AI Analysts ── */}
        {tab === "ai" && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold" style={{ color: "var(--foreground)" }}>AI Analyst Engine</h2>
              <Button size="sm" onClick={() => setLocation("/ai-analysts")} className="text-xs gap-1.5">
                <Bot className="w-3.5 h-3.5" /> Open AI Dashboard
              </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              {[
                { tier: "AI-L1", label: "Triage Analyst", color: "#10b981", desc: "Automated first-pass triage: kill chain analysis, FP scoring, priority classification." },
                { tier: "AI-L2", label: "Investigation Analyst", color: "#2563eb", desc: "Deep investigation, structured report drafting, SOAR recommendation queue." },
                { tier: "AI-L3", label: "Advisory Analyst", color: "#9c5fff", desc: "Hunting hypotheses, MITRE ATT&CK mapping, strategic advisory on critical cases." },
              ].map(a => (
                <div
                  key={a.tier}
                  className="rounded-xl p-5"
                  style={{ background: "rgba(255,255,255,0.03)", border: `1px solid ${a.color}30` }}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <Bot className="w-4 h-4" style={{ color: a.color }} />
                    <span className="text-sm font-bold" style={{ color: a.color }}>{a.tier}</span>
                    <Badge className="text-xs ml-auto" style={{ background: `${a.color}15`, border: `1px solid ${a.color}30`, color: a.color }}>Active</Badge>
                  </div>
                  <div className="text-xs font-semibold mb-2" style={{ color: "var(--foreground)" }}>{a.label}</div>
                  <p className="text-xs leading-relaxed" style={{ color: "#475569" }}>{a.desc}</p>
                </div>
              ))}
            </div>
            <div
              className="rounded-xl p-5 flex items-center justify-between"
              style={{ background: "rgba(37,99,235,0.06)", border: "1px solid rgba(37,99,235,0.2)" }}
            >
              <div>
                <div className="text-sm font-semibold mb-0.5" style={{ color: "var(--foreground)" }}>View full AI decision history and override rates</div>
                <div className="text-xs" style={{ color: "#475569" }}>Track accuracy, override frequency, and per-analyst performance metrics.</div>
              </div>
              <Button size="sm" onClick={() => setLocation("/ai-analysts")}>
                AI Dashboard <ChevronRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {/* ── System Health ── */}
        {tab === "health" && (
          <div>
            {/* Compliance Report Trigger */}
            {(() => {
              const sendReportMut = trpc.system.sendComplianceReport.useMutation();
              return (
                <div className="rounded-xl p-4 mb-5 flex items-center justify-between"
                  style={{ background: "rgba(37,99,235,0.07)", border: "1px solid rgba(37,99,235,0.2)" }}>
                  <div>
                    <div className="text-sm font-semibold" style={{ color: "#93c5fd" }}>Monthly Compliance Report</div>
                    <div className="text-xs mt-0.5" style={{ color: "var(--muted-foreground)" }}>Auto-sends on the 1st of each month at 08:00 UTC. Click to send now.</div>
                    {sendReportMut.data && (
                      <div className="text-xs mt-1" style={{ color: "#34d399" }}>
                        ✓ Sent to {sendReportMut.data.sent} admin{sendReportMut.data.sent !== 1 ? "s" : ""} · ISO {sendReportMut.data.complianceRate}% · DORA {sendReportMut.data.doraRate}% · GDPR {sendReportMut.data.gdprRate}%
                      </div>
                    )}
                    {sendReportMut.error && (
                      <div className="text-xs mt-1" style={{ color: "#f87171" }}>Failed: {sendReportMut.error.message}</div>
                    )}
                  </div>
                  <Button size="sm" onClick={() => sendReportMut.mutate()} disabled={sendReportMut.isPending}
                    className="gap-1.5 text-xs" style={{ background: "#2563eb", color: "#fff" }}>
                    <RefreshCw className={`w-3.5 h-3.5 ${sendReportMut.isPending ? "animate-spin" : ""}`} />
                    {sendReportMut.isPending ? "Sending..." : "Send Now"}
                  </Button>
                </div>
              );
            })()}

            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold" style={{ color: "var(--foreground)" }}>System Health</h2>
              <Button size="sm" variant="outline" onClick={fetchHealth} disabled={healthLoading} className="gap-1.5 text-xs">
                <RefreshCw className={`w-3.5 h-3.5 ${healthLoading ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            </div>
            {healthData ? (
              <div className="space-y-3">
                <div
                  className="flex items-center gap-3 rounded-xl px-5 py-4"
                  style={{
                    background: healthData.status === "healthy" ? "rgba(16,185,129,0.08)" : "rgba(245,158,11,0.08)",
                    border: `1px solid ${healthData.status === "healthy" ? "rgba(16,185,129,0.25)" : "rgba(245,158,11,0.25)"}`,
                  }}
                >
                  {healthData.status === "healthy"
                    ? <CheckCircle className="w-5 h-5" style={{ color: "#10b981" }} />
                    : <AlertTriangle className="w-5 h-5" style={{ color: "#f59e0b" }} />
                  }
                  <div>
                    <div className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                      {healthData.status === "healthy" ? "All systems operational" : "Some checks degraded"}
                    </div>
                    <div className="text-xs" style={{ color: "#475569" }}>
                      Last checked: {new Date(healthData.timestamp).toLocaleTimeString()}
                    </div>
                  </div>
                </div>
                {(healthData.checks ?? []).map((check: any) => (
                  <div
                    key={check.name}
                    className="flex items-center justify-between rounded-xl px-5 py-3"
                    style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
                  >
                    <div className="flex items-center gap-3">
                      {check.status === "ok"
                        ? <CheckCircle className="w-4 h-4" style={{ color: "#10b981" }} />
                        : <XCircle className="w-4 h-4" style={{ color: "#ef4444" }} />
                      }
                      <div>
                        <div className="text-sm font-medium" style={{ color: "var(--foreground)" }}>{check.name}</div>
                        {check.message && <div className="text-xs" style={{ color: "#475569" }}>{check.message}</div>}
                      </div>
                    </div>
                    <Badge
                      className="text-xs"
                      style={{
                        background: check.status === "ok" ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.12)",
                        border: `1px solid ${check.status === "ok" ? "rgba(16,185,129,0.3)" : "rgba(239,68,68,0.3)"}`,
                        color: check.status === "ok" ? "#34d399" : "#f87171",
                      }}
                    >
                      {check.status}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <Database className="w-10 h-10 mx-auto mb-3" style={{ color: "#2563eb", opacity: 0.5 }} />
                <div className="text-sm" style={{ color: "#475569" }}>
                  {healthLoading ? "Running health checks..." : "Click Refresh to run health checks"}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── DEMO LEADS TAB ─────────────────────────────────────────────── */}
        {tab === "leads" && (() => {
          const S = { bg: "#060a12", card: "#0d1424", border: "rgba(255,255,255,0.07)", text: "#e2e8f0", muted: "#64748b", accent: "#2563eb" };
          const STATUS_COLORS: Record<string, string> = {
            new: "#3b82f6", contacted: "#f59e0b", converted: "#10b981", closed: "#6b7280",
          };
          const leads = (leadsData as any[]) ?? [];
          const filtered = leadStatusFilter === "all" ? leads : leads.filter((l: any) => l.status === leadStatusFilter);

          const exportCSV = () => {
            const header = "Name,Email,Organisation,Team Size,Message,Status,Submitted";
            const rows = filtered.map((l: any) =>
              `"${l.name}","${l.email}","${l.organisation ?? ""}","${l.teamSize ?? ""}","${(l.message ?? "").replace(/"/g, "'")}","${l.status}","${new Date(l.createdAt).toLocaleDateString()}"`
            );
            const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a"); a.href = url; a.download = "demo_leads.csv"; a.click();
            URL.revokeObjectURL(url);
          };

          return (
            <div className="p-6 space-y-5">
              {/* Header */}
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold" style={{ color: S.text }}>Demo Access Leads</h2>
                  <p className="text-xs mt-0.5" style={{ color: S.muted }}>{leads.length} total lead{leads.length !== 1 ? "s" : ""} captured</p>
                </div>
                <button onClick={exportCSV} className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium" style={{ background: "rgba(37,99,235,0.15)", color: "#60a5fa", border: "1px solid rgba(37,99,235,0.3)" }}>
                  <Download size={12} /> Export CSV
                </button>
              </div>

              {/* Status filter */}
              <div className="flex gap-2 flex-wrap">
                {["all", "new", "contacted", "converted", "closed"].map(s => (
                  <button key={s} onClick={() => setLeadStatusFilter(s)}
                    className="px-3 py-1 rounded-full text-xs font-medium capitalize"
                    style={{
                      background: leadStatusFilter === s ? "rgba(37,99,235,0.2)" : "rgba(255,255,255,0.04)",
                      color: leadStatusFilter === s ? "#60a5fa" : S.muted,
                      border: `1px solid ${leadStatusFilter === s ? "rgba(37,99,235,0.4)" : S.border}`,
                    }}>
                    {s === "all" ? `All (${leads.length})` : `${s.charAt(0).toUpperCase() + s.slice(1)} (${leads.filter((l: any) => l.status === s).length})`}
                  </button>
                ))}
              </div>

              {/* Leads table */}
              {filtered.length === 0 ? (
                <div className="text-center py-16 rounded-xl" style={{ background: S.card, border: `1px solid ${S.border}` }}>
                  <Mail className="w-10 h-10 mx-auto mb-3" style={{ color: S.accent, opacity: 0.4 }} />
                  <p className="text-sm" style={{ color: S.muted }}>No leads yet. Share the demo link to start capturing interest.</p>
                </div>
              ) : (
                <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${S.border}` }}>
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ background: "rgba(255,255,255,0.03)", borderBottom: `1px solid ${S.border}` }}>
                        {["Name", "Email", "Organisation", "Team Size", "Status", "Submitted", "Action"].map(h => (
                          <th key={h} className="text-left px-4 py-2.5 font-semibold" style={{ color: S.muted }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((lead: any, i: number) => (
                        <tr key={lead.id} style={{ borderBottom: i < filtered.length - 1 ? `1px solid ${S.border}` : "none", background: i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.01)" }}>
                          <td className="px-4 py-3 font-medium" style={{ color: S.text }}>{lead.name}</td>
                          <td className="px-4 py-3" style={{ color: "#60a5fa" }}>
                            <a href={`mailto:${lead.email}`} className="hover:underline">{lead.email}</a>
                          </td>
                          <td className="px-4 py-3" style={{ color: S.muted }}>{lead.organisation ?? "—"}</td>
                          <td className="px-4 py-3" style={{ color: S.muted }}>{lead.teamSize ?? "—"}</td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-0.5 rounded-full text-xs font-medium capitalize" style={{ background: `${STATUS_COLORS[lead.status] ?? "#6b7280"}22`, color: STATUS_COLORS[lead.status] ?? "#6b7280", border: `1px solid ${STATUS_COLORS[lead.status] ?? "#6b7280"}44` }}>
                              {lead.status}
                            </span>
                          </td>
                          <td className="px-4 py-3" style={{ color: S.muted }}>{new Date(lead.createdAt).toLocaleDateString()}</td>
                          <td className="px-4 py-3">
                            <select
                              value={lead.status}
                              onChange={e => updateLeadStatus.mutate({ id: lead.id, status: e.target.value as any })}
                              className="text-xs rounded px-2 py-1"
                              style={{ background: "rgba(255,255,255,0.06)", color: S.text, border: `1px solid ${S.border}` }}
                            >
                              <option value="new">New</option>
                              <option value="contacted">Contacted</option>
                              <option value="converted">Converted</option>
                              <option value="closed">Closed</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Message preview for selected lead */}
              {filtered.some((l: any) => l.message) && (
                <div className="rounded-xl p-4 space-y-3" style={{ background: S.card, border: `1px solid ${S.border}` }}>
                  <h3 className="text-xs font-semibold" style={{ color: S.muted }}>MESSAGES FROM LEADS</h3>
                  {filtered.filter((l: any) => l.message).map((lead: any) => (
                    <div key={lead.id} className="p-3 rounded-lg" style={{ background: "rgba(255,255,255,0.03)", border: `1px solid ${S.border}` }}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-xs" style={{ color: S.text }}>{lead.name}</span>
                        <span className="text-xs" style={{ color: S.muted }}>·</span>
                        <span className="text-xs" style={{ color: S.muted }}>{lead.email}</span>
                      </div>
                      <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>{lead.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* ── Certificate Registry ── */}
        {tab === "certificates" && (
          <div className="space-y-6">
            {/* Verify Certificate */}
            <div className="rounded-xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <h2 className="text-base font-semibold mb-3 flex items-center gap-2" style={{ color: "var(--foreground)" }}>
                <ShieldCheck className="w-4 h-4" style={{ color: "#34d399" }} />
                Verify a Certificate
              </h2>
              <div className="flex gap-2">
                <input
                  className="flex-1 px-3 py-2 rounded-lg text-sm"
                  style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--foreground)" }}
                  placeholder="Enter certificate ID (e.g. CERT-abc123)"
                  value={verifyId}
                  onChange={e => { setVerifyId(e.target.value); setVerifyResult(null); }}
                />
                <Button size="sm" disabled={verifyLoading || !verifyId.trim()} onClick={async () => {
                  setVerifyLoading(true);
                  try {
                    const res = await fetch(`/api/trpc/certificates.verify?input=${encodeURIComponent(JSON.stringify({ json: { certId: verifyId.trim() } }))}`);
                    const json = await res.json();
                    setVerifyResult(json?.result?.data?.json ?? json?.result?.data ?? null);
                  } catch { setVerifyResult({ valid: false }); }
                  finally { setVerifyLoading(false); }
                }} style={{ background: "#2563eb", color: "#fff" }}>
                  {verifyLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  Verify
                </Button>
              </div>
              {verifyResult && (
                <div className="mt-3 p-3 rounded-lg" style={{
                  background: verifyResult.valid ? "rgba(52,211,153,0.08)" : "rgba(248,113,113,0.08)",
                  border: `1px solid ${verifyResult.valid ? "rgba(52,211,153,0.3)" : "rgba(248,113,113,0.3)"}`
                }}>
                  {verifyResult.valid ? (
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4" style={{ color: "#34d399" }} />
                        <span className="text-sm font-semibold" style={{ color: "#34d399" }}>Valid Certificate</span>
                      </div>
                      <div className="text-xs space-y-0.5" style={{ color: "var(--muted-foreground)" }}>
                        <div><span style={{ color: "var(--muted-foreground)" }}>Holder:</span> {verifyResult.cert?.user_name ?? '—'}</div>
                        <div><span style={{ color: "var(--muted-foreground)" }}>Module:</span> {verifyResult.cert?.module_title ?? verifyResult.cert?.module_id ?? '—'}</div>
                        <div><span style={{ color: "var(--muted-foreground)" }}>Issued:</span> {verifyResult.cert?.issued_at ? new Date(verifyResult.cert.issued_at).toLocaleDateString() : '—'}</div>
                        <div><span style={{ color: "var(--muted-foreground)" }}>Certificate ID:</span> {verifyResult.cert?.cert_id ?? '—'}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <XCircle className="w-4 h-4" style={{ color: "#f87171" }} />
                      <span className="text-sm" style={{ color: "#f87171" }}>Certificate not found or has been revoked.</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* All Certificates */}
            <div className="rounded-xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold flex items-center gap-2" style={{ color: "var(--foreground)" }}>
                  <Award className="w-4 h-4" style={{ color: "#f59e0b" }} />
                  Certificate Registry
                  {certsData && <Badge className="ml-1 text-xs" style={{ background: "rgba(245,158,11,0.15)", color: "#f59e0b", border: "1px solid rgba(245,158,11,0.3)" }}>{(certsData as any[]).length}</Badge>}
                </h2>
                <div className="flex items-center gap-2">
                  {certsData && (certsData as any[]).length > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      style={{ borderColor: "rgba(52,211,153,0.3)", color: "#34d399" }}
                      onClick={() => {
                        const rows = certsData as any[];
                        const headers = ["Certificate ID", "Holder", "Email", "Module", "Completed", "Issued", "Status"];
                        const csvRows = rows.map((c: any) => [
                          c.cert_id ?? "",
                          c.user_name ?? "",
                          c.email ?? "",
                          c.module_title ?? c.module_id ?? "",
                          c.completed_at ? new Date(c.completed_at).toLocaleDateString() : "",
                          c.issued_at ? new Date(c.issued_at).toLocaleDateString() : "",
                          c.revoked ? "Revoked" : "Valid",
                        ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(","));
                        const csv = [headers.join(","), ...csvRows].join("\n");
                        const blob = new Blob([csv], { type: "text/csv" });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `certificate-registry-${new Date().toISOString().slice(0,10)}.csv`;
                        a.click();
                        URL.revokeObjectURL(url);
                        toast.success(`Exported ${rows.length} certificates`);
                      }}
                    >
                      <Download className="w-3 h-3 mr-1" /> Export CSV
                    </Button>
                  )}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: "var(--muted-foreground)" }} />
                    <input
                      className="pl-8 pr-3 py-1.5 rounded-lg text-xs"
                      style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--foreground)", width: 200 }}
                      placeholder="Search name or cert ID"
                      value={certSearch}
                      onChange={e => setCertSearch(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              {!certsData ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin" style={{ color: "#2563eb" }} />
                </div>
              ) : (certsData as any[]).length === 0 ? (
                <div className="text-center py-8" style={{ color: "var(--muted-foreground)" }}>
                  <Award className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No certificates issued yet.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
                        {["Certificate ID", "Holder", "Email", "Module", "Completed", "Issued", "Status", ""].map(h => (
                          <th key={h} className="text-left py-2 px-3 font-medium" style={{ color: "var(--muted-foreground)" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(certsData as any[]).map((c: any) => (
                        <tr key={c.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                          <td className="py-2 px-3 font-mono" style={{ color: "#93c5fd" }}>{c.cert_id}</td>
                          <td className="py-2 px-3" style={{ color: "var(--foreground)" }}>{c.user_name ?? '—'}</td>
                          <td className="py-2 px-3" style={{ color: "var(--muted-foreground)" }}>{c.email ?? '—'}</td>
                          <td className="py-2 px-3" style={{ color: "var(--muted-foreground)" }}>{c.module_title ?? c.module_id}</td>
                          <td className="py-2 px-3" style={{ color: "var(--muted-foreground)" }}>{c.completed_at ? new Date(c.completed_at).toLocaleDateString() : '—'}</td>
                          <td className="py-2 px-3" style={{ color: "var(--muted-foreground)" }}>{c.issued_at ? new Date(c.issued_at).toLocaleDateString() : '—'}</td>
                          <td className="py-2 px-3">
                            {c.revoked
                              ? <Badge style={{ background: "rgba(248,113,113,0.15)", color: "#f87171", border: "1px solid rgba(248,113,113,0.3)" }}>Revoked</Badge>
                              : <Badge style={{ background: "rgba(52,211,153,0.15)", color: "#34d399", border: "1px solid rgba(52,211,153,0.3)" }}>Valid</Badge>}
                          </td>
                          <td className="py-2 px-3">
                            {!c.revoked && (
                              revokeId === c.cert_id ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    className="px-2 py-1 rounded text-xs"
                                    style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--foreground)", width: 120 }}
                                    placeholder="Reason"
                                    value={revokeReason}
                                    onChange={e => setRevokeReason(e.target.value)}
                                  />
                                  <Button size="sm" className="text-xs h-6 px-2" style={{ background: "#dc2626", color: "#fff" }}
                                    disabled={revokeCert.isPending || !revokeReason.trim()}
                                    onClick={() => revokeCert.mutate({ certId: c.cert_id, reason: revokeReason })}>
                                    Confirm
                                  </Button>
                                  <Button size="sm" variant="ghost" className="text-xs h-6 px-2" onClick={() => setRevokeId("")}>
                                    Cancel
                                  </Button>
                                </div>
                              ) : (
                                <Button size="sm" variant="ghost" className="text-xs h-6 px-2" style={{ color: "#f87171" }}
                                  onClick={() => { setRevokeId(c.cert_id); setRevokeReason(""); }}>
                                  Revoke
                                </Button>
                              )
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Compliance Report History ── */}
        {tab === "reports" && (
          <div className="space-y-6">
            {/* ── Report Scheduling Panel ──────────────────────────────────────────────────────────── */}
            <div className="rounded-xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <div className="flex items-center gap-2 mb-4">
                <Mail className="w-4 h-4" style={{ color: "#60a5fa" }} />
                <h2 className="text-base font-semibold" style={{ color: "var(--foreground)" }}>Automated Report Scheduling</h2>
                <span className="text-xs ml-2" style={{ color: "var(--muted-foreground)" }}>PDF reports emailed automatically on schedule</span>
              </div>
              {!scheduleConfig ? (
                <div className="flex items-center gap-2 py-3"><Loader2 className="w-4 h-4 animate-spin" style={{ color: "#3b82f6" }} /><span className="text-xs" style={{ color: "var(--muted-foreground)" }}>Loading...</span></div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(scheduleConfig as any[]).map((cfg: any) => {
                    const key = cfg.reportType as string;
                    const edit = scheduleEdits[key] ?? { enabled: cfg.enabled === 1, recipients: cfg.recipients ?? '' };
                    const isDirty = edit.enabled !== (cfg.enabled === 1) || edit.recipients !== (cfg.recipients ?? '');
                    return (
                      <div key={key} className="rounded-lg p-4" style={{ background: "rgba(255,255,255,0.03)", border: `1px solid ${edit.enabled ? 'rgba(30,144,255,0.3)' : 'rgba(255,255,255,0.07)'}` }}>
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold capitalize" style={{ color: "var(--foreground)" }}>{key} Report</span>
                            <span className="text-xs px-2 py-0.5 rounded" style={{ background: edit.enabled ? 'rgba(30,144,255,0.15)' : 'rgba(255,255,255,0.05)', color: edit.enabled ? '#60a5fa' : '#64748b' }}>
                              {edit.enabled ? 'Enabled' : 'Disabled'}
                            </span>
                          </div>
                          <button
                            className="text-xs px-2 py-1 rounded transition-all"
                            style={{ background: edit.enabled ? 'rgba(239,68,68,0.1)' : 'rgba(30,144,255,0.1)', color: edit.enabled ? '#f87171' : '#60a5fa', border: `1px solid ${edit.enabled ? 'rgba(239,68,68,0.3)' : 'rgba(30,144,255,0.3)'}` }}
                            onClick={() => setScheduleEdits(prev => ({ ...prev, [key]: { ...edit, enabled: !edit.enabled } }))}
                          >
                            {edit.enabled ? 'Disable' : 'Enable'}
                          </button>
                        </div>
                        <div className="text-xs mb-1" style={{ color: "var(--muted-foreground)" }}>
                          {key === 'weekly' ? 'Sent every Monday at 08:00 UTC' : 'Sent on the 1st of each month at 08:00 UTC'}
                        </div>
                        <div className="mt-3">
                          <label className="text-xs block mb-1" style={{ color: "var(--muted-foreground)" }}>Recipients (comma-separated emails)</label>
                          <textarea
                            className="w-full rounded px-2 py-1.5 text-xs resize-none"
                            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--foreground)", outline: 'none', minHeight: 48 }}
                            placeholder="analyst@company.com, manager@company.com"
                            value={edit.recipients}
                            onChange={e => setScheduleEdits(prev => ({ ...prev, [key]: { ...edit, recipients: e.target.value } }))}
                          />
                          {!edit.recipients.trim() && (
                            <p className="text-xs mt-1" style={{ color: "#f59e0b" }}>No recipients configured — report will be sent as a platform notification to the owner.</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-3">
                          <Button
                            size="sm"
                            className="h-7 text-xs"
                            disabled={!isDirty || updateScheduleMut.isPending}
                            style={{ background: isDirty ? 'rgba(30,144,255,0.2)' : 'rgba(255,255,255,0.05)', color: isDirty ? '#60a5fa' : '#475569', border: `1px solid ${isDirty ? 'rgba(30,144,255,0.4)' : 'rgba(255,255,255,0.1)'}` }}
                            onClick={() => updateScheduleMut.mutate({ reportType: key as 'weekly' | 'monthly', enabled: edit.enabled, recipients: edit.recipients })}
                          >
                            {updateScheduleMut.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Save'}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs gap-1"
                            disabled={triggerReportMut.isPending}
                            style={{ borderColor: 'rgba(52,211,153,0.3)', color: '#34d399', background: 'rgba(52,211,153,0.08)' }}
                            onClick={() => triggerReportMut.mutate({ reportType: key as 'weekly' | 'monthly' })}
                          >
                            {triggerReportMut.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <><Zap className="w-3 h-3" /> Send Now</>}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ── Compliance Report History ──────────────────────────────────────────────────────────── */}
            <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold flex items-center gap-2" style={{ color: "var(--foreground)" }}>
                <History className="w-4 h-4" style={{ color: "#60a5fa" }} />
                Compliance Report History
              </h2>
              <div className="flex items-center gap-3">
                <span className="text-xs" style={{ color: "var(--muted-foreground)" }}>Auto-generated on the 1st of each month · Manual triggers logged here too</span>
                {reportsData && (reportsData as any[]).length > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs gap-1.5"
                    style={{ borderColor: "rgba(96,165,250,0.3)", color: "#60a5fa", background: "rgba(96,165,250,0.08)" }}
                    onClick={() => {
                      const rows = reportsData as any[];
                      const headers = ["Report Month","ISO Rate","DORA Rate","GDPR Rate","Open Findings","Overdue CAs","Triggered By","Generated At"];
                      const csvRows = rows.map((r: any) => [
                        r.report_month,
                        r.iso_rate ?? 0,
                        r.dora_rate ?? 0,
                        r.gdpr_rate ?? 0,
                        r.open_findings ?? 0,
                        r.overdue_cas ?? 0,
                        r.triggered_by?.startsWith('manual:') ? `Manual - ${r.triggered_by.replace('manual:','')}` : 'Scheduled',
                        new Date(r.created_at).toLocaleString(),
                      ]);
                      const csv = [headers, ...csvRows].map(row =>
                        row.map((v: any) => `"${String(v).replace(/"/g,'""')}"`).join(",")
                      ).join("\n");
                      const blob = new Blob([csv], { type: "text/csv" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `compliance-report-history-${new Date().toISOString().slice(0,10)}.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <Download className="w-3 h-3" /> Export CSV
                  </Button>
                )}
              </div>
            </div>

            {/* 6-Month Trend Chart */}
            {reportsData && (reportsData as any[]).length >= 2 && (() => {
              // Take the most recent 6 reports, oldest first for the chart
              const chartData = [...(reportsData as any[])].slice(0, 6).reverse();
              const labels = chartData.map((r: any) => r.report_month);
              const isoRates = chartData.map((r: any) => r.iso_rate ?? 0);
              const doraRates = chartData.map((r: any) => r.dora_rate ?? 0);
              const gdprRates = chartData.map((r: any) => r.gdpr_rate ?? 0);
              return (
                <div className="rounded-xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold flex items-center gap-2" style={{ color: "var(--foreground)" }}>
                      <TrendingUp className="w-4 h-4" style={{ color: "#60a5fa" }} />
                      Compliance Trend — Last {chartData.length} Reports
                    </h3>
                    <div className="flex items-center gap-4 text-xs">
                      <span className="flex items-center gap-1"><span className="w-3 h-0.5 inline-block rounded" style={{ background: "#60a5fa" }}></span><span style={{ color: "var(--muted-foreground)" }}>ISO 27001</span></span>
                      <span className="flex items-center gap-1"><span className="w-3 h-0.5 inline-block rounded" style={{ background: "#34d399" }}></span><span style={{ color: "var(--muted-foreground)" }}>DORA</span></span>
                      <span className="flex items-center gap-1"><span className="w-3 h-0.5 inline-block rounded" style={{ background: "#f59e0b" }}></span><span style={{ color: "var(--muted-foreground)" }}>GDPR</span></span>
                    </div>
                  </div>
                  {/* SVG sparkline chart — dots are clickable to scroll to the report */}
                  <p className="text-xs mb-2" style={{ color: "#475569" }}>Click any data point to jump to that report below.</p>
                  <ComplianceTrendChart
                    labels={labels}
                    isoRates={isoRates}
                    doraRates={doraRates}
                    gdprRates={gdprRates}
                    onDotClick={(i) => {
                      const report = chartData[i];
                      if (!report) return;
                      setExpandedReport(report.id);
                      setTimeout(() => {
                        document.getElementById(`report-${report.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }, 50);
                    }}
                  />
                </div>
              );
            })()}

            {!reportsData ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-5 h-5 animate-spin" style={{ color: "#2563eb" }} />
              </div>
            ) : (reportsData as any[]).length === 0 ? (
              <div className="text-center py-12" style={{ color: "var(--muted-foreground)" }}>
                <History className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">No compliance reports generated yet.</p>
                <p className="text-xs mt-1">Reports are auto-sent on the 1st of each month, or trigger one manually from the System Health tab.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {(reportsData as any[]).map((r: any) => (
                  <div key={r.id} id={`report-${r.id}`} className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.07)" }}>
                    <button
                      className="w-full flex items-center justify-between px-5 py-3 text-left"
                      style={{ background: expandedReport === r.id ? "rgba(37,99,235,0.08)" : "rgba(255,255,255,0.02)" }}
                      onClick={() => setExpandedReport(expandedReport === r.id ? null : r.id)}
                    >
                      <div className="flex items-center gap-6">
                        <div>
                          <div className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>{r.report_month}</div>
                          <div className="text-xs mt-0.5" style={{ color: "var(--muted-foreground)" }}>
                            {r.triggered_by?.startsWith('manual:') ? `Manual — ${r.triggered_by.replace('manual:', '')}` : 'Scheduled'}
                            {' · '}{new Date(r.created_at).toLocaleString()}
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          {[
                            { label: "ISO", val: r.iso_rate, good: 80 },
                            { label: "DORA", val: r.dora_rate, good: 80 },
                            { label: "GDPR", val: r.gdpr_rate, good: 80 },
                          ].map(m => (
                            <div key={m.label} className="text-center">
                              <div className="text-xs font-bold" style={{ color: m.val >= m.good ? "#34d399" : m.val >= 60 ? "#f59e0b" : "#f87171" }}>{m.val ?? 0}%</div>
                              <div className="text-xs" style={{ color: "var(--muted-foreground)" }}>{m.label}</div>
                            </div>
                          ))}
                          <div className="text-center">
                            <div className="text-xs font-bold" style={{ color: (r.open_findings ?? 0) > 0 ? "#f59e0b" : "#34d399" }}>{r.open_findings ?? 0}</div>
                            <div className="text-xs" style={{ color: "var(--muted-foreground)" }}>Open</div>
                          </div>
                          <div className="text-center">
                            <div className="text-xs font-bold" style={{ color: (r.overdue_cas ?? 0) > 0 ? "#f87171" : "#34d399" }}>{r.overdue_cas ?? 0}</div>
                            <div className="text-xs" style={{ color: "var(--muted-foreground)" }}>Overdue</div>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge style={{ background: "rgba(37,99,235,0.15)", color: "#60a5fa", border: "1px solid rgba(37,99,235,0.3)", fontSize: 10 }}>
                          Sent to {r.sent_to}
                        </Badge>
                        {expandedReport === r.id ? <ChevronUp className="w-4 h-4" style={{ color: "var(--muted-foreground)" }} /> : <ChevronDown className="w-4 h-4" style={{ color: "var(--muted-foreground)" }} />}
                      </div>
                    </button>
                    {expandedReport === r.id && (
                      <div className="px-5 py-4" style={{ background: "rgba(255,255,255,0.02)", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                          {[
                            { label: "ISO 27001", value: `${r.iso_rate ?? 0}%`, color: r.iso_rate >= 80 ? "#34d399" : r.iso_rate >= 60 ? "#f59e0b" : "#f87171" },
                            { label: "DORA", value: `${r.dora_rate ?? 0}%`, color: r.dora_rate >= 80 ? "#34d399" : r.dora_rate >= 60 ? "#f59e0b" : "#f87171" },
                            { label: "GDPR", value: `${r.gdpr_rate ?? 0}%`, color: r.gdpr_rate >= 80 ? "#34d399" : r.gdpr_rate >= 60 ? "#f59e0b" : "#f87171" },
                            { label: "Open Findings", value: r.open_findings ?? 0, color: (r.open_findings ?? 0) > 0 ? "#f59e0b" : "#34d399" },
                            { label: "Overdue CAs", value: r.overdue_cas ?? 0, color: (r.overdue_cas ?? 0) > 0 ? "#f87171" : "#34d399" },
                          ].map(m => (
                            <div key={m.label} className="rounded-lg p-3" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
                              <div className="text-lg font-bold" style={{ color: m.color }}>{m.value}</div>
                              <div className="text-xs mt-0.5" style={{ color: "var(--muted-foreground)" }}>{m.label}</div>
                            </div>
                          ))}
                        </div>
                        <div className="mt-3 text-xs" style={{ color: "var(--muted-foreground)" }}>
                          Triggered by: <span style={{ color: "var(--muted-foreground)" }}>{r.triggered_by}</span>
                          {' · '} Generated: <span style={{ color: "var(--muted-foreground)" }}>{new Date(r.created_at).toLocaleString()}</span>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
