/**
 * TriveraCore Pricing Page — public-facing
 * All prices set at 12% below market average across i2, Maltego, DigitalStakeout,
 * Thomson Reuters CLEAR, Clue Software, Ontic, ZeroFox, Babel Street, v-Comply.
 * Exchange rates: 1 GBP = 1.32 USD = 1.92 AUD = 1.15 EUR (Apr 2026)
 */
import { useState } from "react";
import {
  CheckCircle2, Shield, Zap, Building2, ChevronRight, Star,
  Globe, Users, FileText, BarChart2, Lock, ArrowRight, Plus, Minus, Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { toast } from "sonner";

type Currency = "GBP" | "USD" | "AUD" | "EUR";

const CURRENCY_SYMBOLS: Record<Currency, string> = { GBP: "£", USD: "$", AUD: "A$", EUR: "€" };

// Multipliers from GBP base
const FX: Record<Currency, number> = { GBP: 1, USD: 1.32, AUD: 1.92, EUR: 1.15 };

function fx(gbp: number, currency: Currency): string {
  const val = Math.round(gbp * FX[currency] / 10) * 10;
  return `${CURRENCY_SYMBOLS[currency]}${val.toLocaleString()}`;
}

const PLANS = [
  {
    id: "starter",
    name: "Starter",
    tagline: "For small security & intelligence teams getting started",
    monthlyGBP: 660,
    annualGBP: 540,
    seats: "Up to 5 analysts",
    color: "var(--muted-foreground)",
    accentColor: "oklch(0.620 0.012 250)",
    borderColor: "var(--border)",
    popular: false,
    features: [
      "Case management (up to 200 active cases)",
      "RAZOR intelligence feed (standard tier)",
      "Service request workflow",
      "Team schedule & PTO calendar",
      "Basic reporting dashboard",
      "SOP library (read-only)",
      "Email support (48h SLA)",
      "1 workspace",
    ],
  },
  {
    id: "professional",
    name: "Professional",
    tagline: "For established intelligence operations teams",
    monthlyGBP: 3380,
    annualGBP: 2770,
    seats: "Up to 20 analysts",
    color: "var(--primary)",
    accentColor: "oklch(0.720 0.180 250)",
    borderColor: "oklch(0.620 0.230 250 / 35%)",
    popular: true,
    features: [
      "Everything in Starter",
      "Unlimited active cases",
      "RAZOR intelligence feed (premium tier + geo map)",
      "AI-L1 Virtual Analyst (triage & FP closure)",
      "GDPR compliance module",
      "ISO 27001 audit tracker",
      "Scorecard & performance analytics",
      "Intel Hub (OSINT lookups)",
      "Custom dashboard builder",
      "Google Slides export",
      "Priority support (8h SLA)",
      "3 workspaces",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    tagline: "For large-scale multi-team deployments",
    monthlyGBP: null,
    annualGBP: null,
    seats: "Unlimited analysts",
    color: "oklch(0.680 0.180 290)",
    accentColor: "oklch(0.760 0.150 290)",
    borderColor: "oklch(0.680 0.180 290 / 30%)",
    popular: false,
    features: [
      "Everything in Professional",
      "Full AI Analyst suite (L1 + L2 + L3)",
      "All compliance modules (SOC 2, NIST, SOX, ITIL)",
      "Per-tenant AI autonomy controls",
      "Custom SOAR integrations",
      "Multi-tenant admin panel",
      "Dedicated account manager",
      "Custom SLA agreements",
      "On-premise deployment option",
      "Unlimited workspaces",
    ],
  },
];

const MODULE_ADDONS = [
  { name: "RAZOR Intelligence Feed", desc: "Premium threat intelligence feed with geo-mapping and entity alerts", monthlyGBP: 590 },
  { name: "ISO 27001 Audit Tracker", desc: "Full ISO 27001 audit management, corrective actions, and evidence vault", monthlyGBP: 1060 },
  { name: "NIST CSF Module", desc: "NIST Cybersecurity Framework assessment, gap tracking, and reporting", monthlyGBP: 890 },
  { name: "SOC 2 Compliance", desc: "SOC 2 Type I/II readiness tracker with control library and evidence management", monthlyGBP: 1330 },
  { name: "GDPR Compliance", desc: "GDPR workflow gates, data subject request management, and breach logging", monthlyGBP: 700 },
  { name: "SOX Compliance", desc: "SOX control testing, financial risk assessment, and audit trail", monthlyGBP: 960 },
  { name: "ITIL Service Management", desc: "ITIL-aligned service request, change, and incident management workflows", monthlyGBP: 560 },
  { name: "Intel Hub (OSINT)", desc: "Location monitoring, CSV geo-upload, saved sets, and OSINT search tools", monthlyGBP: 560 },
  { name: "Training LMS", desc: "12-week structured analyst training curriculum with quizzes and certificates", monthlyGBP: 200 },
  { name: "SOP Management", desc: "Full SOP library with version control, expiry tracking, and team assignments", monthlyGBP: 220 },
  { name: "Custom Dashboard Builder", desc: "Drag-and-drop investigation dashboard builder with live data widgets", monthlyGBP: 330 },
  { name: "Collection Planning", desc: "Structured intelligence collection planning with tasking and gap analysis", monthlyGBP: 420 },
  { name: "Country Risk Assessment", desc: "AI-assisted country risk profiling with PESTLE and threat landscape", monthlyGBP: 490 },
  { name: "Regulatory Monitoring", desc: "Automated monitoring of regulatory changes across 50+ jurisdictions", monthlyGBP: 620 },
  { name: "AI Analyst L1 (Triage)", desc: "Autonomous AI analyst for alert triage, FP closure, and case drafting", monthlyGBP: 780 },
];

const REPORT_PRICES = [
  { type: "ORP", name: "Operational Risk Profile", desc: "Comprehensive threat and risk assessment for an individual or entity", gbp: 750 },
  { type: "IR", name: "Incident Investigation Report", desc: "Structured investigation report with timeline, findings, and recommendations", gbp: 1250 },
  { type: "Due Diligence", name: "Due Diligence Report (Standard)", desc: "Background screening — individual, entity, or affiliation", gbp: 950 },
  { type: "DDRE", name: "Due Diligence Report (Enhanced)", desc: "In-depth due diligence with financial, reputational, and network analysis", gbp: 2500 },
  { type: "RA", name: "Risk Assessment", desc: "Event, travel, or location risk assessment with mitigation guidance", gbp: 820 },
  { type: "ERA/TRA", name: "Event / Travel Risk Assessment", desc: "Pre-event or travel intelligence briefing with threat landscape", gbp: 690 },
  { type: "FINCRIME", name: "Financial Crime Report", desc: "Crypto tracing, financial network analysis, or fraud investigation", gbp: 2250 },
  { type: "MONITORING", name: "Subject Monitoring (30-day)", desc: "30-day continuous monitoring with weekly intelligence summaries", gbp: 750 },
  { type: "CRA", name: "Country Risk Assessment", desc: "Country-level risk profile with PESTLE, threat actors, and travel advisory", gbp: 580 },
  { type: "PEP/SANC", name: "PEP / Sanctions Screening", desc: "Politically exposed person and sanctions list screening report", gbp: 380 },
];

const FAQS = [
  {
    q: "What counts as a 'seat'?",
    a: "A seat is one named analyst user with full platform access. Read-only stakeholder portal access is not counted as a seat.",
  },
  {
    q: "How are per-report charges applied?",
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
    q: "How are prices benchmarked?",
    a: "All TriveraCore prices are set at 12% below the market average across equivalent products from i2 Analyst's Notebook, Maltego, Thomson Reuters CLEAR, DigitalStakeout, Clue Software, Ontic, ZeroFox, Babel Street, and v-Comply. Prices are reviewed quarterly.",
  },
  {
    q: "What is the AI Analyst suite?",
    a: "The AI Analyst suite provides autonomous AI service accounts (L1, L2, L3) that work alongside your human analysts — triaging alerts, drafting investigation reports, and providing threat hunting hypotheses. Human analysts retain full override capability.",
  },
];

export default function Pricing() {
  const [annual, setAnnual] = useState(false);
  const [currency, setCurrency] = useState<Currency>("GBP");
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [showAddons, setShowAddons] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);

  const { user, isAuthenticated } = useAuth();
  const checkoutMutation = trpc.stripe.createCheckout.useMutation({
    onSuccess: (data) => {
      setCheckoutLoading(null);
      if (data.checkoutUrl) {
        toast.success("Redirecting to checkout — a new tab will open with the Stripe payment page.");
        window.open(data.checkoutUrl, "_blank");
      }
    },
    onError: (err) => {
      setCheckoutLoading(null);
      toast.error(err.message || "Checkout failed. Please try again.");
    },
  });

  const handleCheckout = (planId: "starter" | "professional") => {
    if (!isAuthenticated) {
      toast.info("Please sign in to start your subscription.");
      const loginUrl = getLoginUrl();
      if (loginUrl) window.location.href = loginUrl;
      return;
    }
    setCheckoutLoading(planId);
    checkoutMutation.mutate({
      planId,
      interval: annual ? "year" : "month",
    });
  };

  const sym = CURRENCY_SYMBOLS[currency];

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
          <a href="/pricing" style={{ fontSize: 13, color: "var(--foreground)", textDecoration: "none", fontWeight: 600 }}>Pricing</a>
          <a href="/hub" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Sign In</a>
        </div>
      </nav>

      <div style={{ maxWidth: 1160, margin: "0 auto", padding: "64px 32px 96px" }}>

        {/* ── Hero ─────────────────────────────────────────────────────────── */}
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 20, background: "oklch(0.620 0.230 250 / 12%)", border: "1px solid oklch(0.620 0.230 250 / 25%)", fontSize: 11, fontWeight: 700, color: "var(--primary)", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 20 }}>
            <Star size={10} /> 12% Below Market Average — Verified Quarterly
          </div>
          <h1 style={{ fontSize: 44, fontWeight: 900, letterSpacing: "-0.03em", margin: "0 0 14px", lineHeight: 1.1 }}>
            Built for intelligence teams.<br />
            <span style={{ color: "var(--primary)" }}>Priced for the work you do.</span>
          </h1>
          <p style={{ fontSize: 16, color: "oklch(0.580 0.012 250)", maxWidth: 540, margin: "0 auto 32px", lineHeight: 1.6 }}>
            A flat monthly seat fee for platform access, plus per-report charges only when you deliver intelligence. All prices set 12% below the market average.
          </p>

          {/* Controls row */}
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            {/* Currency selector */}
            <div style={{ display: "inline-flex", background: "var(--card)", borderRadius: 8, border: "1px solid var(--border)", overflow: "hidden" }}>
              {(["GBP", "USD", "AUD", "EUR"] as Currency[]).map(c => (
                <button
                  key={c}
                  onClick={() => setCurrency(c)}
                  style={{ fontSize: 12, fontWeight: currency === c ? 700 : 400, padding: "6px 14px", border: "none", cursor: "pointer", background: currency === c ? "oklch(0.620 0.230 250)" : "transparent", color: currency === c ? "white" : "oklch(0.580 0.012 250)", fontFamily: "inherit" }}
                >
                  {c}
                </button>
              ))}
            </div>
            {/* Billing toggle */}
            <div style={{ display: "inline-flex", background: "var(--card)", borderRadius: 8, border: "1px solid var(--border)", overflow: "hidden" }}>
              <button onClick={() => setAnnual(false)} style={{ fontSize: 12, fontWeight: !annual ? 700 : 400, padding: "6px 14px", border: "none", cursor: "pointer", background: !annual ? "oklch(0.620 0.230 250)" : "transparent", color: !annual ? "white" : "oklch(0.580 0.012 250)", fontFamily: "inherit" }}>Monthly</button>
              <button onClick={() => setAnnual(true)} style={{ fontSize: 12, fontWeight: annual ? 700 : 400, padding: "6px 14px", border: "none", cursor: "pointer", background: annual ? "oklch(0.620 0.230 250)" : "transparent", color: annual ? "white" : "oklch(0.580 0.012 250)", fontFamily: "inherit", display: "flex", alignItems: "center", gap: 5 }}>
                Annual
                <span style={{ fontSize: 9, fontWeight: 800, padding: "1px 5px", borderRadius: 3, background: "oklch(0.680 0.180 145 / 20%)", color: "oklch(0.760 0.150 145)" }}>SAVE 18%</span>
              </button>
            </div>
          </div>
        </div>

        {/* ── Plan cards ───────────────────────────────────────────────────── */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 16 }}>
          {PLANS.map(plan => (
            <div key={plan.id} style={{
              background: "var(--card)",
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
                {plan.monthlyGBP ? (
                  <div>
                    <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                      <span style={{ fontSize: 38, fontWeight: 900, color: plan.accentColor }}>
                        {fx(annual ? plan.annualGBP! : plan.monthlyGBP, currency)}
                      </span>
                      <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>/mo</span>
                    </div>
                    {annual && (
                      <div style={{ fontSize: 11, color: "oklch(0.680 0.180 145)", marginTop: 2 }}>
                        Billed annually — save {fx((plan.monthlyGBP - plan.annualGBP!) * 12, currency)}/yr
                      </div>
                    )}
                    {!annual && (
                      <div style={{ fontSize: 11, color: "var(--muted-foreground)", marginTop: 2 }}>
                        or {fx(plan.annualGBP!, currency)}/mo billed annually
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ fontSize: 28, fontWeight: 900, color: plan.accentColor }}>Custom</div>
                )}
                <div style={{ fontSize: 11, color: "var(--muted-foreground)", marginTop: 6 }}>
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
                style={plan.popular ? {} : { borderColor: "var(--border)", color: "oklch(0.720 0.008 250)" }}
                onClick={() => {
                  if (!plan.monthlyGBP) {
                    window.location.href = "mailto:sales@triveracore.com";
                    return;
                  }
                  handleCheckout(plan.id as "starter" | "professional");
                }}
                disabled={checkoutLoading === plan.id}
              >
                {checkoutLoading === plan.id ? (
                  <><Loader2 size={13} className="animate-spin" /> Processing...</>
                ) : plan.monthlyGBP ? (
                  <>Start Free Trial <ArrowRight size={13} /></>
                ) : (
                  <>Contact Sales <ArrowRight size={13} /></>
                )}
              </Button>
            </div>
          ))}
        </div>

        {/* ── Pricing note ─────────────────────────────────────────────────── */}
        <div style={{ textAlign: "center", marginBottom: 64, fontSize: 11, color: "var(--muted-foreground)" }}>
          All prices benchmarked at 12% below the market average across i2, Maltego, Thomson Reuters CLEAR, DigitalStakeout, Clue Software, Ontic, ZeroFox, and Babel Street. Prices reviewed quarterly.
        </div>

        {/* ── Module add-ons ───────────────────────────────────────────────── */}
        <div style={{ marginBottom: 64 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
            <div>
              <h2 style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em", margin: "0 0 6px" }}>Module Add-Ons</h2>
              <p style={{ fontSize: 13, color: "oklch(0.580 0.012 250)", margin: 0 }}>Extend your plan with individual modules. Add only what your team needs.</p>
            </div>
            <button
              onClick={() => setShowAddons(!showAddons)}
              style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, color: "var(--primary)", background: "oklch(0.620 0.230 250 / 10%)", border: "1px solid oklch(0.620 0.230 250 / 25%)", borderRadius: 8, padding: "8px 14px", cursor: "pointer", fontFamily: "inherit" }}
            >
              {showAddons ? <Minus size={13} /> : <Plus size={13} />}
              {showAddons ? "Hide" : "Show all modules"}
            </button>
          </div>

          {showAddons && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
              {MODULE_ADDONS.map(m => (
                <div key={m.name} style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--foreground)", marginBottom: 3 }}>{m.name}</div>
                    <div style={{ fontSize: 11, color: "var(--muted-foreground)", lineHeight: 1.4 }}>{m.desc}</div>
                  </div>
                  <div style={{ flexShrink: 0, textAlign: "right" }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: "var(--primary)" }}>{fx(m.monthlyGBP, currency)}</div>
                    <div style={{ fontSize: 10, color: "var(--muted-foreground)" }}>/mo</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {!showAddons && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
              {MODULE_ADDONS.slice(0, 5).map(m => (
                <div key={m.name} style={{ padding: "12px 14px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, textAlign: "center" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--foreground)", marginBottom: 4, lineHeight: 1.3 }}>{m.name}</div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: "var(--primary)" }}>{fx(m.monthlyGBP, currency)}<span style={{ fontSize: 10, fontWeight: 400, color: "var(--muted-foreground)" }}>/mo</span></div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Per-report pricing ───────────────────────────────────────────── */}
        <div style={{ marginBottom: 72 }}>
          <div style={{ textAlign: "center", marginBottom: 28 }}>
            <h2 style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em", margin: "0 0 8px" }}>Intelligence Report Charges</h2>
            <p style={{ fontSize: 14, color: "oklch(0.580 0.012 250)", maxWidth: 480, margin: "0 auto" }}>
              Charged per delivered report on top of your base subscription. Only pay for the intelligence you actually produce.
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {REPORT_PRICES.map(r => (
              <div key={r.type} style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 18px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10 }}>
                <div style={{ width: 40, height: 40, borderRadius: 8, background: "oklch(0.620 0.230 250 / 10%)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <FileText size={16} style={{ color: "var(--primary)" }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
                    <span style={{ fontSize: 10, fontWeight: 800, padding: "1px 6px", borderRadius: 4, background: "oklch(0.620 0.230 250 / 15%)", color: "var(--primary)", letterSpacing: "0.06em" }}>{r.type}</span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: "var(--foreground)" }}>{r.name}</span>
                  </div>
                  <div style={{ fontSize: 11, color: "var(--muted-foreground)", lineHeight: 1.4 }}>{r.desc}</div>
                </div>
                <div style={{ flexShrink: 0, textAlign: "right" }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "var(--primary)" }}>{fx(r.gbp, currency)}</div>
                  <div style={{ fontSize: 10, color: "var(--muted-foreground)" }}>per report</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12, fontSize: 11, color: "var(--muted-foreground)", textAlign: "center" }}>
            Prices shown in {currency}. Enterprise clients may negotiate volume discounts. Prices exclude VAT/GST where applicable.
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
            <div key={t.label} style={{ textAlign: "center", padding: "20px 16px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10 }}>
              <t.icon size={20} style={{ color: "var(--primary)", margin: "0 auto 10px" }} />
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--foreground)", marginBottom: 4 }}>{t.label}</div>
              <div style={{ fontSize: 11, color: "var(--muted-foreground)", lineHeight: 1.4 }}>{t.desc}</div>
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
                <span style={{ fontSize: 14, fontWeight: 600, color: "var(--foreground)" }}>{faq.q}</span>
                <ChevronRight size={16} style={{ color: "var(--muted-foreground)", transform: openFaq === i ? "rotate(90deg)" : "none", transition: "transform 0.15s", flexShrink: 0 }} />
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
        <div style={{ textAlign: "center", padding: "48px 32px", background: "var(--card)", border: "1px solid oklch(0.620 0.230 250 / 20%)", borderRadius: 16 }}>
          <h2 style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", margin: "0 0 10px" }}>Ready to see TriveraCore in action?</h2>
          <p style={{ fontSize: 14, color: "oklch(0.580 0.012 250)", margin: "0 0 24px" }}>Start your 30-day free trial. No credit card required.</p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <a href="/hub" style={{ textDecoration: "none" }}>
              <Button className="gap-2">Start Free Trial <ArrowRight size={13} /></Button>
            </a>
            <a href="mailto:sales@triveracore.com" style={{ textDecoration: "none" }}>
              <Button variant="outline" style={{ borderColor: "var(--border)", color: "oklch(0.720 0.008 250)" }}>Talk to Sales</Button>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
