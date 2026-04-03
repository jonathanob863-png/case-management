import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { useEffect, useState } from "react";
import {
  Shield, Users, Activity, Bot, Building2, AlertTriangle,
  CheckCircle, XCircle, RefreshCw, Settings, TrendingUp,
  Clock, Zap, Database, Eye, Lock, ChevronRight, BarChart2,
  UserCheck, Globe, FileText, ShieldAlert, LogIn, LogOut,
  FileDown, Gavel, ChevronDown, ChevronUp, Loader2, Mail,
  Download, Filter, Star
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

type Tab = "overview" | "users" | "tenants" | "ai" | "health" | "leads";

// ── Per-user Security History Panel ──────────────────────────────────────────
function UserSecurityHistory({ openId, name }: { openId: string; name: string }) {
  const historyQ = trpc.siemEvents.userHistory.useQuery({ actor_id: openId, limit: 20 });
  const events = (historyQ.data as any)?.events ?? [];
  const summary = (historyQ.data as any)?.summary ?? {};

  const EVENT_ICONS: Record<string, React.ReactNode> = {
    "auth.login": <LogIn size={11} className="text-green-400" />,
    "auth.logout": <LogOut size={11} className="text-gray-400" />,
    "auth.failure": <XCircle size={11} className="text-red-400" />,
    "data.export": <FileDown size={11} className="text-blue-400" />,
    "mlro.decision": <Gavel size={11} className="text-teal-400" />,
  };

  const SEV_COLOR: Record<string, string> = {
    info: "#94a3b8", low: "#60a5fa", medium: "#fbbf24",
    high: "#fb923c", critical: "#f87171",
  };

  return (
    <div className="mt-3 border-t pt-3 px-5 pb-4" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
      <div className="flex items-center gap-2 mb-3">
        <ShieldAlert size={13} style={{ color: "#94a3b8" }} />
        <span className="text-xs font-semibold" style={{ color: "#94a3b8" }}>Security History — {name}</span>
      </div>
      {/* Summary row */}
      <div className="flex flex-wrap gap-5 mb-3">
        {[
          { label: "Total", value: summary.total, color: "#94a3b8" },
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
            <div className="text-xs" style={{ color: "#94a3b8" }}>{new Date(summary.last_seen).toLocaleString()}</div>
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
              <span>{EVENT_ICONS[ev.event_type] ?? <ShieldAlert size={11} style={{ color: "#64748b" }} />}</span>
              <span className="font-mono" style={{ color: "#e2e8f0" }}>{ev.event_type}</span>
              <span style={{ color: SEV_COLOR[ev.severity] ?? "#94a3b8" }}>[{ev.severity}]</span>
              <span className="truncate max-w-xs" style={{ color: "#64748b" }}>{ev.action ?? ev.resource ?? ""}</span>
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
  const { data: config } = trpc.system.deploymentConfig.useQuery();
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
          <h2 className="text-sm font-semibold" style={{ color: "#e2e8f0" }}>First-Run Setup Checklist</h2>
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
    undefined,
    { enabled: tab === "users" || tab === "overview" }
  );

  const [leadStatusFilter, setLeadStatusFilter] = useState<string>("all");
  const { data: leadsData, refetch: refetchLeads } = trpc.demo.listLeads.useQuery(
    undefined,
    { enabled: tab === "leads" }
  );
  const updateLeadStatus = trpc.demo.updateLeadStatus.useMutation({
    onSuccess: () => { toast.success("Lead status updated"); refetchLeads(); },
    onError: (e) => toast.error(e.message),
  });

  const updateRole = trpc.admin.updateUserRole.useMutation({
    onSuccess: () => toast.success("Role updated"),
    onError: (e) => toast.error(e.message),
  });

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
        color: "#e2e8f0",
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
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #7c3aed, #2563eb)" }}
          >
            <Shield className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-widest" style={{ fontFamily: "'Sora', sans-serif", letterSpacing: "0.15em" }}>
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
            style={{ color: "#64748b" }}
          >
            Back to Hub
          </Button>
        </div>
      </header>

      {/* Page header */}
      <div className="px-8 pt-8 pb-4">
        <h1 className="text-2xl font-bold mb-1" style={{ fontFamily: "'Sora', sans-serif" }}>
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
                    <div className="text-2xl font-bold" style={{ color: m.color, fontFamily: "'Sora', sans-serif" }}>
                      {m.value}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick links */}
            <div>
              <h2 className="text-sm font-semibold mb-3" style={{ color: "#94a3b8" }}>Administration Tools</h2>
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
                      <div className="text-sm font-semibold mb-1" style={{ color: "#e2e8f0" }}>{link.label}</div>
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
                  <h2 className="text-sm font-semibold" style={{ color: "#94a3b8" }}>Recent Users</h2>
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
                          <div className="text-sm font-medium" style={{ color: "#e2e8f0" }}>{u.name}</div>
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
              <h2 className="text-base font-semibold" style={{ color: "#e2e8f0" }}>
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
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "#e2e8f0" }}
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
                        <div className="text-sm font-medium" style={{ color: "#e2e8f0" }}>{u.name}</div>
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
                          color: "#e2e8f0",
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
              <h2 className="text-base font-semibold" style={{ color: "#e2e8f0" }}>Tenant Management</h2>
              <Button size="sm" onClick={() => setLocation("/saas-admin")} className="text-xs gap-1.5">
                <Building2 className="w-3.5 h-3.5" /> Open SaaS Admin
              </Button>
            </div>
            <div
              className="rounded-xl p-8 text-center"
              style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
            >
              <Building2 className="w-10 h-10 mx-auto mb-3" style={{ color: "#9c5fff" }} />
              <div className="text-sm font-semibold mb-1" style={{ color: "#e2e8f0" }}>Full Tenant Management</div>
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
              <h2 className="text-base font-semibold" style={{ color: "#e2e8f0" }}>AI Analyst Engine</h2>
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
                  <div className="text-xs font-semibold mb-2" style={{ color: "#e2e8f0" }}>{a.label}</div>
                  <p className="text-xs leading-relaxed" style={{ color: "#475569" }}>{a.desc}</p>
                </div>
              ))}
            </div>
            <div
              className="rounded-xl p-5 flex items-center justify-between"
              style={{ background: "rgba(37,99,235,0.06)", border: "1px solid rgba(37,99,235,0.2)" }}
            >
              <div>
                <div className="text-sm font-semibold mb-0.5" style={{ color: "#e2e8f0" }}>View full AI decision history and override rates</div>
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
                    <div className="text-xs mt-0.5" style={{ color: "#64748b" }}>Auto-sends on the 1st of each month at 08:00 UTC. Click to send now.</div>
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
              <h2 className="text-base font-semibold" style={{ color: "#e2e8f0" }}>System Health</h2>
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
                    <div className="text-sm font-semibold" style={{ color: "#e2e8f0" }}>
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
                        <div className="text-sm font-medium" style={{ color: "#e2e8f0" }}>{check.name}</div>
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
                      <p className="text-xs" style={{ color: "#94a3b8" }}>{lead.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

      </div>
    </div>
  );
}
