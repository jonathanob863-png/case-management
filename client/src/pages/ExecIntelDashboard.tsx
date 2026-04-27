import { useState, useMemo } from "react";
import { useRegions } from "@/hooks/useRegions";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Building2, UserCircle, Eye, ShieldAlert, Search, FileText,
  CheckCircle2, XCircle, Clock, AlertTriangle, TrendingUp, TrendingDown,
  Plus, Send, BarChart3, Globe, Calendar, Filter, RefreshCw,
  ChevronRight, ExternalLink, Trash2, Play, Pause,
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

/* ── Helpers ───────────────────────────────────────────────────────── */
const riskColor: Record<string, string> = {
  low: "bg-green-500/20 text-green-400 border-green-500/30",
  medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  high: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  critical: "bg-red-500/20 text-red-400 border-red-500/30",
};
const sentimentColor: Record<string, string> = {
  negative: "bg-red-500/20 text-red-400",
  neutral: "bg-muted/20 text-muted-foreground",
  positive: "bg-green-500/20 text-green-400",
  nstr: "bg-blue-500/20 text-primary",
};
const statusColor: Record<string, string> = {
  active: "bg-green-500/20 text-green-400",
  paused: "bg-yellow-500/20 text-yellow-400",
  archived: "bg-muted/20 text-muted-foreground",
  pending: "bg-yellow-500/20 text-yellow-400",
  approved: "bg-green-500/20 text-green-400",
  rejected: "bg-red-500/20 text-red-400",
};
const fmt = (d: any) => d ? new Date(d).toLocaleDateString("en-GB") : "—";

type Tab = "overview" | "companies" | "executives" | "monitoring" | "pii" | "searches" | "approvals" | "reports";

export default function ExecIntelDashboard() {
  const { regions: REGIONS } = useRegions();
  const [tab, setTab] = useState<Tab>("overview");
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | undefined>();
  const [selectedExecId, setSelectedExecId] = useState<number | undefined>();

  const tabs: { key: Tab; label: string; icon: any }[] = [
    { key: "overview", label: "Overview", icon: BarChart3 },
    { key: "companies", label: "Companies", icon: Building2 },
    { key: "executives", label: "Executives", icon: UserCircle },
    { key: "monitoring", label: "Monitoring", icon: Eye },
    { key: "pii", label: "PII Analysis", icon: ShieldAlert },
    { key: "searches", label: "Searches", icon: Search },
    { key: "approvals", label: "Approvals", icon: CheckCircle2 },
    { key: "reports", label: "Reports", icon: FileText },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Executive Intelligence</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Monitor executive digital footprint, sentiment, PII exposure, and threat landscape
          </p>
        </div>
      </div>

      {/* Tab navigation */}
      <div className="flex gap-1 bg-card/50 rounded-lg p-1 overflow-x-auto">
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
              tab === t.key ? "bg-blue-600 text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            }`}
          >
            <t.icon size={16} />
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && <OverviewTab />}
      {tab === "companies" && <CompaniesTab onSelectCompany={(id) => { setSelectedCompanyId(id); setTab("executives"); }} />}
      {tab === "executives" && <ExecutivesTab companyId={selectedCompanyId} onSelectExec={(id) => { setSelectedExecId(id); setTab("monitoring"); }} />}
      {tab === "monitoring" && <MonitoringTab execId={selectedExecId} />}
      {tab === "pii" && <PiiTab execId={selectedExecId} />}
      {tab === "searches" && <SearchesTab execId={selectedExecId} />}
      {tab === "approvals" && <ApprovalsTab />}
      {tab === "reports" && <ReportsTab />}
    </div>
  );
}

/* ── OVERVIEW TAB ──────────────────────────────────────────────────── */
function OverviewTab() {
  const { data: stats, isLoading } = trpc.execIntel.getDashboard.useQuery(undefined, { staleTime: STALE_STANDARD });

  if (isLoading) return <div className="text-muted-foreground py-8 text-center">Loading dashboard...</div>;
  if (!stats) return <div className="text-muted-foreground py-8 text-center">No data available</div>;

  const kpis = [
    { label: "Active Companies", value: stats.activeCompanies, icon: Building2, color: "text-primary" },
    { label: "Active Executives", value: stats.activeExecs, icon: UserCircle, color: "text-purple-400" },
    { label: "Entries (24h)", value: stats.entries24h, icon: Clock, color: "text-cyan-400" },
    { label: "Entries (7d)", value: stats.entries7d, icon: Calendar, color: "text-green-400" },
    { label: "Negatives (7d)", value: stats.negatives7d, icon: TrendingDown, color: stats.negatives7d > 0 ? "text-red-400" : "text-green-400" },
    { label: "Open PII Gaps", value: stats.openPiiGaps, icon: ShieldAlert, color: stats.openPiiGaps > 0 ? "text-orange-400" : "text-green-400" },
    { label: "Pending Approvals", value: stats.pendingApprovals, icon: AlertTriangle, color: stats.pendingApprovals > 0 ? "text-yellow-400" : "text-green-400" },
    { label: "Active Searches", value: stats.activeSearches, icon: Search, color: "text-indigo-400" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpis.map(k => (
          <div key={k.label} className="bg-card/50 border border-border/50 rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <k.icon size={18} className={k.color} />
              <span className={`text-2xl font-bold ${k.color}`}>{k.value}</span>
            </div>
            <p className="text-xs text-muted-foreground">{k.label}</p>
          </div>
        ))}
      </div>

      {/* Sentiment Trend */}
      {stats.sentimentTrend.length > 0 && (
        <div className="bg-card/50 border border-border/50 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-foreground mb-3">30-Day Sentiment Trend</h3>
          <div className="flex gap-1 items-end h-32">
            {stats.sentimentTrend.map((d: any, i: number) => {
              const total = Number(d.negative) + Number(d.neutral) + Number(d.positive) + Number(d.nstr);
              const maxH = 120;
              const h = total > 0 ? Math.max(4, (total / Math.max(...stats.sentimentTrend.map((x: any) => Number(x.negative) + Number(x.neutral) + Number(x.positive) + Number(x.nstr)))) * maxH) : 4;
              const negPct = total > 0 ? (Number(d.negative) / total) * 100 : 0;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1" title={`${fmt(d.date)}: ${total} entries (${d.negative} neg)`}>
                  <div className="w-full rounded-sm overflow-hidden" style={{ height: h }}>
                    <div className="bg-red-500/80" style={{ height: `${negPct}%` }} />
                    <div className="bg-muted/60" style={{ height: `${100 - negPct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between mt-1">
            <span className="text-[10px] text-muted-foreground">{fmt(stats.sentimentTrend[0]?.date)}</span>
            <div className="flex gap-3">
              <span className="text-[10px] text-red-400 flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> Negative</span>
              <span className="text-[10px] text-muted-foreground flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-muted inline-block" /> Other</span>
            </div>
            <span className="text-[10px] text-muted-foreground">{fmt(stats.sentimentTrend[stats.sentimentTrend.length - 1]?.date)}</span>
          </div>
        </div>
      )}

      {/* Top Negative Executives */}
      {stats.topNegative.length > 0 && (
        <div className="bg-card/50 border border-border/50 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-foreground mb-3">Top Executives by Negative Findings (30d)</h3>
          <div className="space-y-2">
            {stats.topNegative.map((e: any, i: number) => (
              <div key={i} className="flex items-center justify-between bg-background/50 rounded px-3 py-2">
                <div>
                  <span className="text-sm text-foreground font-medium">{e.fullName}</span>
                  <span className="text-xs text-muted-foreground ml-2">{e.companyName}</span>
                </div>
                <Badge className="bg-red-500/20 text-red-400">{e.negCount} negative</Badge>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── COMPANIES TAB ─────────────────────────────────────────────────── */
function CompaniesTab({ onSelectCompany }: { onSelectCompany: (id: number) => void }) {
  const { regions: REGIONS } = useRegions();
  const { data: companies, isLoading } = trpc.execIntel.listCompanies.useQuery(undefined, { staleTime: STALE_STANDARD });
  const utils = trpc.useUtils();
  const createMut = trpc.execIntel.createCompany.useMutation({
    onSuccess: () => { utils.execIntel.listCompanies.invalidate(); toast.success("Company added"); setShowAdd(false); },
  });
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ companyName: "", industry: "", region: "Global", riskLevel: "medium" as const, notes: "" });

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-foreground">Companies Under Monitoring</h2>
        <Dialog open={showAdd} onOpenChange={setShowAdd}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus size={14} className="mr-1" /> Add Company</Button>
          </DialogTrigger>
          <DialogContent className="bg-background border-border">
            <DialogHeader><DialogTitle>Add Company</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Company Name *" value={form.companyName} onChange={e => setForm(p => ({ ...p, companyName: e.target.value }))} className="bg-card border-border" />
              <Input placeholder="Industry" value={form.industry} onChange={e => setForm(p => ({ ...p, industry: e.target.value }))} className="bg-card border-border" />
              <div className="grid grid-cols-2 gap-3">
                <Select value={form.region} onValueChange={v => setForm(p => ({ ...p, region: v }))}>
                  <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={form.riskLevel} onValueChange={v => setForm(p => ({ ...p, riskLevel: v as any }))}>
                  <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["low", "medium", "high", "critical"].map(r => <SelectItem key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Textarea placeholder="Notes" value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} className="bg-card border-border" />
              <Button onClick={() => createMut.mutate(form)} disabled={!form.companyName || createMut.isPending} className="w-full">
                {createMut.isPending ? "Adding..." : "Add Company"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="text-muted-foreground py-8 text-center">Loading...</div>
      ) : (
        <div className="grid gap-3">
          {(companies || []).map((c: any) => (
            <div key={c.id} className="bg-card/50 border border-border/50 rounded-lg p-4 hover:border-blue-500/30 transition-colors cursor-pointer" role="button" tabIndex={0} onClick={() => onSelectCompany(c.id)}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Building2 size={20} className="text-primary" />
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{c.companyName}</h3>
                    <p className="text-xs text-muted-foreground">{c.industry || "—"} · {c.region}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge className={riskColor[c.riskLevel]}>{c.riskLevel}</Badge>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">{c.execCount} exec{c.execCount !== 1 ? "s" : ""}</p>
                    <p className="text-xs text-muted-foreground">{c.recentEntries} entries (7d)</p>
                  </div>
                  <ChevronRight size={16} className="text-muted-foreground" />
                </div>
              </div>
            </div>
          ))}
          {(!companies || companies.length === 0) && (
            <div className="text-center py-8 text-muted-foreground">No companies added yet. Click "Add Company" to get started.</div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── EXECUTIVES TAB ────────────────────────────────────────────────── */
function ExecutivesTab({ companyId, onSelectExec }: { companyId?: number; onSelectExec: (id: number) => void }) {
  const { regions: REGIONS } = useRegions();
  const { data: execs, isLoading } = trpc.execIntel.listExecs.useQuery(companyId ? { companyId } : undefined);
  const { data: companies } = trpc.execIntel.listCompanies.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: orpProfiles } = trpc.orp.list.useQuery({ search: "" });
  const { data: cadenceConfigs } = trpc.execIntel.listCadenceConfigs.useQuery(undefined, { staleTime: STALE_STANDARD });
  const utils = trpc.useUtils();
  const createMut = trpc.execIntel.createExec.useMutation({
    onSuccess: () => { utils.execIntel.listExecs.invalidate(); toast.success("Executive added"); setShowAdd(false); },
  });
  const importOrpMut = trpc.execIntel.createFromOrp.useMutation({
    onSuccess: (data) => {
      utils.execIntel.listExecs.invalidate();
      utils.execIntel.listCadenceConfigs.invalidate();
      utils.execIntel.listSearchSchedules.invalidate();
      toast.success(`Executive imported from ORP. ${data.piiGapsCreated} PII gaps created.`);
      setShowOrpImport(false);
    },
  });
  const updateCadenceMut = trpc.execIntel.updateCadenceConfig.useMutation({
    onSuccess: () => { utils.execIntel.getCadenceConfig.invalidate(); utils.execIntel.listCadenceConfigs.invalidate(); toast.success("Cadence updated"); setShowCadence(false); },
  });
  const [showAdd, setShowAdd] = useState(false);
  const [showOrpImport, setShowOrpImport] = useState(false);
  const [showCadence, setShowCadence] = useState(false);
  const [cadenceExecId, setCadenceExecId] = useState(0);
  const [orpForm, setOrpForm] = useState({
    orpProfileId: 0, companyId: companyId || 0,
    cadenceType: "weekly" as const, autoSearch: true,
  });
  const [cadenceForm, setCadenceForm] = useState({
    execId: 0, cadenceType: "weekly" as "daily" | "weekly" | "monthly" | "quarterly",
    isActive: true, enableSentiment: true, enablePiiScan: true,
    enableThreatMonitor: true, enableImpersonation: false,
    enableDarkWeb: false, enableCourtRecords: false,
  });
  const [form, setForm] = useState({
    companyId: companyId || 0, fullName: "", title: "", region: "Global" as const,
    email: "", linkedinUrl: "", twitterHandle: "", riskLevel: "medium" as const, notes: "",
  });

  const openCadenceDialog = (execId: number) => {
    setCadenceExecId(execId);
    const existing = (cadenceConfigs || []).find((c: any) => c.execId === execId);
    if (existing) {
      setCadenceForm({
        execId, cadenceType: existing.cadenceType || "weekly",
        isActive: !!existing.isActive, enableSentiment: !!existing.enableSentiment,
        enablePiiScan: !!existing.enablePiiScan, enableThreatMonitor: !!existing.enableThreatMonitor,
        enableImpersonation: !!existing.enableImpersonation, enableDarkWeb: !!existing.enableDarkWeb,
        enableCourtRecords: !!existing.enableCourtRecords,
      });
    } else {
      setCadenceForm({ execId, cadenceType: "weekly", isActive: true, enableSentiment: true, enablePiiScan: true, enableThreatMonitor: true, enableImpersonation: false, enableDarkWeb: false, enableCourtRecords: false });
    }
    setShowCadence(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-foreground">Executive Profiles</h2>
        <div className="flex gap-2">
          {/* ORP Import Dialog */}
          <Dialog open={showOrpImport} onOpenChange={setShowOrpImport}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline" className="border-purple-500/30 text-purple-400 hover:bg-purple-500/10">
                <RefreshCw size={14} className="mr-1" /> Import from ORP
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-background border-border">
              <DialogHeader><DialogTitle>Import Executive from Online Risk Profile</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">Select a completed ORP profile to import. This will auto-create the executive profile, PII gap analysis entries, cadence configuration, and automated search schedules.</p>
                <Select value={String(orpForm.orpProfileId || "")} onValueChange={v => setOrpForm(p => ({ ...p, orpProfileId: Number(v) }))}>
                  <SelectTrigger className="bg-card border-border"><SelectValue placeholder="Select ORP Profile *" /></SelectTrigger>
                  <SelectContent>{(orpProfiles || []).map((o: any) => <SelectItem key={o.id} value={String(o.id)}>{o.subjectName} ({o.profileRef})</SelectItem>)}</SelectContent>
                </Select>
                <Select value={String(orpForm.companyId || "")} onValueChange={v => setOrpForm(p => ({ ...p, companyId: Number(v) }))}>
                  <SelectTrigger className="bg-card border-border"><SelectValue placeholder="Assign to Company *" /></SelectTrigger>
                  <SelectContent>{(companies || []).map((c: any) => <SelectItem key={c.id} value={String(c.id)}>{c.companyName}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={orpForm.cadenceType} onValueChange={v => setOrpForm(p => ({ ...p, cadenceType: v as any }))}>
                  <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>{["daily", "weekly", "monthly", "quarterly"].map(c => <SelectItem key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)} Cadence</SelectItem>)}</SelectContent>
                </Select>
                <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                  <input type="checkbox" checked={orpForm.autoSearch} onChange={e => setOrpForm(p => ({ ...p, autoSearch: e.target.checked }))} className="rounded" />
                  Auto-create search schedules (sentiment, PII exposure, threat monitoring, impersonation, dark web)
                </label>
                <Button onClick={() => importOrpMut.mutate(orpForm)} disabled={!orpForm.orpProfileId || !orpForm.companyId || importOrpMut.isPending} className="w-full">
                  {importOrpMut.isPending ? "Importing..." : "Import & Configure"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={showAdd} onOpenChange={setShowAdd}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus size={14} className="mr-1" /> Add Executive</Button>
            </DialogTrigger>
            <DialogContent className="bg-background border-border max-w-lg">
            <DialogHeader><DialogTitle>Add Executive</DialogTitle></DialogHeader>
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2">
              <Select value={String(form.companyId || "")} onValueChange={v => setForm(p => ({ ...p, companyId: Number(v) }))}>
                <SelectTrigger className="bg-card border-border"><SelectValue placeholder="Select Company *" /></SelectTrigger>
                <SelectContent>{(companies || []).map((c: any) => <SelectItem key={c.id} value={String(c.id)}>{c.companyName}</SelectItem>)}</SelectContent>
              </Select>
              <Input placeholder="Full Name *" value={form.fullName} onChange={e => setForm(p => ({ ...p, fullName: e.target.value }))} className="bg-card border-border" />
              <Input placeholder="Title / Position" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} className="bg-card border-border" />
              <div className="grid grid-cols-2 gap-3">
                <Select value={form.region} onValueChange={v => setForm(p => ({ ...p, region: v as any }))}>
                  <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>{REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={form.riskLevel} onValueChange={v => setForm(p => ({ ...p, riskLevel: v as any }))}>
                  <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>{["low", "medium", "high", "critical"].map(r => <SelectItem key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <Input placeholder="Email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} className="bg-card border-border" />
              <Input placeholder="LinkedIn URL" value={form.linkedinUrl} onChange={e => setForm(p => ({ ...p, linkedinUrl: e.target.value }))} className="bg-card border-border" />
              <Input placeholder="Twitter/X Handle" value={form.twitterHandle} onChange={e => setForm(p => ({ ...p, twitterHandle: e.target.value }))} className="bg-card border-border" />
              <Textarea placeholder="Notes" value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} className="bg-card border-border" />
              <Button onClick={() => createMut.mutate(form)} disabled={!form.fullName || !form.companyId || createMut.isPending} className="w-full">
                {createMut.isPending ? "Adding..." : "Add Executive"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      </div>

      {/* Cadence Config Dialog (opened programmatically) */}
      <Dialog open={showCadence} onOpenChange={setShowCadence}>
        <DialogContent className="bg-background border-border">
          <DialogHeader><DialogTitle>Cadence Configuration</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Select value={cadenceForm.cadenceType} onValueChange={v => setCadenceForm(p => ({ ...p, cadenceType: v as any }))}>
              <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
              <SelectContent>{["daily", "weekly", "monthly", "quarterly"].map(c => <SelectItem key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</SelectItem>)}</SelectContent>
            </Select>
            <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
              <input type="checkbox" checked={cadenceForm.isActive} onChange={e => setCadenceForm(p => ({ ...p, isActive: e.target.checked }))} className="rounded" />
              Active
            </label>
            <div className="border border-border rounded p-3 space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase">Monitoring Modules</p>
              {([
                { key: "enableSentiment", label: "Sentiment Analysis" },
                { key: "enablePiiScan", label: "PII Exposure Scanning" },
                { key: "enableThreatMonitor", label: "Threat Monitoring" },
                { key: "enableImpersonation", label: "Impersonation Detection" },
                { key: "enableDarkWeb", label: "Dark Web Monitoring" },
                { key: "enableCourtRecords", label: "Court Records Check" },
              ] as const).map(mod => (
                <label key={mod.key} className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                  <input type="checkbox" checked={(cadenceForm as any)[mod.key]} onChange={e => setCadenceForm(p => ({ ...p, [mod.key]: e.target.checked }))} className="rounded" />
                  {mod.label}
                </label>
              ))}
            </div>
            <Button onClick={() => updateCadenceMut.mutate(cadenceForm)} disabled={updateCadenceMut.isPending} className="w-full">
              {updateCadenceMut.isPending ? "Saving..." : "Save Cadence"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {isLoading ? (
        <div className="text-muted-foreground py-8 text-center">Loading...</div>
      ) : (
        <div className="grid gap-3">
          {(execs || []).map((e: any) => (
            <div key={e.id} className="bg-card/50 border border-border/50 rounded-lg p-4 hover:border-purple-500/30 transition-colors cursor-pointer" role="button" tabIndex={0} onClick={() => onSelectExec(e.id)}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <UserCircle size={20} className="text-purple-400" />
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{e.fullName}</h3>
                    <p className="text-xs text-muted-foreground">{e.title || "—"} · {e.companyName}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge className={riskColor[e.riskLevel]}>{e.riskLevel}</Badge>
                  <Badge className={statusColor[e.approvalStatus]}>{e.approvalStatus}</Badge>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">{e.recentEntries} entries (7d)</p>
                    {e.openPiiGaps > 0 && <p className="text-xs text-orange-400">{e.openPiiGaps} PII gaps</p>}
                  </div>
                  <Button size="sm" variant="ghost" className="text-xs text-cyan-400 hover:bg-cyan-500/10" onClick={(ev) => { ev.stopPropagation(); openCadenceDialog(e.id); }}>
                    <Calendar size={12} className="mr-1" /> Cadence
                  </Button>
                  <ChevronRight size={16} className="text-muted-foreground" />
                </div>
              </div>
            </div>
          ))}
          {(!execs || execs.length === 0) && (
            <div className="text-center py-8 text-muted-foreground">No executives found. Add one to begin monitoring.</div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── MONITORING TAB ────────────────────────────────────────────────── */
function MonitoringTab({ execId }: { execId?: number }) {
  const [filters, setFilters] = useState({ cadenceType: "", sentiment: "", dateFrom: "", dateTo: "" });
  const { data: entries, isLoading } = trpc.execIntel.listMonitoringEntries.useQuery({
    execId, cadenceType: filters.cadenceType || undefined, sentiment: filters.sentiment || undefined,
    dateFrom: filters.dateFrom || undefined, dateTo: filters.dateTo || undefined,
  });
  const { data: execs } = trpc.execIntel.listExecs.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: companies } = trpc.execIntel.listCompanies.useQuery(undefined, { staleTime: STALE_STANDARD });
  const utils = trpc.useUtils();
  const createMut = trpc.execIntel.createMonitoringEntry.useMutation({
    onSuccess: () => { utils.execIntel.listMonitoringEntries.invalidate(); utils.execIntel.getDashboard.invalidate(); toast.success("Entry logged"); setShowAdd(false); },
  });
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    execId: execId || 0, companyId: 0, monitoringDate: new Date().toISOString().slice(0, 10),
    cadenceType: "daily" as const, sentiment: "nstr" as const, summary: "",
    potentialThreatActor: false, sourceUrl: "", sourceType: "", piiIdentified: false, piiDetails: "",
    severity: "medium" as const, actionRequired: false,
  });

  // Auto-set companyId when exec changes
  const selectedExec = useMemo(() => (execs || []).find((e: any) => e.id === form.execId), [execs, form.execId]);

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-foreground">Monitoring Entries</h2>
        <Dialog open={showAdd} onOpenChange={setShowAdd}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus size={14} className="mr-1" /> Log Entry</Button>
          </DialogTrigger>
          <DialogContent className="bg-background border-border max-w-lg">
            <DialogHeader><DialogTitle>Log Monitoring Entry</DialogTitle></DialogHeader>
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2">
              <Select value={String(form.execId || "")} onValueChange={v => {
                const exec = (execs || []).find((e: any) => e.id === Number(v));
                setForm(p => ({ ...p, execId: Number(v), companyId: exec?.companyId || 0 }));
              }}>
                <SelectTrigger className="bg-card border-border"><SelectValue placeholder="Select Executive *" /></SelectTrigger>
                <SelectContent>{(execs || []).map((e: any) => <SelectItem key={e.id} value={String(e.id)}>{e.fullName} ({e.companyName})</SelectItem>)}</SelectContent>
              </Select>
              <div className="grid grid-cols-3 gap-3">
                <Input type="date" value={form.monitoringDate} onChange={e => setForm(p => ({ ...p, monitoringDate: e.target.value }))} className="bg-card border-border" />
                <Select value={form.cadenceType} onValueChange={v => setForm(p => ({ ...p, cadenceType: v as any }))}>
                  <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>{["daily", "weekly", "monthly", "quarterly"].map(c => <SelectItem key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={form.sentiment} onValueChange={v => setForm(p => ({ ...p, sentiment: v as any }))}>
                  <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="negative">Negative</SelectItem>
                    <SelectItem value="neutral">Neutral</SelectItem>
                    <SelectItem value="positive">Positive</SelectItem>
                    <SelectItem value="nstr">NSTR</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Textarea placeholder="Summary of finding *" value={form.summary} onChange={e => setForm(p => ({ ...p, summary: e.target.value }))} className="bg-card border-border" rows={3} />
              <div className="grid grid-cols-2 gap-3">
                <Select value={form.severity} onValueChange={v => setForm(p => ({ ...p, severity: v as any }))}>
                  <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>{["low", "medium", "high", "critical"].map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}</SelectContent>
                </Select>
                <Input placeholder="Source Type (e.g., Twitter, News)" value={form.sourceType} onChange={e => setForm(p => ({ ...p, sourceType: e.target.value }))} className="bg-card border-border" />
              </div>
              <Input placeholder="Source URL" value={form.sourceUrl} onChange={e => setForm(p => ({ ...p, sourceUrl: e.target.value }))} className="bg-card border-border" />
              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input type="checkbox" checked={form.potentialThreatActor} onChange={e => setForm(p => ({ ...p, potentialThreatActor: e.target.checked }))} className="rounded" />
                  Potential Threat Actor
                </label>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input type="checkbox" checked={form.piiIdentified} onChange={e => setForm(p => ({ ...p, piiIdentified: e.target.checked }))} className="rounded" />
                  PII Identified
                </label>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input type="checkbox" checked={form.actionRequired} onChange={e => setForm(p => ({ ...p, actionRequired: e.target.checked }))} className="rounded" />
                  Action Required
                </label>
              </div>
              {form.piiIdentified && (
                <Textarea placeholder="PII Details" value={form.piiDetails} onChange={e => setForm(p => ({ ...p, piiDetails: e.target.value }))} className="bg-card border-border" rows={2} />
              )}
              <Button onClick={() => createMut.mutate(form)} disabled={!form.summary || !form.execId || createMut.isPending} className="w-full">
                {createMut.isPending ? "Logging..." : "Log Entry"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <Select value={filters.cadenceType} onValueChange={v => setFilters(p => ({ ...p, cadenceType: v === "all" ? "" : v }))}>
          <SelectTrigger className="w-32 bg-card border-border"><SelectValue placeholder="Cadence" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            {["daily", "weekly", "monthly", "quarterly"].map(c => <SelectItem key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filters.sentiment} onValueChange={v => setFilters(p => ({ ...p, sentiment: v === "all" ? "" : v }))}>
          <SelectTrigger className="w-32 bg-card border-border"><SelectValue placeholder="Sentiment" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="negative">Negative</SelectItem>
            <SelectItem value="neutral">Neutral</SelectItem>
            <SelectItem value="positive">Positive</SelectItem>
            <SelectItem value="nstr">NSTR</SelectItem>
          </SelectContent>
        </Select>
        <Input type="date" value={filters.dateFrom} onChange={e => setFilters(p => ({ ...p, dateFrom: e.target.value }))} className="w-36 bg-card border-border" placeholder="From" />
        <Input type="date" value={filters.dateTo} onChange={e => setFilters(p => ({ ...p, dateTo: e.target.value }))} className="w-36 bg-card border-border" placeholder="To" />
      </div>

      {isLoading ? (
        <div className="text-muted-foreground py-8 text-center">Loading...</div>
      ) : (
        <div className="space-y-2">
          {(entries || []).map((e: any) => (
            <div key={e.id} className="bg-card/50 border border-border/50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Badge className={sentimentColor[e.sentiment]}>{e.sentiment.toUpperCase()}</Badge>
                  <Badge variant="outline" className="text-muted-foreground border-border">{e.cadenceType}</Badge>
                  <Badge className={riskColor[e.severity]}>{e.severity}</Badge>
                  {e.potentialThreatActor === 1 && <Badge className="bg-red-500/20 text-red-400">Threat Actor</Badge>}
                  {e.piiIdentified === 1 && <Badge className="bg-orange-500/20 text-orange-400">PII</Badge>}
                </div>
                <span className="text-xs text-muted-foreground">{fmt(e.monitoringDate)}</span>
              </div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-sm font-medium text-foreground">{e.execName}</span>
                <span className="text-xs text-muted-foreground">({e.companyName})</span>
              </div>
              <p className="text-sm text-foreground">{e.summary}</p>
              {e.sourceUrl && (
                <a href={e.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1 mt-1">
                  <ExternalLink size={12} /> {e.sourceType || "Source"}
                </a>
              )}
              <p className="text-xs text-muted-foreground mt-1">Analyst: {e.analystName}</p>
            </div>
          ))}
          {(!entries || entries.length === 0) && (
            <div className="text-center py-8 text-muted-foreground">No monitoring entries found. Log an entry to begin.</div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── PII GAP ANALYSIS TAB ─────────────────────────────────────────── */
function PiiTab({ execId }: { execId?: number }) {
  const { data: gaps, isLoading } = trpc.execIntel.listPiiGaps.useQuery(execId ? { execId } : undefined);
  const { data: execs } = trpc.execIntel.listExecs.useQuery(undefined, { staleTime: STALE_STANDARD });
  const utils = trpc.useUtils();
  const createMut = trpc.execIntel.createPiiGap.useMutation({
    onSuccess: () => { utils.execIntel.listPiiGaps.invalidate(); toast.success("PII gap logged"); setShowAdd(false); },
  });
  const updateMut = trpc.execIntel.updatePiiGapStatus.useMutation({
    onSuccess: () => { utils.execIntel.listPiiGaps.invalidate(); toast.success("Status updated"); },
  });
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    execId: execId || 0, companyId: 0, piiType: "", platform: "",
    discoveredDate: new Date().toISOString().slice(0, 10), priority: "medium" as const, notes: "",
  });

  const piiTypes = ["Email Address", "Phone Number", "Home Address", "Date of Birth", "Social Security / ID Number",
    "Financial Information", "Family Member Details", "Travel Itinerary", "Vehicle Registration", "Medical Information",
    "Biometric Data", "Login Credentials", "Social Media Profile", "Photo/Image", "Other"];

  const removalStatuses: Record<string, { label: string; color: string }> = {
    identified: { label: "Identified", color: "bg-yellow-500/20 text-yellow-400" },
    requested: { label: "Removal Requested", color: "bg-blue-500/20 text-primary" },
    in_progress: { label: "In Progress", color: "bg-purple-500/20 text-purple-400" },
    removed: { label: "Removed", color: "bg-green-500/20 text-green-400" },
    unable_to_remove: { label: "Unable to Remove", color: "bg-red-500/20 text-red-400" },
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-foreground">PII Gap Analysis</h2>
        <Dialog open={showAdd} onOpenChange={setShowAdd}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus size={14} className="mr-1" /> Log PII Gap</Button>
          </DialogTrigger>
          <DialogContent className="bg-background border-border">
            <DialogHeader><DialogTitle>Log PII Gap</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Select value={String(form.execId || "")} onValueChange={v => {
                const exec = (execs || []).find((e: any) => e.id === Number(v));
                setForm(p => ({ ...p, execId: Number(v), companyId: exec?.companyId || 0 }));
              }}>
                <SelectTrigger className="bg-card border-border"><SelectValue placeholder="Select Executive *" /></SelectTrigger>
                <SelectContent>{(execs || []).map((e: any) => <SelectItem key={e.id} value={String(e.id)}>{e.fullName}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={form.piiType} onValueChange={v => setForm(p => ({ ...p, piiType: v }))}>
                <SelectTrigger className="bg-card border-border"><SelectValue placeholder="PII Type *" /></SelectTrigger>
                <SelectContent>{piiTypes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
              <Input placeholder="Platform (e.g., Google, LinkedIn, Data Broker)" value={form.platform} onChange={e => setForm(p => ({ ...p, platform: e.target.value }))} className="bg-card border-border" />
              <div className="grid grid-cols-2 gap-3">
                <Input type="date" value={form.discoveredDate} onChange={e => setForm(p => ({ ...p, discoveredDate: e.target.value }))} className="bg-card border-border" />
                <Select value={form.priority} onValueChange={v => setForm(p => ({ ...p, priority: v as any }))}>
                  <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>{["low", "medium", "high", "critical"].map(p => <SelectItem key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <Textarea placeholder="Notes" value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} className="bg-card border-border" />
              <Button onClick={() => createMut.mutate(form)} disabled={!form.piiType || !form.execId || createMut.isPending} className="w-full">
                {createMut.isPending ? "Logging..." : "Log PII Gap"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="text-muted-foreground py-8 text-center">Loading...</div>
      ) : (
        <div className="space-y-2">
          {(gaps || []).map((g: any) => (
            <div key={g.id} className="bg-card/50 border border-border/50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert size={16} className="text-orange-400" />
                  <span className="text-sm font-medium text-foreground">{g.piiType}</span>
                  <Badge className={riskColor[g.priority]}>{g.priority}</Badge>
                </div>
                <Badge className={removalStatuses[g.removalStatus]?.color}>{removalStatuses[g.removalStatus]?.label}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">{g.execName} · {g.companyName} · {g.platform || "Unknown platform"} · Found: {fmt(g.discoveredDate)}</p>
              {g.notes && <p className="text-sm text-foreground mt-1">{g.notes}</p>}
              {g.removalStatus !== "removed" && (
                <div className="flex gap-2 mt-2">
                  {g.removalStatus === "identified" && (
                    <Button size="sm" variant="outline" onClick={() => updateMut.mutate({ id: g.id, removalStatus: "requested" })} className="text-xs">
                      Request Removal
                    </Button>
                  )}
                  {g.removalStatus === "requested" && (
                    <Button size="sm" variant="outline" onClick={() => updateMut.mutate({ id: g.id, removalStatus: "in_progress" })} className="text-xs">
                      Mark In Progress
                    </Button>
                  )}
                  {(g.removalStatus === "in_progress" || g.removalStatus === "requested") && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => updateMut.mutate({ id: g.id, removalStatus: "removed" })} className="text-xs bg-green-500/10 text-green-400">
                        Mark Removed
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => updateMut.mutate({ id: g.id, removalStatus: "unable_to_remove" })} className="text-xs bg-red-500/10 text-red-400">
                        Unable to Remove
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
          {(!gaps || gaps.length === 0) && (
            <div className="text-center py-8 text-muted-foreground">No PII gaps logged. Use "Log PII Gap" when PII exposure is identified.</div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── SEARCHES TAB ──────────────────────────────────────────────────── */
function SearchesTab({ execId }: { execId?: number }) {
  const { data: schedules, isLoading } = trpc.execIntel.listSearchSchedules.useQuery(execId ? { execId } : undefined);
  const { data: execs } = trpc.execIntel.listExecs.useQuery(undefined, { staleTime: STALE_STANDARD });
  const utils = trpc.useUtils();
  const createMut = trpc.execIntel.createSearchSchedule.useMutation({
    onSuccess: () => { utils.execIntel.listSearchSchedules.invalidate(); toast.success("Search schedule created"); setShowAdd(false); },
  });
  const toggleMut = trpc.execIntel.toggleSearchSchedule.useMutation({
    onSuccess: () => { utils.execIntel.listSearchSchedules.invalidate(); toast.success("Schedule updated"); },
  });
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    execId: execId || 0, companyId: 0, searchType: "sentiment", platform: "google",
    query: "", frequency: "daily" as const,
  });

  const platforms = ["google", "twitter", "linkedin", "reddit", "news_aggregator", "dark_web", "data_broker", "court_records"];
  const searchTypes = ["sentiment", "pii_exposure", "threat_monitoring", "impersonation", "data_broker_check", "news_mention"];

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-foreground">Automated Search Schedules</h2>
        <Dialog open={showAdd} onOpenChange={setShowAdd}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus size={14} className="mr-1" /> New Schedule</Button>
          </DialogTrigger>
          <DialogContent className="bg-background border-border">
            <DialogHeader><DialogTitle>Create Search Schedule</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Select value={String(form.execId || "")} onValueChange={v => {
                const exec = (execs || []).find((e: any) => e.id === Number(v));
                setForm(p => ({ ...p, execId: Number(v), companyId: exec?.companyId || 0 }));
              }}>
                <SelectTrigger className="bg-card border-border"><SelectValue placeholder="Select Executive *" /></SelectTrigger>
                <SelectContent>{(execs || []).map((e: any) => <SelectItem key={e.id} value={String(e.id)}>{e.fullName}</SelectItem>)}</SelectContent>
              </Select>
              <div className="grid grid-cols-2 gap-3">
                <Select value={form.searchType} onValueChange={v => setForm(p => ({ ...p, searchType: v }))}>
                  <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>{searchTypes.map(t => <SelectItem key={t} value={t}>{t.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={form.platform} onValueChange={v => setForm(p => ({ ...p, platform: v }))}>
                  <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>{platforms.map(p => <SelectItem key={p} value={p}>{p.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <Input placeholder="Search Query *" value={form.query} onChange={e => setForm(p => ({ ...p, query: e.target.value }))} className="bg-card border-border" />
              <Select value={form.frequency} onValueChange={v => setForm(p => ({ ...p, frequency: v as any }))}>
                <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
                <SelectContent>{["daily", "weekly", "monthly", "quarterly"].map(f => <SelectItem key={f} value={f}>{f.charAt(0).toUpperCase() + f.slice(1)}</SelectItem>)}</SelectContent>
              </Select>
              <Button onClick={() => createMut.mutate(form)} disabled={!form.query || !form.execId || createMut.isPending} className="w-full">
                {createMut.isPending ? "Creating..." : "Create Schedule"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="text-muted-foreground py-8 text-center">Loading...</div>
      ) : (
        <div className="space-y-2">
          {(schedules || []).map((s: any) => (
            <div key={s.id} className="bg-card/50 border border-border/50 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Search size={16} className="text-indigo-400" />
                  <span className="text-sm font-medium text-foreground">{s.execName}</span>
                  <Badge variant="outline" className="text-muted-foreground border-border">{s.searchType.replace(/_/g, " ")}</Badge>
                  <Badge variant="outline" className="text-muted-foreground border-border">{s.platform}</Badge>
                  <Badge variant="outline" className="text-muted-foreground border-border">{s.frequency}</Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={s.isActive ? "bg-green-500/20 text-green-400" : "bg-muted/20 text-muted-foreground"}>
                    {s.isActive ? "Active" : "Paused"}
                  </Badge>
                  <Button size="sm" variant="ghost" onClick={() => toggleMut.mutate({ id: s.id, isActive: !s.isActive })}>
                    {s.isActive ? <Pause size={14} /> : <Play size={14} />}
                  </Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-1">Query: {s.query}</p>
              <p className="text-xs text-muted-foreground mt-1">Last run: {fmt(s.lastRunAt)} · Results: {s.resultCount}</p>
            </div>
          ))}
          {(!schedules || schedules.length === 0) && (
            <div className="text-center py-8 text-muted-foreground">No search schedules configured. Create one to automate monitoring.</div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── APPROVALS TAB ─────────────────────────────────────────────────── */
function ApprovalsTab() {
  const [statusFilter, setStatusFilter] = useState("");
  const { data: approvals, isLoading } = trpc.execIntel.listApprovalRequests.useQuery(
    statusFilter ? { status: statusFilter } : undefined
  );
  const { data: execs } = trpc.execIntel.listExecs.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: companies } = trpc.execIntel.listCompanies.useQuery(undefined, { staleTime: STALE_STANDARD });
  const utils = trpc.useUtils();
  const createMut = trpc.execIntel.createApprovalRequest.useMutation({
    onSuccess: () => { utils.execIntel.listApprovalRequests.invalidate(); toast.success("Approval request sent"); setShowAdd(false); },
  });
  const processMut = trpc.execIntel.processApprovalRequest.useMutation({
    onSuccess: () => { utils.execIntel.listApprovalRequests.invalidate(); utils.execIntel.listExecs.invalidate(); toast.success("Request processed"); },
  });
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    execId: 0, companyId: 0, requestType: "initial_monitoring" as const,
    justification: "", approverName: "", approverEmail: "",
  });

  const requestTypes: Record<string, string> = {
    initial_monitoring: "Initial Monitoring",
    extended_monitoring: "Extended Monitoring",
    pii_removal: "PII Removal",
    report_sharing: "Report Sharing",
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-foreground">Approval Requests</h2>
        <div className="flex gap-2">
          <Select value={statusFilter} onValueChange={v => setStatusFilter(v === "all" ? "" : v)}>
            <SelectTrigger className="w-32 bg-card border-border"><SelectValue placeholder="All Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
          <Dialog open={showAdd} onOpenChange={setShowAdd}>
            <DialogTrigger asChild>
              <Button size="sm"><Send size={14} className="mr-1" /> Request Approval</Button>
            </DialogTrigger>
            <DialogContent className="bg-background border-border">
              <DialogHeader><DialogTitle>Request Monitoring Approval</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <Select value={String(form.execId || "")} onValueChange={v => {
                  const exec = (execs || []).find((e: any) => e.id === Number(v));
                  setForm(p => ({ ...p, execId: Number(v), companyId: exec?.companyId || 0 }));
                }}>
                  <SelectTrigger className="bg-card border-border"><SelectValue placeholder="Select Executive *" /></SelectTrigger>
                  <SelectContent>{(execs || []).map((e: any) => <SelectItem key={e.id} value={String(e.id)}>{e.fullName}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={form.requestType} onValueChange={v => setForm(p => ({ ...p, requestType: v as any }))}>
                  <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(requestTypes).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
                </Select>
                <Textarea placeholder="Justification *" value={form.justification} onChange={e => setForm(p => ({ ...p, justification: e.target.value }))} className="bg-card border-border" />
                <Input placeholder="Approver Name" value={form.approverName} onChange={e => setForm(p => ({ ...p, approverName: e.target.value }))} className="bg-card border-border" />
                <Input placeholder="Approver Email" value={form.approverEmail} onChange={e => setForm(p => ({ ...p, approverEmail: e.target.value }))} className="bg-card border-border" />
                <Button onClick={() => createMut.mutate(form)} disabled={!form.execId || !form.justification || createMut.isPending} className="w-full">
                  {createMut.isPending ? "Sending..." : "Send Request"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {isLoading ? (
        <div className="text-muted-foreground py-8 text-center">Loading...</div>
      ) : (
        <div className="space-y-2">
          {(approvals || []).map((a: any) => (
            <div key={a.id} className="bg-card/50 border border-border/50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-foreground">{a.execName}</span>
                  <Badge variant="outline" className="text-muted-foreground border-border">{requestTypes[a.requestType] || a.requestType}</Badge>
                  <Badge className={statusColor[a.status]}>{a.status}</Badge>
                </div>
                <span className="text-xs text-muted-foreground">{fmt(a.createdAt)}</span>
              </div>
              <p className="text-sm text-foreground">{a.justification}</p>
              <p className="text-xs text-muted-foreground mt-1">Requested by: {a.requestedBy} · Company: {a.companyName}</p>
              {a.status === "pending" && (
                <div className="flex gap-2 mt-3">
                  <Button size="sm" onClick={() => processMut.mutate({ id: a.id, status: "approved" })} className="bg-green-600 hover:bg-green-700">
                    <CheckCircle2 size={14} className="mr-1" /> Approve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => {
                    const reason = prompt("Rejection reason:");
                    if (reason) processMut.mutate({ id: a.id, status: "rejected", rejectionReason: reason });
                  }} className="text-red-400 border-red-500/30 hover:bg-red-500/10">
                    <XCircle size={14} className="mr-1" /> Reject
                  </Button>
                </div>
              )}
              {a.rejectionReason && <p className="text-xs text-red-400 mt-1">Reason: {a.rejectionReason}</p>}
            </div>
          ))}
          {(!approvals || approvals.length === 0) && (
            <div className="text-center py-8 text-muted-foreground">No approval requests. Send one to begin executive monitoring.</div>
          )}
        </div>
      )}
    </div>
  );
}

/* ── REPORTS TAB ───────────────────────────────────────────────────── */
function ReportsTab() {
  const { data: reports, isLoading } = trpc.execIntel.listSentimentReports.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: execs } = trpc.execIntel.listExecs.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: companies } = trpc.execIntel.listCompanies.useQuery(undefined, { staleTime: STALE_STANDARD });
  const utils = trpc.useUtils();
  const genMut = trpc.execIntel.generateSentimentReport.useMutation({
    onSuccess: (data) => {
      utils.execIntel.listSentimentReports.invalidate();
      toast.success(`Report generated: ${data.stats.total} entries`);
      setShowGen(false);
    },
  });
  const [showGen, setShowGen] = useState(false);
  const [form, setForm] = useState({
    companyId: undefined as number | undefined,
    execId: undefined as number | undefined,
    reportType: "weekly" as const,
    periodStart: new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10),
    periodEnd: new Date().toISOString().slice(0, 10),
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-foreground">Sentiment Reports</h2>
        <Dialog open={showGen} onOpenChange={setShowGen}>
          <DialogTrigger asChild>
            <Button size="sm"><FileText size={14} className="mr-1" /> Generate Report</Button>
          </DialogTrigger>
          <DialogContent className="bg-background border-border">
            <DialogHeader><DialogTitle>Generate Sentiment Report</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Select value={form.reportType} onValueChange={v => setForm(p => ({ ...p, reportType: v as any }))}>
                <SelectTrigger className="bg-card border-border"><SelectValue /></SelectTrigger>
                <SelectContent>{["daily", "weekly", "monthly", "quarterly"].map(t => <SelectItem key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={String(form.companyId || "all")} onValueChange={v => setForm(p => ({ ...p, companyId: v === "all" ? undefined : Number(v) }))}>
                <SelectTrigger className="bg-card border-border"><SelectValue placeholder="All Companies" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Companies</SelectItem>
                  {(companies || []).map((c: any) => <SelectItem key={c.id} value={String(c.id)}>{c.companyName}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={String(form.execId || "all")} onValueChange={v => setForm(p => ({ ...p, execId: v === "all" ? undefined : Number(v) }))}>
                <SelectTrigger className="bg-card border-border"><SelectValue placeholder="All Executives" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Executives</SelectItem>
                  {(execs || []).map((e: any) => <SelectItem key={e.id} value={String(e.id)}>{e.fullName}</SelectItem>)}
                </SelectContent>
              </Select>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground">Period Start</label>
                  <Input type="date" value={form.periodStart} onChange={e => setForm(p => ({ ...p, periodStart: e.target.value }))} className="bg-card border-border" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Period End</label>
                  <Input type="date" value={form.periodEnd} onChange={e => setForm(p => ({ ...p, periodEnd: e.target.value }))} className="bg-card border-border" />
                </div>
              </div>
              <Button onClick={() => genMut.mutate(form)} disabled={genMut.isPending} className="w-full">
                {genMut.isPending ? "Generating..." : "Generate Report"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="text-muted-foreground py-8 text-center">Loading...</div>
      ) : (
        <div className="space-y-2">
          {(reports || []).map((r: any) => (
            <div key={r.id} className="bg-card/50 border border-border/50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <FileText size={16} className="text-cyan-400" />
                  <Badge variant="outline" className="text-muted-foreground border-border">{r.reportType}</Badge>
                  <span className="text-sm text-foreground">{fmt(r.periodStart)} — {fmt(r.periodEnd)}</span>
                </div>
                <span className="text-xs text-muted-foreground">{fmt(r.createdAt)}</span>
              </div>
              <div className="grid grid-cols-5 gap-4 mt-2">
                <div className="text-center">
                  <p className="text-lg font-bold text-foreground">{r.totalEntries}</p>
                  <p className="text-[10px] text-muted-foreground">Total</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold text-red-400">{r.negativeCount}</p>
                  <p className="text-[10px] text-muted-foreground">Negative</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold text-muted-foreground">{r.neutralCount}</p>
                  <p className="text-[10px] text-muted-foreground">Neutral</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold text-green-400">{r.positiveCount}</p>
                  <p className="text-[10px] text-muted-foreground">Positive</p>
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold text-primary">{r.nstrCount}</p>
                  <p className="text-[10px] text-muted-foreground">NSTR</p>
                </div>
              </div>
              {(r.piiIssuesFound > 0 || r.threatActorsIdentified > 0) && (
                <div className="flex gap-3 mt-2">
                  {r.piiIssuesFound > 0 && <Badge className="bg-orange-500/20 text-orange-400">{r.piiIssuesFound} PII Issues</Badge>}
                  {r.threatActorsIdentified > 0 && <Badge className="bg-red-500/20 text-red-400">{r.threatActorsIdentified} Threat Actors</Badge>}
                </div>
              )}
              <p className="text-xs text-muted-foreground mt-1">Generated by: {r.generatedBy}</p>
            </div>
          ))}
          {(!reports || reports.length === 0) && (
            <div className="text-center py-8 text-muted-foreground">No reports generated yet. Click "Generate Report" to create one.</div>
          )}
        </div>
      )}
    </div>
  );
}
