/**
 * Investigation Report Builder — Showcase Page
 * Design: Elevated Corporate Midnight
 * - Deep navy (#0a0e14) background with circuit-grid overlay
 * - Electric blue (#1e90ff) + indigo (#9c5fff) + teal (#00d4ff) accents
 * - Sora display font + Space Grotesk body
 * - Glassmorphism cards, bento grid layout, animated hero
 */

import { motion } from "framer-motion";
import {
  FileText, Clock, Image, FolderOpen, Download, Brain,
  BarChart2, Keyboard, ChevronRight, CheckCircle, Zap,
  Shield, Users, Settings, Database
} from "lucide-react";

const HERO_BG = "https://cdn2.manus.im/webdev/images/0c7e0b0d-a2d5-4d72-8e7f-5b3d9a1c6e4f.png";

const fadeUp = {
  hidden: { opacity: 0, y: 32 },
  visible: (i = 0) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.6, delay: i * 0.1, ease: "easeOut" as const }
  })
};

const features = [
  { icon: FileText, color: "#1e90ff", label: "Structured Report Builder", desc: "Case info, basis, timeline, summary, and recommendations — all in one guided form." },
  { icon: Clock, color: "#9c5fff", label: "Timeline Builder", desc: "Add chronological entries with timestamps, event types, profile info, and badge reads." },
  { icon: Image, color: "#00d4ff", label: "Image Annotation Editor", desc: "Draw arrows, circles, rectangles, freehand lines, and text overlays directly on screenshots." },
  { icon: FolderOpen, color: "#2ed573", label: "Draft Management", desc: "Save, load, duplicate, and delete drafts stored securely in your Google Drive folder." },
  { icon: Download, color: "#ffa502", label: "Export to Google Docs", desc: "Generate a fully formatted Google Doc with 6.5\" images, tables, and section headers." },
  { icon: Brain, color: "#ff4757", label: "AI Integration Ready", desc: "Placeholder functions for paragraph generation, summary writing, and smart recommendations." },
  { icon: BarChart2, color: "#1e90ff", label: "Dashboard & Stats", desc: "View report counts, investigation metrics, and activity feed at a glance." },
  { icon: Clock, color: "#9c5fff", label: "Time Tracker", desc: "Built-in stopwatch to track time spent per investigation session with start/pause/reset." },
  { icon: Keyboard, color: "#00d4ff", label: "Keyboard Shortcuts", desc: "Ctrl+S (Save), Ctrl+E (Export), Ctrl+N (New), Ctrl+P (Print) for power users." },
];

const reportFields = [
  "Case ID / Case Name",
  "Incident Date & Location",
  "Category & Subcategory",
  "Subject Name & Subject ID",
  "Business Unit",
  "Investigator Name",
  "Basis for Investigation",
  "Timeline of Events",
  "Summary of Investigation",
  "Recommendations",
];

const timelineFields = [
  "Timestamp",
  "Description",
  "Event Type",
  "Profile Information",
  "Badge / Access Read",
  "Subject Identification",
  "Annotated Images",
];

const configKeys = [
  { key: "APP_NAME", val: "'Investigation Report Builder'", desc: "Title shown in the header" },
  { key: "TEAM_NAME", val: "'Your Team Name'", desc: "Team/org name used in exports" },
  { key: "DRAFTS_FOLDER_ID", val: "'YOUR_FOLDER_ID_HERE'", desc: "Google Drive folder for drafts" },
  { key: "CATEGORIES", val: "['Cat 1', 'Cat 2', ...]", desc: "Report category dropdown options" },
  { key: "SUBCATEGORIES", val: "['Sub A', 'Sub B', ...]", desc: "Subcategory dropdown options" },
  { key: "DEFAULT_BUSINESS_UNIT", val: "'Your Organization'", desc: "Pre-filled business unit field" },
  { key: "EXPORT_IMAGE_WIDTH", val: "468", desc: "Image width in Google Docs (6.5 inches)" },
  { key: "AI_ENABLED", val: "false", desc: "Toggle AI assistant features on/off" },
];

const deploySteps = [
  { num: "01", color: "#1e90ff", icon: "🆕", title: "Create Apps Script project", desc: "Go to script.google.com → New project. Name it anything." },
  { num: "02", color: "#9c5fff", icon: "📋", title: "Paste Code.gs + Index.html", desc: "Replace the default Code.gs and add a new HTML file named Index." },
  { num: "03", color: "#00d4ff", icon: "📁", title: "Create a Drive drafts folder", desc: "Create a Google Drive folder, copy its ID, and paste into DRAFTS_FOLDER_ID." },
  { num: "04", color: "#ffa502", icon: "⚙️", title: "Customise the CONFIG object", desc: "Edit the 8 CONFIG keys at the top of Code.gs for your team." },
  { num: "05", color: "#2ed573", icon: "🚀", title: "Deploy as a Web App", desc: "Deploy → New deployment → Web App. Execute as: Me, access: Anyone in your org." },
  { num: "06", color: "#ff4757", icon: "📤", title: "Share the URL", desc: "Copy the Web App URL and send it to your team. No install required." },
];

export default function Home() {
  return (
    <div style={{ background: "#0a0e14", minHeight: "100vh", fontFamily: "'Sora', sans-serif", color: "#e6edf3" }}>

      {/* ── HERO ── */}
      <section style={{ position: "relative", minHeight: "100vh", display: "flex", alignItems: "center", overflow: "hidden" }}>
        {/* Background */}
        <div style={{
          position: "absolute", inset: 0,
          backgroundImage: `url(${HERO_BG})`,
          backgroundSize: "cover", backgroundPosition: "center",
          opacity: 0.35
        }} />
        <div style={{
          position: "absolute", inset: 0,
          background: "linear-gradient(135deg, rgba(10,14,20,0.95) 0%, rgba(10,14,20,0.7) 50%, rgba(10,14,20,0.9) 100%)"
        }} />
        {/* Grid overlay */}
        <div style={{
          position: "absolute", inset: 0,
          backgroundImage: "linear-gradient(rgba(30,144,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(30,144,255,0.04) 1px, transparent 1px)",
          backgroundSize: "60px 60px"
        }} />

        <div style={{ position: "relative", zIndex: 2, maxWidth: 1200, margin: "0 auto", padding: "0 48px", width: "100%" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 64, alignItems: "center" }}>

            {/* Left */}
            <motion.div initial="hidden" animate="visible" variants={fadeUp}>
              <div style={{
                display: "inline-flex", alignItems: "center", gap: 8,
                background: "rgba(30,144,255,0.1)", border: "1px solid rgba(30,144,255,0.3)",
                borderRadius: 20, padding: "6px 16px", marginBottom: 24
              }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#2ed573" }} />
                <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" as const, color: "#1e90ff" }}>
                  Google Apps Script Template
                </span>
              </div>

              <h1 style={{ fontSize: 56, fontWeight: 900, lineHeight: 1.05, letterSpacing: "-0.03em", marginBottom: 20 }}>
                Investigation<br />
                <span style={{ background: "linear-gradient(90deg, #1e90ff, #9c5fff, #00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                  Report Builder
                </span>
              </h1>

              <p style={{ fontSize: 17, color: "#8b949e", lineHeight: 1.7, marginBottom: 40, fontFamily: "'Space Grotesk', sans-serif" }}>
                A fully structured, AI-ready investigation reporting tool built on Google Apps Script. Deploy to any team in 15 minutes — no servers, no cost, no code changes required.
              </p>

              <div style={{ display: "flex", gap: 16, flexWrap: "wrap" as const }}>
                <div style={{
                  padding: "14px 28px", borderRadius: 10,
                  background: "linear-gradient(135deg, #1e90ff, #9c5fff)",
                  fontSize: 14, fontWeight: 800, color: "#fff", cursor: "pointer"
                }}>
                  Get the Template
                </div>
                <div style={{
                  padding: "14px 28px", borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.12)",
                  fontSize: 14, fontWeight: 700, color: "#c9d1d9", cursor: "pointer",
                  display: "flex", alignItems: "center", gap: 8
                }}>
                  View Setup Guide <ChevronRight size={14} />
                </div>
              </div>

              {/* Stats row */}
              <div style={{ display: "flex", gap: 32, marginTop: 48 }}>
                {[
                  { val: "$0", label: "Monthly Cost" },
                  { val: "15m", label: "To Deploy" },
                  { val: "2", label: "Files to Paste" },
                  { val: "8", label: "CONFIG Keys" },
                ].map(s => (
                  <div key={s.label}>
                    <div style={{ fontSize: 26, fontWeight: 900, color: "#1e90ff", fontFamily: "'Space Mono', monospace" }}>{s.val}</div>
                    <div style={{ fontSize: 11, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif" }}>{s.label}</div>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Right — mock report UI */}
            <motion.div
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, delay: 0.3, ease: "easeOut" }}
            >
              <div style={{
                background: "rgba(17,24,32,0.9)", border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: 16, overflow: "hidden",
                boxShadow: "0 32px 80px rgba(0,0,0,0.6)"
              }}>
                {/* Header bar */}
                <div style={{
                  background: "linear-gradient(135deg, #1e90ff, #0055db)",
                  padding: "14px 20px", display: "flex", justifyContent: "space-between", alignItems: "center"
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 700, color: "#fff" }}>
                    <FileText size={16} /> Investigation Report Builder
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {["Dashboard", "Timer", "Drafts"].map(b => (
                      <div key={b} style={{
                        background: "rgba(255,255,255,0.15)", borderRadius: 6,
                        padding: "4px 10px", fontSize: 11, color: "#fff", fontWeight: 600
                      }}>{b}</div>
                    ))}
                  </div>
                </div>

                {/* Form preview */}
                <div style={{ padding: 20 }}>
                  {/* Case info card */}
                  <div style={{
                    background: "#0d1117", border: "1px solid rgba(255,255,255,0.06)",
                    borderRadius: 10, marginBottom: 12, overflow: "hidden"
                  }}>
                    <div style={{
                      background: "rgba(255,255,255,0.03)", borderBottom: "1px solid rgba(255,255,255,0.06)",
                      padding: "10px 16px", fontSize: 12, fontWeight: 700, color: "#c9d1d9",
                      display: "flex", alignItems: "center", gap: 6
                    }}>
                      <FileText size={12} color="#1e90ff" /> Case Information
                    </div>
                    <div style={{ padding: 16, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                      {[
                        { label: "Case ID", val: "INV-2024-0847" },
                        { label: "Report Date", val: "2024-03-29" },
                        { label: "Category", val: "Policy Violation" },
                        { label: "Subcategory", val: "Internal" },
                      ].map(f => (
                        <div key={f.label}>
                          <div style={{ fontSize: 10, color: "#8b949e", marginBottom: 4, fontFamily: "'Space Grotesk', sans-serif" }}>{f.label}</div>
                          <div style={{
                            background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
                            borderRadius: 6, padding: "6px 10px", fontSize: 12, color: "#e6edf3"
                          }}>{f.val}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Timeline card */}
                  <div style={{
                    background: "#0d1117", border: "1px solid rgba(255,255,255,0.06)",
                    borderRadius: 10, overflow: "hidden"
                  }}>
                    <div style={{
                      background: "rgba(255,255,255,0.03)", borderBottom: "1px solid rgba(255,255,255,0.06)",
                      padding: "10px 16px", fontSize: 12, fontWeight: 700, color: "#c9d1d9",
                      display: "flex", justifyContent: "space-between", alignItems: "center"
                    }}>
                      <span style={{ display: "flex", alignItems: "center", gap: 6 }}><Clock size={12} color="#9c5fff" /> Timeline</span>
                      <div style={{
                        background: "#1e90ff", borderRadius: 5, padding: "3px 8px",
                        fontSize: 10, fontWeight: 700, color: "#fff"
                      }}>+ Add Entry</div>
                    </div>
                    <div style={{ padding: 16 }}>
                      {[
                        { time: "09:14", event: "Badge read — Main entrance", color: "#1e90ff" },
                        { time: "09:31", event: "CCTV review — Floor 3 corridor", color: "#9c5fff" },
                        { time: "10:05", event: "Interview conducted — Subject A", color: "#2ed573" },
                      ].map((e, i) => (
                        <div key={i} style={{ display: "flex", gap: 12, marginBottom: i < 2 ? 10 : 0, alignItems: "flex-start" }}>
                          <div style={{ width: 8, height: 8, borderRadius: "50%", background: e.color, marginTop: 4, flexShrink: 0 }} />
                          <div>
                            <div style={{ fontSize: 10, color: "#8b949e", fontFamily: "'Space Mono', monospace" }}>{e.time}</div>
                            <div style={{ fontSize: 11, color: "#c9d1d9" }}>{e.event}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                    {[
                      { label: "Save Draft", bg: "rgba(30,144,255,0.15)", color: "#1e90ff" },
                      { label: "Export to Docs", bg: "rgba(46,213,115,0.15)", color: "#2ed573" },
                      { label: "Annotate Image", bg: "rgba(156,95,255,0.15)", color: "#9c5fff" },
                    ].map(b => (
                      <div key={b.label} style={{
                        flex: 1, background: b.bg, border: `1px solid ${b.color}33`,
                        borderRadius: 7, padding: "8px 0", textAlign: "center" as const,
                        fontSize: 11, fontWeight: 700, color: b.color
                      }}>{b.label}</div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>

          </div>
        </div>
      </section>

      {/* ── FEATURES BENTO GRID ── */}
      <section style={{ padding: "100px 48px", maxWidth: 1200, margin: "0 auto" }}>
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} style={{ textAlign: "center" as const, marginBottom: 56 }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase" as const, color: "#1e90ff", marginBottom: 12 }}>Features</div>
          <h2 style={{ fontSize: 42, fontWeight: 900, letterSpacing: "-0.02em" }}>
            Everything your team needs<br />
            <span style={{ background: "linear-gradient(90deg, #1e90ff, #9c5fff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              to document investigations
            </span>
          </h2>
        </motion.div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
          {features.map((f, i) => (
            <motion.div
              key={f.label}
              custom={i * 0.05}
              initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}
              style={{
                background: "#111820", border: "1px solid rgba(255,255,255,0.06)",
                borderRadius: 14, padding: "24px 24px",
              }}
            >
              <div style={{
                width: 44, height: 44, borderRadius: 10, marginBottom: 16,
                background: `${f.color}18`, display: "flex", alignItems: "center", justifyContent: "center"
              }}>
                <f.icon size={20} color={f.color} />
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#e6edf3", marginBottom: 8 }}>{f.label}</div>
              <div style={{ fontSize: 12, color: "#8b949e", lineHeight: 1.6, fontFamily: "'Space Grotesk', sans-serif" }}>{f.desc}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── REPORT STRUCTURE ── */}
      <section style={{ padding: "80px 48px", background: "#0d1117" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} style={{ textAlign: "center" as const, marginBottom: 56 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase" as const, color: "#9c5fff", marginBottom: 12 }}>Report Structure</div>
            <h2 style={{ fontSize: 38, fontWeight: 900, letterSpacing: "-0.02em" }}>
              Every field your investigators need
            </h2>
          </motion.div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 32 }}>
            {/* Report fields */}
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}
              style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 14, padding: 28 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#e6edf3", marginBottom: 20, display: "flex", alignItems: "center", gap: 8 }}>
                <FileText size={16} color="#1e90ff" /> Report Form Fields
              </div>
              <div style={{ display: "flex", flexDirection: "column" as const, gap: 10 }}>
                {reportFields.map((field, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <CheckCircle size={14} color="#1e90ff" />
                    <span style={{ fontSize: 13, color: "#c9d1d9", fontFamily: "'Space Grotesk', sans-serif" }}>{field}</span>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Timeline fields */}
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0.1}
              style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 14, padding: 28 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#e6edf3", marginBottom: 20, display: "flex", alignItems: "center", gap: 8 }}>
                <Clock size={16} color="#9c5fff" /> Timeline Entry Fields
              </div>
              <div style={{ display: "flex", flexDirection: "column" as const, gap: 10, marginBottom: 24 }}>
                {timelineFields.map((field, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <CheckCircle size={14} color="#9c5fff" />
                    <span style={{ fontSize: 13, color: "#c9d1d9", fontFamily: "'Space Grotesk', sans-serif" }}>{field}</span>
                  </div>
                ))}
              </div>
              {/* Image annotation preview */}
              <div style={{
                background: "#0a0e14", border: "1px solid rgba(156,95,255,0.2)",
                borderRadius: 10, padding: 16
              }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#9c5fff", marginBottom: 10 }}>Image Annotation Tools</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" as const }}>
                  {["Arrow", "Circle", "Rectangle", "Freehand", "Text", "Colour Picker"].map(t => (
                    <div key={t} style={{
                      background: "rgba(156,95,255,0.1)", border: "1px solid rgba(156,95,255,0.2)",
                      borderRadius: 6, padding: "4px 10px", fontSize: 10, color: "#9c5fff", fontWeight: 600
                    }}>{t}</div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── CONFIG SECTION ── */}
      <section style={{ padding: "100px 48px", maxWidth: 1200, margin: "0 auto" }}>
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} style={{ marginBottom: 48 }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase" as const, color: "#00d4ff", marginBottom: 12 }}>Configuration</div>
          <h2 style={{ fontSize: 38, fontWeight: 900, letterSpacing: "-0.02em" }}>
            8 keys. Fully customised<br />
            <span style={{ background: "linear-gradient(90deg, #00d4ff, #1e90ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              for your team.
            </span>
          </h2>
        </motion.div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 32 }}>
          {/* Config table */}
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}
            style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 14, overflow: "hidden" }}>
            <div style={{
              background: "rgba(255,255,255,0.03)", borderBottom: "1px solid rgba(255,255,255,0.06)",
              padding: "14px 20px", fontSize: 12, fontWeight: 700, color: "#c9d1d9",
              display: "flex", alignItems: "center", gap: 6
            }}>
              <Settings size={13} color="#00d4ff" /> CONFIG Keys
            </div>
            <div>
              {configKeys.map((c, i) => (
                <div key={c.key} style={{
                  display: "flex", alignItems: "flex-start", gap: 16, padding: "12px 20px",
                  borderBottom: i < configKeys.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none"
                }}>
                  <div style={{
                    fontFamily: "'Space Mono', monospace", fontSize: 11, color: "#00d4ff",
                    background: "rgba(0,212,255,0.08)", borderRadius: 5, padding: "2px 8px",
                    flexShrink: 0, marginTop: 2
                  }}>{c.key}</div>
                  <div style={{ fontSize: 11, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", lineHeight: 1.5 }}>{c.desc}</div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Code block */}
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0.1}
            style={{ background: "#0d1117", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 14, overflow: "hidden" }}>
            <div style={{
              background: "rgba(255,255,255,0.03)", borderBottom: "1px solid rgba(255,255,255,0.06)",
              padding: "10px 20px", display: "flex", justifyContent: "space-between", alignItems: "center"
            }}>
              <span style={{ fontSize: 11, color: "#8b949e", fontFamily: "'Space Mono', monospace" }}>Code.gs — CONFIG</span>
              <div style={{ display: "flex", gap: 6 }}>
                {["#ff5f57", "#febc2e", "#28c840"].map(c => (
                  <div key={c} style={{ width: 10, height: 10, borderRadius: "50%", background: c }} />
                ))}
              </div>
            </div>
            <pre style={{
              padding: 20, fontSize: 11, lineHeight: 1.8, overflow: "auto",
              fontFamily: "'Space Mono', monospace", color: "#c9d1d9",
              margin: 0, background: "transparent"
            }}>{`const CONFIG = {
  APP_NAME: 'Report Builder',
  TEAM_NAME: 'Your Team Name',

  DRAFTS_FOLDER_ID:
    'YOUR_FOLDER_ID_HERE',

  CATEGORIES: [
    'Category 1',
    'Category 2',
    'Other'
  ],

  SUBCATEGORIES: [
    'Subcategory A',
    'Subcategory B',
    'Other'
  ],

  DEFAULT_BUSINESS_UNIT:
    'Your Organization',

  EXPORT_IMAGE_WIDTH: 468,
  AI_ENABLED: false
};`}</pre>
          </motion.div>
        </div>
      </section>

      {/* ── DEPLOY STEPS ── */}
      <section style={{ padding: "80px 48px", background: "#0d1117" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} style={{ textAlign: "center" as const, marginBottom: 56 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase" as const, color: "#2ed573", marginBottom: 12 }}>Deployment</div>
            <h2 style={{ fontSize: 38, fontWeight: 900, letterSpacing: "-0.02em" }}>
              Live in <span style={{ background: "linear-gradient(90deg, #2ed573, #1e90ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>15 minutes.</span><br />
              No servers. No cost.
            </h2>
          </motion.div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
            {deploySteps.map((s, i) => (
              <motion.div key={s.num} custom={i * 0.05} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}
                style={{
                  background: "#111820", border: "1px solid rgba(255,255,255,0.06)",
                  borderRadius: 14, padding: "22px 22px", display: "flex", gap: 14, alignItems: "flex-start"
                }}>
                <div style={{
                  width: 38, height: 38, borderRadius: 9, flexShrink: 0,
                  background: `${s.color}18`, display: "flex", alignItems: "center", justifyContent: "center",
                  fontFamily: "'Space Mono', monospace", fontSize: 12, fontWeight: 900, color: s.color
                }}>{s.num}</div>
                <div>
                  <div style={{ fontSize: 18, marginBottom: 6 }}>{s.icon}</div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: "#e6edf3", marginBottom: 6 }}>{s.title}</div>
                  <div style={{ fontSize: 11, color: "#8b949e", lineHeight: 1.5, fontFamily: "'Space Grotesk', sans-serif" }}>{s.desc}</div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Stats bar */}
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}
            style={{
              display: "grid", gridTemplateColumns: "repeat(4, 1fr)",
              background: "#111820", border: "1px solid rgba(255,255,255,0.06)",
              borderRadius: 12, overflow: "hidden", marginTop: 24
            }}>
            {[
              { val: "$0", label: "Monthly Cost", sub: "Free Google Apps Script quota", color: "#2ed573" },
              { val: "15m", label: "To Deploy", sub: "From zero to live Web App", color: "#1e90ff" },
              { val: "2", label: "Files to Paste", sub: "Code.gs + Index.html", color: "#9c5fff" },
              { val: "∞", label: "Teams Supported", sub: "Deploy a separate instance per team", color: "#ffa502" },
            ].map((s, i) => (
              <div key={s.label} style={{
                padding: "20px 24px", display: "flex", alignItems: "center", gap: 14,
                borderRight: i < 3 ? "1px solid rgba(255,255,255,0.06)" : "none"
              }}>
                <div style={{ fontSize: 28, fontWeight: 900, color: s.color, fontFamily: "'Space Mono', monospace" }}>{s.val}</div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#c9d1d9" }}>{s.label}</div>
                  <div style={{ fontSize: 10, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", marginTop: 2 }}>{s.sub}</div>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section style={{ padding: "100px 48px" }}>
        <div style={{ maxWidth: 900, margin: "0 auto", textAlign: "center" as const }}>
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase" as const, color: "#1e90ff", marginBottom: 16 }}>Get Started</div>
            <h2 style={{ fontSize: 52, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 16 }}>
              Your team.<br />
              <span style={{ background: "linear-gradient(90deg, #1e90ff, #9c5fff, #00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                Your reports.
              </span>
            </h2>
            <p style={{ fontSize: 16, color: "#8b949e", lineHeight: 1.7, marginBottom: 48, fontFamily: "'Space Grotesk', sans-serif" }}>
              Deploy a fully structured, AI-ready investigation report builder to any team in under 15 minutes — no servers, no cost, no code changes required.
            </p>

            {/* 3-step summary */}
            <div style={{ display: "flex", justifyContent: "center", gap: 0, marginBottom: 48 }}>
              {[
                { num: "1", label: "Customise", sub: "Edit 8 CONFIG keys", color: "#1e90ff" },
                { num: "2", label: "Deploy", sub: "Publish as a Web App", color: "#9c5fff" },
                { num: "3", label: "Share", sub: "Send the URL to your team", color: "#2ed573" },
              ].map((s, i) => (
                <div key={s.num} style={{ display: "flex", alignItems: "center" }}>
                  <div style={{
                    background: "#111820", border: "1px solid rgba(255,255,255,0.07)",
                    borderRadius: 12, padding: "16px 24px", display: "flex", alignItems: "center", gap: 12, minWidth: 200
                  }}>
                    <div style={{
                      width: 36, height: 36, borderRadius: "50%",
                      background: `linear-gradient(135deg, ${s.color}, #1e90ff)`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 14, fontWeight: 900, color: "#fff", flexShrink: 0
                    }}>{s.num}</div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 800, color: "#e6edf3" }}>{s.label}</div>
                      <div style={{ fontSize: 11, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif" }}>{s.sub}</div>
                    </div>
                  </div>
                  {i < 2 && <div style={{ padding: "0 8px", color: "#2a3a4d", fontSize: 20, fontWeight: 900 }}>›</div>}
                </div>
              ))}
            </div>

            <div style={{ display: "flex", gap: 16, justifyContent: "center" }}>
              <div style={{
                padding: "14px 32px", borderRadius: 10,
                background: "linear-gradient(135deg, #1e90ff, #9c5fff)",
                fontSize: 14, fontWeight: 800, color: "#fff", cursor: "pointer"
              }}>Download Template</div>
              <div style={{
                padding: "14px 32px", borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.12)",
                fontSize: 14, fontWeight: 700, color: "#8b949e", cursor: "pointer"
              }}>View Setup Guide</div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer style={{
        borderTop: "1px solid rgba(255,255,255,0.06)",
        padding: "32px 48px",
        display: "flex", justifyContent: "space-between", alignItems: "center",
        maxWidth: 1200, margin: "0 auto"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <FileText size={18} color="#1e90ff" />
          <span style={{ fontSize: 14, fontWeight: 800, color: "#e6edf3" }}>Investigation Report Builder</span>
        </div>
        <div style={{ fontSize: 12, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif" }}>
          Built on Google Apps Script · Zero cost · Deploy to any team
        </div>
        <div style={{ display: "flex", gap: 20 }}>
          {["Template", "Setup Guide", "Customisation"].map(l => (
            <span key={l} style={{ fontSize: 12, color: "#8b949e", cursor: "pointer" }}>{l}</span>
          ))}
        </div>
      </footer>

      {/* Gradient bottom bar */}
      <div style={{ height: 3, background: "linear-gradient(90deg, #1e90ff, #9c5fff, #00d4ff, #1e90ff)" }} />
    </div>
  );
}
