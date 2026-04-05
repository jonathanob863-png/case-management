import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import {
  FileText, Calendar, Clock, Plus, Eye, Loader2, Settings2,
  Play, Trash2, ToggleLeft, ToggleRight, Globe, Download
} from "lucide-react";

const REGIONS = ["EMEA", "APAC", "AMER", "LATAM", "Global"] as const;
const REGION_TZ: Record<string, string> = {
  EMEA: "Europe/London",
  APAC: "Asia/Singapore",
  AMER: "America/New_York",
  LATAM: "America/Sao_Paulo",
  Global: "UTC",
};

const SCHEDULE_LABELS: Record<string, string> = {
  "24_7": "24/7/365 (Sun–Sat)",
  "mon_fri": "Mon–Fri (Mon–Fri)",
};

export default function WeeklyRecap() {
  const [activeTab, setActiveTab] = useState("recaps");
  const [showGenerate, setShowGenerate] = useState(false);
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [viewReport, setViewReport] = useState<any>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // Generate form state
  const [genRegion, setGenRegion] = useState<string>("EMEA");
  const [genScheduleType, setGenScheduleType] = useState<string>("24_7");
  const [genWeekOffset, setGenWeekOffset] = useState(0);

  // Schedule form state
  const [schedRegion, setSchedRegion] = useState<string>("EMEA");
  const [schedType, setSchedType] = useState<string>("24_7");
  const [schedEmails, setSchedEmails] = useState("");
  const [schedActive, setSchedActive] = useState(true);
  const [editScheduleId, setEditScheduleId] = useState<number | null>(null);

  // Filter state
  const [filterRegion, setFilterRegion] = useState<string>("all");

  // Queries
  const { data: recaps = [], refetch: refetchRecaps } = trpc.weeklyRecap.listRecaps.useQuery({
    region: filterRegion as any,
    limit: 50,
  });

  const { data: schedules = [], refetch: refetchSchedules } = trpc.weeklyRecap.listSchedules.useQuery();

  const { data: fullReport } = trpc.weeklyRecap.getRecap.useQuery(
    { id: viewReport?.id },
    { enabled: !!viewReport?.id }
  );

  // Mutations
  const generateMutation = trpc.weeklyRecap.generateRecap.useMutation({
    onSuccess: (data: any) => {
      toast.success(`Recap generated for ${data.weekLabel}`);
      setShowGenerate(false);
      setIsGenerating(false);
      refetchRecaps();
    },
    onError: (e: any) => {
      toast.error("Generation failed", { description: e.message });
      setIsGenerating(false);
    },
  });

  const upsertSchedule = trpc.weeklyRecap.upsertSchedule.useMutation({
    onSuccess: () => {
      toast.success(editScheduleId ? "Schedule updated" : "Schedule created");
      setShowScheduleForm(false);
      setEditScheduleId(null);
      refetchSchedules();
    },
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
    generateMutation.mutate({
      region: genRegion as any,
      scheduleType: genScheduleType as any,
      weekOffset: genWeekOffset,
    });
  };

  const handleSaveSchedule = () => {
    upsertSchedule.mutate({
      id: editScheduleId ?? undefined,
      region: schedRegion as any,
      scheduleType: schedType as any,
      recipientEmails: schedEmails,
      isActive: schedActive,
    });
  };

  const openEditSchedule = (sched: any) => {
    setEditScheduleId(sched.id);
    setSchedRegion(sched.region);
    setSchedType(sched.scheduleType);
    setSchedEmails(sched.recipientEmails || "");
    setSchedActive(!!sched.isActive);
    setShowScheduleForm(true);
  };

  const weekOffsetLabel = useMemo(() => {
    if (genWeekOffset === 0) return "Current week";
    if (genWeekOffset === -1) return "Last week";
    if (genWeekOffset === -2) return "2 weeks ago";
    return `${Math.abs(genWeekOffset)} weeks ago`;
  }, [genWeekOffset]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Weekly Recap</h1>
          <p className="text-muted-foreground text-sm mt-1">
            DST-aware, region-specific weekly recap automation
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => { setEditScheduleId(null); setSchedRegion("EMEA"); setSchedType("24_7"); setSchedEmails(""); setSchedActive(true); setShowScheduleForm(true); }}>
            <Settings2 className="h-4 w-4 mr-1" /> Manage Schedules
          </Button>
          <Button size="sm" onClick={() => setShowGenerate(true)}>
            <Play className="h-4 w-4 mr-1" /> Generate Now
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="recaps">
            <FileText className="h-4 w-4 mr-1" /> Recaps
          </TabsTrigger>
          <TabsTrigger value="schedules">
            <Calendar className="h-4 w-4 mr-1" /> Schedules
          </TabsTrigger>
        </TabsList>

        {/* Recaps Tab */}
        <TabsContent value="recaps" className="space-y-4">
          {/* Filter */}
          <div className="flex gap-2 items-center">
            <Label className="text-sm text-muted-foreground">Region:</Label>
            <Select value={filterRegion} onValueChange={setFilterRegion}>
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Regions</SelectItem>
                {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {recaps.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <FileText className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p>No recaps generated yet.</p>
                <p className="text-sm mt-1">Click "Generate Now" to create your first weekly recap.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {(recaps as any[]).map((r: any) => (
                <Card key={r.id} className="cursor-pointer hover:border-primary/30 transition-colors" onClick={() => setViewReport(r)}>
                  <CardContent className="py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-primary shrink-0" />
                      <div>
                        <p className="font-medium text-sm">{r.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {r.periodStart} → {r.periodEnd} · Generated by {r.generatedBy || "System"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={r.status === "ready" ? "default" : r.status === "sent" ? "secondary" : "outline"} className="text-xs">
                        {r.status}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </span>
                      <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setViewReport(r); }}>
                        <Eye className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Schedules Tab */}
        <TabsContent value="schedules" className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-muted-foreground">
              Automated schedules generate recaps at region-specific cutoff times, adjusted for DST.
            </p>
            <Button size="sm" variant="outline" onClick={() => { setEditScheduleId(null); setSchedRegion("EMEA"); setSchedType("24_7"); setSchedEmails(""); setSchedActive(true); setShowScheduleForm(true); }}>
              <Plus className="h-4 w-4 mr-1" /> Add Schedule
            </Button>
          </div>

          {(schedules as any[]).length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <Calendar className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p>No schedules configured.</p>
                <p className="text-sm mt-1">Add a schedule to automate weekly recap generation per region.</p>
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
                        <p className="font-medium text-sm">
                          {s.region} — {SCHEDULE_LABELS[s.scheduleType] || s.scheduleType}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Timezone: {s.timezone} · Cutoff: {s.cutoffDay} {String(s.cutoffHour).padStart(2, "0")}:{String(s.cutoffMinute).padStart(2, "0")}
                          {s.lastGeneratedAt && ` · Last: ${new Date(s.lastGeneratedAt).toLocaleDateString()}`}
                        </p>
                        {s.recipientEmails && (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Recipients: {s.recipientEmails}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={s.isActive ? "default" : "outline"} className="text-xs">
                        {s.isActive ? "Active" : "Paused"}
                      </Badge>
                      <Button variant="ghost" size="sm" onClick={() => toggleSchedule.mutate({ id: s.id, isActive: !s.isActive })}>
                        {s.isActive ? <ToggleRight className="h-4 w-4 text-green-500" /> : <ToggleLeft className="h-4 w-4 text-muted-foreground" />}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => openEditSchedule(s)}>
                        <Settings2 className="h-4 w-4" />
                      </Button>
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
              Generate an AI-powered weekly recap for a specific region and week.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Region</Label>
              <Select value={genRegion} onValueChange={setGenRegion}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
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
              {isGenerating ? <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Generating...</> : <><Play className="h-4 w-4 mr-1" /> Generate</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Schedule Form Dialog */}
      <Dialog open={showScheduleForm} onOpenChange={setShowScheduleForm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editScheduleId ? "Edit Schedule" : "New Recap Schedule"}</DialogTitle>
            <DialogDescription>
              Configure automated weekly recap generation for a region.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Region</Label>
              <Select value={schedRegion} onValueChange={setSchedRegion}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {REGIONS.map(r => <SelectItem key={r} value={r}>{r} ({REGION_TZ[r]})</SelectItem>)}
                </SelectContent>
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
              <p className="text-xs text-muted-foreground">
                {schedType === "24_7"
                  ? "Week runs Sunday 00:00 → Saturday 23:59 in the region's timezone."
                  : "Week runs Monday 00:00 → Friday 23:59 in the region's timezone."}
              </p>
            </div>
            <div className="space-y-2">
              <Label>Recipient Emails (comma-separated)</Label>
              <Input
                value={schedEmails}
                onChange={(e) => setSchedEmails(e.target.value)}
                placeholder="manager@example.com, lead@example.com"
              />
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

      {/* View Report Dialog */}
      <Dialog open={!!viewReport} onOpenChange={(open) => { if (!open) setViewReport(null); }}>
        <DialogContent className="sm:max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{viewReport?.title || "Weekly Recap"}</DialogTitle>
            <DialogDescription>
              {viewReport?.periodStart} → {viewReport?.periodEnd}
            </DialogDescription>
          </DialogHeader>
          <div className="prose prose-sm dark:prose-invert max-w-none">
            {fullReport ? (
              <Streamdown>{(fullReport as any).content || "No content available."}</Streamdown>
            ) : (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
