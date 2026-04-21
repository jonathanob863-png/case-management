import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Copy, Trash2, RefreshCw, AlertTriangle, CheckCircle2,
  Globe, Radio, ChevronDown, ChevronRight, ExternalLink
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const MONITOR_LABELS: Record<string, string> = {
  elections: "Elections & Politics",
  worldleaders: "World Leaders",
  protest: "Protests & Unrest",
  cyber: "Cyber Threats",
  naval: "Naval & Maritime",
  idc: "IDC / Intelligence",
  insider: "Insider Threats",
};

const MONITOR_COLORS: Record<string, string> = {
  elections: "#1e90ff",
  worldleaders: "#9c5fff",
  protest: "#ff4757",
  cyber: "#2ed573",
  naval: "#1e90ff",
  idc: "#ffa502",
  insider: "#ff6348",
};

export default function FeedDeduplication() {

  const utils = trpc.useUtils();
  const { data, isLoading, refetch } = trpc.rssFeeds.detectDuplicates.useQuery(undefined, { staleTime: STALE_STANDARD });
  const removeMutation = trpc.rssFeeds.removeDuplicate.useMutation({
    onSuccess: () => {
      utils.rssFeeds.detectDuplicates.invalidate();
      toast.success("Feed removed — duplicate deleted");
    },
  });

  const [expandedDomains, setExpandedDomains] = useState<Set<string>>(new Set());
  const [expandedUrls, setExpandedUrls] = useState<Set<string>>(new Set());

  const toggleDomain = (domain: string) => {
    setExpandedDomains(prev => {
      const next = new Set(prev);
      next.has(domain) ? next.delete(domain) : next.add(domain);
      return next;
    });
  };

  const toggleUrl = (url: string) => {
    setExpandedUrls(prev => {
      const next = new Set(prev);
      next.has(url) ? next.delete(url) : next.add(url);
      return next;
    });
  };

  if (isLoading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 400 }}>
        <RefreshCw size={24} className="animate-spin" color="#1e90ff" />
      </div>
    );
  }

  const d = data!;

  return (
    <div style={{ maxWidth: 1000, margin: "0 auto", padding: "32px 24px" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 8 }}>Feed Deduplication</h1>
          <p style={{ color: "#888", fontSize: 14 }}>
            Detect and remove duplicate feeds across monitors to reduce noise and optimise polling.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          <RefreshCw size={14} style={{ marginRight: 6 }} /> Rescan
        </Button>
      </div>

      {/* Summary cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 28 }}>
        {[
          { label: "Total Feeds", value: d.totalFeeds, color: "#1e90ff" },
          { label: "Unique Domains", value: d.uniqueDomains, color: "#9c5fff" },
          { label: "Duplicate Groups", value: d.duplicateCount, color: d.duplicateCount > 0 ? "#ffa502" : "#2ed573" },
          { label: "Removable Dupes", value: d.savingsEstimate, color: d.savingsEstimate > 0 ? "#ff4757" : "#2ed573" },
        ].map((card) => (
          <div key={card.label} style={{
            background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: 10, padding: "20px 16px", textAlign: "center",
          }}>
            <div style={{ fontSize: 28, fontWeight: 800, color: card.color }}>{card.value}</div>
            <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>{card.label}</div>
          </div>
        ))}
      </div>

      {d.duplicateCount === 0 ? (
        <div style={{
          textAlign: "center", padding: 48,
          background: "rgba(46,213,115,0.05)", border: "1px solid rgba(46,213,115,0.15)",
          borderRadius: 12,
        }}>
          <CheckCircle2 size={48} color="#2ed573" style={{ margin: "0 auto 16px" }} />
          <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>No Duplicates Found</h3>
          <p style={{ color: "#888", fontSize: 14 }}>
            All {d.totalFeeds} feeds across {d.uniqueDomains} domains are unique. Your feed library is clean.
          </p>
        </div>
      ) : (
        <>
          {/* Exact URL Duplicates */}
          {d.exactUrlDuplicates.length > 0 && (
            <div style={{ marginBottom: 28 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}>
                <Copy size={18} color="#ff4757" />
                Exact URL Duplicates
                <Badge style={{ background: "rgba(255,71,87,0.15)", color: "#ff4757", fontSize: 11 }}>
                  {d.exactUrlDuplicates.length} groups
                </Badge>
              </h2>
              <p style={{ color: "#888", fontSize: 13, marginBottom: 16 }}>
                These feeds have identical URLs — keeping one and removing the rest will save polling resources.
              </p>

              {d.exactUrlDuplicates.map((group: any) => {
                const expanded = expandedUrls.has(group.url);
                return (
                  <div key={group.url} style={{
                    border: "1px solid rgba(255,71,87,0.15)", borderRadius: 8,
                    marginBottom: 8, overflow: "hidden",
                  }}>
                    <div
                      onClick={() => toggleUrl(group.url)}
                      style={{
                        display: "flex", alignItems: "center", gap: 8, padding: "12px 16px",
                        cursor: "pointer", background: "rgba(255,255,255,0.02)",
                      }}
                    >
                      {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      <span style={{ fontSize: 13, fontWeight: 600, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {group.url}
                      </span>
                      <Badge variant="outline" style={{ fontSize: 10 }}>
                        {group.feeds.length} copies
                      </Badge>
                    </div>
                    {expanded && (
                      <div style={{ padding: "8px 16px 12px" }}>
                        {group.feeds.map((feed: any, idx: number) => (
                          <div key={feed.id} style={{
                            display: "flex", alignItems: "center", gap: 12, padding: "8px 0",
                            borderBottom: idx < group.feeds.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none",
                          }}>
                            <Badge style={{
                              background: `${MONITOR_COLORS[feed.monitor_id] || "#888"}22`,
                              color: MONITOR_COLORS[feed.monitor_id] || "#888",
                              fontSize: 10,
                            }}>
                              {MONITOR_LABELS[feed.monitor_id] || feed.monitor_id}
                            </Badge>
                            <span style={{ fontSize: 13, flex: 1 }}>{feed.name}</span>
                            <Badge variant="outline" style={{ fontSize: 10 }}>{feed.region}</Badge>
                            {idx > 0 && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => removeMutation.mutate({ id: feed.id })}
                                disabled={removeMutation.isPending}
                                style={{ color: "#ff4757", padding: "4px 8px" }}
                              >
                                <Trash2 size={12} style={{ marginRight: 4 }} /> Remove
                              </Button>
                            )}
                            {idx === 0 && (
                              <Badge style={{ background: "rgba(46,213,115,0.15)", color: "#2ed573", fontSize: 10 }}>
                                Keep
                              </Badge>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Cross-Monitor Domain Duplicates */}
          {d.crossMonitorDuplicates.length > 0 && (
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}>
                <Globe size={18} color="#ffa502" />
                Cross-Monitor Domain Overlap
                <Badge style={{ background: "rgba(255,165,2,0.15)", color: "#ffa502", fontSize: 11 }}>
                  {d.crossMonitorDuplicates.length} domains
                </Badge>
              </h2>
              <p style={{ color: "#888", fontSize: 13, marginBottom: 16 }}>
                These domains appear in multiple monitors. This may be intentional (e.g., Reuters in both Elections and Naval)
                or indicate feeds that should be consolidated.
              </p>

              {d.crossMonitorDuplicates.map((group: any) => {
                const expanded = expandedDomains.has(group.domain);
                return (
                  <div key={group.domain} style={{
                    border: "1px solid rgba(255,165,2,0.1)", borderRadius: 8,
                    marginBottom: 8, overflow: "hidden",
                  }}>
                    <div
                      onClick={() => toggleDomain(group.domain)}
                      style={{
                        display: "flex", alignItems: "center", gap: 8, padding: "12px 16px",
                        cursor: "pointer", background: "rgba(255,255,255,0.02)",
                      }}
                    >
                      {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      <ExternalLink size={12} color="#888" />
                      <span style={{ fontSize: 13, fontWeight: 600, flex: 1 }}>{group.domain}</span>
                      <Badge variant="outline" style={{ fontSize: 10 }}>
                        {group.monitorCount} monitors · {group.feeds.length} feeds
                      </Badge>
                    </div>
                    {expanded && (
                      <div style={{ padding: "8px 16px 12px" }}>
                        {group.feeds.map((feed: any, idx: number) => (
                          <div key={feed.id} style={{
                            display: "flex", alignItems: "center", gap: 12, padding: "8px 0",
                            borderBottom: idx < group.feeds.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none",
                          }}>
                            <Radio size={10} color={MONITOR_COLORS[feed.monitor_id] || "#888"} />
                            <Badge style={{
                              background: `${MONITOR_COLORS[feed.monitor_id] || "#888"}22`,
                              color: MONITOR_COLORS[feed.monitor_id] || "#888",
                              fontSize: 10,
                            }}>
                              {MONITOR_LABELS[feed.monitor_id] || feed.monitor_id}
                            </Badge>
                            <span style={{ fontSize: 13, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {feed.name}
                            </span>
                            <span style={{ fontSize: 11, color: "#666", maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {feed.feed_url}
                            </span>
                            <Badge variant="outline" style={{ fontSize: 10 }}>{feed.region}</Badge>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeMutation.mutate({ id: feed.id })}
                              disabled={removeMutation.isPending}
                              style={{ color: "#ff4757", padding: "4px 8px" }}
                            >
                              <Trash2 size={12} />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
