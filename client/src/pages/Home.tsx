/**
 * New Hire Onboarding Portal — Showcase Page
 * Design: Elevated Corporate Midnight
 * - Deep navy (#0a0e14) background, indigo/violet accents
 * - Sora display font + Space Grotesk body
 * - Glass morphism cards, bento grid, circuit grid overlay
 * - Framer Motion entrance animations
 */

import { motion } from "framer-motion";
import {
  BookOpen, CheckSquare, Brain, BarChart2, Award, Clock,
  Shield, Users, Zap, FileText, RefreshCw, Star,
  ChevronRight, Terminal, Download, Play
} from "lucide-react";

const HERO_BG = "https://cdn-assets.manus.space/webdev/innf4yll5ujgxc3kq5590/hero-bg.png";

const fadeUp = {
  hidden: { opacity: 0, y: 32 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { duration: 0.55, delay: i * 0.1, ease: "easeOut" as const } }),
};

// ── Data ─────────────────────────────────────────────────────────────────────

const STATS = [
  { val: "13", label: "Training Weeks", sub: "Structured curriculum" },
  { val: "200+", label: "Daily Tasks", sub: "Auto-dated from start date" },
  { val: "15+", label: "Competency Areas", sub: "Mapped to weeks" },
  { val: "$0", label: "Monthly Cost", sub: "Runs on free quota" },
];

const FEATURES = [
  { icon: <BookOpen size={22} />, color: "#1e90ff", bg: "rgba(30,144,255,0.12)", title: "13-Week Curriculum", desc: "Structured daily tasks across 13 training weeks, auto-dated from each hire's start date. Quizzes, reflections, meetings, and documents." },
  { icon: <Users size={22} />, color: "#9c5fff", bg: "rgba(156,95,255,0.12)", title: "Multi-Trainee Roster", desc: "Add unlimited new hires, switch between them, and track each independently. At-risk pace alerts flag trainees falling behind." },
  { icon: <Brain size={22} />, color: "#00d4ff", bg: "rgba(0,212,255,0.12)", title: "Built-in Quiz Engine", desc: "Instant scoring with explanations. Spaced-repetition review automatically reschedules quizzes based on performance." },
  { icon: <CheckSquare size={22} />, color: "#2ed573", bg: "rgba(46,213,115,0.12)", title: "Practice Rubrics", desc: "Checklist-style quality criteria for each product type. Coordinators sign off on completed rubrics directly in the portal." },
  { icon: <BarChart2 size={22} />, color: "#ffa502", bg: "rgba(255,165,2,0.12)", title: "Competency Matrix", desc: "15 skill domains mapped to training weeks with star ratings and percentage scores. Visual progress at a glance." },
  { icon: <Star size={22} />, color: "#ff4757", bg: "rgba(255,71,87,0.12)", title: "Readiness Dashboard", desc: "6-factor readiness score: task completion, quiz averages, reflections, rubrics, pace, and overall progress." },
  { icon: <FileText size={22} />, color: "#1e90ff", bg: "rgba(30,144,255,0.12)", title: "EOD Email Generator", desc: "Auto-drafts end-of-day summary emails for coordinators, including tasks completed, quiz scores, and key reflections." },
  { icon: <RefreshCw size={22} />, color: "#9c5fff", bg: "rgba(156,95,255,0.12)", title: "Spaced Repetition", desc: "Automatically schedules review quizzes at optimal intervals based on each trainee's quiz history and performance scores." },
  { icon: <Award size={22} />, color: "#2ed573", bg: "rgba(46,213,115,0.12)", title: "Gamification", desc: "Badges, streaks, and progress milestones keep trainees engaged throughout the 13-week programme." },
  { icon: <Clock size={22} />, color: "#ffa502", bg: "rgba(255,165,2,0.12)", title: "Time Tracking", desc: "Built-in task timers log time spent on each activity. Weekly time totals surface in the EOD summary and export." },
  { icon: <Shield size={22} />, color: "#ff4757", bg: "rgba(255,71,87,0.12)", title: "Audit Logging", desc: "Full audit trail of all user actions. Session auto-locks after 30 minutes. GDPR-compliant data purge with confirmation." },
  { icon: <Download size={22} />, color: "#00d4ff", bg: "rgba(0,212,255,0.12)", title: "Export & Reports", desc: "Export progress reports and audit logs as CSV. Weekly summary reports auto-generated for coordinator review." },
];

const WEEKS = [
  { w: 1, phase: "Initial Onboarding", topics: "Team Overview · Tools Access · Communication Channels · SLAs" },
  { w: 2, phase: "Intel Monitoring & Analysis", topics: "Live Shadowing · Periodic Review · Event Scrubs · Threat Assessment" },
  { w: 3, phase: "ERA / TRA Training", topics: "Event Risk Assessment · Travel Risk Assessment · Practice Assessments" },
  { w: 4, phase: "OSINT & Threat Profiling", topics: "OSINT Techniques · Potential Threats · BOLO Research · Video Review" },
  { w: 5, phase: "Investigation Reports", topics: "Report Structure · Evidence Documentation · Investigation Workflow" },
  { w: 6, phase: "Due Diligence — Individual", topics: "Individual Profiles · Compliance Screening · Adverse Media · Exec Summary" },
  { w: 7, phase: "Due Diligence — Entity", topics: "Entity Profiles · Sanctions Screening · Beneficial Ownership" },
  { w: 8, phase: "Due Diligence — HRSA", topics: "HR Security Assessments · Risk Scoring · Recommendation Writing" },
  { w: 9, phase: "Affiliation Reports", topics: "Network Mapping · Affiliation Analysis · Risk Indicators" },
  { w: 10, phase: "Online Risk Profiles", topics: "Social Media OSINT · PII Handling · Risk Scoring · Report Export" },
  { w: 11, phase: "PII Removal & Compliance", topics: "PII Identification · Removal Workflow · GDPR Compliance · Documentation" },
  { w: 12, phase: "Advanced Practice", topics: "Complex Scenarios · Cross-Product Workflows · Quality Review" },
  { w: 13, phase: "Transition & Readiness", topics: "Final Assessments · Readiness Review · Sign-Off · Graduation" },
];

const DEPLOY_STEPS = [
  { num: "01", color: "#1e90ff", bg: "rgba(30,144,255,0.12)", icon: <Terminal size={18} />, title: "Edit data.js", desc: "Replace the 13-week curriculum with your team's training programme. Change task names, objectives, quiz links, and doc links." },
  { num: "02", color: "#9c5fff", bg: "rgba(156,95,255,0.12)", icon: <BookOpen size={18} />, title: "Update quizdata.js", desc: "Add your team's quiz questions per topic. Each question has 4 options, a correct answer index, and an explanation." },
  { num: "03", color: "#00d4ff", bg: "rgba(0,212,255,0.12)", icon: <BarChart2 size={18} />, title: "Set competency areas", desc: "Edit COMP_AREAS in app-features.js to match your team's skill domains and map them to the correct training weeks." },
  { num: "04", color: "#2ed573", bg: "rgba(46,213,115,0.12)", icon: <CheckSquare size={18} />, title: "Define rubric criteria", desc: "Edit the RUBRICS object in app-features.js with your team's quality criteria for each product or skill area." },
  { num: "05", color: "#ffa502", bg: "rgba(255,165,2,0.12)", icon: <Play size={18} />, title: "Bundle with combine.py", desc: "Run python combine.py to inline all JS files into index.html for single-file deployment. Update the folder path first." },
  { num: "06", color: "#ff4757", bg: "rgba(255,71,87,0.12)", icon: <Zap size={18} />, title: "Deploy & share", desc: "Host index.html on any static server or Google Apps Script Web App. Share the URL with your training coordinators." },
];

// ── Component ─────────────────────────────────────────────────────────────────

export default function Home() {
  return (
    <div style={{ background: "#0a0e14", minHeight: "100vh", fontFamily: "'Sora', sans-serif", color: "#e6edf3", overflowX: "hidden" }}>

      {/* Google Fonts */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800;900&family=Space+Grotesk:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=swap');
        @import url('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css');
        * { box-sizing: border-box; }
        body { margin: 0; }
        ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-track { background: #0a0e14; } ::-webkit-scrollbar-thumb { background: #1e3a5f; border-radius: 3px; }
      `}</style>

      {/* ── HERO ── */}
      <section style={{ position: "relative", minHeight: "100vh", display: "flex", alignItems: "center", overflow: "hidden" }}>
        {/* Background */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: `url(${HERO_BG})`, backgroundSize: "cover", backgroundPosition: "center", opacity: 0.45 }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg, rgba(10,14,20,0.92) 0%, rgba(10,14,20,0.75) 50%, rgba(10,14,20,0.88) 100%)" }} />
        {/* Grid overlay */}
        <div style={{ position: "absolute", inset: 0, backgroundImage: "linear-gradient(rgba(30,144,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(30,144,255,0.04) 1px, transparent 1px)", backgroundSize: "60px 60px" }} />
        {/* Glows */}
        <div style={{ position: "absolute", top: -100, left: -80, width: 500, height: 500, borderRadius: "50%", background: "radial-gradient(circle, rgba(30,144,255,0.1) 0%, transparent 65%)" }} />
        <div style={{ position: "absolute", bottom: -100, right: -80, width: 480, height: 480, borderRadius: "50%", background: "radial-gradient(circle, rgba(156,95,255,0.09) 0%, transparent 65%)" }} />

        <div style={{ position: "relative", zIndex: 2, maxWidth: 1280, margin: "0 auto", padding: "0 48px", width: "100%", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 64, alignItems: "center" }}>
          {/* Left */}
          <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.1 } } }}>
            <motion.div custom={0} variants={fadeUp} style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(30,144,255,0.1)", border: "1px solid rgba(30,144,255,0.25)", borderRadius: 20, padding: "5px 18px", marginBottom: 24 }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#1e90ff" }} />
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", textTransform: "uppercase" as const, color: "#1e90ff" }}>New Hire Onboarding Portal · $0/month</span>
            </motion.div>
            <motion.h1 custom={1} variants={fadeUp} style={{ fontSize: 60, fontWeight: 900, lineHeight: 1.05, letterSpacing: "-0.03em", margin: "0 0 20px" }}>
              Onboard every<br />
              <span style={{ background: "linear-gradient(90deg, #1e90ff, #9c5fff, #00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                analyst in 13 weeks
              </span>
            </motion.h1>
            <motion.p custom={2} variants={fadeUp} style={{ fontSize: 17, color: "#8b949e", lineHeight: 1.7, fontFamily: "'Space Grotesk', sans-serif", marginBottom: 36, maxWidth: 480 }}>
              A fully self-contained training tracker with quizzes, reflections, competency matrices, rubrics, readiness scoring, EOD email generation, and gamification — all in a single HTML file. No server. No install. No cost.
            </motion.p>
            <motion.div custom={3} variants={fadeUp} style={{ display: "flex", gap: 16, flexWrap: "wrap" as const }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, background: "linear-gradient(135deg, #1e90ff, #9c5fff)", borderRadius: 10, padding: "14px 28px", fontWeight: 700, fontSize: 15, cursor: "pointer" }}>
                <Zap size={18} /> Deploy in 15 Minutes
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, padding: "14px 28px", fontWeight: 700, fontSize: 15, cursor: "pointer" }}>
                <BookOpen size={18} /> View Curriculum
              </div>
            </motion.div>
          </motion.div>

          {/* Right — mock dashboard */}
          <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, delay: 0.3, ease: "easeOut" }}>
            <div style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, overflow: "hidden" }}>
              {/* Header */}
              <div style={{ background: "linear-gradient(135deg, #1a237e, #0d47a1)", padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: "rgba(255,255,255,0.15)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>🎓</div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: "#fff" }}>New Hire Onboarding Portal</div>
                    <div style={{ fontSize: 10, color: "rgba(255,255,255,0.6)" }}>Week 2 of 13 · Intel Monitoring & Analysis</div>
                  </div>
                </div>
                <div style={{ fontSize: 11, fontFamily: "'Space Mono', monospace", color: "rgba(255,255,255,0.7)" }}>38% complete</div>
              </div>
              {/* Stats row */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 0, borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                {[["Tasks","47/124"],["Quizzes","8"],["Reflections","12"],["Readiness","62%"]].map(([label, val]) => (
                  <div key={label} style={{ padding: "12px 14px", textAlign: "center" as const, borderRight: "1px solid rgba(255,255,255,0.06)" }}>
                    <div style={{ fontSize: 18, fontWeight: 900, color: "#1e90ff", fontFamily: "'Space Mono', monospace" }}>{val}</div>
                    <div style={{ fontSize: 10, color: "#8b949e", marginTop: 2 }}>{label}</div>
                  </div>
                ))}
              </div>
              {/* Progress bar */}
              <div style={{ padding: "10px 16px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "#8b949e", marginBottom: 6 }}>
                  <span>Overall Progress</span><span style={{ color: "#1e90ff", fontFamily: "'Space Mono', monospace" }}>38%</span>
                </div>
                <div style={{ height: 5, background: "rgba(255,255,255,0.06)", borderRadius: 3, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: "38%", background: "linear-gradient(90deg, #1e90ff, #9c5fff)", borderRadius: 3 }} />
                </div>
              </div>
              {/* Week cards */}
              <div style={{ padding: "10px 14px", display: "flex", flexDirection: "column" as const, gap: 6 }}>
                {[
                  { wk: "Wk 1", phase: "Initial Onboarding", done: 35, total: 35, pct: 100, color: "#2ed573" },
                  { wk: "Wk 2", phase: "Intel Monitoring & Analysis", done: 12, total: 30, pct: 40, color: "#1e90ff" },
                  { wk: "Wk 3", phase: "ERA / TRA Training", done: 0, total: 28, pct: 0, color: "#4a5568" },
                ].map(row => (
                  <div key={row.wk} style={{ background: "#0d1117", borderRadius: 8, padding: "10px 12px" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 11, fontWeight: 800, color: row.color, fontFamily: "'Space Mono', monospace" }}>{row.wk}</span>
                        <span style={{ fontSize: 12, color: "#c9d1d9" }}>{row.phase}</span>
                      </div>
                      <span style={{ fontSize: 11, color: "#8b949e", fontFamily: "'Space Mono', monospace" }}>{row.done}/{row.total}</span>
                    </div>
                    <div style={{ height: 3, background: "rgba(255,255,255,0.06)", borderRadius: 2, overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${row.pct}%`, background: row.color, borderRadius: 2 }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>

        {/* Bottom gradient */}
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 3, background: "linear-gradient(90deg, #1e90ff, #9c5fff, #00d4ff, #1e90ff)" }} />
      </section>

      {/* ── STATS BAR ── */}
      <section style={{ background: "#0d1117", borderTop: "1px solid rgba(255,255,255,0.06)", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "0 48px", display: "grid", gridTemplateColumns: "repeat(4,1fr)" }}>
          {STATS.map((s, i) => (
            <motion.div key={i} custom={i} initial="hidden" whileInView="show" viewport={{ once: true }} variants={fadeUp}
              style={{ padding: "28px 24px", textAlign: "center" as const, borderRight: i < 3 ? "1px solid rgba(255,255,255,0.06)" : "none" }}>
              <div style={{ fontSize: 40, fontWeight: 900, fontFamily: "'Space Mono', monospace", background: "linear-gradient(135deg, #1e90ff, #9c5fff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>{s.val}</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#c9d1d9", marginTop: 4 }}>{s.label}</div>
              <div style={{ fontSize: 12, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", marginTop: 2 }}>{s.sub}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── FEATURES GRID ── */}
      <section style={{ maxWidth: 1280, margin: "0 auto", padding: "96px 48px" }}>
        <motion.div initial="hidden" whileInView="show" viewport={{ once: true }} variants={{ show: { transition: { staggerChildren: 0.07 } } }}>
          <motion.div custom={0} variants={fadeUp} style={{ textAlign: "center" as const, marginBottom: 56 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", textTransform: "uppercase" as const, color: "#1e90ff", marginBottom: 12 }}>Everything included</div>
            <h2 style={{ fontSize: 44, fontWeight: 900, letterSpacing: "-0.02em", margin: 0 }}>
              12 features, <span style={{ background: "linear-gradient(90deg, #1e90ff, #9c5fff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>one HTML file</span>
            </h2>
            <p style={{ fontSize: 16, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", marginTop: 14, maxWidth: 520, marginLeft: "auto", marginRight: "auto" }}>
              Everything a training coordinator needs to run a structured onboarding programme — no backend, no database, no subscriptions.
            </p>
          </motion.div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16 }}>
            {FEATURES.map((f, i) => (
              <motion.div key={i} custom={i} variants={fadeUp}
                style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 14, padding: "24px 20px" }}>
                <div style={{ width: 44, height: 44, borderRadius: 11, background: f.bg, display: "flex", alignItems: "center", justifyContent: "center", color: f.color, marginBottom: 14 }}>{f.icon}</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "#e6edf3", marginBottom: 8 }}>{f.title}</div>
                <div style={{ fontSize: 12, color: "#8b949e", lineHeight: 1.65, fontFamily: "'Space Grotesk', sans-serif" }}>{f.desc}</div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* ── 13-WEEK CURRICULUM ── */}
      <section style={{ background: "#0d1117", borderTop: "1px solid rgba(255,255,255,0.06)", padding: "96px 0" }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "0 48px" }}>
          <motion.div initial="hidden" whileInView="show" viewport={{ once: true }} variants={{ show: { transition: { staggerChildren: 0.06 } } }}>
            <motion.div custom={0} variants={fadeUp} style={{ marginBottom: 48 }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", textTransform: "uppercase" as const, color: "#9c5fff", marginBottom: 12 }}>Training Curriculum</div>
              <h2 style={{ fontSize: 44, fontWeight: 900, letterSpacing: "-0.02em", margin: "0 0 14px" }}>
                13 weeks, <span style={{ background: "linear-gradient(90deg, #9c5fff, #00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>fully structured</span>
              </h2>
              <p style={{ fontSize: 15, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", maxWidth: 560, margin: 0 }}>
                Each week has a theme, daily task groups, and auto-calculated dates from the hire's start date. Replace any week's content by editing data.js — no code changes needed.
              </p>
            </motion.div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10 }}>
              {WEEKS.map((wk, i) => {
                const colors = ["#1e90ff","#9c5fff","#00d4ff","#2ed573","#ffa502","#ff4757"];
                const c = colors[i % colors.length];
                return (
                  <motion.div key={i} custom={i} variants={fadeUp}
                    style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 12, padding: "16px 18px", display: "flex", gap: 14, alignItems: "flex-start" }}>
                    <div style={{ fontSize: 22, fontWeight: 900, fontFamily: "'Space Mono', monospace", color: c, lineHeight: 1, flexShrink: 0, minWidth: 32 }}>
                      {String(wk.w).padStart(2, "0")}
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 800, color: "#e6edf3", marginBottom: 5 }}>{wk.phase}</div>
                      <div style={{ fontSize: 11, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", lineHeight: 1.5 }}>{wk.topics}</div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── READINESS DASHBOARD ── */}
      <section style={{ maxWidth: 1280, margin: "0 auto", padding: "96px 48px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 64, alignItems: "center" }}>
          <motion.div initial="hidden" whileInView="show" viewport={{ once: true }} variants={{ show: { transition: { staggerChildren: 0.1 } } }}>
            <motion.div custom={0} variants={fadeUp}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", textTransform: "uppercase" as const, color: "#2ed573", marginBottom: 12 }}>Readiness Scoring</div>
              <h2 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.02em", margin: "0 0 16px" }}>
                Know exactly when a hire is <span style={{ background: "linear-gradient(90deg, #2ed573, #1e90ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>ready to go live</span>
              </h2>
              <p style={{ fontSize: 15, color: "#8b949e", lineHeight: 1.7, fontFamily: "'Space Grotesk', sans-serif", marginBottom: 28 }}>
                The 6-factor readiness score gives coordinators an objective, data-driven signal for when a trainee is ready to transition to independent work — no guesswork.
              </p>
            </motion.div>
            {[
              { label: "Tasks ≥ 90% complete", color: "#2ed573" },
              { label: "Average quiz score ≥ 85%", color: "#1e90ff" },
              { label: "All quizzes ≥ 80%", color: "#9c5fff" },
              { label: "Reflections ≥ 20 submitted", color: "#ffa502" },
              { label: "Rubrics ≥ 75% checked off", color: "#00d4ff" },
              { label: "On track with expected pace", color: "#ff4757" },
            ].map((item, i) => (
              <motion.div key={i} custom={i + 1} variants={fadeUp}
                style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: item.color, flexShrink: 0 }} />
                <span style={{ fontSize: 14, color: "#c9d1d9", fontFamily: "'Space Grotesk', sans-serif" }}>{item.label}</span>
                <ChevronRight size={14} style={{ marginLeft: "auto", color: "#4a5568" }} />
              </motion.div>
            ))}
          </motion.div>

          {/* Mock readiness panel */}
          <motion.div initial={{ opacity: 0, x: 40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.6, ease: "easeOut" }}>
            <div style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, overflow: "hidden" }}>
              <div style={{ padding: "14px 18px", background: "#0d1117", borderBottom: "1px solid rgba(255,255,255,0.06)", fontSize: 13, fontWeight: 700, color: "#e6edf3" }}>
                Transition Readiness — Alex Chen
              </div>
              <div style={{ padding: "20px 18px", display: "flex", gap: 20, alignItems: "flex-start" }}>
                <div style={{ textAlign: "center" as const, flexShrink: 0 }}>
                  <div style={{ width: 80, height: 80, borderRadius: "50%", border: "4px solid #2ed573", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 900, color: "#2ed573", fontFamily: "'Space Mono', monospace" }}>83%</div>
                  <div style={{ fontSize: 11, color: "#8b949e", marginTop: 8 }}>Readiness</div>
                </div>
                <div style={{ flex: 1 }}>
                  {[
                    { label: "Tasks ≥ 90%", val: "94%", pass: true },
                    { label: "Avg Quiz ≥ 85%", val: "88%", pass: true },
                    { label: "All Quizzes ≥ 80%", val: "Yes", pass: true },
                    { label: "Reflections ≥ 20", val: "18", pass: false },
                    { label: "Rubrics ≥ 75%", val: "71%", pass: false },
                    { label: "On Track", val: "Yes", pass: true },
                  ].map((item, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 0", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: item.pass ? "#2ed573" : "#ff4757", fontFamily: "'Space Mono', monospace", minWidth: 44 }}>{item.pass ? "[PASS]" : "[FAIL]"}</span>
                      <span style={{ fontSize: 12, color: "#c9d1d9", flex: 1 }}>{item.label}</span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: item.pass ? "#2ed573" : "#ff4757", fontFamily: "'Space Mono', monospace" }}>{item.val}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── DEPLOY GUIDE ── */}
      <section style={{ background: "#0d1117", borderTop: "1px solid rgba(255,255,255,0.06)", padding: "96px 0" }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "0 48px" }}>
          <motion.div initial="hidden" whileInView="show" viewport={{ once: true }} variants={{ show: { transition: { staggerChildren: 0.08 } } }}>
            <motion.div custom={0} variants={fadeUp} style={{ textAlign: "center" as const, marginBottom: 56 }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", textTransform: "uppercase" as const, color: "#ffa502", marginBottom: 12 }}>Deployment</div>
              <h2 style={{ fontSize: 44, fontWeight: 900, letterSpacing: "-0.02em", margin: "0 0 14px" }}>
                Deploy to a new team in <span style={{ background: "linear-gradient(90deg, #ffa502, #ff4757)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>15 minutes</span>
              </h2>
              <p style={{ fontSize: 15, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", maxWidth: 500, margin: "0 auto" }}>
                Edit the data files, bundle with one Python command, and deploy to any static host or Google Apps Script.
              </p>
            </motion.div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 16 }}>
              {DEPLOY_STEPS.map((step, i) => (
                <motion.div key={i} custom={i + 1} variants={fadeUp}
                  style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 14, padding: "24px 20px", display: "flex", gap: 16, alignItems: "flex-start" }}>
                  <div style={{ flexShrink: 0 }}>
                    <div style={{ fontSize: 22, fontWeight: 900, fontFamily: "'Space Mono', monospace", color: step.color, lineHeight: 1, marginBottom: 10 }}>{step.num}</div>
                    <div style={{ width: 36, height: 36, borderRadius: 9, background: step.bg, display: "flex", alignItems: "center", justifyContent: "center", color: step.color }}>{step.icon}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 800, color: "#e6edf3", marginBottom: 8 }}>{step.title}</div>
                    <div style={{ fontSize: 12, color: "#8b949e", lineHeight: 1.65, fontFamily: "'Space Grotesk', sans-serif" }}>{step.desc}</div>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Stats bar */}
            <motion.div custom={7} variants={fadeUp}
              style={{ marginTop: 32, background: "rgba(30,144,255,0.06)", border: "1px solid rgba(30,144,255,0.15)", borderRadius: 12, padding: "20px 32px", display: "flex", justifyContent: "space-around", alignItems: "center" }}>
              {[["$0","Monthly Cost","Google free quota"],["5","Files","data + quiz + core + features + compliance"],["1","Bundle Command","python combine.py"],["15m","To Deploy","Zero to live"]].map(([val, label, sub], i) => (
                <div key={i} style={{ textAlign: "center" as const }}>
                  <div style={{ fontSize: 32, fontWeight: 900, fontFamily: "'Space Mono', monospace", background: "linear-gradient(135deg, #1e90ff, #9c5fff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>{val}</div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#c9d1d9", marginTop: 4 }}>{label}</div>
                  <div style={{ fontSize: 11, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", marginTop: 2 }}>{sub}</div>
                </div>
              ))}
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section style={{ position: "relative", padding: "120px 48px", textAlign: "center" as const, overflow: "hidden" }}>
        <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: 700, height: 350, borderRadius: "50%", background: "radial-gradient(ellipse, rgba(30,144,255,0.06) 0%, transparent 70%)" }} />
        <div style={{ position: "relative", zIndex: 2, maxWidth: 700, margin: "0 auto" }}>
          <motion.div initial="hidden" whileInView="show" viewport={{ once: true }} variants={{ show: { transition: { staggerChildren: 0.1 } } }}>
            <motion.div custom={0} variants={fadeUp} style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(30,144,255,0.1)", border: "1px solid rgba(30,144,255,0.25)", borderRadius: 20, padding: "5px 18px", marginBottom: 28 }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#1e90ff" }} />
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "2.5px", textTransform: "uppercase" as const, color: "#1e90ff" }}>Ready to deploy · Any team · $0/month</span>
            </motion.div>
            <motion.h2 custom={1} variants={fadeUp} style={{ fontSize: 56, fontWeight: 900, letterSpacing: "-0.03em", margin: "0 0 16px" }}>
              Your team.<br />
              <span style={{ background: "linear-gradient(90deg, #1e90ff, #9c5fff, #00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Your onboarding.</span>
            </motion.h2>
            <motion.p custom={2} variants={fadeUp} style={{ fontSize: 16, color: "#8b949e", fontFamily: "'Space Grotesk', sans-serif", lineHeight: 1.7, marginBottom: 40 }}>
              Five files. One bundle command. Fifteen minutes. A fully structured 13-week onboarding portal — built on infrastructure your team already has.
            </motion.p>
            <motion.div custom={3} variants={fadeUp} style={{ display: "flex", gap: 16, justifyContent: "center", flexWrap: "wrap" as const }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, background: "linear-gradient(135deg, #1e90ff, #9c5fff)", borderRadius: 10, padding: "16px 36px", fontWeight: 700, fontSize: 16, cursor: "pointer" }}>
                <Zap size={18} /> Deploy Now — Free
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10, padding: "16px 36px", fontWeight: 700, fontSize: 16, cursor: "pointer" }}>
                <BookOpen size={18} /> View Documentation
              </div>
            </motion.div>
          </motion.div>
        </div>
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 3, background: "linear-gradient(90deg, #1e90ff, #9c5fff, #00d4ff, #1e90ff)" }} />
      </section>

    </div>
  );
}
