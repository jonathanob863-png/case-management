import { useRegions } from "@/hooks/useRegions";
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  AlertTriangle, ChevronRight, MapPin, Plus, RefreshCw, Save,
  Settings, X, FileText, Layers
} from "lucide-react";
import { SEVERITY_COLORS, SEVERITY_DOT, REGION_COLORS, timeAgo } from "./constants";
import { STALE_STANDARD } from "../../lib/queryConfig";

export function MonitorGrid({ configs, feed, onSelectMonitor }: {
  configs: any[];
  feed: any[];
  onSelectMonitor: (id: string) => void;
}) {
  const customNamesQ = trpc.razor.getMonitorCustomNames.useQuery(undefined, { staleTime: STALE_STANDARD });
  const renameMut = trpc.razor.renameMonitor.useMutation();
  const utils = trpc.useUtils();
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const customNames = customNamesQ.data ?? {};

  const handleRename = async () => {
    if (!renameTarget || !renameValue.trim()) return;
    try {
      await renameMut.mutateAsync({ monitorId: renameTarget, customName: renameValue.trim() });
      utils.razor.getMonitorCustomNames.invalidate();
      toast.success("Monitor renamed");
      setRenameTarget(null);
      setRenameValue("");
    } catch { toast.error("Rename failed"); }
  };

  const counts: Record<string, { total: number; critical: number; high: number; escalated: number }> = {};
  for (const e of feed) {
    if (!counts[e.monitor_id]) counts[e.monitor_id] = { total: 0, critical: 0, high: 0, escalated: 0 };
    counts[e.monitor_id].total++;
    if (e.severity === 'critical') counts[e.monitor_id].critical++;
    if (e.severity === 'high') counts[e.monitor_id].high++;
    if (e.escalated) counts[e.monitor_id].escalated++;
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {configs.map((cfg: any) => {
          const c = counts[cfg.id] ?? { total: 0, critical: 0, high: 0, escalated: 0 };
          const hasAlert = c.critical > 0 || c.escalated > 0;
          const displayName = customNames[cfg.id]?.name ?? cfg.name;
          const displayIcon = customNames[cfg.id]?.icon ?? cfg.icon;
          return (
            <div
              key={cfg.id}
              className={`text-left bg-background border rounded-lg p-4 hover:border-blue-600 transition-colors ${hasAlert ? 'border-red-700' : 'border-border'}`}
            >
              <div className="flex items-center justify-between mb-3">
                <button onClick={() => onSelectMonitor(cfg.id)} className="flex items-center gap-2 min-w-0">
                  <span className="text-2xl">{displayIcon}</span>
                  <div>
                    <div className="text-sm font-semibold text-foreground">{displayName}</div>
                    <div className={`text-xs ${REGION_COLORS[cfg.region] ?? 'text-muted-foreground'}`}>{cfg.region} · {cfg.category}</div>
                  </div>
                </button>
                <div className="flex items-center gap-1">
                  {hasAlert && <AlertTriangle size={16} className="text-red-400" />}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                    onClick={(e) => { e.stopPropagation(); setRenameTarget(cfg.id); setRenameValue(displayName); }}
                  >
                    <Settings size={11} />
                  </Button>
                </div>
              </div>
              <button onClick={() => onSelectMonitor(cfg.id)} className="w-full text-left">
                <div className="flex gap-3 text-xs">
                  <span className="text-muted-foreground">{c.total} entries</span>
                  {c.critical > 0 && <span className="text-red-400 font-semibold">{c.critical} critical</span>}
                  {c.high > 0 && <span className="text-orange-400">{c.high} high</span>}
                  {c.escalated > 0 && <span className="text-red-300">🚨 {c.escalated} escalated</span>}
                </div>
                <div className="mt-2 flex items-center gap-1 text-xs text-primary">
                  <span>View feed</span><ChevronRight size={12} />
                </div>
              </button>
            </div>
          );
        })}
      </div>

      <Dialog open={!!renameTarget} onOpenChange={(open) => { if (!open) setRenameTarget(null); }}>
        <DialogContent className="bg-background border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">Rename Monitor Tile</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <div>
              <Label className="text-xs text-muted-foreground">Custom Name</Label>
              <Input
                value={renameValue}
                onChange={e => setRenameValue(e.target.value)}
                className="mt-1 bg-card border-border"
                placeholder="Enter custom name..."
                onKeyDown={e => e.key === "Enter" && handleRename()}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setRenameTarget(null)}>Cancel</Button>
              <Button size="sm" onClick={handleRename} disabled={renameMut.isPending || !renameValue.trim()}>
                {renameMut.isPending ? <RefreshCw size={11} className="animate-spin mr-1" /> : <Save size={11} className="mr-1" />}
                Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function MonitorDetail({ monitorId, configs, feed, onBack, onAddEntry }: {
  monitorId: string;
  configs: any[];
  feed: any[];
  onBack: () => void;
  onAddEntry: () => void;
}) {
  const { regions: REGIONS } = useRegions();
  const cfg = configs.find((c: any) => c.id === monitorId);
  const entries = feed.filter((e: any) => e.monitor_id === monitorId);
  const updateEntry = trpc.razor.updateOsintEntry.useMutation();
  const utils = trpc.useUtils();
  const [dismissTarget, setDismissTarget] = useState<number | null>(null);
  const [dismissReason, setDismissReason] = useState("");
  const [escalateEntry, setEscalateEntry] = useState<any | null>(null);
  const [escalateMessage, setEscalateMessage] = useState("");
  const escalateToRequesterMut = trpc.razor.escalateToRequester.useMutation();
  const DISMISS_REASONS = ["Duplicate", "Not relevant", "False positive", "Already actioned", "Low confidence source", "Other"];

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkGroupId, setBulkGroupId] = useState<number | null>(null);
  const { data: monGroups = [] } = trpc.monitoringGroups.list.useQuery({ status: "active" }, { staleTime: STALE_STANDARD, enabled: showBulkImport });
  const bulkImportMut = trpc.monitoringGroups.bulkImport.useMutation();
  const toggleSelect = (id: number) => setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll = () => { const nonDismissed = entries.filter((e: any) => !e.dismissed).map((e: any) => e.id); setSelectedIds(prev => prev.size === nonDismissed.length ? new Set() : new Set(nonDismissed)); };
  const handleBulkImport = async () => {
    if (!bulkGroupId || selectedIds.size === 0) return;
    try {
      const result = await bulkImportMut.mutateAsync({ groupId: bulkGroupId, entryIds: Array.from(selectedIds) });
      toast.success(`Imported ${result.imported} entries`, { description: result.skipped > 0 ? `${result.skipped} duplicates skipped` : undefined });
      setShowBulkImport(false); setSelectedIds(new Set()); setBulkGroupId(null);
    } catch (err: any) { toast.error("Bulk import failed", { description: err.message }); }
  };

  const { data: linkedCaseInfo } = trpc.razor.getLinkedCase.useQuery(
    { entryId: escalateEntry?.id ?? 0 }, { staleTime: STALE_STANDARD, enabled: !!escalateEntry });

  const openEscalate = (entry: any) => {
    setEscalateMessage(`**Source:** RAZOR Intelligence Feed\n**Severity:** ${(entry.severity ?? "UNKNOWN").toUpperCase()}\n**Monitor:** ${entry.monitor_id}\n**Location:** ${entry.location ?? "N/A"}\n\n**Summary:**\n${entry.summary ?? ""}`);
    setEscalateEntry(entry);
  };
  const confirmEscalate = async () => {
    if (!escalateEntry || !escalateMessage.trim()) return;
    try {
      const result = await escalateToRequesterMut.mutateAsync({
        entryId: escalateEntry.id,
        message: escalateMessage,
        linkedCaseId: linkedCaseInfo?.id,
      });
      utils.razor.getOsintFeed.invalidate();
      utils.razor.getDashboardStats.invalidate();
      toast.success("Escalated to requester/team", { description: `Notified ${result.requesterName}${result.caseRef !== 'N/A' ? ` — Case ${result.caseRef}` : ''}` });
      setEscalateEntry(null);
    } catch (err: any) { toast.error("Failed to escalate", { description: err.message }); }
  };
  const confirmDismiss = async () => {
    if (dismissTarget === null || !dismissReason) return;
    await updateEntry.mutateAsync({ id: dismissTarget, dismissed: true, dismissReason });
    utils.razor.getOsintFeed.invalidate();
    setDismissTarget(null);
    setDismissReason("");
    toast.success("Entry dismissed", { description: dismissReason });
  };

  return (
    <div>
      {/* Escalate to Requester/Team dialog */}
      <Dialog open={escalateEntry !== null} onOpenChange={(o) => { if (!o) setEscalateEntry(null); }}>
        <DialogContent className="bg-background border-border text-foreground max-w-md">
          <DialogHeader><DialogTitle className="text-foreground text-sm flex items-center gap-2"><AlertTriangle size={14} className="text-red-400" /> Escalate to Requester / Team</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground mb-3">This will notify the requester/team who requested the monitoring and add an escalation note to the linked case.</p>
          {linkedCaseInfo && (
            <div className="bg-card border border-border rounded-lg p-3 mb-2">
              <div className="flex items-center gap-2 text-xs">
                <FileText size={12} className="text-primary" />
                <span className="font-semibold text-foreground">Linked Case: {linkedCaseInfo.caseRef}</span>
                <Badge className="bg-muted text-foreground text-[10px]">{linkedCaseInfo.status}</Badge>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">{linkedCaseInfo.title}</p>
              {linkedCaseInfo.requesterName && (
                <p className="text-[11px] text-primary mt-1">Requester: {linkedCaseInfo.requesterName}{linkedCaseInfo.requesterEmail ? ` (${linkedCaseInfo.requesterEmail})` : ''}</p>
              )}
              {!linkedCaseInfo.requesterName && linkedCaseInfo.analyst && (
                <p className="text-[11px] text-primary mt-1">Analyst: {linkedCaseInfo.analyst}</p>
              )}
              {linkedCaseInfo.isApproxMatch && (
                <p className="text-[10px] text-yellow-400 mt-1">Note: No direct link found — showing closest monitoring case match</p>
              )}
            </div>
          )}
          {!linkedCaseInfo && (
            <div className="bg-card border border-border rounded-lg p-3 mb-2 text-center">
              <p className="text-xs text-muted-foreground">No linked case found. Notification will be sent to the team.</p>
            </div>
          )}
          <div className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Escalation Message</Label>
              <Textarea value={escalateMessage} onChange={e => setEscalateMessage(e.target.value)} className="bg-card border-border text-foreground text-xs" rows={5} placeholder="Describe the escalation..." />
            </div>
          </div>
          <div className="flex gap-2 mt-2">
            <Button size="sm" variant="ghost" onClick={() => setEscalateEntry(null)} className="flex-1 text-muted-foreground">Cancel</Button>
            <Button size="sm" disabled={!escalateMessage.trim() || escalateToRequesterMut.isPending} onClick={confirmEscalate}
              className="flex-1 bg-red-700 hover:bg-red-600 text-foreground">
              {escalateToRequesterMut.isPending ? "Escalating..." : "Confirm Escalation"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Dismiss-with-reason dialog */}
      <Dialog open={dismissTarget !== null} onOpenChange={(o) => { if (!o) { setDismissTarget(null); setDismissReason(""); } }}>
        <DialogContent className="bg-background border-border text-foreground max-w-sm">
          <DialogHeader><DialogTitle className="text-foreground text-sm">Dismiss Entry — Select Reason</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground mb-3">This reason is recorded for audit purposes.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
            {DISMISS_REASONS.map(r => (
              <button key={r} onClick={() => setDismissReason(r)}
                className={`text-xs px-2 py-1.5 rounded border text-left transition-colors ${
                  dismissReason === r ? "border-blue-500 bg-blue-900/30 text-primary" : "border-border text-muted-foreground hover:border-border"
                }`}>{r}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => { setDismissTarget(null); setDismissReason(""); }} className="flex-1 text-muted-foreground">Cancel</Button>
            <Button size="sm" disabled={!dismissReason || updateEntry.isPending} onClick={confirmDismiss}
              className="flex-1 bg-red-800 hover:bg-red-700 text-foreground">
              {updateEntry.isPending ? "Dismissing..." : "Confirm Dismiss"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <div className="flex items-center gap-3 mb-4">
        <button onClick={onBack} className="text-muted-foreground hover:text-foreground text-sm flex items-center gap-1">
          ← Back
        </button>
        <span className="text-2xl">{cfg?.icon}</span>
        <div>
          <h2 className="text-lg font-bold text-foreground">{cfg?.name}</h2>
          <p className="text-xs text-muted-foreground">{cfg?.region} · {cfg?.category} · {entries.length} entries</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {selectedIds.size > 0 && (
            <Button size="sm" variant="outline" onClick={() => setShowBulkImport(true)} className="h-7 text-xs border-primary text-primary">
              <Layers size={12} className="mr-1" /> Assign {selectedIds.size} to Group
            </Button>
          )}
          <Button size="sm" onClick={onAddEntry} className="bg-blue-600 hover:bg-blue-700 text-foreground">
            <Plus size={14} className="mr-1" /> Add Entry
          </Button>
        </div>
      </div>
      {/* Bulk Import Dialog */}
      <Dialog open={showBulkImport} onOpenChange={setShowBulkImport}>
        <DialogContent className="bg-background border-border text-foreground max-w-sm">
          <DialogHeader><DialogTitle className="text-foreground text-sm">Assign to Monitoring Group</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground">{selectedIds.size} entries selected</p>
          <Select value={bulkGroupId?.toString() ?? ""} onValueChange={v => setBulkGroupId(Number(v))}>
            <SelectTrigger className="bg-card border-border text-foreground text-xs"><SelectValue placeholder="Select group..." /></SelectTrigger>
            <SelectContent className="bg-card border-border">
              {(monGroups as any[]).map((g: any) => <SelectItem key={g.id} value={g.id.toString()} className="text-foreground text-xs">{g.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="flex gap-2 mt-2">
            <Button size="sm" variant="ghost" onClick={() => setShowBulkImport(false)} className="flex-1 text-muted-foreground">Cancel</Button>
            <Button size="sm" disabled={!bulkGroupId || bulkImportMut.isPending} onClick={handleBulkImport} className="flex-1 bg-primary text-primary-foreground">
              {bulkImportMut.isPending ? "Importing..." : "Import"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {entries.length > 0 && (
        <div className="flex items-center gap-2 mb-1">
          <Checkbox checked={selectedIds.size === entries.filter((e: any) => !e.dismissed).length && entries.length > 0} onCheckedChange={toggleAll} className="border-muted-foreground" />
          <span className="text-[10px] text-muted-foreground">Select all ({entries.filter((e: any) => !e.dismissed).length})</span>
        </div>
      )}
      <div className="space-y-2">
        {entries.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">No entries for this monitor.</div>
        ) : entries.map((e: any) => (
          <div key={e.id} className={`bg-background border border-border rounded-lg p-3 ${e.dismissed ? 'opacity-40' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              {!e.dismissed && <Checkbox checked={selectedIds.has(e.id)} onCheckedChange={() => toggleSelect(e.id)} className="border-muted-foreground mt-0.5 flex-shrink-0" />}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${SEVERITY_COLORS[e.severity] ?? ''}`}>{e.severity}</span>
                  <span className="text-sm font-medium text-foreground">{e.title}</span>
                  {e.escalated && <Badge className="bg-red-900 text-red-300 text-[10px]">ESCALATED</Badge>}
                </div>
                <p className="text-xs text-muted-foreground mt-1">{e.summary}</p>
                <div className="flex items-center gap-3 mt-1.5 text-[10px] text-muted-foreground flex-wrap">
                  {e.source && <span>Source: {e.source}</span>}
                  {e.location && <span className="flex items-center gap-0.5"><MapPin size={9} />{e.location}</span>}
                  <span>{timeAgo(Number(e.created_at))}</span>
                  <span>by {e.analyst}</span>
                </div>
                {/* AI Auto-Classification */}
                {e.aiWorkspace && (
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    <span className="text-[9px] bg-blue-900/30 text-blue-300 px-1.5 py-0.5 rounded">
                      → {e.aiWorkspace.replace(/-/g, ' ')}
                    </span>
                    {e.aiCategory && <span className="text-[9px] bg-purple-900/30 text-purple-300 px-1.5 py-0.5 rounded">{e.aiCategory}</span>}
                    {e.aiConfidence != null && (
                      <span className={`text-[9px] px-1.5 py-0.5 rounded ${Number(e.aiConfidence) >= 80 ? 'bg-green-900/30 text-green-300' : Number(e.aiConfidence) >= 50 ? 'bg-yellow-900/30 text-yellow-300' : 'bg-gray-800 text-gray-400'}`}>
                        {e.aiConfidence}%
                      </span>
                    )}
                    {Array.isArray(e.aiTags) && e.aiTags.slice(0, 3).map((tag: string, i: number) => (
                      <span key={i} className="text-[9px] bg-card text-muted-foreground px-1 py-0.5 rounded">#{tag}</span>
                    ))}
                  </div>
                )}
              </div>
              {!e.dismissed && (
                <div className="flex gap-1.5 flex-shrink-0 flex-wrap justify-end">
                  {!e.escalated && (
                    <Button size="sm" variant="outline" onClick={() => openEscalate(e)}
                      className="h-7 text-xs border-red-700 text-red-400 hover:bg-red-900/20" title="Escalate to requester/team">
                      <AlertTriangle size={11} className="mr-1" /> Escalate
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => { setDismissTarget(e.id); setDismissReason(""); }}
                    className="h-7 text-xs text-muted-foreground hover:text-foreground" title="Dismiss with reason">
                    <X size={12} />
                  </Button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
