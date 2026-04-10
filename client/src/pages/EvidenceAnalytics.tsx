import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, ShieldCheck, AlertTriangle, Clock, BarChart3, PieChart, Activity, FileWarning, CheckCircle2, XCircle, RefreshCw } from "lucide-react";
import Chart from "chart.js/auto";

// ─── Chart Helper ──────────────────────────────────────────────────────────

function ChartCanvas({ id, config, height = 260 }: { id: string; config: any; height?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) chartRef.current.destroy();
    chartRef.current = new Chart(canvasRef.current, config);
    return () => { chartRef.current?.destroy(); };
  }, [config]);

  return (
    <div style={{ height: `${height}px` }}>
      <canvas ref={canvasRef} id={id} />
    </div>
  );
}

// ─── Color Maps ────────────────────────────────────────────────────────────

const CLASSIFICATION_COLORS: Record<string, string> = {
  UNCLASSIFIED: "#6b7280",
  RESTRICTED: "#3b82f6",
  CONFIDENTIAL: "#f59e0b",
  SECRET: "#ef4444",
  TOP_SECRET: "#7c3aed",
};

const CATEGORY_COLORS = [
  "#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6",
  "#ec4899", "#06b6d4", "#84cc16", "#f97316", "#6366f1",
];

const LAWFUL_BASIS_COLORS: Record<string, string> = {
  consent: "#10b981",
  contract: "#3b82f6",
  legal_obligation: "#f59e0b",
  vital_interest: "#ef4444",
  public_task: "#8b5cf6",
  legitimate_interest: "#06b6d4",
  substantial_public_interest: "#ec4899",
};

// ─── Component ─────────────────────────────────────────────────────────────

export default function EvidenceAnalytics() {
  const { data, isLoading, refetch } = trpc.aiTimeline.getEvidenceAnalytics.useQuery();
  const purge = trpc.aiTimeline.purgeExpiredEvidence.useMutation({
    onSuccess: () => refetch(),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-muted-foreground gap-4">
        <ShieldCheck className="w-16 h-16 opacity-30" />
        <p className="text-lg">No evidence data available yet</p>
        <p className="text-sm">Register evidence from the AI Timeline panel in Investigation Reports to see analytics here.</p>
      </div>
    );
  }

  const { statusCounts, classificationCounts, categoryCounts, lawfulBasisCounts, registrationsOverTime, retentionStats, integrityStats, recentAudit, approachingRetention } = data;

  // ─── KPI Cards ───────────────────────────────────────────────────────────

  const totalEvidence = Number(retentionStats.total) || 0;
  const expired = Number(retentionStats.expired) || 0;
  const expiringSoon = Number(retentionStats.expiringSoon) || 0;
  const compliant = Number(retentionStats.compliant) || 0;
  const integrityPassed = Number(integrityStats.passed) || 0;
  const integrityFailed = Number(integrityStats.failed) || 0;
  const complianceRate = totalEvidence > 0 ? Math.round(((compliant + Number(retentionStats.noRetention || 0)) / totalEvidence) * 100) : 100;

  // ─── Chart Configs ───────────────────────────────────────────────────────

  const classificationConfig = {
    type: "doughnut" as const,
    data: {
      labels: classificationCounts.map((c: any) => c.classification),
      datasets: [{
        data: classificationCounts.map((c: any) => Number(c.count)),
        backgroundColor: classificationCounts.map((c: any) => CLASSIFICATION_COLORS[c.classification] || "#6b7280"),
        borderWidth: 0,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom" as const, labels: { color: "#9ca3af", font: { size: 11 } } } },
    },
  };

  const categoryConfig = {
    type: "bar" as const,
    data: {
      labels: categoryCounts.map((c: any) => c.category?.replace(/_/g, " ") || "Unknown"),
      datasets: [{
        label: "Evidence Items",
        data: categoryCounts.map((c: any) => Number(c.count)),
        backgroundColor: categoryCounts.map((_: any, i: number) => CATEGORY_COLORS[i % CATEGORY_COLORS.length]),
        borderRadius: 4,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: "y" as const,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: "rgba(255,255,255,0.05)" }, ticks: { color: "#9ca3af" } },
        y: { grid: { display: false }, ticks: { color: "#9ca3af", font: { size: 10 } } },
      },
    },
  };

  const timelineConfig = {
    type: "line" as const,
    data: {
      labels: registrationsOverTime.map((r: any) => {
        const d = new Date(r.date);
        return `${d.getMonth() + 1}/${d.getDate()}`;
      }),
      datasets: [{
        label: "Registrations",
        data: registrationsOverTime.map((r: any) => Number(r.count)),
        borderColor: "#3b82f6",
        backgroundColor: "rgba(59,130,246,0.1)",
        fill: true,
        tension: 0.4,
        pointRadius: 3,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: "rgba(255,255,255,0.05)" }, ticks: { color: "#9ca3af" } },
        y: { grid: { color: "rgba(255,255,255,0.05)" }, ticks: { color: "#9ca3af" }, beginAtZero: true },
      },
    },
  };

  const lawfulBasisConfig = {
    type: "doughnut" as const,
    data: {
      labels: lawfulBasisCounts.map((l: any) => (l.gdprLawfulBasis || "Unknown").replace(/_/g, " ")),
      datasets: [{
        data: lawfulBasisCounts.map((l: any) => Number(l.count)),
        backgroundColor: lawfulBasisCounts.map((l: any) => LAWFUL_BASIS_COLORS[l.gdprLawfulBasis] || "#6b7280"),
        borderWidth: 0,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom" as const, labels: { color: "#9ca3af", font: { size: 11 } } } },
    },
  };

  const retentionGaugeConfig = {
    type: "doughnut" as const,
    data: {
      labels: ["Compliant", "Expiring Soon", "Expired", "No Retention Set"],
      datasets: [{
        data: [compliant, expiringSoon, expired, Number(retentionStats.noRetention) || 0],
        backgroundColor: ["#10b981", "#f59e0b", "#ef4444", "#6b7280"],
        borderWidth: 0,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom" as const, labels: { color: "#9ca3af", font: { size: 11 } } } },
    },
  };

  return (
    <div className="space-y-6 p-6 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="w-7 h-7 text-blue-400" />
            Evidence Chain Analytics
          </h1>
          <p className="text-muted-foreground mt-1">
            Real-time analytics across all registered evidence items, integrity checks, and GDPR compliance status.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4 mr-1" /> Refresh
          </Button>
          {expired > 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => purge.mutate()}
              disabled={purge.isPending}
            >
              {purge.isPending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <FileWarning className="w-4 h-4 mr-1" />}
              Purge {expired} Expired
            </Button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4 pb-3 px-4 text-center">
            <div className="text-3xl font-bold text-blue-400">{totalEvidence}</div>
            <div className="text-xs text-muted-foreground mt-1">Total Evidence</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4 pb-3 px-4 text-center">
            <div className="text-3xl font-bold text-green-400">{complianceRate}%</div>
            <div className="text-xs text-muted-foreground mt-1">Retention Compliance</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4 pb-3 px-4 text-center">
            <div className="text-3xl font-bold text-amber-400">{expiringSoon}</div>
            <div className="text-xs text-muted-foreground mt-1">Expiring Soon</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4 pb-3 px-4 text-center">
            <div className="text-3xl font-bold text-red-400">{expired}</div>
            <div className="text-xs text-muted-foreground mt-1">Past Retention</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4 pb-3 px-4 text-center">
            <div className="text-3xl font-bold text-green-400">{integrityPassed}</div>
            <div className="text-xs text-muted-foreground mt-1">Integrity Passed</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4 pb-3 px-4 text-center">
            <div className="text-3xl font-bold text-red-400">{integrityFailed}</div>
            <div className="text-xs text-muted-foreground mt-1">Integrity Failed</div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <PieChart className="w-4 h-4 text-blue-400" /> By Classification
            </CardTitle>
          </CardHeader>
          <CardContent>
            {classificationCounts.length > 0 ? (
              <ChartCanvas id="classification-chart" config={classificationConfig} />
            ) : (
              <div className="h-[260px] flex items-center justify-center text-muted-foreground text-sm">No data</div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-green-400" /> By Category
            </CardTitle>
          </CardHeader>
          <CardContent>
            {categoryCounts.length > 0 ? (
              <ChartCanvas id="category-chart" config={categoryConfig} />
            ) : (
              <div className="h-[260px] flex items-center justify-center text-muted-foreground text-sm">No data</div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Activity className="w-4 h-4 text-purple-400" /> Registrations (30d)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {registrationsOverTime.length > 0 ? (
              <ChartCanvas id="timeline-chart" config={timelineConfig} />
            ) : (
              <div className="h-[260px] flex items-center justify-center text-muted-foreground text-sm">No data</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-green-400" /> GDPR Lawful Basis Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {lawfulBasisCounts.length > 0 ? (
              <ChartCanvas id="lawful-basis-chart" config={lawfulBasisConfig} />
            ) : (
              <div className="h-[260px] flex items-center justify-center text-muted-foreground text-sm">No evidence with lawful basis recorded</div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-400" /> Retention Compliance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ChartCanvas id="retention-chart" config={retentionGaugeConfig} />
          </CardContent>
        </Card>
      </div>

      {/* Approaching Retention + Recent Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Approaching Retention */}
        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" /> Approaching Retention Deadline
            </CardTitle>
          </CardHeader>
          <CardContent>
            {approachingRetention.length > 0 ? (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {approachingRetention.map((item: any) => {
                  const daysLeft = Math.ceil((new Date(item.retentionExpiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                  return (
                    <div key={item.id} className="flex items-center justify-between p-2 rounded bg-background/50 border border-border/30">
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{item.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {item.category} · {item.classification} · by {item.registeredByName}
                        </div>
                      </div>
                      <Badge variant={daysLeft <= 7 ? "destructive" : "secondary"} className="ml-2 shrink-0">
                        {daysLeft}d left
                      </Badge>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">
                <CheckCircle2 className="w-5 h-5 mr-2 text-green-400" /> No items approaching retention deadline
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Audit Activity */}
        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-400" /> Recent Audit Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {recentAudit.length > 0 ? (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {recentAudit.map((entry: any, i: number) => (
                  <div key={i} className="flex items-start gap-2 p-2 rounded bg-background/50 border border-border/30">
                    <div className="mt-0.5">
                      {entry.action === "registered" && <ShieldCheck className="w-4 h-4 text-blue-400" />}
                      {entry.action === "verified" && (entry.details?.includes("TAMPERED") ? <XCircle className="w-4 h-4 text-red-400" /> : <CheckCircle2 className="w-4 h-4 text-green-400" />)}
                      {entry.action === "purged" && <FileWarning className="w-4 h-4 text-amber-400" />}
                      {!["registered", "verified", "purged"].includes(entry.action) && <Activity className="w-4 h-4 text-muted-foreground" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm">
                        <span className="font-medium">{entry.actorName}</span>
                        <span className="text-muted-foreground"> · {entry.action}</span>
                      </div>
                      {entry.details && <div className="text-xs text-muted-foreground truncate">{entry.details}</div>}
                    </div>
                    <div className="text-xs text-muted-foreground shrink-0">
                      {new Date(entry.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">
                No audit activity recorded yet
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
