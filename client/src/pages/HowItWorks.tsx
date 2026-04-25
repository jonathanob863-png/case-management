/**
 * TriveraCore — How It Works
 * Director-friendly walkthrough: six working areas, how they connect,
 * compliance deep-dive, AI red teaming, and platform metrics.
 * Public page — no auth required.
 */
import { useState } from "react";
import { useLocation } from "wouter";
import { TcBadge } from "@/components/TcBadge";
import {
  Briefcase, Shield, FileText, Users, Bot, CheckSquare,
  ChevronRight, ArrowRight, Building2, Globe, Database,
  GitBranch, Layers, Cpu, Network, Lock, Zap, BarChart2,
  BookOpen, AlertTriangle, CheckCircle2, Activity, Star,
  Play, ExternalLink, RefreshCw, Target, Award, Search,
  Eye, Crosshair, Settings, ClipboardCheck, PenTool,
  Brain, ChevronDown, ChevronUp, LayoutDashboard, FileStack
} from "lucide-react";

// ── Colour tokens ────────────────────────────────────────────────────────────
const C = {
  bg:      "var(--background)",
  card:    "oklch(0.130 0.012 250)",
  border:  "oklch(1 0 0 / 7%)",
  fg:      "var(--foreground)",
  muted:   "var(--muted-foreground)",
  primary: "var(--primary)",
  green:   "oklch(0.760 0.150 145)",
  amber:   "oklch(0.800 0.160 65)",
  red:     "oklch(0.700 0.200 27)",
  purple:  "oklch(0.650 0.200 300)",
};

// ── Section data ─────────────────────────────────────────────────────────────
interface Section {
  id: string;
  num: string;
  title: string;
  subtitle: string;
  icon: React.ElementType;
  color: string;
  intro: string;
  bullets: string[];
  connectsTo: string;
}

const SECTIONS: Section[] = [
  {
    id: "core", num: "01", title: "Core", subtitle: "Where the Work Starts",
    icon: LayoutDashboard, color: C.primary,
    intro: "When a new piece of work comes in — a service request, an internal referral, or an escalation from a monitoring system — it lands here as a case. AI triages it within seconds, assigns priority, and routes it to the right analyst based on workload and expertise.",
    bullets: [
      "Automatic AI triage on every new case — classification, priority, and analyst assignment",
      "Personal analyst queue with deadlines, SLA countdown, and status indicators",
      "Manager view showing team workload, capacity, and approaching deadlines",
      "Built-in SOP Bot — analysts ask questions about procedures and get instant answers",
      "Training modules and quizzes embedded directly in the workspace",
    ],
    connectsTo: "Once a case is opened and assigned, the analyst moves into the Intelligence workspace to begin research.",
  },
  {
    id: "intelligence", num: "02", title: "Intelligence", subtitle: "Where Research Happens",
    icon: Globe, color: C.green,
    intro: "Analysts do their investigative work here. The platform pulls information from multiple sources — news feeds, threat intelligence, corporate registries, social media — and presents it in one place, so analysts do not need to switch between dozens of browser tabs.",
    bullets: [
      "Intelligence hub aggregating open-source information from multiple feed types",
      "3D globe view (MonitorCore) showing events geographically with severity ratings",
      "Entity graph analysis mapping relationships between people, companies, and addresses",
      "Saved searches running on schedule (hourly, daily, weekly) with automatic flagging",
      "Integrated OSINT tools — domain lookups, IP intelligence, cryptocurrency tracing, digital footprint analysis",
      "Detection engine applying rules to incoming data and raising alerts on pattern matches",
    ],
    connectsTo: "Intelligence gathered here feeds directly into the case file. When the analyst has enough, they move to Operations to generate their report.",
  },
  {
    id: "operations", num: "03", title: "Operations", subtitle: "Where Reports and Metrics Are Produced",
    icon: BarChart2, color: C.amber,
    intro: "This is the management and reporting layer. It takes the raw work done in Core and Intelligence and turns it into deliverables — reports for clients, scorecards for leadership, and operational metrics for the team.",
    bullets: [
      "Report templates for due diligence, online risk profiles, executive risk assessments, financial crime, and cryptocurrency investigations",
      "AI writing engine drafts reports from case data — analyst reviews and edits",
      "Weekly and monthly recaps generated automatically with team accomplishments and open items",
      "Scorecard dashboard tracking KPIs by region — completion rates, turnaround times, detection rates",
      "Team scheduling, hours tracking, and workload distribution for capacity planning",
    ],
    connectsTo: "Reports go through manager review and approval before delivery. Metrics produced here feed into the Compliance workspace.",
  },
  {
    id: "compliance", num: "04", title: "Compliance", subtitle: "Where Governance and Assurance Live",
    icon: Shield, color: C.green,
    intro: "This area ensures the team's work meets the standards required by the organisation and its regulators. Rather than running compliance as a separate exercise, it is woven into the daily workflow — controls are checked as work is done, not retrospectively.",
    bullets: [
      "Nine recognised frameworks: ISO 27001, ISO 27009, DORA, GDPR, NIST CSF 2.0, SOX, SOC 2, ITIL 4, COBIT",
      "Per-framework checklists with evidence upload, findings tracking, and corrective action management",
      "Compliance score calculated automatically based on control completion and open findings",
      "Compliance calendar with automated reminders and sign-off tracking",
      "GDPR case gating, breach register with 72-hour notification tracking, and auto-retention flagging",
      "Document vault for compliance evidence with version control",
    ],
    connectsTo: "Compliance findings and audit results are visible to administrators. The overall compliance posture feeds into platform health monitoring.",
  },
  {
    id: "ai-governance", num: "05", title: "AI Governance & Red Teaming", subtitle: "How the AI Is Tested",
    icon: Crosshair, color: C.red,
    intro: "Because the platform uses AI extensively — for triage, report writing, threat classification, and investigation support — there is a dedicated governance layer that tests and monitors the AI systems themselves. This is the closest thing to penetration testing for AI.",
    bullets: [
      "Model registry cataloguing every AI model deployed, with version tracking",
      "Red Teaming — adversarial scenarios testing prompt injection, data exfiltration, jailbreak, and bias",
      "Bias audits scheduled to detect whether models treat different inputs unevenly",
      "Incident log for AI failures, unexpected outputs, or policy violations",
      "Detection engine with rules, threat paths, and alerts (similar to a SIEM)",
      "AI Discipline and Writing Audit tabs monitoring output quality and accuracy",
    ],
    connectsTo: "Red teaming results and detection alerts feed back into Compliance as evidence of ongoing security testing.",
  },
  {
    id: "admin", num: "06", title: "Admin", subtitle: "Where the Platform Is Managed",
    icon: Settings, color: C.purple,
    intro: "The control panel for the platform itself. It is typically only visible to senior team members and system administrators, providing full visibility into system health, security, and configuration.",
    bullets: [
      "Operations health dashboard monitoring database performance, response times, error rates, and background jobs",
      "Anomaly detection that flags sudden drops in platform health and auto-escalates",
      "Security logs recording every login, permission change, and sensitive action",
      "SaaS client management for multi-tenant deployments with isolated workspaces",
      "API key management, deployment settings, and data export tools",
    ],
    connectsTo: "Admin provides the oversight layer that ensures the entire platform runs reliably and securely.",
  },
];

// ── Flow steps ───────────────────────────────────────────────────────────────
const FLOW_STEPS = [
  { label: "Request comes in", desc: "Client request, internal referral, or monitoring alert", icon: FileText, color: C.primary },
  { label: "AI triages", desc: "Classifies, prioritises, and assigns within seconds", icon: Zap, color: C.green },
  { label: "Analyst investigates", desc: "OSINT, feeds, entity mapping, evidence gathering", icon: Search, color: C.amber },
  { label: "Report generated", desc: "AI drafts from case data, analyst reviews and edits", icon: FileStack, color: C.primary },
  { label: "Manager reviews", desc: "Approval queue, compliance sign-off, quality check", icon: CheckCircle2, color: C.green },
  { label: "Delivered & closed", desc: "Report exported, case archived, GDPR retention flagged", icon: Award, color: C.amber },
  { label: "Compliance maintained", desc: "Every action logged, controls tracked, AI tested", icon: Shield, color: C.red },
  { label: "Leadership visibility", desc: "Scorecards, recaps, and executive dashboards", icon: BarChart2, color: C.purple },
];

// ── Compliance frameworks ────────────────────────────────────────────────────
const FRAMEWORKS = [
  { name: "ISO 27001", desc: "Information security management — controls, risk treatment, corrective actions" },
  { name: "ISO 27009", desc: "Sector-specific extensions to ISO 27001" },
  { name: "DORA", desc: "Digital operational resilience for financial entities" },
  { name: "GDPR", desc: "Data protection — breach register, data subject requests, retention, case gating" },
  { name: "NIST CSF 2.0", desc: "Cybersecurity risk management framework" },
  { name: "SOX", desc: "Financial reporting controls and internal audit" },
  { name: "SOC 2", desc: "Service organisation controls — security, availability, confidentiality" },
  { name: "ITIL 4", desc: "IT service management best practices" },
  { name: "COBIT", desc: "IT governance and management framework" },
];

// ── AI Red Teaming tabs ──────────────────────────────────────────────────────
const RED_TEAM_TABS = [
  { name: "Overview", desc: "Summary of all AI models, their status, and aggregate metrics" },
  { name: "Model Registry", desc: "Catalogue of every AI model deployed with version tracking" },
  { name: "Usage Analytics", desc: "Call frequency, response times, and error rates per model" },
  { name: "Bias Audits", desc: "Scheduled fairness checks to detect uneven treatment of inputs" },
  { name: "Incidents", desc: "Log of AI failures, unexpected outputs, or policy violations" },
  { name: "Policy Compliance", desc: "Tracks whether AI usage meets internal and regulatory policies" },
  { name: "Red Teaming", desc: "Adversarial testing — prompt injection, data exfiltration, jailbreak" },
  { name: "AI Discipline", desc: "Monitors whether AI outputs follow style and accuracy standards" },
  { name: "Writing Audit", desc: "Reviews AI-generated text for quality, tone, and factual accuracy" },
];

// ── Platform stats ───────────────────────────────────────────────────────────
const STATS = [
  { label: "Database tables", value: "135+" },
  { label: "Pages & views", value: "191" },
  { label: "Background jobs", value: "21" },
  { label: "Compliance frameworks", value: "9" },
  { label: "AI analyst tiers", value: "3" },
  { label: "Automated tests", value: "1,335+" },
  { label: "Codebase", value: "~243K lines" },
  { label: "Source files", value: "587" },
];

// ── Collapsible section component ────────────────────────────────────────────
function SectionBlock({ section }: { section: Section }) {
  const [open, setOpen] = useState(false);
  const Icon = section.icon;

  return (
    <div style={{
      background: C.card,
      border: `1px solid ${C.border}`,
      borderLeft: `3px solid ${section.color}`,
      borderRadius: 10,
      overflow: "hidden",
      transition: "all 0.15s",
    }}>
      <button
        onClick={() => setOpen(!open)}
        style={{
          width: "100%", display: "flex", alignItems: "center", gap: 16,
          padding: "20px 24px", background: "none", border: "none", cursor: "pointer",
          textAlign: "left",
        }}
      >
        <div style={{
          width: 44, height: 44, borderRadius: 10,
          background: `${section.color}15`,
          display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
        }}>
          <Icon style={{ width: 20, height: 20, color: section.color }} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: section.color, fontVariantNumeric: "tabular-nums" }}>{section.num}</span>
            <span style={{ fontSize: 16, fontWeight: 800, color: C.fg, letterSpacing: "-0.01em" }}>{section.title}</span>
            <span style={{ fontSize: 12, color: C.muted, fontWeight: 500 }}>— {section.subtitle}</span>
          </div>
          <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.6, maxWidth: 700 }}>
            {section.intro.substring(0, 120)}…
          </div>
        </div>
        <div style={{ flexShrink: 0, color: C.muted }}>
          {open ? <ChevronUp style={{ width: 18, height: 18 }} /> : <ChevronDown style={{ width: 18, height: 18 }} />}
        </div>
      </button>

      {open && (
        <div style={{ padding: "0 24px 24px 84px" }}>
          <p style={{ fontSize: 14, color: "oklch(0.760 0.012 250)", lineHeight: 1.75, marginBottom: 20 }}>
            {section.intro}
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
            {section.bullets.map(b => (
              <div key={b} style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: section.color, flexShrink: 0, marginTop: 7 }} />
                <span style={{ fontSize: 13, color: "oklch(0.720 0.012 250)", lineHeight: 1.6 }}>{b}</span>
              </div>
            ))}
          </div>
          <div style={{
            display: "flex", alignItems: "center", gap: 8,
            background: `${section.color}08`, border: `1px solid ${section.color}20`,
            borderRadius: 8, padding: "10px 14px",
          }}>
            <ArrowRight style={{ width: 14, height: 14, color: section.color, flexShrink: 0 }} />
            <span style={{ fontSize: 12, color: section.color, fontWeight: 600 }}>{section.connectsTo}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function HowItWorks() {
  const [, navigate] = useLocation();
  const [showFrameworks, setShowFrameworks] = useState(false);
  const [showRedTeam, setShowRedTeam] = useState(false);

  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.fg, fontFamily: "'Inter', -apple-system, sans-serif" }}>

      {/* ── Top bar ──────────────────────────────────────────────────────────── */}
      <div style={{ background: C.bg, borderBottom: `1px solid ${C.border}`, padding: "0 32px" }}>
        <div style={{ maxWidth: 960, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", height: 56 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 18, fontWeight: 800, letterSpacing: "-0.02em", color: C.fg }}>
              <TcBadge size={24} /> TriveraCore
            </span>
            <div style={{ height: 16, width: 1, background: "oklch(1 0 0 / 15%)" }} />
            <span style={{ fontSize: 12, color: C.muted }}>How It Works</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button onClick={() => navigate("/demo")} style={{ fontSize: 12, fontWeight: 600, color: C.primary, background: "none", border: "1px solid oklch(0.620 0.230 250 / 30%)", borderRadius: 6, padding: "6px 14px", cursor: "pointer" }}>
              Live Demo
            </button>
            <button onClick={() => navigate("/")} style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.095 0.010 250)", background: "oklch(0.720 0.180 250)", border: "none", borderRadius: 6, padding: "6px 14px", cursor: "pointer" }}>
              Request Access
            </button>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 960, margin: "0 auto", padding: "48px 32px 80px" }}>

        {/* ── Hero ─────────────────────────────────────────────────────────────── */}
        <div style={{ marginBottom: 56 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "oklch(0.620 0.230 250 / 10%)", border: "1px solid oklch(0.620 0.230 250 / 25%)", borderRadius: 20, padding: "4px 12px", marginBottom: 16 }}>
            <Network style={{ width: 10, height: 10, color: C.primary }} />
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: C.primary }}>Platform Overview</span>
          </div>
          <h1 style={{ fontSize: 36, fontWeight: 800, letterSpacing: "-0.025em", color: C.fg, marginBottom: 16, lineHeight: 1.15 }}>
            How TriveraCore Works
          </h1>
          <p style={{ fontSize: 16, color: C.muted, lineHeight: 1.75, maxWidth: 700 }}>
            TriveraCore replaces the collection of spreadsheets, email chains, shared drives, and disconnected tools that intelligence and compliance teams typically rely on. It brings every stage of an investigation — from the moment a request comes in to the final report being delivered — into one place, with a full audit trail at every step.
          </p>
        </div>

        {/* ── Platform overview infographic ─────────────────────────────────── */}
        <div style={{ marginBottom: 56 }}>
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: C.muted, marginBottom: 6 }}>Visual overview</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: C.fg, letterSpacing: "-0.015em" }}>Platform Architecture</h2>
          </div>
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden" }}>
            <img src="/manus-storage/01-platform-overview_dd918958.png" alt="TriveraCore Platform Overview" style={{ width: "100%", display: "block" }} />
          </div>
        </div>

        {/* ── End-to-end flow ──────────────────────────────────────────────────── */}
        <div style={{ marginBottom: 56 }}>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: C.muted, marginBottom: 6 }}>End-to-end workflow</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: C.fg, letterSpacing: "-0.015em" }}>Follow a single piece of work from start to finish</h2>
          </div>
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: "28px 24px", overflowX: "auto" }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 0, minWidth: 900 }}>
              {FLOW_STEPS.map((step, i) => {
                const Icon = step.icon;
                return (
                  <div key={step.label} style={{ display: "flex", alignItems: "center", flex: 1 }}>
                    <div style={{ flex: 1, textAlign: "center" }}>
                      <div style={{
                        width: 44, height: 44, borderRadius: "50%",
                        background: `${step.color}15`, border: `2px solid ${step.color}`,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        margin: "0 auto 8px",
                      }}>
                        <Icon style={{ width: 18, height: 18, color: step.color }} />
                      </div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: C.fg, marginBottom: 3, lineHeight: 1.3 }}>{step.label}</div>
                      <div style={{ fontSize: 10, color: C.muted, lineHeight: 1.4 }}>{step.desc}</div>
                    </div>
                    {i < FLOW_STEPS.length - 1 && (
                      <ArrowRight style={{ width: 14, height: 14, color: "oklch(0.540 0.012 250 / 50%)", flexShrink: 0, margin: "0 2px", marginBottom: 24 }} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── Case lifecycle infographic ──────────────────────────────────── */}
        <div style={{ marginBottom: 56 }}>
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: C.muted, marginBottom: 6 }}>Visual guide</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: C.fg, letterSpacing: "-0.015em" }}>End-to-End Case Lifecycle</h2>
          </div>
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden" }}>
            <img src="/manus-storage/02-case-lifecycle_9cbf1914.png" alt="Case Lifecycle" style={{ width: "100%", display: "block" }} />
          </div>
        </div>

        {/* ── Six working areas ────────────────────────────────────────────────── */}
        <div style={{ marginBottom: 56 }}>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: C.muted, marginBottom: 6 }}>Six working areas</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: C.fg, letterSpacing: "-0.015em" }}>What each section does and how they connect</h2>
            <p style={{ fontSize: 14, color: C.muted, lineHeight: 1.7, marginTop: 8 }}>
              Click any section to expand it. Each area feeds into the next — work flows naturally from one stage to the other without copying data between systems.
            </p>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {SECTIONS.map(s => <SectionBlock key={s.id} section={s} />)}
          </div>
        </div>

        {/* ── Compliance deep-dive ─────────────────────────────────────────────── */}
        <div style={{ marginBottom: 56 }}>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: C.muted, marginBottom: 6 }}>Compliance deep-dive</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: C.fg, letterSpacing: "-0.015em" }}>Nine recognised frameworks, built into the daily workflow</h2>
            <p style={{ fontSize: 14, color: C.muted, lineHeight: 1.7, marginTop: 8 }}>
              For each framework there is a checklist of controls. Team members work through these, attach evidence, log findings, and track corrective actions to closure. A compliance score is calculated automatically.
            </p>
          </div>
          <button
            onClick={() => setShowFrameworks(!showFrameworks)}
            style={{
              display: "flex", alignItems: "center", gap: 8, width: "100%",
              background: `${C.green}10`, border: `1px solid ${C.green}25`,
              borderRadius: 10, padding: "14px 20px", cursor: "pointer", marginBottom: 12,
            }}
          >
            <Shield style={{ width: 16, height: 16, color: C.green }} />
            <span style={{ fontSize: 14, fontWeight: 700, color: C.fg, flex: 1, textAlign: "left" }}>
              View all 9 compliance frameworks
            </span>
            {showFrameworks ? <ChevronUp style={{ width: 16, height: 16, color: C.muted }} /> : <ChevronDown style={{ width: 16, height: 16, color: C.muted }} />}
          </button>
          {showFrameworks && (
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, overflow: "hidden" }}>
              {FRAMEWORKS.map((fw, i) => (
                <div key={fw.name} style={{
                  display: "flex", alignItems: "center", gap: 16, padding: "14px 20px",
                  borderBottom: i < FRAMEWORKS.length - 1 ? `1px solid ${C.border}` : "none",
                }}>
                  <div style={{
                    width: 32, height: 32, borderRadius: 7,
                    background: `${C.green}12`,
                    display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                  }}>
                    <CheckSquare style={{ width: 14, height: 14, color: C.green }} />
                  </div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: C.fg }}>{fw.name}</div>
                    <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.5 }}>{fw.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div style={{
            display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginTop: 16,
          }}>
            {[
              { icon: ClipboardCheck, label: "Compliance Calendar", desc: "Automated reminders and sign-off tracking for every audit cycle" },
              { icon: Lock, label: "GDPR Controls", desc: "Case gating, breach register, 72-hour notification, retention flagging" },
              { icon: FileText, label: "Document Vault", desc: "Version-controlled evidence storage with framework tagging" },
            ].map(item => {
              const Icon = item.icon;
              return (
                <div key={item.label} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <Icon style={{ width: 14, height: 14, color: C.green }} />
                    <span style={{ fontSize: 12, fontWeight: 700, color: C.fg }}>{item.label}</span>
                  </div>
                  <div style={{ fontSize: 11, color: C.muted, lineHeight: 1.55 }}>{item.desc}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Compliance infographic ───────────────────────────────────────── */}
        <div style={{ marginBottom: 56 }}>
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: C.muted, marginBottom: 6 }}>Visual guide</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: C.fg, letterSpacing: "-0.015em" }}>Compliance Framework Map</h2>
          </div>
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden" }}>
            <img src="/manus-storage/03-compliance-framework_571027c9.png" alt="Compliance Framework" style={{ width: "100%", display: "block" }} />
          </div>
        </div>

        {/* ── AI Red Teaming deep-dive ─────────────────────────────────────────── */}
        <div style={{ marginBottom: 56 }}>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: C.muted, marginBottom: 6 }}>AI governance & red teaming</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: C.fg, letterSpacing: "-0.015em" }}>How the AI systems are tested and monitored</h2>
            <p style={{ fontSize: 14, color: C.muted, lineHeight: 1.7, marginTop: 8 }}>
              The AI Governance dashboard has nine tabs covering the full lifecycle of AI oversight — from model registration through adversarial testing to incident response. Red Teaming is the closest thing to penetration testing for AI: the team configures adversarial scenarios that attempt to trick the AI into revealing sensitive data, ignoring safety rules, or producing biased outputs.
            </p>
          </div>
          <button
            onClick={() => setShowRedTeam(!showRedTeam)}
            style={{
              display: "flex", alignItems: "center", gap: 8, width: "100%",
              background: `${C.red}10`, border: `1px solid ${C.red}25`,
              borderRadius: 10, padding: "14px 20px", cursor: "pointer", marginBottom: 12,
            }}
          >
            <Crosshair style={{ width: 16, height: 16, color: C.red }} />
            <span style={{ fontSize: 14, fontWeight: 700, color: C.fg, flex: 1, textAlign: "left" }}>
              View all 9 AI Governance tabs
            </span>
            {showRedTeam ? <ChevronUp style={{ width: 16, height: 16, color: C.muted }} /> : <ChevronDown style={{ width: 16, height: 16, color: C.muted }} />}
          </button>
          {showRedTeam && (
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, overflow: "hidden" }}>
              {RED_TEAM_TABS.map((tab, i) => (
                <div key={tab.name} style={{
                  display: "flex", alignItems: "center", gap: 16, padding: "14px 20px",
                  borderBottom: i < RED_TEAM_TABS.length - 1 ? `1px solid ${C.border}` : "none",
                }}>
                  <div style={{
                    width: 32, height: 32, borderRadius: 7,
                    background: tab.name === "Red Teaming" ? `${C.red}20` : `${C.red}10`,
                    display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                  }}>
                    <Crosshair style={{ width: 14, height: 14, color: C.red }} />
                  </div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: tab.name === "Red Teaming" ? C.red : C.fg }}>{tab.name}</div>
                    <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.5 }}>{tab.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div style={{
            display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginTop: 16,
          }}>
            {[
              { icon: AlertTriangle, label: "Adversarial Scenarios", desc: "Prompt injection, data exfiltration, jailbreak, and bias testing" },
              { icon: Shield, label: "Detection Engine", desc: "Rule-based threat detection with paths, alerts, and MITRE ATT&CK mapping" },
              { icon: Eye, label: "Continuous Monitoring", desc: "Failed tests become incidents requiring remediation and policy review" },
            ].map(item => {
              const Icon = item.icon;
              return (
                <div key={item.label} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <Icon style={{ width: 14, height: 14, color: C.red }} />
                    <span style={{ fontSize: 12, fontWeight: 700, color: C.fg }}>{item.label}</span>
                  </div>
                  <div style={{ fontSize: 11, color: C.muted, lineHeight: 1.55 }}>{item.desc}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── AI Red Teaming + AI Tiers infographics ──────────────────────── */}
        <div style={{ marginBottom: 56 }}>
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: C.muted, marginBottom: 6 }}>Visual guides</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: C.fg, letterSpacing: "-0.015em" }}>AI Governance & Analyst Tiers</h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden" }}>
              <img src="/manus-storage/04-ai-red-teaming_3294b2c1.png" alt="AI Red Teaming" style={{ width: "100%", display: "block" }} />
            </div>
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden" }}>
              <img src="/manus-storage/05-ai-tiers_3fe9e9c0.png" alt="AI Analyst Tiers" style={{ width: "100%", display: "block" }} />
            </div>
          </div>
        </div>

        {/* ── RAZOR Intelligence infographic ───────────────────────────────────── */}
        <div style={{ marginBottom: 56 }}>
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: C.muted, marginBottom: 6 }}>Visual guide</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: C.fg, letterSpacing: "-0.015em" }}>RAZOR Intelligence Hub</h2>
          </div>
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden" }}>
            <img src="/manus-storage/06-razor-intelligence_cca37fc9.png" alt="RAZOR Intelligence" style={{ width: "100%", display: "block" }} />
          </div>
        </div>

        {/* ── What makes this different ────────────────────────────────────────── */}
        <div style={{ marginBottom: 56 }}>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: C.muted, marginBottom: 6 }}>Key differentiators</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: C.fg, letterSpacing: "-0.015em" }}>What makes this different</h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12 }}>
            {[
              { title: "Everything is connected", desc: "A case created in Core can be enriched with intelligence data, turned into a report, tracked against compliance controls, and monitored by AI governance — all without leaving the platform.", color: C.primary },
              { title: "AI does the repetitive work", desc: "Triage, report drafting, threat classification, and weekly summaries are handled by AI, freeing analysts to focus on work that requires human judgement.", color: C.green },
              { title: "Audit trail is automatic", desc: "Every action — who did what, when, and why — is recorded. This is not something the team has to remember to do; it happens as a natural consequence of using the platform.", color: C.amber },
              { title: "Compliance is built in, not bolted on", desc: "Rather than running compliance as a separate exercise, it is woven into the daily workflow. Controls are checked as work is done, not retrospectively.", color: C.red },
            ].map(d => (
              <div key={d.title} style={{
                background: C.card, border: `1px solid ${C.border}`,
                borderTop: `3px solid ${d.color}`,
                borderRadius: 10, padding: "20px",
              }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: C.fg, marginBottom: 8 }}>{d.title}</div>
                <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.7 }}>{d.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Platform numbers ─────────────────────────────────────────────────── */}
        <div style={{ marginBottom: 56 }}>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: C.muted, marginBottom: 6 }}>Platform at a glance</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: C.fg, letterSpacing: "-0.015em" }}>Numbers</h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
            {STATS.map(s => (
              <div key={s.label} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "16px", textAlign: "center" }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: C.primary, marginBottom: 4 }}>{s.value}</div>
                <div style={{ fontSize: 11, color: C.muted }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* ── CTA ──────────────────────────────────────────────────────────────── */}
        <div style={{ textAlign: "center", background: "oklch(0.620 0.230 250 / 8%)", border: "1px solid oklch(0.620 0.230 250 / 20%)", borderRadius: 16, padding: "40px 32px" }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: C.fg, marginBottom: 10 }}>See it in action</h2>
          <p style={{ fontSize: 14, color: C.muted, marginBottom: 24, maxWidth: 480, margin: "0 auto 24px" }}>
            Explore the interactive demo with sample cases, intelligence feeds, and AI analyst decisions — no login required.
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <button onClick={() => navigate("/demo")} style={{ fontSize: 13, fontWeight: 700, color: "oklch(0.095 0.010 250)", background: "oklch(0.720 0.180 250)", border: "none", borderRadius: 8, padding: "11px 24px", cursor: "pointer" }}>
              Open Interactive Demo →
            </button>
            <button onClick={() => navigate("/")} style={{ fontSize: 13, fontWeight: 600, color: C.primary, background: "none", border: "1px solid oklch(0.620 0.230 250 / 40%)", borderRadius: 8, padding: "11px 24px", cursor: "pointer" }}>
              Request Access
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
