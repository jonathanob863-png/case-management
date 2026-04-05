/**
 * Team Operations Portal Public Demo Mode
 * Full interactive showcase of all 9 workspaces with screenshots, workflows, and feature depth.
 * Accessible at /demo without login.
 */
import { useState } from "react";
import {
  Shield, Search, FileText, BarChart2, Users, Brain, Settings,
  BookOpen, AlertTriangle, ChevronRight, CheckCircle2, ArrowRight,
  Eye, Target, Scale, Building2, Briefcase, Globe, Lock,
  Zap, Clock, TrendingUp, Layers, Activity, Database,
  MessageSquare, Bot, Crosshair, Fingerprint
} from "lucide-react";

const SCREENSHOTS = {
  razor: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/razor-dashboard_609cc6a2.webp",
  cases: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/case-management_11664047.webp",
  hr: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/hr-investigations_86d2257c.webp",
  compliance: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/compliance-hub_e46e7b45.webp",
  execProtection: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/exec-protection_67ac364b.webp",
  financial: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/financial-intelligence_b30d7ffc.webp",
  operations: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/operations-team_cf05937d.webp",
  knowledge: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/knowledge-base_061cf165.webp",
  admin: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/admin-console_2a4ba8da.webp",
  supplyChain: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/supply-chain_d1c978a8.webp",
};

interface WorkspaceTab {
  id: string;
  label: string;
  icon: React.ReactNode;
  color: string;
  screenshot: string;
  headline: string;
  description: string;
  workflow: { step: string; detail: string }[];
  features: { title: string; desc: string; icon: React.ReactNode }[];
  stats: { label: string; value: string }[];
  modules: string[];
}

const WORKSPACES: WorkspaceTab[] = [
  {
    id: "cases",
    label: "Case Management",
    icon: <Briefcase size={18} />,
    color: "#3b82f6",
    screenshot: SCREENSHOTS.cases,
    headline: "End-to-End Case Lifecycle Management",
    description: "The core workflow engine. Supervisors assign templated work, analysts execute investigations, record time, and deliver reports to clients via chat or email. Every case has a full audit trail from creation to archive.",
    workflow: [
      { step: "Supervisor assigns case", detail: "Select a template (Due Diligence, Background Check, Financial Crime, etc.), assign to analyst, set priority and deadline" },
      { step: "Analyst conducts work", detail: "AI writing assistant helps draft report sections. Built-in search tools, entity registers, and OSINT feeds available in-context" },
      { step: "Review & approval", detail: "Supervisor reviews completed work via the Review Workflow queue. Approve, reject with comments, or request revisions" },
      { step: "Deliver to client", detail: "Send finalised report via secure chat or email. Record billable hours. Close case — reports auto-archive and GDPR retention flags apply" },
    ],
    features: [
      { title: "AI Report Writer", desc: "Draft, improve, and summarise report sections with AI. Grammar and spelling checks built in.", icon: <Brain size={18} /> },
      { title: "Template Library", desc: "Pre-built templates for Due Diligence, Background Checks, Financial Crime, DDRS, Risk Assessment, and custom formats.", icon: <FileText size={18} /> },
      { title: "Auto-Archive & Retention", desc: "When a case closes, reports archive automatically and GDPR data retention rules flag deletion dates.", icon: <Lock size={18} /> },
      { title: "Section Management", desc: "Add, edit, delete, and undo report sections. Full version history on every change.", icon: <Layers size={18} /> },
    ],
    stats: [
      { label: "Active Cases", value: "24" },
      { label: "Templates", value: "7" },
      { label: "Avg. Turnaround", value: "3.2 days" },
      { label: "Completion Rate", value: "94%" },
    ],
    modules: ["Cases", "Analyst Queue", "Case Stream", "Review Workflow", "Service Requests"],
  },
  {
    id: "razor",
    label: "RAZOR Intelligence",
    icon: <Zap size={18} />,
    color: "#ef4444",
    screenshot: SCREENSHOTS.razor,
    headline: "Real-Time OSINT Monitoring & AI Classification",
    description: "RAZOR aggregates live intelligence feeds from multiple open-source channels, uses AI (Sentinel) to auto-classify threats by severity, and enables analysts to escalate critical items to the team instantly — not to a case, but via in-app notifications and Slack/Teams webhooks.",
    workflow: [
      { step: "Configure monitors", detail: "Set up keyword-based monitoring searches across RSS, news, social media, and dark web feeds. 9 monitor configurations supported." },
      { step: "AI auto-classifies", detail: "Sentinel AI processes every incoming entry — assigns severity (Critical/High/Medium/Low), category, and confidence score automatically." },
      { step: "Analyst reviews & escalates", detail: "Review flagged entries. Escalate critical items — team gets instant in-app notifications and Slack/Teams alerts. No case creation needed." },
      { step: "Generate shift brief", detail: "AI generates a formatted intelligence summary for handover between shifts. One click to a shareable brief." },
    ],
    features: [
      { title: "Sentinel AI Engine", desc: "Auto-classifies every OSINT entry with severity, category, and confidence scoring. Learns from analyst feedback.", icon: <Brain size={18} /> },
      { title: "Live Feed Dashboard", desc: "Real-time scrolling feed with severity badges, source attribution, and one-click escalation buttons.", icon: <Activity size={18} /> },
      { title: "Team Escalation", desc: "Escalations go to in-app notifications + Slack/Teams webhooks. Not case creation — keeps RAZOR fast and focused.", icon: <MessageSquare size={18} /> },
      { title: "Watchlist Tracking", desc: "Maintain watchlists of persons, entities, and keywords. Auto-flag when they appear in any feed.", icon: <Eye size={18} /> },
    ],
    stats: [
      { label: "Live Entries", value: "529+" },
      { label: "Monitors", value: "9" },
      { label: "AI Accuracy", value: "87%" },
      { label: "Avg. Response", value: "< 4 min" },
    ],
    modules: ["RAZOR Dashboard", "Live Feed", "Monitors", "Watchlists", "Shift Briefs", "Escalation Log"],
  },
  {
    id: "investigations",
    label: "Investigations",
    icon: <Search size={18} />,
    color: "#8b5cf6",
    screenshot: SCREENSHOTS.hr,
    headline: "HR, Supply Chain & Background Investigations",
    description: "Specialised investigation workspaces for HR misconduct, supply chain theft, and background checks. Each type has its own workflow, evidence management, and reporting templates — all connected to the central case management system.",
    workflow: [
      { step: "Open investigation", detail: "Choose type: HR Misconduct, Supply Chain Theft, or Background Check. Auto-generates the right template and evidence checklist." },
      { step: "Gather evidence", detail: "Use the 5 W's framework (Who, What, When, Where, Why). Attach documents, link entities from the Entity Register, cross-reference country risk." },
      { step: "Build entity graph", detail: "Map relationships between subjects, companies, and locations. Visualise connections that aren't obvious from individual records." },
      { step: "Generate report", detail: "AI-assisted report generation using the investigation template. Export to PDF or send via the case management delivery workflow." },
    ],
    features: [
      { title: "HR Investigations", desc: "Workplace misconduct, harassment, policy violations. 5 W's evidence framework with witness tracking.", icon: <Users size={18} /> },
      { title: "Supply Chain & Cargo Theft", desc: "Track cargo theft, freight fraud, and supply chain security incidents by region and incident type.", icon: <Building2 size={18} /> },
      { title: "Entity Graph", desc: "Visual relationship mapping between subjects, companies, addresses, and financial connections.", icon: <Globe size={18} /> },
      { title: "Search Builder", desc: "Build complex search queries across all intelligence databases. Save and reuse search templates.", icon: <Search size={18} /> },
    ],
    stats: [
      { label: "Active Cases", value: "12" },
      { label: "Entities Tracked", value: "25" },
      { label: "Countries Covered", value: "15" },
      { label: "Risk Assessments", value: "38" },
    ],
    modules: ["HR Investigations", "Supply Chain", "Investigation Case Files", "Entity Graph", "Entity Register", "Country Risk Register", "Search Builder"],
  },
  {
    id: "compliance",
    label: "Compliance & Governance",
    icon: <Shield size={18} />,
    color: "#10b981",
    screenshot: SCREENSHOTS.compliance,
    headline: "GDPR, ISO 27001, AI Governance & MCA/RCSA",
    description: "A unified compliance hub covering data protection (GDPR), information security (ISO 27001), AI model governance, and management control attestation. Every framework has its own tracking, evidence collection, and reporting — all feeding into a single compliance posture view.",
    workflow: [
      { step: "Assess current posture", detail: "The Compliance Hub dashboard shows pass/fail/pending status across all frameworks. Identify gaps at a glance." },
      { step: "Run attestation cycle", detail: "MCA/RCSA: managers self-assess 12 controls across 8 categories (Sanctions, KYC, AML, GDPR, IT Security, Third Party, Operations, Training)." },
      { step: "Track findings & remediation", detail: "ISO Audit Tracker manages findings from internal/external audits. Assign corrective actions with deadlines." },
      { step: "AI Red Teaming", detail: "Run 8 adversarial scenarios against your AI models — prompt injection, data exfiltration, jailbreak, PII leakage, bias, hallucination." },
    ],
    features: [
      { title: "GDPR Compliance", desc: "ROPA, DPIA, breach notifications, data subject requests, consent management, and video evidence retention.", icon: <Lock size={18} /> },
      { title: "ISO 27001 Audit", desc: "Full audit lifecycle: planning, finding management, corrective actions, evidence collection, and certification tracking.", icon: <CheckCircle2 size={18} /> },
      { title: "AI Governance", desc: "Model registry, usage analytics, bias audits, incident tracking, policy compliance, and AI Red Teaming with 8 adversarial scenarios.", icon: <Brain size={18} /> },
      { title: "MCA/RCSA Attestation", desc: "Manager Control Assessment across 12 controls and 8 categories. Track completion rates and risk distribution.", icon: <Scale size={18} /> },
    ],
    stats: [
      { label: "Frameworks", value: "4" },
      { label: "Controls Tracked", value: "12" },
      { label: "Red Team Scenarios", value: "8" },
      { label: "Compliance Score", value: "78%" },
    ],
    modules: ["GDPR Compliance", "ISO Audit Tracker", "AI Governance", "MCA/RCSA Attestation"],
  },
  {
    id: "execProtection",
    label: "Exec Protection",
    icon: <Target size={18} />,
    color: "#f59e0b",
    screenshot: SCREENSHOTS.execProtection,
    headline: "Executive Digital Risk & Online Presence Monitoring",
    description: "Monitor and protect executive digital footprints. Track online risk profiles, social media exposure, data broker listings, and potential impersonation attempts. Generate risk scores and remediation recommendations.",
    workflow: [
      { step: "Build executive profile", detail: "Create profiles for each protected executive. Map their known online presence — social media, public records, corporate bios." },
      { step: "Scan for exposure", detail: "Automated scanning for data broker listings, leaked credentials, social media mentions, and domain impersonation attempts." },
      { step: "Assess risk score", detail: "AI-generated risk score based on exposure level, threat landscape, and executive's public profile. Updated continuously." },
      { step: "Remediate & report", detail: "Generate takedown requests, data broker opt-outs, and monthly executive protection reports for the security committee." },
    ],
    features: [
      { title: "Online Risk Profiles", desc: "Comprehensive digital footprint mapping with risk scoring for each executive.", icon: <Fingerprint size={18} /> },
      { title: "Threat Monitoring", desc: "Continuous scanning for impersonation, credential leaks, and hostile mentions.", icon: <AlertTriangle size={18} /> },
      { title: "Exec Intel Dashboard", desc: "Aggregated intelligence view across all protected executives with trend analysis.", icon: <BarChart2 size={18} /> },
      { title: "Remediation Tracking", desc: "Track takedown requests, data broker removals, and security recommendations.", icon: <CheckCircle2 size={18} /> },
    ],
    stats: [
      { label: "Profiles Monitored", value: "8" },
      { label: "Risk Alerts", value: "23" },
      { label: "Takedowns Filed", value: "12" },
      { label: "Avg. Risk Score", value: "42/100" },
    ],
    modules: ["Online Risk Profile", "Exec Intel Dashboard", "Threat Monitoring", "Remediation Log"],
  },
  {
    id: "financial",
    label: "Financial Intelligence",
    icon: <TrendingUp size={18} />,
    color: "#06b6d4",
    screenshot: SCREENSHOTS.financial,
    headline: "Due Diligence, PEP/Sanctions Screening & AML",
    description: "Full financial crime investigation toolkit. Run due diligence reports with automated PEP and sanctions screening, trace financial flows, manage KYC profiles, and generate MLRO-ready reports with AI-assisted narratives and risk scoring.",
    workflow: [
      { step: "Create due diligence report", detail: "Select subject (individual or entity). System auto-runs PEP screening, sanctions checks, and adverse media scans." },
      { step: "KYC/AML deep dive", detail: "Review KYC profiles with risk ratings. Check adverse media hits, PEP status, and sanctions matches. AI highlights anomalies." },
      { step: "Financial flow analysis", detail: "Trace transaction patterns, identify suspicious activity, and build financial crime narratives with AI assistance." },
      { step: "MLRO sign-off", detail: "Route completed reports to the Money Laundering Reporting Officer for review and sign-off. Full audit trail maintained." },
    ],
    features: [
      { title: "Due Diligence Reports", desc: "Automated PEP & sanctions screening, AI-generated narratives, and risk scoring. 15+ reports with MLRO sign-off workflow.", icon: <FileText size={18} /> },
      { title: "KYC/AML Hub", desc: "Centralised KYC profile management with adverse media monitoring, PEP status tracking, and sanctions hit alerts.", icon: <Database size={18} /> },
      { title: "PEP & Sanctions Screening", desc: "Real-time screening against OFAC, EU, UN, and HMT sanctions lists. PEP database with relationship mapping.", icon: <Shield size={18} /> },
      { title: "Crypto Investigation", desc: "Cryptocurrency transaction tracing and wallet analysis for financial crime investigations.", icon: <Globe size={18} /> },
    ],
    stats: [
      { label: "Total Reports", value: "15" },
      { label: "PEP Matches", value: "3" },
      { label: "Sanctions Hits", value: "3" },
      { label: "High/Critical", value: "33%" },
    ],
    modules: ["Financial Dashboard", "Financial Investigations", "KYC/AML Hub", "Search Builder", "Financial Crime Report", "Crypto Report"],
  },
  {
    id: "operations",
    label: "Operations & Team",
    icon: <BarChart2 size={18} />,
    color: "#8b5cf6",
    screenshot: SCREENSHOTS.operations,
    headline: "Task Management, Reporting & Team Performance",
    description: "The operational backbone. Track tasks across all coordinators, manage workload distribution, generate weekly/monthly reports with AI, and monitor team performance via scorecards. Built for managers who need visibility without micromanaging.",
    workflow: [
      { step: "Assign & track tasks", detail: "T&D Dashboard: 48 tasks across all coordinators with status, priority, assignee, and due dates. Kanban and list views." },
      { step: "Monitor workload", detail: "Team Workload view shows task distribution per analyst. Hours Capacity tracks weekly hours with running totals." },
      { step: "Generate reports", detail: "AI-powered weekly recap generation — one click to a formatted report. Monthly reports, scorecards, and cost analysis." },
      { step: "Review performance", detail: "Scorecard Dashboard with regional KPI tracking, trend analysis, and target setting. Coverage reports show analyst utilisation." },
    ],
    features: [
      { title: "T&D Task Dashboard", desc: "48 tasks with Kanban view, status filters, assignee management, and AI-generated weekly recaps.", icon: <CheckCircle2 size={18} /> },
      { title: "Report Builder", desc: "Automated report generation with 7 report types. Schedule recurring reports. Export to multiple formats.", icon: <FileText size={18} /> },
      { title: "Scorecard & Analytics", desc: "Regional KPI tracking, cost scorecards, team analytics, and saved snapshots for trend comparison.", icon: <BarChart2 size={18} /> },
      { title: "Hours & Capacity", desc: "Track billable hours per coordinator. Capacity planning with analyst schedule management.", icon: <Clock size={18} /> },
    ],
    stats: [
      { label: "Active Tasks", value: "48" },
      { label: "In Progress", value: "20" },
      { label: "Completed", value: "20" },
      { label: "Report Types", value: "7" },
    ],
    modules: ["T&D Dashboard", "Team Workload", "Hours Capacity", "Schedule", "Analyst Schedules", "Coverage Report", "Report Builder", "Report Templates", "Weekly Report", "Monthly Report", "Scorecard", "Cost Scorecard"],
  },
  {
    id: "knowledge",
    label: "Knowledge Base",
    icon: <BookOpen size={18} />,
    color: "#ec4899",
    screenshot: SCREENSHOTS.knowledge,
    headline: "SOPs, Training, AI Assistant & Platform Documentation",
    description: "46 Standard Operating Procedures, a 13-week onboarding curriculum, learning tracks, and an AI-powered SOP Bot that answers questions about any procedure. Every module has a corresponding SOP. All downloadable as Word documents.",
    workflow: [
      { step: "Onboard new analysts", detail: "13-week structured curriculum covering all platform modules. Progress tracking and completion certificates." },
      { step: "Reference SOPs", detail: "46 SOPs covering every operational procedure. Searchable, categorised (Core, Intelligence, Operations, Compliance, Platform, Admin)." },
      { step: "Ask the AI", detail: "SOP Bot answers natural language questions about any procedure. 'How do I escalate a RAZOR entry?' — instant, accurate answer." },
      { step: "Watch training videos", detail: "Video library with module walkthroughs. System presentation for stakeholder demos." },
    ],
    features: [
      { title: "SOP Bot (AI)", desc: "Ask questions about any SOP or working instruction. AI searches all 46 documents and returns contextual answers.", icon: <Bot size={18} /> },
      { title: "Training Centre", desc: "23 training modules across 6 categories. 13-week onboarding curriculum with learning tracks and team leaderboard.", icon: <BookOpen size={18} /> },
      { title: "Platform Docs", desc: "Full platform documentation with architecture guides, API references, and integration instructions.", icon: <FileText size={18} /> },
      { title: "Help Centre", desc: "Searchable knowledge base with FAQs, troubleshooting guides, and feature walkthroughs.", icon: <MessageSquare size={18} /> },
    ],
    stats: [
      { label: "SOPs", value: "46" },
      { label: "Training Modules", value: "23" },
      { label: "Onboarding Weeks", value: "13" },
      { label: "Categories", value: "6" },
    ],
    modules: ["SOP Bot", "Platform Docs", "Help Centre", "Training Portal", "Training", "Videos", "System Presentation"],
  },
  {
    id: "admin",
    label: "Admin & Platform",
    icon: <Settings size={18} />,
    color: "#64748b",
    screenshot: SCREENSHOTS.admin,
    headline: "Multi-Tenant Administration, AI Config & System Health",
    description: "Full platform administration with multi-tenant management, user roles, AI provider configuration, system health monitoring, security logging, and SaaS client management. Built for platform operators who manage multiple client deployments.",
    workflow: [
      { step: "Manage tenants", detail: "Create client tenants, manage billing, configure workspace access, and set AI usage limits per tenant." },
      { step: "Configure AI providers", detail: "Set up LLM providers, adjust model parameters, and monitor AI usage across all tenants." },
      { step: "Monitor system health", detail: "Real-time health dashboard with database connectivity, API latency, and service status checks." },
      { step: "Audit & security", detail: "195+ activity log entries. Security log with authentication events, permission changes, and suspicious activity alerts." },
    ],
    features: [
      { title: "Multi-Tenant Management", desc: "Manage client tenants with isolated data, billing, workspace configuration, and AI usage limits.", icon: <Building2 size={18} /> },
      { title: "AI Red Teaming", desc: "8 adversarial scenarios to test AI model security: prompt injection, data exfiltration, jailbreak, PII leakage, bias testing.", icon: <Crosshair size={18} /> },
      { title: "Identity Governance", desc: "IAM roles, JML (Joiner/Mover/Leaver) lifecycle management, and access certification campaigns.", icon: <Fingerprint size={18} /> },
      { title: "Build Your Platform", desc: "White-label configurator for SaaS deployments. Customise branding, modules, and feature sets per client.", icon: <Layers size={18} /> },
    ],
    stats: [
      { label: "Total Users", value: "4" },
      { label: "Active Tenants", value: "1" },
      { label: "System Status", value: "Live" },
      { label: "Activity Log", value: "195+" },
    ],
    modules: ["Admin Console", "System Health", "Security Log", "Identity Governance", "SaaS Clients", "AI Analysts", "Workspace Sharing", "Stakeholder Portals", "Notification Rules", "Integrations", "Build Your Platform", "API Keys", "Deployment Settings", "AI Provider Settings", "Team Analytics", "Exec Summary"],
  },
];

export default function DemoMode() {
  const [activeTab, setActiveTab] = useState("cases");
  const activeWorkspace = WORKSPACES.find((w) => w.id === activeTab) || WORKSPACES[0];

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Hero */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-900/30 via-gray-950 to-purple-900/20" />
        <div className="relative max-w-7xl mx-auto px-6 pt-16 pb-12">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-yellow-400 to-amber-500 flex items-center justify-center">
              <Shield size={22} className="text-gray-900" />
            </div>
            <span className="text-2xl font-bold tracking-tight">Team Operations Portal</span>
            <span className="px-3 py-1 rounded-full bg-yellow-400/10 text-yellow-400 text-xs font-semibold border border-yellow-400/20 ml-2">
              INTERACTIVE DEMO
            </span>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mt-6 mb-4 leading-tight">
            Intelligence, Investigations &<br />Compliance Platform
          </h1>
          <p className="text-lg text-gray-400 max-w-2xl mb-8">
            9 integrated workspaces. 116 pages. 62 backend routers. 46 SOPs.
            Built for corporate security, intelligence, and compliance teams
            who need everything in one place.
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href="/hub"
              className="px-6 py-3 bg-yellow-400 text-gray-900 font-semibold rounded-lg hover:bg-yellow-300 transition-colors"
            >
              Sign In to Full Platform
            </a>
            <a
              href="#workspaces"
              className="px-6 py-3 border border-gray-700 text-gray-300 rounded-lg hover:border-gray-500 transition-colors"
            >
              Explore Workspaces Below
            </a>
          </div>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="border-y border-gray-800 bg-gray-900/50">
        <div className="max-w-7xl mx-auto px-6 py-6 grid grid-cols-2 md:grid-cols-5 gap-6">
          {[
            { label: "Workspaces", value: "9" },
            { label: "Pages", value: "116" },
            { label: "Backend Routers", value: "62" },
            { label: "SOPs & Guides", value: "46" },
            { label: "Training Modules", value: "23" },
          ].map((s) => (
            <div key={s.label} className="text-center">
              <div className="text-2xl font-bold text-yellow-400">{s.value}</div>
              <div className="text-xs text-gray-500 mt-1">{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Workspace Tabs */}
      <div id="workspaces" className="max-w-7xl mx-auto px-6 pt-12">
        <h2 className="text-2xl font-bold mb-6">Explore Each Workspace</h2>
        <div className="flex flex-wrap gap-2 mb-8">
          {WORKSPACES.map((ws) => (
            <button
              key={ws.id}
              onClick={() => setActiveTab(ws.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === ws.id
                  ? "text-gray-900 shadow-lg"
                  : "bg-gray-800/50 text-gray-400 hover:bg-gray-800 hover:text-gray-200"
              }`}
              style={activeTab === ws.id ? { backgroundColor: ws.color } : {}}
            >
              {ws.icon}
              {ws.label}
            </button>
          ))}
        </div>

        {/* Active Workspace Content */}
        <div className="space-y-8 pb-16">
          {/* Header + Screenshot */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div>
              <div
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-4"
                style={{ backgroundColor: activeWorkspace.color + "20", color: activeWorkspace.color }}
              >
                {activeWorkspace.icon}
                {activeWorkspace.label}
              </div>
              <h3 className="text-3xl font-bold mb-4">{activeWorkspace.headline}</h3>
              <p className="text-gray-400 leading-relaxed mb-6">{activeWorkspace.description}</p>

              {/* Stats */}
              <div className="grid grid-cols-2 gap-3">
                {activeWorkspace.stats.map((s) => (
                  <div key={s.label} className="bg-gray-800/50 rounded-lg p-3 border border-gray-700/50">
                    <div className="text-xl font-bold" style={{ color: activeWorkspace.color }}>
                      {s.value}
                    </div>
                    <div className="text-xs text-gray-500">{s.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Screenshot */}
            <div className="relative rounded-xl overflow-hidden border border-gray-700/50 shadow-2xl">
              <div className="absolute top-0 left-0 right-0 h-8 bg-gray-800 flex items-center px-3 gap-1.5 z-10">
                <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
                <div className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
                <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
                <span className="text-[10px] text-gray-500 ml-2">Team Operations Portal — {activeWorkspace.label}</span>
              </div>
              <img
                src={activeWorkspace.screenshot}
                alt={`${activeWorkspace.label} screenshot`}
                className="w-full mt-8 object-cover"
                style={{ maxHeight: "420px" }}
              />
            </div>
          </div>

          {/* Workflow */}
          <div>
            <h4 className="text-xl font-bold mb-4 flex items-center gap-2">
              <ArrowRight size={18} style={{ color: activeWorkspace.color }} />
              How It Works
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {activeWorkspace.workflow.map((w, i) => (
                <div
                  key={i}
                  className="bg-gray-800/30 border border-gray-700/50 rounded-lg p-4 relative"
                >
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold mb-3"
                    style={{ backgroundColor: activeWorkspace.color + "20", color: activeWorkspace.color }}
                  >
                    {i + 1}
                  </div>
                  <div className="font-semibold text-sm mb-2">{w.step}</div>
                  <div className="text-xs text-gray-500 leading-relaxed">{w.detail}</div>
                  {i < 3 && (
                    <ChevronRight
                      size={16}
                      className="absolute top-1/2 -right-3 text-gray-600 hidden lg:block"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Features */}
          <div>
            <h4 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Layers size={18} style={{ color: activeWorkspace.color }} />
              Key Capabilities
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeWorkspace.features.map((f, i) => (
                <div
                  key={i}
                  className="bg-gray-800/30 border border-gray-700/50 rounded-lg p-5 flex gap-4"
                >
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: activeWorkspace.color + "15", color: activeWorkspace.color }}
                  >
                    {f.icon}
                  </div>
                  <div>
                    <div className="font-semibold text-sm mb-1">{f.title}</div>
                    <div className="text-xs text-gray-500 leading-relaxed">{f.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Modules List */}
          <div>
            <h4 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Database size={18} style={{ color: activeWorkspace.color }} />
              Included Modules
            </h4>
            <div className="flex flex-wrap gap-2">
              {activeWorkspace.modules.map((m) => (
                <span
                  key={m}
                  className="px-3 py-1.5 bg-gray-800/50 border border-gray-700/50 rounded-lg text-xs text-gray-400"
                >
                  {m}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Cross-Platform Features */}
      <div className="border-t border-gray-800 bg-gray-900/30">
        <div className="max-w-7xl mx-auto px-6 py-16">
          <h2 className="text-2xl font-bold mb-2">Platform-Wide Capabilities</h2>
          <p className="text-gray-500 mb-8">Features that work across every workspace</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: <Bot size={22} />,
                title: "Floating AI Assistant",
                desc: "Available on every page. Ask questions about SOPs, navigate the platform, or report bugs. Powered by the same LLM that drives the report writer.",
                color: "#3b82f6",
              },
              {
                icon: <Crosshair size={22} />,
                title: "AI Red Teaming",
                desc: "8 adversarial scenarios test your AI models for prompt injection, data exfiltration, jailbreak, PII leakage, bias, and hallucination vulnerabilities.",
                color: "#ef4444",
              },
              {
                icon: <Building2 size={22} />,
                title: "Multi-Tenant Architecture",
                desc: "Every table has tenant isolation. Manage multiple client deployments from one platform with per-tenant billing, AI limits, and workspace configuration.",
                color: "#10b981",
              },
              {
                icon: <Lock size={22} />,
                title: "Auto-Archive & Retention",
                desc: "When cases close, reports archive automatically. GDPR data retention rules flag deletion dates. Full compliance audit trail.",
                color: "#f59e0b",
              },
              {
                icon: <Brain size={22} />,
                title: "AI Writing Assistant",
                desc: "Draft, improve, and summarise report sections with AI. Built into every report template. Grammar and spelling checks included.",
                color: "#8b5cf6",
              },
              {
                icon: <Activity size={22} />,
                title: "195+ Activity Log Entries",
                desc: "Every action is tracked: logins, case updates, report edits, escalations, configuration changes. Full security audit trail.",
                color: "#06b6d4",
              },
            ].map((f) => (
              <div
                key={f.title}
                className="bg-gray-800/30 border border-gray-700/50 rounded-lg p-6"
              >
                <div
                  className="w-11 h-11 rounded-lg flex items-center justify-center mb-4"
                  style={{ backgroundColor: f.color + "15", color: f.color }}
                >
                  {f.icon}
                </div>
                <div className="font-semibold mb-2">{f.title}</div>
                <div className="text-sm text-gray-500 leading-relaxed">{f.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CTA */}
      <div className="border-t border-gray-800">
        <div className="max-w-7xl mx-auto px-6 py-16 text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to see it live?</h2>
          <p className="text-gray-500 mb-8 max-w-lg mx-auto">
            Sign in to explore the full platform with real data, AI-powered features,
            and all 9 workspaces. Or contact us for a guided walkthrough.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <a
              href="/hub"
              className="px-8 py-3 bg-yellow-400 text-gray-900 font-semibold rounded-lg hover:bg-yellow-300 transition-colors"
            >
              Sign In to Platform
            </a>
            <a
              href="/"
              className="px-8 py-3 border border-gray-700 text-gray-300 rounded-lg hover:border-gray-500 transition-colors"
            >
              Back to Home
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
