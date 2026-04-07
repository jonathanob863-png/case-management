/**
 * Partners.tsx — Public partner programme page with 3 tiers,
 * commission/revenue structure, benefits, and application form.
 */
import { useState } from "react";
import {
  Handshake, TrendingUp, Globe, Shield, Users, Zap,
  ChevronRight, ArrowRight, Loader2, CheckCircle2,
  Building2, Award, BarChart2, Layers, BookOpen, HeadphonesIcon
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

/* ─── Partner Tiers ──────────────────────────────────────────────────────── */
const TIERS = [
  {
    id: "referral" as const,
    name: "Referral Partner",
    tagline: "Earn commission for every qualified introduction",
    commission: "15%",
    commissionLabel: "recurring commission",
    revenueExample: "A single Enterprise referral = £3,225/mo recurring (£38,700/yr)",
    color: "#22c55e",
    icon: Handshake,
    benefits: [
      "15% recurring commission on referred client revenue",
      "No minimum commitment or sales targets",
      "Dedicated partner portal with lead tracking",
      "Co-branded marketing materials",
      "Quarterly commission payouts",
      "Partner certification badge",
    ],
    idealFor: "Consultants, advisors, and industry contacts who can make warm introductions to security and compliance teams.",
  },
  {
    id: "reseller" as const,
    name: "Reseller Partner",
    tagline: "Sell TriveraCore with your own pricing and bundled services",
    commission: "25%",
    commissionLabel: "margin on all sales",
    revenueExample: "Reselling 5 Enterprise licences = £16,125/mo margin (£193,500/yr)",
    color: "#3b82f6",
    icon: TrendingUp,
    benefits: [
      "25% margin on all client subscriptions",
      "Set your own pricing (above floor price)",
      "White-label sales deck and proposal templates",
      "Priority technical support channel",
      "Joint go-to-market planning",
      "Quarterly business reviews with TriveraCore team",
      "Early access to new features and beta programmes",
      "NFR (Not-for-Resale) licence for internal use",
    ],
    idealFor: "Security consultancies, MSSPs, and technology resellers who want to bundle TriveraCore with their own services.",
  },
  {
    id: "white_label" as const,
    name: "White-Label / OEM",
    tagline: "Deploy TriveraCore under your own brand",
    commission: "Custom",
    commissionLabel: "negotiated revenue share",
    revenueExample: "Multi-tenant deployment with your branding, your clients, your pricing",
    color: "#a855f7",
    icon: Layers,
    benefits: [
      "Full white-label branding (logo, colours, domain)",
      "Multi-tenant deployment under your infrastructure",
      "Custom module selection per client",
      "API access for deep integration",
      "Dedicated engineering support",
      "Custom SLA and uptime guarantees",
      "Volume-based pricing with floor negotiation",
      "Joint product roadmap input",
      "Co-development opportunities",
    ],
    idealFor: "Large consultancies, managed security providers, and technology companies who want to offer TriveraCore as their own product.",
  },
];

const REVENUE_PROJECTIONS = [
  { tier: "Referral", clients5: "£16,125/mo", clients10: "£32,250/mo", clients20: "£64,500/mo", annual20: "£774,000/yr" },
  { tier: "Reseller", clients5: "£26,875/mo", clients10: "£53,750/mo", clients20: "£107,500/mo", annual20: "£1,290,000/yr" },
  { tier: "White-Label", clients5: "Custom", clients10: "Custom", clients20: "Custom", annual20: "Negotiated" },
];

const PARTNER_BENEFITS = [
  { icon: BookOpen, title: "Sales Enablement", desc: "Complete sales toolkit — battle cards, ROI calculators, case studies, and objection handling guides." },
  { icon: HeadphonesIcon, title: "Dedicated Support", desc: "Priority partner support channel with <4hr response SLA and named partner manager." },
  { icon: Award, title: "Certification Programme", desc: "Structured training and certification for your team — platform, sales, and technical tracks." },
  { icon: Globe, title: "Market Development", desc: "Joint marketing campaigns, webinars, and event sponsorship opportunities in your region." },
  { icon: Shield, title: "Deal Protection", desc: "Registered deal protection ensures your pipeline is secure. No channel conflict." },
  { icon: BarChart2, title: "Partner Portal", desc: "Real-time dashboard tracking leads, deals, commissions, and client health scores." },
];

/* ─── Component ──────────────────────────────────────────────────────────── */
export default function Partners() {
  const [selectedTier, setSelectedTier] = useState<"referral" | "reseller" | "white_label">("reseller");
  const [form, setForm] = useState({
    companyName: "", contactName: "", email: "", phone: "",
    website: "", companySize: "", regions: "", existingClients: "", message: "",
  });
  const [submitted, setSubmitted] = useState(false);

  const applyMut = trpc.partners.submitApplication.useMutation({
    onSuccess: () => { setSubmitted(true); toast.success("Application submitted — we'll be in touch within 48 hours."); },
    onError: (e) => toast.error(e.message || "Failed to submit. Please try again."),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.companyName || !form.contactName || !form.email) {
      toast.error("Please fill in company name, contact name, and email.");
      return;
    }
    applyMut.mutate({ ...form, partnerTier: selectedTier });
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(p => ({ ...p, [k]: e.target.value }));

  return (
    <div style={{ minHeight: "100vh", background: "oklch(0.13 0.015 250)", color: "oklch(0.92 0.01 250)" }}>
      {/* ─── Nav ──────────────────────────────────────────────────────── */}
      <nav style={{ borderBottom: "1px solid oklch(1 0 0 / 7%)", padding: "16px 40px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <a href="/" style={{ textDecoration: "none" }}>
          <span style={{ fontFamily: "Inter, sans-serif", fontWeight: 700, fontSize: 15, letterSpacing: 2, color: "oklch(0.75 0.18 155)" }}>TRIVERACORE</span>
        </a>
        <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
          <a href="/" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Platform</a>
          <a href="/pricing" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Pricing</a>
          <a href="/compare" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Compare</a>
          <a href="/partners" style={{ fontSize: 13, color: "var(--foreground)", textDecoration: "none", fontWeight: 600 }}>Partners</a>
          <a href="/hub" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Sign In</a>
        </div>
      </nav>

      {/* ─── Hero ─────────────────────────────────────────────────────── */}
      <section style={{ textAlign: "center", padding: "80px 24px 48px" }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "oklch(0.75 0.18 155 / 12%)", border: "1px solid oklch(0.75 0.18 155 / 25%)", borderRadius: 24, padding: "6px 16px", marginBottom: 24 }}>
          <Handshake size={14} style={{ color: "oklch(0.75 0.18 155)" }} />
          <span style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.75 0.18 155)", letterSpacing: 1 }}>PARTNER PROGRAMME</span>
        </div>
        <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "clamp(32px, 5vw, 56px)", fontWeight: 700, lineHeight: 1.15, marginBottom: 20 }}>
          Grow Your Business<br />
          <span style={{ color: "oklch(0.75 0.18 155)" }}>With TriveraCore</span>
        </h1>
        <p style={{ fontSize: 18, color: "oklch(0.65 0.01 250)", maxWidth: 640, margin: "0 auto 32px", lineHeight: 1.6 }}>
          Join our partner ecosystem and unlock recurring revenue by bringing unified intelligence, investigations, and compliance capabilities to your clients.
        </p>
        <div style={{ display: "flex", gap: 32, justifyContent: "center", flexWrap: "wrap" }}>
          {[
            { val: "15–25%", label: "Recurring Commission" },
            { val: "£774K+", label: "Annual Partner Revenue" },
            { val: "3", label: "Partner Tiers" },
            { val: "48hr", label: "Application Review" },
          ].map(s => (
            <div key={s.label} style={{ textAlign: "center" }}>
              <div style={{ fontSize: 28, fontWeight: 800, fontFamily: "'Playfair Display', serif", color: "oklch(0.75 0.18 155)" }}>{s.val}</div>
              <div style={{ fontSize: 12, color: "oklch(0.55 0.01 250)", letterSpacing: 1, textTransform: "uppercase", marginTop: 4 }}>{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Partner Tiers ────────────────────────────────────────────── */}
      <section style={{ maxWidth: 1100, margin: "0 auto", padding: "48px 24px" }}>
        <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 32, fontWeight: 700, textAlign: "center", marginBottom: 8 }}>
          Choose Your Partnership Level
        </h2>
        <p style={{ textAlign: "center", color: "oklch(0.60 0.01 250)", marginBottom: 40, fontSize: 15 }}>
          Each tier is designed for a different type of partner — from individual consultants to enterprise technology companies.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 24 }}>
          {TIERS.map(tier => {
            const Icon = tier.icon;
            const isSelected = selectedTier === tier.id;
            return (
              <div
                key={tier.id}
                onClick={() => setSelectedTier(tier.id)}
                style={{
                  background: isSelected ? `oklch(0.17 0.02 250)` : "oklch(0.15 0.015 250)",
                  border: isSelected ? `2px solid ${tier.color}` : "1px solid oklch(1 0 0 / 8%)",
                  borderRadius: 12, padding: 28, cursor: "pointer",
                  transition: "border-color 0.2s",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 10, background: `${tier.color}20`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Icon size={20} style={{ color: tier.color }} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>{tier.name}</div>
                    <div style={{ fontSize: 12, color: "oklch(0.55 0.01 250)" }}>{tier.tagline}</div>
                  </div>
                </div>

                <div style={{ textAlign: "center", padding: "20px 0", borderTop: "1px solid oklch(1 0 0 / 6%)", borderBottom: "1px solid oklch(1 0 0 / 6%)", marginBottom: 16 }}>
                  <div style={{ fontSize: 36, fontWeight: 800, fontFamily: "'Playfair Display', serif", color: tier.color }}>{tier.commission}</div>
                  <div style={{ fontSize: 13, color: "oklch(0.55 0.01 250)" }}>{tier.commissionLabel}</div>
                  <div style={{ fontSize: 12, color: "oklch(0.50 0.01 250)", marginTop: 8, fontStyle: "italic" }}>{tier.revenueExample}</div>
                </div>

                <div style={{ marginBottom: 16 }}>
                  {tier.benefits.map((b, i) => (
                    <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", marginBottom: 8 }}>
                      <CheckCircle2 size={14} style={{ color: tier.color, marginTop: 3, flexShrink: 0 }} />
                      <span style={{ fontSize: 13, color: "oklch(0.72 0.01 250)", lineHeight: 1.4 }}>{b}</span>
                    </div>
                  ))}
                </div>

                <div style={{ fontSize: 12, color: "oklch(0.50 0.01 250)", padding: "12px 0 0", borderTop: "1px solid oklch(1 0 0 / 6%)" }}>
                  <strong style={{ color: "oklch(0.65 0.01 250)" }}>Ideal for:</strong> {tier.idealFor}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ─── Revenue Projections ──────────────────────────────────────── */}
      <section style={{ maxWidth: 900, margin: "0 auto", padding: "48px 24px" }}>
        <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 28, fontWeight: 700, textAlign: "center", marginBottom: 8 }}>
          Revenue Potential
        </h2>
        <p style={{ textAlign: "center", color: "oklch(0.60 0.01 250)", marginBottom: 32, fontSize: 14 }}>
          Based on Enterprise tier referrals (£21,500/mo per client). Actual earnings vary by tier and client mix.
        </p>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr style={{ borderBottom: "1px solid oklch(1 0 0 / 10%)" }}>
                <th style={{ textAlign: "left", padding: "12px 16px", color: "oklch(0.55 0.01 250)", fontWeight: 600, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" }}>Partner Tier</th>
                <th style={{ textAlign: "right", padding: "12px 16px", color: "oklch(0.55 0.01 250)", fontWeight: 600, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" }}>5 Clients</th>
                <th style={{ textAlign: "right", padding: "12px 16px", color: "oklch(0.55 0.01 250)", fontWeight: 600, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" }}>10 Clients</th>
                <th style={{ textAlign: "right", padding: "12px 16px", color: "oklch(0.55 0.01 250)", fontWeight: 600, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" }}>20 Clients</th>
                <th style={{ textAlign: "right", padding: "12px 16px", color: "oklch(0.55 0.01 250)", fontWeight: 600, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" }}>Annual (20)</th>
              </tr>
            </thead>
            <tbody>
              {REVENUE_PROJECTIONS.map((r, i) => (
                <tr key={r.tier} style={{ borderBottom: "1px solid oklch(1 0 0 / 6%)", background: i % 2 === 0 ? "oklch(0.15 0.015 250)" : "transparent" }}>
                  <td style={{ padding: "12px 16px", fontWeight: 600 }}>{r.tier}</td>
                  <td style={{ padding: "12px 16px", textAlign: "right", color: "oklch(0.75 0.18 155)" }}>{r.clients5}</td>
                  <td style={{ padding: "12px 16px", textAlign: "right", color: "oklch(0.75 0.18 155)" }}>{r.clients10}</td>
                  <td style={{ padding: "12px 16px", textAlign: "right", color: "oklch(0.75 0.18 155)" }}>{r.clients20}</td>
                  <td style={{ padding: "12px 16px", textAlign: "right", fontWeight: 700, color: "oklch(0.85 0.18 155)" }}>{r.annual20}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p style={{ fontSize: 11, color: "oklch(0.45 0.01 250)", textAlign: "center", marginTop: 12 }}>
          Projections assume Enterprise tier clients at £21,500/mo. Professional and Intelligence tier clients will adjust figures accordingly.
        </p>
      </section>

      {/* ─── Partner Benefits ─────────────────────────────────────────── */}
      <section style={{ maxWidth: 1000, margin: "0 auto", padding: "48px 24px" }}>
        <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 28, fontWeight: 700, textAlign: "center", marginBottom: 32 }}>
          What Every Partner Gets
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 20 }}>
          {PARTNER_BENEFITS.map(b => {
            const Icon = b.icon;
            return (
              <div key={b.title} style={{ background: "oklch(0.15 0.015 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: 24 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                  <Icon size={18} style={{ color: "oklch(0.75 0.18 155)" }} />
                  <span style={{ fontWeight: 700, fontSize: 15 }}>{b.title}</span>
                </div>
                <p style={{ fontSize: 13, color: "oklch(0.62 0.01 250)", lineHeight: 1.5, margin: 0 }}>{b.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ─── Application Form ─────────────────────────────────────────── */}
      <section style={{ maxWidth: 700, margin: "0 auto", padding: "48px 24px 80px" }}>
        <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 28, fontWeight: 700, textAlign: "center", marginBottom: 8 }}>
          Apply to Join
        </h2>
        <p style={{ textAlign: "center", color: "oklch(0.60 0.01 250)", marginBottom: 32, fontSize: 14 }}>
          Tell us about your company and we'll review your application within 48 hours.
        </p>

        {submitted ? (
          <div style={{ textAlign: "center", padding: 48, background: "oklch(0.15 0.015 250)", borderRadius: 12, border: "1px solid oklch(0.75 0.18 155 / 30%)" }}>
            <CheckCircle2 size={48} style={{ color: "oklch(0.75 0.18 155)", marginBottom: 16 }} />
            <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Application Received</h3>
            <p style={{ color: "oklch(0.62 0.01 250)", fontSize: 14 }}>
              Thank you for your interest. Our partnerships team will review your application and respond within 48 hours.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: "grid", gap: 16 }}>
            {/* Tier selection */}
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.70 0.01 250)", marginBottom: 6, display: "block" }}>
                Partnership Tier *
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                {TIERS.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTier(t.id)}
                    style={{
                      flex: 1, padding: "10px 8px", borderRadius: 8, fontSize: 13, fontWeight: 600,
                      background: selectedTier === t.id ? `${t.color}20` : "oklch(0.17 0.02 250)",
                      border: selectedTier === t.id ? `2px solid ${t.color}` : "1px solid oklch(1 0 0 / 10%)",
                      color: selectedTier === t.id ? t.color : "oklch(0.65 0.01 250)",
                      cursor: "pointer",
                    }}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.70 0.01 250)", marginBottom: 6, display: "block" }}>Company Name *</label>
                <input value={form.companyName} onChange={set("companyName")} placeholder="Your company" required
                  style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid oklch(1 0 0 / 12%)", background: "oklch(0.17 0.02 250)", color: "oklch(0.90 0.01 250)", fontSize: 14, boxSizing: "border-box" }} />
              </div>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.70 0.01 250)", marginBottom: 6, display: "block" }}>Contact Name *</label>
                <input value={form.contactName} onChange={set("contactName")} placeholder="Your name" required
                  style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid oklch(1 0 0 / 12%)", background: "oklch(0.17 0.02 250)", color: "oklch(0.90 0.01 250)", fontSize: 14, boxSizing: "border-box" }} />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.70 0.01 250)", marginBottom: 6, display: "block" }}>Email *</label>
                <input value={form.email} onChange={set("email")} type="email" placeholder="partner@company.com" required
                  style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid oklch(1 0 0 / 12%)", background: "oklch(0.17 0.02 250)", color: "oklch(0.90 0.01 250)", fontSize: 14, boxSizing: "border-box" }} />
              </div>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.70 0.01 250)", marginBottom: 6, display: "block" }}>Phone</label>
                <input value={form.phone} onChange={set("phone")} placeholder="+44 7xxx xxx xxx"
                  style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid oklch(1 0 0 / 12%)", background: "oklch(0.17 0.02 250)", color: "oklch(0.90 0.01 250)", fontSize: 14, boxSizing: "border-box" }} />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.70 0.01 250)", marginBottom: 6, display: "block" }}>Website</label>
                <input value={form.website} onChange={set("website")} placeholder="https://yourcompany.com"
                  style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid oklch(1 0 0 / 12%)", background: "oklch(0.17 0.02 250)", color: "oklch(0.90 0.01 250)", fontSize: 14, boxSizing: "border-box" }} />
              </div>
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.70 0.01 250)", marginBottom: 6, display: "block" }}>Company Size</label>
                <select value={form.companySize} onChange={set("companySize")}
                  style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid oklch(1 0 0 / 12%)", background: "oklch(0.17 0.02 250)", color: "oklch(0.90 0.01 250)", fontSize: 14, boxSizing: "border-box" }}>
                  <option value="">Select size</option>
                  <option value="1-10">1–10 employees</option>
                  <option value="11-50">11–50 employees</option>
                  <option value="51-200">51–200 employees</option>
                  <option value="201-500">201–500 employees</option>
                  <option value="500+">500+ employees</option>
                </select>
              </div>
            </div>

            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.70 0.01 250)", marginBottom: 6, display: "block" }}>Target Regions</label>
              <input value={form.regions} onChange={set("regions")} placeholder="e.g., UK, EMEA, Middle East, APAC"
                style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid oklch(1 0 0 / 12%)", background: "oklch(0.17 0.02 250)", color: "oklch(0.90 0.01 250)", fontSize: 14, boxSizing: "border-box" }} />
            </div>

            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.70 0.01 250)", marginBottom: 6, display: "block" }}>Existing Client Base</label>
              <textarea value={form.existingClients} onChange={set("existingClients")} rows={2}
                placeholder="Describe your current client base and the sectors you serve"
                style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid oklch(1 0 0 / 12%)", background: "oklch(0.17 0.02 250)", color: "oklch(0.90 0.01 250)", fontSize: 14, resize: "vertical", boxSizing: "border-box" }} />
            </div>

            <div>
              <label style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.70 0.01 250)", marginBottom: 6, display: "block" }}>Additional Message</label>
              <textarea value={form.message} onChange={set("message")} rows={3}
                placeholder="Tell us about your partnership goals and how you'd like to work together"
                style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid oklch(1 0 0 / 12%)", background: "oklch(0.17 0.02 250)", color: "oklch(0.90 0.01 250)", fontSize: 14, resize: "vertical", boxSizing: "border-box" }} />
            </div>

            <Button type="submit" disabled={applyMut.isPending} style={{ width: "100%", padding: "14px 0", fontSize: 15, fontWeight: 700, background: "oklch(0.75 0.18 155)", color: "#000", borderRadius: 10 }}>
              {applyMut.isPending ? <Loader2 className="animate-spin" size={18} /> : <>Submit Application <ArrowRight size={16} style={{ marginLeft: 8 }} /></>}
            </Button>
          </form>
        )}
      </section>

      {/* ─── Footer CTA ───────────────────────────────────────────────── */}
      <section style={{ textAlign: "center", padding: "48px 24px 64px", borderTop: "1px solid oklch(1 0 0 / 6%)" }}>
        <p style={{ fontSize: 13, color: "oklch(0.50 0.01 250)", marginBottom: 8 }}>
          Questions about the partner programme?
        </p>
        <div style={{ display: "flex", gap: 16, justifyContent: "center", flexWrap: "wrap" }}>
          <a href="/pricing" style={{ fontSize: 13, color: "oklch(0.75 0.18 155)", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}>
            View Pricing <ChevronRight size={14} />
          </a>
          <a href="/case-studies" style={{ fontSize: 13, color: "oklch(0.75 0.18 155)", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}>
            Case Studies <ChevronRight size={14} />
          </a>
          <a href="/book-demo" style={{ fontSize: 13, color: "oklch(0.75 0.18 155)", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}>
            Book a Demo <ChevronRight size={14} />
          </a>
          <a href="/white-paper" style={{ fontSize: 13, color: "oklch(0.75 0.18 155)", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 }}>
            White Paper <ChevronRight size={14} />
          </a>
        </div>
      </section>
    </div>
  );
}
