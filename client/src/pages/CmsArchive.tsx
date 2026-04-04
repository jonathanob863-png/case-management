import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Search, BarChart2, TrendingUp, Users, Archive } from "lucide-react";
import { Link } from "wouter";

const REGION_COLORS: Record<string, string> = {
  EMEA: "#1e90ff", APAC: "#2ed573", AMER: "#ffa502",
};

export default function CmsArchive() {
  const [timeFilter, setTimeFilter] = useState<"week" | "month" | "quarter" | "year" | "all">("month");
  const [regionFilter, setRegionFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [analystFilter, setAnalystFilter] = useState<string>("all");
  const [templateFilter, setTemplateFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [view, setView] = useState<"analytics" | "list">("analytics");

  const { data: analytics, isLoading: analyticsLoading } = trpc.cms.archive.analytics.useQuery({
    timeFilter,
    region: regionFilter !== "all" ? regionFilter as any : undefined,
  });

  const { data: filterOptions } = trpc.cms.archive.filterOptions.useQuery();

  const { data: archiveList = [], isLoading: listLoading } = trpc.cms.archive.list.useQuery({
    region: regionFilter !== "all" ? regionFilter as any : undefined,
    analyst: analystFilter !== "all" ? analystFilter : undefined,
    template: templateFilter !== "all" ? templateFilter : undefined,
    priority: priorityFilter !== "all" ? priorityFilter as any : undefined,
    dateFrom: dateFrom ? new Date(dateFrom) : undefined,
    dateTo: dateTo ? new Date(dateTo + "T23:59:59") : undefined,
    search: search || undefined,
    limit: 100,
  }, { enabled: view === "list" });

  return (
    <div className="min-h-screen bg-[#0d1117] text-foreground p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Link href="/cms">
            <Button variant="outline" size="sm" className="border-[#30363d] text-muted-foreground hover:text-foreground bg-transparent h-8 w-8 p-0">
              <ArrowLeft size={14} />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Archive Analytics</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Historical case data and performance trends</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg overflow-hidden border border-[#30363d]">
            <button onClick={() => setView("analytics")} className={`px-3 py-1.5 text-xs font-medium transition-colors ${view === "analytics" ? "bg-[#1e90ff] text-foreground" : "bg-[#161b22] text-muted-foreground hover:text-foreground"}`}>
              <BarChart2 size={12} className="inline mr-1" /> Analytics
            </button>
            <button onClick={() => setView("list")} className={`px-3 py-1.5 text-xs font-medium transition-colors ${view === "list" ? "bg-[#1e90ff] text-foreground" : "bg-[#161b22] text-muted-foreground hover:text-foreground"}`}>
              <Archive size={12} className="inline mr-1" /> Case List
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-5 flex-wrap">
        <Select value={timeFilter} onValueChange={v => setTimeFilter(v as any)}>
          <SelectTrigger className="w-32 bg-[#161b22] border-[#30363d] text-foreground h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-[#161b22] border-[#30363d]">
            <SelectItem value="week">This Week</SelectItem>
            <SelectItem value="month">This Month</SelectItem>
            <SelectItem value="quarter">This Quarter</SelectItem>
            <SelectItem value="year">This Year</SelectItem>
            <SelectItem value="all">All Time</SelectItem>
          </SelectContent>
        </Select>
        <Select value={regionFilter} onValueChange={setRegionFilter}>
          <SelectTrigger className="w-28 bg-[#161b22] border-[#30363d] text-foreground h-9">
            <SelectValue placeholder="Region" />
          </SelectTrigger>
          <SelectContent className="bg-[#161b22] border-[#30363d]">
            <SelectItem value="all">All Regions</SelectItem>
            {["EMEA", "APAC", "AMER"].map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
          </SelectContent>
        </Select>
        {view === "list" && (
          <>
            <div className="relative flex-1 min-w-[200px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search archive..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-[#161b22] border-[#30363d] text-foreground placeholder:text-gray-500 h-9" />
            </div>
            <Select value={analystFilter} onValueChange={setAnalystFilter}>
              <SelectTrigger className="w-40 bg-[#161b22] border-[#30363d] text-foreground h-9">
                <SelectValue placeholder="Analyst" />
              </SelectTrigger>
              <SelectContent className="bg-[#161b22] border-[#30363d]">
                <SelectItem value="all">All Analysts</SelectItem>
                {((filterOptions?.analysts ?? []) as string[]).map((a: string) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={templateFilter} onValueChange={setTemplateFilter}>
              <SelectTrigger className="w-44 bg-[#161b22] border-[#30363d] text-foreground h-9">
                <SelectValue placeholder="Template" />
              </SelectTrigger>
              <SelectContent className="bg-[#161b22] border-[#30363d]">
                <SelectItem value="all">All Templates</SelectItem>
                {((filterOptions?.templates ?? []) as string[]).map((t: string) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={priorityFilter} onValueChange={setPriorityFilter}>
              <SelectTrigger className="w-32 bg-[#161b22] border-[#30363d] text-foreground h-9">
                <SelectValue placeholder="Priority" />
              </SelectTrigger>
              <SelectContent className="bg-[#161b22] border-[#30363d]">
                <SelectItem value="all">All Priority</SelectItem>
                <SelectItem value="regular">Regular</SelectItem>
                <SelectItem value="high">High Priority</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1.5">
              <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="bg-[#161b22] border-[#30363d] text-foreground h-9 w-36 text-xs" placeholder="From" />
              <span className="text-gray-500 text-xs">–</span>
              <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="bg-[#161b22] border-[#30363d] text-foreground h-9 w-36 text-xs" placeholder="To" />
              {(dateFrom || dateTo) && (
                <button onClick={() => { setDateFrom(""); setDateTo(""); }} className="text-xs text-gray-500 hover:text-foreground px-1">✕</button>
              )}
            </div>
          </>
        )}
      </div>

      {/* Analytics View */}
      {view === "analytics" && (
        <>
          {analyticsLoading && <div className="text-center py-8 text-muted-foreground">Loading analytics...</div>}
          {analytics && (
            <>
              {/* Top KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 mb-5">
                {[
                  { label: "Total Cases", value: analytics.total, color: "#8b949e" },
                  { label: "Total PHC", value: `${analytics.totalPhc}h`, color: "#1e90ff" },
                  { label: "Total AHC", value: `${analytics.totalAhc}h`, color: "#9c5fff" },
                  { label: "Efficiency", value: `${analytics.efficiency}%`, color: analytics.efficiency >= 100 ? "#ff4757" : analytics.efficiency >= 80 ? "#ffa502" : "#2ed573" },
                  { label: "Hi-Pri Cases", value: analytics.hiPriTotal, color: "#ff4757" },
                ].map(kpi => (
                  <div key={kpi.label} className="bg-[#161b22] border border-[#30363d] rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold" style={{ color: kpi.color }}>{kpi.value}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{kpi.label}</div>
                  </div>
                ))}
              </div>

              {/* Region Breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
                {Object.entries(analytics.regionStats).map(([region, stats]) => (
                  <div key={region} className="bg-[#161b22] border border-[#30363d] rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-2 h-2 rounded-full" style={{ background: REGION_COLORS[region] }} />
                      <span className="font-semibold text-foreground">{region}</span>
                      <span className="text-xs text-muted-foreground ml-auto">{stats.tasks} cases</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center">
                      <div>
                        <div className="text-lg font-bold text-foreground">{Math.round(stats.phc * 10) / 10}h</div>
                        <div className="text-xs text-gray-500">PHC</div>
                      </div>
                      <div>
                        <div className="text-lg font-bold text-foreground">{Math.round(stats.ahc * 10) / 10}h</div>
                        <div className="text-xs text-gray-500">AHC</div>
                      </div>
                      <div>
                        <div className="text-lg font-bold" style={{ color: "#ff4757" }}>{stats.hiPri}</div>
                        <div className="text-xs text-gray-500">Hi-Pri</div>
                      </div>
                    </div>
                    <div className="mt-2 pt-2 border-t border-[#30363d] flex justify-between text-xs text-gray-500">
                      <span>Monitoring: {stats.monitoring}</span>
                      <span>LIS: {stats.lis}</span>
                    </div>
                    {/* Mini bar */}
                    <div className="mt-2">
                      <div className="h-1 bg-[#30363d] rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${analytics.total > 0 ? Math.round((stats.tasks / analytics.total) * 100) : 0}%`, background: REGION_COLORS[region] }} />
                      </div>
                      <div className="text-xs text-gray-600 mt-0.5 text-right">{analytics.total > 0 ? Math.round((stats.tasks / analytics.total) * 100) : 0}% of total</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Top Templates & Analysts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[#161b22] border border-[#30363d] rounded-lg p-4">
                  <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                    <BarChart2 size={14} className="text-[#1e90ff]" /> Top Templates
                  </h3>
                  {analytics.topTemplates.length === 0 && <p className="text-xs text-gray-600 italic">No data.</p>}
                  <div className="space-y-2">
                    {analytics.topTemplates.map((t, i) => (
                      <div key={t.name} className="flex items-center gap-2">
                        <span className="text-xs text-gray-500 w-4">{i + 1}.</span>
                        <span className="text-xs text-foreground flex-1 truncate">{t.name}</span>
                        <span className="text-xs text-muted-foreground w-8 text-right">{t.count}</span>
                        <div className="w-20 h-1.5 bg-[#30363d] rounded-full overflow-hidden">
                          <div className="h-full rounded-full bg-[#1e90ff]" style={{ width: `${analytics.topTemplates[0].count > 0 ? Math.round((t.count / analytics.topTemplates[0].count) * 100) : 0}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#161b22] border border-[#30363d] rounded-lg p-4">
                  <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                    <Users size={14} className="text-[#2ed573]" /> Top Analysts
                  </h3>
                  {analytics.topAnalysts.length === 0 && <p className="text-xs text-gray-600 italic">No data.</p>}
                  <div className="space-y-2">
                    {analytics.topAnalysts.map((a, i) => (
                      <div key={a.name} className="flex items-center gap-2">
                        <span className="text-xs text-gray-500 w-4">{i + 1}.</span>
                        <span className="text-xs text-foreground flex-1 truncate">{a.name}</span>
                        <span className="text-xs text-muted-foreground w-8 text-right">{a.count}</span>
                        <div className="w-20 h-1.5 bg-[#30363d] rounded-full overflow-hidden">
                          <div className="h-full rounded-full bg-[#2ed573]" style={{ width: `${analytics.topAnalysts[0].count > 0 ? Math.round((a.count / analytics.topAnalysts[0].count) * 100) : 0}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* List View */}
      {view === "list" && (
        <>
          {listLoading && <div className="text-center py-8 text-muted-foreground">Loading archive...</div>}
          {!listLoading && archiveList.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <Archive size={32} className="mx-auto mb-3 opacity-40" />
              <p>No archived cases found.</p>
            </div>
          )}
          <div className="space-y-1.5">
            {archiveList.map(c => (
              <div key={c.id} className="bg-[#161b22] border border-[#30363d] rounded-lg px-4 py-2.5 flex items-center gap-3">
                <span className="text-xs font-mono text-gray-500 w-28 flex-shrink-0">{c.caseRef}</span>
                <span className="text-sm text-foreground flex-1 truncate">{c.title}</span>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {c.priority === "high" && <Badge className="text-xs h-4 px-1.5 bg-red-500/20 text-red-400 border-red-500/30">HI-PRI</Badge>}
                  {c.isMonitoring && <Badge className="text-xs h-4 px-1.5 bg-blue-500/20 text-blue-400 border-blue-500/30">MON</Badge>}
                  {c.isLis && <Badge className="text-xs h-4 px-1.5 bg-purple-500/20 text-purple-400 border-purple-500/30">LIS</Badge>}
                  <span className="text-xs text-gray-500 w-12 text-center">{c.region}</span>
                  <span className="text-xs text-muted-foreground w-28 truncate">{c.analyst ?? "—"}</span>
                  <span className="text-xs text-gray-500 w-12 text-right">{c.phc ?? 0}h</span>
                  <span className="text-xs text-gray-600 w-20 text-right">{c.weekKey ?? "—"}</span>
                  <span className="text-xs text-gray-600 w-24 text-right">{c.archivedAt ? new Date(c.archivedAt).toLocaleDateString() : "—"}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
