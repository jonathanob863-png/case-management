/**
 * stripeProducts.ts — Centralised product and pricing definitions
 * ─────────────────────────────────────────────────────────────────
 * Single source of truth for all TriveraCore subscription plans.
 *
 * Pricing model: Flat site license (unlimited users within the org)
 * Currency: GBP (pence)
 *
 * Value-based pricing — TriveraCore replaces an entire enterprise
 * tool stack at 20-30% savings vs buying each tool separately:
 *
 *   Small team stack (OSINT + Case Mgmt):
 *     Dataminr + Kaseware ≈ £11K/mo → TriveraCore Professional £8,500/mo (23% saving)
 *
 *   Mid-size ops (OSINT + Case Mgmt + GRC + Compliance):
 *     Dataminr + Kaseware + ServiceNow GRC + World-Check ≈ £29K/mo
 *     → TriveraCore Enterprise £21,500/mo (26% saving)
 *
 *   Full enterprise (all of above + due diligence + screening + AI):
 *     Full stack ≈ £62K/mo → TriveraCore Intelligence £45,000/mo (27% saving)
 */

export interface Plan {
  id: string;
  name: string;
  tagline: string;
  description: string;
  monthlyPricePence: number | null;  // monthly flat license in pence (null = contact sales)
  annualPricePence: number | null;   // annual billing per month in pence (null = contact sales)
  replacesValue: string;             // what the equivalent tool stack costs
  savingsPercent: string;            // savings vs buying separately
  features: string[];
  highlighted?: boolean;
  cta: string;
}

export const PLANS: Plan[] = [
  {
    id: "professional",
    name: "Professional",
    tagline: "Core intelligence & case management",
    description:
      "Case management, task tracking, compliance essentials, and OSINT feeds — everything a growing intelligence team needs in one platform. Unlimited users.",
    monthlyPricePence: 850000,       // £8,500/mo
    annualPricePence: 708000,        // £7,080/mo billed annually (~£85K/yr)
    replacesValue: "~£11,000/mo",
    savingsPercent: "23%",
    features: [
      "Unlimited analyst seats",
      "Case Management System (CMS)",
      "Task & Delivery Dashboard",
      "Analyst Portal & My Portal",
      "Team Workload Management",
      "Hours & Capacity Tracking",
      "PTO Calendar with regional holidays",
      "SOP Library & Help Centre",
      "Basic reporting & weekly recaps",
      "Email notifications & SLA alerts",
      "5 compliance frameworks",
      "Standard support (24h SLA)",
    ],
    cta: "Start Free Trial",
  },
  {
    id: "enterprise",
    name: "Enterprise",
    tagline: "Full-spectrum operations platform",
    description:
      "All 10 workspaces, 198 compliance controls, AI-powered automation, advanced investigation tools, and regulatory monitoring. Replaces your entire GRC + OSINT + case management stack.",
    monthlyPricePence: 2150000,      // £21,500/mo
    annualPricePence: 1790000,       // £17,900/mo billed annually (~£215K/yr)
    replacesValue: "~£29,000/mo",
    savingsPercent: "26%",
    highlighted: true,
    features: [
      "Everything in Professional, plus:",
      "All 10 operational workspaces",
      "198 compliance controls (ISO 27001, DORA, NIST CSF, SOX, ITIL, SOC 2)",
      "AI Writing Assistant & Weekly Recap Generator",
      "OSINT / RSS intelligence feeds with geo-mapping",
      "Regulatory Monitor with AI analysis",
      "Sanctions screening & PEP checks",
      "Background investigations & due diligence",
      "Stakeholder portal",
      "SOM Performance Dashboard",
      "GDPR compliance suite",
      "Detection engine & SIEM integration",
      "Google Slides export",
      "Custom branding",
      "Priority support (8h SLA)",
    ],
    cta: "Start Free Trial",
  },
  {
    id: "intelligence",
    name: "Intelligence",
    tagline: "Enterprise-grade intelligence at scale",
    description:
      "Full AI analyst suite, advanced automation, API access, dedicated support, and on-premise deployment option. For organisations running large-scale intelligence operations.",
    monthlyPricePence: 4500000,      // £45,000/mo
    annualPricePence: 3750000,       // £37,500/mo billed annually (~£450K/yr)
    replacesValue: "~£62,000/mo",
    savingsPercent: "27%",
    features: [
      "Everything in Enterprise, plus:",
      "Full AI Analyst suite (L1 + L2 + L3)",
      "PEP rescreen automation (scheduled)",
      "Sanctions refresh automation",
      "AI Governance framework",
      "Supply chain risk module",
      "Executive protection module",
      "Advanced audit logging",
      "Full API access & webhooks",
      "Custom integrations & SOAR connectors",
      "Dedicated Customer Success Manager",
      "99.9% uptime SLA",
      "On-premise deployment option",
    ],
    cta: "Contact Sales",
  },
];

/** Annual Contract Value examples for sales team reference */
export const ACV_EXAMPLES = {
  professional_annual: 708000 * 12,       // ~£850K/yr
  enterprise_annual: 1790000 * 12,        // ~£2.15M/yr
  intelligence_annual: 3750000 * 12,      // ~£4.5M/yr
} as const;

/** Competitor stack cost comparison (for sales collateral) */
export const COMPETITOR_STACK_COST = {
  osint_case_mgmt: {
    tools: "Dataminr + Kaseware",
    annualCost: "~£132K/yr",
    triveracore: "Professional — £85K/yr (annual)",
    saving: "23%",
  },
  full_grc_stack: {
    tools: "Dataminr + Kaseware + ServiceNow GRC + World-Check",
    annualCost: "~£348K/yr",
    triveracore: "Enterprise — £215K/yr (annual)",
    saving: "26%",
  },
  enterprise_full_stack: {
    tools: "Dataminr + Kaseware + ServiceNow/Archer + Recorded Future + World-Check + custom integrations",
    annualCost: "~£744K/yr",
    triveracore: "Intelligence — £450K/yr (annual)",
    saving: "27%",
  },
} as const;
