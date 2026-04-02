/**
 * Security Log — SIEM Event Viewer
 *
 * Displays structured security events from the security_events table.
 * Events are written by the siemLogger service on the backend whenever
 * significant security actions occur (logins, logouts, data exports,
 * MLRO decisions, PEP tier upgrades, sanctions refreshes, etc.).
 *
 * The log is read-only and append-only to preserve integrity.
 * Admins can filter by event type, severity, outcome, and date range,
 * and export a CEF-compatible CSV for ingestion into external SIEM platforms.
 */

import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import {
  ShieldAlert, Download, RefreshCw, Loader2,
  AlertTriangle, CheckCircle, XCircle, Filter,
  LogIn, LogOut, FileDown, Gavel, TrendingUp,
  Database, AlertOctagon, Info,
} from "lucide-react";

// ─── Severity colour helpers ─────────────────────────────────────────────────
const SEVERITY_COLORS: Record<string, string> = {
  info:     "bg-gray-700/60 text-gray-300",
  low:      "bg-blue-900/40 text-blue-300",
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
  "auth.login":        <LogIn size={13} className="text-green-400" />,
  "auth.logout":       <LogOut size={13} className="text-gray-400" />,
  "auth.failure":      <XCircle size={13} className="text-red-400" />,
  "auth.session_expired": <AlertOctagon size={13} className="text-orange-400" />,
  "data.export":       <FileDown size={13} className="text-blue-400" />,
  "data.access":       <Database size={13} className="text-cyan-400" />,
  "mlro.decision":     <Gavel size={13} className="text-teal-400" />,
  "sanctions.refresh": <Database size={13} className="text-indigo-400" />,
  "pep.tier_upgrade":  <TrendingUp size={13} className="text-orange-400" />,
  "pep.rescreen":      <RefreshCw size={13} className="text-purple-400" />,
  "admin.action":      <ShieldAlert size={13} className="text-yellow-400" />,
  "api.error":         <AlertTriangle size={13} className="text-red-400" />,
};

function getEventIcon(eventType: string) {
  return EVENT_ICONS[eventType] ?? <Info size={13} className="text-gray-400" />;
}

// ─── Stats Card ───────────────────────────────────────────────────────────────
function StatCard({ label, value, color }: { label: string; value: number | string; color: string }) {
  return (
    <div className="bg-[#0d1321] border border-white/10 rounded-xl p-4 flex flex-col gap-1">
      <span className={`text-2xl font-bold ${color}`}>{value}</span>
      <span className="text-gray-500 text-xs">{label}</span>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function SecurityLog() {
  const [eventTypeFilter, setEventTypeFilter] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState("");
  const [exportMsg, setExportMsg] = useState("");

  const statsQ = trpc.siemEvents.stats.useQuery(undefined, { refetchInterval: 60000 });
  const stats = (statsQ.data as any) ?? {};

  const eventsQ = trpc.siemEvents.list.useQuery(
    {
      limit: 200,
      event_type: eventTypeFilter || undefined,
      severity: (severityFilter as any) || undefined,
      outcome: (outcomeFilter as any) || undefined,
    },
    { refetchInterval: 30000 }
  );
  const events = (eventsQ.data as any)?.events ?? [];
  const total = (eventsQ.data as any)?.total ?? 0;

  const exportQ = trpc.siemEvents.exportCsv.useQuery(undefined, { enabled: false });

  const handleExport = async () => {
    setExportMsg("Preparing export...");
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

  const activeFilters = [eventTypeFilter, severityFilter, outcomeFilter].filter(Boolean).length;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ShieldAlert size={22} className="text-orange-400" />
          <div>
            <h1 className="text-white font-bold text-xl">Security Event Log</h1>
            <p className="text-gray-500 text-xs mt-0.5">
              SIEM-compatible structured audit trail — logins, exports, MLRO decisions, PEP tier upgrades &amp; more
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {exportMsg && <span className="text-green-400 text-xs">{exportMsg}</span>}
          <Button
            size="sm" variant="outline"
            className="text-xs border-blue-500/40 text-blue-400 hover:bg-blue-950/40"
            onClick={() => eventsQ.refetch()}
            disabled={eventsQ.isFetching}
          >
            {eventsQ.isFetching ? <Loader2 size={12} className="animate-spin mr-1" /> : <RefreshCw size={12} className="mr-1" />}
            Refresh
          </Button>
          <Button
            size="sm" variant="outline"
            className="text-xs border-green-500/40 text-green-400 hover:bg-green-950/40"
            onClick={handleExport}
          >
            <Download size={12} className="mr-1" />
            Export CEF CSV
          </Button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        <StatCard label="Total Events" value={stats.total ?? "—"} color="text-white" />
        <StatCard label="Last 24h" value={stats.last_24h ?? "—"} color="text-blue-300" />
        <StatCard label="High / Critical" value={stats.high_severity ?? "—"} color="text-orange-300" />
        <StatCard label="Failures" value={stats.failures ?? "—"} color="text-red-300" />
        <StatCard label="Logins" value={stats.logins ?? "—"} color="text-green-300" />
        <StatCard label="Auth Failures" value={stats.auth_failures ?? "—"} color="text-red-400" />
        <StatCard label="Data Exports" value={stats.exports ?? "—"} color="text-cyan-300" />
        <StatCard label="Tier Upgrades" value={stats.tier_upgrades ?? "—"} color="text-orange-400" />
      </div>

      {/* Filters */}
      <div className="bg-[#0d1321] border border-white/10 rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <Filter size={14} className="text-gray-400" />
          <span className="text-gray-400 text-xs font-medium">Filters</span>
          {activeFilters > 0 && (
            <button
              className="text-xs text-blue-400 hover:text-blue-300 ml-2"
              onClick={() => { setEventTypeFilter(""); setSeverityFilter(""); setOutcomeFilter(""); }}
            >
              Clear all ({activeFilters})
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <input
            className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-white text-xs placeholder-gray-500 outline-none w-48"
            placeholder="Event type (e.g. auth.login)"
            value={eventTypeFilter}
            onChange={e => setEventTypeFilter(e.target.value)}
          />
          <select
            className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-white text-xs outline-none"
            value={severityFilter}
            onChange={e => setSeverityFilter(e.target.value)}
          >
            <option value="">All Severities</option>
            <option value="info">Info</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
          <select
            className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-white text-xs outline-none"
            value={outcomeFilter}
            onChange={e => setOutcomeFilter(e.target.value)}
          >
            <option value="">All Outcomes</option>
            <option value="success">Success</option>
            <option value="failure">Failure</option>
            <option value="blocked">Blocked</option>
          </select>
          <span className="text-gray-500 text-xs self-center ml-auto">
            Showing {events.length} of {total} events
          </span>
        </div>
      </div>

      {/* Events Table */}
      <div className="bg-[#0d1321] border border-white/10 rounded-xl overflow-hidden">
        {eventsQ.isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 size={24} className="animate-spin text-blue-400" />
          </div>
        ) : events.length === 0 ? (
          <div className="text-center py-12">
            <ShieldAlert size={32} className="text-gray-700 mx-auto mb-3" />
            <p className="text-gray-500 text-sm">No security events recorded yet.</p>
            <p className="text-gray-600 text-xs mt-1">
              Events are written automatically on login, logout, data exports, MLRO decisions, and more.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-gray-500 border-b border-white/10 bg-white/3">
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
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        {getEventIcon(ev.event_type)}
                        <span className="text-white font-mono text-xs">{ev.event_type}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${SEVERITY_COLORS[ev.severity] ?? "bg-gray-700 text-gray-300"}`}>
                        {ev.severity}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-1.5 py-0.5 rounded text-xs ${OUTCOME_COLORS[ev.outcome] ?? "bg-gray-700 text-gray-300"}`}>
                        {ev.outcome}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div>
                        <span className="text-white">{ev.actor_name ?? ev.actor_id ?? "—"}</span>
                        {ev.actor_role && <span className="text-gray-500 ml-1">({ev.actor_role})</span>}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-gray-400 font-mono max-w-[140px] truncate">{ev.resource ?? "—"}</td>
                    <td className="py-2.5 px-3 text-gray-300 max-w-[200px] truncate">{ev.action ?? "—"}</td>
                    <td className="py-2.5 px-3 text-gray-500 font-mono">{ev.ip_address ?? "—"}</td>
                    <td className="py-2.5 px-4 text-gray-400 whitespace-nowrap">
                      {ev.occurred_at ? new Date(ev.occurred_at).toLocaleString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* SIEM Integration Note */}
      <div className="bg-blue-950/20 border border-blue-800/30 rounded-xl p-4 flex items-start gap-3">
        <Info size={16} className="text-blue-400 shrink-0 mt-0.5" />
        <div>
          <p className="text-blue-300 font-semibold text-sm">SIEM Integration</p>
          <p className="text-gray-400 text-xs mt-1">
            The exported CSV uses CEF-compatible field names (event_type, severity, actor_id, ip_address, outcome, occurred_at)
            and can be ingested directly into <strong className="text-gray-300">Splunk</strong>, <strong className="text-gray-300">Microsoft Sentinel</strong>,{" "}
            <strong className="text-gray-300">IBM QRadar</strong>, or <strong className="text-gray-300">Elastic SIEM</strong> using a standard CSV source.
            For real-time forwarding, configure a log-shipper (Filebeat, Splunk Universal Forwarder) to tail the
            application logs or set up a webhook to POST events to your SIEM ingest endpoint.
          </p>
        </div>
      </div>
    </div>
  );
}
