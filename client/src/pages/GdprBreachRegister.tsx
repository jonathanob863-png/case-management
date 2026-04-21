import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SectionEditor } from "@/components/SectionEditor";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertTriangle, Clock, Shield, Plus, FileText, CheckCircle, Bell, Loader2, ChevronDown, ChevronRight, ExternalLink } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { STALE_STANDARD } from "../lib/queryConfig";

const SEVERITY_COLORS: Record<string, string> = {
  low: "bg-blue-500/20 text-primary border-blue-500/30",
  medium: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  high: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  critical: "bg-red-500/20 text-red-400 border-red-500/30",
};

const STATUS_COLORS: Record<string, string> = {
  discovered: "bg-red-500/20 text-red-400",
  assessing: "bg-amber-500/20 text-amber-400",
  notifying: "bg-blue-500/20 text-primary",
  remediated: "bg-green-500/20 text-green-400",
  closed: "bg-muted text-muted-foreground",
};

const DATA_CATEGORIES = [
  "Name", "Email address", "Phone number", "Home address", "Date of birth",
  "National ID / Passport", "Financial data", "Health data", "Biometric data",
  "Location data", "Online identifiers", "Employment data", "Criminal records",
  "Political opinions", "Religious beliefs", "Trade union membership",
];

const REGIONS = [
  "EU/EEA", "United Kingdom", "United States", "China", "Brazil",
  "Australia", "Singapore", "South Korea", "UAE", "South Africa", "Global",
];

function CountdownBadge({ hoursRemaining, isOverdue }: { hoursRemaining: number | null; isOverdue: boolean }) {
  if (hoursRemaining === null) return null;
  if (isOverdue) return <Badge className="bg-red-500/20 text-red-400 border-red-500/30 animate-pulse">⚠ 72h OVERDUE</Badge>;
  if (hoursRemaining <= 12) return <Badge className="bg-red-500/20 text-red-400 border-red-500/30">{hoursRemaining}h remaining</Badge>;
  if (hoursRemaining <= 24) return <Badge className="bg-orange-500/20 text-orange-400 border-orange-500/30">{hoursRemaining}h remaining</Badge>;
  return <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30">{hoursRemaining}h remaining</Badge>;
}

function ReportBreachDialog({ onSuccess }: { onSuccess: () => void }) {
  const [open, setOpen] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedRegions, setSelectedRegions] = useState<string[]>([]);
  const [form, setForm] = useState({
    title: "", severity: "medium" as const, breachType: "confidentiality" as const,
    description: "", estimatedRecords: "", immediateActions: "", managerEmail: "",
    supervisoryAuthorityRequired: false,
  });

  const mutation = trpc.gdprBreach.report.useMutation({
    onSuccess: (data) => {
      toast.success("Breach reported", {
        description: `72-hour deadline: ${new Date(data.deadline72h).toLocaleString()}. Notifications sent.`,
      });
      setOpen(false);
      onSuccess();
    },
    onError: (e) => toast.error("Error reporting breach", { description: e.message }),
  });

  const toggleCategory = (cat: string) =>
    setSelectedCategories(prev => prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]);
  const toggleRegion = (r: string) =>
    setSelectedRegions(prev => prev.includes(r) ? prev.filter(x => x !== r) : [...prev, r]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 bg-red-600 hover:bg-red-700 text-foreground"><AlertTriangle size={14} /> Report Breach</Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-400"><AlertTriangle size={18} /> Report Data Breach</DialogTitle>
          <p className="text-xs text-muted-foreground">Under GDPR Article 33, high-risk breaches must be reported to the supervisory authority within 72 hours of discovery.</p>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div>
            <Label>Breach Title *</Label>
            <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Unauthorised access to customer database" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>Severity *</Label>
              <Select value={form.severity} onValueChange={v => setForm(f => ({ ...f, severity: v as any }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[["low", "Low"], ["medium", "Medium"], ["high", "High"], ["critical", "Critical"]].map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Breach Type *</Label>
              <Select value={form.breachType} onValueChange={v => setForm(f => ({ ...f, breachType: v as any }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[["confidentiality", "Confidentiality"], ["integrity", "Integrity"], ["availability", "Availability"], ["combined", "Combined"]].map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Description *</Label>
            <SectionEditor label="" value={form.description} onChange={(v) => setForm(f => ({ ...f, description: v }))} placeholder="Describe what happened, how it was discovered, and what data was affected..." rows={3} context="GDPR data breach description" />
          </div>
          <div>
            <Label>Categories of Personal Data Affected</Label>
            <div className="flex flex-wrap gap-2 mt-2">
              {DATA_CATEGORIES.map(cat => (
                <button key={cat} onClick={() => toggleCategory(cat)}
                  className={`text-xs px-2 py-1 rounded border transition-colors ${selectedCategories.includes(cat) ? "bg-red-500/20 text-red-400 border-red-500/30" : "border-border text-muted-foreground hover:border-red-500/30"}`}>
                  {cat}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>Estimated Records Affected</Label>
              <Input type="number" value={form.estimatedRecords} onChange={e => setForm(f => ({ ...f, estimatedRecords: e.target.value }))} placeholder="e.g. 1500" />
            </div>
            <div>
              <Label>Manager Email (for notifications)</Label>
              <Input type="email" value={form.managerEmail} onChange={e => setForm(f => ({ ...f, managerEmail: e.target.value }))} placeholder="manager@company.com" />
            </div>
          </div>
          <div>
            <Label>Affected Regions / Jurisdictions</Label>
            <div className="flex flex-wrap gap-2 mt-2">
              {REGIONS.map(r => (
                <button key={r} onClick={() => toggleRegion(r)}
                  className={`text-xs px-2 py-1 rounded border transition-colors ${selectedRegions.includes(r) ? "bg-blue-500/20 text-primary border-blue-500/30" : "border-border text-muted-foreground hover:border-blue-500/30"}`}>
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label>Immediate Actions Taken</Label>
            <SectionEditor label="" value={form.immediateActions} onChange={(v) => setForm(f => ({ ...f, immediateActions: v }))} placeholder="e.g. Access revoked, affected systems isolated, IT security notified..." rows={2} context="GDPR breach immediate actions taken" />
          </div>
          <div className="flex items-center gap-3 p-3 rounded-lg border border-amber-500/30 bg-amber-500/5">
            <input type="checkbox" id="authority" checked={form.supervisoryAuthorityRequired}
              onChange={e => setForm(f => ({ ...f, supervisoryAuthorityRequired: e.target.checked }))} className="w-4 h-4" />
            <label htmlFor="authority" className="text-sm text-amber-300 cursor-pointer">
              This breach is likely to result in a risk to individuals' rights and freedoms — supervisory authority notification required (Art. 33 GDPR)
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button className="bg-red-600 hover:bg-red-700 text-foreground" onClick={() => mutation.mutate({
              title: form.title,
              severity: form.severity,
              breachType: form.breachType,
              description: form.description,
              dataCategories: selectedCategories,
              estimatedRecords: form.estimatedRecords ? parseInt(form.estimatedRecords) : undefined,
              affectedRegions: selectedRegions,
              immediateActions: form.immediateActions || undefined,
              managerEmail: form.managerEmail || undefined,
              supervisoryAuthorityRequired: form.supervisoryAuthorityRequired,
            })} disabled={mutation.isPending || !form.title.trim() || !form.description.trim()}>
              {mutation.isPending ? <><Loader2 size={14} className="animate-spin mr-2" />Reporting...</> : "Report Breach & Start 72h Clock"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function BreachCard({ breach, onUpdate }: { breach: any; onUpdate: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [draftLoading, setDraftLoading] = useState(false);

  const updateMutation = trpc.gdprBreach.update.useMutation({
    onSuccess: () => { toast.success("Breach updated"); onUpdate(); },
    onError: (e) => toast.error("Error", { description: e.message }),
  });

  const markNotifiedMutation = trpc.gdprBreach.markAuthorityNotified.useMutation({
    onSuccess: () => { toast.success("Authority notification recorded"); onUpdate(); },
    onError: (e) => toast.error("Error", { description: e.message }),
  });

  const draftMutation = trpc.gdprBreach.generateAuthorityDraft.useMutation({
    onSuccess: (data) => {
      toast.success("Draft generated", { description: "Supervisory authority notification draft is ready" });
      setDraftLoading(false);
      onUpdate();
    },
    onError: (e) => { toast.error("Error generating draft", { description: e.message }); setDraftLoading(false); },
  });

  const dataCategories = (() => { try { return JSON.parse(breach.data_categories || "[]"); } catch { return []; } })();
  const affectedRegions = (() => { try { return JSON.parse(breach.affected_regions || "[]"); } catch { return []; } })();

  return (
    <div className={`rounded-lg border p-4 ${breach.isOverdue ? "border-red-500/50 bg-red-500/5" : breach.hoursRemaining !== null && breach.hoursRemaining <= 24 ? "border-orange-500/30 bg-orange-500/5" : "border-border bg-card/50"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <AlertTriangle size={18} className={breach.severity === "critical" ? "text-red-400 mt-0.5" : breach.severity === "high" ? "text-orange-400 mt-0.5" : "text-amber-400 mt-0.5"} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium text-sm">{breach.title}</span>
              <Badge className={SEVERITY_COLORS[breach.severity]}>{breach.severity}</Badge>
              <Badge className={STATUS_COLORS[breach.status]}>{breach.status}</Badge>
              {breach.supervisory_authority_required && !breach.authority_notified_at && (
                <Badge className="bg-red-500/20 text-red-400 border-red-500/30">Authority Notification Required</Badge>
              )}
              {breach.authority_notified_at && (
                <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Authority Notified</Badge>
              )}
            </div>
            <div className="flex items-center gap-3 mt-1 flex-wrap">
              <span className="text-xs text-muted-foreground">Reported by {breach.reported_by}</span>
              <span className="text-xs text-muted-foreground">{new Date(breach.discovered_at).toLocaleString()}</span>
              {breach.hoursElapsed !== undefined && <span className="text-xs text-muted-foreground">{breach.hoursElapsed}h elapsed</span>}
              <CountdownBadge hoursRemaining={breach.hoursRemaining} isOverdue={breach.isOverdue} />
            </div>
            {dataCategories.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {dataCategories.slice(0, 4).map((c: string) => <span key={c} className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{c}</span>)}
                {dataCategories.length > 4 && <span className="text-xs text-muted-foreground">+{dataCategories.length - 4} more</span>}
              </div>
            )}
          </div>
        </div>
        <button onClick={() => setExpanded(!expanded)} className="text-muted-foreground hover:text-foreground shrink-0">
          {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>
      </div>

      {expanded && (
        <div className="mt-4 space-y-4 border-t border-border pt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-muted-foreground mb-1">Description</p>
              <p>{breach.description}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Immediate Actions</p>
              <p>{breach.immediate_actions || "Not documented"}</p>
            </div>
            {breach.root_cause && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Root Cause</p>
                <p>{breach.root_cause}</p>
              </div>
            )}
            {affectedRegions.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Affected Regions</p>
                <p>{affectedRegions.join(", ")}</p>
              </div>
            )}
            {breach.estimated_records && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Estimated Records</p>
                <p>{breach.estimated_records.toLocaleString()}</p>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-2">
            {breach.status === "discovered" && (
              <Button size="sm" variant="outline" onClick={() => updateMutation.mutate({ id: breach.id, status: "assessing" })}>
                Start Assessment
              </Button>
            )}
            {breach.status === "assessing" && (
              <Button size="sm" variant="outline" onClick={() => updateMutation.mutate({ id: breach.id, status: "notifying" })}>
                Move to Notifying
              </Button>
            )}
            {breach.supervisory_authority_required && !breach.authority_notified_at && (
              <>
                <Button size="sm" className="gap-1 bg-amber-600 hover:bg-amber-700 text-foreground" onClick={() => {
                  setDraftLoading(true);
                  draftMutation.mutate({ id: breach.id });
                }} disabled={draftLoading}>
                  {draftLoading ? <Loader2 size={12} className="animate-spin" /> : <FileText size={12} />}
                  Generate Authority Draft
                </Button>
                <Button size="sm" variant="outline" className="gap-1" onClick={() => markNotifiedMutation.mutate({ id: breach.id })}>
                  <CheckCircle size={12} /> Mark Authority Notified
                </Button>
              </>
            )}
            {!breach.subjects_notified && breach.severity !== "low" && (
              <Button size="sm" variant="outline" className="gap-1" onClick={() => updateMutation.mutate({ id: breach.id, subjectsNotified: true })}>
                <Bell size={12} /> Mark Subjects Notified
              </Button>
            )}
            {breach.status !== "closed" && breach.status !== "remediated" && (
              <Button size="sm" variant="outline" onClick={() => updateMutation.mutate({ id: breach.id, status: "remediated" })}>
                Mark Remediated
              </Button>
            )}
            {breach.status === "remediated" && (
              <Button size="sm" variant="outline" onClick={() => updateMutation.mutate({ id: breach.id, status: "closed" })}>
                Close Breach
              </Button>
            )}
          </div>

          {/* Authority notification draft */}
          {breach.authority_notification_draft && (
            <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-4">
              <p className="text-xs font-medium text-primary mb-2 flex items-center gap-1"><FileText size={12} /> Supervisory Authority Notification Draft</p>
              <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-sans leading-relaxed max-h-64 overflow-y-auto">{breach.authority_notification_draft}</pre>
              <Button size="sm" variant="outline" className="mt-2 text-xs" onClick={() => {
                navigator.clipboard.writeText(breach.authority_notification_draft);
                toast.success("Copied to clipboard");
              }}>Copy Draft</Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function GdprBreachRegister() {
  const [, navigate] = useLocation();
  const { data: dashboard } = trpc.gdprBreach.getDashboard.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: breaches, refetch } = trpc.gdprBreach.list.useQuery({});

  const activeBreaches = breaches?.filter((b: any) => !["closed"].includes(b.status)) ?? [];
  const closedBreaches = breaches?.filter((b: any) => b.status === "closed") ?? [];

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><AlertTriangle size={22} className="text-red-400" /> GDPR Breach Register</h1>
          <p className="text-muted-foreground text-sm mt-1">Article 33/34 GDPR — 72-hour supervisory authority notification workflow. All breaches are logged, assessed, and tracked to closure.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate("/gdpr-compliance")} className="text-xs gap-1">
            <ExternalLink size={12} /> GDPR Compliance
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate("/iso-audit")} className="text-xs gap-1">
            <ExternalLink size={12} /> ISO Audit
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate("/cms")} className="text-xs gap-1">
            <ExternalLink size={12} /> Open Case
          </Button>
          <ReportBreachDialog onSuccess={refetch} />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
        {[
          { label: "Active Breaches", value: dashboard?.stats?.active ?? 0, color: "text-red-400" },
          { label: "High/Critical", value: dashboard?.stats?.high_severity ?? 0, color: "text-orange-400" },
          { label: "72h Overdue", value: dashboard?.stats?.overdue ?? 0, color: "text-red-400" },
          { label: "Pending Authority", value: dashboard?.stats?.pending_authority ?? 0, color: "text-amber-400" },
          { label: "Total Recorded", value: dashboard?.stats?.total ?? 0, color: "text-primary" },
        ].map(s => (
          <Card key={s.label}>
            <CardContent className="pt-4 pb-4 text-center">
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
              <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* 72h guidance banner */}
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4">
        <p className="text-sm font-medium text-amber-300 mb-1">GDPR Article 33 — 72-Hour Rule</p>
        <p className="text-xs text-muted-foreground">When a personal data breach is likely to result in a risk to the rights and freedoms of individuals, the controller must notify the competent supervisory authority without undue delay and, where feasible, not later than 72 hours after having become aware of it. If notification is not made within 72 hours, it must be accompanied by reasons for the delay.</p>
      </div>

      {/* Active breaches */}
      {activeBreaches.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground">Active Breaches ({activeBreaches.length})</h2>
          {activeBreaches.map((b: any) => <BreachCard key={b.id} breach={b} onUpdate={refetch} />)}
        </div>
      )}

      {activeBreaches.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <Shield size={40} className="mx-auto mb-3 text-green-400 opacity-60" />
          <p className="text-sm font-medium text-green-400">No active breaches</p>
          <p className="text-xs mt-1">Use the "Report Breach" button immediately when a breach is discovered to start the 72-hour clock.</p>
        </div>
      )}

      {/* Closed breaches */}
      {closedBreaches.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground">Closed Breaches ({closedBreaches.length})</h2>
          {closedBreaches.map((b: any) => <BreachCard key={b.id} breach={b} onUpdate={refetch} />)}
        </div>
      )}
    </div>
  );
}
