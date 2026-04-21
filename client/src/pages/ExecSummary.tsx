import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, AlertTriangle, TrendingUp, TrendingDown, Minus, RefreshCw, Shield, Zap, Users, Globe, Clock, CheckCircle, BarChart3, FileText, ExternalLink } from "lucide-react";
import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { Chart, registerables } from "chart.js";
import { STALE_STANDARD } from "../lib/queryConfig";

Chart.register(...registerables);

// ─── Helpers ─────────────────────────────────────────────────────────────────
function statusColour(val: number | null, good: "high" | "low", warn: number, danger: number): string {
  if (val === null) return "text-muted-foreground";
  if (good === "high") {
    if (val >= warn) return "text-emerald-400";
    if (val >= danger) return "text-amber-400";
    return "text-red-400";
  } else {
    if (val <= warn) return "text-emerald-400";
    if (val <= danger) return "text-amber-400";
    return "text-red-400";
  }
}

function Trend({ val, good }: { val: number | null; good: "high" | "low" }) {
  if (val === null) return <Minus className="w-4 h-4 text-muted-foreground inline" />;
  const isGood = good === "high" ? val >= 80 : val <= 5;
  return isGood ? (
    <TrendingUp className="w-4 h-4 text-emerald-400 inline" />
  ) : (
    <TrendingDown className="w-4 h-4 text-red-400 inline" />
  );
}

// ─── KPI Card ────────────────────────────────────────────────────────────────
interface KpiCardProps {
  icon: React.ReactNode;
  label: string;
  value: string | number | null;
  unit?: string;
  sub?: string;
  colour: string;
  border: string;
}

function KpiCard({ icon, label, value, unit, sub, colour, border }: KpiCardProps) {
  return (
    <div className={`relative bg-card/60 rounded-xl p-5 border ${border} backdrop-blur-sm`}>
      <div className="flex items-start justify-between mb-3">
        <div className="p-2 rounded-lg bg-muted/50">{icon}</div>
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-widest">{label}</span>
      </div>
      <div className={`text-4xl font-black tabular-nums ${colour}`}>
        {value === null ? "—" : value}
        {unit && <span className="text-xl font-semibold ml-1 text-muted-foreground">{unit}</span>}
      </div>
      {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
    </div>
  );
}

// ─── Mini bar chart ───────────────────────────────────────────────────────────
function TrendChart({ data }: { data: { week: string; opened: number; closed: number }[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!ref.current || !data.length) return;
    if (chartRef.current) chartRef.current.destroy();
    chartRef.current = new Chart(ref.current, {
      type: "bar",
      data: {
        labels: data.map((d) => d.week.replace("2026-", "W")),
        datasets: [
          {
            label: "Opened",
            data: data.map((d) => d.opened),
            backgroundColor: "rgba(239,68,68,0.7)",
            borderRadius: 4,
          },
          {
            label: "Closed",
            data: data.map((d) => d.closed),
            backgroundColor: "rgba(52,211,153,0.7)",
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: "var(--muted-foreground)", font: { size: 11 } } } },
        scales: {
          x: { ticks: { color: "var(--muted-foreground)" }, grid: { color: "rgba(100,116,139,0.15)" } },
          y: { ticks: { color: "var(--muted-foreground)" }, grid: { color: "rgba(100,116,139,0.15)" } },
        },
      },
    });
    return () => chartRef.current?.destroy();
  }, [data]);

  return (
    <div style={{ height: 180 }}>
      <canvas ref={ref} />
    </div>
  );
}

// ─── Donut chart ─────────────────────────────────────────────────────────────
function DonutChart({ data, colours, title }: { data: { label: string; value: number }[]; colours: string[]; title: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!ref.current || !data.length) return;
    if (chartRef.current) chartRef.current.destroy();
    chartRef.current = new Chart(ref.current, {
      type: "doughnut",
      data: {
        labels: data.map((d) => d.label),
        datasets: [{ data: data.map((d) => d.value), backgroundColor: colours, borderWidth: 0 }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "65%",
        plugins: {
          legend: { position: "right", labels: { color: "var(--muted-foreground)", font: { size: 11 }, boxWidth: 12 } },
          title: { display: true, text: title, color: "var(--muted-foreground)", font: { size: 12 } },
        },
      },
    });
    return () => chartRef.current?.destroy();
  }, [data, colours, title]);

  return (
    <div style={{ height: 180 }}>
      <canvas ref={ref} />
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ExecSummary() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [, navigate] = useLocation();
  const { data, isLoading, refetch } = trpc.hub.getExecSummary.useQuery(undefined, { staleTime: STALE_STANDARD, enabled: isAuthenticated,
    refetchInterval: 60_000, });

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-muted-foreground animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <Shield className="w-12 h-12 text-muted-foreground" />
        <p className="text-muted-foreground">Authentication required to view the Executive Summary.</p>
        <Button onClick={() => { window.location.href = "/login"; }}>Sign In</Button>
      </div>
    );
  }

  const now = new Date();
  const timestamp = now.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

  const regionColours = ["#3b82f6", "#8b5cf6", "#f59e0b", "#10b981", "#ef4444", "#06b6d4"];
  const priorityColours: Record<string, string> = { high: "#ef4444", regular: "#3b82f6", low: "#10b981" };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      {/* ── Header ── */}
      <header className="border-b border-border/60 bg-background/95 sticky top-0 z-10 backdrop-blur">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <h1 className="text-xl font-bold tracking-tight text-foreground">Executive Summary</h1>
              <Badge variant="outline" className="text-xs border-border text-muted-foreground">LIVE</Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">Operations Intelligence Platform · {timestamp}</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            <Button variant="ghost" size="sm" onClick={() => navigate("/cms")} className="text-muted-foreground hover:text-foreground text-xs">
              <ExternalLink className="w-3 h-3 mr-1" />Cases
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate("/razor")} className="text-muted-foreground hover:text-foreground text-xs">
              <ExternalLink className="w-3 h-3 mr-1" />RAZOR
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate("/financial-investigations")} className="text-muted-foreground hover:text-foreground text-xs">
              <ExternalLink className="w-3 h-3 mr-1" />Fin Intel
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate("/iso-audit")} className="text-muted-foreground hover:text-foreground text-xs">
              <ExternalLink className="w-3 h-3 mr-1" />ISO Audit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              disabled={isLoading}
              className="text-muted-foreground hover:text-foreground"
            >
              <RefreshCw className={`w-4 h-4 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate("/hub")} className="text-muted-foreground hover:text-foreground">
              ← Hub
            </Button>
          </div>
        </div>
      </header>

      {isLoading ? (
        <div className="flex items-center justify-center py-32">
          <Loader2 className="w-8 h-8 text-muted-foreground animate-spin" />
          <span className="ml-3 text-muted-foreground">Loading operational data…</span>
        </div>
      ) : !data ? (
        <div className="flex items-center justify-center py-32">
          <AlertTriangle className="w-8 h-8 text-amber-400 mr-3" />
          <span className="text-muted-foreground">Unable to load executive summary data.</span>
        </div>
      ) : (
        <main className="max-w-7xl mx-auto px-6 py-8">
          {/* ── Alert Banner ── */}
          {(data.overdueCases > 0 || data.razorAlerts7d > 3) && (
            <div className="mb-6 flex items-center gap-3 bg-red-950/50 border border-red-800/60 rounded-xl px-5 py-3">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
              <p className="text-sm text-red-300">
                {[
                  data.overdueCases > 0 && `${data.overdueCases} case${data.overdueCases > 1 ? "s" : ""} overdue`,
                  data.razorAlerts7d > 3 && `${data.razorAlerts7d} high-severity RAZOR alerts in last 7 days`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          )}

          {/* ── KPI Grid ── */}
          <section className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <KpiCard
              icon={<FileText className="w-5 h-5 text-primary" />}
              label="Open Cases"
              value={data.openCases}
              sub={`${data.highPriorityCases} high priority`}
              colour={statusColour(data.openCases, "low", 20, 30)}
              border="border-blue-800/40"
            />
            <KpiCard
              icon={<CheckCircle className="w-5 h-5 text-emerald-400" />}
              label="SLA Rate (30d)"
              value={data.slaRate}
              unit="%"
              sub="Cases closed within 7 days"
              colour={statusColour(data.slaRate, "high", 80, 60)}
              border="border-emerald-800/40"
            />
            <KpiCard
              icon={<BarChart3 className="w-5 h-5 text-purple-400" />}
              label="ISO Score"
              value={data.isoScore}
              unit="%"
              sub="Customer satisfaction proxy"
              colour={statusColour(data.isoScore, "high", 90, 75)}
              border="border-purple-800/40"
            />
            <KpiCard
              icon={<Zap className="w-5 h-5 text-red-400" />}
              label="RAZOR Alerts"
              value={data.razorAlerts7d}
              sub="High/critical · last 7 days"
              colour={statusColour(data.razorAlerts7d, "low", 5, 10)}
              border="border-red-800/40"
            />
            <KpiCard
              icon={<Shield className="w-5 h-5 text-amber-400" />}
              label="SOP Compliance"
              value={data.sopCompliance}
              unit="%"
              sub="Latest weekly scorecard"
              colour={statusColour(data.sopCompliance, "high", 90, 75)}
              border="border-amber-800/40"
            />
            <KpiCard
              icon={<Users className="w-5 h-5 text-cyan-400" />}
              label="Analyst Coverage"
              value={data.activeAnalysts}
              sub="Analysts with active cases"
              colour="text-cyan-400"
              border="border-cyan-800/40"
            />
            <KpiCard
              icon={<Globe className="w-5 h-5 text-orange-400" />}
              label="High-Risk Countries"
              value={data.highRiskCountries}
              sub="HIGH or CRITICAL rating"
              colour={statusColour(data.highRiskCountries, "low", 5, 10)}
              border="border-orange-800/40"
            />
            <KpiCard
              icon={<Clock className="w-5 h-5 text-rose-400" />}
              label="Overdue Cases"
              value={data.overdueCases}
              sub="Past SLA deadline"
              colour={statusColour(data.overdueCases, "low", 2, 5)}
              border="border-rose-800/40"
            />
          </section>

          {/* ── Charts Row ── */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="md:col-span-1 bg-card/60 rounded-xl p-5 border border-border/40">
              <h3 className="text-sm font-semibold text-foreground mb-4">Weekly Case Volume</h3>
              {data.weeklyTrend.length > 0 ? (
                <TrendChart data={data.weeklyTrend} />
              ) : (
                <p className="text-muted-foreground text-sm text-center py-12">No trend data available</p>
              )}
            </div>
            <div className="bg-card/60 rounded-xl p-5 border border-border/40">
              <h3 className="text-sm font-semibold text-foreground mb-4">Cases by Region</h3>
              {data.byRegion.length > 0 ? (
                <DonutChart
                  data={data.byRegion.map((r) => ({ label: r.region, value: r.count }))}
                  colours={regionColours}
                  title=""
                />
              ) : (
                <p className="text-muted-foreground text-sm text-center py-12">No region data</p>
              )}
            </div>
            <div className="bg-card/60 rounded-xl p-5 border border-border/40">
              <h3 className="text-sm font-semibold text-foreground mb-4">Cases by Priority</h3>
              {data.byPriority.length > 0 ? (
                <DonutChart
                  data={data.byPriority.map((r) => ({ label: r.priority, value: r.count }))}
                  colours={data.byPriority.map((r) => priorityColours[r.priority] ?? "#64748b")}
                  title=""
                />
              ) : (
                <p className="text-muted-foreground text-sm text-center py-12">No priority data</p>
              )}
            </div>
          </section>

          {/* ── Status Summary Table ── */}
          <section className="bg-card/60 rounded-xl border border-border/40 overflow-hidden">
            <div className="px-5 py-4 border-b border-border/40">
              <h3 className="text-sm font-semibold text-foreground">60-Second Briefing</h3>
            </div>
            <div className="divide-y divide-slate-700/30">
              {[
                {
                  metric: "Open Cases",
                  value: data.openCases,
                  status: data.openCases <= 20 ? "green" : data.openCases <= 30 ? "amber" : "red",
                  note: `${data.highPriorityCases} high priority · ${data.overdueCases} overdue`,
                },
                {
                  metric: "SLA Compliance (30d)",
                  value: data.slaRate !== null ? `${data.slaRate}%` : "—",
                  status: (data.slaRate ?? 0) >= 80 ? "green" : (data.slaRate ?? 0) >= 60 ? "amber" : "red",
                  note: "Target: ≥80% cases closed within 7 days",
                },
                {
                  metric: "ISO / Quality Score",
                  value: data.isoScore !== null ? `${data.isoScore}%` : "—",
                  status: (data.isoScore ?? 0) >= 90 ? "green" : (data.isoScore ?? 0) >= 75 ? "amber" : "red",
                  note: "Customer satisfaction proxy from scorecard",
                },
                {
                  metric: "RAZOR Alerts (7d)",
                  value: data.razorAlerts7d,
                  status: data.razorAlerts7d <= 5 ? "green" : data.razorAlerts7d <= 10 ? "amber" : "red",
                  note: "High and critical severity intelligence entries",
                },
                {
                  metric: "SOP Compliance",
                  value: data.sopCompliance !== null ? `${data.sopCompliance}%` : "—",
                  status: (data.sopCompliance ?? 0) >= 90 ? "green" : (data.sopCompliance ?? 0) >= 75 ? "amber" : "red",
                  note: "Latest weekly scorecard reading",
                },
                {
                  metric: "Analyst Coverage",
                  value: data.activeAnalysts,
                  status: "green",
                  note: "Analysts currently assigned to active cases",
                },
                {
                  metric: "High-Risk Countries",
                  value: data.highRiskCountries,
                  status: data.highRiskCountries <= 5 ? "green" : data.highRiskCountries <= 10 ? "amber" : "red",
                  note: "Countries rated HIGH or CRITICAL in risk register",
                },
              ].map((row) => (
                <div key={row.metric} className="flex items-center justify-between px-5 py-3 hover:bg-muted/20 transition-colors">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        row.status === "green" ? "bg-emerald-400" : row.status === "amber" ? "bg-amber-400" : "bg-red-400"
                      }`}
                    />
                    <span className="text-sm font-medium text-foreground">{row.metric}</span>
                  </div>
                  <div className="flex items-center gap-6">
                    <span className="text-xs text-muted-foreground hidden sm:block">{row.note}</span>
                    <span
                      className={`text-base font-bold tabular-nums w-16 text-right ${
                        row.status === "green" ? "text-emerald-400" : row.status === "amber" ? "text-amber-400" : "text-red-400"
                      }`}
                    >
                      {row.value}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ── Footer ── */}
          <footer className="mt-8 text-center text-xs text-muted-foreground">
            Data refreshes automatically every 60 seconds · Last updated {timestamp} · For internal use only
          </footer>
        </main>
      )}
    </div>
  );
}
