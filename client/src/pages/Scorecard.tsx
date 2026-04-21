import SopDownloadButton from "@/components/SopDownloadButton";
import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  BarChart2, Plus, Loader2, TrendingUp, TrendingDown,
  Download, Upload, ChevronDown, ChevronRight, User, Mail,
  GitCompare, AlertTriangle, Bell, History,
  Sparkles, BrainCircuit, Copy, CheckCheck, RefreshCw
} from "lucide-react";
import { Chart, registerables } from "chart.js";
import { STALE_STANDARD } from "../lib/queryConfig";

Chart.register(...registerables);

// ─── Constants ────────────────────────────────────────────────────────────────
// Dynamic region colors — auto-assigned to any region from the data
const DYNAMIC_PALETTE = [
  { borderColor: "#f85149", color: "rgba(248,81,73,0.12)" },
  { borderColor: "#58a6ff", color: "rgba(88,166,255,0.12)" },
  { borderColor: "#f0883e", color: "rgba(240,136,62,0.12)" },
  { borderColor: "#a371f7", color: "rgba(163,113,247,0.12)" },
  { borderColor: "#3fb950", color: "rgba(63,185,80,0.12)" },
  { borderColor: "#f778ba", color: "rgba(247,120,186,0.12)" },
  { borderColor: "#d2a8ff", color: "rgba(210,168,255,0.12)" },
  { borderColor: "#79c0ff", color: "rgba(121,192,255,0.12)" },
];
function getRegionConfig(region: string, idx: number) {
  const palette = DYNAMIC_PALETTE[idx % DYNAMIC_PALETTE.length];
  return { icon: "🌐", ...palette };
}
function getRegionChartColor(idx: number) {
  return DYNAMIC_PALETTE[idx % DYNAMIC_PALETTE.length].borderColor;
}

const OPS_METRICS: { key: string; label: string; suffix?: string; higherIsBetter?: boolean }[] = [
  { key: "highPriorityCompleted", label: "High Priority Completed",  higherIsBetter: true  },
  { key: "avgTimeHighPriority",   label: "Avg Time High Priority",   suffix: " days", higherIsBetter: false },
  { key: "avgTimeToComplete",     label: "Avg Time to Complete",     suffix: " days", higherIsBetter: false },
  { key: "avgTimeAllProducts",    label: "Avg Time All Products",    suffix: " days", higherIsBetter: false },
  { key: "customerSatisfaction",  label: "Customer Satisfaction",    suffix: "%",     higherIsBetter: true  },

];

const DEFAULT_TARGETS: Record<string, number> = {
  highPriorityCompleted: 25,
  avgTimeHighPriority:   2.0,
  avgTimeToComplete:     3.5,
  avgTimeAllProducts:    4.5,
  customerSatisfaction:  90,

};

const CHART_CONFIGS = [
  { key: "highPriorityCompleted", title: "📈 High Priority Completed" },
  { key: "avgTimeToComplete",     title: "⏱️ Avg Time to Complete"    },
  { key: "customerSatisfaction",  title: "⭐ Customer Satisfaction"   },
];

const CSV_TEMPLATE = `weekKey,region,metricType,value,analyst,target
2026-W15,Global,highPriorityCompleted,30,,
2026-W15,APAC,avgTimeToComplete,3.5,,
2026-W15,EMEA,customerSatisfaction,94,,
2026-W15,AMER,highPriorityCompleted,12,,`;

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getTargetPct(value: number, target: number, higherIsBetter?: boolean): number {
  if (!target) return 0;
  return Math.min(100, Math.round(
    (higherIsBetter ? value / target : target / Math.max(value, 0.01)) * 100
  ));
}

function countUnderperforming(regionData: Record<string, number>, targets: Record<string, number>): number {
  return OPS_METRICS.filter(m => {
    const val = regionData[m.key] ?? 0;
    const target = targets[m.key] ?? 0;
    if (!target || val === 0) return false;
    return getTargetPct(val, target, m.higherIsBetter) < 70;
  }).length;
}

function TrendBadge({ direction, percentChange }: { direction: string; percentChange: string }) {
  if (direction === "same") return <span className="text-xs text-muted-foreground">—</span>;
  const isUp = direction === "up";
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${isUp ? "text-green-400" : "text-red-400"}`}>
      {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {percentChange}%
    </span>
  );
}

function TargetBar({ value, target, higherIsBetter }: { value: number; target: number; higherIsBetter?: boolean }) {
  if (!target) return null;
  const pct = getTargetPct(value, target, higherIsBetter);
  const barColor = pct >= 90 ? "#3fb950" : pct >= 70 ? "#f0883e" : "#f85149";
  return (
    <div className="mt-1">
      <div className="flex justify-between items-center mb-0.5">
        <span className="text-xs" style={{ color: barColor }}>{pct}% of target</span>
        <span className="text-xs text-muted-foreground">Target: {target % 1 === 0 ? target : target.toFixed(1)}</span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: barColor }} />
      </div>
    </div>
  );
}

// ─── Trend Chart ──────────────────────────────────────────────────────────────
function ScorecardChart({
  canvasId, allWeeksData, compareWeeksData, metricKey, title, compareWeek
}: {
  canvasId: string;
  allWeeksData: { week: string; data: Record<string, Record<string, number>> }[];
  compareWeeksData?: { week: string; data: Record<string, Record<string, number>> }[];
  metricKey: string;
  title: string;
  compareWeek?: string;
}) {
  const chartRef = useRef<Chart | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showAggregate, setShowAggregate] = useState(false);

  useEffect(() => {
    if (!canvasRef.current || allWeeksData.length === 0) return;
    if (chartRef.current) chartRef.current.destroy();

    // Derive regions dynamically from the data
    const chartRegions = Array.from(new Set(allWeeksData.flatMap(w => Object.keys(w.data))));
    // Compute team aggregate: average of non-Global regions per week
    const aggregateData = allWeeksData.map(w => {
      const regionKeys = chartRegions.filter(r => r !== "Global");
      const vals = regionKeys.map(r => w.data[r]?.[metricKey]).filter((v): v is number => v != null);
      return vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    });

    const primaryDatasets = chartRegions.map((region, idx) => ({
      label: region,
      data: allWeeksData.map(w => w.data[region]?.[metricKey] ?? 0),
      borderColor: getRegionChartColor(idx),
      backgroundColor: getRegionChartColor(idx) + "33",
      tension: 0.3, fill: false, pointRadius: 4, pointHoverRadius: 6, borderWidth: 2,
      hidden: showAggregate,
    }));

    const aggregateDataset = showAggregate ? [{
      label: "Team Aggregate (avg)",
      data: aggregateData,
      borderColor: "#2ed573",
      backgroundColor: "rgba(46,213,115,0.12)",
      tension: 0.3, fill: true, pointRadius: 5, pointHoverRadius: 7, borderWidth: 2.5,
    }] : [];

    const compareDatasets = compareWeek && compareWeeksData && compareWeeksData.length > 0
      ? chartRegions.map((region, idx) => ({
          label: `${region} (${compareWeek})`,
          data: compareWeeksData.map(w => w.data[region]?.[metricKey] ?? 0),
          borderColor: getRegionChartColor(idx),
          backgroundColor: "transparent",
          tension: 0.3, fill: false, pointRadius: 3, pointHoverRadius: 5,
          borderWidth: 1.5, borderDash: [5, 4],
          hidden: showAggregate,
        }))
      : [];

    chartRef.current = new Chart(canvasRef.current, {
      type: "line",
      data: { labels: allWeeksData.map(w => w.week), datasets: [...primaryDatasets, ...aggregateDataset, ...compareDatasets] },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { position: "bottom", labels: { color: "var(--muted-foreground)", padding: 10, usePointStyle: true, font: { size: 10 } } },
        },
        scales: {
          x: { grid: { color: "rgba(255,255,255,0.06)" }, ticks: { color: "var(--muted-foreground)", font: { size: 10 } } },
          y: { grid: { color: "rgba(255,255,255,0.06)" }, ticks: { color: "var(--muted-foreground)" }, beginAtZero: true },
        },
      },
    });
    return () => { chartRef.current?.destroy(); };
  }, [allWeeksData, compareWeeksData, metricKey, compareWeek, showAggregate]);

  return (
    <div className="rounded-xl p-4" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <button
          onClick={() => setShowAggregate(a => !a)}
          className={`text-xs px-2 py-0.5 rounded border transition-colors ${
            showAggregate
              ? "bg-green-500/20 text-green-400 border-green-500/40"
              : "bg-white/5 text-muted-foreground border-white/10 hover:text-foreground"
          }`}
        >
          {showAggregate ? "Team Agg" : "Per Region"}
        </button>
      </div>
      <div style={{ height: 220 }}><canvas ref={canvasRef} id={canvasId} /></div>
    </div>
  );
}

// ─── Analyst Drill-down ───────────────────────────────────────────────────────
function AnalystDrilldown({ weekKey, region }: { weekKey: string; region: string }) {
  const { data, isLoading } = trpc.scorecard.getAnalystBreakdown.useQuery(
    { weekKey, region }, { staleTime: STALE_STANDARD, enabled: !!weekKey });
  if (isLoading) return <div className="flex justify-center py-3"><Loader2 className="w-4 h-4 animate-spin text-muted-foreground" /></div>;
  if (!data || data.length === 0) return <p className="text-xs text-muted-foreground text-center py-3">No analyst data for this week.</p>;
  return (
    <div className="mt-3 space-y-2">
      {data.map(({ analyst, metrics }) => (
        <div key={analyst} className="rounded-lg p-2.5" style={{ background: "rgba(0,0,0,0.25)" }}>
          <div className="flex items-center gap-1.5 mb-2">
            <User className="w-3 h-3 text-muted-foreground" />
            <span className="text-xs font-semibold text-foreground">{analyst}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            {OPS_METRICS.map(m => {
              const val = metrics[m.key] ?? 0;
              if (val === 0) return null;
              return (
                <div key={m.key} className="flex justify-between items-center px-1.5 py-0.5 rounded" style={{ background: "rgba(255,255,255,0.04)" }}>
                  <span className="text-xs text-muted-foreground truncate flex-1 mr-1">{m.label}</span>
                  <span className="text-xs font-bold text-foreground shrink-0">{val % 1 === 0 ? val : val.toFixed(1)}{m.suffix ?? ""}</span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── History Table ────────────────────────────────────────────────────────────
function HistoryTable({ allWeeksData }: { allWeeksData: { week: string; data: Record<string, Record<string, number>> }[] }) {
  const [expandedMetric, setExpandedMetric] = useState<string | null>(null);
  if (allWeeksData.length === 0) return null;

  const sortedWeeks = [...allWeeksData].sort((a, b) => b.week.localeCompare(a.week));

  return (
    <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
      <div className="flex items-center gap-2 px-4 py-3" style={{ background: "rgba(255,255,255,0.04)", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
        <History className="w-4 h-4 text-muted-foreground" />
        <span className="text-sm font-semibold text-foreground">Scorecard History</span>
        <span className="text-xs text-muted-foreground ml-1">({sortedWeeks.length} weeks)</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr style={{ background: "rgba(255,255,255,0.03)", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
              <th className="text-left px-4 py-2 text-muted-foreground font-medium sticky left-0" style={{ background: "rgba(13,17,23,0.95)" }}>KPI</th>
              {sortedWeeks.map(w => (
                <th key={w.week} className="text-center px-3 py-2 text-muted-foreground font-medium whitespace-nowrap">{w.week}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {OPS_METRICS.map((m, idx) => (
              <>
                <tr
                  key={m.key}
                  className="cursor-pointer"
                  style={{ background: idx % 2 === 0 ? "rgba(255,255,255,0.01)" : "transparent", borderBottom: "1px solid rgba(255,255,255,0.04)" }}
                  onClick={() => setExpandedMetric(expandedMetric === m.key ? null : m.key)}
                >
                  <td className="px-4 py-2 font-medium text-foreground sticky left-0 flex items-center gap-1.5" style={{ background: idx % 2 === 0 ? "rgba(13,17,23,0.97)" : "rgba(13,17,23,0.95)" }}>
                    {expandedMetric === m.key ? <ChevronDown className="w-3 h-3 text-muted-foreground" /> : <ChevronRight className="w-3 h-3 text-muted-foreground" />}
                    {m.label}
                  </td>
                  {sortedWeeks.map(w => {
                    // Show Global value in main row
                    const val = w.data["Global"]?.[m.key] ?? 0;
                    return (
                      <td key={w.week} className="text-center px-3 py-2 text-foreground">
                        {val > 0 ? `${val % 1 === 0 ? val : val.toFixed(1)}${m.suffix ?? ""}` : <span className="text-muted-foreground">—</span>}
                      </td>
                    );
                  })}
                </tr>
                {expandedMetric === m.key && Object.keys(allWeeksData[0]?.data ?? {}).filter(r => r !== "Global").map((region, rIdx) => {
                  const cfg = getRegionConfig(region, rIdx + 1);
                  return (
                    <tr key={`${m.key}-${region}`} style={{ background: "rgba(0,0,0,0.2)", borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
                      <td className="px-4 py-1.5 sticky left-0" style={{ background: "rgba(0,0,0,0.4)" }}>
                        <span className="ml-5 text-xs" style={{ color: cfg.borderColor }}>{cfg.icon} {region}</span>
                      </td>
                      {sortedWeeks.map(w => {
                        const val = w.data[region]?.[m.key] ?? 0;
                        return (
                          <td key={w.week} className="text-center px-3 py-1.5 text-xs" style={{ color: cfg.borderColor }}>
                            {val > 0 ? `${val % 1 === 0 ? val : val.toFixed(1)}${m.suffix ?? ""}` : <span className="text-muted-foreground">—</span>}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function Scorecard() {
  const [selectedWeek, setSelectedWeek] = useState<string | undefined>(undefined);
  const [compareWeek, setCompareWeek] = useState<string>("none");
  const [compareMode, setCompareMode] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [expandedRegions, setExpandedRegions] = useState<Set<string>>(new Set());
  const [targets, setTargets] = useState<Record<string, number>>(DEFAULT_TARGETS);
  const [targetsOpen, setTargetsOpen] = useState(false);
  const [alertingRegion, setAlertingRegion] = useState<string | null>(null);
  const [form, setForm] = useState({ weekKey: "", region: "Global", metricType: OPS_METRICS[0]!.key, value: "" });

  const { data: dashboard, isLoading, refetch } = trpc.scorecard.getDashboard.useQuery(
    { selectedWeek }, { staleTime: STALE_STANDARD, refetchOnWindowFocus: false });

  const { data: dbTargets } = trpc.scorecard.getTargets.useQuery(undefined, { staleTime: STALE_STANDARD, refetchOnWindowFocus: false });

  // Load DB targets on mount
  useEffect(() => {
    if (dbTargets && Object.keys(dbTargets).length > 0) {
      setTargets(t => ({ ...t, ...dbTargets }));
    }
  }, [dbTargets]);

  const { data: compareDashboard } = trpc.scorecard.getDashboard.useQuery(
    { selectedWeek: compareWeek === "none" ? undefined : compareWeek }, { staleTime: STALE_STANDARD, enabled: compareMode && compareWeek !== "none", refetchOnWindowFocus: false });

  const upsertMut = trpc.scorecard.upsert.useMutation({
    onSuccess: () => { toast.success("Metric saved"); setAddOpen(false); refetch(); setForm({ weekKey: "", region: "Global", metricType: OPS_METRICS[0]!.key, value: "" }); },
    onError: () => toast.error("Failed to save metric"),
  });

  const bulkImportMut = trpc.scorecard.bulkImport.useMutation({
    onSuccess: (res) => {
      toast.success(`Imported ${res.imported} rows${res.skipped > 0 ? `, skipped ${res.skipped}` : ""}`);
      setImportOpen(false); setImportText(""); refetch();
    },
    onError: () => toast.error("Import failed — check CSV format"),
  });

  const saveTargetsMut = trpc.scorecard.saveTargets.useMutation({
    onSuccess: () => { toast.success("Targets saved to database"); setTargetsOpen(false); },
    onError: () => toast.error("Failed to save targets"),
  });

  const sendSummaryMut = trpc.scorecard.sendScorecardSummary.useMutation({
    onSuccess: () => toast.success("Scorecard summary sent!"),
    onError: () => toast.error("Failed to send summary"),
  });

  const aiNarrativeMut = trpc.scorecard.aiGenerateNarrative.useMutation();
  const aiAnomalyMut = trpc.scorecard.aiDetectAnomalies.useMutation();
  const autoPopulateMut = trpc.scorecard.autoPopulateFromCases.useMutation({
    onSuccess: (d: any) => { toast.success(`Auto-populated ${d.populated} metrics from live case data`); refetch(); },
    onError: (e: any) => toast.error("Auto-populate failed", { description: e.message }),
  });
  const [aiNarrative, setAiNarrative] = useState<string | null>(null);
  const [aiAnomalies, setAiAnomalies] = useState<any>(null);
  const [aiNarrativeLoading, setAiNarrativeLoading] = useState(false);
  const [aiAnomalyLoading, setAiAnomalyLoading] = useState(false);
  const [aiCopied, setAiCopied] = useState(false);
  const copyAi = (t: string) => { navigator.clipboard.writeText(t); setAiCopied(true); setTimeout(() => setAiCopied(false), 2000); };
  const handleNarrative = async () => {
    if (!selectedWeek) { toast.error("Select a week first"); return; }
    setAiNarrativeLoading(true);
    try {
      const res = await aiNarrativeMut.mutateAsync({ weekKey: selectedWeek, region: "Global" });
      setAiNarrative(res.narrative as string);
      toast.success("AI narrative generated");
    } catch { toast.error("Narrative generation failed"); }
    finally { setAiNarrativeLoading(false); }
  };
  const handleAnomalyDetection = async () => {
    setAiAnomalyLoading(true);
    try {
      const res = await aiAnomalyMut.mutateAsync({ weekKey: selectedWeek ?? "" });
      setAiAnomalies(res);
      toast.success("Anomaly detection complete");
    } catch { toast.error("Anomaly detection failed"); }
    finally { setAiAnomalyLoading(false); }
  };
  const notifyOwnerMut = trpc.system.notifyOwner.useMutation({
    onSuccess: () => { toast.success(`SOM alerted for ${alertingRegion}`); setAlertingRegion(null); },
    onError: () => toast.error("Failed to send alert"),
  });

  useEffect(() => {
    if (dashboard?.selectedWeek && !selectedWeek) setSelectedWeek(dashboard.selectedWeek);
  }, [dashboard?.selectedWeek]);

  function toggleRegion(region: string) {
    setExpandedRegions(prev => {
      const next = new Set(prev);
      if (next.has(region)) next.delete(region); else next.add(region);
      return next;
    });
  }

  function alertSom(region: string) {
    if (!selectedWeek) return;
    const regionData = currentData[region] ?? {};
    const underKpis = OPS_METRICS.filter(m => {
      const val = regionData[m.key] ?? 0;
      const target = targets[m.key] ?? 0;
      return target > 0 && val > 0 && getTargetPct(val, target, m.higherIsBetter) < 70;
    });
    const kpiList = underKpis.map(m => {
      const val = regionData[m.key] ?? 0;
      const pct = getTargetPct(val, targets[m.key]!, m.higherIsBetter);
      return `• ${m.label}: ${val % 1 === 0 ? val : val.toFixed(1)}${m.suffix ?? ""} (${pct}% of target)`;
    }).join("\n");
    setAlertingRegion(region);
    notifyOwnerMut.mutate({
      title: `⚠️ Scorecard Alert — ${region} underperforming (${selectedWeek})`,
      content: `Region ${region} has ${underKpis.length} KPI${underKpis.length !== 1 ? "s" : ""} below 70% of target for ${selectedWeek}:\n\n${kpiList}\n\nPlease review in the TriveraCore.`,
    });
  }

  function parseAndImport() {
    const lines = importText.trim().split("\n").filter(l => l.trim());
    const dataLines = lines[0]?.toLowerCase().includes("weekkey") ? lines.slice(1) : lines;
    const rows = dataLines.map(line => {
      const [weekKey, region, metricType, value, analyst, target] = line.split(",").map(s => s.trim().replace(/^"|"$/g, ""));
      if (!weekKey || !region || !metricType || !value) return null;
      return { weekKey, region, metricType, value: parseFloat(value), analyst: analyst || undefined, target: target ? parseFloat(target) : undefined };
    }).filter(Boolean) as any[];
    if (rows.length === 0) { toast.error("No valid rows found in CSV"); return; }
    bulkImportMut.mutate({ rows });
  }

  function exportCSV() {
    if (!dashboard) return;
    const rows = ["Region,Metric,Value,Week"];
    const csvRegions = Object.keys(dashboard?.currentData ?? {});
    for (const region of csvRegions) {
      for (const m of OPS_METRICS) {
        const val = dashboard.currentData[region]?.[m.key] ?? 0;
        rows.push(`"${region}","${m.label}",${val},"${dashboard.selectedWeek}"`);
      }
    }
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(rows.join("\n"));
    a.download = `scorecard_${dashboard.selectedWeek}.csv`;
    a.click();
  }

  function downloadTemplate() {
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(CSV_TEMPLATE);
    a.download = "scorecard_import_template.csv";
    a.click();
  }

  const weeks = dashboard?.availableWeeks ?? [];
  const currentData = dashboard?.currentData ?? {};
  const trends = dashboard?.trends ?? {};
  const allWeeksData = dashboard?.allWeeksData ?? [];
  const compareAllWeeksData = compareDashboard?.allWeeksData ?? [];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(102,126,234,0.15)", border: "1px solid rgba(102,126,234,0.3)" }}>
            <BarChart2 className="w-5 h-5" style={{ color: "#667eea" }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Scorecard Dashboard</h1>
            <SopDownloadButton sopKey="scorecard" label="SOP & Working Instructions" variant="compact" />
            <p className="text-xs text-muted-foreground">Weekly KPIs across all regions</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={exportCSV} className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium text-muted-foreground hover:text-foreground transition-colors border border-border">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>

          <button
            onClick={() => selectedWeek && sendSummaryMut.mutate({ weekKey: selectedWeek })}
            disabled={!selectedWeek || sendSummaryMut.isPending}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors border disabled:opacity-40"
            style={{ color: "#58a6ff", borderColor: "rgba(88,166,255,0.3)" }}
          >
            {sendSummaryMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
            Send Summary
          </button>

          {/* Set Targets */}
          <Dialog open={targetsOpen} onOpenChange={setTargetsOpen}>
            <DialogTrigger asChild>
              <button className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium text-muted-foreground hover:text-foreground transition-colors border border-border">
                🎯 Targets
              </button>
            </DialogTrigger>
            <DialogContent className="max-w-sm">
              <DialogHeader><DialogTitle>Set KPI Targets</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">Targets are saved to the database and shared across all sessions.</p>
                {OPS_METRICS.map(m => (
                  <div key={m.key} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 gap-3">
                    <label className="text-xs text-foreground flex-1">{m.label}</label>
                    <Input
                      type="number"
                      className="w-24 text-xs"
                      value={targets[m.key] ?? ""}
                      onChange={e => setTargets(t => ({ ...t, [m.key]: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                ))}
                <Button
                  className="w-full"
                  size="sm"
                  disabled={saveTargetsMut.isPending}
                  onClick={() => saveTargetsMut.mutate({ targets })}
                >
                  {saveTargetsMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Targets to Database"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          {/* Bulk Import */}
          <Dialog open={importOpen} onOpenChange={setImportOpen}>
            <DialogTrigger asChild>
              <button className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium text-muted-foreground hover:text-foreground transition-colors border border-border">
                <Upload className="w-3.5 h-3.5" /> Bulk Import
              </button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>Bulk Import Scorecard Data</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">Paste CSV. Required: <code className="bg-muted px-1 rounded">weekKey, region, metricType, value</code>.</p>
                <button onClick={downloadTemplate} className="text-xs text-primary hover:text-primary underline">Download CSV template</button>
                <textarea
                  className="w-full h-48 rounded-md border border-border bg-background text-xs font-mono p-2 resize-none focus:outline-none focus:ring-1 focus:ring-ring"
                  placeholder={"weekKey,region,metricType,value\n2026-W15,Global,highPriorityCompleted,32"}
                  value={importText}
                  onChange={e => setImportText(e.target.value)}
                />
                <Button className="w-full" disabled={!importText.trim() || bulkImportMut.isPending} onClick={parseAndImport}>
                  {bulkImportMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : `Import ${importText.trim().split("\n").filter(l => l && !l.toLowerCase().includes("weekkey")).length} rows`}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          {/* Log Metric */}
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button size="sm" style={{ background: "linear-gradient(135deg,#667eea,#764ba2)", border: "none" }}>
                <Plus className="w-4 h-4 mr-1" /> Log Metric
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>Log Scorecard Metric</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Week Key (e.g. 2026-W14)</label>
                  <Input placeholder="2026-W14" value={form.weekKey} onChange={e => setForm(f => ({ ...f, weekKey: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Region</label>
                  <Select value={form.region} onValueChange={v => setForm(f => ({ ...f, region: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.keys(currentData).map((r, rIdx) => <SelectItem key={r} value={r}>{getRegionConfig(r, rIdx).icon} {r}</SelectItem>)}
                      <SelectItem value="Global">🌐 Global</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">KPI</label>
                  <Select value={form.metricType} onValueChange={v => setForm(f => ({ ...f, metricType: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{OPS_METRICS.map(m => <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Value</label>
                  <Input placeholder="e.g. 42" type="number" value={form.value} onChange={e => setForm(f => ({ ...f, value: e.target.value }))} />
                </div>
                <Button className="w-full" disabled={!form.weekKey || !form.value || upsertMut.isPending}
                  onClick={() => upsertMut.mutate({ weekKey: form.weekKey, region: form.region, metricType: form.metricType, value: parseFloat(form.value) })}>
                  {upsertMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Metric"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* ── Week selector + Compare toggle ── */}
      <div className="flex items-center gap-3 flex-wrap">
        <label className="text-sm text-muted-foreground">Week:</label>
        <Select value={selectedWeek ?? ""} onValueChange={setSelectedWeek}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder={isLoading ? "Loading..." : "No data"} />
          </SelectTrigger>
          <SelectContent>
            {weeks.map(w => <SelectItem key={w} value={w}>{w}</SelectItem>)}
          </SelectContent>
        </Select>

        <button
          onClick={() => { setCompareMode(m => !m); setCompareWeek("none"); }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors border ${compareMode ? "border-blue-500 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}
        >
          <GitCompare className="w-3.5 h-3.5" />
          Compare Weeks
        </button>

        {compareMode && (
          <Select value={compareWeek} onValueChange={setCompareWeek}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Compare with..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              {weeks.filter(w => w !== selectedWeek).map(w => <SelectItem key={w} value={w}>{w}</SelectItem>)}
            </SelectContent>
          </Select>
        )}

        {weeks.length > 0 && (
          <span className="px-3 py-1 rounded-full text-xs font-medium" style={{ background: "rgba(102,126,234,0.2)", color: "#667eea" }}>
            {weeks.length} week{weeks.length !== 1 ? "s" : ""} tracked
          </span>
        )}
      </div>

      {isLoading && (
        <div className="flex items-center justify-center h-48">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {!isLoading && weeks.length === 0 && (
        <div className="text-center py-20 text-muted-foreground">
          <BarChart2 className="w-14 h-14 mx-auto mb-4 opacity-20" />
          <p className="text-base font-medium mb-1">No scorecard data yet</p>
          <p className="text-sm">Use "Log Metric" or "Bulk Import" to add KPI data.</p>
        </div>
      )}

      {!isLoading && weeks.length > 0 && (
        <>
          {/* ── Region Cards ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {Object.keys(currentData).map((region, rIdx) => {
              const cfg = getRegionConfig(region, rIdx);
              const regionData = currentData[region] ?? {};
              const regionTrends = trends[region] ?? {};
              const isExpanded = expandedRegions.has(region);
              const underCount = countUnderperforming(regionData, targets);
              const isUnderperforming = underCount >= 3;

              return (
                <div key={region} className="rounded-xl p-4" style={{
                  background: cfg.color,
                  border: `2px solid ${isUnderperforming ? "#f85149" : cfg.borderColor}`,
                  boxShadow: isUnderperforming ? "0 0 0 1px rgba(248,81,73,0.3)" : "none",
                }}>
                  {/* Region header */}
                  <div className="flex items-center gap-2 mb-3 pb-3" style={{ borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                    <span className="text-2xl">{cfg.icon}</span>
                    <span className="text-sm font-bold uppercase tracking-wider flex-1" style={{ color: isUnderperforming ? "#f85149" : cfg.borderColor }}>{region}</span>
                    {isUnderperforming && (
                      <span className="flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-bold" style={{ background: "rgba(248,81,73,0.2)", color: "#f85149" }}>
                        <AlertTriangle className="w-3 h-3" /> {underCount}
                      </span>
                    )}
                  </div>

                  {/* KPI rows */}
                  <div className="space-y-3">
                    {OPS_METRICS.map(m => {
                      const val = regionData[m.key] ?? 0;
                      const trend = regionTrends[m.key];
                      const displayVal = val % 1 === 0 ? val : val.toFixed(1);
                      const target = targets[m.key] ?? 0;
                      const pct = target > 0 ? getTargetPct(val, target, m.higherIsBetter) : 100;
                      const isLow = target > 0 && val > 0 && pct < 70;
                      return (
                        <div key={m.key} className="px-2 py-2 rounded-md" style={{ background: isLow ? "rgba(248,81,73,0.08)" : "rgba(0,0,0,0.2)", border: isLow ? "1px solid rgba(248,81,73,0.2)" : "1px solid transparent" }}>
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <span className="text-xs text-muted-foreground truncate flex-1 mr-2">{m.label}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-sm font-bold text-foreground">{displayVal}{m.suffix ?? ""}</span>
                              {trend && <TrendBadge direction={trend.direction} percentChange={trend.percentChange} />}
                            </div>
                          </div>
                          {target > 0 && <TargetBar value={val} target={target} higherIsBetter={m.higherIsBetter} />}
                        </div>
                      );
                    })}
                  </div>

                  {/* Alert SOM button (only if underperforming) */}
                  {isUnderperforming && (
                    <button
                      onClick={() => alertSom(region)}
                      disabled={notifyOwnerMut.isPending && alertingRegion === region}
                      className="mt-3 w-full flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-bold transition-colors"
                      style={{ background: "rgba(248,81,73,0.15)", color: "#f85149", border: "1px solid rgba(248,81,73,0.3)" }}
                    >
                      {notifyOwnerMut.isPending && alertingRegion === region
                        ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        : <Bell className="w-3.5 h-3.5" />}
                      Alert SOM
                    </button>
                  )}

                  {/* Analyst drill-down toggle */}
                  <button
                    onClick={() => toggleRegion(region)}
                    className="mt-2 w-full flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors"
                    style={{ background: "rgba(255,255,255,0.08)", color: cfg.borderColor }}
                  >
                    {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    {isExpanded ? "Hide" : "View"} Analyst Breakdown
                  </button>

                  {isExpanded && selectedWeek && <AnalystDrilldown weekKey={selectedWeek} region={region} />}
                </div>
              );
            })}
          </div>

          {/* ── Trend Charts ── */}
          {allWeeksData.length > 1 && (
            <div>
              <div className="flex items-center gap-3 mb-3">
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Week-over-Week Trends</h2>
                {compareMode && compareWeek !== "none" && (
                  <span className="px-2 py-0.5 rounded text-xs font-medium" style={{ background: "rgba(88,166,255,0.15)", color: "#58a6ff" }}>
                    Solid = primary · Dashed = {compareWeek}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {CHART_CONFIGS.map((cfg, i) => (
                  <ScorecardChart
                    key={cfg.key}
                    canvasId={`scorecard-chart-${i}`}
                    allWeeksData={allWeeksData}
                    compareWeeksData={compareMode && compareWeek !== "none" ? compareAllWeeksData : undefined}
                    metricKey={cfg.key}
                    title={cfg.title}
                    compareWeek={compareMode && compareWeek !== "none" ? compareWeek : undefined}
                  />
                ))}
              </div>
            </div>
          )}

          {allWeeksData.length <= 1 && (
            <div className="text-center py-8 text-muted-foreground text-sm" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 12 }}>
              Log data for at least 2 weeks to see week-over-week trend charts.
            </div>
          )}

          {/* ── History Table ── */}
          <HistoryTable allWeeksData={allWeeksData} />

          {/* ── AI Intelligence Panel ── */}
          <div className="rounded-xl border p-4 space-y-4" style={{ background: "rgba(88,28,135,0.08)", borderColor: "rgba(88,28,135,0.3)" }}>
            <div className="flex items-center gap-2">
              <BrainCircuit size={16} className="text-purple-400" />
              <span className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>AI Scorecard Intelligence</span>
            </div>
            <div className="flex gap-3 flex-wrap">
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border"
                style={{ background: "rgba(88,28,135,0.2)", borderColor: "rgba(88,28,135,0.4)", color: "#c084fc" }}
                disabled={aiNarrativeLoading}
                onClick={handleNarrative}
              >
                {aiNarrativeLoading ? <RefreshCw size={11} className="animate-spin" /> : <Sparkles size={11} />}
                Generate Narrative
              </button>
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border"
                style={{ background: "rgba(30,58,138,0.2)", borderColor: "rgba(30,58,138,0.4)", color: "#93c5fd" }}
                disabled={aiAnomalyLoading}
                onClick={handleAnomalyDetection}
              >
                {aiAnomalyLoading ? <RefreshCw size={11} className="animate-spin" /> : <BrainCircuit size={11} />}
                Detect Anomalies
              </button>
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border"
                style={{ background: "rgba(5,150,105,0.2)", borderColor: "rgba(5,150,105,0.4)", color: "#6ee7b7" }}
                disabled={!selectedWeek || autoPopulateMut.isPending}
                onClick={() => selectedWeek && autoPopulateMut.mutate({ weekKey: selectedWeek })}
              >
                {autoPopulateMut.isPending ? <RefreshCw size={11} className="animate-spin" /> : <RefreshCw size={11} />}
                Auto-Populate from Cases
              </button>
            </div>
            {aiNarrative && (
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-1">
                  <span className="text-xs font-medium text-purple-400">Weekly Narrative — {selectedWeek}</span>
                  <button className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1" onClick={() => copyAi(aiNarrative)}>
                    {aiCopied ? <CheckCheck size={9} /> : <Copy size={9} />} Copy
                  </button>
                </div>
                <div className="text-xs rounded p-3 max-h-48 overflow-y-auto whitespace-pre-wrap" style={{ background: "rgba(0,0,0,0.3)", color: "var(--muted-foreground)" }}>{aiNarrative}</div>
              </div>
            )}
            {aiAnomalies && (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-medium text-primary">Anomaly Detection Results</span>
                  <span className={`text-xs font-bold ${aiAnomalies.overallRiskLevel === 'high' ? 'text-red-400' : aiAnomalies.overallRiskLevel === 'medium' ? 'text-orange-400' : 'text-green-400'}`}>
                    Risk: {aiAnomalies.overallRiskLevel?.toUpperCase()}
                  </span>
                </div>
                <div className="text-xs rounded p-3 max-h-40 overflow-y-auto whitespace-pre-wrap" style={{ background: "rgba(0,0,0,0.3)", color: "var(--muted-foreground)" }}>{aiAnomalies.analysis}</div>
                {aiAnomalies.immediateActions && (
                  <div className="mt-2 text-xs text-orange-300 rounded p-2" style={{ background: "rgba(124,45,18,0.2)" }}>
                    ⚡ Immediate Actions: {aiAnomalies.immediateActions}
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
