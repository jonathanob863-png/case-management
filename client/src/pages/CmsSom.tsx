import { useState } from "react";
import { useRegions } from "@/hooks/useRegions";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ArrowLeft, Shield, Save, BarChart2, Clock, Briefcase, Mail } from "lucide-react";
import { Link, useLocation } from "wouter";

const REGION_COLORS: Record<string, string> = {
  EMEA: "#1e90ff", APAC: "#2ed573", AMER: "#ffa502",
};

function getWeekKey(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export default function CmsSom() {
  const { regions: REGIONS } = useRegions();
  const { user } = useAuth();
  const [, navigate] = useLocation();

  // Role guard — only admins/managers can access SOM dashboard
  if (user && (user as any).role !== "admin") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-3">
          <Shield size={48} className="mx-auto text-muted-foreground" />
          <h2 className="text-xl font-semibold">Access Restricted</h2>
          <p className="text-sm text-muted-foreground">The SOM Dashboard is only accessible to administrators and managers.</p>
          <Button variant="outline" onClick={() => navigate("/cms")}>Back to Cases</Button>
        </div>
      </div>
    );
  }

  const utils = trpc.useUtils();
  const currentWeek = getWeekKey();

  const [regionFilter, setRegionFilter] = useState<string>("");
  const [weekFilter, setWeekFilter] = useState<string>(currentWeek);
  const [passdownForm, setPassdownForm] = useState({
    content: "",
    highlights: "",
    escalations: "",
    staffingNotes: "",
  });
  const [existingId, setExistingId] = useState<number | undefined>();

  const { data: passdowns = [], isLoading: passdownsLoading } = trpc.cms.som.passdowns.list.useQuery({
    region: regionFilter,
    weekKey: weekFilter,
  });

  const { data: performance = [] } = trpc.cms.som.performance.useQuery({
    weekKey: weekFilter !== currentWeek ? weekFilter : undefined,
  });

  const saveMut = trpc.cms.som.passdowns.save.useMutation({
    onSuccess: () => {
      toast.success("Passdown saved");
      utils.cms.som.passdowns.list.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const sendHandoffMut = trpc.cms.som.passdowns.sendHandoffEmail.useMutation({
    onSuccess: (data) => {
      toast.success(`Handoff digest emailed to ${data.sentTo} recipients`);
    },
    onError: (e) => toast.error(e.message),
  });

  // Load existing passdown for current region/week
  const existingPassdown = passdowns.find(p => p.region === regionFilter && p.weekKey === weekFilter);

  function loadPassdown(p: typeof existingPassdown) {
    if (!p) return;
    setPassdownForm({
      content: p.content,
      highlights: p.highlights ?? "",
      escalations: p.escalations ?? "",
      staffingNotes: p.staffingNotes ?? "",
    });
    setExistingId(p.id);
  }

  function handleSave() {
    if (!passdownForm.content.trim()) return toast.error("Content required");
    saveMut.mutate({
      id: existingId,
      somName: user?.name ?? "SOM",
      somEmail: user?.email ?? undefined,
      region: regionFilter,
      weekKey: weekFilter,
      content: passdownForm.content,
      highlights: passdownForm.highlights || undefined,
      escalations: passdownForm.escalations || undefined,
      staffingNotes: passdownForm.staffingNotes || undefined,
    });
  }

  // Generate week options (last 12 weeks)
  const weekOptions: string[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i * 7);
    weekOptions.push(getWeekKey(d));
  }

  return (
    <div className="min-h-screen bg-background text-foreground p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Link href="/cms">
            <Button variant="outline" size="sm" className="border-border text-muted-foreground hover:text-foreground bg-transparent h-8 w-8 p-0">
              <ArrowLeft size={14} />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-foreground">SOM Dashboard</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Senior Operations Manager oversight and passdowns</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Select value={weekFilter} onValueChange={setWeekFilter}>
            <SelectTrigger className="w-32 bg-card border-border text-foreground h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-card border-border">
              {weekOptions.map(w => <SelectItem key={w} value={w}>{w}{w === currentWeek ? " (Current)" : ""}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="flex rounded-lg overflow-hidden border border-border">
            {REGIONS.map(r => (
              <button
                key={r}
                onClick={() => setRegionFilter(r)}
                className="px-3 py-1.5 text-xs font-medium transition-colors"
                style={{
                  background: regionFilter === r ? REGION_COLORS[r] : "#161b22",
                  color: regionFilter === r ? "#fff" : "#9ca3af",
                }}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SOM Performance Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        {performance.map(som => (
          <div key={som.id} className="bg-card border border-border rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold" style={{ background: `${REGION_COLORS[som.region]}22`, color: REGION_COLORS[som.region] }}>
                {som.name.charAt(0)}
              </div>
              <div>
                <div className="font-semibold text-foreground text-sm">{som.name}</div>
                <Badge className="text-xs h-4 px-1.5" style={{ background: `${REGION_COLORS[som.region]}22`, color: REGION_COLORS[som.region], borderColor: `${REGION_COLORS[som.region]}44` }}>{som.region}</Badge>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-lg font-bold text-primary">{som.activeCases}</div>
                <div className="text-xs text-muted-foreground">Active</div>
              </div>
              <div>
                <div className="text-lg font-bold text-[#2ed573]">{som.archivedCases}</div>
                <div className="text-xs text-muted-foreground">Archived</div>
              </div>
              <div>
                <div className="text-lg font-bold" style={{ color: som.efficiency >= 100 ? "#ff4757" : som.efficiency >= 80 ? "#ffa502" : "#2ed573" }}>{som.efficiency}%</div>
                <div className="text-xs text-muted-foreground">Efficiency</div>
              </div>
            </div>
          </div>
        ))}
        {performance.length === 0 && (
          <div className="col-span-3 bg-card border border-border rounded-lg p-6 text-center text-muted-foreground">
            <Shield size={28} className="mx-auto mb-2 opacity-40" />
            <p className="text-sm">No SOM data. Add team members with the "som" role in Team Roster.</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {/* Passdown Editor */}
        <div className="bg-card border border-border rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Shield size={14} className="text-primary" /> {regionFilter} Passdown — {weekFilter}
            </h3>
            {existingPassdown && !existingId && (
              <Button size="sm" variant="outline" onClick={() => loadPassdown(existingPassdown)} className="h-7 text-xs border-border text-muted-foreground hover:text-foreground bg-transparent">
                Load Existing
              </Button>
            )}
          </div>
          <div className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground">Passdown Content *</Label>
              <Textarea
                value={passdownForm.content}
                onChange={e => setPassdownForm(f => ({ ...f, content: e.target.value }))}
                placeholder="Weekly operational summary, key activities, case updates..."
                rows={6}
                className="mt-1 bg-background border-border text-foreground text-sm"
              />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Highlights</Label>
              <Textarea
                value={passdownForm.highlights}
                onChange={e => setPassdownForm(f => ({ ...f, highlights: e.target.value }))}
                placeholder="Key achievements, milestones, positive outcomes..."
                rows={2}
                className="mt-1 bg-background border-border text-foreground text-sm"
              />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Escalations</Label>
              <Textarea
                value={passdownForm.escalations}
                onChange={e => setPassdownForm(f => ({ ...f, escalations: e.target.value }))}
                placeholder="Active escalations, blockers, items needing attention..."
                rows={2}
                className="mt-1 bg-background border-border text-foreground text-sm"
              />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Staffing Notes</Label>
              <Textarea
                value={passdownForm.staffingNotes}
                onChange={e => setPassdownForm(f => ({ ...f, staffingNotes: e.target.value }))}
                placeholder="PTO, capacity issues, new starters, training..."
                rows={2}
                className="mt-1 bg-background border-border text-foreground text-sm"
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSave} disabled={saveMut.isPending} className="flex-1 bg-primary hover:bg-[#1a7fd4] text-foreground">
                <Save size={14} className="mr-2" />
                {saveMut.isPending ? "Saving..." : existingId ? "Update Passdown" : "Save Passdown"}
              </Button>
              {existingId && (
                <Button
                  variant="outline"
                  onClick={() => sendHandoffMut.mutate({ passdownId: existingId, region: regionFilter })}
                  disabled={sendHandoffMut.isPending}
                  className="flex-1 border-[#2ed573] text-[#2ed573] hover:bg-[#2ed573]/10"
                >
                  <Mail size={14} className="mr-2" />
                  {sendHandoffMut.isPending ? "Sending..." : "Email Handoff Digest"}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Historical Passdowns */}
        <div className="bg-card border border-border rounded-lg p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
            <Clock size={14} className="text-[#ffa502]" /> Recent Passdowns — {regionFilter}
          </h3>
          {passdownsLoading && <div className="text-center py-4 text-muted-foreground text-sm">Loading...</div>}
          {!passdownsLoading && passdowns.length === 0 && (
            <div className="text-center py-8 text-muted-foreground text-sm">No passdowns yet for this region.</div>
          )}
          <div className="space-y-3 max-h-[500px] overflow-y-auto">
            {passdowns.map(p => (
              <div key={p.id} className="border border-border rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-muted-foreground">{p.weekKey}</span>
                    <span className="text-xs text-muted-foreground">by {p.somName}</span>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => { loadPassdown(p); setExistingId(p.id); }} className="h-5 text-xs border-border text-muted-foreground hover:text-foreground bg-transparent px-2">
                    Edit
                  </Button>
                </div>
                <p className="text-xs text-foreground line-clamp-3">{p.content}</p>
                {p.escalations && (
                  <div className="mt-1.5 text-xs text-[#ff4757] line-clamp-1">⚠ {p.escalations}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
