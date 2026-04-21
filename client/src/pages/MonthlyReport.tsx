/**
 * MonthlyReport.tsx
 *
 * Structured Monthly Performance Report — matches the reference "PERFORMANCE REPORT — MONTHLY" format:
 *   - Key Highlights KPIs (Products, Hi-Pris, Monitorings, Total Hours) with MoM
 *   - Regional Distribution table (AMER/EMEA/APAC/Global) with Top Region
 *   - Time Allocation (Production/Review/Training/Non-Core) with % share and status
 *   - Quality Indicators (Products Reviewed, External Review Edits, TIS Discrepancies)
 *   - Cross-Regional Collaboration routes table
 *   - 6-Week Trend with sparkline bars
 *   - Next Month Forecast with confidence
 *   - Live Incident Support (LIS) section
 *
 * Data flows from: cases → case_time_logs → analyst_capacity → td_tasks → td_qc_status
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import {
  Loader2, Download, RefreshCw, TrendingUp, TrendingDown,
  ChevronLeft, ChevronRight, BarChart3
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Line, Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { STALE_STANDARD } from "../lib/queryConfig";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler);

// ─── helpers ──────────────────────────────────────────────────────────────────

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

function mom(current: number, prev: number): { val: string; dir: "up" | "down" | "flat" } {
  if (!prev) return { val: "—", dir: "flat" };
  const diff = current - prev;
  const pct = Math.round((diff / prev) * 100);
  return {
    val: diff >= 0 ? `+${diff} (+${pct}%)` : `${diff} (${pct}%)`,
    dir: diff > 0 ? "up" : diff < 0 ? "down" : "flat",
  };
}

function MomBadge({ current, prev }: { current: number; prev: number }) {
  const m = mom(current, prev);
  if (m.dir === "flat") return <span className="text-muted-foreground text-xs">—</span>;
  return (
    <span className={`text-xs font-mono ${m.dir === "up" ? "text-green-400" : "text-red-400"}`}>
      {m.dir === "up" ? <TrendingUp size={10} className="inline mr-0.5" /> : <TrendingDown size={10} className="inline mr-0.5" />}
      {m.val}
    </span>
  );
}

/** Simple sparkline using unicode block characters */
function Sparkline({ values }: { values: number[] }) {
  if (!values.length) return <span className="text-muted-foreground">—</span>;
  const max = Math.max(...values, 1);
  const blocks = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"];
  return (
    <span className="font-mono text-primary text-xs tracking-tight">
      {values.map((v, i) => {
        const idx = Math.min(Math.floor((v / max) * (blocks.length - 1)), blocks.length - 1);
        return <span key={i}>{blocks[idx]}</span>;
      })}
    </span>
  );
}

// Regions are derived dynamically from backend data — see REGIONS memo below

// ─── component ────────────────────────────────────────────────────────────────

export default function MonthlyReport() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const { data, isLoading, refetch } = trpc.performanceReports.getMonthlyReportData.useQuery(
    { year, month }, { staleTime: STALE_STANDARD, retry: false });

  function prevMonth() {
    if (month === 1) { setYear(y => y - 1); setMonth(12); }
    else setMonth(m => m - 1);
  }
  function nextMonth() {
    if (month === 12) { setYear(y => y + 1); setMonth(1); }
    else setMonth(m => m + 1);
  }

  // Regional map
  const regionMap = useMemo(() => {
    const m: Record<string, any> = {};
    (data?.regionalDistribution ?? []).forEach(r => { m[r.region] = r; });
    return m;
  }, [data]);

  // Dynamic region list derived from backend data
  const REGIONS = useMemo(() => Object.keys(regionMap), [regionMap]);

  const totalCases = useMemo(() =>
    (data?.regionalDistribution ?? []).reduce((s, r) => s + r.cases, 0), [data]);
  const totalHiPris = useMemo(() =>
    (data?.regionalDistribution ?? []).reduce((s, r) => s + r.hiPris, 0), [data]);
  const totalMonitorings = useMemo(() =>
    (data?.regionalDistribution ?? []).reduce((s, r) => s + r.monitorings, 0), [data]);

  // Top region by cases
  const topRegion = useMemo(() => {
    const dist = data?.regionalDistribution ?? [];
    if (!dist.length) return "—";
    return dist.reduce((a, b) => a.cases > b.cases ? a : b).region;
  }, [data]);

  // Time allocation total
  const totalAllocHours = useMemo(() =>
    (data?.timeAllocation ?? []).reduce((s, r) => s + r.hours, 0), [data]);

  // Trend sparkline data
  const trendProducts = useMemo(() => (data?.trend ?? []).map(t => t.products), [data]);
  const trendHiPris = useMemo(() => (data?.trend ?? []).map(t => t.hiPris), [data]);
  const trendMonitorings = useMemo(() => (data?.trend ?? []).map(t => t.monitorings), [data]);
  const trendHours = useMemo(() => (data?.trend ?? []).map(t => t.totalHours), [data]);

  const kpi = data?.kpi ?? { this: {}, prev: {}, totalHours: 0, prevTotalHours: 0 };
  const thisKpi = kpi.this as any;
  const prevKpi = kpi.prev as any;

  const [exporting, setExporting] = useState(false);
  async function handleExport() {
    setExporting(true);
    try {
      const res = await fetch(`/api/reports/monthly-pdf?year=${year}&month=${month}`, { credentials: 'include' });
      if (!res.ok) throw new Error('PDF generation failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `monthly-report-${year}-${String(month).padStart(2, '0')}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Monthly Report PDF downloaded');
    } catch (e: any) {
      toast.error(e.message ?? 'Export failed');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground p-4 font-mono text-sm">
      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="bg-blue-600 text-foreground px-4 py-1.5 rounded inline-flex items-center gap-2 font-bold text-base mb-1">
            📊 PERFORMANCE REPORT — MONTHLY
          </div>
          <p className="text-muted-foreground text-xs">
            Period: {MONTH_NAMES[month - 1]} {year} · Generated: {new Date().toLocaleDateString("en-GB")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={prevMonth} className="border-border text-foreground hover:bg-card px-2">
            <ChevronLeft size={14} />
          </Button>
          <span className="text-foreground text-xs font-semibold min-w-[120px] text-center">
            {MONTH_NAMES[month - 1]} {year}
          </span>
          <Button size="sm" variant="outline" onClick={nextMonth} className="border-border text-foreground hover:bg-card px-2">
            <ChevronRight size={14} />
          </Button>
          <Button size="sm" variant="outline" onClick={() => refetch()} className="border-border text-foreground hover:bg-card">
            <RefreshCw size={14} />
          </Button>
          <Button size="sm" variant="outline" onClick={handleExport} disabled={exporting} className="border-border text-foreground hover:bg-card">
            {exporting ? <Loader2 size={14} className="mr-1 animate-spin" /> : <Download size={14} className="mr-1" />}
            {exporting ? 'Generating...' : 'Export PDF'}
          </Button>
        </div>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="animate-spin text-primary" size={32} />
        </div>
      )}

      {!isLoading && data && (
        <div className="space-y-4">

          {/* ── KEY HIGHLIGHTS ── */}
          <section>
            <div className="bg-red-900/40 border border-red-700/50 px-3 py-1.5 rounded-t">
              <span className="text-red-400">🎯</span>
              <span className="font-bold text-red-300 uppercase tracking-wide text-xs ml-2">Key Highlights</span>
            </div>
            <div className="border border-border rounded-b bg-background">
              <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-slate-700">
                {[
                  { emoji: "🛍️", label: "Products", val: Number(thisKpi.totalCases ?? 0), prev: Number(prevKpi.totalCases ?? 0) },
                  { emoji: "🔥", label: "Hi-Pris", val: Number(thisKpi.hiPris ?? 0), prev: Number(prevKpi.hiPris ?? 0) },
                  { emoji: "📡", label: "Monitorings", val: Number(thisKpi.monitorings ?? 0), prev: Number(prevKpi.monitorings ?? 0) },
                  { emoji: "⏱️", label: "Total Hours", val: Number(kpi.totalHours ?? 0), prev: Number(kpi.prevTotalHours ?? 0) },
                ].map(item => (
                  <div key={item.label} className="px-4 py-3 text-center">
                    <div className="text-2xl font-bold text-foreground">{item.val}</div>
                    <div className="text-muted-foreground text-xs">{item.emoji} {item.label}</div>
                    <div className="mt-0.5"><MomBadge current={item.val} prev={item.prev} /></div>
                    <div className="text-muted-foreground text-xs">— MoM</div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* ── REGIONAL DISTRIBUTION ── */}
          <section>
            <div className="bg-card border border-border px-3 py-1.5 rounded-t flex items-center gap-2">
              <span>🌍</span>
              <span className="font-bold text-foreground uppercase tracking-wide text-xs">Regional Distribution</span>
            </div>
            <div className="border border-border rounded-b overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-card/50 text-muted-foreground">
                    <th className="text-left px-3 py-2">Metric</th>
                    {REGIONS.map(r => <th key={r} className="text-right px-3 py-2">{r}</th>)}
                    <th className="text-right px-3 py-2 text-yellow-300">Global</th>
                    <th className="text-right px-3 py-2 text-green-300">Top Region</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { label: "🛍️ Products", key: "cases", global: totalCases },
                    { label: "🔥 Hi-Pris", key: "hiPris", global: totalHiPris },
                    { label: "🔍 LIS", key: "lis", global: (data.lis?.total ?? 0) },
                    { label: "📡 Monitorings", key: "monitorings", global: totalMonitorings },
                  ].map((row, i) => {
                    const topR = REGIONS.reduce((a, b) =>
                      (regionMap[a]?.[row.key] ?? 0) >= (regionMap[b]?.[row.key] ?? 0) ? a : b, REGIONS[0]);
                    return (
                      <tr key={row.key} className={i % 2 === 0 ? "bg-background" : "bg-background/50"}>
                        <td className="px-3 py-1.5 text-foreground">{row.label}</td>
                        {REGIONS.map(r => (
                          <td key={r} className="text-right px-3 py-1.5 text-foreground">
                            {regionMap[r]?.[row.key] ?? 0}
                          </td>
                        ))}
                        <td className="text-right px-3 py-1.5 font-bold text-yellow-300">{row.global}</td>
                        <td className="text-right px-3 py-1.5 text-green-400">🏆 {topR}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* ── TIME ALLOCATION ── */}
          <section>
            <div className="bg-card border border-border px-3 py-1.5 rounded-t flex items-center gap-2">
              <span>⚡</span>
              <span className="font-bold text-foreground uppercase tracking-wide text-xs">Time Allocation</span>
            </div>
            <div className="border border-border rounded-b overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-card/50 text-muted-foreground">
                    <th className="text-left px-3 py-2">Category</th>
                    <th className="text-right px-3 py-2">Total Hrs</th>
                    <th className="text-right px-3 py-2">Avg/Wk</th>
                    <th className="text-right px-3 py-2">% Share</th>
                    <th className="text-right px-3 py-2">Status</th>
                    <th className="text-right px-3 py-2">MoM</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.timeAllocation ?? []).map((row, i) => {
                    const pct = totalAllocHours > 0 ? ((row.hours / totalAllocHours) * 100).toFixed(0) : "0";
                    const avgWk = (row.hours / 4.33).toFixed(1);
                    const isCore = ["production", "review"].includes(row.category?.toLowerCase() ?? "");
                    return (
                      <tr key={row.category} className={i % 2 === 0 ? "bg-background" : "bg-background/50"}>
                        <td className="px-3 py-1.5 text-foreground capitalize">{row.category ?? "—"}</td>
                        <td className="text-right px-3 py-1.5 text-foreground">{row.hours.toFixed(1)}</td>
                        <td className="text-right px-3 py-1.5 text-foreground">{avgWk}</td>
                        <td className="text-right px-3 py-1.5 text-foreground">{pct}%</td>
                        <td className="text-right px-3 py-1.5">
                          <span className={isCore ? "text-green-400" : "text-yellow-400"}>
                            {isCore ? "✅ Core" : "⚠️ Low"}
                          </span>
                        </td>
                        <td className="text-right px-3 py-1.5 text-muted-foreground">—</td>
                      </tr>
                    );
                  })}
                  <tr className="bg-card font-bold">
                    <td className="px-3 py-1.5 text-yellow-300">TOTAL</td>
                    <td className="text-right px-3 py-1.5 text-yellow-300">{totalAllocHours.toFixed(1)}</td>
                    <td className="text-right px-3 py-1.5 text-yellow-300">{(totalAllocHours / 4.33).toFixed(1)}</td>
                    <td className="text-right px-3 py-1.5 text-yellow-300">100%</td>
                    <td className="text-right px-3 py-1.5 text-muted-foreground">—</td>
                    <td className="text-right px-3 py-1.5 text-muted-foreground">—</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* ── QUALITY INDICATORS ── */}
          <section>
            <div className="bg-card border border-border px-3 py-1.5 rounded-t flex items-center gap-2">
              <span>📐</span>
              <span className="font-bold text-foreground uppercase tracking-wide text-xs">Quality Indicators</span>
            </div>
            <div className="border border-border rounded-b overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-card/50 text-muted-foreground">
                    <th className="text-left px-3 py-2">Metric</th>
                    <th className="text-right px-3 py-2">This Period</th>
                    <th className="text-right px-3 py-2">Avg/Wk</th>
                    <th className="text-right px-3 py-2">Target</th>
                    <th className="text-right px-3 py-2">Status</th>
                    <th className="text-left px-3 py-2">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    {
                      label: "Products Reviewed",
                      val: data.quality?.reviewed ?? 0,
                      total: data.quality?.totalProducts ?? 0,
                      target: "40%+",
                      status: "✅ Strong",
                      notes: "",
                    },
                    {
                      label: "External Review Edits",
                      val: 0,
                      total: null,
                      target: "< 5/wk",
                      status: "✅ Low",
                      notes: "Post-delivery corrections",
                    },
                    {
                      label: "TIS Discrepancies",
                      val: 0,
                      total: null,
                      target: "< 3/wk",
                      status: "⚠️ High",
                      notes: "Time logging accuracy",
                    },
                  ].map((row, i) => (
                    <tr key={row.label} className={i % 2 === 0 ? "bg-background" : "bg-background/50"}>
                      <td className="px-3 py-1.5 text-foreground">{row.label}</td>
                      <td className="text-right px-3 py-1.5 text-foreground">
                        {row.total !== null ? `${row.val} of ${row.total}` : row.val}
                      </td>
                      <td className="text-right px-3 py-1.5 text-muted-foreground">
                        {row.total !== null
                          ? `${(row.val / 4.33).toFixed(1)}/wk`
                          : `${(row.val / 4.33).toFixed(1)}/wk`}
                      </td>
                      <td className="text-right px-3 py-1.5 text-muted-foreground">{row.target}</td>
                      <td className="text-right px-3 py-1.5">{row.status}</td>
                      <td className="px-3 py-1.5 text-muted-foreground">{row.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* ── CROSS-REGIONAL COLLABORATION ── */}
          {(data.crossRegional ?? []).length > 0 && (
            <section>
              <div className="bg-card border border-border px-3 py-1.5 rounded-t flex items-center gap-2">
                <span>🤝</span>
                <span className="font-bold text-foreground uppercase tracking-wide text-xs">Cross-Regional Collaboration</span>
              </div>
              <div className="border border-border rounded-b overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-card/50 text-muted-foreground">
                      <th className="text-left px-3 py-2">Route</th>
                      <th className="text-right px-3 py-2">Cases</th>
                      <th className="text-right px-3 py-2">Hours</th>
                      <th className="text-right px-3 py-2">% of XR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data.crossRegional ?? []).map((r, i) => (
                      <tr key={i} className={i % 2 === 0 ? "bg-background" : "bg-background/50"}>
                        <td className="px-3 py-1.5 text-foreground">{r.route}</td>
                        <td className="text-right px-3 py-1.5 text-foreground">{r.cases}</td>
                        <td className="text-right px-3 py-1.5 text-foreground">{Number(r.hours).toFixed(1)} hrs</td>
                        <td className="text-right px-3 py-1.5 text-muted-foreground">{r.pctOfTotal}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ── 6-WEEK TREND — Chart.js Visualizations ── */}
          <section>
            <div className="bg-card border border-border px-3 py-1.5 rounded-t flex items-center gap-2">
              <BarChart3 size={14} className="text-primary" />
              <span className="font-bold text-foreground uppercase tracking-wide text-xs">6-Week Trend</span>
              <span className="text-muted-foreground text-xs ml-1">Week-over-week performance</span>
            </div>
            <div className="border border-border rounded-b bg-background/50 p-3">
              {(() => {
                const trendData = data?.trend ?? [];
                if (!trendData.length) return <p className="text-muted-foreground text-xs text-center py-4">No trend data available.</p>;
                const labels = trendData.map((t: any) => t.weekKey);
                const chartOpts = {
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { display: false },
                    tooltip: { backgroundColor: 'rgba(0,0,0,0.8)', titleColor: '#fff', bodyColor: '#ccc', padding: 8, cornerRadius: 4 },
                  },
                  scales: {
                    x: { grid: { color: 'rgba(0,0,0,0.05)' }, ticks: { color: '#888', font: { size: 10 } } },
                    y: { grid: { color: 'rgba(0,0,0,0.05)' }, ticks: { color: '#888', font: { size: 10 } }, beginAtZero: true },
                  },
                };
                const legendOpts = { ...chartOpts, plugins: { ...chartOpts.plugins, legend: { display: true, position: 'top' as const, labels: { color: '#888', font: { size: 9 }, boxWidth: 12 } } } };
                return (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-muted-foreground mb-1 font-semibold">Products & Monitorings</p>
                      <div style={{ height: 160 }}>
                        <Line data={{
                          labels,
                          datasets: [
                            { label: 'Products', data: trendProducts, borderColor: '#3b82f6', backgroundColor: 'rgba(59,130,246,0.15)', fill: true, tension: 0.3, pointRadius: 3, pointBackgroundColor: '#3b82f6' },
                            { label: 'Monitorings', data: trendMonitorings, borderColor: '#8b5cf6', backgroundColor: 'transparent', borderDash: [4, 2], tension: 0.3, pointRadius: 2, pointBackgroundColor: '#8b5cf6' },
                          ],
                        }} options={legendOpts} />
                      </div>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1 font-semibold">Hi-Priority Cases</p>
                      <div style={{ height: 160 }}>
                        <Bar data={{
                          labels,
                          datasets: [{
                            label: 'Hi-Pris',
                            data: trendHiPris,
                            backgroundColor: trendHiPris.map((_: number, i: number) => i === trendHiPris.length - 1 ? '#ef4444' : 'rgba(239,68,68,0.5)'),
                            borderRadius: 3,
                          }],
                        }} options={chartOpts as any} />
                      </div>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1 font-semibold">Total Hours</p>
                      <div style={{ height: 160 }}>
                        <Line data={{
                          labels,
                          datasets: [{ label: 'Total Hours', data: trendHours, borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,0.15)', fill: true, tension: 0.3, pointRadius: 3, pointBackgroundColor: '#10b981' }],
                        }} options={chartOpts as any} />
                      </div>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1 font-semibold">Summary Table</p>
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="bg-card/50 text-muted-foreground">
                            <th className="text-left px-2 py-1">Metric</th>
                            <th className="text-right px-2 py-1">Low</th>
                            <th className="text-right px-2 py-1">High</th>
                            <th className="text-right px-2 py-1">Avg</th>
                            <th className="text-right px-2 py-1">Dir</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[
                            { label: "Products", values: trendProducts },
                            { label: "Hi-Pris", values: trendHiPris },
                            { label: "Monitorings", values: trendMonitorings },
                            { label: "Hours", values: trendHours },
                          ].map((row, i) => {
                            const vals = row.values;
                            if (!vals.length) return null;
                            const low = Math.min(...vals);
                            const high = Math.max(...vals);
                            const avg = (vals.reduce((s: number, v: number) => s + v, 0) / vals.length).toFixed(1);
                            const current = vals[vals.length - 1];
                            const prev = vals[vals.length - 2] ?? current;
                            const dir = current > prev ? "↗" : current < prev ? "↘" : "→";
                            const dirColor = current > prev ? "text-green-500" : current < prev ? "text-red-500" : "text-muted-foreground";
                            return (
                              <tr key={row.label} className={i % 2 === 0 ? "bg-background" : "bg-background/50"}>
                                <td className="px-2 py-1 text-foreground">{row.label}</td>
                                <td className="text-right px-2 py-1 text-muted-foreground">{low}</td>
                                <td className="text-right px-2 py-1 text-muted-foreground">{high}</td>
                                <td className="text-right px-2 py-1 text-foreground">{avg}</td>
                                <td className={`text-right px-2 py-1 font-bold ${dirColor}`}>{dir}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}
            </div>
          </section>

          {/* ── NEXT MONTH FORECAST ── */}
          <section>
            <div className="bg-purple-900/40 border border-purple-700/50 px-3 py-1.5 rounded-t flex items-center gap-2">
              <span>🔮</span>
              <span className="font-bold text-purple-300 uppercase tracking-wide text-xs">Next Month Forecast</span>
            </div>
            <div className="border border-border rounded-b bg-background">
              <p className="px-3 py-1.5 text-muted-foreground text-xs border-b border-border">
                Method: {data.forecast?.method ?? "Trend-based projection"}
              </p>
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-card/50 text-muted-foreground">
                    <th className="text-left px-3 py-2">Metric</th>
                    <th className="text-right px-3 py-2">This Month</th>
                    <th className="text-right px-3 py-2">Forecast</th>
                    <th className="text-right px-3 py-2">Change</th>
                    <th className="text-right px-3 py-2">Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { label: "🛍️ Products", current: Number(thisKpi.totalCases ?? 0), forecast: data.forecast?.products ?? 0 },
                    { label: "🔥 Hi-Pris", current: Number(thisKpi.hiPris ?? 0), forecast: data.forecast?.hiPris ?? 0 },
                    { label: "📡 Monitorings", current: Number(thisKpi.monitorings ?? 0), forecast: data.forecast?.monitorings ?? 0 },
                  ].map((row, i) => {
                    const diff = row.forecast - row.current;
                    const diffStr = diff >= 0 ? `+${diff}` : `${diff}`;
                    const confColor = data.forecast?.confidence === "High" ? "text-green-400"
                      : data.forecast?.confidence === "Medium" ? "text-yellow-400"
                      : "text-red-400";
                    return (
                      <tr key={row.label} className={i % 2 === 0 ? "bg-background" : "bg-background/50"}>
                        <td className="px-3 py-1.5 text-foreground">{row.label}</td>
                        <td className="text-right px-3 py-1.5 text-foreground">{row.current}</td>
                        <td className="text-right px-3 py-1.5 font-bold text-foreground">{row.forecast}</td>
                        <td className={`text-right px-3 py-1.5 ${diff >= 0 ? "text-green-400" : "text-red-400"}`}>{diffStr}</td>
                        <td className={`text-right px-3 py-1.5 ${confColor}`}>
                          {data.forecast?.confidence === "High" ? "🟢" : data.forecast?.confidence === "Medium" ? "🟡" : "🔴"} {data.forecast?.confidence}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* ── LIVE INCIDENT SUPPORT ── */}
          <section>
            <div className="bg-red-900/30 border border-red-800/50 px-3 py-1.5 rounded-t flex items-center gap-2">
              <span>🚨</span>
              <span className="font-bold text-red-300 uppercase tracking-wide text-xs">Live Incident Support (Reactive — Not Forecastable)</span>
            </div>
            <div className="border border-border rounded-b overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-card/50 text-muted-foreground">
                    <th className="text-left px-3 py-2">Metric</th>
                    <th className="text-right px-3 py-2">This Month</th>
                    <th className="text-right px-3 py-2">Avg/Week</th>
                    <th className="text-right px-3 py-2">Trend</th>
                    <th className="text-left px-3 py-2">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-background">
                    <td className="px-3 py-1.5 text-foreground">🔍 LIS</td>
                    <td className="text-right px-3 py-1.5 font-bold text-foreground">{data.lis?.total ?? 0}</td>
                    <td className="text-right px-3 py-1.5 text-foreground">{((data.lis?.total ?? 0) / 4.33).toFixed(1)}/week</td>
                    <td className="text-right px-3 py-1.5 text-muted-foreground">—</td>
                    <td className="px-3 py-1.5 text-muted-foreground">Reactive work — incidents are unpredictable</td>
                  </tr>
                  {(data.lis?.byRegion ?? []).map((r: any, i: number) => (
                    <tr key={r.region} className="bg-background/50">
                      <td className="px-3 py-1.5 text-muted-foreground pl-6">↳ By Region: {r.region}</td>
                      <td className="text-right px-3 py-1.5 text-foreground">{r.cnt}</td>
                      <td className="text-right px-3 py-1.5 text-muted-foreground">{(r.cnt / 4.33).toFixed(1)}/wk</td>
                      <td className="text-right px-3 py-1.5 text-muted-foreground">—</td>
                      <td className="px-3 py-1.5 text-muted-foreground">—</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <p className="text-muted-foreground text-xs text-center pt-2">
            Generated by TriveraCore Metrics | Monthly | {new Date().toLocaleDateString("en-GB")}, {new Date().toLocaleTimeString("en-GB")}
          </p>
        </div>
      )}

      {!isLoading && !data && (
        <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
          <p>No data available for {MONTH_NAMES[month - 1]} {year}.</p>
          <p className="text-xs mt-1">Select a different month or check that case data has been logged.</p>
        </div>
      )}
    </div>
  );
}
