/**
 * AnalystCoverageReport.tsx
 *
 * A read-only reporting page showing:
 *   1. 7-day coverage grid — how many analysts are scheduled each day, with names
 *   2. Shift heatmap — which shift windows are covered per day
 *   3. Gap analysis — days with zero coverage flagged in red
 *   4. Pattern distribution — pie-style breakdown of work patterns in use
 */

import { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Download, CalendarDays, Users, AlertTriangle, Clock, BarChart2, Loader2 } from "lucide-react";
import { Link } from "wouter";
import { STALE_STANDARD } from "../lib/queryConfig";

const DAY_FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const SHIFT_COLORS: Record<string, string> = {
  "AM — 07:00–17:00": "#60a5fa",
  "AM — 06:00–16:00": "#34d399",
  "PM — 12:00–22:00": "#fb923c",
  "PM — 13:00–23:00": "#a78bfa",
};

const PATTERN_COLORS = ["#60a5fa", "#34d399", "#fb923c", "#a78bfa", "#f59e0b"];

export default function AnalystCoverageReport() {
  const { data: coverage, isLoading: coverageLoading } = trpc.analystSchedule.getCoverageSummary.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: analysts, isLoading: analystsLoading } = trpc.analystSchedule.listAnalysts.useQuery(undefined, { staleTime: STALE_STANDARD });

  const isLoading = coverageLoading || analystsLoading;

  // Pattern distribution
  const patternDist = useMemo(() => {
    if (!analysts) return [];
    const counts: Record<string, number> = {};
    for (const a of analysts) {
      if (!a.currentSchedule) continue;
      const p = a.currentSchedule.workPattern;
      counts[p] = (counts[p] ?? 0) + 1;
    }
    return Object.entries(counts).map(([pattern, count], i) => ({ pattern, count, color: PATTERN_COLORS[i % PATTERN_COLORS.length] }));
  }, [analysts]);

  const totalScheduled = useMemo(() =>
    analysts?.filter(a => a.currentSchedule).length ?? 0,
    [analysts]
  );

  const unscheduled = useMemo(() =>
    analysts?.filter(a => !a.currentSchedule).length ?? 0,
    [analysts]
  );

  const gapDays = useMemo(() =>
    coverage?.filter(d => d.count === 0).map(d => d.day) ?? [],
    [coverage]
  );

  const maxCount = useMemo(() =>
    Math.max(...(coverage?.map(d => d.count) ?? [1]), 1),
    [coverage]
  );

  const exportCSV = () => {
    if (!coverage) return;
    const headers = ["Day", "Analyst Count", "Analysts", "Shift Windows"];
    const rows = coverage.map(d => [
      d.day,
      d.count,
      d.analysts.join("; "),
      d.shifts.join("; "),
    ]);
    const csv = [headers, ...rows].map(row =>
      row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")
    ).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `analyst-coverage-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Export full analyst roster — compatible with the Bulk Import CSV format
  const exportRosterCSV = () => {
    if (!analysts) return;
    const headers = ["analystEmail", "workPattern", "shiftTime", "effectiveFrom", "notes"];
    const rows = analysts
      .filter(a => a.currentSchedule && a.email)
      .map(a => {
        const cs = a.currentSchedule!;
        return [
          a.email ?? "",
          cs.workPattern,
          cs.shiftTime,
          cs.effectiveFrom,
          cs.notes ?? "",
        ];
      });
    if (rows.length === 0) { return; }
    const csv = [headers, ...rows].map(row =>
      row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")
    ).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `analyst-roster-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen p-6" style={{ background: "var(--background)", color: "var(--foreground)" }}>
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2" style={{ color: "var(--foreground)" }}>
            <BarChart2 className="w-6 h-6" style={{ color: "#60a5fa" }} />
            Analyst Coverage Report
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--muted-foreground)" }}>
            Weekly coverage derived from current analyst schedule assignments.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/analyst-schedules">
            <Button size="sm" variant="outline" className="text-xs h-8" style={{ borderColor: "rgba(255,255,255,0.12)", color: "var(--muted-foreground)" }}>
              Manage Schedules
            </Button>
          </Link>
          <Button
            size="sm"
            className="text-xs h-8 gap-1.5"
            style={{ background: "rgba(96,165,250,0.15)", color: "#60a5fa", border: "1px solid rgba(96,165,250,0.3)" }}
            onClick={exportCSV}
            disabled={!coverage}
          >
            <Download className="w-3.5 h-3.5" /> Export Coverage CSV
          </Button>
          <Button
            size="sm"
            className="text-xs h-8 gap-1.5"
            style={{ background: "rgba(52,211,153,0.12)", color: "#34d399", border: "1px solid rgba(52,211,153,0.3)" }}
            onClick={exportRosterCSV}
            disabled={!analysts}
            title="Export full analyst roster as import-ready CSV"
          >
            <Download className="w-3.5 h-3.5" /> Export Roster CSV
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center items-center py-24">
          <Loader2 className="w-6 h-6 animate-spin" style={{ color: "#60a5fa" }} />
        </div>
      ) : (
        <div className="space-y-5">
          {/* ── Summary KPIs ── */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Total Analysts", value: analysts?.length ?? 0, icon: <Users className="w-4 h-4" />, color: "#60a5fa" },
              { label: "Scheduled", value: totalScheduled, icon: <CalendarDays className="w-4 h-4" />, color: "#34d399" },
              { label: "Unscheduled", value: unscheduled, icon: <AlertTriangle className="w-4 h-4" />, color: unscheduled > 0 ? "#f59e0b" : "#34d399" },
              { label: "Coverage Gaps", value: gapDays.length, icon: <AlertTriangle className="w-4 h-4" />, color: gapDays.length > 0 ? "#f87171" : "#34d399" },
            ].map(kpi => (
              <div key={kpi.label} className="rounded-xl p-4" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
                <div className="flex items-center gap-2 mb-1" style={{ color: kpi.color }}>
                  {kpi.icon}
                  <span className="text-xs font-medium" style={{ color: "var(--muted-foreground)" }}>{kpi.label}</span>
                </div>
                <p className="text-2xl font-bold" style={{ color: kpi.color }}>{kpi.value}</p>
              </div>
            ))}
          </div>

          {/* ── Gap Alert ── */}
          {gapDays.length > 0 && (
            <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.25)" }}>
              <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: "#f87171" }} />
              <div>
                <p className="text-sm font-semibold" style={{ color: "#f87171" }}>Coverage Gaps Detected</p>
                <p className="text-xs mt-0.5" style={{ color: "var(--muted-foreground)" }}>
                  No analysts are scheduled on: <strong>{gapDays.map(d => DAY_FULL[["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(d)]).join(", ")}</strong>.
                  Consider assigning analysts to cover these days.
                </p>
              </div>
            </div>
          )}

          {/* ── 7-Day Coverage Grid ── */}
          <div className="rounded-xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: "var(--foreground)" }}>
              <CalendarDays className="w-4 h-4" style={{ color: "#60a5fa" }} />
              7-Day Coverage Grid
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
              {coverage?.map(d => {
                const isEmpty = d.count === 0;
                const intensity = d.count / maxCount;
                return (
                  <div
                    key={d.day}
                    className="rounded-lg p-3 flex flex-col"
                    style={{
                      background: isEmpty
                        ? "rgba(248,113,113,0.08)"
                        : `rgba(96,165,250,${0.05 + intensity * 0.2})`,
                      border: `1px solid ${isEmpty ? "rgba(248,113,113,0.3)" : `rgba(96,165,250,${0.1 + intensity * 0.3})`}`,
                      minHeight: 120,
                    }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold" style={{ color: isEmpty ? "#f87171" : "#e2e8f0" }}>{d.day}</span>
                      <span
                        className="text-sm font-bold"
                        style={{ color: isEmpty ? "#f87171" : "#60a5fa" }}
                      >{d.count}</span>
                    </div>
                    {isEmpty ? (
                      <span className="text-[10px]" style={{ color: "#f87171" }}>No coverage</span>
                    ) : (
                      <div className="space-y-0.5">
                        {d.analysts.slice(0, 4).map((name, i) => (
                          <p key={i} className="text-[10px] truncate" style={{ color: "var(--muted-foreground)" }}>{name}</p>
                        ))}
                        {d.analysts.length > 4 && (
                          <p className="text-[10px]" style={{ color: "#60a5fa" }}>+{d.analysts.length - 4} more</p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* ── Shift Heatmap ── */}
          <div className="rounded-xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: "var(--foreground)" }}>
              <Clock className="w-4 h-4" style={{ color: "#60a5fa" }} />
              Shift Window Coverage
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr>
                    <th className="text-left pb-2 pr-4" style={{ color: "var(--muted-foreground)", fontWeight: 500 }}>Shift</th>
                    {coverage?.map(d => (
                      <th key={d.day} className="text-center pb-2 px-2" style={{ color: "var(--muted-foreground)", fontWeight: 500 }}>{d.day}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(SHIFT_COLORS).map(([shift, color]) => (
                    <tr key={shift}>
                      <td className="py-1.5 pr-4 whitespace-nowrap" style={{ color: color }}>{shift}</td>
                      {coverage?.map(d => {
                        const covered = d.shifts.includes(shift);
                        return (
                          <td key={d.day} className="py-1.5 px-2 text-center">
                            {covered ? (
                              <span className="inline-block w-5 h-5 rounded" style={{ background: `${color}22`, border: `1px solid ${color}55` }}>
                                <span className="block text-center leading-5" style={{ color, fontSize: 10 }}>✓</span>
                              </span>
                            ) : (
                              <span className="inline-block w-5 h-5 rounded" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)" }} />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* ── Pattern Distribution ── */}
          {patternDist.length > 0 && (
            <div className="rounded-xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <h2 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: "var(--foreground)" }}>
                <BarChart2 className="w-4 h-4" style={{ color: "#60a5fa" }} />
                Work Pattern Distribution
              </h2>
              <div className="space-y-2">
                {patternDist.map(({ pattern, count, color }) => {
                  const pct = Math.round((count / totalScheduled) * 100);
                  const labels: Record<string, string> = {
                    mon_fri_5x8: "Mon–Fri (5 × 8 h)",
                    wed_sat_4x10: "Wed–Sat (4 × 10 h)",
                    sun_wed_4x10: "Sun–Wed (4 × 10 h)",
                    split_a: "Split A — Mon/Tue + Fri/Sat/Sun",
                    split_b: "Split B — Wed/Thu/Fri",
                  };
                  return (
                    <div key={pattern}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs" style={{ color: "var(--muted-foreground)" }}>{labels[pattern] ?? pattern}</span>
                        <span className="text-xs font-semibold" style={{ color }}>{count} analyst{count !== 1 ? "s" : ""} ({pct}%)</span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.05)" }}>
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, background: color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Unscheduled Analysts ── */}
          {unscheduled > 0 && analysts && (
            <div className="rounded-xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <h2 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: "#f59e0b" }}>
                <AlertTriangle className="w-4 h-4" />
                Unscheduled Analysts ({unscheduled})
              </h2>
              <div className="flex flex-wrap gap-2">
                {analysts.filter(a => !a.currentSchedule).map(a => (
                  <Badge
                    key={a.id}
                    className="text-xs"
                    style={{ background: "rgba(245,158,11,0.1)", color: "#f59e0b", border: "1px solid rgba(245,158,11,0.25)" }}
                  >
                    {a.name ?? a.email ?? `User ${a.id}`}
                  </Badge>
                ))}
              </div>
              <p className="text-xs mt-3" style={{ color: "var(--muted-foreground)" }}>
                <Link href="/analyst-schedules" className="underline" style={{ color: "#60a5fa" }}>Assign schedules</Link> to these analysts to include them in coverage calculations.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
