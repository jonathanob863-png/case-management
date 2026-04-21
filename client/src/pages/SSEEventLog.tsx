import { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Activity, Pause, Play, Trash2, Wifi, WifiOff, RefreshCw, Filter } from "lucide-react";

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

const EVENT_COLORS: Record<string, string> = {
  "case:created": "bg-blue-500/15 text-blue-400 border-blue-500/30",
  "case:statusChanged": "bg-cyan-500/15 text-cyan-400 border-cyan-500/30",
  "razor:escalation": "bg-red-500/15 text-red-400 border-red-500/30",
  "razor:created": "bg-orange-500/15 text-orange-400 border-orange-500/30",
  "notification:created": "bg-purple-500/15 text-purple-400 border-purple-500/30",
  "shift:handover": "bg-amber-500/15 text-amber-400 border-amber-500/30",
  "_client:connected": "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  "_client:disconnected": "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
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
        // Update types if new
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
          <Button variant="outline" size="sm" onClick={() => setIsLive(!isLive)} className="text-xs border-border">
            {isLive ? <Pause size={12} className="mr-1" /> : <Play size={12} className="mr-1" />}
            {isLive ? "Pause" : "Resume"}
          </Button>
          <Button variant="outline" size="sm" onClick={clearLog} className="text-xs border-border">
            <Trash2 size={12} className="mr-1" /> Clear
          </Button>
        </div>
      </div>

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
              <p>No events yet. Events will appear here as they are broadcast.</p>
            </div>
          ) : (
            filtered.map(entry => {
              const colorClass = EVENT_COLORS[entry.type] || "bg-zinc-500/15 text-zinc-400 border-zinc-500/30";
              const isSystem = entry.type.startsWith("_");
              return (
                <div key={entry.id} className={`px-4 py-1.5 grid grid-cols-[100px_180px_60px_80px_1fr] gap-3 border-b border-border/50 hover:bg-muted/20 ${isSystem ? "opacity-60" : ""}`}>
                  <span className="text-muted-foreground tabular-nums">
                    {new Date(entry.timestamp).toLocaleTimeString()}
                  </span>
                  <span>
                    <Badge variant="outline" className={`${colorClass} text-[10px] px-1.5 py-0 font-mono border`}>
                      {entry.type}
                    </Badge>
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
