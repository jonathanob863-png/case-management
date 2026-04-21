import { useState, useMemo } from "react";
import { useRegions } from "@/hooks/useRegions";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Users, Clock, TrendingUp, Plus, RefreshCw, Download, ChevronLeft, ChevronRight } from "lucide-react";
import { PageLoadingState } from "@/components/PageLoadingState";
import { STALE_STANDARD } from "../lib/queryConfig";

function getWeekStart(date: Date): string {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  return d.toISOString().slice(0, 10);
}

function formatWeekLabel(weekStart: string): string {
  const d = new Date(weekStart);
  const end = new Date(d);
  end.setDate(d.getDate() + 6);
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – ${end.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
}

function getUtilColor(pct: number): string {
  if (pct >= 90) return "text-red-400";
  if (pct >= 75) return "text-yellow-400";
  if (pct >= 50) return "text-green-400";
  return "text-muted-foreground";
}

function UtilBar({ pct }: { pct: number }) {
  const color = pct >= 90 ? "bg-red-500" : pct >= 75 ? "bg-yellow-500" : pct >= 50 ? "bg-green-500" : "bg-muted";


  return (
    <div className="w-full bg-muted rounded-full h-2">
      <div className={`${color} h-2 rounded-full transition-all`} style={{ width: `${Math.min(pct, 100)}%` }} />
    </div>
  );
}

export default function HoursCapacity() {
  const { regions: REGIONS } = useRegions();
  // toast imported at top
  const [currentWeek, setCurrentWeek] = useState(() => getWeekStart(new Date()));
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showLogDialog, setShowLogDialog] = useState(false);
  const [selectedAnalyst, setSelectedAnalyst] = useState<any>(null);

  const [addForm, setAddForm] = useState({
    analystName: "", analystEmail: "", region: "",
    totalCapacityHours: 40, ptoHours: 0, trainingHours: 0, meetingHours: 0, notes: "",
  });

  const [logForm, setLogForm] = useState({
    caseRef: "", hoursLogged: 2, activityType: "research" as const,
    logDate: new Date().toISOString().slice(0, 10), description: "",
  });

  const { data: capacity = [], refetch , isLoading: _mainLoading, error: _mainError } = trpc.hoursCapacity.getWeeklyCapacity.useQuery({ weekStart: currentWeek });
  const { data: utilization } = trpc.hoursCapacity.getCurrentWeekUtilization.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: scheduledHours = [] } = trpc.hoursCapacity.getScheduledHours.useQuery({ weekStart: currentWeek });

  const upsertMutation = trpc.hoursCapacity.upsertCapacity.useMutation({
    onSuccess: () => { toast.success("Capacity saved"); setShowAddDialog(false); refetch(); },
    onError: (e: any) => toast.error("Error", { description: e.message }),
  });

  const importMutation = trpc.hoursCapacity.bulkImportFromTeam.useMutation({
    onSuccess: (d: any) => { toast.success(`Imported ${d.created} analysts for this week`); refetch(); },
    onError: (e: any) => toast.error("Error", { description: e.message }),
  });

  const logMutation = trpc.hoursCapacity.logHours.useMutation({
    onSuccess: () => { toast.success("Hours logged"); setShowLogDialog(false); refetch(); },
    onError: (e: any) => toast.error("Error", { description: e.message }),
  });

  const prevWeek = () => {
    const d = new Date(currentWeek);
    d.setDate(d.getDate() - 7);
    setCurrentWeek(d.toISOString().slice(0, 10));
  };
  const nextWeek = () => {
    const d = new Date(currentWeek);
    d.setDate(d.getDate() + 7);
    setCurrentWeek(d.toISOString().slice(0, 10));
  };

  const totalAvail = capacity.reduce((s: number, r: any) => s + (r.availableHours || 0), 0);
  const totalLogged = capacity.reduce((s: number, r: any) => s + (r.actualLoggedHours || 0), 0);
  const avgUtil = totalAvail > 0 ? Math.round((totalLogged / totalAvail) * 100) : 0;

  const regions = useMemo(() => Array.from(new Set(capacity.map((r: any) => r.region || "Unknown"))), [capacity]);

  // Build a merged view: capacity row + schedule data for same analyst
  const scheduleMap = useMemo(() => {
    const m: Record<string, any> = {};
    for (const s of scheduledHours as any[]) m[s.analystName] = s;
    return m;
  }, [scheduledHours]);

  const totalScheduled = (scheduledHours as any[]).reduce((s, r) => s + (r.scheduledHours || 0), 0);

  if (_mainLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
      </div>
    );
  }

  return (

      <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-2xl font-bold text-foreground">Hours Capacity</h1>
            <p className="text-muted-foreground text-xs sm:text-sm mt-1">Weekly analyst availability, allocation, and utilisation</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={() => importMutation.mutate({ weekStart: currentWeek })}>
              <RefreshCw className="h-4 w-4 mr-2" />Import Team
            </Button>
            <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
              <DialogTrigger asChild>
                <Button size="sm"><Plus className="h-4 w-4 mr-2" />Add Analyst</Button>
              </DialogTrigger>
              <DialogContent className="bg-card border-border">
                <DialogHeader><DialogTitle className="text-foreground">Add Analyst Capacity</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <Label className="text-foreground">Name *</Label>
                      <Input value={addForm.analystName} onChange={e => setAddForm(f => ({ ...f, analystName: e.target.value }))} className="bg-muted border-border text-foreground" />
                    </div>
                    <div>
                      <Label className="text-foreground">Region</Label>
                      <Select value={addForm.region} onValueChange={v => setAddForm(f => ({ ...f, region: v }))}>
                        <SelectTrigger className="bg-muted border-border text-foreground"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-card border-border">
                          {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <Label className="text-foreground">Total Capacity (hrs)</Label>
                      <Input type="number" value={addForm.totalCapacityHours} onChange={e => setAddForm(f => ({ ...f, totalCapacityHours: +e.target.value }))} className="bg-muted border-border text-foreground" />
                    </div>
                    <div>
                      <Label className="text-foreground">PTO Hours</Label>
                      <Input type="number" value={addForm.ptoHours} onChange={e => setAddForm(f => ({ ...f, ptoHours: +e.target.value }))} className="bg-muted border-border text-foreground" />
                    </div>
                    <div>
                      <Label className="text-foreground">Training Hours</Label>
                      <Input type="number" value={addForm.trainingHours} onChange={e => setAddForm(f => ({ ...f, trainingHours: +e.target.value }))} className="bg-muted border-border text-foreground" />
                    </div>
                    <div>
                      <Label className="text-foreground">Meeting Hours</Label>
                      <Input type="number" value={addForm.meetingHours} onChange={e => setAddForm(f => ({ ...f, meetingHours: +e.target.value }))} className="bg-muted border-border text-foreground" />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancel</Button>
                    <Button onClick={() => upsertMutation.mutate({ ...addForm, weekStart: currentWeek })} disabled={!addForm.analystName}>Save</Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Week Navigation */}
        <div className="flex items-center gap-4 bg-card rounded-lg p-3 border border-border">
          <Button variant="ghost" size="sm" onClick={prevWeek}><ChevronLeft className="h-4 w-4" /></Button>
          <div className="flex-1 text-center">
            <p className="text-foreground font-medium">{formatWeekLabel(currentWeek)}</p>
            <p className="text-muted-foreground text-xs">Week of {currentWeek}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={nextWeek}><ChevronRight className="h-4 w-4" /></Button>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Analysts", value: capacity.length, icon: Users, color: "text-primary" },
            { label: "Available Hours", value: totalAvail.toFixed(0), icon: Clock, color: "text-green-400" },
            { label: "Logged Hours", value: totalLogged.toFixed(1), icon: Clock, color: "text-yellow-400" },
            { label: "Avg Utilisation", value: `${avgUtil}%`, icon: TrendingUp, color: avgUtil >= 90 ? "text-red-400" : avgUtil >= 75 ? "text-yellow-400" : "text-green-400" },
          ].map(({ label, value, icon: Icon, color }) => (
            <Card key={label} className="bg-card border-border">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <Icon className={`h-8 w-8 ${color}`} />
                  <div>
                    <p className="text-muted-foreground text-xs">{label}</p>
                    <p className={`text-2xl font-bold ${color}`}>{value}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Schedule vs Capacity — pulled from Schedule page */}
        {(scheduledHours as any[]).length > 0 && (
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-foreground text-base">Schedule vs Logged Hours</CardTitle>
                <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded">Pulled from Schedule</span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      {["Analyst", "Region", "Scheduled Days", "Scheduled Hrs", "Logged Hrs", "Coverage"].map(h => (
                        <th key={h} className="text-left text-muted-foreground font-medium py-2 px-3">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(scheduledHours as any[]).map((row: any) => {
                      const cap = (capacity as any[]).find((c: any) => c.analystName === row.analystName);
                      const logged = cap?.actualLoggedHours ?? 0;
                      const coverage = row.scheduledHours > 0 ? Math.round((logged / row.scheduledHours) * 100) : 0;
                      const coverageColor = coverage >= 80 ? "text-green-400" : coverage >= 50 ? "text-yellow-400" : "text-red-400";
                      return (
                        <tr key={row.analystName} className="border-b border-border/50 hover:bg-muted/30">
                          <td className="py-2 px-3 text-foreground font-medium">{row.analystName}</td>
                          <td className="py-2 px-3"><Badge variant="outline" className="text-xs">{row.region}</Badge></td>
                          <td className="py-2 px-3 text-foreground">{row.scheduledDays}d</td>
                          <td className="py-2 px-3 text-primary font-medium">{row.scheduledHours}h</td>
                          <td className="py-2 px-3 text-yellow-400 font-medium">{logged.toFixed(1)}h</td>
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-muted rounded-full h-1.5 min-w-[60px]">
                                <div className={`h-1.5 rounded-full ${coverage >= 80 ? 'bg-green-500' : coverage >= 50 ? 'bg-yellow-500' : 'bg-red-500'}`} style={{ width: `${Math.min(coverage, 100)}%` }} />
                              </div>
                              <span className={`text-xs font-medium ${coverageColor}`}>{coverage}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-border">
                      <td colSpan={3} className="py-2 px-3 text-muted-foreground text-xs font-medium">Total</td>
                      <td className="py-2 px-3 text-primary font-bold">{totalScheduled}h</td>
                      <td className="py-2 px-3 text-yellow-400 font-bold">{totalLogged.toFixed(1)}h</td>
                      <td className="py-2 px-3 text-muted-foreground text-xs">{totalScheduled > 0 ? Math.round((totalLogged / totalScheduled) * 100) : 0}% coverage</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Capacity Table */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-foreground text-base">Analyst Capacity — {formatWeekLabel(currentWeek)}</CardTitle>
          </CardHeader>
          <CardContent>
            {capacity.length === 0 ? (
              <div className="text-center py-12">
                <Users className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground">No capacity data for this week.</p>
                <p className="text-muted-foreground text-sm">Click "Import Team" to auto-populate from team roster.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      {["Analyst", "Region", "Total", "PTO", "Training", "Meetings", "Available", "Logged", "Utilisation"].map(h => (
                        <th key={h} className="text-left text-muted-foreground font-medium py-2 px-3">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {capacity.map((row: any) => {
                      const util = row.availableHours > 0 ? Math.round((row.actualLoggedHours / row.availableHours) * 100) : 0;
                      return (
                        <tr key={row.id} className="border-b border-border/50 hover:bg-muted/30">
                          <td className="py-3 px-3 text-foreground font-medium">{row.analystName}</td>
                          <td className="py-3 px-3"><Badge variant="outline" className="text-xs">{row.region || "—"}</Badge></td>
                          <td className="py-3 px-3 text-foreground">{row.totalCapacityHours}h</td>
                          <td className="py-3 px-3 text-foreground">{row.ptoHours > 0 ? <span className="text-orange-400">{row.ptoHours}h</span> : "—"}</td>
                          <td className="py-3 px-3 text-foreground">{row.trainingHours > 0 ? <span className="text-primary">{row.trainingHours}h</span> : "—"}</td>
                          <td className="py-3 px-3 text-foreground">{row.meetingHours > 0 ? <span className="text-purple-400">{row.meetingHours}h</span> : "—"}</td>
                          <td className="py-3 px-3 text-green-400 font-medium">{row.availableHours}h</td>
                          <td className="py-3 px-3 text-yellow-400 font-medium">{Number(row.actualLoggedHours || 0).toFixed(1)}h</td>
                          <td className="py-3 px-3 min-w-32">
                            <div className="flex items-center gap-2">
                              <UtilBar pct={util} />
                              <span className={`text-xs font-medium w-10 ${getUtilColor(util)}`}>{util}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Log Hours Dialog */}
        <Dialog open={showLogDialog} onOpenChange={setShowLogDialog}>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle className="text-foreground">Log Hours on Case</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-foreground">Case Reference *</Label>
                  <Input value={logForm.caseRef} onChange={e => setLogForm(f => ({ ...f, caseRef: e.target.value }))} placeholder="e.g. CM-2026-001" className="bg-muted border-border text-foreground" />
                </div>
                <div>
                  <Label className="text-foreground">Date</Label>
                  <Input type="date" value={logForm.logDate} onChange={e => setLogForm(f => ({ ...f, logDate: e.target.value }))} className="bg-muted border-border text-foreground" />
                </div>
                <div>
                  <Label className="text-foreground">Hours Logged *</Label>
                  <Input type="number" min={0.25} max={24} step={0.25} value={logForm.hoursLogged} onChange={e => setLogForm(f => ({ ...f, hoursLogged: +e.target.value }))} className="bg-muted border-border text-foreground" />
                </div>
                <div>
                  <Label className="text-foreground">Activity Type</Label>
                  <Select value={logForm.activityType} onValueChange={v => setLogForm(f => ({ ...f, activityType: v as any }))}>
                    <SelectTrigger className="bg-muted border-border text-foreground"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      {["research", "writing", "review", "meeting", "admin", "other"].map(t => (
                        <SelectItem key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label className="text-foreground">Description</Label>
                <Input value={logForm.description} onChange={e => setLogForm(f => ({ ...f, description: e.target.value }))} placeholder="Brief description of work done" className="bg-muted border-border text-foreground" />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowLogDialog(false)}>Cancel</Button>
                <Button onClick={() => {
                  if (!selectedAnalyst || !logForm.caseRef) return;
                  logMutation.mutate({
                    caseId: 0,
                    caseRef: logForm.caseRef,
                    analystName: selectedAnalyst.analystName,
                    analystEmail: selectedAnalyst.analystEmail,
                    logDate: logForm.logDate,
                    hoursLogged: logForm.hoursLogged,
                    activityType: logForm.activityType,
                    description: logForm.description,
                  });
                }} disabled={!logForm.caseRef}>Log Hours</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

  );
}
