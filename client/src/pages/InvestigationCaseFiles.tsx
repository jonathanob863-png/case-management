/**
 * Investigation Case Files — 5 W's Framework
 * Stage-gated checklist, AI analysis, sample case, and full investigation lifecycle
 * Every section uses SectionEditor with add/edit/delete, AI writing, archive, undo, and search launchers
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { GuardrailConfirmDialog } from "@/components/GuardrailConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { SectionEditor, EvidenceRegisterEditor } from "@/components/SectionEditor";
import {
  FileText, Plus, Search, ChevronRight, Brain, RefreshCw,
  CheckCircle, ChevronDown, ChevronUp, Star, Info,
  AlertTriangle, Target, Lightbulb, BookOpen, Globe, Trash2
} from "lucide-react";
import { PageLoadingState } from "@/components/PageLoadingState";
import { STALE_STANDARD } from "../lib/queryConfig";

// ─── Constants ────────────────────────────────────────────────────────────────
const CASE_TYPES = [
  "Financial Crime", "Fraud", "Corruption", "Cyber Crime",
  "HR / Misconduct", "Physical Security", "Reputational Risk",
  "Sanctions / Compliance", "Insider Threat", "Supply Chain",
  "Counter-Terrorism", "Other"
];

const STATUSES = [
  { value: "intake", label: "Intake", color: "bg-muted/15 text-muted-foreground" },
  { value: "scoping", label: "Scoping", color: "bg-blue-500/15 text-primary" },
  { value: "active_investigation", label: "Active Investigation", color: "bg-purple-500/15 text-purple-400" },
  { value: "analysis", label: "Analysis", color: "bg-amber-500/15 text-amber-400" },
  { value: "report_drafting", label: "Report Drafting", color: "bg-orange-500/15 text-orange-400" },
  { value: "review", label: "Review", color: "bg-cyan-500/15 text-cyan-400" },
  { value: "closed", label: "Closed", color: "bg-emerald-500/15 text-emerald-400" },
  { value: "referred", label: "Referred", color: "bg-red-500/15 text-red-400" },
];

const PRIORITY_COLORS: Record<string, string> = {
  Low: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  Medium: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  High: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  Critical: "bg-red-500/15 text-red-400 border-red-500/30",
};

const CLASS_COLORS: Record<string, string> = {
  UNCLASSIFIED: "bg-muted/15 text-muted-foreground",
  RESTRICTED: "bg-amber-500/15 text-amber-400",
  CONFIDENTIAL: "bg-orange-500/15 text-orange-400",
  SECRET: "bg-red-500/15 text-red-400",
};

const STAGE_ORDER = ["Intake", "Scoping", "Active Investigation", "Analysis", "Report Drafting", "Review", "Closure"];

// ─── Search launcher configs for 5 W's ──────────────────────────────────────
const PERSON_SEARCH_LAUNCHERS = [
  { label: "Google", buildUrl: (t: string) => `https://www.google.com/search?q=${encodeURIComponent(t)}`, icon: <Globe size={10} /> },
  { label: "LinkedIn", buildUrl: (t: string) => `https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(t)}` },
  { label: "Companies House", buildUrl: (t: string) => `https://find-and-update.company-information.service.gov.uk/search?q=${encodeURIComponent(t)}` },
  { label: "OpenCorporates", buildUrl: (t: string) => `https://opencorporates.com/companies?q=${encodeURIComponent(t)}` },
];

const LOCATION_SEARCH_LAUNCHERS = [
  { label: "Google Maps", buildUrl: (t: string) => `https://www.google.com/maps/search/${encodeURIComponent(t)}` },
  { label: "Google", buildUrl: (t: string) => `https://www.google.com/search?q=${encodeURIComponent(t)}`, icon: <Globe size={10} /> },
];

const GENERAL_SEARCH_LAUNCHERS = [
  { label: "Google", buildUrl: (t: string) => `https://www.google.com/search?q=${encodeURIComponent(t)}`, icon: <Globe size={10} /> },
];

// ─── 5 W's Configuration ────────────────────────────────────────────────────
const FIVE_WS_CONFIG = [
  {
    key: "who_involved", label: "WHO — Persons of Interest", emoji: "👤",
    accentClass: "text-primary",
    guidance: "Who are the subjects, victims, witnesses, and persons of interest? Include full names, roles, relationships, and any known associates.",
    context: "Investigation 5 W's — WHO section: persons of interest, subjects, witnesses, associates",
    searchLaunchers: PERSON_SEARCH_LAUNCHERS,
  },
  {
    key: "what_happened", label: "WHAT — Incident Description", emoji: "📋",
    accentClass: "text-purple-400",
    guidance: "What is the nature of the alleged incident? Describe in factual, objective terms. What evidence exists? What offences or policy violations?",
    context: "Investigation 5 W's — WHAT section: incident description, alleged offences, evidence summary",
    searchLaunchers: GENERAL_SEARCH_LAUNCHERS,
  },
  {
    key: "when_occurred", label: "WHEN — Timeline", emoji: "🕐",
    accentClass: "text-amber-400",
    guidance: "When did the incident(s) occur? Include specific dates, times, duration, frequency. When was it first reported? Relevant limitation periods?",
    context: "Investigation 5 W's — WHEN section: dates, timeline, duration, reporting dates",
    searchLaunchers: [],
  },
  {
    key: "where_occurred", label: "WHERE — Location & Jurisdiction", emoji: "📍",
    accentClass: "text-emerald-400",
    guidance: "Where did the incident occur? Physical locations, digital environments, jurisdictions, cross-border elements. Where is evidence held?",
    context: "Investigation 5 W's — WHERE section: locations, jurisdictions, digital environments",
    searchLaunchers: LOCATION_SEARCH_LAUNCHERS,
  },
  {
    key: "why_context", label: "WHY — Motive & Context", emoji: "🔍",
    accentClass: "text-red-400",
    guidance: "What is the suspected motivation? Financial gain, personal grievance, ideology? Risk factors and vulnerabilities exploited? Understanding the 'why' assesses intent.",
    context: "Investigation 5 W's — WHY section: motive, risk factors, context, intent assessment",
    searchLaunchers: GENERAL_SEARCH_LAUNCHERS,
  },
  {
    key: "how_method", label: "HOW — Method & Modus Operandi", emoji: "⚙️",
    accentClass: "text-cyan-400",
    guidance: "How was the incident carried out? Methods, tools, techniques. How did the subject gain access or opportunity? How was the activity concealed?",
    context: "Investigation 5 W's — HOW section: modus operandi, tools, techniques, concealment methods",
    searchLaunchers: GENERAL_SEARCH_LAUNCHERS,
  },
];

// ─── Checklist Component ────────────────────────────────────────────────────
function ChecklistPanel({ caseId, checklist, onItemToggle }: {
  caseId: number;
  checklist: any[];
  onItemToggle: (itemId: string, completed: boolean) => void;
}) {
  const [expandedStages, setExpandedStages] = useState<Set<string>>(new Set(STAGE_ORDER));

  const byStage = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const item of checklist) {
      if (!map[item.stage]) map[item.stage] = [];
      map[item.stage].push(item);
    }
    return map;
  }, [checklist]);

  const completedCount = checklist.filter(c => c.completed).length;
  const progress = checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;


  return (
    <div>
      <div className="flex items-center gap-3 mb-4 p-3 bg-white/5 border border-white/10 rounded-xl">
        <div className="flex-1">
          <div className="flex items-center justify-between mb-1">
            <span className="text-foreground/60 text-xs">Investigation Progress</span>
            <span className="text-foreground font-medium text-sm">{completedCount}/{checklist.length} complete</span>
          </div>
          <div className="bg-white/10 rounded-full h-2">
            <div className="bg-gradient-to-r from-blue-500 to-emerald-500 h-2 rounded-full transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
        <div className="text-2xl font-bold text-foreground">{progress}%</div>
      </div>

      {STAGE_ORDER.map(stage => {
        const items = byStage[stage] || [];
        if (items.length === 0) return null;
        const stageCompleted = items.filter(i => i.completed).length;
        const isExpanded = expandedStages.has(stage);

        return (
          <div key={stage} className="mb-3">
            <button
              onClick={() => setExpandedStages(prev => {
                const next = new Set(prev);
                if (next.has(stage)) next.delete(stage); else next.add(stage);
                return next;
              })}
              className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-white/5 transition-all"
            >
              <div className="flex items-center gap-2">
                <span className="text-foreground/70 text-sm font-medium">{stage}</span>
                <Badge className={`text-xs ${stageCompleted === items.length ? "bg-emerald-500/20 text-emerald-400" : "bg-white/10 text-foreground/40"}`}>
                  {stageCompleted}/{items.length}
                </Badge>
              </div>
              {isExpanded ? <ChevronUp size={14} className="text-foreground/30" /> : <ChevronDown size={14} className="text-foreground/30" />}
            </button>

            {isExpanded && (
              <div className="ml-2 space-y-1">
                {items.map(item => (
                  <div key={item.id} role="button" tabIndex={0} onClick={() => onItemToggle(item.id, !item.completed)}
                    className={`flex items-start gap-3 p-2.5 rounded-lg cursor-pointer transition-all ${item.completed ? "bg-emerald-500/5 border border-emerald-500/15" : "hover:bg-white/5 border border-transparent"}`}>
                    <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 mt-0.5 transition-all ${item.completed ? "bg-emerald-500 border-emerald-500" : "border-white/30"}`}>
                      {item.completed && <CheckCircle size={12} className="text-foreground" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className={`text-sm ${item.completed ? "text-foreground/40 line-through" : "text-foreground/80"}`}>{item.item}</div>
                      {item.completed && item.completedBy && (
                        <div className="text-foreground/30 text-xs mt-0.5">Completed by {item.completedBy} · {item.completedAt}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Case Detail Component ────────────────────────────────────────────────────
function CaseDetail({ caseFile, onClose, onSave }: { caseFile: any; onClose: () => void; onSave: (data: any) => void }) {
  const [activeTab, setActiveTab] = useState("5ws");
  const [form, setForm] = useState({ ...caseFile });
  const [aiAnalysing, setAiAnalysing] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);
  const [hasChanges, setHasChanges] = useState(false);

  // Parse checklist
  let checklist: any[] = [];
  try { checklist = JSON.parse(form.checklist || "[]"); } catch { checklist = []; }

  const { data: defaultChecklist } = trpc.investigationCaseFiles.generateChecklist.useQuery(
    { caseType: form.caseType }, { staleTime: STALE_STANDARD, enabled: checklist.length === 0 });

  const activeChecklist = checklist.length > 0 ? checklist : (defaultChecklist || []);

  const updateChecklistMutation = trpc.investigationCaseFiles.updateChecklistItem.useMutation();

  const analyse5WsMutation = trpc.investigationCaseFiles.analyse5Ws.useMutation({
    onSuccess: (data) => { setAiResult(data); setAiAnalysing(false); },
    onError: () => setAiAnalysing(false),
  });

  const handleChecklistToggle = (itemId: string, completed: boolean) => {
    const updated = activeChecklist.map((item: any) =>
      item.id === itemId ? { ...item, completed, completedBy: completed ? "You" : null, completedAt: completed ? new Date().toISOString().split("T")[0] : null } : item
    );
    setForm((f: any) => ({ ...f, checklist: JSON.stringify(updated) }));
    updateChecklistMutation.mutate({ caseId: caseFile.id, itemId, completed });
  };

  // Helper to update form field and mark changes
  const updateField = (key: string, value: string) => {
    setForm((f: any) => ({ ...f, [key]: value }));
    setHasChanges(true);
  };

  // Auto-save on close if changes exist
  const handleClose = () => {
    if (hasChanges) {
      onSave({ ...form, checklist: JSON.stringify(activeChecklist) });
    }
    onClose();
  };

  const completedCount = activeChecklist.filter((c: any) => c.completed).length;
  const progress = activeChecklist.length > 0 ? Math.round((completedCount / activeChecklist.length) * 100) : 0;

  // Archive config factory
  const archiveFor = (sectionKey: string) => ({
    module: "investigation_case_files",
    recordId: caseFile.id,
    sectionKey,
  });

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
      <div className="bg-background border border-white/10 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-white/10 flex-shrink-0">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <Badge className={`${PRIORITY_COLORS[form.priority] || ""} border text-xs`}>{form.priority}</Badge>
              <Badge className={(STATUSES.find(s => s.value === form.status)?.color) || "bg-muted/15 text-muted-foreground text-xs"}>
                {STATUSES.find(s => s.value === form.status)?.label || form.status}
              </Badge>
              <Badge className={`${CLASS_COLORS[form.classification] || ""} text-xs`}>{form.classification}</Badge>
              <Badge className="bg-white/10 text-foreground/40 text-xs">{form.caseRef}</Badge>
              {form.isSampleCase && <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30 border text-xs flex items-center gap-1"><Star size={10} /> Sample Case</Badge>}
            </div>
            <h2 className="text-lg font-bold text-foreground truncate">{form.title}</h2>
            <p className="text-foreground/40 text-sm">{form.caseType} · Lead: {form.leadInvestigator || "Unassigned"} · {form.region || ""}</p>
          </div>
          <div className="flex gap-2 ml-3 flex-shrink-0">
            {hasChanges && (
              <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-foreground text-xs" onClick={() => { onSave({ ...form, checklist: JSON.stringify(activeChecklist) }); setHasChanges(false); }}>
                Save Changes
              </Button>
            )}
            <Button size="sm" variant="outline" className="border-white/10 text-foreground/60 text-xs" onClick={handleClose}>Close</Button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="px-5 py-2 border-b border-white/5 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex-1 bg-white/10 rounded-full h-1.5">
              <div className="bg-gradient-to-r from-blue-500 to-emerald-500 h-1.5 rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
            <span className="text-foreground/40 text-xs">{completedCount}/{activeChecklist.length} checklist · {progress}%</span>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="bg-transparent border-b border-white/10 rounded-none px-5 flex-shrink-0 gap-1">
            {[
              { value: "5ws", label: "5 W's + How" },
              { value: "checklist", label: `Checklist (${completedCount}/${activeChecklist.length})` },
              { value: "evidence", label: "Evidence" },
              { value: "findings", label: "Findings" },
              { value: "ai", label: "AI Analysis" },
            ].map(t => (
              <TabsTrigger key={t.value} value={t.value}
                className="data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-primary rounded-none text-foreground/50 text-xs px-3">
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <div className="flex-1 overflow-y-auto p-5">
            {/* ── 5 W's Tab ─────────────────────────────────────────────────── */}
            <TabsContent value="5ws" className="mt-0">
              <div className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-500/20 rounded-xl p-4 mb-5">
                <div className="flex items-start gap-3">
                  <BookOpen size={18} className="text-primary flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="text-primary font-medium text-sm mb-1">The 5 W's of Investigation</div>
                    <p className="text-foreground/50 text-xs">Every section has inline editing, AI writing assistance, archive, and undo. Click Edit to modify, use the AI button for grammar/spelling, and Archive to snapshot before major changes. Search launchers open external databases in new browser tabs.</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {FIVE_WS_CONFIG.map(w => (
                  <SectionEditor
                    key={w.key}
                    label={`${w.emoji} ${w.label}`}
                    value={(form as any)[w.key] || ""}
                    onChange={(v) => updateField(w.key, v)}
                    guidance={w.guidance}
                    context={w.context}
                    accentClass={w.accentClass}
                    rows={5}
                    placeholder={`Document the ${w.label.split(" — ")[0]} of this investigation...`}
                    archiveConfig={archiveFor(w.key)}
                    searchLaunchers={w.searchLaunchers}
                  />
                ))}
              </div>
            </TabsContent>

            {/* ── Checklist Tab ──────────────────────────────────────────────── */}
            <TabsContent value="checklist" className="mt-0">
              <div className="mb-4 text-foreground/50 text-xs">
                This checklist is automatically generated based on the case type. Tick items as you complete them to track investigation progress. Items are saved in real-time.
              </div>
              <ChecklistPanel
                caseId={caseFile.id}
                checklist={activeChecklist}
                onItemToggle={handleChecklistToggle}
              />
            </TabsContent>

            {/* ── Evidence Tab ──────────────────────────────────────────────── */}
            <TabsContent value="evidence" className="mt-0">
              <div className="mb-4 bg-gradient-to-r from-purple-500/10 to-blue-500/10 border border-purple-500/20 rounded-xl p-4">
                <p className="text-foreground/50 text-xs">Document all evidence collected. Each item has add/edit/delete controls, AI writing for descriptions, and archive functionality. Use the format: Reference, Type, Description, Source, Date Obtained.</p>
              </div>
              <EvidenceRegisterEditor
                value={form.evidenceRegister || ""}
                onChange={(v) => updateField("evidenceRegister", v)}
                archiveConfig={archiveFor("evidenceRegister")}
              />
            </TabsContent>

            {/* ── Findings Tab ──────────────────────────────────────────────── */}
            <TabsContent value="findings" className="mt-0">
              <div className="space-y-4">
                <SectionEditor
                  label="Key Findings"
                  value={form.keyFindings || ""}
                  onChange={(v) => updateField("keyFindings", v)}
                  context="Investigation key findings — factual, evidence-based conclusions"
                  guidance="Document the key findings of the investigation. Be factual and evidence-based. Reference specific evidence items where possible."
                  rows={6}
                  archiveConfig={archiveFor("keyFindings")}
                  listMode
                />

                <SectionEditor
                  label="Executive Summary"
                  value={form.executiveSummary || ""}
                  onChange={(v) => updateField("executiveSummary", v)}
                  context="Investigation executive summary for senior stakeholders"
                  guidance="Write a concise executive summary suitable for senior stakeholders. Include scope, key findings, risk assessment, and recommended actions."
                  rows={6}
                  archiveConfig={archiveFor("executiveSummary")}
                />

                <SectionEditor
                  label="Recommendations"
                  value={form.recommendations || ""}
                  onChange={(v) => updateField("recommendations", v)}
                  context="Investigation recommendations — actions, referrals, remediation"
                  guidance="List recommended actions, referrals to law enforcement, disciplinary actions, or remediation steps."
                  rows={5}
                  archiveConfig={archiveFor("recommendations")}
                  listMode
                />

                {/* Status & Priority selectors */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                    <label className="text-foreground/50 text-xs mb-1 block">Priority</label>
                    <Select value={form.priority} onValueChange={v => updateField("priority", v)}>
                      <SelectTrigger className="bg-white/5 border-white/10 text-foreground text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-card border-white/10">
                        {["Low", "Medium", "High", "Critical"].map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* ── AI Analysis Tab ────────────────────────────────────────────── */}
            <TabsContent value="ai" className="mt-0">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-foreground font-medium flex items-center gap-2"><Brain size={16} className="text-primary" /> AI 5 W's Analysis</h3>
                  <p className="text-foreground/40 text-xs mt-0.5">AI will analyse the 5 W's and identify gaps, leads, and recommended next steps</p>
                </div>
                <Button onClick={() => {
                  setAiAnalysing(true);
                  setAiResult(null);
                  analyse5WsMutation.mutate({
                    caseType: form.caseType,
                    who_involved: form.who_involved,
                    what_happened: form.what_happened,
                    when_occurred: form.when_occurred,
                    where_occurred: form.where_occurred,
                    why_context: form.why_context,
                    how_method: form.how_method,
                  });
                }} disabled={aiAnalysing} className="bg-blue-600 hover:bg-blue-700 text-foreground gap-2">
                  {aiAnalysing ? <><RefreshCw size={14} className="animate-spin" /> Analysing...</> : <><Brain size={14} /> Run Analysis</>}
                </Button>
              </div>

              {!aiResult && !aiAnalysing && (
                <div className="text-center py-12 text-foreground/20">
                  <Brain size={40} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm">Complete the 5 W's and click "Run Analysis" to get AI-powered investigative insights</p>
                </div>
              )}

              {aiAnalysing && (
                <div className="text-center py-12">
                  <RefreshCw size={32} className="animate-spin text-primary mx-auto mb-3" />
                  <p className="text-foreground/50 text-sm">AI is analysing the 5 W's...</p>
                </div>
              )}

              {aiResult && (
                <div className="space-y-4">
                  <div className={`p-4 rounded-xl border ${PRIORITY_COLORS[aiResult.riskLevel] || "bg-white/5 border-white/10"}`}>
                    <div className="text-xs font-medium opacity-70 mb-1">AI Risk Assessment</div>
                    <div className="text-xl font-bold mb-1">{aiResult.riskLevel} Risk</div>
                    <p className="text-sm opacity-80">{aiResult.riskRationale}</p>
                  </div>

                  {aiResult.gaps?.length > 0 && (
                    <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4">
                      <div className="text-amber-400 text-xs font-medium uppercase mb-2 flex items-center gap-1"><AlertTriangle size={12} /> Gaps in the 5 W's ({aiResult.gaps.length})</div>
                      <div className="space-y-1">
                        {aiResult.gaps.map((g: string, i: number) => (
                          <div key={i} className="flex items-start gap-2 text-sm text-foreground/70">
                            <span className="text-amber-400 flex-shrink-0">!</span>{g}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {aiResult.leads?.length > 0 && (
                    <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4">
                      <div className="text-primary text-xs font-medium uppercase mb-2 flex items-center gap-1"><Target size={12} /> Key Investigative Leads ({aiResult.leads.length})</div>
                      <div className="space-y-1">
                        {aiResult.leads.map((l: string, i: number) => (
                          <div key={i} className="flex items-start gap-2 text-sm text-foreground/70">
                            <span className="text-primary flex-shrink-0">{i + 1}.</span>{l}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {aiResult.nextSteps?.length > 0 && (
                    <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4">
                      <div className="text-emerald-400 text-xs font-medium uppercase mb-2 flex items-center gap-1"><Lightbulb size={12} /> Recommended Next Steps</div>
                      <div className="space-y-1">
                        {aiResult.nextSteps.map((s: string, i: number) => (
                          <div key={i} className="flex items-start gap-2 text-sm text-foreground/70">
                            <span className="text-emerald-400 flex-shrink-0">{i + 1}.</span>{s}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {aiResult.executiveSummary && (
                    <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                      <div className="text-foreground/50 text-xs font-medium uppercase mb-2">Draft Executive Summary</div>
                      <p className="text-foreground/70 text-sm">{aiResult.executiveSummary}</p>
                      <Button size="sm" variant="outline" className="border-white/10 text-foreground/60 mt-3 text-xs"
                        onClick={() => { updateField("executiveSummary", aiResult.executiveSummary); toast.success("Summary added to Findings tab"); }}>
                        Use as Executive Summary
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function InvestigationCaseFiles() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [caseTypeFilter, setCaseTypeFilter] = useState("");
  const [selectedCase, setSelectedCase] = useState<any>(null);
  const [showNew, setShowNew] = useState(false);
  const [newForm, setNewForm] = useState({
    title: "", caseType: "Financial Crime", priority: "Medium",
    status: "intake", classification: "RESTRICTED",
    leadInvestigator: "", region: "", incidentDate: "",
    targetCompletionDate: "",
  });

  const { data: cases = [], refetch , isLoading: _mainLoading, error: _mainError } = trpc.investigationCaseFiles.list.useQuery({
    search, status: (statusFilter && statusFilter !== "all") ? statusFilter : undefined, caseType: (caseTypeFilter && caseTypeFilter !== "all") ? caseTypeFilter : undefined
  });
  const { data: stats } = trpc.investigationCaseFiles.getStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: caseDetail, refetch: refetchDetail } = trpc.investigationCaseFiles.get.useQuery(
    { id: selectedCase?.id ?? 0 }, { staleTime: STALE_STANDARD, enabled: !!selectedCase?.id });

  const saveMutation = trpc.investigationCaseFiles.save.useMutation({
    onSuccess: () => { toast.success("Case file saved"); refetch(); setShowNew(false); if (selectedCase) refetchDetail(); },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.investigationCaseFiles.delete.useMutation({
    onSuccess: () => { toast.success("Case file deleted"); refetch(); setSelectedCase(null); },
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
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/30 to-cyan-500/30 border border-blue-500/30 flex items-center justify-center">
            <FileText size={20} className="text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Investigation Case Files</h1>
            <p className="text-foreground/40 text-sm">5 W's framework · AI writing · Archive · Evidence register · Search launchers</p>
          </div>
        </div>
        <Button onClick={() => setShowNew(true)} className="bg-blue-600 hover:bg-blue-700 text-foreground gap-2">
          <Plus size={16} /> New Case File
        </Button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[
            { label: "Total Cases", value: stats.total, color: "text-primary" },
            { label: "Active", value: stats.active, color: "text-amber-400" },
            { label: "Critical Priority", value: stats.critical, color: "text-red-400" },
            { label: "Case Types", value: (stats.byType as any[])?.length || 0, color: "text-purple-400" },
          ].map(s => (
            <div key={s.label} className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className={`text-xs text-foreground/50 mb-1 ${s.color}`}>{s.label}</div>
              <div className="text-2xl font-bold text-foreground">{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/40" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by title or reference..." className="pl-9 bg-white/5 border-white/10 text-foreground placeholder:text-foreground/30" />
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
        <Select value={caseTypeFilter} onValueChange={setCaseTypeFilter}>
          <SelectTrigger className="w-44 bg-white/5 border-white/10 text-foreground">
            <SelectValue placeholder="All types" />
          </SelectTrigger>
          <SelectContent className="bg-card border-white/10">
            <SelectItem value="all">All types</SelectItem>
            {CASE_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Case List */}
      <div className="space-y-2">
        {(cases as any[]).length === 0 ? (
          <div className="text-center py-16 text-foreground/30">
            <FileText size={40} className="mx-auto mb-3 opacity-30" />
            <p>No case files yet. Create your first investigation case file.</p>
          </div>
        ) : (
          (cases as any[]).map(c => (
            <div key={c.id} role="button" tabIndex={0} onClick={() => setSelectedCase(c)}
              className="flex items-center gap-4 p-4 rounded-xl border bg-white/3 border-white/8 hover:bg-white/6 hover:border-white/15 cursor-pointer transition-all">
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-foreground/60 flex-shrink-0">
                {c.isSampleCase ? <Star size={16} className="text-yellow-400" /> : <FileText size={16} />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-foreground truncate">{c.title}</span>
                  {c.isSampleCase && <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30 border text-xs">Sample</Badge>}
                </div>
                <div className="text-foreground/40 text-xs mt-0.5">{c.caseRef} · {c.caseType} · {c.leadInvestigator || "Unassigned"}</div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Badge className={`${PRIORITY_COLORS[c.priority] || ""} border text-xs`}>{c.priority}</Badge>
                <Badge className={`${(STATUSES.find(s => s.value === c.status)?.color) || "bg-muted/15 text-muted-foreground"} text-xs`}>
                  {STATUSES.find(s => s.value === c.status)?.label || c.status}
                </Badge>
                <Badge className={`${CLASS_COLORS[c.classification] || ""} text-xs`}>{c.classification}</Badge>
                <GuardrailConfirmDialog
                  actionLabel="Delete case file"
                  actionDescription="delete case file"
                  onConfirm={() => deleteMutation.mutate({ id: c.id })}
                >
                  <button onClick={(e) => e.stopPropagation()}
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-red-400/40 hover:bg-red-500/15 hover:text-red-400 transition-all">
                    <Trash2 size={13} />
                  </button>
                </GuardrailConfirmDialog>
                <ChevronRight size={14} className="text-foreground/30" />
              </div>
            </div>
          ))
        )}
      </div>

      {/* Case Detail Modal */}
      {selectedCase && caseDetail && (
        <CaseDetail
          caseFile={caseDetail}
          onClose={() => setSelectedCase(null)}
          onSave={(data) => saveMutation.mutate({ id: selectedCase.id, ...data })}
        />
      )}

      {/* New Case Dialog */}
      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent className="bg-background border-white/10 text-foreground max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center gap-2"><FileText size={18} className="text-primary" /> New Investigation Case File</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-foreground/50 text-xs mb-1 block">Case Title *</label>
              <Input value={newForm.title} onChange={e => setNewForm(f => ({ ...f, title: e.target.value }))} className="bg-white/5 border-white/10 text-foreground" placeholder="Brief description of the investigation" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Case Type *</label>
                <Select value={newForm.caseType} onValueChange={v => setNewForm(f => ({ ...f, caseType: v }))}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-foreground"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-white/10">
                    {CASE_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Priority</label>
                <Select value={newForm.priority} onValueChange={v => setNewForm(f => ({ ...f, priority: v }))}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-foreground"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-white/10">
                    {["Low", "Medium", "High", "Critical"].map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Classification</label>
                <Select value={newForm.classification} onValueChange={v => setNewForm(f => ({ ...f, classification: v }))}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-foreground"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-card border-white/10">
                    {["UNCLASSIFIED", "RESTRICTED", "CONFIDENTIAL", "SECRET"].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Lead Investigator</label>
                <Input value={newForm.leadInvestigator} onChange={e => setNewForm(f => ({ ...f, leadInvestigator: e.target.value }))} className="bg-white/5 border-white/10 text-foreground" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Region / Jurisdiction</label>
                <Input value={newForm.region} onChange={e => setNewForm(f => ({ ...f, region: e.target.value }))} className="bg-white/5 border-white/10 text-foreground" placeholder="e.g. UK, EMEA" />
              </div>
              <div>
                <label className="text-foreground/50 text-xs mb-1 block">Target Completion</label>
                <Input type="date" value={newForm.targetCompletionDate} onChange={e => setNewForm(f => ({ ...f, targetCompletionDate: e.target.value }))} className="bg-white/5 border-white/10 text-foreground" />
              </div>
            </div>
            <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 flex items-start gap-2">
              <Info size={14} className="text-primary flex-shrink-0 mt-0.5" />
              <p className="text-foreground/60 text-xs">A stage-gated investigation checklist will be automatically generated based on the case type. You can complete the 5 W's and evidence register after creating the case.</p>
            </div>
            <div className="flex gap-3">
              <Button onClick={() => saveMutation.mutate({ ...newForm as any })} disabled={!newForm.title || saveMutation.isPending}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-foreground">
                {saveMutation.isPending ? "Creating..." : "Create Case File"}
              </Button>
              <Button variant="outline" onClick={() => setShowNew(false)} className="border-white/10 text-foreground/60">Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
