import { useAuth } from "@/_core/hooks/useAuth";
import { TcBadge } from "@/components/TcBadge";
import {
  ArrowRight, Shield, BarChart2, FileText, Lock, Zap,
  Globe, Activity,
  ChevronRight, DollarSign, Scale,
  Radar, TrendingUp, Brain, FileSearch, Target,
  Bell, Bot, Crosshair, Building2, Users, Fingerprint,
  BookOpen, Settings, CheckCircle2, Eye, Briefcase, Search,
  Clock, Database, MessageSquare, Layers, Workflow, ScanSearch,
  Wrench, ShieldCheck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useLocation } from "wouter";

/* ─── Screenshots ──────────────────────────────────────────────────────────── */
const SCREENSHOTS: Record<string, string> = {
  hub: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/dashboard-hub_76de2e3f.webp",
  cases: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/cases_bca8edde.webp",
  razor: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/razor_dabf2ad4.webp",
  compliance: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/compliance_264f67d6.webp",
  projects: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/projects_4dbf1df4.webp",
  execProtection: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/exec-protection_ab41d69a.webp",
  platformFlow: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/platform-flow_413c6444.webp",
  investigations: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/investigations_f6aa04a8.webp",
  knowledge: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/knowledge_6703d3ee.webp",
  operations: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/operations-team_cf05937d.webp",
  financial: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/financial-intelligence_b30d7ffc.webp",
};


/* ─── Workspaces ──────────────────────────────────────────────────────────── */
const WORKSPACES = [
  {
    icon: Briefcase,
    title: "Case Management",
    description: "The operational backbone. Supervisors assign templated work, analysts investigate with AI-assisted writing, and reports flow through review, delivery, and auto-archive — with SLA tracking, stage timers, and GDPR retention built in.",
    color: "#3b82f6",
    screenshot: SCREENSHOTS.cases,
    features: ["SLA Countdown Timers", "AI Report Writer", "Stage Transition Tracking", "Cadence Scheduling", "Template Checklists", "Shift Handoff Digest"],
    workflow: ["Assign from template with SLA", "Investigate with AI writing assist", "Review, approve, deliver", "Auto-archive with retention flagging"],
  },
  {
    icon: Radar,
    title: "RAZOR Intelligence",
    description: "Continuous open-source monitoring with AI-powered classification. Entries are triaged by severity, matched against watchlists, and auto-escalated via configurable rules. Geospatial alert zones trigger when live events fall inside drawn boundaries. 3D MonitorCore visualises global threats in real time.",
    color: "#ef4444",
    screenshot: SCREENSHOTS.razor,
    features: ["Sentinel AI Classification", "Auto-Escalation Rules", "Geospatial Alert Zones", "3D MonitorCore Globe", "Watchlist Auto-Match", "AI Shift Briefs"],
    workflow: ["Configure keyword monitors & alert zones", "AI classifies, triages, and auto-escalates", "Analyst reviews on geo map or feed", "Generate AI shift brief for handover"],
  },
  {
    icon: FileSearch,
    title: "Investigations",
    description: "Purpose-built environments for HR misconduct, supply chain risk, background checks, and complex case files. Entity graph mapping, country risk registers, AI-guided investigation playbooks, and OSINT auto-enrichment across every workflow.",
    color: "#f59e0b",
    screenshot: SCREENSHOTS.investigations,
    features: ["AI Investigation Playbooks", "Entity Graph Mapping", "Background Checks", "OSINT Auto-Enrichment", "Country Risk Registers", "OSINT Tool Registry"],
    workflow: ["Select investigation methodology", "AI guides each step", "Auto-enrich with OSINT APIs", "Generate structured report"],
  },
  {
    icon: Shield,
    title: "Executive Protection",
    description: "Monitor and protect executive digital footprints at scale. Track online risk profiles, data broker exposure, impersonation attempts, and dark web mentions — with AI-generated risk scores, PII gap analysis, and scheduled sentiment reporting.",
    color: "#8b5cf6",
    screenshot: SCREENSHOTS.execProtection,
    features: ["Executive Intelligence Dashboard", "PII Gap Analysis", "Sentiment Reporting", "Impersonation Detection", "Cadence Scheduling", "Approval Workflows"],
    workflow: ["Build executive profile", "Schedule monitoring cadence", "Analyse PII exposure", "Deliver sentiment report"],
  },
  {
    icon: DollarSign,
    title: "Financial Intelligence",
    description: "End-to-end financial crime capability — automated PEP and sanctions screening, KYC/AML profile management, cryptocurrency tracing, and MLRO-ready reports. Detection engine rules flag suspicious patterns before they become incidents.",
    color: "#10b981",
    screenshot: SCREENSHOTS.financial,
    features: ["Detection Engine", "KYC/AML Profiles", "PEP & Sanctions Screening", "Crypto Investigation", "Due Diligence Reports", "MLRO Sign-off"],
    workflow: ["Screen against PEP & sanctions", "Run detection engine rules", "Investigate with KYC deep dive", "Route to MLRO for sign-off"],
  },
  {
    icon: Scale,
    title: "Compliance & Governance",
    description: "Nine regulatory frameworks in one workspace — ISO 27001, ISO 27009, DORA, GDPR, NIST CSF 2.0, SOX, SOC 2, ITIL 4, and COBIT. DPIA workflows with multi-stage approval, automated retention scheduling, AI Red Teaming, and an AI Discipline framework that enforces reasoning discipline across every model call. Every action is logged, every decision is auditable.",
    color: "#06b6d4",
    screenshot: SCREENSHOTS.compliance,
    features: ["9 Regulatory Frameworks", "DPIA Approval Workflow", "AI Red Teaming", "AI Discipline Framework", "Cybersec Skills KB", "Automated Retention"],
    workflow: ["Assess posture across 9 frameworks", "Run DPIA with multi-stage approval", "Red Team & discipline-audit AI models", "Track findings to closure"],
  },
  {
    icon: Layers,
    title: "Project Dashboard",
    description: "Kanban-based project management for operational work — audits, reviews, process improvements, and training initiatives. Pre-built templates auto-populate task checklists and link directly to case management for seamless handoff.",
    color: "#f97316",
    screenshot: SCREENSHOTS.projects,
    features: ["Kanban Board", "Timeline View", "Task Templates", "CMS Integration", "Progress Tracking", "Summary Reports"],
    workflow: ["Create project from template", "Assign tasks to team", "Track on Kanban board", "Generate summary report"],
  },
  {
    icon: BarChart2,
    title: "Operations & Team",
    description: "Complete operational visibility — workload distribution, hours tracking, PTO management, scorecard analytics, and AI-powered weekly recaps. An Operations Health Dashboard scores platform health across five dimensions with safety guardrails, canary monitoring, anomaly detection with auto-escalation, email digests, downloadable PDF reports, and automatic index optimisation.",
    color: "#3b82f6",
    screenshot: SCREENSHOTS.operations,
    features: ["Ops Health Dashboard", "Anomaly Detection", "Email Digest & PDF Report", "Safety Guardrails", "Canary Monitoring", "Index Auto-Apply"],
    workflow: ["Monitor health score & anomalies", "Set guardrails for risky actions", "Deploy canary baselines", "Download PDF ops report"],
  },
  {
    icon: BookOpen,
    title: "Knowledge Base",
    description: "A 13-week automated onboarding curriculum, role-based learning tracks, and 23+ training modules with quizzes and downloadable certificates. Automated training plans assign the right modules to the right people based on role and skill gaps. An AI-powered SOP Bot answers questions across 87 standard operating procedures instantly.",
    color: "#ec4899",
    screenshot: SCREENSHOTS.knowledge,
    features: ["Automated Training Plans", "13-Week Onboarding", "Learning Tracks", "Quizzes & Certificates", "AI SOP Bot", "Team Leaderboard"],
    workflow: ["Auto-assign training by role", "Progress through learning tracks", "Pass quizzes for certification", "Track completion on leaderboard"],
  },
  {
    icon: Settings,
    title: "Admin & Platform",
    description: "Multi-tenant administration with role-based access, AI provider configuration, system health monitoring, identity governance, API usage analytics, and SaaS client management. Full control over who sees what, and how the platform behaves.",
    color: "#64748b",
    features: ["Identity Governance", "API Health & Analytics", "System Health Monitor", "Security Audit Log", "SaaS Client Management", "Platform Configuration"],
    workflow: ["Manage client tenants", "Configure AI providers", "Monitor API health", "Audit security events"],
  },
];

/* ─── Platform-Wide Capabilities ───────────────────────────────────────────── */
const CAPABILITIES = [
  { icon: Bot,          title: "AI Assistant",              desc: "Available on every page. Ask about procedures, navigate the platform, draft reports, or flag issues — all from a single conversational interface." },
  { icon: Brain,        title: "AI Discipline Engine",      desc: "Every AI call follows four enforced principles — think before acting, precision first, surgical scope, goal-driven execution. Reasoning traces are logged and auditable." },
  { icon: Target,       title: "Auto-Escalation Rules",     desc: "Configurable rules auto-escalate OSINT entries based on severity, confidence, category, region, and keywords — with instant notifications and owner alerts." },
  { icon: Crosshair,    title: "AI Red Teaming",            desc: "Adversarial scenarios test AI models for prompt injection, data exfiltration, jailbreak, PII leakage, bias, and hallucination — before they reach production." },
  { icon: Activity,     title: "Ops Health & Guardrails",   desc: "Composite health score with anomaly detection and auto-escalation. Safety guardrails, canary monitoring, email digests, PDF reports, and automatic index optimisation — all from a 9-tab dashboard." },
  { icon: BookOpen,     title: "Automated Training Plans",  desc: "Role-based training auto-assigned on onboarding. 13-week curriculum, learning tracks, quizzes, downloadable certificates, and a team leaderboard — all SOP-backed." },
  { icon: Lock,         title: "9 Compliance Frameworks",   desc: "ISO 27001, ISO 27009, DORA, GDPR, NIST CSF 2.0, SOX, SOC 2, ITIL 4, and COBIT — with DPIA approval workflows, automated retention, and MCA/RCSA attestation." },
  { icon: Globe,        title: "Global Operations",         desc: "Multi-region support with localised public holidays, country risk intelligence, geospatial alert zones, and geo-aware scheduling across EMEA, APAC, AMER, and LATAM." },
  { icon: Wrench,       title: "OSINT Tool Registry",        desc: "52 curated tools across 11 categories — People Search, Domain & Infrastructure, Threat Intelligence, and more. Analyst favourites, category-based suggestions in Search Builder, and one-click launch." },
  { icon: ShieldCheck,  title: "Cybersecurity Knowledge Base", desc: "754 structured cybersecurity skills mapped to MITRE ATT&CK and NIST CSF 2.0. Queryable through the AI assistant for real-time security guidance during investigations." },
];

/* ─── Stats — outcome-focused, not number-heavy ───────────────────────────── */
const STATS = [
  { value: "Unified",  label: "Platform" },
  { value: "AI",       label: "Powered" },
  { value: "E2E",      label: "Case Lifecycle" },
  { value: "24/7",     label: "Monitoring" },
  { value: "Auditable", label: "By Design" },
];

/* ─── Built For ────────────────────────────────────────────────────────────── */
const BUILT_FOR = [
  "Corporate Security",
  "Intelligence Teams",
  "Due Diligence",
  "Compliance & Risk",
  "Executive Protection",
  "Financial Crime",
  "Private Investigations",
  "Insurance Investigations",
  "Law Enforcement",
  "Consulting Firms",
];

export default function Landing() {
  const [, setLocation] = useLocation();
  const { user, loading } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [expandedWs, setExpandedWs] = useState<string | null>(null);

  // Contact form state
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactCompany, setContactCompany] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [inquiryRef, setInquiryRef] = useState("");

  const submitInquiry = trpc.inquiries.submit.useMutation({
    onSuccess: (data) => {
      setContactSubmitted(true);
      setInquiryRef(data.refNumber);
      setContactName(""); setContactEmail(""); setContactCompany(""); setContactPhone(""); setContactMessage("");
    },
    onError: (e: any) => toast.error("Failed to submit", { description: e.message }),
  });

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitInquiry.mutate({ name: contactName, email: contactEmail, company: contactCompany || undefined, phone: contactPhone || undefined, message: contactMessage, source: "landing_page" });
  };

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
    <div className="min-h-screen flex flex-col">

      {/* ── Sticky Nav ──────────────────────────────────────────────────────── */}
      <header
        className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 sm:px-12 py-4 transition-all duration-300"
        style={{
          background: scrolled ? "rgba(6,10,18,0.96)" : "transparent",
          backdropFilter: scrolled ? "blur(16px)" : "none",
          borderBottom: scrolled ? "1px solid rgba(255,255,255,0.06)" : "1px solid transparent",
        }}
      >
        <div className="flex items-center gap-3">
          <TcBadge size={32} />
          <span
            className="text-sm font-bold tracking-[0.2em]"
            style={{ fontFamily: "'Playfair Display', serif", color: "#e2e8f0" }}
          >
            TRIVERACORE
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-8">
          <a href="#platform" className="text-xs font-medium tracking-wide" style={{ color: "#94a3b8" }}>Platform</a>
          <a href="#workspaces" className="text-xs font-medium tracking-wide" style={{ color: "#94a3b8" }}>Workspaces</a>
          <a href="#capabilities" className="text-xs font-medium tracking-wide" style={{ color: "#94a3b8" }}>Capabilities</a>
          <button onClick={() => setLocation("/platform-flow")} className="text-xs font-medium tracking-wide" style={{ color: "#94a3b8", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Architecture</button>
          <a href="#contact" className="text-xs font-medium tracking-wide" style={{ color: "#94a3b8" }}>Contact</a>
          <button onClick={() => setLocation("/case-studies")} className="text-xs font-medium tracking-wide" style={{ color: "#94a3b8", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Case Studies</button>
          <button onClick={() => setLocation("/roi-calculator")} className="text-xs font-medium tracking-wide" style={{ color: "#94a3b8", background: "none", border: "none", cursor: "pointer", padding: 0 }}>ROI</button>
          <button onClick={() => setLocation("/partners")} className="text-xs font-medium tracking-wide" style={{ color: "#94a3b8", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Partners</button>
        </nav>

        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <button
              onClick={handleGoToDashboard}
              className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-all"
              style={{
                background: "linear-gradient(135deg, #059669, #0d9488)",
                color: "#fff",
                boxShadow: "0 0 20px rgba(5,150,105,0.3)",
              }}
            >
              Go to Dashboard <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              onClick={handleSignIn}
              className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-all"
              style={{
                background: "linear-gradient(135deg, #059669, #0d9488)",
                color: "#fff",
                boxShadow: "0 0 20px rgba(5,150,105,0.3)",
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
          background: "linear-gradient(170deg, #060a12 0%, #0c1220 50%, #0a0f1a 100%)",
          minHeight: "90vh",
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: "linear-gradient(rgba(255,255,255,0.015) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.015) 1px, transparent 1px)",
            backgroundSize: "60px 60px",
          }}
        />
        <div className="absolute pointer-events-none" style={{ top: "-10%", left: "10%", width: 600, height: 600, borderRadius: "50%", background: "radial-gradient(circle, rgba(5,150,105,0.08) 0%, transparent 60%)" }} />
        <div className="absolute pointer-events-none" style={{ bottom: "0", right: "10%", width: 500, height: 500, borderRadius: "50%", background: "radial-gradient(circle, rgba(245,158,11,0.05) 0%, transparent 60%)" }} />

        <div className="relative z-10 max-w-4xl mx-auto">
          <div
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium mb-10"
            style={{ background: "rgba(5,150,105,0.08)", border: "1px solid rgba(5,150,105,0.2)", color: "#34d399" }}
          >
            <Zap className="w-3 h-3" />
            Intelligence Operations Platform
          </div>

          <h1
            className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-bold mb-8 leading-[1.1]"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            <span style={{ color: "#f1f5f9" }}>
              From First Signal
            </span>
            <br />
            <span style={{ color: "#f1f5f9" }}>
              to Decisive{" "}
            </span>
            <span style={{ background: "linear-gradient(90deg, #10b981, #f59e0b)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
              Action.
            </span>
          </h1>

          <p className="text-base sm:text-lg max-w-2xl mx-auto leading-relaxed mb-12" style={{ color: "#94a3b8" }}>
            TriveraCore unifies intelligence collection, investigation, financial crime,
            executive protection, and compliance into a single operational platform —
            with AI assistance at every step of the workflow.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 items-center justify-center">
            <button
              onClick={isAuthenticated ? handleGoToDashboard : handleSignIn}
              className="flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-semibold transition-all"
              style={{
                background: "linear-gradient(135deg, #059669, #0d9488)",
                color: "#fff",
                boxShadow: "0 4px 30px rgba(5,150,105,0.3)",
              }}
            >
              {isAuthenticated ? "Go to Dashboard" : "Access Platform"} <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLocation("/demo")}
              className="flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-medium transition-all"
              style={{ color: "#94a3b8", border: "1px solid rgba(245,158,11,0.2)", background: "rgba(245,158,11,0.04)" }}
            >
              Interactive Demo <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setLocation("/book-demo")}
              className="flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-semibold transition-all"
              style={{
                background: "linear-gradient(135deg, #f59e0b, #d97706)",
                color: "#fff",
                boxShadow: "0 4px 30px rgba(245,158,11,0.25)",
              }}
            >
              Book a Demo <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Stats */}
          <div className="flex flex-wrap justify-center gap-10 mt-20">
            {STATS.map(s => (
              <div key={s.label} className="text-center">
                <div className="text-3xl font-bold" style={{ fontFamily: "'Playfair Display', serif", color: "#f1f5f9" }}>{s.value}</div>
                <div className="text-xs mt-1 font-medium tracking-wide" style={{ color: "#64748b" }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-32" style={{ background: "linear-gradient(to bottom, transparent, #f8fafc)" }} />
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

      {/* ── Workspaces ─────────────────────────────────────────────────────── */}
      <section id="workspaces" className="py-24 px-6 sm:px-12" style={{ background: "#f8fafc" }}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-xs font-semibold tracking-[0.2em] mb-3" style={{ color: "#10b981" }}>
              WORKSPACES
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold mb-4" style={{ fontFamily: "'Playfair Display', serif", color: "#0f172a" }}>
              Purpose-built environments.
              <br />
              One unified platform.
            </h2>
            <p className="text-base max-w-xl mx-auto" style={{ color: "#64748b" }}>
              Each workspace is a self-contained operating environment with its own tools, AI assistance, and reporting — designed around how your team actually works.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {WORKSPACES.map(ws => {
              const Icon = ws.icon;
              const isExpanded = expandedWs === ws.title;
              return (
                <div
                  key={ws.title}
                  className="rounded-2xl p-7 transition-all duration-300 cursor-pointer"
                  style={{
                    background: "#ffffff",
                    border: isExpanded ? `2px solid ${ws.color}` : "1px solid #e2e8f0",
                  }}
                  onClick={() => setExpandedWs(isExpanded ? null : ws.title)}
                >
                  <div className="flex items-start justify-between mb-5">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center"
                      style={{ background: `${ws.color}10`, border: `1px solid ${ws.color}25` }}
                    >
                      <Icon className="w-5 h-5" style={{ color: ws.color }} />
                    </div>
                    <ChevronRight
                      className="w-4 h-4 transition-transform duration-200"
                      style={{ color: "#94a3b8", transform: isExpanded ? "rotate(90deg)" : "rotate(0deg)" }}
                    />
                  </div>

                  <h3 className="text-base font-bold mb-2" style={{ fontFamily: "'Playfair Display', serif", color: "#0f172a" }}>
                    {ws.title}
                  </h3>
                  <p className="text-xs leading-relaxed mb-4" style={{ color: "#64748b" }}>
                    {ws.description}
                  </p>

                  {isExpanded && (
                    <div className="pt-4" style={{ borderTop: "1px solid #f1f5f9" }}>
                      {ws.screenshot && (
                        <div className="rounded-xl overflow-hidden mb-5" style={{ border: "1px solid #e2e8f0" }}>
                          <img src={ws.screenshot} alt={ws.title} className="w-full h-auto" loading="lazy" />
                        </div>
                      )}

                      <div className="mb-4">
                        <p className="text-[10px] font-semibold tracking-[0.15em] mb-2" style={{ color: "#94a3b8" }}>KEY CAPABILITIES</p>
                        <div className="flex flex-wrap gap-1.5">
                          {ws.features.map(f => (
                            <span key={f} className="text-[10px] font-medium px-2 py-0.5 rounded-full" style={{ background: `${ws.color}08`, color: ws.color, border: `1px solid ${ws.color}20` }}>
                              {f}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="text-[10px] font-semibold tracking-[0.15em] mb-2" style={{ color: "#94a3b8" }}>WORKFLOW</p>
                        <div className="space-y-1.5">
                          {ws.workflow.map((step, i) => (
                            <div key={i} className="flex items-center gap-2">
                              <div className="w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold" style={{ background: `${ws.color}15`, color: ws.color }}>
                                {i + 1}
                              </div>
                              <span className="text-[11px]" style={{ color: "#475569" }}>{step}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── How It Works — Three Layers ────────────────────────────────────── */}
      <section id="platform" className="py-24 px-6 sm:px-12" style={{ background: "#ffffff" }}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-xs font-semibold tracking-[0.2em] mb-3" style={{ color: "#10b981" }}>
              HOW IT WORKS
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold mb-4" style={{ fontFamily: "'Playfair Display', serif", color: "#0f172a" }}>
              Three layers of operational depth
            </h2>
            <p className="text-base max-w-xl mx-auto" style={{ color: "#64748b" }}>
              TriveraCore operates across three interconnected layers — each feeding the next, so intelligence flows from collection through investigation to governance without leaving the platform.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Layer 1 */}
            <div className="rounded-2xl p-8" style={{ background: "#f8fafc", border: "1px solid #e2e8f0" }}>
              <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-6" style={{ background: "rgba(239,68,68,0.08)" }}>
                <Eye className="w-6 h-6" style={{ color: "#ef4444" }} />
              </div>
              <h3 className="text-xl font-bold mb-3" style={{ fontFamily: "'Playfair Display', serif", color: "#0f172a" }}>
                Collect
              </h3>
              <p className="text-sm leading-relaxed mb-6" style={{ color: "#64748b" }}>
                RAZOR monitors open-source feeds continuously. Sentinel AI classifies every entry by severity and category. Auto-escalation rules trigger on configurable criteria. Geospatial alert zones fire when live events cross drawn boundaries.
              </p>
              <div className="space-y-2">
                {["AI Threat Classification", "Auto-Escalation Rules", "Geospatial Alert Zones", "3D MonitorCore Globe"].map(item => (
                  <div key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5" style={{ color: "#ef4444" }} />
                    <span className="text-xs" style={{ color: "#475569" }}>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Layer 2 */}
            <div className="rounded-2xl p-8" style={{ background: "#f8fafc", border: "1px solid #e2e8f0" }}>
              <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-6" style={{ background: "rgba(59,130,246,0.08)" }}>
                <Search className="w-6 h-6" style={{ color: "#3b82f6" }} />
              </div>
              <h3 className="text-xl font-bold mb-3" style={{ fontFamily: "'Playfair Display', serif", color: "#0f172a" }}>
                Investigate
              </h3>
              <p className="text-sm leading-relaxed mb-6" style={{ color: "#64748b" }}>
                Cases are assigned from templates with SLA tracking. Analysts use AI writing assistance, investigation playbooks with OSINT auto-enrichment, entity graphs, and PEP/sanctions screening to produce structured reports.
              </p>
              <div className="space-y-2">
                {["AI-Guided Playbooks", "OSINT Auto-Enrichment", "Entity Relationship Mapping", "PEP & Sanctions Screening"].map(item => (
                  <div key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5" style={{ color: "#3b82f6" }} />
                    <span className="text-xs" style={{ color: "#475569" }}>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Layer 3 */}
            <div className="rounded-2xl p-8" style={{ background: "#f8fafc", border: "1px solid #e2e8f0" }}>
              <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-6" style={{ background: "rgba(16,185,129,0.08)" }}>
                <Shield className="w-6 h-6" style={{ color: "#10b981" }} />
              </div>
              <h3 className="text-xl font-bold mb-3" style={{ fontFamily: "'Playfair Display', serif", color: "#0f172a" }}>
                Govern
              </h3>
              <p className="text-sm leading-relaxed mb-6" style={{ color: "#64748b" }}>
                Nine regulatory frameworks — ISO 27001, ISO 27009, DORA, GDPR, NIST CSF 2.0, SOX, SOC 2, ITIL 4, and COBIT. DPIA workflows with multi-stage approval. AI Discipline engine enforces reasoning principles across every model call. Automated retention and MCA/RCSA attestation.
              </p>
              <div className="space-y-2">
                {["9 Compliance Frameworks", "DPIA Approval Workflow", "AI Discipline Engine", "Automated Retention"].map(item => (
                  <div key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5" style={{ color: "#10b981" }} />
                    <span className="text-xs" style={{ color: "#475569" }}>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Capabilities ────────────────────────────────────────────────────── */}
      <section id="capabilities" className="py-24 px-6 sm:px-12" style={{ background: "#f8fafc" }}>
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-xs font-semibold tracking-[0.2em] mb-3" style={{ color: "#10b981" }}>
              PLATFORM-WIDE CAPABILITIES
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold mb-4" style={{ fontFamily: "'Playfair Display', serif", color: "#0f172a" }}>
              Built into every workspace
            </h2>
            <p className="text-base max-w-xl mx-auto" style={{ color: "#64748b" }}>
              These capabilities work across the entire platform — not bolted on, but deeply integrated into every workflow.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {CAPABILITIES.map(cap => {
              const Icon = cap.icon;
              return (
                <div key={cap.title} className="p-6 rounded-xl" style={{ background: "#ffffff", border: "1px solid #e2e8f0" }}>
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center mb-4"
                    style={{ background: "rgba(5,150,105,0.08)", border: "1px solid rgba(5,150,105,0.15)" }}
                  >
                    <Icon className="w-5 h-5" style={{ color: "#10b981" }} />
                  </div>
                  <h3 className="text-sm font-bold mb-2" style={{ color: "#0f172a" }}>{cap.title}</h3>
                  <p className="text-xs leading-relaxed" style={{ color: "#64748b" }}>{cap.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Testimonials ──────────────────────────────────────────────────── */}
      <section className="py-24 px-6 sm:px-12" style={{ background: "#ffffff" }}>
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-xs font-semibold tracking-[0.2em] uppercase mb-3" style={{ color: "#059669" }}>Client Results</p>
            <h2 className="text-3xl sm:text-4xl font-bold" style={{ fontFamily: "'Playfair Display', serif", color: "#0f172a" }}>Trusted by Intelligence Teams</h2>
          </div>
          <div className="grid md:grid-cols-2 gap-8">
            {/* Meridian Capital Group */}
            <div className="p-8 rounded-2xl" style={{ background: "#f8fafc", border: "1px solid #e2e8f0" }}>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold" style={{ background: "linear-gradient(135deg, #059669, #0d9488)", color: "#fff" }}>MC</div>
                <div>
                  <div className="font-semibold text-sm" style={{ color: "#0f172a" }}>Meridian Capital Group</div>
                  <div className="text-xs" style={{ color: "#64748b" }}>Tier-2 Investment Bank &bull; London</div>
                </div>
              </div>
              <blockquote className="text-sm leading-relaxed mb-6" style={{ color: "#475569", fontStyle: "italic" }}>
                &ldquo;TriveraCore replaced four separate platforms and gave us capabilities we didn&rsquo;t have before. Our analysts now complete enhanced due diligence in 2.1 days instead of 5.7 — and the AI report writer alone saves us 12 hours per week.&rdquo;
              </blockquote>
              <div className="flex gap-6">
                <div><div className="text-xl font-bold" style={{ color: "#059669" }}>63%</div><div className="text-xs" style={{ color: "#94a3b8" }}>Faster Turnaround</div></div>
                <div><div className="text-xl font-bold" style={{ color: "#059669" }}>&pound;340K</div><div className="text-xs" style={{ color: "#94a3b8" }}>Annual Savings</div></div>
                <div><div className="text-xl font-bold" style={{ color: "#059669" }}>4&rarr;1</div><div className="text-xs" style={{ color: "#94a3b8" }}>Tools Consolidated</div></div>
              </div>
              <button onClick={() => setLocation("/case-studies")} className="mt-6 text-xs font-semibold flex items-center gap-1" style={{ color: "#059669", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Read Full Case Study <ChevronRight className="w-3 h-3" /></button>
            </div>
            {/* Sentinel Risk Advisory */}
            <div className="p-8 rounded-2xl" style={{ background: "#f8fafc", border: "1px solid #e2e8f0" }}>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold" style={{ background: "linear-gradient(135deg, #f59e0b, #d97706)", color: "#fff" }}>SR</div>
                <div>
                  <div className="font-semibold text-sm" style={{ color: "#0f172a" }}>Sentinel Risk Advisory</div>
                  <div className="text-xs" style={{ color: "#64748b" }}>Intelligence Consultancy &bull; Dubai</div>
                </div>
              </div>
              <blockquote className="text-sm leading-relaxed mb-6" style={{ color: "#475569", fontStyle: "italic" }}>
                &ldquo;Before TriveraCore, our analysts juggled five different platforms. Now everything flows through one system — from OSINT collection to final report delivery. The investigation playbooks alone transformed how we onboard new analysts.&rdquo;
              </blockquote>
              <div className="flex gap-6">
                <div><div className="text-xl font-bold" style={{ color: "#f59e0b" }}>60%</div><div className="text-xs" style={{ color: "#94a3b8" }}>Faster Delivery</div></div>
                <div><div className="text-xl font-bold" style={{ color: "#f59e0b" }}>75%</div><div className="text-xs" style={{ color: "#94a3b8" }}>Throughput Increase</div></div>
                <div><div className="text-xl font-bold" style={{ color: "#f59e0b" }}>5&rarr;1</div><div className="text-xs" style={{ color: "#94a3b8" }}>Tools Consolidated</div></div>
              </div>
              <button onClick={() => setLocation("/case-studies")} className="mt-6 text-xs font-semibold flex items-center gap-1" style={{ color: "#f59e0b", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Read Full Case Study <ChevronRight className="w-3 h-3" /></button>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA Section ─────────────────────────────────────────────────────── */}
      <section className="py-24 px-6 sm:px-12" style={{ background: "#f8fafc" }}>
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-bold mb-6" style={{ fontFamily: "'Playfair Display', serif", color: "#0f172a" }}>
            Ready to unify your operations?
          </h2>
          <p className="text-base mb-10" style={{ color: "#64748b" }}>
            From signal detection to case closure — intelligence, investigations, financial crime,
            compliance, and executive protection in one platform.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-center">
            <button
              onClick={isAuthenticated ? handleGoToDashboard : handleSignIn}
              className="flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-semibold transition-all"
              style={{
                background: "linear-gradient(135deg, #059669, #0d9488)",
                color: "#fff",
                boxShadow: "0 4px 30px rgba(5,150,105,0.25)",
              }}
            >
              {isAuthenticated ? "Go to Dashboard" : "Access Platform"} <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLocation("/demo")}
              className="flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-medium"
              style={{ color: "#475569", border: "1px solid #e2e8f0" }}
            >
              Interactive Demo <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* ── Contact Form ─────────────────────────────────────────────────── */}
      <section id="contact" className="py-24 px-6 sm:px-12" style={{ background: "#0a0f1a" }}>
        <div className="max-w-4xl mx-auto">
          <div className="grid md:grid-cols-2 gap-12 items-start">
            {/* Left: Info */}
            <div>
              <h2 className="text-3xl sm:text-4xl font-bold mb-4" style={{ fontFamily: "'Playfair Display', serif", color: "#f1f5f9" }}>
                Get in Touch
              </h2>
              <p className="text-base mb-8" style={{ color: "#94a3b8" }}>
                Interested in TriveraCore for your team? Fill out the form and we'll schedule a walkthrough tailored to your operations.
              </p>
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg flex items-center justify-center" style={{ background: "rgba(5,150,105,0.1)" }}>
                    <MessageSquare className="h-5 w-5" style={{ color: "#10b981" }} />
                  </div>
                  <div>
                    <p className="text-sm font-medium" style={{ color: "#e2e8f0" }}>Personalised Demo</p>
                    <p className="text-xs" style={{ color: "#64748b" }}>We'll walk through the workspaces relevant to your team</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg flex items-center justify-center" style={{ background: "rgba(245,158,11,0.1)" }}>
                    <Clock className="h-5 w-5" style={{ color: "#f59e0b" }} />
                  </div>
                  <div>
                    <p className="text-sm font-medium" style={{ color: "#e2e8f0" }}>Quick Response</p>
                    <p className="text-xs" style={{ color: "#64748b" }}>We typically respond within 24 hours</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg flex items-center justify-center" style={{ background: "rgba(5,150,105,0.1)" }}>
                    <Lock className="h-5 w-5" style={{ color: "#10b981" }} />
                  </div>
                  <div>
                    <p className="text-sm font-medium" style={{ color: "#e2e8f0" }}>Confidential</p>
                    <p className="text-xs" style={{ color: "#64748b" }}>Your information is handled with strict confidentiality</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Form */}
            <div className="rounded-2xl p-6 sm:p-8" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              {contactSubmitted ? (
                <div className="text-center py-8">
                  <div className="h-14 w-14 rounded-full mx-auto mb-4 flex items-center justify-center" style={{ background: "rgba(34,197,94,0.15)" }}>
                    <CheckCircle2 className="h-7 w-7" style={{ color: "#22c55e" }} />
                  </div>
                  <h3 className="text-xl font-bold mb-2" style={{ color: "#f1f5f9" }}>Inquiry Received</h3>
                  {inquiryRef && (
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg mb-4" style={{ background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.2)" }}>
                      <span className="text-xs" style={{ color: "#94a3b8" }}>Reference:</span>
                      <span className="text-sm font-mono font-bold" style={{ color: "#34d399" }}>{inquiryRef}</span>
                    </div>
                  )}
                  <p className="text-sm mb-1" style={{ color: "#94a3b8" }}>Thank you for reaching out. Your inquiry has been logged and our team will respond within 24 hours.</p>
                  <p className="text-xs mt-3" style={{ color: "#64748b" }}>Please save your reference number for tracking purposes.</p>
                  <button onClick={() => { setContactSubmitted(false); setInquiryRef(""); }} className="mt-6 text-sm font-medium" style={{ color: "#10b981" }}>Send another message</button>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1.5" style={{ color: "#94a3b8" }}>Name *</label>
                      <input
                        required value={contactName} onChange={(e) => setContactName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none transition-colors"
                        style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#f1f5f9" }}
                        placeholder="Your name"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1.5" style={{ color: "#94a3b8" }}>Email *</label>
                      <input
                        required type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none transition-colors"
                        style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#f1f5f9" }}
                        placeholder="you@company.com"
                      />
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium mb-1.5" style={{ color: "#94a3b8" }}>Company</label>
                      <input
                        value={contactCompany} onChange={(e) => setContactCompany(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none transition-colors"
                        style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#f1f5f9" }}
                        placeholder="Company name"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1.5" style={{ color: "#94a3b8" }}>Phone</label>
                      <input
                        value={contactPhone} onChange={(e) => setContactPhone(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none transition-colors"
                        style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#f1f5f9" }}
                        placeholder="+44 7xxx xxx xxx"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1.5" style={{ color: "#94a3b8" }}>Message *</label>
                    <textarea
                      required value={contactMessage} onChange={(e) => setContactMessage(e.target.value)}
                      rows={4}
                      className="w-full px-3.5 py-2.5 rounded-lg text-sm outline-none transition-colors resize-none"
                      style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#f1f5f9" }}
                      placeholder="Tell us about your team and what you're looking for..."
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitInquiry.isPending}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all"
                    style={{
                      background: "linear-gradient(135deg, #059669, #0d9488)",
                      color: "#fff",
                      opacity: submitInquiry.isPending ? 0.7 : 1,
                    }}
                  >
                    {submitInquiry.isPending ? "Sending..." : "Send Inquiry"}
                    {!submitInquiry.isPending && <ArrowRight className="w-4 h-4" />}
                  </button>
                  <p className="text-xs text-center" style={{ color: "#475569" }}>Your information is kept confidential and never shared.</p>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────────────────────── */}
      <footer className="py-12 px-6 sm:px-12" style={{ background: "#060a12", borderTop: "1px solid rgba(16,185,129,0.08)" }}>
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row items-start justify-between gap-10 mb-10">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <TcBadge size={28} />
                <span className="text-sm font-bold tracking-[0.18em]" style={{ fontFamily: "'Playfair Display', serif", color: "#e2e8f0" }}>
                  TRIVERACORE
                </span>
              </div>
              <p className="text-xs max-w-xs" style={{ color: "#64748b" }}>
                Unified intelligence operations platform for corporate security, investigations, compliance, and private investigation teams.
              </p>
            </div>

            <div className="flex gap-16">
              <div>
                <p className="text-xs font-semibold tracking-wide mb-3" style={{ color: "#94a3b8" }}>Platform</p>
                <ul className="space-y-2">
                  <li><a href="#workspaces" className="text-xs" style={{ color: "#64748b" }}>Workspaces</a></li>
                  <li><a href="#capabilities" className="text-xs" style={{ color: "#64748b" }}>Capabilities</a></li>
                  <li><button onClick={() => setLocation("/platform-flow")} className="text-xs" style={{ color: "#64748b", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Architecture</button></li>
                  <li><button onClick={() => setLocation("/demo")} className="text-xs" style={{ color: "#64748b", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Interactive Demo</button></li>
                  <li><button onClick={() => setLocation("/case-studies")} className="text-xs" style={{ color: "#64748b", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Case Studies</button></li>
                  <li><button onClick={() => setLocation("/roi-calculator")} className="text-xs" style={{ color: "#64748b", background: "none", border: "none", cursor: "pointer", padding: 0 }}>ROI Calculator</button></li>
                  <li><button onClick={() => setLocation("/book-demo")} className="text-xs" style={{ color: "#64748b", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Book a Demo</button></li>
                  <li><button onClick={() => setLocation("/faq")} className="text-xs" style={{ color: "#64748b", background: "none", border: "none", cursor: "pointer", padding: 0 }}>FAQ</button></li>
                  <li><button onClick={() => setLocation("/partners")} className="text-xs" style={{ color: "#64748b", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Partners</button></li>
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold tracking-wide mb-3" style={{ color: "#94a3b8" }}>Access</p>
                <ul className="space-y-2">
                  <li><button onClick={isAuthenticated ? handleGoToDashboard : handleSignIn} className="text-xs" style={{ color: "#64748b", background: "none", border: "none", cursor: "pointer", padding: 0 }}>{isAuthenticated ? "Dashboard" : "Sign In"}</button></li>
                  <li><button onClick={() => setLocation("/request-status")} className="text-xs" style={{ color: "#64748b", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Request Status</button></li>
                  <li><button onClick={() => setLocation("/white-paper")} className="text-xs" style={{ color: "#64748b", background: "none", border: "none", cursor: "pointer", padding: 0 }}>White Paper</button></li>
                  <li><button onClick={() => setLocation("/compare")} className="text-xs" style={{ color: "#64748b", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Compare</button></li>
                </ul>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-8" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
            <div className="flex items-center gap-2 text-xs" style={{ color: "#475569" }}>
              <Lock className="w-3 h-3" />
              Secured Access · End-to-End Encryption · Multi-Tenant Isolation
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
