/**
 * Report Builder Showcase — Home.tsx
 * Design: Elevated Corporate Midnight
 * Aesthetic: Deep navy command-centre with electric blue accents, glass morphism, bento grid
 * Font: Sora (display) + Space Grotesk (body) + Space Mono (code/data)
 * Colors: #0a0e14 bg, #1e90ff primary, #9c5fff secondary, #00d4ff accent
 */

import { motion } from "framer-motion";
import {
  FileText, Layers, Zap, Download, Mail, Shield, Clock, CheckCircle,
  ChevronRight, Star, BarChart3, BookOpen, Settings, Users, Archive
} from "lucide-react";

const HERO_BG = "https://cdn.manus.im/uploads/webdev/6e1d6a5b-d2e0-4b5e-9a6e-1f3b2c4d5e6f/hero-bg.png";

const fadeUp = {
  hidden: { opacity: 0, y: 32 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.6, delay: i * 0.1, ease: "easeOut" as const }
  })
};

const features = [
  { icon: FileText, title: "3 Report Types", desc: "Standard, Detailed, and Summary templates — each with pre-configured sections and AI prompts.", accent: "#1e90ff" },
  { icon: Layers, title: "4-Step Workflow", desc: "Draft → Review → Approved → Complete. Every report moves through a clear, trackable pipeline.", accent: "#9c5fff" },
  { icon: Zap, title: "AI Prompt Library", desc: "One-click prompts for every section. Copy to clipboard and paste into any AI tool instantly.", accent: "#00d4ff" },
  { icon: Download, title: "Export to Google Docs", desc: "Publish any report directly to a formatted Google Doc in your team's Drive folder.", accent: "#2ed573" },
  { icon: Mail, title: "Email Notifications", desc: "Automatic status-change emails keep reviewers and approvers in the loop at every stage.", accent: "#ffa502" },
  { icon: Archive, title: "Draft Management", desc: "Auto-save every 30 seconds. Up to 50 drafts stored per user with full version history.", accent: "#ff4757" },
  { icon: Shield, title: "Audit Trail", desc: "Every action is logged with timestamp and user — full accountability for compliance.", accent: "#1e90ff" },
  { icon: BookOpen, title: "Reference Links", desc: "Configurable quick-access links to documentation, guidelines, and research tools.", accent: "#9c5fff" },
];

const reportTypes = [
  {
    icon: "📄",
    name: "Standard Report",
    desc: "General purpose",
    sections: ["Overview", "Findings", "Recommendations", "Conclusion"],
    color: "#1e90ff"
  },
  {
    icon: "📋",
    name: "Detailed Report",
    desc: "Comprehensive analysis",
    sections: ["Executive Summary", "Background", "Methodology", "Detailed Findings", "Analysis", "Recommendations", "Appendix"],
    color: "#9c5fff"
  },
  {
    icon: "📝",
    name: "Summary Report",
    desc: "Executive brief",
    sections: ["Key Points", "Summary", "Next Steps"],
    color: "#00d4ff"
  }
];

const workflowSteps = [
  { step: "01", label: "Draft", desc: "Author creates the report, fills sections, uses AI prompts", icon: "✍️", color: "#1e90ff" },
  { step: "02", label: "Review", desc: "Reviewer checks content, leaves feedback, requests changes", icon: "🔍", color: "#9c5fff" },
  { step: "03", label: "Approved", desc: "Senior approver signs off — report is locked and final", icon: "✅", color: "#2ed573" },
  { step: "04", label: "Complete", desc: "Exported to Google Docs and distributed to stakeholders", icon: "📤", color: "#ffa502" },
];

const configSections = [
  { key: "APP_NAME", example: "'Incident Report Builder'", desc: "Name shown in the header and email notifications" },
  { key: "TEAM_NAME", example: "'Trust & Safety Team'", desc: "Displayed in the header subtitle and exported documents" },
  { key: "PRIMARY_COLOR", example: "'#0066cc'", desc: "Brand colour applied to buttons, borders, and accents" },
  { key: "REPORT_TYPES", example: "[ { id: 'incident', name: 'Incident Report' } ]", desc: "Define your own report types with custom icons and descriptions" },
  { key: "SECTIONS", example: "{ incident: [ { id: 'timeline', title: 'Timeline' } ] }", desc: "Configure sections per report type — mark each as required or optional" },
  { key: "PROMPTS", example: "{ overview: { label: 'Generate Overview', prompt: '...' } }", desc: "Custom AI prompts for each section, with [SUBJECT] placeholder" },
  { key: "OUTPUT_FOLDER_ID", example: "'1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs'", desc: "Google Drive folder ID for exported Google Docs" },
  { key: "REFERENCE_LINKS", example: "[ { name: 'Playbook', url: '...' } ]", desc: "Quick-access links shown in the References panel" },
];

const deploySteps = [
  { num: "01", icon: "🌐", title: "Create GAS Project", body: "Go to script.google.com → New project. Name it for your team.", code: "script.google.com" },
  { num: "02", icon: "📋", title: "Paste 2 Files", body: "Add Code.gs and Index.html to the project editor.", code: "2 files total" },
  { num: "03", icon: "⚙️", title: "Customise CONFIG", body: "Edit the 8 CONFIG sections at the top of Code.gs for your team.", code: "8 config keys" },
  { num: "04", icon: "🚀", title: "Deploy as Web App", body: "Deploy → New deployment → Web app → Set access → Deploy.", code: "Deploy → Web App" },
  { num: "05", icon: "🔗", title: "Copy the URL", body: "Google generates a permanent Web App URL. Copy it.", code: "yourscript.run/exec" },
  { num: "06", icon: "✅", title: "Share with Your Team", body: "Send the URL. Anyone with access can start building reports instantly.", code: "Done." },
];

export default function Home() {
  return (
    <div style={{ background: "#0a0e14", minHeight: "100vh", fontFamily: "'Sora', sans-serif", color: "#e6edf3", overflowX: "hidden" }}>

      {/* ── GOOGLE FONTS ── */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800;900&family=Space+Grotesk:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-track { background: #0a0e14; } ::-webkit-scrollbar-thumb { background: #1e90ff44; border-radius: 3px; }
        .grid-bg {
          background-image: linear-gradient(rgba(30,144,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(30,144,255,0.04) 1px, transparent 1px);
          background-size: 60px 60px;
        }
      `}</style>

      {/* ── NAV ── */}
      <nav style={{ position: "sticky", top: 0, zIndex: 50, background: "rgba(10,14,20,0.85)", backdropFilter: "blur(16px)", borderBottom: "1px solid rgba(30,144,255,0.1)", padding: "0 48px", display: "flex", alignItems: "center", justifyContent: "space-between", height: 64 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: "linear-gradient(135deg, #1e90ff, #9c5fff)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 14 }}>RB</div>
          <span style={{ fontWeight: 800, fontSize: 16, letterSpacing: "-0.02em" }}>Report Builder</span>
        </div>
        <div style={{ display: "flex", gap: 32, fontSize: 13, color: "#8b949e" }}>
          {["Features", "Report Types", "Workflow", "Deploy"].map(l => (
            <a key={l} href={`#${l.toLowerCase().replace(" ", "-")}`} style={{ color: "#8b949e", textDecoration: "none", transition: "color 0.2s" }}
              onMouseEnter={e => (e.currentTarget.style.color = "#e6edf3")}
              onMouseLeave={e => (e.currentTarget.style.color = "#8b949e")}>{l}</a>
          ))}
        </div>
        <div style={{ padding: "8px 20px", background: "linear-gradient(135deg, #1e90ff, #9c5fff)", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Get Template</div>
      </nav>

      {/* ── HERO ── */}
      <section style={{ position: "relative", minHeight: "100vh", display: "flex", alignItems: "center", overflow: "hidden" }}>
        {/* BG image */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: `url(${HERO_BG})`, backgroundSize: "cover", backgroundPosition: "center", opacity: 0.35 }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg, rgba(10,14,20,0.9) 0%, rgba(10,14,20,0.6) 50%, rgba(10,14,20,0.85) 100%)" }} />
        {/* Grid */}
        <div className="grid-bg" style={{ position: "absolute", inset: 0, opacity: 0.6 }} />
        {/* Glow */}
        <div style={{ position: "absolute", top: "20%", right: "10%", width: 500, height: 500, borderRadius: "50%", background: "radial-gradient(circle, rgba(30,144,255,0.12) 0%, transparent 70%)", pointerEvents: "none" }} />

        <div style={{ position: "relative", zIndex: 2, maxWidth: 1200, margin: "0 auto", padding: "0 48px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 80, alignItems: "center" }}>
          {/* Left */}
          <div>
            <motion.div initial="hidden" animate="visible" custom={0} variants={fadeUp}
              style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(30,144,255,0.1)", border: "1px solid rgba(30,144,255,0.3)", borderRadius: 20, padding: "6px 16px", fontSize: 11, fontWeight: 700, color: "#1e90ff", letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: 24 }}>
              <Star size={10} /> Google Apps Script Template
            </motion.div>
            <motion.h1 initial="hidden" animate="visible" custom={1} variants={fadeUp}
              style={{ fontSize: 60, fontWeight: 900, lineHeight: 1.05, letterSpacing: "-0.03em", marginBottom: 20 }}>
              Structured<br />
              <span style={{ background: "linear-gradient(90deg, #1e90ff, #9c5fff, #00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Report Builder</span><br />
              for Any Team
            </motion.h1>
            <motion.p initial="hidden" animate="visible" custom={2} variants={fadeUp}
              style={{ fontSize: 17, color: "#8b949e", lineHeight: 1.7, marginBottom: 36, fontFamily: "'Space Grotesk', sans-serif", maxWidth: 480 }}>
              A fully configurable Google Apps Script template for building structured reports with AI-assisted writing, 4-step workflow approval, Google Docs export, and email notifications — deployed in under 15 minutes.
            </motion.p>
            <motion.div initial="hidden" animate="visible" custom={3} variants={fadeUp} style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
              <div style={{ padding: "14px 28px", background: "linear-gradient(135deg, #1e90ff, #9c5fff)", borderRadius: 10, fontWeight: 700, fontSize: 15, cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}>
                Download Template <ChevronRight size={16} />
              </div>
              <div style={{ padding: "14px 28px", background: "rgba(30,144,255,0.1)", border: "1px solid rgba(30,144,255,0.3)", borderRadius: 10, fontWeight: 700, fontSize: 15, cursor: "pointer" }}>
                View Demo
              </div>
            </motion.div>
          </div>

          {/* Right — mock UI card */}
          <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8, delay: 0.3, ease: "easeOut" }}>
            <div style={{ background: "rgba(17,24,32,0.9)", border: "1px solid rgba(30,144,255,0.2)", borderRadius: 16, padding: 24, backdropFilter: "blur(20px)", boxShadow: "0 24px 80px rgba(0,0,0,0.5)" }}>
              {/* Mock header */}
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20, paddingBottom: 16, borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                <div style={{ width: 32, height: 32, borderRadius: 6, background: "linear-gradient(135deg,#1e90ff,#9c5fff)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 12 }}>RB</div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>Report Builder</div>
                  <div style={{ fontSize: 10, color: "#8b949e" }}>Trust & Safety Team</div>
                </div>
                <div style={{ marginLeft: "auto", padding: "4px 12px", background: "rgba(30,144,255,0.15)", border: "1px solid rgba(30,144,255,0.3)", borderRadius: 6, fontSize: 11, color: "#1e90ff", fontWeight: 700 }}>New Report</div>
              </div>
              {/* Mock workflow bar */}
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 20, position: "relative" }}>
                <div style={{ position: "absolute", top: 16, left: "10%", right: "10%", height: 2, background: "rgba(255,255,255,0.06)" }} />
                {["Draft", "Review", "Approved", "Complete"].map((s, i) => (
                  <div key={s} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, zIndex: 1 }}>
                    <div style={{ width: 32, height: 32, borderRadius: "50%", background: i === 0 ? "#1e90ff" : i < 1 ? "#2ed573" : "rgba(255,255,255,0.06)", border: i === 0 ? "none" : "2px solid rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: i <= 0 ? "#fff" : "#4d5d6d" }}>
                      {i < 0 ? "✓" : i + 1}
                    </div>
                    <span style={{ fontSize: 9, color: i === 0 ? "#1e90ff" : "#4d5d6d", fontWeight: 600, letterSpacing: "0.5px" }}>{s}</span>
                  </div>
                ))}
              </div>
              {/* Mock sections */}
              {[
                { label: "Overview *", placeholder: "AI-generated overview of the subject...", filled: true },
                { label: "Findings *", placeholder: "Primary findings and supporting evidence...", filled: false },
                { label: "Recommendations", placeholder: "Actionable recommendations...", filled: false },
              ].map(sec => (
                <div key={sec.label} style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "#8b949e", marginBottom: 4, letterSpacing: "0.5px" }}>{sec.label}</div>
                  <div style={{ background: sec.filled ? "rgba(30,144,255,0.05)" : "rgba(255,255,255,0.02)", border: `1px solid ${sec.filled ? "rgba(30,144,255,0.2)" : "rgba(255,255,255,0.06)"}`, borderRadius: 6, padding: "8px 10px", fontSize: 10, color: sec.filled ? "#c9d1d9" : "#4d5d6d", minHeight: 36 }}>
                    {sec.filled ? "This report covers the analysis of the subject matter with key context, scope of analysis, and primary objectives clearly defined..." : sec.placeholder}
                  </div>
                </div>
              ))}
              {/* Mock AI prompts */}
              <div style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                <div style={{ fontSize: 10, color: "#8b949e", marginBottom: 8 }}>🤖 AI Prompts</div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {["Generate Overview", "Analyze Findings", "Get Recommendations", "Create Summary"].map(p => (
                    <div key={p} style={{ padding: "4px 10px", background: "rgba(30,144,255,0.08)", border: "1px solid rgba(30,144,255,0.25)", borderRadius: 12, fontSize: 9, color: "#1e90ff", fontWeight: 600 }}>{p}</div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Stats bar */}
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, borderTop: "1px solid rgba(30,144,255,0.1)", background: "rgba(10,14,20,0.8)", backdropFilter: "blur(16px)", display: "flex", justifyContent: "center", gap: 0 }}>
          {[
            { val: "3", label: "Report Types" },
            { val: "4", label: "Workflow Steps" },
            { val: "8", label: "Config Sections" },
            { val: "15 min", label: "To Deploy" },
            { val: "$0", label: "Monthly Cost" },
            { val: "100%", label: "Google Workspace" },
          ].map((s, i) => (
            <div key={i} style={{ flex: 1, padding: "20px 24px", textAlign: "center", borderRight: i < 5 ? "1px solid rgba(30,144,255,0.08)" : "none" }}>
              <div style={{ fontSize: 22, fontWeight: 900, color: "#1e90ff", fontFamily: "'Space Mono', monospace" }}>{s.val}</div>
              <div style={{ fontSize: 10, color: "#8b949e", marginTop: 4, letterSpacing: "0.5px", textTransform: "uppercase" }}>{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section id="features" style={{ padding: "100px 48px", maxWidth: 1200, margin: "0 auto" }}>
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} variants={fadeUp} style={{ textAlign: "center", marginBottom: 60 }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", color: "#1e90ff", textTransform: "uppercase", marginBottom: 12 }}>Capabilities</div>
          <h2 style={{ fontSize: 44, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 16 }}>Everything your team needs<br />to write better reports, faster</h2>
          <p style={{ fontSize: 16, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", maxWidth: 520, margin: "0 auto" }}>Eight built-in features, all configurable from a single CONFIG object at the top of Code.gs.</p>
        </motion.div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16 }}>
          {features.map((f, i) => (
            <motion.div key={f.title} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={i * 0.5} variants={fadeUp}
              style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 12, padding: 24, transition: "border-color 0.2s" }}
              onMouseEnter={e => (e.currentTarget.style.borderColor = `${f.accent}44`)}
              onMouseLeave={e => (e.currentTarget.style.borderColor = "rgba(255,255,255,0.06)")}>
              <div style={{ width: 44, height: 44, borderRadius: 10, background: `${f.accent}18`, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
                <f.icon size={20} color={f.accent} />
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>{f.title}</div>
              <div style={{ fontSize: 12, color: "#8b949e", lineHeight: 1.6, fontFamily: "'Space Grotesk', sans-serif" }}>{f.desc}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── REPORT TYPES ── */}
      <section id="report-types" style={{ padding: "80px 48px", background: "#0d1117" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} variants={fadeUp} style={{ textAlign: "center", marginBottom: 60 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", color: "#9c5fff", textTransform: "uppercase", marginBottom: 12 }}>Templates</div>
            <h2 style={{ fontSize: 44, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 16 }}>Three report types,<br />fully customisable</h2>
            <p style={{ fontSize: 16, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", maxWidth: 480, margin: "0 auto" }}>Each type has its own section structure and AI prompts. Add your own types in the CONFIG.</p>
          </motion.div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 24 }}>
            {reportTypes.map((rt, i) => (
              <motion.div key={rt.name} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={i * 0.5} variants={fadeUp}
                style={{ background: "#111820", border: `1px solid ${rt.color}22`, borderRadius: 16, padding: 28, position: "relative", overflow: "hidden" }}>
                <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: `linear-gradient(90deg, ${rt.color}, transparent)` }} />
                <div style={{ fontSize: 36, marginBottom: 16 }}>{rt.icon}</div>
                <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 4 }}>{rt.name}</div>
                <div style={{ fontSize: 12, color: "#8b949e", marginBottom: 20, fontFamily: "'Space Grotesk', sans-serif" }}>{rt.desc}</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {rt.sections.map(s => (
                    <div key={s} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#c9d1d9", fontFamily: "'Space Grotesk', sans-serif" }}>
                      <CheckCircle size={12} color={rt.color} />
                      {s}
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid rgba(255,255,255,0.06)", fontSize: 11, color: rt.color, fontWeight: 700, fontFamily: "'Space Mono', monospace" }}>
                  {rt.sections.length} sections configured
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── WORKFLOW ── */}
      <section id="workflow" style={{ padding: "100px 48px", maxWidth: 1200, margin: "0 auto" }}>
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} variants={fadeUp} style={{ textAlign: "center", marginBottom: 60 }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", color: "#00d4ff", textTransform: "uppercase", marginBottom: 12 }}>Approval Pipeline</div>
          <h2 style={{ fontSize: 44, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 16 }}>4-step workflow,<br />built into every report</h2>
          <p style={{ fontSize: 16, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", maxWidth: 480, margin: "0 auto" }}>Every report follows the same approval path. Email notifications fire automatically at each transition.</p>
        </motion.div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 0, position: "relative" }}>
          {/* Connector line */}
          <div style={{ position: "absolute", top: 40, left: "12.5%", right: "12.5%", height: 2, background: "linear-gradient(90deg, #1e90ff, #9c5fff, #2ed573, #ffa502)", opacity: 0.3 }} />
          {workflowSteps.map((ws, i) => (
            <motion.div key={ws.step} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={i * 0.5} variants={fadeUp}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", padding: "0 16px", position: "relative", zIndex: 1 }}>
              <div style={{ width: 80, height: 80, borderRadius: "50%", background: `${ws.color}18`, border: `2px solid ${ws.color}44`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, marginBottom: 20 }}>
                {ws.icon}
              </div>
              <div style={{ fontSize: 10, fontWeight: 700, color: ws.color, letterSpacing: "1.5px", marginBottom: 8, fontFamily: "'Space Mono', monospace" }}>STEP {ws.step}</div>
              <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 10 }}>{ws.label}</div>
              <div style={{ fontSize: 12, color: "#8b949e", lineHeight: 1.6, fontFamily: "'Space Grotesk', sans-serif" }}>{ws.desc}</div>
            </motion.div>
          ))}
        </div>

        {/* Email notification callout */}
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} variants={fadeUp}
          style={{ marginTop: 60, background: "#111820", border: "1px solid rgba(30,144,255,0.15)", borderRadius: 16, padding: "28px 36px", display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ width: 56, height: 56, borderRadius: 12, background: "rgba(30,144,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <Mail size={24} color="#1e90ff" />
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>Automatic email notifications at every step</div>
            <div style={{ fontSize: 13, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif" }}>When a report advances from Draft → Review, Review → Approved, or Approved → Complete, the system automatically emails the relevant stakeholders using Gmail. Configure recipients in the CONFIG NOTIFICATIONS section.</div>
          </div>
          <div style={{ marginLeft: "auto", padding: "10px 20px", background: "rgba(30,144,255,0.1)", border: "1px solid rgba(30,144,255,0.25)", borderRadius: 8, fontSize: 11, color: "#1e90ff", fontWeight: 700, whiteSpace: "nowrap", fontFamily: "'Space Mono', monospace" }}>
            NOTIFICATIONS.ccList: []
          </div>
        </motion.div>
      </section>

      {/* ── CONFIG SECTIONS ── */}
      <section style={{ padding: "80px 48px", background: "#0d1117" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} variants={fadeUp} style={{ marginBottom: 48 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", color: "#2ed573", textTransform: "uppercase", marginBottom: 12 }}>Customisation</div>
            <h2 style={{ fontSize: 44, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 16 }}>8 config keys.<br />Infinite possibilities.</h2>
            <p style={{ fontSize: 16, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", maxWidth: 520 }}>Every aspect of the Report Builder is controlled from a single CONFIG object at the top of Code.gs. No other files need editing.</p>
          </motion.div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {configSections.map((cs, i) => (
              <motion.div key={cs.key} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={i * 0.3} variants={fadeUp}
                style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 10, padding: "18px 20px", display: "flex", gap: 16, alignItems: "flex-start" }}>
                <div style={{ flexShrink: 0 }}>
                  <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 11, color: "#1e90ff", fontWeight: 700, background: "rgba(30,144,255,0.08)", border: "1px solid rgba(30,144,255,0.2)", borderRadius: 6, padding: "3px 8px", marginBottom: 6 }}>{cs.key}</div>
                  <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 10, color: "#8b949e" }}>{cs.example}</div>
                </div>
                <div style={{ fontSize: 12, color: "#8b949e", lineHeight: 1.5, fontFamily: "'Space Grotesk', sans-serif", paddingTop: 4 }}>{cs.desc}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── DEPLOY ── */}
      <section id="deploy" style={{ padding: "100px 48px", maxWidth: 1200, margin: "0 auto" }}>
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} variants={fadeUp} style={{ textAlign: "center", marginBottom: 60 }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", color: "#1e90ff", textTransform: "uppercase", marginBottom: 12 }}>Deployment</div>
          <h2 style={{ fontSize: 44, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 16 }}>Live in 15 minutes.<br />No servers. No cost.</h2>
        </motion.div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 0 }}>
          {deploySteps.map((ds, i) => (
            <motion.div key={ds.num} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={i * 0.3} variants={fadeUp}
              style={{ background: "#111820", borderRight: i < 5 ? "1px solid rgba(255,255,255,0.04)" : "none", padding: "24px 16px", display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: "#1e90ff", fontFamily: "'Space Mono', monospace", letterSpacing: "1px", marginBottom: 12 }}>STEP {ds.num}</div>
              <div style={{ fontSize: 22, marginBottom: 10 }}>{ds.icon}</div>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>{ds.title}</div>
              <div style={{ fontSize: 11, color: "#8b949e", lineHeight: 1.5, fontFamily: "'Space Grotesk', sans-serif", marginBottom: 12, flex: 1 }}>{ds.body}</div>
              <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 9, color: "#1e90ff", background: "rgba(30,144,255,0.08)", border: "1px solid rgba(30,144,255,0.15)", borderRadius: 4, padding: "3px 8px", alignSelf: "flex-start" }}>{ds.code}</div>
            </motion.div>
          ))}
        </div>

        {/* Zero-cost bar */}
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} variants={fadeUp}
          style={{ marginTop: 24, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", border: "1px solid rgba(30,144,255,0.12)", borderRadius: 12, overflow: "hidden" }}>
          {[
            { icon: "🔒", title: "Runs on Your Google Account", detail: "No external servers — all compute stays within Google's infrastructure" },
            { icon: "🔑", title: "No API Keys Required", detail: "Core features work out of the box — no third-party keys needed" },
            { icon: "♾️", title: "Unlimited Team Access", detail: "Share one URL with your entire team — no per-seat licensing" },
          ].map((f, i) => (
            <div key={f.title} style={{ display: "flex", alignItems: "center", gap: 16, padding: "20px 24px", background: "#111820", borderRight: i < 2 ? "1px solid rgba(30,144,255,0.08)" : "none" }}>
              <div style={{ fontSize: 24, flexShrink: 0 }}>{f.icon}</div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>{f.title}</div>
                <div style={{ fontSize: 11, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif" }}>{f.detail}</div>
              </div>
            </div>
          ))}
        </motion.div>
      </section>

      {/* ── CTA ── */}
      <section style={{ padding: "100px 48px", background: "#0d1117", textAlign: "center", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: 600, height: 600, borderRadius: "50%", background: "radial-gradient(circle, rgba(30,144,255,0.08) 0%, transparent 70%)", pointerEvents: "none" }} />
        <div style={{ position: "relative", zIndex: 2, maxWidth: 640, margin: "0 auto" }}>
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} variants={fadeUp}>
            <div style={{ fontSize: 48, marginBottom: 24 }}>📄</div>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", color: "#1e90ff", textTransform: "uppercase", marginBottom: 16 }}>Ready to Deploy</div>
            <h2 style={{ fontSize: 52, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 16 }}>Your team.<br /><span style={{ background: "linear-gradient(90deg, #1e90ff, #9c5fff, #00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Your reports.</span></h2>
            <p style={{ fontSize: 16, color: "#8b949e", lineHeight: 1.7, fontFamily: "'Space Grotesk', sans-serif", marginBottom: 40 }}>
              Download the generic template, customise 8 CONFIG keys for your team, and deploy as a Google Apps Script Web App — live in under 15 minutes, at zero cost.
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", marginBottom: 32 }}>
              {["1 Download Template", "2 Customise 8 Keys", "3 Deploy as Web App"].map((s, i) => (
                <div key={s} style={{ display: "flex", alignItems: "center", gap: 8, background: "#111820", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10, padding: "12px 20px" }}>
                  <div style={{ width: 22, height: 22, borderRadius: "50%", background: "linear-gradient(135deg,#1e90ff,#9c5fff)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 900 }}>{i + 1}</div>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>{s.slice(2)}</span>
                </div>
              ))}
            </div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 16, background: "#111820", border: "1px solid rgba(30,144,255,0.25)", borderRadius: 12, padding: "16px 28px" }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: "#6e7681", letterSpacing: "1.5px", textTransform: "uppercase", fontFamily: "'Space Mono', monospace" }}>Start Here</span>
              <div style={{ width: 1, height: 24, background: "#2a3a4d" }} />
              <span style={{ fontSize: 14, fontWeight: 700, color: "#1e90ff", fontFamily: "'Space Mono', monospace" }}>script.google.com</span>
              <span style={{ fontSize: 11, color: "#8b949e", fontFamily: "'Space Mono', monospace" }}>→ New Project → Paste 2 files → Deploy</span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer style={{ padding: "32px 48px", borderTop: "1px solid rgba(255,255,255,0.06)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 28, height: 28, borderRadius: 6, background: "linear-gradient(135deg,#1e90ff,#9c5fff)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 11 }}>RB</div>
          <span style={{ fontSize: 13, fontWeight: 700 }}>Report Builder</span>
        </div>
        <div style={{ fontSize: 11, color: "#4d5d6d", fontFamily: "'Space Grotesk', sans-serif" }}>Google Apps Script Template · No servers · No cost · Runs on your Google account</div>
        <div style={{ display: "flex", gap: 16 }}>
          {[Settings, Users, BarChart3].map((Icon, i) => (
            <div key={i} style={{ width: 32, height: 32, borderRadius: 8, background: "rgba(255,255,255,0.04)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
              <Icon size={14} color="#4d5d6d" />
            </div>
          ))}
        </div>
      </footer>

      {/* Bottom gradient bar */}
      <div style={{ height: 3, background: "linear-gradient(90deg, #1e90ff, #9c5fff, #00d4ff, #1e90ff)" }} />
    </div>
  );
}
