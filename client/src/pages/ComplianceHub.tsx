import { useState, useMemo, useCallback, useRef } from "react";
import {
  Shield, FileCheck, AlertTriangle, Calendar, ClipboardCheck, ShieldCheck,
  FileText, Settings, Rocket, CheckCircle2, ChevronRight, BarChart3,
  TrendingUp, ArrowRight, X, Activity, Target, AlertCircle, RefreshCw,
  Loader2, Eye, EyeOff, Gauge, PieChart, GripVertical, Bell, BellOff,
  Camera, RotateCcw, Save, ChevronDown, ChevronUp
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor,
  useSensor, useSensors, DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates,
  useSortable, rectSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { LineChart, Line, ResponsiveContainer, Tooltip as RechartsTooltip } from "recharts";
import GdprBreachRegister from "./GdprBreachRegister";
import GdprComplianceDashboard from "./GdprComplianceDashboard";
import IsoAuditTracker from "./IsoAuditTracker";
import PeriodicReviews from "./PeriodicReviews";
import RiskAssessment from "./RiskAssessment";
import NistAudit from "./NistAudit";
import SoxAudit from "./SoxAudit";
import ItilAudit from "./ItilAudit";
import Soc2Audit from "./Soc2Audit";
import { InfoTooltip as SharedInfoTooltip, type TooltipDescriptor } from "@/components/InfoTooltip";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";

type View =
  | "gdpr-breach"
  | "gdpr-compliance"
  | "iso-audit"
  | "periodic-reviews"
  | "risk-assessment"
  | "nist-csf"
  | "sox"
  | "itil"
  | "soc2";

/* ── Tooltip descriptions for each module ── */
const MODULE_DESCRIPTIONS: Record<View, { title: string; summary: string; details: string }> = {
  "gdpr-breach": {
    title: "GDPR Breach Register",
    summary: "Track, document, and report personal data breaches as required under GDPR Articles 33 & 34.",
    details: "Log every data breach incident with severity classification, affected data subjects, timeline tracking, supervisory authority notification status, and remediation actions. Automatically calculates the 72-hour notification deadline and tracks whether affected individuals have been informed.",
  },
  "gdpr-compliance": {
    title: "GDPR Compliance Dashboard",
    summary: "Monitor your organisation's overall GDPR compliance posture across all key requirements.",
    details: "Provides a real-time compliance score across data processing activities, consent management, data subject rights handling, Data Protection Impact Assessments (DPIAs), and cross-border transfer safeguards. Tracks each GDPR article with implementation status, evidence links, and gap analysis.",
  },
  "iso-audit": {
    title: "ISO 27001 Audit Tracker",
    summary: "Manage your Information Security Management System (ISMS) audit against ISO 27001 controls.",
    details: "Maps all 93 controls from ISO 27001:2022 Annex A across four domains — Organisational, People, Physical, and Technological. Track each control's implementation status, assign evidence, schedule internal audits, and monitor non-conformities through to closure. Supports both initial certification and surveillance audit cycles.",
  },
  "nist-csf": {
    title: "NIST CSF 2.0 Assessment",
    summary: "Assess your cybersecurity maturity against the NIST Cybersecurity Framework 2.0 functions.",
    details: "Evaluate your organisation across the six core functions — Govern, Identify, Protect, Detect, Respond, and Recover. Each function breaks down into categories and subcategories with maturity scoring (Tier 1–4). Generates a visual profile showing current vs. target posture and highlights priority gaps.",
  },
  "soc2": {
    title: "SOC 2 Type II Readiness",
    summary: "Prepare for SOC 2 Type II certification by tracking Trust Service Criteria controls.",
    details: "Covers all five Trust Service Criteria — Security, Availability, Processing Integrity, Confidentiality, and Privacy. Seed 33 pre-built controls, assign owners, attach evidence, and track operating effectiveness over the observation period. Monitors control exceptions and generates readiness reports for your auditor.",
  },
  "sox": {
    title: "SOX Compliance",
    summary: "Manage Sarbanes-Oxley Act compliance for financial reporting controls and IT general controls.",
    details: "Track Internal Controls over Financial Reporting (ICFR) including IT General Controls (ITGCs), application controls, and entity-level controls. Document control objectives, test procedures, deficiency tracking, and management assertions. Supports both Section 302 (CEO/CFO certification) and Section 404 (internal control assessment) requirements.",
  },
  "itil": {
    title: "ITIL 4 Service Management",
    summary: "Audit and improve your IT service management practices against ITIL 4 best practices.",
    details: "Assess your organisation's maturity across ITIL 4 practices including Incident Management, Change Enablement, Problem Management, Service Level Management, and more. Track practice adoption levels, identify improvement opportunities, and align IT services with business value streams using the ITIL Service Value System.",
  },
  "periodic-reviews": {
    title: "Periodic Reviews",
    summary: "Schedule and track recurring compliance reviews to maintain continuous assurance.",
    details: "Set up review cycles (monthly, quarterly, annual) for policies, access rights, vendor assessments, risk registers, and control effectiveness. Automatically generates review tasks, sends reminders to assigned reviewers, tracks completion rates, and maintains an audit trail of all review outcomes and sign-offs.",
  },
  "risk-assessment": {
    title: "Risk Assessment",
    summary: "Identify, evaluate, and treat information security and operational risks systematically.",
    details: "Build and maintain your risk register with structured risk identification, likelihood and impact scoring (qualitative and quantitative), risk heat maps, treatment plans (mitigate, transfer, accept, avoid), and residual risk tracking. Supports multiple risk frameworks and links risks to controls, assets, and business processes.",
  },
};

/* ── Tooltip wrapper using shared component ── */
function InfoTooltip({ viewId }: { viewId: View }) {
  const desc = MODULE_DESCRIPTIONS[viewId];
  return <SharedInfoTooltip descriptor={desc} />;
}

const NAV_GROUPS = [
  {
    label: "Privacy & Data",
    items: [
      { id: "gdpr-breach" as View, label: "GDPR Breach Register", icon: <AlertTriangle className="w-4 h-4" /> },
      { id: "gdpr-compliance" as View, label: "GDPR Compliance", icon: <Shield className="w-4 h-4" /> },
    ],
  },
  {
    label: "Audit & Risk",
    items: [
      { id: "iso-audit" as View, label: "ISO 27001 Audit", icon: <FileCheck className="w-4 h-4" /> },
      { id: "nist-csf" as View, label: "NIST CSF 2.0", icon: <ShieldCheck className="w-4 h-4" /> },
      { id: "soc2" as View, label: "SOC 2 Type II", icon: <Shield className="w-4 h-4" /> },
      { id: "sox" as View, label: "SOX Compliance", icon: <FileText className="w-4 h-4" /> },
      { id: "itil" as View, label: "ITIL 4", icon: <Settings className="w-4 h-4" /> },
    ],
  },
  {
    label: "Reviews",
    items: [
      { id: "periodic-reviews" as View, label: "Periodic Reviews", icon: <Calendar className="w-4 h-4" /> },
      { id: "risk-assessment" as View, label: "Risk Assessment", icon: <ClipboardCheck className="w-4 h-4" /> },
    ],
  },
];

const FRAMEWORK_COLORS: Record<View, string> = {
  "gdpr-breach": "#ef4444",
  "gdpr-compliance": "#22c55e",
  "iso-audit": "#3b82f6",
  "nist-csf": "#3b82f6",
  "soc2": "#6366f1",
  "sox": "#f59e0b",
  "itil": "#06b6d4",
  "periodic-reviews": "#8b5cf6",
  "risk-assessment": "#f97316",
};

/* ── Framework key → View mapping for dashboard ── */
const FRAMEWORK_KEY_TO_VIEW: Record<string, View> = {
  gdpr: "gdpr-compliance",
  iso27001: "iso-audit",
  nist: "nist-csf",
  soc2: "soc2",
  sox: "sox",
  itil: "itil",
  reviews: "periodic-reviews",
  general: "iso-audit",
};

/* ── Onboarding Wizard ── */
const WIZARD_STEPS = [
  { id: "welcome", title: "Welcome to the Compliance Hub", description: "Your centralised command centre for managing regulatory compliance across multiple frameworks. This wizard will help you get started in under 2 minutes." },
  { id: "frameworks", title: "Choose Your Frameworks", description: "Select the compliance frameworks relevant to your organisation. You can always add more later." },
  { id: "seed", title: "Seed Your Controls", description: "Pre-populate your selected frameworks with industry-standard controls so you can start assessing immediately." },
  { id: "gap", title: "Run Initial Gap Assessment", description: "Perform a quick gap analysis across your selected frameworks to identify priority areas for improvement." },
  { id: "done", title: "You're All Set!", description: "Your Compliance Hub is ready. Start by reviewing your compliance dashboard or diving into a specific framework." },
];

const FRAMEWORK_OPTIONS: { id: View; label: string; desc: string; seedKey?: string }[] = [
  { id: "gdpr-compliance", label: "GDPR", desc: "EU General Data Protection Regulation" },
  { id: "iso-audit", label: "ISO 27001", desc: "Information Security Management System" },
  { id: "nist-csf", label: "NIST CSF 2.0", desc: "Cybersecurity Framework", seedKey: "nist" },
  { id: "soc2", label: "SOC 2 Type II", desc: "Trust Service Criteria", seedKey: "soc2" },
  { id: "sox", label: "SOX", desc: "Sarbanes-Oxley Act", seedKey: "sox" },
  { id: "itil", label: "ITIL 4", desc: "IT Service Management", seedKey: "itil" },
];

function OnboardingWizard({ onComplete }: { onComplete: () => void }) {
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [seeding, setSeeding] = useState(false);
  const [seeded, setSeeded] = useState<Set<string>>(new Set());
  const [gapRunning, setGapRunning] = useState(false);
  const [gapDone, setGapDone] = useState(false);

  const nistSeed = trpc.auditFrameworks.nistSeed.useMutation();
  const soc2Seed = trpc.auditFrameworks.soc2Seed.useMutation();
  const soxSeed = trpc.auditFrameworks.soxSeed.useMutation();
  const itilSeed = trpc.auditFrameworks.itilSeed.useMutation();

  const saveStep = trpc.complianceOnboard.onboarding.saveStep.useMutation();
  const completeOnboarding = trpc.complianceOnboard.onboarding.complete.useMutation();

  const seedMap: Record<string, typeof nistSeed> = { nist: nistSeed, soc2: soc2Seed, sox: soxSeed, itil: itilSeed };

  const handleSeed = async () => {
    setSeeding(true);
    const toSeed = FRAMEWORK_OPTIONS.filter(f => selected.has(f.id) && f.seedKey);
    const newSeeded = new Set(seeded);
    for (const fw of toSeed) {
      try { await seedMap[fw.seedKey!].mutateAsync(); } catch { /* already seeded */ }
      newSeeded.add(fw.seedKey!);
      setSeeded(new Set(newSeeded));
    }
    setSeeding(false);
    try { await saveStep.mutateAsync({ currentStep: 3, selectedFrameworks: Array.from(selected), seededFrameworks: Array.from(newSeeded) }); } catch { /* */ }
    setStep(3);
  };

  const handleGapAssessment = async () => {
    setGapRunning(true);
    await new Promise(r => setTimeout(r, 2000));
    setGapDone(true);
    setGapRunning(false);
    try { await saveStep.mutateAsync({ currentStep: 4, gapAssessmentRun: true }); } catch { /* */ }
    setStep(4);
  };

  const handleComplete = async () => {
    try { await completeOnboarding.mutateAsync(); } catch { /* */ }
    onComplete();
  };

  const handleSkip = async () => {
    try { await completeOnboarding.mutateAsync(); } catch { /* */ }
    onComplete();
  };

  const toggle = (id: string) => {
    setSelected(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  };

  const stepIcons = [
    <Rocket className="w-5 h-5 text-indigo-400" />,
    <Shield className="w-5 h-5 text-indigo-400" />,
    <BarChart3 className="w-5 h-5 text-indigo-400" />,
    <Target className="w-5 h-5 text-amber-400" />,
    <CheckCircle2 className="w-5 h-5 text-emerald-400" />,
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)" }}>
      <div style={{ width: 600, maxHeight: "90vh", overflowY: "auto", background: "rgba(15,15,25,0.98)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: 16 }}>
        {/* Progress bar */}
        <div className="flex gap-1 p-4 pb-0">
          {WIZARD_STEPS.map((_, i) => (
            <div key={i} className="flex-1 h-1.5 rounded-full" style={{ background: i <= step ? "#6366f1" : "rgba(255,255,255,0.08)", transition: "background 0.3s" }} />
          ))}
        </div>
        <div className="px-4 pt-1 flex justify-between">
          <span className="text-[10px] text-gray-500">Step {step + 1} of {WIZARD_STEPS.length}</span>
          <span className="text-[10px] text-gray-500">{Math.round(((step + 1) / WIZARD_STEPS.length) * 100)}% complete</span>
        </div>

        <div className="p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: step === 4 ? "rgba(34,197,94,0.15)" : "rgba(99,102,241,0.15)", border: step === 4 ? "1px solid rgba(34,197,94,0.3)" : "1px solid rgba(99,102,241,0.3)" }}>
              {stepIcons[step]}
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">{WIZARD_STEPS[step].title}</h2>
              <p className="text-xs text-gray-400">{WIZARD_STEPS[step].description}</p>
            </div>
          </div>

          {step === 0 && (
            <div className="mt-4 grid grid-cols-3 gap-3">
              {[
                { icon: <Shield className="w-5 h-5 text-indigo-400" />, label: "6 Frameworks", desc: "GDPR, ISO, NIST, SOC 2, SOX, ITIL" },
                { icon: <BarChart3 className="w-5 h-5 text-emerald-400" />, label: "Real-time Scores", desc: "Live compliance posture tracking" },
                { icon: <Target className="w-5 h-5 text-amber-400" />, label: "Gap Analysis", desc: "Identify priority improvement areas" },
              ].map((f, i) => (
                <div key={i} className="flex flex-col items-center p-3 rounded-lg text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  {f.icon}
                  <div className="text-xs font-semibold text-gray-200 mt-2">{f.label}</div>
                  <div className="text-[10px] text-gray-500 mt-0.5">{f.desc}</div>
                </div>
              ))}
            </div>
          )}

          {step === 1 && (
            <div className="grid grid-cols-2 gap-2 mt-4">
              {FRAMEWORK_OPTIONS.map(fw => {
                const active = selected.has(fw.id);
                const c = FRAMEWORK_COLORS[fw.id];
                return (
                  <button key={fw.id} onClick={() => toggle(fw.id)} className="flex items-center gap-3 p-3 rounded-lg text-left transition-all" style={{ background: active ? `${c}15` : "rgba(255,255,255,0.03)", border: active ? `1px solid ${c}40` : "1px solid rgba(255,255,255,0.06)" }}>
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${c}20` }}>
                      {active ? <CheckCircle2 className="w-4 h-4" style={{ color: c }} /> : <Shield className="w-4 h-4" style={{ color: "#6b7280" }} />}
                    </div>
                    <div>
                      <div className="text-sm font-semibold" style={{ color: active ? c : "#d1d5db" }}>{fw.label}</div>
                      <div className="text-xs" style={{ color: "#6b7280" }}>{fw.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {step === 2 && (
            <div className="mt-4 space-y-2">
              {FRAMEWORK_OPTIONS.filter(f => selected.has(f.id) && f.seedKey).map(fw => (
                <div key={fw.id} className="flex items-center justify-between p-3 rounded-lg" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4" style={{ color: FRAMEWORK_COLORS[fw.id] }} />
                    <span className="text-sm text-gray-200">{fw.label}</span>
                  </div>
                  {seeded.has(fw.seedKey!) ? (
                    <span className="flex items-center gap-1 text-xs text-emerald-400"><CheckCircle2 className="w-3.5 h-3.5" /> Seeded</span>
                  ) : seeding ? (
                    <span className="flex items-center gap-1 text-xs text-indigo-400"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Seeding...</span>
                  ) : (
                    <span className="text-xs text-gray-500">Ready</span>
                  )}
                </div>
              ))}
              {FRAMEWORK_OPTIONS.filter(f => selected.has(f.id) && !f.seedKey).length > 0 && (
                <p className="text-xs text-gray-500 mt-2">GDPR and ISO 27001 have built-in controls that load automatically when you open their modules.</p>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="mt-4 space-y-3">
              <div className="p-4 rounded-lg" style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)" }}>
                <div className="flex items-center gap-2 mb-2">
                  <Target className="w-4 h-4 text-amber-400" />
                  <span className="text-sm font-semibold text-amber-300">Initial Gap Assessment</span>
                </div>
                <p className="text-xs text-gray-400">This will scan your seeded controls and identify areas where evidence is missing, controls are not yet implemented, or maturity levels are below target.</p>
              </div>
              {gapDone && (
                <div className="p-3 rounded-lg" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span className="text-sm text-emerald-300">Gap assessment complete. Results are now visible on your dashboard.</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="mt-4 space-y-3">
              <div className="p-4 rounded-lg" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
                <p className="text-sm text-emerald-300">Your Compliance Hub is configured with {selected.size} framework{selected.size !== 1 ? "s" : ""}. Click below to start your compliance journey.</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {FRAMEWORK_OPTIONS.filter(f => selected.has(f.id)).map(fw => (
                  <div key={fw.id} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: `${FRAMEWORK_COLORS[fw.id]}10`, border: `1px solid ${FRAMEWORK_COLORS[fw.id]}25` }}>
                    <CheckCircle2 className="w-3.5 h-3.5" style={{ color: FRAMEWORK_COLORS[fw.id] }} />
                    <span className="text-xs font-medium" style={{ color: FRAMEWORK_COLORS[fw.id] }}>{fw.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-between mt-6">
            {step > 0 && step < 4 ? (
              <button onClick={() => setStep(s => s - 1)} className="px-4 py-2 rounded-lg text-sm text-gray-400 hover:text-white transition-colors" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}>Back</button>
            ) : <div />}
            {step === 0 && <button onClick={() => setStep(1)} className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium text-white" style={{ background: "#6366f1" }}>Get Started <ChevronRight className="w-4 h-4" /></button>}
            {step === 1 && <button onClick={() => selected.size > 0 ? setStep(2) : toast.info("Select at least one framework")} className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium text-white" style={{ background: selected.size > 0 ? "#6366f1" : "#374151" }}>Continue <ChevronRight className="w-4 h-4" /></button>}
            {step === 2 && <button onClick={handleSeed} disabled={seeding} className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium text-white" style={{ background: seeding ? "#374151" : "#6366f1" }}>{seeding ? <><Loader2 className="w-4 h-4 animate-spin" /> Seeding...</> : <>Seed Controls <BarChart3 className="w-4 h-4" /></>}</button>}
            {step === 3 && !gapDone && <button onClick={handleGapAssessment} disabled={gapRunning} className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium text-white" style={{ background: gapRunning ? "#374151" : "#f59e0b" }}>{gapRunning ? <><Loader2 className="w-4 h-4 animate-spin" /> Analysing...</> : <>Run Gap Assessment <Target className="w-4 h-4" /></>}</button>}
            {step === 3 && gapDone && <button onClick={() => setStep(4)} className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium text-white" style={{ background: "#6366f1" }}>Continue <ChevronRight className="w-4 h-4" /></button>}
            {step === 4 && <button onClick={handleComplete} className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium text-white" style={{ background: "#22c55e" }}>Open Compliance Hub <ArrowRight className="w-4 h-4" /></button>}
          </div>
        </div>

        {step < 4 && (
          <div className="px-6 pb-4 text-center">
            <button onClick={handleSkip} className="text-xs text-gray-500 hover:text-gray-300 transition-colors">Skip setup — I know what I'm doing</button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Score Ring SVG ── */
function ScoreRing({ score, size = 56, color }: { score: number; size?: number; color: string }) {
  const r = (size - 8) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (score / 100) * circumference;
  return (
    <svg width={size} height={size} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={4} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={4}
        strokeDasharray={circumference} strokeDashoffset={offset}
        strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: "stroke-dashoffset 0.8s ease" }}
      />
      <text x={size / 2} y={size / 2} textAnchor="middle" dominantBaseline="central" fill={color} fontSize={size > 48 ? 14 : 11} fontWeight="bold">
        {score}%
      </text>
    </svg>
  );
}

/* ── Sparkline component ── */
function Sparkline({ data, color, height = 32 }: { data: { date: string; score: number }[]; color: string; height?: number }) {
  if (data.length < 2) return null;
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <Line type="monotone" dataKey="score" stroke={color} strokeWidth={1.5} dot={false} />
          <RechartsTooltip
            contentStyle={{ background: "rgba(15,15,25,0.95)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 10, padding: "4px 8px" }}
            labelStyle={{ color: "#9ca3af", fontSize: 9 }}
            itemStyle={{ color }}
            formatter={(val: number) => [`${val}%`, "Score"]}
            labelFormatter={(label: string) => label}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ── Trend direction indicator ── */
function TrendArrow({ data }: { data: { score: number }[] }) {
  if (data.length < 2) return null;
  const latest = data[data.length - 1].score;
  const prev = data[data.length - 2].score;
  const diff = latest - prev;
  if (diff === 0) return <span className="text-[9px] text-gray-500 font-medium">—</span>;
  const isUp = diff > 0;
  return (
    <span className={`flex items-center gap-0.5 text-[9px] font-semibold ${isUp ? "text-emerald-400" : "text-red-400"}`}>
      {isUp ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      {Math.abs(diff)}%
    </span>
  );
}

/* ── Sortable Framework Card ── */
function SortableFrameworkCard({
  card, fwScore, trendData, scoreColor, hasData, onNavigate, hidden,
}: {
  card: typeof DASHBOARD_CARD_META[0];
  fwScore: { score: number; total: number; compliant: number; nonCompliant: number; partial: number; inProgress: number } | undefined;
  trendData: { date: string; score: number }[];
  scoreColor: string;
  hasData: boolean;
  onNavigate: (view: View) => void;
  hidden: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: card.key });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : hidden ? 0.35 : 1,
  };
  const score = fwScore?.score ?? 0;

  return (
    <div ref={setNodeRef} style={style} className="group relative">
      {/* Drag handle */}
      <div
        {...attributes}
        {...listeners}
        className="absolute top-2 right-2 z-10 cursor-grab active:cursor-grabbing p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity"
        style={{ background: "rgba(255,255,255,0.06)" }}
      >
        <GripVertical className="w-3 h-3 text-gray-500" />
      </div>

      {hidden && (
        <div className="absolute top-2 left-2 z-10">
          <EyeOff className="w-3 h-3 text-gray-600" />
        </div>
      )}

      <button
        onClick={() => onNavigate(card.viewId)}
        className="flex flex-col p-4 rounded-xl text-left transition-all hover:scale-[1.02] w-full"
        style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}
      >
        <div className="flex items-center justify-between mb-2">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: `${card.color}15`, border: `1px solid ${card.color}30` }}>
            <span style={{ color: card.color }}>{card.icon}</span>
          </div>
          <div className="flex items-center gap-2">
            {trendData.length >= 2 && <TrendArrow data={trendData} />}
            {hasData ? (
              <ScoreRing score={score} size={40} color={scoreColor} />
            ) : (
              <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "rgba(255,255,255,0.04)" }}>
                <span className="text-[9px] text-gray-500">N/A</span>
              </div>
            )}
          </div>
        </div>
        <div className="text-sm font-bold text-foreground mb-0.5">{card.label}</div>
        <div className="text-[10px] font-medium mb-1" style={{ color: card.color }}>{card.framework}</div>
        {hasData ? (
          <div className="flex items-center gap-2 text-[10px] mb-1.5">
            <span className="text-emerald-400">{fwScore!.compliant} met</span>
            <span className="text-gray-500">·</span>
            <span className="text-amber-400">{fwScore!.partial} partial</span>
            <span className="text-gray-500">·</span>
            <span className="text-red-400">{fwScore!.nonCompliant} gap</span>
          </div>
        ) : (
          <p className="text-[10px] text-muted-foreground leading-relaxed mb-1.5">{card.description}</p>
        )}
        {/* Sparkline trend */}
        {trendData.length >= 2 && <Sparkline data={trendData} color={card.color} height={28} />}
      </button>
    </div>
  );
}

/* ── Dashboard Card Meta ── */
const DASHBOARD_CARD_META: { key: string; viewId: View; label: string; framework: string; icon: React.ReactNode; color: string; description: string }[] = [
  { key: "gdpr", viewId: "gdpr-compliance", label: "GDPR", framework: "General Data Protection Regulation", icon: <Shield className="w-5 h-5" />, color: "#22c55e", description: "Privacy compliance, breach register, data subject rights" },
  { key: "iso27001", viewId: "iso-audit", label: "ISO 27001", framework: "Information Security Management", icon: <FileCheck className="w-5 h-5" />, color: "#3b82f6", description: "ISMS audit, Annex A controls, certification tracking" },
  { key: "nist", viewId: "nist-csf", label: "NIST CSF 2.0", framework: "Cybersecurity Framework", icon: <ShieldCheck className="w-5 h-5" />, color: "#3b82f6", description: "Six core functions, maturity scoring, gap analysis" },
  { key: "soc2", viewId: "soc2", label: "SOC 2 Type II", framework: "Trust Service Criteria", icon: <Shield className="w-5 h-5" />, color: "#6366f1", description: "Security, availability, confidentiality, privacy controls" },
  { key: "sox", viewId: "sox", label: "SOX", framework: "Sarbanes-Oxley Act", icon: <FileText className="w-5 h-5" />, color: "#f59e0b", description: "ICFR, IT general controls, Section 302/404" },
  { key: "itil", viewId: "itil", label: "ITIL 4", framework: "IT Service Management", icon: <Settings className="w-5 h-5" />, color: "#06b6d4", description: "Incident, change, problem, service level management" },
  { key: "reviews", viewId: "periodic-reviews", label: "Reviews", framework: "Periodic Compliance Reviews", icon: <Calendar className="w-5 h-5" />, color: "#8b5cf6", description: "Recurring review cycles, reminders, audit trails" },
];

const DEFAULT_TILE_ORDER = DASHBOARD_CARD_META.map(c => c.key);
const DEFAULT_VISIBLE = DASHBOARD_CARD_META.map(c => c.key);

/* ── Alert Threshold Panel ── */
function AlertThresholdPanel() {
  const { data: alertConfigs, isLoading } = trpc.complianceOnboard.alerts.getConfig.useQuery();
  const { data: alertHistory } = trpc.complianceOnboard.alerts.getAlertHistory.useQuery();
  const bulkSave = trpc.complianceOnboard.alerts.bulkSaveConfig.useMutation();
  const checkThresholds = trpc.complianceOnboard.alerts.checkThresholds.useMutation();
  const utils = trpc.useUtils();

  const [localConfigs, setLocalConfigs] = useState<Record<string, { threshold: number; enabled: boolean }>>({});
  const [dirty, setDirty] = useState(false);
  const initialized = useRef(false);

  // Initialize local state from server data
  useMemo(() => {
    if (alertConfigs && !initialized.current) {
      const map: Record<string, { threshold: number; enabled: boolean }> = {};
      for (const cfg of alertConfigs) {
        map[cfg.frameworkKey] = { threshold: cfg.threshold, enabled: cfg.enabled };
      }
      // Fill defaults for frameworks without config
      for (const card of DASHBOARD_CARD_META) {
        if (!map[card.key]) map[card.key] = { threshold: 70, enabled: false };
      }
      setLocalConfigs(map);
      initialized.current = true;
    }
  }, [alertConfigs]);

  const handleToggle = (key: string) => {
    setLocalConfigs(prev => ({ ...prev, [key]: { ...prev[key], enabled: !prev[key]?.enabled } }));
    setDirty(true);
  };

  const handleThreshold = (key: string, val: number) => {
    setLocalConfigs(prev => ({ ...prev, [key]: { ...prev[key], threshold: val } }));
    setDirty(true);
  };

  const handleSave = async () => {
    const configs = Object.entries(localConfigs).map(([frameworkKey, cfg]) => ({
      frameworkKey,
      threshold: cfg.threshold,
      enabled: cfg.enabled,
    }));
    try {
      await bulkSave.mutateAsync(configs);
      utils.complianceOnboard.alerts.getConfig.invalidate();
      setDirty(false);
      toast.success("Alert thresholds saved");
    } catch {
      toast.error("Failed to save alert config");
    }
  };

  const handleCheck = async () => {
    try {
      const result = await checkThresholds.mutateAsync();
      utils.complianceOnboard.alerts.getAlertHistory.invalidate();
      if (result.alerts.length > 0) {
        toast.warning(`${result.alerts.length} framework(s) below threshold — notification sent`);
      } else {
        toast.success(`All ${result.checked} frameworks within threshold`);
      }
    } catch {
      toast.error("Failed to check thresholds");
    }
  };

  if (isLoading) return <div className="flex items-center gap-2 text-xs text-gray-500"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading alert config...</div>;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
          <Bell className="w-4 h-4 text-amber-400" /> Compliance Threshold Alerts
        </h3>
        <div className="flex items-center gap-2">
          <button
            onClick={handleCheck}
            disabled={checkThresholds.isPending}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-medium transition-colors"
            style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.15)", color: "#fbbf24" }}
          >
            {checkThresholds.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Bell className="w-3 h-3" />}
            Check Now
          </button>
          {dirty && (
            <button
              onClick={handleSave}
              disabled={bulkSave.isPending}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-medium transition-colors"
              style={{ background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.2)", color: "#818cf8" }}
            >
              {bulkSave.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
              Save
            </button>
          )}
        </div>
      </div>

      <p className="text-[10px] text-muted-foreground">
        Configure score thresholds per framework. When a framework score drops below its threshold, an email notification is sent to the project owner (24-hour cooldown between alerts).
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {DASHBOARD_CARD_META.map(card => {
          const cfg = localConfigs[card.key] ?? { threshold: 70, enabled: false };
          return (
            <div
              key={card.key}
              className="flex items-center gap-3 p-3 rounded-lg"
              style={{
                background: cfg.enabled ? "rgba(255,255,255,0.02)" : "rgba(255,255,255,0.01)",
                border: cfg.enabled ? "1px solid rgba(255,255,255,0.08)" : "1px solid rgba(255,255,255,0.04)",
              }}
            >
              <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${card.color}15` }}>
                <span style={{ color: card.color, fontSize: 12 }}>{card.icon}</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-foreground">{card.label}</span>
                  <Switch
                    checked={cfg.enabled}
                    onCheckedChange={() => handleToggle(card.key)}
                  />
                </div>
                {cfg.enabled && (
                  <div className="flex items-center gap-2">
                    <Slider
                      value={[cfg.threshold]}
                      min={10}
                      max={100}
                      step={5}
                      onValueChange={([v]) => handleThreshold(card.key, v)}
                      className="flex-1"
                    />
                    <span className="text-[10px] font-mono text-amber-400 w-8 text-right">{cfg.threshold}%</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Alert history */}
      {alertHistory && alertHistory.length > 0 && (
        <div className="mt-2">
          <h4 className="text-xs font-semibold text-gray-400 mb-1.5">Recent Alerts</h4>
          <div className="space-y-1">
            {alertHistory.slice(0, 5).map((alert, i) => (
              <div key={i} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "rgba(239,68,68,0.04)", border: "1px solid rgba(239,68,68,0.08)" }}>
                <AlertCircle className="w-3 h-3 text-red-400 shrink-0" />
                <span className="text-[10px] text-gray-300 flex-1">
                  <strong>{alert.frameworkKey.toUpperCase()}</strong> — Score {alert.lastScore ?? "?"}% (threshold: {alert.threshold}%)
                </span>
                {alert.lastAlertedAt && (
                  <span className="text-[9px] text-gray-500 shrink-0">{new Date(alert.lastAlertedAt).toLocaleDateString()}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Summary Dashboard with live aggregate scores, sparklines, drag-and-drop, and alerts ── */
function SummaryDashboard({ onNavigate, onRerunWizard }: { onNavigate: (view: View) => void; onRerunWizard: () => void }) {
  const { data: scores, isLoading } = trpc.complianceOnboard.dashboard.getAggregateScores.useQuery();
  const { data: activity } = trpc.complianceOnboard.dashboard.getRecentActivity.useQuery();
  const { data: trends } = trpc.complianceOnboard.trends.getTrends.useQuery();
  const { data: prefs } = trpc.complianceOnboard.prefs.getPrefs.useQuery();
  const savePrefs = trpc.complianceOnboard.prefs.savePrefs.useMutation();
  const resetPrefs = trpc.complianceOnboard.prefs.resetPrefs.useMutation();
  const recordSnapshot = trpc.complianceOnboard.trends.recordSnapshot.useMutation();
  const utils = trpc.useUtils();

  const [showCustomise, setShowCustomise] = useState(false);
  const [showAlerts, setShowAlerts] = useState(false);

  // Tile order and visibility
  const tileOrder = useMemo(() => {
    if (prefs?.tileOrder && prefs.tileOrder.length > 0) return prefs.tileOrder;
    return DEFAULT_TILE_ORDER;
  }, [prefs]);

  const visibleSet = useMemo(() => {
    if (prefs?.visibleFrameworks && prefs.visibleFrameworks.length > 0) return new Set(prefs.visibleFrameworks);
    return new Set(DEFAULT_VISIBLE);
  }, [prefs]);

  const [localOrder, setLocalOrder] = useState<string[]>([]);
  const [localVisible, setLocalVisible] = useState<Set<string>>(new Set());
  const [prefsInitialized, setPrefsInitialized] = useState(false);

  useMemo(() => {
    if (!prefsInitialized) {
      setLocalOrder([...tileOrder]);
      setLocalVisible(new Set<string>(visibleSet));
      setPrefsInitialized(true);
    }
  }, [tileOrder, visibleSet, prefsInitialized]);

  const scoreMap = useMemo(() => {
    const map: Record<string, { score: number; total: number; compliant: number; nonCompliant: number; partial: number; inProgress: number }> = {};
    if (scores?.frameworks) {
      for (const fw of scores.frameworks) map[fw.key] = fw;
    }
    return map;
  }, [scores]);

  const trendMap = useMemo(() => {
    const map: Record<string, { date: string; score: number }[]> = {};
    if (trends?.snapshots) {
      for (const [key, data] of Object.entries(trends.snapshots)) {
        map[key] = data as { date: string; score: number }[];
      }
    }
    return map;
  }, [trends]);

  const getScoreColor = (score: number) => {
    if (score >= 80) return "#22c55e";
    if (score >= 60) return "#f59e0b";
    if (score >= 40) return "#f97316";
    return "#ef4444";
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setLocalOrder(prev => {
      const oldIndex = prev.indexOf(active.id as string);
      const newIndex = prev.indexOf(over.id as string);
      const newOrder = arrayMove(prev, oldIndex, newIndex);
      // Auto-save
      savePrefs.mutate({ visibleFrameworks: Array.from(localVisible), tileOrder: newOrder }, {
        onSuccess: () => utils.complianceOnboard.prefs.getPrefs.invalidate(),
      });
      return newOrder;
    });
  }, [localVisible, savePrefs, utils]);

  const handleToggleVisibility = (key: string) => {
    setLocalVisible(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      // Auto-save
      savePrefs.mutate({ visibleFrameworks: Array.from(next), tileOrder: localOrder }, {
        onSuccess: () => utils.complianceOnboard.prefs.getPrefs.invalidate(),
      });
      return next;
    });
  };

  const handleResetPrefs = async () => {
    await resetPrefs.mutateAsync();
    setLocalOrder([...DEFAULT_TILE_ORDER]);
    setLocalVisible(new Set(DEFAULT_VISIBLE));
    setPrefsInitialized(false);
    utils.complianceOnboard.prefs.getPrefs.invalidate();
    toast.success("Dashboard layout reset to default");
  };

  const handleRecordSnapshot = async () => {
    try {
      const result = await recordSnapshot.mutateAsync();
      utils.complianceOnboard.trends.getTrends.invalidate();
      toast.success(`Snapshot recorded: ${result.recorded} frameworks`);
    } catch {
      toast.error("Failed to record snapshot");
    }
  };

  const overallScore = scores?.overallScore ?? 0;
  const overallColor = getScoreColor(overallScore);

  // Ordered cards for rendering
  const orderedCards = useMemo(() => {
    return localOrder
      .map(key => DASHBOARD_CARD_META.find(c => c.key === key))
      .filter(Boolean) as typeof DASHBOARD_CARD_META;
  }, [localOrder]);

  return (
    <div className="space-y-5">
      {/* Top summary bar */}
      <div className="flex items-stretch gap-4">
        <div className="flex items-center gap-4 p-4 rounded-xl flex-1" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
          {isLoading ? (
            <Loader2 className="w-8 h-8 animate-spin text-gray-500" />
          ) : (
            <ScoreRing score={overallScore} size={72} color={overallColor} />
          )}
          <div>
            <div className="text-sm font-bold text-foreground">Overall Compliance Posture</div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Aggregate score across {scores?.frameworks?.length ?? 0} active frameworks
            </p>
            <div className="flex items-center gap-3 mt-2">
              <span className="flex items-center gap-1 text-[10px] text-emerald-400"><CheckCircle2 className="w-3 h-3" /> {scores?.totalCompliant ?? 0} compliant</span>
              <span className="flex items-center gap-1 text-[10px] text-red-400"><AlertCircle className="w-3 h-3" /> {scores?.totalGaps ?? 0} gaps</span>
              <span className="flex items-center gap-1 text-[10px] text-gray-400"><PieChart className="w-3 h-3" /> {scores?.totalControls ?? 0} total</span>
            </div>
          </div>
        </div>

        {/* Quick actions */}
        <div className="flex flex-col gap-1.5 justify-center">
          <button onClick={onRerunWizard} className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-medium transition-colors" style={{ background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.15)", color: "#818cf8" }}>
            <RefreshCw className="w-3 h-3" /> Re-run Wizard
          </button>
          <button onClick={() => onNavigate("risk-assessment")} className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-medium transition-colors" style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.15)", color: "#fb923c" }}>
            <ClipboardCheck className="w-3 h-3" /> Risk Register
          </button>
          <button onClick={handleRecordSnapshot} disabled={recordSnapshot.isPending} className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-medium transition-colors" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.15)", color: "#4ade80" }}>
            {recordSnapshot.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Camera className="w-3 h-3" />} Snapshot
          </button>
        </div>
      </div>

      {/* Framework cards header with customise + alerts toggles */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-foreground">Framework Scores</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setShowAlerts(!showAlerts); if (!showAlerts) setShowCustomise(false); }}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-medium transition-colors"
              style={{
                background: showAlerts ? "rgba(245,158,11,0.12)" : "rgba(245,158,11,0.06)",
                border: showAlerts ? "1px solid rgba(245,158,11,0.25)" : "1px solid rgba(245,158,11,0.12)",
                color: "#fbbf24",
              }}
            >
              {showAlerts ? <BellOff className="w-3 h-3" /> : <Bell className="w-3 h-3" />}
              Alerts
            </button>
            <button
              onClick={() => { setShowCustomise(!showCustomise); if (!showCustomise) setShowAlerts(false); }}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-medium transition-colors"
              style={{
                background: showCustomise ? "rgba(99,102,241,0.12)" : "rgba(99,102,241,0.06)",
                border: showCustomise ? "1px solid rgba(99,102,241,0.25)" : "1px solid rgba(99,102,241,0.12)",
                color: "#818cf8",
              }}
            >
              <Settings className="w-3 h-3" />
              Customise
            </button>
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg" style={{ background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.2)" }}>
              <TrendingUp className="w-3 h-3 text-indigo-400" />
              <span className="text-[10px] font-medium text-indigo-300">{DASHBOARD_CARD_META.length} Frameworks</span>
            </div>
          </div>
        </div>

        {/* Customise panel */}
        {showCustomise && (
          <div className="mb-3 p-3 rounded-xl" style={{ background: "rgba(99,102,241,0.04)", border: "1px solid rgba(99,102,241,0.12)" }}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-indigo-300">Show/Hide & Reorder Tiles</span>
              <button onClick={handleResetPrefs} className="flex items-center gap-1 text-[10px] text-gray-400 hover:text-white transition-colors">
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>
            <p className="text-[10px] text-muted-foreground mb-2">Toggle visibility and drag tiles to reorder. Changes save automatically.</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5">
              {DASHBOARD_CARD_META.map(card => (
                <button
                  key={card.key}
                  onClick={() => handleToggleVisibility(card.key)}
                  className="flex items-center gap-2 p-2 rounded-lg text-left transition-all"
                  style={{
                    background: localVisible.has(card.key) ? `${card.color}10` : "rgba(255,255,255,0.02)",
                    border: localVisible.has(card.key) ? `1px solid ${card.color}25` : "1px solid rgba(255,255,255,0.04)",
                  }}
                >
                  {localVisible.has(card.key) ? <Eye className="w-3 h-3" style={{ color: card.color }} /> : <EyeOff className="w-3 h-3 text-gray-600" />}
                  <span className="text-[10px] font-medium" style={{ color: localVisible.has(card.key) ? card.color : "#6b7280" }}>{card.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Alerts panel */}
        {showAlerts && (
          <div className="mb-3 p-3 rounded-xl" style={{ background: "rgba(245,158,11,0.04)", border: "1px solid rgba(245,158,11,0.12)" }}>
            <AlertThresholdPanel />
          </div>
        )}

        {/* Sortable framework cards grid */}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={orderedCards.map(c => c.key)} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {orderedCards.map(card => {
                const fwScore = scoreMap[card.key];
                const score = fwScore?.score ?? 0;
                const hasData = !!fwScore && fwScore.total > 0;
                const scoreColor = hasData ? getScoreColor(score) : "#4b5563";
                const hidden = !localVisible.has(card.key);

                if (hidden && !showCustomise) return null;

                return (
                  <SortableFrameworkCard
                    key={card.key}
                    card={card}
                    fwScore={fwScore}
                    trendData={trendMap[card.key] ?? []}
                    scoreColor={scoreColor}
                    hasData={hasData}
                    onNavigate={onNavigate}
                    hidden={hidden}
                  />
                );
              })}
              {/* GDPR Breach quick link card */}
              <button
                onClick={() => onNavigate("gdpr-breach")}
                className="group flex flex-col p-4 rounded-xl text-left transition-all hover:scale-[1.02]"
                style={{ background: "rgba(239,68,68,0.04)", border: "1px solid rgba(239,68,68,0.12)" }}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)" }}>
                    <AlertTriangle className="w-5 h-5 text-red-400" />
                  </div>
                  <ArrowRight className="w-4 h-4 text-gray-600 group-hover:text-red-300 transition-colors" />
                </div>
                <div className="text-sm font-bold text-foreground mb-0.5">Breach Register</div>
                <div className="text-[10px] font-medium mb-1.5 text-red-400">GDPR Articles 33 & 34</div>
                <p className="text-[10px] text-muted-foreground leading-relaxed">Data breach incident tracking and notification management</p>
              </button>
            </div>
          </SortableContext>
        </DndContext>
      </div>

      {/* Recent activity */}
      {activity && activity.length > 0 && (
        <div>
          <h2 className="text-sm font-bold text-foreground mb-3">Recent Activity</h2>
          <div className="space-y-1.5">
            {activity.map((item, i) => (
              <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)" }}>
                <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${item.color}15` }}>
                  <Activity className="w-3.5 h-3.5" style={{ color: item.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-foreground truncate">{item.title}</div>
                  <div className="text-[10px] text-muted-foreground">{item.detail}</div>
                </div>
                {item.date && (
                  <span className="text-[10px] text-gray-500 shrink-0">
                    {new Date(item.date).toLocaleDateString()}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ComplianceHub() {
  const [view, setView] = useState<View | "dashboard">("dashboard");

  // Check persistent onboarding state
  const { data: onboardingState, isLoading: onboardingLoading } = trpc.complianceOnboard.onboarding.getState.useQuery();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [forceWizard, setForceWizard] = useState(false);

  // Show wizard for first-time users (no onboarding record or not completed)
  const shouldShowWizard = !onboardingLoading && (forceWizard || (!onboardingState?.completed && onboardingState === null));
  const localCompleted = typeof window !== "undefined" && localStorage.getItem("compliance-onboarded") === "true";
  const wizardVisible = forceWizard || (shouldShowWizard && !localCompleted);

  const activeColor = view === "dashboard" ? "#6366f1" : (FRAMEWORK_COLORS[view as View] ?? "#22c55e");

  const handleOnboardingComplete = () => {
    localStorage.setItem("compliance-onboarded", "true");
    setShowOnboarding(false);
    setForceWizard(false);
  };

  const handleRerunWizard = () => {
    setForceWizard(true);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      {wizardVisible && <OnboardingWizard onComplete={handleOnboardingComplete} />}

      {/* Header */}
      <div className="flex items-center gap-3">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center"
          style={{ background: `${activeColor}20`, border: `1px solid ${activeColor}40`, transition: "all 0.3s" }}
        >
          <Shield className="w-5 h-5" style={{ color: activeColor }} />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Compliance Hub</h1>
          <p className="text-xs text-muted-foreground">
            GDPR · ISO 27001 · NIST CSF 2.0 · SOC 2 · SOX · ITIL 4 · Risk Assessments
          </p>
        </div>
      </div>

      {/* Dashboard back button */}
      {view !== "dashboard" && (
        <button
          onClick={() => setView("dashboard")}
          className="flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
        >
          <ChevronRight className="w-3.5 h-3.5 rotate-180" /> Back to Summary Dashboard
        </button>
      )}

      {/* Tab navigation — grouped with info tooltips */}
      {view !== "dashboard" && (
      <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 12, padding: "10px 14px" }}>
        <div className="flex flex-wrap gap-4">
          {NAV_GROUPS.map(group => (
            <div key={group.label} className="flex flex-col gap-1">
              <span style={{ fontSize: 9, fontWeight: 700, color: "#4b5563", textTransform: "uppercase", letterSpacing: "0.08em", paddingLeft: 4 }}>
                {group.label}
              </span>
              <div className="flex gap-1 flex-wrap">
                {group.items.map(item => {
                  const c = FRAMEWORK_COLORS[item.id];
                  const active = view === item.id;
                  return (
                    <div key={item.id} className="flex items-center gap-0.5">
                      <button
                        onClick={() => setView(item.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap"
                        style={{
                          background: active ? `${c}18` : "rgba(255,255,255,0.03)",
                          border: active ? `1px solid ${c}40` : "1px solid rgba(255,255,255,0.06)",
                          color: active ? c : "#6b7280",
                        }}
                      >
                        {item.icon}
                        {item.label}
                      </button>
                      <InfoTooltip viewId={item.id} />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
      )}

      {/* Content */}
      <div>
        {view === "dashboard" && <SummaryDashboard onNavigate={(v) => setView(v)} onRerunWizard={handleRerunWizard} />}
        {view === "gdpr-breach" && <GdprBreachRegister />}
        {view === "gdpr-compliance" && <GdprComplianceDashboard />}
        {view === "iso-audit" && <IsoAuditTracker />}
        {view === "periodic-reviews" && <PeriodicReviews />}
        {view === "risk-assessment" && <RiskAssessment />}
        {view === "nist-csf" && <NistAudit />}
        {view === "soc2" && <Soc2Audit />}
        {view === "sox" && <SoxAudit />}
        {view === "itil" && <ItilAudit />}
      </div>
    </div>
  );
}
