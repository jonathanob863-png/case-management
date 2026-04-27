/**
 * HR Investigations Module
 * Complaint intake, investigation workflow, 5 W's, evidence log, outcome tracking
 * Every text section uses SectionEditor with add/edit/delete, AI writing, archive, undo, and search launchers
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { SectionEditor, EvidenceRegisterEditor } from "@/components/SectionEditor";
import {
  Users, Plus, Search, CheckCircle, FileText,
  ChevronRight, Brain, RefreshCw, Trash2,
  Lock, User, Info, Globe
} from "lucide-react";
import { PageLoadingState } from "@/components/PageLoadingState";
import { STALE_STANDARD } from "../lib/queryConfig";

// ─── Constants ────────────────────────────────────────────────────────────────
const COMPLAINT_TYPES = [
  "Misconduct", "Harassment", "Discrimination", "Bullying",
  "Fraud / Theft", "Policy Violation", "Whistleblower",
  "Conflict of Interest", "Data Breach", "Other"
];

const STATUSES = [
  { value: "intake", label: "Intake", color: "bg-muted/15 text-muted-foreground" },
  { value: "preliminary_review", label: "Preliminary Review", color: "bg-blue-500/15 text-primary" },
  { value: "formal_investigation", label: "Formal Investigation", color: "bg-purple-500/15 text-purple-400" },
  { value: "findings_draft", label: "Findings Draft", color: "bg-amber-500/15 text-amber-400" },
  { value: "outcome_review", label: "Outcome Review", color: "bg-orange-500/15 text-orange-400" },
  { value: "closed", label: "Closed", color: "bg-emerald-500/15 text-emerald-400" },
  { value: "appealed", label: "Appealed", color: "bg-red-500/15 text-red-400" },
];

const SEVERITY_COLORS: Record<string, string> = {
  Low: "bg-emerald-500/15 text-emerald-400",
  Medium: "bg-amber-500/15 text-amber-400",
  High: "bg-orange-500/15 text-orange-400",
  Critical: "bg-red-500/15 text-red-400",
};

// ─── Search launcher configs ─────────────────────────────────────────────────
const PERSON_LAUNCHERS = [
  { label: "Google", buildUrl: (t: string) => `https://www.google.com/search?q=${encodeURIComponent(t)}`, icon: <Globe size={10} /> },
  { label: "LinkedIn", buildUrl: (t: string) => `https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(t)}` },
];

const GENERAL_LAUNCHERS = [
  { label: "Google", buildUrl: (t: string) => `https://www.google.com/search?q=${encodeURIComponent(t)}`, icon: <Globe size={10} /> },
];

// ─── 5 W's config ────────────────────────────────────────────────────────────
const FIVE_WS = [
  { key: "whoInvolved", label: "👤 WHO — Persons Involved", guidance: "Who is involved? Subjects, witnesses, victims, bystanders. Full names, roles, relationships.", context: "HR investigation — WHO section", accent: "text-primary", launchers: PERSON_LAUNCHERS },
  { key: "whatHappened", label: "📋 WHAT — Incident Description", guidance: "What happened? Describe the incident or behaviour in factual, objective terms.", context: "HR investigation — WHAT section", accent: "text-purple-400", launchers: GENERAL_LAUNCHERS },
  { key: "whenOccurred", label: "🕐 WHEN — Timeline", guidance: "When did it occur? Dates, times, frequency, duration. When was it first reported?", context: "HR investigation — WHEN section", accent: "text-amber-400", launchers: [] },
  { key: "whereOccurred", label: "📍 WHERE — Location", guidance: "Where did it occur? Physical locations, online platforms, remote/on-site.", context: "HR investigation — WHERE section", accent: "text-emerald-400", launchers: GENERAL_LAUNCHERS },
  { key: "whyMotivation", label: "🔍 WHY — Motive & Context", guidance: "Why did it happen? Suspected motivation, grievance, pattern of behaviour, context.", context: "HR investigation — WHY section", accent: "text-red-400", launchers: [] },
];

// ─── HR Investigation Detail Component ───────────────────────────────────────
function InvestigationDetail({ inv, onClose, onSave }: { inv: any; onClose: () => void; onSave: (data: any) => void }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [form, setForm] = useState({ ...inv });
  const [hasChanges, setHasChanges] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);

  const generatePlanMutation = trpc.hrInvestigations.generatePlan.useMutation({
    onSuccess: (data) => {
      updateField("investigationPlan", data.investigationPlan);
      setAiGenerating(false);
      toast.success("Investigation plan generated");
    },
    onError: () => { setAiGenerating(false); toast.error("Failed to generate plan"); },
  });

  const generateFindingsMutation = trpc.hrInvestigations.generateFindings.useMutation({
    onSuccess: (data) => {
      setForm((f: any) => ({
        ...f,
        findings: data.findings,
        conclusion: data.conclusion,
        recommendations: JSON.stringify(data.recommendations),
      }));
      setHasChanges(true);
      setAiGenerating(false);
      toast.success("Findings drafted by AI");
    },
    onError: () => { setAiGenerating(false); toast.error("Failed to generate findings"); },
  });

  const updateField = (key: string, value: string) => {
    setForm((f: any) => ({ ...f, [key]: value }));
    setHasChanges(true);
  };

  const handleClose = () => {
    if (hasChanges) onSave(form);
    onClose();
  };

  const archiveFor = (sectionKey: string) => ({
    module: "hr_investigations",
    recordId: inv.id,
    sectionKey,
  });


  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-background border border-white/10 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-white/10 flex-shrink-0">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <Badge className={SEVERITY_COLORS[form.severity] || ""}>{form.severity}</Badge>
              <Badge className={(STATUSES.find(s => s.value === form.status)?.color) || "bg-muted/15 text-muted-foreground"}>
                {STATUSES.find(s => s.value === form.status)?.label || form.status}
              </Badge>
              <Badge className="bg-white/10 text-foreground/50 text-xs">{form.caseRef}</Badge>
              {form.isConfidential && <Badge className="bg-red-500/15 text-red-400 border-red-500/30 border text-xs flex items-center gap-1"><Lock size={10} /> CONFIDENTIAL</Badge>}
            </div>
            <h2 className="text-lg font-bold text-foreground truncate">{form.title}</h2>
            <p className="text-foreground/40 text-sm">{form.complaintType} · Respondent: {form.respondentName || "Unknown"}</p>
          </div>
          <div className="flex gap-2 ml-3 flex-shrink-0">
            {hasChanges && (
              <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-foreground text-xs" onClick={() => { onSave(form); setHasChanges(false); }}>
                Save Changes
              </Button>
            )}
            <Button size="sm" variant="outline" className="border-white/10 text-foreground/60 text-xs" onClick={handleClose}>Close</Button>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="bg-transparent border-b border-white/10 rounded-none px-5 flex-shrink-0 gap-1">
            {[
              { value: "overview", label: "Overview" },
              { value: "5ws", label: "5 W's" },
              { value: "plan", label: "Investigation Plan" },
              { value: "evidence", label: "Evidence Log" },
              { value: "findings", label: "Findings & Outcome" },
            ].map(t => (
              <TabsTrigger key={t.value} value={t.value}
                className="data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-primary rounded-none text-foreground/50 text-xs px-3">
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <div className="flex-1 overflow-y-auto p-5">
            {/* ── Overview Tab ──────────────────────────────────────────────── */}
            <TabsContent value="overview" className="mt-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                {[
                  { label: "Complaint Type", value: form.complaintType },
                  { label: "Investigator", value: form.investigatorName || "Unassigned" },
                  { label: "Incident Date", value: form.incidentDate || "Unknown" },
                  { label: "Reported Date", value: form.reportedDate || "Unknown" },
                  { label: "Target Completion", value: form.targetCompletionDate || "Not set" },
                  { label: "GDPR Basis", value: form.gdprLawfulBasis || "Legal Obligation" },
                ].map(f => (
                  <div key={f.label} className="bg-white/5 rounded-lg p-3">
                    <div className="text-foreground/40 text-xs mb-1">{f.label}</div>
                    <div className="text-foreground/80 text-sm">{f.value}</div>
                  </div>
                ))}
              </div>

              <div className="mb-4">
                <div className="text-foreground/50 text-xs font-medium uppercase mb-2">Parties Involved</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-white/5 border border-white/10 rounded-lg p-3">
                    <div className="text-foreground/40 text-xs mb-1 flex items-center gap-1"><User size={10} /> Complainant</div>
                    <div className="text-foreground/80 text-sm">{form.complainantAnonymous ? "Anonymous" : (form.complainantName || "Not specified")}</div>
                  </div>
                  <div className="bg-white/5 border border-white/10 rounded-lg p-3">
                    <div className="text-foreground/40 text-xs mb-1 flex items-center gap-1"><User size={10} /> Respondent</div>
                    <div className="text-foreground/80 text-sm">{form.respondentName || "Not specified"}</div>
                    {form.respondentDepartment && <div className="text-foreground/40 text-xs">{form.respondentDepartment} · {form.respondentJobTitle}</div>}
                  </div>
                </div>
              </div>

              <SectionEditor
                label="Incident Description"
                value={form.incidentDescription || ""}
                onChange={(v) => updateField("incidentDescription", v)}
                context="HR investigation — initial incident description"
                guidance="Describe the incident as reported. Include factual details, dates, and any initial evidence."
                rows={4}
                archiveConfig={archiveFor("incidentDescription")}
                searchLaunchers={GENERAL_LAUNCHERS}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                <div>
                  <label className="text-foreground/50 text-xs mb-1 block">Status</label>
                  <Select value={form.status} onValueChange={v => updateField("status", v)}>
                    <SelectTrigger className="bg-white/5 border-white/10 text-foreground text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-card border-white/10">
                      {STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-foreground/50 text-xs mb-1 block">Severity</label>
                  <Select value={form.severity} onValueChange={v => updateField("severity", v)}>
                    <SelectTrigger className="bg-white/5 border-white/10 text-foreground text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-card border-white/10">
                      {["Low", "Medium", "High", "Critical"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </TabsContent>

            {/* ── 5 W's Tab ─────────────────────────────────────────────────── */}
            <TabsContent value="5ws" className="mt-0">
              <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 mb-4">
                <div className="text-primary text-sm font-medium mb-1 flex items-center gap-2"><Info size={14} /> The 5 W's Framework</div>
                <p className="text-foreground/50 text-xs">Every section has inline editing, AI writing assistance, archive, and undo. Click Edit to modify, use the AI button for grammar/spelling, and Archive to snapshot before major changes.</p>
              </div>

              <div className="space-y-4">
                {FIVE_WS.map(w => (
                  <SectionEditor
                    key={w.key}
                    label={w.label}
                    value={(form as any)[w.key] || ""}
                    onChange={(v) => updateField(w.key, v)}
                    guidance={w.guidance}
                    context={w.context}
                    accentClass={w.accent}
                    rows={4}
                    placeholder={`Document the ${w.label.split(" — ")[0]} of this investigation...`}
                    archiveConfig={archiveFor(w.key)}
                    searchLaunchers={w.launchers}
                  />
                ))}
              </div>
            </TabsContent>

            {/* ── Investigation Plan Tab ─────────────────────────────────────── */}
            <TabsContent value="plan" className="mt-0">
              <div className="flex items-center justify-between mb-3">
                <div className="text-foreground/50 text-xs">Investigation plan and interview notes. Use AI to auto-generate a plan based on the complaint details.</div>
                <Button size="sm" variant="outline" className="border-white/10 text-foreground/60 gap-1 text-xs"
                  disabled={aiGenerating}
                  onClick={() => {
                    setAiGenerating(true);
                    generatePlanMutation.mutate({
                      complaintType: form.complaintType,
                      severity: form.severity,
                      incidentDescription: form.incidentDescription || "",
                      respondentRole: form.respondentJobTitle,
                    });
                  }}>
                  {aiGenerating ? <RefreshCw size={12} className="animate-spin" /> : <Brain size={12} />}
                  AI Generate Plan
                </Button>
              </div>

              <div className="space-y-4">
                <SectionEditor
                  label="Investigation Plan"
                  value={form.investigationPlan || ""}
                  onChange={(v) => updateField("investigationPlan", v)}
                  context="HR investigation plan — methodology, approach, timeline"
                  guidance="Document the investigation plan, methodology, and approach. Include timeline, interview schedule, and evidence collection strategy."
                  rows={8}
                  archiveConfig={archiveFor("investigationPlan")}
                />

                <SectionEditor
                  label="Interview Notes"
                  value={form.interviewNotes || ""}
                  onChange={(v) => updateField("interviewNotes", v)}
                  context="HR investigation interview notes — key statements, observations"
                  guidance="Document interview notes, key statements, and observations. Include date, interviewee, and summary of key points."
                  rows={6}
                  archiveConfig={archiveFor("interviewNotes")}
                  listMode
                />
              </div>
            </TabsContent>

            {/* ── Evidence Log Tab ───────────────────────────────────────────── */}
            <TabsContent value="evidence" className="mt-0">
              <div className="mb-4 bg-gradient-to-r from-purple-500/10 to-blue-500/10 border border-purple-500/20 rounded-xl p-4">
                <p className="text-foreground/50 text-xs">Document all evidence collected. Each item has add/edit/delete controls, AI writing for descriptions, and archive functionality.</p>
              </div>
              <EvidenceRegisterEditor
                value={form.evidenceLog || ""}
                onChange={(v) => updateField("evidenceLog", v)}
                archiveConfig={archiveFor("evidenceLog")}
              />
            </TabsContent>

            {/* ── Findings & Outcome Tab ─────────────────────────────────────── */}
            <TabsContent value="findings" className="mt-0">
              <div className="flex items-center justify-between mb-3">
                <div className="text-foreground/50 text-xs">Investigation findings, conclusion, and recommendations.</div>
                <Button size="sm" variant="outline" className="border-white/10 text-foreground/60 gap-1 text-xs"
                  disabled={aiGenerating}
                  onClick={() => {
                    setAiGenerating(true);
                    generateFindingsMutation.mutate({
                      complaintType: form.complaintType,
                      incidentDescription: form.incidentDescription || "",
                      evidenceLog: form.evidenceLog,
                      interviewNotes: form.interviewNotes,
                      whoInvolved: form.whoInvolved,
                      whatHappened: form.whatHappened,
                    });
                  }}>
                  {aiGenerating ? <RefreshCw size={12} className="animate-spin" /> : <Brain size={12} />}
                  AI Draft Findings
                </Button>
              </div>

              <div className="space-y-4">
                <SectionEditor
                  label="Findings"
                  value={form.findings || ""}
                  onChange={(v) => updateField("findings", v)}
                  context="HR investigation findings — evidence-based conclusions"
                  guidance="Document investigation findings. Be factual and evidence-based. Reference specific evidence items."
                  rows={5}
                  archiveConfig={archiveFor("findings")}
                />

                <SectionEditor
                  label="Conclusion"
                  value={form.conclusion || ""}
                  onChange={(v) => updateField("conclusion", v)}
                  context="HR investigation conclusion — overall determination"
                  guidance="State the overall conclusion. Was the complaint substantiated? What is the determination?"
                  rows={3}
                  archiveConfig={archiveFor("conclusion")}
                />

                <SectionEditor
                  label="Recommendations"
                  value={form.recommendations || ""}
                  onChange={(v) => updateField("recommendations", v)}
                  context="HR investigation recommendations — actions, remediation"
                  guidance="List recommended actions: disciplinary measures, training, policy changes, referrals."
                  rows={4}
                  archiveConfig={archiveFor("recommendations")}
                  listMode
                />

                {/* Outcome & Disciplinary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-foreground/50 text-xs mb-1 block">Outcome</label>
                    <Select value={form.outcome || ""} onValueChange={v => updateField("outcome", v)}>
                      <SelectTrigger className="bg-white/5 border-white/10 text-foreground text-sm"><SelectValue placeholder="Select outcome" /></SelectTrigger>
                      <SelectContent className="bg-card border-white/10">
                        {["Substantiated", "Partially Substantiated", "Unsubstantiated", "Inconclusive", "Withdrawn", "Referred to Police"].map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-foreground/50 text-xs mb-1 block">Disciplinary Action</label>
                    <Input value={form.disciplinaryAction || ""} onChange={e => updateField("disciplinaryAction", e.target.value)}
                      className="bg-white/5 border-white/10 text-foreground text-sm" placeholder="e.g. Written warning" />
                  </div>
                </div>

                {form.outcome && (
                  <div className="bg-white/5 border border-white/10 rounded-lg p-3 flex items-center gap-3">
                    <CheckCircle size={16} className="text-emerald-400" />
                    <div>
                      <div className="text-foreground/80 text-sm font-medium">Outcome: {form.outcome}</div>
                      {form.disciplinaryAction && <div className="text-foreground/40 text-xs">Action: {form.disciplinaryAction}</div>}
                    </div>
                  </div>
                )}
              </div>
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function HrInvestigations() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedInv, setSelectedInv] = useState<any>(null);
  const [showNew, setShowNew] = useState(false);
  const [newForm, setNewForm] = useState({
    title: "", complaintType: "Misconduct", severity: "Medium",
    complainantName: "", complainantAnonymous: false,
    respondentName: "", respondentDepartment: "", respondentJobTitle: "",
    incidentDate: "", reportedDate: "", investigatorName: "",
    incidentDescription: "", isConfidential: true,
  });

  const { data: investigations = [], refetch , isLoading: _mainLoading, error: _mainError } = trpc.hrInvestigations.list.useQuery({ search, status: (statusFilter && statusFilter !== "all") ? statusFilter : undefined });
  const { data: stats } = trpc.hrInvestigations.getStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: invDetail, refetch: refetchDetail } = trpc.hrInvestigations.get.useQuery(
    { id: selectedInv?.id ?? 0 }, { staleTime: STALE_STANDARD, enabled: !!selectedInv?.id });

  const saveMutation = trpc.hrInvestigations.save.useMutation({
    onSuccess: () => { toast.success("Investigation saved"); refetch(); setShowNew(false); if (selectedInv) refetchDetail(); },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.hrInvestigations.delete.useMutation({
    onSuccess: () => { toast.success("Investigation deleted"); refetch(); setSelectedInv(null); },
  });

  if (_mainLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/30 to-purple-500/30 border border-blue-500/30 flex items-center justify-center">
            <Users size={20} className="text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">HR Investigations</h1>
            <p className="text-foreground/40 text-sm">Complaint intake · 5 W's · AI writing · Archive · Evidence log · Outcome tracking</p>
          </div>
        </div>
        <Button onClick={() => setShowNew(true)} className="bg-blue-600 hover:bg-blue-700 text-foreground gap-2">
          <Plus size={16} /> New Investigation
        </Button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[
            { label: "Total Cases", value: stats.total, color: "text-primary" },
            { label: "Open Cases", value: stats.open, color: "text-amber-400" },
            { label: "High / Critical", value: stats.highSeverity, color: "text-red-400" },
            { label: "By Status", value: (stats.byStatus as any[])?.length || 0, color: "text-purple-400", sub: "status types" },
          ].map(s => (
            <div key={s.label} className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className={`text-xs text-foreground/50 mb-1 ${s.color}`}>{s.label}</div>
              <div className="text-2xl font-bold text-foreground">{s.value}</div>
              {s.sub && <div className="text-foreground/30 text-xs">{s.sub}</div>}
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/40" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by title, reference, or respondent..." className="pl-9 bg-white/5 border-white/10 text-foreground placeholder:text-foreground/30" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44 bg-white/5 border-white/10 text-foreground">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent className="bg-card border-white/10">
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Investigation List */}
      <div className="space-y-2">
        {(investigations as any[]).length === 0 ? (
          <div className="text-center py-16 text-foreground/30">
            <Users size={40} className="mx-auto mb-3 opacity-30" />
            <p>No HR investigations yet. Create your first case to begin.</p>
          </div>
        ) : (
          (investigations as any[]).map(inv => (
            <div key={inv.id} role="button" tabIndex={0} onClick={() => setSelectedInv(inv)}
              className="flex items-center gap-4 p-4 rounded-xl border bg-white/3 border-white/8 hover:bg-white/6 hover:border-white/15 cursor-pointer transition-all">
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-foreground/60 flex-shrink-0">
                <Users size={16} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-foreground truncate">{inv.title}</span>
                  {inv.isConfidential && <Lock size={12} className="text-red-400 flex-shrink-0" />}
                </div>
                <div className="text-foreground/40 text-xs mt-0.5">{inv.caseRef} · {inv.complaintType} · {inv.respondentName || "Unknown respondent"}</div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Badge className={`${SEVERITY_COLORS[inv.severity] || ""} text-xs`}>{inv.severity}</Badge>
                <Badge className={`${(STATUSES.find(s => s.value === inv.status)?.color) || "bg-muted/15 text-muted-foreground"} text-xs`}>
                  {STATUSES.find(s => s.value === inv.status)?.label || inv.status}
                </Badge>
                <button onClick={(e) => { e.stopPropagation(); if (confirm("Delete this investigation?")) deleteMutation.mutate({ id: inv.id }); }}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-red-400/40 hover:bg-red-500/15 hover:text-red-400 transition-all">
                  <Trash2 size={13} />
                </button>
                <ChevronRight size={14} className="text-foreground/30" />
              </div>
            </div>
          ))
        )}
      </div>

      {/* Detail Modal */}
      {selectedInv && invDetail && (
        <InvestigationDetail
          inv={invDetail}
          onClose={() => setSelectedInv(null)}
          onSave={(data) => saveMutation.mutate({ id: selectedInv.id, ...data })}
        />
      )}

      {/* New Investigation Dialog */}
      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent className="bg-background border-white/10 text-foreground max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center gap-2"><Users size={18} className="text-primary" /> New HR Investigation</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
            <div>
              <label className="text-foreground/50 text-xs mb-1 block">Investigation Title *</label>
              <Input value={newForm.title} onChange={e => setNewForm(f => ({ ...f, title: e.target.value }))} className="bg-white/5 border-white/10 text-foreground" placeholder="Brief title for this investigation" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Complaint Type *</label>
                <Select value={newForm.complaintType} onValueChange={v => setNewForm(f => ({ ...f, complaintType: v }))}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-foreground"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-white/10">
                    {COMPLAINT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Severity</label>
                <Select value={newForm.severity} onValueChange={v => setNewForm(f => ({ ...f, severity: v }))}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-foreground"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-white/10">
                    {["Low", "Medium", "High", "Critical"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Complainant Name</label>
                <Input value={newForm.complainantName} onChange={e => setNewForm(f => ({ ...f, complainantName: e.target.value }))} className="bg-white/5 border-white/10 text-foreground" placeholder="Or leave blank for anonymous" />
              </div>
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Respondent Name</label>
                <Input value={newForm.respondentName} onChange={e => setNewForm(f => ({ ...f, respondentName: e.target.value }))} className="bg-white/5 border-white/10 text-foreground" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Respondent Department</label>
                <Input value={newForm.respondentDepartment} onChange={e => setNewForm(f => ({ ...f, respondentDepartment: e.target.value }))} className="bg-white/5 border-white/10 text-foreground" />
              </div>
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Respondent Job Title</label>
                <Input value={newForm.respondentJobTitle} onChange={e => setNewForm(f => ({ ...f, respondentJobTitle: e.target.value }))} className="bg-white/5 border-white/10 text-foreground" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Incident Date</label>
                <Input type="date" value={newForm.incidentDate} onChange={e => setNewForm(f => ({ ...f, incidentDate: e.target.value }))} className="bg-white/5 border-white/10 text-foreground" />
              </div>
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Lead Investigator</label>
                <Input value={newForm.investigatorName} onChange={e => setNewForm(f => ({ ...f, investigatorName: e.target.value }))} className="bg-white/5 border-white/10 text-foreground" />
              </div>
            </div>
            <div>
              <label className="text-foreground/50 text-xs mb-1 block">Initial Incident Description</label>
              <Textarea value={newForm.incidentDescription} onChange={e => setNewForm(f => ({ ...f, incidentDescription: e.target.value }))}
                className="bg-white/5 border-white/10 text-foreground resize-none" rows={3} placeholder="Brief description of the alleged incident..." />
            </div>
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 flex items-start gap-2">
              <Lock size={14} className="text-amber-400 flex-shrink-0 mt-0.5" />
              <p className="text-foreground/60 text-xs">This investigation will be marked CONFIDENTIAL by default. Access is restricted to authorised investigators only.</p>
            </div>
            <div className="flex gap-3">
              <Button onClick={() => saveMutation.mutate({ ...newForm as any })} disabled={!newForm.title || saveMutation.isPending}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-foreground">
                {saveMutation.isPending ? "Creating..." : "Create Investigation"}
              </Button>
              <Button variant="outline" onClick={() => setShowNew(false)} className="border-white/10 text-foreground/60">Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
