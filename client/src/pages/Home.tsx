/**
 * AI Knowledge Assistant — Showcase Page
 * Design: Elevated Corporate Midnight — deep navy, indigo/violet gradients,
 * glass morphism cards, bento feature grid, monospace data readouts.
 */

import { motion } from "framer-motion";
import {
  Brain,
  Search,
  Mic,
  MessageSquare,
  FileText,
  ThumbsUp,
  Share2,
  Moon,
  Zap,
  Database,
  Shield,
  Clock,
  ChevronRight,
  BookOpen,
  Users,
  BarChart3,
  Download,
} from "lucide-react";

const HERO_BG =
  "https://cdn.manus.im/webdev-static-assets/hero-bg-1743267388.png";

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.55, ease: "easeOut" as const },
  }),
};

// ── Hero stats ────────────────────────────────────────────────────────────────
const STATS = [
  { val: "3+", label: "Knowledge Categories" },
  { val: "AI", label: "Llama-4 Powered" },
  { val: "$0", label: "Monthly Cost" },
  { val: "∞", label: "Documents Indexed" },
];

// ── Features ──────────────────────────────────────────────────────────────────
const FEATURES = [
  {
    icon: Brain,
    color: "#1e90ff",
    bg: "rgba(30,144,255,0.12)",
    title: "Llama AI Q&A",
    desc: "Natural language questions answered instantly using Llama-4-Maverick-17B with full conversation context.",
    tag: "Core",
  },
  {
    icon: Search,
    color: "#9c5fff",
    bg: "rgba(156,95,255,0.12)",
    title: "Fuzzy Search",
    desc: "Levenshtein distance-based matching tolerates typos and misspellings across all document categories.",
    tag: "Search",
  },
  {
    icon: MessageSquare,
    color: "#00d4ff",
    bg: "rgba(0,212,255,0.12)",
    title: "Conversation History",
    desc: "Follow-up questions retain full context from previous Q&A pairs — no need to repeat yourself.",
    tag: "Core",
  },
  {
    icon: Zap,
    color: "#2ed573",
    bg: "rgba(46,213,115,0.12)",
    title: "AI Follow-Up Suggestions",
    desc: "Each answer includes 3 contextual follow-up question suggestions to guide deeper exploration.",
    tag: "AI",
  },
  {
    icon: Mic,
    color: "#ffa502",
    bg: "rgba(255,165,2,0.12)",
    title: "Voice Input",
    desc: "Browser-based speech recognition for hands-free questioning. Supported in Chrome and Edge.",
    tag: "UX",
  },
  {
    icon: Moon,
    color: "#9c5fff",
    bg: "rgba(156,95,255,0.12)",
    title: "Dark / Light Theme",
    desc: "Toggle between dark and light modes with persistent preference stored in localStorage.",
    tag: "UX",
  },
  {
    icon: FileText,
    color: "#1e90ff",
    bg: "rgba(30,144,255,0.12)",
    title: "Export to Google Doc",
    desc: "Export the full conversation history to a formatted Google Document with one click.",
    tag: "Export",
  },
  {
    icon: Share2,
    color: "#00d4ff",
    bg: "rgba(0,212,255,0.12)",
    title: "Shareable Links",
    desc: "Generate unique share URLs for specific Q&A pairs to send to colleagues.",
    tag: "Share",
  },
  {
    icon: ThumbsUp,
    color: "#2ed573",
    bg: "rgba(46,213,115,0.12)",
    title: "Feedback System",
    desc: "Thumbs up/down with optional comments. Responses stored to Google Sheets for quality tracking.",
    tag: "Analytics",
  },
  {
    icon: BarChart3,
    color: "#ffa502",
    bg: "rgba(255,165,2,0.12)",
    title: "Confidence Scoring",
    desc: "AI answers are scored as High / Medium / Low confidence so users know how reliable each answer is.",
    tag: "AI",
  },
  {
    icon: Clock,
    color: "#ff4757",
    bg: "rgba(255,71,87,0.12)",
    title: "5-Min Response Cache",
    desc: "Script-level caching with a 5-minute TTL dramatically speeds up repeated queries.",
    tag: "Performance",
  },
  {
    icon: Shield,
    color: "#2ed573",
    bg: "rgba(46,213,115,0.12)",
    title: "Secure & Compliant",
    desc: "All data stays within Google Workspace. No external data transfer. Google OAuth access control.",
    tag: "Security",
  },
];

// ── Categories ────────────────────────────────────────────────────────────────
const CATEGORIES = [
  {
    id: "wi",
    label: "Work Instructions",
    icon: BookOpen,
    color: "#1e90ff",
    bg: "rgba(30,144,255,0.12)",
    desc: "Step-by-step procedures and operational guides stored in a Google Drive folder. Supports unlimited documents.",
    source: "Google Drive Folder",
  },
  {
    id: "lod",
    label: "Leader On Duty",
    icon: Users,
    color: "#9c5fff",
    bg: "rgba(156,95,255,0.12)",
    desc: "Leadership duties, shift responsibilities, escalation procedures, and team management guides.",
    source: "Google Doc",
  },
  {
    id: "guide",
    label: "Knowledge Guide",
    icon: FileText,
    color: "#00d4ff",
    bg: "rgba(0,212,255,0.12)",
    desc: "Role-specific guides, development paths, programme requirements, and reference documentation.",
    source: "Google Doc",
  },
  {
    id: "all",
    label: "Search All",
    icon: Search,
    color: "#2ed573",
    bg: "rgba(46,213,115,0.12)",
    desc: "Cross-category search across every knowledge source simultaneously with ranked results.",
    source: "All Sources",
  },
];

// ── Deploy steps ──────────────────────────────────────────────────────────────
const STEPS = [
  {
    n: "01",
    color: "#1e90ff",
    title: "Create Apps Script Project",
    desc: "Go to script.google.com → New Project. Paste Code.gs and create an HTML file named Index.",
  },
  {
    n: "02",
    color: "#9c5fff",
    title: "Configure Knowledge Sources",
    desc: "Add your Google Drive folder ID and Google Doc IDs to the CONFIG.CATEGORIES section in Code.gs.",
  },
  {
    n: "03",
    color: "#00d4ff",
    title: "Add Llama AI API Key",
    desc: "Set CONFIG.LLAMA_API_KEY with your Llama AI API key. The model is pre-configured as Llama-4-Maverick.",
  },
  {
    n: "04",
    color: "#2ed573",
    title: "(Optional) Feedback Sheet",
    desc: "Create a Google Sheet and set CONFIG.FEEDBACK_SHEET_ID to enable thumbs-up/down feedback tracking.",
  },
  {
    n: "05",
    color: "#ffa502",
    title: "Test the Script",
    desc: "Run testTDWithFollowUp from the Apps Script editor to verify the AI connection and document access.",
  },
  {
    n: "06",
    color: "#ff4757",
    title: "Deploy as Web App",
    desc: "Deploy → New deployment → Web App. Set access to your organisation. Share the URL with your team.",
  },
];

export default function Home() {
  return (
    <div
      className="min-h-screen"
      style={{ background: "#0a0e14", fontFamily: "'Sora', sans-serif", color: "#e6edf3" }}
    >
      {/* ── Nav ── */}
      <nav
        style={{
          position: "sticky",
          top: 0,
          zIndex: 50,
          background: "rgba(10,14,20,0.85)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            margin: "0 auto",
            padding: "0 32px",
            height: 60,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                background: "linear-gradient(135deg,#1e90ff,#9c5fff)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Brain size={16} color="#fff" />
            </div>
            <span style={{ fontWeight: 800, fontSize: 15, letterSpacing: "-0.02em" }}>
              Team Knowledge Assistant
            </span>
          </div>
          <div style={{ display: "flex", gap: 28 }}>
            {["Features", "Categories", "How It Works", "Deploy"].map((l) => (
              <a
                key={l}
                href={`#${l.toLowerCase().replace(/ /g, "-")}`}
                style={{ fontSize: 13, color: "#8b949e", textDecoration: "none", fontWeight: 600 }}
              >
                {l}
              </a>
            ))}
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section
        id="hero"
        style={{
          position: "relative",
          minHeight: 680,
          display: "flex",
          alignItems: "center",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `url(${HERO_BG})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            opacity: 0.35,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(135deg,rgba(10,14,20,0.9) 0%,rgba(10,14,20,0.6) 60%,rgba(10,14,20,0.85) 100%)",
          }}
        />
        {/* Grid overlay */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "linear-gradient(rgba(30,144,255,0.04) 1px,transparent 1px),linear-gradient(90deg,rgba(30,144,255,0.04) 1px,transparent 1px)",
            backgroundSize: "60px 60px",
          }}
        />
        <div
          style={{
            position: "relative",
            zIndex: 2,
            maxWidth: 1200,
            margin: "0 auto",
            padding: "80px 32px",
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 64,
            alignItems: "center",
          }}
        >
          {/* Left */}
          <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={0}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                background: "rgba(30,144,255,0.1)",
                border: "1px solid rgba(30,144,255,0.25)",
                borderRadius: 20,
                padding: "5px 18px",
                marginBottom: 22,
              }}
            >
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#1e90ff" }} />
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "2.5px",
                  textTransform: "uppercase",
                  color: "#1e90ff",
                }}
              >
                AI Knowledge Assistant · $0/month
              </span>
            </div>
            <h1
              style={{
                fontSize: 54,
                fontWeight: 900,
                lineHeight: 1.05,
                letterSpacing: "-0.03em",
                marginBottom: 20,
              }}
            >
              Ask your docs.{" "}
              <span
                style={{
                  background: "linear-gradient(90deg,#1e90ff,#9c5fff,#00d4ff)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                Get instant answers.
              </span>
            </h1>
            <p style={{ fontSize: 16, color: "#8b949e", lineHeight: 1.75, marginBottom: 36, maxWidth: 480 }}>
              An AI-powered knowledge assistant that lets your team ask natural-language questions against
              your Google Drive documentation — with fuzzy search, voice input, conversation history,
              and feedback tracking. All data stays within Google Workspace.
            </p>
            {/* Stats */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4,1fr)",
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.07)",
                borderRadius: 12,
                overflow: "hidden",
              }}
            >
              {STATS.map((s, i) => (
                <div
                  key={i}
                  style={{
                    padding: "14px 12px",
                    textAlign: "center",
                    borderRight: i < STATS.length - 1 ? "1px solid rgba(255,255,255,0.07)" : "none",
                  }}
                >
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 900,
                      fontFamily: "'Space Mono',monospace",
                      background: "linear-gradient(135deg,#1e90ff,#9c5fff)",
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                    }}
                  >
                    {s.val}
                  </div>
                  <div style={{ fontSize: 10, color: "#8b949e", marginTop: 3 }}>{s.label}</div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Right — mock chat UI */}
          <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={2}>
            <div
              style={{
                background: "#111820",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: 16,
                overflow: "hidden",
              }}
            >
              {/* Header */}
              <div
                style={{
                  background: "linear-gradient(135deg,#1a237e,#0d47a1)",
                  padding: "12px 16px",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    background: "rgba(255,255,255,0.15)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Brain size={16} color="#fff" />
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800, color: "#fff" }}>Team Knowledge Assistant</div>
                  <div style={{ fontSize: 10, color: "rgba(255,255,255,0.6)" }}>Work Instructions · LOD Guide · Knowledge Guide</div>
                </div>
                <div
                  style={{
                    marginLeft: "auto",
                    fontSize: 10,
                    color: "#2ed573",
                    background: "rgba(46,213,115,0.12)",
                    border: "1px solid rgba(46,213,115,0.25)",
                    borderRadius: 10,
                    padding: "2px 8px",
                    fontWeight: 700,
                  }}
                >
                  ● Online
                </div>
              </div>
              {/* Category tabs */}
              <div
                style={{
                  display: "flex",
                  borderBottom: "1px solid rgba(255,255,255,0.06)",
                  background: "#0d1117",
                }}
              >
                {["Work Instructions", "LOD Guide", "Knowledge Guide", "Search All"].map((t, i) => (
                  <div
                    key={t}
                    style={{
                      flex: 1,
                      padding: "8px 4px",
                      textAlign: "center",
                      fontSize: 10,
                      fontWeight: i === 0 ? 800 : 600,
                      color: i === 0 ? "#1e90ff" : "#8b949e",
                      borderBottom: i === 0 ? "2px solid #1e90ff" : "2px solid transparent",
                    }}
                  >
                    {t}
                  </div>
                ))}
              </div>
              {/* Chat messages */}
              <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
                {/* User question */}
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <div
                    style={{
                      background: "linear-gradient(135deg,#1e3a5f,#1a237e)",
                      border: "1px solid rgba(30,144,255,0.2)",
                      borderRadius: "12px 12px 2px 12px",
                      padding: "10px 14px",
                      maxWidth: "75%",
                      fontSize: 12,
                      color: "#e6edf3",
                      lineHeight: 1.5,
                    }}
                  >
                    What are the steps for handling an escalation as LOD?
                  </div>
                </div>
                {/* AI answer */}
                <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 7,
                      background: "linear-gradient(135deg,#1e90ff,#9c5fff)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <Brain size={13} color="#fff" />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        background: "#0d1117",
                        border: "1px solid rgba(255,255,255,0.06)",
                        borderRadius: "2px 12px 12px 12px",
                        padding: "10px 14px",
                        fontSize: 12,
                        color: "#c9d1d9",
                        lineHeight: 1.6,
                      }}
                    >
                      <strong style={{ color: "#e6edf3" }}>LOD Escalation Process (3 steps):</strong>
                      <br />
                      1. Assess severity using the escalation matrix in Section 4.2
                      <br />
                      2. Notify the on-call manager within 5 minutes via the designated channel
                      <br />
                      3. Document the incident in the shift log with timestamp and action taken
                    </div>
                    {/* Confidence + feedback */}
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          color: "#2ed573",
                          background: "rgba(46,213,115,0.1)",
                          borderRadius: 6,
                          padding: "2px 7px",
                        }}
                      >
                        High Confidence
                      </span>
                      <span style={{ fontSize: 10, color: "#8b949e" }}>LOD Guide · Section 4.2</span>
                      <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
                        <ThumbsUp size={12} color="#8b949e" />
                        <Share2 size={12} color="#8b949e" />
                        <Download size={12} color="#8b949e" />
                      </div>
                    </div>
                    {/* Follow-up suggestions */}
                    <div style={{ marginTop: 8, display: "flex", flexWrap: "wrap", gap: 5 }}>
                      {["What reports does LOD complete?", "Emergency procedures?", "Shift handover checklist?"].map((q) => (
                        <span
                          key={q}
                          style={{
                            fontSize: 10,
                            color: "#1e90ff",
                            background: "rgba(30,144,255,0.08)",
                            border: "1px solid rgba(30,144,255,0.18)",
                            borderRadius: 8,
                            padding: "3px 8px",
                            cursor: "pointer",
                          }}
                        >
                          {q}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              {/* Input bar */}
              <div
                style={{
                  padding: "10px 14px",
                  borderTop: "1px solid rgba(255,255,255,0.06)",
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  background: "#0d1117",
                }}
              >
                <div
                  style={{
                    flex: 1,
                    background: "#111820",
                    border: "1px solid rgba(255,255,255,0.08)",
                    borderRadius: 8,
                    padding: "8px 12px",
                    fontSize: 12,
                    color: "#8b949e",
                  }}
                >
                  Ask a question...
                </div>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    background: "rgba(255,255,255,0.06)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Mic size={14} color="#8b949e" />
                </div>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    background: "linear-gradient(135deg,#1e90ff,#9c5fff)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ChevronRight size={14} color="#fff" />
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Features ── */}
      <section id="features" style={{ maxWidth: 1200, margin: "0 auto", padding: "80px 32px" }}>
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={fadeUp}
          custom={0}
          style={{ textAlign: "center", marginBottom: 48 }}
        >
          <div
            style={{
              display: "inline-block",
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: "2.5px",
              textTransform: "uppercase",
              color: "#9c5fff",
              marginBottom: 12,
            }}
          >
            Built-In Features
          </div>
          <h2 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 14 }}>
            12 features.{" "}
            <span
              style={{
                background: "linear-gradient(90deg,#1e90ff,#9c5fff)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              Two files.
            </span>
          </h2>
          <p style={{ fontSize: 15, color: "#8b949e", maxWidth: 560, margin: "0 auto" }}>
            Everything your team needs to query documentation intelligently — no backend infrastructure,
            no database, no monthly subscription.
          </p>
        </motion.div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4,1fr)",
            gap: 12,
          }}
        >
          {FEATURES.map((f, i) => (
            <motion.div
              key={i}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
              custom={i * 0.5}
              style={{
                background: "#111820",
                border: "1px solid rgba(255,255,255,0.05)",
                borderRadius: 12,
                padding: "18px 16px",
              }}
            >
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: f.bg,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 12,
                }}
              >
                <f.icon size={17} color={f.color} />
              </div>
              <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 5 }}>{f.title}</div>
              <div style={{ fontSize: 11, color: "#8b949e", lineHeight: 1.6 }}>{f.desc}</div>
              <div
                style={{
                  display: "inline-block",
                  marginTop: 10,
                  fontSize: 9,
                  fontWeight: 700,
                  letterSpacing: "1px",
                  textTransform: "uppercase",
                  color: f.color,
                  background: f.bg,
                  borderRadius: 6,
                  padding: "2px 8px",
                }}
              >
                {f.tag}
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── Categories ── */}
      <section
        id="categories"
        style={{
          background: "rgba(255,255,255,0.015)",
          borderTop: "1px solid rgba(255,255,255,0.05)",
          borderBottom: "1px solid rgba(255,255,255,0.05)",
        }}
      >
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "80px 32px" }}>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            custom={0}
            style={{ textAlign: "center", marginBottom: 48 }}
          >
            <div
              style={{
                display: "inline-block",
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "2.5px",
                textTransform: "uppercase",
                color: "#1e90ff",
                marginBottom: 12,
              }}
            >
              Knowledge Categories
            </div>
            <h2 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 14 }}>
              3 knowledge sources.{" "}
              <span
                style={{
                  background: "linear-gradient(90deg,#00d4ff,#1e90ff)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                All searchable.
              </span>
            </h2>
            <p style={{ fontSize: 15, color: "#8b949e", maxWidth: 520, margin: "0 auto" }}>
              Connect any Google Drive folder or Google Doc as a knowledge source. Each category has its
              own AI system prompt, quick questions, and search index.
            </p>
          </motion.div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16 }}>
            {CATEGORIES.map((c, i) => (
              <motion.div
                key={c.id}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                custom={i * 0.5}
                style={{
                  background: "#111820",
                  border: `1px solid ${c.color}22`,
                  borderRadius: 14,
                  padding: "24px 20px",
                }}
              >
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 11,
                    background: c.bg,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 14,
                  }}
                >
                  <c.icon size={20} color={c.color} />
                </div>
                <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 8 }}>{c.label}</div>
                <div style={{ fontSize: 12, color: "#8b949e", lineHeight: 1.65, marginBottom: 14 }}>{c.desc}</div>
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: c.color,
                    background: c.bg,
                    borderRadius: 7,
                    padding: "4px 10px",
                    display: "inline-block",
                  }}
                >
                  {c.source}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How It Works ── */}
      <section id="how-it-works" style={{ maxWidth: 1200, margin: "0 auto", padding: "80px 32px" }}>
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={fadeUp}
          custom={0}
          style={{ textAlign: "center", marginBottom: 48 }}
        >
          <div
            style={{
              display: "inline-block",
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: "2.5px",
              textTransform: "uppercase",
              color: "#2ed573",
              marginBottom: 12,
            }}
          >
            Architecture
          </div>
          <h2 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 14 }}>
            How it{" "}
            <span
              style={{
                background: "linear-gradient(90deg,#2ed573,#1e90ff)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              works
            </span>
          </h2>
        </motion.div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 40, alignItems: "center" }}>
          {/* Architecture diagram */}
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            custom={0}
          >
            <div
              style={{
                background: "#111820",
                border: "1px solid rgba(255,255,255,0.07)",
                borderRadius: 16,
                padding: "28px 24px",
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", color: "#8b949e", marginBottom: 20 }}>
                System Architecture
              </div>
              {/* Layer 1 */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#1e90ff", letterSpacing: "1px", textTransform: "uppercase", marginBottom: 8 }}>Knowledge Sources</div>
                <div style={{ display: "flex", gap: 8 }}>
                  {["Work Instructions\nFolder", "LOD Guide\nDoc", "Knowledge Guide\nDoc"].map((s, i) => (
                    <div key={i} style={{ flex: 1, background: "rgba(30,144,255,0.08)", border: "1px solid rgba(30,144,255,0.18)", borderRadius: 8, padding: "8px 10px", fontSize: 10, color: "#c9d1d9", textAlign: "center", lineHeight: 1.4 }}>
                      {s.split("\n").map((l, j) => <div key={j}>{l}</div>)}
                    </div>
                  ))}
                </div>
              </div>
              {/* Arrow */}
              <div style={{ textAlign: "center", color: "#4a5568", fontSize: 18, marginBottom: 12 }}>↓</div>
              {/* Layer 2 */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#9c5fff", letterSpacing: "1px", textTransform: "uppercase", marginBottom: 8 }}>Backend — Google Apps Script</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 6 }}>
                  {["Category Manager", "Fuzzy Search", "Llama AI Engine", "Feedback System", "Export to Docs", "Cache (5-min TTL)"].map((s) => (
                    <div key={s} style={{ background: "rgba(156,95,255,0.08)", border: "1px solid rgba(156,95,255,0.15)", borderRadius: 7, padding: "6px 8px", fontSize: 10, color: "#c9d1d9", textAlign: "center" }}>
                      {s}
                    </div>
                  ))}
                </div>
              </div>
              {/* Arrow */}
              <div style={{ textAlign: "center", color: "#4a5568", fontSize: 18, marginBottom: 12 }}>↓</div>
              {/* Layer 3 */}
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#2ed573", letterSpacing: "1px", textTransform: "uppercase", marginBottom: 8 }}>Frontend — Single HTML File</div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {["Category Tabs", "Ask AI Mode", "Documents Mode", "Search Mode", "Voice Input", "Chat History", "Dark/Light Theme"].map((s) => (
                    <div key={s} style={{ background: "rgba(46,213,115,0.08)", border: "1px solid rgba(46,213,115,0.15)", borderRadius: 6, padding: "4px 8px", fontSize: 10, color: "#c9d1d9" }}>
                      {s}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
          {/* Config block */}
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            custom={1}
          >
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>Fully configurable in one CONFIG block</div>
              <p style={{ fontSize: 13, color: "#8b949e", lineHeight: 1.7 }}>
                Every knowledge source, AI parameter, and feature toggle lives in a single CONFIG object at the top of Code.gs. No code changes needed beyond this block.
              </p>
            </div>
            <div
              style={{
                background: "#0d1117",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: 12,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  background: "#161b22",
                  borderBottom: "1px solid rgba(255,255,255,0.06)",
                  padding: "10px 16px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: 11, fontFamily: "'Space Mono',monospace", color: "#8b949e" }}>Code.gs → CONFIG</span>
                <span style={{ fontSize: 9, fontWeight: 700, color: "#ffa502", background: "rgba(255,165,2,0.1)", borderRadius: 5, padding: "2px 7px" }}>JavaScript</span>
              </div>
              <div style={{ padding: "16px 18px", fontFamily: "'Space Mono',monospace", fontSize: 11, lineHeight: 1.9 }}>
                <div><span style={{ color: "#9c5fff" }}>const</span> <span style={{ color: "#e6edf3" }}>CONFIG</span> <span style={{ color: "#8b949e" }}>= {"{"}</span></div>
                <div>&nbsp;&nbsp;<span style={{ color: "#4a5568" }}>// ── Knowledge Sources ─────────</span></div>
                <div>&nbsp;&nbsp;<span style={{ color: "#9c5fff" }}>CATEGORIES</span><span style={{ color: "#8b949e" }}>: {"{"}</span></div>
                <div>&nbsp;&nbsp;&nbsp;&nbsp;<span style={{ color: "#1e90ff" }}>'wi'</span><span style={{ color: "#8b949e" }}>: {"{"} </span><span style={{ color: "#9c5fff" }}>folderId</span><span style={{ color: "#8b949e" }}>:</span> <span style={{ color: "#ffa502" }}>'YOUR_FOLDER_ID'</span> <span style={{ color: "#8b949e" }}>{"}"}</span></div>
                <div>&nbsp;&nbsp;&nbsp;&nbsp;<span style={{ color: "#1e90ff" }}>'lod'</span><span style={{ color: "#8b949e" }}>: {"{"} </span><span style={{ color: "#9c5fff" }}>docId</span><span style={{ color: "#8b949e" }}>:</span> <span style={{ color: "#ffa502" }}>'YOUR_LOD_DOC_ID'</span> <span style={{ color: "#8b949e" }}>{"}"}</span></div>
                <div>&nbsp;&nbsp;&nbsp;&nbsp;<span style={{ color: "#1e90ff" }}>'guide'</span><span style={{ color: "#8b949e" }}>: {"{"} </span><span style={{ color: "#9c5fff" }}>docId</span><span style={{ color: "#8b949e" }}>:</span> <span style={{ color: "#ffa502" }}>'YOUR_GUIDE_DOC_ID'</span> <span style={{ color: "#8b949e" }}>{"}"}</span></div>
                <div>&nbsp;&nbsp;<span style={{ color: "#8b949e" }}>{"}"}</span></div>
                <div>&nbsp;&nbsp;<span style={{ color: "#4a5568" }}>// ── AI Settings ───────────────</span></div>
                <div>&nbsp;&nbsp;<span style={{ color: "#9c5fff" }}>LLAMA_API_KEY</span><span style={{ color: "#8b949e" }}>:</span> <span style={{ color: "#ffa502" }}>'YOUR_LLAMA_API_KEY'</span><span style={{ color: "#8b949e" }}>,</span></div>
                <div>&nbsp;&nbsp;<span style={{ color: "#9c5fff" }}>MAX_CONTEXT_LENGTH</span><span style={{ color: "#8b949e" }}>:</span> <span style={{ color: "#2ed573" }}>20000</span><span style={{ color: "#8b949e" }}>,</span></div>
                <div>&nbsp;&nbsp;<span style={{ color: "#9c5fff" }}>CACHE_DURATION</span><span style={{ color: "#8b949e" }}>:</span> <span style={{ color: "#2ed573" }}>300</span><span style={{ color: "#8b949e" }}>,</span></div>
                <div>&nbsp;&nbsp;<span style={{ color: "#4a5568" }}>// ── Feedback ──────────────────</span></div>
                <div>&nbsp;&nbsp;<span style={{ color: "#9c5fff" }}>FEEDBACK_SHEET_ID</span><span style={{ color: "#8b949e" }}>:</span> <span style={{ color: "#ffa502" }}>'YOUR_SHEET_ID'</span></div>
                <div><span style={{ color: "#8b949e" }}>{"}"}</span></div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Deploy ── */}
      <section
        id="deploy"
        style={{
          background: "rgba(255,255,255,0.015)",
          borderTop: "1px solid rgba(255,255,255,0.05)",
        }}
      >
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "80px 32px" }}>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            custom={0}
            style={{ textAlign: "center", marginBottom: 48 }}
          >
            <div
              style={{
                display: "inline-block",
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "2.5px",
                textTransform: "uppercase",
                color: "#ffa502",
                marginBottom: 12,
              }}
            >
              Deployment Guide
            </div>
            <h2 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 14 }}>
              Live in{" "}
              <span
                style={{
                  background: "linear-gradient(90deg,#ffa502,#ff4757)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                15 minutes
              </span>
            </h2>
            <p style={{ fontSize: 15, color: "#8b949e", maxWidth: 520, margin: "0 auto" }}>
              Two files. One CONFIG block. Any team can deploy a fully functional AI knowledge assistant
              against their own Google Drive documentation in under 15 minutes.
            </p>
          </motion.div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 14 }}>
            {STEPS.map((s, i) => (
              <motion.div
                key={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                custom={i * 0.4}
                style={{
                  background: "#111820",
                  border: "1px solid rgba(255,255,255,0.05)",
                  borderRadius: 12,
                  padding: "20px 18px",
                  display: "flex",
                  gap: 14,
                  alignItems: "flex-start",
                }}
              >
                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 900,
                    fontFamily: "'Space Mono',monospace",
                    color: s.color,
                    lineHeight: 1,
                    flexShrink: 0,
                    minWidth: 28,
                  }}
                >
                  {s.n}
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 6 }}>{s.title}</div>
                  <div style={{ fontSize: 12, color: "#8b949e", lineHeight: 1.6 }}>{s.desc}</div>
                </div>
              </motion.div>
            ))}
          </div>
          {/* Zero cost bar */}
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            custom={0}
            style={{
              marginTop: 28,
              display: "grid",
              gridTemplateColumns: "repeat(4,1fr)",
              background: "rgba(255,255,255,0.02)",
              border: "1px solid rgba(255,255,255,0.07)",
              borderRadius: 12,
              overflow: "hidden",
            }}
          >
            {[
              { val: "2", label: "Source Files" },
              { val: "15 min", label: "To Deploy" },
              { val: "$0", label: "Monthly Cost" },
              { val: "∞", label: "Documents Supported" },
            ].map((s, i) => (
              <div
                key={i}
                style={{
                  padding: "16px",
                  textAlign: "center",
                  borderRight: i < 3 ? "1px solid rgba(255,255,255,0.07)" : "none",
                }}
              >
                <div
                  style={{
                    fontSize: 26,
                    fontWeight: 900,
                    fontFamily: "'Space Mono',monospace",
                    background: "linear-gradient(135deg,#1e90ff,#9c5fff)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                  }}
                >
                  {s.val}
                </div>
                <div style={{ fontSize: 11, color: "#8b949e", marginTop: 4 }}>{s.label}</div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section style={{ maxWidth: 1200, margin: "0 auto", padding: "80px 32px", textAlign: "center" }}>
        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} custom={0}>
          <h2 style={{ fontSize: 48, fontWeight: 900, letterSpacing: "-0.03em", marginBottom: 16 }}>
            Give your team{" "}
            <span
              style={{
                background: "linear-gradient(90deg,#1e90ff,#9c5fff,#00d4ff)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              instant answers
            </span>
          </h2>
          <p style={{ fontSize: 16, color: "#8b949e", maxWidth: 560, margin: "0 auto 36px" }}>
            Stop searching through folders. Connect your Google Drive documentation and let AI answer
            your team's questions in seconds — securely, within Google Workspace, at zero cost.
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: 14 }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                background: "linear-gradient(135deg,#1e90ff,#9c5fff)",
                borderRadius: 10,
                padding: "14px 32px",
                fontSize: 14,
                fontWeight: 800,
                color: "#fff",
                cursor: "pointer",
              }}
            >
              <Database size={16} />
              Deploy Your Assistant
            </div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: 10,
                padding: "14px 28px",
                fontSize: 14,
                fontWeight: 700,
                color: "#c9d1d9",
                cursor: "pointer",
              }}
            >
              <FileText size={16} />
              Read the Setup Guide
            </div>
          </div>
        </motion.div>
      </section>

      {/* ── Footer ── */}
      <footer
        style={{
          borderTop: "1px solid rgba(255,255,255,0.05)",
          padding: "28px 32px",
          textAlign: "center",
          fontSize: 12,
          color: "#4a5568",
        }}
      >
        Team Knowledge Assistant · Built with Google Apps Script + Llama AI · Data stays within Google Workspace
      </footer>
    </div>
  );
}
