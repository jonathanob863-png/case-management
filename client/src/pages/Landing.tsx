import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { ArrowRight, Shield, Search, BarChart2, FileText, Lock, Zap } from "lucide-react";
import { useEffect } from "react";

const PORTAL_CARDS = [
  {
    id: "request",
    label: "CLARIX Request",
    role: "requester",
    icon: FileText,
    accent: "#06b6d4",
    accentDim: "rgba(6,182,212,0.12)",
    accentBorder: "rgba(6,182,212,0.25)",
    title: "Submit a Request",
    description:
      "Raise a new intelligence or monitoring request, track its progress, and download your completed reports — all in one place.",
    features: ["Service request submission", "Request status tracking", "Completed report downloads"],
    path: "/request-portal",
  },
  {
    id: "analyst",
    label: "CLARIX Analyst",
    role: "analyst",
    icon: Search,
    accent: "#2563eb",
    accentDim: "rgba(37,99,235,0.12)",
    accentBorder: "rgba(37,99,235,0.25)",
    title: "Intelligence Workspace",
    description:
      "Access the full suite of intelligence tools — case management, monitoring, RAZOR, ORP, IR, DDRS, country risk, and more.",
    features: ["Case management & reports", "Monitoring & RAZOR", "Intelligence analysis tools"],
    path: "/hub",
  },
  {
    id: "manager",
    label: "CLARIX Command",
    role: "manager",
    icon: BarChart2,
    accent: "#9c5fff",
    accentDim: "rgba(156,95,255,0.12)",
    accentBorder: "rgba(156,95,255,0.25)",
    title: "Command & Control",
    description:
      "Full platform visibility — approve service requests, review scorecards, manage capacity, audit compliance, and oversee all operations.",
    features: ["Approval queue & oversight", "Scorecard & capacity metrics", "GDPR & ISO audit tools"],
    path: "/hub",
  },
];

export default function Landing() {
  const [, setLocation] = useLocation();
  const { user, loading } = useAuth();

  // If already authenticated, redirect to hub
  useEffect(() => {
    if (!loading && user) {
      setLocation("/hub");
    }
  }, [user, loading, setLocation]);

  const handlePortalClick = (card: typeof PORTAL_CARDS[0]) => {
    if (card.id === "request") {
      // Requesters go to a dedicated lightweight portal — login then redirect
      window.location.href = getLoginUrl();
    } else {
      // Analysts and managers go through standard login to hub
      window.location.href = getLoginUrl();
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        background: "linear-gradient(160deg, #080c14 0%, #0a0e1a 40%, #0c1020 100%)",
        fontFamily: "'Inter', sans-serif",
      }}
    >
      {/* Grid pattern overlay */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          zIndex: 0,
        }}
      />

      {/* Ambient glow blobs */}
      <div
        className="fixed pointer-events-none"
        style={{
          top: "-10%",
          left: "15%",
          width: 600,
          height: 600,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(37,99,235,0.08) 0%, transparent 70%)",
          zIndex: 0,
        }}
      />
      <div
        className="fixed pointer-events-none"
        style={{
          bottom: "-5%",
          right: "10%",
          width: 500,
          height: 500,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(156,95,255,0.07) 0%, transparent 70%)",
          zIndex: 0,
        }}
      />

      {/* Header */}
      <header
        className="relative z-10 flex items-center justify-between px-6 py-5 sm:px-10"
        style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="flex items-center justify-center w-9 h-9 rounded-lg"
            style={{
              background: "linear-gradient(135deg, #2563eb, #06b6d4)",
              boxShadow: "0 0 20px rgba(37,99,235,0.4)",
            }}
          >
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <span
              className="text-lg font-bold tracking-widest"
              style={{
                fontFamily: "'Sora', sans-serif",
                background: "linear-gradient(90deg, #e2e8f0, #94a3b8)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
                letterSpacing: "0.15em",
              }}
            >
              CLARIX
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs hidden sm:block" style={{ color: "#475569" }}>
            Intelligence Operations Platform
          </span>
          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs"
            style={{
              background: "rgba(37,99,235,0.1)",
              border: "1px solid rgba(37,99,235,0.2)",
              color: "#60a5fa",
            }}
          >
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Secure
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-16 sm:py-20">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <div
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium mb-8"
            style={{
              background: "rgba(6,182,212,0.08)",
              border: "1px solid rgba(6,182,212,0.2)",
              color: "#22d3ee",
            }}
          >
            <Zap className="w-3 h-3" />
            Unified Intelligence Operations
          </div>

          <h1
            className="text-4xl sm:text-5xl lg:text-6xl font-bold mb-5 leading-tight"
            style={{
              fontFamily: "'Sora', sans-serif",
              background: "linear-gradient(135deg, #f1f5f9 0%, #94a3b8 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            Clarity through
            <br />
            <span
              style={{
                background: "linear-gradient(90deg, #2563eb, #06b6d4)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              intelligence.
            </span>
          </h1>

          <p className="text-base sm:text-lg leading-relaxed" style={{ color: "#64748b" }}>
            CLARIX is the unified operations platform for intelligence teams — from request intake
            and case management to monitoring, analysis, and compliance.
          </p>
        </div>

        {/* Three portal cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 w-full max-w-5xl">
          {PORTAL_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                onClick={() => handlePortalClick(card)}
                className="group text-left rounded-2xl p-6 transition-all duration-300 focus:outline-none focus-visible:ring-2"
                style={{
                  background: card.accentDim,
                  border: `1px solid ${card.accentBorder}`,
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.transform = "translateY(-4px)";
                  (e.currentTarget as HTMLElement).style.boxShadow = `0 20px 60px ${card.accentDim}`;
                  (e.currentTarget as HTMLElement).style.borderColor = card.accent;
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.transform = "translateY(0)";
                  (e.currentTarget as HTMLElement).style.boxShadow = "none";
                  (e.currentTarget as HTMLElement).style.borderColor = card.accentBorder;
                }}
              >
                {/* Card header */}
                <div className="flex items-start justify-between mb-5">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center"
                    style={{ background: `${card.accent}20`, border: `1px solid ${card.accent}30` }}
                  >
                    <Icon className="w-5 h-5" style={{ color: card.accent }} />
                  </div>
                  <ArrowRight
                    className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{ color: card.accent }}
                  />
                </div>

                {/* Portal label */}
                <div
                  className="text-xs font-semibold tracking-widest mb-2"
                  style={{ color: card.accent, letterSpacing: "0.12em" }}
                >
                  {card.label}
                </div>

                {/* Title */}
                <h2
                  className="text-lg font-bold mb-3"
                  style={{ fontFamily: "'Sora', sans-serif", color: "#e2e8f0" }}
                >
                  {card.title}
                </h2>

                {/* Description */}
                <p className="text-sm leading-relaxed mb-5" style={{ color: "#64748b" }}>
                  {card.description}
                </p>

                {/* Feature list */}
                <ul className="space-y-2">
                  {card.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-xs" style={{ color: "#94a3b8" }}>
                      <div
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ background: card.accent }}
                      />
                      {f}
                    </li>
                  ))}
                </ul>

                {/* CTA */}
                <div
                  className="mt-6 flex items-center gap-2 text-sm font-medium"
                  style={{ color: card.accent }}
                >
                  Enter portal
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Security note */}
        <div className="mt-12 flex items-center gap-2 text-xs" style={{ color: "#334155" }}>
          <Lock className="w-3.5 h-3.5" />
          All portals are secured with single sign-on authentication. Unauthorised access is prohibited.
        </div>
      </main>

      {/* Footer */}
      <footer
        className="relative z-10 text-center py-5 text-xs"
        style={{
          color: "#1e293b",
          borderTop: "1px solid rgba(255,255,255,0.04)",
        }}
      >
        CLARIX — Intelligence Operations Platform &nbsp;·&nbsp; Confidential
      </footer>
    </div>
  );
}
