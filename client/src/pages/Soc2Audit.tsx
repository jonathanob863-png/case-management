import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Streamdown } from "streamdown";
import { Link } from "wouter";
import {
  Shield, Download, RefreshCw, CheckCircle2, AlertTriangle,
  XCircle, Clock, FileText, Users, Activity, Lock, Eye,
  Server, Database, Zap, ChevronDown, ChevronRight,
  Loader2, Sparkles, Save, BookOpen, FileSearch
} from "lucide-react";
import { toast } from "sonner";
import { STALE_STANDARD } from "../lib/queryConfig";

// ── Category config ──────────────────────────────────────────────────────────
const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  Security: <Shield className="w-4 h-4" />,
  Availability: <Server className="w-4 h-4" />,
  "Processing Integrity": <Activity className="w-4 h-4" />,
  Confidentiality: <Lock className="w-4 h-4" />,
  Privacy: <Eye className="w-4 h-4" />,
};

const STATUS_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Effective:          { bg: "bg-emerald-500/15", text: "text-emerald-400", border: "border-emerald-500/30" },
  Deficient:          { bg: "bg-red-500/15",     text: "text-red-400",     border: "border-red-500/30" },
  "Needs Improvement":{ bg: "bg-amber-500/15",   text: "text-amber-400",   border: "border-amber-500/30" },
  "In Progress":      { bg: "bg-blue-500/15",    text: "text-blue-400",    border: "border-blue-500/30" },
  "Not Applicable":   { bg: "bg-zinc-500/15",    text: "text-zinc-400",    border: "border-zinc-500/30" },
};

export default function Soc2Audit() {
  const utils = trpc.useUtils();
  const { data: controls, isLoading } = trpc.auditFrameworks.soc2List.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: stats } = trpc.auditFrameworks.soc2Stats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const seedMut = trpc.auditFrameworks.soc2Seed.useMutation({
    onSuccess: () => { utils.auditFrameworks.soc2List.invalidate(); utils.auditFrameworks.soc2Stats.invalidate(); toast.success("SOC 2 controls seeded"); },
  });
  const updateMut = trpc.auditFrameworks.soc2Update.useMutation({
    onSuccess: () => { utils.auditFrameworks.soc2List.invalidate(); utils.auditFrameworks.soc2Stats.invalidate(); },
  });
  const gapMut = trpc.auditFrameworks.soc2AiGapAssessment.useMutation();

  // Live evidence data
  const siemStats = trpc.siemEvents.stats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const accessReviews = trpc.iam.listAccessReviews.useQuery(undefined, { staleTime: STALE_STANDARD });
  const exportCsvQuery = trpc.siemEvents.exportCsv.useQuery(undefined, { staleTime: STALE_STANDARD, enabled: false });

  const [catFilter, setCatFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [editData, setEditData] = useState<Record<number, any>>({});
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    if (!controls) return [];
    return controls.filter((c: any) => {
      if (catFilter !== "all" && c.trustServiceCategory !== catFilter) return false;
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      return true;
    });
  }, [controls, catFilter, statusFilter]);

  const grouped = useMemo(() => {
    const map: Record<string, typeof filtered> = {};
    for (const c of filtered) {
      const cat = c.trustServiceCategory ?? "Unspecified";
      if (!map[cat]) map[cat] = [];
      map[cat].push(c);
    }
    return map;
  }, [filtered]);

  const toggleCategory = (cat: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat); else next.add(cat);
      return next;
    });
  };

  const handleSave = (id: number) => {
    const d = editData[id];
    if (!d) return;
    updateMut.mutate({ id, ...d }, {
      onSuccess: () => {
        toast.success("Control updated");
        setEditData(prev => { const n = { ...prev }; delete n[id]; return n; });
        setExpandedId(null);
      },
    });
  };

  const handleExportTscReport = () => {
    if (!controls) return;
    const rows = controls.map((c: any) => [
      c.controlRef, c.trustServiceCategory, c.controlTitle, `"${(c.criteria ?? "").replace(/"/g, '""')}"`, c.status, c.maturityLevel ?? "", c.owner ?? ""
    ].join(","));
    const csv = ["Control Ref,Category,Title,Criteria,Status,Maturity,Owner", ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `soc2-readiness-${new Date().toISOString().split("T")[0]}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success("SOC 2 readiness report exported");
  };

  const handleExportAuditLog = async () => {
    try {
      const result = await exportCsvQuery.refetch();
      if (!result.data?.csv) { toast.error("No audit log data available"); return; }
      const blob = new Blob([result.data.csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `soc2-audit-log-${new Date().toISOString().split("T")[0]}.csv`; a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${result.data.count} audit events`);
    } catch { toast.error("Failed to export audit log"); }
  };

  // ── Loading state ──────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
      </div>
    );
  }

  // ── Empty / seed state ─────────────────────────────────────────────────────
  if (!controls || controls.length === 0) {
    return (
      <div className="p-8 text-center">
        <Shield className="h-16 w-16 mx-auto mb-4 text-blue-400 opacity-50" />
        <h2 className="text-2xl font-bold mb-2">SOC 2 Type II Readiness</h2>
        <p className="text-muted-foreground mb-6">Seed 33 Trust Service Criteria controls across 5 categories to get started.</p>
        <Button onClick={() => seedMut.mutate()} disabled={seedMut.isPending}>
          {seedMut.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}
          Seed SOC 2 Controls
        </Button>
      </div>
    );
  }

  const latestReview = accessReviews.data?.[0];
  const openReviews = accessReviews.data?.filter((r: any) => r.status === "in-progress" || r.status === "draft").length ?? 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "#3b82f620", border: "1px solid #3b82f640" }}>
            <Shield className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-foreground">SOC 2 Type II Readiness</h2>
            <p className="text-xs text-muted-foreground">Trust Services Criteria — AICPA 2017 · {controls.length} controls</p>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Link href="/sop-library?search=Audit+Frameworks">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs border-purple-500/30 text-purple-400 hover:bg-purple-500/10">
              <BookOpen className="w-3.5 h-3.5" /> SOP
            </Button>
          </Link>
          <Link href="/findings-register?standard=SOC2">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs border-amber-500/30 text-amber-400 hover:bg-amber-500/10">
              <FileSearch className="w-3.5 h-3.5" /> Findings Register
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={handleExportTscReport} className="gap-1.5 text-xs">
            <Download className="w-3.5 h-3.5" /> TSC Report
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportAuditLog} className="gap-1.5 text-xs" disabled={exportCsvQuery.isFetching}>
            <Activity className="w-3.5 h-3.5" /> {exportCsvQuery.isFetching ? "Exporting…" : "Audit Log CSV"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => { utils.auditFrameworks.soc2List.invalidate(); utils.auditFrameworks.soc2Stats.invalidate(); }}>
            <RefreshCw className="w-3.5 h-3.5 mr-1" /> Refresh
          </Button>
          <Dialog>
            <DialogTrigger asChild>
              <Button size="sm" className="bg-blue-600 hover:bg-blue-700 gap-1.5 text-xs" onClick={() => gapMut.mutate({ category: catFilter !== "all" ? catFilter : undefined })}>
                <Sparkles className="w-3.5 h-3.5" /> AI Gap Assessment
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
              <DialogHeader><DialogTitle>SOC 2 AI Gap Assessment</DialogTitle></DialogHeader>
              {gapMut.isPending ? (
                <div className="flex items-center gap-2 py-8 justify-center"><Loader2 className="h-5 w-5 animate-spin" /> Analysing controls…</div>
              ) : gapMut.data ? (
                <div className="prose prose-invert prose-sm max-w-none"><Streamdown>{gapMut.data.assessment}</Streamdown></div>
              ) : (
                <p className="text-muted-foreground text-sm">Click the button to generate an AI gap assessment.</p>
              )}
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats cards */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
          <Card className="p-4 text-center bg-card/50 border-border/50">
            <div className="text-2xl font-bold">{stats.total}</div>
            <div className="text-xs text-muted-foreground">Total</div>
          </Card>
          <Card className="p-4 text-center bg-emerald-500/10 border-emerald-500/20">
            <div className="text-2xl font-bold text-emerald-400">{stats.effective}</div>
            <div className="text-xs text-emerald-400/70">Effective</div>
          </Card>
          <Card className="p-4 text-center bg-amber-500/10 border-amber-500/20">
            <div className="text-2xl font-bold text-amber-400">{stats.needsImprovement}</div>
            <div className="text-xs text-amber-400/70">Needs Improvement</div>
          </Card>
          <Card className="p-4 text-center bg-red-500/10 border-red-500/20">
            <div className="text-2xl font-bold text-red-400">{stats.deficient}</div>
            <div className="text-xs text-red-400/70">Deficient</div>
          </Card>
          <Card className="p-4 text-center bg-blue-500/10 border-blue-500/20">
            <div className="text-2xl font-bold text-blue-400">{stats.inProgress}</div>
            <div className="text-xs text-blue-400/70">In Progress</div>
          </Card>
          <Card className="p-4 text-center bg-card/50 border-border/50">
            <div className="text-2xl font-bold">{stats.score}%</div>
            <div className="text-xs text-muted-foreground">Overall Score</div>
          </Card>
        </div>
      )}

      {/* Category score bars */}
      {stats?.byCategory && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {Object.entries(stats.byCategory).map(([cat, data]: [string, any]) => (
            <Card key={cat} className="p-3 bg-card/50 border-border/50">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-blue-400">{CATEGORY_ICONS[cat] || <Shield className="w-4 h-4" />}</span>
                <span className="text-xs font-medium truncate">{cat}</span>
                <span className="text-xs text-muted-foreground ml-auto">{data.score}%</span>
              </div>
              <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${data.score}%` }} />
              </div>
              <div className="text-[10px] text-muted-foreground mt-1">{data.effective}/{data.total} effective</div>
            </Card>
          ))}
        </div>
      )}

      {/* Live evidence panel */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* SIEM stats */}
        <Card className="p-4 bg-card/30 border-border/40">
          <div className="flex items-center gap-2 mb-3">
            <Activity className="w-4 h-4 text-primary" />
            <span className="text-sm font-semibold">Audit Log (CC7.2)</span>
          </div>
          {siemStats.isLoading ? (
            <div className="text-xs text-muted-foreground">Loading…</div>
          ) : siemStats.data ? (
            <div className="space-y-1.5">
              {[
                { label: "Total events", value: siemStats.data.total ?? 0 },
                { label: "Auth events", value: siemStats.data.auth ?? 0 },
                { label: "Data exports", value: siemStats.data.exports ?? 0 },
                { label: "Failed logins", value: siemStats.data.failedLogins ?? 0 },
              ].map(row => (
                <div key={row.label} className="flex justify-between text-xs">
                  <span className="text-muted-foreground">{row.label}</span>
                  <span className="font-medium">{row.value.toLocaleString()}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs text-muted-foreground">No data</div>
          )}
        </Card>

        {/* Access reviews */}
        <Card className="p-4 bg-card/30 border-border/40">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-4 h-4 text-purple-400" />
            <span className="text-sm font-semibold">Access Reviews (CC6.3)</span>
          </div>
          {accessReviews.isLoading ? (
            <div className="text-xs text-muted-foreground">Loading…</div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Total reviews</span>
                <span className="font-medium">{accessReviews.data?.length ?? 0}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Open / in-progress</span>
                <span className="font-medium">{openReviews}</span>
              </div>
              {latestReview && (
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Latest review</span>
                  <span className="font-medium truncate max-w-[120px]">{latestReview.name}</span>
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Data retention */}
        <Card className="p-4 bg-card/30 border-border/40">
          <div className="flex items-center gap-2 mb-3">
            <Database className="w-4 h-4 text-green-400" />
            <span className="text-sm font-semibold">Data Retention (CC6.5)</span>
          </div>
          <div className="space-y-1.5 text-xs">
            {[
              { label: "Audit logs", value: "90 days (configurable)" },
              { label: "Session tokens", value: "1 year (JWT exp)" },
              { label: "Password resets", value: "1 hour (token TTL)" },
              { label: "API keys", value: "Until revoked" },
            ].map(row => (
              <div key={row.label} className="flex justify-between">
                <span className="text-muted-foreground">{row.label}</span>
                <span className="font-medium">{row.value}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <Select value={catFilter} onValueChange={setCatFilter}>
          <SelectTrigger className="w-[200px]"><SelectValue placeholder="All Categories" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            <SelectItem value="Security">Security</SelectItem>
            <SelectItem value="Availability">Availability</SelectItem>
            <SelectItem value="Processing Integrity">Processing Integrity</SelectItem>
            <SelectItem value="Confidentiality">Confidentiality</SelectItem>
            <SelectItem value="Privacy">Privacy</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[200px]"><SelectValue placeholder="All Statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="Effective">Effective</SelectItem>
            <SelectItem value="Deficient">Deficient</SelectItem>
            <SelectItem value="Needs Improvement">Needs Improvement</SelectItem>
            <SelectItem value="In Progress">In Progress</SelectItem>
            <SelectItem value="Not Applicable">Not Applicable</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Controls grouped by Trust Service Category */}
      {Object.entries(grouped).map(([cat, ctrls]) => {
        const isExpanded = expandedCategories.has(cat);
        const catEffective = ctrls.filter((c: any) => c.status === "Effective").length;
        const catApplicable = ctrls.filter((c: any) => c.status !== "Not Applicable").length;
        return (
          <div key={cat} className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
            {/* Category header */}
            <button
              onClick={() => toggleCategory(cat)}
              className="w-full flex items-center justify-between px-4 py-3 text-left transition-colors hover:bg-white/[0.02]"
              style={{ background: "rgba(255,255,255,0.02)" }}
            >
              <div className="flex items-center gap-2.5">
                <span className="text-muted-foreground">{CATEGORY_ICONS[cat] || <Shield className="w-4 h-4" />}</span>
                <span className="text-sm font-semibold">{cat}</span>
                <span className="text-xs text-muted-foreground">({ctrls.length} controls)</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">{catEffective}/{catApplicable} effective</span>
                <div className="w-16">
                  <Progress value={catApplicable > 0 ? (catEffective / catApplicable) * 100 : 0} className="h-1.5" />
                </div>
                {isExpanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
              </div>
            </button>

            {/* Criteria rows */}
            {isExpanded && (
              <div className="divide-y divide-white/[0.04]">
                {ctrls.map((c: any) => {
                  const sc = STATUS_COLORS[c.status] || STATUS_COLORS["In Progress"];
                  const isOpen = expandedId === c.id;
                  const ed = editData[c.id] || {};
                  return (
                    <div key={c.id}>
                      <div
                        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-white/[0.02] transition-colors"
                        onClick={() => setExpandedId(isOpen ? null : c.id)}
                      >
                        <code className="text-xs text-blue-400 font-mono w-14 shrink-0">{c.controlRef}</code>
                        <span className="text-sm font-medium flex-1 truncate">{c.controlTitle}</span>
                        <Badge variant="outline" className={`text-[10px] ${sc.bg} ${sc.text} ${sc.border}`}>{c.status}</Badge>
                        <Badge variant="outline" className="text-[10px] border-zinc-600 text-zinc-400">{c.maturityLevel || "Initial"}</Badge>
                        {isOpen ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                      </div>
                      {isOpen && (
                        <div className="border-t border-white/[0.04] px-4 py-4 space-y-3 bg-card/20">
                          <p className="text-sm text-muted-foreground leading-relaxed">{c.criteria}</p>
                          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                            <div>
                              <label className="text-xs text-muted-foreground mb-1 block">Status</label>
                              <Select value={ed.status ?? c.status} onValueChange={v => setEditData(prev => ({ ...prev, [c.id]: { ...prev[c.id], status: v } }))}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  {["Effective", "Deficient", "Needs Improvement", "In Progress", "Not Applicable"].map(s => (
                                    <SelectItem key={s} value={s}>{s}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <label className="text-xs text-muted-foreground mb-1 block">Maturity Level</label>
                              <Select value={ed.maturityLevel ?? c.maturityLevel ?? "Initial"} onValueChange={v => setEditData(prev => ({ ...prev, [c.id]: { ...prev[c.id], maturityLevel: v } }))}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  {["Initial", "Managed", "Defined", "Quantitatively Managed", "Optimizing"].map(m => (
                                    <SelectItem key={m} value={m}>{m}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <label className="text-xs text-muted-foreground mb-1 block">Testing Frequency</label>
                              <Select value={ed.testingFrequency ?? c.testingFrequency ?? "Annual"} onValueChange={v => setEditData(prev => ({ ...prev, [c.id]: { ...prev[c.id], testingFrequency: v } }))}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  {["Annual", "Quarterly", "Monthly", "Continuous"].map(f => (
                                    <SelectItem key={f} value={f}>{f}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <label className="text-xs text-muted-foreground mb-1 block">Owner</label>
                              <Input
                                value={ed.owner ?? c.owner ?? ""}
                                onChange={e => setEditData(prev => ({ ...prev, [c.id]: { ...prev[c.id], owner: e.target.value } }))}
                                placeholder="Assign owner…"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground mb-1 block">Evidence</label>
                            <Textarea
                              value={ed.evidence ?? c.evidence ?? ""}
                              onChange={e => setEditData(prev => ({ ...prev, [c.id]: { ...prev[c.id], evidence: e.target.value } }))}
                              placeholder="Document evidence of control effectiveness…"
                              rows={2}
                            />
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground mb-1 block">Notes</label>
                            <Textarea
                              value={ed.notes ?? c.notes ?? ""}
                              onChange={e => setEditData(prev => ({ ...prev, [c.id]: { ...prev[c.id], notes: e.target.value } }))}
                              placeholder="Additional notes…"
                              rows={2}
                            />
                          </div>
                          <div className="flex justify-end">
                            <Button size="sm" onClick={() => handleSave(c.id)} disabled={!editData[c.id] || updateMut.isPending}>
                              {updateMut.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
                              Save
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      {/* Footer note */}
      <div className="rounded-xl p-4 text-xs text-muted-foreground leading-relaxed" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
        <strong className="text-foreground">Note:</strong> This readiness tracker reflects the current assessed status of each Trust Services Criterion. All changes are persisted to the database. For a formal SOC 2 Type II opinion, engage an AICPA-accredited CPA firm to conduct an independent audit covering a minimum 6-month observation period.
      </div>
    </div>
  );
}
