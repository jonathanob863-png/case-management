import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Plus, ArrowLeft, Users, BarChart2, Clock, Briefcase } from "lucide-react";
import { Link } from "wouter";

const REGION_COLORS: Record<string, string> = {
  EMEA: "#1e90ff",
  APAC: "#2ed573",
  AMER: "#ffa502",
};

export default function CmsTeam() {
  const utils = trpc.useUtils();
  const [regionFilter, setRegionFilter] = useState<string>("all");
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    name: "", email: "", region: "EMEA" as "EMEA" | "APAC" | "AMER",
    role: "analyst" as "analyst" | "som" | "admin",
    smeProducts: "", ptoAllowance: "25", weeklyCapacityHours: "36",
  });

  const { data: workload = [], isLoading } = trpc.cms.team.workload.useQuery({
    region: regionFilter !== "all" ? regionFilter as any : undefined,
  });

  const createMut = trpc.cms.team.create.useMutation({
    onSuccess: () => {
      toast.success("Team member added");
      setAddOpen(false);
      setForm({ name: "", email: "", region: "EMEA", role: "analyst", smeProducts: "", ptoAllowance: "25", weeklyCapacityHours: "36" });
      utils.cms.team.workload.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMut = trpc.cms.team.update.useMutation({
    onSuccess: () => {
      toast.success("Updated");
      utils.cms.team.workload.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const totalCases = workload.reduce((s, m) => s + m.leadCases, 0);
  const totalPhc = workload.reduce((s, m) => s + m.totalPhc, 0);
  const avgEfficiency = workload.length > 0
    ? Math.round(workload.reduce((s, m) => s + m.efficiency, 0) / workload.length)
    : 0;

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
            <h1 className="text-2xl font-bold text-foreground">Team Workload</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Analyst roster and case distribution</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Select value={regionFilter} onValueChange={setRegionFilter}>
            <SelectTrigger className="w-28 bg-card border-border text-foreground h-9">
              <SelectValue placeholder="Region" />
            </SelectTrigger>
            <SelectContent className="bg-card border-border">
              <SelectItem value="all">All Regions</SelectItem>
              {["EMEA", "APAC", "AMER", "LATAM", "Global"].map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button size="sm" onClick={() => setAddOpen(true)} className="bg-primary hover:bg-[#1a7fd4] text-foreground">
            <Plus size={14} className="mr-1.5" /> Add Member
          </Button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {[
          { label: "Team Members", value: workload.length, icon: <Users size={16} />, color: "var(--primary)" },
          { label: "Active Cases", value: totalCases, icon: <Briefcase size={16} />, color: "#ffa502" },
          { label: "Total PHC", value: `${Math.round(totalPhc * 10) / 10}h`, icon: <Clock size={16} />, color: "#2ed573" },
          { label: "Avg Efficiency", value: `${avgEfficiency}%`, icon: <BarChart2 size={16} />, color: "#9c5fff" },
        ].map(s => (
          <div key={s.label} className="bg-card border border-border rounded-lg p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg" style={{ background: `${s.color}22`, color: s.color }}>{s.icon}</div>
            <div>
              <div className="text-xl font-bold text-foreground">{s.value}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Workload Cards */}
      {isLoading && <div className="text-center py-8 text-muted-foreground">Loading team...</div>}
      {!isLoading && workload.length === 0 && (
        <div className="text-center py-12 text-muted-foreground bg-card border border-border rounded-lg">
          <Users size={40} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm font-medium text-muted-foreground">No team members found</p>
          <p className="text-xs mt-1">Add analysts using the button above to see workload data here.</p>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3">
        {workload.map(m => {
          const capacityUsed = m.weeklyCapacityHours ? Math.min(100, Math.round((m.totalPhc / m.weeklyCapacityHours) * 100)) : 0;
          return (
            <div key={m.id} className="bg-card border border-border rounded-lg p-4">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold" style={{ background: `${REGION_COLORS[m.region]}22`, color: REGION_COLORS[m.region] }}>
                    {m.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{m.name}</span>
                      <Badge className="text-xs h-4 px-1.5" style={{ background: `${REGION_COLORS[m.region]}22`, color: REGION_COLORS[m.region], borderColor: `${REGION_COLORS[m.region]}44` }}>{m.region}</Badge>
                      {m.role !== "analyst" && <Badge variant="outline" className="text-xs h-4 px-1.5 capitalize">{m.role}</Badge>}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">{m.email}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs border-border text-muted-foreground hover:text-foreground bg-transparent"
                    onClick={() => updateMut.mutate({ id: m.id, isActive: false })}
                  >
                    Deactivate
                  </Button>
                </div>
              </div>

              {/* Metrics row */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 mb-3">
                {[
                  { label: "Lead Cases", value: m.leadCases, color: "var(--primary)" },
                  { label: "Support", value: m.supportCases, color: "#9c5fff" },
                  { label: "Review", value: m.reviewCases, color: "#ffa502" },
                  { label: "PHC", value: `${m.totalPhc}h`, color: "#2ed573" },
                  { label: "AHC", value: `${m.totalAhc}h`, color: "#2ed573" },
                  { label: "PTO Left", value: `${m.ptoRemaining}d`, color: m.ptoRemaining < 5 ? "#ff4757" : "#8b949e" },
                ].map(stat => (
                  <div key={stat.label} className="text-center">
                    <div className="text-lg font-bold" style={{ color: stat.color }}>{stat.value}</div>
                    <div className="text-xs text-muted-foreground">{stat.label}</div>
                  </div>
                ))}
              </div>

              {/* Capacity bar */}
              <div className="mb-3">
                <div className="flex justify-between text-xs text-muted-foreground mb-1">
                  <span>Weekly Capacity</span>
                  <span>{m.totalPhc}h / {m.weeklyCapacityHours}h ({capacityUsed}%)</span>
                </div>
                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${capacityUsed}%`,
                      background: capacityUsed > 90 ? "#ff4757" : capacityUsed > 70 ? "#ffa502" : "#2ed573",
                    }}
                  />
                </div>
              </div>

              {/* SME products */}
              {m.smeProducts && (
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-xs text-muted-foreground">SME:</span>
                  {m.smeProducts.split(",").map(p => (
                    <Badge key={p} variant="outline" className="text-xs h-4 px-1.5 border-border text-muted-foreground">{p.trim()}</Badge>
                  ))}
                </div>
              )}

              {/* Active cases preview */}
              {m.activeCasesList.length > 0 && (
                <div className="mt-3 pt-3 border-t border-border">
                  <div className="text-xs text-muted-foreground mb-1.5">Active Cases</div>
                  <div className="space-y-1">
                    {m.activeCasesList.map(c => (
                      <div key={c.id} className="flex items-center gap-2 text-xs">
                        <span className="font-mono text-muted-foreground w-28">{c.caseRef}</span>
                        <span className="text-foreground truncate flex-1">{c.title}</span>
                        <span className="text-muted-foreground">{c.phc ?? 0}h</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Member Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle>Add Team Member</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Name *</Label>
                <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Full name" className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Email *</Label>
                <Input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="email@example.com" className="mt-1 bg-background border-border text-foreground" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Region</Label>
                <Select value={form.region} onValueChange={v => setForm(f => ({ ...f, region: v as any }))}>
                  <SelectTrigger className="mt-1 bg-background border-border text-foreground">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {["EMEA", "APAC", "AMER", "LATAM", "Global"].map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Role</Label>
                <Select value={form.role} onValueChange={v => setForm(f => ({ ...f, role: v as any }))}>
                  <SelectTrigger className="mt-1 bg-background border-border text-foreground">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    <SelectItem value="analyst">Analyst</SelectItem>
                    <SelectItem value="som">SOM</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">SME Products (comma-separated)</Label>
              <Input value={form.smeProducts} onChange={e => setForm(f => ({ ...f, smeProducts: e.target.value }))} placeholder="Monitoring, Due Diligence, ..." className="mt-1 bg-background border-border text-foreground" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">PTO Allowance (days)</Label>
                <Input type="number" value={form.ptoAllowance} onChange={e => setForm(f => ({ ...f, ptoAllowance: e.target.value }))} className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Weekly Capacity (hrs)</Label>
                <Input type="number" value={form.weeklyCapacityHours} onChange={e => setForm(f => ({ ...f, weeklyCapacityHours: e.target.value }))} className="mt-1 bg-background border-border text-foreground" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setAddOpen(false)} className="border-border text-muted-foreground bg-transparent">Cancel</Button>
              <Button onClick={() => {
                if (!form.name.trim() || !form.email.trim()) return toast.error("Name and email required");
                createMut.mutate({
                  name: form.name, email: form.email, region: form.region, role: form.role,
                  smeProducts: form.smeProducts || undefined,
                  ptoAllowance: parseFloat(form.ptoAllowance) || 25,
                  weeklyCapacityHours: parseFloat(form.weeklyCapacityHours) || 36,
                });
              }} disabled={createMut.isPending} className="bg-primary hover:bg-[#1a7fd4] text-foreground">
                {createMut.isPending ? "Adding..." : "Add Member"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
