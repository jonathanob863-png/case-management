/**
 * McpSecurity.tsx
 *
 * MCP Security Controls — zero-trust access control for AI connections.
 * Tabs: Dashboard, Connections, Policies, Audit Log
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Shield, ShieldAlert, ShieldCheck, Activity, Plug, FileKey, Eye,
  Plus, Trash2, Pause, Play, RefreshCw, Search, AlertTriangle,
  Lock, Unlock, Server, Zap, ChevronDown, ChevronUp, X
} from "lucide-react";
import { toast } from "sonner";
import { STALE_STABLE } from "../lib/queryConfig";

// ─── helpers ──────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  paused: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  revoked: "bg-red-500/20 text-red-400 border-red-500/30",
  pending_review: "bg-blue-500/20 text-blue-400 border-blue-500/30",
};

const HEALTH_COLORS: Record<string, string> = {
  healthy: "text-emerald-400",
  degraded: "text-amber-400",
  unreachable: "text-red-400",
  unknown: "text-muted-foreground",
};

const CLASSIFICATION_COLORS: Record<string, string> = {
  public: "bg-green-500/20 text-green-400",
  internal: "bg-blue-500/20 text-blue-400",
  confidential: "bg-amber-500/20 text-amber-400",
  pii: "bg-red-500/20 text-red-400",
  restricted: "bg-purple-500/20 text-purple-400",
};

const RISK_COLOR = (score: number) =>
  score >= 75 ? "text-red-400" : score >= 50 ? "text-amber-400" : "text-emerald-400";

type Tab = "dashboard" | "connections" | "policies" | "audit";

// ─── component ────────────────────────────────────────────────────────────

export default function McpSecurity() {
  const [tab, setTab] = useState<Tab>("dashboard");
  const [search, setSearch] = useState("");
  const [showAddConn, setShowAddConn] = useState(false);
  const [showAddPolicy, setShowAddPolicy] = useState(false);
  const [selectedConnId, setSelectedConnId] = useState<number | null>(null);

  const TABS: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: "dashboard", label: "Dashboard", icon: <Shield size={14} /> },
    { key: "connections", label: "Connections", icon: <Plug size={14} /> },
    { key: "policies", label: "Policies", icon: <FileKey size={14} /> },
    { key: "audit", label: "Audit Log", icon: <Eye size={14} /> },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <ShieldAlert size={22} className="text-primary" />
            MCP Security Controls
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Zero-trust access control for AI connections to external data sources
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border pb-0">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === t.key
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === "dashboard" && <DashboardTab />}
      {tab === "connections" && (
        <ConnectionsTab
          search={search}
          setSearch={setSearch}
          showAdd={showAddConn}
          setShowAdd={setShowAddConn}
        />
      )}
      {tab === "policies" && (
        <PoliciesTab
          showAdd={showAddPolicy}
          setShowAdd={setShowAddPolicy}
          selectedConnId={selectedConnId}
          setSelectedConnId={setSelectedConnId}
        />
      )}
      {tab === "audit" && <AuditTab />}
    </div>
  );
}

// ─── Dashboard Tab ────────────────────────────────────────────────────────

function DashboardTab() {
  const { data, isLoading } = trpc.mcpSecurity.getDashboardStats.useQuery(undefined, { staleTime: STALE_STABLE });

  if (isLoading) return <div className="flex justify-center py-12"><RefreshCw size={20} className="animate-spin text-muted-foreground" /></div>;
  if (!data) return null;

  const kpis = [
    { label: "Total Connections", value: data.totalConnections, icon: <Plug size={18} />, color: "text-primary" },
    { label: "Active", value: data.activeConnections, icon: <ShieldCheck size={18} />, color: "text-emerald-400" },
    { label: "High Risk", value: data.highRiskConnections, icon: <AlertTriangle size={18} />, color: "text-red-400" },
    { label: "Blocked (24h)", value: data.blockedToday, icon: <Lock size={18} />, color: "text-amber-400" },
    { label: "Requests (24h)", value: data.totalRequests24h, icon: <Activity size={18} />, color: "text-blue-400" },
  ];

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-5 gap-3">
        {kpis.map(k => (
          <div key={k.label} className="bg-card border border-border rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <span className={k.color}>{k.icon}</span>
            </div>
            <div className="text-2xl font-bold text-foreground">{k.value}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{k.label}</div>
          </div>
        ))}
      </div>

      {/* Classification & Status Breakdown */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-lg p-4">
          <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
            <Shield size={14} className="text-primary" /> By Data Classification
          </h3>
          <div className="space-y-2">
            {(data.byClassification ?? []).map((c: any) => (
              <div key={c.dataClassification} className="flex items-center justify-between">
                <Badge className={`${CLASSIFICATION_COLORS[c.dataClassification] || ""} text-xs`}>
                  {c.dataClassification?.toUpperCase()}
                </Badge>
                <span className="text-sm font-mono text-foreground">{Number(c.cnt)}</span>
              </div>
            ))}
            {(data.byClassification ?? []).length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">No connections configured</p>
            )}
          </div>
        </div>

        <div className="bg-card border border-border rounded-lg p-4">
          <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
            <Activity size={14} className="text-primary" /> By Status
          </h3>
          <div className="space-y-2">
            {(data.byStatus ?? []).map((s: any) => (
              <div key={s.status} className="flex items-center justify-between">
                <Badge className={`${STATUS_COLORS[s.status] || ""} text-xs border`}>
                  {s.status?.replace("_", " ").toUpperCase()}
                </Badge>
                <span className="text-sm font-mono text-foreground">{Number(s.cnt)}</span>
              </div>
            ))}
            {(data.byStatus ?? []).length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">No connections configured</p>
            )}
          </div>
        </div>
      </div>

      {/* Zero Trust Principles */}
      <div className="bg-card border border-border rounded-lg p-4">
        <h3 className="text-sm font-semibold text-foreground mb-3">Zero-Trust Principles Applied</h3>
        <div className="grid grid-cols-3 gap-3">
          {[
            { icon: <Lock size={16} />, title: "Verify Explicitly", desc: "Every AI connection authenticated and authorised per request" },
            { icon: <Shield size={16} />, title: "Least Privilege", desc: "Connections scoped to minimum required data classification" },
            { icon: <Eye size={16} />, title: "Assume Breach", desc: "All access logged, anomalies flagged, connections auto-revoked on violation" },
          ].map(p => (
            <div key={p.title} className="flex gap-2">
              <span className="text-primary mt-0.5">{p.icon}</span>
              <div>
                <div className="text-xs font-semibold text-foreground">{p.title}</div>
                <div className="text-xs text-muted-foreground">{p.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Connections Tab ──────────────────────────────────────────────────────

function ConnectionsTab({
  search, setSearch, showAdd, setShowAdd,
}: {
  search: string; setSearch: (s: string) => void;
  showAdd: boolean; setShowAdd: (b: boolean) => void;
}) {
  const utils = trpc.useUtils();
  const { data: connections, isLoading } = trpc.mcpSecurity.listConnections.useQuery(undefined, { staleTime: STALE_STABLE });
  const updateStatus = trpc.mcpSecurity.updateConnectionStatus.useMutation({
    onSuccess: () => { utils.mcpSecurity.listConnections.invalidate(); toast.success("Status updated"); },
  });
  const deleteConn = trpc.mcpSecurity.deleteConnection.useMutation({
    onSuccess: () => { utils.mcpSecurity.listConnections.invalidate(); toast.success("Connection removed"); },
  });
  const healthCheck = trpc.mcpSecurity.runHealthCheck.useMutation({
    onSuccess: (d) => { utils.mcpSecurity.listConnections.invalidate(); toast.success(`Health: ${d.status}`); },
  });

  const filtered = useMemo(() => {
    if (!connections) return [];
    if (!search) return connections;
    const q = search.toLowerCase();
    return connections.filter((c: any) =>
      c.name?.toLowerCase().includes(q) || c.provider?.toLowerCase().includes(q) || c.endpoint?.toLowerCase().includes(q)
    );
  }, [connections, search]);

  // Add form state
  const [form, setForm] = useState({
    name: "", provider: "custom", endpoint: "", authType: "api_key" as const,
    dataClassification: "internal" as const, description: "", maxRequestsPerMin: 60,
  });
  const createConn = trpc.mcpSecurity.createConnection.useMutation({
    onSuccess: () => {
      utils.mcpSecurity.listConnections.invalidate();
      toast.success("Connection added");
      setShowAdd(false);
      setForm({ name: "", provider: "custom", endpoint: "", authType: "api_key", dataClassification: "internal", description: "", maxRequestsPerMin: 60 });
    },
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search connections..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 h-8 text-sm"
          />
        </div>
        <Button size="sm" onClick={() => setShowAdd(!showAdd)}>
          <Plus size={14} className="mr-1" /> Add Connection
        </Button>
      </div>

      {/* Add Form */}
      {showAdd && (
        <div className="bg-card border border-border rounded-lg p-4 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">New MCP Connection</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">Name</label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="h-8 text-sm" placeholder="e.g. OSINT Feed API" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Provider</label>
              <Input value={form.provider} onChange={e => setForm(f => ({ ...f, provider: e.target.value }))} className="h-8 text-sm" placeholder="e.g. Recorded Future" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Endpoint URL</label>
              <Input value={form.endpoint} onChange={e => setForm(f => ({ ...f, endpoint: e.target.value }))} className="h-8 text-sm" placeholder="https://api.example.com/v1" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Auth Type</label>
              <select
                value={form.authType}
                onChange={e => setForm(f => ({ ...f, authType: e.target.value as any }))}
                className="w-full h-8 text-sm bg-background border border-border rounded px-2"
              >
                <option value="api_key">API Key</option>
                <option value="oauth2">OAuth 2.0</option>
                <option value="bearer">Bearer Token</option>
                <option value="mtls">mTLS</option>
                <option value="none">None</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Data Classification</label>
              <select
                value={form.dataClassification}
                onChange={e => setForm(f => ({ ...f, dataClassification: e.target.value as any }))}
                className="w-full h-8 text-sm bg-background border border-border rounded px-2"
              >
                <option value="public">Public</option>
                <option value="internal">Internal</option>
                <option value="confidential">Confidential</option>
                <option value="pii">PII</option>
                <option value="restricted">Restricted</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Rate Limit (req/min)</label>
              <Input type="number" value={form.maxRequestsPerMin} onChange={e => setForm(f => ({ ...f, maxRequestsPerMin: Number(e.target.value) }))} className="h-8 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Description</label>
            <Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="h-8 text-sm" placeholder="What data does this connection access?" />
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" size="sm" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button size="sm" onClick={() => createConn.mutate(form)} disabled={!form.name || !form.endpoint || createConn.isPending}>
              {createConn.isPending ? <RefreshCw size={12} className="animate-spin mr-1" /> : <Plus size={12} className="mr-1" />}
              Create
            </Button>
          </div>
        </div>
      )}

      {/* Connections List */}
      {isLoading ? (
        <div className="flex justify-center py-8"><RefreshCw size={18} className="animate-spin text-muted-foreground" /></div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">
          {search ? "No connections match your search" : "No MCP connections configured. Click 'Add Connection' to get started."}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((c: any) => (
            <div key={c.id} className="bg-card border border-border rounded-lg p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${c.status === "active" ? "bg-emerald-400" : c.status === "paused" ? "bg-amber-400" : c.status === "revoked" ? "bg-red-400" : "bg-blue-400"}`} />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-foreground">{c.name}</span>
                      <Badge variant="outline" className="text-xs">{c.provider}</Badge>
                      <Badge className={`${CLASSIFICATION_COLORS[c.dataClassification] || ""} text-xs`}>
                        {c.dataClassification?.toUpperCase()}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-3">
                      <span className="font-mono">{c.endpoint}</span>
                      <span>Auth: {c.authType?.replace("_", " ")}</span>
                      <span className={HEALTH_COLORS[c.healthStatus] || ""}>
                        {c.healthStatus === "healthy" ? "● Healthy" : c.healthStatus === "degraded" ? "◐ Degraded" : c.healthStatus === "unreachable" ? "○ Unreachable" : "? Unknown"}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="text-right mr-2">
                    <div className={`text-sm font-bold ${RISK_COLOR(c.riskScore)}`}>{c.riskScore}</div>
                    <div className="text-xs text-muted-foreground">Risk</div>
                  </div>
                  <Button
                    variant="outline" size="sm"
                    onClick={() => healthCheck.mutate({ id: c.id })}
                    disabled={healthCheck.isPending}
                  >
                    <Zap size={12} />
                  </Button>
                  {c.status === "active" ? (
                    <Button variant="outline" size="sm" onClick={() => updateStatus.mutate({ id: c.id, status: "paused" })}>
                      <Pause size={12} />
                    </Button>
                  ) : c.status === "paused" ? (
                    <Button variant="outline" size="sm" onClick={() => updateStatus.mutate({ id: c.id, status: "active" })}>
                      <Play size={12} />
                    </Button>
                  ) : null}
                  <Button variant="outline" size="sm" className="text-red-400 hover:text-red-300" onClick={() => deleteConn.mutate({ id: c.id })}>
                    <Trash2 size={12} />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Policies Tab ─────────────────────────────────────────────────────────

function PoliciesTab({
  showAdd, setShowAdd, selectedConnId, setSelectedConnId,
}: {
  showAdd: boolean; setShowAdd: (b: boolean) => void;
  selectedConnId: number | null; setSelectedConnId: (id: number | null) => void;
}) {
  const utils = trpc.useUtils();
  const { data: connections } = trpc.mcpSecurity.listConnections.useQuery(undefined, { staleTime: STALE_STABLE });
  const { data: policies, isLoading } = trpc.mcpSecurity.listPolicies.useQuery(
    { connectionId: selectedConnId ?? undefined }
  );
  const togglePolicy = trpc.mcpSecurity.togglePolicy.useMutation({
    onSuccess: () => { utils.mcpSecurity.listPolicies.invalidate(); toast.success("Policy updated"); },
  });
  const deletePolicy = trpc.mcpSecurity.deletePolicy.useMutation({
    onSuccess: () => { utils.mcpSecurity.listPolicies.invalidate(); toast.success("Policy removed"); },
  });

  const [form, setForm] = useState({
    connectionId: 0, policyType: "allow" as const, scope: "admin_only" as const,
    scopeValue: "", conditions: "", priority: 100,
  });
  const createPolicy = trpc.mcpSecurity.createPolicy.useMutation({
    onSuccess: () => {
      utils.mcpSecurity.listPolicies.invalidate();
      toast.success("Policy created");
      setShowAdd(false);
    },
  });

  const POLICY_COLORS: Record<string, string> = {
    allow: "bg-emerald-500/20 text-emerald-400",
    deny: "bg-red-500/20 text-red-400",
    rate_limit: "bg-amber-500/20 text-amber-400",
    audit_only: "bg-blue-500/20 text-blue-400",
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <select
          value={selectedConnId ?? ""}
          onChange={e => setSelectedConnId(e.target.value ? Number(e.target.value) : null)}
          className="h-8 text-sm bg-background border border-border rounded px-2 min-w-[200px]"
        >
          <option value="">All Connections</option>
          {(connections ?? []).map((c: any) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <Button size="sm" onClick={() => setShowAdd(!showAdd)}>
          <Plus size={14} className="mr-1" /> Add Policy
        </Button>
      </div>

      {showAdd && (
        <div className="bg-card border border-border rounded-lg p-4 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">New Access Policy</h3>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">Connection</label>
              <select
                value={form.connectionId}
                onChange={e => setForm(f => ({ ...f, connectionId: Number(e.target.value) }))}
                className="w-full h-8 text-sm bg-background border border-border rounded px-2"
              >
                <option value={0}>Select...</option>
                {(connections ?? []).map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Policy Type</label>
              <select
                value={form.policyType}
                onChange={e => setForm(f => ({ ...f, policyType: e.target.value as any }))}
                className="w-full h-8 text-sm bg-background border border-border rounded px-2"
              >
                <option value="allow">Allow</option>
                <option value="deny">Deny</option>
                <option value="rate_limit">Rate Limit</option>
                <option value="audit_only">Audit Only</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Scope</label>
              <select
                value={form.scope}
                onChange={e => setForm(f => ({ ...f, scope: e.target.value as any }))}
                className="w-full h-8 text-sm bg-background border border-border rounded px-2"
              >
                <option value="all_users">All Users</option>
                <option value="admin_only">Admin Only</option>
                <option value="specific_roles">Specific Roles</option>
                <option value="specific_users">Specific Users</option>
              </select>
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" size="sm" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button size="sm" onClick={() => createPolicy.mutate(form)} disabled={!form.connectionId || createPolicy.isPending}>
              Create
            </Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-8"><RefreshCw size={18} className="animate-spin text-muted-foreground" /></div>
      ) : (policies ?? []).length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">No policies configured.</div>
      ) : (
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-card/50 text-muted-foreground text-xs">
                <th className="text-left px-3 py-2">Connection</th>
                <th className="text-left px-3 py-2">Type</th>
                <th className="text-left px-3 py-2">Scope</th>
                <th className="text-center px-3 py-2">Priority</th>
                <th className="text-center px-3 py-2">Active</th>
                <th className="text-right px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(policies ?? []).map((p: any) => {
                const conn = (connections ?? []).find((c: any) => c.id === p.connectionId);
                return (
                  <tr key={p.id} className="border-t border-border">
                    <td className="px-3 py-2 text-foreground">{conn?.name ?? `#${p.connectionId}`}</td>
                    <td className="px-3 py-2">
                      <Badge className={`${POLICY_COLORS[p.policyType] || ""} text-xs`}>
                        {p.policyType?.replace("_", " ").toUpperCase()}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{p.scope?.replace("_", " ")}</td>
                    <td className="px-3 py-2 text-center font-mono text-foreground">{p.priority}</td>
                    <td className="px-3 py-2 text-center">
                      <button
                        onClick={() => togglePolicy.mutate({ id: p.id, isActive: !p.isActive })}
                        className={`${p.isActive ? "text-emerald-400" : "text-muted-foreground"}`}
                      >
                        {p.isActive ? <ShieldCheck size={16} /> : <Unlock size={16} />}
                      </button>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button variant="ghost" size="sm" className="text-red-400" onClick={() => deletePolicy.mutate({ id: p.id })}>
                        <Trash2 size={12} />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── Audit Tab ────────────────────────────────────────────────────────────

function AuditTab() {
  const [blockedOnly, setBlockedOnly] = useState(false);
  const { data: logs, isLoading } = trpc.mcpSecurity.getAuditLog.useQuery(
    { limit: 100, blockedOnly }
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Button
          variant={blockedOnly ? "default" : "outline"}
          size="sm"
          onClick={() => setBlockedOnly(!blockedOnly)}
        >
          <AlertTriangle size={12} className="mr-1" />
          {blockedOnly ? "Showing Blocked Only" : "Show Blocked Only"}
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-8"><RefreshCw size={18} className="animate-spin text-muted-foreground" /></div>
      ) : (logs ?? []).length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Eye size={32} className="mx-auto mb-2 opacity-50" />
          <p className="text-sm">No audit events recorded yet.</p>
          <p className="text-xs mt-1">Events will appear here when AI connections are used.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-card/50 text-muted-foreground">
                <th className="text-left px-3 py-2">Time</th>
                <th className="text-left px-3 py-2">Connection</th>
                <th className="text-left px-3 py-2">Action</th>
                <th className="text-left px-3 py-2">User</th>
                <th className="text-center px-3 py-2">Status</th>
                <th className="text-right px-3 py-2">Response</th>
              </tr>
            </thead>
            <tbody>
              {(logs ?? []).map((l: any) => (
                <tr key={l.id} className={`border-t border-border ${l.blocked ? "bg-red-500/5" : ""}`}>
                  <td className="px-3 py-1.5 text-muted-foreground font-mono">
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                  <td className="px-3 py-1.5 text-foreground">{l.connectionName ?? `#${l.connectionId}`}</td>
                  <td className="px-3 py-1.5 text-foreground">{l.action}</td>
                  <td className="px-3 py-1.5 text-muted-foreground">{l.userId ?? "—"}</td>
                  <td className="px-3 py-1.5 text-center">
                    {l.blocked ? (
                      <Badge className="bg-red-500/20 text-red-400 text-xs">BLOCKED</Badge>
                    ) : (
                      <Badge className="bg-emerald-500/20 text-emerald-400 text-xs">{l.statusCode ?? "OK"}</Badge>
                    )}
                  </td>
                  <td className="px-3 py-1.5 text-right text-muted-foreground font-mono">
                    {l.responseTimeMs ? `${l.responseTimeMs}ms` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
