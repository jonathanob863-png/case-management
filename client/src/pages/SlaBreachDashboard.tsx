/**
 * SLA Breach Dashboard — Real-time breach monitoring with severity breakdown,
 * trend chart, and per-severity detail cards with average response times.
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertTriangle, Clock, CheckCircle, Shield, TrendingUp,
  TrendingDown, Minus, RefreshCw, ArrowRight, Timer
} from "lucide-react";
import { Link } from "wouter";
import { STALE_REALTIME } from "../lib/queryConfig";


const SEVERITY_COLORS: Record<string, { bg: string; text: string; border: string; accent: string }> = {
  critical: { bg: "bg-red-500/10", text: "text-red-400", border: "border-red-500/30", accent: "#ef4444" },
  high:     { bg: "bg-orange-500/10", text: "text-orange-400", border: "border-orange-500/30", accent: "#f97316" },
  medium:   { bg: "bg-yellow-500/10", text: "text-yellow-400", border: "border-yellow-500/30", accent: "#eab308" },
  low:      { bg: "bg-blue-500/10", text: "text-blue-400", border: "border-blue-500/30", accent: "#3b82f6" },
};

function formatMinutes(min: number): string {
  if (min < 60) return `${min}m`;
  if (min < 1440) return `${Math.floor(min / 60)}h ${min % 60}m`;
  return `${Math.floor(min / 1440)}d ${Math.floor((min % 1440) / 60)}h`;
}

export default function SlaBreachDashboard() {
  const dashboardQuery = trpc.aiTimeline.getSlaBreachDashboard.useQuery(undefined, { staleTime: STALE_REALTIME, refetchInterval: 30000, // Auto-refresh every 30s });
  const roleQuery = trpc.aiTimeline.checkUserRole.useQuery(undefined, { staleTime: STALE_REALTIME });
  const userRole = roleQuery.data?.role ?? "user";
  const canEditSla = roleQuery.data?.canEditSlaConfig ?? false;

  const data = dashboardQuery.data;

  if (dashboardQuery.isLoading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
    </div>
  );

  if (!data) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        <AlertTriangle className="w-12 h-12 mx-auto mb-4 opacity-40" />
        <p>Unable to load SLA breach data.</p>
        <Button variant="outline" className="mt-4" onClick={() => dashboardQuery.refetch()}>
          <RefreshCw className="w-4 h-4 mr-2" /> Retry
        </Button>
      </div>
    );
  }

  const maxTrendBreaches = Math.max(...data.trend.map(t => t.breaches), 1);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">SLA Breach Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time monitoring of alert SLA compliance across all severity levels
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className={`text-xs ${canEditSla ? "text-emerald-400 border-emerald-400/30" : "text-muted-foreground border-muted-foreground/30"}`}>
            <Shield className="w-3 h-3 mr-1" /> {canEditSla ? "Admin" : "Read Only"}
          </Badge>
          <Badge variant="outline" className="text-xs">
            <Timer className="w-3 h-3 mr-1" /> Auto-refresh 30s
          </Badge>
          <Button variant="outline" size="sm" onClick={() => dashboardQuery.refetch()} disabled={dashboardQuery.isFetching}>
            <RefreshCw className={`w-4 h-4 mr-1 ${dashboardQuery.isFetching ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Link href="/subject-graph">
            <Button variant="outline" size="sm">
              <ArrowRight className="w-4 h-4 mr-1" /> Subject Graph
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-muted"><Shield className="w-5 h-5 text-muted-foreground" /></div>
              <div>
                <p className="text-2xl font-bold">{data.totalAlerts}</p>
                <p className="text-xs text-muted-foreground">Total Alerts</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-yellow-500/10"><Clock className="w-5 h-5 text-yellow-400" /></div>
              <div>
                <p className="text-2xl font-bold">{data.totalActive}</p>
                <p className="text-xs text-muted-foreground">Active (Unack)</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-500/30">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-red-500/10"><AlertTriangle className="w-5 h-5 text-red-400" /></div>
              <div>
                <p className="text-2xl font-bold text-red-400">{data.totalBreached}</p>
                <p className="text-xs text-muted-foreground">SLA Breached</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10"><CheckCircle className="w-5 h-5 text-green-400" /></div>
              <div>
                <p className="text-2xl font-bold">{data.totalAcknowledged}</p>
                <p className="text-xs text-muted-foreground">Acknowledged</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Severity Breakdown + Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Severity Cards */}
        <div className="lg:col-span-2 grid grid-cols-2 gap-4">
          {(["critical", "high", "medium", "low"] as const).map(level => {
            const s = data.bySeverity[level];
            const colors = SEVERITY_COLORS[level];
            const slaWindow = data.slaWindows[level];
            const breachRate = s.total > 0 ? Math.round((s.breached / s.total) * 100) : 0;
            return (
              <Card key={level} className={`${colors.border}`}>
                <CardHeader className="pb-2 pt-4 px-4">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-medium capitalize flex items-center gap-2">
                      <div className={`w-2.5 h-2.5 rounded-full`} style={{ backgroundColor: colors.accent }} />
                      {level}
                    </CardTitle>
                    {slaWindow && (
                      <Badge variant="outline" className="text-[10px]">
                        SLA: {formatMinutes(slaWindow)}
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="px-4 pb-4">
                  <div className="space-y-2">
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-bold">{s.total}</span>
                      <span className="text-xs text-muted-foreground">total</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className={`rounded-md py-1.5 ${colors.bg}`}>
                        <p className={`text-lg font-bold ${colors.text}`}>{s.breached}</p>
                        <p className="text-[10px] text-muted-foreground">Breached</p>
                      </div>
                      <div className="rounded-md py-1.5 bg-muted/50">
                        <p className="text-lg font-bold">{s.total - s.breached - s.acknowledged}</p>
                        <p className="text-[10px] text-muted-foreground">Active</p>
                      </div>
                      <div className="rounded-md py-1.5 bg-green-500/10">
                        <p className="text-lg font-bold text-green-400">{s.acknowledged}</p>
                        <p className="text-[10px] text-muted-foreground">Resolved</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
                      <span>Breach rate: <span className={breachRate > 50 ? "text-red-400 font-medium" : breachRate > 20 ? "text-yellow-400 font-medium" : "text-green-400 font-medium"}>{breachRate}%</span></span>
                      <span>Avg response: {s.avgResponseMin > 0 ? formatMinutes(s.avgResponseMin) : "N/A"}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* 7-Day Trend */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingUp className="w-4 h-4" /> 7-Day Breach Trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {data.trend.map((t, i) => {
                const pct = maxTrendBreaches > 0 ? (t.breaches / maxTrendBreaches) * 100 : 0;
                const prevBreaches = i > 0 ? data.trend[i - 1].breaches : t.breaches;
                const trendDir = t.breaches > prevBreaches ? "up" : t.breaches < prevBreaches ? "down" : "flat";
                return (
                  <div key={t.date} className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground w-16 shrink-0">
                      {new Date(t.date + "T00:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric" })}
                    </span>
                    <div className="flex-1 h-5 bg-muted/30 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.max(pct, t.breaches > 0 ? 8 : 0)}%`,
                          backgroundColor: t.breaches > 3 ? "#ef4444" : t.breaches > 1 ? "#f97316" : t.breaches > 0 ? "#eab308" : "transparent",
                        }}
                      />
                    </div>
                    <span className="text-xs font-medium w-6 text-right">{t.breaches}</span>
                    {trendDir === "up" && <TrendingUp className="w-3 h-3 text-red-400" />}
                    {trendDir === "down" && <TrendingDown className="w-3 h-3 text-green-400" />}
                    {trendDir === "flat" && <Minus className="w-3 h-3 text-muted-foreground" />}
                  </div>
                );
              })}
            </div>
            {/* SLA Windows Summary */}
            <div className="mt-4 pt-3 border-t border-border/50">
              <p className="text-xs font-medium text-muted-foreground mb-2">SLA Windows</p>
              <div className="grid grid-cols-2 gap-1">
                {Object.entries(data.slaWindows).map(([level, mins]) => (
                  <div key={level} className="flex items-center gap-1.5 text-xs">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: SEVERITY_COLORS[level]?.accent || "#888" }} />
                    <span className="capitalize">{level}:</span>
                    <span className="text-muted-foreground">{formatMinutes(mins as number)}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
