/**
 * RoiCalculator.tsx — Interactive ROI calculator for TriveraCore.
 * Prospects input their current tool spend, team size, and workflows
 * to see personalised savings and payback period.
 */
import { useState, useMemo } from "react";
import {
  Calculator, TrendingDown, DollarSign, Users, Clock,
  ArrowRight, CheckCircle2, BarChart2, Shield, Layers,
  ChevronDown, ChevronUp, Zap, Globe, Building2, FileText
} from "lucide-react";
import { Button } from "@/components/ui/button";

/* ─── Types ──────────────────────────────────────────────────────────────── */

type Currency = "GBP" | "USD" | "AUD" | "EUR";

const CURRENCY_SYMBOLS: Record<Currency, string> = { GBP: "£", USD: "$", AUD: "A$", EUR: "€" };
const FX: Record<Currency, number> = { GBP: 1, USD: 1.32, AUD: 1.92, EUR: 1.15 };

function fmt(gbp: number, currency: Currency): string {
  const val = Math.round(gbp * FX[currency]);
  return `${CURRENCY_SYMBOLS[currency]}${val.toLocaleString()}`;
}

/* ─── Tool cost benchmarks (annual GBP) ──────────────────────────────────── */

interface ToolBenchmark {
  id: string;
  name: string;
  category: string;
  lowGBP: number;
  highGBP: number;
  defaultGBP: number;
  description: string;
}

const TOOL_BENCHMARKS: ToolBenchmark[] = [
  { id: "osint", name: "OSINT / Threat Monitoring", category: "Intelligence", lowGBP: 20000, highGBP: 120000, defaultGBP: 55000, description: "e.g. Dataminr, Flashpoint, Recorded Future" },
  { id: "case", name: "Case Management", category: "Investigations", lowGBP: 15000, highGBP: 80000, defaultGBP: 38000, description: "e.g. Kaseware, i2, Palantir Gotham" },
  { id: "grc", name: "GRC / Compliance", category: "Compliance", lowGBP: 25000, highGBP: 150000, defaultGBP: 65000, description: "e.g. ServiceNow GRC, Archer, MetricStream" },
  { id: "screening", name: "Sanctions / PEP Screening", category: "Financial Crime", lowGBP: 20000, highGBP: 100000, defaultGBP: 50000, description: "e.g. World-Check, Dow Jones, ComplyAdvantage" },
  { id: "social", name: "Social Media / Digital Risk", category: "Intelligence", lowGBP: 10000, highGBP: 60000, defaultGBP: 24000, description: "e.g. DigitalStakeout, Brandwatch, Echosec" },
  { id: "other", name: "Other Tools / Spreadsheets", category: "Operations", lowGBP: 0, highGBP: 100000, defaultGBP: 0, description: "Custom-built tools, SharePoint, manual processes" },
];

/* ─── TriveraCore tier pricing (annual GBP) ──────────────────────────────── */

const TIERS = [
  { id: "professional", name: "Professional", annualGBP: 86700, label: "OSINT + Case Management" },
  { id: "enterprise", name: "Enterprise", annualGBP: 219300, label: "OSINT + Case + Compliance + Financial" },
  { id: "intelligence", name: "Intelligence", annualGBP: 459000, label: "Full Platform + AI Analysts" },
];

/* ─── Component ──────────────────────────────────────────────────────────── */

export default function RoiCalculator() {
  const [currency, setCurrency] = useState<Currency>("GBP");
  const [teamSize, setTeamSize] = useState(20);
  const [hoursOnAdmin, setHoursOnAdmin] = useState(3);
  const [avgSalaryGBP, setAvgSalaryGBP] = useState(55000);
  const [toolSpend, setToolSpend] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    TOOL_BENCHMARKS.forEach(t => { initial[t.id] = t.defaultGBP; });
    return initial;
  });
  const [showAdvanced, setShowAdvanced] = useState(false);

  /* ── Calculations ─────────────────────────────────────────────────────── */
  const results = useMemo(() => {
    const totalCurrentSpend = Object.values(toolSpend).reduce((a, b) => a + b, 0);

    // Determine recommended tier based on tools selected
    const activeTools = Object.entries(toolSpend).filter(([, v]) => v > 0).map(([k]) => k);
    let recommendedTier = TIERS[0]; // Professional: OSINT + Case Management
    if (activeTools.some(t => ["grc", "screening"].includes(t))) {
      recommendedTier = TIERS[1]; // Enterprise: adds Compliance + Financial
    }
    // Only recommend Intelligence if spend is high enough to justify it
    if ((activeTools.length >= 5 && totalCurrentSpend > 400000) || totalCurrentSpend > 500000) {
      recommendedTier = TIERS[2];
    }

    const triveraCost = recommendedTier.annualGBP;
    const toolSavings = totalCurrentSpend - triveraCost;
    const savingsPct = totalCurrentSpend > 0 ? Math.round((toolSavings / totalCurrentSpend) * 100) : 0;

    // Productivity savings: reduced admin time
    const hourlyRate = avgSalaryGBP / (52 * 40); // annual salary / working hours
    const hoursRecovered = hoursOnAdmin * 0.75; // 75% reduction in admin time
    const annualProductivitySaving = hoursRecovered * hourlyRate * teamSize * 260; // 260 working days

    // Total ROI
    const totalAnnualBenefit = toolSavings + annualProductivitySaving;
    const roiPct = triveraCost > 0 ? Math.round((totalAnnualBenefit / triveraCost) * 100) : 0;
    const paybackMonths = totalAnnualBenefit > 0 ? Math.max(1, Math.round((triveraCost / totalAnnualBenefit) * 12)) : 0;

    // Per-seat effective cost
    const effectivePerSeat = teamSize > 0 ? Math.round(triveraCost / teamSize / 12) : 0;
    const currentPerSeat = teamSize > 0 && totalCurrentSpend > 0 ? Math.round(totalCurrentSpend / teamSize / 12) : 0;

    return {
      totalCurrentSpend,
      recommendedTier,
      triveraCost,
      toolSavings,
      savingsPct,
      annualProductivitySaving: Math.round(annualProductivitySaving),
      totalAnnualBenefit: Math.round(totalAnnualBenefit),
      roiPct,
      paybackMonths,
      effectivePerSeat,
      currentPerSeat,
      hoursRecovered: Math.round(hoursRecovered * 10) / 10,
    };
  }, [toolSpend, teamSize, hoursOnAdmin, avgSalaryGBP]);

  /* ── Styles ───────────────────────────────────────────────────────────── */
  const inputStyle: React.CSSProperties = {
    width: "100%", padding: "10px 14px", borderRadius: 8,
    border: "1px solid oklch(1 0 0 / 12%)", background: "oklch(0.980 0 0)",
    fontSize: 14, color: "var(--foreground)", outline: "none",
  };

  const sliderStyle: React.CSSProperties = {
    width: "100%", accentColor: "oklch(0.620 0.230 250)",
  };

  return (
    <div style={{ minHeight: "100vh", background: "var(--background)", color: "var(--foreground)", fontFamily: "'Inter', -apple-system, sans-serif" }}>

      {/* ── Nav ─────────────────────────────────────────────────────────── */}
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
          <a href="/case-studies" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Case Studies</a>
          <a href="/roi-calculator" style={{ fontSize: 13, color: "var(--foreground)", textDecoration: "none", fontWeight: 600 }}>ROI Calculator</a>
          <a href="/hub" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Sign In</a>
        </div>
      </nav>

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "48px 32px 96px" }}>

        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 20, background: "oklch(0.650 0.200 145 / 10%)", border: "1px solid oklch(0.650 0.200 145 / 25%)", fontSize: 11, fontWeight: 700, color: "oklch(0.650 0.200 145)", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 20 }}>
            <Calculator size={10} /> ROI Calculator
          </div>
          <h1 style={{ fontSize: 42, fontWeight: 900, letterSpacing: "-0.03em", margin: "0 0 14px", lineHeight: 1.1 }}>
            Calculate Your<br />
            <span style={{ color: "var(--primary)" }}>Savings with TriveraCore</span>
          </h1>
          <p style={{ fontSize: 16, color: "oklch(0.620 0.012 250)", maxWidth: 600, margin: "0 auto", lineHeight: 1.6 }}>
            Enter your current tool spend and team details to see how much you could save
            by consolidating onto a single unified platform.
          </p>
        </div>

        {/* ── Currency Selector ────────────────────────────────────────── */}
        <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 40 }}>
          {(["GBP", "USD", "EUR", "AUD"] as Currency[]).map(c => (
            <button
              key={c}
              onClick={() => setCurrency(c)}
              style={{
                padding: "6px 16px", borderRadius: 8, fontSize: 13, fontWeight: 600,
                border: currency === c ? "2px solid var(--primary)" : "1px solid oklch(1 0 0 / 10%)",
                background: currency === c ? "oklch(0.620 0.230 250 / 8%)" : "transparent",
                color: currency === c ? "var(--primary)" : "oklch(0.620 0.012 250)",
                cursor: "pointer",
              }}
            >
              {CURRENCY_SYMBOLS[c]} {c}
            </button>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 32, alignItems: "start" }}>

          {/* ── LEFT: Inputs ──────────────────────────────────────────── */}
          <div>
            {/* Tool Spend */}
            <div style={{ marginBottom: 32 }}>
              <h2 style={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.02em", marginBottom: 4 }}>
                <DollarSign size={18} style={{ display: "inline", marginRight: 6, color: "oklch(0.720 0.180 250)" }} />
                Current Annual Tool Spend
              </h2>
              <p style={{ fontSize: 13, color: "oklch(0.550 0.012 250)", marginBottom: 16 }}>
                Adjust the sliders to match your current annual spend on each category.
              </p>

              <div style={{ display: "grid", gap: 16 }}>
                {TOOL_BENCHMARKS.map(tool => (
                  <div key={tool.id} style={{ padding: "14px 16px", borderRadius: 10, border: "1px solid oklch(1 0 0 / 8%)", background: toolSpend[tool.id] > 0 ? "oklch(0.620 0.230 250 / 3%)" : "transparent" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "var(--foreground)" }}>{tool.name}</div>
                        <div style={{ fontSize: 11, color: "oklch(0.550 0.012 250)" }}>{tool.description}</div>
                      </div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: toolSpend[tool.id] > 0 ? "oklch(0.720 0.180 250)" : "oklch(0.550 0.012 250)", minWidth: 100, textAlign: "right" }}>
                        {fmt(toolSpend[tool.id], currency)}<span style={{ fontSize: 11, fontWeight: 500 }}>/yr</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={tool.highGBP}
                      step={1000}
                      value={toolSpend[tool.id]}
                      onChange={e => setToolSpend(prev => ({ ...prev, [tool.id]: Number(e.target.value) }))}
                      style={sliderStyle}
                    />
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "oklch(0.500 0.012 250)", marginTop: 2 }}>
                      <span>{fmt(0, currency)}</span>
                      <span>{fmt(tool.highGBP, currency)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Team Details */}
            <div style={{ marginBottom: 24 }}>
              <h2 style={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.02em", marginBottom: 4 }}>
                <Users size={18} style={{ display: "inline", marginRight: 6, color: "oklch(0.650 0.200 145)" }} />
                Team Details
              </h2>
              <p style={{ fontSize: 13, color: "oklch(0.550 0.012 250)", marginBottom: 16 }}>
                Help us estimate productivity savings from platform consolidation.
              </p>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.550 0.012 250)", display: "block", marginBottom: 6 }}>Team Size (analysts)</label>
                  <input type="number" min={1} max={500} value={teamSize} onChange={e => setTeamSize(Number(e.target.value) || 1)} style={inputStyle} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.550 0.012 250)", display: "block", marginBottom: 6 }}>Avg. Analyst Salary ({CURRENCY_SYMBOLS[currency]}/yr)</label>
                  <input type="number" min={20000} max={200000} step={1000} value={Math.round(avgSalaryGBP * FX[currency])} onChange={e => setAvgSalaryGBP(Math.round((Number(e.target.value) || 20000) / FX[currency]))} style={inputStyle} />
                </div>
              </div>

              <div style={{ marginTop: 16 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.550 0.012 250)", display: "block", marginBottom: 6 }}>Hours/day spent on admin tasks (switching tools, copying data, formatting)</label>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <input type="range" min={0.5} max={6} step={0.5} value={hoursOnAdmin} onChange={e => setHoursOnAdmin(Number(e.target.value))} style={{ ...sliderStyle, flex: 1 }} />
                  <span style={{ fontSize: 16, fontWeight: 800, color: "oklch(0.720 0.180 250)", minWidth: 60 }}>{hoursOnAdmin} hrs</span>
                </div>
              </div>
            </div>
          </div>

          {/* ── RIGHT: Results ────────────────────────────────────────── */}
          <div style={{ position: "sticky", top: 24 }}>

            {/* Summary Card */}
            <div style={{
              padding: "28px 24px", borderRadius: 16,
              background: "linear-gradient(135deg, oklch(0.200 0.040 250), oklch(0.150 0.030 250))",
              border: "1px solid oklch(1 0 0 / 8%)", marginBottom: 20
            }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "oklch(0.650 0.200 145)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 16 }}>
                Your Estimated Annual Savings
              </div>

              <div style={{ fontSize: 48, fontWeight: 900, color: "oklch(0.720 0.180 250)", letterSpacing: "-0.04em", lineHeight: 1 }}>
                {fmt(Math.max(0, results.totalAnnualBenefit), currency)}
              </div>
              <div style={{ fontSize: 14, color: "oklch(0.700 0.010 250)", marginTop: 4, marginBottom: 24 }}>
                total annual benefit ({results.roiPct > 0 ? `${results.roiPct}% ROI` : "—"})
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div style={{ padding: "14px 12px", borderRadius: 10, background: "oklch(1 0 0 / 5%)" }}>
                  <div style={{ fontSize: 10, color: "oklch(0.650 0.010 250)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Tool Cost Savings</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: results.toolSavings > 0 ? "oklch(0.650 0.200 145)" : "oklch(0.650 0.200 25)" }}>
                    {results.toolSavings > 0 ? fmt(results.toolSavings, currency) : fmt(Math.abs(results.toolSavings), currency)}
                  </div>
                  <div style={{ fontSize: 11, color: "oklch(0.600 0.010 250)" }}>
                    {results.savingsPct > 0 ? `${results.savingsPct}% reduction` : "Upgrade investment"}
                  </div>
                </div>
                <div style={{ padding: "14px 12px", borderRadius: 10, background: "oklch(1 0 0 / 5%)" }}>
                  <div style={{ fontSize: 10, color: "oklch(0.650 0.010 250)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Productivity Gains</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: "oklch(0.650 0.200 145)" }}>
                    {fmt(results.annualProductivitySaving, currency)}
                  </div>
                  <div style={{ fontSize: 11, color: "oklch(0.600 0.010 250)" }}>
                    {results.hoursRecovered} hrs/day recovered per analyst
                  </div>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginTop: 12 }}>
                <div style={{ padding: "12px", borderRadius: 10, background: "oklch(1 0 0 / 5%)", textAlign: "center" }}>
                  <div style={{ fontSize: 10, color: "oklch(0.650 0.010 250)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Payback</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "oklch(0.950 0 0)" }}>{results.paybackMonths > 0 ? `${results.paybackMonths} mo` : "—"}</div>
                </div>
                <div style={{ padding: "12px", borderRadius: 10, background: "oklch(1 0 0 / 5%)", textAlign: "center" }}>
                  <div style={{ fontSize: 10, color: "oklch(0.650 0.010 250)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Effective/Seat</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "oklch(0.950 0 0)" }}>{fmt(results.effectivePerSeat, currency)}<span style={{ fontSize: 10, fontWeight: 500 }}>/mo</span></div>
                </div>
                <div style={{ padding: "12px", borderRadius: 10, background: "oklch(1 0 0 / 5%)", textAlign: "center" }}>
                  <div style={{ fontSize: 10, color: "oklch(0.650 0.010 250)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Current/Seat</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "oklch(0.650 0.200 25)", textDecoration: "line-through", opacity: 0.7 }}>{fmt(results.currentPerSeat, currency)}<span style={{ fontSize: 10, fontWeight: 500 }}>/mo</span></div>
                </div>
              </div>
            </div>

            {/* Recommended Tier */}
            <div style={{
              padding: "20px 24px", borderRadius: 12,
              border: "1px solid oklch(0.620 0.230 250 / 20%)",
              background: "oklch(0.620 0.230 250 / 5%)", marginBottom: 20
            }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "oklch(0.550 0.012 250)", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 8 }}>Recommended Tier</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: "var(--foreground)", marginBottom: 4 }}>{results.recommendedTier.name}</div>
              <div style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", marginBottom: 12 }}>{results.recommendedTier.label}</div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                <span style={{ fontSize: 28, fontWeight: 900, color: "oklch(0.720 0.180 250)" }}>{fmt(Math.round(results.recommendedTier.annualGBP / 12), currency)}</span>
                <span style={{ fontSize: 13, color: "oklch(0.620 0.012 250)" }}>/month</span>
                <span style={{ fontSize: 12, color: "oklch(0.550 0.012 250)", marginLeft: 8 }}>({fmt(results.recommendedTier.annualGBP, currency)}/year)</span>
              </div>
            </div>

            {/* Comparison Bar */}
            <div style={{ padding: "20px 24px", borderRadius: 12, border: "1px solid oklch(1 0 0 / 8%)", marginBottom: 20 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.550 0.012 250)", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.04em" }}>Annual Cost Comparison</div>
              <div style={{ marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                  <span style={{ color: "oklch(0.620 0.012 250)" }}>Current Tools</span>
                  <span style={{ fontWeight: 700, color: "oklch(0.650 0.200 25)" }}>{fmt(results.totalCurrentSpend, currency)}</span>
                </div>
                <div style={{ height: 8, borderRadius: 4, background: "oklch(0.650 0.200 25 / 20%)", overflow: "hidden" }}>
                  <div style={{ height: "100%", borderRadius: 4, background: "oklch(0.650 0.200 25)", width: "100%" }} />
                </div>
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                  <span style={{ color: "oklch(0.620 0.012 250)" }}>TriveraCore {results.recommendedTier.name}</span>
                  <span style={{ fontWeight: 700, color: "oklch(0.650 0.200 145)" }}>{fmt(results.triveraCost, currency)}</span>
                </div>
                <div style={{ height: 8, borderRadius: 4, background: "oklch(0.650 0.200 145 / 20%)", overflow: "hidden" }}>
                  <div style={{
                    height: "100%", borderRadius: 4, background: "oklch(0.650 0.200 145)",
                    width: results.totalCurrentSpend > 0 ? `${Math.min(100, Math.round((results.triveraCost / results.totalCurrentSpend) * 100))}%` : "0%"
                  }} />
                </div>
              </div>
            </div>

            {/* CTAs */}
            <div style={{ display: "flex", gap: 10 }}>
              <Button asChild size="lg" style={{ flex: 1, background: "oklch(0.620 0.230 250)", color: "#fff", fontWeight: 700, borderRadius: 10 }}>
                <a href="/pricing">View Full Pricing <ArrowRight size={16} style={{ marginLeft: 6 }} /></a>
              </Button>
              <Button asChild variant="outline" size="lg" style={{ flex: 1, borderColor: "oklch(1 0 0 / 15%)", fontWeight: 600, borderRadius: 10 }}>
                <a href="/white-paper">Download White Paper</a>
              </Button>
            </div>
          </div>
        </div>

        {/* ── Methodology Note ────────────────────────────────────────── */}
        <div style={{ marginTop: 56, padding: "24px 28px", borderRadius: 12, border: "1px solid oklch(1 0 0 / 6%)", background: "oklch(0.980 0 0)" }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.550 0.012 250)", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.04em" }}>Methodology</h3>
          <p style={{ fontSize: 13, color: "oklch(0.550 0.012 250)", lineHeight: 1.7 }}>
            <strong>Tool cost savings</strong> are calculated as the difference between your current annual spend and the recommended TriveraCore tier.
            <strong> Productivity savings</strong> assume a 75% reduction in administrative overhead (tool switching, data copying, report formatting) based on measured outcomes from early adopters.
            The hourly cost is derived from the average analyst salary divided by 2,080 annual working hours, applied across your team size and 260 working days per year.
            All figures are estimates — actual savings may vary based on implementation scope and workflow complexity.
            Tool cost benchmarks are based on publicly available pricing and industry surveys as of Q1 2026.
          </p>
        </div>
      </div>

      {/* ── Footer ────────────────────────────────────────────────────── */}
      <footer style={{ borderTop: "1px solid oklch(1 0 0 / 6%)", padding: "24px 40px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 12, color: "oklch(0.500 0.010 250)" }}>© 2026 TriveraCore. All rights reserved.</div>
        <div style={{ display: "flex", gap: 20 }}>
          <a href="/pricing" style={{ fontSize: 12, color: "oklch(0.500 0.010 250)", textDecoration: "none" }}>Pricing</a>
          <a href="/compare" style={{ fontSize: 12, color: "oklch(0.500 0.010 250)", textDecoration: "none" }}>Compare</a>
          <a href="/case-studies" style={{ fontSize: 12, color: "oklch(0.500 0.010 250)", textDecoration: "none" }}>Case Studies</a>
          <a href="/white-paper" style={{ fontSize: 12, color: "oklch(0.500 0.010 250)", textDecoration: "none" }}>White Paper</a>
        </div>
      </footer>
    </div>
  );
}
