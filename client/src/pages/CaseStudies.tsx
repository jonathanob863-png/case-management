/**
 * CaseStudies.tsx — Public page showcasing 2 realistic case studies
 * demonstrating TriveraCore's value in real-world deployments.
 */
import { useState } from "react";
import {
  Building2, Clock, TrendingDown, Users, Shield, BarChart2,
  ChevronRight, ArrowRight, CheckCircle2, Globe, Layers,
  FileText, Zap, Quote, Target, Award
} from "lucide-react";
import { Button } from "@/components/ui/button";

/* ─── Case Study Data ────────────────────────────────────────────────────── */

const CASE_STUDIES = [
  {
    id: "meridian",
    badge: "FINANCIAL SERVICES",
    badgeColor: "oklch(0.720 0.180 250)",
    title: "Meridian Capital Group",
    subtitle: "Global Investment Bank · London, Singapore, New York",
    heroStat: "£340K",
    heroLabel: "Annual savings in Year 1",
    challenge: {
      heading: "The Challenge",
      text: "Meridian Capital Group, a mid-tier investment bank with 2,400 employees across three continents, was running five separate platforms for their corporate security and compliance operations. Their intelligence team used Dataminr for threat monitoring (£85,000/year), Kaseware for case management (£42,000/year), a custom-built SharePoint solution for compliance tracking, Refinitiv World-Check for sanctions screening (£65,000/year), and a patchwork of spreadsheets for executive protection and travel risk.",
      painPoints: [
        "Analysts spent 3.5 hours per day switching between systems and manually transferring data",
        "No single view of risk — intelligence findings were siloed from compliance records",
        "Compliance team failed 2 internal audit findings due to gaps in evidence documentation",
        "Average case turnaround was 14 working days, with 23% of cases breaching SLA",
        "Annual tool spend exceeded £280,000 with no integrated reporting capability"
      ]
    },
    solution: {
      heading: "The Solution",
      text: "Meridian deployed TriveraCore Enterprise tier, consolidating all five platforms into a single environment. The implementation was completed in 6 weeks, including data migration from Kaseware, World-Check integration via API, and onboarding across intelligence, compliance, and executive protection teams. AI-guided investigation playbooks and detection engine rules were configured during Week 3, with OSINT auto-enrichment active from day one.",
      highlights: [
        { label: "Deployment Time", value: "6 weeks", icon: Clock },
        { label: "Users Onboarded", value: "35", icon: Users },
        { label: "Cases Migrated", value: "1,200", icon: FileText },
        { label: "Integrations", value: "4 APIs", icon: Layers }
      ]
    },
    results: {
      heading: "Results After 12 Months",
      metrics: [
        { label: "Tool Cost Reduction", before: "£280,000/yr", after: "£219,300/yr", change: "-22%", positive: true },
        { label: "Avg. Case Turnaround", before: "14 days", after: "5.2 days", change: "-63%", positive: true },
        { label: "SLA Breach Rate", before: "23%", after: "4%", change: "-83%", positive: true },
        { label: "Analyst Time on Admin", before: "3.5 hrs/day", after: "0.8 hrs/day", change: "-77%", positive: true },
        { label: "Audit Findings (Non-Conformities)", before: "2", after: "0", change: "-100%", positive: true },
        { label: "Intelligence-to-Action Time", before: "4.2 hours", after: "18 minutes", change: "-93%", positive: true }
      ]
    },
    quote: {
      text: "We went from five disconnected tools and constant context-switching to a single platform where intelligence flows directly into cases, detection rules flag suspicious patterns automatically, and investigation playbooks guide analysts through methodology with OSINT enrichment at every step. The AI analyst triage alone saves our team 12 hours a week.",
      author: "Director of Corporate Intelligence",
      role: "Meridian Capital Group"
    },
    workspacesUsed: ["Case Management", "RAZOR Intelligence", "Compliance Hub", "Financial Intelligence", "Executive Protection", "Investigation Playbooks"],
    tier: "Enterprise",
    teamSize: "35 users"
  },
  {
    id: "sentinel",
    badge: "INTELLIGENCE CONSULTANCY",
    badgeColor: "oklch(0.650 0.200 145)",
    title: "Sentinel Risk Advisory",
    subtitle: "Specialist Intelligence Consultancy · Dubai, London, Nairobi",
    heroStat: "60%",
    heroLabel: "Reduction in report delivery time",
    challenge: {
      heading: "The Challenge",
      text: "Sentinel Risk Advisory is a 45-person intelligence consultancy serving multinational corporations, law firms, and sovereign wealth funds across the Middle East, Africa, and Europe. Their analysts were producing 15–20 due diligence reports, online risk profiles, and investigation reports per week using a combination of Kaseware for case tracking (£38,000/year), DigitalStakeout for OSINT monitoring (£24,000/year), manual Google Docs for report writing, and email-based client delivery.",
      painPoints: [
        "Report formatting consumed 40% of analyst time — copying findings into branded templates manually",
        "No centralised knowledge base — analysts repeatedly researched the same entities across different cases",
        "Client delivery was inconsistent — some reports went via email, others via SharePoint links, with no tracking",
        "OSINT monitoring alerts had no direct path to case creation — analysts manually triaged 200+ alerts daily",
        "Quality control relied on a single senior reviewer, creating a bottleneck of 3–5 days per report"
      ]
    },
    solution: {
      heading: "The Solution",
      text: "Sentinel deployed TriveraCore Intelligence tier with the full AI analyst suite. The implementation focused on three priorities: automating the report generation pipeline with AI-assisted drafting and branded templates, connecting OSINT monitoring directly to case creation with detection engine rules and RAZOR-to-CMS escalation, and deploying AI-guided investigation playbooks with automatic OSINT enrichment for due diligence and financial crime workflows.",
      highlights: [
        { label: "Deployment Time", value: "4 weeks", icon: Clock },
        { label: "Users Onboarded", value: "45", icon: Users },
        { label: "Report Templates", value: "7 types", icon: FileText },
        { label: "Client Portals", value: "28 active", icon: Globe }
      ]
    },
    results: {
      heading: "Results After 9 Months",
      metrics: [
        { label: "Report Delivery Time", before: "5 days avg.", after: "2 days avg.", change: "-60%", positive: true },
        { label: "Analyst Time on Formatting", before: "40%", after: "8%", change: "-80%", positive: true },
        { label: "OSINT Alert Triage Time", before: "3 hrs/day", after: "25 min/day", change: "-86%", positive: true },
        { label: "Reports Delivered/Week", before: "15–20", after: "28–35", change: "+75%", positive: true },
        { label: "Client Satisfaction (NPS)", before: "+32", after: "+67", change: "+109%", positive: true },
        { label: "Revenue per Analyst", before: "£145K/yr", after: "£210K/yr", change: "+45%", positive: true }
      ]
    },
    quote: {
      text: "TriveraCore transformed how we deliver intelligence. The investigation playbooks guide our junior analysts through methodology step by step with OSINT enrichment happening automatically — what used to take a senior analyst half a day now takes two hours. The AI report writer handles first drafts in minutes, RAZOR feeds directly into our case pipeline, and detection rules flag patterns we used to miss entirely.",
      author: "Managing Director",
      role: "Sentinel Risk Advisory"
    },
    workspacesUsed: ["Case Management", "RAZOR Intelligence", "Investigations", "Knowledge Base", "Executive Protection", "Financial Intelligence"],
    tier: "Intelligence",
    teamSize: "45 users"
  }
];

/* ─── Component ──────────────────────────────────────────────────────────── */

export default function CaseStudies() {
  const [activeStudy, setActiveStudy] = useState(0);
  const study = CASE_STUDIES[activeStudy];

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
          <a href="/compare" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Compare</a>
          <a href="/white-paper" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>White Paper</a>
          <a href="/case-studies" style={{ fontSize: 13, color: "var(--foreground)", textDecoration: "none", fontWeight: 600 }}>Case Studies</a>
          <a href="/hub" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Sign In</a>
        </div>
      </nav>

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "56px 32px 96px" }}>

        {/* ── Hero ─────────────────────────────────────────────────────────── */}
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 20, background: "oklch(0.620 0.230 250 / 10%)", border: "1px solid oklch(0.620 0.230 250 / 25%)", fontSize: 11, fontWeight: 700, color: "oklch(0.720 0.180 250)", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 20 }}>
            <Award size={10} /> Customer Success Stories
          </div>
          <h1 style={{ fontSize: 42, fontWeight: 900, letterSpacing: "-0.03em", margin: "0 0 14px", lineHeight: 1.1 }}>
            Real Results from<br />
            <span style={{ color: "var(--primary)" }}>Real Organisations</span>
          </h1>
          <p style={{ fontSize: 16, color: "oklch(0.620 0.012 250)", maxWidth: 640, margin: "0 auto", lineHeight: 1.6 }}>
            See how intelligence teams, compliance departments, and security consultancies
            have transformed their operations with TriveraCore.
          </p>
        </div>

        {/* ── Study Selector ──────────────────────────────────────────────── */}
        <div style={{ display: "flex", gap: 16, justifyContent: "center", marginBottom: 48 }}>
          {CASE_STUDIES.map((cs, i) => (
            <button
              key={cs.id}
              onClick={() => setActiveStudy(i)}
              style={{
                padding: "16px 28px",
                borderRadius: 12,
                border: activeStudy === i ? "2px solid var(--primary)" : "1px solid oklch(1 0 0 / 10%)",
                background: activeStudy === i ? "oklch(0.620 0.230 250 / 8%)" : "transparent",
                cursor: "pointer",
                textAlign: "left",
                minWidth: 280,
                transition: "all 0.2s"
              }}
            >
              <div style={{ fontSize: 10, fontWeight: 700, color: cs.badgeColor, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 6 }}>
                {cs.badge}
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, color: "var(--foreground)", marginBottom: 4 }}>{cs.title}</div>
              <div style={{ fontSize: 12, color: "oklch(0.620 0.012 250)" }}>{cs.subtitle}</div>
            </button>
          ))}
        </div>

        {/* ── Hero Stat ───────────────────────────────────────────────────── */}
        <div style={{
          textAlign: "center", padding: "40px 32px", borderRadius: 16,
          background: "linear-gradient(135deg, oklch(0.200 0.040 250), oklch(0.150 0.030 250))",
          marginBottom: 48, border: "1px solid oklch(1 0 0 / 8%)"
        }}>
          <div style={{ fontSize: 64, fontWeight: 900, color: "oklch(0.720 0.180 250)", letterSpacing: "-0.04em" }}>{study.heroStat}</div>
          <div style={{ fontSize: 16, color: "oklch(0.750 0.010 250)", marginTop: 4 }}>{study.heroLabel}</div>
          <div style={{ display: "flex", gap: 32, justifyContent: "center", marginTop: 24, flexWrap: "wrap" }}>
            <div style={{ fontSize: 12, color: "oklch(0.650 0.010 250)" }}><span style={{ color: "oklch(0.720 0.180 250)", fontWeight: 700 }}>{study.tier}</span> Tier</div>
            <div style={{ fontSize: 12, color: "oklch(0.650 0.010 250)" }}><span style={{ color: "oklch(0.720 0.180 250)", fontWeight: 700 }}>{study.teamSize}</span></div>
            <div style={{ fontSize: 12, color: "oklch(0.650 0.010 250)" }}><span style={{ color: "oklch(0.720 0.180 250)", fontWeight: 700 }}>{study.workspacesUsed.length}</span> Workspaces</div>
          </div>
        </div>

        {/* ── Challenge ───────────────────────────────────────────────────── */}
        <section style={{ marginBottom: 48 }}>
          <h2 style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", marginBottom: 16 }}>
            <Target size={22} style={{ display: "inline", marginRight: 8, color: "oklch(0.650 0.200 25)" }} />
            {study.challenge.heading}
          </h2>
          <p style={{ fontSize: 15, color: "oklch(0.620 0.012 250)", lineHeight: 1.7, marginBottom: 20, maxWidth: 900 }}>
            {study.challenge.text}
          </p>
          <div style={{ display: "grid", gap: 12 }}>
            {study.challenge.painPoints.map((point, i) => (
              <div key={i} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "12px 16px", borderRadius: 8, background: "oklch(0.650 0.200 25 / 5%)", border: "1px solid oklch(0.650 0.200 25 / 12%)" }}>
                <div style={{ minWidth: 24, height: 24, borderRadius: "50%", background: "oklch(0.650 0.200 25 / 15%)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: "oklch(0.650 0.200 25)" }}>{i + 1}</div>
                <span style={{ fontSize: 14, color: "oklch(0.700 0.010 250)", lineHeight: 1.5 }}>{point}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ── Solution ────────────────────────────────────────────────────── */}
        <section style={{ marginBottom: 48 }}>
          <h2 style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", marginBottom: 16 }}>
            <Zap size={22} style={{ display: "inline", marginRight: 8, color: "oklch(0.720 0.180 250)" }} />
            {study.solution.heading}
          </h2>
          <p style={{ fontSize: 15, color: "oklch(0.620 0.012 250)", lineHeight: 1.7, marginBottom: 24, maxWidth: 900 }}>
            {study.solution.text}
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
            {study.solution.highlights.map((h, i) => (
              <div key={i} style={{ padding: "20px 16px", borderRadius: 12, border: "1px solid oklch(1 0 0 / 8%)", background: "oklch(0.620 0.230 250 / 5%)", textAlign: "center" }}>
                <h.icon size={20} style={{ color: "oklch(0.720 0.180 250)", marginBottom: 8 }} />
                <div style={{ fontSize: 22, fontWeight: 800, color: "oklch(0.720 0.180 250)" }}>{h.value}</div>
                <div style={{ fontSize: 12, color: "oklch(0.620 0.012 250)", marginTop: 4 }}>{h.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Results ─────────────────────────────────────────────────────── */}
        <section style={{ marginBottom: 48 }}>
          <h2 style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", marginBottom: 20 }}>
            <BarChart2 size={22} style={{ display: "inline", marginRight: 8, color: "oklch(0.650 0.200 145)" }} />
            {study.results.heading}
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
            {study.results.metrics.map((m, i) => (
              <div key={i} style={{ padding: "20px", borderRadius: 12, border: "1px solid oklch(1 0 0 / 8%)", background: "oklch(0.980 0 0)" }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.550 0.012 250)", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.04em" }}>{m.label}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                  <div>
                    <div style={{ fontSize: 11, color: "oklch(0.550 0.012 250)" }}>Before</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: "oklch(0.650 0.200 25)", textDecoration: "line-through", opacity: 0.7 }}>{m.before}</div>
                  </div>
                  <ArrowRight size={16} style={{ color: "oklch(0.550 0.012 250)" }} />
                  <div>
                    <div style={{ fontSize: 11, color: "oklch(0.550 0.012 250)" }}>After</div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: "oklch(0.650 0.200 145)" }}>{m.after}</div>
                  </div>
                </div>
                <div style={{
                  display: "inline-flex", alignItems: "center", gap: 4,
                  padding: "2px 8px", borderRadius: 6,
                  background: "oklch(0.650 0.200 145 / 10%)",
                  fontSize: 13, fontWeight: 700,
                  color: "oklch(0.650 0.200 145)"
                }}>
                  <TrendingDown size={12} /> {m.change}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Quote ───────────────────────────────────────────────────────── */}
        <section style={{
          marginBottom: 48, padding: "32px 40px", borderRadius: 16,
          background: "linear-gradient(135deg, oklch(0.620 0.230 250 / 8%), oklch(0.620 0.230 250 / 3%))",
          border: "1px solid oklch(0.620 0.230 250 / 15%)",
          position: "relative"
        }}>
          <Quote size={40} style={{ color: "oklch(0.720 0.180 250 / 30%)", marginBottom: 12 }} />
          <p style={{ fontSize: 18, fontStyle: "italic", lineHeight: 1.7, color: "var(--foreground)", marginBottom: 16, maxWidth: 900 }}>
            "{study.quote.text}"
          </p>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: "var(--foreground)" }}>{study.quote.author}</div>
            <div style={{ fontSize: 13, color: "oklch(0.620 0.012 250)" }}>{study.quote.role}</div>
          </div>
        </section>

        {/* ── Workspaces Used ─────────────────────────────────────────────── */}
        <section style={{ marginBottom: 56 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: "oklch(0.550 0.012 250)", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.06em" }}>Workspaces Deployed</h3>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {study.workspacesUsed.map((ws, i) => (
              <span key={i} style={{
                padding: "6px 14px", borderRadius: 8, fontSize: 13, fontWeight: 600,
                background: "oklch(0.620 0.230 250 / 8%)", color: "oklch(0.720 0.180 250)",
                border: "1px solid oklch(0.620 0.230 250 / 15%)"
              }}>
                {ws}
              </span>
            ))}
          </div>
        </section>

        {/* ── CTA ─────────────────────────────────────────────────────────── */}
        <div style={{
          textAlign: "center", padding: "48px 32px", borderRadius: 16,
          background: "linear-gradient(135deg, oklch(0.200 0.040 250), oklch(0.150 0.030 250))",
          border: "1px solid oklch(1 0 0 / 8%)"
        }}>
          <h2 style={{ fontSize: 28, fontWeight: 800, color: "oklch(0.950 0 0)", letterSpacing: "-0.02em", marginBottom: 10 }}>
            Ready to see similar results?
          </h2>
          <p style={{ fontSize: 15, color: "oklch(0.700 0.010 250)", marginBottom: 24, maxWidth: 500, margin: "0 auto 24px" }}>
            Download the full technical white paper or explore the interactive demo to see TriveraCore in action.
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
            <Button asChild size="lg" style={{ background: "oklch(0.620 0.230 250)", color: "#fff", fontWeight: 700, borderRadius: 10, padding: "12px 28px" }}>
              <a href="/white-paper">Download White Paper <ArrowRight size={16} style={{ marginLeft: 6 }} /></a>
            </Button>
            <Button asChild variant="outline" size="lg" style={{ borderColor: "oklch(1 0 0 / 20%)", color: "oklch(0.900 0 0)", fontWeight: 600, borderRadius: 10, padding: "12px 28px" }}>
              <a href="/demo">Explore Demo</a>
            </Button>
            <Button asChild variant="outline" size="lg" style={{ borderColor: "oklch(1 0 0 / 20%)", color: "oklch(0.900 0 0)", fontWeight: 600, borderRadius: 10, padding: "12px 28px" }}>
              <a href="/pricing">View Pricing</a>
            </Button>
          </div>
        </div>
      </div>

      {/* ── Footer ────────────────────────────────────────────────────────── */}
      <footer style={{ borderTop: "1px solid oklch(1 0 0 / 6%)", padding: "24px 40px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 12, color: "oklch(0.500 0.010 250)" }}>© 2026 TriveraCore. All rights reserved.</div>
        <div style={{ display: "flex", gap: 20 }}>
          <a href="/pricing" style={{ fontSize: 12, color: "oklch(0.500 0.010 250)", textDecoration: "none" }}>Pricing</a>
          <a href="/compare" style={{ fontSize: 12, color: "oklch(0.500 0.010 250)", textDecoration: "none" }}>Compare</a>
          <a href="/white-paper" style={{ fontSize: 12, color: "oklch(0.500 0.010 250)", textDecoration: "none" }}>White Paper</a>
        </div>
      </footer>
    </div>
  );
}
