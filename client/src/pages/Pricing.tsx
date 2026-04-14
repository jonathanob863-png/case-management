/**
 * TriveraCore Pricing Page — public-facing
 * Flat site-license model priced at 20-30% below the cost of buying
 * equivalent tools separately (Dataminr, Kaseware, ServiceNow/Archer,
 * World-Check, Recorded Future).
 * Exchange rates: 1 GBP = 1.32 USD = 1.92 AUD = 1.15 EUR (Apr 2026)
 */
import { useState } from "react";
import {
  CheckCircle2, Shield, Zap, Building2, ChevronRight, Star,
  Globe, Users, FileText, BarChart2, Lock, ArrowRight, Plus, Minus, Loader2,
  TrendingDown, Layers
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
// Auth redirects to local email/password login
import { toast } from "sonner";
import { useCurrency, type Currency } from "@/contexts/CurrencyContext";

// Currency conversion now handled by shared CurrencyContext (live rates from ECB via Frankfurter API)

const PLANS = [
  {
    id: "professional",
    name: "Professional",
    tagline: "Core intelligence & case management",
    monthlyGBP: 8500,
    annualGBP: 7080,
    replacesGBP: 11000,
    savingPct: 23,
    replaces: "Dataminr + Kaseware",
    color: "var(--primary)",
    accentColor: "oklch(0.720 0.180 250)",
    borderColor: "var(--border)",
    popular: false,
    features: [
      "Unlimited analyst seats",
      "Case Management System with AI triage",
      "Task & Delivery Dashboard",
      "Analyst Portal & My Portal",
      "Team Workload & Capacity Management",
      "Hours Tracking with approval workflow",
      "PTO Calendar with regional holidays",
      "SOP Library & AI-powered Help Bot",
      "Weekly recap generation (AI-assisted)",
      "Email notifications & SLA breach alerts",
      "5 compliance frameworks",
      "Standard support (24h SLA)",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    tagline: "Full-spectrum operations platform",
    monthlyGBP: 21500,
    annualGBP: 17900,
    replacesGBP: 29000,
    savingPct: 26,
    replaces: "Dataminr + Kaseware + ServiceNow GRC + World-Check",
    color: "oklch(0.720 0.180 250)",
    accentColor: "oklch(0.760 0.150 250)",
    borderColor: "oklch(0.620 0.230 250 / 35%)",
    popular: true,
    features: [
      "Everything in Professional",
      "All operational workspaces",
      "Full compliance suite (ISO 27001, DORA, NIST, SOX, ITIL, SOC 2)",
      "AI Writing Assistant & agentic report generation",
      "OSINT intelligence feeds with geo-mapping & auto-enrichment",
      "Detection engine with custom rule builder",
      "Investigation Playbooks — AI-guided methodology sessions",
      "Sanctions screening, PEP checks & adverse media",
      "Financial crime & cryptocurrency tracing",
      "Executive digital risk protection",
      "GDPR compliance suite with DPIA workflow",
      "Stakeholder portal & Google Docs/Slides export",
      "Custom branding",
      "Priority support (8h SLA)",
    ],
  },
  {
    id: "intelligence",
    name: "Intelligence",
    tagline: "Enterprise-grade intelligence at scale",
    monthlyGBP: 45000,
    annualGBP: 37500,
    replacesGBP: 62000,
    savingPct: 27,
    replaces: "Full enterprise tool stack (OSINT + Case Mgmt + GRC + Screening + AI)",
    color: "oklch(0.680 0.180 290)",
    accentColor: "oklch(0.760 0.150 290)",
    borderColor: "oklch(0.680 0.180 290 / 30%)",
    popular: false,
    features: [
      "Everything in Enterprise",
      "Full AI Analyst suite (L1 + L2 + L3 autonomous agents)",
      "Agentic investigation orchestration across all report types",
      "Automated PEP rescreen & sanctions refresh cycles",
      "AI Governance framework with red teaming",
      "Supply chain risk & cargo theft module",
      "MITRE ATT&CK matrix with detection coverage mapping",
      "Advanced audit logging & activity forensics",
      "Full API access, webhooks & SOAR connectors",
      "Cadence automation & scheduled workflow triggers",
      "Dedicated Customer Success Manager",
      "99.9% uptime SLA",
      "On-premise deployment option",
    ],
  },
];

const TOOLS_REPLACED = [
  { name: "Dataminr", category: "OSINT & Threat Intelligence", cost: "£72K–£500K/yr" },
  { name: "Kaseware", category: "Case Management", cost: "£14K–£39K/yr" },
  { name: "ServiceNow GRC / Archer", category: "Governance, Risk & Compliance", cost: "£40K–£240K/yr" },
  { name: "Recorded Future", category: "Threat Intelligence", cost: "£60K–£240K/yr" },
  { name: "World-Check / Refinitiv", category: "KYC / Sanctions Screening", cost: "£24K–£80K/yr" },
  { name: "DigitalStakeout", category: "Digital Risk Monitoring", cost: "£18K–£60K/yr" },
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
    q: "How is TriveraCore licensed?",
    a: "TriveraCore uses a flat site licence — one price for your entire organisation with unlimited analyst seats. No per-user charges, no surprise bills as your team grows.",
  },
  {
    q: "What tools does TriveraCore replace?",
    a: "TriveraCore consolidates OSINT intelligence (Dataminr, Recorded Future), case management (Kaseware), GRC/compliance (ServiceNow, Archer), and due diligence/screening (World-Check, Refinitiv) into a single platform — saving 20-30% vs buying each tool separately.",
  },
  {
    q: "How are per-report charges applied?",
    a: "Report charges are logged when a completed intelligence deliverable is generated and delivered. Your account manager will invoice these monthly alongside your site licence fee.",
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
    a: "All TriveraCore prices are set at 20-30% below the combined cost of equivalent products from Dataminr, Kaseware, ServiceNow GRC, Recorded Future, and World-Check. Prices are reviewed quarterly against market rates.",
  },
  {
    q: "What is the AI Analyst suite?",
    a: "The AI Analyst suite provides autonomous AI service accounts (L1, L2, L3) that work alongside your human analysts — triaging alerts, running agentic investigation pipelines, guiding methodology-driven playbook sessions, and generating intelligence reports. Human analysts retain full override capability at every step.",
  },
];

export default function Pricing() {
  const [annual, setAnnual] = useState(false);
  const { currency, setCurrency, fx, currencies, symbol } = useCurrency();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [showReports, setShowReports] = useState(false);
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

  const handleCheckout = (planId: "professional" | "enterprise" | "intelligence") => {
    if (planId === "intelligence") {
      window.location.href = "mailto:sales@triveracore.com?subject=TriveraCore Intelligence Tier Enquiry";
      return;
    }
    if (!isAuthenticated) {
      toast.info("Please sign in to start your subscription.");
      window.location.href = "/login";
      return;
    }
    setCheckoutLoading(planId);
    checkoutMutation.mutate({
      planId,
      interval: annual ? "year" : "month",
      currency: currency.toLowerCase() as "gbp" | "usd" | "eur",
    });
  };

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

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "64px 32px 96px" }}>

        {/* ── Hero ─────────────────────────────────────────────────────────── */}
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 20, background: "oklch(0.680 0.180 145 / 12%)", border: "1px solid oklch(0.680 0.180 145 / 25%)", fontSize: 11, fontWeight: 700, color: "oklch(0.760 0.150 145)", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 20 }}>
            <TrendingDown size={10} /> 20–30% Below Buying Separately
          </div>
          <h1 style={{ fontSize: 44, fontWeight: 900, letterSpacing: "-0.03em", margin: "0 0 14px", lineHeight: 1.1 }}>
            One platform. Unlimited seats.<br />
            <span style={{ color: "var(--primary)" }}>Replaces your entire tool stack.</span>
          </h1>
          <p style={{ fontSize: 16, color: "oklch(0.580 0.012 250)", maxWidth: 600, margin: "0 auto 32px", lineHeight: 1.6 }}>
            TriveraCore consolidates OSINT, case management, compliance, and due diligence into a single platform — at 20–30% less than buying each tool separately. Flat site licence, unlimited users.
          </p>

          {/* Controls row */}
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            {/* Currency selector */}
            <div style={{ display: "inline-flex", background: "var(--card)", borderRadius: 8, border: "1px solid var(--border)", overflow: "hidden" }}>
              {currencies.map(c => (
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
                <span style={{ fontSize: 9, fontWeight: 800, padding: "1px 5px", borderRadius: 3, background: "oklch(0.680 0.180 145 / 20%)", color: "oklch(0.760 0.150 145)" }}>SAVE 17%</span>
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

                {/* Price */}
                <div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                    <span style={{ fontSize: 36, fontWeight: 900, color: plan.accentColor }}>
                      {fx(annual ? plan.annualGBP : plan.monthlyGBP)}
                    </span>
                    <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>/mo</span>
                  </div>
                  {annual && (
                    <div style={{ fontSize: 11, color: "oklch(0.680 0.180 145)", marginTop: 2 }}>
                      Billed annually — save {fx((plan.monthlyGBP - plan.annualGBP) * 12)}/yr
                    </div>
                  )}
                  {!annual && (
                    <div style={{ fontSize: 11, color: "var(--muted-foreground)", marginTop: 2 }}>
                      or {fx(plan.annualGBP)}/mo billed annually
                    </div>
                  )}
                </div>

                {/* Replaces value */}
                <div style={{ marginTop: 10, padding: "6px 10px", borderRadius: 6, background: "oklch(0.680 0.180 145 / 8%)", border: "1px solid oklch(0.680 0.180 145 / 15%)" }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.760 0.150 145)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                    Replaces {fx(plan.replacesGBP)}/mo in separate tools
                  </div>
                  <div style={{ fontSize: 10, color: "oklch(0.680 0.180 145)" }}>
                    {plan.savingPct}% saving — {plan.replaces}
                  </div>
                </div>

                <div style={{ fontSize: 11, color: "var(--muted-foreground)", marginTop: 8 }}>
                  <Users size={10} style={{ display: "inline", marginRight: 4 }} />
                  Unlimited analyst seats included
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
                onClick={() => handleCheckout(plan.id as "professional" | "enterprise" | "intelligence")}
                disabled={checkoutLoading === plan.id}
              >
                {checkoutLoading === plan.id ? (
                  <><Loader2 size={13} className="animate-spin" /> Processing...</>
                ) : plan.id === "intelligence" ? (
                  <>Contact Sales <ArrowRight size={13} /></>
                ) : (
                  <>Start Free Trial <ArrowRight size={13} /></>
                )}
              </Button>
            </div>
          ))}
        </div>

        {/* ── Pricing note ─────────────────────────────────────────────────── */}
        <div style={{ textAlign: "center", marginBottom: 64, fontSize: 11, color: "var(--muted-foreground)" }}>
          Flat site licence — unlimited users. All prices benchmarked at 20–30% below the combined cost of equivalent enterprise tools. Prices reviewed quarterly.
        </div>

        {/* ── Tools replaced ──────────────────────────────────────────────── */}
        <div style={{ marginBottom: 64 }}>
          <div style={{ textAlign: "center", marginBottom: 28 }}>
            <h2 style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em", margin: "0 0 8px" }}>What TriveraCore Replaces</h2>
            <p style={{ fontSize: 14, color: "oklch(0.580 0.012 250)", maxWidth: 520, margin: "0 auto" }}>
              One platform instead of six. Here is what organisations typically pay for each tool separately.
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
            {TOOLS_REPLACED.map(t => (
              <div key={t.name} style={{ padding: "16px 18px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--foreground)", marginBottom: 4 }}>{t.name}</div>
                <div style={{ fontSize: 11, color: "var(--muted-foreground)", marginBottom: 8, lineHeight: 1.4 }}>{t.category}</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: "oklch(0.650 0.180 25)" }}>{t.cost}</div>
                <div style={{ fontSize: 10, color: "oklch(0.580 0.012 250)" }}>typical annual cost</div>
              </div>
            ))}
          </div>
          <div style={{ textAlign: "center", marginTop: 16, padding: "14px 20px", background: "oklch(0.680 0.180 145 / 8%)", border: "1px solid oklch(0.680 0.180 145 / 20%)", borderRadius: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.760 0.150 145)" }}>
              Combined tool stack: £228K–£1.16M/yr
            </div>
            <div style={{ fontSize: 12, color: "oklch(0.680 0.180 145)" }}>
              TriveraCore replaces all of the above from £85K/yr (annual billing) — saving 20–30%
            </div>
          </div>
        </div>

        {/* ── Per-report pricing ───────────────────────────────────────────── */}
        <div style={{ marginBottom: 72 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 28 }}>
            <div>
              <h2 style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em", margin: "0 0 8px" }}>Intelligence Report Charges</h2>
              <p style={{ fontSize: 13, color: "oklch(0.580 0.012 250)", margin: 0 }}>
                Charged per delivered report on top of your site licence. Only pay for the intelligence you produce.
              </p>
            </div>
            <button
              onClick={() => setShowReports(!showReports)}
              style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, color: "var(--primary)", background: "oklch(0.620 0.230 250 / 10%)", border: "1px solid oklch(0.620 0.230 250 / 25%)", borderRadius: 8, padding: "8px 14px", cursor: "pointer", fontFamily: "inherit" }}
            >
              {showReports ? <Minus size={13} /> : <Plus size={13} />}
              {showReports ? "Hide reports" : "Show all reports"}
            </button>
          </div>

          {showReports && (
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
                    <div style={{ fontSize: 18, fontWeight: 800, color: "var(--primary)" }}>{fx(r.gbp)}</div>
                    <div style={{ fontSize: 10, color: "var(--muted-foreground)" }}>per report</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {!showReports && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
              {REPORT_PRICES.slice(0, 5).map(r => (
                <div key={r.type} style={{ padding: "12px 14px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, textAlign: "center" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--foreground)", marginBottom: 4, lineHeight: 1.3 }}>{r.name}</div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: "var(--primary)" }}>{fx(r.gbp)}<span style={{ fontSize: 10, fontWeight: 400, color: "var(--muted-foreground)" }}>/report</span></div>
                </div>
              ))}
            </div>
          )}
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
          <h2 style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", margin: "0 0 10px" }}>Ready to consolidate your tool stack?</h2>
          <p style={{ fontSize: 14, color: "oklch(0.580 0.012 250)", margin: "0 0 24px" }}>Start your 30-day free trial. Unlimited seats, no credit card required.</p>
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
