/**
 * AI Analyst Dashboard
 * View AI-L1/L2/L3 profiles, decision history, override rates, and trigger manual runs
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Bot, TrendingUp, TrendingDown, AlertTriangle, CheckCircle2, XCircle, Clock, Shield, Zap, Brain, Target, Activity } from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

export default function AiAnalysts() {
  const [selectedTier, setSelectedTier] = useState<"L1" | "L2" | "L3" | null>(null);

  const { data: profiles, isLoading: profilesLoading } = trpc.aiAnalysts.getProfiles.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: stats } = trpc.aiAnalysts.getDashboardStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: decisions, refetch: refetchDecisions } = trpc.aiAnalysts.getDecisions.useQuery({
    tier: selectedTier || undefined,
    limit: 50,
  });

  const getTierColor = (tier: string) => {
    if (tier === "L1") return "oklch(0.620 0.230 250)";
    if (tier === "L2") return "oklch(0.680 0.180 290)";
    if (tier === "L3") return "oklch(0.680 0.180 145)";
    return "oklch(0.540 0.012 250)";
  };

  const getTierIcon = (tier: string) => {
    if (tier === "L1") return Shield;
    if (tier === "L2") return Brain;
    if (tier === "L3") return Target;
    return Bot;
  };

  const getStatusColor = (status: string) => {
    if (status === "executed") return "oklch(0.680 0.180 145)";
    if (status === "overridden") return "oklch(0.700 0.200 27)";
    if (status === "pending") return "oklch(0.680 0.180 60)";
    return "oklch(0.540 0.012 250)";
  };

  const getStatusIcon = (status: string) => {
    if (status === "executed") return CheckCircle2;
    if (status === "overridden") return XCircle;
    if (status === "pending") return Clock;
    return Activity;
  };

  return (
    <div style={{ padding: "32px 40px", maxWidth: 1400, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: "oklch(0.620 0.230 250 / 15%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Bot size={20} style={{ color: "var(--primary)" }} />
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>Virtual AI Analysts</h1>
        </div>
        <p style={{ fontSize: 13, color: "oklch(0.580 0.012 250)", margin: 0 }}>
          Three-tier AI analyst suite — autonomous triage (L1), semi-autonomous investigation (L2), and advisory threat hunting (L3).
        </p>
      </div>

      {/* Global stats bar */}
      {stats && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 12, marginBottom: 32 }}>
          {[
            { label: "Total Decisions", value: stats.totalDecisions, icon: Activity, color: "var(--primary)" },
            { label: "Executed", value: stats.executedDecisions, icon: CheckCircle2, color: "oklch(0.680 0.180 145)" },
            { label: "Overridden", value: stats.overriddenDecisions, icon: XCircle, color: "oklch(0.700 0.200 27)" },
            { label: "FP Closures", value: stats.fpClosures, icon: Shield, color: "var(--primary)" },
            { label: "Override Rate", value: `${stats.overallOverrideRate || 0}%`, icon: TrendingDown, color: stats.overallOverrideRate > 15 ? "oklch(0.700 0.200 27)" : "oklch(0.680 0.180 145)" },
          ].map(s => (
            <div key={s.label} style={{ padding: "14px 16px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <s.icon size={13} style={{ color: s.color }} />
                <span style={{ fontSize: 11, color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 700 }}>{s.label}</span>
              </div>
              <div style={{ fontSize: 22, fontWeight: 900, color: s.color }}>{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* AI Analyst profile cards */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 32 }}>
        {profilesLoading && <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: 40, color: "var(--muted-foreground)" }}>Loading AI analyst profiles...</div>}
        {profiles?.map(p => {
          const TierIcon = getTierIcon(p.tier);
          const tierColor = getTierColor(p.tier);
          const overrideRate = p.overrideRate || 0;
          return (
            <div
              key={p.id}
              style={{
                padding: 24,
                background: "var(--card)",
                border: `1px solid ${selectedTier === p.tier ? tierColor : "oklch(1 0 0 / 7%)"}`,
                borderRadius: 12,
                cursor: "pointer",
                transition: "all 0.15s",
                boxShadow: selectedTier === p.tier ? `0 0 0 1px ${tierColor}` : "none",
              }}
              onClick={() => setSelectedTier(selectedTier === p.tier ? null : p.tier)}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 16 }}>
                <div style={{ width: 48, height: 48, borderRadius: 10, background: `${tierColor} / 15%`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <TierIcon size={22} style={{ color: tierColor }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 16, fontWeight: 800, color: tierColor, marginBottom: 2 }}>{p.fullName}</div>
                  <div style={{ fontSize: 12, color: "oklch(0.620 0.012 250)", marginBottom: 6 }}>{p.role}</div>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 12, background: `${tierColor} / 12%`, fontSize: 10, fontWeight: 700, color: tierColor, letterSpacing: "0.06em", textTransform: "uppercase" }}>
                    {p.autonomy.replace(/-/g, " ")}
                  </div>
                </div>
              </div>

              <p style={{ fontSize: 12, color: "oklch(0.620 0.012 250)", lineHeight: 1.5, marginBottom: 16 }}>
                {p.description}
              </p>

              <div style={{ borderTop: "1px solid oklch(1 0 0 / 7%)", paddingTop: 14, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                <div>
                  <div style={{ fontSize: 10, color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Decisions</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: tierColor }}>{p.totalDecisions}</div>
                </div>
                <div>
                  <div style={{ fontSize: 10, color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Overrides</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: overrideRate > 15 ? "oklch(0.700 0.200 27)" : "oklch(0.680 0.180 145)" }}>{p.overrideCount || 0}</div>
                </div>
                <div>
                  <div style={{ fontSize: 10, color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Rate</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: overrideRate > 15 ? "oklch(0.700 0.200 27)" : "oklch(0.680 0.180 145)" }}>
                    {overrideRate.toFixed(1)}%
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Decision history */}
      <div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>
            {selectedTier ? `AI-${selectedTier} Decision History` : "All Decisions"}
          </h2>
          {selectedTier && (
            <Button variant="outline" size="sm" onClick={() => setSelectedTier(null)}>
              Show All
            </Button>
          )}
        </div>

        {!decisions || decisions.length === 0 ? (
          <div style={{ padding: 60, textAlign: "center", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12 }}>
            <Activity size={32} style={{ color: "var(--muted-foreground)", margin: "0 auto 12px" }} />
            <div style={{ fontSize: 14, color: "oklch(0.620 0.012 250)", marginBottom: 6 }}>No decisions yet</div>
            <div style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
              AI analysts will appear here once they start triaging cases.
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {decisions.map(d => {
              const StatusIcon = getStatusIcon(d.status);
              const statusColor = getStatusColor(d.status);
              const tierColor = getTierColor(d.tier);
              return (
                <div
                  key={d.id}
                  style={{
                    padding: "14px 18px",
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 10,
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 14,
                  }}
                >
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: `${tierColor} / 12%`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <span style={{ fontSize: 11, fontWeight: 800, color: tierColor }}>{d.tier}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: "var(--foreground)" }}>
                        {d.caseTitle || `Case #${d.caseId}`}
                      </span>
                      <span style={{ fontSize: 10, color: "var(--muted-foreground)" }}>
                        {new Date(d.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: "oklch(0.620 0.012 250)", marginBottom: 6, lineHeight: 1.4 }}>
                      {d.reasoning}
                    </div>
                    {d.verdict && (
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 12, background: "var(--background)", fontSize: 10, fontWeight: 700, color: "var(--primary)", marginRight: 6 }}>
                        {d.verdict.replace(/_/g, " ").toUpperCase()}
                        {d.confidence && ` (${d.confidence}%)`}
                      </div>
                    )}
                    {d.recommendedAction && (
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 12, background: "var(--background)", fontSize: 10, fontWeight: 700, color: "var(--primary)" }}>
                        {d.recommendedAction.replace(/_/g, " ").toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                    <StatusIcon size={14} style={{ color: statusColor }} />
                    <span style={{ fontSize: 11, fontWeight: 700, color: statusColor, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                      {d.status}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
