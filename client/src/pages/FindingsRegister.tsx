import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { useSearch } from "wouter";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Search, Plus, Filter, BarChart2, AlertTriangle, CheckCircle2,
  Clock, XCircle, ChevronDown, ChevronRight, Loader2, Shield,
  FileText, Download, Copy, RefreshCw
} from "lucide-react";

const SEVERITY_COLORS: Record<string, string> = {
  minor: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  major: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  critical: "bg-red-500/20 text-red-400 border-red-500/30",
};

const STATUS_COLORS: Record<string, string> = {
  open: "bg-red-500/15 text-red-400 border-red-500/30",
  in_progress: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  closed: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  open: <XCircle size={12} />,
  in_progress: <Clock size={12} />,
  closed: <CheckCircle2 size={12} />,
};

const STANDARDS = ["ISO 27001", "ISO 27009", "DORA", "GDPR", "NIST", "SOX", "ITIL"] as const;

export default function FindingsRegister() {
  const searchStr = useSearch();
  const [search, setSearch] = useState("");
  const [standardFilter, setStandardFilter] = useState<string>(() => {
    const params = new URLSearchParams(searchStr);
    const std = params.get("standard");
    return std && STANDARDS.includes(std as any) ? std : "all";
  });
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [auditFilter, setAuditFilter] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);

  const auditsQuery = trpc.isoAudit.listAudits.useQuery();
  const audits = auditsQuery.data ?? [];

  // Load findings for all audits (or the selected one)
  const selectedAuditId = auditFilter !== "all" ? parseInt(auditFilter) : null;

  // We'll load findings for the selected audit, or for the first few audits if "all"
  const auditIds = useMemo(() => {
    if (selectedAuditId) return [selectedAuditId];
    return audits.slice(0, 20).map(a => a.id);
  }, [selectedAuditId, audits]);

  // Load findings for each audit
  const findingsQueries = auditIds.map(id =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    trpc.isoAudit.listFindings.useQuery({ auditId: id })
  );

  const allFindings = useMemo(() => {
    const results: any[] = [];
    for (const q of findingsQueries) {
      if (q.data) results.push(...q.data);
    }
    return results;
  }, [findingsQueries.map(q => q.data)]);

  const isLoading = findingsQueries.some(q => q.isLoading) || auditsQuery.isLoading;

  // Apply filters
  const filtered = useMemo(() => {
    return allFindings.filter(f => {
      if (standardFilter !== "all" && f.standard !== standardFilter) return false;
      if (severityFilter !== "all" && f.severity !== severityFilter) return false;
      if (statusFilter !== "all" && f.status !== statusFilter) return false;
      if (search) {
        const s = search.toLowerCase();
        const matchTitle = f.title?.toLowerCase().includes(s);
        const matchRef = f.controlRef?.toLowerCase().includes(s);
        const matchDesc = f.description?.toLowerCase().includes(s);
        const matchOwner = f.owner?.toLowerCase().includes(s);
        if (!matchTitle && !matchRef && !matchDesc && !matchOwner) return false;
      }
      return true;
    });
  }, [allFindings, standardFilter, severityFilter, statusFilter, search]);

  // Stats
  const stats = useMemo(() => {
    const total = filtered.length;
    const open = filtered.filter(f => f.status === "open").length;
    const inProgress = filtered.filter(f => f.status === "in_progress").length;
    const closed = filtered.filter(f => f.status === "closed").length;
    const critical = filtered.filter(f => f.severity === "critical").length;
    const major = filtered.filter(f => f.severity === "major").length;
    const overdue = filtered.filter(f => f.dueDate && new Date(f.dueDate) < new Date() && f.status !== "closed").length;
    return { total, open, inProgress, closed, critical, major, overdue };
  }, [filtered]);

  // Group by standard
  const groupedByStandard = useMemo(() => {
    const groups: Record<string, any[]> = {};
    for (const f of filtered) {
      const std = f.standard ?? "Unspecified";
      if (!groups[std]) groups[std] = [];
      groups[std].push(f);
    }
    return groups;
  }, [filtered]);

  const utils = trpc.useUtils();
  const updateMut = trpc.isoAudit.updateFinding.useMutation({
    onSuccess: () => {
      for (const id of auditIds) utils.isoAudit.listFindings.invalidate({ auditId: id });
      toast.success("Finding updated");
      setEditingId(null);
    },
    onError: (e) => toast.error(e.message),
  });

  // Create finding form
  const [createForm, setCreateForm] = useState({
    auditId: "",
    controlRef: "",
    controlTitle: "",
    title: "",
    description: "",
    severity: "minor" as string,
    status: "open" as string,
    standard: "ISO 27001" as string,
    owner: "",
    dueDate: "",
  });

  const createMut = trpc.isoAudit.createFinding.useMutation({
    onSuccess: () => {
      for (const id of auditIds) utils.isoAudit.listFindings.invalidate({ auditId: id });
      toast.success("Finding created");
      setCreateOpen(false);
      setCreateForm({ auditId: "", controlRef: "", controlTitle: "", title: "", description: "", severity: "minor", status: "open", standard: "ISO 27001", owner: "", dueDate: "" });
    },
    onError: (e) => toast.error(e.message),
  });

  // Edit form state
  const [editForm, setEditForm] = useState<any>({});

  const handleStartEdit = (f: any) => {
    setEditingId(f.id);
    setEditForm({
      severity: f.severity ?? "minor",
      status: f.status ?? "open",
      owner: f.owner ?? "",
      description: f.description ?? "",
    });
  };

  // Export as CSV
  const exportCsv = () => {
    const headers = ["Control Ref", "Title", "Standard", "Severity", "Status", "Owner", "Due Date", "Description"];
    const rows = filtered.map(f => [
      f.controlRef ?? "", f.title ?? "", f.standard ?? "", f.severity ?? "",
      f.status ?? "", f.owner ?? "", f.dueDate ?? "", (f.description ?? "").replace(/"/g, '""'),
    ]);
    const csv = [headers.join(","), ...rows.map(r => r.map(c => `"${c}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `findings-register-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} findings`);
  };

  const auditNameMap = useMemo(() => {
    const m: Record<number, string> = {};
    for (const a of audits) m[a.id] = a.title;
    return m;
  }, [audits]);

  return (
    <div className="min-h-screen p-6 space-y-6" style={{ background: "var(--background)" }}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Shield size={20} className="text-primary" />
            Findings Register
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Cross-framework view of all audit findings — NIST, ISO, SOX, ITIL, DORA, GDPR
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv} className="gap-1">
            <Download size={14} /> Export CSV
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)} className="gap-1">
            <Plus size={14} /> Log Finding
          </Button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: "Total", value: stats.total, icon: <FileText size={14} />, color: "text-foreground" },
          { label: "Open", value: stats.open, icon: <XCircle size={14} />, color: "text-red-400" },
          { label: "In Progress", value: stats.inProgress, icon: <Clock size={14} />, color: "text-blue-400" },
          { label: "Closed", value: stats.closed, icon: <CheckCircle2 size={14} />, color: "text-emerald-400" },
          { label: "Critical", value: stats.critical, icon: <AlertTriangle size={14} />, color: "text-red-500" },
          { label: "Major", value: stats.major, icon: <AlertTriangle size={14} />, color: "text-orange-400" },
          { label: "Overdue", value: stats.overdue, icon: <Clock size={14} />, color: "text-amber-400" },
        ].map(s => (
          <div key={s.label} className="rounded-lg p-3 text-center" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
            <div className={`flex items-center justify-center gap-1 text-xs ${s.color} mb-1`}>
              {s.icon} {s.label}
            </div>
            <div className={`text-lg font-bold ${s.color}`}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search findings..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 h-8 text-xs"
          />
        </div>
        <Select value={auditFilter} onValueChange={setAuditFilter}>
          <SelectTrigger className="h-8 text-xs w-44"><SelectValue placeholder="Audit Cycle" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Audits</SelectItem>
            {audits.map(a => (
              <SelectItem key={a.id} value={String(a.id)}>{a.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={standardFilter} onValueChange={setStandardFilter}>
          <SelectTrigger className="h-8 text-xs w-32"><SelectValue placeholder="Standard" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Standards</SelectItem>
            {STANDARDS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={severityFilter} onValueChange={setSeverityFilter}>
          <SelectTrigger className="h-8 text-xs w-28"><SelectValue placeholder="Severity" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
            <SelectItem value="major">Major</SelectItem>
            <SelectItem value="minor">Minor</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-8 text-xs w-28"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="closed">Closed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Findings list grouped by standard */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={20} className="animate-spin text-muted-foreground" />
          <span className="ml-2 text-sm text-muted-foreground">Loading findings...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 rounded-xl border border-dashed border-border" style={{ background: "var(--card)" }}>
          <Shield size={32} className="mx-auto mb-3 text-muted-foreground opacity-40" />
          <p className="text-sm text-muted-foreground font-medium">No findings match your filters</p>
          <p className="text-xs text-muted-foreground mt-1">Adjust filters or log a new finding</p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(groupedByStandard).sort().map(([std, findings]) => (
            <div key={std} className="rounded-xl overflow-hidden" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
              <div className="flex items-center justify-between px-4 py-2.5" style={{ background: "rgba(255,255,255,0.03)" }}>
                <div className="flex items-center gap-2">
                  <Shield size={14} className="text-primary" />
                  <span className="text-sm font-semibold text-foreground">{std}</span>
                  <Badge variant="outline" className="text-[10px]">{findings.length} finding{findings.length !== 1 ? "s" : ""}</Badge>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                  <span className="text-red-400">{findings.filter((f: any) => f.status === "open").length} open</span>
                  <span className="text-blue-400">{findings.filter((f: any) => f.status === "in_progress").length} in progress</span>
                  <span className="text-emerald-400">{findings.filter((f: any) => f.status === "closed").length} closed</span>
                </div>
              </div>
              <div className="divide-y divide-border">
                {findings.map((f: any) => (
                  <div key={f.id}>
                    <div
                      className="flex items-center gap-3 px-4 py-2.5 cursor-pointer hover:bg-accent/30 transition-colors"
                      onClick={() => setExpandedId(expandedId === f.id ? null : f.id)}
                    >
                      {expandedId === f.id ? <ChevronDown size={14} className="text-muted-foreground" /> : <ChevronRight size={14} className="text-muted-foreground" />}
                      <span className="text-xs font-mono text-primary w-20 shrink-0">{f.controlRef ?? "—"}</span>
                      <span className="text-xs font-medium text-foreground flex-1 truncate">{f.title || f.controlTitle || "Untitled finding"}</span>
                      {f.severity && (
                        <Badge variant="outline" className={`text-[10px] ${SEVERITY_COLORS[f.severity] ?? ""}`}>
                          {f.severity}
                        </Badge>
                      )}
                      {f.status && (
                        <Badge variant="outline" className={`text-[10px] gap-0.5 ${STATUS_COLORS[f.status] ?? ""}`}>
                          {STATUS_ICONS[f.status]} {f.status.replace("_", " ")}
                        </Badge>
                      )}
                      <span className="text-[10px] text-muted-foreground w-20 text-right shrink-0">{f.owner ?? "Unassigned"}</span>
                      {f.dueDate && (
                        <span className={`text-[10px] w-20 text-right shrink-0 ${new Date(f.dueDate) < new Date() && f.status !== "closed" ? "text-red-400 font-semibold" : "text-muted-foreground"}`}>
                          {new Date(f.dueDate).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    {expandedId === f.id && (
                      <div className="px-4 pb-3 pt-1 ml-8 space-y-2" style={{ background: "rgba(255,255,255,0.02)" }}>
                        {editingId === f.id ? (
                          <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <Label className="text-[10px]">Severity</Label>
                                <Select value={editForm.severity} onValueChange={v => setEditForm((p: any) => ({ ...p, severity: v }))}>
                                  <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="minor">Minor</SelectItem>
                                    <SelectItem value="major">Major</SelectItem>
                                    <SelectItem value="critical">Critical</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              <div>
                                <Label className="text-[10px]">Status</Label>
                                <Select value={editForm.status} onValueChange={v => setEditForm((p: any) => ({ ...p, status: v }))}>
                                  <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="open">Open</SelectItem>
                                    <SelectItem value="in_progress">In Progress</SelectItem>
                                    <SelectItem value="closed">Closed</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                            <div>
                              <Label className="text-[10px]">Owner</Label>
                              <Input value={editForm.owner} onChange={e => setEditForm((p: any) => ({ ...p, owner: e.target.value }))} className="h-7 text-xs" />
                            </div>
                            <div>
                              <Label className="text-[10px]">Description</Label>
                              <Textarea value={editForm.description} onChange={e => setEditForm((p: any) => ({ ...p, description: e.target.value }))} className="text-xs min-h-[60px]" />
                            </div>
                            <div className="flex gap-2">
                              <Button size="sm" className="h-7 text-xs" disabled={updateMut.isPending} onClick={() => {
                                const statusMap: Record<string, "Compliant" | "Partial" | "Non-Compliant" | "Not Applicable"> = { open: "Non-Compliant", in_progress: "Partial", closed: "Compliant" };
                                updateMut.mutate({ id: f.id, riskRating: editForm.severity === "critical" ? "Critical" : editForm.severity === "major" ? "High" : "Low", status: statusMap[editForm.status] ?? "Non-Compliant", findingNotes: editForm.description });
                              }}>
                                {updateMut.isPending ? <Loader2 size={12} className="animate-spin mr-1" /> : null}
                                Save
                              </Button>
                              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setEditingId(null)}>Cancel</Button>
                            </div>
                          </div>
                        ) : (
                          <>
                            {f.description && <p className="text-xs text-muted-foreground">{f.description}</p>}
                            <div className="flex items-center gap-4 text-[10px] text-muted-foreground">
                              <span>Audit: {auditNameMap[f.auditId] ?? `#${f.auditId}`}</span>
                              {f.controlTitle && <span>Control: {f.controlTitle}</span>}
                              {f.createdAt && <span>Logged: {new Date(f.createdAt).toLocaleDateString()}</span>}
                            </div>
                            <Button size="sm" variant="outline" className="h-6 text-[10px]" onClick={() => handleStartEdit(f)}>
                              Edit Finding
                            </Button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Finding Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm">Log New Finding</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Audit Cycle *</Label>
              <Select value={createForm.auditId} onValueChange={v => setCreateForm(p => ({ ...p, auditId: v }))}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select audit..." /></SelectTrigger>
                <SelectContent>
                  {audits.map(a => (
                    <SelectItem key={a.id} value={String(a.id)}>{a.title} ({a.standard})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Standard *</Label>
                <Select value={createForm.standard} onValueChange={v => setCreateForm(p => ({ ...p, standard: v }))}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["ISO 27001", "ISO 27009", "DORA", "GDPR"].map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Control Reference</Label>
                <Input value={createForm.controlRef} onChange={e => setCreateForm(p => ({ ...p, controlRef: e.target.value }))} placeholder="e.g. A.8.1" className="h-8 text-xs" />
              </div>
            </div>
            <div>
              <Label className="text-xs">Finding Title *</Label>
              <Input value={createForm.title} onChange={e => setCreateForm(p => ({ ...p, title: e.target.value }))} placeholder="Brief description of the finding" className="h-8 text-xs" />
            </div>
            <div>
              <Label className="text-xs">Description</Label>
              <Textarea value={createForm.description} onChange={e => setCreateForm(p => ({ ...p, description: e.target.value }))} placeholder="Detailed finding notes..." className="text-xs min-h-[80px]" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs">Severity</Label>
                <Select value={createForm.severity} onValueChange={v => setCreateForm(p => ({ ...p, severity: v }))}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="minor">Minor</SelectItem>
                    <SelectItem value="major">Major</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Owner</Label>
                <Input value={createForm.owner} onChange={e => setCreateForm(p => ({ ...p, owner: e.target.value }))} placeholder="Assignee" className="h-8 text-xs" />
              </div>
              <div>
                <Label className="text-xs">Due Date</Label>
                <Input type="date" value={createForm.dueDate} onChange={e => setCreateForm(p => ({ ...p, dueDate: e.target.value }))} className="h-8 text-xs" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button size="sm" disabled={!createForm.auditId || !createForm.title || createMut.isPending} onClick={() => {
                createMut.mutate({
                  auditId: parseInt(createForm.auditId),
                  controlRef: createForm.controlRef || "N/A",
                  controlDomain: createForm.standard,
                  controlTitle: createForm.title,
                  status: "Non-Compliant" as any,
                  standard: createForm.standard as any,
                  findingNotes: createForm.description,
                });
              }}>
                {createMut.isPending ? <Loader2 size={12} className="animate-spin mr-1" /> : <Plus size={12} className="mr-1" />}
                Log Finding
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
