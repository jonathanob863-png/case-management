import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Trash2, Download, TrendingUp, TrendingDown, Minus, Star, StarOff, Archive } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";

interface MetricSnapshot {
  id: string;
  savedAt: string;
  label: string;
  isBaseline?: boolean;
  metrics: {
    approvalQueueDepth: number;
    slaBreaches: number;
    slaApproaching: number;
    openCases: number;
    highPriorityCases: number;
    closedThisWeek: number;
    activeServiceRequests: number;
    teamCapacityPct: number | null;
  };
}

const STORAGE_KEY = "clarix_saved_snapshots";
const SCHEDULE_KEY = "clarix_snapshot_schedule";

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

  const [snapshots, setSnapshots] = useState<MetricSnapshot[]>([]);
  const [compareA, setCompareA] = useState<string | null>(null);
  const [compareB, setCompareB] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduleCadence, setScheduleCadence] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [scheduleSaved, setScheduleSaved] = useState(false);
  const [showSchedulePanel, setShowSchedulePanel] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setSnapshots(JSON.parse(raw));
      const sched = JSON.parse(localStorage.getItem(SCHEDULE_KEY) ?? "{}");
      if (sched.enabled) setScheduleEnabled(true);
      if (sched.cadence) setScheduleCadence(sched.cadence);
    } catch { /* ignore */ }
  }, []);

  const save = (updated: MetricSnapshot[]) => {
    setSnapshots(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  };

  const deleteSnapshot = (id: string) => {
    save(snapshots.filter(s => s.id !== id));
    if (compareA === id) setCompareA(null);
    if (compareB === id) setCompareB(null);
  };

  const renameSnapshot = (id: string, label: string) => {
    save(snapshots.map(s => s.id === id ? { ...s, label } : s));
    setEditingId(null);
  };

  const setBaseline = (id: string) => {
    save(snapshots.map(s => ({ ...s, isBaseline: s.id === id ? !s.isBaseline : false })));
  };

  const exportSnapshot = (snap: MetricSnapshot) => {
    const lines = [
      `TriveraCore Metrics Snapshot — ${snap.label}`,
      `Saved: ${new Date(snap.savedAt).toLocaleString("en-GB")}`,
      snap.isBaseline ? "★ BASELINE" : "",
      "",
      ...METRIC_KEYS.map(k => `${METRIC_LABELS[k]}: ${snap.metrics[k as keyof typeof snap.metrics] ?? "—"}`),
    ].filter(l => l !== undefined);
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clarix-snapshot-${snap.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadAll = () => {
    if (snapshots.length === 0) return;
    // Export as JSON archive
    const archive = {
      exportedAt: new Date().toISOString(),
      totalSnapshots: snapshots.length,
      snapshots,
    };
    const blob = new Blob([JSON.stringify(archive, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clarix-snapshots-archive-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);

    // Also export as CSV
    const csvRows = [
      ["Label", "Saved At", "Baseline", ...METRIC_KEYS.map(k => METRIC_LABELS[k])],
      ...snapshots.map(s => [
        s.label,
        new Date(s.savedAt).toLocaleString("en-GB"),
        s.isBaseline ? "YES" : "NO",
        ...METRIC_KEYS.map(k => String(s.metrics[k as keyof typeof s.metrics] ?? "")),
      ]),
    ];
    const csv = csvRows.map(r => r.map(v => `"${v}"`).join(",")).join("\n");
    const csvBlob = new Blob([csv], { type: "text/csv" });
    const csvUrl = URL.createObjectURL(csvBlob);
    const csvA = document.createElement("a");
    csvA.href = csvUrl;
    csvA.download = `clarix-snapshots-archive-${new Date().toISOString().split("T")[0]}.csv`;
    csvA.click();
    URL.revokeObjectURL(csvUrl);
  };

  const saveSchedule = () => {
    localStorage.setItem(SCHEDULE_KEY, JSON.stringify({ enabled: scheduleEnabled, cadence: scheduleCadence }));
    setScheduleSaved(true);
    setTimeout(() => setScheduleSaved(false), 2500);
  };

  const baseline = snapshots.find(s => s.isBaseline);
  const snapA = snapshots.find(s => s.id === compareA);
  const snapB = snapshots.find(s => s.id === compareB);

  if (!isManager) {
    return (
      <div style={{ minHeight: "100vh", background: "oklch(0.090 0.010 250)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ color: "oklch(0.540 0.012 250)", fontSize: 14 }}>Access restricted to managers and admins.</div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "oklch(0.090 0.010 250)", color: "oklch(0.920 0.004 250)", fontFamily: "Inter, system-ui, sans-serif" }}>
      {/* Header */}
      <div style={{ borderBottom: "1px solid oklch(1 0 0 / 8%)", padding: "14px 28px", display: "flex", alignItems: "center", gap: 14 }}>
        <button onClick={() => navigate("/hub")} style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", cursor: "pointer", color: "oklch(0.540 0.012 250)", fontSize: 12, padding: 0 }}>
          <ArrowLeft size={14} /> Back to Hub
        </button>
        <div style={{ width: 1, height: 16, background: "oklch(1 0 0 / 10%)" }} />
        <div style={{ fontSize: 15, fontWeight: 700, color: "oklch(0.920 0.004 250)" }}>Saved Snapshots</div>
        <div style={{ fontSize: 11, color: "oklch(0.540 0.012 250)" }}>— Historical Manager Portal Metrics</div>
        <div style={{ flex: 1 }} />
        {snapshots.length > 0 && (
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={() => setShowSchedulePanel(p => !p)}
              style={{
                display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 600,
                color: scheduleEnabled ? "oklch(0.720 0.190 65)" : "oklch(0.540 0.012 250)",
                background: scheduleEnabled ? "oklch(0.720 0.190 65 / 10%)" : "oklch(0.160 0.010 250)",
                border: `1px solid ${scheduleEnabled ? "oklch(0.720 0.190 65 / 30%)" : "oklch(1 0 0 / 10%)"}`,
                borderRadius: 6, padding: "5px 12px", cursor: "pointer",
              }}
            >
              Auto-Save {scheduleEnabled ? `(${scheduleCadence})` : "Off"}
            </button>
            <button
              onClick={downloadAll}
              style={{
                display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 600,
                color: "oklch(0.720 0.180 250)", background: "oklch(0.720 0.180 250 / 10%)",
                border: "1px solid oklch(0.720 0.180 250 / 25%)", borderRadius: 6, padding: "5px 12px", cursor: "pointer",
              }}
            >
              <Archive size={11} /> Download All ({snapshots.length})
            </button>
          </div>
        )}
        <div style={{ fontSize: 10, color: "oklch(0.400 0.010 250)" }}>{snapshots.length} snapshot{snapshots.length !== 1 ? "s" : ""}</div>
      </div>

      {/* Auto-save schedule panel */}
      {showSchedulePanel && (
        <div style={{ background: "oklch(0.115 0.010 250)", borderBottom: "1px solid oklch(0.720 0.190 65 / 20%)", padding: "14px 28px", display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "oklch(0.720 0.190 65)" }}>Auto-Save Schedule</div>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: "oklch(0.720 0.004 250)", cursor: "pointer" }}>
            <input type="checkbox" checked={scheduleEnabled} onChange={e => setScheduleEnabled(e.target.checked)} style={{ accentColor: "oklch(0.720 0.190 65)" }} />
            Enable automatic snapshots
          </label>
          <select
            value={scheduleCadence}
            onChange={e => setScheduleCadence(e.target.value as any)}
            disabled={!scheduleEnabled}
            style={{ fontSize: 11, background: "oklch(0.160 0.010 250)", color: "oklch(0.720 0.004 250)", border: "1px solid oklch(1 0 0 / 15%)", borderRadius: 4, padding: "4px 8px", cursor: "pointer" }}
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
          <button
            onClick={saveSchedule}
            style={{ fontSize: 11, fontWeight: 600, background: scheduleSaved ? "oklch(0.388 0.130 145)" : "oklch(0.720 0.190 65)", color: scheduleSaved ? "white" : "oklch(0.100 0.010 250)", border: "none", borderRadius: 4, padding: "5px 14px", cursor: "pointer" }}
          >{scheduleSaved ? "Saved!" : "Save"}</button>
          <div style={{ fontSize: 10, color: "oklch(0.400 0.010 250)" }}>
            {scheduleEnabled ? `Snapshots will be auto-saved ${scheduleCadence} when you open the Hub.` : "Auto-save is currently disabled."}
          </div>
        </div>
      )}

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "28px 28px" }}>

        {/* Baseline info banner */}
        {baseline && (
          <div style={{ background: "oklch(0.720 0.190 65 / 8%)", border: "1px solid oklch(0.720 0.190 65 / 25%)", borderRadius: 8, padding: "10px 16px", marginBottom: 20, display: "flex", alignItems: "center", gap: 10 }}>
            <Star size={12} color="oklch(0.720 0.190 65)" fill="oklch(0.720 0.190 65)" />
            <div style={{ fontSize: 11, color: "oklch(0.720 0.190 65)", fontWeight: 600 }}>Baseline: {baseline.label}</div>
            <div style={{ fontSize: 10, color: "oklch(0.540 0.012 250)" }}>— {new Date(baseline.savedAt).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}. All snapshots show delta vs this baseline.</div>
            <button onClick={() => setBaseline(baseline.id)} style={{ marginLeft: "auto", fontSize: 10, color: "oklch(0.540 0.012 250)", background: "none", border: "none", cursor: "pointer" }}>Clear baseline</button>
          </div>
        )}

        {snapshots.length === 0 ? (
          <div style={{ textAlign: "center", padding: "80px 0" }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>📊</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: "oklch(0.720 0.004 250)", marginBottom: 8 }}>No snapshots yet</div>
            <div style={{ fontSize: 12, color: "oklch(0.400 0.010 250)", maxWidth: 360, margin: "0 auto" }}>
              Snapshots are automatically saved when you export metrics from the Manager Portal. Open the Hub, click "Print / Share", then export CSV or Report.
            </div>
            <button onClick={() => navigate("/hub")} style={{ marginTop: 20, background: "oklch(0.620 0.230 250)", color: "white", border: "none", borderRadius: 6, padding: "8px 20px", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>Go to Hub</button>
          </div>
        ) : (
          <>
            {/* Snapshot list */}
            <div style={{ marginBottom: 32 }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "oklch(0.540 0.012 250)", marginBottom: 12 }}>All Snapshots</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {snapshots.map(snap => {
                  const bl = baseline && baseline.id !== snap.id ? baseline : null;
                  return (
                    <div key={snap.id} style={{
                      background: snap.isBaseline ? "oklch(0.720 0.190 65 / 5%)" : "oklch(0.115 0.010 250)",
                      border: `1px solid ${snap.isBaseline ? "oklch(0.720 0.190 65 / 40%)" : compareA === snap.id || compareB === snap.id ? "oklch(0.620 0.230 250 / 50%)" : "oklch(1 0 0 / 7%)"}`,
                      borderRadius: 8, padding: "12px 16px",
                      display: "flex", alignItems: "center", gap: 14,
                    }}>
                      {/* Baseline star */}
                      <button onClick={() => setBaseline(snap.id)} style={{ background: "none", border: "none", cursor: "pointer", padding: 2, flexShrink: 0 }} title={snap.isBaseline ? "Remove baseline" : "Set as baseline"}>
                        {snap.isBaseline
                          ? <Star size={13} color="oklch(0.720 0.190 65)" fill="oklch(0.720 0.190 65)" />
                          : <StarOff size={13} color="oklch(0.400 0.010 250)" />}
                      </button>

                      {/* Label */}
                      <div style={{ flex: 1 }}>
                        {editingId === snap.id ? (
                          <input autoFocus value={editLabel} onChange={e => setEditLabel(e.target.value)}
                            onBlur={() => renameSnapshot(snap.id, editLabel || snap.label)}
                            onKeyDown={e => { if (e.key === "Enter") renameSnapshot(snap.id, editLabel || snap.label); }}
                            style={{ fontSize: 13, fontWeight: 600, background: "oklch(0.160 0.010 250)", border: "1px solid oklch(0.620 0.230 250 / 40%)", borderRadius: 4, padding: "2px 8px", color: "oklch(0.920 0.004 250)", outline: "none" }}
                          />
                        ) : (
                          <span style={{ fontSize: 13, fontWeight: 600, color: snap.isBaseline ? "oklch(0.720 0.190 65)" : "oklch(0.920 0.004 250)", cursor: "pointer" }}
                            onClick={() => { setEditingId(snap.id); setEditLabel(snap.label); }} title="Click to rename"
                          >{snap.label}{snap.isBaseline && <span style={{ fontSize: 9, marginLeft: 6, color: "oklch(0.720 0.190 65)" }}>★ BASELINE</span>}</span>
                        )}
                        <div style={{ fontSize: 10, color: "oklch(0.400 0.010 250)", marginTop: 2 }}>
                          {new Date(snap.savedAt).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </div>

                      {/* Mini KPI strip with baseline delta */}
                      <div style={{ display: "flex", gap: 12 }}>
                        {(["openCases", "slaBreaches", "closedThisWeek"] as const).map(k => {
                          const val = snap.metrics[k];
                          const blVal = bl ? bl.metrics[k] : null;
                          const diff = blVal !== null ? val - blVal : null;
                          return (
                            <div key={k} style={{ textAlign: "center" }}>
                              <div style={{ display: "flex", alignItems: "baseline", gap: 4, justifyContent: "center" }}>
                                <div style={{ fontSize: 16, fontWeight: 800, color: "oklch(0.720 0.180 250)", lineHeight: 1 }}>{val}</div>
                                {diff !== null && (
                                  <div style={{ fontSize: 9, fontWeight: 700, color: diff > 0 ? "#d32f2f" : diff < 0 ? "#388e3c" : "#aaa" }}>
                                    {diff > 0 ? `+${diff}` : diff}
                                  </div>
                                )}
                              </div>
                              <div style={{ fontSize: 8, color: "oklch(0.400 0.010 250)", marginTop: 2 }}>{METRIC_LABELS[k]}</div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Compare toggles */}
                      <div style={{ display: "flex", gap: 6 }}>
                        <button onClick={() => setCompareA(compareA === snap.id ? null : snap.id)}
                          style={{ fontSize: 9, fontWeight: 700, padding: "3px 8px", borderRadius: 4, cursor: "pointer", background: compareA === snap.id ? "oklch(0.620 0.230 250)" : "oklch(0.200 0.010 250)", color: compareA === snap.id ? "white" : "oklch(0.540 0.012 250)", border: `1px solid ${compareA === snap.id ? "oklch(0.620 0.230 250)" : "oklch(1 0 0 / 10%)"}` }}
                        >A</button>
                        <button onClick={() => setCompareB(compareB === snap.id ? null : snap.id)}
                          style={{ fontSize: 9, fontWeight: 700, padding: "3px 8px", borderRadius: 4, cursor: "pointer", background: compareB === snap.id ? "oklch(0.720 0.190 65)" : "oklch(0.200 0.010 250)", color: compareB === snap.id ? "oklch(0.100 0.010 250)" : "oklch(0.540 0.012 250)", border: `1px solid ${compareB === snap.id ? "oklch(0.720 0.190 65)" : "oklch(1 0 0 / 10%)"}` }}
                        >B</button>
                      </div>

                      <button onClick={() => exportSnapshot(snap)} style={{ background: "none", border: "none", cursor: "pointer", color: "oklch(0.540 0.012 250)", padding: 4 }} title="Export"><Download size={13} /></button>
                      <button onClick={() => deleteSnapshot(snap.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "oklch(0.540 0.012 250)", padding: 4 }} title="Delete"><Trash2 size={13} /></button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Baseline comparison table */}
            {baseline && (
              <div style={{ marginBottom: 32 }}>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "oklch(0.540 0.012 250)", marginBottom: 12 }}>
                  All Snapshots vs Baseline ({baseline.label})
                </div>
                <div style={{ background: "oklch(0.115 0.010 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, overflow: "hidden" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr " + snapshots.filter(s => !s.isBaseline).map(() => "90px").join(" "), borderBottom: "1px solid oklch(1 0 0 / 7%)", padding: "8px 16px", background: "oklch(0.130 0.010 250)" }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.540 0.012 250)" }}>Metric</div>
                    {snapshots.filter(s => !s.isBaseline).map(s => (
                      <div key={s.id} style={{ fontSize: 9, fontWeight: 700, color: "oklch(0.720 0.180 250)", textAlign: "center", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.label.slice(0, 12)}</div>
                    ))}
                  </div>
                  {METRIC_KEYS.map((k, idx) => {
                    const blVal = baseline.metrics[k as keyof typeof baseline.metrics] as number | null;
                    const higherIsBetter = k === "closedThisWeek" || k === "teamCapacityPct";
                    return (
                      <div key={k} style={{ display: "grid", gridTemplateColumns: "1fr " + snapshots.filter(s => !s.isBaseline).map(() => "90px").join(" "), padding: "8px 16px", background: idx % 2 === 0 ? "transparent" : "oklch(0.120 0.008 250)", borderBottom: idx < METRIC_KEYS.length - 1 ? "1px solid oklch(1 0 0 / 5%)" : "none", alignItems: "center" }}>
                        <div style={{ fontSize: 11, color: "oklch(0.720 0.004 250)" }}>{METRIC_LABELS[k]}</div>
                        {snapshots.filter(s => !s.isBaseline).map(s => {
                          const val = s.metrics[k as keyof typeof s.metrics] as number | null;
                          const diff = blVal !== null && val !== null ? val - blVal : null;
                          return (
                            <div key={s.id} style={{ textAlign: "center" }}>
                              <div style={{ fontSize: 13, fontWeight: 700, color: "oklch(0.720 0.004 250)" }}>{val ?? "—"}</div>
                              {diff !== null && diff !== 0 && (
                                <div style={{ fontSize: 9, fontWeight: 700, color: deltaColor(val, blVal, higherIsBetter) }}>
                                  {diff > 0 ? "+" : ""}{diff}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* A/B Comparison panel */}
            {snapA && snapB && (
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "oklch(0.540 0.012 250)", marginBottom: 12 }}>Comparison: A vs B</div>
                <div style={{ background: "oklch(0.115 0.010 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, overflow: "hidden" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 120px 120px 80px", borderBottom: "1px solid oklch(1 0 0 / 7%)", padding: "10px 16px", background: "oklch(0.130 0.010 250)" }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.540 0.012 250)" }}>Metric</div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.720 0.180 250)", textAlign: "center" }}>A — {snapA.label}</div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.720 0.190 65)", textAlign: "center" }}>B — {snapB.label}</div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.540 0.012 250)", textAlign: "center" }}>Change</div>
                  </div>
                  {METRIC_KEYS.map((k, idx) => {
                    const valA = snapA.metrics[k as keyof typeof snapA.metrics] as number | null;
                    const valB = snapB.metrics[k as keyof typeof snapB.metrics] as number | null;
                    const higherIsBetter = k === "closedThisWeek" || k === "teamCapacityPct";
                    const diff = valA !== null && valB !== null ? valA - valB : null;
                    return (
                      <div key={k} style={{ display: "grid", gridTemplateColumns: "1fr 120px 120px 80px", padding: "9px 16px", background: idx % 2 === 0 ? "transparent" : "oklch(0.120 0.008 250)", borderBottom: idx < METRIC_KEYS.length - 1 ? "1px solid oklch(1 0 0 / 5%)" : "none", alignItems: "center" }}>
                        <div style={{ fontSize: 11, color: "oklch(0.720 0.004 250)" }}>{METRIC_LABELS[k]}</div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.720 0.180 250)", textAlign: "center" }}>{valA ?? "—"}</div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.720 0.190 65)", textAlign: "center" }}>{valB ?? "—"}</div>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
                          {deltaIcon(valA, valB)}
                          {diff !== null && <span style={{ fontSize: 11, fontWeight: 700, color: deltaColor(valA, valB, higherIsBetter) }}>{diff > 0 ? "+" : ""}{diff}</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div style={{ fontSize: 10, color: "oklch(0.400 0.010 250)", marginTop: 8, textAlign: "right" }}>
                  A = {new Date(snapA.savedAt).toLocaleString("en-GB")} · B = {new Date(snapB.savedAt).toLocaleString("en-GB")}
                </div>
              </div>
            )}

            {(compareA || compareB) && !(snapA && snapB) && (
              <div style={{ textAlign: "center", padding: "20px 0", fontSize: 12, color: "oklch(0.540 0.012 250)" }}>
                Select one more snapshot to compare (mark as A or B above).
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
