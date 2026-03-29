/**
 * Case Management System — Showcase Landing Page
 * Design: Deep-space command centre — dark navy, indigo/cyan glow, glass morphism
 * Typography: Sora (headings) + Inter (body)
 */

import { useState, useEffect } from "react";
import { motion } from "framer-motion";

const HERO_BG = "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/hero-bg_71e2db02.png";

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.12, duration: 0.55 },
  }),
};

const MODULES = [
  { icon: "⚙️", color: "#a78bfa", title: "Admin Dashboard", desc: "Assign work to team members, manage capacity, and view full team oversight with role-based access controls." },
  { icon: "🌐", color: "#22d3ee", title: "Team Overview", desc: "View team schedules, who's working today, regional coverage, and shift handovers at a glance." },
  { icon: "📋", color: "#4ade80", title: "Work Management", desc: "Track work items from creation to completion. Filter by status, region, priority, and assignee." },
  { icon: "👤", color: "#60a5fa", title: "My Portal", desc: "Personal queue, weekly assignments, and individual performance metrics in one private view." },
  { icon: "📊", color: "#fb923c", title: "Analytics", desc: "Performance metrics, capacity utilisation, trends by region and type, and weekly recap reports." },
  { icon: "👔", color: "#c084fc", title: "Manager Dashboard", desc: "Passdown notes, shift handovers, and manager oversight tools for seamless team transitions." },
  { icon: "📖", color: "#94a3b8", title: "Reference", desc: "Product types, skills matrix, and documentation resources accessible to every team member." },
  { icon: "🗄️", color: "#64748b", title: "Archive", desc: "Search completed work and historical data with date, assignee, and region filters." },
];

const FEATURES = [
  { icon: "🔒", title: "Privacy-First Consent Flow", desc: "Built-in privacy notice and consent modal on first login. Fully configurable notice text." },
  { icon: "📝", title: "Full Audit Logging", desc: "Every action — view, create, assign, update — is logged with timestamp, user, and event type." },
  { icon: "🔐", title: "Role-Based Access", desc: "Admin and analyst roles enforced server-side. Admin-only modules hidden from standard users." },
  { icon: "⚡", title: "Live KPI Status Bar", desc: "Real-time counts of assigned, in-progress, in-review, and working-today — always visible." },
  { icon: "🔍", title: "Global Search (Ctrl+K)", desc: "Instant keyboard-triggered search across all work items, team members, and modules." },
  { icon: "↩️", title: "Undo Actions", desc: "Undo the last status update or assignment with a single click — no accidental permanent changes." },
  { icon: "📧", title: "Email Notifications", desc: "Optional email alerts for assignments and status changes. Toggle on/off per deployment." },
  { icon: "📅", title: "Week Navigation", desc: "Browse forward and back through weekly schedules with region-based filtering." },
];

const STEPS = [
  { num: "01", title: "Create an Apps Script project", desc: "Go to script.google.com → New Project → paste in the 5 provided files." },
  { num: "02", title: "Set your Sheet IDs", desc: "Replace YOUR_SCHEDULE_SHEET_ID and YOUR_WORK_DATA_SHEET_ID in Code.gs." },
  { num: "03", title: "Configure team & regions", desc: "Update TEAM_NAME, REGIONS, ADMINS, CAPACITY, and WORK_TYPES in the CONFIG block." },
  { num: "04", title: "Set up your Google Sheets", desc: "Create sheets with tabs: Schedule, Team Overview, Scheduled Work, Assigned Work, Passdowns, Archive." },
  { num: "05", title: "Deploy as a Web App", desc: "Execute as Me · Anyone in your org · Click Deploy · Authorize permissions." },
  { num: "06", title: "Share the URL", desc: "One link, shared once — your whole team has a fully functional case management system." },
];

const SHEET_TABS = [
  { name: "Schedule", desc: "Date, Analyst, Region, Assignment, Status, Notes" },
  { name: "Team Overview", desc: "Name, Email, Region, Role, Active" },
  { name: "Scheduled Work", desc: "Title, Created, DueDate, Priority, Status, Assignee, Region, Hours, Notes" },
  { name: "Assigned Work", desc: "Same columns as Scheduled Work" },
  { name: "Passdowns", desc: "Date, Author, Content, Region" },
  { name: "Archive", desc: "Completed work items moved here automatically" },
  { name: "Audit_Log", desc: "Timestamp, User, Action, Level, Details, Metadata" },
];

export default function Home() {
  const [activeTab, setActiveTab] = useState(0);

  return (
    <div className="min-h-screen" style={{ background: "#0a0e1a", fontFamily: "'Inter', sans-serif", color: "#e2e8f0" }}>

      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      <section
        className="relative overflow-hidden"
        style={{
          minHeight: "100vh",
          backgroundImage: `url(${HERO_BG})`,
          backgroundSize: "cover",
          backgroundPosition: "center top",
        }}
      >
        {/* Dark overlay */}
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, rgba(10,14,26,0.55) 0%, rgba(10,14,26,0.85) 60%, #0a0e1a 100%)" }} />

        <div className="relative container" style={{ paddingTop: "120px", paddingBottom: "100px" }}>
          <motion.div variants={fadeUp} initial="hidden" animate="visible" custom={0}>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: "8px",
              background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.4)",
              borderRadius: "999px", padding: "6px 16px", marginBottom: "28px",
              fontSize: "13px", color: "#a5b4fc", fontFamily: "'JetBrains Mono', monospace",
            }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#4ade80", display: "inline-block", boxShadow: "0 0 6px #4ade80" }} />
              Google Apps Script · Zero Infrastructure
            </div>
          </motion.div>

          <motion.h1
            variants={fadeUp} initial="hidden" animate="visible" custom={1}
            style={{ fontFamily: "'Sora', sans-serif", fontSize: "clamp(2.4rem, 5vw, 4.2rem)", fontWeight: 800, lineHeight: 1.1, marginBottom: "24px", maxWidth: "820px" }}
          >
            Case Management,{" "}
            <span style={{ background: "linear-gradient(90deg, #6366f1, #22d3ee)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              Built for Any Team.
            </span>
          </motion.h1>

          <motion.p
            variants={fadeUp} initial="hidden" animate="visible" custom={2}
            style={{ fontSize: "1.15rem", color: "#94a3b8", maxWidth: "600px", lineHeight: 1.7, marginBottom: "40px" }}
          >
            A full-featured case management and team operations system built on Google Apps Script.
            Work tracking, scheduling, analytics, passdown notes, audit logging — all in one URL,
            deployable to any team in under 15 minutes.
          </motion.p>

          <motion.div variants={fadeUp} initial="hidden" animate="visible" custom={3} style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginBottom: "60px" }}>
            <a href="#modules" style={{
              background: "linear-gradient(135deg, #6366f1, #4f46e5)", color: "#fff",
              padding: "14px 32px", borderRadius: "10px", fontWeight: 600, fontSize: "15px",
              textDecoration: "none", fontFamily: "'Sora', sans-serif",
              boxShadow: "0 0 24px rgba(99,102,241,0.4)",
            }}>
              Explore Modules →
            </a>
            <a href="#deploy" style={{
              background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)",
              color: "#e2e8f0", padding: "14px 32px", borderRadius: "10px",
              fontWeight: 600, fontSize: "15px", textDecoration: "none",
            }}>
              Deploy in 15 min
            </a>
          </motion.div>

          {/* Stat pills */}
          <motion.div variants={fadeUp} initial="hidden" animate="visible" custom={4} style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            {[
              { label: "8 Modules", sub: "out of the box" },
              { label: "Zero Infrastructure", sub: "Google-hosted" },
              { label: "Full Audit Log", sub: "every action tracked" },
              { label: "Role-Based Access", sub: "admin & analyst" },
            ].map((s) => (
              <div key={s.label} style={{
                background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: "10px", padding: "12px 20px", backdropFilter: "blur(8px)",
              }}>
                <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: "15px", color: "#fff" }}>{s.label}</div>
                <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>{s.sub}</div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ── MODULES GRID ─────────────────────────────────────────────────── */}
      <section id="modules" style={{ padding: "100px 0", background: "#0a0e1a" }}>
        <div className="container">
          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }}>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "12px", color: "#6366f1", letterSpacing: "2px", marginBottom: "12px" }}>MODULES</div>
            <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: "clamp(1.8rem, 3vw, 2.6rem)", fontWeight: 800, marginBottom: "16px" }}>
              Eight Modules. One System.
            </h2>
            <p style={{ color: "#64748b", maxWidth: "520px", lineHeight: 1.7, marginBottom: "56px" }}>
              Every module is live and accessible from a single dashboard. Role-based visibility ensures each team member sees exactly what they need.
            </p>
          </motion.div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "20px" }}>
            {MODULES.map((m, i) => (
              <motion.div
                key={m.title}
                variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={i * 0.05}
                style={{
                  background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: "14px", padding: "28px", transition: "border-color 0.2s",
                }}
                whileHover={{ borderColor: m.color + "66", y: -2 }}
              >
                <div style={{
                  width: 48, height: 48, borderRadius: "12px", display: "flex", alignItems: "center",
                  justifyContent: "center", fontSize: "22px", marginBottom: "16px",
                  background: m.color + "22", border: `1px solid ${m.color}44`,
                }}>
                  {m.icon}
                </div>
                <h3 style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: "16px", marginBottom: "8px", color: "#f1f5f9" }}>{m.title}</h3>
                <p style={{ color: "#64748b", fontSize: "14px", lineHeight: 1.6 }}>{m.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── KPI BAR DEMO ─────────────────────────────────────────────────── */}
      <section style={{ padding: "0 0 80px 0", background: "#0a0e1a" }}>
        <div className="container">
          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }}>
            <div style={{
              background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.2)",
              borderRadius: "16px", padding: "28px 32px",
            }}>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "11px", color: "#6366f1", letterSpacing: "2px", marginBottom: "20px" }}>LIVE KPI STATUS BAR — ALWAYS VISIBLE</div>
              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                {[
                  { label: "Assigned", count: "24", color: "#6366f1", icon: "≡" },
                  { label: "In Progress", count: "11", color: "#22d3ee", icon: "⟳" },
                  { label: "In Review", count: "6", color: "#f59e0b", icon: "⚲" },
                  { label: "Working Today", count: "18", color: "#4ade80", icon: "👥" },
                ].map((k) => (
                  <div key={k.label} style={{
                    background: k.color + "18", border: `1px solid ${k.color}44`,
                    borderRadius: "999px", padding: "8px 20px", display: "flex", alignItems: "center", gap: "8px",
                  }}>
                    <span style={{ color: k.color, fontSize: "16px" }}>{k.icon}</span>
                    <span style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, color: k.color, fontSize: "18px" }}>{k.count}</span>
                    <span style={{ color: "#94a3b8", fontSize: "13px" }}>{k.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── FEATURES ─────────────────────────────────────────────────────── */}
      <section style={{ padding: "80px 0", background: "rgba(99,102,241,0.03)", borderTop: "1px solid rgba(255,255,255,0.05)" }}>
        <div className="container">
          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }}>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "12px", color: "#22d3ee", letterSpacing: "2px", marginBottom: "12px" }}>BUILT-IN FEATURES</div>
            <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: "clamp(1.8rem, 3vw, 2.4rem)", fontWeight: 800, marginBottom: "48px" }}>
              Everything Your Team Needs, Out of the Box.
            </h2>
          </motion.div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "16px" }}>
            {FEATURES.map((f, i) => (
              <motion.div
                key={f.title}
                variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={i * 0.05}
                style={{
                  background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)",
                  borderRadius: "12px", padding: "24px",
                }}
              >
                <div style={{ fontSize: "24px", marginBottom: "12px" }}>{f.icon}</div>
                <h4 style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: "15px", marginBottom: "6px", color: "#f1f5f9" }}>{f.title}</h4>
                <p style={{ color: "#64748b", fontSize: "13px", lineHeight: 1.6 }}>{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SHEET STRUCTURE ──────────────────────────────────────────────── */}
      <section style={{ padding: "80px 0", background: "#0a0e1a" }}>
        <div className="container">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "60px", alignItems: "start" }}>
            <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }}>
              <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "12px", color: "#6366f1", letterSpacing: "2px", marginBottom: "12px" }}>DATA STRUCTURE</div>
              <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: "clamp(1.6rem, 2.5vw, 2.2rem)", fontWeight: 800, marginBottom: "16px" }}>
                Two Google Sheets Power Everything.
              </h2>
              <p style={{ color: "#64748b", lineHeight: 1.7, marginBottom: "28px" }}>
                All data lives in your own Google Drive. One sheet for scheduling and team data, one for work items and audit logs. No external databases, no vendor lock-in.
              </p>
              <div style={{ display: "flex", gap: "12px" }}>
                <div style={{ background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.3)", borderRadius: "10px", padding: "16px 20px", flex: 1 }}>
                  <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "12px", color: "#a5b4fc", marginBottom: "4px" }}>SCHEDULE_SHEET_ID</div>
                  <div style={{ fontSize: "13px", color: "#64748b" }}>Schedule, Team Overview</div>
                </div>
                <div style={{ background: "rgba(34,211,238,0.08)", border: "1px solid rgba(34,211,238,0.25)", borderRadius: "10px", padding: "16px 20px", flex: 1 }}>
                  <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "12px", color: "#67e8f9", marginBottom: "4px" }}>WORK_DATA_SHEET_ID</div>
                  <div style={{ fontSize: "13px", color: "#64748b" }}>Work, Passdowns, Archive, Audit</div>
                </div>
              </div>
            </motion.div>

            <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={1}>
              <div style={{
                background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: "14px", overflow: "hidden",
              }}>
                <div style={{ padding: "14px 20px", borderBottom: "1px solid rgba(255,255,255,0.06)", fontFamily: "'JetBrains Mono', monospace", fontSize: "12px", color: "#6366f1" }}>
                  REQUIRED SHEET TABS
                </div>
                {SHEET_TABS.map((t, i) => (
                  <div key={t.name} style={{
                    padding: "14px 20px", borderBottom: i < SHEET_TABS.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none",
                    display: "flex", alignItems: "flex-start", gap: "12px",
                  }}>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "12px", color: "#22d3ee", minWidth: "130px", paddingTop: "1px" }}>{t.name}</span>
                    <span style={{ color: "#475569", fontSize: "12px", lineHeight: 1.5 }}>{t.desc}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── DEPLOY STEPS ─────────────────────────────────────────────────── */}
      <section id="deploy" style={{ padding: "80px 0", background: "rgba(99,102,241,0.03)", borderTop: "1px solid rgba(255,255,255,0.05)" }}>
        <div className="container">
          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }}>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "12px", color: "#6366f1", letterSpacing: "2px", marginBottom: "12px" }}>DEPLOYMENT</div>
            <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: "clamp(1.8rem, 3vw, 2.4rem)", fontWeight: 800, marginBottom: "8px" }}>
              Live in 15 Minutes. No DevOps Required.
            </h2>
            <p style={{ color: "#64748b", marginBottom: "48px" }}>Six steps from zero to a fully operational case management system.</p>
          </motion.div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "16px" }}>
            {STEPS.map((s, i) => (
              <motion.div
                key={s.num}
                variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={i * 0.08}
                style={{
                  background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)",
                  borderRadius: "12px", padding: "24px", display: "flex", gap: "16px",
                }}
              >
                <div style={{
                  fontFamily: "'JetBrains Mono', monospace", fontSize: "13px", color: "#6366f1",
                  background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.3)",
                  borderRadius: "8px", padding: "6px 10px", height: "fit-content", whiteSpace: "nowrap",
                }}>
                  {s.num}
                </div>
                <div>
                  <h4 style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: "14px", marginBottom: "6px", color: "#f1f5f9" }}>{s.title}</h4>
                  <p style={{ color: "#64748b", fontSize: "13px", lineHeight: 1.6 }}>{s.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>

          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={6}>
            <div style={{
              marginTop: "40px", background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.25)",
              borderRadius: "12px", padding: "24px 28px", display: "flex", alignItems: "center", gap: "16px",
            }}>
              <span style={{ fontSize: "28px" }}>⚡</span>
              <div>
                <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, color: "#a5b4fc", marginBottom: "4px" }}>What you need</div>
                <div style={{ color: "#64748b", fontSize: "14px" }}>
                  A Google Account · Two Google Sheets · 15 minutes · No servers, no databases, no engineering tickets
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── CONFIG REFERENCE ─────────────────────────────────────────────── */}
      <section style={{ padding: "80px 0", background: "#0a0e1a" }}>
        <div className="container">
          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }}>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "12px", color: "#22d3ee", letterSpacing: "2px", marginBottom: "12px" }}>CONFIGURATION</div>
            <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: "clamp(1.8rem, 3vw, 2.4rem)", fontWeight: 800, marginBottom: "16px" }}>
              One CONFIG Block. Fully Customisable.
            </h2>
            <p style={{ color: "#64748b", maxWidth: "560px", lineHeight: 1.7, marginBottom: "40px" }}>
              Every team-specific setting lives in a single CONFIG object at the top of Code.gs. Change the team name, regions, work types, and admin list — no other code changes needed.
            </p>
          </motion.div>

          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={1}>
            <div style={{
              background: "#0d1117", border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: "14px", overflow: "hidden",
            }}>
              <div style={{ padding: "12px 20px", borderBottom: "1px solid rgba(255,255,255,0.06)", display: "flex", gap: "8px" }}>
                <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#ff5f57", display: "inline-block" }} />
                <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#febc2e", display: "inline-block" }} />
                <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#28c840", display: "inline-block" }} />
                <span style={{ marginLeft: "8px", fontFamily: "'JetBrains Mono', monospace", fontSize: "12px", color: "#475569" }}>Code.gs — CONFIG</span>
              </div>
              <pre style={{
                padding: "24px", margin: 0, overflowX: "auto",
                fontFamily: "'JetBrains Mono', monospace", fontSize: "13px", lineHeight: 1.7,
                color: "#e2e8f0",
              }}>
{`const CONFIG = {
  TEAM_NAME: 'Your Team Name',        // rename this
  TEAM_DESCRIPTION: 'Brief description',

  SCHEDULE_SHEET_ID: 'YOUR_SCHEDULE_SHEET_ID',
  WORK_DATA_SHEET_ID: 'YOUR_WORK_DATA_SHEET_ID',

  REGIONS: ['Region A', 'Region B', 'Region C'],

  ADMINS: [
    'admin@yourorg.com',
    'lead@yourorg.com'
  ],

  WORK_TYPES: [
    { name: 'Type A', priority: 1, color: '#FF6B6B' },
    ...
  ],

  STATUSES: ['Scheduled', 'In Progress', 'Complete'],
  PRIORITIES: ['Low', 'Regular', 'High', 'Critical']
};`}
              </pre>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────────────────────── */}
      <section style={{
        padding: "100px 0",
        background: "linear-gradient(to bottom, rgba(99,102,241,0.08), rgba(10,14,26,0))",
        borderTop: "1px solid rgba(99,102,241,0.2)",
      }}>
        <div className="container" style={{ textAlign: "center" }}>
          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }}>
            <div style={{
              width: 64, height: 64, borderRadius: "16px", background: "linear-gradient(135deg, #6366f1, #4f46e5)",
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: "28px",
              margin: "0 auto 24px", boxShadow: "0 0 32px rgba(99,102,241,0.5)",
            }}>⚙️</div>
            <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: "clamp(2rem, 4vw, 3rem)", fontWeight: 800, marginBottom: "16px" }}>
              Your Team's System Is Ready.
            </h2>
            <p style={{ color: "#64748b", fontSize: "1.1rem", marginBottom: "40px", maxWidth: "480px", margin: "0 auto 40px" }}>
              All five files are included. Follow the 6-step guide. Your team has a fully operational case management system in 15 minutes.
            </p>
            <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
              {[
                { label: "🚀 Deploy It Yourself", sub: "15 minutes", color: "#6366f1" },
                { label: "🤝 Request a Setup", sub: "Hands-off", color: "#22d3ee" },
                { label: "⚙️ Customize & Extend", sub: "Full control", color: "#4ade80" },
              ].map((c) => (
                <div key={c.label} style={{
                  background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: "12px", padding: "20px 28px", minWidth: "180px",
                }}>
                  <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: "15px", marginBottom: "6px" }}>{c.label}</div>
                  <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "11px", color: c.color }}>{c.sub}</div>
                </div>
              ))}
            </div>

            <div style={{ marginTop: "48px", display: "flex", gap: "8px", justifyContent: "center", flexWrap: "wrap" }}>
              {["Code.gs", "Index.html", "JavaScript.html", "Styles.html", "appsscript.json"].map((f) => (
                <span key={f} style={{
                  fontFamily: "'JetBrains Mono', monospace", fontSize: "12px", color: "#6366f1",
                  background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.25)",
                  borderRadius: "6px", padding: "4px 10px",
                }}>{f}</span>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────────────────── */}
      <footer style={{ padding: "32px 0", borderTop: "1px solid rgba(255,255,255,0.06)", background: "#0a0e1a" }}>
        <div className="container" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
          <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, color: "#6366f1" }}>⚙️ Case Management System</div>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "12px", color: "#334155" }}>
            Zero Infrastructure · Secure & Compliant · Powered by Google Apps Script
          </div>
        </div>
      </footer>
    </div>
  );
}
