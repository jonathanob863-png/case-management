import { useState } from "react";
import { Shield, FileCheck, AlertTriangle, Calendar, ClipboardCheck } from "lucide-react";
import GdprBreachRegister from "./GdprBreachRegister";
import GdprComplianceDashboard from "./GdprComplianceDashboard";
import IsoAuditTracker from "./IsoAuditTracker";
import PeriodicReviews from "./PeriodicReviews";
import RiskAssessment from "./RiskAssessment";

type View = "gdpr-breach" | "gdpr-compliance" | "iso-audit" | "periodic-reviews" | "risk-assessment";

const NAV_ITEMS: Array<{ id: View; label: string; icon: React.ReactNode }> = [
  { id: "gdpr-breach", label: "GDPR Breach Register", icon: <AlertTriangle className="w-4 h-4" /> },
  { id: "gdpr-compliance", label: "GDPR Compliance", icon: <Shield className="w-4 h-4" /> },
  { id: "iso-audit", label: "ISO Audit Tracker", icon: <FileCheck className="w-4 h-4" /> },
  { id: "periodic-reviews", label: "Periodic Reviews", icon: <Calendar className="w-4 h-4" /> },
  { id: "risk-assessment", label: "Risk Assessment", icon: <ClipboardCheck className="w-4 h-4" /> },
];

export default function ComplianceHub() {
  const [view, setView] = useState<View>("gdpr-compliance");

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center"
          style={{ background: "rgba(34,197,94,0.15)", border: "1px solid rgba(34,197,94,0.3)" }}
        >
          <Shield className="w-5 h-5" style={{ color: "#22c55e" }} />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Compliance Hub</h1>
          <p className="text-xs text-muted-foreground">
            GDPR, ISO 27001, risk assessments, and periodic compliance reviews
          </p>
        </div>
      </div>

      {/* Tab navigation */}
      <div
        className="flex gap-2 overflow-x-auto pb-2"
        style={{ borderBottom: "1px solid rgba(255,255,255,0.08)" }}
      >
        {NAV_ITEMS.map(item => (
          <button
            key={item.id}
            onClick={() => setView(item.id)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap"
            style={{
              background: view === item.id ? "rgba(34,197,94,0.15)" : "rgba(255,255,255,0.03)",
              border: view === item.id ? "1px solid rgba(34,197,94,0.3)" : "1px solid rgba(255,255,255,0.06)",
              color: view === item.id ? "#22c55e" : "#94a3b8",
            }}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div>
        {view === "gdpr-breach" && <GdprBreachRegister />}
        {view === "gdpr-compliance" && <GdprComplianceDashboard />}
        {view === "iso-audit" && <IsoAuditTracker />}
        {view === "periodic-reviews" && <PeriodicReviews />}
        {view === "risk-assessment" && <RiskAssessment />}
      </div>
    </div>
  );
}
