import { motion } from "framer-motion";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  CheckSquare, Users, BarChart2, Calendar, Clock, FileText,
  Shield, Zap, Star, ChevronRight, ArrowRight, RefreshCw,
  Award, TrendingUp, MessageSquare, Layers, Settings, Download
} from "lucide-react";

const heroUrl = "https://cdn.builder.io/api/v1/image/assets%2Ftmp%2Fhero-bg.png";

const FEATURES = [
  { icon: <CheckSquare size={22} />, title: "Task Dashboard", desc: "Live view of all tasks by coordinator — status, priority, due date, and hours at a glance.", color: "#1e90ff" },
  { icon: <Users size={22} />, title: "Workload View", desc: "See task distribution across every team member with per-person drill-down cards.", color: "#9c5fff" },
  { icon: <BarChart2 size={22} />, title: "Task Metrics", desc: "Track completion rates, overdue counts, and weekly velocity with auto-calculated stats.", color: "#2ed573" },
  { icon: <Calendar size={22} />, title: "PTO Calendar", desc: "Manage team leave with regional public holiday support for EMEA, APAC, and custom regions.", color: "#ffa502" },
  { icon: <Clock size={22} />, title: "Hours Tracking", desc: "Log and review weekly hours per coordinator with running totals and approval workflow.", color: "#ff4757" },
  { icon: <FileText size={22} />, title: "Weekly Recap Generator", desc: "AI-powered weekly summary generation — one click to a formatted report ready to share.", color: "#1e90ff" },
  { icon: <Award size={22} />, title: "QC Status Tracking", desc: "Track quality control status across all products with pass/fail/pending breakdown.", color: "#9c5fff" },
  { icon: <MessageSquare size={22} />, title: "@Mentions & Notifications", desc: "Tag team members in task comments to trigger automatic email notifications.", color: "#2ed573" },
  { icon: <Download size={22} />, title: "Google Slides Export", desc: "Export the weekly recap directly to a formatted Google Slides deck in one click.", color: "#ffa502" },
];

const WORKFLOW_STEPS = [
  { num: "01", title: "Connect Your Sheet", desc: "Add your Google Tracker Sheet ID and tab name to the CONFIG block in Code.gs.", icon: "📊" },
  { num: "02", title: "Add Your Team", desc: "List coordinator names, emails, regions, and PTO allowances in the COORDINATORS config.", icon: "👥" },
  { num: "03", title: "Set QC Products", desc: "Replace the QC_PRODUCTS array with your team's actual quality control product names.", icon: "✅" },
  { num: "04", title: "Deploy as Web App", desc: "Click Deploy → New Deployment → Web App. Set access to your organisation.", icon: "🚀" },
  { num: "05", title: "Share the URL", desc: "Copy the Web App URL and share with your team — works on desktop and mobile.", icon: "🔗" },
  { num: "06", title: "Automate Recaps", desc: "Set a weekly Apps Script trigger to auto-generate and email the recap every Friday.", icon: "⏰" },
];

const CONFIG_SNIPPET = `// ─── CONFIGURATION ───
var TRACKER_ID    = 'YOUR_TRACKER_SHEET_ID';
var TRACKER_SHEET = 'YOUR_TASK_SHEET_TAB_NAME';
var RECAP_ID      = 'YOUR_RECAP_SHEET_ID';

var MANAGER_NAME  = 'YOUR_MANAGER_NAME';
var MANAGER_EMAIL = 'manager@yourorg.com';

var COORDINATORS  = ['Member1', 'Member2', 'Member3'];
var COORDINATOR_EMAILS = {
  'Member1': 'member1@yourorg.com',
  'Member2': 'member2@yourorg.com',
  'Member3': 'member3@yourorg.com'
};

var QC_PRODUCTS = [
  'Product 1 Quality', 'Product 2 Quality',
  'Product 3 Quality', 'Product 4 Quality'
];`;

const TABS = [
  { id: "dashboard", label: "📋 Tasks", color: "#1e90ff" },
  { id: "workload", label: "👥 Workload", color: "#9c5fff" },
  { id: "recap", label: "📝 Recap", color: "#2ed573" },
  { id: "qc", label: "✅ QC Status", color: "#ffa502" },
  { id: "pto", label: "🗓 PTO", color: "#ff4757" },
  { id: "hours", label: "⏱ Hours", color: "#1e90ff" },
  { id: "metrics", label: "📊 Metrics", color: "#9c5fff" },
];

const TASK_MOCK = [
  { name: "Weekly Recap Draft", assignee: "Member1", status: "In Progress", priority: "High", due: "Fri" },
  { name: "QC Review — Product 2", assignee: "Member2", status: "Not Started", priority: "Medium", due: "Thu" },
  { name: "Training Module Update", assignee: "Member3", status: "Completed", priority: "Low", due: "Wed" },
  { name: "Onboarding Session Prep", assignee: "Member1", status: "On Hold", priority: "High", due: "Mon" },
];

const STATUS_COLORS: Record<string, string> = {
  "In Progress": "#1e90ff",
  "Not Started": "#8b949e",
  "Completed": "#2ed573",
  "On Hold": "#ffa502",
};

const PRIORITY_COLORS: Record<string, string> = {
  "High": "#ff4757",
  "Medium": "#ffa502",
  "Low": "#2ed573",
};

const fadeUp = {
  hidden: { opacity: 0, y: 32 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.55, delay: i * 0.08, ease: "easeOut" as const }
  })
};

export default function Home() {
  // The userAuth hooks provides authentication state
  // To implement login/logout functionality, simply call logout() or redirect to getLoginUrl()
  let { user, loading, error, isAuthenticated, logout } = useAuth();

  return (
    <div className="min-h-screen" style={{ background: "#0a0e14", color: "#e6edf3", fontFamily: "'Sora', sans-serif" }}>

      {/* ── HERO ── */}
      <section style={{ position: "relative", minHeight: "100vh", display: "flex", alignItems: "center", overflow: "hidden" }}>
        <div style={{
          position: "absolute", inset: 0,
          backgroundImage: `url(${heroUrl})`,
          backgroundSize: "cover", backgroundPosition: "center",
          opacity: 0.18
        }} />
        <div style={{
          position: "absolute", inset: 0,
          backgroundImage: "linear-gradient(rgba(30,144,255,0.04) 1px,transparent 1px),linear-gradient(90deg,rgba(30,144,255,0.04) 1px,transparent 1px)",
          backgroundSize: "60px 60px"
        }} />
        <div style={{ position: "absolute", width: 700, height: 700, background: "#1e90ff", borderRadius: "50%", filter: "blur(140px)", top: -200, right: -100, opacity: 0.12 }} />
        <div style={{ position: "absolute", width: 500, height: 500, background: "#9c5fff", borderRadius: "50%", filter: "blur(120px)", bottom: -150, left: -80, opacity: 0.12 }} />

        <div style={{ position: "relative", zIndex: 2, width: "100%", maxWidth: 1280, margin: "0 auto", padding: "80px 60px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 60, alignItems: "center" }}>
          {/* Left */}
          <motion.div initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(30,144,255,0.1)", border: "1px solid rgba(30,144,255,0.25)", borderRadius: 20, padding: "5px 18px", marginBottom: 24 }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#1e90ff" }} />
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" as const, color: "#1e90ff" }}>Google Apps Script · Zero Cost</span>
            </div>
            <h1 style={{ fontSize: 56, fontWeight: 900, lineHeight: 1.05, letterSpacing: "-0.03em", marginBottom: 20 }}>
              T&D Task<br />
              <span style={{ background: "linear-gradient(90deg,#1e90ff,#9c5fff,#00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                Dashboard
              </span>
            </h1>
            <p style={{ fontSize: 17, color: "#8b949e", lineHeight: 1.7, marginBottom: 36, maxWidth: 480 }}>
              A full Training & Development operations hub — task tracking, workload management, QC status, PTO calendar, hours logging, and AI-powered weekly recap generation. All in Google Sheets. Zero infrastructure.
            </p>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap" as const, marginBottom: 44 }}>
              <button style={{ background: "linear-gradient(135deg,#1e90ff,#9c5fff)", border: "none", borderRadius: 10, padding: "14px 28px", fontSize: 14, fontWeight: 800, color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}>
                <Zap size={16} /> Deploy in 15 Minutes
              </button>
              <button style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 10, padding: "14px 28px", fontSize: 14, fontWeight: 700, color: "#8b949e", cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}>
                <FileText size={16} /> View Setup Guide
              </button>
            </div>
            {/* Stats row */}
            <div style={{ display: "flex", gap: 32 }}>
              {[["9", "Dashboard Tabs"], ["$0", "Monthly Cost"], ["15 min", "To Deploy"]].map(([val, label]) => (
                <div key={label}>
                  <div style={{ fontSize: 28, fontWeight: 900, fontFamily: "'Space Mono', monospace", background: "linear-gradient(135deg,#1e90ff,#9c5fff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>{val}</div>
                  <div style={{ fontSize: 11, color: "#8b949e", marginTop: 2 }}>{label}</div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Right — mock dashboard UI */}
          <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, delay: 0.2 }}>
            <div style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, overflow: "hidden", boxShadow: "0 32px 80px rgba(0,0,0,0.5)" }}>
              {/* Tab bar */}
              <div style={{ background: "#0d1117", borderBottom: "1px solid rgba(255,255,255,0.06)", padding: "0 16px", display: "flex", gap: 4, overflowX: "auto" as const }}>
                {TABS.map((t, i) => (
                  <div key={t.id} style={{ padding: "10px 12px", fontSize: 11, fontWeight: 700, color: i === 0 ? t.color : "#8b949e", borderBottom: i === 0 ? `2px solid ${t.color}` : "2px solid transparent", cursor: "pointer", whiteSpace: "nowrap" as const }}>
                    {t.label}
                  </div>
                ))}
              </div>
              {/* Task list */}
              <div style={{ padding: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <span style={{ fontSize: 13, fontWeight: 700 }}>📋 Active Tasks</span>
                  <span style={{ fontSize: 11, color: "#8b949e" }}>Week of Mar 29</span>
                </div>
                {TASK_MOCK.map((task, i) => (
                  <div key={i} style={{ background: "#0d1117", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 8, padding: "10px 14px", marginBottom: 8, display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: STATUS_COLORS[task.status], flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const }}>{task.name}</div>
                      <div style={{ fontSize: 10, color: "#8b949e" }}>{task.assignee} · Due {task.due}</div>
                    </div>
                    <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                      <span style={{ fontSize: 9, fontWeight: 700, padding: "2px 7px", borderRadius: 4, background: `${STATUS_COLORS[task.status]}22`, color: STATUS_COLORS[task.status] }}>{task.status}</span>
                      <span style={{ fontSize: 9, fontWeight: 700, padding: "2px 7px", borderRadius: 4, background: `${PRIORITY_COLORS[task.priority]}22`, color: PRIORITY_COLORS[task.priority] }}>{task.priority}</span>
                    </div>
                  </div>
                ))}
                {/* Summary bar */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8, marginTop: 12 }}>
                  {[["1", "In Progress", "#1e90ff"], ["1", "Not Started", "#8b949e"], ["1", "Completed", "#2ed573"], ["1", "On Hold", "#ffa502"]].map(([n, label, color]) => (
                    <div key={label} style={{ background: "#0d1117", borderRadius: 8, padding: "8px 10px", textAlign: "center" as const }}>
                      <div style={{ fontSize: 18, fontWeight: 900, fontFamily: "'Space Mono',monospace", color }}>{n}</div>
                      <div style={{ fontSize: 9, color: "#8b949e", marginTop: 2 }}>{label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── FEATURES GRID ── */}
      <section style={{ padding: "100px 60px", maxWidth: 1280, margin: "0 auto" }}>
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0} style={{ textAlign: "center" as const, marginBottom: 56 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(30,144,255,0.1)", border: "1px solid rgba(30,144,255,0.2)", borderRadius: 20, padding: "5px 18px", marginBottom: 16 }}>
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" as const, color: "#1e90ff" }}>Everything Your T&D Team Needs</span>
          </div>
          <h2 style={{ fontSize: 42, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 12 }}>9 Built-in Capabilities</h2>
          <p style={{ fontSize: 16, color: "#8b949e", maxWidth: 560, margin: "0 auto" }}>From task tracking to AI-powered recaps — every tool your T&D team needs, all in one Google Sheets-backed app.</p>
        </motion.div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 20 }}>
          {FEATURES.map((f, i) => (
            <motion.div key={f.title} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={i}
              style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, padding: "28px 24px" }}>
              <div style={{ width: 44, height: 44, borderRadius: 10, background: `${f.color}22`, display: "flex", alignItems: "center", justifyContent: "center", color: f.color, marginBottom: 16 }}>
                {f.icon}
              </div>
              <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 8 }}>{f.title}</div>
              <div style={{ fontSize: 13, color: "#8b949e", lineHeight: 1.6 }}>{f.desc}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── WEEKLY RECAP SECTION ── */}
      <section style={{ padding: "80px 60px", background: "#0d1117" }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 60, alignItems: "center" }}>
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(156,95,255,0.1)", border: "1px solid rgba(156,95,255,0.2)", borderRadius: 20, padding: "5px 18px", marginBottom: 20 }}>
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" as const, color: "#9c5fff" }}>AI-Powered</span>
            </div>
            <h2 style={{ fontSize: 38, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 16 }}>Weekly Recap<br /><span style={{ background: "linear-gradient(90deg,#9c5fff,#1e90ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>in One Click</span></h2>
            <p style={{ fontSize: 15, color: "#8b949e", lineHeight: 1.7, marginBottom: 28 }}>The AI recap generator reads your task data, hours, and QC status from Google Sheets and produces a formatted weekly summary — ready to send or export to Google Slides.</p>
            <div style={{ display: "flex", flexDirection: "column" as const, gap: 14 }}>
              {[
                ["📊", "Pulls live data from your tracker sheet automatically"],
                ["🤖", "Gemini AI writes the narrative summary for each coordinator"],
                ["📑", "Exports directly to a formatted Google Slides deck"],
                ["📧", "Optionally emails the recap to the manager on a schedule"],
              ].map(([icon, text]) => (
                <div key={text} style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                  <span style={{ fontSize: 18, flexShrink: 0 }}>{icon}</span>
                  <span style={{ fontSize: 14, color: "#c9d1d9", lineHeight: 1.6 }}>{text}</span>
                </div>
              ))}
            </div>
          </motion.div>
          {/* Mock recap card */}
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={1}>
            <div style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, padding: 24, boxShadow: "0 20px 60px rgba(0,0,0,0.4)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <span style={{ fontSize: 13, fontWeight: 800 }}>📝 Weekly Recap — Week 13</span>
                <div style={{ display: "flex", gap: 8 }}>
                  <button style={{ background: "rgba(30,144,255,0.15)", border: "1px solid rgba(30,144,255,0.3)", borderRadius: 6, padding: "5px 12px", fontSize: 11, color: "#1e90ff", cursor: "pointer", display: "flex", alignItems: "center", gap: 5 }}>
                    <RefreshCw size={11} /> Generate
                  </button>
                  <button style={{ background: "rgba(46,213,115,0.15)", border: "1px solid rgba(46,213,115,0.3)", borderRadius: 6, padding: "5px 12px", fontSize: 11, color: "#2ed573", cursor: "pointer", display: "flex", alignItems: "center", gap: 5 }}>
                    <Download size={11} /> Export Slides
                  </button>
                </div>
              </div>
              {[
                { name: "Member One", tasks: 8, completed: 6, hours: "38h", qc: "Pass" },
                { name: "Member Two", tasks: 7, completed: 7, hours: "40h", qc: "Pass" },
                { name: "Member Three", tasks: 9, completed: 5, hours: "36h", qc: "Pending" },
              ].map((m) => (
                <div key={m.name} style={{ background: "#0d1117", borderRadius: 10, padding: "12px 16px", marginBottom: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>{m.name}</span>
                    <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 4, background: m.qc === "Pass" ? "rgba(46,213,115,0.15)" : "rgba(255,165,2,0.15)", color: m.qc === "Pass" ? "#2ed573" : "#ffa502" }}>{m.qc}</span>
                  </div>
                  <div style={{ display: "flex", gap: 16 }}>
                    {[["Tasks", `${m.completed}/${m.tasks}`], ["Hours", m.hours]].map(([label, val]) => (
                      <div key={label}>
                        <div style={{ fontSize: 10, color: "#8b949e" }}>{label}</div>
                        <div style={{ fontSize: 14, fontWeight: 800, fontFamily: "'Space Mono',monospace", color: "#e6edf3" }}>{val}</div>
                      </div>
                    ))}
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 10, color: "#8b949e", marginBottom: 4 }}>Completion</div>
                      <div style={{ height: 6, background: "#1a2332", borderRadius: 3, overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${(m.completed / m.tasks) * 100}%`, background: "linear-gradient(90deg,#1e90ff,#9c5fff)", borderRadius: 3 }} />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── DEPLOY GUIDE ── */}
      <section style={{ padding: "100px 60px", maxWidth: 1280, margin: "0 auto" }}>
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0} style={{ textAlign: "center" as const, marginBottom: 56 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(46,213,115,0.1)", border: "1px solid rgba(46,213,115,0.2)", borderRadius: 20, padding: "5px 18px", marginBottom: 16 }}>
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" as const, color: "#2ed573" }}>Deploy in 15 Minutes</span>
          </div>
          <h2 style={{ fontSize: 42, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 12 }}>Six Steps to Live</h2>
          <p style={{ fontSize: 16, color: "#8b949e", maxWidth: 540, margin: "0 auto" }}>No servers. No databases. No subscriptions. Just Google Apps Script and a Google Sheet.</p>
        </motion.div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 20, marginBottom: 56 }}>
          {WORKFLOW_STEPS.map((s, i) => (
            <motion.div key={s.num} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={i}
              style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, padding: "28px 24px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
                <span style={{ fontSize: 28 }}>{s.icon}</span>
                <span style={{ fontSize: 11, fontWeight: 700, fontFamily: "'Space Mono',monospace", color: "#1e90ff", letterSpacing: 1 }}>STEP {s.num}</span>
              </div>
              <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 8 }}>{s.title}</div>
              <div style={{ fontSize: 13, color: "#8b949e", lineHeight: 1.6 }}>{s.desc}</div>
            </motion.div>
          ))}
        </div>

        {/* CONFIG block */}
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0}>
          <div style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, overflow: "hidden" }}>
            <div style={{ background: "#0d1117", borderBottom: "1px solid rgba(255,255,255,0.06)", padding: "12px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#8b949e" }}>Code.gs — Configuration Block</span>
              <span style={{ fontSize: 10, color: "#2ed573", fontWeight: 700 }}>● EDIT THESE VALUES</span>
            </div>
            <pre style={{ padding: "24px 28px", fontSize: 12, lineHeight: 1.7, color: "#c9d1d9", overflowX: "auto" as const, margin: 0, fontFamily: "'Space Mono',monospace" }}>
              {CONFIG_SNIPPET.split("\n").map((line, i) => {
                let color = "#c9d1d9";
                if (line.trim().startsWith("//")) color = "#8b949e";
                else if (line.includes("YOUR_")) color = "#ffa502";
                else if (line.includes("var ")) color = "#1e90ff";
                else if (line.includes("'") || line.includes('"')) color = "#2ed573";
                return <span key={i} style={{ color, display: "block" }}>{line}</span>;
              })}
            </pre>
          </div>
        </motion.div>
      </section>

      {/* ── STATS BAR ── */}
      <section style={{ background: "#0d1117", borderTop: "1px solid rgba(255,255,255,0.05)", borderBottom: "1px solid rgba(255,255,255,0.05)", padding: "32px 60px" }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 0 }}>
          {[["2", "Source Files"], ["9", "Dashboard Tabs"], ["$0", "Monthly Cost"], ["15 min", "Deploy Time"]].map(([val, label], i) => (
            <div key={label} style={{ textAlign: "center" as const, borderRight: i < 4 ? "1px solid rgba(255,255,255,0.06)" : "none", padding: "8px 0" }}>
              <div style={{ fontSize: 32, fontWeight: 900, fontFamily: "'Space Mono',monospace", background: "linear-gradient(135deg,#1e90ff,#9c5fff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>{val}</div>
              <div style={{ fontSize: 11, color: "#8b949e", marginTop: 4 }}>{label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section style={{ padding: "100px 60px", textAlign: "center" as const, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", width: 600, height: 600, background: "#1e90ff", borderRadius: "50%", filter: "blur(140px)", top: "50%", left: "50%", transform: "translate(-50%,-50%)", opacity: 0.07 }} />
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0} style={{ position: "relative", zIndex: 2, maxWidth: 700, margin: "0 auto" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(30,144,255,0.1)", border: "1px solid rgba(30,144,255,0.25)", borderRadius: 20, padding: "5px 18px", marginBottom: 24 }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#1e90ff" }} />
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" as const, color: "#1e90ff" }}>Ready to Deploy · $0/month</span>
          </div>
          <h2 style={{ fontSize: 52, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 16 }}>
            Give your T&D team<br />
            <span style={{ background: "linear-gradient(90deg,#1e90ff,#9c5fff,#00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              a proper ops hub today
            </span>
          </h2>
          <p style={{ fontSize: 16, color: "#8b949e", lineHeight: 1.7, marginBottom: 40 }}>
            Any team. Any tasks. Any QC products. Deploy your own T&D Task Dashboard in 15 minutes — no servers, no subscriptions, no engineering required.
          </p>
          <div style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" as const }}>
            <button style={{ background: "linear-gradient(135deg,#1e90ff,#9c5fff)", border: "none", borderRadius: 10, padding: "16px 36px", fontSize: 15, fontWeight: 800, color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}>
              <Zap size={16} /> Deploy Your Dashboard <ArrowRight size={16} />
            </button>
            <button style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 10, padding: "16px 36px", fontSize: 15, fontWeight: 700, color: "#8b949e", cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}>
              <FileText size={16} /> View Setup Guide
            </button>
          </div>
        </motion.div>
      </section>

      {/* ── FOOTER ── */}
      <footer style={{ background: "#0d1117", borderTop: "1px solid rgba(255,255,255,0.05)", padding: "28px 60px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 13, fontWeight: 800, background: "linear-gradient(90deg,#1e90ff,#9c5fff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>T&D Task Dashboard</span>
        <span style={{ fontSize: 12, color: "#8b949e" }}>Built on Google Apps Script · Runs on Google Sheets · $0/month</span>
        <div style={{ display: "flex", gap: 20 }}>
          {["Setup Guide", "CONFIG Reference", "Deploy"].map(link => (
            <span key={link} style={{ fontSize: 12, color: "#8b949e", cursor: "pointer" }}>{link}</span>
          ))}
        </div>
      </footer>
    </div>
  );
}
