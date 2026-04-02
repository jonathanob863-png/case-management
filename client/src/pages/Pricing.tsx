/**
 * TriveraCore Pricing Page — public-facing
 * Model: Flat monthly seat fee + per-report charges for intelligence deliverables
 */
import { useState } from "react";
import { CheckCircle2, Shield, Zap, Building2, ChevronRight, Star, Globe, Users, FileText, BarChart2, Lock, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const PLANS = [
  {
    id: "starter",
    name: "Starter",
    tagline: "For small security teams getting started",
    monthlyPrice: 1200,
    annualPrice: 990,
    seats: "Up to 5 analysts",
    color: "oklch(0.540 0.012 250)",
    accentColor: "oklch(0.620 0.012 250)",
    borderColor: "oklch(1 0 0 / 8%)",
    popular: false,
    features: [
      "Case management (up to 200 active cases)",
      "RAZOR intelligence feed (standard tier)",
      "Service request workflow",
      "Team schedule & PTO calendar",
      "Basic reporting dashboard",
      "Email support (48h SLA)",
      "1 workspace",
    ],
  },
  {
    id: "professional",
    name: "Professional",
    tagline: "For established intelligence operations teams",
    monthlyPrice: 3200,
    annualPrice: 2600,
    seats: "Up to 20 analysts",
    color: "oklch(0.620 0.230 250)",
    accentColor: "oklch(0.720 0.180 250)",
    borderColor: "oklch(0.620 0.230 250 / 35%)",
    popular: true,
    features: [
      "Everything in Starter",
      "Unlimited active cases",
      "RAZOR intelligence feed (premium tier + geo map)",
      "AI-L1 Virtual Analyst (triage & FP closure)",
      "GDPR compliance module",
      "ISO audit tracker",
      "Scorecard & performance analytics",
      "Google Slides export",
      "Workspace integrations (Slack, Teams, Webhooks)",
      "Priority support (8h SLA)",
      "3 workspaces",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    tagline: "For large-scale multi-team deployments",
    monthlyPrice: null,
    annualPrice: null,
    seats: "Unlimited analysts",
    color: "oklch(0.680 0.180 290)",
    accentColor: "oklch(0.760 0.150 290)",
    borderColor: "oklch(0.680 0.180 290 / 30%)",
    popular: false,
    features: [
      "Everything in Professional",
      "Full AI Analyst suite (L1 + L2 + L3)",
      "Per-tenant AI autonomy controls",
      "Custom SOAR integrations",
      "Multi-tenant admin panel",
      "SSO / SAML authentication",
      "Dedicated account manager",
      "Custom SLA agreements",
      "On-premise deployment option",
      "Unlimited workspaces",
    ],
  },
];

const REPORT_PRICES = [
  { type: "ORP", name: "Operational Risk Profile", desc: "Comprehensive threat and risk assessment for an individual or entity", price: 450 },
  { type: "IR", name: "Incident Report", desc: "Structured investigation report with timeline, findings, and recommendations", price: 650 },
  { type: "DDRS", name: "Due Diligence Report", desc: "Background screening report — individual, entity, or affiliation", price: 550 },
  { type: "RA", name: "Risk Assessment", desc: "Event, travel, or location risk assessment with mitigation guidance", price: 500 },
  { type: "ERA/TRA", name: "Event / Travel Risk Assessment", desc: "Pre-event or travel intelligence briefing with threat landscape", price: 480 },
  { type: "FINCRIME", name: "Financial Crime Report", desc: "Crypto tracing, financial network analysis, or fraud investigation", price: 900 },
  { type: "MONITORING", name: "Subject Monitoring Package", desc: "30-day continuous monitoring with weekly intelligence summaries", price: 350 },
];

const FAQS = [
  {
    q: "What counts as a 'seat'?",
    a: "A seat is one named analyst user with full platform access. Read-only stakeholder portal access is not counted as a seat.",
  },
  {
    q: "When are report charges applied?",
    a: "Report charges are logged when a completed intelligence deliverable is generated and delivered. Your account manager will invoice these monthly alongside your seat fee.",
  },
  {
    q: "Can we trial the platform before committing?",
    a: "Yes — all plans start with a 30-day trial at no cost. No credit card required. Your account manager will set up your workspace and invite your team.",
  },
  {
    q: "Is our data isolated from other clients?",
    a: "Yes. Every client workspace is fully isolated at the database level. Your cases, intelligence feeds, and reports are never accessible to other tenants.",
  },
  {
    q: "What is the AI Analyst suite?",
    a: "The AI Analyst suite provides three autonomous AI service accounts (AI-L1, AI-L2, AI-L3) that work alongside your human analysts in the same case queue — triaging alerts, drafting investigation reports, and providing threat hunting hypotheses. Human analysts retain full override capability.",
  },
];

export default function Pricing() {
  const [annual, setAnnual] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  return (
    <div style={{ minHeight: "100vh", background: "oklch(0.095 0.010 250)", color: "oklch(0.920 0.004 250)", fontFamily: "'Inter', -apple-system, sans-serif" }}>

      {/* ── Nav ─────────────────────────────────────────────────────────────── */}
      <nav style={{ borderBottom: "1px solid oklch(1 0 0 / 7%)", padding: "16px 40px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <a href="/" style={{ textDecoration: "none" }}>
          <div style={{ fontSize: 18, fontWeight: 900, letterSpacing: "-0.04em", color: "oklch(0.920 0.004 250)" }}>
            CL<span style={{ color: "oklch(0.620 0.230 250)" }}>A</span>RIX
          </div>
        </a>
        <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
          <a href="/" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Platform</a>
          <a href="/pricing" style={{ fontSize: 13, color: "oklch(0.920 0.004 250)", textDecoration: "none", fontWeight: 600 }}>Pricing</a>
          <a href="/hub" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Sign In</a>
        </div>
      </nav>

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "64px 32px 96px" }}>

        {/* ── Hero ─────────────────────────────────────────────────────────── */}
        <div style={{ textAlign: "center", marginBottom: 56 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 20, background: "oklch(0.620 0.230 250 / 12%)", border: "1px solid oklch(0.620 0.230 250 / 25%)", fontSize: 11, fontWeight: 700, color: "oklch(0.720 0.180 250)", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 20 }}>
            <Star size={10} /> Simple, Transparent Pricing
          </div>
          <h1 style={{ fontSize: 44, fontWeight: 900, letterSpacing: "-0.03em", margin: "0 0 14px", lineHeight: 1.1 }}>
            Built for intelligence teams.<br />
            <span style={{ color: "oklch(0.620 0.230 250)" }}>Priced for the work you do.</span>
          </h1>
          <p style={{ fontSize: 16, color: "oklch(0.580 0.012 250)", maxWidth: 520, margin: "0 auto 32px", lineHeight: 1.6 }}>
            A flat monthly seat fee for platform access, plus per-report charges only when you deliver intelligence. No hidden costs.
          </p>
          {/* Annual toggle */}
          <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "6px 10px", background: "oklch(0.130 0.012 250)", borderRadius: 8, border: "1px solid oklch(1 0 0 / 8%)" }}>
            <button onClick={() => setAnnual(false)} style={{ fontSize: 12, fontWeight: annual ? 400 : 700, padding: "4px 12px", borderRadius: 6, border: "none", cursor: "pointer", background: annual ? "transparent" : "oklch(0.620 0.230 250)", color: annual ? "oklch(0.580 0.012 250)" : "white", fontFamily: "inherit" }}>Monthly</button>
            <button onClick={() => setAnnual(true)} style={{ fontSize: 12, fontWeight: annual ? 700 : 400, padding: "4px 12px", borderRadius: 6, border: "none", cursor: "pointer", background: annual ? "oklch(0.620 0.230 250)" : "transparent", color: annual ? "white" : "oklch(0.580 0.012 250)", fontFamily: "inherit", display: "flex", alignItems: "center", gap: 5 }}>
              Annual
              <span style={{ fontSize: 9, fontWeight: 800, padding: "1px 5px", borderRadius: 3, background: "oklch(0.680 0.180 145 / 20%)", color: "oklch(0.760 0.150 145)" }}>SAVE 18%</span>
            </button>
          </div>
        </div>

        {/* ── Plan cards ───────────────────────────────────────────────────── */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 72 }}>
          {PLANS.map(plan => (
            <div key={plan.id} style={{
              background: "oklch(0.130 0.012 250)",
              border: `1px solid ${plan.borderColor}`,
              borderRadius: 14, padding: 28,
              position: "relative",
              boxShadow: plan.popular ? `0 0 0 1px ${plan.color}` : "none",
            }}>
              {plan.popular && (
                <div style={{ position: "absolute", top: -11, left: "50%", transform: "translateX(-50%)", background: "oklch(0.620 0.230 250)", color: "white", fontSize: 9, fontWeight: 800, padding: "3px 12px", borderRadius: 20, letterSpacing: "0.08em", textTransform: "uppercase", whiteSpace: "nowrap" }}>
                  Most Popular
                </div>
              )}
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: plan.accentColor, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>{plan.name}</div>
                <div style={{ fontSize: 13, color: "oklch(0.580 0.012 250)", marginBottom: 16, lineHeight: 1.4 }}>{plan.tagline}</div>
                {plan.monthlyPrice ? (
                  <div>
                    <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                      <span style={{ fontSize: 38, fontWeight: 900, color: plan.accentColor }}>
                        £{(annual ? plan.annualPrice! : plan.monthlyPrice).toLocaleString()}
                      </span>
                      <span style={{ fontSize: 12, color: "oklch(0.540 0.012 250)" }}>/mo</span>
                    </div>
                    {annual && (
                      <div style={{ fontSize: 11, color: "oklch(0.680 0.180 145)", marginTop: 2 }}>
                        Billed annually — save £{((plan.monthlyPrice - plan.annualPrice!) * 12).toLocaleString()}/yr
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ fontSize: 28, fontWeight: 900, color: plan.accentColor }}>Custom</div>
                )}
                <div style={{ fontSize: 11, color: "oklch(0.540 0.012 250)", marginTop: 6 }}>
                  <Users size={10} style={{ display: "inline", marginRight: 4 }} />
                  {plan.seats}
                </div>
              </div>
              <div style={{ borderTop: "1px solid oklch(1 0 0 / 7%)", paddingTop: 18, marginBottom: 20 }}>
                {plan.features.map(f => (
                  <div key={f} style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 8 }}>
                    <CheckCircle2 size={13} style={{ color: plan.accentColor, flexShrink: 0, marginTop: 1 }} />
                    <span style={{ fontSize: 12, color: "oklch(0.720 0.008 250)", lineHeight: 1.4 }}>{f}</span>
                  </div>
                ))}
              </div>
              <Button
                variant={plan.popular ? "default" : "outline"}
                className="w-full gap-2"
                style={plan.popular ? {} : { borderColor: "oklch(1 0 0 / 12%)", color: "oklch(0.720 0.008 250)" }}
                onClick={() => window.location.href = plan.monthlyPrice ? "/hub" : "mailto:sales@clarix.io"}
              >
                {plan.monthlyPrice ? "Start Free Trial" : "Contact Sales"}
                <ArrowRight size={13} />
              </Button>
            </div>
          ))}
        </div>

        {/* ── Per-report pricing ───────────────────────────────────────────── */}
        <div style={{ marginBottom: 72 }}>
          <div style={{ textAlign: "center", marginBottom: 36 }}>
            <h2 style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", margin: "0 0 10px" }}>Intelligence Report Charges</h2>
            <p style={{ fontSize: 14, color: "oklch(0.580 0.012 250)", maxWidth: 480, margin: "0 auto" }}>
              Charged per delivered report on top of your base subscription. Only pay for the intelligence you actually produce.
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {REPORT_PRICES.map(r => (
              <div key={r.type} style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 18px", background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10 }}>
                <div style={{ width: 40, height: 40, borderRadius: 8, background: "oklch(0.620 0.230 250 / 10%)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <FileText size={16} style={{ color: "oklch(0.720 0.180 250)" }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
                    <span style={{ fontSize: 10, fontWeight: 800, padding: "1px 6px", borderRadius: 4, background: "oklch(0.620 0.230 250 / 15%)", color: "oklch(0.720 0.180 250)", letterSpacing: "0.06em" }}>{r.type}</span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.880 0.006 250)" }}>{r.name}</span>
                  </div>
                  <div style={{ fontSize: 11, color: "oklch(0.540 0.012 250)", lineHeight: 1.4 }}>{r.desc}</div>
                </div>
                <div style={{ fontSize: 18, fontWeight: 800, color: "oklch(0.720 0.180 250)", flexShrink: 0 }}>£{r.price}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12, fontSize: 11, color: "oklch(0.480 0.012 250)", textAlign: "center" }}>
            All prices in GBP. Enterprise clients may negotiate volume discounts. Prices exclude VAT where applicable.
          </div>
        </div>

        {/* ── Trust bar ────────────────────────────────────────────────────── */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 72 }}>
          {[
            { icon: Shield, label: "ISO 27001 Aligned", desc: "Built-in compliance tracking and audit trail" },
            { icon: Lock, label: "Data Isolation", desc: "Every tenant workspace is fully isolated" },
            { icon: Globe, label: "GDPR Compliant", desc: "GDPR workflow gates on every intelligence product" },
            { icon: Zap, label: "30-Day Free Trial", desc: "No credit card required to get started" },
          ].map(t => (
            <div key={t.label} style={{ textAlign: "center", padding: "20px 16px", background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10 }}>
              <t.icon size={20} style={{ color: "oklch(0.720 0.180 250)", margin: "0 auto 10px" }} />
              <div style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.880 0.006 250)", marginBottom: 4 }}>{t.label}</div>
              <div style={{ fontSize: 11, color: "oklch(0.540 0.012 250)", lineHeight: 1.4 }}>{t.desc}</div>
            </div>
          ))}
        </div>

        {/* ── FAQ ──────────────────────────────────────────────────────────── */}
        <div style={{ maxWidth: 680, margin: "0 auto", marginBottom: 72 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em", textAlign: "center", marginBottom: 28 }}>Frequently Asked Questions</h2>
          {FAQS.map((faq, i) => (
            <div key={i} style={{ borderBottom: "1px solid oklch(1 0 0 / 7%)", overflow: "hidden" }}>
              <button
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 0", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}
              >
                <span style={{ fontSize: 14, fontWeight: 600, color: "oklch(0.880 0.006 250)" }}>{faq.q}</span>
                <ChevronRight size={16} style={{ color: "oklch(0.540 0.012 250)", transform: openFaq === i ? "rotate(90deg)" : "none", transition: "transform 0.15s", flexShrink: 0 }} />
              </button>
              {openFaq === i && (
                <div style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", lineHeight: 1.6, paddingBottom: 16 }}>
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* ── CTA ──────────────────────────────────────────────────────────── */}
        <div style={{ textAlign: "center", padding: "48px 32px", background: "oklch(0.130 0.012 250)", border: "1px solid oklch(0.620 0.230 250 / 20%)", borderRadius: 16 }}>
          <h2 style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", margin: "0 0 10px" }}>Ready to see TriveraCore in action?</h2>
          <p style={{ fontSize: 14, color: "oklch(0.580 0.012 250)", margin: "0 0 24px" }}>Start your 30-day free trial. No credit card required.</p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <a href="/hub" style={{ textDecoration: "none" }}>
              <Button className="gap-2">Start Free Trial <ArrowRight size={13} /></Button>
            </a>
            <a href="mailto:sales@clarix.io" style={{ textDecoration: "none" }}>
              <Button variant="outline" style={{ borderColor: "oklch(1 0 0 / 15%)", color: "oklch(0.720 0.008 250)" }}>Talk to Sales</Button>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
