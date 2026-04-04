import { useAuth } from "@/_core/hooks/useAuth";
import {
  ArrowRight, Shield, BarChart2, FileText, Lock, Zap,
  Globe, Activity,
  ChevronRight, DollarSign, Scale,
  Radar, TrendingUp, Brain, FileSearch, Target,
  Bell
} from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";

/* ─── Service Lines ────────────────────────────────────────────────────────── */
const SERVICE_LINES = [
  {
    icon: Radar,
    title: "RAZOR Intelligence",
    description: "Real-time OSINT monitoring with AI-powered threat classification, geo-mapping, and automated escalation workflows across global data sources.",
    color: "#ef4444",
    features: ["Live OSINT Feed", "AI Threat Classification", "Automated Escalation"],
  },
  {
    icon: Shield,
    title: "Executive Protection",
    description: "Comprehensive executive risk profiles, online risk assessment, cadence monitoring, and proactive threat intelligence for high-profile individuals.",
    color: "#8b5cf6",
    features: ["Risk Profiles", "Online Risk Assessment", "Cadence Monitoring"],
  },
  {
    icon: DollarSign,
    title: "Financial Intelligence",
    description: "Financial crime investigation, cryptocurrency tracing, KYC/AML screening, sanctions checking, and regulatory compliance workflows.",
    color: "#10b981",
    features: ["FinCrime Analysis", "Crypto Tracing", "KYC/AML Screening"],
  },
  {
    icon: FileSearch,
    title: "Investigations",
    description: "End-to-end investigation management — HR, supply chain, due diligence, entity analysis, and subject monitoring with full audit trail.",
    color: "#f59e0b",
    features: ["Case Management", "Entity Analysis", "Due Diligence"],
  },
  {
    icon: Scale,
    title: "Compliance & Governance",
    description: "ISO 27001 audit tracking, GDPR data protection, MCA/RCSA attestation, AI governance, and automated periodic review scheduling.",
    color: "#06b6d4",
    features: ["ISO Audit Tracker", "GDPR Compliance", "AI Governance"],
  },
  {
    icon: BarChart2,
    title: "Operations & Analytics",
    description: "Team capacity planning, workload distribution, hours tracking, scorecard analytics, and automated weekly report generation.",
    color: "#3b82f6",
    features: ["Capacity Planning", "Scorecard Analytics", "Automated Reports"],
  },
];

/* ─── Capabilities ─────────────────────────────────────────────────────────── */
const CAPABILITIES = [
  { icon: Brain,        title: "AI-Powered Analysis",       desc: "Automated threat classification, entity extraction, and intelligent case summarisation." },
  { icon: Activity,     title: "Real-Time Monitoring",      desc: "Continuous OSINT ingestion across news, social media, dark web, and regulatory sources." },
  { icon: Target,       title: "Automated Escalation",      desc: "Severity-based triage with configurable notification rules and assignment workflows." },
  { icon: FileText,     title: "Report Generation",         desc: "One-click investigation reports, risk assessments, and compliance documentation." },
  { icon: Lock,         title: "Enterprise Security",       desc: "Role-based access control, AES-256 PII encryption, full audit trail, and GDPR data gates." },
  { icon: Globe,        title: "Global Coverage",           desc: "Multi-region support with localised public holidays, country risk registers, and geo-intelligence." },
  { icon: TrendingUp,   title: "Operational Intelligence",  desc: "KPI scorecards, capacity planning, trend analysis, and automated weekly summaries." },
  { icon: Bell,         title: "Smart Notifications",       desc: "Configurable alert rules, @mention notifications, SLA breach warnings, and escalation alerts." },
];

/* ─── Stats ────────────────────────────────────────────────────────────────── */
const STATS = [
  { value: "9",    label: "Workspaces" },
  { value: "100+", label: "Modules" },
  { value: "AI",   label: "Powered Analysis" },
  { value: "24/7", label: "Monitoring" },
];

/* ─── Built For ────────────────────────────────────────────────────────────── */
const BUILT_FOR = [
  "Corporate Security",
  "Intelligence Teams",
  "Due Diligence",
  "Compliance & Risk",
  "Executive Protection",
  "Financial Crime",
  "Law Enforcement",
  "Consulting Firms",
];

export default function Landing() {
  const [, setLocation] = useLocation();
  const { user, loading } = useAuth();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const isAuthenticated = !loading && !!user;

  const handleSignIn = () => {
    window.location.href = "/login";
  };

  const handleGoToDashboard = () => {
    const role = (user as any)?.role ?? "user";
    if (role === "requester" || role === "user") {
      setLocation("/request-portal");
    } else {
      setLocation("/hub");
    }
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ fontFamily: "'Inter', sans-serif" }}>

      {/* ── Sticky Nav ──────────────────────────────────────────────────────── */}
      <header
        className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 sm:px-12 py-4 transition-all duration-300"
        style={{
          background: scrolled ? "rgba(12,18,32,0.95)" : "transparent",
          backdropFilter: scrolled ? "blur(16px)" : "none",
          borderBottom: scrolled ? "1px solid rgba(255,255,255,0.06)" : "1px solid transparent",
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="flex items-center justify-center w-8 h-8 rounded-lg"
            style={{ background: "linear-gradient(135deg, #1d4ed8, #0891b2)" }}
          >
            <Shield className="w-4 h-4 text-white" />
          </div>
          <span
            className="text-sm font-bold tracking-[0.2em]"
            style={{ fontFamily: "'Sora', sans-serif", color: "#e2e8f0" }}
          >
            TRIVERACORE
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-8">
          <a href="#platform" className="text-xs font-medium tracking-wide" style={{ color: "#94a3b8" }}>Platform</a>
          <a href="#services" className="text-xs font-medium tracking-wide" style={{ color: "#94a3b8" }}>Services</a>
          <a href="#capabilities" className="text-xs font-medium tracking-wide" style={{ color: "#94a3b8" }}>Capabilities</a>
        </nav>

        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <button
              onClick={handleGoToDashboard}
              className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-all"
              style={{
                background: "linear-gradient(135deg, #1d4ed8, #0891b2)",
                color: "#fff",
                boxShadow: "0 0 20px rgba(37,99,235,0.25)",
              }}
            >
              Go to Dashboard <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              onClick={handleSignIn}
              className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-all"
              style={{
                background: "linear-gradient(135deg, #1d4ed8, #0891b2)",
                color: "#fff",
                boxShadow: "0 0 20px rgba(37,99,235,0.25)",
              }}
            >
              Access Platform <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* ── Hero ────────────────────────────────────────────────────────────── */}
      <section
        className="relative flex flex-col items-center justify-center text-center px-6 pt-32 pb-24 sm:pt-40 sm:pb-32"
        style={{
          background: "linear-gradient(170deg, #0c1220 0%, #111827 50%, #0f172a 100%)",
          minHeight: "90vh",
        }}
      >
        {/* Subtle grid */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: "linear-gradient(rgba(255,255,255,0.015) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.015) 1px, transparent 1px)",
            backgroundSize: "60px 60px",
          }}
        />
        {/* Ambient glow */}
        <div className="absolute pointer-events-none" style={{ top: "-10%", left: "10%", width: 600, height: 600, borderRadius: "50%", background: "radial-gradient(circle, rgba(37,99,235,0.08) 0%, transparent 60%)" }} />
        <div className="absolute pointer-events-none" style={{ bottom: "0", right: "10%", width: 500, height: 500, borderRadius: "50%", background: "radial-gradient(circle, rgba(8,145,178,0.06) 0%, transparent 60%)" }} />

        <div className="relative z-10 max-w-4xl mx-auto">
          {/* Badge */}
          <div
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium mb-10"
            style={{ background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)", color: "#60a5fa" }}
          >
            <Zap className="w-3 h-3" />
            Intelligence Operations Platform
          </div>

          <h1
            className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-bold mb-8 leading-[1.1]"
            style={{ fontFamily: "'Sora', sans-serif" }}
          >
            <span style={{ color: "#f1f5f9" }}>
              Real-Time Intelligence.
            </span>
            <br />
            <span style={{ color: "#f1f5f9" }}>
              Decisive
            </span>{" "}
            <span style={{ background: "linear-gradient(90deg, #3b82f6, #06b6d4)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
              Action.
            </span>
          </h1>

          <p className="text-base sm:text-lg max-w-2xl mx-auto leading-relaxed mb-12" style={{ color: "#94a3b8" }}>
            TriveraCore is the unified operations platform for intelligence, investigations,
            executive protection, and compliance teams. From first signal to risk-prioritised action.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 items-center justify-center">
            <button
              onClick={isAuthenticated ? handleGoToDashboard : handleSignIn}
              className="flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-semibold transition-all"
              style={{
                background: "linear-gradient(135deg, #1d4ed8, #0891b2)",
                color: "#fff",
                boxShadow: "0 4px 30px rgba(37,99,235,0.3)",
              }}
            >
              {isAuthenticated ? "Go to Dashboard" : "Access Platform"} <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLocation("/demo")}
              className="flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-medium transition-all"
              style={{ color: "#94a3b8", border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.03)" }}
            >
              Explore Demo <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Stats */}
          <div className="flex flex-wrap justify-center gap-12 mt-20">
            {STATS.map(s => (
              <div key={s.label} className="text-center">
                <div className="text-3xl font-bold" style={{ fontFamily: "'Sora', sans-serif", color: "#f1f5f9" }}>{s.value}</div>
                <div className="text-xs mt-1 font-medium tracking-wide" style={{ color: "#64748b" }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Gradient fade to white */}
        <div className="absolute bottom-0 left-0 right-0 h-32" style={{ background: "linear-gradient(to bottom, transparent, #ffffff)" }} />
      </section>

      {/* ── Built For ───────────────────────────────────────────────────────── */}
      <section className="py-16 px-6 sm:px-12" style={{ background: "#ffffff" }}>
        <div className="max-w-5xl mx-auto text-center">
          <p className="text-xs font-semibold tracking-[0.2em] mb-8" style={{ color: "#94a3b8" }}>
            BUILT FOR
          </p>
          <div className="flex flex-wrap justify-center gap-x-10 gap-y-4">
            {BUILT_FOR.map(item => (
              <span key={item} className="text-sm font-medium" style={{ color: "#475569" }}>
                {item}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Service Lines ───────────────────────────────────────────────────── */}
      <section id="services" className="py-24 px-6 sm:px-12" style={{ background: "#f8fafc" }}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-xs font-semibold tracking-[0.2em] mb-3" style={{ color: "#3b82f6" }}>
              SERVICE LINES
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold mb-4" style={{ fontFamily: "'Sora', sans-serif", color: "#0f172a" }}>
              Six integrated workspaces.
              <br />
              One platform.
            </h2>
            <p className="text-base max-w-xl mx-auto" style={{ color: "#64748b" }}>
              Each workspace is a self-contained environment with its own tools, reports, and search — purpose-built for how your team actually works.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {SERVICE_LINES.map(service => {
              const Icon = service.icon;
              return (
                <div
                  key={service.title}
                  className="group rounded-2xl p-7 transition-all duration-300"
                  style={{
                    background: "#ffffff",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center mb-5"
                    style={{ background: `${service.color}12`, border: `1px solid ${service.color}25` }}
                  >
                    <Icon className="w-5 h-5" style={{ color: service.color }} />
                  </div>
                  <h3 className="text-lg font-bold mb-3" style={{ fontFamily: "'Sora', sans-serif", color: "#0f172a" }}>
                    {service.title}
                  </h3>
                  <p className="text-sm leading-relaxed mb-5" style={{ color: "#64748b" }}>
                    {service.description}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {service.features.map(f => (
                      <span
                        key={f}
                        className="text-xs px-2.5 py-1 rounded-full font-medium"
                        style={{ background: `${service.color}0a`, color: service.color, border: `1px solid ${service.color}20` }}
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Platform Statement ──────────────────────────────────────────────── */}
      <section id="platform" className="py-24 px-6 sm:px-12" style={{ background: "#0f172a" }}>
        <div className="max-w-4xl mx-auto text-center">
          <div className="w-1 h-10 mx-auto mb-8 rounded-full" style={{ background: "linear-gradient(to bottom, #3b82f6, #06b6d4)" }} />
          <h2
            className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-relaxed"
            style={{ fontFamily: "'Sora', sans-serif", color: "#e2e8f0" }}
          >
            From the operations centre to the boardroom — TriveraCore delivers the intelligence
            infrastructure your team needs to protect what matters most.
          </h2>
        </div>
      </section>

      {/* ── Capabilities ────────────────────────────────────────────────────── */}
      <section id="capabilities" className="py-24 px-6 sm:px-12" style={{ background: "#ffffff" }}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-xs font-semibold tracking-[0.2em] mb-3" style={{ color: "#3b82f6" }}>
              CAPABILITIES
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold mb-4" style={{ fontFamily: "'Sora', sans-serif", color: "#0f172a" }}>
              Built for intelligence operations
            </h2>
            <p className="text-base max-w-xl mx-auto" style={{ color: "#64748b" }}>
              Enterprise-grade tools designed for teams that need accuracy, speed, and accountability.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {CAPABILITIES.map(cap => {
              const Icon = cap.icon;
              return (
                <div key={cap.title} className="p-6">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center mb-4"
                    style={{ background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.15)" }}
                  >
                    <Icon className="w-5 h-5" style={{ color: "#3b82f6" }} />
                  </div>
                  <h3 className="text-sm font-bold mb-2" style={{ color: "#0f172a" }}>{cap.title}</h3>
                  <p className="text-xs leading-relaxed" style={{ color: "#64748b" }}>{cap.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── CTA Section ─────────────────────────────────────────────────────── */}
      <section className="py-24 px-6 sm:px-12" style={{ background: "#f8fafc" }}>
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-bold mb-6" style={{ fontFamily: "'Sora', sans-serif", color: "#0f172a" }}>
            Ready to transform your operations?
          </h2>
          <p className="text-base mb-10" style={{ color: "#64748b" }}>
            Access the full platform — case management, RAZOR intelligence, executive protection,
            financial investigations, compliance, and more.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-center">
            <button
              onClick={isAuthenticated ? handleGoToDashboard : handleSignIn}
              className="flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-semibold transition-all"
              style={{
                background: "linear-gradient(135deg, #1d4ed8, #0891b2)",
                color: "#fff",
                boxShadow: "0 4px 30px rgba(37,99,235,0.25)",
              }}
            >
              {isAuthenticated ? "Go to Dashboard" : "Access Platform"} <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLocation("/demo")}
              className="flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-medium"
              style={{ color: "#475569", border: "1px solid #e2e8f0" }}
            >
              Explore Demo <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────────────────────── */}
      <footer className="py-12 px-6 sm:px-12" style={{ background: "#0f172a", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row items-start justify-between gap-10 mb-10">
            {/* Brand */}
            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "linear-gradient(135deg, #1d4ed8, #0891b2)" }}>
                  <Shield className="w-3.5 h-3.5 text-white" />
                </div>
                <span className="text-sm font-bold tracking-[0.18em]" style={{ fontFamily: "'Sora', sans-serif", color: "#e2e8f0" }}>
                  TRIVERACORE
                </span>
              </div>
              <p className="text-xs max-w-xs" style={{ color: "#64748b" }}>
                Unified intelligence operations platform for corporate security, investigations, and compliance teams.
              </p>
            </div>

            {/* Links */}
            <div className="flex gap-16">
              <div>
                <p className="text-xs font-semibold tracking-wide mb-3" style={{ color: "#94a3b8" }}>Platform</p>
                <ul className="space-y-2">
                  <li><a href="#services" className="text-xs" style={{ color: "#64748b" }}>Service Lines</a></li>
                  <li><a href="#capabilities" className="text-xs" style={{ color: "#64748b" }}>Capabilities</a></li>
                  <li><button onClick={() => setLocation("/demo")} className="text-xs" style={{ color: "#64748b", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Demo</button></li>
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold tracking-wide mb-3" style={{ color: "#94a3b8" }}>Access</p>
                <ul className="space-y-2">
                  <li><button onClick={isAuthenticated ? handleGoToDashboard : handleSignIn} className="text-xs" style={{ color: "#64748b", background: "none", border: "none", cursor: "pointer", padding: 0 }}>{isAuthenticated ? "Dashboard" : "Sign In"}</button></li>
                  <li><button onClick={() => setLocation("/request-status")} className="text-xs" style={{ color: "#64748b", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Request Status</button></li>
                </ul>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-8" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
            <div className="flex items-center gap-2 text-xs" style={{ color: "#475569" }}>
              <Lock className="w-3 h-3" />
              Secured Access · End-to-End Encryption
            </div>
            <div className="text-xs" style={{ color: "#475569" }}>
              © {new Date().getFullYear()} TriveraCore — Confidential
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
