/**
 * Feed Health Monitor — Track feed errors, staleness, auto-disable unhealthy feeds, admin alerts.
 * Shows combined DB stats + in-memory circuit breaker diagnostics.
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  Activity, AlertTriangle, CheckCircle, XCircle, Clock, RefreshCw,
  Search, Shield, Zap, Power, RotateCcw, Filter, ExternalLink,
  Rss, TrendingDown, Pause, Play
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const S = {
  muted: "var(--muted-foreground)",
  border: "rgba(255,255,255,0.08)",
  cardBg: "rgba(255,255,255,0.03)",
  accent: "#4f8ef7",
};

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any; bg: string }> = {
  healthy:  { label: "Healthy",  color: "#2ed573", icon: CheckCircle,  bg: "rgba(46,213,115,0.08)" },
  warning:  { label: "Warning",  color: "#ffa502", icon: AlertTriangle, bg: "rgba(255,165,2,0.08)" },
  error:    { label: "Error",    color: "#ff4757", icon: XCircle,       bg: "rgba(255,71,87,0.08)" },
  stale:    { label: "Stale",    color: "#9c5fff", icon: Clock,         bg: "rgba(156,95,255,0.08)" },
  disabled: { label: "Disabled", color: "#64748b", icon: Pause,         bg: "rgba(100,116,139,0.08)" },
};

export default function FeedHealthMonitor() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [errorThreshold, setErrorThreshold] = useState(5);

  const health = trpc.rssFeeds.healthStatus.useQuery(undefined, { staleTime: STALE_STANDARD, refetchInterval: 30000 });
  const autoDisable = trpc.rssFeeds.autoDisableUnhealthy.useMutation({
    onSuccess: (data) => {
      toast.success(`Auto-disabled ${data.disabled} unhealthy feeds. Owner notified.`);
      health.refetch();
    },
    onError: (err) => toast.error(err.message),
  });
  const resetCircuits = trpc.rssFeeds.resetCircuitBreakers.useMutation({
    onSuccess: () => { toast.success("All circuit breakers and error counts reset"); health.refetch(); },
    onError: (err) => toast.error(err.message),
  });
  const reenable = trpc.rssFeeds.reenable.useMutation({
    onSuccess: () => { toast.success("Feed re-enabled and error count reset"); health.refetch(); },
    onError: (err) => toast.error(err.message),
  });
  const toggleFeed = trpc.rssFeeds.toggle.useMutation({
    onSuccess: () => { health.refetch(); },
    onError: (err) => toast.error(err.message),
  });

  const feeds = health.data?.feeds ?? [];
  const summary = health.data?.summary ?? { total: 0, healthy: 0, warning: 0, error: 0, stale: 0, disabled: 0 };

  const filteredFeeds = useMemo(() => {
    let result = feeds;
    if (statusFilter !== "all") result = result.filter(f => f.healthStatus === statusFilter);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(f => f.name.toLowerCase().includes(q) || f.feedUrl.toLowerCase().includes(q) || f.monitorId.toLowerCase().includes(q));
    }
    return result;
  }, [feeds, statusFilter, searchQuery]);

  const timeAgo = (dateStr: string | null) => {
    if (!dateStr) return "Never";
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: "rgba(79,142,247,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Activity size={20} color={S.accent} />
          </div>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Feed Health Monitor</h1>
            <p style={{ fontSize: 13, color: S.muted, margin: 0 }}>
              Track feed errors, staleness, and circuit breaker status across {summary.total} feeds
            </p>
          </div>
          <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            <Button variant="outline" size="sm" onClick={() => health.refetch()} disabled={health.isFetching}>
              <RefreshCw size={14} className={health.isFetching ? "animate-spin" : ""} style={{ marginRight: 4 }} /> Refresh
            </Button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 10, marginBottom: 24 }}>
        {Object.entries(STATUS_CONFIG).map(([key, cfg]) => {
          const count = summary[key as keyof typeof summary] || 0;
          const Icon = cfg.icon;
          const isActive = statusFilter === key;
          return (
            <div key={key} role="button" tabIndex={0} onClick={() => setStatusFilter(isActive ? "all" : key)}
              style={{
                background: isActive ? cfg.bg : S.cardBg, border: `1px solid ${isActive ? cfg.color + "40" : S.border}`,
                borderRadius: 12, padding: "14px 16px", cursor: "pointer", transition: "all 0.2s"
              }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                <Icon size={14} color={cfg.color} />
                <span style={{ fontSize: 11, color: S.muted, textTransform: "uppercase", letterSpacing: 0.5 }}>{cfg.label}</span>
              </div>
              <div style={{ fontSize: 26, fontWeight: 800, color: cfg.color }}>{count}</div>
            </div>
          );
        })}
        {/* Total card */}
        <div style={{ background: S.cardBg, border: `1px solid ${S.border}`, borderRadius: 12, padding: "14px 16px", cursor: "pointer" }}
          onClick={() => setStatusFilter("all")}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
            <Rss size={14} color={S.accent} />
            <span style={{ fontSize: 11, color: S.muted, textTransform: "uppercase", letterSpacing: 0.5 }}>Total</span>
          </div>
          <div style={{ fontSize: 26, fontWeight: 800, color: S.accent }}>{summary.total}</div>
        </div>
      </div>

      {/* Action Bar */}
      <div style={{ display: "flex", gap: 10, marginBottom: 20, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ flex: 1, position: "relative", minWidth: 250 }}>
          <Search size={14} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: S.muted }} />
          <Input value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search feeds by name, URL, or monitor…"
            style={{ paddingLeft: 34, background: "rgba(0,0,0,0.3)", border: `1px solid ${S.border}` }} />
        </div>

        {/* Auto-disable controls */}
        <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", background: "rgba(255,71,87,0.06)", borderRadius: 8, border: "1px solid rgba(255,71,87,0.15)" }}>
          <Shield size={14} color="#ff4757" />
          <span style={{ fontSize: 11, color: S.muted }}>Error threshold:</span>
          <Input type="number" value={errorThreshold} onChange={e => setErrorThreshold(Number(e.target.value))}
            style={{ width: 50, height: 28, fontSize: 12, textAlign: "center", background: "rgba(0,0,0,0.3)", border: `1px solid ${S.border}` }} />
          <Button size="sm" variant="outline" onClick={() => autoDisable.mutate({ errorThreshold })}
            disabled={autoDisable.isPending}
            style={{ fontSize: 11, color: "#ff4757", borderColor: "rgba(255,71,87,0.3)" }}>
            <Power size={12} style={{ marginRight: 4 }} /> Auto-Disable
          </Button>
        </div>

        <Button size="sm" variant="outline" onClick={() => {
          if (confirm("Reset ALL circuit breakers and error counts? This will re-enable retries for all suspended feeds.")) {
            resetCircuits.mutate();
          }
        }} disabled={resetCircuits.isPending}
          style={{ fontSize: 11, color: "#ffa502", borderColor: "rgba(255,165,2,0.3)" }}>
          <RotateCcw size={12} style={{ marginRight: 4 }} /> Reset All Circuits
        </Button>
      </div>

      {/* Feed List */}
      <div style={{ display: "grid", gap: 6 }}>
        {filteredFeeds.length === 0 && (
          <div style={{ textAlign: "center", padding: 40, color: S.muted }}>
            {health.isLoading ? "Loading feed health data…" : "No feeds match your filter."}
          </div>
        )}
        {filteredFeeds.map(feed => {
          const cfg = STATUS_CONFIG[feed.healthStatus] || STATUS_CONFIG.healthy;
          const Icon = cfg.icon;
          return (
            <div key={feed.id} style={{
              display: "grid", gridTemplateColumns: "auto 1fr auto auto auto auto", alignItems: "center", gap: 14,
              padding: "12px 16px", background: cfg.bg, border: `1px solid ${cfg.color}20`,
              borderRadius: 10, transition: "all 0.2s"
            }}>
              {/* Status icon */}
              <div style={{ width: 32, height: 32, borderRadius: 8, background: `${cfg.color}15`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon size={16} color={cfg.color} />
              </div>

              {/* Feed info */}
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {feed.name}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 2 }}>
                  <code style={{ fontSize: 10, color: "#79c0ff", background: "rgba(0,0,0,0.3)", padding: "1px 6px", borderRadius: 4, maxWidth: 300, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "inline-block" }}>
                    {feed.feedUrl}
                  </code>
                  <Badge variant="outline" style={{ fontSize: 9, borderColor: S.border }}>{feed.monitorId}</Badge>
                  <span style={{ fontSize: 10, color: S.muted }}>{feed.region}</span>
                </div>
                {feed.lastError && (
                  <div style={{ fontSize: 10, color: "#ff4757", marginTop: 3, fontFamily: "monospace" }}>
                    {feed.lastError}
                  </div>
                )}
              </div>

              {/* Stats */}
              <div style={{ textAlign: "center", minWidth: 60 }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: feed.errorCount > 0 ? "#ff4757" : "#2ed573" }}>{feed.errorCount}</div>
                <div style={{ fontSize: 9, color: S.muted }}>Errors</div>
              </div>

              <div style={{ textAlign: "center", minWidth: 60 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "var(--foreground)" }}>{feed.totalEntriesCreated}</div>
                <div style={{ fontSize: 9, color: S.muted }}>Entries</div>
              </div>

              <div style={{ textAlign: "center", minWidth: 70 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: feed.isStale ? "#9c5fff" : S.muted }}>{timeAgo(feed.lastPolledAt)}</div>
                <div style={{ fontSize: 9, color: S.muted }}>Last Poll</div>
              </div>

              {/* Actions */}
              <div style={{ display: "flex", gap: 4 }}>
                {feed.healthStatus === "disabled" || feed.healthStatus === "error" ? (
                  <Button size="sm" variant="outline" onClick={() => reenable.mutate({ id: feed.id })}
                    disabled={reenable.isPending}
                    style={{ fontSize: 10, color: "#2ed573", borderColor: "rgba(46,213,115,0.3)" }}>
                    <Play size={10} style={{ marginRight: 2 }} /> Re-enable
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => toggleFeed.mutate({ id: feed.id, isActive: false })}
                    disabled={toggleFeed.isPending}
                    style={{ fontSize: 10, color: "#64748b", borderColor: S.border }}>
                    <Pause size={10} style={{ marginRight: 2 }} /> Disable
                  </Button>
                )}
                <a href={feed.feedUrl} target="_blank" rel="noopener noreferrer"
                  style={{ display: "flex", alignItems: "center", padding: "4px 8px", color: S.muted }}>
                  <ExternalLink size={12} />
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {/* Circuit Breaker Info */}
      {feeds.some(f => f.isSuspended) && (
        <div style={{ marginTop: 20, background: "rgba(255,71,87,0.06)", border: "1px solid rgba(255,71,87,0.15)", borderRadius: 12, padding: 18 }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10, display: "flex", alignItems: "center", gap: 8, color: "#ff4757" }}>
            <Zap size={16} /> Circuit Breaker Active
          </div>
          <p style={{ fontSize: 12, color: S.muted, marginBottom: 12 }}>
            The following feeds have been automatically suspended after 3+ consecutive failures. They will auto-retry after a 15-minute cooldown.
          </p>
          <div style={{ display: "grid", gap: 6 }}>
            {feeds.filter(f => f.isSuspended).map(feed => (
              <div key={feed.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", background: "rgba(0,0,0,0.2)", borderRadius: 6 }}>
                <XCircle size={14} color="#ff4757" />
                <span style={{ fontSize: 12, fontWeight: 600, flex: 1 }}>{feed.name}</span>
                <span style={{ fontSize: 10, color: S.muted }}>
                  {feed.consecutiveFailures} failures — cooldown: {Math.ceil(feed.cooldownRemainingMs / 60000)}m remaining
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
