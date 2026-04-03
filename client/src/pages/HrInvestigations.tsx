/**
 * HR Investigations Module
 * Complaint intake, investigation workflow, 5 W's, evidence log, outcome tracking
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Users, Plus, Search, AlertTriangle, CheckCircle, FileText,
  ChevronRight, Brain, RefreshCw, Trash2, Eye, Calendar,
  Shield, Lock, User, Building2, MessageSquare, ClipboardList,
  ChevronDown, ChevronUp, Info
} from "lucide-react";

// ─── Constants ────────────────────────────────────────────────────────────────
const COMPLAINT_TYPES = [
  "Misconduct", "Harassment", "Discrimination", "Bullying",
  "Fraud / Theft", "Policy Violation", "Whistleblower",
  "Conflict of Interest", "Data Breach", "Other"
];

const STATUSES = [
  { value: "intake", label: "Intake", color: "bg-slate-500/15 text-slate-400" },
  { value: "preliminary_review", label: "Preliminary Review", color: "bg-blue-500/15 text-blue-400" },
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

const STAGE_ORDER = ["Intake", "Scoping", "Active Investigation", "Analysis", "Report Drafting", "Review", "Closure"];

// ─── HR Investigation Detail Component ───────────────────────────────────────
function InvestigationDetail({ inv, onClose, onSave }: { inv: any; onClose: () => void; onSave: (data: any) => void }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ ...inv });
  const [aiGenerating, setAiGenerating] = useState(false);
  const [expandedStage, setExpandedStage] = useState<string | null>("Intake");

  const generatePlanMutation = trpc.hrInvestigations.generatePlan.useMutation({
    onSuccess: (data) => {
      setForm((f: any) => ({ ...f, investigationPlan: data.investigationPlan }));
      setAiGenerating(false);
    },
    onError: () => setAiGenerating(false),
  });

  const generateFindingsMutation = trpc.hrInvestigations.generateFindings.useMutation({
    onSuccess: (data) => {
      setForm((f: any) => ({ ...f, findings: data.findings, conclusion: data.conclusion, recommendations: JSON.stringify(data.recommendations) }));
      setAiGenerating(false);
    },
    onError: () => setAiGenerating(false),
  });

  // Parse checklist
  let checklist: any[] = [];
  try { checklist = JSON.parse(form.checklistProgress || "[]"); } catch { checklist = []; }

  const completedCount = checklist.filter((c: any) => c.completed).length;
  const progress = checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-[#0f1629] border border-white/10 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-white/10">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <Badge className={SEVERITY_COLORS[form.severity] || ""}>{form.severity}</Badge>
              <Badge className={(STATUSES.find(s => s.value === form.status)?.color) || "bg-slate-500/15 text-slate-400"}>
                {STATUSES.find(s => s.value === form.status)?.label || form.status}
              </Badge>
              <Badge className="bg-white/10 text-white/50 text-xs">{form.caseRef}</Badge>
              {form.isConfidential && <Badge className="bg-red-500/15 text-red-400 border-red-500/30 border text-xs flex items-center gap-1"><Lock size={10} /> CONFIDENTIAL</Badge>}
            </div>
            <h2 className="text-lg font-bold text-white truncate">{form.title}</h2>
            <p className="text-white/40 text-sm">{form.complaintType} · Respondent: {form.respondentName || "Unknown"}</p>
          </div>
          <div className="flex gap-2 ml-3">
            <Button size="sm" variant="outline" className="border-white/10 text-white/60 hover:text-white" onClick={() => setEditing(!editing)}>
              {editing ? "Cancel Edit" : "Edit"}
            </Button>
            {editing && (
              <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white" onClick={() => { onSave(form); setEditing(false); }}>
                Save
              </Button>
            )}
            <Button size="sm" variant="outline" className="border-white/10 text-white/60" onClick={onClose}>✕</Button>
          </div>
        </div>

        {/* Progress Bar */}
        {checklist.length > 0 && (
          <div className="px-5 py-2 border-b border-white/5">
            <div className="flex items-center gap-3">
              <div className="flex-1 bg-white/10 rounded-full h-1.5">
                <div className="bg-blue-500 h-1.5 rounded-full transition-all" style={{ width: `${progress}%` }} />
              </div>
              <span className="text-white/40 text-xs">{completedCount}/{checklist.length} checklist items</span>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex-1 overflow-hidden flex flex-col">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
            <TabsList className="bg-transparent border-b border-white/10 rounded-none px-5 flex-shrink-0">
              {[
                { value: "overview", label: "Overview" },
                { value: "5ws", label: "5 W's" },
                { value: "plan", label: "Investigation Plan" },
                { value: "evidence", label: "Evidence Log" },
                { value: "findings", label: "Findings & Outcome" },
              ].map(t => (
                <TabsTrigger key={t.value} value={t.value} className="data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-blue-400 rounded-none text-white/50 text-sm">
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>

            <div className="flex-1 overflow-y-auto p-5">
              {/* Overview */}
              <TabsContent value="overview" className="mt-0">
                <div className="grid grid-cols-2 gap-4 mb-4">
                  {[
                    { label: "Complaint Type", value: form.complaintType },
                    { label: "Investigator", value: form.investigatorName || "Unassigned" },
                    { label: "Incident Date", value: form.incidentDate || "Unknown" },
                    { label: "Reported Date", value: form.reportedDate || "Unknown" },
                    { label: "Target Completion", value: form.targetCompletionDate || "Not set" },
                    { label: "GDPR Basis", value: form.gdprLawfulBasis || "Legal Obligation" },
                  ].map(f => (
                    <div key={f.label} className="bg-white/5 rounded-lg p-3">
                      <div className="text-white/40 text-xs mb-1">{f.label}</div>
                      <div className="text-white/80 text-sm">{f.value}</div>
                    </div>
                  ))}
                </div>

                <div className="mb-4">
                  <div className="text-white/50 text-xs font-medium uppercase mb-2">Parties Involved</div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white/5 border border-white/10 rounded-lg p-3">
                      <div className="text-white/40 text-xs mb-1 flex items-center gap-1"><User size={10} /> Complainant</div>
                      <div className="text-white/80 text-sm">{form.complainantAnonymous ? "Anonymous" : (form.complainantName || "Not specified")}</div>
                    </div>
                    <div className="bg-white/5 border border-white/10 rounded-lg p-3">
                      <div className="text-white/40 text-xs mb-1 flex items-center gap-1"><User size={10} /> Respondent</div>
                      <div className="text-white/80 text-sm">{form.respondentName || "Not specified"}</div>
                      {form.respondentDepartment && <div className="text-white/40 text-xs">{form.respondentDepartment} · {form.respondentJobTitle}</div>}
                    </div>
                  </div>
                </div>

                <div className="mb-4">
                  <div className="text-white/50 text-xs font-medium uppercase mb-2">Incident Description</div>
                  {editing ? (
                    <Textarea value={form.incidentDescription || ""} onChange={e => setForm((f: any) => ({ ...f, incidentDescription: e.target.value }))}
                      className="bg-white/5 border-white/10 text-white text-sm resize-none" rows={4} />
                  ) : (
                    <div className="bg-white/5 border border-white/10 rounded-lg p-3 text-white/70 text-sm whitespace-pre-wrap">
                      {form.incidentDescription || "Not yet documented"}
                    </div>
                  )}
                </div>

                {editing && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-white/50 text-xs mb-1 block">Status</label>
                      <Select value={form.status} onValueChange={v => setForm((f: any) => ({ ...f, status: v }))}>
                        <SelectTrigger className="bg-white/5 border-white/10 text-white text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-[#1a2035] border-white/10">
                          {STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-white/50 text-xs mb-1 block">Severity</label>
                      <Select value={form.severity} onValueChange={v => setForm((f: any) => ({ ...f, severity: v }))}>
                        <SelectTrigger className="bg-white/5 border-white/10 text-white text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-[#1a2035] border-white/10">
                          {["Low", "Medium", "High", "Critical"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
              </TabsContent>

              {/* 5 W's */}
              <TabsContent value="5ws" className="mt-0">
                <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 mb-4">
                  <div className="text-blue-400 text-sm font-medium mb-1 flex items-center gap-2"><Info size={14} /> The 5 W's Framework</div>
                  <p className="text-white/50 text-xs">Documenting the 5 W's (Who, What, When, Where, Why) provides the investigative foundation. Complete all sections before proceeding to formal investigation.</p>
                </div>
                {[
                  { key: "whoInvolved", label: "WHO", question: "Who is involved? (subjects, witnesses, victims, bystanders)", icon: "👤", color: "text-blue-400" },
                  { key: "whatHappened", label: "WHAT", question: "What happened? Describe the incident or behaviour in detail.", icon: "📋", color: "text-purple-400" },
                  { key: "whenOccurred", label: "WHEN", question: "When did it occur? Include dates, times, frequency, and duration.", icon: "🕐", color: "text-amber-400" },
                  { key: "whereOccurred", label: "WHERE", question: "Where did it occur? Include physical locations, online platforms, etc.", icon: "📍", color: "text-emerald-400" },
                  { key: "whyMotivation", label: "WHY", question: "Why did it happen? What is the suspected motivation or context?", icon: "🔍", color: "text-red-400" },
                ].map(w => (
                  <div key={w.key} className="mb-4">
                    <div className={`flex items-center gap-2 mb-2 ${w.color}`}>
                      <span className="text-lg">{w.icon}</span>
                      <span className="font-bold text-base">{w.label}</span>
                      <span className="text-white/40 text-xs font-normal">— {w.question}</span>
                    </div>
                    {editing ? (
                      <Textarea value={(form as any)[w.key] || ""} onChange={e => setForm((f: any) => ({ ...f, [w.key]: e.target.value }))}
                        className="bg-white/5 border-white/10 text-white text-sm resize-none" rows={3} placeholder={`Document the ${w.label} of this investigation...`} />
                    ) : (
                      <div className="bg-white/5 border border-white/10 rounded-lg p-3 text-white/70 text-sm whitespace-pre-wrap min-h-[60px]">
                        {(form as any)[w.key] || <span className="text-white/20 italic">Not yet documented</span>}
                      </div>
                    )}
                  </div>
                ))}
              </TabsContent>

              {/* Investigation Plan */}
              <TabsContent value="plan" className="mt-0">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-white/50 text-xs font-medium uppercase">Investigation Plan</div>
                  <Button size="sm" variant="outline" className="border-white/10 text-white/60 gap-1 text-xs"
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
                {editing ? (
                  <Textarea value={form.investigationPlan || ""} onChange={e => setForm((f: any) => ({ ...f, investigationPlan: e.target.value }))}
                    className="bg-white/5 border-white/10 text-white text-sm resize-none" rows={8} placeholder="Document the investigation plan, methodology, and approach..." />
                ) : (
                  <div className="bg-white/5 border border-white/10 rounded-lg p-4 text-white/70 text-sm whitespace-pre-wrap min-h-[120px]">
                    {form.investigationPlan || <span className="text-white/20 italic">No investigation plan documented yet</span>}
                  </div>
                )}

                <div className="mt-4">
                  <div className="text-white/50 text-xs font-medium uppercase mb-2">Interview Notes</div>
                  {editing ? (
                    <Textarea value={form.interviewNotes || ""} onChange={e => setForm((f: any) => ({ ...f, interviewNotes: e.target.value }))}
                      className="bg-white/5 border-white/10 text-white text-sm resize-none" rows={5} placeholder="Document interview notes, key statements, and observations..." />
                  ) : (
                    <div className="bg-white/5 border border-white/10 rounded-lg p-4 text-white/70 text-sm whitespace-pre-wrap min-h-[80px]">
                      {form.interviewNotes || <span className="text-white/20 italic">No interview notes yet</span>}
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* Evidence Log */}
              <TabsContent value="evidence" className="mt-0">
                <div className="text-white/50 text-xs mb-3">Document all evidence collected during the investigation. Each item should include type, description, date obtained, and source.</div>
                {editing ? (
                  <Textarea value={form.evidenceLog || ""} onChange={e => setForm((f: any) => ({ ...f, evidenceLog: e.target.value }))}
                    className="bg-white/5 border-white/10 text-white text-sm resize-none font-mono" rows={10}
                    placeholder={`Evidence Log — document each item:\n\nE001 | Email | Subject email thread (01/01/2025) | Source: IT Department\nE002 | CCTV | Footage from Building A, 14:00-15:00 | Source: Security\nE003 | Witness Statement | Statement from J. Smith | Source: Interview`} />
                ) : (
                  <div className="bg-white/5 border border-white/10 rounded-lg p-4 text-white/70 text-sm whitespace-pre-wrap font-mono min-h-[200px]">
                    {form.evidenceLog || <span className="text-white/20 italic font-sans">No evidence logged yet</span>}
                  </div>
                )}
              </TabsContent>

              {/* Findings & Outcome */}
              <TabsContent value="findings" className="mt-0">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-white/50 text-xs font-medium uppercase">Findings</div>
                  <Button size="sm" variant="outline" className="border-white/10 text-white/60 gap-1 text-xs"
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
                {editing ? (
                  <Textarea value={form.findings || ""} onChange={e => setForm((f: any) => ({ ...f, findings: e.target.value }))}
                    className="bg-white/5 border-white/10 text-white text-sm resize-none" rows={5} placeholder="Document investigation findings..." />
                ) : (
                  <div className="bg-white/5 border border-white/10 rounded-lg p-4 text-white/70 text-sm whitespace-pre-wrap min-h-[80px] mb-3">
                    {form.findings || <span className="text-white/20 italic">No findings documented yet</span>}
                  </div>
                )}

                <div className="mb-3">
                  <div className="text-white/50 text-xs font-medium uppercase mb-2">Conclusion</div>
                  {editing ? (
                    <Textarea value={form.conclusion || ""} onChange={e => setForm((f: any) => ({ ...f, conclusion: e.target.value }))}
                      className="bg-white/5 border-white/10 text-white text-sm resize-none" rows={3} />
                  ) : (
                    <div className="bg-white/5 border border-white/10 rounded-lg p-4 text-white/70 text-sm whitespace-pre-wrap min-h-[60px]">
                      {form.conclusion || <span className="text-white/20 italic">No conclusion documented yet</span>}
                    </div>
                  )}
                </div>

                <div className="mb-3">
                  <div className="text-white/50 text-xs font-medium uppercase mb-2">Recommendations</div>
                  {editing ? (
                    <Textarea value={form.recommendations || ""} onChange={e => setForm((f: any) => ({ ...f, recommendations: e.target.value }))}
                      className="bg-white/5 border-white/10 text-white text-sm resize-none" rows={3} />
                  ) : (
                    <div className="bg-white/5 border border-white/10 rounded-lg p-4 text-white/70 text-sm whitespace-pre-wrap min-h-[60px]">
                      {form.recommendations || <span className="text-white/20 italic">No recommendations yet</span>}
                    </div>
                  )}
                </div>

                {editing && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-white/50 text-xs mb-1 block">Outcome</label>
                      <Select value={form.outcome || ""} onValueChange={v => setForm((f: any) => ({ ...f, outcome: v }))}>
                        <SelectTrigger className="bg-white/5 border-white/10 text-white text-sm"><SelectValue placeholder="Select outcome" /></SelectTrigger>
                        <SelectContent className="bg-[#1a2035] border-white/10">
                          {["Substantiated", "Partially Substantiated", "Unsubstantiated", "Inconclusive", "Withdrawn", "Referred to Police"].map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-white/50 text-xs mb-1 block">Disciplinary Action</label>
                      <Input value={form.disciplinaryAction || ""} onChange={e => setForm((f: any) => ({ ...f, disciplinaryAction: e.target.value }))}
                        className="bg-white/5 border-white/10 text-white text-sm" placeholder="e.g. Written warning" />
                    </div>
                  </div>
                )}
                {!editing && form.outcome && (
                  <div className="bg-white/5 border border-white/10 rounded-lg p-3 flex items-center gap-3">
                    <CheckCircle size={16} className="text-emerald-400" />
                    <div>
                      <div className="text-white/80 text-sm font-medium">Outcome: {form.outcome}</div>
                      {form.disciplinaryAction && <div className="text-white/40 text-xs">Action: {form.disciplinaryAction}</div>}
                    </div>
                  </div>
                )}
              </TabsContent>
            </div>
          </Tabs>
        </div>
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

  const { data: investigations = [], refetch } = trpc.hrInvestigations.list.useQuery({ search, status: statusFilter || undefined });
  const { data: stats } = trpc.hrInvestigations.getStats.useQuery();
  const { data: invDetail, refetch: refetchDetail } = trpc.hrInvestigations.get.useQuery(
    { id: selectedInv?.id ?? 0 },
    { enabled: !!selectedInv?.id }
  );

  const saveMutation = trpc.hrInvestigations.save.useMutation({
    onSuccess: () => { toast.success("Investigation saved"); refetch(); setShowNew(false); if (selectedInv) refetchDetail(); },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.hrInvestigations.delete.useMutation({
    onSuccess: () => { toast.success("Investigation deleted"); refetch(); setSelectedInv(null); },
  });

  return (
    <div className="min-h-screen bg-[#0a0f1e] text-white p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/30 to-purple-500/30 border border-blue-500/30 flex items-center justify-center">
            <Users size={20} className="text-blue-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">HR Investigations</h1>
            <p className="text-white/40 text-sm">Complaint intake, investigation workflow, and outcome tracking</p>
          </div>
        </div>
        <Button onClick={() => setShowNew(true)} className="bg-blue-600 hover:bg-blue-700 text-white gap-2">
          <Plus size={16} /> New Investigation
        </Button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[
            { label: "Total Cases", value: stats.total, color: "text-blue-400" },
            { label: "Open Cases", value: stats.open, color: "text-amber-400" },
            { label: "High / Critical", value: stats.highSeverity, color: "text-red-400" },
            { label: "By Status", value: (stats.byStatus as any[])?.length || 0, color: "text-purple-400", sub: "status types" },
          ].map(s => (
            <div key={s.label} className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className={`text-xs text-white/50 mb-1 ${s.color}`}>{s.label}</div>
              <div className="text-2xl font-bold text-white">{s.value}</div>
              {s.sub && <div className="text-white/30 text-xs">{s.sub}</div>}
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by title, reference, or respondent..." className="pl-9 bg-white/5 border-white/10 text-white placeholder:text-white/30" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44 bg-white/5 border-white/10 text-white">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent className="bg-[#1a2035] border-white/10">
            <SelectItem value="">All statuses</SelectItem>
            {STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Investigation List */}
      <div className="space-y-2">
        {(investigations as any[]).length === 0 ? (
          <div className="text-center py-16 text-white/30">
            <Users size={40} className="mx-auto mb-3 opacity-30" />
            <p>No HR investigations yet. Create your first case to begin.</p>
          </div>
        ) : (
          (investigations as any[]).map(inv => (
            <div key={inv.id} onClick={() => setSelectedInv(inv)}
              className="flex items-center gap-4 p-4 rounded-xl border bg-white/3 border-white/8 hover:bg-white/6 hover:border-white/15 cursor-pointer transition-all">
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-white/60 flex-shrink-0">
                <Users size={16} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-white truncate">{inv.title}</span>
                  {inv.isConfidential && <Lock size={12} className="text-red-400 flex-shrink-0" />}
                </div>
                <div className="text-white/40 text-xs mt-0.5">{inv.caseRef} · {inv.complaintType} · {inv.respondentName || "Unknown respondent"}</div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Badge className={`${SEVERITY_COLORS[inv.severity] || ""} text-xs`}>{inv.severity}</Badge>
                <Badge className={`${(STATUSES.find(s => s.value === inv.status)?.color) || "bg-slate-500/15 text-slate-400"} text-xs`}>
                  {STATUSES.find(s => s.value === inv.status)?.label || inv.status}
                </Badge>
                <ChevronRight size={14} className="text-white/30" />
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
        <DialogContent className="bg-[#0f1629] border-white/10 text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2"><Users size={18} className="text-blue-400" /> New HR Investigation</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
            <div>
              <label className="text-white/50 text-xs mb-1 block">Investigation Title *</label>
              <Input value={newForm.title} onChange={e => setNewForm(f => ({ ...f, title: e.target.value }))} className="bg-white/5 border-white/10 text-white" placeholder="Brief description of the complaint" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-white/50 text-xs mb-1 block">Complaint Type *</label>
                <Select value={newForm.complaintType} onValueChange={v => setNewForm(f => ({ ...f, complaintType: v }))}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-[#1a2035] border-white/10">
                    {COMPLAINT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-white/50 text-xs mb-1 block">Severity</label>
                <Select value={newForm.severity} onValueChange={v => setNewForm(f => ({ ...f, severity: v }))}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-[#1a2035] border-white/10">
                    {["Low", "Medium", "High", "Critical"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-white/50 text-xs mb-1 block">Complainant Name</label>
                <Input value={newForm.complainantName} onChange={e => setNewForm(f => ({ ...f, complainantName: e.target.value }))} className="bg-white/5 border-white/10 text-white" placeholder="Or leave blank for anonymous" />
              </div>
              <div>
                <label className="text-white/50 text-xs mb-1 block">Respondent Name</label>
                <Input value={newForm.respondentName} onChange={e => setNewForm(f => ({ ...f, respondentName: e.target.value }))} className="bg-white/5 border-white/10 text-white" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-white/50 text-xs mb-1 block">Respondent Department</label>
                <Input value={newForm.respondentDepartment} onChange={e => setNewForm(f => ({ ...f, respondentDepartment: e.target.value }))} className="bg-white/5 border-white/10 text-white" />
              </div>
              <div>
                <label className="text-white/50 text-xs mb-1 block">Respondent Job Title</label>
                <Input value={newForm.respondentJobTitle} onChange={e => setNewForm(f => ({ ...f, respondentJobTitle: e.target.value }))} className="bg-white/5 border-white/10 text-white" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-white/50 text-xs mb-1 block">Incident Date</label>
                <Input type="date" value={newForm.incidentDate} onChange={e => setNewForm(f => ({ ...f, incidentDate: e.target.value }))} className="bg-white/5 border-white/10 text-white" />
              </div>
              <div>
                <label className="text-white/50 text-xs mb-1 block">Lead Investigator</label>
                <Input value={newForm.investigatorName} onChange={e => setNewForm(f => ({ ...f, investigatorName: e.target.value }))} className="bg-white/5 border-white/10 text-white" />
              </div>
            </div>
            <div>
              <label className="text-white/50 text-xs mb-1 block">Initial Incident Description</label>
              <Textarea value={newForm.incidentDescription} onChange={e => setNewForm(f => ({ ...f, incidentDescription: e.target.value }))}
                className="bg-white/5 border-white/10 text-white resize-none" rows={3} placeholder="Brief description of the alleged incident..." />
            </div>
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 flex items-start gap-2">
              <Lock size={14} className="text-amber-400 flex-shrink-0 mt-0.5" />
              <p className="text-white/60 text-xs">This investigation will be marked CONFIDENTIAL by default. Access is restricted to authorised investigators only.</p>
            </div>
            <div className="flex gap-3">
              <Button onClick={() => saveMutation.mutate({ ...newForm as any })} disabled={!newForm.title || saveMutation.isPending}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white">
                {saveMutation.isPending ? "Creating..." : "Create Investigation"}
              </Button>
              <Button variant="outline" onClick={() => setShowNew(false)} className="border-white/10 text-white/60">Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
