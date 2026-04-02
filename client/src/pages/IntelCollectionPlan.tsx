import { useState } from "react";
import { trpc } from "@/lib/trpc";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ChevronRight, ChevronDown, Plus, Sparkles, Target, Search,
  FileText, Globe, Zap, CheckCircle, Clock, AlertTriangle,
  ArrowRight, Loader2, X, Check, Edit2
} from "lucide-react";

type Classification = "UNCLASSIFIED" | "RESTRICTED" | "CONFIDENTIAL" | "SECRET";

const CLASSIFICATION_COLORS: Record<Classification, string> = {
  UNCLASSIFIED: "bg-green-900/40 text-green-300 border-green-700",
  RESTRICTED: "bg-yellow-900/40 text-yellow-300 border-yellow-700",
  CONFIDENTIAL: "bg-orange-900/40 text-orange-300 border-orange-700",
  SECRET: "bg-red-900/40 text-red-300 border-red-700",
};

const STATUS_COLORS: Record<string, string> = {
  open: "bg-blue-900/40 text-blue-300",
  active: "bg-green-900/40 text-green-300",
  draft: "bg-gray-700 text-gray-300",
  answered: "bg-purple-900/40 text-purple-300",
  completed: "bg-green-900/40 text-green-300",
  in_collection: "bg-yellow-900/40 text-yellow-300",
  pending: "bg-gray-700 text-gray-300",
  collected: "bg-blue-900/40 text-blue-300",
  verified: "bg-green-900/40 text-green-300",
  cancelled: "bg-red-900/40 text-red-300",
  archived: "bg-gray-700 text-gray-300",
};

const ANSWER_TYPE_ICONS: Record<string, string> = {
  person: "👤",
  number: "#",
  category: "📋",
  boolean: "✓/✗",
  text: "📝",
};

export default function IntelCollectionPlan() {
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null);
  const [selectedCCIRId, setSelectedCCIRId] = useState<number | null>(null);
  const [selectedPIRId, setSelectedPIRId] = useState<number | null>(null);
  const [selectedSIRId, setSelectedSIRId] = useState<number | null>(null);
  const [showNewPlan, setShowNewPlan] = useState(false);
  const [showNewCCIR, setShowNewCCIR] = useState(false);
  const [showNewPIR, setShowNewPIR] = useState(false);
  const [showNewSIR, setShowNewSIR] = useState(false);
  const [showNewEEI, setShowNewEEI] = useState(false);
  const [answeringEEI, setAnsweringEEI] = useState<number | null>(null);
  const [eeiAnswer, setEeiAnswer] = useState("");

  // Form state
  const [newPlan, setNewPlan] = useState({ plan_ref: "", title: "", context: "", classification: "RESTRICTED" as Classification });
  const [newCCIR, setNewCCIR] = useState({ ccir_ref: "", statement: "", priority: 1 });
  const [newPIR, setNewPIR] = useState({ pir_ref: "", question: "" });
  const [newSIR, setNewSIR] = useState({ sir_ref: "", question: "", collection_asset: "" });
  const [newEEI, setNewEEI] = useState({ eei_ref: "", data_point: "", answer_type: "text" as any });

  // Queries
  const plansQ = trpc.icp.listPlans.useQuery();
  const planQ = trpc.icp.getPlan.useQuery({ planId: selectedPlanId! }, { enabled: !!selectedPlanId });
  const ccirQ = trpc.icp.getCCIR.useQuery({ ccirId: selectedCCIRId! }, { enabled: !!selectedCCIRId });
  const pirQ = trpc.icp.getPIR.useQuery({ pirId: selectedPIRId! }, { enabled: !!selectedPIRId });
  const sirQ = trpc.icp.getSIR.useQuery({ sirId: selectedSIRId! }, { enabled: !!selectedSIRId });

  const utils = trpc.useUtils();

  // Mutations
  const createPlan = trpc.icp.createPlan.useMutation({ onSuccess: () => { utils.icp.listPlans.invalidate(); setShowNewPlan(false); setNewPlan({ plan_ref: "", title: "", context: "", classification: "RESTRICTED" }); } });
  const createCCIR = trpc.icp.createCCIR.useMutation({ onSuccess: () => { utils.icp.getPlan.invalidate(); setShowNewCCIR(false); setNewCCIR({ ccir_ref: "", statement: "", priority: 1 }); } });
  const createPIR = trpc.icp.createPIR.useMutation({ onSuccess: () => { utils.icp.getCCIR.invalidate(); setShowNewPIR(false); setNewPIR({ pir_ref: "", question: "" }); } });
  const createSIR = trpc.icp.createSIR.useMutation({ onSuccess: () => { utils.icp.getPIR.invalidate(); setShowNewSIR(false); setNewSIR({ sir_ref: "", question: "", collection_asset: "" }); } });
  const createEEI = trpc.icp.createEEI.useMutation({ onSuccess: () => { utils.icp.getSIR.invalidate(); setShowNewEEI(false); setNewEEI({ eei_ref: "", data_point: "", answer_type: "text" }); } });
  const generatePIRs = trpc.icp.generatePIRs.useMutation({ onSuccess: () => { utils.icp.getCCIR.invalidate(); } });
  const generateSIRs = trpc.icp.generateSIRs.useMutation({ onSuccess: () => { utils.icp.getPIR.invalidate(); } });
  const generateEEIs = trpc.icp.generateEEIs.useMutation({ onSuccess: () => { utils.icp.getSIR.invalidate(); } });
  const answerEEI = trpc.icp.answerEEI.useMutation({ onSuccess: () => { utils.icp.getSIR.invalidate(); setAnsweringEEI(null); setEeiAnswer(""); } });

  const plans = (plansQ.data as any[]) || [];
  const selectedPlan = planQ.data;
  const selectedCCIR = ccirQ.data;
  const selectedPIR = pirQ.data;
  const selectedSIR = sirQ.data;

  return (
    <DashboardLayout>
      <div className="flex h-full min-h-screen bg-[#0a0f1a]">
        {/* ── Left: Plans List ── */}
        <div className="w-72 border-r border-white/10 flex flex-col bg-[#0d1321]">
          <div className="p-4 border-b border-white/10">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-white font-bold text-sm tracking-wide uppercase">ICP Plans</h2>
              <Button size="sm" variant="ghost" className="text-blue-400 hover:text-blue-300 h-7 px-2" onClick={() => setShowNewPlan(true)}>
                <Plus size={14} />
              </Button>
            </div>
            <p className="text-gray-500 text-xs">Intelligence Collection Plans</p>
          </div>

          {/* New Plan Form */}
          {showNewPlan && (
            <div className="p-3 border-b border-white/10 bg-blue-950/20">
              <input className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs mb-2 placeholder-gray-500" placeholder="Plan Ref (e.g. ICP-2026-01)" value={newPlan.plan_ref} onChange={e => setNewPlan(p => ({ ...p, plan_ref: e.target.value }))} />
              <input className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs mb-2 placeholder-gray-500" placeholder="Title" value={newPlan.title} onChange={e => setNewPlan(p => ({ ...p, title: e.target.value }))} />
              <textarea className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs mb-2 placeholder-gray-500 resize-none" rows={2} placeholder="Operational context..." value={newPlan.context} onChange={e => setNewPlan(p => ({ ...p, context: e.target.value }))} />
              <select className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs mb-2" value={newPlan.classification} onChange={e => setNewPlan(p => ({ ...p, classification: e.target.value as Classification }))}>
                <option value="UNCLASSIFIED">UNCLASSIFIED</option>
                <option value="RESTRICTED">RESTRICTED</option>
                <option value="CONFIDENTIAL">CONFIDENTIAL</option>
                <option value="SECRET">SECRET</option>
              </select>
              <div className="flex gap-2">
                <Button size="sm" className="flex-1 h-7 text-xs bg-blue-600 hover:bg-blue-700" onClick={() => createPlan.mutate(newPlan)} disabled={!newPlan.plan_ref || !newPlan.title || createPlan.isPending}>
                  {createPlan.isPending ? <Loader2 size={12} className="animate-spin" /> : "Create"}
                </Button>
                <Button size="sm" variant="ghost" className="h-7 text-xs text-gray-400" onClick={() => setShowNewPlan(false)}><X size={12} /></Button>
              </div>
            </div>
          )}

          {/* Plans list */}
          <div className="flex-1 overflow-y-auto">
            {plansQ.isLoading ? (
              <div className="p-4 text-center text-gray-500 text-xs">Loading...</div>
            ) : plans.length === 0 ? (
              <div className="p-4 text-center text-gray-500 text-xs">No plans yet. Create your first ICP.</div>
            ) : (
              plans.map((plan: any) => (
                <button key={plan.id} onClick={() => { setSelectedPlanId(plan.id); setSelectedCCIRId(null); setSelectedPIRId(null); setSelectedSIRId(null); }}
                  className={`w-full text-left p-3 border-b border-white/5 hover:bg-white/5 transition-colors ${selectedPlanId === plan.id ? "bg-blue-950/30 border-l-2 border-l-blue-500" : ""}`}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-white text-xs font-mono">{plan.plan_ref}</span>
                    <span className={`text-xs px-1.5 py-0.5 rounded border ${CLASSIFICATION_COLORS[plan.classification as Classification]}`}>{plan.classification.slice(0, 3)}</span>
                  </div>
                  <p className="text-gray-300 text-xs font-medium truncate">{plan.title}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_COLORS[plan.status]}`}>{plan.status}</span>
                    <span className="text-gray-500 text-xs">{plan.ccir_count} CCIR · {plan.pir_count} PIR</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* ── Main Content ── */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {!selectedPlanId ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <div className="w-16 h-16 rounded-full bg-blue-900/30 flex items-center justify-center mx-auto mb-4">
                  <Target size={28} className="text-blue-400" />
                </div>
                <h3 className="text-white font-semibold text-lg mb-2">Intelligence Collection Planning</h3>
                <p className="text-gray-400 text-sm max-w-md mb-6">Structure your intelligence requirements from Commander's Critical Information Requirements (CCIR) down to Essential Elements of Information (EEI) with AI-assisted breakdown.</p>
                <div className="flex items-center justify-center gap-3 text-xs text-gray-500">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" />CCIR</span>
                  <ArrowRight size={12} />
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500 inline-block" />PIR</span>
                  <ArrowRight size={12} />
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-500 inline-block" />SIR</span>
                  <ArrowRight size={12} />
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500 inline-block" />EEI</span>
                </div>
                <Button className="mt-6 bg-blue-600 hover:bg-blue-700" onClick={() => setShowNewPlan(true)}>
                  <Plus size={16} className="mr-2" /> Create First Plan
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 overflow-hidden">
              {/* ── CCIR Column ── */}
              <div className="w-80 border-r border-white/10 flex flex-col bg-[#0d1321]">
                <div className="p-4 border-b border-white/10">
                  {planQ.isLoading ? (
                    <div className="text-gray-500 text-xs">Loading...</div>
                  ) : selectedPlan ? (
                    <>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-white font-mono text-xs">{selectedPlan.plan.plan_ref}</span>
                        <span className={`text-xs px-1.5 py-0.5 rounded border ${CLASSIFICATION_COLORS[selectedPlan.plan.classification as Classification]}`}>{selectedPlan.plan.classification}</span>
                      </div>
                      <h3 className="text-white font-semibold text-sm">{selectedPlan.plan.title}</h3>
                      {selectedPlan.plan.context && <p className="text-gray-400 text-xs mt-1 line-clamp-2">{selectedPlan.plan.context}</p>}
                    </>
                  ) : null}
                  <div className="flex items-center justify-between mt-3">
                    <span className="text-red-400 text-xs font-bold uppercase tracking-wide">CCIRs</span>
                    <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300 h-6 px-2 text-xs" onClick={() => setShowNewCCIR(true)}>
                      <Plus size={12} className="mr-1" /> Add
                    </Button>
                  </div>
                </div>

                {showNewCCIR && (
                  <div className="p-3 border-b border-white/10 bg-red-950/10">
                    <input className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs mb-2 placeholder-gray-500" placeholder="Ref (e.g. CCIR-1)" value={newCCIR.ccir_ref} onChange={e => setNewCCIR(p => ({ ...p, ccir_ref: e.target.value }))} />
                    <textarea className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs mb-2 placeholder-gray-500 resize-none" rows={3} placeholder="Commander's Critical Information Requirement..." value={newCCIR.statement} onChange={e => setNewCCIR(p => ({ ...p, statement: e.target.value }))} />
                    <div className="flex gap-2">
                      <Button size="sm" className="flex-1 h-7 text-xs bg-red-700 hover:bg-red-600" onClick={() => createCCIR.mutate({ plan_id: selectedPlanId!, ...newCCIR })} disabled={!newCCIR.ccir_ref || !newCCIR.statement || createCCIR.isPending}>
                        {createCCIR.isPending ? <Loader2 size={12} className="animate-spin" /> : "Add CCIR"}
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs text-gray-400" onClick={() => setShowNewCCIR(false)}><X size={12} /></Button>
                    </div>
                  </div>
                )}

                <div className="flex-1 overflow-y-auto">
                  {(selectedPlan?.ccirs as any[] || []).map((ccir: any) => (
                    <button key={ccir.id} onClick={() => { setSelectedCCIRId(ccir.id); setSelectedPIRId(null); setSelectedSIRId(null); }}
                      className={`w-full text-left p-3 border-b border-white/5 hover:bg-white/5 transition-colors ${selectedCCIRId === ccir.id ? "bg-red-950/20 border-l-2 border-l-red-500" : ""}`}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-red-400 text-xs font-mono font-bold">{ccir.ccir_ref}</span>
                        <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_COLORS[ccir.status]}`}>{ccir.status}</span>
                      </div>
                      <p className="text-gray-200 text-xs leading-relaxed line-clamp-3">{ccir.statement}</p>
                      <div className="flex items-center gap-2 mt-2 text-gray-500 text-xs">
                        <span>{ccir.pir_count} PIR</span>
                        <span>·</span>
                        <span>{ccir.sir_count} SIR</span>
                        <span>·</span>
                        <span>{ccir.eei_count} EEI</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* ── PIR Column ── */}
              {selectedCCIRId && (
                <div className="w-80 border-r border-white/10 flex flex-col bg-[#0d1321]">
                  <div className="p-4 border-b border-white/10">
                    {selectedCCIR && (
                      <div className="mb-3">
                        <span className="text-red-400 text-xs font-mono">{selectedCCIR.ccir.ccir_ref}</span>
                        <p className="text-gray-300 text-xs mt-0.5 line-clamp-2">{selectedCCIR.ccir.statement}</p>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-orange-400 text-xs font-bold uppercase tracking-wide">PIRs</span>
                      <div className="flex gap-1">
                        <Button size="sm" variant="ghost" className="text-orange-400 hover:text-orange-300 h-6 px-2 text-xs" onClick={() => setShowNewPIR(true)}>
                          <Plus size={12} className="mr-1" /> Add
                        </Button>
                        <Button size="sm" variant="ghost" className="text-purple-400 hover:text-purple-300 h-6 px-2 text-xs"
                          disabled={generatePIRs.isPending || !selectedCCIR}
                          onClick={() => generatePIRs.mutate({ ccir_id: selectedCCIRId, ccir_statement: selectedCCIR!.ccir.statement, context: selectedPlan?.plan.context || "" })}>
                          {generatePIRs.isPending ? <Loader2 size={12} className="animate-spin" /> : <><Sparkles size={12} className="mr-1" /> AI</>}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {showNewPIR && (
                    <div className="p-3 border-b border-white/10 bg-orange-950/10">
                      <input className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs mb-2 placeholder-gray-500" placeholder="Ref (e.g. PIR-1)" value={newPIR.pir_ref} onChange={e => setNewPIR(p => ({ ...p, pir_ref: e.target.value }))} />
                      <textarea className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs mb-2 placeholder-gray-500 resize-none" rows={3} placeholder="Priority Intelligence Requirement question..." value={newPIR.question} onChange={e => setNewPIR(p => ({ ...p, question: e.target.value }))} />
                      <div className="flex gap-2">
                        <Button size="sm" className="flex-1 h-7 text-xs bg-orange-700 hover:bg-orange-600" onClick={() => createPIR.mutate({ ccir_id: selectedCCIRId!, ...newPIR })} disabled={!newPIR.pir_ref || !newPIR.question || createPIR.isPending}>
                          {createPIR.isPending ? <Loader2 size={12} className="animate-spin" /> : "Add PIR"}
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 text-xs text-gray-400" onClick={() => setShowNewPIR(false)}><X size={12} /></Button>
                      </div>
                    </div>
                  )}

                  <div className="flex-1 overflow-y-auto">
                    {ccirQ.isLoading ? (
                      <div className="p-4 text-center text-gray-500 text-xs">Loading PIRs...</div>
                    ) : (selectedCCIR?.pirs as any[] || []).length === 0 ? (
                      <div className="p-4 text-center text-gray-500 text-xs">
                        <p className="mb-2">No PIRs yet.</p>
                        <p className="text-purple-400">Click <Sparkles size={10} className="inline" /> AI to generate PIRs automatically.</p>
                      </div>
                    ) : (
                      (selectedCCIR?.pirs as any[] || []).map((pir: any) => (
                        <button key={pir.id} onClick={() => { setSelectedPIRId(pir.id); setSelectedSIRId(null); }}
                          className={`w-full text-left p-3 border-b border-white/5 hover:bg-white/5 transition-colors ${selectedPIRId === pir.id ? "bg-orange-950/20 border-l-2 border-l-orange-500" : ""}`}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-orange-400 text-xs font-mono font-bold">{pir.pir_ref}</span>
                            <div className="flex items-center gap-1">
                              {pir.ai_generated ? <Sparkles size={10} className="text-purple-400" /> : null}
                              <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_COLORS[pir.status]}`}>{pir.status}</span>
                            </div>
                          </div>
                          <p className="text-gray-200 text-xs leading-relaxed line-clamp-3">{pir.question}</p>
                          <div className="flex items-center gap-2 mt-2 text-gray-500 text-xs">
                            <span>{pir.sir_count} SIR · {pir.eei_count} EEI</span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* ── SIR Column ── */}
              {selectedPIRId && (
                <div className="w-80 border-r border-white/10 flex flex-col bg-[#0d1321]">
                  <div className="p-4 border-b border-white/10">
                    {selectedPIR && (
                      <div className="mb-3">
                        <span className="text-orange-400 text-xs font-mono">{selectedPIR.pir.pir_ref}</span>
                        <p className="text-gray-300 text-xs mt-0.5 line-clamp-2">{selectedPIR.pir.question}</p>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-yellow-400 text-xs font-bold uppercase tracking-wide">SIRs</span>
                      <div className="flex gap-1">
                        <Button size="sm" variant="ghost" className="text-yellow-400 hover:text-yellow-300 h-6 px-2 text-xs" onClick={() => setShowNewSIR(true)}>
                          <Plus size={12} className="mr-1" /> Add
                        </Button>
                        <Button size="sm" variant="ghost" className="text-purple-400 hover:text-purple-300 h-6 px-2 text-xs"
                          disabled={generateSIRs.isPending || !selectedPIR || !selectedCCIR}
                          onClick={() => generateSIRs.mutate({ pir_id: selectedPIRId, ccir_statement: selectedCCIR!.ccir.statement, pir_question: selectedPIR!.pir.question, context: selectedPlan?.plan.context || "" })}>
                          {generateSIRs.isPending ? <Loader2 size={12} className="animate-spin" /> : <><Sparkles size={12} className="mr-1" /> AI</>}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {showNewSIR && (
                    <div className="p-3 border-b border-white/10 bg-yellow-950/10">
                      <input className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs mb-2 placeholder-gray-500" placeholder="Ref (e.g. SIR-1)" value={newSIR.sir_ref} onChange={e => setNewSIR(p => ({ ...p, sir_ref: e.target.value }))} />
                      <textarea className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs mb-2 placeholder-gray-500 resize-none" rows={3} placeholder="Specific Information Requirement question..." value={newSIR.question} onChange={e => setNewSIR(p => ({ ...p, question: e.target.value }))} />
                      <input className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs mb-2 placeholder-gray-500" placeholder="Collection asset (e.g. OSINT, HUMINT, RAZOR)" value={newSIR.collection_asset} onChange={e => setNewSIR(p => ({ ...p, collection_asset: e.target.value }))} />
                      <div className="flex gap-2">
                        <Button size="sm" className="flex-1 h-7 text-xs bg-yellow-700 hover:bg-yellow-600" onClick={() => createSIR.mutate({ pir_id: selectedPIRId!, ...newSIR })} disabled={!newSIR.sir_ref || !newSIR.question || createSIR.isPending}>
                          {createSIR.isPending ? <Loader2 size={12} className="animate-spin" /> : "Add SIR"}
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 text-xs text-gray-400" onClick={() => setShowNewSIR(false)}><X size={12} /></Button>
                      </div>
                    </div>
                  )}

                  <div className="flex-1 overflow-y-auto">
                    {pirQ.isLoading ? (
                      <div className="p-4 text-center text-gray-500 text-xs">Loading SIRs...</div>
                    ) : (selectedPIR?.sirs as any[] || []).length === 0 ? (
                      <div className="p-4 text-center text-gray-500 text-xs">
                        <p className="mb-2">No SIRs yet.</p>
                        <p className="text-purple-400">Click <Sparkles size={10} className="inline" /> AI to generate SIRs automatically.</p>
                      </div>
                    ) : (
                      (selectedPIR?.sirs as any[] || []).map((sir: any) => (
                        <button key={sir.id} onClick={() => setSelectedSIRId(sir.id)}
                          className={`w-full text-left p-3 border-b border-white/5 hover:bg-white/5 transition-colors ${selectedSIRId === sir.id ? "bg-yellow-950/20 border-l-2 border-l-yellow-500" : ""}`}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-yellow-400 text-xs font-mono font-bold">{sir.sir_ref}</span>
                            <div className="flex items-center gap-1">
                              {sir.ai_generated ? <Sparkles size={10} className="text-purple-400" /> : null}
                              <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_COLORS[sir.status]}`}>{sir.status}</span>
                            </div>
                          </div>
                          <p className="text-gray-200 text-xs leading-relaxed line-clamp-3">{sir.question}</p>
                          {sir.collection_asset && (
                            <div className="flex items-center gap-1 mt-2">
                              <Zap size={10} className="text-blue-400" />
                              <span className="text-blue-400 text-xs">{sir.collection_asset}</span>
                            </div>
                          )}
                          <div className="text-gray-500 text-xs mt-1">{sir.eei_count} EEI</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* ── EEI Column ── */}
              {selectedSIRId && (
                <div className="flex-1 flex flex-col bg-[#0d1321]">
                  <div className="p-4 border-b border-white/10">
                    {selectedSIR && (
                      <div className="mb-3">
                        <span className="text-yellow-400 text-xs font-mono">{selectedSIR.sir.sir_ref}</span>
                        <p className="text-gray-300 text-xs mt-0.5 line-clamp-2">{selectedSIR.sir.question}</p>
                        {selectedSIR.sir.collection_asset && (
                          <div className="flex items-center gap-1 mt-1">
                            <Zap size={10} className="text-blue-400" />
                            <span className="text-blue-400 text-xs">{selectedSIR.sir.collection_asset}</span>
                          </div>
                        )}
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-green-400 text-xs font-bold uppercase tracking-wide">EEIs</span>
                      <div className="flex gap-1">
                        <Button size="sm" variant="ghost" className="text-green-400 hover:text-green-300 h-6 px-2 text-xs" onClick={() => setShowNewEEI(true)}>
                          <Plus size={12} className="mr-1" /> Add
                        </Button>
                        <Button size="sm" variant="ghost" className="text-purple-400 hover:text-purple-300 h-6 px-2 text-xs"
                          disabled={generateEEIs.isPending || !selectedSIR || !selectedPIR || !selectedCCIR}
                          onClick={() => generateEEIs.mutate({ sir_id: selectedSIRId, ccir_statement: selectedCCIR!.ccir.statement, pir_question: selectedPIR!.pir.question, sir_question: selectedSIR!.sir.question, context: selectedPlan?.plan.context || "" })}>
                          {generateEEIs.isPending ? <Loader2 size={12} className="animate-spin" /> : <><Sparkles size={12} className="mr-1" /> AI</>}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {showNewEEI && (
                    <div className="p-3 border-b border-white/10 bg-green-950/10">
                      <input className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs mb-2 placeholder-gray-500" placeholder="Ref (e.g. EEI-1)" value={newEEI.eei_ref} onChange={e => setNewEEI(p => ({ ...p, eei_ref: e.target.value }))} />
                      <textarea className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs mb-2 placeholder-gray-500 resize-none" rows={2} placeholder="Essential Element of Information data point..." value={newEEI.data_point} onChange={e => setNewEEI(p => ({ ...p, data_point: e.target.value }))} />
                      <select className="w-full bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs mb-2" value={newEEI.answer_type} onChange={e => setNewEEI(p => ({ ...p, answer_type: e.target.value }))}>
                        <option value="text">Text</option>
                        <option value="person">Person</option>
                        <option value="number">Number</option>
                        <option value="category">Category</option>
                        <option value="boolean">Boolean (Yes/No)</option>
                      </select>
                      <div className="flex gap-2">
                        <Button size="sm" className="flex-1 h-7 text-xs bg-green-700 hover:bg-green-600" onClick={() => createEEI.mutate({ sir_id: selectedSIRId!, ...newEEI })} disabled={!newEEI.eei_ref || !newEEI.data_point || createEEI.isPending}>
                          {createEEI.isPending ? <Loader2 size={12} className="animate-spin" /> : "Add EEI"}
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 text-xs text-gray-400" onClick={() => setShowNewEEI(false)}><X size={12} /></Button>
                      </div>
                    </div>
                  )}

                  <div className="flex-1 overflow-y-auto p-4">
                    {sirQ.isLoading ? (
                      <div className="text-center text-gray-500 text-xs py-8">Loading EEIs...</div>
                    ) : (selectedSIR?.eeis as any[] || []).length === 0 ? (
                      <div className="text-center text-gray-500 text-xs py-8">
                        <CheckCircle size={24} className="mx-auto mb-2 text-gray-600" />
                        <p className="mb-2">No EEIs yet.</p>
                        <p className="text-purple-400">Click <Sparkles size={10} className="inline" /> AI to generate EEIs automatically.</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {(selectedSIR?.eeis as any[] || []).map((eei: any) => (
                          <div key={eei.id} className={`rounded-lg border p-3 ${eei.status === 'verified' ? 'border-green-700/50 bg-green-950/10' : eei.status === 'collected' ? 'border-blue-700/50 bg-blue-950/10' : 'border-white/10 bg-white/3'}`}>
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="text-green-400 text-xs font-mono font-bold">{eei.eei_ref}</span>
                                  <span className="text-gray-500 text-xs">{ANSWER_TYPE_ICONS[eei.answer_type]} {eei.answer_type}</span>
                                  {eei.ai_generated ? <Sparkles size={10} className="text-purple-400" /> : null}
                                  <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_COLORS[eei.status]}`}>{eei.status}</span>
                                </div>
                                <p className="text-gray-200 text-xs leading-relaxed">{eei.data_point}</p>
                                {eei.answer && (
                                  <div className="mt-2 p-2 rounded bg-green-950/20 border border-green-800/30">
                                    <p className="text-green-300 text-xs font-medium">Answer: {eei.answer}</p>
                                    {eei.answered_by && <p className="text-gray-500 text-xs mt-0.5">by {eei.answered_by}</p>}
                                  </div>
                                )}
                              </div>
                              {!eei.answer && (
                                <Button size="sm" variant="ghost" className="text-green-400 hover:text-green-300 h-6 px-2 text-xs shrink-0" onClick={() => { setAnsweringEEI(eei.id); setEeiAnswer(""); }}>
                                  <Edit2 size={10} className="mr-1" /> Answer
                                </Button>
                              )}
                            </div>

                            {answeringEEI === eei.id && (
                              <div className="mt-2 flex gap-2">
                                <input className="flex-1 bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs placeholder-gray-500" placeholder="Enter answer..." value={eeiAnswer} onChange={e => setEeiAnswer(e.target.value)} autoFocus />
                                <Button size="sm" className="h-7 px-2 bg-green-700 hover:bg-green-600" onClick={() => answerEEI.mutate({ eei_id: eei.id, answer: eeiAnswer })} disabled={!eeiAnswer || answerEEI.isPending}>
                                  {answerEEI.isPending ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                                </Button>
                                <Button size="sm" variant="ghost" className="h-7 px-2 text-gray-400" onClick={() => setAnsweringEEI(null)}><X size={12} /></Button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── Empty state when no SIR selected ── */}
              {selectedPIRId && !selectedSIRId && (
                <div className="flex-1 flex items-center justify-center text-center">
                  <div>
                    <Search size={24} className="mx-auto mb-2 text-gray-600" />
                    <p className="text-gray-500 text-sm">Select a SIR to view its EEIs</p>
                  </div>
                </div>
              )}

              {selectedCCIRId && !selectedPIRId && (
                <div className="flex-1 flex items-center justify-center text-center">
                  <div>
                    <FileText size={24} className="mx-auto mb-2 text-gray-600" />
                    <p className="text-gray-500 text-sm">Select a PIR to view its SIRs and EEIs</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
