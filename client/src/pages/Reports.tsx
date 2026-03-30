import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { FileText, Plus, Loader2, ExternalLink, Archive } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";

const REPORT_TYPES = ["orp", "ddrs", "era", "tra", "intel", "investigation", "other"] as const;
const STATUSES = ["draft", "in_review", "approved", "published", "archived"] as const;
const PRIORITIES = ["low", "medium", "high", "critical"] as const;
const ANALYSTS = ["Daryl Lim", "MichaelJohn Carroll", "Moses Crasto"];

const TYPE_COLORS: Record<string, string> = { orp: "#1e90ff", ddrs: "#9c5fff", era: "#ffa502", tra: "#ff4757", intel: "#2ed573", investigation: "#00d4ff", other: "#8b949e" };
const STATUS_COLORS: Record<string, string> = { draft: "#8b949e", in_review: "#ffa502", approved: "#2ed573", published: "#1e90ff", archived: "#444" };

export default function Reports() {
  const { user } = useAuth();
  const [addOpen, setAddOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [form, setForm] = useState({
    title: "", type: "investigation" as typeof REPORT_TYPES[number],
    subject: "", region: "", priority: "medium" as typeof PRIORITIES[number],
    summary: "", assignedTo: user?.name ?? "", docsUrl: ""
  });

  const { data: reports, refetch } = trpc.report.list.useQuery({
    type: typeFilter === "all" ? undefined : typeFilter,
    status: statusFilter === "all" ? undefined : statusFilter
  });
  const createMut = trpc.report.create.useMutation({
    onSuccess: () => {
      refetch();
      setAddOpen(false);
      setForm({ title: "", type: "investigation", subject: "", region: "", priority: "medium", summary: "", assignedTo: user?.name ?? "", docsUrl: "" });
      toast.success("Report created");
    }
  });
  const updateMut = trpc.report.update.useMutation({ onSuccess: () => { refetch(); toast.success("Report updated"); } });
  // Note: report router has no delete procedure - archive instead

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(30,144,255,0.15)", border: "1px solid rgba(30,144,255,0.3)" }}>
            <FileText className="w-5 h-5" style={{ color: "#1e90ff" }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Reports Dashboard</h1>
            <p className="text-xs text-muted-foreground">IIC investigation and intelligence reports</p>
          </div>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="sm" style={{ background: "linear-gradient(135deg,#1e90ff,#9c5fff)", border: "none" }}>
              <Plus className="w-4 h-4 mr-1" /> New Report
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>New Report</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Report title *" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              <div className="grid grid-cols-2 gap-2">
                <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v as typeof REPORT_TYPES[number] }))}>
                  <SelectTrigger><SelectValue placeholder="Type" /></SelectTrigger>
                  <SelectContent>{REPORT_TYPES.map(t => <SelectItem key={t} value={t}>{t.toUpperCase()}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v as typeof PRIORITIES[number] }))}>
                  <SelectTrigger><SelectValue placeholder="Priority" /></SelectTrigger>
                  <SelectContent>{PRIORITIES.map(p => <SelectItem key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</SelectItem>)}</SelectContent>
                </Select>
                <Input placeholder="Subject / entity" value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} />
                <Input placeholder="Region" value={form.region} onChange={e => setForm(f => ({ ...f, region: e.target.value }))} />
                <Select value={form.assignedTo} onValueChange={v => setForm(f => ({ ...f, assignedTo: v }))}>
                  <SelectTrigger><SelectValue placeholder="Assigned to" /></SelectTrigger>
                  <SelectContent>{ANALYSTS.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
                </Select>
                <Input placeholder="Google Docs URL" value={form.docsUrl} onChange={e => setForm(f => ({ ...f, docsUrl: e.target.value }))} />
              </div>
              <Textarea placeholder="Summary" rows={3} value={form.summary} onChange={e => setForm(f => ({ ...f, summary: e.target.value }))} />
              <Button className="w-full" disabled={!form.title || createMut.isPending} onClick={() => createMut.mutate(form)}>
                {createMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create Report"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Type stats */}
      <div className="grid grid-cols-7 gap-2">
        {REPORT_TYPES.map(t => (
          <div key={t} className="rounded-xl p-3 text-center cursor-pointer transition-all"
            style={{ background: typeFilter === t ? `${TYPE_COLORS[t]}22` : "rgba(255,255,255,0.04)", border: `1px solid ${typeFilter === t ? TYPE_COLORS[t] : "rgba(255,255,255,0.08)"}` }}
            onClick={() => setTypeFilter(typeFilter === t ? "all" : t)}>
            <div className="text-lg font-black font-mono" style={{ color: TYPE_COLORS[t] }}>{reports?.filter(r => r.type === t).length ?? 0}</div>
            <div className="text-xs text-muted-foreground mt-0.5 uppercase">{t}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40"><SelectValue placeholder="All statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map(s => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-36"><SelectValue placeholder="All types" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {REPORT_TYPES.map(t => <SelectItem key={t} value={t}>{t.toUpperCase()}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Report list */}
      {!reports ? (
        <div className="flex items-center justify-center h-32"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
      ) : reports.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <FileText className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No reports found. Create your first report above.</p>
        </div>
      ) : (
        <div className="grid gap-2">
          {reports.map(r => (
            <div key={r.id} className="rounded-xl p-4" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    {r.type && <span className="text-xs font-bold px-2 py-0.5 rounded" style={{ background: `${TYPE_COLORS[r.type] ?? "#8b949e"}22`, color: TYPE_COLORS[r.type] ?? "#8b949e" }}>{r.type.toUpperCase()}</span>}
                    <span className="font-semibold text-sm text-foreground">{r.title}</span>
                    {r.status && <span className="text-xs px-2 py-0.5 rounded" style={{ background: `${STATUS_COLORS[r.status] ?? "#8b949e"}22`, color: STATUS_COLORS[r.status] ?? "#8b949e" }}>{r.status.replace("_", " ")}</span>}
                    {r.priority && <Badge variant="outline" className="text-xs">{r.priority}</Badge>}
                    {r.region && <Badge variant="secondary" className="text-xs">{r.region}</Badge>}
                  </div>
                  {r.summary && <p className="text-xs text-muted-foreground line-clamp-2 mb-1">{r.summary}</p>}
                  <p className="text-xs text-muted-foreground">
                    {r.assignedTo && <span>{r.assignedTo} · </span>}
                    {r.updatedAt ? new Date(r.updatedAt).toLocaleDateString() : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {r.docsUrl && <a href={r.docsUrl} target="_blank" rel="noreferrer"><Button size="sm" variant="outline" className="h-7 text-xs"><ExternalLink className="w-3 h-3 mr-1" /> Docs</Button></a>}
                  <Select value={r.status ?? "draft"} onValueChange={v => updateMut.mutate({ id: r.id, status: v as typeof STATUSES[number] })}>
                    <SelectTrigger className="h-7 text-xs w-28"><SelectValue /></SelectTrigger>
                    <SelectContent>{STATUSES.map(s => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}</SelectContent>
                  </Select>
                  <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground" onClick={() => updateMut.mutate({ id: r.id, status: "archived" })} title="Archive"><Archive className="w-3 h-3" /></Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
