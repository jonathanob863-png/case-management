/**
 * WhitePaper.tsx — Public lead-capture page for the TriveraCore white paper.
 * Collects name, email, company, role, team size + GDPR consent.
 * Submits via trpc.whitepaper.requestDownload and notifies the owner.
 */
import { useState } from "react";
import {
  FileText, Shield, BarChart2, CheckCircle2, ArrowRight,
  Loader2, Building2, Users, Lock, BookOpen, Globe, Layers,
  ChevronRight, TrendingUp, Zap
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

/* ─── Static content ──────────────────────────────────────────────────────── */
const HIGHLIGHTS = [
  {
    icon: Layers,
    title: "Platform Architecture",
    stat: "Unified Intelligence Platform",
    desc: "Single platform replacing multiple enterprise tools — from real-time OSINT and AI-guided investigations to financial crime tracing, compliance automation, and executive protection.",
  },
  {
    icon: Shield,
    title: "Security & Compliance",
    stat: "Full Audit Remediation",
    desc: "Independent security audit covering 8 domains. Compliance coverage across GDPR, ISO 27001, DORA, NIST, SOX, ITIL, and SOC 2 with built-in attestation workflows.",
  },
  {
    icon: TrendingUp,
    title: "ROI & Financial Impact",
    stat: "97–120% Net Annual ROI",
    desc: "Detailed financial model demonstrating significant net annual benefit through tool consolidation, analyst productivity recovery, and compliance automation.",
  },
  {
    icon: Globe,
    title: "AI-Native Methodology",
    stat: "Agentic Intelligence",
    desc: "AI-guided investigation playbooks, autonomous report pipelines, detection engine with custom rules, and OSINT auto-enrichment across every workflow.",
  },
];

const CHAPTERS = [
  "Executive Summary",
  "Platform Architecture & Capability Matrix",
  "AI-Native Methodology: Playbooks, Detection Engine & Agentic Pipelines",
  "Security Assessment & Remediation Report",
  "Compliance Framework Coverage (ISO 27001, DORA, NIST, SOX, ITIL, SOC 2)",
  "Financial Crime, Crypto Tracing & Executive Protection",
  "Financial Impact & ROI Model",
  "Competitive Market Analysis",
  "Implementation & Deployment Options",
  "Appendices: Technical Specifications",
];

const TEAM_SIZES = ["1–10", "11–50", "51–200", "201–500", "500+"];

export default function WhitePaper() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [teamSize, setTeamSize] = useState("");
  const [gdprConsent, setGdprConsent] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [refNumber, setRefNumber] = useState("");

  const mutation = trpc.whitepaper.requestDownload.useMutation({
    onSuccess: (data) => {
      setSubmitted(true);
      setRefNumber(data.refNumber);
      toast.success("White paper request submitted successfully.");
    },
    onError: (err) => {
      toast.error(err.message || "Submission failed. Please try again.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !company) {
      toast.error("Please fill in all required fields.");
      return;
    }
    if (!gdprConsent) {
      toast.error("Please accept the data processing consent to continue.");
      return;
    }
    mutation.mutate({ name, email, company, role, teamSize, gdprConsent });
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "10px 14px",
    fontSize: 14,
    fontFamily: "inherit",
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    color: "var(--foreground)",
    outline: "none",
  };

  const labelStyle: React.CSSProperties = {
    fontSize: 12,
    fontWeight: 600,
    color: "oklch(0.580 0.012 250)",
    marginBottom: 4,
    display: "block",
    letterSpacing: "0.02em",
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
          <a href="/pricing" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Pricing</a>
          <a href="/compare" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Compare</a>
          <a href="/white-paper" style={{ fontSize: 13, color: "var(--foreground)", textDecoration: "none", fontWeight: 600 }}>White Paper</a>
          <a href="/hub" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Sign In</a>
        </div>
      </nav>

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "56px 32px 96px" }}>

        {/* ── Hero ─────────────────────────────────────────────────────────── */}
        <div style={{ textAlign: "center", marginBottom: 56 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 20, background: "oklch(0.620 0.230 250 / 10%)", border: "1px solid oklch(0.620 0.230 250 / 25%)", fontSize: 11, fontWeight: 700, color: "oklch(0.720 0.180 250)", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 20 }}>
            <BookOpen size={10} /> Technical White Paper
          </div>
          <h1 style={{ fontSize: 42, fontWeight: 900, letterSpacing: "-0.03em", margin: "0 0 14px", lineHeight: 1.1 }}>
            The Complete TriveraCore<br />
            <span style={{ color: "var(--primary)" }}>Technical Assessment</span>
          </h1>
          <p style={{ fontSize: 16, color: "oklch(0.580 0.012 250)", maxWidth: 640, margin: "0 auto", lineHeight: 1.6 }}>
            Independent technical assessment covering platform architecture, AI-guided investigation methodology, detection engine design, security audit results, compliance framework coverage, financial crime capabilities, competitive analysis, and detailed ROI modelling.
          </p>
        </div>

        {/* ── Two-column: highlights + form ─────────────────────────────────── */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 420px", gap: 48, alignItems: "start" }}>

          {/* Left: highlights */}
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.02em", marginBottom: 24 }}>What's Inside</h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 32 }}>
              {HIGHLIGHTS.map((h, i) => (
                <div key={i} style={{ padding: 20, background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                    <div style={{ width: 32, height: 32, borderRadius: 6, background: "oklch(0.620 0.230 250 / 10%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <h.icon size={16} style={{ color: "oklch(0.720 0.180 250)" }} />
                    </div>
                    <span style={{ fontSize: 14, fontWeight: 700 }}>{h.title}</span>
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "var(--primary)", marginBottom: 6, letterSpacing: "-0.02em" }}>{h.stat}</div>
                  <p style={{ fontSize: 12, color: "oklch(0.580 0.012 250)", lineHeight: 1.5, margin: 0 }}>{h.desc}</p>
                </div>
              ))}
            </div>

            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Table of Contents</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {CHAPTERS.map((ch, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", background: i % 2 === 0 ? "oklch(0.5 0 0 / 3%)" : "transparent", borderRadius: 6 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: "oklch(0.620 0.230 250)", minWidth: 20 }}>{String(i + 1).padStart(2, "0")}</span>
                  <span style={{ fontSize: 13, color: "oklch(0.620 0.012 250)" }}>{ch}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right: form */}
          <div style={{ position: "sticky", top: 80 }}>
            <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 14, padding: 28 }}>
              {!submitted ? (
                <>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <FileText size={18} style={{ color: "var(--primary)" }} />
                    <h3 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>Request Your Copy</h3>
                  </div>
                  <p style={{ fontSize: 12, color: "oklch(0.580 0.012 250)", marginBottom: 20, lineHeight: 1.5 }}>
                    Complete the form below and we'll send the full white paper to your inbox within 24 hours.
                  </p>

                  <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div>
                      <label style={labelStyle}>Full Name *</label>
                      <input style={inputStyle} value={name} onChange={e => setName(e.target.value)} placeholder="Jane Smith" required />
                    </div>
                    <div>
                      <label style={labelStyle}>Work Email *</label>
                      <input style={inputStyle} type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="jane@company.com" required />
                    </div>
                    <div>
                      <label style={labelStyle}>Company *</label>
                      <input style={inputStyle} value={company} onChange={e => setCompany(e.target.value)} placeholder="Acme Corp" required />
                    </div>
                    <div>
                      <label style={labelStyle}>Job Title</label>
                      <input style={inputStyle} value={role} onChange={e => setRole(e.target.value)} placeholder="Head of Intelligence" />
                    </div>
                    <div>
                      <label style={labelStyle}>Team Size</label>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {TEAM_SIZES.map(s => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setTeamSize(s)}
                            style={{
                              fontSize: 12, fontWeight: teamSize === s ? 700 : 400,
                              padding: "5px 12px", borderRadius: 6,
                              border: `1px solid ${teamSize === s ? "oklch(0.620 0.230 250)" : "var(--border)"}`,
                              background: teamSize === s ? "oklch(0.620 0.230 250 / 12%)" : "transparent",
                              color: teamSize === s ? "oklch(0.720 0.180 250)" : "oklch(0.580 0.012 250)",
                              cursor: "pointer", fontFamily: "inherit",
                            }}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* GDPR Consent */}
                    <label style={{ display: "flex", gap: 8, alignItems: "flex-start", cursor: "pointer", marginTop: 4 }}>
                      <input
                        type="checkbox"
                        checked={gdprConsent}
                        onChange={e => setGdprConsent(e.target.checked)}
                        style={{ marginTop: 3, accentColor: "oklch(0.620 0.230 250)" }}
                      />
                      <span style={{ fontSize: 11, color: "oklch(0.580 0.012 250)", lineHeight: 1.5 }}>
                        I consent to TriveraCore processing my personal data for the purpose of sending the white paper and related communications. Data is processed in accordance with GDPR Article 6(1)(a). You may withdraw consent at any time.
                      </span>
                    </label>

                    <Button
                      type="submit"
                      disabled={mutation.isPending}
                      style={{ width: "100%", marginTop: 4, fontWeight: 700, fontSize: 14, padding: "10px 0", borderRadius: 8 }}
                    >
                      {mutation.isPending ? (
                        <><Loader2 size={14} className="animate-spin" style={{ marginRight: 6 }} /> Submitting…</>
                      ) : (
                        <>Request White Paper <ArrowRight size={14} style={{ marginLeft: 6 }} /></>
                      )}
                    </Button>
                  </form>

                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 14, justifyContent: "center" }}>
                    <Lock size={10} style={{ color: "oklch(0.580 0.012 250)" }} />
                    <span style={{ fontSize: 10, color: "oklch(0.580 0.012 250)" }}>Your data is encrypted and never shared with third parties</span>
                  </div>
                </>
              ) : (
                <div style={{ textAlign: "center", padding: "20px 0" }}>
                  <div style={{ width: 56, height: 56, borderRadius: "50%", background: "oklch(0.680 0.180 145 / 12%)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
                    <CheckCircle2 size={28} style={{ color: "oklch(0.680 0.180 145)" }} />
                  </div>
                  <h3 style={{ fontSize: 20, fontWeight: 800, margin: "0 0 8px" }}>Request Received</h3>
                  <p style={{ fontSize: 13, color: "oklch(0.580 0.012 250)", lineHeight: 1.6, margin: "0 0 16px" }}>
                    Thank you for your interest in TriveraCore. The white paper will be sent to <strong style={{ color: "var(--foreground)" }}>{email}</strong> within 24 hours.
                  </p>
                  <div style={{ background: "oklch(0.5 0 0 / 4%)", borderRadius: 8, padding: "10px 16px", display: "inline-block", marginBottom: 16 }}>
                    <span style={{ fontSize: 11, color: "oklch(0.580 0.012 250)" }}>Reference: </span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: "var(--primary)", fontFamily: "monospace" }}>{refNumber}</span>
                  </div>
                  <div>
                    <a href="/pricing" style={{ fontSize: 13, color: "oklch(0.620 0.230 250)", textDecoration: "none", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 4 }}>
                      View Pricing <ChevronRight size={12} />
                    </a>
                  </div>
                </div>
              )}
            </div>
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
