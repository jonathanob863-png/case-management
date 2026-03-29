// Hub.tsx — Main Portal Hub
// Design: Elevated Corporate Midnight — deep navy, indigo/violet accents, bento tile grid
// Each tile navigates to /tool/:id for the step-by-step detail view

import { motion } from "framer-motion";
import { useLocation } from "wouter";

const TOOLS = [
  {
    id: "team-portal",
    step: "01",
    emoji: "🏠",
    title: "Team Operations Portal",
    subtitle: "Central hub for team tools, apps & links",
    description:
      "A fully configurable Google Apps Script web app that gives any team a branded home base — app launcher, favourites, recent items, dark/light mode, and an AI assistant.",
    tags: ["App Launcher", "AI Assistant", "Favourites", "Dark Mode"],
    accent: "#1e90ff",
    accentBg: "rgba(30,144,255,0.1)",
    accentBorder: "rgba(30,144,255,0.2)",
  },
  {
    id: "case-management",
    step: "02",
    emoji: "📁",
    title: "Case Management System",
    subtitle: "Work item tracking & team scheduling",
    description:
      "Full case lifecycle management — create, assign, track, and close work items. Includes dashboards, passdown notes, archive search, analytics, and an admin panel.",
    tags: ["Case Tracking", "Dashboards", "Analytics", "Admin Panel"],
    accent: "#9c5fff",
    accentBg: "rgba(156,95,255,0.1)",
    accentBorder: "rgba(156,95,255,0.2)",
  },
  {
    id: "global-monitor",
    step: "03",
    emoji: "🌍",
    title: "Global Monitor",
    subtitle: "Real-time intelligence dashboard",
    description:
      "Interactive world map with live news channels, RSS feed aggregation across 22 sources, Maven AI threat analysis, and configurable alert categories for any team.",
    tags: ["World Map", "Live News", "AI Analysis", "RSS Feeds"],
    accent: "#00d4ff",
    accentBg: "rgba(0,212,255,0.1)",
    accentBorder: "rgba(0,212,255,0.2)",
  },
  {
    id: "report-builder",
    step: "04",
    emoji: "📝",
    title: "Report Builder",
    subtitle: "Structured report generation with AI",
    description:
      "Configurable multi-step report builder with AI prompt assistance, draft management, Google Docs export, and email notifications — adaptable to any report type.",
    tags: ["AI Prompts", "Google Docs Export", "Drafts", "Email Alerts"],
    accent: "#2ed573",
    accentBg: "rgba(46,213,115,0.1)",
    accentBorder: "rgba(46,213,115,0.2)",
  },
  {
    id: "investigation-report",
    step: "05",
    emoji: "🔍",
    title: "Investigation Report Builder",
    subtitle: "OSINT-ready structured investigation reports",
    description:
      "7-section investigation report form with timeline builder, image annotation editor, PII encryption, workflow stages, and one-click Google Docs export.",
    tags: ["Timeline Builder", "Image Annotation", "PII Encryption", "Docs Export"],
    accent: "#ffa502",
    accentBg: "rgba(255,165,2,0.1)",
    accentBorder: "rgba(255,165,2,0.2)",
  },
  {
    id: "online-risk-profile",
    step: "06",
    emoji: "🛡️",
    title: "Online Risk Profile",
    subtitle: "OSINT intelligence tool with 25+ sources",
    description:
      "Full OSINT investigation tool with 7 structured report sections, 25+ auto-search launchers, PII encryption, workflow stages, and Google Docs export.",
    tags: ["OSINT Sources", "Auto-Search", "PII Encryption", "Risk Scoring"],
    accent: "#ff4757",
    accentBg: "rgba(255,71,87,0.1)",
    accentBorder: "rgba(255,71,87,0.2)",
  },
  {
    id: "onboarding-portal",
    step: "07",
    emoji: "🎓",
    title: "New Hire Onboarding Portal",
    subtitle: "13-week structured training tracker",
    description:
      "Complete onboarding system with 13-week curriculum, quiz engine, competency matrix, readiness scoring, spaced-repetition review, EOD email generator, and gamification badges.",
    tags: ["13-Week Curriculum", "Quiz Engine", "Competency Matrix", "Badges"],
    accent: "#ff6b9d",
    accentBg: "rgba(255,107,157,0.1)",
    accentBorder: "rgba(255,107,157,0.2)",
  },
  {
    id: "knowledge-assistant",
    step: "08",
    emoji: "🤖",
    title: "AI Knowledge Assistant",
    subtitle: "AI-powered SOP & Work Instructions Q&A",
    description:
      "Llama-4 powered natural language search across SOPs, Work Instructions, and Procedures — with voice input, conversation history, fuzzy search, and Google Docs export.",
    tags: ["Llama-4 AI", "Voice Input", "Fuzzy Search", "SOP Q&A"],
    accent: "#a8ff78",
    accentBg: "rgba(168,255,120,0.1)",
    accentBorder: "rgba(168,255,120,0.2)",
  },
  {
    id: "td-dashboard",
    step: "09",
    emoji: "📊",
    title: "T&D Task Dashboard",
    subtitle: "Training & Development ops hub",
    description:
      "9-tab T&D operations dashboard — task tracking, workload balancing, QC status, PTO calendar, hours logging, AI weekly recap generator, and Google Slides export.",
    tags: ["Task Tracking", "QC Status", "PTO Calendar", "AI Recap"],
    accent: "#1e90ff",
    accentBg: "rgba(30,144,255,0.1)",
    accentBorder: "rgba(30,144,255,0.2)",
  },
];

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.07 } },
};

const tileVariants = {
  hidden: { opacity: 0, y: 32 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" as any } },
};

export default function Hub() {
  const [, navigate] = useLocation();

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0a0e14",
        fontFamily: "'Sora', 'Inter', sans-serif",
        color: "#e6edf3",
        position: "relative",
        overflowX: "hidden",
      }}
    >
      {/* Grid background */}
      <div
        style={{
          position: "fixed",
          inset: 0,
          backgroundImage:
            "linear-gradient(rgba(30,144,255,0.04) 1px,transparent 1px),linear-gradient(90deg,rgba(30,144,255,0.04) 1px,transparent 1px)",
          backgroundSize: "60px 60px",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />
      {/* Glow orbs */}
      <div
        style={{
          position: "fixed",
          width: 700,
          height: 700,
          borderRadius: "50%",
          background: "#1e90ff",
          filter: "blur(160px)",
          top: -200,
          left: -200,
          opacity: 0.07,
          pointerEvents: "none",
          zIndex: 0,
        }}
      />
      <div
        style={{
          position: "fixed",
          width: 600,
          height: 600,
          borderRadius: "50%",
          background: "#9c5fff",
          filter: "blur(160px)",
          bottom: -200,
          right: -200,
          opacity: 0.07,
          pointerEvents: "none",
          zIndex: 0,
        }}
      />

      {/* Header */}
      <div style={{ position: "relative", zIndex: 1, padding: "56px 80px 0" }}>
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              background: "rgba(30,144,255,0.1)",
              border: "1px solid rgba(30,144,255,0.25)",
              borderRadius: 20,
              padding: "5px 18px",
              marginBottom: 20,
            }}
          >
            <div
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: "#1e90ff",
              }}
            />
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: 2,
                textTransform: "uppercase" as const,
                color: "#1e90ff",
              }}
            >
              Team Tools Suite · 9 Portals
            </span>
          </div>
          <h1
            style={{
              fontSize: 54,
              fontWeight: 900,
              letterSpacing: "-0.03em",
              lineHeight: 1.05,
              marginBottom: 14,
            }}
          >
            Your Team's{" "}
            <span
              style={{
                background: "linear-gradient(90deg,#1e90ff,#9c5fff,#00d4ff)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              Operations Hub
            </span>
          </h1>
          <p
            style={{
              fontSize: 16,
              color: "#8b949e",
              lineHeight: 1.7,
              maxWidth: 620,
              marginBottom: 8,
            }}
          >
            9 production-ready Google Apps Script portals — each deployable in 15 minutes, $0/month, 
            built on infrastructure your team already has. Click any tile to explore step by step.
          </p>
          {/* Stats bar */}
          <div
            style={{
              display: "flex",
              gap: 32,
              marginTop: 28,
              marginBottom: 48,
            }}
          >
            {[
              { val: "9", label: "Portals" },
              { val: "15 min", label: "Deploy Time" },
              { val: "$0", label: "Monthly Cost" },
              { val: "∞", label: "Teams" },
            ].map((s) => (
              <div key={s.label}>
                <div
                  style={{
                    fontSize: 26,
                    fontWeight: 900,
                    fontFamily: "'Space Mono', monospace",
                    background: "linear-gradient(135deg,#1e90ff,#9c5fff)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                  }}
                >
                  {s.val}
                </div>
                <div style={{ fontSize: 12, color: "#8b949e", marginTop: 2 }}>
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Tile Grid */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        style={{
          position: "relative",
          zIndex: 1,
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 20,
          padding: "0 80px 80px",
        }}
      >
        {TOOLS.map((tool) => (
          <motion.div
            key={tool.id}
            variants={tileVariants}
            onClick={() => navigate(`/tool/${tool.id}`)}
            style={{
              background: "#111820",
              border: `1px solid ${tool.accentBorder}`,
              borderRadius: 16,
              padding: "28px 28px 24px",
              cursor: "pointer",
              position: "relative",
              overflow: "hidden",
              transition: "transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease",
            }}
            whileHover={{
              scale: 1.025,
              boxShadow: `0 8px 40px ${tool.accentBg}`,
              borderColor: tool.accent,
            }}
          >
            {/* Step number watermark */}
            <div
              style={{
                position: "absolute",
                top: 16,
                right: 20,
                fontSize: 11,
                fontWeight: 700,
                fontFamily: "'Space Mono', monospace",
                color: tool.accent,
                opacity: 0.7,
                letterSpacing: 1,
              }}
            >
              STEP {tool.step}
            </div>

            {/* Accent glow */}
            <div
              style={{
                position: "absolute",
                width: 200,
                height: 200,
                borderRadius: "50%",
                background: tool.accent,
                filter: "blur(80px)",
                top: -80,
                right: -60,
                opacity: 0.08,
                pointerEvents: "none",
              }}
            />

            {/* Icon */}
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 12,
                background: tool.accentBg,
                border: `1px solid ${tool.accentBorder}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 26,
                marginBottom: 16,
              }}
            >
              {tool.emoji}
            </div>

            {/* Title */}
            <div
              style={{
                fontSize: 17,
                fontWeight: 800,
                marginBottom: 4,
                color: "#e6edf3",
              }}
            >
              {tool.title}
            </div>
            <div
              style={{
                fontSize: 12,
                color: tool.accent,
                fontWeight: 600,
                marginBottom: 12,
              }}
            >
              {tool.subtitle}
            </div>

            {/* Description */}
            <p
              style={{
                fontSize: 12,
                color: "#8b949e",
                lineHeight: 1.65,
                marginBottom: 18,
              }}
            >
              {tool.description}
            </p>

            {/* Tags */}
            <div style={{ display: "flex", flexWrap: "wrap" as const, gap: 6 }}>
              {tool.tags.map((tag) => (
                <span
                  key={tag}
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    padding: "3px 10px",
                    borderRadius: 4,
                    background: tool.accentBg,
                    color: tool.accent,
                    border: `1px solid ${tool.accentBorder}`,
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>

            {/* Explore CTA */}
            <div
              style={{
                marginTop: 20,
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12,
                fontWeight: 700,
                color: tool.accent,
              }}
            >
              Explore step by step
              <span style={{ fontSize: 14 }}>→</span>
            </div>
          </motion.div>
        ))}
      </motion.div>
    </div>
  );
}
