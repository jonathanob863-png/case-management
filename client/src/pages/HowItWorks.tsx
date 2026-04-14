/**
 * TriveraCore — How It Works
 * Interactive architecture overview: portals, AI tiers, case flow,
 * intelligence pipeline, compliance layer, and SaaS structure.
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
  Play, ExternalLink, RefreshCw, Target, Award
} from "lucide-react";

// ── Node types for the mindmap ─────────────────────────────────────────────────
type NodeId =
  | "triveracore"
  | "portals" | "requester" | "analyst" | "manager" | "admin"
  | "case_flow" | "intake" | "triage" | "investigate" | "report" | "close"
  | "ai_suite" | "ai_l1" | "ai_l2" | "ai_l3" | "rag"
  | "razor" | "osint" | "feeds" | "geo" | "escalation"
  | "compliance" | "gdpr" | "iso" | "risk" | "audit"
  | "saas" | "tenants" | "billing" | "onboarding" | "workspace";

interface NodeDef {
  id: NodeId;
  label: string;
  parent?: NodeId;
  color: string;
  icon: React.ElementType;
  description: string;
  details: string[];
}

const NODES: NodeDef[] = [
  // Root
  { id: "triveracore",      label: "TriveraCore Platform",       color: "var(--primary)", icon: Layers,        description: "Multi-tenant intelligence operations platform for corporate clients.", details: ["SaaS architecture", "Role-based access", "AI-augmented workflows", "Isolated workspaces"] },

  // Portals
  { id: "portals",     label: "4-Portal Architecture", parent: "triveracore",  color: "var(--primary)", icon: Users,        description: "Four dedicated portals for every user type.", details: [] },
  { id: "requester",   label: "Requester Portal",      parent: "portals", color: "oklch(0.760 0.150 145)", icon: FileText,     description: "Lightweight external-facing portal for submitting intelligence service requests.", details: ["No full account required", "GDPR consent gate", "Request status tracking", "Completed report delivery"] },
  { id: "analyst",     label: "Analyst Hub",           parent: "portals", color: "oklch(0.760 0.150 145)", icon: Briefcase,    description: "Primary workspace for intelligence analysts — nine purpose-built workspaces with AI-guided investigation playbooks, OSINT auto-enrichment, and report generation.", details: ["Case management", "RAZOR intelligence", "Investigation playbooks", "Financial crime tools", "Report generators", "SOP Bot & training"] },
  { id: "manager",     label: "Manager Portal",        parent: "portals", color: "oklch(0.760 0.150 145)", icon: BarChart2,    description: "Team oversight dashboard with capacity metrics and approval queue.", details: ["Team workload view", "Approval queue", "SLA monitoring", "Capacity planning"] },
  { id: "admin",       label: "Admin Console",         parent: "portals", color: "oklch(0.760 0.150 145)", icon: Building2,    description: "Platform owner console for tenant management, AI oversight, and system health.", details: ["Tenant management", "AI decision audit", "System health", "Workspace sharing"] },

  // Case flow
  { id: "case_flow",   label: "Case Lifecycle",        parent: "triveracore",  color: "oklch(0.800 0.160 65)",  icon: GitBranch,    description: "End-to-end case management from intake to closure.", details: [] },
  { id: "intake",      label: "Intake & Triage",       parent: "case_flow", color: "oklch(0.800 0.160 65)", icon: Zap,         description: "Every new case triggers AI-L1 auto-triage within seconds of creation.", details: ["Auto-classification", "Priority scoring", "FP probability", "Escalation decision"] },
  { id: "investigate", label: "Investigation",         parent: "case_flow", color: "oklch(0.800 0.160 65)", icon: Target,      description: "Structured investigation workflow with AI-guided playbooks, OSINT auto-enrichment, entity graph mapping, and deep analysis support.", details: ["AI investigation playbooks", "OSINT auto-enrichment", "Entity graph mapping", "Country risk registers", "PEP & sanctions screening"] },
  { id: "report",      label: "Report Generation",     parent: "case_flow", color: "oklch(0.800 0.160 65)", icon: FileText,    description: "AI-assisted report generation from case data — due diligence, executive risk, threat assessment, and more. One-click export with stakeholder delivery links.", details: ["AI writing engine", "Due diligence & KYC reports", "Executive risk assessments", "Automated weekly recaps", "Google Slides export"] },
  { id: "close",       label: "Closure & Audit",       parent: "case_flow", color: "oklch(0.800 0.160 65)", icon: CheckCircle2, description: "Case closure with auto-archive, GDPR retention flagging, and full audit trail from first action to final disposition.", details: ["Auto-archive with retention", "GDPR compliance flagging", "Full audit trail", "Cadence scheduling for recurring work"] },

  // AI Suite
  { id: "ai_suite",    label: "Virtual AI Analysts",   parent: "triveracore",  color: "oklch(0.700 0.200 27)",  icon: Bot,          description: "Three-tier AI analyst system operating autonomously on every case.", details: [] },
  { id: "ai_l1",       label: "AI-L1 Triage",          parent: "ai_suite", color: "oklch(0.680 0.180 145)", icon: Zap,         description: "Processes every new case within seconds — classifies, scores, and decides escalation.", details: ["Severity classification", "FP probability score", "Escalation decision", "~94% accuracy"] },
  { id: "ai_l2",       label: "AI-L2 Investigation",   parent: "ai_suite", color: "var(--primary)", icon: Cpu,         description: "Deep-dives escalated cases — entity resolution, network analysis, structured reports.", details: ["Entity resolution", "Network graph analysis", "Investigation report draft", "~91% accuracy"] },
  { id: "ai_l3",       label: "AI-L3 Advisory",        parent: "ai_suite", color: "oklch(0.700 0.200 27)",  icon: Star,        description: "Strategic advisory for critical cases — MITRE ATT&CK mapping and executive notes.", details: ["MITRE ATT&CK mapping", "Threat hunting hypotheses", "Executive advisory", "~89% accuracy"] },
  { id: "rag",         label: "RAG Escalation Engine",  parent: "ai_suite", color: "oklch(0.700 0.200 27)",  icon: Database,    description: "RAG-powered recommender using historical case embeddings and cosine similarity.", details: ["Historical case embeddings", "Cosine similarity search", "Escalation probability %", "Override tracking"] },

  // RAZOR
  { id: "razor",       label: "RAZOR Intelligence",    parent: "triveracore",  color: "oklch(0.700 0.200 27)",  icon: Shield,       description: "Continuous intelligence monitoring with AI classification, detection engine rules, and OSINT auto-enrichment.", details: [] },
  { id: "feeds",       label: "Continuous Monitoring", parent: "razor",   color: "oklch(0.700 0.200 27)",  icon: Activity,     description: "Continuous monitoring with Sentinel AI classification. Saved searches run on cadence — hourly, daily, or weekly. Detection engine rules flag suspicious patterns automatically.", details: ["Sentinel AI classification", "Saved search cadence", "Detection engine rules", "Watchlist auto-matching", "Shift brief generation"] },
  { id: "osint",       label: "OSINT & Enrichment",   parent: "razor",   color: "oklch(0.700 0.200 27)",  icon: Globe,        description: "Integrated OSINT tools and auto-enrichment across investigation playbooks. Domain intelligence, threat feeds, corporate registries, and cryptocurrency tracing.", details: ["Domain & IP intelligence", "Corporate registry lookups", "Cryptocurrency tracing", "Digital footprint analysis", "Threat feed correlation"] },
  { id: "geo",         label: "Geo Intelligence Map",  parent: "razor",   color: "oklch(0.700 0.200 27)",  icon: Globe,        description: "Crisis24-style live intelligence map with event feed and severity filters.", details: ["S1–S5 severity filters", "Category filters", "RAZOR alert pins", "Event detail cards"] },
  { id: "escalation",  label: "Escalation Workflow",   parent: "razor",   color: "oklch(0.700 0.200 27)",  icon: AlertTriangle, description: "Structured escalation with AI recommendation, override tracking, and audit.", details: ["AI escalation recommendation", "Human override with reason", "Full audit trail", "SLA countdown"] },

  // Compliance
  { id: "compliance",  label: "Compliance Hub",        parent: "triveracore",  color: "oklch(0.760 0.150 145)", icon: CheckSquare,  description: "Unified compliance across GDPR, ISO 27001, AI governance, and management control attestation.", details: [] },
  { id: "gdpr",        label: "GDPR & Data Protection", parent: "compliance", color: "oklch(0.760 0.150 145)", icon: Lock,       description: "GDPR case gating restricts sensitive work to approved analysts. Breach register, ROPA, data subject requests, and auto-retention flagging on case closure.", details: ["Case gating controls", "Breach register", "ROPA management", "Auto-retention flagging", "72-hour notification"] },
  { id: "iso",         label: "ISO 27001",             parent: "compliance", color: "oklch(0.760 0.150 145)", icon: Award,      description: "ISO 27001 audit controls tracking with corrective action management.", details: ["Control tracking", "Corrective actions", "Audit evidence", "Compliance score"] },
  { id: "risk",        label: "AI Red Teaming & Risk", parent: "compliance", color: "oklch(0.760 0.150 145)", icon: AlertTriangle, description: "AI Red Teaming tests models for prompt injection, bias, data leakage, and jailbreak. MCA/RCSA attestation ensures management controls are tested and documented.", details: ["AI Red Teaming scenarios", "MCA/RCSA attestation", "Risk register", "L×I matrix", "Treatment plans"] },
  { id: "audit",       label: "Periodic Reviews",      parent: "compliance", color: "oklch(0.760 0.150 145)", icon: RefreshCw,  description: "Scheduled compliance reviews with automated reminders and sign-off workflow.", details: ["Review scheduling", "Automated reminders", "Sign-off workflow", "Audit log"] },

  // SaaS
  { id: "saas",        label: "SaaS Architecture",     parent: "triveracore",  color: "var(--primary)", icon: Building2,    description: "Multi-tenant SaaS platform with isolated workspaces for each client.", details: [] },
  { id: "tenants",     label: "Tenant Isolation",      parent: "saas",    color: "var(--primary)", icon: Lock,         description: "Full data isolation between tenants — each client operates in a private workspace.", details: ["Row-level isolation", "Separate AI config", "Custom SOPs", "Private intel registers"] },
  { id: "billing",     label: "Flexible Licensing",    parent: "saas",    color: "var(--primary)", icon: BarChart2,    description: "Flexible licensing models tailored to team size and operational requirements — from small consultancies to enterprise deployments.", details: ["Seat-based licensing", "Per-report billing", "Enterprise agreements", "Custom configurations"] },
  { id: "onboarding",  label: "Self-Serve Onboarding", parent: "saas",    color: "var(--primary)", icon: Users,        description: "Admin creates tenant, sends invite link — team operational in under 24 hours.", details: ["Setup wizard", "Invite links", "Role assignment", "SOP pre-loading"] },
  { id: "workspace",   label: "Workspace Sharing",     parent: "saas",    color: "var(--primary)", icon: GitBranch,    description: "Clone workspaces to share SOPs, monitors, and AI configs across tenants.", details: ["Config duplication", "SOP sharing", "Monitor templates", "AI config cloning"] },
];

const ROOT_CHILDREN: NodeId[] = ["portals", "case_flow", "ai_suite", "razor", "compliance", "saas"];

const CHILD_MAP: Record<NodeId, NodeId[]> = {
  triveracore:      ROOT_CHILDREN,
  portals:     ["requester", "analyst", "manager", "admin"],
  case_flow:   ["intake", "investigate", "report", "close"],
  ai_suite:    ["ai_l1", "ai_l2", "ai_l3", "rag"],
  razor:       ["feeds", "osint", "geo", "escalation"],
  compliance:  ["gdpr", "iso", "risk", "audit"],
  saas:        ["tenants", "billing", "onboarding", "workspace"],
  // leaf nodes
  requester: [], analyst: [], manager: [], admin: [],
  intake: [], triage: [], investigate: [], report: [], close: [],
  ai_l1: [], ai_l2: [], ai_l3: [], rag: [],
  feeds: [], osint: [], geo: [], escalation: [],
  gdpr: [], iso: [], risk: [], audit: [],
  tenants: [], billing: [], onboarding: [], workspace: [],
};

function getNode(id: NodeId): NodeDef {
  return NODES.find(n => n.id === id)!;
}

// ── Section card ──────────────────────────────────────────────────────────────
function SectionCard({ nodeId, selected, onSelect }: { nodeId: NodeId; selected: NodeId | null; onSelect: (id: NodeId) => void }) {
  const node = getNode(nodeId);
  const children = CHILD_MAP[nodeId] ?? [];
  const isSelected = selected === nodeId || children.includes(selected as NodeId);

  return (
    <div style={{
      background: isSelected ? `${node.color}12` : "oklch(0.130 0.012 250)",
      border: `1px solid ${isSelected ? `${node.color}40` : "oklch(1 0 0 / 7%)"}`,
      borderTop: `2px solid ${node.color}`,
      borderRadius: 10, padding: "16px",
      cursor: "pointer",
      transition: "all 0.15s",
    }} onClick={() => onSelect(nodeId)}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <div style={{ width: 30, height: 30, borderRadius: 7, background: `${node.color}15`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <node.icon style={{ width: 14, height: 14, color: node.color }} />
        </div>
        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--foreground)" }}>{node.label}</div>
      </div>
      <div style={{ fontSize: 11, color: "var(--muted-foreground)", lineHeight: 1.55, marginBottom: 12 }}>{node.description}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
        {children.map(childId => {
          const child = getNode(childId);
          const isChildSelected = selected === childId;
          return (
            <button
              key={childId}
              onClick={e => { e.stopPropagation(); onSelect(childId); }}
              style={{
                fontSize: 10, fontWeight: 600, padding: "3px 9px", borderRadius: 4, border: "none", cursor: "pointer",
                background: isChildSelected ? child.color : `${child.color}15`,
                color: isChildSelected ? "oklch(0.095 0.010 250)" : child.color,
                transition: "all 0.12s",
              }}
            >
              {child.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Detail panel ──────────────────────────────────────────────────────────────
function DetailPanel({ nodeId }: { nodeId: NodeId }) {
  const node = getNode(nodeId);
  const parent = node.parent ? getNode(node.parent) : null;
  const children = CHILD_MAP[nodeId] ?? [];

  return (
    <div style={{ background: "var(--card)", border: `1px solid ${node.color}30`, borderTop: `3px solid ${node.color}`, borderRadius: 12, padding: "24px", height: "100%", boxSizing: "border-box" }}>
      {parent && (
        <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 12 }}>
          <span style={{ fontSize: 10, color: "var(--muted-foreground)" }}>{parent.label}</span>
          <ChevronRight style={{ width: 10, height: 10, color: "var(--muted-foreground)" }} />
          <span style={{ fontSize: 10, color: node.color, fontWeight: 600 }}>{node.label}</span>
        </div>
      )}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <div style={{ width: 40, height: 40, borderRadius: 9, background: `${node.color}15`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <node.icon style={{ width: 18, height: 18, color: node.color }} />
        </div>
        <div>
          <div style={{ fontSize: 16, fontWeight: 800, color: "var(--foreground)", letterSpacing: "-0.01em" }}>{node.label}</div>
          {parent && <div style={{ fontSize: 10, color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{parent.label}</div>}
        </div>
      </div>
      <p style={{ fontSize: 13, color: "oklch(0.680 0.012 250)", lineHeight: 1.7, marginBottom: 20 }}>{node.description}</p>
      {node.details.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "var(--muted-foreground)", marginBottom: 10 }}>Key capabilities</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {node.details.map(d => (
              <div key={d} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 5, height: 5, borderRadius: "50%", background: node.color, flexShrink: 0 }} />
                <span style={{ fontSize: 12, color: "oklch(0.760 0.012 250)" }}>{d}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {children.length > 0 && (
        <div>
          <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "var(--muted-foreground)", marginBottom: 10 }}>Sub-components</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {children.map(childId => {
              const child = getNode(childId);
              return (
                <div key={childId} style={{ display: "flex", alignItems: "center", gap: 5, background: `${child.color}10`, border: `1px solid ${child.color}25`, borderRadius: 6, padding: "4px 10px" }}>
                  <child.icon style={{ width: 10, height: 10, color: child.color }} />
                  <span style={{ fontSize: 11, color: child.color, fontWeight: 600 }}>{child.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Flow diagram ──────────────────────────────────────────────────────────────
function FlowDiagram() {
  const steps = [
    { label: "Request Submitted", desc: "Requester Portal or internal intake", icon: FileText, color: "oklch(0.760 0.150 145)" },
    { label: "AI-L1 Auto-Triage", desc: "Classification, priority, escalation decision", icon: Zap, color: "oklch(0.680 0.180 145)" },
    { label: "Case Opened", desc: "Analyst assigned, SLA clock starts", icon: Briefcase, color: "var(--primary)" },
    { label: "RAZOR + OSINT", desc: "Intelligence feeds, playbooks, and auto-enrichment", icon: Shield, color: "oklch(0.700 0.200 27)" },
    { label: "AI Investigation", desc: "Guided playbooks, entity mapping, deep analysis", icon: Cpu, color: "var(--primary)" },
    { label: "Report Generated", desc: "AI-assisted report with stakeholder delivery", icon: FileText, color: "oklch(0.800 0.160 65)" },
    { label: "Manager Review", desc: "Approval queue, compliance sign-off", icon: CheckCircle2, color: "oklch(0.760 0.150 145)" },
    { label: "Case Closed", desc: "Audit trail, compliance record, archival", icon: Award, color: "oklch(0.680 0.180 145)" },
  ];

  return (
    <div style={{ overflowX: "auto", paddingBottom: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 0, minWidth: 900 }}>
        {steps.map((step, i) => (
          <div key={step.label} style={{ display: "flex", alignItems: "center", flex: 1 }}>
            <div style={{ flex: 1, textAlign: "center" }}>
              <div style={{ width: 44, height: 44, borderRadius: "50%", background: `${step.color}15`, border: `2px solid ${step.color}`, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 8px" }}>
                <step.icon style={{ width: 18, height: 18, color: step.color }} />
              </div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--foreground)", marginBottom: 3, lineHeight: 1.3 }}>{step.label}</div>
              <div style={{ fontSize: 10, color: "var(--muted-foreground)", lineHeight: 1.4 }}>{step.desc}</div>
            </div>
            {i < steps.length - 1 && (
              <ArrowRight style={{ width: 14, height: 14, color: "oklch(0.540 0.012 250 / 50%)", flexShrink: 0, margin: "0 2px", marginBottom: 24 }} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function HowItWorks() {
  const [, navigate] = useLocation();
  const [selected, setSelected] = useState<NodeId | null>(null);

  const selectedNode = selected ? getNode(selected) : null;

  return (
    <div style={{ minHeight: "100vh", background: "var(--background)", color: "var(--foreground)", fontFamily: "'Inter', -apple-system, sans-serif" }}>

      {/* ── Top bar ──────────────────────────────────────────────────────────── */}
      <div style={{ background: "var(--background)", borderBottom: "1px solid oklch(1 0 0 / 8%)", padding: "0 32px" }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", height: 56 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 18, fontWeight: 800, letterSpacing: "-0.02em", color: "var(--foreground)" }}><TcBadge size={24} /> TriveraCore</span>
            <div style={{ height: 16, width: 1, background: "oklch(1 0 0 / 15%)" }} />
            <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>How It Works</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button onClick={() => navigate("/demo")} style={{ fontSize: 12, fontWeight: 600, color: "var(--primary)", background: "none", border: "1px solid oklch(0.620 0.230 250 / 30%)", borderRadius: 6, padding: "6px 14px", cursor: "pointer" }}>
              Live Demo
            </button>
            <button onClick={() => navigate("/")} style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.095 0.010 250)", background: "oklch(0.720 0.180 250)", border: "none", borderRadius: 6, padding: "6px 14px", cursor: "pointer" }}>
              Request Access
            </button>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "40px 32px 64px" }}>

        {/* ── Hero ─────────────────────────────────────────────────────────────── */}
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "oklch(0.620 0.230 250 / 10%)", border: "1px solid oklch(0.620 0.230 250 / 25%)", borderRadius: 20, padding: "4px 12px", marginBottom: 16 }}>
            <Network style={{ width: 10, height: 10, color: "var(--primary)" }} />
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "var(--primary)" }}>Platform Architecture</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 800, letterSpacing: "-0.025em", color: "var(--foreground)", marginBottom: 12, lineHeight: 1.1 }}>
            How TriveraCore works
          </h1>
          <p style={{ fontSize: 15, color: "var(--muted-foreground)", lineHeight: 1.7, maxWidth: 600, margin: "0 auto" }}>
            An interactive map of the TriveraCore intelligence operations platform. Click any section or component to explore its capabilities in detail.
          </p>
        </div>

        {/* ── Interactive architecture map ─────────────────────────────────────── */}
        <div style={{ display: "grid", gridTemplateColumns: selectedNode ? "1fr 340px" : "1fr", gap: 20, marginBottom: 48, alignItems: "start" }}>
          <div>
            {/* Central node */}
            <div
              onClick={() => setSelected("triveracore")}
              style={{
                background: selected === "triveracore" ? "oklch(0.620 0.230 250 / 15%)" : "oklch(0.620 0.230 250 / 8%)",
                border: `2px solid ${selected === "triveracore" ? "oklch(0.720 0.180 250)" : "oklch(0.620 0.230 250 / 30%)"}`,
                borderRadius: 12, padding: "20px 24px", marginBottom: 20, cursor: "pointer",
                display: "flex", alignItems: "center", gap: 16,
              }}
            >
              <div style={{ width: 48, height: 48, borderRadius: 10, background: "oklch(0.620 0.230 250 / 20%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Layers style={{ width: 22, height: 22, color: "var(--primary)" }} />
              </div>
              <div>
                <div style={{ fontSize: 18, fontWeight: 800, color: "var(--foreground)", letterSpacing: "-0.01em" }}>TriveraCore Platform</div>
                <div style={{ fontSize: 12, color: "var(--muted-foreground)" }}>Multi-tenant intelligence operations platform · Click to explore</div>
              </div>
              <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
                {ROOT_CHILDREN.map(childId => {
                  const child = getNode(childId);
                  return (
                    <button
                      key={childId}
                      onClick={e => { e.stopPropagation(); setSelected(childId); }}
                      style={{ fontSize: 10, fontWeight: 600, padding: "3px 9px", borderRadius: 4, border: "none", cursor: "pointer", background: selected === childId ? child.color : `${child.color}15`, color: selected === childId ? "oklch(0.095 0.010 250)" : child.color }}
                    >
                      {child.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
              {ROOT_CHILDREN.map(nodeId => (
                <SectionCard key={nodeId} nodeId={nodeId} selected={selected} onSelect={setSelected} />
              ))}
            </div>
          </div>

          {/* Detail panel */}
          {selectedNode && (
            <div style={{ position: "sticky", top: 20 }}>
              <DetailPanel nodeId={selected!} />
              <button
                onClick={() => setSelected(null)}
                style={{ marginTop: 10, fontSize: 11, color: "var(--muted-foreground)", background: "none", border: "none", cursor: "pointer", width: "100%", textAlign: "center" }}
              >
                ✕ Close panel
              </button>
            </div>
          )}
        </div>

        {/* ── Case lifecycle flow ───────────────────────────────────────────────── */}
        <div style={{ marginBottom: 48 }}>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "var(--muted-foreground)", marginBottom: 6 }}>End-to-end workflow</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: "var(--foreground)", letterSpacing: "-0.015em" }}>Case lifecycle</h2>
          </div>
          <div style={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: 12, padding: "28px 24px" }}>
            <FlowDiagram />
          </div>
        </div>

        {/* ── AI tier comparison ────────────────────────────────────────────────── */}
        <div style={{ marginBottom: 48 }}>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "var(--muted-foreground)", marginBottom: 6 }}>AI analyst suite</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: "var(--foreground)", letterSpacing: "-0.015em" }}>Three-tier AI intelligence</h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
            {[
              { tier: "AI-L1", name: "Triage Analyst", trigger: "Every new case", latency: "< 5 seconds", color: "oklch(0.680 0.180 145)", tasks: ["Severity classification", "False positive scoring", "Escalation decision", "Priority assignment"] },
              { tier: "AI-L2", name: "Investigation Analyst", trigger: "Escalated cases", latency: "< 60 seconds", color: "var(--primary)", tasks: ["Entity resolution", "Network graph analysis", "Timeline reconstruction", "Investigation report draft"] },
              { tier: "AI-L3", name: "Strategic Advisor", trigger: "Critical cases", latency: "< 2 minutes", color: "oklch(0.700 0.200 27)", tasks: ["MITRE ATT&CK mapping", "Threat hunting hypotheses", "Executive advisory notes", "Geopolitical context"] },
            ].map(ai => (
              <div key={ai.tier} style={{ background: "var(--card)", border: `1px solid ${ai.color}25`, borderTop: `3px solid ${ai.color}`, borderRadius: 10, padding: "20px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: ai.color, background: `${ai.color}15`, padding: "3px 10px", borderRadius: 4 }}>{ai.tier}</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: "var(--foreground)" }}>{ai.name}</span>
                </div>
                <div style={{ display: "flex", gap: 16, marginBottom: 14 }}>
                  <div>
                    <div style={{ fontSize: 9, color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>Trigger</div>
                    <div style={{ fontSize: 11, fontWeight: 600, color: "oklch(0.760 0.012 250)" }}>{ai.trigger}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 9, color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>Latency</div>
                    <div style={{ fontSize: 11, fontWeight: 600, color: ai.color }}>{ai.latency}</div>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                  {ai.tasks.map(t => (
                    <div key={t} style={{ display: "flex", alignItems: "center", gap: 7 }}>
                      <div style={{ width: 4, height: 4, borderRadius: "50%", background: ai.color, flexShrink: 0 }} />
                      <span style={{ fontSize: 11, color: "oklch(0.680 0.012 250)" }}>{t}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── SaaS structure ────────────────────────────────────────────────────── */}
        <div style={{ marginBottom: 48 }}>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "var(--muted-foreground)", marginBottom: 6 }}>Multi-tenant SaaS</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: "var(--foreground)", letterSpacing: "-0.015em" }}>How tenants are structured</h2>
          </div>
          <div style={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: 12, padding: "28px 24px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 1, background: "oklch(1 0 0 / 7%)", borderRadius: 8, overflow: "hidden", marginBottom: 20 }}>
              {["Law Firm A", "Bank B", "Security Team C", "Corporate D"].map((tenant, i) => (
                <div key={tenant} style={{ background: "var(--card)", padding: "16px", textAlign: "center" }}>
                  <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--muted-foreground)", marginBottom: 8 }}>Tenant {i + 1}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--foreground)", marginBottom: 10 }}>{tenant}</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {["Isolated workspace", "Private SOPs", "Custom AI config", "Own billing"].map(f => (
                      <div key={f} style={{ fontSize: 10, color: "var(--muted-foreground)", display: "flex", alignItems: "center", gap: 5, justifyContent: "center" }}>
                        <div style={{ width: 3, height: 3, borderRadius: "50%", background: "oklch(0.680 0.180 145)" }} />
                        {f}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ textAlign: "center" }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "oklch(0.620 0.230 250 / 8%)", border: "1px solid oklch(0.620 0.230 250 / 20%)", borderRadius: 8, padding: "10px 20px" }}>
                <Database style={{ width: 14, height: 14, color: "var(--primary)" }} />
                <span style={{ fontSize: 12, color: "var(--primary)", fontWeight: 600 }}>Shared TriveraCore infrastructure · Full row-level tenant isolation</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── CTA ──────────────────────────────────────────────────────────────── */}
        <div style={{ textAlign: "center", background: "oklch(0.620 0.230 250 / 8%)", border: "1px solid oklch(0.620 0.230 250 / 20%)", borderRadius: 16, padding: "40px 32px" }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: "var(--foreground)", marginBottom: 10 }}>See it in action</h2>
          <p style={{ fontSize: 14, color: "var(--muted-foreground)", marginBottom: 24, maxWidth: 480, margin: "0 auto 24px" }}>
            Explore the interactive demo with sample cases, intelligence feeds, and AI analyst decisions — no login required.
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <button onClick={() => navigate("/demo")} style={{ fontSize: 13, fontWeight: 700, color: "oklch(0.095 0.010 250)", background: "oklch(0.720 0.180 250)", border: "none", borderRadius: 8, padding: "11px 24px", cursor: "pointer" }}>
              Open Interactive Demo →
            </button>
            <button onClick={() => navigate("/")} style={{ fontSize: 13, fontWeight: 600, color: "var(--primary)", background: "none", border: "1px solid oklch(0.620 0.230 250 / 40%)", borderRadius: 8, padding: "11px 24px", cursor: "pointer" }}>
              Request Access
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
