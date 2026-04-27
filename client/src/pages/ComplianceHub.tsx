import { useState, useRef, useEffect } from "react";
import { Shield, FileCheck, AlertTriangle, Calendar, ClipboardCheck, ShieldCheck, FileText, Settings, Info } from "lucide-react";
import GdprBreachRegister from "./GdprBreachRegister";
import GdprComplianceDashboard from "./GdprComplianceDashboard";
import IsoAuditTracker from "./IsoAuditTracker";
import PeriodicReviews from "./PeriodicReviews";
import RiskAssessment from "./RiskAssessment";
import NistAudit from "./NistAudit";
import SoxAudit from "./SoxAudit";
import ItilAudit from "./ItilAudit";
import Soc2Audit from "./Soc2Audit";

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

/* ── Tooltip component ── */
function InfoTooltip({ viewId }: { viewId: View }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const desc = MODULE_DESCRIPTIONS[viewId];

  const handleMouseEnter = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setOpen(true), 200);
  };

  const handleMouseLeave = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setOpen(false), 300);
  };

  return (
    <div ref={ref} className="relative inline-flex" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      <button
        onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
        className="inline-flex items-center justify-center w-4 h-4 rounded-full transition-colors"
        style={{
          background: open ? "rgba(99,102,241,0.2)" : "rgba(255,255,255,0.08)",
          border: open ? "1px solid rgba(99,102,241,0.4)" : "1px solid rgba(255,255,255,0.1)",
        }}
        aria-label={`Info about ${desc.title}`}
      >
        <Info className="w-2.5 h-2.5" style={{ color: open ? "#818cf8" : "#6b7280" }} />
      </button>

      {open && (
        <div
          className="absolute z-50 left-1/2 -translate-x-1/2 mt-1 top-full"
          style={{
            width: 320,
            background: "rgba(15,15,25,0.97)",
            border: "1px solid rgba(99,102,241,0.25)",
            borderRadius: 12,
            padding: "14px 16px",
            boxShadow: "0 8px 32px rgba(0,0,0,0.5), 0 0 0 1px rgba(99,102,241,0.1)",
            backdropFilter: "blur(12px)",
          }}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {/* Arrow */}
          <div
            style={{
              position: "absolute",
              top: -6,
              left: "50%",
              transform: "translateX(-50%) rotate(45deg)",
              width: 12,
              height: 12,
              background: "rgba(15,15,25,0.97)",
              borderTop: "1px solid rgba(99,102,241,0.25)",
              borderLeft: "1px solid rgba(99,102,241,0.25)",
            }}
          />

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div
                className="w-6 h-6 rounded-md flex items-center justify-center"
                style={{ background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.3)" }}
              >
                <Info className="w-3.5 h-3.5" style={{ color: "#818cf8" }} />
              </div>
              <span className="text-sm font-semibold text-white">{desc.title}</span>
            </div>

            <p className="text-xs font-medium" style={{ color: "#a5b4fc", lineHeight: 1.5 }}>
              {desc.summary}
            </p>

            <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: 8 }}>
              <p className="text-xs" style={{ color: "#9ca3af", lineHeight: 1.6 }}>
                {desc.details}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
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

export default function ComplianceHub() {
  const [view, setView] = useState<View>("gdpr-compliance");
  const activeColor = FRAMEWORK_COLORS[view] ?? "#22c55e";

  return (
    <div className="max-w-7xl mx-auto space-y-4">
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

      {/* Tab navigation — grouped with info tooltips */}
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

      {/* Content */}
      <div>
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
