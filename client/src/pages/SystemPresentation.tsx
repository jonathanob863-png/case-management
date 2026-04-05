import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Shield, Users, FileText, BarChart2, Brain, Globe, BookOpen,
  ArrowRight, ChevronRight, Building2, AlertTriangle, CheckCircle2,
  Layers, Zap, TrendingUp, Lock, Database, Cpu, Network,
  Play, Pause, RotateCcw, X, ExternalLink
} from "lucide-react";

// ─── Data ───────────────────────────────────────────────────────────────────

const SLIDES = [
  {
    id: "cover",
    title: "Team Operations Portal Intelligence Platform",
    subtitle: "Unified Operations, Intelligence & Compliance",
    type: "cover",
  },
  {
    id: "problem",
    title: "The Problem",
    subtitle: "Intelligence operations teams face fragmented tooling",
    type: "problem",
    points: [
      { icon: "📋", text: "Case management, monitoring, and reporting live in separate systems" },
      { icon: "⏱️", text: "Analysts spend 40% of time on admin, not analysis" },
      { icon: "🔍", text: "No single view of risk across cases, alerts, and compliance" },
      { icon: "📊", text: "Report generation is manual, inconsistent, and slow" },
      { icon: "🤖", text: "No AI augmentation — every decision is human-only" },
    ],
  },
  {
    id: "solution",
    title: "The Team Operations Portal Solution",
    subtitle: "One platform. Every workflow. AI-augmented.",
    type: "solution",
    pillars: [
      { icon: Shield, label: "Case Management", color: "text-primary", desc: "End-to-end case lifecycle from intake to closure" },
      { icon: Globe, label: "RAZOR Intelligence", color: "text-purple-400", desc: "Real-time OSINT monitoring with geo-intelligence" },
      { icon: FileText, label: "Report Factory", color: "text-green-400", desc: "8 report types generated in minutes, not days" },
      { icon: Brain, label: "AI Analysts", color: "text-amber-400", desc: "Virtual L1/L2/L3 analysts that triage 24/7" },
      { icon: Lock, label: "Compliance Hub", color: "text-red-400", desc: "GDPR, ISO 27001, and risk registers in one place" },
      { icon: BookOpen, label: "Training Portal", color: "text-cyan-400", desc: "13-week curriculum with tracks and assessments" },
    ],
  },
  {
    id: "workflow",
    title: "Case Workflow",
    subtitle: "From alert to resolution — automated at every step",
    type: "workflow",
    steps: [
      { num: "01", label: "Alert Ingested", desc: "RAZOR monitors 90+ RSS feeds and OSINT sources", color: "bg-blue-500/20 border-blue-500/50 text-primary" },
      { num: "02", label: "AI-L1 Triage", desc: "AI analyst classifies severity, FP probability, and kill chain within seconds", color: "bg-purple-500/20 border-purple-500/50 text-purple-400" },
      { num: "03", label: "Case Created", desc: "Auto-creates a structured case with template, region, and analyst assignment", color: "bg-amber-500/20 border-amber-500/50 text-amber-400" },
      { num: "04", label: "RAG Recommendation", desc: "Historical case similarity analysis produces escalation probability %", color: "bg-cyan-500/20 border-cyan-500/50 text-cyan-400" },
      { num: "05", label: "Human Review", desc: "Analyst reviews AI verdict, can override with recorded reasoning", color: "bg-green-500/20 border-green-500/50 text-green-400" },
      { num: "06", label: "Report Generated", desc: "One-click intelligence report exported to PDF or Google Slides", color: "bg-red-500/20 border-red-500/50 text-red-400" },
    ],
  },
  {
    id: "ai_analysts",
    title: "Virtual AI Analyst Suite",
    subtitle: "Three-tier AI augmentation modelled on real SOC structure",
    type: "ai",
    tiers: [
      {
        tier: "AI-L1",
        label: "Triage Analyst",
        color: "border-green-500/50 bg-green-500/10",
        badge: "bg-green-500/20 text-green-400",
        tasks: ["Initial alert classification", "False positive scoring", "Priority assignment", "Kill chain mapping", "Auto-case creation"],
        speed: "< 5 seconds",
      },
      {
        tier: "AI-L2",
        label: "Investigation Analyst",
        color: "border-amber-500/50 bg-amber-500/10",
        badge: "bg-amber-500/20 text-amber-400",
        tasks: ["Deep entity analysis", "Structured investigation report", "SOAR recommendations", "Evidence summary", "Escalation decision"],
        speed: "< 30 seconds",
      },
      {
        tier: "AI-L3",
        label: "Advisory Analyst",
        color: "border-red-500/50 bg-red-500/10",
        badge: "bg-red-500/20 text-red-400",
        tasks: ["Threat hunting hypotheses", "MITRE ATT&CK mapping", "Strategic advisory", "Pattern analysis", "Proactive recommendations"],
        speed: "< 60 seconds",
      },
    ],
  },
  {
    id: "saas",
    title: "SaaS Platform Model",
    subtitle: "Multi-tenant architecture for corporate clients",
    type: "saas",
    tiers: [
      { name: "Starter", price: "£1,200/mo", seats: "Up to 5 analysts", features: ["Case Management", "RAZOR Feed", "3 Report Types", "Training Portal", "Email Support"], highlight: false },
      { name: "Professional", price: "£3,200/mo", seats: "Up to 15 analysts", features: ["Everything in Starter", "AI Analyst Suite", "All 8 Report Types", "Compliance Hub", "RAG Recommender", "Priority Support"], highlight: true },
      { name: "Enterprise", price: "Custom", seats: "Unlimited analysts", features: ["Everything in Professional", "Custom Integrations", "Dedicated Tenant", "SLA Guarantee", "On-site Training", "Dedicated CSM"], highlight: false },
    ],
  },
  {
    id: "portals",
    title: "Four-Portal Architecture",
    subtitle: "Purpose-built experience for every user type",
    type: "portals",
    portals: [
      { icon: Users, label: "Requester Portal", color: "text-primary", bg: "bg-blue-500/10 border-blue-500/30", desc: "Clients and internal requesters submit, track, and receive reports. No sidebar, mobile-friendly, token-based status tracking." },
      { icon: Shield, label: "Analyst Portal", color: "text-purple-400", bg: "bg-purple-500/10 border-purple-500/30", desc: "Full Team Operations Portal workspace — cases, RAZOR, SOPs, training, and AI tools. The core operational environment." },
      { icon: BarChart2, label: "Manager Portal", color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/30", desc: "Team metrics, workload distribution, approval queues, hours tracking, and capacity planning." },
      { icon: Cpu, label: "Admin Console", color: "text-green-400", bg: "bg-green-500/10 border-green-500/30", desc: "System health, tenant management, AI oversight, user role management, and platform configuration." },
    ],
  },
  {
    id: "impact",
    title: "Platform Impact",
    subtitle: "Measurable outcomes for intelligence operations teams",
    type: "impact",
    metrics: [
      { value: "83%", label: "Reduction in triage time", sub: "AI-L1 handles initial classification in < 5 seconds" },
      { value: "8×", label: "Faster report generation", sub: "From days to minutes with one-click report factory" },
      { value: "100%", label: "Audit trail coverage", sub: "Every decision, override, and change is logged" },
      { value: "24/7", label: "Continuous monitoring", sub: "RAZOR monitors 90+ feeds around the clock" },
    ],
  },
];

// ─── Mindmap Data ────────────────────────────────────────────────────────────

const MINDMAP_NODES = [
  { id: "triveracore", label: "Team Operations Portal", x: 50, y: 50, type: "root", color: "#6366f1" },
  // Portals
  { id: "requester", label: "Requester Portal", x: 15, y: 15, type: "portal", color: "#3b82f6" },
  { id: "analyst", label: "Analyst Portal", x: 85, y: 15, type: "portal", color: "#8b5cf6" },
  { id: "manager", label: "Manager Portal", x: 15, y: 85, type: "portal", color: "#f59e0b" },
  { id: "admin", label: "Admin Console", x: 85, y: 85, type: "portal", color: "#10b981" },
  // Core modules
  { id: "cases", label: "Case Mgmt", x: 30, y: 35, type: "module", color: "#6366f1" },
  { id: "razor", label: "RAZOR Intel", x: 70, y: 35, type: "module", color: "#8b5cf6" },
  { id: "reports", label: "Report Factory", x: 30, y: 65, type: "module", color: "#10b981" },
  { id: "compliance", label: "Compliance Hub", x: 70, y: 65, type: "module", color: "#ef4444" },
  // AI
  { id: "ai_l1", label: "AI-L1 Triage", x: 50, y: 25, type: "ai", color: "#22c55e" },
  { id: "ai_l2", label: "AI-L2 Investigate", x: 50, y: 50, type: "ai", color: "#f59e0b" },
  { id: "ai_l3", label: "AI-L3 Advisory", x: 50, y: 75, type: "ai", color: "#ef4444" },
  // Supporting
  { id: "training", label: "Training Portal", x: 20, y: 50, type: "support", color: "#06b6d4" },
  { id: "sop", label: "SOP / WI Library", x: 80, y: 50, type: "support", color: "#06b6d4" },
  { id: "rag", label: "RAG Recommender", x: 50, y: 40, type: "support", color: "#a855f7" },
];

const MINDMAP_EDGES = [
  ["triveracore", "requester"], ["triveracore", "analyst"], ["triveracore", "manager"], ["triveracore", "admin"],
  ["triveracore", "cases"], ["triveracore", "razor"], ["triveracore", "reports"], ["triveracore", "compliance"],
  ["triveracore", "ai_l1"], ["ai_l1", "ai_l2"], ["ai_l2", "ai_l3"],
  ["triveracore", "training"], ["triveracore", "sop"], ["triveracore", "rag"],
  ["cases", "rag"], ["razor", "cases"], ["cases", "reports"],
];

// ─── Components ──────────────────────────────────────────────────────────────

function CoverSlide() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-12">
      <div className="w-20 h-20 rounded-2xl bg-primary/20 border border-primary/40 flex items-center justify-center mb-8">
        <Shield className="w-10 h-10 text-primary" />
      </div>
      <h1 className="text-5xl font-bold text-foreground mb-4">Team Operations Portal</h1>
      <p className="text-2xl text-primary font-semibold mb-4">Intelligence Platform</p>
      <p className="text-lg text-muted-foreground max-w-xl">Unified Operations, Intelligence & Compliance for Corporate Security Teams</p>
      <div className="flex gap-3 mt-8">
        <Badge className="bg-blue-500/20 text-primary border-blue-500/30 px-4 py-1.5">Multi-Tenant SaaS</Badge>
        <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30 px-4 py-1.5">AI-Augmented</Badge>
        <Badge className="bg-green-500/20 text-green-400 border-green-500/30 px-4 py-1.5">Enterprise Ready</Badge>
      </div>
    </div>
  );
}

function ProblemSlide({ slide }: { slide: typeof SLIDES[1] }) {
  return (
    <div className="flex flex-col h-full px-10 py-8">
      <div className="mb-6">
        <h2 className="text-3xl font-bold text-foreground">{slide.title}</h2>
        <p className="text-muted-foreground mt-1">{slide.subtitle}</p>
      </div>
      <div className="grid grid-cols-1 gap-3 flex-1">
        {(slide as any).points.map((p: any, i: number) => (
          <div key={i} className="flex items-start gap-4 p-4 rounded-xl bg-red-500/5 border border-red-500/20">
            <span className="text-2xl">{p.icon}</span>
            <p className="text-foreground">{p.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function SolutionSlide({ slide }: { slide: typeof SLIDES[2] }) {
  return (
    <div className="flex flex-col h-full px-10 py-8">
      <div className="mb-6">
        <h2 className="text-3xl font-bold text-foreground">{slide.title}</h2>
        <p className="text-muted-foreground mt-1">{slide.subtitle}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
        {(slide as any).pillars.map((p: any, i: number) => {
          const Icon = p.icon;
          return (
            <div key={i} className="flex items-start gap-3 p-4 rounded-xl bg-card border border-border">
              <Icon className={`w-6 h-6 mt-0.5 ${p.color}`} />
              <div>
                <p className={`font-semibold ${p.color}`}>{p.label}</p>
                <p className="text-sm text-muted-foreground mt-0.5">{p.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WorkflowSlide({ slide }: { slide: typeof SLIDES[3] }) {
  return (
    <div className="flex flex-col h-full px-10 py-8">
      <div className="mb-6">
        <h2 className="text-3xl font-bold text-foreground">{slide.title}</h2>
        <p className="text-muted-foreground mt-1">{slide.subtitle}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
        {(slide as any).steps.map((s: any, i: number) => (
          <div key={i} className={`p-4 rounded-xl border ${s.color} relative`}>
            <div className="flex items-center gap-2 mb-2">
              <span className={`text-xs font-bold ${s.color.split(" ")[2]}`}>{s.num}</span>
              {i < (slide as any).steps.length - 1 && (
                <ArrowRight className="w-3 h-3 text-muted-foreground absolute -right-2 top-1/2 -translate-y-1/2 z-10" />
              )}
            </div>
            <p className="font-semibold text-foreground text-sm mb-1">{s.label}</p>
            <p className="text-xs text-muted-foreground">{s.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function AISlide({ slide }: { slide: typeof SLIDES[4] }) {
  return (
    <div className="flex flex-col h-full px-10 py-8">
      <div className="mb-6">
        <h2 className="text-3xl font-bold text-foreground">{slide.title}</h2>
        <p className="text-muted-foreground mt-1">{slide.subtitle}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
        {(slide as any).tiers.map((t: any, i: number) => (
          <div key={i} className={`p-5 rounded-xl border ${t.color} flex flex-col`}>
            <div className="flex items-center gap-2 mb-3">
              <Badge className={`${t.badge} border-0`}>{t.tier}</Badge>
              <span className="text-sm font-semibold text-foreground">{t.label}</span>
            </div>
            <ul className="space-y-1.5 flex-1">
              {t.tasks.map((task: string, j: number) => (
                <li key={j} className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-400 shrink-0" />
                  {task}
                </li>
              ))}
            </ul>
            <div className="mt-4 pt-3 border-t border-border/50">
              <p className="text-xs text-muted-foreground">Response time</p>
              <p className="text-sm font-semibold text-foreground">{t.speed}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SaaSSlide({ slide }: { slide: typeof SLIDES[5] }) {
  return (
    <div className="flex flex-col h-full px-10 py-8">
      <div className="mb-6">
        <h2 className="text-3xl font-bold text-foreground">{slide.title}</h2>
        <p className="text-muted-foreground mt-1">{slide.subtitle}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
        {(slide as any).tiers.map((t: any, i: number) => (
          <div key={i} className={`p-5 rounded-xl border flex flex-col ${t.highlight ? "border-primary bg-primary/10" : "border-border bg-card"}`}>
            {t.highlight && <Badge className="bg-primary/20 text-primary border-primary/30 w-fit mb-3">Most Popular</Badge>}
            <p className="font-bold text-foreground text-lg">{t.name}</p>
            <p className="text-2xl font-bold text-primary mt-1">{t.price}</p>
            <p className="text-sm text-muted-foreground mb-4">{t.seats}</p>
            <ul className="space-y-1.5 flex-1">
              {t.features.map((f: string, j: number) => (
                <li key={j} className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-400 shrink-0" />
                  {f}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function PortalsSlide({ slide }: { slide: typeof SLIDES[6] }) {
  return (
    <div className="flex flex-col h-full px-10 py-8">
      <div className="mb-6">
        <h2 className="text-3xl font-bold text-foreground">{slide.title}</h2>
        <p className="text-muted-foreground mt-1">{slide.subtitle}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
        {(slide as any).portals.map((p: any, i: number) => {
          const Icon = p.icon;
          return (
            <div key={i} className={`p-5 rounded-xl border ${p.bg} flex flex-col gap-3`}>
              <div className="flex items-center gap-3">
                <Icon className={`w-6 h-6 ${p.color}`} />
                <p className={`font-semibold ${p.color}`}>{p.label}</p>
              </div>
              <p className="text-sm text-muted-foreground">{p.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ImpactSlide({ slide }: { slide: typeof SLIDES[7] }) {
  return (
    <div className="flex flex-col h-full px-10 py-8">
      <div className="mb-6">
        <h2 className="text-3xl font-bold text-foreground">{slide.title}</h2>
        <p className="text-muted-foreground mt-1">{slide.subtitle}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 flex-1">
        {(slide as any).metrics.map((m: any, i: number) => (
          <div key={i} className="flex flex-col items-center justify-center p-8 rounded-2xl bg-card border border-border text-center">
            <p className="text-6xl font-black text-primary mb-2">{m.value}</p>
            <p className="text-lg font-semibold text-foreground mb-2">{m.label}</p>
            <p className="text-sm text-muted-foreground">{m.sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function MindmapView() {
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  return (
    <div className="relative w-full h-full bg-card/30 rounded-xl border border-border overflow-hidden">
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
        {/* Edges */}
        {MINDMAP_EDGES.map(([from, to], i) => {
          const fromNode = MINDMAP_NODES.find(n => n.id === from)!;
          const toNode = MINDMAP_NODES.find(n => n.id === to)!;
          return (
            <line
              key={i}
              x1={fromNode.x} y1={fromNode.y}
              x2={toNode.x} y2={toNode.y}
              stroke="rgba(99,102,241,0.2)"
              strokeWidth="0.3"
            />
          );
        })}
        {/* Nodes */}
        {MINDMAP_NODES.map(node => (
          <g key={node.id} onMouseEnter={() => setHoveredNode(node.id)} onMouseLeave={() => setHoveredNode(null)}>
            <circle
              cx={node.x} cy={node.y}
              r={node.type === "root" ? 5 : node.type === "portal" ? 3.5 : 2.5}
              fill={node.color}
              opacity={hoveredNode === null || hoveredNode === node.id ? 0.9 : 0.3}
              style={{ transition: "opacity 0.2s" }}
            />
            <text
              x={node.x} y={node.y + (node.type === "root" ? 7 : 5)}
              textAnchor="middle"
              fontSize={node.type === "root" ? 2.5 : 1.8}
              fill="white"
              opacity={hoveredNode === null || hoveredNode === node.id ? 1 : 0.3}
              style={{ transition: "opacity 0.2s" }}
            >
              {node.label}
            </text>
          </g>
        ))}
      </svg>
      <div className="absolute bottom-4 left-4 flex flex-wrap gap-2">
        {[
          { type: "root", label: "Platform Core", color: "#6366f1" },
          { type: "portal", label: "Portals", color: "#3b82f6" },
          { type: "module", label: "Modules", color: "#8b5cf6" },
          { type: "ai", label: "AI Analysts", color: "#22c55e" },
          { type: "support", label: "Supporting", color: "#06b6d4" },
        ].map(l => (
          <div key={l.type} className="flex items-center gap-1.5 bg-background/80 px-2 py-1 rounded-md border border-border/50">
            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: l.color }} />
            <span className="text-xs text-muted-foreground">{l.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function SystemPresentation() {
  const [mode, setMode] = useState<"presentation" | "mindmap">("presentation");
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const slide = SLIDES[currentSlide];

  function renderSlide(s: typeof SLIDES[0]) {
    switch (s.type) {
      case "cover": return <CoverSlide />;
      case "problem": return <ProblemSlide slide={s as any} />;
      case "solution": return <SolutionSlide slide={s as any} />;
      case "workflow": return <WorkflowSlide slide={s as any} />;
      case "ai": return <AISlide slide={s as any} />;
      case "saas": return <SaaSSlide slide={s as any} />;
      case "portals": return <PortalsSlide slide={s as any} />;
      case "impact": return <ImpactSlide slide={s as any} />;
      default: return null;
    }
  }

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <div>
          <h1 className="text-xl font-bold text-foreground">Team Operations Portal System Overview</h1>
          <p className="text-sm text-muted-foreground">Platform presentation and workflow mindmap</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={mode === "presentation" ? "default" : "outline"}
            size="sm"
            onClick={() => setMode("presentation")}
          >
            <Play className="w-4 h-4 mr-1.5" />
            Presentation
          </Button>
          <Button
            variant={mode === "mindmap" ? "default" : "outline"}
            size="sm"
            onClick={() => setMode("mindmap")}
          >
            <Network className="w-4 h-4 mr-1.5" />
            Mindmap
          </Button>
        </div>
      </div>

      {mode === "mindmap" ? (
        <div className="flex-1 p-6">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-foreground">Team Operations Portal Platform Architecture</h2>
            <p className="text-sm text-muted-foreground">Hover over nodes to highlight connections. Shows all platform components and their relationships.</p>
          </div>
          <div style={{ height: "calc(100vh - 260px)" }}>
            <MindmapView />
          </div>
        </div>
      ) : (
        <div className="flex flex-1 overflow-hidden">
          {/* Slide Thumbnails */}
          <div className="w-48 border-r border-border bg-card/30 overflow-y-auto p-3 space-y-2 shrink-0">
            {SLIDES.map((s, i) => (
              <button
                key={s.id}
                onClick={() => setCurrentSlide(i)}
                className={`w-full text-left p-3 rounded-lg border transition-all ${
                  i === currentSlide
                    ? "border-primary bg-primary/10"
                    : "border-border bg-card/50 hover:bg-card"
                }`}
              >
                <p className="text-xs text-muted-foreground mb-0.5">{i + 1} / {SLIDES.length}</p>
                <p className="text-xs font-semibold text-foreground truncate">{s.title}</p>
              </button>
            ))}
          </div>

          {/* Main Slide Area */}
          <div className="flex-1 flex flex-col">
            {/* Slide */}
            <div className="flex-1 p-6">
              <Card className="h-full bg-card border-border overflow-hidden" style={{ minHeight: "480px" }}>
                {renderSlide(slide)}
              </Card>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-between px-6 py-3 border-t border-border">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentSlide(Math.max(0, currentSlide - 1))}
                  disabled={currentSlide === 0}
                >
                  ← Previous
                </Button>
                <span className="text-sm text-muted-foreground px-2">
                  {currentSlide + 1} / {SLIDES.length}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentSlide(Math.min(SLIDES.length - 1, currentSlide + 1))}
                  disabled={currentSlide === SLIDES.length - 1}
                >
                  Next →
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCurrentSlide(0)}
                >
                  <RotateCcw className="w-4 h-4 mr-1.5" />
                  Restart
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
