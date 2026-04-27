import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { GuardrailConfirmDialog } from "@/components/GuardrailConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Plus, ChevronRight, Settings, AlertTriangle, ExternalLink,
  Layers, X, CheckCheck,
} from "lucide-react";
import { toast } from "sonner";
import { STALE_STANDARD } from "../../lib/queryConfig";

const MONITOR_OPTIONS = [
  { id: "cyber", label: "Cyber" }, { id: "financial", label: "Financial" },
  { id: "geopolitical", label: "Geopolitical" }, { id: "physical", label: "Physical" },
  { id: "insider", label: "Insider" }, { id: "reputational", label: "Reputational" },
  { id: "sanctions", label: "Sanctions" }, { id: "supply_chain", label: "Supply Chain" },
  { id: "darkweb", label: "Dark Web" },
];

const PRIORITY_COLORS: Record<string, string> = {
  low: "bg-gray-600 text-gray-200", medium: "bg-blue-600 text-blue-100",
  high: "bg-orange-600 text-orange-100", critical: "bg-red-600 text-red-100",
};

const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-600 text-green-100", paused: "bg-yellow-600 text-yellow-100",
  completed: "bg-blue-600 text-blue-100", cancelled: "bg-gray-600 text-gray-200",
};

export default function MonitoringGroupsView() {
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showAddEntry, setShowAddEntry] = useState(false);
  const [editingGroup, setEditingGroup] = useState<any>(null);
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [filterMonitor, setFilterMonitor] = useState<string>("");
  const [viewTab, setViewTab] = useState<"groups" | "analytics">("groups");
  const [analyticsDays, setAnalyticsDays] = useState(30);

  const { data: groups = [], refetch: refetchGroups } = trpc.monitoringGroups.list.useQuery(
    { ...(filterStatus ? { status: filterStatus as any } : {}), ...(filterMonitor ? { monitorId: filterMonitor } : {}) },
  );
  const { data: statsData } = trpc.monitoringGroups.stats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: analyticsData, isLoading: analyticsLoading } = trpc.monitoringGroups.getGroupAnalytics.useQuery(
    { days: analyticsDays }, { staleTime: STALE_STANDARD, enabled: viewTab === "analytics" });
  const { data: selectedGroup, refetch: refetchSelected } = trpc.monitoringGroups.get.useQuery(
    { id: selectedGroupId! }, { staleTime: STALE_STANDARD, enabled: !!selectedGroupId });

  const createMut = trpc.monitoringGroups.create.useMutation({ onSuccess: () => { refetchGroups(); setShowCreate(false); toast.success("Monitoring group created"); } });
  const updateMut = trpc.monitoringGroups.update.useMutation({ onSuccess: () => { refetchGroups(); refetchSelected(); setEditingGroup(null); toast.success("Updated"); } });
  const deleteMut = trpc.monitoringGroups.delete.useMutation({ onSuccess: () => { refetchGroups(); setSelectedGroupId(null); toast.success("Deleted"); } });
  const addEntryMut = trpc.monitoringGroups.addEntry.useMutation({ onSuccess: () => { refetchSelected(); setShowAddEntry(false); toast.success("Entry added"); } });
  const escalateEntryMut = trpc.monitoringGroups.escalateEntry.useMutation({ onSuccess: () => { refetchSelected(); toast.success("Escalated to requester/team"); } });
  const dismissEntryMut = trpc.monitoringGroups.dismissEntry.useMutation({ onSuccess: () => { refetchSelected(); toast.success("Dismissed"); } });
  const markReviewedMut = trpc.monitoringGroups.markReviewed.useMutation({ onSuccess: () => { refetchGroups(); refetchSelected(); toast.success("Marked as reviewed"); } });

  const [createForm, setCreateForm] = useState({
    name: "", description: "", monitorId: "", assignedAnalystName: "",
    linkedCaseRef: "", requesterName: "", requesterEmail: "", requesterDepartment: "",
    cadence: "continuous" as const, region: "", priority: "medium" as const, keywords: "", notes: "",
  });

  const [entryForm, setEntryForm] = useState({
    title: "", content: "", source: "", sentiment: "neutral" as const, severity: "medium" as const, analystNotes: "",
  });

  const [escalateEntryId, setEscalateEntryId] = useState<number | null>(null);
  const [escalateNotes, setEscalateNotes] = useState("");

  // ── Detail view ──
  if (selectedGroupId && selectedGroup) {
    return (
      <div className="space-y-4">
        {/* Back + header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <Button size="sm" variant="ghost" onClick={() => setSelectedGroupId(null)} className="text-muted-foreground">
              <ChevronRight size={14} className="rotate-180 mr-1" /> Back
            </Button>
            <div>
              <h2 className="text-lg font-bold text-foreground">{selectedGroup.name}</h2>
              <p className="text-xs text-muted-foreground">{selectedGroup.description || "No description"}</p>
            </div>
            <Badge className={STATUS_COLORS[selectedGroup.mg_status] || "bg-muted text-foreground"} >{selectedGroup.mg_status}</Badge>
            <Badge className={PRIORITY_COLORS[selectedGroup.mg_priority] || "bg-muted text-foreground"} >{selectedGroup.mg_priority}</Badge>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => markReviewedMut.mutate({ id: selectedGroupId })} className="text-xs">
              <CheckCheck size={12} className="mr-1" /> Mark Reviewed
            </Button>
            <Button size="sm" onClick={() => setShowAddEntry(true)} className="bg-blue-600 hover:bg-blue-500 text-foreground text-xs">
              <Plus size={12} className="mr-1" /> Add Entry
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditingGroup(selectedGroup)} className="text-xs text-muted-foreground">
              <Settings size={12} className="mr-1" /> Edit
            </Button>
          </div>
        </div>

        {/* Group info cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-card border border-border rounded-lg p-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Requester</p>
            <p className="text-sm font-semibold text-foreground mt-1">{selectedGroup.requesterName || "—"}</p>
            {selectedGroup.requesterEmail && <p className="text-[10px] text-muted-foreground">{selectedGroup.requesterEmail}</p>}
          </div>
          <div className="bg-card border border-border rounded-lg p-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Analyst</p>
            <p className="text-sm font-semibold text-foreground mt-1">{selectedGroup.assignedAnalystName || "Unassigned"}</p>
          </div>
          <div className="bg-card border border-border rounded-lg p-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Linked Case</p>
            <p className="text-sm font-semibold text-foreground mt-1">{selectedGroup.linkedCaseRef || "None"}</p>
          </div>
          <div className="bg-card border border-border rounded-lg p-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Last Reviewed</p>
            <p className="text-sm font-semibold text-foreground mt-1">{selectedGroup.lastReviewedAt ? new Date(selectedGroup.lastReviewedAt).toLocaleDateString() : "Never"}</p>
          </div>
        </div>

        {/* Keywords */}
        {selectedGroup.keywords && (
          <div className="bg-card border border-border rounded-lg p-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">Keywords</p>
            <div className="flex flex-wrap gap-1.5">
              {selectedGroup.keywords.split(",").map((kw: string, i: number) => (
                <Badge key={i} className="bg-muted text-foreground text-[10px]">{kw.trim()}</Badge>
              ))}
            </div>
          </div>
        )}

        {/* Entries list */}
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-3">Entries ({(selectedGroup.entries || []).length})</h3>
          {(selectedGroup.entries || []).length === 0 ? (
            <div className="bg-card border border-border rounded-lg p-8 text-center">
              <Layers size={24} className="mx-auto text-muted-foreground mb-2 opacity-40" />
              <p className="text-sm text-muted-foreground">No entries yet. Add your first monitoring entry.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {(selectedGroup.entries || []).map((entry: any) => (
                <div key={entry.id} className={`bg-card border rounded-lg p-3 ${entry.mge_escalated ? 'border-red-500/30' : entry.mge_dismissed ? 'border-border opacity-60' : 'border-border'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-foreground">{entry.mge_title}</p>
                        <Badge className={`text-[9px] ${PRIORITY_COLORS[entry.mge_severity] || 'bg-muted text-foreground'}`}>{entry.mge_severity}</Badge>
                        <Badge className={`text-[9px] ${entry.mge_sentiment === 'negative' ? 'bg-red-900 text-red-200' : entry.mge_sentiment === 'positive' ? 'bg-green-900 text-green-200' : 'bg-muted text-foreground'}`}>{entry.mge_sentiment}</Badge>
                        {entry.mge_escalated && <Badge className="bg-red-600 text-red-100 text-[9px]">ESCALATED</Badge>}
                        {entry.mge_dismissed && <Badge className="bg-gray-700 text-gray-300 text-[9px]">DISMISSED</Badge>}
                      </div>
                      {entry.mge_content && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{entry.mge_content}</p>}
                      {entry.mge_source && (
                        <a href={entry.mge_source} target="_blank" rel="noopener noreferrer" className="text-[10px] text-blue-400 hover:underline mt-1 inline-flex items-center gap-1">
                          <ExternalLink size={9} /> {entry.mge_source.length > 60 ? entry.mge_source.slice(0, 60) + "..." : entry.mge_source}
                        </a>
                      )}
                      {entry.escalationNotes && (
                        <div className="mt-2 bg-red-900/20 border border-red-500/20 rounded p-2">
                          <p className="text-[10px] text-red-400 font-semibold">Escalation Notes:</p>
                          <p className="text-[11px] text-red-200">{entry.escalationNotes}</p>
                          {entry.escalatedTo && <p className="text-[10px] text-red-400 mt-1">To: {entry.escalatedTo}</p>}
                        </div>
                      )}
                      <p className="text-[10px] text-muted-foreground mt-1">{new Date(entry.mge_createdAt).toLocaleString()}</p>
                    </div>
                    {!entry.mge_escalated && !entry.mge_dismissed && (
                      <div className="flex gap-1 flex-shrink-0">
                        <Button size="sm" variant="ghost" className="h-6 text-[10px] text-red-400 hover:bg-red-900/20 px-1.5"
                          onClick={() => { setEscalateEntryId(entry.id); setEscalateNotes(""); }}>
                          <AlertTriangle size={10} className="mr-1" /> Escalate
                        </Button>
                        <Button size="sm" variant="ghost" className="h-6 text-[10px] text-muted-foreground hover:bg-muted px-1.5"
                          onClick={() => {
                            const reason = prompt("Dismiss reason:");
                            if (reason) dismissEntryMut.mutate({ entryId: entry.id, reason });
                          }}>
                          <X size={10} className="mr-1" /> Dismiss
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add Entry Dialog */}
        <Dialog open={showAddEntry} onOpenChange={setShowAddEntry}>
          <DialogContent className="bg-background border-border text-foreground max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-foreground flex items-center gap-2">
                <Plus size={16} className="text-primary" /> Add Monitoring Entry
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3 pt-1">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Title</Label>
                <Input value={entryForm.title} onChange={e => setEntryForm(f => ({ ...f, title: e.target.value }))}
                  className="bg-card border-border text-foreground text-sm" placeholder="Entry title..." />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Content / Summary</Label>
                <Textarea value={entryForm.content} onChange={e => setEntryForm(f => ({ ...f, content: e.target.value }))}
                  className="bg-card border-border text-foreground text-xs min-h-[60px]" rows={3} placeholder="Details..." />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Source URL</Label>
                <Input value={entryForm.source} onChange={e => setEntryForm(f => ({ ...f, source: e.target.value }))}
                  className="bg-card border-border text-foreground text-sm" placeholder="https://..." />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Sentiment</Label>
                  <Select value={entryForm.sentiment} onValueChange={(v: any) => setEntryForm(f => ({ ...f, sentiment: v }))}>
                    <SelectTrigger className="bg-card border-border text-foreground text-sm h-8"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      {["positive", "neutral", "negative", "mixed"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Severity</Label>
                  <Select value={entryForm.severity} onValueChange={(v: any) => setEntryForm(f => ({ ...f, severity: v }))}>
                    <SelectTrigger className="bg-card border-border text-foreground text-sm h-8"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      {["low", "medium", "high", "critical"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Analyst Notes</Label>
                <Textarea value={entryForm.analystNotes} onChange={e => setEntryForm(f => ({ ...f, analystNotes: e.target.value }))}
                  className="bg-card border-border text-foreground text-xs min-h-[40px]" rows={2} placeholder="Notes..." />
              </div>
              <div className="flex gap-2 pt-1">
                <Button size="sm" variant="ghost" onClick={() => setShowAddEntry(false)} className="flex-1 text-muted-foreground">Cancel</Button>
                <Button size="sm" disabled={!entryForm.title.trim() || addEntryMut.isPending}
                  onClick={() => addEntryMut.mutate({ groupId: selectedGroupId!, ...entryForm })}
                  className="flex-1 bg-blue-700 hover:bg-blue-600 text-foreground">
                  {addEntryMut.isPending ? "Adding..." : "Add Entry"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Escalate Entry Dialog */}
        <Dialog open={escalateEntryId !== null} onOpenChange={(o) => { if (!o) setEscalateEntryId(null); }}>
          <DialogContent className="bg-background border-border text-foreground max-w-md">
            <DialogHeader>
              <DialogTitle className="text-foreground flex items-center gap-2">
                <AlertTriangle size={16} className="text-red-400" /> Escalate Entry
              </DialogTitle>
            </DialogHeader>
            <p className="text-xs text-muted-foreground">This will escalate to {selectedGroup.requesterName || selectedGroup.assignedAnalystName || "the team"} and add a note to the linked case.</p>
            <div className="space-y-3 pt-1">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Escalation Notes</Label>
                <Textarea value={escalateNotes} onChange={e => setEscalateNotes(e.target.value)}
                  className="bg-card border-border text-foreground text-xs min-h-[80px]" rows={4} placeholder="Describe the escalation..." />
              </div>
              <div className="flex gap-2 pt-1">
                <Button size="sm" variant="ghost" onClick={() => setEscalateEntryId(null)} className="flex-1 text-muted-foreground">Cancel</Button>
                <Button size="sm" disabled={!escalateNotes.trim() || escalateEntryMut.isPending}
                  onClick={() => { escalateEntryMut.mutate({ entryId: escalateEntryId!, escalationNotes: escalateNotes }); setEscalateEntryId(null); }}
                  className="flex-1 bg-red-700 hover:bg-red-600 text-foreground">
                  {escalateEntryMut.isPending ? "Escalating..." : "Escalate"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Edit Group Dialog */}
        <Dialog open={editingGroup !== null} onOpenChange={(o) => { if (!o) setEditingGroup(null); }}>
          <DialogContent className="bg-background border-border text-foreground max-w-lg max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-foreground">Edit Monitoring Group</DialogTitle>
            </DialogHeader>
            {editingGroup && (
              <div className="space-y-3 pt-1">
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Name</Label>
                  <Input value={editingGroup.name} onChange={e => setEditingGroup((g: any) => ({ ...g, name: e.target.value }))}
                    className="bg-card border-border text-foreground text-sm" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Description</Label>
                  <Textarea value={editingGroup.description || ""} onChange={e => setEditingGroup((g: any) => ({ ...g, description: e.target.value }))}
                    className="bg-card border-border text-foreground text-xs" rows={2} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1 block">Status</Label>
                    <Select value={editingGroup.mg_status} onValueChange={(v: any) => setEditingGroup((g: any) => ({ ...g, mg_status: v }))}>
                      <SelectTrigger className="bg-card border-border text-foreground text-sm h-8"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-card border-border">
                        {["active", "paused", "completed", "cancelled"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1 block">Priority</Label>
                    <Select value={editingGroup.mg_priority} onValueChange={(v: any) => setEditingGroup((g: any) => ({ ...g, mg_priority: v }))}>
                      <SelectTrigger className="bg-card border-border text-foreground text-sm h-8"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-card border-border">
                        {["low", "medium", "high", "critical"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Assigned Analyst</Label>
                  <Input value={editingGroup.assignedAnalystName || ""} onChange={e => setEditingGroup((g: any) => ({ ...g, assignedAnalystName: e.target.value }))}
                    className="bg-card border-border text-foreground text-sm" />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Keywords</Label>
                  <Input value={editingGroup.keywords || ""} onChange={e => setEditingGroup((g: any) => ({ ...g, keywords: e.target.value }))}
                    className="bg-card border-border text-foreground text-sm" placeholder="keyword1, keyword2, ..." />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Notes</Label>
                  <Textarea value={editingGroup.notes || ""} onChange={e => setEditingGroup((g: any) => ({ ...g, notes: e.target.value }))}
                    className="bg-card border-border text-foreground text-xs" rows={2} />
                </div>
                {/* Digest Settings */}
                <div className="border-t border-border pt-3 mt-2">
                  <p className="text-xs font-semibold text-foreground mb-2">Digest Report Settings</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs text-muted-foreground mb-1 block">Digest Cadence</Label>
                      <Select value={editingGroup.digestCadence || "none"} onValueChange={(v: any) => setEditingGroup((g: any) => ({ ...g, digestCadence: v }))}>
                        <SelectTrigger className="bg-card border-border text-foreground text-sm h-8"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-card border-border">
                          {["none", "daily", "weekly", "monthly"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground mb-1 block">Analyst Email</Label>
                      <Input value={editingGroup.assignedAnalystEmail || ""} onChange={e => setEditingGroup((g: any) => ({ ...g, assignedAnalystEmail: e.target.value }))}
                        className="bg-card border-border text-foreground text-sm" placeholder="analyst@example.com" />
                    </div>
                  </div>
                  <div className="mt-2">
                    <Label className="text-xs text-muted-foreground mb-1 block">Additional Recipients (comma-separated emails)</Label>
                    <Input value={editingGroup.digestRecipients || ""} onChange={e => setEditingGroup((g: any) => ({ ...g, digestRecipients: e.target.value }))}
                      className="bg-card border-border text-foreground text-sm" placeholder="manager@example.com, team@example.com" />
                  </div>
                  {editingGroup.lastDigestSentAt && (
                    <p className="text-[10px] text-muted-foreground mt-2">Last digest sent: {new Date(editingGroup.lastDigestSentAt).toLocaleString()}</p>
                  )}
                </div>
                <div className="flex gap-2 pt-2">
                  <Button size="sm" variant="ghost" onClick={() => setEditingGroup(null)} className="flex-1 text-muted-foreground">Cancel</Button>
                  <GuardrailConfirmDialog
                    actionLabel="Delete monitoring group and all entries"
                    actionDescription="purge monitoring group and all entries"
                    onConfirm={() => deleteMut.mutate({ id: editingGroup.id })}
                  >
                    <Button size="sm" variant="destructive" className="text-xs">
                      Delete
                    </Button>
                  </GuardrailConfirmDialog>
                  <Button size="sm" disabled={updateMut.isPending}
                    onClick={() => updateMut.mutate({
                      id: editingGroup.id, name: editingGroup.name, description: editingGroup.description,
                      status: editingGroup.mg_status, priority: editingGroup.mg_priority,
                      assignedAnalystName: editingGroup.assignedAnalystName, keywords: editingGroup.keywords, notes: editingGroup.notes,
                      digestCadence: editingGroup.digestCadence, digestRecipients: editingGroup.digestRecipients, assignedAnalystEmail: editingGroup.assignedAnalystEmail,
                    })}
                    className="flex-1 bg-blue-700 hover:bg-blue-600 text-foreground">
                    {updateMut.isPending ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ── List view ──
  return (
    <div className="space-y-4">
      {/* Stats bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: "Total Groups", value: statsData?.totalGroups ?? 0, color: "text-foreground" },
          { label: "Active", value: statsData?.activeGroups ?? 0, color: "text-green-400" },
          { label: "Paused", value: statsData?.pausedGroups ?? 0, color: "text-yellow-400" },
          { label: "Critical", value: statsData?.criticalGroups ?? 0, color: "text-red-400" },
          { label: "Total Entries", value: statsData?.totalEntries ?? 0, color: "text-blue-400" },
          { label: "Escalated", value: statsData?.totalEscalated ?? 0, color: "text-orange-400" },
          { label: "Last 24h", value: statsData?.entries24h ?? 0, color: "text-purple-400" },
        ].map(s => (
          <div key={s.label} className="bg-card border border-border rounded-lg p-3 text-center">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{s.label}</p>
            <p className={`text-xl font-bold mt-1 ${s.color}`}>{Number(s.value).toLocaleString()}</p>
          </div>
        ))}
      </div>

      {/* Tab switcher */}
      <div className="flex items-center gap-4 border-b border-border pb-2">
        <button onClick={() => setViewTab("groups")} className={`text-sm font-medium pb-1 border-b-2 transition-colors ${viewTab === "groups" ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>Groups</button>
        <button onClick={() => setViewTab("analytics")} className={`text-sm font-medium pb-1 border-b-2 transition-colors ${viewTab === "analytics" ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>Analytics</button>
      </div>

      {viewTab === "analytics" ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">Period:</span>
            {[7, 14, 30, 90, 180, 365].map(d => (
              <button key={d} onClick={() => setAnalyticsDays(d)}
                className={`text-xs px-2 py-1 rounded ${analyticsDays === d ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:text-foreground border border-border'}`}>
                {d <= 30 ? `${d}d` : d <= 90 ? `${Math.round(d/30)}mo` : d <= 180 ? '6mo' : '1y'}
              </button>
            ))}
          </div>

          {analyticsLoading ? (
            <div className="text-center py-10 text-muted-foreground">Loading analytics...</div>
          ) : analyticsData ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-card border border-border rounded-lg p-4">
                  <h4 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wider">Sentiment Distribution</h4>
                  <div className="space-y-2">
                    {(analyticsData.sentimentDistribution || []).map((s: any) => {
                      const total = (analyticsData.sentimentDistribution || []).reduce((a: number, b: any) => a + Number(b.count), 0) || 1;
                      const pct = Math.round((Number(s.count) / total) * 100);
                      const colors: Record<string, string> = { positive: 'bg-green-500', neutral: 'bg-blue-500', negative: 'bg-red-500', mixed: 'bg-yellow-500' };
                      return (
                        <div key={s.sentiment} className="flex items-center gap-3">
                          <span className="text-xs text-muted-foreground w-16 capitalize">{s.sentiment || 'N/A'}</span>
                          <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden">
                            <div className={`h-full rounded-full ${colors[s.sentiment] || 'bg-muted-foreground'}`} style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-xs text-foreground w-12 text-right">{Number(s.count)} ({pct}%)</span>
                        </div>
                      );
                    })}
                    {(analyticsData.sentimentDistribution || []).length === 0 && <p className="text-xs text-muted-foreground">No data</p>}
                  </div>
                </div>
                <div className="bg-card border border-border rounded-lg p-4">
                  <h4 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wider">Severity Distribution</h4>
                  <div className="space-y-2">
                    {(analyticsData.severityDistribution || []).map((s: any) => {
                      const total = (analyticsData.severityDistribution || []).reduce((a: number, b: any) => a + Number(b.count), 0) || 1;
                      const pct = Math.round((Number(s.count) / total) * 100);
                      const colors: Record<string, string> = { critical: 'bg-red-500', high: 'bg-orange-500', medium: 'bg-blue-500', low: 'bg-gray-500' };
                      return (
                        <div key={s.severity} className="flex items-center gap-3">
                          <span className="text-xs text-muted-foreground w-16 capitalize">{s.severity || 'N/A'}</span>
                          <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden">
                            <div className={`h-full rounded-full ${colors[s.severity] || 'bg-muted-foreground'}`} style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-xs text-foreground w-12 text-right">{Number(s.count)} ({pct}%)</span>
                        </div>
                      );
                    })}
                    {(analyticsData.severityDistribution || []).length === 0 && <p className="text-xs text-muted-foreground">No data</p>}
                  </div>
                </div>
              </div>

              <div className="bg-card border border-border rounded-lg p-4">
                <h4 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wider">Entry Volume ({analyticsDays}d)</h4>
                {(analyticsData.volumeByDay || []).length > 0 ? (
                  <div className="flex items-end gap-1 h-24">
                    {(() => {
                      const vols = analyticsData.volumeByDay || [];
                      const maxCount = Math.max(...vols.map((v: any) => Number(v.count)), 1);
                      return vols.map((v: any, i: number) => (
                        <div key={i} className="flex-1 flex flex-col items-center" title={`${v.date}: ${v.count}`}>
                          <div className="w-full bg-primary/80 rounded-t" style={{ height: `${Math.max((Number(v.count) / maxCount) * 80, 2)}px` }} />
                        </div>
                      ));
                    })()}
                  </div>
                ) : <p className="text-xs text-muted-foreground">No entries in this period</p>}
              </div>

              <div className="bg-card border border-border rounded-lg p-4">
                <h4 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wider">Escalation Rate ({analyticsDays}d)</h4>
                {(analyticsData.escalationByDay || []).length > 0 ? (
                  <div className="flex items-end gap-1 h-24">
                    {(() => {
                      const escs = analyticsData.escalationByDay || [];
                      const maxTotal = Math.max(...escs.map((e: any) => Number(e.total)), 1);
                      return escs.map((e: any, i: number) => {
                        const total = Number(e.total) || 1;
                        const escalated = Number(e.escalated) || 0;
                        const escPct = Math.round((escalated / total) * 100);
                        return (
                          <div key={i} className="flex-1 flex flex-col items-center" title={`${e.date}: ${escalated}/${total} (${escPct}%)`}>
                            <div className="w-full rounded-t relative" style={{ height: `${Math.max((total / maxTotal) * 80, 2)}px` }}>
                              <div className="absolute bottom-0 w-full bg-muted rounded-t" style={{ height: '100%' }} />
                              <div className="absolute bottom-0 w-full bg-red-500/80 rounded-t" style={{ height: `${escPct}%` }} />
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                ) : <p className="text-xs text-muted-foreground">No entries in this period</p>}
                <div className="flex items-center gap-4 mt-2 text-[10px] text-muted-foreground">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-muted inline-block" /> Total</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> Escalated</span>
                </div>
              </div>

              {(analyticsData.groupBreakdown || []).length > 0 && (
                <div className="bg-card border border-border rounded-lg p-4">
                  <h4 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wider">Group Breakdown</h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="text-left py-2 text-muted-foreground font-medium">Group</th>
                          <th className="text-center py-2 text-muted-foreground font-medium">Status</th>
                          <th className="text-center py-2 text-muted-foreground font-medium">Priority</th>
                          <th className="text-right py-2 text-muted-foreground font-medium">Entries</th>
                          <th className="text-right py-2 text-muted-foreground font-medium">Escalated</th>
                          <th className="text-right py-2 text-muted-foreground font-medium">Negative</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(analyticsData.groupBreakdown || []).map((g: any) => (
                          <tr key={g.id} className="border-b border-border/50 hover:bg-muted/30 cursor-pointer" onClick={() => { setSelectedGroupId(g.id); setViewTab("groups"); }}>
                            <td className="py-2 text-foreground font-medium">{g.name}</td>
                            <td className="py-2 text-center"><Badge className={`text-[9px] ${STATUS_COLORS[g.status] || 'bg-muted text-foreground'}`}>{g.status}</Badge></td>
                            <td className="py-2 text-center"><Badge className={`text-[9px] ${PRIORITY_COLORS[g.priority] || 'bg-muted text-foreground'}`}>{g.priority}</Badge></td>
                            <td className="py-2 text-right text-foreground">{Number(g.entryCount)}</td>
                            <td className="py-2 text-right text-red-400">{Number(g.escalatedCount)}</td>
                            <td className="py-2 text-right text-orange-400">{Number(g.negativeCount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : <p className="text-xs text-muted-foreground">No analytics data available.</p>}
        </div>
      ) : (
        <>
      {/* Filters + Create */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <Select value={filterStatus || "all"} onValueChange={v => setFilterStatus(v === "all" ? "" : v)}>
            <SelectTrigger className="bg-card border-border text-foreground text-xs h-8 w-[120px]"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent className="bg-card border-border">
              <SelectItem value="all">All Status</SelectItem>
              {["active", "paused", "completed", "cancelled"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterMonitor || "all"} onValueChange={v => setFilterMonitor(v === "all" ? "" : v)}>
            <SelectTrigger className="bg-card border-border text-foreground text-xs h-8 w-[140px]"><SelectValue placeholder="Monitor" /></SelectTrigger>
            <SelectContent className="bg-card border-border">
              <SelectItem value="all">All Monitors</SelectItem>
              {MONITOR_OPTIONS.map(m => <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)} className="bg-blue-600 hover:bg-blue-500 text-foreground text-xs">
          <Plus size={12} className="mr-1" /> New Monitoring Group
        </Button>
      </div>

      {/* Groups grid */}
      {groups.length === 0 ? (
        <div className="bg-card border border-border rounded-lg p-12 text-center">
          <Layers size={32} className="mx-auto text-muted-foreground mb-3 opacity-40" />
          <p className="text-sm text-muted-foreground">No monitoring groups yet.</p>
          <p className="text-xs text-muted-foreground mt-1">Create your first monitoring group to start tracking.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {groups.map((g: any) => (
            <div key={g.id} role="button" tabIndex={0} onClick={() => setSelectedGroupId(g.id)}
              className="bg-card border border-border rounded-lg p-4 cursor-pointer hover:border-primary/40 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-foreground truncate">{g.name}</h3>
                    <Badge className={`text-[9px] ${STATUS_COLORS[g.mg_status] || 'bg-muted text-foreground'}`}>{g.mg_status}</Badge>
                    <Badge className={`text-[9px] ${PRIORITY_COLORS[g.mg_priority] || 'bg-muted text-foreground'}`}>{g.mg_priority}</Badge>
                  </div>
                  {g.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{g.description}</p>}
                </div>
                {g.monitorId && (
                  <Badge className="bg-muted text-foreground text-[9px] flex-shrink-0">
                    {MONITOR_OPTIONS.find(m => m.id === g.monitorId)?.label || g.monitorId}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-4 mt-3 text-[10px] text-muted-foreground">
                <span>{g.entryCount ?? 0} entries</span>
                {Number(g.escalatedCount) > 0 && <span className="text-red-400">{g.escalatedCount} escalated</span>}
                {g.requesterName && <span>Req: {g.requesterName}</span>}
                {g.assignedAnalystName && <span>Analyst: {g.assignedAnalystName}</span>}
              </div>
              <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground">
                {g.linkedCaseRef && <span className="text-primary">Case: {g.linkedCaseRef}</span>}
                {g.lastEntryAt && <span>Last: {new Date(g.lastEntryAt).toLocaleDateString()}</span>}
                {g.mg_cadence && <span>Cadence: {g.mg_cadence}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
      </>)}

      {/* Create Group Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="bg-background border-border text-foreground max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center gap-2">
              <Plus size={16} className="text-primary" /> New Monitoring Group
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-1">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Group Name *</Label>
              <Input value={createForm.name} onChange={e => setCreateForm(f => ({ ...f, name: e.target.value }))}
                className="bg-card border-border text-foreground text-sm" placeholder="e.g. Client X Social Media Monitoring" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Description</Label>
              <Textarea value={createForm.description} onChange={e => setCreateForm(f => ({ ...f, description: e.target.value }))}
                className="bg-card border-border text-foreground text-xs" rows={2} placeholder="What is being monitored and why..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Monitor Category</Label>
                <Select value={createForm.monitorId || "none"} onValueChange={v => setCreateForm(f => ({ ...f, monitorId: v === "none" ? "" : v }))}>
                  <SelectTrigger className="bg-card border-border text-foreground text-sm h-8"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    <SelectItem value="none">None</SelectItem>
                    {MONITOR_OPTIONS.map(m => <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Cadence</Label>
                <Select value={createForm.cadence} onValueChange={(v: any) => setCreateForm(f => ({ ...f, cadence: v }))}>
                  <SelectTrigger className="bg-card border-border text-foreground text-sm h-8"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {["continuous", "daily", "weekly", "monthly"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Priority</Label>
                <Select value={createForm.priority} onValueChange={(v: any) => setCreateForm(f => ({ ...f, priority: v }))}>
                  <SelectTrigger className="bg-card border-border text-foreground text-sm h-8"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {["low", "medium", "high", "critical"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Region</Label>
                <Input value={createForm.region} onChange={e => setCreateForm(f => ({ ...f, region: e.target.value }))}
                  className="bg-card border-border text-foreground text-sm" placeholder="EMEA / APAC / AMER" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Requester Name</Label>
                <Input value={createForm.requesterName} onChange={e => setCreateForm(f => ({ ...f, requesterName: e.target.value }))}
                  className="bg-card border-border text-foreground text-sm" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1 block">Requester Email</Label>
                <Input value={createForm.requesterEmail} onChange={e => setCreateForm(f => ({ ...f, requesterEmail: e.target.value }))}
                  className="bg-card border-border text-foreground text-sm" />
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Assigned Analyst</Label>
              <Input value={createForm.assignedAnalystName} onChange={e => setCreateForm(f => ({ ...f, assignedAnalystName: e.target.value }))}
                className="bg-card border-border text-foreground text-sm" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Linked Case Reference</Label>
              <Input value={createForm.linkedCaseRef} onChange={e => setCreateForm(f => ({ ...f, linkedCaseRef: e.target.value }))}
                className="bg-card border-border text-foreground text-sm" placeholder="e.g. CASE-2024-0042" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Keywords (comma-separated)</Label>
              <Input value={createForm.keywords} onChange={e => setCreateForm(f => ({ ...f, keywords: e.target.value }))}
                className="bg-card border-border text-foreground text-sm" placeholder="keyword1, keyword2, ..." />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Notes</Label>
              <Textarea value={createForm.notes} onChange={e => setCreateForm(f => ({ ...f, notes: e.target.value }))}
                className="bg-card border-border text-foreground text-xs" rows={2} />
            </div>
            <div className="flex gap-2 pt-2">
              <Button size="sm" variant="ghost" onClick={() => setShowCreate(false)} className="flex-1 text-muted-foreground">Cancel</Button>
              <Button size="sm" disabled={!createForm.name.trim() || createMut.isPending}
                onClick={() => createMut.mutate(createForm)}
                className="flex-1 bg-blue-700 hover:bg-blue-600 text-foreground">
                {createMut.isPending ? "Creating..." : "Create Group"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
