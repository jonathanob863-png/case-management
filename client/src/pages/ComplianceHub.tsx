import { useState } from "react";
import { Shield, FileCheck, AlertTriangle, Calendar, ClipboardCheck, ShieldCheck, FileText, Settings, Rocket, CheckCircle2, ChevronRight, BarChart3, TrendingUp, ArrowRight, X } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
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

/* ── Onboarding Wizard ── */
const WIZARD_STEPS = [
  {
    id: "welcome",
    title: "Welcome to the Compliance Hub",
    description: "Your centralised command centre for managing regulatory compliance across multiple frameworks. This wizard will help you get started in under 2 minutes.",
  },
  {
    id: "frameworks",
    title: "Choose Your Frameworks",
    description: "Select the compliance frameworks relevant to your organisation. You can always add more later.",
  },
  {
    id: "seed",
    title: "Seed Your Controls",
    description: "Pre-populate your selected frameworks with industry-standard controls so you can start assessing immediately.",
  },
  {
    id: "done",
    title: "You're All Set!",
    description: "Your Compliance Hub is ready. Start by reviewing your compliance dashboard or diving into a specific framework.",
  },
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

  const nistSeed = trpc.auditFrameworks.nistSeed.useMutation();
  const soc2Seed = trpc.auditFrameworks.soc2Seed.useMutation();
  const soxSeed = trpc.auditFrameworks.soxSeed.useMutation();
  const itilSeed = trpc.auditFrameworks.itilSeed.useMutation();

  const seedMap: Record<string, typeof nistSeed> = {
    nist: nistSeed,
    soc2: soc2Seed,
    sox: soxSeed,
    itil: itilSeed,
  };

  const handleSeed = async () => {
    setSeeding(true);
    const toSeed = FRAMEWORK_OPTIONS.filter(f => selected.has(f.id) && f.seedKey);
    for (const fw of toSeed) {
      try {
        await seedMap[fw.seedKey!].mutateAsync();
        setSeeded(prev => new Set([...prev, fw.seedKey!]));
      } catch {
        // already seeded is fine
        setSeeded(prev => new Set([...prev, fw.seedKey!]));
      }
    }
    setSeeding(false);
    setStep(3);
  };

  const toggle = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)" }}>
      <div style={{ width: 560, background: "rgba(15,15,25,0.98)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: 16, overflow: "hidden" }}>
        {/* Progress bar */}
        <div className="flex gap-1 p-4 pb-0">
          {WIZARD_STEPS.map((_, i) => (
            <div key={i} className="flex-1 h-1 rounded-full" style={{ background: i <= step ? "#6366f1" : "rgba(255,255,255,0.08)", transition: "background 0.3s" }} />
          ))}
        </div>

        <div className="p-6">
          {/* Step header */}
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.3)" }}>
              {step === 0 && <Rocket className="w-5 h-5 text-indigo-400" />}
              {step === 1 && <Shield className="w-5 h-5 text-indigo-400" />}
              {step === 2 && <BarChart3 className="w-5 h-5 text-indigo-400" />}
              {step === 3 && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">{WIZARD_STEPS[step].title}</h2>
              <p className="text-xs text-gray-400">{WIZARD_STEPS[step].description}</p>
            </div>
          </div>

          {/* Step content */}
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
                    <span className="text-xs text-gray-500">Seeding...</span>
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
            <div className="mt-4 p-4 rounded-lg" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
              <p className="text-sm text-emerald-300">Your Compliance Hub is configured with {selected.size} framework{selected.size !== 1 ? "s" : ""}. Click below to start your compliance journey.</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-between mt-6">
            {step > 0 && step < 3 ? (
              <button onClick={() => setStep(s => s - 1)} className="px-4 py-2 rounded-lg text-sm text-gray-400 hover:text-white transition-colors" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}>Back</button>
            ) : <div />}
            {step === 0 && (
              <button onClick={() => setStep(1)} className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium text-white" style={{ background: "#6366f1" }}>Get Started <ChevronRight className="w-4 h-4" /></button>
            )}
            {step === 1 && (
              <button onClick={() => selected.size > 0 ? setStep(2) : toast.info("Select at least one framework")} className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium text-white" style={{ background: selected.size > 0 ? "#6366f1" : "#374151" }}>Continue <ChevronRight className="w-4 h-4" /></button>
            )}
            {step === 2 && (
              <button onClick={handleSeed} disabled={seeding} className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium text-white" style={{ background: seeding ? "#374151" : "#6366f1" }}>{seeding ? "Seeding..." : "Seed Controls"} <BarChart3 className="w-4 h-4" /></button>
            )}
            {step === 3 && (
              <button onClick={onComplete} className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium text-white" style={{ background: "#22c55e" }}>Open Compliance Hub <ArrowRight className="w-4 h-4" /></button>
            )}
          </div>
        </div>

        {/* Skip */}
        {step < 3 && (
          <div className="px-6 pb-4 text-center">
            <button onClick={onComplete} className="text-xs text-gray-500 hover:text-gray-300 transition-colors">Skip setup — I know what I'm doing</button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Summary Dashboard ── */
const DASHBOARD_CARDS: { id: View; label: string; framework: string; icon: React.ReactNode; color: string; description: string }[] = [
  { id: "gdpr-compliance", label: "GDPR", framework: "General Data Protection Regulation", icon: <Shield className="w-5 h-5" />, color: "#22c55e", description: "Privacy compliance, breach register, data subject rights" },
  { id: "iso-audit", label: "ISO 27001", framework: "Information Security Management", icon: <FileCheck className="w-5 h-5" />, color: "#3b82f6", description: "ISMS audit, Annex A controls, certification tracking" },
  { id: "nist-csf", label: "NIST CSF 2.0", framework: "Cybersecurity Framework", icon: <ShieldCheck className="w-5 h-5" />, color: "#3b82f6", description: "Six core functions, maturity scoring, gap analysis" },
  { id: "soc2", label: "SOC 2 Type II", framework: "Trust Service Criteria", icon: <Shield className="w-5 h-5" />, color: "#6366f1", description: "Security, availability, confidentiality, privacy controls" },
  { id: "sox", label: "SOX", framework: "Sarbanes-Oxley Act", icon: <FileText className="w-5 h-5" />, color: "#f59e0b", description: "ICFR, IT general controls, Section 302/404" },
  { id: "itil", label: "ITIL 4", framework: "IT Service Management", icon: <Settings className="w-5 h-5" />, color: "#06b6d4", description: "Incident, change, problem, service level management" },
  { id: "periodic-reviews", label: "Reviews", framework: "Periodic Compliance Reviews", icon: <Calendar className="w-5 h-5" />, color: "#8b5cf6", description: "Recurring review cycles, reminders, audit trails" },
  { id: "risk-assessment", label: "Risk", framework: "Risk Assessment Register", icon: <ClipboardCheck className="w-5 h-5" />, color: "#f97316", description: "Risk identification, scoring, treatment plans, heat maps" },
];

function SummaryDashboard({ onNavigate }: { onNavigate: (view: View) => void }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground">Framework Overview</h2>
          <p className="text-xs text-muted-foreground">Select a framework to view detailed controls, assessments, and audit status</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg" style={{ background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.2)" }}>
          <TrendingUp className="w-3.5 h-3.5 text-indigo-400" />
          <span className="text-xs font-medium text-indigo-300">{DASHBOARD_CARDS.length} Active Frameworks</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {DASHBOARD_CARDS.map(card => (
          <button
            key={card.id}
            onClick={() => onNavigate(card.id)}
            className="group flex flex-col p-4 rounded-xl text-left transition-all hover:scale-[1.02]"
            style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${card.color}15`, border: `1px solid ${card.color}30` }}>
                <span style={{ color: card.color }}>{card.icon}</span>
              </div>
              <ArrowRight className="w-4 h-4 text-gray-600 group-hover:text-gray-300 transition-colors" />
            </div>
            <div className="text-sm font-bold text-foreground mb-0.5">{card.label}</div>
            <div className="text-[10px] font-medium mb-2" style={{ color: card.color }}>{card.framework}</div>
            <p className="text-xs text-muted-foreground leading-relaxed">{card.description}</p>
          </button>
        ))}
      </div>

      {/* Quick links */}
      <div className="flex items-center gap-3 pt-2">
        <button onClick={() => onNavigate("gdpr-breach")} className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.15)", color: "#f87171" }}>
          <AlertTriangle className="w-3.5 h-3.5" /> GDPR Breach Register
        </button>
        <button onClick={() => onNavigate("periodic-reviews")} className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors" style={{ background: "rgba(139,92,246,0.08)", border: "1px solid rgba(139,92,246,0.15)", color: "#a78bfa" }}>
          <Calendar className="w-3.5 h-3.5" /> Upcoming Reviews
        </button>
        <button onClick={() => onNavigate("risk-assessment")} className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors" style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.15)", color: "#fb923c" }}>
          <ClipboardCheck className="w-3.5 h-3.5" /> Risk Register
        </button>
      </div>
    </div>
  );
}

export default function ComplianceHub() {
  const [view, setView] = useState<View | "dashboard">("dashboard");
  const [showOnboarding, setShowOnboarding] = useState(() => {
    if (typeof window !== "undefined") {
      return !localStorage.getItem("compliance-onboarded");
    }
    return false;
  });
  const activeColor = view === "dashboard" ? "#6366f1" : (FRAMEWORK_COLORS[view as View] ?? "#22c55e");

  const handleOnboardingComplete = () => {
    localStorage.setItem("compliance-onboarded", "true");
    setShowOnboarding(false);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      {showOnboarding && <OnboardingWizard onComplete={handleOnboardingComplete} />}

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

      {/* Dashboard back button + tab navigation */}
      {view !== "dashboard" && (
        <button
          onClick={() => setView("dashboard")}
          className="flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
        >
          <ChevronRight className="w-3.5 h-3.5 rotate-180" /> Back to Dashboard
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
        {view === "dashboard" && <SummaryDashboard onNavigate={(v) => setView(v)} />}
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
