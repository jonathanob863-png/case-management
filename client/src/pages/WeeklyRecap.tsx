import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import {
  FileText, Calendar, Clock, Plus, Eye, Loader2, Settings2,
  Play, Trash2, ToggleLeft, ToggleRight, Globe, CheckCircle2,
  XCircle, Send, Edit3, RotateCcw, AlertTriangle, ShieldCheck
} from "lucide-react";
import { useRegions } from "@/hooks/useRegions";
import { STALE_STANDARD } from "../lib/queryConfig";

const REGION_TZ: Record<string, string> = {
  EMEA: "Europe/London",
  APAC: "Asia/Singapore",
  AMER: "America/New_York",
  LATAM: "America/Sao_Paulo",
  Global: "UTC",
};

const STATUS_CONFIG: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive"; icon: any; color: string }> = {
  generating: { label: "Generating", variant: "outline", icon: Loader2, color: "text-muted-foreground" },
  draft: { label: "Draft — Awaiting Approval", variant: "secondary", icon: Edit3, color: "text-amber-500" },
  approved: { label: "Approved — Ready to Send", variant: "default", icon: CheckCircle2, color: "text-green-500" },
  sent: { label: "Sent", variant: "outline", icon: Send, color: "text-blue-500" },
  rejected: { label: "Rejected", variant: "destructive", icon: XCircle, color: "text-red-500" },
  archived: { label: "Archived", variant: "outline", icon: FileText, color: "text-muted-foreground" },
};

export default function WeeklyRecap() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("recaps");
  const [showGenerate, setShowGenerate] = useState(false);
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [viewReport, setViewReport] = useState<any>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectReportId, setRejectReportId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState("");

  // Generate form state
  const { regions: REGIONS } = useRegions();
  const [genRegion, setGenRegion] = useState<string>("");
  const [genScheduleType, setGenScheduleType] = useState<string>("24_7");
  const [genWeekOffset, setGenWeekOffset] = useState(0);

  // Schedule form state
  const [schedRegion, setSchedRegion] = useState<string>("");
  const [schedType, setSchedType] = useState<string>("24_7");
  const [schedEmails, setSchedEmails] = useState("");
  const [schedActive, setSchedActive] = useState(true);
  const [editScheduleId, setEditScheduleId] = useState<number | null>(null);

  // Filter state
  const [filterRegion, setFilterRegion] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  // Queries
  const { data: recaps = [], refetch: refetchRecaps } = trpc.weeklyRecap.listRecaps.useQuery({
    region: filterRegion as any,
    limit: 50,
  });

  const { data: schedules = [], refetch: refetchSchedules } = trpc.weeklyRecap.listSchedules.useQuery(undefined, { staleTime: STALE_STANDARD });

  const { data: fullReport, refetch: refetchFullReport } = trpc.weeklyRecap.getRecap.useQuery(
    { id: viewReport?.id }, { staleTime: STALE_STANDARD, enabled: !!viewReport?.id });

  // Mutations
  const generateMutation = trpc.weeklyRecap.generateRecap.useMutation({
    onSuccess: (data: any) => {
      toast.success(`Recap generated as draft for ${data.weekLabel}`, { description: "A manager must approve before it can be sent." });
      setShowGenerate(false);
      setIsGenerating(false);
      refetchRecaps();
    },
    onError: (e: any) => { toast.error("Generation failed", { description: e.message }); setIsGenerating(false); },
  });

  const approveMutation = trpc.weeklyRecap.approveRecap.useMutation({
    onSuccess: () => {
      toast.success("Report approved", { description: "The report is now ready to send." });
      refetchRecaps();
      refetchFullReport();
    },
    onError: (e: any) => toast.error("Approval failed", { description: e.message }),
  });

  const rejectMutation = trpc.weeklyRecap.rejectRecap.useMutation({
    onSuccess: () => {
      toast.success("Report rejected");
      setShowRejectDialog(false);
      setRejectReason("");
      refetchRecaps();
      refetchFullReport();
    },
    onError: (e: any) => toast.error("Rejection failed", { description: e.message }),
  });

  const sendMutation = trpc.weeklyRecap.sendRecap.useMutation({
    onSuccess: () => {
      toast.success("Report sent successfully");
      refetchRecaps();
      refetchFullReport();
    },
    onError: (e: any) => toast.error("Send failed", { description: e.message }),
  });

  const revertMutation = trpc.weeklyRecap.revertToDraft.useMutation({
    onSuccess: () => {
      toast.success("Report reverted to draft");
      refetchRecaps();
      refetchFullReport();
    },
    onError: (e: any) => toast.error("Revert failed", { description: e.message }),
  });

  const updateContentMutation = trpc.weeklyRecap.updateRecapContent.useMutation({
    onSuccess: () => {
      toast.success("Report content updated");
      setIsEditing(false);
      refetchFullReport();
    },
    onError: (e: any) => toast.error("Update failed", { description: e.message }),
  });

  const upsertSchedule = trpc.weeklyRecap.upsertSchedule.useMutation({
    onSuccess: () => { toast.success(editScheduleId ? "Schedule updated" : "Schedule created"); setShowScheduleForm(false); setEditScheduleId(null); refetchSchedules(); },
    onError: (e: any) => toast.error("Failed", { description: e.message }),
  });

  const deleteSchedule = trpc.weeklyRecap.deleteSchedule.useMutation({
    onSuccess: () => { toast.success("Schedule deleted"); refetchSchedules(); },
  });

  const toggleSchedule = trpc.weeklyRecap.toggleSchedule.useMutation({
    onSuccess: () => { refetchSchedules(); },
  });

  const handleGenerate = () => {
    setIsGenerating(true);
    generateMutation.mutate({ region: genRegion as any, scheduleType: genScheduleType as any, weekOffset: genWeekOffset });
  };

  const handleSaveSchedule = () => {
    upsertSchedule.mutate({ id: editScheduleId ?? undefined, region: schedRegion as any, scheduleType: schedType as any, recipientEmails: schedEmails, isActive: schedActive });
  };

  const openEditSchedule = (sched: any) => {
    setEditScheduleId(sched.id); setSchedRegion(sched.region); setSchedType(sched.scheduleType); setSchedEmails(sched.recipientEmails || ""); setSchedActive(!!sched.isActive); setShowScheduleForm(true);
  };

  const weekOffsetLabel = useMemo(() => {
    if (genWeekOffset === 0) return "Current week";
    if (genWeekOffset === -1) return "Last week";
    return `${Math.abs(genWeekOffset)} weeks ago`;
  }, [genWeekOffset]);

  // Filter recaps by status
  const filteredRecaps = useMemo(() => {
    if (filterStatus === "all") return recaps as any[];
    return (recaps as any[]).filter((r: any) => r.status === filterStatus);
  }, [recaps, filterStatus]);

  // Count by status
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { draft: 0, approved: 0, sent: 0, rejected: 0 };
    (recaps as any[]).forEach((r: any) => { if (counts[r.status] !== undefined) counts[r.status]++; });
    return counts;
  }, [recaps]);

  const reportStatus = (fullReport as any)?.status || viewReport?.status;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-2xl font-bold tracking-tight">Weekly Recap</h1>
          <p className="text-muted-foreground text-xs sm:text-sm mt-1">
            DST-aware, region-specific weekly recaps with manager approval workflow
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={() => { setEditScheduleId(null); setSchedRegion(""); setSchedType("24_7"); setSchedEmails(""); setSchedActive(true); setShowScheduleForm(true); }}>
            <Settings2 className="h-4 w-4 mr-1" /> Schedules
          </Button>
          <Button size="sm" onClick={() => setShowGenerate(true)}>
            <Play className="h-4 w-4 mr-1" /> Generate Now
          </Button>
        </div>
      </div>

      {/* Approval Pipeline Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="cursor-pointer hover:border-amber-500/40 transition-colors" onClick={() => setFilterStatus("draft")}>
          <CardContent className="py-3 flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <Edit3 className="h-4 w-4 text-amber-500" />
            </div>
            <div>
              <p className="text-xl font-bold">{statusCounts.draft}</p>
              <p className="text-xs text-muted-foreground">Awaiting Approval</p>
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:border-green-500/40 transition-colors" onClick={() => setFilterStatus("approved")}>
          <CardContent className="py-3 flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-green-500/10 flex items-center justify-center">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
            </div>
            <div>
              <p className="text-xl font-bold">{statusCounts.approved}</p>
              <p className="text-xs text-muted-foreground">Approved</p>
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:border-blue-500/40 transition-colors" onClick={() => setFilterStatus("sent")}>
          <CardContent className="py-3 flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <Send className="h-4 w-4 text-blue-500" />
            </div>
            <div>
              <p className="text-xl font-bold">{statusCounts.sent}</p>
              <p className="text-xs text-muted-foreground">Sent</p>
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:border-red-500/40 transition-colors" onClick={() => setFilterStatus("rejected")}>
          <CardContent className="py-3 flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-red-500/10 flex items-center justify-center">
              <XCircle className="h-4 w-4 text-red-500" />
            </div>
            <div>
              <p className="text-xl font-bold">{statusCounts.rejected}</p>
              <p className="text-xs text-muted-foreground">Rejected</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="recaps"><FileText className="h-4 w-4 mr-1" /> Recaps</TabsTrigger>
          <TabsTrigger value="schedules"><Calendar className="h-4 w-4 mr-1" /> Schedules</TabsTrigger>
        </TabsList>

        {/* Recaps Tab */}
        <TabsContent value="recaps" className="space-y-4">
          <div className="flex gap-2 items-center flex-wrap">
            <Label className="text-sm text-muted-foreground">Region:</Label>
            <Select value={filterRegion} onValueChange={setFilterRegion}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Regions</SelectItem>
                {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
            <Label className="text-sm text-muted-foreground ml-2">Status:</Label>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="draft">Draft (Awaiting Approval)</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
            {filterStatus !== "all" && (
              <Button variant="ghost" size="sm" onClick={() => setFilterStatus("all")} className="text-xs">Clear filter</Button>
            )}
          </div>

          {filteredRecaps.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <FileText className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p>No recaps found{filterStatus !== "all" ? ` with status "${filterStatus}"` : ""}.</p>
                <p className="text-sm mt-1">Click "Generate Now" to create your first weekly recap.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {filteredRecaps.map((r: any) => {
                const sc = STATUS_CONFIG[r.status] || STATUS_CONFIG.generating;
                const StatusIcon = sc.icon;
                return (
                  <Card key={r.id} className="cursor-pointer hover:border-primary/30 transition-colors" onClick={() => { setViewReport(r); setIsEditing(false); }}>
                    <CardContent className="py-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${r.status === "draft" ? "bg-amber-500/10" : r.status === "approved" ? "bg-green-500/10" : r.status === "sent" ? "bg-blue-500/10" : r.status === "rejected" ? "bg-red-500/10" : "bg-muted"}`}>
                          <StatusIcon className={`h-4 w-4 ${sc.color} ${r.status === "generating" ? "animate-spin" : ""}`} />
                        </div>
                        <div>
                          <p className="font-medium text-sm">{r.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {r.periodStart} → {r.periodEnd} · Generated by {r.generatedBy || "System"}
                            {r.approvedBy && ` · ${r.status === "rejected" ? "Rejected" : "Approved"} by ${r.approvedBy}`}
                          </p>
                          {r.rejectionReason && (
                            <p className="text-xs text-red-400 mt-0.5 flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" /> {r.rejectionReason}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant={sc.variant} className="text-xs whitespace-nowrap">{sc.label.split(" —")[0]}</Badge>
                        {r.status === "draft" && (
                          <Button variant="outline" size="sm" className="text-green-500 border-green-500/30 hover:bg-green-500/10" onClick={(e) => { e.stopPropagation(); approveMutation.mutate({ id: r.id }); }}>
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Approve
                          </Button>
                        )}
                        {r.status === "approved" && (
                          <Button variant="outline" size="sm" className="text-blue-500 border-blue-500/30 hover:bg-blue-500/10" onClick={(e) => { e.stopPropagation(); sendMutation.mutate({ id: r.id }); }}>
                            <Send className="h-3.5 w-3.5 mr-1" /> Send
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setViewReport(r); setIsEditing(false); }}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Schedules Tab */}
        <TabsContent value="schedules" className="space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-sm text-muted-foreground">
                Automated schedules generate recaps as <strong>drafts</strong> at region-specific cutoff times.
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                A manager or shift supervisor must approve each draft before it can be sent.
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => { setEditScheduleId(null); setSchedRegion(""); setSchedType("24_7"); setSchedEmails(""); setSchedActive(true); setShowScheduleForm(true); }}>
              <Plus className="h-4 w-4 mr-1" /> Add Schedule
            </Button>
          </div>

          {(schedules as any[]).length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <Calendar className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p>No schedules configured.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {(schedules as any[]).map((s: any) => (
                <Card key={s.id} className={`${!s.isActive ? "opacity-60" : ""}`}>
                  <CardContent className="py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Globe className="h-5 w-5 text-primary shrink-0" />
                      <div>
                        <p className="font-medium text-sm">{s.region} — {s.scheduleType === "24_7" ? "24/7/365 (Sun–Sat)" : "Mon–Fri"}</p>
                        <p className="text-xs text-muted-foreground">
                          Timezone: {s.timezone} · Cutoff: {s.cutoffDay} {String(s.cutoffHour).padStart(2, "0")}:{String(s.cutoffMinute).padStart(2, "0")}
                          {s.lastGeneratedAt && ` · Last: ${new Date(s.lastGeneratedAt).toLocaleDateString()}`}
                        </p>
                        {s.recipientEmails && <p className="text-xs text-muted-foreground mt-0.5">Recipients: {s.recipientEmails}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={s.isActive ? "default" : "outline"} className="text-xs">{s.isActive ? "Active" : "Paused"}</Badge>
                      <Button variant="ghost" size="sm" onClick={() => toggleSchedule.mutate({ id: s.id, isActive: !s.isActive })}>
                        {s.isActive ? <ToggleRight className="h-4 w-4 text-green-500" /> : <ToggleLeft className="h-4 w-4 text-muted-foreground" />}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => openEditSchedule(s)}><Settings2 className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="sm" onClick={() => { if (confirm("Delete this schedule?")) deleteSchedule.mutate({ id: s.id }); }}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Generate Dialog */}
      <Dialog open={showGenerate} onOpenChange={setShowGenerate}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Generate Weekly Recap</DialogTitle>
            <DialogDescription>
              The report will be generated as a <strong>draft</strong>. A manager or shift supervisor must review and approve it before it can be sent.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Region</Label>
              <Select value={genRegion} onValueChange={setGenRegion}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Schedule Type</Label>
              <Select value={genScheduleType} onValueChange={setGenScheduleType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="24_7">24/7/365 (Sun–Sat)</SelectItem>
                  <SelectItem value="mon_fri">Mon–Fri</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Week</Label>
              <Select value={String(genWeekOffset)} onValueChange={(v) => setGenWeekOffset(parseInt(v))}>
                <SelectTrigger><SelectValue>{weekOffsetLabel}</SelectValue></SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Current week</SelectItem>
                  <SelectItem value="-1">Last week</SelectItem>
                  <SelectItem value="-2">2 weeks ago</SelectItem>
                  <SelectItem value="-3">3 weeks ago</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowGenerate(false)}>Cancel</Button>
            <Button onClick={handleGenerate} disabled={isGenerating}>
              {isGenerating ? <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Generating...</> : <><Play className="h-4 w-4 mr-1" /> Generate Draft</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Schedule Form Dialog */}
      <Dialog open={showScheduleForm} onOpenChange={setShowScheduleForm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editScheduleId ? "Edit Schedule" : "New Recap Schedule"}</DialogTitle>
            <DialogDescription>Automated recaps are generated as drafts requiring approval before sending.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Region</Label>
              <Select value={schedRegion} onValueChange={setSchedRegion}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{REGIONS.map(r => <SelectItem key={r} value={r}>{r} ({REGION_TZ[r]})</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Schedule Type</Label>
              <Select value={schedType} onValueChange={setSchedType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="24_7">24/7/365 — Cutoff Saturday 23:59</SelectItem>
                  <SelectItem value="mon_fri">Mon–Fri — Cutoff Friday 23:59</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Recipient Emails (comma-separated)</Label>
              <Input value={schedEmails} onChange={(e) => setSchedEmails(e.target.value)} placeholder="manager@example.com, lead@example.com" />
            </div>
            <div className="flex items-center gap-3">
              <Switch checked={schedActive} onCheckedChange={setSchedActive} />
              <Label>Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowScheduleForm(false)}>Cancel</Button>
            <Button onClick={handleSaveSchedule} disabled={upsertSchedule.isPending}>
              {upsertSchedule.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : null}
              {editScheduleId ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={showRejectDialog} onOpenChange={(open) => { if (!open) { setShowRejectDialog(false); setRejectReason(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><XCircle className="h-5 w-5 text-red-500" /> Reject Report</DialogTitle>
            <DialogDescription>Provide a reason for rejection. The report will be returned to draft status for revision.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label>Rejection Reason</Label>
            <Textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="e.g. Missing analyst hours for APAC region, incorrect PHC totals..." rows={3} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRejectDialog(false)}>Cancel</Button>
            <Button variant="destructive" disabled={!rejectReason.trim() || rejectMutation.isPending} onClick={() => { if (rejectReportId) rejectMutation.mutate({ id: rejectReportId, reason: rejectReason }); }}>
              {rejectMutation.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <XCircle className="h-4 w-4 mr-1" />}
              Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Report Dialog */}
      <Dialog open={!!viewReport} onOpenChange={(open) => { if (!open) { setViewReport(null); setIsEditing(false); } }}>
        <DialogContent className="sm:max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle>{viewReport?.title || "Weekly Recap"}</DialogTitle>
                <DialogDescription>
                  {viewReport?.periodStart} → {viewReport?.periodEnd}
                  {(fullReport as any)?.approvedBy && (
                    <span className="ml-2">
                      · {(fullReport as any)?.status === "rejected" ? "Rejected" : "Approved"} by {(fullReport as any)?.approvedBy}
                      {(fullReport as any)?.approvedAt && ` on ${new Date((fullReport as any).approvedAt).toLocaleDateString()}`}
                    </span>
                  )}
                </DialogDescription>
              </div>
              {reportStatus && (
                <Badge variant={STATUS_CONFIG[reportStatus]?.variant || "outline"} className="text-xs ml-4 shrink-0">
                  {STATUS_CONFIG[reportStatus]?.label || reportStatus}
                </Badge>
              )}
            </div>
          </DialogHeader>

          {/* Rejection notice */}
          {reportStatus === "rejected" && (fullReport as any)?.rejectionReason && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-red-400">Rejection Reason</p>
                <p className="text-sm text-red-300/80">{(fullReport as any).rejectionReason}</p>
              </div>
            </div>
          )}

          {/* Report content */}
          {isEditing ? (
            <div className="space-y-3">
              <Textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                rows={20}
                className="font-mono text-sm"
              />
              <div className="flex gap-2 justify-end">
                <Button variant="outline" size="sm" onClick={() => setIsEditing(false)}>Cancel</Button>
                <Button size="sm" onClick={() => updateContentMutation.mutate({ id: viewReport.id, content: editContent })} disabled={updateContentMutation.isPending}>
                  {updateContentMutation.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : null}
                  Save Changes
                </Button>
              </div>
            </div>
          ) : (
            <div className="prose prose-sm dark:prose-invert max-w-none">
              {fullReport ? (
                <Streamdown>{(fullReport as any).content || "No content available."}</Streamdown>
              ) : (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              )}
            </div>
          )}

          {/* Action buttons based on status */}
          {fullReport && (
            <div className="flex items-center justify-between border-t pt-4 mt-4">
              <div className="flex gap-2">
                {/* Draft: Edit, Approve, Reject */}
                {reportStatus === "draft" && (
                  <>
                    <Button variant="outline" size="sm" onClick={() => { setEditContent((fullReport as any).content || ""); setIsEditing(true); }}>
                      <Edit3 className="h-4 w-4 mr-1" /> Edit
                    </Button>
                  </>
                )}
                {/* Rejected: Revert to Draft */}
                {reportStatus === "rejected" && (
                  <Button variant="outline" size="sm" onClick={() => revertMutation.mutate({ id: viewReport.id })}>
                    <RotateCcw className="h-4 w-4 mr-1" /> Revert to Draft
                  </Button>
                )}
                {/* Approved: Revert to Draft */}
                {reportStatus === "approved" && (
                  <Button variant="outline" size="sm" onClick={() => revertMutation.mutate({ id: viewReport.id })}>
                    <RotateCcw className="h-4 w-4 mr-1" /> Revert to Draft
                  </Button>
                )}
              </div>
              <div className="flex gap-2">
                {reportStatus === "draft" && (
                  <>
                    <Button variant="outline" size="sm" className="text-red-500 border-red-500/30 hover:bg-red-500/10" onClick={() => { setRejectReportId(viewReport.id); setShowRejectDialog(true); }}>
                      <XCircle className="h-4 w-4 mr-1" /> Reject
                    </Button>
                    <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white" onClick={() => approveMutation.mutate({ id: viewReport.id })} disabled={approveMutation.isPending}>
                      {approveMutation.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <ShieldCheck className="h-4 w-4 mr-1" />}
                      Approve
                    </Button>
                  </>
                )}
                {reportStatus === "approved" && (
                  <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white" onClick={() => sendMutation.mutate({ id: viewReport.id })} disabled={sendMutation.isPending}>
                    {sendMutation.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Send className="h-4 w-4 mr-1" />}
                    Send Report
                  </Button>
                )}
                {reportStatus === "sent" && (
                  <Badge variant="outline" className="text-blue-500 border-blue-500/30 py-1.5 px-3">
                    <Send className="h-3.5 w-3.5 mr-1" /> Sent {(fullReport as any)?.sentAt ? `on ${new Date((fullReport as any).sentAt).toLocaleDateString()}` : ""}
                  </Badge>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
