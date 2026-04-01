import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { BarChart2, Plus, Loader2, TrendingUp, TrendingDown, Minus, Download, ChevronDown } from "lucide-react";
import { Chart, registerables } from "chart.js";

Chart.register(...registerables);

const REGIONS = ["Global", "APAC", "EMEA", "MPK"];
const REGION_CONFIG: Record<string, { icon: string; color: string; borderColor: string }> = {
  Global: { icon: "🌐", color: "rgba(248,81,73,0.12)", borderColor: "#f85149" },
  APAC:   { icon: "🌏", color: "rgba(88,166,255,0.12)", borderColor: "#58a6ff" },
  EMEA:   { icon: "🌍", color: "rgba(240,136,62,0.12)", borderColor: "#f0883e" },
  MPK:    { icon: "🏢", color: "rgba(163,113,247,0.12)", borderColor: "#a371f7" },
};
const REGION_CHART_COLORS: Record<string, string> = {
  Global: "#f85149", APAC: "#58a6ff", EMEA: "#f0883e", MPK: "#a371f7",
};

const IIC_METRICS: { key: string; label: string; suffix?: string; higherIsBetter?: boolean }[] = [
  { key: "highPriorityCompleted", label: "High Priority Completed", higherIsBetter: true },
  { key: "avgTimeHighPriority",   label: "Avg Time High Priority", suffix: " days", higherIsBetter: false },
  { key: "avgTimeToComplete",     label: "Avg Time to Complete",   suffix: " days", higherIsBetter: false },
  { key: "avgTimeAllProducts",    label: "Avg Time All Products",  suffix: " days", higherIsBetter: false },
  { key: "customerSatisfaction",  label: "Customer Satisfaction",  suffix: "%",     higherIsBetter: true },
  { key: "threatsReviewed",       label: "Threats Reviewed",       higherIsBetter: true },
  { key: "threatsEscalated",      label: "Threats Escalated",      higherIsBetter: false },
];

const CHART_CONFIGS = [
  { key: "highPriorityCompleted", title: "📈 High Priority Completed — Week over Week" },
  { key: "avgTimeToComplete",     title: "⏱️ Avg Time to Complete — Week over Week" },
  { key: "threatsReviewed",       title: "🛡️ Threats Reviewed — Week over Week" },
  { key: "customerSatisfaction",  title: "⭐ Customer Satisfaction — Week over Week" },
];

function TrendBadge({ direction, change, percentChange }: { direction: string; change: number; percentChange: string }) {
  if (direction === "same" || change === 0) return <span className="text-xs text-muted-foreground">—</span>;
  const isUp = direction === "up";
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${isUp ? "text-green-400" : "text-red-400"}`}>
      {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {percentChange}%
    </span>
  );
}

function ScorecardChart({ canvasId, weeks, allWeeksData, metricKey, title }: {
  canvasId: string;
  weeks: string[];
  allWeeksData: { week: string; data: Record<string, Record<string, number>> }[];
  metricKey: string;
  title: string;
}) {
  const chartRef = useRef<Chart | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current || weeks.length === 0) return;
    if (chartRef.current) chartRef.current.destroy();

    const datasets = REGIONS.map(region => ({
      label: region,
      data: allWeeksData.map(w => w.data[region]?.[metricKey] ?? 0),
      borderColor: REGION_CHART_COLORS[region],
      backgroundColor: REGION_CHART_COLORS[region] + "33",
      tension: 0.3,
      fill: false,
      pointRadius: 4,
      pointHoverRadius: 6,
    }));

    chartRef.current = new Chart(canvasRef.current, {
      type: "line",
      data: { labels: weeks, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: "#8b949e", padding: 12, usePointStyle: true, font: { size: 11 } },
          },
          title: { display: false },
        },
        scales: {
          x: { grid: { color: "rgba(255,255,255,0.06)" }, ticks: { color: "#8b949e", font: { size: 10 } } },
          y: { grid: { color: "rgba(255,255,255,0.06)" }, ticks: { color: "#8b949e" }, beginAtZero: true },
        },
      },
    });

    return () => { chartRef.current?.destroy(); };
  }, [weeks, allWeeksData, metricKey]);

  return (
    <div className="rounded-xl p-4" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
      <h3 className="text-sm font-semibold text-foreground mb-3">{title}</h3>
      <div style={{ height: 220 }}>
        <canvas ref={canvasRef} id={canvasId} />
      </div>
    </div>
  );
}

export default function Scorecard() {
  const [selectedWeek, setSelectedWeek] = useState<string | undefined>(undefined);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    weekKey: "",
    region: "Global",
    metricType: IIC_METRICS[0].key,
    value: "",
  });

  const { data: dashboard, isLoading } = trpc.scorecard.getDashboard.useQuery(
    { selectedWeek },
    { refetchOnWindowFocus: false }
  );

  const upsertMut = trpc.scorecard.upsert.useMutation({
    onSuccess: () => {
      toast.success("Metric saved");
      setAddOpen(false);
      setForm({ weekKey: "", region: "Global", metricType: IIC_METRICS[0].key, value: "" });
    },
    onError: () => toast.error("Failed to save metric"),
  });

  // Set default week once data loads
  useEffect(() => {
    if (dashboard?.selectedWeek && !selectedWeek) {
      setSelectedWeek(dashboard.selectedWeek);
    }
  }, [dashboard?.selectedWeek]);

  function exportCSV() {
    if (!dashboard) return;
    const rows: string[] = ["Region,Metric,Value,Week"];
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

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(102,126,234,0.15)", border: "1px solid rgba(102,126,234,0.3)" }}>
            <BarChart2 className="w-5 h-5" style={{ color: "#667eea" }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">IIC Scorecard Dashboard</h1>
            <p className="text-xs text-muted-foreground">Weekly performance metrics across Global, APAC, EMEA & MPK</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportCSV} className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium text-muted-foreground hover:text-foreground transition-colors border border-border">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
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
                    <SelectContent>
                      {IIC_METRICS.map(m => <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>)}
                    </SelectContent>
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

      {/* Week selector + badge */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <label className="text-sm text-muted-foreground">Select Week:</label>
          <Select value={selectedWeek ?? ""} onValueChange={setSelectedWeek}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder={isLoading ? "Loading..." : "No data yet"} />
            </SelectTrigger>
            <SelectContent>
              {weeks.map(w => <SelectItem key={w} value={w}>{w}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        {weeks.length > 0 && (
          <span className="px-3 py-1 rounded-full text-xs font-medium" style={{ background: "rgba(102,126,234,0.2)", color: "#667eea" }}>
            {weeks.length} week{weeks.length !== 1 ? "s" : ""} tracked
          </span>
        )}
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="flex items-center justify-center h-48">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* Empty state */}
      {!isLoading && weeks.length === 0 && (
        <div className="text-center py-20 text-muted-foreground">
          <BarChart2 className="w-14 h-14 mx-auto mb-4 opacity-20" />
          <p className="text-base font-medium mb-1">No scorecard data yet</p>
          <p className="text-sm">Click "Log Metric" to start entering weekly KPI data for each region.</p>
        </div>
      )}

      {/* Region Cards */}
      {!isLoading && weeks.length > 0 && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {REGIONS.map(region => {
              const cfg = REGION_CONFIG[region]!;
              const regionData = currentData[region] ?? {};
              const regionTrends = trends[region] ?? {};
              return (
                <div key={region} className="rounded-xl p-4" style={{ background: cfg.color, border: `2px solid ${cfg.borderColor}` }}>
                  {/* Region header */}
                  <div className="flex items-center gap-2 mb-4 pb-3" style={{ borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                    <span className="text-2xl">{cfg.icon}</span>
                    <span className="text-sm font-bold uppercase tracking-wider" style={{ color: cfg.borderColor }}>{region}</span>
                  </div>
                  {/* Metrics */}
                  <div className="space-y-2">
                    {IIC_METRICS.map(m => {
                      const val = regionData[m.key] ?? 0;
                      const trend = regionTrends[m.key];
                      const displayVal = val % 1 === 0 ? val : val.toFixed(1);
                      return (
                        <div key={m.key} className="flex items-center justify-between px-2 py-1.5 rounded-md" style={{ background: "rgba(0,0,0,0.2)" }}>
                          <span className="text-xs text-muted-foreground truncate flex-1 mr-2">{m.label}</span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-sm font-bold text-foreground">{displayVal}{m.suffix ?? ""}</span>
                            {trend && <TrendBadge direction={trend.direction} change={trend.change} percentChange={trend.percentChange} />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Trend Charts */}
          {allWeeksData.length > 1 && (
            <div>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Week-over-Week Trends</h2>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {CHART_CONFIGS.map((cfg, i) => (
                  <ScorecardChart
                    key={cfg.key}
                    canvasId={`scorecard-chart-${i}`}
                    weeks={allWeeksData.map(w => w.week)}
                    allWeeksData={allWeeksData}
                    metricKey={cfg.key}
                    title={cfg.title}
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
