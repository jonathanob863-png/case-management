/**
 * Security Log — Full SIEM Dashboard
 *
 * Tabs:
 *  1. Event Log        — filterable table of all security events + CEF CSV export
 *  2. Webhooks         — configure forwarding endpoints for high/critical events
 *  3. Anomaly Detection— brute-force stats, top offending IPs, blocked IP management
 *  4. User History     — per-user security audit trail (accessible from Admin → Users)
 */

import { useState, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  ShieldAlert, Download, RefreshCw, Loader2,
  XCircle, Filter, LogIn, LogOut, FileDown,
  Gavel, TrendingUp, Database, AlertOctagon,
  Info, Webhook, AlertTriangle, Ban, CheckCircle,
  Plus, Trash2, Play, Eye, EyeOff, ChevronDown,
  ChevronUp, Activity, Clock,
} from "lucide-react";
import { STALE_REALTIME } from "../lib/queryConfig";

// ─── Helpers ──────────────────────────────────────────────────────────────────
const SEVERITY_COLORS: Record<string, string> = {
  info:     "bg-muted/60 text-foreground",
  low:      "bg-blue-900/40 text-primary",
  medium:   "bg-yellow-900/40 text-yellow-300",
  high:     "bg-orange-900/40 text-orange-300",
  critical: "bg-red-900/40 text-red-300",
};
const OUTCOME_COLORS: Record<string, string> = {
  success: "bg-green-900/40 text-green-300",
  failure: "bg-red-900/40 text-red-300",
  blocked: "bg-orange-900/40 text-orange-300",
};
const EVENT_ICONS: Record<string, React.ReactNode> = {
  "auth.login":               <LogIn size={13} className="text-green-400" />,
  "auth.logout":              <LogOut size={13} className="text-muted-foreground" />,
  "auth.failure":             <XCircle size={13} className="text-red-400" />,
  "auth.session_expired":     <AlertOctagon size={13} className="text-orange-400" />,
  "auth.brute_force_blocked": <Ban size={13} className="text-red-500" />,
  "data.export":              <FileDown size={13} className="text-primary" />,
  "data.access":              <Database size={13} className="text-cyan-400" />,
  "mlro.decision":            <Gavel size={13} className="text-teal-400" />,
  "sanctions.refresh":        <Database size={13} className="text-indigo-400" />,
  "pep.tier_upgrade":         <TrendingUp size={13} className="text-orange-400" />,
  "pep.rescreen":             <RefreshCw size={13} className="text-purple-400" />,
  "admin.action":             <ShieldAlert size={13} className="text-yellow-400" />,
  "api.error":                <AlertTriangle size={13} className="text-red-400" />,
};
function getEventIcon(t: string) { return EVENT_ICONS[t] ?? <Info size={13} className="text-muted-foreground" />; }

function Badge({ label, color }: { label: string; color: string }) {
  return <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${color}`}>{label}</span>;
}
function StatCard({ label, value, color }: { label: string; value: any; color: string }) {
  return (
    <div className="bg-background border border-white/10 rounded-xl p-4 flex flex-col gap-1">
      <span className={`text-2xl font-bold ${color}`}>{value ?? "—"}</span>
      <span className="text-muted-foreground text-xs">{label}</span>
    </div>
  );
}

// ─── Tab 1: Event Log ─────────────────────────────────────────────────────────
function EventLogTab() {
  const [eventTypeFilter, setEventTypeFilter] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState("");
  const [exportMsg, setExportMsg] = useState("");

  const eventsQ = trpc.siemEvents.list.useQuery(
    { limit: 200, event_type: eventTypeFilter || undefined, severity: (severityFilter as any) || undefined, outcome: (outcomeFilter as any) || undefined },
    { refetchInterval: 30000 }
  );
  const events = (eventsQ.data as any)?.events ?? [];
  const total = (eventsQ.data as any)?.total ?? 0;
  const exportQ = trpc.siemEvents.exportCsv.useQuery(undefined, { staleTime: STALE_REALTIME, enabled: false });

  const handleExport = async () => {
    setExportMsg("Preparing…");
    const result = await exportQ.refetch();
    if (result.data?.csv) {
      const blob = new Blob([result.data.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `triveracore-security-log-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setExportMsg(`Exported ${result.data.count} events`);
      setTimeout(() => setExportMsg(""), 4000);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="bg-background border border-white/10 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Filter size={14} className="text-muted-foreground" />
          <input
            className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-foreground text-xs placeholder-gray-500 outline-none w-48"
            placeholder="Event type (e.g. auth.login)"
            value={eventTypeFilter}
            onChange={e => setEventTypeFilter(e.target.value)}
          />
          <select className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-foreground text-xs outline-none"
            value={severityFilter} onChange={e => setSeverityFilter(e.target.value)}>
            <option value="">All Severities</option>
            {["info","low","medium","high","critical"].map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}
          </select>
          <select className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-foreground text-xs outline-none"
            value={outcomeFilter} onChange={e => setOutcomeFilter(e.target.value)}>
            <option value="">All Outcomes</option>
            {["success","failure","blocked"].map(o => <option key={o} value={o}>{o.charAt(0).toUpperCase()+o.slice(1)}</option>)}
          </select>
          {(eventTypeFilter || severityFilter || outcomeFilter) && (
            <button className="text-xs text-primary hover:text-primary" onClick={() => { setEventTypeFilter(""); setSeverityFilter(""); setOutcomeFilter(""); }}>
              Clear filters
            </button>
          )}
          <div className="ml-auto flex items-center gap-3">
            {exportMsg && <span className="text-green-400 text-xs">{exportMsg}</span>}
            <span className="text-muted-foreground text-xs">{events.length} of {total}</span>
            <Button size="sm" variant="outline" className="text-xs border-blue-500/40 text-primary hover:bg-blue-950/40"
              onClick={() => eventsQ.refetch()} disabled={eventsQ.isFetching}>
              {eventsQ.isFetching ? <Loader2 size={12} className="animate-spin mr-1" /> : <RefreshCw size={12} className="mr-1" />}Refresh
            </Button>
            <Button size="sm" variant="outline" className="text-xs border-green-500/40 text-green-400 hover:bg-green-950/40" onClick={handleExport}>
              <Download size={12} className="mr-1" />Export CEF CSV
            </Button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-background border border-white/10 rounded-xl overflow-hidden">
        {eventsQ.isLoading ? (
          <div className="flex justify-center py-12"><Loader2 size={24} className="animate-spin text-primary" /></div>
        ) : events.length === 0 ? (
          <div className="text-center py-12">
            <ShieldAlert size={32} className="text-foreground mx-auto mb-3" />
            <p className="text-muted-foreground text-sm">No security events recorded yet.</p>
            <p className="text-muted-foreground text-xs mt-1">Events are written automatically on login, logout, exports, MLRO decisions, and more.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-muted-foreground border-b border-white/10">
                  <th className="text-left py-3 px-4">Event</th>
                  <th className="text-left py-3 px-3">Severity</th>
                  <th className="text-left py-3 px-3">Outcome</th>
                  <th className="text-left py-3 px-3">Actor</th>
                  <th className="text-left py-3 px-3">Resource</th>
                  <th className="text-left py-3 px-3">Action</th>
                  <th className="text-left py-3 px-3">IP</th>
                  <th className="text-left py-3 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev: any) => (
                  <tr key={ev.id} className="border-b border-white/5 hover:bg-white/3">
                    <td className="py-2.5 px-4"><div className="flex items-center gap-2">{getEventIcon(ev.event_type)}<span className="text-foreground font-mono">{ev.event_type}</span></div></td>
                    <td className="py-2.5 px-3"><Badge label={ev.severity} color={SEVERITY_COLORS[ev.severity] ?? "bg-muted text-foreground"} /></td>
                    <td className="py-2.5 px-3"><Badge label={ev.outcome} color={OUTCOME_COLORS[ev.outcome] ?? "bg-muted text-foreground"} /></td>
                    <td className="py-2.5 px-3"><span className="text-foreground">{ev.actor_name ?? ev.actor_id ?? "—"}</span>{ev.actor_role && <span className="text-muted-foreground ml-1">({ev.actor_role})</span>}</td>
                    <td className="py-2.5 px-3 text-muted-foreground font-mono max-w-[140px] truncate">{ev.resource ?? "—"}</td>
                    <td className="py-2.5 px-3 text-foreground max-w-[200px] truncate">{ev.action ?? "—"}</td>
                    <td className="py-2.5 px-3 text-muted-foreground font-mono">{ev.ip_address ?? "—"}</td>
                    <td className="py-2.5 px-4 text-muted-foreground whitespace-nowrap">{ev.occurred_at ? new Date(ev.occurred_at).toLocaleString() : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* SIEM integration note */}
      <div className="bg-blue-950/20 border border-blue-800/30 rounded-xl p-4 flex items-start gap-3">
        <Info size={16} className="text-primary shrink-0 mt-0.5" />
        <p className="text-muted-foreground text-xs">
          The exported CSV uses <strong className="text-foreground">CEF-compatible</strong> field names and can be ingested directly into{" "}
          <strong className="text-foreground">Splunk</strong>, <strong className="text-foreground">Microsoft Sentinel</strong>,{" "}
          <strong className="text-foreground">IBM QRadar</strong>, or <strong className="text-foreground">Elastic SIEM</strong>.
          For real-time forwarding, configure a webhook below.
        </p>
      </div>
    </div>
  );
}

// ─── Tab 2: Webhooks ──────────────────────────────────────────────────────────
function WebhooksTab() {
  const utils = trpc.useUtils();
  const webhooksQ = trpc.siemEvents.listWebhooks.useQuery(undefined, { staleTime: STALE_REALTIME });
  const webhooks = (webhooksQ.data as any[]) ?? [];

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", url: "", secret: "", min_severity: "high", enabled: true });
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [testResults, setTestResults] = useState<Record<number, any>>({});

  const createMut = trpc.siemEvents.createWebhook.useMutation({
    onSuccess: () => { utils.siemEvents.listWebhooks.invalidate(); setShowForm(false); setForm({ name: "", url: "", secret: "", min_severity: "high", enabled: true }); toast.success("Webhook created"); },
    onError: (e) => toast.error(e.message),
  });
  const deleteMut = trpc.siemEvents.deleteWebhook.useMutation({
    onSuccess: () => { utils.siemEvents.listWebhooks.invalidate(); toast.success("Webhook deleted"); },
  });
  const updateMut = trpc.siemEvents.updateWebhook.useMutation({
    onSuccess: () => { utils.siemEvents.listWebhooks.invalidate(); toast.success("Webhook updated"); },
  });
  const testMut = trpc.siemEvents.testWebhook.useMutation({
    onSuccess: (data, vars) => { setTestResults(p => ({ ...p, [vars.id]: data })); },
  });

  const DeliveryHistory = ({ webhookId }: { webhookId: number }) => {
    const deliveriesQ = trpc.siemEvents.webhookDeliveries.useQuery({ webhook_id: webhookId, limit: 10 });
    const deliveries = (deliveriesQ.data as any[]) ?? [];
    return (
      <div className="mt-3 space-y-1">
        <p className="text-muted-foreground text-xs font-medium mb-2">Recent Deliveries</p>
        {deliveries.length === 0 ? <p className="text-muted-foreground text-xs">No deliveries yet.</p> : deliveries.map((d: any) => (
          <div key={d.id} className="flex items-center gap-3 text-xs">
            <Badge label={d.status} color={d.status === "delivered" ? "bg-green-900/40 text-green-300" : "bg-red-900/40 text-red-300"} />
            <span className="text-muted-foreground font-mono">{d.event_type ?? "—"}</span>
            <span className="text-muted-foreground">{d.http_status ? `HTTP ${d.http_status}` : "—"}</span>
            <span className="text-muted-foreground ml-auto">{d.created_at ? new Date(d.created_at).toLocaleString() : "—"}</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">Forward security events to external SIEM endpoints in real time. Payloads are signed with HMAC-SHA256.</p>
        <Button size="sm" className="text-xs bg-blue-600 hover:bg-blue-700" onClick={() => setShowForm(v => !v)}>
          <Plus size={12} className="mr-1" />{showForm ? "Cancel" : "Add Webhook"}
        </Button>
      </div>

      {showForm && (
        <div className="bg-background border border-blue-800/40 rounded-xl p-5 space-y-3">
          <p className="text-foreground font-semibold text-sm">New Webhook Endpoint</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-muted-foreground text-xs block mb-1">Name</label>
              <input className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-foreground text-sm outline-none"
                placeholder="e.g. Splunk HEC" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
            </div>
            <div>
              <label className="text-muted-foreground text-xs block mb-1">URL</label>
              <input className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-foreground text-sm outline-none"
                placeholder="https://your-siem.example.com/ingest" value={form.url} onChange={e => setForm(p => ({ ...p, url: e.target.value }))} />
            </div>
            <div>
              <label className="text-muted-foreground text-xs block mb-1">Signing Secret (optional)</label>
              <input className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-foreground text-sm outline-none"
                placeholder="HMAC-SHA256 secret" type="password" value={form.secret} onChange={e => setForm(p => ({ ...p, secret: e.target.value }))} />
            </div>
            <div>
              <label className="text-muted-foreground text-xs block mb-1">Minimum Severity</label>
              <select className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-foreground text-sm outline-none"
                value={form.min_severity} onChange={e => setForm(p => ({ ...p, min_severity: e.target.value }))}>
                {["info","low","medium","high","critical"].map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}
              </select>
            </div>
          </div>
          <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-xs"
            disabled={!form.name || !form.url || createMut.isPending}
            onClick={() => createMut.mutate({ name: form.name, url: form.url, secret: form.secret || undefined, min_severity: form.min_severity as any })}>
            {createMut.isPending ? <Loader2 size={12} className="animate-spin mr-1" /> : <Plus size={12} className="mr-1" />}Create Webhook
          </Button>
        </div>
      )}

      {webhooksQ.isLoading ? (
        <div className="flex justify-center py-8"><Loader2 size={20} className="animate-spin text-primary" /></div>
      ) : webhooks.length === 0 ? (
        <div className="text-center py-12 bg-background border border-white/10 rounded-xl">
          <Webhook size={32} className="text-foreground mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">No webhooks configured.</p>
          <p className="text-muted-foreground text-xs mt-1">Add an endpoint above to start forwarding events to your SIEM.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {webhooks.map((wh: any) => (
            <div key={wh.id} className="bg-background border border-white/10 rounded-xl p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Webhook size={16} className={wh.enabled ? "text-primary" : "text-muted-foreground"} />
                  <div className="min-w-0">
                    <p className="text-foreground font-medium text-sm">{wh.name}</p>
                    <p className="text-muted-foreground text-xs font-mono truncate max-w-xs">{wh.url}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge label={wh.min_severity} color={SEVERITY_COLORS[wh.min_severity] ?? "bg-muted text-foreground"} />
                  <Badge label={wh.enabled ? "enabled" : "disabled"} color={wh.enabled ? "bg-green-900/40 text-green-300" : "bg-muted text-muted-foreground"} />
                  {testResults[wh.id] && (
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded cursor-default ${testResults[wh.id].success ? 'bg-green-900/40 text-green-300' : 'bg-red-900/40 text-red-300'}`}
                      title={testResults[wh.id].message}
                    >
                      {testResults[wh.id].success ? '✓' : '✗'} HTTP {testResults[wh.id].http_status || '—'} — {(testResults[wh.id].message ?? '').slice(0, 28)}
                    </span>
                  )}
                  <Button size="sm" variant="outline" className="text-xs h-7 border-purple-500/40 text-purple-400 hover:bg-purple-950/40"
                    onClick={() => testMut.mutate({ id: wh.id })} disabled={testMut.isPending}>
                    <Play size={11} className="mr-1" />Test
                  </Button>
                  <Button size="sm" variant="outline" className="text-xs h-7 border-white/10 text-muted-foreground hover:bg-white/5"
                    onClick={() => updateMut.mutate({ id: wh.id, enabled: !wh.enabled })}>
                    {wh.enabled ? <EyeOff size={11} /> : <Eye size={11} />}
                  </Button>
                  <Button size="sm" variant="outline" className="text-xs h-7 border-red-500/30 text-red-400 hover:bg-red-950/30"
                    onClick={() => deleteMut.mutate({ id: wh.id })}>
                    <Trash2 size={11} />
                  </Button>
                  <button className="text-muted-foreground hover:text-foreground" onClick={() => setExpandedId(expandedId === wh.id ? null : wh.id)}>
                    {expandedId === wh.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                </div>
              </div>
              {expandedId === wh.id && <DeliveryHistory webhookId={wh.id} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Tab 3: Anomaly Detection ─────────────────────────────────────────────────
function AnomalyTab() {
  const utils = trpc.useUtils();
  const anomalyQ = trpc.siemEvents.anomalyStats.useQuery(undefined, { staleTime: STALE_REALTIME, refetchInterval: 60000 });
  const blockedQ = trpc.siemEvents.listBlockedIps.useQuery(undefined, { staleTime: STALE_REALTIME, refetchInterval: 30000 });
  const anomaly = (anomalyQ.data as any) ?? {};
  const blocked = (blockedQ.data as any[]) ?? [];
  const activeBlocked = blocked.filter((b: any) => !b.unblocked_at && (!b.expires_at || new Date(b.expires_at) > new Date()));

  const unblockMut = trpc.siemEvents.unblockIp.useMutation({
    onSuccess: () => { utils.siemEvents.listBlockedIps.invalidate(); toast.success("IP unblocked"); },
  });

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Active Blocked IPs" value={anomaly.activeBlocks ?? activeBlocked.length} color="text-red-400" />
        <StatCard label="Top Offending IP (24h)" value={(anomaly.topFailIps as any[])?.[0]?.ip_address ?? "None"} color="text-orange-300" />
        <StatCard label="Auth Failures (24h)" value={(anomaly.topFailIps as any[])?.reduce((a: number, b: any) => a + Number(b.cnt), 0) ?? 0} color="text-yellow-300" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top offending IPs */}
        <div className="bg-background border border-white/10 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-4">
            <Activity size={15} className="text-orange-400" />
            <p className="text-foreground font-semibold text-sm">Top IPs by Auth Failures (Last 24h)</p>
          </div>
          {anomalyQ.isLoading ? <div className="flex justify-center py-6"><Loader2 size={18} className="animate-spin text-primary" /></div>
            : (anomaly.topFailIps as any[])?.length === 0 ? <p className="text-muted-foreground text-xs text-center py-4">No auth failures in the last 24 hours.</p>
            : (anomaly.topFailIps as any[])?.map((row: any) => (
              <div key={row.ip_address} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                <span className="text-foreground font-mono text-xs">{row.ip_address}</span>
                <div className="flex items-center gap-2">
                  <div className="h-1.5 rounded-full bg-red-900/60 overflow-hidden" style={{ width: 80 }}>
                    <div className="h-full bg-red-500 rounded-full" style={{ width: `${Math.min(100, (Number(row.cnt) / 20) * 100)}%` }} />
                  </div>
                  <span className="text-red-400 font-bold text-xs w-8 text-right">{row.cnt}</span>
                </div>
              </div>
            ))}
        </div>

        {/* Failures by hour */}
        <div className="bg-background border border-white/10 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-4">
            <Clock size={15} className="text-yellow-400" />
            <p className="text-foreground font-semibold text-sm">Auth Failures by Hour (Last 24h)</p>
          </div>
          {anomalyQ.isLoading ? <div className="flex justify-center py-6"><Loader2 size={18} className="animate-spin text-primary" /></div>
            : (anomaly.byHour as any[])?.length === 0 ? <p className="text-muted-foreground text-xs text-center py-4">No failures recorded.</p>
            : (
              <div className="flex items-end gap-1 h-24">
                {(anomaly.byHour as any[])?.map((row: any) => {
                  const max = Math.max(...(anomaly.byHour as any[]).map((r: any) => Number(r.cnt)), 1);
                  const pct = (Number(row.cnt) / max) * 100;
                  return (
                    <div key={row.hour} className="flex flex-col items-center gap-1 flex-1 min-w-0" title={`${row.hour}: ${row.cnt} failures`}>
                      <div className="w-full rounded-t" style={{ height: `${pct}%`, minHeight: 2, background: pct > 60 ? "#ef4444" : "#f97316", opacity: 0.8 }} />
                      <span className="text-muted-foreground text-[9px] rotate-90 origin-center whitespace-nowrap">{row.hour}</span>
                    </div>
                  );
                })}
              </div>
            )}
        </div>
      </div>

      {/* Blocked IPs */}
      <div className="bg-background border border-white/10 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Ban size={15} className="text-red-400" />
            <p className="text-foreground font-semibold text-sm">Blocked IPs</p>
            {activeBlocked.length > 0 && <Badge label={`${activeBlocked.length} active`} color="bg-red-900/40 text-red-300" />}
          </div>
          <Button size="sm" variant="outline" className="text-xs border-white/10 text-muted-foreground" onClick={() => blockedQ.refetch()}>
            <RefreshCw size={11} className="mr-1" />Refresh
          </Button>
        </div>
        {blockedQ.isLoading ? (
          <div className="flex justify-center py-8"><Loader2 size={18} className="animate-spin text-primary" /></div>
        ) : blocked.length === 0 ? (
          <div className="text-center py-8">
            <CheckCircle size={28} className="text-green-700 mx-auto mb-2" />
            <p className="text-muted-foreground text-sm">No IPs are currently blocked.</p>
          </div>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="text-muted-foreground border-b border-white/10">
                <th className="text-left py-2.5 px-4">IP Address</th>
                <th className="text-left py-2.5 px-3">Reason</th>
                <th className="text-left py-2.5 px-3">Failures</th>
                <th className="text-left py-2.5 px-3">Blocked At</th>
                <th className="text-left py-2.5 px-3">Expires</th>
                <th className="text-left py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4" />
              </tr>
            </thead>
            <tbody>
              {blocked.map((b: any) => {
                const isActive = !b.unblocked_at && (!b.expires_at || new Date(b.expires_at) > new Date());
                return (
                  <tr key={b.id} className="border-b border-white/5 hover:bg-white/3">
                    <td className="py-2.5 px-4 text-foreground font-mono">{b.ip_address}</td>
                    <td className="py-2.5 px-3 text-muted-foreground">{b.reason}</td>
                    <td className="py-2.5 px-3 text-red-400 font-bold">{b.failure_count}</td>
                    <td className="py-2.5 px-3 text-muted-foreground">{b.blocked_at ? new Date(b.blocked_at).toLocaleString() : "—"}</td>
                    <td className="py-2.5 px-3 text-muted-foreground">{b.expires_at ? new Date(b.expires_at).toLocaleString() : "Permanent"}</td>
                    <td className="py-2.5 px-3">
                      <Badge label={isActive ? "Blocked" : b.unblocked_at ? "Unblocked" : "Expired"} color={isActive ? "bg-red-900/40 text-red-300" : "bg-muted text-muted-foreground"} />
                    </td>
                    <td className="py-2.5 px-4">
                      {isActive && (
                        <Button size="sm" variant="outline" className="text-xs h-6 border-green-500/30 text-green-400 hover:bg-green-950/30"
                          onClick={() => unblockMut.mutate({ id: b.id })} disabled={unblockMut.isPending}>
                          Unblock
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="bg-orange-950/20 border border-orange-800/30 rounded-xl p-4 flex items-start gap-3">
        <AlertTriangle size={16} className="text-orange-400 shrink-0 mt-0.5" />
        <p className="text-muted-foreground text-xs">
          <strong className="text-foreground">Brute-force detection</strong> automatically blocks any IP that produces 5 or more{" "}
          <code className="text-orange-300">auth.failure</code> events within a 15-minute window. Blocks expire after 1 hour by default.
          Admins can unblock IPs manually above. Each block is also recorded as a{" "}
          <code className="text-orange-300">auth.brute_force_blocked</code> critical event in the event log.
        </p>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
const TABS = [
  { id: "events",   label: "Event Log",         icon: <ShieldAlert size={14} /> },
  { id: "webhooks", label: "Webhooks",           icon: <Webhook size={14} /> },
  { id: "anomaly",  label: "Anomaly Detection",  icon: <AlertTriangle size={14} /> },
];

export default function SecurityLog() {
  const [activeTab, setActiveTab] = useState("events");
  const statsQ = trpc.siemEvents.stats.useQuery(undefined, { staleTime: STALE_REALTIME, refetchInterval: 60000 });
  const stats = (statsQ.data as any) ?? {};

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <ShieldAlert size={22} className="text-orange-400" />
        <div>
          <h1 className="text-foreground font-bold text-xl">Security Event Log</h1>
          <p className="text-muted-foreground text-xs mt-0.5">SIEM-compatible audit trail — logins, exports, MLRO decisions, PEP tier upgrades, brute-force detection &amp; webhook forwarding</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        <StatCard label="Total Events" value={stats.total} color="text-foreground" />
        <StatCard label="Last 24h" value={stats.last_24h} color="text-primary" />
        <StatCard label="High / Critical" value={stats.high_severity} color="text-orange-300" />
        <StatCard label="Failures" value={stats.failures} color="text-red-300" />
        <StatCard label="Logins" value={stats.logins} color="text-green-300" />
        <StatCard label="Auth Failures" value={stats.auth_failures} color="text-red-400" />
        <StatCard label="Data Exports" value={stats.exports} color="text-cyan-300" />
        <StatCard label="Tier Upgrades" value={stats.tier_upgrades} color="text-orange-400" />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-white/5 rounded-xl p-1 w-fit">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
              activeTab === tab.id ? "bg-white/10 text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.icon}{tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === "events"   && <EventLogTab />}
      {activeTab === "webhooks" && <WebhooksTab />}
      {activeTab === "anomaly"  && <AnomalyTab />}
    </div>
  );
}
