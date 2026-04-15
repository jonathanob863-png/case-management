import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  BarChart3, TrendingUp, TrendingDown, Minus, DollarSign, Clock,
  Target, Globe2, Users, FileText, ChevronRight, Download,
  ArrowUpRight, ArrowDownRight, Activity, Layers, PieChart,
  Calendar, Hash, AlertTriangle, CheckCircle2, Timer, Sparkles, Zap, Search
} from "lucide-react";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// Dynamic region palette — auto-assigned to whatever regions exist in the data
const REGION_PALETTE = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#14b8a6", "#f97316"];
function getRegionColor(region: string, regions: string[]): string {
  const idx = regions.indexOf(region);
  return REGION_PALETTE[idx >= 0 ? idx % REGION_PALETTE.length : 0];
}

const PILLAR_COLORS: Record<string, string> = {
  intel: "#6366f1",
  protective_intel: "#ec4899",
  investigations: "#14b8a6",
};

export default function ScoreCardDashboard() {
  const [selectedRegion, setSelectedRegion] = useState<string>("ALL");
  const [activeTab, setActiveTab] = useState("overview");
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [aiNarrative, setAiNarrative] = useState<string | null>(null);
  const [aiAnomalies, setAiAnomalies] = useState<any>(null);
  const [aiActions, setAiActions] = useState<any>(null);
  const narrativeMut = trpc.scorecard.aiGenerateNarrative.useMutation();
  const anomalyMut = trpc.scorecard.aiFlagAnomalies.useMutation();
  const actionsMut = trpc.scorecard.aiSuggestActions.useMutation();

  const { data: weeklyData, isLoading: weeklyLoading } = trpc.scorecardMetrics.weeklyScorecard.useQuery({});
  const { data: qbrData, isLoading: qbrLoading } = trpc.scorecardMetrics.monthlyQbr.useQuery({});
  const { data: trendData } = trpc.scorecardMetrics.weeklyTrend.useQuery({ weeks: 12 });

  const isLoading = weeklyLoading || qbrLoading;

  // Compute aggregated cost per service across regions
  const costPerServiceTable = useMemo(() => {
    if (!weeklyData?.regions) return [];
    const map: Record<string, { product: string; type: string; regions: Record<string, { avgAhc: number; cost: number; count: number }>; totalCost: number; totalAhc: number }> = {};
    const dynamicRegions = Object.keys(weeklyData.regions);
    for (const region of dynamicRegions) {
      const rd = weeklyData.regions[region];
      if (!rd?.costPerService) continue;
      for (const svc of rd.costPerService) {
        if (!map[svc.product]) {
          map[svc.product] = { product: svc.product, type: svc.type, regions: {}, totalCost: 0, totalAhc: 0 };
        }
        map[svc.product].regions[region] = { avgAhc: svc.avgAhc, cost: svc.cost, count: 1 };
        map[svc.product].totalCost += svc.cost;
        map[svc.product].totalAhc += svc.avgAhc;
      }
    }
    return Object.values(map).sort((a, b) => b.totalCost - a.totalCost);
  }, [weeklyData]);

  // Trend chart data
  const trendByWeek = useMemo(() => {
    if (!trendData) return [];
    const weekMap: Record<string, { week: string; total: number; hours: number; avgDays: number }> = {};
    for (const row of trendData as any[]) {
      const wk = String(row.weekKey);
      if (!weekMap[wk]) weekMap[wk] = { week: wk, total: 0, hours: 0, avgDays: 0 };
      weekMap[wk].total += Number(row.totalCompleted) || 0;
      weekMap[wk].hours += Number(row.totalHours) || 0;
      weekMap[wk].avgDays = Number(row.avgDays) || 0;
    }
    return Object.values(weekMap).sort((a, b) => a.week.localeCompare(b.week));
  }, [trendData]);

  const maxTrend = Math.max(...trendByWeek.map(t => t.total), 1);

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-3 mb-6">
          <BarChart3 className="w-7 h-7 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">ScoreCard Dashboard</h1>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => (
            <div key={i} className="h-32 bg-card rounded-lg animate-pulse" />
          ))}
        </div>
        <div className="h-96 bg-card rounded-lg animate-pulse" />
      </div>
    );
  }

  const global = weeklyData?.global;
  const regions = weeklyData?.regions || {};
  const REGIONS = Object.keys(regions);
  const REGION_COLORS: Record<string, string> = {};
  REGIONS.forEach((r, i) => { REGION_COLORS[r] = getRegionColor(r, REGIONS); });

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6 max-w-[1600px]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-500/20 rounded-lg">
            <BarChart3 className="w-6 h-6 sm:w-7 sm:h-7 text-primary" />
          </div>
          <div>
            <h1 className="text-lg sm:text-2xl font-bold text-foreground">ScoreCard Dashboard</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Week {weeklyData?.weekNumber} · {weeklyData?.year} — Metrics & Cost
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <Select value={selectedRegion} onValueChange={setSelectedRegion}>
            <SelectTrigger className="w-[140px] bg-card border-border text-foreground">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Regions</SelectItem>
              {REGIONS.map(r => (
                <SelectItem key={r} value={r}>{r}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" className="border-border text-foreground hover:bg-muted">
            <Download className="w-4 h-4 mr-1" /> Export
          </Button>
          <Button
            size="sm"
            className="bg-purple-600 hover:bg-purple-700 text-white"
            disabled={narrativeMut.isPending || anomalyMut.isPending || actionsMut.isPending}
            onClick={async () => {
              const weekKey = `${weeklyData?.year}-W${String(weeklyData?.weekNumber).padStart(2, '0')}`;
              const region = selectedRegion === 'ALL' ? undefined : selectedRegion;
              setAiPanelOpen(true);
              setAiNarrative(null); setAiAnomalies(null); setAiActions(null);
              toast.info('Running AI analysis...');
              try {
                const [narr, anom, acts] = await Promise.all([
                  narrativeMut.mutateAsync({ weekKey, region: region ?? '' }),
                  anomalyMut.mutateAsync({ weekKey }),
                  actionsMut.mutateAsync({ weekKey, region }),
                ]);
                setAiNarrative(narr.narrative as string);
                setAiAnomalies(anom);
                setAiActions(acts);
                toast.success('AI analysis complete');
              } catch { toast.error('AI analysis failed'); }
            }}
          >
            {(narrativeMut.isPending || anomalyMut.isPending || actionsMut.isPending)
              ? <><Sparkles className="w-4 h-4 mr-1 animate-pulse" /> Analysing...</>
              : <><Sparkles className="w-4 h-4 mr-1" /> AI Insights</>}
          </Button>
        </div>
      </div>

      {/* KPI Tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiTile
          title="Products Completed"
          value={global?.totalProducts || 0}
          change={global?.change || 0}
          icon={<CheckCircle2 className="w-5 h-5" />}
          color="blue"
          subtitle={`4-wk avg: ${global?.fourWeekAvg || 0}`}
        />
        <KpiTile
          title="High Priority"
          value={global?.highPriorityCompleted || 0}
          icon={<AlertTriangle className="w-5 h-5" />}
          color="amber"
          subtitle="Completed this week"
        />
        <KpiTile
          title="Monitoring Active"
          value={global?.totalMonitoring || 0}
          icon={<Activity className="w-5 h-5" />}
          color="emerald"
          subtitle="Ongoing services"
        />
        <KpiTile
          title="Customer Satisfaction"
          value={`${global?.customerSatisfaction || 100}%`}
          icon={<Target className="w-5 h-5" />}
          color="purple"
          subtitle="Target: 100%"
        />
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="bg-card border border-border">
          <TabsTrigger value="overview" className="data-[state=active]:bg-blue-600 data-[state=active]:text-foreground">
            <Globe2 className="w-4 h-4 mr-1" /> Overview
          </TabsTrigger>
          <TabsTrigger value="cost" className="data-[state=active]:bg-blue-600 data-[state=active]:text-foreground">
            <DollarSign className="w-4 h-4 mr-1" /> Cost Analysis
          </TabsTrigger>
          <TabsTrigger value="pillars" className="data-[state=active]:bg-blue-600 data-[state=active]:text-foreground">
            <Layers className="w-4 h-4 mr-1" /> Pillars
          </TabsTrigger>
          <TabsTrigger value="trends" className="data-[state=active]:bg-blue-600 data-[state=active]:text-foreground">
            <TrendingUp className="w-4 h-4 mr-1" /> Trends
          </TabsTrigger>
          <TabsTrigger value="qbr" className="data-[state=active]:bg-blue-600 data-[state=active]:text-foreground">
            <FileText className="w-4 h-4 mr-1" /> QBR
          </TabsTrigger>
        </TabsList>

        {/* ─── OVERVIEW TAB ─────────────────────────────────────────────────── */}
        <TabsContent value="overview" className="space-y-6 mt-4">
          {/* Regional breakdown cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {REGIONS.map(region => {
              const rd = regions[region] as any;
              if (!rd) return (
                <Card key={region} className="bg-card border-border">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: REGION_COLORS[region] }} />
                      {region}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground text-sm">No data</p>
                  </CardContent>
                </Card>
              );
              return (
                <Card key={region} className="bg-card border-border hover:border-border transition-colors">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: REGION_COLORS[region] }} />
                        {region}
                      </span>
                      <ChangeIndicator value={rd.change} />
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="text-3xl font-bold text-foreground">{rd.totalProducts}</div>
                    <div className="text-xs text-muted-foreground">products completed</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                      <div className="text-center p-1.5 rounded bg-indigo-500/10">
                        <div className="text-indigo-400 font-semibold">{rd.byIntel}</div>
                        <div className="text-muted-foreground">Intel</div>
                      </div>
                      <div className="text-center p-1.5 rounded bg-pink-500/10">
                        <div className="text-pink-400 font-semibold">{rd.byProtectiveIntel}</div>
                        <div className="text-muted-foreground">PI</div>
                      </div>
                      <div className="text-center p-1.5 rounded bg-teal-500/10">
                        <div className="text-teal-400 font-semibold">{rd.byInvestigations}</div>
                        <div className="text-muted-foreground">Inv</div>
                      </div>
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground pt-1 border-t border-border">
                      <span className="flex items-center gap-1"><Timer className="w-3 h-3" /> {rd.avgCompletionDays}d avg</span>
                      <span className="flex items-center gap-1"><Activity className="w-3 h-3" /> {rd.totalMonitoring} mon</span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Weekly comparison bar */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground text-base flex items-center gap-2">
                <Hash className="w-4 h-4 text-primary" />
                Products Completed by Region — Week {weeklyData?.weekNumber}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {REGIONS.map(region => {
                  const rd = regions[region] as any;
                  const val = rd?.totalProducts || 0;
                  const maxVal = Math.max(...REGIONS.map(r => (regions[r] as any)?.totalProducts || 0), 1);
                  return (
                    <div key={region} className="flex items-center gap-3">
                      <div className="w-16 text-sm font-medium text-foreground">{region}</div>
                      <div className="flex-1 h-8 bg-card rounded overflow-hidden relative">
                        <div
                          className="h-full rounded transition-all duration-700"
                          style={{
                            width: `${(val / maxVal) * 100}%`,
                            backgroundColor: REGION_COLORS[region],
                            minWidth: val > 0 ? "20px" : "0",
                          }}
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-foreground">
                          {val}
                        </span>
                      </div>
                      <ChangeIndicator value={rd?.change || 0} />
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── COST ANALYSIS TAB ────────────────────────────────────────────── */}
        <TabsContent value="cost" className="space-y-6 mt-4">
          {/* Cost summary tiles */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {REGIONS.map(region => {
              const rd = regions[region] as any;
              return (
                <Card key={region} className="bg-card border-border">
                  <CardContent className="pt-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-muted-foreground">{region} Total Cost</span>
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: REGION_COLORS[region] }} />
                    </div>
                    <div className="text-2xl font-bold text-foreground">
                      ${(rd?.totalCost || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Cost per service table */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground text-base flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-emerald-400" />
                Cost of Service per Product — Week {weeklyData?.weekNumber}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="text-left py-2 px-3 font-medium">Product</th>
                      <th className="text-left py-2 px-3 font-medium">Type</th>
                      {REGIONS.map(r => (
                        <th key={r} className="text-right py-2 px-3 font-medium">
                          <span className="flex items-center justify-end gap-1">
                            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: REGION_COLORS[r] }} />
                            {r}
                          </span>
                        </th>
                      ))}
                      <th className="text-right py-2 px-3 font-medium text-primary">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {costPerServiceTable.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-8 text-muted-foreground">
                          No cost data available for this week. Complete cases to populate metrics.
                        </td>
                      </tr>
                    ) : (
                      costPerServiceTable.map((svc, i) => (
                        <tr key={i} className="border-b border-border hover:bg-card/50">
                          <td className="py-2 px-3 text-foreground font-medium">{svc.product}</td>
                          <td className="py-2 px-3">
                            <Badge variant="outline" className="text-xs border-border text-foreground">
                              {svc.type}
                            </Badge>
                          </td>
                          {REGIONS.map(r => (
                            <td key={r} className="py-2 px-3 text-right text-foreground">
                              {svc.regions[r]
                                ? `$${svc.regions[r].cost.toFixed(2)}`
                                : <span className="text-muted-foreground">—</span>
                              }
                            </td>
                          ))}
                          <td className="py-2 px-3 text-right font-semibold text-primary">
                            ${svc.totalCost.toFixed(2)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {costPerServiceTable.length > 0 && (
                    <tfoot>
                      <tr className="border-t-2 border-border">
                        <td colSpan={2} className="py-2 px-3 font-semibold text-foreground">Total</td>
                        {REGIONS.map(r => {
                          const total = costPerServiceTable.reduce((a, s) => a + (s.regions[r]?.cost || 0), 0);
                          return (
                            <td key={r} className="py-2 px-3 text-right font-semibold text-foreground">
                              ${total.toFixed(2)}
                            </td>
                          );
                        })}
                        <td className="py-2 px-3 text-right font-bold text-primary">
                          ${costPerServiceTable.reduce((a, s) => a + s.totalCost, 0).toFixed(2)}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Cost logic reference */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-muted-foreground" />
                Cost Calculation Logic
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {weeklyData?.costLogic && Object.entries(weeklyData.costLogic).map(([key, desc]) => (
                  <div key={key} className="flex gap-2 p-2 rounded bg-card">
                    <Badge variant="outline" className="text-xs border-border text-primary shrink-0">{key}</Badge>
                    <span className="text-muted-foreground">{desc}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── PILLARS TAB ──────────────────────────────────────────────────── */}
        <TabsContent value="pillars" className="space-y-6 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Intel */}
            <PillarCard
              title="Intelligence"
              color={PILLAR_COLORS.intel}
              icon={<Globe2 className="w-5 h-5" />}
              total={global?.byIntel || 0}
              regions={REGIONS.map(r => ({
                region: r,
                count: (regions[r] as any)?.byIntel || 0,
                color: REGION_COLORS[r],
              }))}
            />
            {/* Protective Intel */}
            <PillarCard
              title="Protective Intelligence"
              color={PILLAR_COLORS.protective_intel}
              icon={<Users className="w-5 h-5" />}
              total={global?.byProtectiveIntel || 0}
              regions={REGIONS.map(r => ({
                region: r,
                count: (regions[r] as any)?.byProtectiveIntel || 0,
                color: REGION_COLORS[r],
              }))}
            />
            {/* Investigations */}
            <PillarCard
              title="Investigations"
              color={PILLAR_COLORS.investigations}
              icon={<FileText className="w-5 h-5" />}
              total={global?.byInvestigations || 0}
              regions={REGIONS.map(r => ({
                region: r,
                count: (regions[r] as any)?.byInvestigations || 0,
                color: REGION_COLORS[r],
              }))}
            />
          </div>

          {/* Monitoring breakdown */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground text-base flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-400" />
                Monitoring Services by Region
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {REGIONS.map(region => {
                  const rd = regions[region] as any;
                  return (
                    <div key={region} className="text-center p-4 rounded-lg bg-card">
                      <div className="text-2xl font-bold text-foreground mb-1">{rd?.totalMonitoring || 0}</div>
                      <div className="text-xs text-muted-foreground mb-3">{region} Monitoring</div>
                      <div className="space-y-1 text-xs">
                        <div className="flex justify-between text-muted-foreground">
                          <span>Intel</span>
                          <span className="text-indigo-400">{rd?.monitoringByIntel || 0}</span>
                        </div>
                        <div className="flex justify-between text-muted-foreground">
                          <span>PI</span>
                          <span className="text-pink-400">{rd?.monitoringByProtectiveIntel || 0}</span>
                        </div>
                        <div className="flex justify-between text-muted-foreground">
                          <span>Inv</span>
                          <span className="text-teal-400">{rd?.monitoringByInvestigations || 0}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── TRENDS TAB ───────────────────────────────────────────────────── */}
        <TabsContent value="trends" className="space-y-6 mt-4">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground text-base flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" />
                Weekly Completion Trend (12 weeks)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {trendByWeek.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <TrendingUp className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p>No trend data available yet. Complete cases to see weekly trends.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {/* Mini bar chart */}
                  <div className="flex items-end gap-1 h-40">
                    {trendByWeek.map((wk, i) => (
                      <div key={i} className="flex-1 flex flex-col items-center gap-1">
                        <span className="text-[10px] text-muted-foreground">{wk.total}</span>
                        <div
                          className="w-full rounded-t transition-all duration-500"
                          style={{
                            height: `${(wk.total / maxTrend) * 120}px`,
                            backgroundColor: "#3b82f6",
                            minHeight: wk.total > 0 ? "4px" : "0",
                          }}
                        />
                        <span className="text-[9px] text-muted-foreground -rotate-45 origin-top-left whitespace-nowrap">
                          W{wk.week.slice(-2)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground pt-2 border-t border-border">
                    <span>12 weeks ago</span>
                    <span>Current week</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Hours trend */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground text-base flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400" />
                Total Hours by Week
              </CardTitle>
            </CardHeader>
            <CardContent>
              {trendByWeek.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No data</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-border text-muted-foreground">
                        <th className="text-left py-2 px-2">Week</th>
                        <th className="text-right py-2 px-2">Products</th>
                        <th className="text-right py-2 px-2">Hours</th>
                        <th className="text-right py-2 px-2">Avg Days</th>
                        <th className="text-left py-2 px-2 w-40">Volume</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trendByWeek.map((wk, i) => (
                        <tr key={i} className="border-b border-border">
                          <td className="py-1.5 px-2 text-foreground font-mono">W{wk.week.slice(-2)}</td>
                          <td className="py-1.5 px-2 text-right text-foreground font-semibold">{wk.total}</td>
                          <td className="py-1.5 px-2 text-right text-amber-400">{wk.hours.toFixed(1)}h</td>
                          <td className="py-1.5 px-2 text-right text-muted-foreground">{wk.avgDays.toFixed(1)}d</td>
                          <td className="py-1.5 px-2">
                            <div className="h-3 bg-card rounded overflow-hidden">
                              <div
                                className="h-full bg-blue-500 rounded"
                                style={{ width: `${(wk.total / maxTrend) * 100}%` }}
                              />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── QBR TAB ──────────────────────────────────────────────────────── */}
        <TabsContent value="qbr" className="space-y-6 mt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Calendar className="w-5 h-5 text-purple-400" />
              Quarterly Business Review — {qbrData ? `${getMonthName(qbrData.month)} ${qbrData.year}` : ""}
            </h2>
            <Button variant="outline" size="sm" className="border-border text-foreground">
              <Download className="w-4 h-4 mr-1" /> Export QBR
            </Button>
          </div>

          {/* QBR summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="bg-card border-border">
              <CardContent className="pt-4 text-center">
                <div className="text-3xl font-bold text-foreground">{qbrData?.totalCasesCompleted || 0}</div>
                <div className="text-xs text-muted-foreground mt-1">Cases Completed</div>
              </CardContent>
            </Card>
            <Card className="bg-card border-border">
              <CardContent className="pt-4 text-center">
                <div className="text-3xl font-bold text-amber-400">{(qbrData?.totalHours || 0).toFixed(1)}h</div>
                <div className="text-xs text-muted-foreground mt-1">Total Hours</div>
              </CardContent>
            </Card>
            <Card className="bg-card border-border">
              <CardContent className="pt-4 text-center">
                <div className="text-3xl font-bold text-emerald-400">
                  ${(qbrData?.totalCost || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </div>
                <div className="text-xs text-muted-foreground mt-1">Total Cost</div>
              </CardContent>
            </Card>
          </div>

          {/* QBR product breakdown */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground text-base">Product Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="text-left py-2 px-3 font-medium">Product</th>
                      <th className="text-right py-2 px-3 font-medium">Count</th>
                      <th className="text-right py-2 px-3 font-medium">Avg AHC</th>
                      <th className="text-right py-2 px-3 font-medium">Total Hours</th>
                      <th className="text-right py-2 px-3 font-medium">Avg Cost</th>
                      <th className="text-right py-2 px-3 font-medium">Total Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(qbrData?.productBreakdown || []).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-8 text-muted-foreground">
                          No QBR data for this month
                        </td>
                      </tr>
                    ) : (
                      (qbrData?.productBreakdown || []).map((pb: any, i: number) => (
                        <tr key={i} className="border-b border-border hover:bg-card/50">
                          <td className="py-2 px-3 text-foreground font-medium">{pb.product}</td>
                          <td className="py-2 px-3 text-right text-foreground">{pb.count}</td>
                          <td className="py-2 px-3 text-right text-foreground">{pb.avgAhc}h</td>
                          <td className="py-2 px-3 text-right text-amber-400">{pb.totalAhc.toFixed(1)}h</td>
                          <td className="py-2 px-3 text-right text-foreground">${pb.avgCost.toFixed(2)}</td>
                          <td className="py-2 px-3 text-right font-semibold text-emerald-400">${pb.totalCost.toFixed(2)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* QBR regional summary */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-foreground text-base">Regional Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {(qbrData?.regions || []).map((r: any) => (
                  <div key={r.region} className="p-4 rounded-lg bg-card text-center">
                    <div className="flex items-center justify-center gap-2 mb-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: getRegionColor(r.region, (qbrData?.regions || []).map((x: any) => x.region)) }} />
                      <span className="text-sm font-medium text-foreground">{r.region}</span>
                    </div>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between text-muted-foreground">
                        <span>Cases</span>
                        <span className="text-foreground font-semibold">{r.totalCases}</span>
                      </div>
                      <div className="flex justify-between text-muted-foreground">
                        <span>Hours</span>
                        <span className="text-amber-400">{r.totalHours}h</span>
                      </div>
                      <div className="flex justify-between text-muted-foreground">
                        <span>Cost</span>
                        <span className="text-emerald-400">${r.totalCost.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* AI Insights Dialog */}
      <Dialog open={aiPanelOpen} onOpenChange={setAiPanelOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto bg-card border-border">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-foreground">
              <Sparkles className="w-5 h-5 text-purple-400" />
              AI Scorecard Insights
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            {/* Narrative */}
            <div>
              <h3 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-400" /> Performance Narrative
              </h3>
              {narrativeMut.isPending ? (
                <div className="animate-pulse bg-muted rounded h-24" />
              ) : aiNarrative ? (
                <div className="text-sm text-muted-foreground bg-muted/30 rounded-lg p-4 prose prose-invert prose-sm max-w-none">
                  <Streamdown>{aiNarrative}</Streamdown>
                </div>
              ) : null}
            </div>

            {/* Anomalies */}
            <div>
              <h3 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-2">
                <Search className="w-4 h-4 text-amber-400" /> Anomaly Detection
              </h3>
              {anomalyMut.isPending ? (
                <div className="animate-pulse bg-muted rounded h-20" />
              ) : aiAnomalies ? (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">{aiAnomalies.summary} ({aiAnomalies.weeksAnalysed} weeks analysed)</p>
                  {aiAnomalies.anomalies?.length > 0 ? aiAnomalies.anomalies.map((a: any, i: number) => (
                    <div key={i} className="flex items-start gap-2 bg-muted/30 rounded p-2">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                        a.severity === 'high' ? 'bg-red-900/40 text-red-300' :
                        a.severity === 'medium' ? 'bg-amber-900/40 text-amber-300' :
                        'bg-blue-900/40 text-blue-300'
                      }`}>{a.severity}</span>
                      <div className="flex-1">
                        <p className="text-xs text-foreground font-medium">{a.region} — {a.metric}</p>
                        <p className="text-[10px] text-muted-foreground">{a.description}</p>
                        <p className="text-[10px] text-muted-foreground">Was {a.previousValue} → Now {a.currentValue} ({a.type})</p>
                      </div>
                    </div>
                  )) : <p className="text-xs text-green-400">No anomalies detected.</p>}
                </div>
              ) : null}
            </div>

            {/* Suggested Actions */}
            <div>
              <h3 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-2">
                <Zap className="w-4 h-4 text-green-400" /> Suggested Actions
              </h3>
              {actionsMut.isPending ? (
                <div className="animate-pulse bg-muted rounded h-20" />
              ) : aiActions ? (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground italic">{aiActions.overallRecommendation}</p>
                  {aiActions.actions?.map((a: any, i: number) => (
                    <div key={i} className="flex items-start gap-2 bg-muted/30 rounded p-2">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                        a.priority === 'high' ? 'bg-red-900/40 text-red-300' :
                        a.priority === 'medium' ? 'bg-amber-900/40 text-amber-300' :
                        'bg-green-900/40 text-green-300'
                      }`}>{a.priority}</span>
                      <div className="flex-1">
                        <p className="text-xs text-foreground font-medium">{a.region} — {a.metric}</p>
                        <p className="text-[10px] text-muted-foreground">{a.action}</p>
                        <p className="text-[10px] text-primary">Impact: {a.expectedImpact}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function KpiTile({ title, value, change, icon, color, subtitle }: {
  title: string; value: number | string; change?: number; icon: React.ReactNode;
  color: string; subtitle?: string;
}) {
  const colorMap: Record<string, string> = {
    blue: "from-blue-500/20 to-blue-600/5 text-primary",
    amber: "from-amber-500/20 to-amber-600/5 text-amber-400",
    emerald: "from-emerald-500/20 to-emerald-600/5 text-emerald-400",
    purple: "from-purple-500/20 to-purple-600/5 text-purple-400",
  };
  return (
    <Card className="bg-card border-border overflow-hidden">
      <CardContent className="pt-4 relative">
        <div className={`absolute top-0 right-0 w-20 h-20 bg-gradient-to-bl ${colorMap[color]} rounded-bl-full opacity-30`} />
        <div className="flex items-center justify-between mb-2">
          <span className={`${colorMap[color].split(" ").pop()}`}>{icon}</span>
          {change !== undefined && <ChangeIndicator value={change} />}
        </div>
        <div className="text-2xl font-bold text-foreground">{value}</div>
        <div className="text-xs text-muted-foreground mt-1">{title}</div>
        {subtitle && <div className="text-[10px] text-muted-foreground mt-0.5">{subtitle}</div>}
      </CardContent>
    </Card>
  );
}

function ChangeIndicator({ value }: { value: number }) {
  if (value > 0) return (
    <span className="flex items-center gap-0.5 text-xs text-emerald-400">
      <ArrowUpRight className="w-3 h-3" /> +{value}%
    </span>
  );
  if (value < 0) return (
    <span className="flex items-center gap-0.5 text-xs text-red-400">
      <ArrowDownRight className="w-3 h-3" /> {value}%
    </span>
  );
  return (
    <span className="flex items-center gap-0.5 text-xs text-muted-foreground">
      <Minus className="w-3 h-3" /> 0%
    </span>
  );
}

function PillarCard({ title, color, icon, total, regions }: {
  title: string; color: string; icon: React.ReactNode;
  total: number; regions: { region: string; count: number; color: string }[];
}) {
  const maxCount = Math.max(...regions.map(r => r.count), 1);
  return (
    <Card className="bg-card border-border">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium text-foreground flex items-center gap-2">
          <div className="p-1.5 rounded" style={{ backgroundColor: color + "20" }}>
            <span style={{ color }}>{icon}</span>
          </div>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-center">
          <div className="text-4xl font-bold text-foreground">{total}</div>
          <div className="text-xs text-muted-foreground">products this week</div>
        </div>
        <div className="space-y-2">
          {regions.map(r => (
            <div key={r.region} className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground w-12">{r.region}</span>
              <div className="flex-1 h-4 bg-card rounded overflow-hidden">
                <div
                  className="h-full rounded"
                  style={{
                    width: `${(r.count / maxCount) * 100}%`,
                    backgroundColor: r.color,
                    minWidth: r.count > 0 ? "8px" : "0",
                  }}
                />
              </div>
              <span className="text-xs text-foreground font-semibold w-6 text-right">{r.count}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function getMonthName(month: number): string {
  return ["", "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"][month] || "";
}
