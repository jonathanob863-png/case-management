import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { BarChart2, Plus, Loader2, TrendingUp, TrendingDown, Minus, Download, BarChart, LayoutGrid } from "lucide-react";

const ANALYSTS = ["Daryl Lim", "MichaelJohn Carroll", "Moses Crasto"];
const REGIONS = ["EMEA", "APAC", "AMER", "LATAM", "Global"];
const METRIC_TYPES = [
  "Monitoring Searches Completed",
  "Escalations Raised",
  "Cases Opened",
  "Cases Closed",
  "Reports Submitted",
  "QC Pass Rate (%)",
  "Average Response Time (hrs)",
  "SLA Compliance (%)",
  "Training Modules Completed",
  "Peer Reviews Conducted",
];

function getWeekKey(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const week1 = new Date(d.getFullYear(), 0, 4);
  const weekNum = 1 + Math.round(((d.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
  return `${d.getFullYear()}-W${weekNum.toString().padStart(2, "0")}`;
}

export default function Scorecard() {
  const currentWeek = getWeekKey();
  const [selectedWeek, setSelectedWeek] = useState(currentWeek);
  const [analystFilter, setAnalystFilter] = useState("all");
  const [regionFilter, setRegionFilter] = useState("all");
  const [addOpen, setAddOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"cards"|"chart">("cards");
  const [form, setForm] = useState({ weekKey: currentWeek, analyst: "", region: "EMEA", metricType: METRIC_TYPES[0], value: "", target: "" });

  const { data: metrics, refetch } = trpc.scorecard.list.useQuery({
    weekKey: selectedWeek,
    analyst: analystFilter === "all" ? undefined : analystFilter,
    region: regionFilter === "all" ? undefined : regionFilter,
  });
  const { data: weeks } = trpc.scorecard.getWeeks.useQuery();

  const upsertMut = trpc.scorecard.upsert.useMutation({
    onSuccess: () => {
      refetch();
      setAddOpen(false);
      setForm({ weekKey: currentWeek, analyst: "", region: "EMEA", metricType: METRIC_TYPES[0], value: "", target: "" });
      toast.success("Metric saved");
    }
  });

  // Group metrics by analyst
  const byAnalyst = (metrics ?? []).reduce<Record<string, typeof metrics>>((acc, m) => {
    const key = m.analyst ?? "Team";
    if (!acc[key]) acc[key] = [];
    acc[key]!.push(m);
    return acc;
  }, {});

  const getTrend = (value: number, target?: number | null) => {
    if (!target) return null;
    const pct = (value / target) * 100;
    if (pct >= 100) return "up";
    if (pct >= 80) return "neutral";
    return "down";
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,165,2,0.15)", border: "1px solid rgba(255,165,2,0.3)" }}>
            <BarChart2 className="w-5 h-5" style={{ color: "#ffa502" }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Monitoring & Scorecard Dashboard</h1>
            <p className="text-xs text-muted-foreground">Week-over-week performance metrics</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={()=>setViewMode(v=>v==="cards"?"chart":"cards")} className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium text-muted-foreground hover:text-foreground transition-colors border border-border">
            {viewMode==="cards" ? <><BarChart className="w-3.5 h-3.5 mr-1"/>Chart</> : <><LayoutGrid className="w-3.5 h-3.5 mr-1"/>Cards</>}
          </button>
          <button onClick={()=>{
            if(!metrics) return;
            const rows = metrics.map(m=>`"${m.analyst??"Team"}","${m.metricType}",${m.value??0},${m.target??""},"${m.region??""}","${m.weekKey}"`);
            const csv=["Analyst,Metric,Value,Target,Region,Week",...rows].join("\n");
            const a=document.createElement("a");a.href="data:text/csv;charset=utf-8,"+encodeURIComponent(csv);a.download=`scorecard_${selectedWeek}.csv`;a.click();
          }} className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium text-muted-foreground hover:text-foreground transition-colors border border-border">
            <Download className="w-3.5 h-3.5 mr-1"/>Export CSV
          </button>
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="sm" style={{ background: "linear-gradient(135deg,#ffa502,#ff4757)", border: "none" }}>
              <Plus className="w-4 h-4 mr-1" /> Log Metric
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Log Metric</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Week (e.g. 2026-W13)" value={form.weekKey} onChange={e => setForm(f => ({ ...f, weekKey: e.target.value }))} />
              <Select value={form.analyst} onValueChange={v => setForm(f => ({ ...f, analyst: v }))}>
                <SelectTrigger><SelectValue placeholder="Analyst (optional)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Team total</SelectItem>
                  {ANALYSTS.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={form.region} onValueChange={v => setForm(f => ({ ...f, region: v }))}>
                <SelectTrigger><SelectValue placeholder="Region" /></SelectTrigger>
                <SelectContent>{REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={form.metricType} onValueChange={v => setForm(f => ({ ...f, metricType: v }))}>
                <SelectTrigger><SelectValue placeholder="Metric type" /></SelectTrigger>
                <SelectContent>{METRIC_TYPES.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
              <div className="grid grid-cols-2 gap-2">
                <Input placeholder="Value *" type="number" value={form.value} onChange={e => setForm(f => ({ ...f, value: e.target.value }))} />
                <Input placeholder="Target (optional)" type="number" value={form.target} onChange={e => setForm(f => ({ ...f, target: e.target.value }))} />
              </div>
              <Button className="w-full" disabled={!form.weekKey || !form.value || upsertMut.isPending}
                onClick={() => upsertMut.mutate({ weekKey: form.weekKey, analyst: form.analyst || undefined, region: form.region || undefined, metricType: form.metricType, value: parseFloat(form.value), target: form.target ? parseFloat(form.target) : undefined })}>
                {upsertMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Metric"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {/* Week selector + filters */}
      <div className="flex gap-3 flex-wrap">
        <Select value={selectedWeek} onValueChange={setSelectedWeek}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Select week" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={currentWeek}>{currentWeek} (current)</SelectItem>
            {weeks?.filter(w => w !== currentWeek).map(w => <SelectItem key={w} value={w}>{w}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={analystFilter} onValueChange={setAnalystFilter}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All analysts" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All analysts</SelectItem>
            {ANALYSTS.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={regionFilter} onValueChange={setRegionFilter}>
          <SelectTrigger className="w-32"><SelectValue placeholder="All regions" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All regions</SelectItem>
            {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Metrics */}
      {!metrics ? (
        <div className="flex items-center justify-center h-32"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
      ) : metrics.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <BarChart2 className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No metrics for {selectedWeek}.</p>
          <p className="text-xs mt-1">Click "Log Metric" to add data for this week.</p>
        </div>
      ) : viewMode==="chart" ? (
        <div className="space-y-4">
          {Object.entries(byAnalyst).map(([analyst, analystMetrics])=>(
            <div key={analyst} className="rounded-xl p-4" style={{background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)"}}>
              <h2 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{background:"#ffa502"}}/>{analyst}</h2>
              <div className="space-y-2">
                {(analystMetrics??[]).map(m=>{
                  const pct=m.target?Math.min(100,Math.round(((m.value??0)/m.target)*100)):50;
                  const color=pct>=100?"#2ed573":pct>=80?"#ffa502":"#ff4757";
                  return (
                    <div key={m.id} className="flex items-center gap-3">
                      <span className="text-xs text-muted-foreground w-48 shrink-0 truncate">{m.metricType}</span>
                      <div className="flex-1 h-5 rounded overflow-hidden" style={{background:"rgba(255,255,255,0.06)"}}>
                        <div className="h-full rounded flex items-center pl-2 text-xs font-bold text-white transition-all" style={{width:`${Math.max(pct,8)}%`,background:color}}>{m.value??0}</div>
                      </div>
                      {m.target&&<span className="text-xs text-muted-foreground w-16 text-right shrink-0">/ {m.target}</span>}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(byAnalyst).map(([analyst, analystMetrics]) => (
            <div key={analyst}>
              <h2 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full" style={{ background: "#ffa502" }} />
                {analyst}
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {(analystMetrics ?? []).map(m => {
                  const safeValue = m.value ?? 0;
                  const trend = getTrend(safeValue, m.target);
                  const pct = m.target ? Math.min(100, Math.round((safeValue / m.target) * 100)) : null;
                  return (
                    <div key={m.id} className="rounded-xl p-3" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
                      <div className="flex items-start justify-between mb-2">
                        <p className="text-xs text-muted-foreground leading-tight flex-1 mr-1">{m.metricType}</p>
                        {trend === "up" && <TrendingUp className="w-3.5 h-3.5 shrink-0" style={{ color: "#2ed573" }} />}
                        {trend === "down" && <TrendingDown className="w-3.5 h-3.5 shrink-0" style={{ color: "#ff4757" }} />}
                        {trend === "neutral" && <Minus className="w-3.5 h-3.5 shrink-0" style={{ color: "#ffa502" }} />}
                      </div>
                      <div className="text-2xl font-black font-mono" style={{ color: trend === "up" ? "#2ed573" : trend === "down" ? "#ff4757" : "#ffa502" }}>
                        {m.value ?? 0}
                      </div>
                      {m.target != null && pct != null && (
                        <div className="mt-2">
                          <div className="flex justify-between text-xs text-muted-foreground mb-1">
                            <span>Target: {m.target}</span>
                            <span>{pct}%</span>
                          </div>
                          <div className="h-1.5 rounded-full" style={{ background: "rgba(255,255,255,0.1)" }}>
                            <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: trend === "up" ? "#2ed573" : trend === "down" ? "#ff4757" : "#ffa502" }} />
                          </div>
                        </div>
                      )}
                      {m.region && <p className="text-xs text-muted-foreground mt-1">{m.region}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
