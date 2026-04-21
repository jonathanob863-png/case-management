import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { CheckSquare, Plus, Loader2, Bot, RefreshCw, Trash2, LayoutGrid, List, AlertCircle } from "lucide-react";
import { Streamdown } from "streamdown";
import { useAuth } from "@/_core/hooks/useAuth";

const TEAM = ["Daryl Lim", "MichaelJohn Carroll", "Moses Crasto"];
const STATUSES = ["not_started", "in_progress", "on_hold", "completed"] as const;
const PRIORITIES = ["low", "medium", "high", "critical"] as const;
const AREAS = ["Monitoring", "Training", "Reporting", "Case Management", "Admin", "QC", "Other"];

const STATUS_LABELS: Record<string, string> = { not_started: "Not Started", in_progress: "In Progress", on_hold: "On Hold", completed: "Completed" };
const STATUS_COLORS: Record<string, string> = { not_started: "#8b949e", in_progress: "#1e90ff", on_hold: "#ffa502", completed: "#2ed573" };
const PRIORITY_COLORS: Record<string, string> = { low: "#2ed573", medium: "#ffa502", high: "#ff4757", critical: "#ff0000" };

export default function TdDashboard() {
  const { user } = useAuth();
  const [statusFilter, setStatusFilter] = useState("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [areaFilter, setAreaFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState<"all"|"today"|"this_week"|"overdue">("all");
  const [addOpen, setAddOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"list"|"kanban">("list");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [recapText, setRecapText] = useState("");
  const [form, setForm] = useState({ name: "", assignee: "", status: "not_started" as typeof STATUSES[number], priority: "medium" as typeof PRIORITIES[number], areaOfFocus: "", dueDate: "", estimatedHours: "", notes: "" });

  const { data: tasks, refetch } = trpc.tdTask.list.useQuery({
    status: statusFilter === "all" ? undefined : statusFilter,
    assignee: assigneeFilter === "all" ? undefined : assigneeFilter,
  });
  const createMut = trpc.tdTask.create.useMutation({ onSuccess: () => { refetch(); setAddOpen(false); setForm({ name: "", assignee: "", status: "not_started", priority: "medium", areaOfFocus: "", dueDate: "", estimatedHours: "", notes: "" }); toast.success("Task added"); } });
  const updateMut = trpc.tdTask.update.useMutation({ onSuccess: () => { refetch(); toast.success("Task updated"); } });
  const deleteMut = trpc.tdTask.delete.useMutation({ onSuccess: () => { refetch(); toast.success("Task removed"); } });
  const recapMut = trpc.tdTask.generateRecap.useMutation({ onSuccess: (d) => setRecapText(String(d.recap)) });

  const exportRecapMut = trpc.tdTask.exportRecapToGoogleDocs.useMutation({
    onSuccess: (data) => {
      toast.success("Exported to Google Docs — opening now");
      window.open(data.url, "_blank");
    },
    onError: (err) => toast.error("Export failed: " + err.message),
  });

  const exportSlidesMut = trpc.tdTask.exportRecapToGoogleSlides.useMutation({
    onSuccess: (data) => {
      toast.success("Exported to Google Slides — opening now");
      window.open(data.url, "_blank");
    },
    onError: (err) => toast.error("Slides export failed: " + err.message),
  });

  const sectionReportMut = trpc.weeklyRecap.generateSectionReport.useMutation({
    onSuccess: (data) => {
      const printWindow = window.open("", "_blank");
      if (printWindow) {
        printWindow.document.write(`<html><head><title>${data.title}</title><style>body{font-family:Inter,sans-serif;max-width:800px;margin:40px auto;padding:0 20px;color:#1e293b;line-height:1.6}h1,h2,h3{font-family:'Playfair Display',serif}h1{font-size:24px;border-bottom:2px solid #10b981;padding-bottom:12px}h2{font-size:18px;color:#10b981;margin-top:24px}pre{white-space:pre-wrap;word-wrap:break-word;font-family:Inter,sans-serif;font-size:14px}.header{background:linear-gradient(135deg,#10b981,#14b8a6);color:white;padding:24px 32px;border-radius:8px;margin-bottom:24px}.footer{text-align:center;color:#94a3b8;font-size:12px;margin-top:40px;padding-top:16px;border-top:1px solid #e2e8f0}@media print{.no-print{display:none}}</style></head><body><div class="header"><h1 style="color:white;border:none;padding:0;margin:0">${data.title}</h1><p style="margin:8px 0 0;opacity:0.85">${data.weekStart} to ${data.weekEnd}</p></div><button class="no-print" onclick="window.print()" style="background:#10b981;color:white;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;margin-bottom:16px">Print Report</button><pre>${(String(data.content || "")).replace(/</g,"&lt;").replace(/>/g,"&gt;")}</pre><div class="footer">Generated via TriveraCore — Intelligence Operations Platform</div></body></html>`);
        printWindow.document.close();
      }
      toast.success("T&D Report generated — print window opened");
    },
    onError: (err) => toast.error("Report failed: " + err.message),
  });

  // Client-side date + area filtering
  const filteredTasks = (tasks ?? []).filter(t => {
    if (areaFilter !== "all" && t.areaOfFocus !== areaFilter) return false;
    if (dateFilter === "today") {
      return t.dueDate && new Date(t.dueDate).toDateString() === new Date().toDateString();
    }
    if (dateFilter === "this_week") {
      if (!t.dueDate) return false;
      const d = new Date(t.dueDate);
      const now = new Date();
      const weekStart = new Date(now); weekStart.setDate(now.getDate() - now.getDay());
      const weekEnd = new Date(weekStart); weekEnd.setDate(weekStart.getDate() + 6);
      return d >= weekStart && d <= weekEnd;
    }
    if (dateFilter === "overdue") {
      return t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "completed";
    }
    return true;
  });

  const startOfWeek = new Date(); startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
  const completedThisWeek = (tasks ?? []).filter(t => t.status === "completed" && t.updatedAt && new Date(t.updatedAt) >= startOfWeek).length;

  const stats = {
    total: filteredTasks.length,
    completed: filteredTasks.filter(t => t.status === "completed").length,
    inProgress: filteredTasks.filter(t => t.status === "in_progress").length,
    overdue: filteredTasks.filter(t => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "completed").length,
    completedThisWeek,
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,165,2,0.15)", border: "1px solid rgba(255,165,2,0.3)" }}>
            <CheckSquare className="w-5 h-5" style={{ color: "#ffa502" }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">T&D Task Dashboard</h1>
            <p className="text-xs text-muted-foreground">Training & Development — task tracking and weekly recap</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => recapMut.mutate({ weekKey: new Date().toISOString().slice(0,10), tasks: tasks?.map(t => ({ name: t.name, assignee: t.assignee ?? "", status: t.status ?? "not_started", areaOfFocus: t.areaOfFocus ?? "" })) ?? [] })} disabled={recapMut.isPending}>
            {recapMut.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <RefreshCw className="w-4 h-4 mr-1" />} Generate Recap
          </Button>
          <Button size="sm" variant="outline" className="border-emerald-500/50 text-emerald-700 hover:bg-emerald-50 text-xs gap-1.5" onClick={() => sectionReportMut.mutate({ section: "td", region: "EMEA" })} disabled={sectionReportMut.isPending}>
            {sectionReportMut.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <>🖨️</>} Print T&D Report
          </Button>
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button size="sm" style={{ background: "linear-gradient(135deg,#ffa502,#ff4757)", border: "none" }}>
                <Plus className="w-4 h-4 mr-1" /> Add Task
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>Add Task</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <Input placeholder="Task name *" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Select value={form.assignee} onValueChange={v => setForm(f => ({ ...f, assignee: v }))}>
                    <SelectTrigger><SelectValue placeholder="Assignee" /></SelectTrigger>
                    <SelectContent>{TEAM.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                  </Select>
                  <Select value={form.areaOfFocus} onValueChange={v => setForm(f => ({ ...f, areaOfFocus: v }))}>
                    <SelectTrigger><SelectValue placeholder="Area of focus" /></SelectTrigger>
                    <SelectContent>{AREAS.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
                  </Select>
                  <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v as typeof STATUSES[number] }))}>
                    <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
                    <SelectContent>{STATUSES.map(s => <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>)}</SelectContent>
                  </Select>
                  <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v as typeof PRIORITIES[number] }))}>
                    <SelectTrigger><SelectValue placeholder="Priority" /></SelectTrigger>
                    <SelectContent>{PRIORITIES.map(p => <SelectItem key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</SelectItem>)}</SelectContent>
                  </Select>
                  <Input type="date" placeholder="Due date" value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} />
                  <Input type="number" placeholder="Est. hours" value={form.estimatedHours} onChange={e => setForm(f => ({ ...f, estimatedHours: e.target.value }))} />
                </div>
                <Textarea placeholder="Notes" rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
                <Button className="w-full" disabled={!form.name || createMut.isPending} onClick={() => createMut.mutate({ ...form, estimatedHours: form.estimatedHours ? parseFloat(form.estimatedHours) : undefined, dueDate: form.dueDate ? new Date(form.dueDate) : undefined })}>
                  {createMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add Task"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: "Total Tasks", value: stats.total, color: "var(--muted-foreground)" },
          { label: "In Progress", value: stats.inProgress, color: "var(--primary)" },
          { label: "Completed", value: stats.completed, color: "#2ed573" },
          { label: "Done This Week", value: stats.completedThisWeek, color: "#9c5fff" },
          { label: "Overdue", value: stats.overdue, color: "#ff4757" },
        ].map(s => (
          <div key={s.label} className="rounded-xl p-4 text-center" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
            <div className="text-2xl font-black font-mono" style={{ color: s.color }}>{s.value}</div>
            <div className="text-xs text-muted-foreground mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {/* AI Recap */}
      {recapText && (
        <div className="rounded-xl p-4 space-y-2" style={{ background: "rgba(156,95,255,0.08)", border: "1px solid rgba(156,95,255,0.2)" }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4" style={{ color: "#9c5fff" }} />
              <span className="text-sm font-semibold" style={{ color: "#9c5fff" }}>Weekly Recap</span>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="border-green-500/50 text-green-700 hover:bg-green-50 text-xs gap-1.5"
              onClick={() => {
                toast.loading("Exporting to Google Docs...");
                exportRecapMut.mutate({ weekKey: new Date().toISOString().slice(0,10), recapText });
              }}
              disabled={exportRecapMut.isPending}
            >
              📄 Export to Google Docs
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="border-blue-500/50 text-blue-700 hover:bg-blue-50 text-xs gap-1.5"
              onClick={() => {
                toast.loading("Exporting to Google Slides...");
                exportSlidesMut.mutate({ weekKey: new Date().toISOString().slice(0,10), recapText });
              }}
              disabled={exportSlidesMut.isPending}
            >
              📊 Export to Google Slides
            </Button>
          </div>
          <div className="text-sm">
            <Streamdown>{recapText}</Streamdown>
          </div>
        </div>
      )}

      {/* Filters + View toggle — sticky */}
      <div className="flex gap-3 flex-wrap items-center sticky top-0 z-20 py-3" style={{ background: "var(--background)" }}>
        <button onClick={()=>setViewMode(v=>v==="list"?"kanban":"list")} className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium text-muted-foreground hover:text-foreground transition-colors border border-border shrink-0">
          {viewMode==="list" ? <><LayoutGrid className="w-3.5 h-3.5 mr-1"/>Kanban</> : <><List className="w-3.5 h-3.5 mr-1"/>List</>}
        </button>
        {selected.size>0 && (
          <button onClick={()=>{ selected.forEach(id=>updateMut.mutate({id,status:"completed"})); setSelected(new Set()); }} className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/30 hover:bg-green-500/20 transition-colors">
            <CheckSquare className="w-3.5 h-3.5 mr-1"/>Complete {selected.size} selected
          </button>
        )}
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40"><SelectValue placeholder="All statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map(s => <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All assignees" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All assignees</SelectItem>
            {TEAM.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={areaFilter} onValueChange={setAreaFilter}>
          <SelectTrigger className="w-40"><SelectValue placeholder="All areas" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All areas</SelectItem>
            {AREAS.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex gap-1.5 ml-auto">
          {(["all","today","this_week","overdue"] as const).map(d => (
            <button key={d} onClick={() => setDateFilter(d)} className="text-xs px-3 py-1.5 rounded-full transition-colors" style={{ background: dateFilter === d ? "rgba(30,144,255,0.25)" : "rgba(30,144,255,0.06)", color: dateFilter === d ? "#60a5fa" : "#64748b", border: `1px solid ${dateFilter === d ? "rgba(30,144,255,0.4)" : "transparent"}` }}>
              {d === "all" ? "All dates" : d === "today" ? "Due Today" : d === "this_week" ? "This Week" : "Overdue"}
            </button>
          ))}
        </div>
      </div>

      {/* Task list */}
      {!tasks ? (
        <div className="flex items-center justify-center h-32"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
      ) : filteredTasks.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground border border-dashed border-border rounded-xl bg-background">
          <div className="w-16 h-16 rounded-full bg-card border border-border flex items-center justify-center mx-auto mb-4">
            <CheckSquare size={28} className="opacity-40" />
          </div>
          <p className="text-foreground/70 font-medium mb-1">
            {statusFilter !== "all" || assigneeFilter !== "all" || areaFilter !== "all" || dateFilter !== "all" ? "No tasks match your filters" : "No tasks yet"}
          </p>
          <p className="text-xs text-muted-foreground mb-4">
            {statusFilter !== "all" || assigneeFilter !== "all" || areaFilter !== "all" || dateFilter !== "all"
              ? "Try adjusting your filter criteria"
              : "Create your first task to start tracking T&D activities"}
          </p>
          {statusFilter === "all" && assigneeFilter === "all" && areaFilter === "all" && dateFilter === "all" && (
            <div className="flex flex-col items-center gap-3">
              <Button size="sm" onClick={() => setAddOpen(true)} style={{ background: "linear-gradient(135deg,#1e90ff,#9c5fff)", border: "none" }}>
                <Plus className="w-4 h-4 mr-1" /> Create First Task
              </Button>
              <div className="flex gap-4 mt-2">
                <div className="text-center">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-1"><List size={14} className="text-primary" /></div>
                  <span className="text-[10px]">Track tasks</span>
                </div>
                <div className="text-center">
                  <div className="w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center mx-auto mb-1"><Bot size={14} className="text-green-500" /></div>
                  <span className="text-[10px]">AI recaps</span>
                </div>
                <div className="text-center">
                  <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center mx-auto mb-1"><LayoutGrid size={14} className="text-purple-500" /></div>
                  <span className="text-[10px]">Kanban view</span>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : viewMode==="kanban" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {STATUSES.map(status=>(
            <div key={status} className="rounded-xl p-3 space-y-2" style={{background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.08)"}}>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 rounded-full" style={{background:STATUS_COLORS[status]}}/>
                <span className="text-xs font-semibold text-foreground">{STATUS_LABELS[status]}</span>
                <span className="ml-auto text-xs text-muted-foreground">{filteredTasks.filter(t=>t.status===status).length}</span>
              </div>
              {filteredTasks.filter(t=>t.status===status).map(task=>{
                const isOverdue=task.dueDate&&new Date(task.dueDate)<new Date()&&task.status!=="completed";
                return (
                  <div key={task.id} className="rounded-lg p-2.5 text-xs space-y-1" style={{background:"rgba(255,255,255,0.05)",border:`1px solid ${isOverdue?"rgba(255,71,87,0.4)":"rgba(255,255,255,0.08)"}`}}>
                    <div className="font-medium text-foreground leading-tight">{task.name}</div>
                    {task.assignee&&<div className="text-muted-foreground">{task.assignee}</div>}
                    {task.dueDate&&<div className={`flex items-center gap-1 ${isOverdue?"text-red-400":"text-muted-foreground"}`}>
                      {isOverdue&&<AlertCircle className="w-3 h-3"/>}
                      Due {new Date(task.dueDate).toLocaleDateString()}
                    </div>}
                    <button onClick={()=>updateMut.mutate({id:task.id,status:status==="completed"?"not_started":"completed"})} className="text-xs text-muted-foreground hover:text-foreground transition-colors">
                      {status==="completed"?"↩ Reopen":"✓ Complete"}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-2">
          {filteredTasks.map(task => {
            const isOverdue=task.dueDate&&new Date(task.dueDate)<new Date()&&task.status!=="completed";
            const isDueToday=task.dueDate&&new Date(task.dueDate).toDateString()===new Date().toDateString()&&task.status!=="completed";
            return (
            <div key={task.id} className="rounded-xl p-4 flex items-center gap-4" style={{ background: "rgba(255,255,255,0.04)", border: `1px solid ${isOverdue?"rgba(255,71,87,0.35)":isDueToday?"rgba(255,165,2,0.35)":"rgba(255,255,255,0.08)"}` }}>
              <input type="checkbox" className="shrink-0 w-4 h-4 accent-purple-500" checked={selected.has(task.id)} onChange={e=>{const s=new Set(selected);e.target.checked?s.add(task.id):s.delete(task.id);setSelected(s);}}/>
              <div className="w-2 h-2 rounded-full shrink-0" style={{ background: STATUS_COLORS[task.status ?? "not_started"] }} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-sm text-foreground">{task.name}</span>
                  {task.assignee && <span className="text-xs text-muted-foreground">{task.assignee}</span>}
                  {task.areaOfFocus && <Badge variant="outline" className="text-xs">{task.areaOfFocus}</Badge>}
                  {task.priority && <span className="text-xs font-semibold px-1.5 py-0.5 rounded" style={{ background: `${PRIORITY_COLORS[task.priority]}22`, color: PRIORITY_COLORS[task.priority] }}>{task.priority}</span>}
                  {task.dueDate && <span className={`flex items-center gap-1 text-xs ${isOverdue?"text-red-400 font-semibold":isDueToday?"text-amber-400 font-semibold":"text-muted-foreground"}`}>
                    {isOverdue&&<AlertCircle className="w-3 h-3"/>}Due {new Date(task.dueDate).toLocaleDateString()}
                  </span>}
                </div>
                {task.notes && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{task.notes}</p>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Select value={task.status ?? "not_started"} onValueChange={v => updateMut.mutate({ id: task.id, status: v as typeof STATUSES[number] })}>
                  <SelectTrigger className="h-7 text-xs w-32" style={{ borderColor: `${STATUS_COLORS[task.status ?? "not_started"]}44`, color: STATUS_COLORS[task.status ?? "not_started"] }}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>{STATUSES.map(s => <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>)}</SelectContent>
                </Select>
                <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => deleteMut.mutate({ id: task.id })} aria-label="Delete task">
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
