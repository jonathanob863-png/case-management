/**
 * Investigation Case Files — 5 W's Framework
 * Stage-gated checklist, AI analysis, sample case, and full investigation lifecycle
 */
import { useState, useMemo } from "react";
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
  FileText, Plus, Search, ChevronRight, Brain, RefreshCw,
  CheckCircle, Circle, AlertTriangle, Info, Lock, Shield,
  User, Globe, Calendar, Clipboard, BookOpen, Star,
  ChevronDown, ChevronUp, ExternalLink, Trash2, Eye,
  BarChart2, Target, Lightbulb, AlertOctagon
} from "lucide-react";

// ─── Constants ────────────────────────────────────────────────────────────────
const CASE_TYPES = [
  "Financial Crime", "Fraud", "Corruption", "Cyber Crime",
  "HR / Misconduct", "Physical Security", "Reputational Risk",
  "Sanctions / Compliance", "Insider Threat", "Supply Chain",
  "Counter-Terrorism", "Other"
];

const STATUSES = [
  { value: "intake", label: "Intake", color: "bg-slate-500/15 text-slate-400" },
  { value: "scoping", label: "Scoping", color: "bg-blue-500/15 text-blue-400" },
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
  UNCLASSIFIED: "bg-slate-500/15 text-slate-400",
  RESTRICTED: "bg-amber-500/15 text-amber-400",
  CONFIDENTIAL: "bg-orange-500/15 text-orange-400",
  SECRET: "bg-red-500/15 text-red-400",
};

const STAGE_ORDER = ["Intake", "Scoping", "Active Investigation", "Analysis", "Report Drafting", "Review", "Closure"];

// ─── Checklist Component ──────────────────────────────────────────────────────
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
      {/* Progress Header */}
      <div className="flex items-center gap-3 mb-4 p-3 bg-white/5 border border-white/10 rounded-xl">
        <div className="flex-1">
          <div className="flex items-center justify-between mb-1">
            <span className="text-white/60 text-xs">Investigation Progress</span>
            <span className="text-white font-medium text-sm">{completedCount}/{checklist.length} complete</span>
          </div>
          <div className="bg-white/10 rounded-full h-2">
            <div className="bg-gradient-to-r from-blue-500 to-emerald-500 h-2 rounded-full transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
        <div className="text-2xl font-bold text-white">{progress}%</div>
      </div>

      {/* Stage Sections */}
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
                <span className="text-white/70 text-sm font-medium">{stage}</span>
                <Badge className={`text-xs ${stageCompleted === items.length ? "bg-emerald-500/20 text-emerald-400" : "bg-white/10 text-white/40"}`}>
                  {stageCompleted}/{items.length}
                </Badge>
              </div>
              {isExpanded ? <ChevronUp size={14} className="text-white/30" /> : <ChevronDown size={14} className="text-white/30" />}
            </button>

            {isExpanded && (
              <div className="ml-2 space-y-1">
                {items.map(item => (
                  <div key={item.id} onClick={() => onItemToggle(item.id, !item.completed)}
                    className={`flex items-start gap-3 p-2.5 rounded-lg cursor-pointer transition-all ${item.completed ? "bg-emerald-500/5 border border-emerald-500/15" : "hover:bg-white/5 border border-transparent"}`}>
                    <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 mt-0.5 transition-all ${item.completed ? "bg-emerald-500 border-emerald-500" : "border-white/30"}`}>
                      {item.completed && <CheckCircle size={12} className="text-white" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className={`text-sm ${item.completed ? "text-white/40 line-through" : "text-white/80"}`}>{item.item}</div>
                      {item.completed && item.completedBy && (
                        <div className="text-white/30 text-xs mt-0.5">Completed by {item.completedBy} · {item.completedAt}</div>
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
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ ...caseFile });
  const [aiAnalysing, setAiAnalysing] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);

  // Parse checklist
  let checklist: any[] = [];
  try { checklist = JSON.parse(form.checklist || "[]"); } catch { checklist = []; }

  const { data: defaultChecklist } = trpc.investigationCaseFiles.generateChecklist.useQuery(
    { caseType: form.caseType },
    { enabled: checklist.length === 0 }
  );

  // If no checklist yet, use default
  const activeChecklist = checklist.length > 0 ? checklist : (defaultChecklist || []);

  const updateChecklistMutation = trpc.investigationCaseFiles.updateChecklistItem.useMutation({
    onSuccess: () => {},
  });

  const analyse5WsMutation = trpc.investigationCaseFiles.analyse5Ws.useMutation({
    onSuccess: (data) => { setAiResult(data); setAiAnalysing(false); },
    onError: () => setAiAnalysing(false),
  });

  const handleChecklistToggle = (itemId: string, completed: boolean) => {
    // Optimistic update
    const updated = activeChecklist.map((item: any) =>
      item.id === itemId ? { ...item, completed, completedBy: completed ? "You" : null, completedAt: completed ? new Date().toISOString().split("T")[0] : null } : item
    );
    setForm((f: any) => ({ ...f, checklist: JSON.stringify(updated) }));
    updateChecklistMutation.mutate({ caseId: caseFile.id, itemId, completed });
  };

  const completedCount = activeChecklist.filter((c: any) => c.completed).length;
  const progress = activeChecklist.length > 0 ? Math.round((completedCount / activeChecklist.length) * 100) : 0;

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
      <div className="bg-[#0f1629] border border-white/10 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-white/10 flex-shrink-0">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <Badge className={`${PRIORITY_COLORS[form.priority] || ""} border text-xs`}>{form.priority}</Badge>
              <Badge className={(STATUSES.find(s => s.value === form.status)?.color) || "bg-slate-500/15 text-slate-400 text-xs"}>
                {STATUSES.find(s => s.value === form.status)?.label || form.status}
              </Badge>
              <Badge className={`${CLASS_COLORS[form.classification] || ""} text-xs`}>{form.classification}</Badge>
              <Badge className="bg-white/10 text-white/40 text-xs">{form.caseRef}</Badge>
              {form.isSampleCase && <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30 border text-xs flex items-center gap-1"><Star size={10} /> Sample Case</Badge>}
            </div>
            <h2 className="text-lg font-bold text-white truncate">{form.title}</h2>
            <p className="text-white/40 text-sm">{form.caseType} · Lead: {form.leadInvestigator || "Unassigned"} · {form.region || ""}</p>
          </div>
          <div className="flex gap-2 ml-3 flex-shrink-0">
            <Button size="sm" variant="outline" className="border-white/10 text-white/60 hover:text-white text-xs" onClick={() => setEditing(!editing)}>
              {editing ? "Cancel" : "Edit"}
            </Button>
            {editing && (
              <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white text-xs" onClick={() => { onSave({ ...form, checklist: JSON.stringify(activeChecklist) }); setEditing(false); }}>
                Save
              </Button>
            )}
            <Button size="sm" variant="outline" className="border-white/10 text-white/60 text-xs" onClick={onClose}>✕</Button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="px-5 py-2 border-b border-white/5 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex-1 bg-white/10 rounded-full h-1.5">
              <div className="bg-gradient-to-r from-blue-500 to-emerald-500 h-1.5 rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
            <span className="text-white/40 text-xs">{completedCount}/{activeChecklist.length} checklist · {progress}%</span>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="bg-transparent border-b border-white/10 rounded-none px-5 flex-shrink-0 gap-1">
            {[
              { value: "5ws", label: "5 W's" },
              { value: "checklist", label: `Checklist (${completedCount}/${activeChecklist.length})` },
              { value: "evidence", label: "Evidence" },
              { value: "findings", label: "Findings" },
              { value: "ai", label: "AI Analysis" },
            ].map(t => (
              <TabsTrigger key={t.value} value={t.value}
                className="data-[state=active]:border-b-2 data-[state=active]:border-blue-500 data-[state=active]:text-blue-400 rounded-none text-white/50 text-xs px-3">
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <div className="flex-1 overflow-y-auto p-5">
            {/* ── 5 W's Tab ─────────────────────────────────────────────────── */}
            <TabsContent value="5ws" className="mt-0">
              <div className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-500/20 rounded-xl p-4 mb-5">
                <div className="flex items-start gap-3">
                  <BookOpen size={18} className="text-blue-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="text-blue-300 font-medium text-sm mb-1">The 5 W's of Investigation</div>
                    <p className="text-white/50 text-xs">Every professional investigation must answer the 5 W's. These form the foundation of your investigation and guide all subsequent actions. Complete all sections before moving to formal investigation stage.</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {[
                  {
                    key: "who_involved", label: "WHO", emoji: "👤", color: "from-blue-500/20 to-blue-600/10 border-blue-500/30",
                    titleColor: "text-blue-400",
                    guidance: "Who are the subjects, victims, witnesses, and persons of interest? Include full names, roles, relationships, and any known associates. Consider both direct and indirect parties.",
                    prompts: ["Primary subject(s) of investigation", "Victims or complainants", "Witnesses and third parties", "Known associates or co-conspirators", "Organisations involved"],
                  },
                  {
                    key: "what_happened", label: "WHAT", emoji: "📋", color: "from-purple-500/20 to-purple-600/10 border-purple-500/30",
                    titleColor: "text-purple-400",
                    guidance: "What is the nature of the alleged incident or behaviour? Describe in factual, objective terms. What evidence exists? What are the alleged offences or policy violations?",
                    prompts: ["Nature of the alleged incident", "Specific acts or behaviours", "Applicable laws or policies breached", "Estimated financial impact (if any)", "Evidence available"],
                  },
                  {
                    key: "when_occurred", label: "WHEN", emoji: "🕐", color: "from-amber-500/20 to-amber-600/10 border-amber-500/30",
                    titleColor: "text-amber-400",
                    guidance: "When did the incident(s) occur? Include specific dates, times, duration, and frequency. When was it first reported? Are there relevant limitation periods?",
                    prompts: ["Date(s) and time(s) of incident", "Duration or period of activity", "Date first reported or discovered", "Relevant limitation periods", "Timeline of key events"],
                  },
                  {
                    key: "where_occurred", label: "WHERE", emoji: "📍", color: "from-emerald-500/20 to-emerald-600/10 border-emerald-500/30",
                    titleColor: "text-emerald-400",
                    guidance: "Where did the incident occur? Include physical locations, digital environments, jurisdictions, and any cross-border elements. Where is evidence held?",
                    prompts: ["Physical location(s)", "Digital platforms or systems", "Jurisdiction(s) involved", "Where evidence is held", "Cross-border elements"],
                  },
                  {
                    key: "why_context", label: "WHY", emoji: "🔍", color: "from-red-500/20 to-red-600/10 border-red-500/30",
                    titleColor: "text-red-400",
                    guidance: "What is the suspected motivation, motive, or context? Why did this happen? What are the risk factors? Understanding the 'why' helps assess intent and guides the investigation direction.",
                    prompts: ["Suspected motivation or motive", "Financial gain, personal grievance, ideology?", "Risk factors and vulnerabilities exploited", "Context and background", "Opportunity and means"],
                  },
                  {
                    key: "how_method", label: "HOW", emoji: "⚙️", color: "from-cyan-500/20 to-cyan-600/10 border-cyan-500/30",
                    titleColor: "text-cyan-400",
                    guidance: "How was the incident carried out? What methods, tools, or techniques were used? How did the subject gain access or opportunity? Understanding the 'how' reveals the modus operandi.",
                    prompts: ["Method or modus operandi", "Tools, systems, or techniques used", "How access or opportunity was obtained", "How funds were moved (if financial)", "How the activity was concealed"],
                  },
                ].map(w => (
                  <div key={w.key} className={`bg-gradient-to-r ${w.color} border rounded-xl p-4`}>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-2xl">{w.emoji}</span>
                      <span className={`font-bold text-lg ${w.titleColor}`}>{w.label}</span>
                    </div>
                    <p className="text-white/50 text-xs mb-3">{w.guidance}</p>
                    <div className="grid grid-cols-2 gap-1 mb-3">
                      {w.prompts.map((p, i) => (
                        <div key={i} className="flex items-center gap-1 text-xs text-white/40">
                          <ChevronRight size={10} className={w.titleColor} />{p}
                        </div>
                      ))}
                    </div>
                    {editing ? (
                      <Textarea value={(form as any)[w.key] || ""} onChange={e => setForm((f: any) => ({ ...f, [w.key]: e.target.value }))}
                        className="bg-black/30 border-white/10 text-white text-sm resize-none" rows={4}
                        placeholder={`Document the ${w.label} of this investigation...`} />
                    ) : (
                      <div className="bg-black/20 border border-white/10 rounded-lg p-3 text-white/70 text-sm whitespace-pre-wrap min-h-[80px]">
                        {(form as any)[w.key] || <span className="text-white/20 italic">Not yet documented — click Edit to add</span>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </TabsContent>

            {/* ── Checklist Tab ──────────────────────────────────────────────── */}
            <TabsContent value="checklist" className="mt-0">
              <div className="mb-4 text-white/50 text-xs">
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
              <div className="mb-3 bg-white/5 border border-white/10 rounded-xl p-4">
                <div className="text-white/50 text-xs font-medium uppercase mb-2">Evidence Register</div>
                <p className="text-white/40 text-xs mb-3">Document all evidence collected. Use the format: [Ref] | [Type] | [Description] | [Source] | [Date Obtained]</p>
                {editing ? (
                  <Textarea value={form.evidenceRegister || ""} onChange={e => setForm((f: any) => ({ ...f, evidenceRegister: e.target.value }))}
                    className="bg-black/30 border-white/10 text-white text-sm resize-none font-mono" rows={10}
                    placeholder={`E001 | Document | Board resolution dated 01/01/2025 | Company Secretary | 15/01/2025\nE002 | Financial Record | Bank statement Jan-Mar 2025 | Subject | 20/01/2025\nE003 | Digital | Email thread re: payments | IT Department | 22/01/2025\nE004 | Witness Statement | Statement from J. Smith | Interview | 25/01/2025`} />
                ) : (
                  <div className="bg-black/20 border border-white/10 rounded-lg p-4 text-white/70 text-sm whitespace-pre-wrap font-mono min-h-[200px]">
                    {form.evidenceRegister || <span className="text-white/20 italic font-sans">No evidence documented yet</span>}
                  </div>
                )}
              </div>
            </TabsContent>

            {/* ── Findings Tab ──────────────────────────────────────────────── */}
            <TabsContent value="findings" className="mt-0">
              <div className="space-y-4">
                {[
                  { key: "keyFindings", label: "Key Findings", placeholder: "Document the key findings of the investigation..." },
                  { key: "executiveSummary", label: "Executive Summary", placeholder: "Write a concise executive summary suitable for senior stakeholders..." },
                  { key: "recommendations", label: "Recommendations", placeholder: "List recommended actions, referrals, or remediation steps..." },
                ].map(f => (
                  <div key={f.key} className="bg-white/5 border border-white/10 rounded-xl p-4">
                    <div className="text-white/50 text-xs font-medium uppercase mb-2">{f.label}</div>
                    {editing ? (
                      <Textarea value={(form as any)[f.key] || ""} onChange={e => setForm((ff: any) => ({ ...ff, [f.key]: e.target.value }))}
                        className="bg-black/30 border-white/10 text-white text-sm resize-none" rows={5} placeholder={f.placeholder} />
                    ) : (
                      <div className="text-white/70 text-sm whitespace-pre-wrap min-h-[60px]">
                        {(form as any)[f.key] || <span className="text-white/20 italic">Not yet documented</span>}
                      </div>
                    )}
                  </div>
                ))}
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
                      <label className="text-white/50 text-xs mb-1 block">Priority</label>
                      <Select value={form.priority} onValueChange={v => setForm((f: any) => ({ ...f, priority: v }))}>
                        <SelectTrigger className="bg-white/5 border-white/10 text-white text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-[#1a2035] border-white/10">
                          {["Low", "Medium", "High", "Critical"].map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
              </div>
            </TabsContent>

            {/* ── AI Analysis Tab ────────────────────────────────────────────── */}
            <TabsContent value="ai" className="mt-0">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-white font-medium flex items-center gap-2"><Brain size={16} className="text-blue-400" /> AI 5 W's Analysis</h3>
                  <p className="text-white/40 text-xs mt-0.5">AI will analyse the 5 W's and identify gaps, leads, and recommended next steps</p>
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
                }} disabled={aiAnalysing} className="bg-blue-600 hover:bg-blue-700 text-white gap-2">
                  {aiAnalysing ? <><RefreshCw size={14} className="animate-spin" /> Analysing...</> : <><Brain size={14} /> Run Analysis</>}
                </Button>
              </div>

              {!aiResult && !aiAnalysing && (
                <div className="text-center py-12 text-white/20">
                  <Brain size={40} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm">Complete the 5 W's and click "Run Analysis" to get AI-powered investigative insights</p>
                </div>
              )}

              {aiAnalysing && (
                <div className="text-center py-12">
                  <RefreshCw size={32} className="animate-spin text-blue-400 mx-auto mb-3" />
                  <p className="text-white/50 text-sm">AI is analysing the 5 W's...</p>
                </div>
              )}

              {aiResult && (
                <div className="space-y-4">
                  {/* Risk Level */}
                  <div className={`p-4 rounded-xl border ${PRIORITY_COLORS[aiResult.riskLevel] || "bg-white/5 border-white/10"}`}>
                    <div className="text-xs font-medium opacity-70 mb-1">AI Risk Assessment</div>
                    <div className="text-xl font-bold mb-1">{aiResult.riskLevel} Risk</div>
                    <p className="text-sm opacity-80">{aiResult.riskRationale}</p>
                  </div>

                  {/* Gaps */}
                  {aiResult.gaps?.length > 0 && (
                    <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4">
                      <div className="text-amber-400 text-xs font-medium uppercase mb-2 flex items-center gap-1"><AlertTriangle size={12} /> Gaps in the 5 W's ({aiResult.gaps.length})</div>
                      <div className="space-y-1">
                        {aiResult.gaps.map((g: string, i: number) => (
                          <div key={i} className="flex items-start gap-2 text-sm text-white/70">
                            <span className="text-amber-400 flex-shrink-0">!</span>{g}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Leads */}
                  {aiResult.leads?.length > 0 && (
                    <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4">
                      <div className="text-blue-400 text-xs font-medium uppercase mb-2 flex items-center gap-1"><Target size={12} /> Key Investigative Leads ({aiResult.leads.length})</div>
                      <div className="space-y-1">
                        {aiResult.leads.map((l: string, i: number) => (
                          <div key={i} className="flex items-start gap-2 text-sm text-white/70">
                            <span className="text-blue-400 flex-shrink-0">{i + 1}.</span>{l}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Next Steps */}
                  {aiResult.nextSteps?.length > 0 && (
                    <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4">
                      <div className="text-emerald-400 text-xs font-medium uppercase mb-2 flex items-center gap-1"><Lightbulb size={12} /> Recommended Next Steps</div>
                      <div className="space-y-1">
                        {aiResult.nextSteps.map((s: string, i: number) => (
                          <div key={i} className="flex items-start gap-2 text-sm text-white/70">
                            <span className="text-emerald-400 flex-shrink-0">{i + 1}.</span>{s}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Executive Summary */}
                  {aiResult.executiveSummary && (
                    <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                      <div className="text-white/50 text-xs font-medium uppercase mb-2">Draft Executive Summary</div>
                      <p className="text-white/70 text-sm">{aiResult.executiveSummary}</p>
                      <Button size="sm" variant="outline" className="border-white/10 text-white/60 mt-3 text-xs"
                        onClick={() => { setForm((f: any) => ({ ...f, executiveSummary: aiResult.executiveSummary })); setEditing(true); toast.success("Summary added to Findings tab"); }}>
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

  const { data: cases = [], refetch } = trpc.investigationCaseFiles.list.useQuery({
    search, status: statusFilter || undefined, caseType: caseTypeFilter || undefined
  });
  const { data: stats } = trpc.investigationCaseFiles.getStats.useQuery();
  const { data: caseDetail, refetch: refetchDetail } = trpc.investigationCaseFiles.get.useQuery(
    { id: selectedCase?.id ?? 0 },
    { enabled: !!selectedCase?.id }
  );

  const saveMutation = trpc.investigationCaseFiles.save.useMutation({
    onSuccess: () => { toast.success("Case file saved"); refetch(); setShowNew(false); if (selectedCase) refetchDetail(); },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.investigationCaseFiles.delete.useMutation({
    onSuccess: () => { toast.success("Case file deleted"); refetch(); setSelectedCase(null); },
  });

  return (
    <div className="min-h-screen bg-[#0a0f1e] text-white p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/30 to-cyan-500/30 border border-blue-500/30 flex items-center justify-center">
            <FileText size={20} className="text-blue-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Investigation Case Files</h1>
            <p className="text-white/40 text-sm">5 W's framework · Stage-gated checklist · AI analysis · Evidence register</p>
          </div>
        </div>
        <Button onClick={() => setShowNew(true)} className="bg-blue-600 hover:bg-blue-700 text-white gap-2">
          <Plus size={16} /> New Case File
        </Button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[
            { label: "Total Cases", value: stats.total, color: "text-blue-400" },
            { label: "Active", value: stats.active, color: "text-amber-400" },
            { label: "Critical Priority", value: stats.critical, color: "text-red-400" },
            { label: "Case Types", value: (stats.byType as any[])?.length || 0, color: "text-purple-400" },
          ].map(s => (
            <div key={s.label} className="bg-white/5 border border-white/10 rounded-xl p-3">
              <div className={`text-xs text-white/50 mb-1 ${s.color}`}>{s.label}</div>
              <div className="text-2xl font-bold text-white">{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by title or reference..." className="pl-9 bg-white/5 border-white/10 text-white placeholder:text-white/30" />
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
        <Select value={caseTypeFilter} onValueChange={setCaseTypeFilter}>
          <SelectTrigger className="w-44 bg-white/5 border-white/10 text-white">
            <SelectValue placeholder="All types" />
          </SelectTrigger>
          <SelectContent className="bg-[#1a2035] border-white/10">
            <SelectItem value="">All types</SelectItem>
            {CASE_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Case List */}
      <div className="space-y-2">
        {(cases as any[]).length === 0 ? (
          <div className="text-center py-16 text-white/30">
            <FileText size={40} className="mx-auto mb-3 opacity-30" />
            <p>No case files yet. Create your first investigation case file.</p>
          </div>
        ) : (
          (cases as any[]).map(c => (
            <div key={c.id} onClick={() => setSelectedCase(c)}
              className="flex items-center gap-4 p-4 rounded-xl border bg-white/3 border-white/8 hover:bg-white/6 hover:border-white/15 cursor-pointer transition-all">
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-white/60 flex-shrink-0">
                {c.isSampleCase ? <Star size={16} className="text-yellow-400" /> : <FileText size={16} />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-white truncate">{c.title}</span>
                  {c.isSampleCase && <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30 border text-xs">Sample</Badge>}
                </div>
                <div className="text-white/40 text-xs mt-0.5">{c.caseRef} · {c.caseType} · {c.leadInvestigator || "Unassigned"}</div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Badge className={`${PRIORITY_COLORS[c.priority] || ""} border text-xs`}>{c.priority}</Badge>
                <Badge className={`${(STATUSES.find(s => s.value === c.status)?.color) || "bg-slate-500/15 text-slate-400"} text-xs`}>
                  {STATUSES.find(s => s.value === c.status)?.label || c.status}
                </Badge>
                <Badge className={`${CLASS_COLORS[c.classification] || ""} text-xs`}>{c.classification}</Badge>
                <ChevronRight size={14} className="text-white/30" />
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
        <DialogContent className="bg-[#0f1629] border-white/10 text-white max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2"><FileText size={18} className="text-blue-400" /> New Investigation Case File</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-white/50 text-xs mb-1 block">Case Title *</label>
              <Input value={newForm.title} onChange={e => setNewForm(f => ({ ...f, title: e.target.value }))} className="bg-white/5 border-white/10 text-white" placeholder="Brief description of the investigation" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-white/50 text-xs mb-1 block">Case Type *</label>
                <Select value={newForm.caseType} onValueChange={v => setNewForm(f => ({ ...f, caseType: v }))}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-[#1a2035] border-white/10">
                    {CASE_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-white/50 text-xs mb-1 block">Priority</label>
                <Select value={newForm.priority} onValueChange={v => setNewForm(f => ({ ...f, priority: v }))}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-[#1a2035] border-white/10">
                    {["Low", "Medium", "High", "Critical"].map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-white/50 text-xs mb-1 block">Classification</label>
                <Select value={newForm.classification} onValueChange={v => setNewForm(f => ({ ...f, classification: v }))}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-[#1a2035] border-white/10">
                    {["UNCLASSIFIED", "RESTRICTED", "CONFIDENTIAL", "SECRET"].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-white/50 text-xs mb-1 block">Lead Investigator</label>
                <Input value={newForm.leadInvestigator} onChange={e => setNewForm(f => ({ ...f, leadInvestigator: e.target.value }))} className="bg-white/5 border-white/10 text-white" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-white/50 text-xs mb-1 block">Region / Jurisdiction</label>
                <Input value={newForm.region} onChange={e => setNewForm(f => ({ ...f, region: e.target.value }))} className="bg-white/5 border-white/10 text-white" placeholder="e.g. UK, EMEA" />
              </div>
              <div>
                <label className="text-white/50 text-xs mb-1 block">Target Completion</label>
                <Input type="date" value={newForm.targetCompletionDate} onChange={e => setNewForm(f => ({ ...f, targetCompletionDate: e.target.value }))} className="bg-white/5 border-white/10 text-white" />
              </div>
            </div>
            <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 flex items-start gap-2">
              <Info size={14} className="text-blue-400 flex-shrink-0 mt-0.5" />
              <p className="text-white/60 text-xs">A stage-gated investigation checklist will be automatically generated based on the case type. You can complete the 5 W's and evidence register after creating the case.</p>
            </div>
            <div className="flex gap-3">
              <Button onClick={() => saveMutation.mutate({ ...newForm as any })} disabled={!newForm.title || saveMutation.isPending}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white">
                {saveMutation.isPending ? "Creating..." : "Create Case File"}
              </Button>
              <Button variant="outline" onClick={() => setShowNew(false)} className="border-white/10 text-white/60">Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
