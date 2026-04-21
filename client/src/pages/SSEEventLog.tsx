import { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Activity, Pause, Play, Trash2, Wifi, WifiOff, RefreshCw, Filter, RotateCcw, History, ChevronDown, User, Download } from "lucide-react";
import { toast } from "sonner";

interface LogEntry {
  id: number;
  type: string;
  data: unknown;
  targetUserId: number | string;
  sentTo: number;
  timestamp: number;
}

interface LogResponse {
  entries: LogEntry[];
  types: string[];
  stats: { totalConnections: number; uniqueUsers: number; oldestConnection: number | null };
}

interface ReplayResponse {
  replayed: number;
  sentTo: number;
  connectedClients: number;
  events: Array<{ id: number; type: string; timestamp: number }>;
}

interface AuditEntry {
  id: number;
  user_id: number | null;
  user_name: string | null;
  replay_count: number;
  event_type: string;
  event_ids: string | number[];
  sent_to: number;
  connected_clients: number;
  created_at: number;
}

const EVENT_COLORS: Record<string, string> = {
  "case:created": "bg-blue-500/15 text-blue-400 border-blue-500/30",
  "case:statusChanged": "bg-cyan-500/15 text-cyan-400 border-cyan-500/30",
  "razor:escalation": "bg-red-500/15 text-red-400 border-red-500/30",
  "razor:created": "bg-orange-500/15 text-orange-400 border-orange-500/30",
  "notification:created": "bg-purple-500/15 text-purple-400 border-purple-500/30",
  "shift:handover": "bg-amber-500/15 text-amber-400 border-amber-500/30",
  "shift:escalation": "bg-red-500/15 text-red-400 border-red-500/30",
  "_client:connected": "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  "_client:disconnected": "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
  "_admin:replay": "bg-indigo-500/15 text-indigo-400 border-indigo-500/30",
};

export default function SSEEventLog() {
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [stats, setStats] = useState<LogResponse["stats"]>({ totalConnections: 0, uniqueUsers: 0, oldestConnection: null });
  const [filterType, setFilterType] = useState<string>("all");
  const [isLive, setIsLive] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);
  const logEndRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  // Replay state
  const [showReplay, setShowReplay] = useState(false);
  const [replayCount, setReplayCount] = useState(10);
  const [replayType, setReplayType] = useState<string>("all");
  const [isReplaying, setIsReplaying] = useState(false);

  // Audit state
  const [showAudit, setShowAudit] = useState(false);
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  // Initial fetch
  useEffect(() => {
    fetch("/api/sse/log?limit=200")
      .then(r => r.json())
      .then((data: LogResponse) => {
        setEntries(data.entries);
        setTypes(data.types);
        setStats(data.stats);
      })
      .catch(() => {});
  }, []);

  // Live stream
  useEffect(() => {
    if (!isLive) {
      eventSourceRef.current?.close();
      eventSourceRef.current = null;
      return;
    }
    const es = new EventSource("/api/sse/log/stream");
    eventSourceRef.current = es;

    es.addEventListener("sse_log", (e) => {
      try {
        const entry: LogEntry = JSON.parse(e.data);
        setEntries(prev => {
          const next = [...prev, entry];
          if (next.length > 500) next.splice(0, next.length - 500);
          return next;
        });
        setTypes(prev => {
          if (!prev.includes(entry.type)) return [...prev, entry.type].sort();
          return prev;
        });
      } catch {}
    });

    return () => { es.close(); };
  }, [isLive]);

  // Auto-scroll
  useEffect(() => {
    if (autoScroll && logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [entries, autoScroll]);

  // Refresh stats periodically
  useEffect(() => {
    const iv = setInterval(() => {
      fetch("/api/sse/stats").then(r => r.json()).then(setStats).catch(() => {});
    }, 10000);
    return () => clearInterval(iv);
  }, []);

  const filtered = filterType === "all" ? entries : entries.filter(e => e.type === filterType);

  const clearLog = useCallback(() => setEntries([]), []);

  const fetchAuditHistory = async () => {
    setAuditLoading(true);
    try {
      const resp = await fetch("/api/sse/replay/audit");
      const data = await resp.json();
      setAuditEntries(data.entries ?? []);
    } catch {
      setAuditEntries([]);
    }
    setAuditLoading(false);
  };

  const handleReplay = async () => {
    setIsReplaying(true);
    try {
      const body: Record<string, unknown> = { count: replayCount };
      if (replayType !== "all") body.type = replayType;

      const resp = await fetch("/api/sse/replay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!resp.ok) throw new Error("Replay request failed");
      const data: ReplayResponse = await resp.json();
      toast.success(
        `Replayed ${data.replayed} events to ${data.sentTo} client streams (${data.connectedClients} connected)`
      );
      // Refresh audit if open
      if (showAudit) fetchAuditHistory();
    } catch (err: any) {
      toast.error(err?.message || "Replay failed");
    }
    setIsReplaying(false);
  };

  const toggleAudit = () => {
    const next = !showAudit;
    setShowAudit(next);
    if (next) fetchAuditHistory();
  };

  const exportAuditCsv = () => {
    if (auditEntries.length === 0) {
      toast.error("No audit entries to export");
      return;
    }
    const headers = ["Time", "User ID", "User Name", "Events Replayed", "Event Type", "Sent To", "Connected Clients", "Event IDs"];
    const rows = auditEntries.map(a => {
      const ids = parseEventIds(a.event_ids);
      return [
        new Date(a.created_at).toISOString(),
        a.user_id ?? "",
        a.user_name ?? "unknown",
        a.replay_count,
        a.event_type,
        a.sent_to,
        a.connected_clients,
        `"${ids.join(", ")}"`
      ].join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sse-replay-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${auditEntries.length} audit entries to CSV`);
  };

  // Filter out system event types for replay (don't replay _client:connected etc.)
  const replayableTypes = types.filter(t => !t.startsWith("_"));

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  };

  const parseEventIds = (ids: string | number[]): number[] => {
    if (Array.isArray(ids)) return ids;
    try { return JSON.parse(ids); } catch { return []; }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Activity size={18} className="text-blue-400" />
            SSE Event Log
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">Real-time stream of all server-sent events for debugging and audit</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={toggleAudit}
            className={`text-xs border-border ${showAudit ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' : ''}`}>
            <History size={12} className="mr-1" /> Audit Log
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowReplay(v => !v)}
            className={`text-xs border-border ${showReplay ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30' : ''}`}>
            <RotateCcw size={12} className="mr-1" /> Replay
          </Button>
          <Button variant="outline" size="sm" onClick={() => setIsLive(!isLive)} className="text-xs border-border">
            {isLive ? <Pause size={12} className="mr-1" /> : <Play size={12} className="mr-1" />}
            {isLive ? "Pause" : "Resume"}
          </Button>
          <Button variant="outline" size="sm" onClick={clearLog} className="text-xs border-border">
            <Trash2 size={12} className="mr-1" /> Clear
          </Button>
        </div>
      </div>

      {/* Replay panel */}
      {showReplay && (
        <div className="bg-indigo-500/5 border border-indigo-500/20 rounded-lg px-4 py-3 space-y-3">
          <div className="flex items-center gap-2">
            <RotateCcw size={14} className="text-indigo-400" />
            <span className="text-sm font-medium text-indigo-400">Event Replay</span>
            <span className="text-xs text-muted-foreground ml-2">Re-broadcast historical events to all connected SSE clients for debugging</span>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Count:</span>
              <Input
                type="number"
                min={1}
                max={50}
                value={replayCount}
                onChange={e => setReplayCount(Math.min(50, Math.max(1, parseInt(e.target.value) || 1)))}
                className="bg-background border-border text-foreground text-xs h-7 w-16"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Type:</span>
              <Select value={replayType} onValueChange={setReplayType}>
                <SelectTrigger className="bg-background border-border text-foreground text-xs h-7 w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-card border-border">
                  <SelectItem value="all">All Event Types</SelectItem>
                  {replayableTypes.map(t => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              size="sm"
              onClick={handleReplay}
              disabled={isReplaying || stats.totalConnections === 0}
              className="bg-indigo-600 hover:bg-indigo-700 text-foreground text-xs h-7"
            >
              {isReplaying ? <RefreshCw size={12} className="animate-spin mr-1" /> : <RotateCcw size={12} className="mr-1" />}
              {isReplaying ? "Replaying..." : `Replay Last ${replayCount}`}
            </Button>
            {stats.totalConnections === 0 && (
              <span className="text-xs text-amber-400">No SSE clients connected — replay will have no effect</span>
            )}
          </div>
        </div>
      )}

      {/* Audit history panel */}
      {showAudit && (
        <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg px-4 py-3 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History size={14} className="text-amber-400" />
              <span className="text-sm font-medium text-amber-400">Replay Audit History</span>
              <span className="text-xs text-muted-foreground ml-2">Persistent log of all replay actions — who triggered, when, and what was replayed</span>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" onClick={exportAuditCsv} disabled={auditLoading || auditEntries.length === 0} className="text-xs h-6 px-2">
                <Download size={10} className="mr-1" /> Export CSV
              </Button>
              <Button variant="ghost" size="sm" onClick={fetchAuditHistory} disabled={auditLoading} className="text-xs h-6 px-2">
                <RefreshCw size={10} className={`mr-1 ${auditLoading ? 'animate-spin' : ''}`} /> Refresh
              </Button>
            </div>
          </div>

          {auditLoading ? (
            <div className="text-xs text-muted-foreground py-3 text-center">Loading audit history...</div>
          ) : auditEntries.length === 0 ? (
            <div className="text-xs text-muted-foreground py-3 text-center">No replay actions recorded yet</div>
          ) : (
            <div className="max-h-[240px] overflow-y-auto rounded border border-border/50">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-muted/80 backdrop-blur-sm">
                  <tr className="text-muted-foreground text-left">
                    <th className="px-3 py-1.5 font-medium">Time</th>
                    <th className="px-3 py-1.5 font-medium">User</th>
                    <th className="px-3 py-1.5 font-medium">Events</th>
                    <th className="px-3 py-1.5 font-medium">Type Filter</th>
                    <th className="px-3 py-1.5 font-medium">Sent To</th>
                    <th className="px-3 py-1.5 font-medium">Clients</th>
                    <th className="px-3 py-1.5 font-medium">Event IDs</th>
                  </tr>
                </thead>
                <tbody>
                  {auditEntries.map(a => {
                    const eventIds = parseEventIds(a.event_ids);
                    return (
                      <tr key={a.id} className="border-t border-border/30 hover:bg-muted/20">
                        <td className="px-3 py-1.5 text-muted-foreground tabular-nums whitespace-nowrap">{formatTime(a.created_at)}</td>
                        <td className="px-3 py-1.5">
                          <span className="inline-flex items-center gap-1">
                            <User size={10} className="text-blue-400" />
                            <span className="text-foreground">{a.user_name ?? 'unknown'}</span>
                            {a.user_id && <span className="text-muted-foreground">(#{a.user_id})</span>}
                          </span>
                        </td>
                        <td className="px-3 py-1.5 text-foreground font-medium tabular-nums">{a.replay_count}</td>
                        <td className="px-3 py-1.5">
                          <Badge variant="outline" className={`${EVENT_COLORS[a.event_type] || 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30'} text-[10px] px-1.5 py-0 font-mono border`}>
                            {a.event_type}
                          </Badge>
                        </td>
                        <td className="px-3 py-1.5 text-emerald-400 tabular-nums">{a.sent_to}</td>
                        <td className="px-3 py-1.5 text-muted-foreground tabular-nums">{a.connected_clients}</td>
                        <td className="px-3 py-1.5 text-muted-foreground truncate max-w-[120px]" title={eventIds.join(', ')}>
                          {eventIds.length > 3 ? `${eventIds.slice(0, 3).join(', ')}... +${eventIds.length - 3}` : eventIds.join(', ') || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Stats bar */}
      <div className="flex items-center gap-4 bg-card border border-border rounded-lg px-4 py-2.5">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${isLive ? "bg-emerald-400 animate-pulse" : "bg-zinc-500"}`} />
          <span className="text-xs text-muted-foreground">{isLive ? "Live" : "Paused"}</span>
        </div>
        <div className="h-4 w-px bg-border" />
        <div className="flex items-center gap-1.5">
          <Wifi size={12} className="text-blue-400" />
          <span className="text-xs text-foreground font-medium">{stats.totalConnections}</span>
          <span className="text-xs text-muted-foreground">connections</span>
        </div>
        <div className="h-4 w-px bg-border" />
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-foreground font-medium">{stats.uniqueUsers}</span>
          <span className="text-xs text-muted-foreground">unique users</span>
        </div>
        <div className="h-4 w-px bg-border" />
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-foreground font-medium">{filtered.length}</span>
          <span className="text-xs text-muted-foreground">events shown</span>
        </div>
        <div className="flex-1" />
        <div className="flex items-center gap-2">
          <Filter size={12} className="text-muted-foreground" />
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="bg-background border-border text-foreground text-xs h-7 w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-card border-border">
              <SelectItem value="all">All Events</SelectItem>
              {types.map(t => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="ghost" size="sm" onClick={() => setAutoScroll(!autoScroll)} className="text-xs h-7 px-2">
            {autoScroll ? "Auto-scroll ON" : "Auto-scroll OFF"}
          </Button>
        </div>
      </div>

      {/* Event log */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="max-h-[calc(100vh-320px)] overflow-y-auto font-mono text-xs">
          {/* Header row */}
          <div className="sticky top-0 bg-muted/80 backdrop-blur-sm border-b border-border px-4 py-2 grid grid-cols-[100px_180px_60px_80px_1fr] gap-3 text-muted-foreground font-medium">
            <span>Time</span>
            <span>Event Type</span>
            <span>Sent</span>
            <span>Target</span>
            <span>Payload</span>
          </div>

          {filtered.length === 0 ? (
            <div className="px-4 py-12 text-center text-muted-foreground">
              <WifiOff size={24} className="mx-auto mb-2 opacity-40" />
              <p>No events captured yet</p>
              <p className="text-xs mt-1">Events will appear here as they are broadcast through the SSE bus</p>
            </div>
          ) : (
            filtered.map(entry => {
              const colorClass = EVENT_COLORS[entry.type] || "bg-zinc-500/15 text-zinc-400 border-zinc-500/30";
              const isSystem = entry.type.startsWith("_");
              const isReplay = typeof entry.data === "object" && entry.data !== null && "_replay" in (entry.data as Record<string, unknown>);
              return (
                <div key={entry.id} className={`px-4 py-1.5 grid grid-cols-[100px_180px_60px_80px_1fr] gap-3 border-b border-border/50 hover:bg-muted/20 ${isSystem ? "opacity-60" : ""} ${isReplay ? "bg-indigo-500/5" : ""}`}>
                  <span className="text-muted-foreground tabular-nums">
                    {new Date(entry.timestamp).toLocaleTimeString()}
                  </span>
                  <span className="flex items-center gap-1">
                    <Badge variant="outline" className={`${colorClass} text-[10px] px-1.5 py-0 font-mono border`}>
                      {entry.type}
                    </Badge>
                    {isReplay && (
                      <Badge variant="outline" className="bg-indigo-500/15 text-indigo-400 border-indigo-500/30 text-[9px] px-1 py-0">
                        replay
                      </Badge>
                    )}
                  </span>
                  <span className="text-foreground tabular-nums">{entry.sentTo}</span>
                  <span className="text-muted-foreground">
                    {entry.targetUserId === "all" ? (
                      <span className="text-blue-400/60">broadcast</span>
                    ) : (
                      <span className="text-amber-400">user:{String(entry.targetUserId)}</span>
                    )}
                  </span>
                  <span className="text-muted-foreground truncate" title={JSON.stringify(entry.data)}>
                    {JSON.stringify(entry.data)}
                  </span>
                </div>
              );
            })
          )}
          <div ref={logEndRef} />
        </div>
      </div>
    </div>
  );
}
