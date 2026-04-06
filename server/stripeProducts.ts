/**
 * stripeProducts.ts — Centralised product and pricing definitions
 * ─────────────────────────────────────────────────────────────────
 * Single source of truth for all TriveraCore subscription plans
 * and add-on modules. Prices are in pence (GBP).
 */

export interface Plan {
  id: string;
  name: string;
  description: string;
  monthlyPricePence: number;   // price in pence for monthly billing
  annualPricePence: number;    // price in pence for annual billing (per month equivalent)
  seats: number;
  features: string[];
}

export interface Addon {
  id: string;
  name: string;
  description: string;
  monthlyPricePence: number;
}

export const PLANS: Plan[] = [
  {
    id: "starter",
    name: "TriveraCore Starter",
    description: "Essential compliance and case management for small teams",
    monthlyPricePence: 49900,    // £499/month
    annualPricePence: 41900,     // £419/month billed annually (£5,028/year)
    seats: 10,
    features: [
      "Case Management System (CMS)",
      "Task & Delivery Dashboard",
      "Analyst Portal",
      "PTO Calendar with regional holidays",
      "Hours & Capacity Tracking",
      "SOP Library",
      "Basic Reporting",
      "Email Notifications",
      "Help Centre & Knowledge Base",
    ],
  },
  {
    id: "professional",
    name: "TriveraCore Professional",
    description: "Full-featured compliance operations platform for growing teams",
    monthlyPricePence: 129900,   // £1,299/month
    annualPricePence: 109900,    // £1,099/month billed annually (£13,188/year)
    seats: 50,
    features: [
      "Everything in Starter, plus:",
      "SOM Performance Dashboard",
      "Compliance Workspace (ISO 27001, DORA, SOC 2, NIST)",
      "AI Writing Assistant",
      "AI Governance Framework",
      "GDPR Compliance Suite",
      "Regulatory Monitor with RSS Intelligence",
      "Sanctions Screening & PEP Checks",
      "Background Investigations",
      "Stakeholder Portal",
      "Weekly Recap Generator with Google Slides export",
      "Detection Engine & SIEM Integration",
      "Custom Dashboard Builder",
      "API Access & Webhooks",
      "Priority Support",
    ],
  },
];

export const ADDONS: Addon[] = [
  {
    id: "ai-analysts",
    name: "AI Analyst Copilot",
    description: "AI-powered case analysis, risk scoring, and recommendation engine",
    monthlyPricePence: 29900,  // £299/month
  },
  {
    id: "osint-suite",
    name: "OSINT Investigation Suite",
    description: "Digital footprint analysis, corporate registry lookups, and open-source intelligence",
    monthlyPricePence: 19900,  // £199/month
  },
  {
    id: "supply-chain",
    name: "Supply Chain Risk Module",
    description: "Third-party risk assessment, vendor monitoring, and supply chain compliance",
    monthlyPricePence: 14900,  // £149/month
  },
  {
    id: "training-lms",
    name: "Training & Certification LMS",
    description: "Compliance training courses, quizzes, and certification tracking",
    monthlyPricePence: 9900,   // £99/month
  },
];
