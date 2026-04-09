import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BookOpen, Shield, Database, Server, Bell, Clock, Code2,
  Layers, Globe, Users, ChevronRight, ExternalLink, Copy, Check,
  BarChart2, Brain, Lock, Zap, FileText, Activity, Map, Search,
  AlertTriangle, Settings, HelpCircle, Package
} from "lucide-react";
import { PageLoadingState } from "@/components/PageLoadingState";
import { toast } from "sonner";

// ─── Types ───────────────────────────────────────────────────────────────────
interface Section {
  id: string;
  label: string;
  icon: React.ReactNode;
}

// ─── Sidebar sections ────────────────────────────────────────────────────────
const SECTIONS: Section[] = [
  { id: "overview",       label: "Overview",             icon: <BookOpen size={14} /> },
  { id: "tech-stack",     label: "Tech Stack",           icon: <Package size={14} /> },
  { id: "modules-core",   label: "Core Modules",         icon: <Layers size={14} /> },
  { id: "modules-intel",  label: "Intelligence",         icon: <Globe size={14} /> },
  { id: "modules-ops",    label: "Operations",           icon: <BarChart2 size={14} /> },
  { id: "modules-comp",   label: "Compliance",           icon: <Shield size={14} /> },
  { id: "modules-inv",    label: "Investigations",       icon: <Search size={14} /> },
  { id: "modules-feed",   label: "Feed Intelligence",    icon: <Activity size={14} /> },
  { id: "modules-secinv", label: "Security Investigator", icon: <Shield size={14} /> },
  { id: "modules-plat",   label: "Platform",             icon: <Zap size={14} /> },
  { id: "modules-admin",  label: "Admin",                icon: <Settings size={14} /> },
  { id: "architecture",   label: "Architecture",         icon: <Server size={14} /> },
  { id: "database",       label: "Database",             icon: <Database size={14} /> },
  { id: "auth",           label: "Authentication",       icon: <Lock size={14} /> },
  { id: "schedulers",     label: "Scheduled Jobs",       icon: <Clock size={14} /> },
  { id: "notifications",  label: "Notification Rules",   icon: <Bell size={14} /> },
  { id: "llm",            label: "LLM Integration",      icon: <Brain size={14} /> },
  { id: "api-reference",  label: "API Reference",        icon: <Code2 size={14} /> },
  { id: "webhooks",       label: "Webhooks",             icon: <Zap size={14} /> },
  { id: "dev-setup",      label: "Dev Setup",            icon: <Code2 size={14} /> },
  { id: "testing",        label: "Testing",              icon: <Check size={14} /> },
];

// ─── Code block component ────────────────────────────────────────────────────
function CodeBlock({ code, lang = "bash" }: { code: string; lang?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Copied to clipboard");
  };
  return (
    <div className="relative rounded-lg overflow-hidden my-3" style={{ background: "oklch(0.14 0.010 250)" }}>
      <div className="flex items-center justify-between px-4 py-2 border-b" style={{ borderColor: "oklch(0.22 0.010 250)", background: "oklch(0.16 0.010 250)" }}>
        <span className="text-xs font-mono" style={{ color: "oklch(0.55 0.010 250)" }}>{lang}</span>
        <button onClick={copy} className="flex items-center gap-1 text-xs transition-colors" style={{ color: copied ? "oklch(0.72 0.18 145)" : "oklch(0.55 0.010 250)" }}>
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="px-4 py-3 text-sm overflow-x-auto font-mono" style={{ color: "oklch(0.82 0.010 250)", margin: 0 }}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

// ─── Section heading ─────────────────────────────────────────────────────────
function SectionHeading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="text-xl font-bold mt-8 mb-3 flex items-center gap-2 scroll-mt-6" style={{ color: "oklch(0.92 0.010 250)" }}>
      {children}
    </h2>
  );
}

function SubHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="text-base font-semibold mt-5 mb-2" style={{ color: "oklch(0.82 0.010 250)" }}>{children}</h3>;
}

function P({ children }: { children: React.ReactNode }) {
  return <p className="text-sm leading-relaxed mb-3" style={{ color: "oklch(0.68 0.010 250)" }}>{children}</p>;
}

// ─── Module table ─────────────────────────────────────────────────────────────
function ModuleTable({ rows }: { rows: { name: string; path: string; desc: string }[] }) {
  return (
    <div className="rounded-lg overflow-hidden border mb-4" style={{ borderColor: "oklch(0.22 0.010 250)" }}>
      <table className="w-full text-sm">
        <thead>
          <tr style={{ background: "oklch(0.16 0.010 250)" }}>
            <th className="text-left px-4 py-2 font-semibold" style={{ color: "oklch(0.72 0.010 250)", width: "22%" }}>Module</th>
            <th className="text-left px-4 py-2 font-semibold" style={{ color: "oklch(0.72 0.010 250)", width: "20%" }}>Path</th>
            <th className="text-left px-4 py-2 font-semibold" style={{ color: "oklch(0.72 0.010 250)" }}>Description</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.path} style={{ background: i % 2 === 0 ? "oklch(0.12 0.008 250)" : "oklch(0.13 0.008 250)", borderTop: "1px solid oklch(0.19 0.008 250)" }}>
              <td className="px-4 py-2 font-medium" style={{ color: "oklch(0.88 0.010 250)" }}>{r.name}</td>
              <td className="px-4 py-2 font-mono text-xs" style={{ color: "oklch(0.62 0.12 200)" }}>{r.path}</td>
              <td className="px-4 py-2" style={{ color: "oklch(0.65 0.008 250)" }}>{r.desc}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── KV table ─────────────────────────────────────────────────────────────────
function KVTable({ rows }: { rows: { key: string; val: string }[] }) {
  return (
    <div className="rounded-lg overflow-hidden border mb-4" style={{ borderColor: "oklch(0.22 0.010 250)" }}>
      <table className="w-full text-sm">
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.key} style={{ background: i % 2 === 0 ? "oklch(0.12 0.008 250)" : "oklch(0.13 0.008 250)", borderTop: i > 0 ? "1px solid oklch(0.19 0.008 250)" : undefined }}>
              <td className="px-4 py-2 font-mono font-semibold w-1/3" style={{ color: "oklch(0.72 0.12 200)" }}>{r.key}</td>
              <td className="px-4 py-2" style={{ color: "oklch(0.65 0.008 250)" }}>{r.val}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function PlatformDocs() {
  const [activeSection, setActiveSection] = useState("overview");

  const scrollTo = (id: string) => {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="flex min-h-screen" style={{ background: "oklch(0.11 0.008 250)", color: "oklch(0.88 0.010 250)" }}>
      {/* Sidebar */}
      <aside className="w-56 shrink-0 border-r sticky top-0 h-screen overflow-y-auto py-6 px-3" style={{ borderColor: "oklch(0.20 0.010 250)", background: "oklch(0.12 0.008 250)" }}>
        <div className="flex items-center gap-2 mb-6 px-2">
          <BookOpen size={16} style={{ color: "oklch(0.62 0.18 260)" }} />
          <span className="font-bold text-sm" style={{ color: "oklch(0.92 0.010 250)" }}>Platform Docs</span>
        </div>
        <nav className="space-y-0.5">
          {SECTIONS.map(s => (
            <button
              key={s.id}
              onClick={() => scrollTo(s.id)}
              className="w-full text-left flex items-center gap-2 px-2 py-1.5 rounded text-xs transition-colors"
              style={{
                background: activeSection === s.id ? "oklch(0.62 0.18 260 / 15%)" : "transparent",
                color: activeSection === s.id ? "oklch(0.72 0.18 260)" : "oklch(0.58 0.008 250)",
              }}
            >
              {s.icon}
              {s.label}
            </button>
          ))}
        </nav>
        <div className="mt-6 px-2">
          <a
            href="/help"
            className="flex items-center gap-1.5 text-xs"
            style={{ color: "oklch(0.50 0.008 250)" }}
          >
            <ExternalLink size={11} /> Help Centre
          </a>
        </div>
      </aside>

      {/* Content */}
      <main className="flex-1 max-w-4xl px-10 py-8 overflow-y-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold" style={{ color: "oklch(0.95 0.010 250)" }}>TriveraCore</h1>
            <Badge style={{ background: "oklch(0.62 0.18 260 / 20%)", color: "oklch(0.72 0.18 260)", border: "1px solid oklch(0.62 0.18 260 / 30%)" }}>v1.0</Badge>
          </div>
          <p className="text-base" style={{ color: "oklch(0.62 0.010 250)" }}>
            Unified Team Operations Portal — Intelligence · Compliance · Case Management
          </p>
        </div>

        {/* Overview */}
        <SectionHeading id="overview"><BookOpen size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Overview</SectionHeading>
        <P>
          TriveraCore is a full-stack operations platform built for intelligence, compliance, and case management teams.
          It consolidates case tracking, OSINT monitoring, regulatory compliance, financial crime analysis, identity governance,
          security investigations, feed intelligence, and operational reporting into a single authenticated web application with 157 pages, 91 API routers, and 175 type-safe endpoints. Fully self-hostable — all external service dependencies have portable, open-source alternatives.
        </P>
        <P>
          All modules share a common authentication layer (email+password or OAuth 2.0 / SSO), a notification rules engine, an immutable
          activity audit log, and role-based access control (<code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>admin</code> /
          <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4, marginLeft: 4 }}>user</code> /
          <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4, marginLeft: 4 }}>requester</code>).
        </P>

        {/* Tech Stack */}
        <SectionHeading id="tech-stack"><Package size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Tech Stack</SectionHeading>
        <KVTable rows={[
          { key: "Frontend", val: "React 19, Tailwind CSS 4, shadcn/ui (Radix UI), Wouter routing" },
          { key: "API layer", val: "tRPC 11 — end-to-end type safety, no REST boilerplate" },
          { key: "Backend", val: "Node.js, Express 4, TypeScript" },
          { key: "Database", val: "MySQL / TiDB — Drizzle ORM + raw mysql2 connection pool" },
          { key: "Auth", val: "Email + Password (self-hosted) or OAuth 2.0 / SSO (JWT session cookies)" },
          { key: "File storage", val: "AWS S3 via storagePut / storageGet helpers" },
          { key: "AI / LLM", val: "OpenAI API (or any OpenAI-compatible endpoint via OPENAI_API_URL)" },
          { key: "Maps", val: "Google Maps JavaScript API (VITE_GOOGLE_MAPS_API_KEY for client, GOOGLE_MAPS_API_KEY for server)" },
          { key: "Charts", val: "Chart.js, D3.js" },
          { key: "Testing", val: "Vitest" },
          { key: "Build", val: "Vite (frontend), esbuild (server bundle)" },
        ]} />

        {/* Core Modules */}
        <SectionHeading id="modules-core"><Layers size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Core Modules</SectionHeading>
        <ModuleTable rows={[
          { name: "Dashboard", path: "/hub", desc: "Unified KPI dashboard — SR pending, SLA breaches, open cases, RAZOR alerts, ISO compliance, overdue CAs, PEP matches, sanctions hits, MLRO queue. Includes manager portal, team capacity bar, and live case stream." },
          { name: "Case Management", path: "/cms", desc: "Full case lifecycle — create, assign, SLA tracking, priority flags, @mention notifications, comment threads, weekly recap AI generation, and Google Slides export. Sub-portals: Admin, Analyst, Archive, PTO, Schedule, SOM, Team." },
          { name: "Service Requests", path: "/service-requests", desc: "Intake form with SLA tracking, requester portal, and approval workflow." },
          { name: "RAZOR Intelligence", path: "/razor", desc: "OSINT feed aggregator — RSS ingestion, AI-scored articles, escalation queue, keyword filtering, and source management." },
          { name: "SOP Bot", path: "/sop-bot", desc: "RAG-powered chatbot that answers questions against the team's Standard Operating Procedures library." },
          { name: "Training", path: "/training", desc: "LMS-backed training portal with video modules, quizzes, completion tracking, and onboarding flows." },
          { name: "Activity Log", path: "/activity-log", desc: "Immutable audit trail of all user actions across the platform with search and filter." },
          { name: "Case Stream", path: "/case-stream", desc: "Real-time feed of case updates, comments, and status changes across all open cases." },
        ]} />

        {/* Intelligence Modules */}
        <SectionHeading id="modules-intel"><Globe size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Intelligence Modules</SectionHeading>
        <ModuleTable rows={[
          { name: "Intel Registers", path: "/intel-registers", desc: "Structured intelligence register for logging, categorising, and tracking intelligence items and sources." },
          { name: "Location Monitor", path: "/location-monitor", desc: "Personnel itinerary tracking with proximity alerts — monitors when tracked individuals enter defined radius zones." },
          { name: "Geo Intel Map", path: "/geo-intel-map", desc: "Google Maps overlay combining RAZOR feed pins, country risk choropleth, and custom intel markers." },
          { name: "Globe Intel", path: "/globe-intel", desc: "D3-powered 3D globe visualisation of country risk ratings from the Country Risk Register." },
          { name: "Intel Reports", path: "/intel-report", desc: "AI-assisted intelligence report generator with structured templates and export." },
          { name: "Collection Planning", path: "/intel-collection-plan", desc: "Intelligence collection plan builder — requirements, sources, tasking, and review cycles." },
          { name: "Country Risk Assessment", path: "/country-risk-assessment", desc: "Per-country risk assessment workflow with scoring matrix and analyst sign-off." },
          { name: "Monitoring Searches", path: "/monitoring-searches", desc: "Saved search management, POI profiles, watchlist, and AI-suggested search term expansion." },
          { name: "Monitoring Escalation", path: "/monitoring-escalation", desc: "Alert escalation management by category — create, update status, and track resolution across tiers." },
          { name: "Online Risk Profile", path: "/online-risk-profile", desc: "Subject digital footprint profiling — generates targeted search URLs, tracks exposure findings, and exports to Google Docs." },
          { name: "Financial Intelligence", path: "/financial-intelligence", desc: "Sanctions quick-search and AI-assisted SAR draft generation for financial intelligence workflows." },
        ]} />

        {/* Operations Modules */}
        <SectionHeading id="modules-ops"><BarChart2 size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Operations Modules</SectionHeading>
        <ModuleTable rows={[
          { name: "T&D Dashboard", path: "/td-dashboard", desc: "Training and development KPI dashboard — completion rates, overdue training, team progress." },
          { name: "Team Workload", path: "/team-workload", desc: "Analyst workload distribution — task counts, capacity bars, reassignment logging, and workload history." },
          { name: "Reports Dashboard", path: "/reports", desc: "Aggregated reporting hub linking to all report types across the platform." },
          { name: "Schedule", path: "/cms/schedule", desc: "Team calendar with PTO, public holidays (EMEA/APAC/custom regions), and task scheduling." },
          { name: "Hours Capacity", path: "/hours-capacity", desc: "Weekly hours logging, capacity planning per analyst, bulk import from team data, and utilisation tracking." },
          { name: "Report Builder", path: "/automated-reports", desc: "AI-generated report suite — Daily Brief, Weekly Ops, Monthly Summary, and QBR Pack." },
          { name: "Scorecard", path: "/scorecard", desc: "Team performance scorecard with configurable KPIs, trend charts, and period-over-period comparison." },
          { name: "Saved Snapshots", path: "/saved-snapshots", desc: "Dashboard snapshot history — save, label, set baseline, and compare KPI states over time." },
        ]} />

        {/* Compliance Modules */}
        <SectionHeading id="modules-comp"><Shield size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Compliance Modules</SectionHeading>
        <ModuleTable rows={[
          { name: "Compliance Hub", path: "/compliance", desc: "Central compliance dashboard aggregating status across all frameworks (ISO, GDPR, NIST, SOX, ITIL)." },
          { name: "Periodic Reviews", path: "/periodic-reviews", desc: "Scheduled review management — create, assign, track completion, and escalate overdue reviews." },
          { name: "Financial Investigations", path: "/financial-investigations", desc: "PEP screening, sanctions checking, MLRO case management, and financial crime workflow tracking." },
          { name: "ISO Audit", path: "/iso-audit", desc: "ISO 27001 audit management — control library, findings, corrective actions with auto-overdue detection, and evidence tracking." },
          { name: "GDPR Compliance", path: "/gdpr-compliance", desc: "GDPR compliance dashboard — ROPA, lawful basis tracking, DPA register, and compliance scoring." },
          { name: "GDPR Breach Register", path: "/gdpr-breach", desc: "Data breach incident register — log, classify, notify (owner auto-alerted), and track ICO reporting deadlines." },
          { name: "Subject Monitoring", path: "/subject-monitoring", desc: "Data subject request tracking — SARs, erasure requests, rectification, and response deadline management." },
          { name: "Entity Register", path: "/entity-register", desc: "Legal entity and third-party register with risk classification and review scheduling." },
          { name: "Country Risk Register", path: "/country-risk", desc: "Country risk ratings database — seed 30+ countries with one click, used by Globe Intel and Geo Intel Map." },
          { name: "PII Removal", path: "/pii-removal", desc: "PII exposure tracking — AI-powered analysis, per-platform removal requests, and status tracking." },
        ]} />

        {/* Investigations Modules */}
        <SectionHeading id="modules-inv"><Search size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Investigations Modules</SectionHeading>
        <ModuleTable rows={[
          { name: "Case Management", path: "/cms", desc: "Full case lifecycle — create, assign, SLA tracking, priority flags, @mention notifications, comment threads, AI summariser, next-action recommender, comms drafter, and report section writer." },
          { name: "Entity Graph", path: "/entity-graph", desc: "Visual relationship mapping between entities (persons, companies, addresses) with AI-suggested links and case import." },
          { name: "Case Workflow", path: "/case-workflow", desc: "Configurable workflow templates, review queues, and automated status transitions with SLA enforcement." },
          { name: "Financial Investigations", path: "/financial-investigations", desc: "PEP screening, sanctions checking, MLRO case management, and financial crime workflow tracking." },
          { name: "Investigation Playbooks", path: "/investigation-playbooks", desc: "7 codified investigation workflows (incident triage, user/device/IoC analysis, auth forensics, scope drift, honeypot) with KQL templates." },
          { name: "Investigation Timeline", path: "/investigation-timeline", desc: "Unified chronological timeline of all IoC lookups, case events, RAZOR escalations, and security alerts." },
        ]} />

        {/* Feed Intelligence Modules */}
        <SectionHeading id="modules-feed"><Activity size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Feed Intelligence Modules</SectionHeading>
        <ModuleTable rows={[
          { name: "Manage Feeds", path: "/manage-feeds", desc: "RSS feed source management with OPML import/export, bulk add, deduplication, and monitor assignment." },
          { name: "Feed Onboarding", path: "/feed-onboarding", desc: "Step-by-step wizard for adding new feeds — URL validation, metadata extraction, monitor assignment, and OPML import." },
          { name: "Feed Quality Scoring", path: "/feed-quality", desc: "Composite 0-100 quality score per feed based on frequency (40pts), freshness (30pts), and reliability (30pts) with A-F grades." },
          { name: "Feed Health Alerts", path: "/feed-alerts", desc: "Configurable alerting when feeds go stale (no articles in N hours) or fail to poll, with email notifications and acknowledgement workflow." },
          { name: "Feed Deduplication", path: "/feed-deduplication", desc: "Duplicate detection across feeds using title similarity, URL matching, and content fingerprinting." },
          { name: "Regional Feed Dashboard", path: "/regional-feed-dashboard", desc: "Gap analysis showing feed coverage by region and monitor category with one-click gap filling." },
          { name: "STIX/TAXII Feeds", path: "/stix-feeds", desc: "STIX/TAXII feed manager for ingesting IoCs from MISP, OpenCTI, and other threat intelligence sharing platforms." },
        ]} />

        {/* Security Investigator Modules */}
        <SectionHeading id="modules-secinv"><Shield size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Security Investigator Modules</SectionHeading>
        <ModuleTable rows={[
          { name: "KQL Query Library", path: "/kql-library", desc: "27 verified KQL queries across 5 domains (cloud, email, endpoint, identity, network) with copy-to-clipboard and MITRE mapping." },
          { name: "MITRE ATT&CK Matrix", path: "/mitre-matrix", desc: "Interactive tactic/technique heatmap with detection coverage tracking and drill-down to linked rules and KQL queries." },
          { name: "IoC Lookup", path: "/ioc-lookup", desc: "AI-powered indicator analysis (IP, domain, URL, hash) with 6+ live API enrichments (abuse.ch, ip-api, Google DNS, blocklist.de, VirusTotal)." },
          { name: "Threat Reports", path: "/threat-reports", desc: "AI-generated threat reports in executive, technical, or IoC list format from lookup results." },
        ]} />

        {/* Platform Modules */}
        <SectionHeading id="modules-plat"><Zap size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Platform Modules</SectionHeading>
        <ModuleTable rows={[
          { name: "Stakeholder Portals", path: "/stakeholder-portals", desc: "Configurable external-facing portals for stakeholders — admin management and read-only view." },
          { name: "Notification Rules", path: "/notification-rules", desc: "Configurable rule engine — define triggers, conditions, and delivery channels. Activity log with CSV export." },
          { name: "Integrations", path: "/workspace-integrations", desc: "Webhook-based integrations — Slack, Teams, email, and custom endpoints. Event log, test fire, and delivery receipts." },
        ]} />

        {/* Architecture */}
        <SectionHeading id="architecture"><Server size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Architecture</SectionHeading>
        <P>All API calls go through <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>/api/trpc</code> as tRPC batch requests. Authentication context is injected per-request. Protected procedures reject unauthenticated requests with a typed error that the frontend intercepts to redirect to login.</P>
        <CodeBlock lang="text" code={`client/
  src/
    pages/          ← 157 page-level components
    components/     ← Shared UI (DashboardLayout, WorkspaceLayout, LanguageSwitcher, Map, AIChatBox)
    hooks/          ← Custom hooks (useAutoTranslate, useAuth)
    lib/trpc.ts     ← tRPC client binding
    i18n.ts         ← i18next config (7 languages)

server/
  _core/            ← Framework plumbing (OAuth, context, LLM, maps, notifications)
  routers/          ← 91 tRPC feature routers
  routers.ts        ← Root router (merges all feature routers, 175 routes)
  rawDb.ts          ← mysql2 connection pool (10 connections) for non-Drizzle tables
  rssIngestion.ts   ← RSS feed polling engine (15-min interval)
  notificationEvaluator.ts

drizzle/
  schema.ts         ← Drizzle ORM schema (users, notifications, help_centre_articles)
  migrations/       ← Auto-generated migration files`} />
        <P>Request flow: <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>Browser → Vite proxy → Express → tRPC router → Drizzle/rawDb → MySQL/TiDB</code></P>

        {/* Database */}
        <SectionHeading id="database"><Database size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Database</SectionHeading>
        <P>The platform uses two database access patterns:</P>
        <SubHeading>Drizzle ORM (schema-managed tables)</SubHeading>
        <P>Tables defined in <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>drizzle/schema.ts</code>: <strong>users</strong> (with role: admin | user | requester), <strong>notifications</strong> (in-app inbox), <strong>helpCentreArticles</strong> (Knowledge Base CMS).</P>
        <CodeBlock code="pnpm db:push" />
        <SubHeading>Raw mysql2 pool (non-Drizzle tables)</SubHeading>
        <P>All other tables are created with <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>CREATE TABLE IF NOT EXISTS</code> inside their respective router files on first use. Uses a 10-connection pool for resilience against idle timeouts.</P>

        {/* Auth */}
        <SectionHeading id="auth"><Lock size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Authentication</SectionHeading>
        <P>TriveraCore supports two authentication modes. <strong>Email + Password</strong> (self-hosted): set <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>LOCAL_AUTH_ENABLED=true</code> — users register at <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>/login</code>, the first registrant becomes admin automatically, passwords are hashed with bcryptjs (12 rounds). <strong>OAuth 2.0 / SSO</strong>: frontend redirects to <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>getLoginUrl()</code> which encodes <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>window.location.origin</code> in the OAuth state. Both modes set a signed JWT session cookie; every tRPC request rebuilds <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>ctx.user</code> from the cookie.</P>
        <KVTable rows={[
          { key: "admin", val: "Full access including Admin Console, user management, and system configuration" },
          { key: "user", val: "Standard analyst access to all operational modules" },
          { key: "requester", val: "Limited access to Service Requests and request status tracking only" },
        ]} />

        {/* Schedulers */}
        <SectionHeading id="schedulers"><Clock size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Scheduled Jobs</SectionHeading>
        <KVTable rows={[
          { key: "RSS Feed Poll (15 min)", val: "Fetches configured RSS sources, deduplicates, and stores new RAZOR articles" },
          { key: "PEP Rescreen (daily 02:00)", val: "Re-screens all active PEP entities against latest sanctions data" },
          { key: "ISO Overdue Scan (daily 08:00)", val: "Marks corrective actions past their due date as Overdue and fires notification rules" },
          { key: "Location Proximity (15 min)", val: "Checks personnel itineraries against monitored location zones and creates alerts" },
          { key: "SOP Seed (startup)", val: "Upserts 25 default SOP documents into the knowledge base" },
        ]} />

        {/* Notifications */}
        <SectionHeading id="notifications"><Bell size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Notification Rules Engine</SectionHeading>
        <P>The notification rules engine (<code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>server/notificationEvaluator.ts</code>) is a standalone evaluator callable from any router without circular imports.</P>
        <KVTable rows={[
          { key: "new_case_high_priority", val: "A new case is created with high priority" },
          { key: "case_status_change", val: "A case status is updated" },
          { key: "country_risk_change", val: "A country risk rating changes (old vs new value compared)" },
          { key: "iso_overdue_action", val: "A corrective action passes its due date" },
          { key: "new_service_request", val: "A new service request is submitted" },
          { key: "sla_breach", val: "A case or SR breaches its SLA deadline" },
        ]} />

        {/* LLM */}
        <SectionHeading id="llm"><Brain size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> LLM Integration</SectionHeading>
        <P>AI features use the built-in <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>invokeLLM</code> helper. Always call from server-side tRPC procedures — never from the frontend.</P>
        <CodeBlock lang="typescript" code={`import { invokeLLM } from "./_core/llm";

const response = await invokeLLM({
  messages: [
    { role: "system", content: "You are an intelligence analyst." },
    { role: "user", content: prompt },
  ],
});`} />
        <P>Used in: Weekly Recap generation, SAR draft generation, SOP Bot RAG answers, AI-suggested search terms, PII exposure analysis, Intel Report generation, AI Analyst personas, IoC threat assessment, threat report generation, case summarisation, next-action recommendation, comms drafting, and auto-translation (7 languages).</P>

        {/* API Reference */}
        <SectionHeading id="api-reference"><Code2 size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> API Reference</SectionHeading>
        <P>All API endpoints are served under <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>/api/trpc</code> using tRPC 11 with SuperJSON serialisation. Authentication is via session cookie (set during OAuth login).</P>
        <SubHeading>Core Routers</SubHeading>
        <ModuleTable rows={[
          { name: "auth", path: "/api/trpc/auth.*", desc: "me (query), logout (mutation) — session management" },
          { name: "cases", path: "/api/trpc/cases.*", desc: "list, get, create, update, delete, updateStatus, archive — full case lifecycle" },
          { name: "team", path: "/api/trpc/team.*", desc: "list, get, workload, capacity, bulkUpload — team member management" },
          { name: "scorecard", path: "/api/trpc/scorecard.*", desc: "getDashboard, logMetric, bulkImport, getTargets, saveTargets, getAnalystBreakdown" },
          { name: "scorecardMetrics", path: "/api/trpc/scorecardMetrics.*", desc: "getCostAnalysis, getOverview, getPillarBreakdown, getTrends, getQbrSummary" },
          { name: "tdTask", path: "/api/trpc/tdTask.*", desc: "list, create, update, delete, generateRecap, exportRecapToGoogleDocs/Slides" },
          { name: "razor", path: "/api/trpc/razor.*", desc: "entries, monitors, escalations, watchlist, shiftBrief, exportBriefToSlides" },
          { name: "entityGraph", path: "/api/trpc/entityGraph.*", desc: "sessions, entities, relationships, suggestRelationships, importFromCase, export" },
          { name: "caseWorkflow", path: "/api/trpc/caseWorkflow.*", desc: "templates, queue, searchConfigs, reports, reviews — end-to-end case pipeline" },
          { name: "watchlistScanner", path: "/api/trpc/watchlistScanner.*", desc: "scanCases, scanOsintEntries — NLP entity matching against watchlists" },
        ]} />
        <SubHeading>Example: Fetch Cases</SubHeading>
        <CodeBlock lang="typescript" code={`// Client-side (React)
const { data: cases } = trpc.cases.list.useQuery({
  status: "open",
  region: "EMEA",
});

// Server-side (Node.js)
const response = await fetch("/api/trpc/cases.list?input=" + 
  encodeURIComponent(JSON.stringify({ json: { status: "open" } })), {
  headers: { Cookie: sessionCookie },
});`} />
        <SubHeading>Example: Create Case</SubHeading>
        <CodeBlock lang="typescript" code={`const createCase = trpc.cases.create.useMutation({
  onSuccess: () => {
    toast.success("Case created");
    utils.cases.list.invalidate();
  },
});

await createCase.mutateAsync({
  title: "Investigation - Subject Alpha",
  template: "due-diligence",
  region: "AMER",
  priority: "high",
  analyst: "analyst@example.com",
});`} />
        <SubHeading>Authentication</SubHeading>
        <P>All <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>protectedProcedure</code> endpoints require a valid session cookie. The session is established via OAuth login at <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>/api/oauth/callback</code> or local auth at <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>/api/auth/local/login</code>. The session cookie is HttpOnly and SameSite=Lax.</P>
        <SubHeading>Rate Limiting</SubHeading>
        <P>API keys can be generated from the Admin Console under API Keys. Each key has configurable scopes (read, write, admin) and rate limits (default: 100 requests/minute). Keys are prefixed with <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>tc_</code> for easy identification.</P>

        {/* Webhooks */}
        <SectionHeading id="webhooks"><Zap size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Webhooks</SectionHeading>
        <P>TriveraCore supports outbound webhooks for integrating with external systems (SIEM, ticketing, HR). Webhook endpoints are configured in the Security Log module and support HMAC-SHA256 signature verification.</P>
        <SubHeading>Supported Events</SubHeading>
        <ModuleTable rows={[
          { name: "case.created", path: "POST", desc: "Fired when a new case is created in Case Management" },
          { name: "case.statusChanged", path: "POST", desc: "Fired when a case status changes (open → in_progress → completed)" },
          { name: "case.slaBreached", path: "POST", desc: "Fired when a case exceeds its SLA deadline" },
          { name: "report.completed", path: "POST", desc: "Fired when a report passes review and is marked complete" },
          { name: "razor.escalation", path: "POST", desc: "Fired when a RAZOR entry is escalated" },
          { name: "watchlist.match", path: "POST", desc: "Fired when the NLP scanner finds a watchlist entity match" },
          { name: "compliance.finding", path: "POST", desc: "Fired when a new audit finding is logged" },
        ]} />
        <SubHeading>Webhook Payload</SubHeading>
        <CodeBlock lang="json" code={`{
  "event": "case.statusChanged",
  "timestamp": 1712345678000,
  "data": {
    "caseId": 42,
    "title": "Investigation - Subject Alpha",
    "oldStatus": "open",
    "newStatus": "in_progress",
    "region": "EMEA",
    "analyst": "analyst@example.com"
  },
  "signature": "sha256=abc123..."
}`} />
        <SubHeading>Verifying Signatures</SubHeading>
        <CodeBlock lang="typescript" code={`import crypto from "crypto";

function verifyWebhook(payload: string, signature: string, secret: string): boolean {
  const expected = "sha256=" + crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expected)
  );
}`} />

        {/* Dev Setup */}
        <SectionHeading id="dev-setup"><Code2 size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Development Setup</SectionHeading>
        <SubHeading>Prerequisites</SubHeading>
        <P>Node.js 22+, pnpm, MySQL 8+ or TiDB (connection string in <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>DATABASE_URL</code>)</P>
        <CodeBlock code={`# Install dependencies
pnpm install

# Push database schema
pnpm db:push

# Start development server (frontend + backend on port 3000)
pnpm dev`} />
        <SubHeading>Build for production</SubHeading>
        <CodeBlock code="pnpm build" />
        <P>Outputs: <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>dist/</code> (server bundle) and <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>dist/client/</code> (frontend bundle).</P>
        <SubHeading>Build loop (four touch points)</SubHeading>
        <P>1. Update schema in <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>drizzle/schema.ts</code> → run <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>pnpm db:push</code>. 2. Add query helpers in <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>server/db.ts</code>. 3. Add/extend procedures in <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>server/routers/&lt;feature&gt;.ts</code>. 4. Build UI in <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>client/src/pages/&lt;Feature&gt;.tsx</code> using <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>trpc.*.useQuery/useMutation</code>.</P>

        {/* Testing */}
        <SectionHeading id="testing"><Check size={18} style={{ color: "oklch(0.62 0.18 260)" }} /> Testing</SectionHeading>
        <CodeBlock code="pnpm test" />
        <P>Tests use Vitest and are located in <code style={{ color: "oklch(0.72 0.12 200)", background: "oklch(0.16 0.010 250)", padding: "1px 4px", borderRadius: 4 }}>server/*.test.ts</code>. The test suite includes 355 tests across 27 suites covering authentication, notification rules, case workflows, feed intelligence, security investigator modules, compliance controls, and more. All tests mock the database layer and run without a live DB connection.</P>

        {/* Footer */}
        <div className="mt-12 pt-6 border-t text-xs" style={{ borderColor: "oklch(0.20 0.010 250)", color: "oklch(0.42 0.008 250)" }}>
          TriveraCore Platform Docs v4.2 · 157 pages · 91 routers · 175 routes · 355 tests · Built with React 19 + tRPC 11 + Drizzle ORM
        </div>
      </main>
    </div>
  );
}
