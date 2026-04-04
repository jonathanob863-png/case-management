import { useState } from "react";
import { Database, Globe, Users, Building2 } from "lucide-react";
import EntityRegister from "./EntityRegister";
import CountryRiskRegister from "./CountryRiskRegister";
import SubjectMonitoring from "./SubjectMonitoring";

type View = "entities" | "country-risk" | "subject-monitoring";

const NAV_ITEMS: Array<{ id: View; label: string; icon: React.ReactNode; description: string }> = [
  {
    id: "entities",
    label: "Entity Register",
    icon: <Building2 className="w-4 h-4" />,
    description: "Companies, organisations, and legal entities under monitoring",
  },
  {
    id: "country-risk",
    label: "Country Risk Register",
    icon: <Globe className="w-4 h-4" />,
    description: "Country-level risk ratings, sanctions exposure, and geopolitical context",
  },
  {
    id: "subject-monitoring",
    label: "Subject Monitoring",
    icon: <Users className="w-4 h-4" />,
    description: "Individuals and subjects under active intelligence monitoring",
  },
];

export default function IntelRegisters() {
  const [view, setView] = useState<View>("entities");

  const current = NAV_ITEMS.find(n => n.id === view);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center"
          style={{ background: "rgba(30,144,255,0.15)", border: "1px solid rgba(30,144,255,0.3)" }}
        >
          <Database className="w-5 h-5" style={{ color: "var(--primary)" }} />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Intelligence Registers</h1>
          <p className="text-xs text-muted-foreground">
            {current?.description ?? "Entities, countries, and subjects under active intelligence monitoring"}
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
              background: view === item.id ? "rgba(30,144,255,0.15)" : "rgba(255,255,255,0.03)",
              border: view === item.id ? "1px solid rgba(30,144,255,0.3)" : "1px solid rgba(255,255,255,0.06)",
              color: view === item.id ? "#1e90ff" : "#94a3b8",
            }}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>

      {/* Summary stat bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {NAV_ITEMS.map(item => (
          <button
            key={item.id}
            onClick={() => setView(item.id)}
            className="rounded-xl p-4 text-left transition-all"
            style={{
              background: view === item.id ? "rgba(30,144,255,0.1)" : "rgba(255,255,255,0.03)",
              border: view === item.id ? "1px solid rgba(30,144,255,0.25)" : "1px solid rgba(255,255,255,0.06)",
            }}
          >
            <div className="flex items-center gap-2 mb-1">
              <span style={{ color: view === item.id ? "#1e90ff" : "#64748b" }}>{item.icon}</span>
              <span className="text-xs font-semibold" style={{ color: view === item.id ? "#e2e8f0" : "#64748b" }}>
                {item.label}
              </span>
            </div>
            <p className="text-xs" style={{ color: "#475569" }}>{item.description}</p>
          </button>
        ))}
      </div>

      {/* Content */}
      <div>
        {view === "entities" && <EntityRegister />}
        {view === "country-risk" && <CountryRiskRegister />}
        {view === "subject-monitoring" && <SubjectMonitoring />}
      </div>
    </div>
  );
}
