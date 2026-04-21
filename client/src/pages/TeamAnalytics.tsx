import { useAuth } from "@/_core/hooks/useAuth";
import { useRegions } from "@/hooks/useRegions";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Loader2, Users, TrendingDown, TrendingUp, BarChart3, PieChart, AlertTriangle, UserCheck, UserX, Briefcase, MapPin, DollarSign, Plane, Star } from "lucide-react";
import { useEffect, useRef, useState, useMemo } from "react";
import Chart from "chart.js/auto";
import { STALE_STANDARD } from "../lib/queryConfig";

export default function TeamAnalytics() {
  const { regions: REGIONS } = useRegions();
  const { user } = useAuth();
  const [deptFilter, setDeptFilter] = useState<string>("all");
  const [regionFilter, setRegionFilter] = useState<string>("all");

  const stats = trpc.teamAnalytics.dashboardStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const byDept = trpc.teamAnalytics.byDepartment.useQuery(undefined, { staleTime: STALE_STANDARD });
  const byRegion = trpc.teamAnalytics.byRegion.useQuery(undefined, { staleTime: STALE_STANDARD });
  const attrition = trpc.teamAnalytics.attritionReasons.useQuery(undefined, { staleTime: STALE_STANDARD });
  const byContract = trpc.teamAnalytics.byContractType.useQuery(undefined, { staleTime: STALE_STANDARD });
  const bySalary = trpc.teamAnalytics.bySalaryBand.useQuery(undefined, { staleTime: STALE_STANDARD });
  const byTravel = trpc.teamAnalytics.byTravelFrequency.useQuery(undefined, { staleTime: STALE_STANDARD });
  const byRisk = trpc.teamAnalytics.byRiskLevel.useQuery(undefined, { staleTime: STALE_STANDARD });
  const members = trpc.teamAnalytics.list.useQuery({ department: deptFilter === "all" ? undefined : deptFilter, region: regionFilter === "all" ? undefined : regionFilter, status: "all" });

  if (user?.role !== "admin") {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <AlertTriangle className="w-12 h-12 text-yellow-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">Admin Access Required</h2>
          <p className="text-muted-foreground">This dashboard is restricted to administrators.</p>
        </div>
      </div>
    );
  }

  const s = stats.data;
  const isLoading = stats.isLoading;

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Users className="w-6 h-6 text-primary" /> Team Analytics & Retention
          </h1>
          <p className="text-muted-foreground mt-1">Workforce analytics, attrition tracking, and retention insights</p>
        </div>
        <div className="flex gap-2">
          <Select value={deptFilter} onValueChange={setDeptFilter}>
            <SelectTrigger className="w-[160px]"><SelectValue placeholder="Department" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              <SelectItem value="Intelligence">Intelligence</SelectItem>
              <SelectItem value="Investigations">Investigations</SelectItem>
              <SelectItem value="Compliance">Compliance</SelectItem>
              <SelectItem value="Operations">Operations</SelectItem>
              <SelectItem value="Technology">Technology</SelectItem>
            </SelectContent>
          </Select>
          <Select value={regionFilter} onValueChange={setRegionFilter}>
            <SelectTrigger className="w-[140px]"><SelectValue placeholder="Region" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Regions</SelectItem>
              {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* KPI Cards */}
      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin" /></div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard icon={<Users className="w-5 h-5" />} label="Total Headcount" value={s?.totalEmployees ?? 0} color="text-primary" />
            <KpiCard icon={<UserCheck className="w-5 h-5" />} label="Active" value={s?.activeEmployees ?? 0} color="text-green-400" />
            <KpiCard icon={<UserX className="w-5 h-5" />} label="Exited" value={s?.exitedEmployees ?? 0} color="text-red-400" />
            <KpiCard icon={<TrendingDown className="w-5 h-5" />} label="Attrition Rate" value={`${s?.retentionRate ? (100 - s.retentionRate).toFixed(1) : 0}%`} color="text-orange-400" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard icon={<Star className="w-5 h-5" />} label="Avg Satisfaction" value={`${(s?.avgSatisfaction ?? 0).toFixed(1)}/5`} color="text-yellow-400" />
            <KpiCard icon={<BarChart3 className="w-5 h-5" />} label="Avg Performance" value={`${(s?.avgPerformance ?? 0).toFixed(1)}/5`} color="text-purple-400" />
            <KpiCard icon={<AlertTriangle className="w-5 h-5" />} label="High Risk" value={s?.highRiskCount ?? 0} color="text-red-500" />
            <KpiCard icon={<Briefcase className="w-5 h-5" />} label="Avg Tenure (yrs)" value={(s?.avgTenure ?? 0).toFixed(1)} color="text-cyan-400" />
          </div>
        </>
      )}

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-5 gap-1">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="attrition">Attrition</TabsTrigger>
          <TabsTrigger value="demographics">Demographics</TabsTrigger>
          <TabsTrigger value="risk">Risk Analysis</TabsTrigger>
          <TabsTrigger value="roster">Team Roster</TabsTrigger>
        </TabsList>

        {/* OVERVIEW TAB */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><BarChart3 className="w-4 h-4" /> Headcount by Department</CardTitle></CardHeader>
              <CardContent><div style={{ height: "300px" }}><ChartCanvas id="dept-chart" data={byDept.data} type="department" /></div></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><MapPin className="w-4 h-4" /> Headcount by Region</CardTitle></CardHeader>
              <CardContent><div style={{ height: "300px" }}><ChartCanvas id="region-chart" data={byRegion.data} type="region" /></div></CardContent>
            </Card>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><Briefcase className="w-4 h-4" /> Contract Type Distribution</CardTitle></CardHeader>
              <CardContent><div style={{ height: "300px" }}><ContractChart id="contract-chart" data={byContract.data} /></div></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><DollarSign className="w-4 h-4" /> Salary Band Distribution</CardTitle></CardHeader>
              <CardContent><div style={{ height: "300px" }}><SalaryChart id="salary-chart" data={bySalary.data} /></div></CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ATTRITION TAB */}
        <TabsContent value="attrition" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><PieChart className="w-4 h-4" /> Exit Reasons</CardTitle></CardHeader>
              <CardContent><div style={{ height: "300px" }}><AttritionChart id="attrition-chart" data={attrition.data} /></div></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><Plane className="w-4 h-4" /> Travel Frequency vs Attrition</CardTitle></CardHeader>
              <CardContent><div style={{ height: "300px" }}><TravelChart id="travel-chart" data={byTravel.data} /></div></CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader><CardTitle className="text-base">Satisfaction vs Performance (Exited Employees)</CardTitle></CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-border">
                    <th className="text-left py-2 px-3">Department</th>
                    <th className="text-center py-2 px-3">Total</th>
                    <th className="text-center py-2 px-3">Active</th>
                    <th className="text-center py-2 px-3">Exited</th>
                    <th className="text-center py-2 px-3">Attrition %</th>
                    <th className="text-center py-2 px-3">Avg Satisfaction</th>
                    <th className="text-center py-2 px-3">Avg Performance</th>
                  </tr></thead>
                  <tbody>
                    {(byDept.data ?? []).map((d: any) => (
                      <tr key={d.department} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="py-2 px-3 font-medium">{d.department}</td>
                        <td className="text-center py-2 px-3">{d.total}</td>
                        <td className="text-center py-2 px-3 text-green-400">{d.active}</td>
                        <td className="text-center py-2 px-3 text-red-400">{d.exited}</td>
                        <td className="text-center py-2 px-3">
                          <Badge variant={Number(d.exited) / Number(d.total) > 0.2 ? "destructive" : "secondary"}>
                            {((Number(d.exited) / Number(d.total)) * 100).toFixed(1)}%
                          </Badge>
                        </td>
                        <td className="text-center py-2 px-3">{Number(d.avgSatisfaction).toFixed(1)}</td>
                        <td className="text-center py-2 px-3">{Number(d.avgPerformance).toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* DEMOGRAPHICS TAB */}
        <TabsContent value="demographics" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader><CardTitle className="text-base">Salary Band Analysis</CardTitle></CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="border-b border-border">
                      <th className="text-left py-2 px-3">Band</th>
                      <th className="text-center py-2 px-3">Count</th>
                      <th className="text-center py-2 px-3">Exited</th>
                      <th className="text-center py-2 px-3">Avg Satisfaction</th>
                      <th className="text-center py-2 px-3">Avg Performance</th>
                    </tr></thead>
                    <tbody>
                      {(bySalary.data ?? []).map((s: any) => (
                        <tr key={s.salaryBand} className="border-b border-border/50 hover:bg-muted/30">
                          <td className="py-2 px-3 font-medium">{s.salaryBand}</td>
                          <td className="text-center py-2 px-3">{s.total}</td>
                          <td className="text-center py-2 px-3 text-red-400">{s.exited}</td>
                          <td className="text-center py-2 px-3">{Number(s.avgSatisfaction).toFixed(1)}</td>
                          <td className="text-center py-2 px-3">{Number(s.avgPerformance).toFixed(1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Regional Breakdown</CardTitle></CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="border-b border-border">
                      <th className="text-left py-2 px-3">Region</th>
                      <th className="text-center py-2 px-3">Total</th>
                      <th className="text-center py-2 px-3">Active</th>
                      <th className="text-center py-2 px-3">Exited</th>
                      <th className="text-center py-2 px-3">Avg Satisfaction</th>
                    </tr></thead>
                    <tbody>
                      {(byRegion.data ?? []).map((r: any) => (
                        <tr key={r.region} className="border-b border-border/50 hover:bg-muted/30">
                          <td className="py-2 px-3 font-medium">{r.region}</td>
                          <td className="text-center py-2 px-3">{r.total}</td>
                          <td className="text-center py-2 px-3 text-green-400">{r.active}</td>
                          <td className="text-center py-2 px-3 text-red-400">{r.exited}</td>
                          <td className="text-center py-2 px-3">{Number(r.avgSatisfaction).toFixed(1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* RISK ANALYSIS TAB */}
        <TabsContent value="risk" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> Attrition Risk Distribution</CardTitle></CardHeader>
              <CardContent><div style={{ height: "300px" }}><RiskChart id="risk-chart" data={byRisk.data} /></div></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">High-Risk Employees</CardTitle></CardHeader>
              <CardContent>
                <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-card"><tr className="border-b border-border">
                      <th className="text-left py-2 px-3">Name</th>
                      <th className="text-left py-2 px-3">Dept</th>
                      <th className="text-center py-2 px-3">Satisfaction</th>
                      <th className="text-center py-2 px-3">Performance</th>
                      <th className="text-center py-2 px-3">Overtime</th>
                    </tr></thead>
                    <tbody>
                      {(members.data ?? []).filter((m: any) => m.attritionRisk === "High" && m.isActive).map((m: any) => (
                        <tr key={m.id} className="border-b border-border/50 hover:bg-muted/30">
                          <td className="py-2 px-3 font-medium">{m.employeeName}</td>
                          <td className="py-2 px-3">{m.department}</td>
                          <td className="text-center py-2 px-3">
                            <Badge variant={m.satisfactionScore <= 2 ? "destructive" : "secondary"}>{m.satisfactionScore}/5</Badge>
                          </td>
                          <td className="text-center py-2 px-3">{m.performanceScore}/5</td>
                          <td className="text-center py-2 px-3">{m.overtimeHours ?? 0}h</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TEAM ROSTER TAB */}
        <TabsContent value="roster" className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Full Team Roster ({members.data?.length ?? 0} members)</CardTitle></CardHeader>
            <CardContent>
              <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-card"><tr className="border-b border-border">
                    <th className="text-left py-2 px-3">Name</th>
                    <th className="text-left py-2 px-3">Department</th>
                    <th className="text-left py-2 px-3">Role</th>
                    <th className="text-left py-2 px-3">Region</th>
                    <th className="text-center py-2 px-3">Status</th>
                    <th className="text-center py-2 px-3">Satisfaction</th>
                    <th className="text-center py-2 px-3">Performance</th>
                    <th className="text-center py-2 px-3">Risk</th>
                    <th className="text-center py-2 px-3">Contract</th>
                  </tr></thead>
                  <tbody>
                    {(members.data ?? []).map((m: any) => (
                      <tr key={m.id} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="py-2 px-3 font-medium">{m.employeeName}</td>
                        <td className="py-2 px-3">{m.department}</td>
                        <td className="py-2 px-3">{m.jobRole}</td>
                        <td className="py-2 px-3">{m.region}</td>
                        <td className="text-center py-2 px-3">
                          <Badge variant={m.isActive ? "default" : "destructive"}>{m.isActive ? "Active" : "Exited"}</Badge>
                        </td>
                        <td className="text-center py-2 px-3">{m.satisfactionScore}/5</td>
                        <td className="text-center py-2 px-3">{m.performanceScore}/5</td>
                        <td className="text-center py-2 px-3">
                          <Badge variant={m.attritionRisk === "High" ? "destructive" : m.attritionRisk === "Medium" ? "secondary" : "outline"}>
                            {m.attritionRisk}
                          </Badge>
                        </td>
                        <td className="text-center py-2 px-3">{m.contractType}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ─── KPI Card ──────────────────────────────────────────────────────────────
function KpiCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string | number; color: string }) {
  return (
    <Card>
      <CardContent className="pt-4 pb-3 px-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">{label}</p>
            <p className="text-2xl font-bold mt-1">{value}</p>
          </div>
          <div className={color}>{icon}</div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Chart Components ──────────────────────────────────────────────────────
function ChartCanvas({ id, data, type }: { id: string; data: any; type: "department" | "region" }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);
  useEffect(() => {
    if (!canvasRef.current || !data) return;
    chartRef.current?.destroy();
    const labels = data.map((d: any) => type === "department" ? d.department : d.region);
    chartRef.current = new Chart(canvasRef.current, {
      type: "bar",
      data: {
        labels,
        datasets: [
          { label: "Active", data: data.map((d: any) => Number(d.active)), backgroundColor: "rgba(34,197,94,0.7)" },
          { label: "Exited", data: data.map((d: any) => Number(d.exited)), backgroundColor: "rgba(239,68,68,0.7)" },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: "var(--muted-foreground)" } } }, scales: { x: { ticks: { color: "var(--muted-foreground)" }, stacked: true }, y: { ticks: { color: "var(--muted-foreground)" }, stacked: true } } },
    });
    return () => { chartRef.current?.destroy(); };
  }, [data, type]);
  return <canvas ref={canvasRef} />;
}

function AttritionChart({ id, data }: { id: string; data: any }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);
  useEffect(() => {
    if (!canvasRef.current || !data) return;
    chartRef.current?.destroy();
    const colors = ["#ef4444", "#f59e0b", "#3b82f6", "#8b5cf6", "#10b981", "#ec4899", "#6366f1", "#14b8a6"];
    chartRef.current = new Chart(canvasRef.current, {
      type: "doughnut",
      data: { labels: data.map((d: any) => d.exitReason), datasets: [{ data: data.map((d: any) => Number(d.cnt)), backgroundColor: colors.slice(0, data.length) }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "right", labels: { color: "var(--muted-foreground)", font: { size: 11 } } } } },
    });
    return () => { chartRef.current?.destroy(); };
  }, [data]);
  return <canvas ref={canvasRef} />;
}

function ContractChart({ id, data }: { id: string; data: any }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);
  useEffect(() => {
    if (!canvasRef.current || !data) return;
    chartRef.current?.destroy();
    chartRef.current = new Chart(canvasRef.current, {
      type: "bar",
      data: {
        labels: data.map((d: any) => d.contractType),
        datasets: [
          { label: "Active", data: data.map((d: any) => Number(d.active)), backgroundColor: "rgba(34,197,94,0.7)" },
          { label: "Exited", data: data.map((d: any) => Number(d.exited)), backgroundColor: "rgba(239,68,68,0.7)" },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false, indexAxis: "y" as const, plugins: { legend: { labels: { color: "var(--muted-foreground)" } } }, scales: { x: { ticks: { color: "var(--muted-foreground)" }, stacked: true }, y: { ticks: { color: "var(--muted-foreground)" }, stacked: true } } },
    });
    return () => { chartRef.current?.destroy(); };
  }, [data]);
  return <canvas ref={canvasRef} />;
}

function SalaryChart({ id, data }: { id: string; data: any }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);
  useEffect(() => {
    if (!canvasRef.current || !data) return;
    chartRef.current?.destroy();
    chartRef.current = new Chart(canvasRef.current, {
      type: "bar",
      data: {
        labels: data.map((d: any) => d.salaryBand),
        datasets: [{ label: "Headcount", data: data.map((d: any) => Number(d.total)), backgroundColor: "rgba(99,102,241,0.7)" }],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: "var(--muted-foreground)" } } }, scales: { x: { ticks: { color: "var(--muted-foreground)" } }, y: { ticks: { color: "var(--muted-foreground)" } } } },
    });
    return () => { chartRef.current?.destroy(); };
  }, [data]);
  return <canvas ref={canvasRef} />;
}

function TravelChart({ id, data }: { id: string; data: any }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);
  useEffect(() => {
    if (!canvasRef.current || !data) return;
    chartRef.current?.destroy();
    chartRef.current = new Chart(canvasRef.current, {
      type: "bar",
      data: {
        labels: data.map((d: any) => d.travelFrequency),
        datasets: [
          { label: "Total", data: data.map((d: any) => Number(d.total)), backgroundColor: "rgba(59,130,246,0.7)" },
          { label: "Exited", data: data.map((d: any) => Number(d.exited)), backgroundColor: "rgba(239,68,68,0.7)" },
        ],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: "var(--muted-foreground)" } } }, scales: { x: { ticks: { color: "var(--muted-foreground)" } }, y: { ticks: { color: "var(--muted-foreground)" } } } },
    });
    return () => { chartRef.current?.destroy(); };
  }, [data]);
  return <canvas ref={canvasRef} />;
}

function RiskChart({ id, data }: { id: string; data: any }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);
  useEffect(() => {
    if (!canvasRef.current || !data) return;
    chartRef.current?.destroy();
    const colors = { High: "#ef4444", Medium: "#f59e0b", Low: "#22c55e" };
    chartRef.current = new Chart(canvasRef.current, {
      type: "doughnut",
      data: { labels: data.map((d: any) => d.attritionRisk), datasets: [{ data: data.map((d: any) => Number(d.cnt)), backgroundColor: data.map((d: any) => (colors as any)[d.attritionRisk] ?? "#6366f1") }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "right", labels: { color: "var(--muted-foreground)" } } } },
    });
    return () => { chartRef.current?.destroy(); };
  }, [data]);
  return <canvas ref={canvasRef} />;
}
