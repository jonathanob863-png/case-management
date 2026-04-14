/**
 * Faq.tsx — Public FAQ / Knowledge Base page for prospects.
 * Covers deployment, security, integrations, pricing, and support.
 */
import { useState } from "react";
import {
  HelpCircle, Shield, Cloud, Zap, CreditCard, Users,
  ChevronDown, ChevronRight, ArrowRight, Lock, Globe,
  Server, Clock, FileText, Headphones, Building2, Layers,
  BookOpen, Search, BarChart2
} from "lucide-react";
import { useLocation } from "wouter";

/* ─── FAQ Data ────────────────────────────────────────────────────────────── */

interface FaqItem {
  q: string;
  a: string;
}

interface FaqCategory {
  id: string;
  icon: React.ReactNode;
  title: string;
  desc: string;
  color: string;
  items: FaqItem[];
}

const FAQ_CATEGORIES: FaqCategory[] = [
  {
    id: "platform",
    icon: <Layers size={20} />,
    title: "Platform Overview",
    desc: "What TriveraCore is and how it works",
    color: "#059669",
    items: [
      {
        q: "What is TriveraCore?",
        a: "TriveraCore is a unified intelligence operations platform that combines continuous OSINT monitoring, case management, AI-guided investigations, executive protection, financial crime intelligence, compliance governance, and team operations into a single system. It replaces the need for separate enterprise tools — Dataminr for alerts, Kaseware for cases, ServiceNow for GRC, Recorded Future for threat intel, World-Check for screening — with one integrated platform where AI assistance, investigation playbooks, and OSINT enrichment are built into every workflow.",
      },
      {
        q: "Who is TriveraCore built for?",
        a: "TriveraCore serves corporate security teams, intelligence analysts, due diligence firms, compliance departments, executive protection units, financial crime teams, private investigators, insurance investigators, law enforcement, and consulting firms. Any organisation that needs to collect intelligence, investigate cases, and maintain compliance can benefit from the platform.",
      },
      {
        q: "How many workspaces does TriveraCore include?",
        a: "TriveraCore includes nine purpose-built workspaces plus persistent Case Management: RAZOR Intelligence for continuous OSINT monitoring with Sentinel AI classification and detection engine rules; Investigations for HR misconduct, supply chain risk, and background checks with AI-guided methodology playbooks; Executive Protection for digital footprint monitoring and risk scoring; Financial Intelligence for KYC/AML screening, cryptocurrency tracing, and MLRO reporting; Compliance & Governance for GDPR, ISO 27001, AI Red Teaming, and MCA/RCSA attestation; Project Dashboard for operational work; Operations & Team for workload, hours, PTO, and weekly recaps; Knowledge Base with SOP library, training modules, and AI-powered assistant; and Admin for multi-tenant management.",
      },
      {
        q: "What makes TriveraCore different from buying separate tools?",
        a: "Three things. First, data flows between workspaces — a RAZOR intelligence alert triggers a detection rule, which opens a case, which launches an AI-guided investigation playbook with automatic OSINT enrichment at each step, all without re-entering data. Second, you get a single audit trail across all activities. Third, you eliminate integration headaches, multiple vendor relationships, and the overhead of training teams on separate systems.",
      },
    ],
  },
  {
    id: "deployment",
    icon: <Cloud size={20} />,
    title: "Deployment & Setup",
    desc: "How to get started and go live",
    color: "#3b82f6",
    items: [
      {
        q: "How long does deployment take?",
        a: "Standard deployment takes 2–4 weeks. Week 1 covers environment setup, SSO configuration, and data migration planning. Week 2–3 focuses on workspace configuration, template customisation, and user role setup. Week 4 is user training and go-live support. For simpler deployments (under 20 users, no data migration), you can be operational in under 2 weeks.",
      },
      {
        q: "Is TriveraCore cloud-hosted or on-premise?",
        a: "TriveraCore is a cloud-native SaaS platform hosted on enterprise-grade infrastructure with multi-region availability across EMEA, APAC, and Americas. For organisations with strict data residency requirements, we offer dedicated tenancy with data stored in your preferred region. On-premise deployment is available on the Intelligence tier.",
      },
      {
        q: "What does the onboarding process look like?",
        a: "Onboarding follows a structured 4-phase approach: (1) Discovery — we map your current workflows and tool stack. (2) Configuration — we set up workspaces, templates, user roles, and integrations. (3) Training — role-based training for analysts, managers, and administrators using the built-in Knowledge Base and Training Centre. (4) Go-Live — supervised launch with dedicated support for the first 30 days.",
      },
      {
        q: "Can we migrate data from our existing tools?",
        a: "Yes. We provide migration support for common platforms including Kaseware, i2 Analyst's Notebook, Palantir, and custom databases. The migration process includes data mapping, validation, and parallel running to ensure nothing is lost. Historical cases, reports, and entity data can all be imported.",
      },
    ],
  },
  {
    id: "security",
    icon: <Shield size={20} />,
    title: "Security & Compliance",
    desc: "Data protection, encryption, and audit",
    color: "#8b5cf6",
    items: [
      {
        q: "How is data protected?",
        a: "TriveraCore uses end-to-end encryption (AES-256 at rest, TLS 1.3 in transit), multi-tenant isolation at the database level (every table has tenant scoping), role-based access control with 195+ audited event types, and automatic session management. An independent security audit covering 8 domains found 22 findings — all remediated before launch.",
      },
      {
        q: "Is TriveraCore GDPR compliant?",
        a: "Yes. TriveraCore includes a dedicated GDPR compliance workspace with data retention flagging, automatic archival on case closure, consent tracking, data subject access request (DSAR) management, and right-to-erasure workflows. Every piece of research can be flagged with regional data retention requirements.",
      },
      {
        q: "What compliance frameworks does TriveraCore support?",
        a: "The Compliance & Governance workspace supports GDPR data protection with case gating and auto-retention flagging, ISO 27001 audit tracking, AI model governance with Red Teaming across adversarial scenarios (prompt injection, bias, data leakage, jailbreak), and MCA/RCSA management control attestation. The platform also considers NIST, SOX, and ITIL frameworks for audit purposes.",
      },
      {
        q: "Do you support Single Sign-On (SSO)?",
        a: "Yes. TriveraCore supports SSO via OAuth 2.0 and can integrate with your existing identity provider (Azure AD, Okta, Google Workspace, etc.). Multi-factor authentication is supported, and the Admin workspace includes full Identity Governance (IAM/JML) capabilities for user lifecycle management.",
      },
    ],
  },
  {
    id: "integrations",
    icon: <Zap size={20} />,
    title: "Integrations",
    desc: "Connecting with your existing tools",
    color: "#f59e0b",
    items: [
      {
        q: "What integrations are available?",
        a: "TriveraCore integrates with Slack and Microsoft Teams for escalation alerts, email systems for notifications and report delivery, and Google Workspace for Slides export of weekly recaps. The RAZOR workspace monitors configurable feed sources with Sentinel AI classification. Investigation playbooks auto-query relevant OSINT APIs at each methodology step — domain intelligence, corporate registries, threat feeds, and cryptocurrency tracing are all built in. API access is available for custom integrations on Enterprise and Intelligence tiers.",
      },
      {
        q: "Can TriveraCore connect to our existing case management system?",
        a: "TriveraCore is designed to replace your existing case management system, not sit alongside it. However, during migration we can run systems in parallel. The API allows data exchange with legacy systems during the transition period. Most clients fully migrate within 4–8 weeks.",
      },
      {
        q: "Does TriveraCore support sanctions and PEP screening databases?",
        a: "Yes. The Financial Intelligence workspace includes automated PEP and sanctions screening, KYC/AML profile management, cryptocurrency wallet tracing, detection engine rules for AML triggers and fraud indicators, and MLRO-ready reporting. The screening engine checks against major global watchlists and can be configured for your specific regulatory requirements.",
      },
    ],
  },
  {
    id: "pricing",
    icon: <CreditCard size={20} />,
    title: "Pricing & Licensing",
    desc: "Plans, billing, and value",
    color: "#ef4444",
    items: [
      {
        q: "How is TriveraCore priced?",
        a: "TriveraCore uses flat site licensing — you pay a single monthly fee for your entire organisation, not per user. This means unlimited users within your org at no extra cost. Three tiers are available: Professional (OSINT + Case Management), Enterprise (adds GRC, compliance, financial intelligence), and Intelligence (full platform + on-premise option + dedicated support).",
      },
      {
        q: "How much can we save compared to separate tools?",
        a: "Organisations typically save 20–30% compared to licensing Dataminr, Kaseware, ServiceNow GRC, Recorded Future, World-Check, and DigitalStakeout separately. Beyond direct licence savings, clients report additional productivity gains — Meridian Capital Group saved £340K annually, and Sentinel Risk Advisory increased throughput by 75% without adding headcount. Use our ROI Calculator for a personalised estimate.",
      },
      {
        q: "Is there a free trial or demo available?",
        a: "We offer a personalised demo walkthrough tailored to your team's specific use cases. During the demo, you'll see the workspaces most relevant to your operations with realistic data scenarios. Book a demo through our scheduling page — we typically confirm within 24 hours. We also offer a 30-day pilot programme for qualified organisations.",
      },
      {
        q: "What currencies do you accept?",
        a: "TriveraCore accepts payments in GBP (£), USD ($), EUR (€), AUD (A$), CAD (C$), and CHF (Fr.). Prices on our website automatically adjust to your local currency using live European Central Bank exchange rates. Stripe handles all payment processing securely.",
      },
    ],
  },
  {
    id: "support",
    icon: <Headphones size={20} />,
    title: "Support & Training",
    desc: "Getting help and building skills",
    color: "#06b6d4",
    items: [
      {
        q: "What support is included?",
        a: "All tiers include email support with response within 24 hours and access to the full Knowledge Base (SOPs, training modules, video library). Enterprise tier adds priority support with 4-hour response SLA. Intelligence tier includes a dedicated account manager and 24/7 support line.",
      },
      {
        q: "How does training work?",
        a: "TriveraCore includes a built-in Training Centre with role-based modules, structured onboarding curriculum, and an AI-powered SOP Bot that answers questions about any procedure. Training is practical and concise — focused on real tasks like report generation rather than extended theoretical courses. Every module has a corresponding SOP that can be downloaded.",
      },
      {
        q: "Is there an AI assistant built in?",
        a: "Yes. TriveraCore includes a floating AI assistant available on every page. It answers questions about SOPs and procedures, helps navigate the platform, assists with report writing, and directs users to the right workspace. Beyond the assistant, AI is embedded throughout: Sentinel AI classifies intelligence items, detection engine rules flag suspicious patterns, investigation playbooks provide step-by-step AI guidance with OSINT auto-enrichment, the writing engine drafts and improves report sections, and the three-tier AI analyst suite (L1 triage, L2 investigation, L3 advisory) operates autonomously on every case.",
      },
      {
        q: "How do you handle feature requests?",
        a: "We maintain an active product roadmap informed by client feedback. Feature requests are tracked, prioritised based on client impact, and communicated through quarterly roadmap updates. Enterprise and Intelligence tier clients have direct input into roadmap prioritisation through their account manager.",
      },
    ],
  },
];

/* ─── Component ───────────────────────────────────────────────────────────── */

export default function Faq() {
  const [, setLocation] = useLocation();
  const [activeCategory, setActiveCategory] = useState("platform");
  const [openItems, setOpenItems] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");

  const toggleItem = (key: string) => {
    setOpenItems((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const activeData = FAQ_CATEGORIES.find((c) => c.id === activeCategory)!;

  // Filter items by search query
  const filteredCategories = searchQuery.trim()
    ? FAQ_CATEGORIES.map((cat) => ({
        ...cat,
        items: cat.items.filter(
          (item) =>
            item.q.toLowerCase().includes(searchQuery.toLowerCase()) ||
            item.a.toLowerCase().includes(searchQuery.toLowerCase())
        ),
      })).filter((cat) => cat.items.length > 0)
    : null;

  return (
    <div className="min-h-screen" style={{ background: "#f8fafc" }}>
      {/* ── Nav ─────────────────────────────────────────────────────────────── */}
      <nav className="sticky top-0 z-50 flex items-center justify-between px-6 sm:px-12 py-4" style={{ background: "rgba(10,15,26,0.97)", backdropFilter: "blur(12px)", borderBottom: "1px solid rgba(16,185,129,0.08)" }}>
        <button onClick={() => setLocation("/")} className="flex items-center gap-2" style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}>
          <div className="w-7 h-7 rounded-md flex items-center justify-center text-xs font-bold" style={{ background: "linear-gradient(135deg, #059669, #0d9488)", color: "#fff" }}>T</div>
          <span className="text-sm font-semibold tracking-wide" style={{ color: "#e2e8f0" }}>TRIVERACORE</span>
        </button>
        <div className="hidden md:flex items-center gap-6">
          <button onClick={() => setLocation("/pricing")} className="text-xs font-medium tracking-wide" style={{ color: "#94a3b8", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Pricing</button>
          <button onClick={() => setLocation("/compare")} className="text-xs font-medium tracking-wide" style={{ color: "#94a3b8", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Compare</button>
          <button onClick={() => setLocation("/case-studies")} className="text-xs font-medium tracking-wide" style={{ color: "#94a3b8", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Case Studies</button>
          <button onClick={() => setLocation("/roi-calculator")} className="text-xs font-medium tracking-wide" style={{ color: "#94a3b8", background: "none", border: "none", cursor: "pointer", padding: 0 }}>ROI Calculator</button>
          <button onClick={() => setLocation("/book-demo")} className="text-xs font-medium tracking-wide" style={{ color: "#94a3b8", background: "none", border: "none", cursor: "pointer", padding: 0 }}>Book a Demo</button>
        </div>
        <button onClick={() => setLocation("/")} className="flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-semibold" style={{ background: "linear-gradient(135deg, #059669, #0d9488)", color: "#fff" }}>
          Platform <ArrowRight className="w-3 h-3" />
        </button>
      </nav>

      {/* ── Hero ────────────────────────────────────────────────────────────── */}
      <section className="py-20 px-6 sm:px-12" style={{ background: "#0a0f1a" }}>
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium mb-6" style={{ background: "rgba(5,150,105,0.1)", color: "#10b981", border: "1px solid rgba(5,150,105,0.2)" }}>
            <HelpCircle className="w-3.5 h-3.5" />
            Knowledge Base
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold mb-4" style={{ fontFamily: "'Playfair Display', serif", color: "#f1f5f9" }}>
            Frequently Asked Questions
          </h1>
          <p className="text-base max-w-2xl mx-auto mb-8" style={{ color: "#94a3b8" }}>
            Everything you need to know about TriveraCore — from deployment and security
            to pricing and integrations. Can't find your answer? Book a demo and we'll walk you through it.
          </p>

          {/* Search */}
          <div className="max-w-lg mx-auto relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: "#64748b" }} />
            <input
              type="text"
              placeholder="Search questions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-3 rounded-xl text-sm"
              style={{ background: "rgba(255,255,255,0.06)", color: "#e2e8f0", border: "1px solid rgba(255,255,255,0.1)", outline: "none" }}
            />
          </div>
        </div>
      </section>

      {/* ── FAQ Content ─────────────────────────────────────────────────────── */}
      <section className="py-16 px-6 sm:px-12">
        <div className="max-w-5xl mx-auto">
          {searchQuery.trim() ? (
            /* Search results mode */
            <div>
              <p className="text-sm mb-8" style={{ color: "#64748b" }}>
                {filteredCategories?.reduce((acc, c) => acc + c.items.length, 0) || 0} results for "{searchQuery}"
              </p>
              {filteredCategories?.map((cat) => (
                <div key={cat.id} className="mb-8">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-6 h-6 rounded flex items-center justify-center" style={{ color: cat.color }}>{cat.icon}</div>
                    <h3 className="text-sm font-semibold" style={{ color: "#0f172a" }}>{cat.title}</h3>
                  </div>
                  <div className="space-y-3">
                    {cat.items.map((item, idx) => {
                      const key = `search-${cat.id}-${idx}`;
                      const isOpen = openItems.has(key);
                      return (
                        <div key={key} className="rounded-xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e2e8f0" }}>
                          <button
                            onClick={() => toggleItem(key)}
                            className="w-full flex items-center justify-between px-6 py-4 text-left"
                            style={{ background: "none", border: "none", cursor: "pointer" }}
                          >
                            <span className="text-sm font-medium pr-4" style={{ color: "#0f172a" }}>{item.q}</span>
                            <ChevronDown className={`w-4 h-4 flex-shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} style={{ color: "#94a3b8" }} />
                          </button>
                          {isOpen && (
                            <div className="px-6 pb-5">
                              <p className="text-sm leading-relaxed" style={{ color: "#475569" }}>{item.a}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
              {(!filteredCategories || filteredCategories.length === 0) && (
                <div className="text-center py-12">
                  <HelpCircle className="w-10 h-10 mx-auto mb-4" style={{ color: "#cbd5e1" }} />
                  <p className="text-sm" style={{ color: "#64748b" }}>No matching questions found. Try a different search term or browse the categories below.</p>
                  <button onClick={() => setSearchQuery("")} className="mt-4 text-xs font-semibold" style={{ color: "#059669", background: "none", border: "none", cursor: "pointer" }}>Clear search</button>
                </div>
              )}
            </div>
          ) : (
            /* Category browse mode */
            <div className="grid md:grid-cols-[280px_1fr] gap-8">
              {/* Category sidebar */}
              <div className="space-y-2">
                {FAQ_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCategory(cat.id)}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all"
                    style={{
                      background: activeCategory === cat.id ? "#fff" : "transparent",
                      border: activeCategory === cat.id ? "1px solid #e2e8f0" : "1px solid transparent",
                      boxShadow: activeCategory === cat.id ? "0 1px 3px rgba(0,0,0,0.06)" : "none",
                      cursor: "pointer",
                    }}
                  >
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${cat.color}15`, color: cat.color }}>
                      {cat.icon}
                    </div>
                    <div>
                      <div className="text-sm font-medium" style={{ color: activeCategory === cat.id ? "#0f172a" : "#475569" }}>{cat.title}</div>
                      <div className="text-xs" style={{ color: "#94a3b8" }}>{cat.items.length} questions</div>
                    </div>
                  </button>
                ))}
              </div>

              {/* FAQ items */}
              <div>
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${activeData.color}15`, color: activeData.color }}>
                    {activeData.icon}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold" style={{ color: "#0f172a" }}>{activeData.title}</h2>
                    <p className="text-xs" style={{ color: "#64748b" }}>{activeData.desc}</p>
                  </div>
                </div>

                <div className="space-y-3">
                  {activeData.items.map((item, idx) => {
                    const key = `${activeCategory}-${idx}`;
                    const isOpen = openItems.has(key);
                    return (
                      <div key={key} className="rounded-xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e2e8f0" }}>
                        <button
                          onClick={() => toggleItem(key)}
                          className="w-full flex items-center justify-between px-6 py-4 text-left"
                          style={{ background: "none", border: "none", cursor: "pointer" }}
                        >
                          <span className="text-sm font-medium pr-4" style={{ color: "#0f172a" }}>{item.q}</span>
                          <ChevronDown className={`w-4 h-4 flex-shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} style={{ color: "#94a3b8" }} />
                        </button>
                        {isOpen && (
                          <div className="px-6 pb-5">
                            <p className="text-sm leading-relaxed" style={{ color: "#475569" }}>{item.a}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── Still Have Questions CTA ────────────────────────────────────────── */}
      <section className="py-20 px-6 sm:px-12" style={{ background: "#0a0f1a" }}>
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-2xl sm:text-3xl font-bold mb-4" style={{ fontFamily: "'Playfair Display', serif", color: "#f1f5f9" }}>
            Still have questions?
          </h2>
          <p className="text-sm mb-8" style={{ color: "#94a3b8" }}>
            Book a personalised demo and we'll walk through the workspaces most relevant to your team.
            Or download our white paper for a deep dive into the platform architecture and ROI model.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-center">
            <button
              onClick={() => setLocation("/book-demo")}
              className="flex items-center gap-2 px-8 py-3.5 rounded-xl text-sm font-semibold"
              style={{ background: "linear-gradient(135deg, #059669, #0d9488)", color: "#fff", boxShadow: "0 4px 30px rgba(5,150,105,0.25)" }}
            >
              Book a Demo <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLocation("/white-paper")}
              className="flex items-center gap-2 px-7 py-3.5 rounded-xl text-sm font-medium"
              style={{ color: "#94a3b8", border: "1px solid rgba(255,255,255,0.12)" }}
            >
              Download White Paper <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* ── Quick Links ─────────────────────────────────────────────────────── */}
      <section className="py-12 px-6 sm:px-12" style={{ background: "#f8fafc", borderTop: "1px solid #e2e8f0" }}>
        <div className="max-w-5xl mx-auto">
          <div className="grid sm:grid-cols-3 gap-6">
            <button
              onClick={() => setLocation("/pricing")}
              className="flex items-center gap-4 p-5 rounded-xl text-left"
              style={{ background: "#fff", border: "1px solid #e2e8f0", cursor: "pointer" }}
            >
              <CreditCard className="w-8 h-8 flex-shrink-0" style={{ color: "#059669" }} />
              <div>
                <div className="text-sm font-semibold" style={{ color: "#0f172a" }}>View Pricing</div>
                <div className="text-xs" style={{ color: "#64748b" }}>Flat site licence from £8,500/mo</div>
              </div>
            </button>
            <button
              onClick={() => setLocation("/roi-calculator")}
              className="flex items-center gap-4 p-5 rounded-xl text-left"
              style={{ background: "#fff", border: "1px solid #e2e8f0", cursor: "pointer" }}
            >
              <BarChart2 className="w-8 h-8 flex-shrink-0" style={{ color: "#3b82f6" }} />
              <div>
                <div className="text-sm font-semibold" style={{ color: "#0f172a" }}>ROI Calculator</div>
                <div className="text-xs" style={{ color: "#64748b" }}>See your personalised savings</div>
              </div>
            </button>
            <button
              onClick={() => setLocation("/compare")}
              className="flex items-center gap-4 p-5 rounded-xl text-left"
              style={{ background: "#fff", border: "1px solid #e2e8f0", cursor: "pointer" }}
            >
              <Globe className="w-8 h-8 flex-shrink-0" style={{ color: "#8b5cf6" }} />
              <div>
                <div className="text-sm font-semibold" style={{ color: "#0f172a" }}>Compare Competitors</div>
                <div className="text-xs" style={{ color: "#64748b" }}>Side-by-side feature analysis</div>
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────────────────────── */}
      <footer className="py-8 px-6 sm:px-12" style={{ background: "#060a12", borderTop: "1px solid rgba(16,185,129,0.08)" }}>
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs" style={{ color: "#475569" }}>
            <Lock className="w-3 h-3" />
            Secured Access · End-to-End Encryption · Multi-Tenant Isolation
          </div>
          <div className="text-xs" style={{ color: "#475569" }}>
            © {new Date().getFullYear()} TriveraCore — Confidential
          </div>
        </div>
      </footer>
    </div>
  );
}
