import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { trpc } from "@/lib/trpc";
import {
  ArrowRight, Shield, Search, BarChart2, FileText, Lock, Zap,
  Eye, Globe, CheckSquare, Activity, Users, AlertTriangle,
  ChevronRight, Star
} from "lucide-react";
import { useEffect } from "react";
import { useLocation } from "wouter";

// ─── Feature grid data ────────────────────────────────────────────────────────
const FEATURES = [
  { icon: FileText,      label: "Case Management",       desc: "End-to-end case tracking with SLA monitoring, analyst workload, and full audit trail." },
  { icon: Eye,           label: "RAZOR Intelligence",    desc: "Live OSINT feed with AI threat classification, geo-mapping, and escalation workflow." },
  { icon: Search,        label: "Subject Monitoring",    desc: "Continuous open-source monitoring across news, social, and web for named subjects." },
  { icon: Globe,         label: "Country Risk",          desc: "Global risk register with regional threat scoring and automated periodic reviews." },
  { icon: CheckSquare,   label: "GDPR & ISO Compliance", desc: "Built-in GDPR data gates, breach register, and ISO 27001 audit tracker." },
  { icon: BarChart2,     label: "Operational Analytics", desc: "Scorecard, capacity planning, hours tracking, and automated weekly report generation." },
  { icon: AlertTriangle, label: "Escalation Engine",     desc: "Real-time escalation management with severity triage, assignment, and notification rules." },
  { icon: Activity,      label: "Service Requests",      desc: "Structured intake with GDPR confirmation, manager approval, and auto-case creation." },
];

const STATS = [
  { value: "9+",   label: "Intelligence modules" },
  { value: "GDPR", label: "Compliance built-in" },
  { value: "AI",   label: "Threat classification" },
  { value: "SSO",  label: "Secure access" },
];

const PORTAL_CARDS = [
  {
    id: "request",
    label: "TriveraCore Request",
    icon: FileText,
    accent: "#06b6d4",
    accentDim: "rgba(6,182,212,0.08)",
    accentBorder: "rgba(6,182,212,0.20)",
    title: "Submit a Request",
    description: "Raise intelligence or monitoring requests, track progress, and download completed reports.",
    features: ["Service request submission", "Request status tracking", "Completed report downloads"],
  },
  {
    id: "analyst",
    label: "TriveraCore Analyst",
    icon: Search,
    accent: "#2563eb",
    accentDim: "rgba(37,99,235,0.08)",
    accentBorder: "rgba(37,99,235,0.20)",
    title: "Intelligence Workspace",
    description: "Full suite of intelligence tools — case management, monitoring, RAZOR, ORP, IR, DDRS, and more.",
    features: ["Case management & reports", "Monitoring & RAZOR", "Intelligence analysis tools"],
  },
  {
    id: "manager",
    label: "TriveraCore Command",
    icon: BarChart2,
    accent: "#9c5fff",
    accentDim: "rgba(156,95,255,0.08)",
    accentBorder: "rgba(156,95,255,0.20)",
    title: "Command & Control",
    description: "Full platform visibility — approve requests, review scorecards, manage capacity, and oversee compliance.",
    features: ["Approval queue & oversight", "Scorecard & capacity metrics", "GDPR & ISO audit tools"],
  },
];

export default function Landing() {
  const [, setLocation] = useLocation();
  const { user, loading } = useAuth();
  const authConfigQuery = trpc.auth.config.useQuery(undefined, { staleTime: Infinity });
  const localAuthEnabled = authConfigQuery.data?.localAuthEnabled ?? false;

  useEffect(() => {
    if (!loading && user) {
      const role = (user as any)?.role ?? "user";
      if (role === "requester" || role === "user") {
        setLocation("/request-portal");
      } else {
        // admin, analyst, manager → hub (full portal dashboard)
        setLocation("/hub");
      }
    }
  }, [user, loading, setLocation]);

  const handleSignIn = () => {
    if (localAuthEnabled) {
      window.location.href = "/login";
    } else {
      window.location.href = getLoginUrl() ?? "/login";
    }
  };

  // While auth is loading OR user is authenticated (redirect pending), show skeleton
  // This prevents the marketing landing page flashing before redirect
  if (loading || user) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: "linear-gradient(160deg, #060a12 0%, #080c18 40%, #0a0f1e 100%)" }}
      >
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 animate-pulse" />
          <div className="w-32 h-2 rounded bg-white/10 animate-pulse" />
          <div className="w-20 h-1.5 rounded bg-white/5 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        background: "linear-gradient(160deg, #060a12 0%, #080c18 40%, #0a0f1e 100%)",
        fontFamily: "'Inter', sans-serif",
        color: "#e2e8f0",
      }}
    >
      {/* Subtle grid overlay */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.018) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.018) 1px, transparent 1px)",
          backgroundSize: "52px 52px",
          zIndex: 0,
        }}
      />
      {/* Ambient glows */}
      <div className="fixed pointer-events-none" style={{ top: "-15%", left: "5%", width: 700, height: 700, borderRadius: "50%", background: "radial-gradient(circle, rgba(37,99,235,0.07) 0%, transparent 65%)", zIndex: 0 }} />
      <div className="fixed pointer-events-none" style={{ bottom: "-10%", right: "5%", width: 600, height: 600, borderRadius: "50%", background: "radial-gradient(circle, rgba(156,95,255,0.06) 0%, transparent 65%)", zIndex: 0 }} />
      <div className="fixed pointer-events-none" style={{ top: "40%", right: "20%", width: 400, height: 400, borderRadius: "50%", background: "radial-gradient(circle, rgba(6,182,212,0.05) 0%, transparent 65%)", zIndex: 0 }} />

      {/* ── Nav ─────────────────────────────────────────────────────────────── */}
      <header
        className="relative z-10 flex items-center justify-between px-6 py-4 sm:px-12"
        style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="flex items-center justify-center w-8 h-8 rounded-lg"
            style={{ background: "linear-gradient(135deg, #1d4ed8, #0891b2)", boxShadow: "0 0 16px rgba(37,99,235,0.35)" }}
          >
            <Shield className="w-4 h-4 text-white" />
          </div>
          <span
            className="text-base font-bold tracking-widest"
            style={{
              fontFamily: "'Sora', sans-serif",
              background: "linear-gradient(90deg, #e2e8f0, #94a3b8)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
              letterSpacing: "0.18em",
            }}
          >
            TriveraCore
          </span>
        </div>

        <div className="flex items-center gap-4">
          <span className="hidden sm:block text-xs" style={{ color: "#475569" }}>Intelligence Operations Platform</span>
          <div
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs"
            style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.18)", color: "#34d399" }}
          >
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" style={{ boxShadow: "0 0 6px #34d399" }} />
            Secure
          </div>
          <button
            onClick={handleSignIn}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm font-medium transition-all"
            style={{
              background: "rgba(37,99,235,0.15)",
              border: "1px solid rgba(37,99,235,0.3)",
              color: "#60a5fa",
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "rgba(37,99,235,0.25)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "rgba(37,99,235,0.15)"; }}
          >
            Sign in <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* ── Hero ─────────────────────────────────────────────────────────────── */}
      <section className="relative z-10 flex flex-col items-center justify-center text-center px-4 pt-24 pb-20 sm:pt-32 sm:pb-28">
        {/* Badge */}
        <div
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium mb-8"
          style={{ background: "rgba(6,182,212,0.07)", border: "1px solid rgba(6,182,212,0.18)", color: "#22d3ee" }}
        >
          <Zap className="w-3 h-3" />
          Unified Intelligence Operations Platform
        </div>

        <h1
          className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-bold mb-6 leading-tight max-w-4xl"
          style={{ fontFamily: "'Sora', sans-serif" }}
        >
          <span style={{ background: "linear-gradient(135deg, #f1f5f9 0%, #cbd5e1 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
            Clarity through
          </span>
          <br />
          <span style={{ background: "linear-gradient(90deg, #2563eb 0%, #06b6d4 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
            intelligence.
          </span>
        </h1>

        <p className="text-base sm:text-lg max-w-xl mx-auto leading-relaxed mb-10" style={{ color: "#64748b" }}>
          TriveraCore is the end-to-end operations platform for intelligence teams — from request intake
          and case management to live monitoring, geo-intelligence, and compliance.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 items-center">
          <button
            onClick={handleSignIn}
            className="flex items-center gap-2 px-7 py-3 rounded-xl text-sm font-semibold transition-all"
            style={{
              background: "linear-gradient(135deg, #1d4ed8, #0891b2)",
              color: "#fff",
              boxShadow: "0 0 30px rgba(37,99,235,0.3)",
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.boxShadow = "0 0 40px rgba(37,99,235,0.5)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = "0 0 30px rgba(37,99,235,0.3)"; }}
          >
            Access Platform <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => setLocation("/demo")}
            className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-medium transition-all"
            style={{ color: "#60a5fa", border: "1px solid rgba(37,99,235,0.25)", background: "rgba(37,99,235,0.08)" }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "rgba(37,99,235,0.15)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "rgba(37,99,235,0.08)"; }}
          >
            Try Demo <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setLocation("/how-it-works")}
            className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-medium"
            style={{ color: "#64748b", border: "1px solid rgba(255,255,255,0.07)" }}
          >
            How It Works <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setLocation("/pricing")}
            className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-medium"
            style={{ color: "#64748b", border: "1px solid rgba(255,255,255,0.07)" }}
          >
            Pricing <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Stats row */}
        <div className="flex flex-wrap justify-center gap-8 mt-16">
          {STATS.map(s => (
            <div key={s.label} className="text-center">
              <div className="text-2xl font-bold" style={{ fontFamily: "'Sora', sans-serif", color: "#e2e8f0" }}>{s.value}</div>
              <div className="text-xs mt-0.5" style={{ color: "#475569" }}>{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Feature grid ─────────────────────────────────────────────────────── */}
      <section className="relative z-10 px-6 sm:px-12 pb-24">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold mb-3" style={{ fontFamily: "'Sora', sans-serif", color: "#e2e8f0" }}>
              Everything your team needs
            </h2>
            <p className="text-sm" style={{ color: "#475569" }}>
              One platform. Every intelligence workflow.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURES.map(f => {
              const Icon = f.icon;
              return (
                <div
                  key={f.label}
                  className="rounded-xl p-5"
                  style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.06)" }}
                >
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center mb-4"
                    style={{ background: "rgba(37,99,235,0.12)", border: "1px solid rgba(37,99,235,0.18)" }}
                  >
                    <Icon className="w-4 h-4" style={{ color: "#60a5fa" }} />
                  </div>
                  <h3 className="text-sm font-semibold mb-2" style={{ color: "#e2e8f0" }}>{f.label}</h3>
                  <p className="text-xs leading-relaxed" style={{ color: "#475569" }}>{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Portal cards ─────────────────────────────────────────────────────── */}
      <section id="portals" className="relative z-10 px-6 sm:px-12 pb-24">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold mb-3" style={{ fontFamily: "'Sora', sans-serif", color: "#e2e8f0" }}>
              Choose your portal
            </h2>
            <p className="text-sm" style={{ color: "#475569" }}>
              Role-based access — each portal is tailored to your workflow.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {PORTAL_CARDS.map(card => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  onClick={handleSignIn}
                  className="group text-left rounded-2xl p-6 transition-all duration-300 focus:outline-none"
                  style={{ background: card.accentDim, border: `1px solid ${card.accentBorder}` }}
                  onMouseEnter={e => {
                    (e.currentTarget as HTMLElement).style.transform = "translateY(-4px)";
                    (e.currentTarget as HTMLElement).style.borderColor = card.accent;
                    (e.currentTarget as HTMLElement).style.boxShadow = `0 20px 60px ${card.accentDim}`;
                  }}
                  onMouseLeave={e => {
                    (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
                    (e.currentTarget as HTMLElement).style.borderColor = card.accentBorder;
                    (e.currentTarget as HTMLElement).style.boxShadow = "none";
                  }}
                >
                  <div className="flex items-start justify-between mb-5">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${card.accent}18`, border: `1px solid ${card.accent}28` }}>
                      <Icon className="w-5 h-5" style={{ color: card.accent }} />
                    </div>
                    <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: card.accent }} />
                  </div>
                  <div className="text-xs font-bold tracking-widest mb-2" style={{ color: card.accent, letterSpacing: "0.14em" }}>{card.label}</div>
                  <h3 className="text-base font-bold mb-2" style={{ fontFamily: "'Sora', sans-serif", color: "#e2e8f0" }}>{card.title}</h3>
                  <p className="text-xs leading-relaxed mb-5" style={{ color: "#64748b" }}>{card.description}</p>
                  <ul className="space-y-1.5">
                    {card.features.map(feat => (
                      <li key={feat} className="flex items-center gap-2 text-xs" style={{ color: "#94a3b8" }}>
                        <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: card.accent }} />
                        {feat}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-5 flex items-center gap-1.5 text-xs font-semibold" style={{ color: card.accent }}>
                    Enter portal <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Demo banner ──────────────────────────────────────────────────────── */}
      <section className="relative z-10 px-6 sm:px-12 pb-16">
        <div className="max-w-5xl mx-auto">
          <div
            className="rounded-2xl p-8 flex flex-col sm:flex-row items-center justify-between gap-6"
            style={{ background: "rgba(6,182,212,0.05)", border: "1px solid rgba(6,182,212,0.15)" }}
          >
            <div className="flex items-start gap-4">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: "rgba(6,182,212,0.10)", border: "1px solid rgba(6,182,212,0.20)" }}
              >
                <Eye className="w-5 h-5" style={{ color: "#22d3ee" }} />
              </div>
              <div>
                <div className="text-xs font-bold tracking-widest mb-1" style={{ color: "#22d3ee", letterSpacing: "0.14em" }}>INTERACTIVE DEMO</div>
                <h3 className="text-base font-bold mb-1" style={{ fontFamily: "'Sora', sans-serif", color: "#e2e8f0" }}>See TriveraCore in action — no login required</h3>
                <p className="text-xs leading-relaxed" style={{ color: "#64748b" }}>
                  Explore live cases, RAZOR intelligence alerts, service requests, and AI analyst decisions with sample data.
                </p>
              </div>
            </div>
            <div className="flex gap-3 shrink-0">
              <button
                onClick={() => setLocation("/how-it-works")}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium"
                style={{ color: "#64748b", border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.03)" }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.07)"; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.03)"; }}
              >
                How It Works
              </button>
              <button
                onClick={() => setLocation("/demo")}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all"
                style={{ background: "rgba(6,182,212,0.15)", border: "1px solid rgba(6,182,212,0.30)", color: "#22d3ee" }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "rgba(6,182,212,0.25)"; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "rgba(6,182,212,0.15)"; }}
              >
                Open Demo <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── Trust bar ────────────────────────────────────────────────────────── */}
      <section className="relative z-10 px-6 sm:px-12 pb-20">
        <div className="max-w-3xl mx-auto">
          <div
            className="rounded-2xl p-8 text-center"
            style={{ background: "rgba(37,99,235,0.06)", border: "1px solid rgba(37,99,235,0.12)" }}
          >
            <div className="flex justify-center gap-1 mb-4">
              {[...Array(5)].map((_, i) => <Star key={i} className="w-4 h-4 fill-current" style={{ color: "#fbbf24" }} />)}
            </div>
            <p className="text-sm leading-relaxed mb-4" style={{ color: "#94a3b8" }}>
              "TriveraCore has transformed how our team manages intelligence operations. The case management,
              RAZOR feed, and compliance tools are exactly what we needed in one place."
            </p>
            <div className="flex items-center justify-center gap-2">
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: "rgba(37,99,235,0.2)", color: "#60a5fa" }}>J</div>
              <span className="text-xs" style={{ color: "#475569" }}>Head of Intelligence Operations</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ───────────────────────────────────────────────────────────── */}
      <footer
        className="relative z-10 px-6 sm:px-12 py-8"
        style={{ borderTop: "1px solid rgba(255,255,255,0.04)" }}
      >
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded flex items-center justify-center" style={{ background: "linear-gradient(135deg, #1d4ed8, #0891b2)" }}>
              <Shield className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="text-xs font-bold tracking-widest" style={{ color: "#334155", letterSpacing: "0.15em" }}>TriveraCore</span>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => setLocation("/demo")} className="text-xs" style={{ color: "#334155", background: "none", border: "none", cursor: "pointer" }}>Demo</button>
            <button onClick={() => setLocation("/how-it-works")} className="text-xs" style={{ color: "#334155", background: "none", border: "none", cursor: "pointer" }}>How It Works</button>
            <button onClick={() => setLocation("/pricing")} className="text-xs" style={{ color: "#334155", background: "none", border: "none", cursor: "pointer" }}>Pricing</button>
            <div className="flex items-center gap-1.5 text-xs" style={{ color: "#1e293b" }}>
              <Lock className="w-3 h-3" />
              Secured with SSO
            </div>
          </div>
          <div className="text-xs" style={{ color: "#1e293b" }}>
            © {new Date().getFullYear()} TriveraCore — Confidential
          </div>
        </div>
      </footer>
    </div>
  );
}
