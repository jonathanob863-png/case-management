import { useState } from "react";
import { Shield, FileCheck, AlertTriangle, Calendar, ClipboardCheck, ShieldCheck, FileText, Settings } from "lucide-react";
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

      {/* Tab navigation — grouped */}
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
                    <button
                      key={item.id}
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
