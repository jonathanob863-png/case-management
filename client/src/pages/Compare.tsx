/**
 * Compare.tsx — Public competitor comparison page.
 * TriveraCore vs Dataminr, Kaseware, ServiceNow GRC, Recorded Future,
 * World-Check / Refinitiv, and DigitalStakeout.
 */
import React from "react";
import { useState } from "react";
import {
  CheckCircle2, XCircle, MinusCircle, ChevronRight, ArrowRight,
  Shield, Zap, Globe, BarChart2, Users, Lock, Layers,
  Building2, FileText, TrendingDown, Radar, DollarSign,
  Scale, Eye, Briefcase, Target, Brain, Search
} from "lucide-react";
import { Button } from "@/components/ui/button";

/* ─── Competitor data ─────────────────────────────────────────────────────── */
type Status = "yes" | "no" | "partial";

interface Competitor {
  name: string;
  category: string;
  costRange: string;
  color: string;
  icon: typeof Shield;
  strengths: string[];
  limitations: string[];
}

const COMPETITORS: Competitor[] = [
  {
    name: "Dataminr",
    category: "OSINT & Real-Time Alerts",
    costRange: "£72K–£500K/yr",
    color: "oklch(0.650 0.200 25)",
    icon: Radar,
    strengths: [
      "Industry-leading real-time alert speed",
      "Broad social media coverage",
      "AI-powered signal detection",
    ],
    limitations: [
      "No case management — alerts only",
      "No compliance or GRC capability",
      "No investigation workflows",
      "No report generation",
      "Requires separate tools for action on alerts",
    ],
  },
  {
    name: "Kaseware",
    category: "Case Management",
    costRange: "£14K–£39K/yr",
    color: "oklch(0.650 0.200 250)",
    icon: Briefcase,
    strengths: [
      "Purpose-built case management",
      "Evidence tracking",
      "Basic workflow automation",
    ],
    limitations: [
      "No OSINT or intelligence feeds",
      "No compliance framework support",
      "No financial crime capability",
      "No AI-assisted report writing",
      "Limited analytics and dashboards",
    ],
  },
  {
    name: "ServiceNow GRC / Archer",
    category: "Governance, Risk & Compliance",
    costRange: "£40K–£240K/yr",
    color: "oklch(0.650 0.200 145)",
    icon: Scale,
    strengths: [
      "Mature GRC framework",
      "Policy management",
      "Audit trail and workflow engine",
    ],
    limitations: [
      "No intelligence or OSINT capability",
      "No case management for investigations",
      "No financial crime or screening tools",
      "Complex implementation (6–12 months typical)",
      "Per-user licensing drives costs up with scale",
    ],
  },
  {
    name: "Recorded Future",
    category: "Threat Intelligence",
    costRange: "£60K–£240K/yr",
    color: "oklch(0.650 0.200 60)",
    icon: Eye,
    strengths: [
      "Extensive threat intelligence database",
      "Dark web monitoring",
      "API-first architecture",
    ],
    limitations: [
      "No case management or workflow",
      "No compliance or GRC features",
      "No investigation report generation",
      "Analyst-heavy — requires skilled operators",
      "Intelligence-only, no operational capability",
    ],
  },
  {
    name: "World-Check / Refinitiv",
    category: "KYC / Sanctions Screening",
    costRange: "£24K–£80K/yr",
    color: "oklch(0.650 0.200 200)",
    icon: Search,
    strengths: [
      "Comprehensive PEP & sanctions database",
      "Regulatory-grade screening",
      "Global coverage",
    ],
    limitations: [
      "Screening only — no investigation workflow",
      "No OSINT or intelligence feeds",
      "No case management",
      "No compliance framework management",
      "Per-search pricing can escalate quickly",
    ],
  },
  {
    name: "DigitalStakeout",
    category: "Digital Risk Monitoring",
    costRange: "£18K–£60K/yr",
    color: "oklch(0.650 0.200 320)",
    icon: Target,
    strengths: [
      "Digital footprint monitoring",
      "Brand protection",
      "Social media intelligence",
    ],
    limitations: [
      "No case management or compliance",
      "No financial crime capability",
      "No GRC or audit framework",
      "Limited to digital monitoring scope",
      "No investigation report generation",
    ],
  },
];

/* ─── Feature comparison matrix ───────────────────────────────────────────── */
interface FeatureRow {
  category: string;
  feature: string;
  triveracore: Status;
  dataminr: Status;
  kaseware: Status;
  servicenow: Status;
  recordedFuture: Status;
  worldCheck: Status;
  digitalStakeout: Status;
}

const FEATURES: FeatureRow[] = [
  { category: "Intelligence", feature: "Real-time OSINT monitoring", triveracore: "yes", dataminr: "yes", kaseware: "no", servicenow: "no", recordedFuture: "yes", worldCheck: "no", digitalStakeout: "yes" },
  { category: "Intelligence", feature: "AI-powered alert classification", triveracore: "yes", dataminr: "yes", kaseware: "no", servicenow: "no", recordedFuture: "partial", worldCheck: "no", digitalStakeout: "partial" },
  { category: "Intelligence", feature: "RSS & custom feed ingestion", triveracore: "yes", dataminr: "partial", kaseware: "no", servicenow: "no", recordedFuture: "yes", worldCheck: "no", digitalStakeout: "yes" },
  { category: "Intelligence", feature: "Geo-intelligence mapping", triveracore: "yes", dataminr: "partial", kaseware: "no", servicenow: "no", recordedFuture: "partial", worldCheck: "no", digitalStakeout: "no" },
  { category: "Intelligence", feature: "Detection engine rules", triveracore: "yes", dataminr: "partial", kaseware: "no", servicenow: "no", recordedFuture: "partial", worldCheck: "no", digitalStakeout: "no" },
  { category: "Intelligence", feature: "Watchlist auto-matching", triveracore: "yes", dataminr: "yes", kaseware: "no", servicenow: "no", recordedFuture: "yes", worldCheck: "yes", digitalStakeout: "partial" },
  { category: "Case Management", feature: "End-to-end case lifecycle", triveracore: "yes", dataminr: "no", kaseware: "yes", servicenow: "partial", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Case Management", feature: "AI report writing assistant", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "no", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Case Management", feature: "Multiple report templates", triveracore: "yes", dataminr: "no", kaseware: "partial", servicenow: "no", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Case Management", feature: "Time tracking & billing", triveracore: "yes", dataminr: "no", kaseware: "partial", servicenow: "no", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Compliance", feature: "ISO 27001 controls", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "yes", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Compliance", feature: "DORA compliance framework", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "partial", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Compliance", feature: "NIST / SOX / SOC 2 / ITIL", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "yes", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Compliance", feature: "GDPR compliance suite", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "partial", recordedFuture: "no", worldCheck: "partial", digitalStakeout: "no" },
  { category: "Compliance", feature: "AI Red Teaming & governance", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "no", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Compliance", feature: "MCA/RCSA attestation", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "partial", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Financial Crime", feature: "PEP & sanctions screening", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "no", recordedFuture: "partial", worldCheck: "yes", digitalStakeout: "no" },
  { category: "Financial Crime", feature: "KYC/AML profile management", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "no", recordedFuture: "no", worldCheck: "yes", digitalStakeout: "no" },
  { category: "Financial Crime", feature: "Cryptocurrency tracing", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "no", recordedFuture: "partial", worldCheck: "no", digitalStakeout: "no" },
  { category: "Financial Crime", feature: "MLRO reporting tools", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "no", recordedFuture: "no", worldCheck: "partial", digitalStakeout: "no" },
  { category: "Investigations", feature: "HR investigations workspace", triveracore: "yes", dataminr: "no", kaseware: "partial", servicenow: "no", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Investigations", feature: "Supply chain investigations", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "no", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Investigations", feature: "Background checks", triveracore: "yes", dataminr: "no", kaseware: "partial", servicenow: "no", recordedFuture: "no", worldCheck: "partial", digitalStakeout: "no" },
  { category: "Investigations", feature: "Entity relationship graph", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "no", recordedFuture: "partial", worldCheck: "no", digitalStakeout: "no" },
  { category: "Investigations", feature: "AI-guided investigation playbooks", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "no", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Investigations", feature: "OSINT auto-enrichment per step", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "no", recordedFuture: "partial", worldCheck: "no", digitalStakeout: "no" },
  { category: "Investigations", feature: "Executive protection monitoring", triveracore: "yes", dataminr: "partial", kaseware: "no", servicenow: "no", recordedFuture: "no", worldCheck: "no", digitalStakeout: "partial" },
  { category: "Operations", feature: "Team workload management", triveracore: "yes", dataminr: "no", kaseware: "partial", servicenow: "partial", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Operations", feature: "Hours & capacity tracking", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "no", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Operations", feature: "PTO calendar with regional holidays", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "partial", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Platform", feature: "Unlimited analyst seats", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "no", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Platform", feature: "AI analyst suite (L1/L2/L3)", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "no", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Platform", feature: "Multi-tenant / white-label", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "partial", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Platform", feature: "Stakeholder portal", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "partial", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Platform", feature: "SOP library & training portal", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "partial", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
  { category: "Platform", feature: "Cadence scheduling & automation", triveracore: "yes", dataminr: "no", kaseware: "no", servicenow: "partial", recordedFuture: "no", worldCheck: "no", digitalStakeout: "no" },
];

const COMPETITOR_SHORT = ["TriveraCore", "Dataminr", "Kaseware", "ServiceNow", "Recorded Future", "World-Check", "DigitalStakeout"];
const COMPETITOR_KEYS: (keyof FeatureRow)[] = ["triveracore", "dataminr", "kaseware", "servicenow", "recordedFuture", "worldCheck", "digitalStakeout"];

function StatusIcon({ status }: { status: Status }) {
  if (status === "yes") return <CheckCircle2 size={14} style={{ color: "oklch(0.680 0.180 145)" }} />;
  if (status === "partial") return <MinusCircle size={14} style={{ color: "oklch(0.750 0.150 80)" }} />;
  return <XCircle size={14} style={{ color: "oklch(0.550 0.100 25)" }} />;
}

/* ─── Component ───────────────────────────────────────────────────────────── */
export default function Compare() {
  const [activeCompetitor, setActiveCompetitor] = useState(0);
  const [showMatrix, setShowMatrix] = useState(false);

  const categories = [...new Set(FEATURES.map(f => f.category))];

  return (
    <div style={{ minHeight: "100vh", background: "var(--background)", color: "var(--foreground)", fontFamily: "'Inter', -apple-system, sans-serif" }}>

      {/* ── Nav ─────────────────────────────────────────────────────────────── */}
      <nav style={{ borderBottom: "1px solid oklch(1 0 0 / 7%)", padding: "16px 40px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <a href="/" style={{ textDecoration: "none" }}>
          <div style={{ fontSize: 18, fontWeight: 900, letterSpacing: "-0.04em", color: "var(--foreground)" }}>
            Trivera<span style={{ color: "var(--primary)" }}>Core</span>
          </div>
        </a>
        <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
          <a href="/" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Platform</a>
          <a href="/pricing" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Pricing</a>
          <a href="/compare" style={{ fontSize: 13, color: "var(--foreground)", textDecoration: "none", fontWeight: 600 }}>Compare</a>
          <a href="/white-paper" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>White Paper</a>
          <a href="/hub" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Sign In</a>
        </div>
      </nav>

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "56px 32px 96px" }}>

        {/* ── Hero ─────────────────────────────────────────────────────────── */}
        <div style={{ textAlign: "center", marginBottom: 56 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 20, background: "oklch(0.680 0.180 145 / 12%)", border: "1px solid oklch(0.680 0.180 145 / 25%)", fontSize: 11, fontWeight: 700, color: "oklch(0.760 0.150 145)", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 20 }}>
            <TrendingDown size={10} /> One Platform Replaces Six
          </div>
          <h1 style={{ fontSize: 42, fontWeight: 900, letterSpacing: "-0.03em", margin: "0 0 14px", lineHeight: 1.1 }}>
            TriveraCore vs<br />
            <span style={{ color: "var(--primary)" }}>The Enterprise Tool Stack</span>
          </h1>
          <p style={{ fontSize: 16, color: "oklch(0.580 0.012 250)", maxWidth: 640, margin: "0 auto", lineHeight: 1.6 }}>
            See how TriveraCore compares to buying Dataminr, Kaseware, ServiceNow GRC, Recorded Future, World-Check, and DigitalStakeout separately — at 20–30% less.
          </p>
        </div>

        {/* ── Cost comparison banner ──────────────────────────────────────── */}
        <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 14, padding: "28px 32px", marginBottom: 40, display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: 32, alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "oklch(0.550 0.100 25)", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 8 }}>Buying Separately</div>
            <div style={{ fontSize: 28, fontWeight: 900, letterSpacing: "-0.03em", color: "oklch(0.550 0.100 25)" }}>£228K – £1.16M<span style={{ fontSize: 14, fontWeight: 500, color: "oklch(0.500 0.012 250)" }}>/year</span></div>
            <div style={{ fontSize: 12, color: "oklch(0.500 0.012 250)", marginTop: 4 }}>6 separate vendors · 6 contracts · 6 integrations</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
            <ArrowRight size={24} style={{ color: "oklch(0.680 0.180 145)" }} />
            <span style={{ fontSize: 11, fontWeight: 800, color: "oklch(0.680 0.180 145)", letterSpacing: "0.06em" }}>SAVE 20–30%</span>
          </div>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: "oklch(0.680 0.180 145)", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 8 }}>TriveraCore</div>
            <div style={{ fontSize: 28, fontWeight: 900, letterSpacing: "-0.03em", color: "oklch(0.680 0.180 145)" }}>£102K – £540K<span style={{ fontSize: 14, fontWeight: 500, color: "oklch(0.500 0.012 250)" }}>/year</span></div>
            <div style={{ fontSize: 12, color: "oklch(0.500 0.012 250)", marginTop: 4 }}>1 platform · 1 contract · unlimited seats</div>
          </div>
        </div>

        {/* ── Individual competitor cards ──────────────────────────────────── */}
        <h2 style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em", marginBottom: 20 }}>Head-to-Head Comparisons</h2>

        {/* Competitor tabs */}
        <div style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}>
          {COMPETITORS.map((c, i) => (
            <button
              key={c.name}
              onClick={() => setActiveCompetitor(i)}
              style={{
                fontSize: 13, fontWeight: activeCompetitor === i ? 700 : 400,
                padding: "7px 16px", borderRadius: 8,
                border: `1px solid ${activeCompetitor === i ? c.color : "var(--border)"}`,
                background: activeCompetitor === i ? `color-mix(in oklch, ${c.color} 12%, transparent)` : "transparent",
                color: activeCompetitor === i ? c.color : "oklch(0.580 0.012 250)",
                cursor: "pointer", fontFamily: "inherit",
              }}
            >
              {c.name}
            </button>
          ))}
        </div>

        {/* Active competitor detail */}
        {(() => {
          const c = COMPETITORS[activeCompetitor];
          return (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, marginBottom: 48 }}>
              {/* Competitor */}
              <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 14, padding: 28 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: `color-mix(in oklch, ${c.color} 12%, transparent)`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <c.icon size={18} style={{ color: c.color }} />
                  </div>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 800 }}>{c.name}</div>
                    <div style={{ fontSize: 11, color: "oklch(0.500 0.012 250)" }}>{c.category}</div>
                  </div>
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "oklch(0.550 0.100 25)", marginBottom: 12 }}>
                  {c.costRange}
                </div>

                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "oklch(0.680 0.180 145)", letterSpacing: "0.04em", textTransform: "uppercase", marginBottom: 8 }}>Strengths</div>
                  {c.strengths.map((s, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                      <CheckCircle2 size={12} style={{ color: "oklch(0.680 0.180 145)", flexShrink: 0 }} />
                      <span style={{ fontSize: 12, color: "oklch(0.580 0.012 250)" }}>{s}</span>
                    </div>
                  ))}
                </div>

                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "oklch(0.550 0.100 25)", letterSpacing: "0.04em", textTransform: "uppercase", marginBottom: 8 }}>Limitations</div>
                  {c.limitations.map((l, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                      <XCircle size={12} style={{ color: "oklch(0.550 0.100 25)", flexShrink: 0 }} />
                      <span style={{ fontSize: 12, color: "oklch(0.580 0.012 250)" }}>{l}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* TriveraCore */}
              <div style={{ background: "var(--card)", border: "1px solid oklch(0.680 0.180 145 / 25%)", borderRadius: 14, padding: 28 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: "oklch(0.680 0.180 145 / 12%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Layers size={18} style={{ color: "oklch(0.680 0.180 145)" }} />
                  </div>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 800 }}>TriveraCore</div>
                    <div style={{ fontSize: 11, color: "oklch(0.500 0.012 250)" }}>Unified Intelligence Operations Platform</div>
                  </div>
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "oklch(0.680 0.180 145)", marginBottom: 12 }}>
                  From £8,500/mo (flat site licence)
                </div>

                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "oklch(0.680 0.180 145)", letterSpacing: "0.04em", textTransform: "uppercase", marginBottom: 8 }}>Everything {c.name} Does, Plus</div>
                  {[
                    "All 10 operational workspaces in one platform",
                    "End-to-end case management with AI writing",
                    "198 compliance controls across 6 frameworks",
                    "Financial crime & sanctions screening",
                    "Team operations (workload, hours, PTO, scheduling)",
                    "AI analyst suite (L1, L2, L3 autonomous agents)",
                    "Unlimited analyst seats — no per-user charges",
                    "Stakeholder portal for client delivery",
                    "Multi-tenant white-label deployment",
                  ].map((f, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                      <CheckCircle2 size={12} style={{ color: "oklch(0.680 0.180 145)", flexShrink: 0 }} />
                      <span style={{ fontSize: 12, color: "oklch(0.580 0.012 250)" }}>{f}</span>
                    </div>
                  ))}
                </div>

                <div style={{ background: "oklch(0.680 0.180 145 / 8%)", borderRadius: 8, padding: "10px 14px", display: "flex", alignItems: "center", gap: 8 }}>
                  <TrendingDown size={14} style={{ color: "oklch(0.680 0.180 145)" }} />
                  <span style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.680 0.180 145)" }}>
                    20–30% less than {c.name} alone — and you get the entire platform
                  </span>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ── Full feature matrix toggle ──────────────────────────────────── */}
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <button
            onClick={() => setShowMatrix(!showMatrix)}
            style={{
              fontSize: 14, fontWeight: 700, padding: "10px 24px", borderRadius: 8,
              border: "1px solid var(--border)", background: "var(--card)",
              color: "var(--foreground)", cursor: "pointer", fontFamily: "inherit",
              display: "inline-flex", alignItems: "center", gap: 6,
            }}
          >
            {showMatrix ? "Hide" : "Show"} Full Feature Matrix
            <ChevronRight size={14} style={{ transform: showMatrix ? "rotate(90deg)" : "none" }} />
          </button>
        </div>

        {showMatrix && (
          <div style={{ overflowX: "auto", marginBottom: 48 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left", padding: "10px 12px", borderBottom: "2px solid var(--border)", fontWeight: 800, fontSize: 11, color: "oklch(0.500 0.012 250)", letterSpacing: "0.04em", textTransform: "uppercase", minWidth: 200 }}>Feature</th>
                  {COMPETITOR_SHORT.map((name, i) => (
                    <th key={name} style={{ textAlign: "center", padding: "10px 8px", borderBottom: "2px solid var(--border)", fontWeight: 700, fontSize: 10, color: i === 0 ? "oklch(0.680 0.180 145)" : "oklch(0.580 0.012 250)", letterSpacing: "0.04em", textTransform: "uppercase", minWidth: 90 }}>
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {categories.map(cat => (
                  <React.Fragment key={`cat-${cat}`}>
                    <tr>
                      <td colSpan={8} style={{ padding: "12px 12px 6px", fontWeight: 800, fontSize: 11, color: "var(--primary)", letterSpacing: "0.04em", textTransform: "uppercase", borderBottom: "1px solid var(--border)" }}>{cat}</td>
                    </tr>
                    {FEATURES.filter(f => f.category === cat).map((f, i) => (
                      <tr key={`${cat}-${i}`} style={{ background: i % 2 === 0 ? "oklch(0.5 0 0 / 2%)" : "transparent" }}>
                        <td style={{ padding: "8px 12px", color: "oklch(0.580 0.012 250)", borderBottom: "1px solid oklch(0.5 0 0 / 5%)" }}>{f.feature}</td>
                        {COMPETITOR_KEYS.map(key => (
                          <td key={key} style={{ textAlign: "center", padding: "8px", borderBottom: "1px solid oklch(0.5 0 0 / 5%)" }}>
                            <StatusIcon status={f[key] as Status} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
            <div style={{ display: "flex", gap: 16, justifyContent: "center", marginTop: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <CheckCircle2 size={12} style={{ color: "oklch(0.680 0.180 145)" }} />
                <span style={{ fontSize: 11, color: "oklch(0.500 0.012 250)" }}>Full capability</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <MinusCircle size={12} style={{ color: "oklch(0.750 0.150 80)" }} />
                <span style={{ fontSize: 11, color: "oklch(0.500 0.012 250)" }}>Partial / add-on</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <XCircle size={12} style={{ color: "oklch(0.550 0.100 25)" }} />
                <span style={{ fontSize: 11, color: "oklch(0.500 0.012 250)" }}>Not available</span>
              </div>
            </div>
          </div>
        )}

        {/* ── CTA ─────────────────────────────────────────────────────────── */}
        <div style={{ textAlign: "center", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 14, padding: "40px 32px" }}>
          <h2 style={{ fontSize: 26, fontWeight: 900, letterSpacing: "-0.02em", margin: "0 0 10px" }}>
            Ready to consolidate your tool stack?
          </h2>
          <p style={{ fontSize: 14, color: "oklch(0.580 0.012 250)", maxWidth: 500, margin: "0 auto 24px", lineHeight: 1.6 }}>
            Replace 6 enterprise tools with one unified platform — at 20–30% less than buying them separately.
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
            <a href="/pricing">
              <Button style={{ fontWeight: 700, fontSize: 14, padding: "10px 24px" }}>
                View Pricing <ArrowRight size={14} style={{ marginLeft: 6 }} />
              </Button>
            </a>
            <a href="/white-paper">
              <Button variant="outline" style={{ fontWeight: 700, fontSize: 14, padding: "10px 24px" }}>
                Read White Paper <FileText size={14} style={{ marginLeft: 6 }} />
              </Button>
            </a>
          </div>
        </div>
      </div>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <footer style={{ borderTop: "1px solid var(--border)", padding: "24px 40px", textAlign: "center" }}>
        <span style={{ fontSize: 12, color: "oklch(0.500 0.012 250)" }}>© {new Date().getFullYear()} TriveraCore — Unified Intelligence Operations Platform</span>
      </footer>
    </div>
  );
}
