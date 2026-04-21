import { useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Trash2, Download, TrendingUp, TrendingDown, Minus, Star, StarOff, Archive, Loader2 } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { STALE_STANDARD } from "../lib/queryConfig";

interface MetricSnapshot {
  id: string;
  savedAt: number;
  label: string;
  isBaseline?: boolean;
  metrics: Record<string, number | null>;
}

const METRIC_LABELS: Record<string, string> = {
  approvalQueueDepth: "Approval Queue",
  slaBreaches: "SLA Breaches",
  slaApproaching: "SLA Approaching",
  openCases: "Active Cases",
  highPriorityCases: "High Priority",
  closedThisWeek: "Completed This Week",
  activeServiceRequests: "Active SRs",
  teamCapacityPct: "Team Capacity %",
};

const METRIC_KEYS = Object.keys(METRIC_LABELS);

function deltaIcon(a: number | null, b: number | null) {
  if (a === null || b === null) return <Minus size={10} color="#aaa" />;
  if (a > b) return <TrendingUp size={10} color="#d32f2f" />;
  if (a < b) return <TrendingDown size={10} color="#388e3c" />;
  return <Minus size={10} color="#aaa" />;
}

function deltaColor(a: number | null, b: number | null, higherIsBetter = false) {
  if (a === null || b === null) return "#aaa";
  if (a === b) return "#aaa";
  const improved = higherIsBetter ? a > b : a < b;
  return improved ? "#388e3c" : "#d32f2f";
}

export default function SavedSnapshots() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const isManager = user?.role === "admin" || (user as any)?.role === "manager";

  const [compareA, setCompareA] = useState<string | null>(null);
  const [compareB, setCompareB] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");

  const utils = trpc.useUtils();
  const { data: snapshots = [], isLoading } = trpc.hub.listSnapshots.useQuery(undefined, { staleTime: STALE_STANDARD });

  const deleteMutation = trpc.hub.deleteSnapshot.useMutation({
    onSuccess: () => { utils.hub.listSnapshots.invalidate(); toast.success("Snapshot deleted"); },
    onError: (e) => toast.error(e.message),
  });

  const setBaselineMutation = trpc.hub.setBaseline.useMutation({
    onSuccess: () => { utils.hub.listSnapshots.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  const saveLabelMutation = trpc.hub.saveSnapshot.useMutation({
    onSuccess: () => { utils.hub.listSnapshots.invalidate(); setEditingId(null); toast.success("Label updated"); },
    onError: (e) => toast.error(e.message),
  });

  const deleteSnapshot = (id: string) => {
    deleteMutation.mutate({ id });
    if (compareA === id) setCompareA(null);
    if (compareB === id) setCompareB(null);
  };

  const renameSnapshot = (snap: MetricSnapshot, label: string) => {
    saveLabelMutation.mutate({ id: snap.id, label, savedAt: snap.savedAt, metrics: snap.metrics, isBaseline: snap.isBaseline });
  };

  const setBaseline = (id: string) => {
    setBaselineMutation.mutate({ id });
  };

  const exportSnapshot = (snap: MetricSnapshot) => {
    const lines = [
      `TriveraCore Metrics Snapshot — ${snap.label}`,
      `Saved: ${new Date(snap.savedAt).toLocaleString("en-GB")}`,
      snap.isBaseline ? "★ BASELINE" : "",
      "",
      ...METRIC_KEYS.map(k => `${METRIC_LABELS[k]}: ${snap.metrics[k] ?? "—"}`),
    ].filter(l => l !== undefined);
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `triveracore-snapshot-${snap.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadAll = () => {
    if (snapshots.length === 0) return;
    const archive = { exportedAt: new Date().toISOString(), totalSnapshots: snapshots.length, snapshots };
    const blob = new Blob([JSON.stringify(archive, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `triveracore-snapshots-archive-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    const csvRows = [
      ["Label", "Saved At", "Baseline", ...METRIC_KEYS.map(k => METRIC_LABELS[k])],
      ...snapshots.map(s => [
        s.label,
        new Date(s.savedAt).toLocaleString("en-GB"),
        s.isBaseline ? "YES" : "NO",
        ...METRIC_KEYS.map(k => String(s.metrics[k] ?? "")),
      ]),
    ];
    const csv = csvRows.map(r => r.map(v => `"${v}"`).join(",")).join("\n");
    const csvBlob = new Blob([csv], { type: "text/csv" });
    const csvUrl = URL.createObjectURL(csvBlob);
    const csvA = document.createElement("a");
    csvA.href = csvUrl;
    csvA.download = `triveracore-snapshots-archive-${new Date().toISOString().split("T")[0]}.csv`;
    csvA.click();
    URL.revokeObjectURL(csvUrl);
  };

  const baseline = snapshots.find(s => s.isBaseline);
  const snapA = snapshots.find(s => s.id === compareA);
  const snapB = snapshots.find(s => s.id === compareB);

  if (!isManager) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--background)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ color: "var(--muted-foreground)", fontSize: 14 }}>Access restricted to managers and admins.</div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--background)", color: "var(--foreground)", fontFamily: "Inter, system-ui, sans-serif" }}>
      {/* Header */}
      <div style={{ borderBottom: "1px solid oklch(1 0 0 / 8%)", padding: "14px 28px", display: "flex", alignItems: "center", gap: 14 }}>
        <button onClick={() => navigate("/hub")} style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", cursor: "pointer", color: "var(--muted-foreground)", fontSize: 12, padding: 0 }}>
          <ArrowLeft size={14} /> Back to Hub
        </button>
        <div style={{ width: 1, height: 16, background: "oklch(1 0 0 / 10%)" }} />
        <div style={{ fontSize: 15, fontWeight: 700, color: "var(--foreground)" }}>Saved Snapshots</div>
        <div style={{ fontSize: 11, color: "var(--muted-foreground)" }}>— Historical Manager Portal Metrics</div>
        <div style={{ flex: 1 }} />
        {snapshots.length > 0 && (
          <button
            onClick={downloadAll}
            style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 600, color: "var(--primary)", background: "oklch(0.720 0.180 250 / 10%)", border: "1px solid oklch(0.720 0.180 250 / 25%)", borderRadius: 6, padding: "5px 12px", cursor: "pointer" }}
          >
            <Archive size={11} /> Download All ({snapshots.length})
          </button>
        )}
        <div style={{ fontSize: 10, color: "var(--muted-foreground)" }}>{snapshots.length} snapshot{snapshots.length !== 1 ? "s" : ""}</div>
      </div>

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "28px 28px" }}>
        {/* Baseline info banner */}
        {baseline && (
          <div style={{ background: "oklch(0.720 0.190 65 / 8%)", border: "1px solid oklch(0.720 0.190 65 / 25%)", borderRadius: 8, padding: "10px 16px", marginBottom: 20, display: "flex", alignItems: "center", gap: 10 }}>
            <Star size={12} color="oklch(0.720 0.190 65)" fill="oklch(0.720 0.190 65)" />
            <div style={{ fontSize: 11, color: "oklch(0.720 0.190 65)", fontWeight: 600 }}>Baseline: {baseline.label}</div>
            <div style={{ fontSize: 10, color: "var(--muted-foreground)" }}>Saved {new Date(baseline.savedAt).toLocaleString("en-GB")}</div>
          </div>
        )}

        {/* Compare panel */}
        {snapA && snapB && (
          <div style={{ background: "var(--background)", border: "1px solid oklch(0.720 0.180 250 / 20%)", borderRadius: 10, padding: 20, marginBottom: 24 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--primary)", marginBottom: 14 }}>Snapshot Comparison</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 80px 80px 80px", gap: 8, fontSize: 10 }}>
              <div style={{ color: "var(--muted-foreground)", fontWeight: 600 }}>Metric</div>
              <div style={{ color: "oklch(0.720 0.004 250)", fontWeight: 600, textAlign: "right" }}>{snapA.label}</div>
              <div style={{ color: "oklch(0.720 0.004 250)", fontWeight: 600, textAlign: "right" }}>{snapB.label}</div>
              <div style={{ color: "var(--muted-foreground)", fontWeight: 600, textAlign: "right" }}>Δ</div>
              {METRIC_KEYS.map(k => {
                const a = snapA.metrics[k] as number | null;
                const b = snapB.metrics[k] as number | null;
                const delta = a !== null && b !== null ? a - b : null;
                return (
                  <>
                    <div key={`l-${k}`} style={{ color: "oklch(0.720 0.004 250)" }}>{METRIC_LABELS[k]}</div>
                    <div key={`a-${k}`} style={{ textAlign: "right", color: "oklch(0.720 0.004 250)" }}>{a ?? "—"}</div>
                    <div key={`b-${k}`} style={{ textAlign: "right", color: "oklch(0.720 0.004 250)" }}>{b ?? "—"}</div>
                    <div key={`d-${k}`} style={{ textAlign: "right", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 4, color: deltaColor(a, b) }}>
                      {deltaIcon(a, b)}{delta !== null ? (delta > 0 ? `+${delta}` : delta) : "—"}
                    </div>
                  </>
                );
              })}
            </div>
          </div>
        )}

        {/* Snapshot grid */}
        {isLoading ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 200, color: "var(--muted-foreground)", gap: 8 }}>
            <Loader2 size={16} className="animate-spin" /> Loading snapshots…
          </div>
        ) : snapshots.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 20px", color: "var(--muted-foreground)" }}>
            <Archive size={32} style={{ margin: "0 auto 12px", opacity: 0.4 }} />
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>No snapshots saved yet</div>
            <div style={{ fontSize: 11 }}>Use the "Save Snapshot" button on the Hub dashboard to capture metrics.</div>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 16 }}>
            {snapshots.map(snap => (
              <div key={snap.id} style={{ background: "var(--background)", border: `1px solid ${snap.isBaseline ? "oklch(0.720 0.190 65 / 35%)" : "oklch(1 0 0 / 8%)"}`, borderRadius: 10, padding: 16 }}>
                {/* Card header */}
                <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 12 }}>
                  <div style={{ flex: 1 }}>
                    {editingId === snap.id ? (
                      <input
                        autoFocus
                        value={editLabel}
                        onChange={e => setEditLabel(e.target.value)}
                        onBlur={() => renameSnapshot(snap, editLabel)}
                        onKeyDown={e => { if (e.key === "Enter") renameSnapshot(snap, editLabel); if (e.key === "Escape") setEditingId(null); }}
                        style={{ fontSize: 12, fontWeight: 700, background: "var(--card)", color: "var(--foreground)", border: "1px solid oklch(0.720 0.180 250 / 40%)", borderRadius: 4, padding: "3px 8px", width: "100%" }}
                      />
                    ) : (
                      <div
                        onClick={() => { setEditingId(snap.id); setEditLabel(snap.label); }}
                        style={{ fontSize: 12, fontWeight: 700, color: "var(--foreground)", cursor: "pointer" }}
                        title="Click to rename"
                      >
                        {snap.label}
                        {snap.isBaseline && <Star size={10} color="oklch(0.720 0.190 65)" fill="oklch(0.720 0.190 65)" style={{ marginLeft: 6, display: "inline" }} />}
                      </div>
                    )}
                    <div style={{ fontSize: 10, color: "var(--muted-foreground)", marginTop: 2 }}>{new Date(snap.savedAt).toLocaleString("en-GB")}</div>
                  </div>
                  <div style={{ display: "flex", gap: 4 }}>
                    <button onClick={() => setBaseline(snap.id)} title={snap.isBaseline ? "Remove baseline" : "Set as baseline"} style={{ background: "none", border: "none", cursor: "pointer", padding: 4, color: snap.isBaseline ? "oklch(0.720 0.190 65)" : "oklch(0.540 0.012 250)" }}>
                      {snap.isBaseline ? <Star size={12} fill="oklch(0.720 0.190 65)" /> : <StarOff size={12} />}
                    </button>
                    <button onClick={() => exportSnapshot(snap)} title="Export" style={{ background: "none", border: "none", cursor: "pointer", padding: 4, color: "var(--muted-foreground)" }}>
                      <Download size={12} />
                    </button>
                    <button onClick={() => deleteSnapshot(snap.id)} title="Delete" style={{ background: "none", border: "none", cursor: "pointer", padding: 4, color: "var(--muted-foreground)" }}>
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                {/* Metrics grid */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 12px" }}>
                  {METRIC_KEYS.map(k => {
                    const val = snap.metrics[k] as number | null;
                    const baseVal = baseline && baseline.id !== snap.id ? baseline.metrics[k] as number | null : null;
                    return (
                      <div key={k} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div style={{ fontSize: 9, color: "var(--muted-foreground)" }}>{METRIC_LABELS[k]}</div>
                        <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 700, color: baseVal !== null ? deltaColor(val, baseVal) : "oklch(0.720 0.004 250)" }}>
                          {baseVal !== null && deltaIcon(val, baseVal)}
                          {val ?? "—"}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Compare selectors */}
                <div style={{ marginTop: 12, display: "flex", gap: 6 }}>
                  <button
                    onClick={() => setCompareA(compareA === snap.id ? null : snap.id)}
                    style={{ fontSize: 9, fontWeight: 600, padding: "3px 8px", borderRadius: 4, border: "1px solid oklch(0.720 0.180 250 / 30%)", background: compareA === snap.id ? "oklch(0.720 0.180 250 / 20%)" : "transparent", color: "var(--primary)", cursor: "pointer" }}
                  >
                    {compareA === snap.id ? "✓ A" : "Set A"}
                  </button>
                  <button
                    onClick={() => setCompareB(compareB === snap.id ? null : snap.id)}
                    style={{ fontSize: 9, fontWeight: 600, padding: "3px 8px", borderRadius: 4, border: "1px solid oklch(0.720 0.180 130 / 30%)", background: compareB === snap.id ? "oklch(0.720 0.180 130 / 20%)" : "transparent", color: "oklch(0.720 0.180 130)", cursor: "pointer" }}
                  >
                    {compareB === snap.id ? "✓ B" : "Set B"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
