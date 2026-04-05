/**
 * WeeklyReport.tsx
 *
 * Structured Weekly Performance Report — matches the reference "Weekly Summary — Week X" format:
 *   - Core Metrics table (Products, Hi-Pris, LIS, Monitorings) with WoW / Planned / Variance
 *   - Regional Distribution with hours %
 *   - Hours Summary by category (Production, Review, Training, Non-Core)
 *   - Staffing Comparison (Scheduled vs Actual) with variance
 *   - Non-Core Production Hours by Template/Area
 *   - Coming Week plan (production queue + capacity)
 *   - Highlights: High-pri cases and >2hr variance cases
 *
 * Data flows from: schedule_entries → analyst_capacity → case_time_logs → cases → td_tasks
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Loader2, ChevronDown, ChevronUp, Download, RefreshCw, Calendar, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { useRegions } from "@/hooks/useRegions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

// ─── helpers ──────────────────────────────────────────────────────────────────

function getMondayOfWeek(date: Date): string {
  const d = new Date(date);
  const day = d.getDay();
  d.setDate(d.getDate() - day + (day === 0 ? -6 : 1));
  return d.toISOString().slice(0, 10);
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function wow(current: number, prev: number): { val: string; dir: "up" | "down" | "flat" } {
  if (!prev) return { val: "—", dir: "flat" };
  const diff = current - prev;
  const pct = Math.round((diff / prev) * 100);
  return {
    val: diff >= 0 ? `+${diff} (+${pct}%)` : `${diff} (${pct}%)`,
    dir: diff > 0 ? "up" : diff < 0 ? "down" : "flat",
  };
}

function variance(actual: number, planned: number): { val: string; color: string } {
  if (!planned) return { val: "—", color: "text-muted-foreground" };
  const diff = actual - planned;
  const pct = Math.round((diff / planned) * 100);
  const val = diff >= 0 ? `+${diff} (+${pct}%)` : `${diff} (${pct}%)`;
  const color = diff > 0 ? "text-green-400" : diff < 0 ? "text-red-400" : "text-muted-foreground";
  return { val, color };
}

function WowBadge({ current, prev }: { current: number; prev: number }) {
  const w = wow(current, prev);
  if (w.dir === "flat") return <span className="text-muted-foreground text-xs">—</span>;
  return (
    <span className={`text-xs font-mono ${w.dir === "up" ? "text-green-400" : "text-red-400"}`}>
      {w.dir === "up" ? <TrendingUp size={10} className="inline mr-0.5" /> : <TrendingDown size={10} className="inline mr-0.5" />}
      {w.val}
    </span>
  );
}


// ─── component ────────────────────────────────────────────────────────────────

export default function WeeklyReport() {
  const [weekStart, setWeekStart] = useState(() => getMondayOfWeek(new Date()));
  const [showHighlights, setShowHighlights] = useState(true);
  const { regions: REGIONS, getRegionColor } = useRegions();

  const { data, isLoading, refetch } = trpc.performanceReports.getWeeklyReportData.useQuery(
    { weekStart },
    { retry: false }
  );

  const weekEnd = useMemo(() => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + 6);
    return d.toISOString().slice(0, 10);
  }, [weekStart]);

  // Compute regional totals
  const regionMap = useMemo(() => {
    const m: Record<string, any> = {};
    (data?.regionalDistribution ?? []).forEach(r => { m[r.region] = r; });
    return m;
  }, [data]);

  const totalCases = useMemo(() =>
    (data?.regionalDistribution ?? []).reduce((s, r) => s + r.cases, 0), [data]);
  const totalHiPris = useMemo(() =>
    (data?.regionalDistribution ?? []).reduce((s, r) => s + r.hiPris, 0), [data]);
  const totalLis = useMemo(() =>
    (data?.regionalDistribution ?? []).reduce((s, r) => s + r.lis, 0), [data]);
  const totalMonitorings = useMemo(() =>
    (data?.regionalDistribution ?? []).reduce((s, r) => s + r.monitorings, 0), [data]);

  // Hours by region
  const hoursMap = useMemo(() => {
    const m: Record<string, number> = {};
    (data?.hoursByRegion ?? []).forEach(r => { m[r.region] = r.hours; });
    return m;
  }, [data]);

  const totalHours = data?.totalHours ?? 0;

  // Capacity map
  const capacityMap = useMemo(() => {
    const m: Record<string, any> = {};
    (data?.staffing?.capacity ?? []).forEach((r: any) => { m[r.region] = r; });
    return m;
  }, [data]);

  // Coming week capacity
  const nextCapMap = useMemo(() => {
    const m: Record<string, any> = {};
    (data?.comingWeek?.capacity ?? []).forEach((r: any) => { m[r.region] = r; });
    return m;
  }, [data]);

  const nextCasesMap = useMemo(() => {
    const m: Record<string, any> = {};
    (data?.comingWeek?.cases ?? []).forEach((r: any) => { m[r.region] = r; });
    return m;
  }, [data]);

  // Hours by type
  const hoursTypeMap = useMemo(() => {
    const m: Record<string, number> = {};
    (data?.hoursByType ?? []).forEach(r => { m[r.type] = r.hours; });
    return m;
  }, [data]);

  const prevCore = data?.coreMetrics?.prev ?? {};
  const thisCore = data?.coreMetrics?.this ?? {};

  const [exporting, setExporting] = useState(false);
  async function handleExport() {
    setExporting(true);
    try {
      const res = await fetch(`/api/reports/weekly-pdf?weekStart=${weekStart}`, { credentials: 'include' });
      if (!res.ok) throw new Error('PDF generation failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `weekly-report-${weekStart}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Weekly Report PDF downloaded');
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
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Calendar size={20} className="text-primary" />
            Weekly Summary — {data?.weekKey ?? weekStart}
          </h1>
          <p className="text-muted-foreground text-xs mt-0.5">
            {formatDate(weekStart)} – {formatDate(weekEnd)} · Auto-generated from live operational data
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={weekStart}
            onChange={e => setWeekStart(getMondayOfWeek(new Date(e.target.value)))}
            className="bg-card border border-border rounded px-2 py-1 text-xs text-foreground"
          />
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

          {/* ── LAST WEEK CORE METRICS ── */}
          <section>
            <div className="bg-red-900/40 border border-red-700/50 px-3 py-1.5 rounded-t flex items-center gap-2">
              <span className="text-red-400">🚨</span>
              <span className="font-bold text-red-300 uppercase tracking-wide text-xs">Last Week</span>
            </div>
            <div className="border border-border rounded-b overflow-hidden">
              {/* Core Metrics table */}
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-card text-foreground">
                    <th className="text-left px-3 py-2 font-semibold">Metric</th>
                    {REGIONS.map(r => <th key={r} className="text-right px-3 py-2 font-semibold">{r}</th>)}
                    <th className="text-right px-3 py-2 font-semibold text-yellow-300">Global</th>
                    <th className="text-right px-3 py-2 font-semibold text-primary">WoW</th>
                    <th className="text-right px-3 py-2 font-semibold text-purple-300">Planned</th>
                    <th className="text-right px-3 py-2 font-semibold text-orange-300">Variance</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { label: "🛍️ Products Completed", key: "totalCases", planned: null },
                    { label: "🔥 Hi-Pris", key: "hiPris", planned: null },
                    { label: "🔍 LIS Completed", key: "lis", planned: null },
                    { label: "📡 Monitorings Completed", key: "monitorings", planned: null },
                  ].map((row, i) => {
                    const globalVal = row.key === "totalCases" ? totalCases
                      : row.key === "hiPris" ? totalHiPris
                      : row.key === "lis" ? totalLis
                      : totalMonitorings;
                    const prevVal = Number((prevCore as any)[row.key] ?? 0);
                    const v = variance(globalVal, row.planned ?? 0);
                    return (
                      <tr key={row.key} className={i % 2 === 0 ? "bg-background" : "bg-background/50"}>
                        <td className="px-3 py-1.5 text-foreground">{row.label}</td>
                        {REGIONS.map(r => (
                          <td key={r} className="text-right px-3 py-1.5 text-foreground">
                            {regionMap[r]?.[row.key === "totalCases" ? "cases" : row.key] ?? 0}
                          </td>
                        ))}
                        <td className="text-right px-3 py-1.5 font-bold text-yellow-300">{globalVal}</td>
                        <td className="text-right px-3 py-1.5"><WowBadge current={globalVal} prev={prevVal} /></td>
                        <td className="text-right px-3 py-1.5 text-muted-foreground">—</td>
                        <td className="text-right px-3 py-1.5 text-muted-foreground">—</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* ── REGIONAL DISTRIBUTION (Hours) ── */}
          <section>
            <div className="bg-card border border-border px-3 py-1.5 rounded-t">
              <span className="font-bold text-foreground uppercase tracking-wide text-xs">🌍 Regional Distribution (Hours)</span>
              <span className="text-muted-foreground text-xs ml-2">All hours (analysts + reviewers)</span>
            </div>
            <div className="border border-border rounded-b overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-card/50 text-muted-foreground">
                    <th className="text-left px-3 py-2">Region</th>
                    <th className="text-right px-3 py-2">Hours</th>
                    <th className="text-right px-3 py-2">% of Global</th>
                  </tr>
                </thead>
                <tbody>
                  {REGIONS.map((r, i) => {
                    const hrs = hoursMap[r] ?? 0;
                    const pct = totalHours > 0 ? ((hrs / totalHours) * 100).toFixed(1) : "0.0";
                    return (
                      <tr key={r} className={i % 2 === 0 ? "bg-background" : "bg-background/50"}>
                        <td className="px-3 py-1.5 font-semibold text-foreground">{r}</td>
                        <td className="text-right px-3 py-1.5 text-foreground">{hrs.toFixed(1)}</td>
                        <td className="text-right px-3 py-1.5 text-muted-foreground">{pct}%</td>
                      </tr>
                    );
                  })}
                  <tr className="bg-card font-bold">
                    <td className="px-3 py-1.5 text-yellow-300">Global</td>
                    <td className="text-right px-3 py-1.5 text-yellow-300">{totalHours.toFixed(1)}</td>
                    <td className="text-right px-3 py-1.5 text-yellow-300">100%</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* ── HOURS SUMMARY ── */}
          <section>
            <div className="bg-card border border-border px-3 py-1.5 rounded-t">
              <span className="font-bold text-foreground uppercase tracking-wide text-xs">⏱ Hours Summary</span>
              <span className="text-muted-foreground text-xs ml-2">Note: Review Hours are included in Production Hours</span>
            </div>
            <div className="border border-border rounded-b overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-card/50 text-muted-foreground">
                    <th className="text-left px-3 py-2">Category</th>
                    {REGIONS.map(r => <th key={r} className="text-right px-3 py-2">{r}</th>)}
                    <th className="text-right px-3 py-2 text-yellow-300">Global</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { label: "Production Hours", type: "production" },
                    { label: "Review Hours", type: "review" },
                    { label: "Training Hours", type: "training" },
                  ].map((row, i) => {
                    const globalHrs = hoursTypeMap[row.type] ?? 0;
                    return (
                      <tr key={row.type} className={i % 2 === 0 ? "bg-background" : "bg-background/50"}>
                        <td className="px-3 py-1.5 text-foreground">{row.label}</td>
                        {REGIONS.map(r => (
                          <td key={r} className="text-right px-3 py-1.5 text-foreground">—</td>
                        ))}
                        <td className="text-right px-3 py-1.5 font-bold text-yellow-300">{globalHrs.toFixed(1)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* ── STAFFING COMPARISON ── */}
          <section>
            <div className="bg-card border border-border px-3 py-1.5 rounded-t">
              <span className="font-bold text-foreground uppercase tracking-wide text-xs">👥 Staffing Comparison (Scheduled vs Actual)</span>
              <span className="text-muted-foreground text-xs ml-2">SCHEDULED HOURS, ACTUAL HOURS (letter)</span>
            </div>
            <div className="border border-border rounded-b overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-card/50 text-muted-foreground">
                    <th className="text-left px-3 py-2">Region</th>
                    <th className="text-right px-3 py-2">Scheduled</th>
                    <th className="text-right px-3 py-2">Actual</th>
                    <th className="text-right px-3 py-2">Variance</th>
                  </tr>
                </thead>
                <tbody>
                  {REGIONS.map((r, i) => {
                    const cap = capacityMap[r];
                    const sched = Number(cap?.scheduledHours ?? 0);
                    const actual = Number(cap?.loggedHours ?? 0);
                    const v = variance(actual, sched);
                    return (
                      <tr key={r} className={i % 2 === 0 ? "bg-background" : "bg-background/50"}>
                        <td className="px-3 py-1.5 font-semibold text-foreground">{r}</td>
                        <td className="text-right px-3 py-1.5 text-foreground">{sched.toFixed(1)}</td>
                        <td className="text-right px-3 py-1.5 text-foreground">{actual.toFixed(1)}</td>
                        <td className={`text-right px-3 py-1.5 ${v.color}`}>{v.val}</td>
                      </tr>
                    );
                  })}
                  {(() => {
                    const totalSched = REGIONS.reduce((s, r) => s + Number(capacityMap[r]?.scheduledHours ?? 0), 0);
                    const totalActual = REGIONS.reduce((s, r) => s + Number(capacityMap[r]?.loggedHours ?? 0), 0);
                    const v = variance(totalActual, totalSched);
                    return (
                      <tr className="bg-card font-bold">
                        <td className="px-3 py-1.5 text-yellow-300">Total</td>
                        <td className="text-right px-3 py-1.5 text-yellow-300">{totalSched.toFixed(1)}</td>
                        <td className="text-right px-3 py-1.5 text-yellow-300">{totalActual.toFixed(1)}</td>
                        <td className={`text-right px-3 py-1.5 ${v.color}`}>{v.val}</td>
                      </tr>
                    );
                  })()}
                </tbody>
              </table>
            </div>
          </section>

          {/* ── NON-CORE PRODUCTION HOURS ── */}
          {(data.nonCoreHours ?? []).length > 0 && (
            <section>
              <div className="bg-card border border-border px-3 py-1.5 rounded-t">
                <span className="font-bold text-foreground uppercase tracking-wide text-xs">📋 Non-Core Production Hours (by Template)</span>
                <span className="text-muted-foreground text-xs ml-2">Note: Includes hours from Templates and Meetings</span>
              </div>
              <div className="border border-border rounded-b overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-card/50 text-muted-foreground">
                      <th className="text-left px-3 py-2">Template</th>
                      <th className="text-right px-3 py-2">Tasks</th>
                      <th className="text-right px-3 py-2">Global Hrs</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data.nonCoreHours ?? []).map((row: any, i: number) => (
                      <tr key={row.areaOfFocus} className={i % 2 === 0 ? "bg-background" : "bg-background/50"}>
                        <td className="px-3 py-1.5 text-foreground">{row.areaOfFocus ?? "—"}</td>
                        <td className="text-right px-3 py-1.5 text-muted-foreground">{row.tasks}</td>
                        <td className="text-right px-3 py-1.5 text-foreground">{Number(row.hours).toFixed(1)}</td>
                      </tr>
                    ))}
                    <tr className="bg-card font-bold">
                      <td className="px-3 py-1.5 text-yellow-300">Total</td>
                      <td className="text-right px-3 py-1.5 text-yellow-300">
                        {(data.nonCoreHours ?? []).reduce((s: number, r: any) => s + Number(r.tasks), 0)}
                      </td>
                      <td className="text-right px-3 py-1.5 text-yellow-300">
                        {(data.nonCoreHours ?? []).reduce((s: number, r: any) => s + Number(r.hours), 0).toFixed(1)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ── COMING WEEK ── */}
          <section>
            <div className="bg-blue-900/40 border border-blue-700/50 px-3 py-1.5 rounded-t flex items-center gap-2">
              <span className="text-primary">🔵</span>
              <span className="font-bold text-primary uppercase tracking-wide text-xs">
                Coming Week ({data.comingWeek?.weekStart ?? "—"})
              </span>
            </div>
            <div className="border border-border rounded-b overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-card/50 text-muted-foreground">
                    <th className="text-left px-3 py-2">Metric</th>
                    {REGIONS.map(r => <th key={r} className="text-right px-3 py-2">{r}</th>)}
                    <th className="text-right px-3 py-2 text-yellow-300">Global</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { label: "🛍️ Products Scheduled", key: "cases" },
                    { label: "🔥 Hi-Pris in Queue", key: "hiPris" },
                    { label: "📡 Monitorings Planned", key: "monitorings" },
                  ].map((row, i) => {
                    const global = REGIONS.reduce((s, r) => s + Number(nextCasesMap[r]?.[row.key] ?? 0), 0);
                    return (
                      <tr key={row.key} className={i % 2 === 0 ? "bg-background" : "bg-background/50"}>
                        <td className="px-3 py-1.5 text-foreground">{row.label}</td>
                        {REGIONS.map(r => (
                          <td key={r} className="text-right px-3 py-1.5 text-foreground">
                            {nextCasesMap[r]?.[row.key] ?? 0}
                          </td>
                        ))}
                        <td className="text-right px-3 py-1.5 font-bold text-yellow-300">{global}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Staffing & Capacity */}
              <div className="border-t border-border bg-background/30 px-3 py-2">
                <p className="text-muted-foreground text-xs font-semibold mb-1">Staffing &amp; Capacity</p>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-muted-foreground">
                      <th className="text-left py-1">Region</th>
                      <th className="text-right py-1">Scheduled Hrs</th>
                      <th className="text-right py-1">Total PHC</th>
                      <th className="text-right py-1">Net Avail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {REGIONS.map((r, i) => {
                      const cap = nextCapMap[r];
                      const sched = Number(cap?.scheduledHours ?? 0);
                      const logged = Number(cap?.loggedHours ?? 0);
                      return (
                        <tr key={r} className={i % 2 === 0 ? "" : "bg-background/20"}>
                          <td className="py-1 text-foreground">{r}</td>
                          <td className="text-right py-1 text-foreground">{sched.toFixed(1)}</td>
                          <td className="text-right py-1 text-foreground">{logged.toFixed(1)}</td>
                          <td className="text-right py-1 text-green-400">{(sched - logged).toFixed(1)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* ── HIGHLIGHTS ── */}
          <section>
            <button
              className="w-full bg-orange-900/40 border border-orange-700/50 px-3 py-1.5 rounded-t flex items-center justify-between"
              onClick={() => setShowHighlights(h => !h)}
            >
              <span className="font-bold text-orange-300 uppercase tracking-wide text-xs flex items-center gap-2">
                <span>🚨</span> Highlights (Last Week)
              </span>
              {showHighlights ? <ChevronUp size={14} className="text-orange-400" /> : <ChevronDown size={14} className="text-orange-400" />}
            </button>
            {showHighlights && (
              <div className="border border-border rounded-b overflow-hidden">
                {(data.highlights ?? []).length === 0 ? (
                  <p className="px-3 py-4 text-muted-foreground text-xs text-center">No high-priority or high-variance cases this week.</p>
                ) : (
                  <>
                    {/* Hi-Pris */}
                    {(data.highlights ?? []).filter((h: any) => h.priority === "high").length > 0 && (
                      <div className="border-b border-border">
                        <div className="bg-card/50 px-3 py-1 text-xs font-semibold text-red-400">High Pris</div>
                        {(data.highlights ?? []).filter((h: any) => h.priority === "high").map((h: any) => (
                          <div key={h.caseRef} className="px-3 py-1.5 border-b border-border last:border-0">
                            <div className="flex items-center gap-2">
                              <span className="text-primary font-mono">{h.caseRef}</span>
                              <span className="text-foreground">{h.title}</span>
                              <Badge variant="outline" className="text-xs border-border text-muted-foreground">{h.region}</Badge>
                              {h.isMonitoring ? <Badge variant="outline" className="text-xs border-blue-600 text-primary">Monitoring</Badge> : null}
                            </div>
                            {(h.variance !== 0) && (
                              <div className={`text-xs mt-0.5 ${Number(h.variance) > 0 ? "text-red-400" : "text-green-400"}`}>
                                AHC: {h.ahc} vs PHC: {h.phc} · Variance: {Number(h.variance) > 0 ? "+" : ""}{h.variance}hrs
                                {Number(h.variance) > 2 ? " 🔴 OVER" : Number(h.variance) < -2 ? " 🟢 UNDER" : ""}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Product Highlights (>2hr variance) */}
                    {(data.highlights ?? []).filter((h: any) => h.priority !== "high" && Math.abs(Number(h.variance)) > 2).length > 0 && (
                      <div>
                        <div className="bg-card/50 px-3 py-1 text-xs font-semibold text-orange-400">Product Highlights (&gt;2hr variance)</div>
                        {(data.highlights ?? []).filter((h: any) => h.priority !== "high" && Math.abs(Number(h.variance)) > 2).map((h: any) => (
                          <div key={h.caseRef} className="px-3 py-1.5 border-b border-border last:border-0">
                            <div className="flex items-center gap-2">
                              <span className="text-primary font-mono">{h.caseRef}</span>
                              <span className="text-foreground">{h.title}</span>
                              <Badge variant="outline" className="text-xs border-border text-muted-foreground">{h.region}</Badge>
                            </div>
                            <div className={`text-xs mt-0.5 ${Number(h.variance) > 0 ? "text-red-400" : "text-green-400"}`}>
                              AHC: {h.ahc} vs PHC: {h.phc} · Variance: {Number(h.variance) > 0 ? "+" : ""}{h.variance}hrs
                              {Number(h.variance) > 2 ? " 🔴 OVER" : " 🟢 UNDER"}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </section>

          {/* ── CROSS-REGIONAL ── */}
          {(data.crossRegional ?? []).length > 0 && (
            <section>
              <div className="bg-card border border-border px-3 py-1.5 rounded-t">
                <span className="font-bold text-foreground uppercase tracking-wide text-xs">🌐 Cross-Regional Support</span>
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
                    {(data.crossRegional ?? []).map((r: any, i: number) => (
                      <tr key={i} className={i % 2 === 0 ? "bg-background" : "bg-background/50"}>
                        <td className="px-3 py-1.5 text-foreground">{r.analystRegion} → {r.caseRegion}</td>
                        <td className="text-right px-3 py-1.5 text-foreground">{r.cases}</td>
                        <td className="text-right px-3 py-1.5 text-foreground">{Number(r.hours).toFixed(1)} hrs</td>
                        <td className="text-right px-3 py-1.5 text-muted-foreground">—</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <p className="text-muted-foreground text-xs text-center pt-2">
            Generated by TriveraCore Metrics | Weekly | {new Date().toLocaleDateString("en-GB")}, {new Date().toLocaleTimeString("en-GB")}
          </p>
        </div>
      )}

      {!isLoading && !data && (
        <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
          <p>No data available for this week.</p>
          <p className="text-xs mt-1">Select a different week or check that case data has been logged.</p>
        </div>
      )}
    </div>
  );
}
