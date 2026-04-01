import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  BarChart2, Plus, Loader2, TrendingUp, TrendingDown,
  Download, Upload, ChevronDown, ChevronRight, User, Mail, GitCompare
} from "lucide-react";
import { Chart, registerables } from "chart.js";

Chart.register(...registerables);

// ─── Constants ────────────────────────────────────────────────────────────────
const REGIONS = ["Global", "APAC", "EMEA", "MPK"];
const REGION_CONFIG: Record<string, { icon: string; color: string; borderColor: string }> = {
  Global: { icon: "🌐", color: "rgba(248,81,73,0.12)",   borderColor: "#f85149" },
  APAC:   { icon: "🌏", color: "rgba(88,166,255,0.12)",  borderColor: "#58a6ff" },
  EMEA:   { icon: "🌍", color: "rgba(240,136,62,0.12)",  borderColor: "#f0883e" },
  MPK:    { icon: "🏢", color: "rgba(163,113,247,0.12)", borderColor: "#a371f7" },
};
const REGION_CHART_COLORS: Record<string, string> = {
  Global: "#f85149", APAC: "#58a6ff", EMEA: "#f0883e", MPK: "#a371f7",
};

const IIC_METRICS: { key: string; label: string; suffix?: string; higherIsBetter?: boolean }[] = [
  { key: "highPriorityCompleted", label: "High Priority Completed",  higherIsBetter: true  },
  { key: "avgTimeHighPriority",   label: "Avg Time High Priority",   suffix: " days", higherIsBetter: false },
  { key: "avgTimeToComplete",     label: "Avg Time to Complete",     suffix: " days", higherIsBetter: false },
  { key: "avgTimeAllProducts",    label: "Avg Time All Products",    suffix: " days", higherIsBetter: false },
  { key: "customerSatisfaction",  label: "Customer Satisfaction",    suffix: "%",     higherIsBetter: true  },
  { key: "threatsReviewed",       label: "Threats Reviewed",         higherIsBetter: true  },
  { key: "threatsEscalated",      label: "Threats Escalated",        higherIsBetter: false },
];

// Default targets for each KPI
const DEFAULT_TARGETS: Record<string, number> = {
  highPriorityCompleted: 25,
  avgTimeHighPriority:   2.0,
  avgTimeToComplete:     3.5,
  avgTimeAllProducts:    4.5,
  customerSatisfaction:  90,
  threatsReviewed:       50,
  threatsEscalated:      10,
};

const CHART_CONFIGS = [
  { key: "highPriorityCompleted", title: "📈 High Priority Completed" },
  { key: "avgTimeToComplete",     title: "⏱️ Avg Time to Complete"    },
  { key: "threatsReviewed",       title: "🛡️ Threats Reviewed"        },
  { key: "customerSatisfaction",  title: "⭐ Customer Satisfaction"   },
];

const CSV_TEMPLATE = `weekKey,region,metricType,value,analyst,target
2026-W15,Global,highPriorityCompleted,30,,
2026-W15,APAC,avgTimeToComplete,3.5,,
2026-W15,EMEA,customerSatisfaction,94,,
2026-W15,MPK,threatsReviewed,40,,`;

// ─── Helpers ──────────────────────────────────────────────────────────────────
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
  const pct = Math.min(100, Math.round(
    (higherIsBetter ? value / target : target / Math.max(value, 0.01)) * 100
  ));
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

// ─── Trend Chart (supports compare mode) ─────────────────────────────────────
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

  useEffect(() => {
    if (!canvasRef.current || allWeeksData.length === 0) return;
    if (chartRef.current) chartRef.current.destroy();

    const primaryDatasets = REGIONS.map(region => ({
      label: region,
      data: allWeeksData.map(w => w.data[region]?.[metricKey] ?? 0),
      borderColor: REGION_CHART_COLORS[region],
      backgroundColor: REGION_CHART_COLORS[region] + "33",
      tension: 0.3, fill: false, pointRadius: 4, pointHoverRadius: 6,
      borderWidth: 2,
    }));

    // Compare datasets — dashed lines
    const compareDatasets = compareWeek && compareWeeksData && compareWeeksData.length > 0
      ? REGIONS.map(region => ({
          label: `${region} (${compareWeek})`,
          data: compareWeeksData.map(w => w.data[region]?.[metricKey] ?? 0),
          borderColor: REGION_CHART_COLORS[region],
          backgroundColor: "transparent",
          tension: 0.3, fill: false, pointRadius: 3, pointHoverRadius: 5,
          borderWidth: 1.5, borderDash: [5, 4],
        }))
      : [];

    chartRef.current = new Chart(canvasRef.current, {
      type: "line",
      data: {
        labels: allWeeksData.map(w => w.week),
        datasets: [...primaryDatasets, ...compareDatasets],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: "#8b949e", padding: 10, usePointStyle: true, font: { size: 10 } },
          },
          tooltip: {
            callbacks: {
              title: (items) => items[0]?.label ?? "",
            },
          },
        },
        scales: {
          x: { grid: { color: "rgba(255,255,255,0.06)" }, ticks: { color: "#8b949e", font: { size: 10 } } },
          y: { grid: { color: "rgba(255,255,255,0.06)" }, ticks: { color: "#8b949e" }, beginAtZero: true },
        },
      },
    });
    return () => { chartRef.current?.destroy(); };
  }, [allWeeksData, compareWeeksData, metricKey, compareWeek]);

  return (
    <div className="rounded-xl p-4" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
      <h3 className="text-sm font-semibold text-foreground mb-3">{title}</h3>
      <div style={{ height: 220 }}><canvas ref={canvasRef} id={canvasId} /></div>
    </div>
  );
}

// ─── Analyst Drill-down ───────────────────────────────────────────────────────
function AnalystDrilldown({ weekKey, region }: { weekKey: string; region: string }) {
  const { data, isLoading } = trpc.scorecard.getAnalystBreakdown.useQuery(
    { weekKey, region },
    { enabled: !!weekKey }
  );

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
          <div className="grid grid-cols-2 gap-1">
            {IIC_METRICS.map(m => {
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
  const [form, setForm] = useState({ weekKey: "", region: "Global", metricType: IIC_METRICS[0]!.key, value: "" });

  const { data: dashboard, isLoading, refetch } = trpc.scorecard.getDashboard.useQuery(
    { selectedWeek },
    { refetchOnWindowFocus: false }
  );

  // Compare week data — reuse getDashboard with compareWeek as selectedWeek
  const { data: compareDashboard } = trpc.scorecard.getDashboard.useQuery(
    { selectedWeek: compareWeek === "none" ? undefined : compareWeek },
    { enabled: compareMode && compareWeek !== "none", refetchOnWindowFocus: false }
  );

  const upsertMut = trpc.scorecard.upsert.useMutation({
    onSuccess: () => { toast.success("Metric saved"); setAddOpen(false); refetch(); setForm({ weekKey: "", region: "Global", metricType: IIC_METRICS[0]!.key, value: "" }); },
    onError: () => toast.error("Failed to save metric"),
  });

  const bulkImportMut = trpc.scorecard.bulkImport.useMutation({
    onSuccess: (res) => {
      toast.success(`Imported ${res.imported} rows${res.skipped > 0 ? `, skipped ${res.skipped}` : ""}`);
      setImportOpen(false); setImportText(""); refetch();
    },
    onError: () => toast.error("Import failed — check CSV format"),
  });

  const sendSummaryMut = trpc.scorecard.sendScorecardSummary.useMutation({
    onSuccess: () => toast.success("Scorecard summary sent to owner!"),
    onError: () => toast.error("Failed to send summary"),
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

  function downloadTemplate() {
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(CSV_TEMPLATE);
    a.download = "scorecard_import_template.csv";
    a.click();
  }

  function exportCSV() {
    if (!dashboard) return;
    const rows = ["Region,Metric,Value,Week"];
    for (const region of REGIONS) {
      for (const m of IIC_METRICS) {
        const val = dashboard.currentData[region]?.[m.key] ?? 0;
        rows.push(`"${region}","${m.label}",${val},"${dashboard.selectedWeek}"`);
      }
    }
    const a = document.createElement("a");
    a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(rows.join("\n"));
    a.download = `scorecard_${dashboard.selectedWeek}.csv`;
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
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(102,126,234,0.15)", border: "1px solid rgba(102,126,234,0.3)" }}>
            <BarChart2 className="w-5 h-5" style={{ color: "#667eea" }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">IIC Scorecard Dashboard</h1>
            <p className="text-xs text-muted-foreground">Weekly KPIs across Global, APAC, EMEA & MPK</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Export CSV */}
          <button onClick={exportCSV} className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium text-muted-foreground hover:text-foreground transition-colors border border-border">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>

          {/* Send Summary Email */}
          <button
            onClick={() => selectedWeek && sendSummaryMut.mutate({ weekKey: selectedWeek })}
            disabled={!selectedWeek || sendSummaryMut.isPending}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors border border-border disabled:opacity-40"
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
                <p className="text-xs text-muted-foreground">These targets are used for progress bars on region cards and the summary email.</p>
                {IIC_METRICS.map(m => (
                  <div key={m.key} className="flex items-center justify-between gap-3">
                    <label className="text-xs text-foreground flex-1">{m.label}</label>
                    <Input
                      type="number"
                      className="w-24 text-xs"
                      value={targets[m.key] ?? ""}
                      onChange={e => setTargets(t => ({ ...t, [m.key]: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                ))}
                <Button className="w-full" size="sm" onClick={() => { setTargetsOpen(false); toast.success("Targets updated"); }}>
                  Apply Targets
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
                <p className="text-xs text-muted-foreground">Paste CSV data. Required: <code className="bg-muted px-1 rounded">weekKey, region, metricType, value</code>. Optional: <code className="bg-muted px-1 rounded">analyst, target</code>.</p>
                <button onClick={downloadTemplate} className="text-xs text-blue-400 hover:text-blue-300 underline">Download CSV template</button>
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
                    <SelectContent>{REGIONS.map(r => <SelectItem key={r} value={r}>{REGION_CONFIG[r]?.icon} {r}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">KPI</label>
                  <Select value={form.metricType} onValueChange={v => setForm(f => ({ ...f, metricType: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{IIC_METRICS.map(m => <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>)}</SelectContent>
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

        {/* Compare mode toggle */}
        <button
          onClick={() => { setCompareMode(m => !m); setCompareWeek("none"); }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors border ${compareMode ? "border-blue-500 text-blue-400" : "border-border text-muted-foreground hover:text-foreground"}`}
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

      {/* ── Loading ── */}
      {isLoading && (
        <div className="flex items-center justify-center h-48">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* ── Empty ── */}
      {!isLoading && weeks.length === 0 && (
        <div className="text-center py-20 text-muted-foreground">
          <BarChart2 className="w-14 h-14 mx-auto mb-4 opacity-20" />
          <p className="text-base font-medium mb-1">No scorecard data yet</p>
          <p className="text-sm">Use "Log Metric" to add individual KPIs, or "Bulk Import" to upload a CSV.</p>
        </div>
      )}

      {/* ── Region Cards ── */}
      {!isLoading && weeks.length > 0 && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {REGIONS.map(region => {
              const cfg = REGION_CONFIG[region]!;
              const regionData = currentData[region] ?? {};
              const regionTrends = trends[region] ?? {};
              const isExpanded = expandedRegions.has(region);
              return (
                <div key={region} className="rounded-xl p-4" style={{ background: cfg.color, border: `2px solid ${cfg.borderColor}` }}>
                  {/* Region header */}
                  <div className="flex items-center gap-2 mb-4 pb-3" style={{ borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                    <span className="text-2xl">{cfg.icon}</span>
                    <span className="text-sm font-bold uppercase tracking-wider flex-1" style={{ color: cfg.borderColor }}>{region}</span>
                  </div>

                  {/* KPI rows with progress bars */}
                  <div className="space-y-3">
                    {IIC_METRICS.map(m => {
                      const val = regionData[m.key] ?? 0;
                      const trend = regionTrends[m.key];
                      const displayVal = val % 1 === 0 ? val : val.toFixed(1);
                      const target = targets[m.key] ?? 0;
                      return (
                        <div key={m.key} className="px-2 py-2 rounded-md" style={{ background: "rgba(0,0,0,0.2)" }}>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground truncate flex-1 mr-2">{m.label}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-sm font-bold text-foreground">{displayVal}{m.suffix ?? ""}</span>
                              {trend && <TrendBadge direction={trend.direction} percentChange={trend.percentChange} />}
                            </div>
                          </div>
                          {target > 0 && (
                            <TargetBar value={val} target={target} higherIsBetter={m.higherIsBetter} />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Analyst drill-down toggle */}
                  <button
                    onClick={() => toggleRegion(region)}
                    className="mt-3 w-full flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors"
                    style={{ background: "rgba(255,255,255,0.08)", color: cfg.borderColor }}
                  >
                    {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    {isExpanded ? "Hide" : "View"} Analyst Breakdown
                  </button>

                  {isExpanded && selectedWeek && (
                    <AnalystDrilldown weekKey={selectedWeek} region={region} />
                  )}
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
                    Comparing: solid = current filter · dashed = {compareWeek}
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
        </>
      )}
    </div>
  );
}
