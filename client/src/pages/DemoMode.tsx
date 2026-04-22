/**
 * TriveraCore Public Demo Mode
 * Full interactive showcase of all workspaces with screenshots, workflows, and feature depth.
 * Accessible at /demo without login.
 */
import { useState } from "react";
import { TcBadge } from "@/components/TcBadge";
import {
  Shield, Search, FileText, BarChart2, Users, Brain, Settings,
  BookOpen, AlertTriangle, ChevronRight, CheckCircle2, ArrowRight,
  Eye, Target, Scale, Building2, Briefcase, Globe, Lock,
  Zap, Clock, TrendingUp, Layers, Activity, Database,
  MessageSquare, Bot, Crosshair, Fingerprint, Radar, Workflow
} from "lucide-react";

const SCREENSHOTS = {
  razor: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/razor-dashboard_2db0823a.webp",
  cases: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/case-management_85200108.webp",
  hr: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/investigation-playbooks_afd3cad0.webp",
  compliance: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/compliance-audit_14992588.webp",
  execProtection: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/exec-protection_ce8a0855.webp",
  financial: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/financial-intelligence_f8e5940f.webp",
  operations: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/operations-scorecard_f41b1e2b.webp",
  knowledge: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/knowledge-sop_2ae34228.webp",
  admin: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/admin-console_89f423c4.webp",
  detectionEngine: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/detection-engine_d02dc48e.webp",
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
    description: "The core workflow engine. Supervisors assign templated work, analysts execute investigations with AI assistance, and completed reports are delivered through a structured review and approval pipeline. Every case maintains a full audit trail from creation through archive, with GDPR-compliant retention management.",
    workflow: [
      { step: "Assign templated work", detail: "Select from a library of case templates — due diligence, background checks, financial crime, risk assessments — assign to an analyst, set priority and SLA deadline." },
      { step: "Investigate with AI", detail: "Analysts work within the case using AI writing assistants, agentic report pipelines, built-in OSINT search tools, and entity registers. AI can auto-summarise case context and suggest next steps." },
      { step: "Review & approve", detail: "Completed work enters a supervisor review queue. Approve, reject with comments, or request revisions. AI-drafted communications available for each outcome." },
      { step: "Deliver & archive", detail: "Send finalised reports via secure chat, email, or Google Docs export. Record billable hours. Cases auto-archive with GDPR retention flags." },
    ],
    features: [
      { title: "Agentic Report Generation", desc: "AI-driven pipelines that research, draft, and refine complete investigation reports — from due diligence to financial crime — with human oversight at every stage.", icon: <Brain size={18} /> },
      { title: "Template Library", desc: "Pre-built templates for every investigation type. Each template defines sections, evidence requirements, and AI prompts tailored to the report format.", icon: <FileText size={18} /> },
      { title: "AI Case Assistant", desc: "Summarise case context, suggest next investigative steps, and draft stakeholder communications — all within the case workspace.", icon: <Bot size={18} /> },
      { title: "Auto-Archive & Retention", desc: "Closed cases archive automatically with GDPR data retention rules. Deletion dates are flagged and tracked for compliance.", icon: <Lock size={18} /> },
    ],
    modules: ["Cases", "Analyst Queue", "Case Stream", "Review Workflow", "Service Requests", "AI Summariser", "Comms Drafter"],
  },
  {
    id: "razor",
    label: "RAZOR Intelligence",
    icon: <Zap size={18} />,
    color: "#ef4444",
    screenshot: SCREENSHOTS.razor,
    headline: "Real-Time OSINT Monitoring, Auto-Escalation & Geospatial Alert Zones",
    description: "RAZOR aggregates live intelligence from open-source channels, uses Sentinel AI to auto-classify threats, and auto-escalates via configurable rules based on severity, confidence, category, and keywords. Geospatial alert zones trigger when live events (earthquakes, fires, aviation, outages) fall inside drawn boundaries. 3D MonitorCore globe visualises global threats in real time.",
    workflow: [
      { step: "Configure monitors", detail: "Set up keyword-based monitoring across RSS, news, social media, and specialised feeds. Each monitor runs continuously with configurable refresh intervals." },
      { step: "AI auto-classifies", detail: "Sentinel AI processes every incoming entry — assigns severity, category, and confidence score. Detection engine rules trigger automated alerts on pattern matches." },
      { step: "Analyst reviews & escalates", detail: "Review flagged entries on the live feed. Escalate critical items — team receives instant in-app notifications and webhook alerts." },
      { step: "Generate shift brief", detail: "AI generates a formatted intelligence summary for shift handover. One click to a shareable brief covering all activity during the watch period." },
    ],
    features: [
      { title: "Sentinel AI Engine", desc: "Auto-classifies every OSINT entry with severity, category, and confidence scoring. Learns from analyst feedback to improve accuracy over time.", icon: <Brain size={18} /> },
      { title: "Detection Engine", desc: "Custom rule builder for automated threat detection. Define conditions, thresholds, and actions — rules execute against every incoming intelligence item.", icon: <Radar size={18} /> },
      { title: "Auto-Escalation Rules", desc: "Configurable rules auto-escalate entries based on severity, confidence, category, region, and keywords — with instant notifications and owner alerts.", icon: <Eye size={18} /> },
      { title: "Geospatial Alert Zones", desc: "Draw circle, rectangle, or polygon zones on the map. Live events inside boundaries trigger alerts automatically. Integrated with earthquake, fire, aviation, and outage feeds.", icon: <Globe size={18} /> },
    ],
    modules: ["Central Command", "Live Feed", "Monitors", "Watchlists", "Shift Briefs", "Escalation Rules", "Geo Alert Zones", "3D MonitorCore", "Detection Rules", "Search Builder"],
  },
  {
    id: "investigations",
    label: "Investigations",
    icon: <Search size={18} />,
    color: "#8b5cf6",
    screenshot: SCREENSHOTS.hr,
    headline: "Structured Investigations with AI-Guided Methodology Playbooks",
    description: "Specialised investigation workspaces for HR misconduct, supply chain theft, background checks, and complex multi-domain investigations. Each type has its own workflow, evidence management, and reporting templates. AI-guided investigation playbooks provide step-by-step methodology with OSINT auto-enrichment at each stage.",
    workflow: [
      { step: "Select methodology", detail: "Choose from investigation playbooks — STRIDE threat modelling, OSINT deep dive, due diligence, financial crime, insider threat, and more. Each playbook defines a structured step-by-step methodology." },
      { step: "AI guides each step", detail: "At every stage, AI provides contextual guidance, suggests data sources, and auto-enriches findings using integrated public APIs — IP lookups, domain intelligence, sanctions screening." },
      { step: "Build entity graph", detail: "Map relationships between subjects, companies, locations, and financial connections. Visualise networks that aren't obvious from individual records." },
      { step: "Generate investigation report", detail: "AI compiles findings from all playbook steps into a structured report. Export to PDF, Google Docs, or deliver via the case management workflow." },
    ],
    features: [
      { title: "Investigation Playbooks", desc: "AI-guided methodology sessions covering STRIDE, OSINT, due diligence, financial crime, insider threat, executive protection, supply chain, and incident response.", icon: <Workflow size={18} /> },
      { title: "OSINT Auto-Enrichment", desc: "Each playbook step can trigger automated enrichment — IP reputation, domain WHOIS, email verification, breach databases, and sanctions screening.", icon: <Globe size={18} /> },
      { title: "Entity Graph", desc: "Visual relationship mapping between subjects, companies, addresses, and financial connections with force-directed layout and drill-down.", icon: <Database size={18} /> },
      { title: "HR & Supply Chain", desc: "Dedicated investigation types for workplace misconduct, cargo theft, and supply chain security with specialised evidence frameworks.", icon: <Building2 size={18} /> },
    ],
    modules: ["Investigation Playbooks", "HR Investigations", "Supply Chain", "Case Files", "Entity Graph", "Entity Register", "Country Risk Register", "Search Builder"],
  },
  {
    id: "compliance",
    label: "Compliance & Governance",
    icon: <Shield size={18} />,
    color: "#10b981",
    screenshot: SCREENSHOTS.compliance,
    headline: "9 Regulatory Frameworks, AI Discipline, DPIA Workflows & Compliance",
    description: "A unified compliance hub covering nine regulatory frameworks — ISO 27001, ISO 27009, DORA, GDPR, NIST CSF 2.0, SOX, SOC 2, ITIL 4, and COBIT. DPIA workflows with multi-stage approval, automated retention scheduling, AI Red Teaming, and an AI Discipline engine that enforces reasoning discipline across every model call with full audit trails.",
    workflow: [
      { step: "Assess current posture", detail: "The Compliance Hub dashboard shows status across all frameworks — GDPR, ISO 27001, DORA, NIST, SOX, ITIL, SOC 2. Identify gaps at a glance." },
      { step: "Run attestation cycle", detail: "MCA/RCSA: managers self-assess controls across categories including sanctions, KYC, AML, GDPR, IT security, third-party risk, and operations." },
      { step: "Track findings & remediation", detail: "ISO Audit Tracker manages findings with corrective actions, deadlines, evidence file upload, and audit calendar with year view." },
      { step: "AI Red Teaming", detail: "Run adversarial scenarios against your AI models — prompt injection, data exfiltration, jailbreak, PII leakage, bias, and hallucination testing." },
    ],
    features: [
      { title: "GDPR Compliance", desc: "ROPA, DPIA with multi-stage approval workflow, breach notifications, data subject requests, consent management, and video evidence retention.", icon: <Lock size={18} /> },
      { title: "ISO 27001 Audit", desc: "Full audit lifecycle with findings register, corrective actions, evidence file upload, audit calendar, and certification tracking.", icon: <CheckCircle2 size={18} /> },
      { title: "AI Governance & Discipline", desc: "Model registry, bias audits, red teaming, and an AI Discipline engine enforcing four reasoning principles with logged traces.", icon: <Brain size={18} /> },
      { title: "NIST, SOC 2, SOX, ITIL 4", desc: "Full framework coverage with control mapping, evidence collection, gap analysis, and MCA/RCSA attestation workflows.", icon: <Scale size={18} /> },
    ],
    modules: ["Compliance Hub", "GDPR Compliance", "ISO Audit Tracker", "Findings Register", "AI Governance", "AI Red Teaming", "MCA/RCSA", "SOC 2", "Regulatory Monitor"],
  },
  {
    id: "execProtection",
    label: "Exec Protection",
    icon: <Target size={18} />,
    color: "#f59e0b",
    screenshot: SCREENSHOTS.execProtection,
    headline: "Executive Digital Risk & Online Presence Monitoring",
    description: "Monitor and protect executive digital footprints. Track online risk profiles, social media exposure, data broker listings, and potential impersonation attempts. AI-generated risk scores drive remediation recommendations. Integrated with investigation playbooks for deep-dive executive protection methodology.",
    workflow: [
      { step: "Build executive profile", detail: "Create profiles for each protected executive. Map their known online presence — social media, public records, corporate bios, and domain registrations." },
      { step: "Scan for exposure", detail: "Automated scanning for data broker listings, leaked credentials, social media mentions, and domain impersonation attempts." },
      { step: "Assess risk score", detail: "AI-generated risk score based on exposure level, threat landscape, and executive's public profile. Updated continuously with trend tracking." },
      { step: "Remediate & report", detail: "Generate takedown requests, data broker opt-outs, and executive protection reports. Run dedicated playbook methodology for complex cases." },
    ],
    features: [
      { title: "Online Risk Profiles", desc: "Comprehensive digital footprint mapping with AI-driven risk scoring and trend analysis for each executive.", icon: <Fingerprint size={18} /> },
      { title: "Threat Monitoring", desc: "Continuous scanning for impersonation, credential leaks, hostile mentions, and social engineering indicators.", icon: <AlertTriangle size={18} /> },
      { title: "Exec Intel Dashboard", desc: "Aggregated intelligence view across all protected executives with severity trends and exposure heatmaps.", icon: <BarChart2 size={18} /> },
      { title: "Remediation Tracking", desc: "Track takedown requests, data broker removals, and security recommendations through to resolution.", icon: <CheckCircle2 size={18} /> },
    ],
    modules: ["Online Risk Profile", "Exec Intel Dashboard", "Threat Monitoring", "Remediation Log", "Executive Playbook"],
  },
  {
    id: "financial",
    label: "Financial Intelligence",
    icon: <TrendingUp size={18} />,
    color: "#06b6d4",
    screenshot: SCREENSHOTS.financial,
    headline: "Due Diligence, PEP/Sanctions Screening, AML & Crypto Tracing",
    description: "Full financial crime investigation toolkit. Run due diligence reports with automated PEP and sanctions screening, trace cryptocurrency transactions, manage KYC profiles, and generate MLRO-ready reports. AI-powered agentic pipelines can execute complete financial investigations autonomously with human oversight.",
    workflow: [
      { step: "Create due diligence report", detail: "Select subject — individual or entity. System auto-runs PEP screening, sanctions checks, adverse media scans, and corporate registry lookups." },
      { step: "KYC/AML deep dive", detail: "Review KYC profiles with risk ratings. Check adverse media hits, PEP status, and sanctions matches. AI highlights anomalies and patterns." },
      { step: "Crypto & financial tracing", detail: "Trace cryptocurrency transactions, analyse wallet activity, and map financial flows. Build financial crime narratives with AI assistance." },
      { step: "MLRO sign-off", detail: "Route completed reports to the Money Laundering Reporting Officer for review and sign-off. Full audit trail maintained for regulatory compliance." },
    ],
    features: [
      { title: "Agentic Due Diligence", desc: "AI-driven pipelines that research, screen, and draft complete due diligence reports — PEP, sanctions, adverse media, and corporate registry checks.", icon: <Brain size={18} /> },
      { title: "KYC/AML Hub", desc: "Centralised KYC profile management with adverse media monitoring, PEP status tracking, and sanctions hit alerts.", icon: <Database size={18} /> },
      { title: "Crypto Investigation", desc: "Cryptocurrency transaction tracing, wallet analysis, and blockchain forensics for financial crime investigations.", icon: <Globe size={18} /> },
      { title: "PEP & Sanctions Screening", desc: "Real-time screening against OFAC, EU, UN, and HMT sanctions lists with PEP relationship mapping and automated rescreen cycles.", icon: <Shield size={18} /> },
    ],
    modules: ["Financial Dashboard", "Financial Investigations", "KYC/AML Hub", "Crypto Report", "Financial Crime Report", "PEP Screening", "Sanctions Screening", "Search Builder"],
  },
  {
    id: "operations",
    label: "Operations & Team",
    icon: <BarChart2 size={18} />,
    color: "#8b5cf6",
    screenshot: SCREENSHOTS.operations,
    headline: "Ops Health Monitoring, Safety Guardrails & Performance Analytics",
    description: "The operational backbone. An Operations Health Dashboard scores platform health across five dimensions with safety guardrails for destructive actions and canary monitoring for post-change regression detection. Track tasks, manage workload, generate AI-powered weekly recaps, and monitor performance via regional scorecards.",
    workflow: [
      { step: "Assign & track tasks", detail: "Task & Delivery Dashboard with status, priority, assignee, and due dates. Kanban and list views with filtering and bulk operations." },
      { step: "Monitor workload", detail: "Team Workload view shows task distribution per analyst. Hours Capacity tracks weekly hours with running totals and approval workflow." },
      { step: "Generate reports", detail: "AI-powered weekly recap generation — one click to a formatted report. Automated Friday email delivery. Monthly reports and cost analysis." },
      { step: "Review performance", detail: "Scorecard Dashboard with regional KPI tracking, target setting, trend analysis, analyst drill-down, and automated underperformance alerts." },
    ],
    features: [
      { title: "AI Weekly Recaps", desc: "Automated weekly summary generation with AI. Scheduled Friday delivery via email. Export to Google Docs or Slides.", icon: <Brain size={18} /> },
      { title: "Scorecard Analytics", desc: "Regional KPI tracking with configurable targets, week-over-week trends, analyst drill-down, and automated SOM alerts for underperformance.", icon: <BarChart2 size={18} /> },
      { title: "Ops Health & Guardrails", desc: "Composite health score across five dimensions. Safety guardrails gate destructive actions by risk level. Canary monitoring detects regressions.", icon: <Clock size={18} /> },
      { title: "Coverage & Scheduling", desc: "Analyst schedule management with shift coverage reports, PTO calendar integration, and regional holiday support.", icon: <Users size={18} /> },
    ],
    modules: ["T&D Dashboard", "Team Workload", "Hours Capacity", "Schedule", "Coverage Report", "Ops Health", "Report Builder", "Weekly Report", "Monthly Report", "Scorecard", "Cost Scorecard"],
  },
  {
    id: "knowledge",
    label: "Knowledge Base",
    icon: <BookOpen size={18} />,
    color: "#ec4899",
    screenshot: SCREENSHOTS.knowledge,
    headline: "Automated Training Plans, 13-Week Onboarding & AI SOP Bot",
    description: "Automated training plans assign the right modules to the right people based on role and skill gaps. A 13-week onboarding curriculum, role-based learning tracks, 23+ training modules with quizzes and downloadable certificates, and an AI-powered SOP Bot that answers questions across 87 standard operating procedures instantly. Team leaderboard tracks completion.",
    workflow: [
      { step: "Onboard new analysts", detail: "Structured multi-week curriculum covering all platform modules. Progress tracking, completion certificates, and team leaderboard." },
      { step: "Reference SOPs", detail: "Standard operating procedures covering every operational workflow. Searchable, categorised, and linked to the relevant platform module." },
      { step: "Ask the AI", detail: "SOP Bot answers natural language questions about any procedure. Contextual answers drawn from the full SOP library with source attribution." },
      { step: "Watch training videos", detail: "Video library with module walkthroughs and system presentations for stakeholder demos." },
    ],
    features: [
      { title: "SOP Bot (AI)", desc: "Ask questions about any SOP or working instruction in natural language. AI searches the full library and returns contextual answers with source references.", icon: <Bot size={18} /> },
      { title: "Automated Training Plans", desc: "Role-based training auto-assigned on onboarding. 13-week curriculum, learning tracks, quizzes, downloadable certificates, and team leaderboard.", icon: <BookOpen size={18} /> },
      { title: "Platform Docs", desc: "Full platform documentation with architecture guides, API references, and integration instructions.", icon: <FileText size={18} /> },
      { title: "Help Centre", desc: "Searchable knowledge base with FAQs, troubleshooting guides, and feature walkthroughs.", icon: <MessageSquare size={18} /> },
    ],
    modules: ["SOP Bot", "SOP Library", "Platform Docs", "Help Centre", "Training Portal", "Training Modules", "Videos", "System Presentation"],
  },
  {
    id: "admin",
    label: "Admin & Platform",
    icon: <Settings size={18} />,
    color: "#64748b",
    screenshot: SCREENSHOTS.admin,
    headline: "Multi-Tenant Administration, AI Configuration & System Health",
    description: "Full platform administration with multi-tenant management, user roles, AI provider configuration, system health monitoring, security logging, and SaaS client management. Identity governance with JML lifecycle management. Built for platform operators who manage multiple client deployments.",
    workflow: [
      { step: "Manage tenants", detail: "Create client tenants, manage billing, configure workspace access, and set AI usage limits per tenant." },
      { step: "Configure AI providers", detail: "Set up LLM providers, adjust model parameters, and monitor AI usage across all tenants. Configure AI Analyst service accounts." },
      { step: "Monitor system health", detail: "Real-time health dashboard with database connectivity, API latency, and service status checks." },
      { step: "Audit & security", detail: "Comprehensive activity logging. Security log with authentication events, permission changes, and suspicious activity alerts." },
    ],
    features: [
      { title: "Multi-Tenant Management", desc: "Manage client tenants with isolated data, billing, workspace configuration, and AI usage limits.", icon: <Building2 size={18} /> },
      { title: "AI Red Teaming", desc: "Adversarial scenarios to test AI model security: prompt injection, data exfiltration, jailbreak, PII leakage, and bias testing.", icon: <Crosshair size={18} /> },
      { title: "Identity Governance", desc: "IAM roles, JML (Joiner/Mover/Leaver) lifecycle management, and access certification campaigns.", icon: <Fingerprint size={18} /> },
      { title: "Build Your Platform", desc: "White-label configurator for SaaS deployments. Customise branding, modules, and feature sets per client.", icon: <Layers size={18} /> },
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
            <TcBadge size={40} />
            <span className="text-2xl font-bold tracking-tight">TriveraCore</span>
            <span className="px-3 py-1 rounded-full bg-yellow-400/10 text-yellow-400 text-xs font-semibold border border-yellow-400/20 ml-2">
              INTERACTIVE DEMO
            </span>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mt-6 mb-4 leading-tight">
            Intelligence Operations.<br />One Platform.
          </h1>
          <p className="text-lg text-gray-400 max-w-2xl mb-8">
            Explore the complete TriveraCore platform — from real-time OSINT monitoring and AI-guided investigations
            to financial crime tracing, compliance automation, and executive protection. Every workspace is connected,
            every workflow is auditable.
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

      {/* Capability Pillars */}
      <div className="border-y border-gray-800 bg-gray-900/50">
        <div className="max-w-7xl mx-auto px-6 py-6 grid grid-cols-2 md:grid-cols-5 gap-6">
          {[
            { label: "Unified", value: "One platform for intelligence, investigations, compliance, and operations" },
            { label: "AI-Native", value: "Agentic pipelines, guided playbooks, and autonomous classification" },
            { label: "End-to-End", value: "From first signal through investigation to archived deliverable" },
            { label: "Auditable", value: "Every action logged, every decision traceable, every report versioned" },
            { label: "Compliant", value: "GDPR, ISO 27001, DORA, NIST, SOX, ITIL, SOC 2 built in" },
          ].map((s) => (
            <div key={s.label} className="text-center">
              <div className="text-sm font-bold text-yellow-400">{s.label}</div>
              <div className="text-[10px] text-gray-500 mt-1 leading-relaxed">{s.value}</div>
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
            </div>

            {/* Screenshot */}
            <div className="relative rounded-xl overflow-hidden border border-gray-700/50 shadow-2xl">
              <div className="absolute top-0 left-0 right-0 h-8 bg-gray-800 flex items-center px-3 gap-1.5 z-10">
                <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
                <div className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
                <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
                <span className="text-[10px] text-gray-500 ml-2">TriveraCore — {activeWorkspace.label}</span>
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
                desc: "Available on every page. Ask questions about SOPs, navigate the platform, or get contextual help. Powered by the same LLM that drives the agentic report pipelines.",
                color: "#3b82f6",
              },
              {
                icon: <Workflow size={22} />,
                title: "Investigation Playbooks",
                desc: "AI-guided methodology sessions with step-by-step workflows, OSINT auto-enrichment, and structured report generation. Nine built-in methodologies from STRIDE to financial crime.",
                color: "#8b5cf6",
              },
              {
                icon: <Radar size={22} />,
                title: "Detection Engine",
                desc: "Custom rule builder for automated threat detection across all intelligence feeds. Define conditions, thresholds, and automated actions with MITRE ATT&CK mapping.",
                color: "#ef4444",
              },
              {
                icon: <Lock size={22} />,
                title: "GDPR & Compliance Gates",
                desc: "Every intelligence product passes through GDPR workflow gates. Data retention rules, consent management, and DPIA approval workflows built into the platform fabric.",
                color: "#f59e0b",
              },
              {
                icon: <Brain size={22} />,
                title: "Agentic AI Pipelines",
                desc: "Autonomous AI pipelines that research, draft, and refine complete investigation reports. Human oversight at every stage with full audit trail.",
                color: "#10b981",
              },
              {
                icon: <Activity size={22} />,
                title: "Full Audit Trail",
                desc: "Every action is tracked: logins, case updates, report edits, escalations, configuration changes. Comprehensive security audit trail for regulatory compliance.",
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
            and every workspace. Or contact us for a personalised walkthrough.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <a
              href="/hub"
              className="px-8 py-3 bg-yellow-400 text-gray-900 font-semibold rounded-lg hover:bg-yellow-300 transition-colors"
            >
              Sign In to Platform
            </a>
            <a
              href="/book-demo"
              className="px-8 py-3 border border-gray-700 text-gray-300 rounded-lg hover:border-gray-500 transition-colors"
            >
              Book a Demo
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
