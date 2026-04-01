import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Briefcase, Plus, Loader2, MessageSquare, ChevronDown, ChevronRight } from "lucide-react";

const CASE_TYPES = ["monitoring", "investigation", "due_diligence", "era", "tra", "orp", "other"] as const;
const STATUSES = ["open", "in_progress", "pending_review", "closed", "archived"] as const;
const PRIORITIES = ["low", "medium", "high", "critical"] as const;
const NOTE_TYPES = ["note", "passdown", "update", "escalation"] as const;
const ANALYSTS = ["Daryl Lim", "MichaelJohn Carroll", "Moses Crasto"];

const STATUS_COLORS: Record<string, string> = { open: "#2ed573", in_progress: "#1e90ff", pending_review: "#ffa502", closed: "#8b949e", archived: "#444" };
const PRIORITY_COLORS: Record<string, string> = { low: "#2ed573", medium: "#ffa502", high: "#ff6b35", critical: "#ff4757" };
const TYPE_COLORS: Record<string, string> = { monitoring: "#1e90ff", investigation: "#9c5fff", due_diligence: "#ffa502", era: "#ff4757", tra: "#ff6b35", orp: "#2ed573", other: "#8b949e" };

export default function Cases() {
  const [selectedCase, setSelectedCase] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [expandedCase, setExpandedCase] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [form, setForm] = useState({ title: "", type: "investigation" as typeof CASE_TYPES[number], priority: "medium" as typeof PRIORITIES[number], region: "", assignedTo: "", description: "" });
  const [noteForm, setNoteForm] = useState({ content: "", type: "note" as typeof NOTE_TYPES[number] });

  const { data: caseList, refetch } = trpc.case.list.useQuery({
    status: statusFilter === "all" ? undefined : statusFilter,
    assignedTo: assigneeFilter === "all" ? undefined : assigneeFilter,
  });
  const filteredCases = caseList?.filter(c => priorityFilter === "all" || c.priority === priorityFilter);
  const { data: notes, refetch: refetchNotes } = trpc.case.getNotes.useQuery(
    { caseId: selectedCase! },
    { enabled: !!selectedCase }
  );

  const createMut = trpc.case.create.useMutation({
    onSuccess: (data) => {
      refetch();
      setAddOpen(false);
      setForm({ title: "", type: "investigation", priority: "medium", region: "", assignedTo: "", description: "" });
      toast.success(`Case created: ${data.caseRef}`);
    }
  });
  const updateMut = trpc.case.update.useMutation({ onSuccess: () => { refetch(); toast.success("Case updated"); } });
  const addNoteMut = trpc.case.addNote.useMutation({
    onSuccess: () => {
      refetchNotes();
      setNoteOpen(false);
      setNoteForm({ content: "", type: "note" });
      toast.success("Note added");
    }
  });

  const selectedCaseData = caseList?.find(c => c.id === selectedCase);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(156,95,255,0.15)", border: "1px solid rgba(156,95,255,0.3)" }}>
            <Briefcase className="w-5 h-5" style={{ color: "#9c5fff" }} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">IIC Case Management</h1>
            <p className="text-xs text-muted-foreground">Case assignment, tracking, and analyst queues</p>
          </div>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="sm" style={{ background: "linear-gradient(135deg,#9c5fff,#1e90ff)", border: "none" }}>
              <Plus className="w-4 h-4 mr-1" /> New Case
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>New Case</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Case title *" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              <div className="grid grid-cols-2 gap-2">
                <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v as typeof CASE_TYPES[number] }))}>
                  <SelectTrigger><SelectValue placeholder="Case type" /></SelectTrigger>
                  <SelectContent>{CASE_TYPES.map(t => <SelectItem key={t} value={t}>{t.replace("_", " ").toUpperCase()}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v as typeof PRIORITIES[number] }))}>
                  <SelectTrigger><SelectValue placeholder="Priority" /></SelectTrigger>
                  <SelectContent>{PRIORITIES.map(p => <SelectItem key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</SelectItem>)}</SelectContent>
                </Select>
                <Input placeholder="Region" value={form.region} onChange={e => setForm(f => ({ ...f, region: e.target.value }))} />
                <Select value={form.assignedTo} onValueChange={v => setForm(f => ({ ...f, assignedTo: v }))}>
                  <SelectTrigger><SelectValue placeholder="Assign to analyst" /></SelectTrigger>
                  <SelectContent>
                    {ANALYSTS.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Textarea placeholder="Description" rows={3} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              <Button className="w-full" disabled={!form.title || createMut.isPending} onClick={() => createMut.mutate(form)}>
                {createMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create Case"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Status summary */}
      <div className="grid grid-cols-5 gap-2">
        {STATUSES.map(s => (
          <div key={s} className="rounded-xl p-3 text-center cursor-pointer transition-all"
            style={{ background: statusFilter === s ? `${STATUS_COLORS[s]}22` : "rgba(255,255,255,0.04)", border: `1px solid ${statusFilter === s ? STATUS_COLORS[s] : "rgba(255,255,255,0.08)"}` }}
            onClick={() => setStatusFilter(statusFilter === s ? "all" : s)}>
            <div className="text-lg font-black font-mono" style={{ color: STATUS_COLORS[s] }}>{caseList?.filter(c => c.status === s).length ?? 0}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{s.replace("_", " ")}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-40"><SelectValue placeholder="All priorities" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priorities</SelectItem>
            {PRIORITIES.map(p => <SelectItem key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All analysts" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All analysts</SelectItem>
            {ANALYSTS.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-5 gap-4">
        {/* Case list */}
        <div className="col-span-3 space-y-2">
          {!filteredCases ? (
            <div className="flex items-center justify-center h-32"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
          ) : filteredCases.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Briefcase className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No cases found.</p>
            </div>
          ) : (
            filteredCases.map(c => (
              <div key={c.id}
                className="rounded-xl cursor-pointer transition-all"
                style={{ background: selectedCase === c.id ? "rgba(156,95,255,0.08)" : "rgba(255,255,255,0.04)", border: `1px solid ${selectedCase === c.id ? "rgba(156,95,255,0.4)" : "rgba(255,255,255,0.08)"}` }}
                onClick={() => setSelectedCase(c.id)}>
                <div className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        {c.type && <span className="text-xs font-bold px-1.5 py-0.5 rounded" style={{ background: `${TYPE_COLORS[c.type] ?? "#8b949e"}22`, color: TYPE_COLORS[c.type] ?? "#8b949e" }}>{c.type.replace("_", " ").toUpperCase()}</span>}
                        <span className="font-mono text-xs text-muted-foreground">{c.caseRef}</span>
                      </div>
                      <div className="font-semibold text-sm text-foreground mb-1">{c.title}</div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {c.status && <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: `${STATUS_COLORS[c.status] ?? "#8b949e"}22`, color: STATUS_COLORS[c.status] ?? "#8b949e" }}>{c.status.replace("_", " ")}</span>}
                        {c.priority && <span className="text-xs" style={{ color: PRIORITY_COLORS[c.priority] ?? "#8b949e" }}>● {c.priority}</span>}
                        {c.assignedTo && <span className="text-xs text-muted-foreground">{c.assignedTo}</span>}
                        {c.region && <Badge variant="secondary" className="text-xs">{c.region}</Badge>}
                        {c.createdAt && <span className="text-xs text-muted-foreground">{Math.floor((Date.now()-new Date(c.createdAt).getTime())/(1000*60*60*24))}d open</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {c.status !== "closed" && (
                        <button onClick={e=>{e.stopPropagation();updateMut.mutate({id:c.id,status:"closed"});}} className="text-xs px-1.5 py-0.5 rounded text-gray-500 hover:text-red-400 hover:bg-red-400/10 transition-colors" title="Close case">✕</button>
                      )}
                      <button onClick={e => { e.stopPropagation(); setExpandedCase(expandedCase === c.id ? null : c.id); }}>
                        {expandedCase === c.id ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                      </button>
                    </div>
                  </div>
                  {expandedCase === c.id && c.description && (
                    <p className="text-xs text-muted-foreground mt-2 pt-2 border-t border-border">{c.description}</p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Case detail panel */}
        <div className="col-span-2">
          {selectedCaseData ? (
            <div className="rounded-xl p-4 space-y-4 sticky top-4" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs text-muted-foreground">{selectedCaseData.caseRef}</span>
                  {selectedCaseData.priority && <span className="text-xs font-bold" style={{ color: PRIORITY_COLORS[selectedCaseData.priority] }}>● {selectedCaseData.priority.toUpperCase()}</span>}
                </div>
                <h2 className="font-bold text-foreground">{selectedCaseData.title}</h2>
              </div>

              {/* Update status */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</label>
                <Select value={selectedCaseData.status ?? "open"} onValueChange={v => updateMut.mutate({ id: selectedCaseData.id, status: v as typeof STATUSES[number] })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{STATUSES.map(s => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}</SelectContent>
                </Select>
              </div>

              {/* Assign */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Assigned To</label>
                <Select value={selectedCaseData.assignedTo ?? ""} onValueChange={v => updateMut.mutate({ id: selectedCaseData.id, assignedTo: v })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                  <SelectContent>{ANALYSTS.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
                </Select>
              </div>

              {/* Notes */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Notes & Passdowns</label>
                  <Dialog open={noteOpen} onOpenChange={setNoteOpen}>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline" className="h-6 text-xs px-2"><MessageSquare className="w-3 h-3 mr-1" /> Add</Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-md">
                      <DialogHeader><DialogTitle>Add Note</DialogTitle></DialogHeader>
                      <div className="space-y-3">
                        <Select value={noteForm.type} onValueChange={v => setNoteForm(f => ({ ...f, type: v as typeof NOTE_TYPES[number] }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>{NOTE_TYPES.map(t => <SelectItem key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</SelectItem>)}</SelectContent>
                        </Select>
                        <Textarea placeholder="Note content *" rows={4} value={noteForm.content} onChange={e => setNoteForm(f => ({ ...f, content: e.target.value }))} />
                        <Button className="w-full" disabled={!noteForm.content || addNoteMut.isPending} onClick={() => addNoteMut.mutate({ caseId: selectedCase!, ...noteForm })}>
                          {addNoteMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add Note"}
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {!notes ? (
                    <div className="flex items-center justify-center h-12"><Loader2 className="w-4 h-4 animate-spin text-muted-foreground" /></div>
                  ) : notes.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">No notes yet.</p>
                  ) : (
                    notes.map(n => (
                      <div key={n.id} className="rounded-lg p-2.5" style={{ background: "rgba(0,0,0,0.2)", border: "1px solid rgba(255,255,255,0.06)" }}>
                        <div className="flex items-center gap-2 mb-1">
                          {n.type && <Badge variant="outline" className="text-xs h-4">{n.type}</Badge>}
                          <span className="text-xs text-muted-foreground">{new Date(n.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="text-xs text-foreground">{n.content}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-48 rounded-xl" style={{ border: "1px dashed rgba(255,255,255,0.1)" }}>
              <div className="text-center text-muted-foreground">
                <Briefcase className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-xs">Select a case to view details</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
