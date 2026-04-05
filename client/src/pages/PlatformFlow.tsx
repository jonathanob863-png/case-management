import { useLocation } from "wouter";
import { TcBadge } from "@/components/TcBadge";
import {
  ArrowRight, ArrowLeft, Briefcase, Radar, FileSearch, Shield, DollarSign,
  Scale, BarChart2, BookOpen, Settings, Bot, Brain, Lock, Globe,
  Activity, Target, Building2, Crosshair, Users, ChevronRight,
  Zap, Network, GitBranch, ArrowDown, ArrowUpRight, CircleDot
} from "lucide-react";
import { useState, useCallback, useRef, useEffect } from "react";

/* ─── Platform Modules ────────────────────────────────────────────────────── */
const CORE_MODULES = {
  signal: {
    id: "signal",
    label: "Signal Detection",
    icon: Radar,
    color: "#ef4444",
    description: "RAZOR Intelligence monitors OSINT feeds 24/7. Sentinel AI auto-classifies every entry by severity. Watchlists flag persons of interest. Shift briefs hand over context between teams.",
    outputs: ["cases", "investigations", "exec_protection"],
    layer: 0,
  },
  service_request: {
    id: "service_request",
    label: "Service Request",
    icon: Zap,
    color: "#f59e0b",
    description: "External or internal requests arrive through the Request Portal. GDPR checks, approval workflows, and auto-assignment route work to the right team with full audit trail.",
    outputs: ["cases"],
    layer: 0,
  },
  cases: {
    id: "cases",
    label: "Case Management",
    icon: Briefcase,
    color: "#3b82f6",
    description: "End-to-end case lifecycle. Supervisors assign templated work, analysts execute with AI writing assistance, deliver via chat or email, record time, and close. Reports auto-archive with GDPR retention flagging.",
    outputs: ["investigations", "financial", "exec_protection", "compliance", "projects"],
    layer: 1,
  },
  investigations: {
    id: "investigations",
    label: "Investigations",
    icon: FileSearch,
    color: "#f59e0b",
    description: "Specialised workspaces for HR misconduct, supply chain, and background checks. 5 W's evidence framework, entity graph mapping, country risk registers, and AI-assisted report generation.",
    outputs: ["compliance", "reporting"],
    layer: 2,
  },
  financial: {
    id: "financial",
    label: "Financial Intelligence",
    icon: DollarSign,
    color: "#10b981",
    description: "Automated PEP & sanctions screening, KYC/AML profiles, cryptocurrency tracing, and MLRO-ready reports with AI-assisted narratives and risk scoring.",
    outputs: ["compliance", "reporting"],
    layer: 2,
  },
  exec_protection: {
    id: "exec_protection",
    label: "Executive Protection",
    icon: Shield,
    color: "#8b5cf6",
    description: "Monitor executive digital footprints. Track online risk profiles, social media exposure, data broker listings, and impersonation attempts. AI-generated risk scores with remediation tracking.",
    outputs: ["compliance", "reporting"],
    layer: 2,
  },
  projects: {
    id: "projects",
    label: "Project Dashboard",
    icon: GitBranch,
    color: "#06b6d4",
    description: "Operational project management with Kanban board. Pre-built templates for T&D, Audits, Reviews, SOPs, Process Improvements, Compliance, and Training. Cases auto-populate projects.",
    outputs: ["reporting"],
    layer: 2,
  },
  compliance: {
    id: "compliance",
    label: "Compliance & Governance",
    icon: Scale,
    color: "#06b6d4",
    description: "GDPR data protection, ISO 27001 audit tracking, AI model governance with Red Teaming, and MCA/RCSA management control attestation. Every action is tracked and auditable.",
    outputs: ["reporting"],
    layer: 3,
  },
  reporting: {
    id: "reporting",
    label: "Operations & Reporting",
    icon: BarChart2,
    color: "#3b82f6",
    description: "Workload distribution, hours tracking, scorecard analytics, AI-powered weekly recaps, and automated report generation. Built for managers who need visibility across all workspaces.",
    outputs: ["knowledge"],
    layer: 3,
  },
  knowledge: {
    id: "knowledge",
    label: "Knowledge & Training",
    icon: BookOpen,
    color: "#ec4899",
    description: "SOPs, training modules, onboarding curriculum, and AI-powered SOP Bot. Every module has a corresponding SOP. All downloadable. The knowledge base feeds back into every workspace.",
    outputs: [],
    layer: 4,
  },
};

/* ─── Cross-cutting capabilities ──────────────────────────────────────────── */
const CROSS_CUTTING = [
  { icon: Bot, label: "AI Assistant", desc: "Available on every page for guidance, writing, and navigation" },
  { icon: Brain, label: "AI Writing", desc: "Draft, improve, summarise report sections with pluggable LLM" },
  { icon: Lock, label: "Auto-Archive", desc: "Cases close → reports archive → GDPR retention flags deletion dates" },
  { icon: Activity, label: "Audit Trail", desc: "Every action tracked: logins, edits, escalations, config changes" },
  { icon: Building2, label: "Multi-Tenant", desc: "Tenant isolation, per-client billing, AI limits, workspace config" },
  { icon: Globe, label: "Global Coverage", desc: "Multi-region with localised holidays, country risk, geo-intelligence" },
  { icon: Crosshair, label: "AI Red Teaming", desc: "8 adversarial scenarios test AI models for security vulnerabilities" },
  { icon: Target, label: "Escalation Engine", desc: "Severity-based triage with in-app, Slack, and Teams notifications" },
];

/* ─── Layer labels ────────────────────────────────────────────────────────── */
const LAYER_LABELS = [
  "Intake & Detection",
  "Case Assignment",
  "Investigation & Analysis",
  "Governance & Reporting",
  "Knowledge & Continuous Improvement",
];

type ModuleKey = keyof typeof CORE_MODULES;

export default function PlatformFlow() {
  const [, setLocation] = useLocation();
  const [selectedModule, setSelectedModule] = useState<ModuleKey | null>(null);
  const [hoveredModule, setHoveredModule] = useState<ModuleKey | null>(null);

  const modulesByLayer: Record<number, ModuleKey[]> = {};
  Object.entries(CORE_MODULES).forEach(([key, mod]) => {
    if (!modulesByLayer[mod.layer]) modulesByLayer[mod.layer] = [];
    modulesByLayer[mod.layer].push(key as ModuleKey);
  });

  const isConnected = useCallback((moduleKey: ModuleKey) => {
    if (!hoveredModule) return true;
    if (moduleKey === hoveredModule) return true;
    const hovered = CORE_MODULES[hoveredModule];
    if ((hovered.outputs as string[]).includes(moduleKey)) return true;
    // Check if this module outputs to hovered
    const mod = CORE_MODULES[moduleKey];
    if ((mod.outputs as string[]).includes(hoveredModule)) return true;
    return false;
  }, [hoveredModule]);

  const selected = selectedModule ? CORE_MODULES[selectedModule] : null;

  return (
    <div className="min-h-screen" style={{ background: "#060a12" }}>
      {/* Nav */}
      <header className="flex items-center justify-between px-6 sm:px-12 py-4" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="flex items-center gap-3">
          <TcBadge size={28} />
          <span className="text-sm font-bold tracking-[0.18em]" style={{ color: "#e2e8f0" }}>
            TRIVERACORE
          </span>
        </div>
        <button
          onClick={() => setLocation("/")}
          className="flex items-center gap-2 text-xs font-medium"
          style={{ color: "#94a3b8" }}
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
        </button>
      </header>

      {/* Hero */}
      <section className="px-6 sm:px-12 pt-16 pb-8 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium mb-6"
          style={{ background: "rgba(5,150,105,0.08)", border: "1px solid rgba(5,150,105,0.2)", color: "#34d399" }}>
          <Network className="w-3 h-3" />
          Platform Architecture
        </div>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-4" style={{ color: "#f1f5f9" }}>
          How TriveraCore Works
        </h1>
        <p className="text-base max-w-2xl mx-auto" style={{ color: "#94a3b8" }}>
          From signal detection to knowledge management — every module connects to create a unified intelligence operations flow. Click any module to explore.
        </p>
      </section>

      {/* Flow Diagram */}
      <section className="px-4 sm:px-8 lg:px-16 pb-12">
        <div className="max-w-6xl mx-auto">
          {Object.keys(modulesByLayer).sort().map((layerStr) => {
            const layer = Number(layerStr);
            const modules = modulesByLayer[layer];
            return (
              <div key={layer} className="mb-2">
                {/* Layer label */}
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex items-center justify-center w-7 h-7 rounded-full text-[10px] font-bold"
                    style={{ background: "rgba(16,185,129,0.12)", color: "#34d399", border: "1px solid rgba(16,185,129,0.25)" }}>
                    {layer + 1}
                  </div>
                  <span className="text-xs font-semibold tracking-[0.15em] uppercase" style={{ color: "#64748b" }}>
                    {LAYER_LABELS[layer]}
                  </span>
                  <div className="flex-1 h-px" style={{ background: "rgba(255,255,255,0.06)" }} />
                </div>

                {/* Module cards */}
                <div className={`grid gap-4 mb-4 ${
                  modules.length === 1 ? "grid-cols-1 max-w-md mx-auto" :
                  modules.length === 2 ? "grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto" :
                  modules.length === 3 ? "grid-cols-1 sm:grid-cols-3" :
                  "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
                }`}>
                  {modules.map(key => {
                    const mod = CORE_MODULES[key];
                    const Icon = mod.icon;
                    const isSelected = selectedModule === key;
                    const connected = isConnected(key);
                    return (
                      <div
                        key={key}
                        className="rounded-xl p-5 cursor-pointer transition-all duration-200"
                        style={{
                          background: isSelected ? `${mod.color}15` : "rgba(255,255,255,0.03)",
                          border: isSelected ? `2px solid ${mod.color}` : "1px solid rgba(255,255,255,0.08)",
                          opacity: connected ? 1 : 0.3,
                          transform: isSelected ? "scale(1.02)" : "scale(1)",
                        }}
                        onClick={() => setSelectedModule(isSelected ? null : key)}
                        onMouseEnter={() => setHoveredModule(key)}
                        onMouseLeave={() => setHoveredModule(null)}
                      >
                        <div className="flex items-start gap-3 mb-3">
                          <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{ background: `${mod.color}15`, border: `1px solid ${mod.color}30` }}>
                            <Icon className="w-4.5 h-4.5" style={{ color: mod.color }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="text-sm font-semibold truncate" style={{ color: "#f1f5f9" }}>
                              {mod.label}
                            </h3>
                            {mod.outputs.length > 0 && (
                              <div className="flex items-center gap-1 mt-1">
                                <ArrowUpRight className="w-3 h-3" style={{ color: "#64748b" }} />
                                <span className="text-[10px]" style={{ color: "#64748b" }}>
                                  → {mod.outputs.map(o => CORE_MODULES[o as ModuleKey]?.label).filter(Boolean).join(", ")}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                        {isSelected && (
                          <p className="text-xs leading-relaxed mt-2" style={{ color: "#94a3b8" }}>
                            {mod.description}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Flow arrows between layers */}
                {layer < 4 && (
                  <div className="flex justify-center py-2">
                    <div className="flex items-center gap-2">
                      <div className="w-px h-6" style={{ background: "rgba(16,185,129,0.3)" }} />
                      <ArrowDown className="w-4 h-4" style={{ color: "rgba(16,185,129,0.4)" }} />
                      <div className="w-px h-6" style={{ background: "rgba(16,185,129,0.3)" }} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Selected Module Detail */}
      {selected && (
        <section className="px-6 sm:px-12 pb-16">
          <div className="max-w-4xl mx-auto rounded-2xl p-8" style={{ background: `${selected.color}08`, border: `1px solid ${selected.color}20` }}>
            <div className="flex items-start gap-4 mb-6">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: `${selected.color}15`, border: `1px solid ${selected.color}30` }}>
                <selected.icon className="w-6 h-6" style={{ color: selected.color }} />
              </div>
              <div>
                <h2 className="text-xl font-bold mb-1" style={{ color: "#f1f5f9" }}>{selected.label}</h2>
                <span className="text-xs font-medium px-2 py-0.5 rounded-full"
                  style={{ background: `${selected.color}15`, color: selected.color, border: `1px solid ${selected.color}25` }}>
                  Layer {selected.layer + 1}: {LAYER_LABELS[selected.layer]}
                </span>
              </div>
            </div>
            <p className="text-sm leading-relaxed mb-6" style={{ color: "#94a3b8" }}>
              {selected.description}
            </p>
            {selected.outputs.length > 0 && (
              <div>
                <p className="text-xs font-semibold tracking-wide mb-3" style={{ color: "#64748b" }}>FEEDS INTO</p>
                <div className="flex flex-wrap gap-2">
                  {selected.outputs.map(outKey => {
                    const outMod = CORE_MODULES[outKey as ModuleKey];
                    if (!outMod) return null;
                    const OutIcon = outMod.icon;
                    return (
                      <button
                        key={outKey}
                        onClick={() => setSelectedModule(outKey as ModuleKey)}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                        style={{ background: `${outMod.color}10`, color: outMod.color, border: `1px solid ${outMod.color}20` }}
                      >
                        <OutIcon className="w-3.5 h-3.5" />
                        {outMod.label}
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Cross-Cutting Capabilities */}
      <section className="px-6 sm:px-12 pb-20">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold tracking-[0.2em] mb-3" style={{ color: "#10b981" }}>
              PLATFORM-WIDE
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold mb-3" style={{ color: "#f1f5f9" }}>
              Cross-Cutting Capabilities
            </h2>
            <p className="text-sm max-w-xl mx-auto" style={{ color: "#64748b" }}>
              These capabilities are embedded across every layer — not bolted on, but deeply integrated into the platform fabric.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {CROSS_CUTTING.map(cap => {
              const Icon = cap.icon;
              return (
                <div key={cap.label} className="rounded-xl p-4 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center mx-auto mb-3"
                    style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.15)" }}>
                    <Icon className="w-5 h-5" style={{ color: "#10b981" }} />
                  </div>
                  <h3 className="text-xs font-semibold mb-1" style={{ color: "#f1f5f9" }}>{cap.label}</h3>
                  <p className="text-[10px] leading-relaxed" style={{ color: "#64748b" }}>{cap.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 sm:px-12 pb-20">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-2xl sm:text-3xl font-bold mb-4" style={{ color: "#f1f5f9" }}>
            See it in action
          </h2>
          <p className="text-sm mb-8" style={{ color: "#94a3b8" }}>
            Explore the interactive demo or get in touch for a personalised walkthrough.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-center">
            <button
              onClick={() => setLocation("/demo")}
              className="flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-semibold transition-all"
              style={{ background: "linear-gradient(135deg, #059669, #0d9488)", color: "#fff", boxShadow: "0 4px 30px rgba(5,150,105,0.25)" }}
            >
              Interactive Demo <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLocation("/")}
              className="flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-medium"
              style={{ color: "#94a3b8", border: "1px solid rgba(255,255,255,0.1)" }}
            >
              Back to Home <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-6 sm:px-12 text-center" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="flex items-center justify-center gap-2 text-xs" style={{ color: "#475569" }}>
          <Lock className="w-3 h-3" />
          © {new Date().getFullYear()} TriveraCore — Confidential
        </div>
      </footer>
    </div>
  );
}
