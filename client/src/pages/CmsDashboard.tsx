import { useState, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Plus, Search, RefreshCw, Archive, Trash2, ChevronDown, ChevronUp, ExternalLink, Users, BarChart2, Calendar, FileText, Shield, Settings, Zap, Sparkles } from "lucide-react";
import { Link, useLocation } from "wouter";

const STATUS_COLORS: Record<string, string> = {
  new: "#8b949e",
  in_progress: "#1e90ff",
  in_review: "#ffa502",
  on_hold: "#ff4757",
  completed: "#2ed573",
};

const STATUS_LABELS: Record<string, string> = {
  new: "New",
  in_progress: "In Progress",
  in_review: "In Review",
  on_hold: "On Hold",
  completed: "Completed",
};

const PRIORITY_COLORS: Record<string, string> = {
  regular: "#8b949e",
  high: "#ff4757",
};

export default function CmsDashboard() {
  const { user } = useAuth();
  const utils = trpc.useUtils();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [regionFilter, setRegionFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [expandedCase, setExpandedCase] = useState<number | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState<number | null>(null);
  const [noteContent, setNoteContent] = useState("");
  const [noteType, setNoteType] = useState<"note" | "passdown" | "update" | "escalation">("note");

  const [smartAssignOpen, setSmartAssignOpen] = useState(false);
  const [smartAssignResult, setSmartAssignResult] = useState<{ analyst: string; reason: string } | null>(null);

  const [form, setForm] = useState({
    title: "",
    template: "",
    priority: "regular" as "regular" | "high",
    region: "EMEA" as "EMEA" | "APAC" | "MPK",
    analyst: "",
    analystEmail: "",
    reviewer: "",
    phc: "",
    ahc: "",
    notes: "",
    isMonitoring: false,
    isLis: false,
  });

  const { data: cases = [], isLoading, refetch } = trpc.cms.cases.list.useQuery({
    status: statusFilter !== "all" ? statusFilter as any : undefined,
    region: regionFilter !== "all" ? regionFilter as any : undefined,
    priority: priorityFilter !== "all" ? priorityFilter as any : undefined,
    search: search || undefined,
  });

  const { data: stats } = trpc.cms.cases.stats.useQuery({
    region: regionFilter !== "all" ? regionFilter as any : undefined,
  });

  const { data: templates = [] } = trpc.cms.templates.list.useQuery();

  const smartAssignMut = trpc.cms.admin.suggestAssignment.useMutation({
    onSuccess: (data) => {
      setSmartAssignResult(data);
      setForm(f => ({ ...f, analyst: data.analyst }));
    },
    onError: (e) => toast.error(`Smart Assign failed: ${e.message}`),
  });

  const createMut = trpc.cms.cases.create.useMutation({
    onSuccess: () => {
      toast.success("Case created");
      setCreateOpen(false);
      setForm({ title: "", template: "", priority: "regular", region: "EMEA", analyst: "", analystEmail: "", reviewer: "", phc: "", ahc: "", notes: "", isMonitoring: false, isLis: false });
      utils.cms.cases.list.invalidate();
      utils.cms.cases.stats.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMut = trpc.cms.cases.update.useMutation({
    onSuccess: () => {
      toast.success("Case updated");
      utils.cms.cases.list.invalidate();
      utils.cms.cases.stats.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const archiveMut = trpc.cms.cases.archive.useMutation({
    onSuccess: () => {
      toast.success("Case archived");
      utils.cms.cases.list.invalidate();
      utils.cms.cases.stats.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMut = trpc.cms.cases.delete.useMutation({
    onSuccess: () => {
      toast.success("Case deleted");
      utils.cms.cases.list.invalidate();
      utils.cms.cases.stats.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const addNoteMut = trpc.cms.notes.add.useMutation({
    onSuccess: () => {
      toast.success("Note added");
      setNoteOpen(null);
      setNoteContent("");
    },
    onError: (e) => toast.error(e.message),
  });

  const [, navigate] = useLocation();
  const pendingEscalateCaseIdRef = useRef<number | null>(null);
  const escalateToRazorMut = trpc.razor.createOsintEntry.useMutation({
    onSuccess: (data) => {
      // Store the RAZOR entry ID on the case for persistent linking
      if (data.id && pendingEscalateCaseIdRef.current !== null) {
        updateMut.mutate({ id: pendingEscalateCaseIdRef.current, razorEntryId: data.id });
        pendingEscalateCaseIdRef.current = null;
      }
      toast.success("Case escalated to RAZOR — redirecting…");
      setTimeout(() => navigate("/razor"), 1200);
    },
    onError: (e) => { pendingEscalateCaseIdRef.current = null; toast.error(e.message); },
  });

  function handleEscalateToRazor(c: typeof cases[0]) {
    pendingEscalateCaseIdRef.current = c.id;
    escalateToRazorMut.mutate({
      monitorId: "IDC",
      title: `[CMS] ${c.caseRef}: ${c.title}`,
      summary: `Case escalated from CMS. Analyst: ${c.analyst ?? "Unassigned"}. Region: ${c.region ?? "Unknown"}. Status: ${c.status ?? "new"}.${c.notes ? ` Notes: ${c.notes}` : ""}`,
      region: c.region ?? undefined,
      severity: c.priority === "high" ? "high" : "medium",
      category: c.template ?? undefined,
      escalated: true,
    });
  }

  const { data: notes = [] } = trpc.cms.notes.list.useQuery(
    { caseId: expandedCase! },
    { enabled: expandedCase !== null }
  );

  function handleCreate() {
    if (!form.title.trim()) return toast.error("Title required");
    createMut.mutate({
      title: form.title,
      template: form.template || undefined,
      priority: form.priority,
      region: form.region,
      analyst: form.analyst || undefined,
      analystEmail: form.analystEmail || undefined,
      reviewer: form.reviewer || undefined,
      phc: form.phc ? parseFloat(form.phc) : undefined,
      ahc: form.ahc ? parseFloat(form.ahc) : undefined,
      notes: form.notes || undefined,
      isMonitoring: form.isMonitoring,
      isLis: form.isLis,
    });
  }

  return (
    <div className="min-h-screen bg-[#0d1117] text-white p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">IIC Case Management</h1>
          <p className="text-sm text-gray-400 mt-0.5">Track, assign, and manage investigation cases</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/cms/team">
            <Button variant="outline" size="sm" className="border-gray-700 text-gray-300 hover:text-white bg-transparent">
              <Users size={14} className="mr-1.5" /> Team
            </Button>
          </Link>
          <Link href="/cms/archive">
            <Button variant="outline" size="sm" className="border-gray-700 text-gray-300 hover:text-white bg-transparent">
              <Archive size={14} className="mr-1.5" /> Archive
            </Button>
          </Link>
          <Link href="/cms/pto">
            <Button variant="outline" size="sm" className="border-gray-700 text-gray-300 hover:text-white bg-transparent">
              <Calendar size={14} className="mr-1.5" /> PTO
            </Button>
          </Link>
          <Link href="/cms/som">
            <Button variant="outline" size="sm" className="border-gray-700 text-gray-300 hover:text-white bg-transparent">
              <Shield size={14} className="mr-1.5" /> SOM
            </Button>
          </Link>
          <Link href="/cms/analyst">
            <Button variant="outline" size="sm" className="border-gray-700 text-gray-300 hover:text-white bg-transparent">
              <BarChart2 size={14} className="mr-1.5" /> My Portal
            </Button>
          </Link>
          <Link href="/cms/admin">
            <Button variant="outline" size="sm" className="border-gray-700 text-gray-300 hover:text-white bg-transparent">
              <Settings size={14} className="mr-1.5" /> Admin
            </Button>
          </Link>
          <Button size="sm" onClick={() => setCreateOpen(true)} className="bg-[#1e90ff] hover:bg-[#1a7fd4] text-white">
            <Plus size={14} className="mr-1.5" /> New Case
          </Button>
        </div>
      </div>

      {/* Stats Bar */}
      {stats && (
        <div className="grid grid-cols-6 gap-3 mb-6">
          {[
            { label: "Total", value: stats.total, color: "#8b949e" },
            { label: "New", value: stats.new, color: STATUS_COLORS.new },
            { label: "In Progress", value: stats.in_progress, color: STATUS_COLORS.in_progress },
            { label: "In Review", value: stats.in_review, color: STATUS_COLORS.in_review },
            { label: "On Hold", value: stats.on_hold, color: STATUS_COLORS.on_hold },
            { label: "Hi-Pri", value: stats.highPriority, color: PRIORITY_COLORS.high },
          ].map(s => (
            <div key={s.label} className="bg-[#161b22] border border-[#30363d] rounded-lg p-3 text-center">
              <div className="text-2xl font-bold" style={{ color: s.color }}>{s.value}</div>
              <div className="text-xs text-gray-400 mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Search cases..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 bg-[#161b22] border-[#30363d] text-white placeholder:text-gray-500 h-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36 bg-[#161b22] border-[#30363d] text-gray-300 h-9">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent className="bg-[#161b22] border-[#30363d]">
            <SelectItem value="all">All Statuses</SelectItem>
            {Object.entries(STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={regionFilter} onValueChange={setRegionFilter}>
          <SelectTrigger className="w-28 bg-[#161b22] border-[#30363d] text-gray-300 h-9">
            <SelectValue placeholder="Region" />
          </SelectTrigger>
          <SelectContent className="bg-[#161b22] border-[#30363d]">
            <SelectItem value="all">All Regions</SelectItem>
            {["EMEA", "APAC", "MPK"].map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-28 bg-[#161b22] border-[#30363d] text-gray-300 h-9">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent className="bg-[#161b22] border-[#30363d]">
            <SelectItem value="all">All Priority</SelectItem>
            <SelectItem value="regular">Regular</SelectItem>
            <SelectItem value="high">High</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="border-[#30363d] text-gray-400 hover:text-white bg-transparent h-9">
          <RefreshCw size={14} />
        </Button>
      </div>

      {/* Cases List */}
      <div className="space-y-2">
        {isLoading && <div className="text-center py-8 text-gray-400">Loading cases...</div>}
        {!isLoading && cases.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <FileText size={32} className="mx-auto mb-3 opacity-40" />
            <p>No cases found. Create one to get started.</p>
          </div>
        )}
        {cases.map(c => (
          <div key={c.id} className="bg-[#161b22] border border-[#30363d] rounded-lg overflow-hidden">
            <div
              className="flex items-center gap-3 p-3 cursor-pointer hover:bg-[#1c2128] transition-colors"
              onClick={() => setExpandedCase(expandedCase === c.id ? null : c.id)}
            >
              {/* Status dot */}
              <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: STATUS_COLORS[c.status ?? "new"] }} />

              {/* Case ref */}
              <span className="text-xs font-mono text-gray-400 w-28 flex-shrink-0">{c.caseRef}</span>

              {/* Title */}
              <span className="flex-1 text-sm font-medium text-white truncate">{c.title}</span>

              {/* Badges */}
              <div className="flex items-center gap-2 flex-shrink-0">
                {c.priority === "high" && (
                  <Badge className="text-xs h-5 px-1.5 bg-red-500/20 text-red-400 border-red-500/30">HI-PRI</Badge>
                )}
                {c.isMonitoring && (
                  <Badge className="text-xs h-5 px-1.5 bg-blue-500/20 text-blue-400 border-blue-500/30">MON</Badge>
                )}
                {c.isLis && (
                  <Badge className="text-xs h-5 px-1.5 bg-purple-500/20 text-purple-400 border-purple-500/30">LIS</Badge>
                )}
                {c.razorEntryId && (
                  <Badge
                    className="text-xs h-5 px-1.5 bg-orange-500/20 text-orange-400 border-orange-500/30 cursor-pointer hover:bg-orange-500/30"
                    onClick={(e) => { e.stopPropagation(); navigate("/razor"); }}
                    title={`View RAZOR entry #${c.razorEntryId}`}
                  >
                    <Zap size={9} className="mr-0.5" /> RAZOR
                  </Badge>
                )}
                <Badge className="text-xs h-5 px-1.5" style={{ background: `${STATUS_COLORS[c.status ?? "new"]}22`, color: STATUS_COLORS[c.status ?? "new"], borderColor: `${STATUS_COLORS[c.status ?? "new"]}44` }}>
                  {STATUS_LABELS[c.status ?? "new"]}
                </Badge>
                <span className="text-xs text-gray-500 w-12 text-center">{c.region}</span>
                {c.analyst && <span className="text-xs text-gray-400 w-24 truncate">{c.analyst}</span>}
                {c.phc != null && c.phc > 0 && <span className="text-xs text-gray-500 w-16 text-right">{c.phc}h PHC</span>}
              </div>

              {expandedCase === c.id ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
            </div>

            {/* Expanded detail */}
            {expandedCase === c.id && (
              <div className="border-t border-[#30363d] p-4 bg-[#0d1117]">
                <div className="grid grid-cols-3 gap-4 mb-4">
                  <div>
                    <Label className="text-xs text-gray-500">Status</Label>
                    <Select value={c.status ?? "new"} onValueChange={v => updateMut.mutate({ id: c.id, status: v as any })}>
                      <SelectTrigger className="mt-1 h-8 bg-[#161b22] border-[#30363d] text-gray-300 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-[#161b22] border-[#30363d]">
                        {Object.entries(STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v} className="text-xs">{l}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Priority</Label>
                    <Select value={c.priority ?? "regular"} onValueChange={v => updateMut.mutate({ id: c.id, priority: v as any })}>
                      <SelectTrigger className="mt-1 h-8 bg-[#161b22] border-[#30363d] text-gray-300 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-[#161b22] border-[#30363d]">
                        <SelectItem value="regular" className="text-xs">Regular</SelectItem>
                        <SelectItem value="high" className="text-xs">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Template</Label>
                    <p className="text-sm text-gray-300 mt-1">{c.template ?? "—"}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Analyst</Label>
                    <p className="text-sm text-gray-300 mt-1">{c.analyst ?? "—"}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Reviewer</Label>
                    <p className="text-sm text-gray-300 mt-1">{c.reviewer ?? "—"}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">PHC / AHC</Label>
                    <p className="text-sm text-gray-300 mt-1">{c.phc ?? 0}h / {c.ahc ?? 0}h</p>
                  </div>
                  {c.notes && (
                    <div className="col-span-3">
                      <Label className="text-xs text-gray-500">Notes</Label>
                      <p className="text-sm text-gray-300 mt-1 whitespace-pre-wrap">{c.notes}</p>
                    </div>
                  )}
                </div>

                {/* Notes */}
                <div className="mb-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Activity Log</span>
                    <Button size="sm" variant="outline" className="h-6 text-xs border-[#30363d] text-gray-400 hover:text-white bg-transparent" onClick={() => setNoteOpen(c.id)}>
                      + Add Note
                    </Button>
                  </div>
                  {notes.length === 0 && <p className="text-xs text-gray-600 italic">No notes yet.</p>}
                  {notes.map(n => (
                    <div key={n.id} className="flex gap-2 mb-2">
                      <div className="w-1 rounded-full bg-[#30363d] flex-shrink-0" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-gray-300">{n.authorName ?? "Unknown"}</span>
                          {n.type && <Badge variant="outline" className="text-xs h-4 px-1">{n.type}</Badge>}
                          <span className="text-xs text-gray-600">{new Date(n.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="text-xs text-gray-400 mt-0.5">{n.content}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-2 border-t border-[#30363d]">
                  {c.status === "completed" && (
                    <Button size="sm" variant="outline" className="h-7 text-xs border-[#30363d] text-gray-400 hover:text-white bg-transparent" onClick={() => archiveMut.mutate({ id: c.id })}>
                      <Archive size={12} className="mr-1" /> Archive
                    </Button>
                  )}
                  {c.razorEntryId ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs border-orange-500/40 text-orange-400 hover:bg-orange-900/20 bg-transparent"
                      onClick={() => navigate("/razor")}
                    >
                      <Zap size={12} className="mr-1" /> View in RAZOR #{c.razorEntryId}
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs border-orange-900/50 text-orange-400 hover:bg-orange-900/20 bg-transparent"
                      disabled={escalateToRazorMut.isPending}
                      onClick={() => {
                        if (confirm(`Escalate "${c.caseRef}" to RAZOR Intelligence? This will create a new OSINT entry.`)) {
                          handleEscalateToRazor(c);
                        }
                      }}
                    >
                      <Zap size={12} className="mr-1" /> Escalate to RAZOR
                    </Button>
                  )}
                  <Button size="sm" variant="outline" className="h-7 text-xs border-red-900/50 text-red-400 hover:bg-red-900/20 bg-transparent ml-auto" onClick={() => {
                    if (confirm(`Delete case ${c.caseRef}?`)) deleteMut.mutate({ id: c.id });
                  }}>
                    <Trash2 size={12} className="mr-1" /> Delete
                  </Button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Create Case Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="bg-[#161b22] border-[#30363d] text-white max-w-lg">
          <DialogHeader>
            <DialogTitle>New Case</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <Label className="text-xs text-gray-400">Title *</Label>
              <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Case title" className="mt-1 bg-[#0d1117] border-[#30363d] text-white" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-gray-400">Template</Label>
                <Select value={form.template} onValueChange={v => {
                  const tpl = templates.find(t => t.name === v);
                  setForm(f => ({ ...f, template: v, phc: tpl?.defaultPhc?.toString() ?? f.phc, ahc: f.ahc }));
                }}>
                  <SelectTrigger className="mt-1 bg-[#0d1117] border-[#30363d] text-gray-300">
                    <SelectValue placeholder="Select template" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#161b22] border-[#30363d]">
                    {templates.map(t => <SelectItem key={t.id} value={t.name}>{t.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-gray-400">Region *</Label>
                <Select value={form.region} onValueChange={v => setForm(f => ({ ...f, region: v as any }))}>
                  <SelectTrigger className="mt-1 bg-[#0d1117] border-[#30363d] text-gray-300">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#161b22] border-[#30363d]">
                    {["EMEA", "APAC", "MPK"].map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-gray-400">Analyst</Label>
                <div className="flex gap-1.5 mt-1">
                  <Input value={form.analyst} onChange={e => setForm(f => ({ ...f, analyst: e.target.value }))} placeholder="Name" className="bg-[#0d1117] border-[#30363d] text-white" />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="border-purple-700 text-purple-400 hover:bg-purple-900/20 bg-transparent px-2 flex-shrink-0"
                    disabled={smartAssignMut.isPending || !form.title}
                    title="AI Smart Assign"
                    onClick={() => smartAssignMut.mutate({ title: form.title, template: form.template || undefined, region: form.region })}
                  >
                    {smartAssignMut.isPending ? <RefreshCw size={12} className="animate-spin" /> : <Sparkles size={12} />}
                  </Button>
                </div>
                {smartAssignResult && (
                  <p className="text-xs text-purple-400 mt-1 leading-tight">
                    <Sparkles size={10} className="inline mr-1" />{smartAssignResult.reason}
                  </p>
                )}
              </div>
              <div>
                <Label className="text-xs text-gray-400">Reviewer</Label>
                <Input value={form.reviewer} onChange={e => setForm(f => ({ ...f, reviewer: e.target.value }))} placeholder="Name" className="mt-1 bg-[#0d1117] border-[#30363d] text-white" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs text-gray-400">Priority</Label>
                <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v as any }))}>
                  <SelectTrigger className="mt-1 bg-[#0d1117] border-[#30363d] text-gray-300">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#161b22] border-[#30363d]">
                    <SelectItem value="regular">Regular</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-gray-400">PHC (hrs)</Label>
                <Input type="number" value={form.phc} onChange={e => setForm(f => ({ ...f, phc: e.target.value }))} placeholder="0" className="mt-1 bg-[#0d1117] border-[#30363d] text-white" />
              </div>
              <div>
                <Label className="text-xs text-gray-400">AHC (hrs)</Label>
                <Input type="number" value={form.ahc} onChange={e => setForm(f => ({ ...f, ahc: e.target.value }))} placeholder="0" className="mt-1 bg-[#0d1117] border-[#30363d] text-white" />
              </div>
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
                <input type="checkbox" checked={form.isMonitoring} onChange={e => setForm(f => ({ ...f, isMonitoring: e.target.checked }))} className="rounded" />
                Monitoring
              </label>
              <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
                <input type="checkbox" checked={form.isLis} onChange={e => setForm(f => ({ ...f, isLis: e.target.checked }))} className="rounded" />
                LIS
              </label>
            </div>
            <div>
              <Label className="text-xs text-gray-400">Notes</Label>
              <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Initial notes..." rows={3} className="mt-1 bg-[#0d1117] border-[#30363d] text-white" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)} className="border-[#30363d] text-gray-400 bg-transparent">Cancel</Button>
              <Button onClick={handleCreate} disabled={createMut.isPending} className="bg-[#1e90ff] hover:bg-[#1a7fd4] text-white">
                {createMut.isPending ? "Creating..." : "Create Case"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Note Dialog */}
      <Dialog open={noteOpen !== null} onOpenChange={open => !open && setNoteOpen(null)}>
        <DialogContent className="bg-[#161b22] border-[#30363d] text-white">
          <DialogHeader>
            <DialogTitle>Add Note</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <Label className="text-xs text-gray-400">Type</Label>
              <Select value={noteType} onValueChange={v => setNoteType(v as any)}>
                <SelectTrigger className="mt-1 bg-[#0d1117] border-[#30363d] text-gray-300">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#161b22] border-[#30363d]">
                  {["note", "passdown", "update", "escalation"].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-gray-400">Content</Label>
              <Textarea value={noteContent} onChange={e => setNoteContent(e.target.value)} placeholder="Note content..." rows={4} className="mt-1 bg-[#0d1117] border-[#30363d] text-white" />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setNoteOpen(null)} className="border-[#30363d] text-gray-400 bg-transparent">Cancel</Button>
              <Button onClick={() => {
                if (!noteContent.trim() || noteOpen === null) return;
                addNoteMut.mutate({ caseId: noteOpen, content: noteContent, type: noteType });
              }} disabled={addNoteMut.isPending} className="bg-[#1e90ff] hover:bg-[#1a7fd4] text-white">
                {addNoteMut.isPending ? "Adding..." : "Add Note"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
