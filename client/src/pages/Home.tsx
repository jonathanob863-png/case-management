/**
 * Online Risk Profile (ORP) — Showcase Page
 * Design: Elevated Corporate Midnight
 * - Deep navy (#0a0e14) background with circuit-grid overlay
 * - Indigo/cyan accent gradient (#1e90ff → #9c5fff → #00d4ff)
 * - Sora display font + Space Grotesk body
 * - Glass-morphism cards, bento grid layout
 * - Framer Motion entrance animations
 */

import { motion } from "framer-motion";
import {
  Shield, Search, FileText, Lock, Users, Globe, Database,
  Zap, ChevronRight, ExternalLink, Eye, AlertTriangle,
  CheckCircle, Clock, BarChart2, Download, Terminal, Layers
} from "lucide-react";

const HERO_BG = "https://cdn-assets-us.s3.us-east-1.amazonaws.com/s3fs-public/2025-05/hero-bg_0.png?VersionId=Kq_Oa3OHzQjOGPqfLkEFVAjrfFLqLjDH";

const fadeUp = {
  hidden: { opacity: 0, y: 32 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.6, delay: i * 0.1, ease: "easeOut" as const }
  })
};

const FEATURES = [
  { icon: <FileText size={22} />, color: "#1e90ff", title: "7 Structured Sections", desc: "Executive Summary, Subject Profile, Address, Social Media, Media, Family Connections, and Cyber Risk — all in one form." },
  { icon: <Search size={22} />, color: "#9c5fff", title: "25+ OSINT Sources", desc: "People search, social media, breach databases, news, property records, domain/technical tools, and reverse image search." },
  { icon: <Zap size={22} />, color: "#ffa502", title: "Auto-Search Launchers", desc: "Run All (9 searches), Social, Negative Mentions, and Family — all open in new tabs with one click." },
  { icon: <Lock size={22} />, color: "#ff4757", title: "PII Encryption at Rest", desc: "AKA, DOB, addresses, phones, emails, spouse, and children are all encrypted in Script Properties." },
  { icon: <Layers size={22} />, color: "#2ed573", title: "4-Stage Workflow", desc: "Analyst Draft → SME Review → Accept → Complete — with a Submit button and visual stage indicator." },
  { icon: <CheckCircle size={22} />, color: "#00d4ff", title: "Live Progress Checklist", desc: "Sidebar checklist with per-section completion tracking and a percentage progress bar." },
  { icon: <Download size={22} />, color: "#1e90ff", title: "Google Docs Export", desc: "One-click formatted report with PII table, section headers, classification footer, and direct Drive link." },
  { icon: <BarChart2 size={22} />, color: "#9c5fff", title: "Risk Scoring", desc: "Keyword-based High / Medium / Low risk assessment with configurable keyword lists." },
  { icon: <Database size={22} />, color: "#ffa502", title: "Audit Log", desc: "Every profile view, create, delete, and export is logged with user and timestamp — up to 1,000 entries." },
];

const SECTIONS = [
  { id: "exec",    icon: <FileText size={14} />,    label: "Executive Summary",         color: "#1e90ff" },
  { id: "subject", icon: <Eye size={14} />,          label: "Subject Profile",           color: "#9c5fff" },
  { id: "address", icon: <Globe size={14} />,        label: "Associated Address",        color: "#00d4ff" },
  { id: "social",  icon: <Users size={14} />,        label: "Social Media Presence",     color: "#ffa502" },
  { id: "media",   icon: <Search size={14} />,       label: "Media & Affiliations",      color: "#2ed573" },
  { id: "family",  icon: <Users size={14} />,        label: "Family Connections",        color: "#ff4757" },
  { id: "cyber",   icon: <Shield size={14} />,       label: "Cyber Risk",                color: "#1e90ff" },
];

const OSINT_GROUPS = [
  { label: "People Search",    color: "#4285F4", sources: ["TruePeopleSearch", "WhitePages", "FastPeopleSearch", "PeekYou", "Spokeo"] },
  { label: "Social Media",     color: "#E4405F", sources: ["Facebook", "Instagram", "LinkedIn", "Twitter/X", "TikTok"] },
  { label: "Breach & Dark Web",color: "#FA383E", sources: ["Have I Been Pwned", "Dehashed", "IntelligenceX"] },
  { label: "News & Media",     color: "#00897B", sources: ["Google News", "Factiva", "LexisNexis"] },
  { label: "Property",         color: "#006AFF", sources: ["Zillow", "Rehold", "Homemetry"] },
  { label: "Domain & Technical",color: "#D32F2F",sources: ["WHOIS", "Shodan", "WiGLE", "Wayback Machine"] },
  { label: "Reverse Image",    color: "#E64A19", sources: ["Google Images", "TinEye", "PimEyes", "Yandex"] },
];

const DEPLOY_STEPS = [
  { num: "01", color: "#ffa502", icon: <Terminal size={16} />, title: "Create Apps Script project", desc: "Go to script.google.com, click New Project." },
  { num: "02", color: "#1e90ff", icon: <FileText size={16} />, title: "Paste Code.gs", desc: "Replace the default code with the full Code.gs template." },
  { num: "03", color: "#9c5fff", icon: <Layers size={16} />, title: "Add Index.html", desc: "Click + → HTML file named 'Index', paste Index.html." },
  { num: "04", color: "#00d4ff", icon: <Terminal size={16} />, title: "Update CONFIG block", desc: "Set APP_NAME, TEAM_NAME, TEAM_SUB, and CLASSIFICATION." },
  { num: "05", color: "#2ed573", icon: <Search size={16} />, title: "Customise OSINT sources", desc: "Add or remove source links to match your approved tools." },
  { num: "06", color: "#ff4757", icon: <Zap size={16} />, title: "Deploy as Web App", desc: "Deploy → New Deployment → Web App → set access → share URL." },
];

const CONFIG_KEYS = [
  { key: "APP_NAME",       val: "'Online Risk Profile'",  desc: "App title shown in the header" },
  { key: "TEAM_NAME",      val: "'Your Team Name'",       desc: "Your team name shown in the header" },
  { key: "TEAM_SUB",       val: "'Your Organization'",    desc: "Organisation name shown in the header" },
  { key: "CLASSIFICATION", val: "'CONFIDENTIAL'",         desc: "Footer classification label on all exports" },
  { key: "SECTIONS",       val: "[ ... ]",                desc: "Add, remove, or reorder report sections" },
  { key: "PII_FIELDS",     val: "[ ... ]",                desc: "Fields encrypted at rest in Script Properties" },
  { key: "OSINT_SOURCES",  val: "{ ... }",                desc: "25+ source links grouped by category" },
  { key: "RISK_KEYWORDS",  val: "{ high, medium, low }",  desc: "Keywords used for risk scoring" },
];

export default function Home() {
  return (
    <div style={{ background: "#0a0e14", minHeight: "100vh", fontFamily: "'Sora', sans-serif", color: "#e6edf3", overflowX: "hidden" }}>

      {/* ── HERO ── */}
      <section style={{ position: "relative", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        {/* Background */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: `url(${HERO_BG})`, backgroundSize: "cover", backgroundPosition: "center", opacity: 0.35 }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(10,14,20,0.3) 0%, rgba(10,14,20,0.85) 70%, #0a0e14 100%)" }} />
        {/* Grid overlay */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: "linear-gradient(rgba(30,144,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(30,144,255,0.04) 1px, transparent 1px)", backgroundSize: "60px 60px" }} />

        <div style={{ position: "relative", zIndex: 2, maxWidth: 900, margin: "0 auto", padding: "0 32px", textAlign: "center" }}>
          {/* Badge */}
          <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
            style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(30,144,255,0.1)", border: "1px solid rgba(30,144,255,0.25)", borderRadius: 20, padding: "5px 16px", marginBottom: 28 }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#1e90ff" }} />
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", textTransform: "uppercase" as const, color: "#1e90ff" }}>Google Apps Script · Zero Cost · Any Team</span>
          </motion.div>

          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1 }}
            style={{ fontSize: "clamp(40px, 6vw, 72px)", fontWeight: 900, lineHeight: 1.05, letterSpacing: "-0.03em", marginBottom: 20 }}>
            Online Risk Profile
            <br />
            <span style={{ background: "linear-gradient(90deg, #1e90ff, #9c5fff, #00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              OSINT Intelligence Tool
            </span>
          </motion.h1>

          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2 }}
            style={{ fontSize: 18, color: "#8b949e", lineHeight: 1.7, maxWidth: 620, margin: "0 auto 36px", fontFamily: "'Space Grotesk', sans-serif" }}>
            A structured, configurable web app for building online risk profiles on individuals or entities — with 25+ OSINT sources, PII encryption, auto-search launchers, and one-click Google Docs export.
          </motion.p>

          {/* Stats bar */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.3 }}
            style={{ display: "flex", justifyContent: "center", gap: 0, background: "rgba(17,24,32,0.85)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, overflow: "hidden", maxWidth: 680, margin: "0 auto" }}>
            {[
              { val: "7", label: "Report Sections", sub: "Fully configurable" },
              { val: "25+", label: "OSINT Sources", sub: "7 categories" },
              { val: "$0", label: "Monthly Cost", sub: "Google's free quota" },
              { val: "15m", label: "To Deploy", sub: "From zero to live" },
            ].map((s, i) => (
              <div key={i} style={{ flex: 1, padding: "18px 16px", borderRight: i < 3 ? "1px solid rgba(255,255,255,0.06)" : "none", textAlign: "center" }}>
                <div style={{ fontSize: 26, fontWeight: 900, fontFamily: "'Space Mono', monospace", background: "linear-gradient(135deg, #1e90ff, #9c5fff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>{s.val}</div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#c9d1d9", marginTop: 2 }}>{s.label}</div>
                <div style={{ fontSize: 10, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif" }}>{s.sub}</div>
              </div>
            ))}
          </motion.div>
        </div>

        {/* Scroll indicator */}
        <div style={{ position: "absolute", bottom: 32, left: "50%", transform: "translateX(-50%)", display: "flex", flexDirection: "column" as const, alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 10, color: "#8b949e", letterSpacing: "2px", textTransform: "uppercase" as const }}>Explore</span>
          <div style={{ width: 1, height: 40, background: "linear-gradient(180deg, rgba(30,144,255,0.6), transparent)" }} />
        </div>
      </section>

      {/* ── FEATURES BENTO GRID ── */}
      <section style={{ padding: "100px 32px", maxWidth: 1200, margin: "0 auto" }}>
        <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} style={{ textAlign: "center", marginBottom: 56 }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", textTransform: "uppercase" as const, color: "#1e90ff", marginBottom: 12 }}>Capabilities</div>
          <h2 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 14 }}>Everything an analyst needs</h2>
          <p style={{ fontSize: 16, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", maxWidth: 540, margin: "0 auto" }}>Nine built-in capabilities — all configurable from a single CONFIG block, no code changes required.</p>
        </motion.div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
          {FEATURES.map((f, i) => (
            <motion.div key={i} variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={i * 0.5}
              style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 14, padding: "24px 22px" }}>
              <div style={{ width: 44, height: 44, borderRadius: 10, background: `${f.color}18`, display: "flex", alignItems: "center", justifyContent: "center", color: f.color, marginBottom: 14 }}>{f.icon}</div>
              <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 8 }}>{f.title}</div>
              <div style={{ fontSize: 13, color: "#8b949e", lineHeight: 1.6, fontFamily: "'Space Grotesk', sans-serif" }}>{f.desc}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── REPORT SECTIONS ── */}
      <section style={{ padding: "80px 32px", background: "#0d1117" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} style={{ marginBottom: 48 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", textTransform: "uppercase" as const, color: "#9c5fff", marginBottom: 12 }}>Report Structure</div>
            <h2 style={{ fontSize: 36, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 12 }}>7 configurable report sections</h2>
            <p style={{ fontSize: 15, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", maxWidth: 520 }}>Each section has its own OSINT search buttons, AI prompt library, and research findings textarea. Add, remove, or reorder sections in the CONFIG block.</p>
          </motion.div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
            {SECTIONS.map((s, i) => (
              <motion.div key={i} variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={i * 0.3}
                style={{ background: "#111820", border: `1px solid ${s.color}22`, borderRadius: 12, padding: "18px 16px", display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 34, height: 34, borderRadius: 8, background: `${s.color}18`, display: "flex", alignItems: "center", justifyContent: "center", color: s.color, flexShrink: 0 }}>{s.icon}</div>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{s.label}</div>
              </motion.div>
            ))}
            {/* Extra card for "Add your own" */}
            <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={7 * 0.3}
              style={{ background: "rgba(30,144,255,0.04)", border: "1px dashed rgba(30,144,255,0.2)", borderRadius: 12, padding: "18px 16px", display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ width: 34, height: 34, borderRadius: 8, background: "rgba(30,144,255,0.08)", display: "flex", alignItems: "center", justifyContent: "center", color: "#1e90ff", flexShrink: 0 }}>+</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#8b949e" }}>Add your own section</div>
            </motion.div>
          </div>

          {/* PII encryption callout */}
          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={1}
            style={{ marginTop: 24, background: "rgba(255,71,87,0.06)", border: "1px solid rgba(255,71,87,0.15)", borderRadius: 12, padding: "18px 24px", display: "flex", alignItems: "center", gap: 16 }}>
            <Lock size={20} color="#ff4757" style={{ flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>PII fields are encrypted at rest</div>
              <div style={{ fontSize: 12, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif" }}>AKA, DOB, residential address, business address, phones, emails, spouse, and children are all encrypted using HMAC-SHA256 before being stored in Script Properties. Configurable via the <code style={{ background: "rgba(255,255,255,0.06)", padding: "1px 6px", borderRadius: 4, fontSize: 11 }}>PII_FIELDS</code> array.</div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── OSINT LIBRARY ── */}
      <section style={{ padding: "100px 32px", maxWidth: 1200, margin: "0 auto" }}>
        <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} style={{ marginBottom: 48 }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", textTransform: "uppercase" as const, color: "#ffa502", marginBottom: 12 }}>OSINT Library</div>
          <h2 style={{ fontSize: 36, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 12 }}>25+ sources across 7 categories</h2>
          <p style={{ fontSize: 15, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", maxWidth: 520 }}>Every source is a one-click link that opens in a new tab. Add, remove, or replace any source in the <code style={{ background: "rgba(255,255,255,0.06)", padding: "1px 6px", borderRadius: 4 }}>OSINT_SOURCES</code> CONFIG key.</p>
        </motion.div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14 }}>
          {OSINT_GROUPS.map((g, i) => (
            <motion.div key={i} variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={i * 0.3}
              style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 12, padding: "18px 16px" }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2px", textTransform: "uppercase" as const, color: g.color, marginBottom: 12 }}>{g.label}</div>
              {g.sources.map((s, j) => (
                <div key={j} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0", borderBottom: j < g.sources.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none" }}>
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: g.color, flexShrink: 0 }} />
                  <span style={{ fontSize: 12, color: "#c9d1d9", fontFamily: "'Space Grotesk', sans-serif" }}>{s}</span>
                </div>
              ))}
            </motion.div>
          ))}
        </div>

        {/* Auto-search launchers */}
        <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={1}
          style={{ marginTop: 24, background: "rgba(255,165,2,0.06)", border: "1px solid rgba(255,165,2,0.15)", borderRadius: 12, padding: "20px 24px" }}>
          <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}>
            <Zap size={16} color="#ffa502" /> Auto-Search Launchers
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" as const }}>
            {[
              { label: "Run All (9 searches)", color: "#1e90ff" },
              { label: "Social Media", color: "#E4405F" },
              { label: "Negative Mentions", color: "#ffa502" },
              { label: "Family Connections", color: "#2ed573" },
            ].map((b, i) => (
              <div key={i} style={{ padding: "7px 16px", borderRadius: 20, background: `${b.color}18`, border: `1px solid ${b.color}33`, fontSize: 12, fontWeight: 700, color: b.color }}>
                {b.label}
              </div>
            ))}
          </div>
          <div style={{ fontSize: 12, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", marginTop: 10 }}>Each launcher opens all relevant searches simultaneously in new browser tabs — no manual copy-paste required.</div>
        </motion.div>
      </section>

      {/* ── CONFIG BLOCK ── */}
      <section style={{ padding: "80px 32px", background: "#0d1117" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 48, alignItems: "start" }}>
          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", textTransform: "uppercase" as const, color: "#2ed573", marginBottom: 12 }}>Configuration</div>
            <h2 style={{ fontSize: 36, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 16 }}>8 CONFIG keys — that's all you need</h2>
            <p style={{ fontSize: 15, color: "#8b949e", lineHeight: 1.7, fontFamily: "'Space Grotesk', sans-serif", marginBottom: 28 }}>
              Every aspect of the portal — branding, sections, OSINT sources, PII fields, search terms, and risk scoring — is controlled from a single <code style={{ background: "rgba(255,255,255,0.06)", padding: "1px 6px", borderRadius: 4 }}>CONFIG</code> object at the top of Code.gs. No other code changes are needed.
            </p>
            <div style={{ display: "flex", flexDirection: "column" as const, gap: 8 }}>
              {CONFIG_KEYS.map((k, i) => (
                <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "10px 14px", background: "#111820", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 8 }}>
                  <code style={{ fontSize: 11, color: "#2ed573", fontFamily: "'Space Mono', monospace", flexShrink: 0, paddingTop: 2 }}>{k.key}</code>
                  <div style={{ fontSize: 12, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif" }}>{k.desc}</div>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={1}>
            <div style={{ background: "#0a0e14", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", background: "#111820", borderBottom: "1px solid rgba(255,255,255,0.06)", display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#ff4757" }} />
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#ffa502" }} />
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#2ed573" }} />
                <span style={{ marginLeft: 8, fontSize: 11, color: "#8b949e", fontFamily: "'Space Mono', monospace" }}>Code.gs — CONFIG</span>
              </div>
              <pre style={{ padding: "20px", fontSize: 11, lineHeight: 1.7, color: "#c9d1d9", fontFamily: "'Space Mono', monospace", overflowX: "auto" as const, margin: 0 }}>
{`var CONFIG = {
  APP_NAME:       'Online Risk Profile',
  TEAM_NAME:      'Your Team Name',
  TEAM_SUB:       'Your Organization',
  CLASSIFICATION: 'CONFIDENTIAL',

  SECTIONS: [
    { id: 'exec',    label: 'Executive Summary' },
    { id: 'subject', label: 'Subject Profile' },
    { id: 'social',  label: 'Social Media' },
    // ... add or remove freely
  ],

  PII_FIELDS: [
    'aka','dob','residentialAddress',
    'businessAddress','phones','emails',
    'spouse','children'
  ],

  OSINT_SOURCES: {
    'PEOPLE SEARCH': [ ... ],
    'SOCIAL MEDIA':  [ ... ],
    'BREACH':        [ ... ],
    // ... 7 categories total
  },

  RISK_KEYWORDS: {
    high:   ['lawsuit','arrest','fraud'],
    medium: ['breach','controversy'],
    low:    ['public','visible'],
  },
};`}
              </pre>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── DEPLOY GUIDE ── */}
      <section style={{ padding: "100px 32px", maxWidth: 1200, margin: "0 auto" }}>
        <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} style={{ textAlign: "center", marginBottom: 56 }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", textTransform: "uppercase" as const, color: "#ffa502", marginBottom: 12 }}>Deployment</div>
          <h2 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 14 }}>Live in 15 minutes</h2>
          <p style={{ fontSize: 16, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", maxWidth: 500, margin: "0 auto" }}>Two files, one CONFIG block — that's everything needed to deploy to a new team.</p>
        </motion.div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 24 }}>
          {DEPLOY_STEPS.map((s, i) => (
            <motion.div key={i} variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={i * 0.3}
              style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 14, padding: "20px 20px", display: "flex", gap: 14, alignItems: "flex-start" }}>
              <div style={{ display: "flex", flexDirection: "column" as const, alignItems: "center", gap: 8, flexShrink: 0 }}>
                <div style={{ width: 38, height: 38, borderRadius: 9, background: `${s.color}18`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Space Mono', monospace", fontSize: 14, fontWeight: 900, color: s.color }}>{s.num}</div>
                <div style={{ color: s.color }}>{s.icon}</div>
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 6 }}>{s.title}</div>
                <div style={{ fontSize: 12, color: "#8b949e", lineHeight: 1.55, fontFamily: "'Space Grotesk', sans-serif" }}>{s.desc}</div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Stats bar */}
        <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={1}
          style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", background: "#111820", border: "1px solid rgba(255,165,2,0.15)", borderRadius: 12, overflow: "hidden" }}>
          {[
            { val: "$0", label: "Monthly Cost", sub: "Google's free quota", color: "#ffa502" },
            { val: "2",  label: "Files to Paste", sub: "Code.gs + Index.html", color: "#1e90ff" },
            { val: "8",  label: "CONFIG Keys", sub: "Everything customisable", color: "#9c5fff" },
            { val: "15m",label: "To Deploy", sub: "From zero to live URL", color: "#2ed573" },
          ].map((s, i) => (
            <div key={i} style={{ padding: "18px 20px", borderRight: i < 3 ? "1px solid rgba(255,255,255,0.06)" : "none", display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ fontSize: 28, fontWeight: 900, fontFamily: "'Space Mono', monospace", color: s.color }}>{s.val}</div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#c9d1d9" }}>{s.label}</div>
                <div style={{ fontSize: 11, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif" }}>{s.sub}</div>
              </div>
            </div>
          ))}
        </motion.div>
      </section>

      {/* ── CTA ── */}
      <section style={{ padding: "100px 32px", background: "#0d1117", textAlign: "center" }}>
        <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} style={{ maxWidth: 680, margin: "0 auto" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(46,213,115,0.1)", border: "1px solid rgba(46,213,115,0.25)", borderRadius: 20, padding: "5px 16px", marginBottom: 24 }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#2ed573" }} />
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", textTransform: "uppercase" as const, color: "#2ed573" }}>Ready to Deploy</span>
          </div>
          <h2 style={{ fontSize: 52, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.1, marginBottom: 18 }}>
            Your team.<br />
            <span style={{ background: "linear-gradient(90deg, #1e90ff, #9c5fff, #00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Your risk profiles.</span>
          </h2>
          <p style={{ fontSize: 16, color: "#8b949e", lineHeight: 1.7, fontFamily: "'Space Grotesk', sans-serif", marginBottom: 36 }}>
            A fully structured OSINT investigation tool — built on Google Apps Script, deployed in 15 minutes, and customised for any team with 8 CONFIG keys.
          </p>

          {/* 3-step summary */}
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 0, marginBottom: 40 }}>
            {[
              { num: "01", label: "Customise", sub: "Update 8 CONFIG keys", color: "#1e90ff" },
              { num: "02", label: "Deploy", sub: "Publish as Web App", color: "#9c5fff" },
              { num: "03", label: "Share", sub: "Send the URL", color: "#2ed573" },
            ].map((s, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 0 }}>
                <div style={{ textAlign: "center" as const, padding: "0 20px" }}>
                  <div style={{ width: 44, height: 44, borderRadius: 10, background: `${s.color}18`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Space Mono', monospace", fontSize: 16, fontWeight: 900, color: s.color, margin: "0 auto 10px" }}>{s.num}</div>
                  <div style={{ fontSize: 14, fontWeight: 800 }}>{s.label}</div>
                  <div style={{ fontSize: 12, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", marginTop: 4 }}>{s.sub}</div>
                </div>
                {i < 2 && <ChevronRight size={20} color="#2a3a4d" />}
              </div>
            ))}
          </div>

          {/* CTA buttons */}
          <div style={{ display: "flex", justifyContent: "center", gap: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "14px 28px", borderRadius: 10, background: "linear-gradient(135deg, #1e90ff, #9c5fff)", color: "#fff", fontSize: 14, fontWeight: 800, cursor: "pointer" }}>
              <Download size={16} /> Get the Template
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "14px 28px", borderRadius: 10, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.12)", color: "#c9d1d9", fontSize: 14, fontWeight: 800, cursor: "pointer" }}>
              <ExternalLink size={16} /> View Setup Guide
            </div>
          </div>
        </motion.div>
      </section>

      {/* ── FOOTER ── */}
      <footer style={{ padding: "32px", borderTop: "1px solid rgba(255,255,255,0.06)", display: "flex", justifyContent: "space-between", alignItems: "center", maxWidth: 1200, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Shield size={18} color="#1e90ff" />
          <span style={{ fontSize: 13, fontWeight: 700 }}>Online Risk Profile</span>
          <span style={{ fontSize: 12, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif" }}>— Template v1.0</span>
        </div>
        <div style={{ fontSize: 12, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif" }}>Built on Google Apps Script · $0/month · Any team</div>
      </footer>

    </div>
  );
}
