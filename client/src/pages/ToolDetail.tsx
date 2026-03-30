// ToolDetail.tsx — Step-by-step detail view for each tool
// Design: Elevated Corporate Midnight — dark navy, per-tool accent colour, step-by-step sections

import { motion } from "framer-motion";
import { useLocation, useParams } from "wouter";

interface Step {
  num: string;
  icon: string;
  title: string;
  description: string;
}

interface Tool {
  id: string;
  emoji: string;
  title: string;
  subtitle: string;
  tagline: string;
  accent: string;
  accentBg: string;
  accentBorder: string;
  stats: { val: string; label: string }[];
  steps: Step[];
  configKeys: { key: string; desc: string }[];
}

const TOOLS: Record<string, Tool> = {
  "team-portal": {
    id: "team-portal",
    emoji: "🏠",
    title: "Team Operations Portal",
    subtitle: "Central hub for team tools, apps & links",
    tagline: "Give any team a branded home base — deployed in 15 minutes.",
    accent: "#1e90ff",
    accentBg: "rgba(30,144,255,0.1)",
    accentBorder: "rgba(30,144,255,0.2)",
    stats: [
      { val: "2", label: "Files" },
      { val: "15 min", label: "Deploy" },
      { val: "$0", label: "Cost" },
      { val: "∞", label: "Users" },
    ],
    steps: [
      { num: "01", icon: "📂", title: "Create Apps Script Project", description: "Open script.google.com and create a new project. Paste Code.gs and Index.html — that's the entire application." },
      { num: "02", icon: "⚙️", title: "Edit the APP_CONFIG Block", description: "Define your team's apps, categories, icons, and URLs in the APP_CONFIG array at the top of Code.gs. No other code changes needed." },
      { num: "03", icon: "👤", title: "Set Admin Emails", description: "Add admin email addresses to the ADMINS array. Admins get access to the settings panel and can manage apps for the team." },
      { num: "04", icon: "🎨", title: "Customise Branding", description: "Set your TEAM_NAME, TEAM_SUB (subtitle), and THEME_COLOR in the CONFIG block. The portal header and favicon update automatically." },
      { num: "05", icon: "🤖", title: "Configure AI Assistant", description: "Add your Llama API key to Script Properties. The AI assistant will answer team questions using your app catalogue as context." },
      { num: "06", icon: "🚀", title: "Deploy as Web App", description: "Click Deploy → New Deployment → Web App. Set access to 'Anyone in your organisation' and share the URL with your team." },
    ],
    configKeys: [
      { key: "TEAM_NAME", desc: "Team display name shown in the header" },
      { key: "TEAM_SUB", desc: "Subtitle shown below the team name" },
      { key: "ADMINS", desc: "Array of admin email addresses" },
      { key: "APP_CONFIG", desc: "Array of app objects with name, icon, url, category" },
      { key: "THEME_COLOR", desc: "Primary accent colour (hex)" },
      { key: "AI_API_KEY", desc: "Llama API key for the AI assistant" },
    ],
  },
  "case-management": {
    id: "case-management",
    emoji: "📁",
    title: "Case Management System",
    subtitle: "Work item tracking & team scheduling",
    tagline: "Full case lifecycle management backed by Google Sheets.",
    accent: "#9c5fff",
    accentBg: "rgba(156,95,255,0.1)",
    accentBorder: "rgba(156,95,255,0.2)",
    stats: [
      { val: "8", label: "Modules" },
      { val: "15 min", label: "Deploy" },
      { val: "$0", label: "Cost" },
      { val: "∞", label: "Cases" },
    ],
    steps: [
      { num: "01", icon: "📊", title: "Set Up Your Tracker Sheet", description: "Create a Google Sheet with the required tabs: Cases, Schedule, Passdown, Archive. Column headers are listed in the README." },
      { num: "02", icon: "📋", title: "Paste the Source Files", description: "Copy Code.gs, Index.html, and Styles.html into a new Apps Script project. Three files — the complete application." },
      { num: "03", icon: "⚙️", title: "Edit the CONFIG Block", description: "Set TRACKER_SHEET_ID, CASE_SHEET_ID, SCHEDULE_SHEET_ID, and ADMIN_EMAILS in the CONFIG block at the top of Code.gs." },
      { num: "04", icon: "🏷️", title: "Define Case Categories", description: "Customise CASE_TYPES, PRIORITY_LEVELS, and STATUS_OPTIONS arrays to match your team's workflow and terminology." },
      { num: "05", icon: "📅", title: "Configure the Schedule Module", description: "Set SHIFT_TYPES and TEAM_MEMBERS arrays. The schedule module auto-populates from your Schedule sheet tab." },
      { num: "06", icon: "🚀", title: "Deploy and Share", description: "Deploy as a Web App with organisation-wide access. The KPI dashboard auto-calculates from live case data on every load." },
    ],
    configKeys: [
      { key: "TRACKER_SHEET_ID", desc: "Google Sheet ID for case data" },
      { key: "CASE_SHEET_ID", desc: "Sheet ID for case archive" },
      { key: "SCHEDULE_SHEET_ID", desc: "Sheet ID for team schedule" },
      { key: "ADMIN_EMAILS", desc: "Array of admin email addresses" },
      { key: "CASE_TYPES", desc: "Array of case type labels" },
      { key: "TEAM_MEMBERS", desc: "Array of team member names" },
    ],
  },
  "global-monitor": {
    id: "global-monitor",
    emoji: "🌍",
    title: "Global Monitor",
    subtitle: "Real-time intelligence dashboard",
    tagline: "Interactive world map + 22 live news channels in one tab.",
    accent: "#00d4ff",
    accentBg: "rgba(0,212,255,0.1)",
    accentBorder: "rgba(0,212,255,0.2)",
    stats: [
      { val: "22", label: "News Channels" },
      { val: "6", label: "Regions" },
      { val: "$0", label: "Cost" },
      { val: "Live", label: "Updates" },
    ],
    steps: [
      { num: "01", icon: "📂", title: "Copy GlobalMonitor.html", description: "This is a single-file application. Copy GlobalMonitor.html into a new Apps Script project and create a matching Code.gs to serve it." },
      { num: "02", icon: "🗺️", title: "Configure ORG_LOCATIONS", description: "Edit the ORG_LOCATIONS array with your organisation's office coordinates. These appear as markers on the interactive world map." },
      { num: "03", icon: "📡", title: "Customise RSS Feed Sources", description: "Edit the FEED_SOURCES array to add, remove, or replace news channels. Each source has a name, URL, region, and category." },
      { num: "04", icon: "🧠", title: "Set Maven AI Categories", description: "Edit CATEGORY_KEYWORDS to define the threat categories Maven Intelligence Analysis will detect and score in feed items." },
      { num: "05", icon: "🔔", title: "Configure Alert Thresholds", description: "Set ALERT_KEYWORDS and ALERT_REGIONS to control which feed items trigger the highlighted alert panel on the dashboard." },
      { num: "06", icon: "🚀", title: "Deploy as Web App", description: "Deploy as a Web App. The map, feeds, and Maven analysis all run client-side — no backend or API keys required." },
    ],
    configKeys: [
      { key: "ORG_LOCATIONS", desc: "Array of office/site coordinates for the map" },
      { key: "FEED_SOURCES", desc: "Array of RSS feed objects with name, url, region" },
      { key: "CATEGORY_KEYWORDS", desc: "Keyword map for Maven threat categorisation" },
      { key: "ALERT_KEYWORDS", desc: "Keywords that trigger the alert panel" },
      { key: "ALERT_REGIONS", desc: "Regions to monitor for alerts" },
      { key: "REFRESH_INTERVAL", desc: "Feed refresh interval in minutes" },
    ],
  },
  "report-builder": {
    id: "report-builder",
    emoji: "📝",
    title: "Report Builder",
    subtitle: "Structured report generation with AI",
    tagline: "Configurable multi-step reports with AI prompts and Google Docs export.",
    accent: "#2ed573",
    accentBg: "rgba(46,213,115,0.1)",
    accentBorder: "rgba(46,213,115,0.2)",
    stats: [
      { val: "4", label: "Report Types" },
      { val: "15 min", label: "Deploy" },
      { val: "$0", label: "Cost" },
      { val: "AI", label: "Assisted" },
    ],
    steps: [
      { num: "01", icon: "📂", title: "Create Apps Script Project", description: "Paste Code.gs and Index.html into a new Apps Script project. The report builder is a two-file application." },
      { num: "02", icon: "📋", title: "Define Report Types", description: "Edit the REPORT_TYPES array in Code.gs. Each report type has a name, description, and an array of section definitions." },
      { num: "03", icon: "🤖", title: "Configure AI Prompts", description: "Edit the AI_PROMPTS object to define the AI assistance chips shown in each section. Prompts are specific to each report type." },
      { num: "04", icon: "📄", title: "Set Up Google Docs Template", description: "Create a Google Docs template and add its ID to TEMPLATE_DOC_ID. The export function fills the template with report data." },
      { num: "05", icon: "📧", title: "Configure Email Notifications", description: "Set NOTIFY_EMAILS and NOTIFY_ON_SUBMIT to control who receives email notifications when reports are submitted." },
      { num: "06", icon: "🚀", title: "Deploy and Share", description: "Deploy as a Web App. Users select a report type, complete each section with AI assistance, and export to Google Docs in one click." },
    ],
    configKeys: [
      { key: "REPORT_TYPES", desc: "Array of report type definitions with sections" },
      { key: "AI_PROMPTS", desc: "AI assistance prompts per report section" },
      { key: "TEMPLATE_DOC_ID", desc: "Google Docs template ID for export" },
      { key: "NOTIFY_EMAILS", desc: "Email addresses for submission notifications" },
      { key: "TEAM_NAME", desc: "Team name shown in the report header" },
      { key: "ARCHIVE_SHEET_ID", desc: "Sheet ID for storing submitted reports" },
    ],
  },
  "investigation-report": {
    id: "investigation-report",
    emoji: "🔍",
    title: "Investigation Report Builder",
    subtitle: "OSINT-ready structured investigation reports",
    tagline: "7-section investigation reports with image annotation and PII encryption.",
    accent: "#ffa502",
    accentBg: "rgba(255,165,2,0.1)",
    accentBorder: "rgba(255,165,2,0.2)",
    stats: [
      { val: "7", label: "Report Sections" },
      { val: "15 min", label: "Deploy" },
      { val: "$0", label: "Cost" },
      { val: "PII", label: "Encrypted" },
    ],
    steps: [
      { num: "01", icon: "📂", title: "Create Apps Script Project", description: "Paste Code.gs and Index.html into a new Apps Script project. The investigation report builder is a two-file application." },
      { num: "02", icon: "🏷️", title: "Define Report Sections", description: "Edit REPORT_SECTIONS in Code.gs to customise the 7 sections — Subject Info, Background, Timeline, Evidence, Analysis, Findings, Recommendations." },
      { num: "03", icon: "🔒", title: "Configure PII Encryption", description: "Set PII_FIELDS to define which fields are encrypted at rest. Set ENCRYPTION_KEY in Script Properties for AES encryption." },
      { num: "04", icon: "🖼️", title: "Set Up Image Annotation", description: "The annotation editor is built-in. Configure MAX_ANNOTATIONS and ANNOTATION_TYPES to match your evidence documentation standards." },
      { num: "05", icon: "📄", title: "Set Up Google Docs Export", description: "Create a Google Docs template with placeholder tags and add its ID to TEMPLATE_DOC_ID. The export fills all sections automatically." },
      { num: "06", icon: "🚀", title: "Deploy and Share", description: "Deploy as a Web App with restricted access. Investigators complete each section, annotate evidence images, and export to Google Docs." },
    ],
    configKeys: [
      { key: "REPORT_SECTIONS", desc: "Array of section definitions for the report form" },
      { key: "PII_FIELDS", desc: "Fields to encrypt at rest (array of field names)" },
      { key: "ENCRYPTION_KEY", desc: "AES encryption key (set in Script Properties)" },
      { key: "TEMPLATE_DOC_ID", desc: "Google Docs template ID for export" },
      { key: "ANNOTATION_TYPES", desc: "Types of annotations available in the editor" },
      { key: "WORKFLOW_STAGES", desc: "Array of workflow stage labels" },
    ],
  },
  "online-risk-profile": {
    id: "online-risk-profile",
    emoji: "🛡️",
    title: "Online Risk Profile",
    subtitle: "OSINT intelligence tool with 25+ sources",
    tagline: "Full OSINT investigation with 25+ auto-search launchers and risk scoring.",
    accent: "#ff4757",
    accentBg: "rgba(255,71,87,0.1)",
    accentBorder: "rgba(255,71,87,0.2)",
    stats: [
      { val: "25+", label: "OSINT Sources" },
      { val: "7", label: "Report Sections" },
      { val: "$0", label: "Cost" },
      { val: "PII", label: "Encrypted" },
    ],
    steps: [
      { num: "01", icon: "📂", title: "Create Apps Script Project", description: "Paste Code.gs and Index.html into a new Apps Script project. Set TEAM_NAME and TEAM_SUB in the CONFIG block at the top of Code.gs." },
      { num: "02", icon: "🔍", title: "Customise OSINT Sources", description: "Edit the OSINT_SOURCES array to add or remove search launchers. Each source has a name, URL template, category, and icon." },
      { num: "03", icon: "📋", title: "Define Report Sections", description: "Edit REPORT_SECTIONS to customise the 7 investigation sections — Subject, Background, Social Media, Associations, Risk Indicators, Analysis, Conclusion." },
      { num: "04", icon: "🔒", title: "Configure PII Encryption", description: "Set PII_FIELDS and add your ENCRYPTION_KEY to Script Properties. Subject names and identifiers are encrypted at rest." },
      { num: "05", icon: "📊", title: "Set Risk Scoring Weights", description: "Edit RISK_WEIGHTS to define how each risk indicator category contributes to the overall risk score (Low / Medium / High / Critical)." },
      { num: "06", icon: "🚀", title: "Deploy with Restricted Access", description: "Deploy as a Web App with access limited to your organisation. The auto-search launchers open in new tabs — no data leaves the portal." },
    ],
    configKeys: [
      { key: "TEAM_NAME", desc: "Team name shown in the report header" },
      { key: "OSINT_SOURCES", desc: "Array of OSINT source objects with URL templates" },
      { key: "REPORT_SECTIONS", desc: "Array of investigation section definitions" },
      { key: "PII_FIELDS", desc: "Fields to encrypt at rest" },
      { key: "RISK_WEIGHTS", desc: "Scoring weights per risk indicator category" },
      { key: "ARCHIVE_SHEET_ID", desc: "Sheet ID for storing completed profiles" },
    ],
  },
  "onboarding-portal": {
    id: "onboarding-portal",
    emoji: "🎓",
    title: "New Hire Onboarding Portal",
    subtitle: "13-week structured training tracker",
    tagline: "Onboard any new hire with 13 weeks of training, deployed in 15 mins.",
    accent: "#ff6b9d",
    accentBg: "rgba(255,107,157,0.1)",
    accentBorder: "rgba(255,107,157,0.2)",
    stats: [
      { val: "13", label: "Week Curriculum" },
      { val: "15 min", label: "Deploy" },
      { val: "$0", label: "Cost" },
      { val: "AI", label: "Assisted" },
    ],
    steps: [
      { num: "01", icon: "📂", title: "Copy the Source Files", description: "Copy all 9 files into a new Apps Script project: app-core.js, app-features.js, data.js, quizdata.js, dss-compliance.js, styles.css, index.html, combine.py, fix_encoding.py." },
      { num: "02", icon: "📅", title: "Edit the 13-Week Curriculum", description: "Open data.js and edit the CURRICULUM array. Each week has a title, objectives, activities, and resources. Replace the sample content with your team's training plan." },
      { num: "03", icon: "❓", title: "Add Your Quiz Questions", description: "Open quizdata.js and edit the QUIZ_BANK array. Each question has text, options, correct answer, explanation, and a week/topic tag." },
      { num: "04", icon: "⚙️", title: "Edit the CONFIG Block", description: "Set TEAM_NAME, MANAGER_EMAIL, ONBOARDING_DURATION_WEEKS, and READINESS_THRESHOLD in the CONFIG block in app-core.js." },
      { num: "05", icon: "🔧", title: "Run combine.py to Bundle", description: "Run python3 combine.py to bundle all files into a single deployable index.html. Run fix_encoding.py first if you have Unicode characters." },
      { num: "06", icon: "🚀", title: "Deploy and Assign to New Hires", description: "Deploy as a Web App. Share the URL with each new hire. Progress, quiz scores, and competency assessments are saved per-user automatically." },
    ],
    configKeys: [
      { key: "TEAM_NAME", desc: "Team name shown in the portal header" },
      { key: "MANAGER_EMAIL", desc: "Manager email for EOD report delivery" },
      { key: "ONBOARDING_DURATION_WEEKS", desc: "Total number of training weeks" },
      { key: "READINESS_THRESHOLD", desc: "Minimum score to mark as 'Ready' (0–100)" },
      { key: "CURRICULUM", desc: "13-week training plan in data.js" },
      { key: "QUIZ_BANK", desc: "Quiz questions array in quizdata.js" },
    ],
  },
  "knowledge-assistant": {
    id: "knowledge-assistant",
    emoji: "🤖",
    title: "AI Knowledge Assistant",
    subtitle: "AI-powered SOP & Work Instructions Q&A",
    tagline: "Natural language search across SOPs and Work Instructions — powered by Llama-4.",
    accent: "#a8ff78",
    accentBg: "rgba(168,255,120,0.1)",
    accentBorder: "rgba(168,255,120,0.2)",
    stats: [
      { val: "Llama-4", label: "AI Engine" },
      { val: "15 min", label: "Deploy" },
      { val: "$0", label: "Cost" },
      { val: "Voice", label: "Input" },
    ],
    steps: [
      { num: "01", icon: "📂", title: "Create Apps Script Project", description: "Paste Code.gs and Index.html into a new Apps Script project. The Knowledge Assistant is a two-file application." },
      { num: "02", icon: "📚", title: "Load Your SOPs and Work Instructions", description: "Edit the KNOWLEDGE_BASE array in Code.gs. Each entry has a title, category (SOP / Work Instructions / Procedures), content, and tags." },
      { num: "03", icon: "🔑", title: "Add Your Llama API Key", description: "Go to Project Settings → Script Properties and add LLAMA_API_KEY. The AI assistant uses Llama-4 to answer questions from your knowledge base." },
      { num: "04", icon: "🏷️", title: "Define Knowledge Categories", description: "Edit KNOWLEDGE_CATEGORIES to match your documentation structure. Categories appear as filter tabs in the search interface." },
      { num: "05", icon: "💬", title: "Customise AI Persona", description: "Edit AI_PERSONA in the CONFIG block to set the assistant's name, greeting message, and the tone of its responses." },
      { num: "06", icon: "🚀", title: "Deploy and Share", description: "Deploy as a Web App. Team members can ask questions in natural language, use voice input, and export answers to Google Docs." },
    ],
    configKeys: [
      { key: "KNOWLEDGE_BASE", desc: "Array of SOP/Work Instruction entries" },
      { key: "KNOWLEDGE_CATEGORIES", desc: "Category labels for the filter tabs" },
      { key: "LLAMA_API_KEY", desc: "Llama API key (set in Script Properties)" },
      { key: "AI_PERSONA", desc: "Assistant name, greeting, and response tone" },
      { key: "MAX_RESULTS", desc: "Maximum number of search results to return" },
      { key: "EXPORT_TEMPLATE_ID", desc: "Google Docs template ID for answer export" },
    ],
  },
  "td-dashboard": {
    id: "td-dashboard",
    emoji: "📊",
    title: "T&D Task Dashboard",
    subtitle: "Training & Development ops hub",
    tagline: "9-tab T&D operations dashboard with AI weekly recap and QC tracking.",
    accent: "#1e90ff",
    accentBg: "rgba(30,144,255,0.1)",
    accentBorder: "rgba(30,144,255,0.2)",
    stats: [
      { val: "9", label: "Dashboard Tabs" },
      { val: "15 min", label: "Deploy" },
      { val: "$0", label: "Cost" },
      { val: "AI", label: "Recap" },
    ],
    steps: [
      { num: "01", icon: "📊", title: "Set Up Your Tracker Sheet", description: "Create a Google Sheet with the required tabs: Tasks, Hours, PTO, QC Status. Column headers are listed in the README." },
      { num: "02", icon: "📋", title: "Paste the Source Files", description: "Copy Code.gs and Index.html into a new Apps Script project. Two files — the complete T&D dashboard application." },
      { num: "03", icon: "⚙️", title: "Edit the CONFIG Block", description: "Set TRACKER_ID, TRACKER_SHEET, MANAGER_NAME, MANAGER_EMAIL, COORDINATORS, COORDINATOR_EMAILS, and QC_PRODUCTS in Code.gs." },
      { num: "04", icon: "👥", title: "Add Your Team Members", description: "Edit the COORDINATORS array with your team member names. Add matching entries to COORDINATOR_EMAILS for @mention notifications." },
      { num: "05", icon: "✅", title: "Define QC Products", description: "Edit QC_PRODUCTS to list the products your team tracks for quality control. These appear as rows in the QC Status tab." },
      { num: "06", icon: "🚀", title: "Deploy and Share", description: "Deploy as a Web App. The AI weekly recap generates from live sheet data — set an Apps Script trigger to auto-email it every Friday." },
    ],
    configKeys: [
      { key: "TRACKER_ID", desc: "Google Sheet ID for task data" },
      { key: "MANAGER_NAME", desc: "Manager display name in the UI" },
      { key: "MANAGER_EMAIL", desc: "Recap email recipient" },
      { key: "COORDINATORS", desc: "Array of team member names" },
      { key: "COORDINATOR_EMAILS", desc: "Email map for @mention notifications" },
      { key: "QC_PRODUCTS", desc: "Product names for QC tracking tab" },
    ],
  },
};

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.45, ease: "easeOut" as any },
  }),
};

export default function ToolDetail() {
  const params = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const tool = TOOLS[params.id ?? ""];

  if (!tool) {
    return (
      <div style={{ minHeight: "100vh", background: "#0a0e14", display: "flex", alignItems: "center", justifyContent: "center", color: "#e6edf3", fontFamily: "'Sora', sans-serif" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
          <div style={{ fontSize: 24, fontWeight: 800, marginBottom: 8 }}>Tool not found</div>
          <button onClick={() => navigate("/")} style={{ background: "#1e90ff", color: "#fff", border: "none", borderRadius: 8, padding: "12px 24px", fontSize: 14, fontWeight: 700, cursor: "pointer", marginTop: 16 }}>← Back to Hub</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#0a0e14", fontFamily: "'Sora', 'Inter', sans-serif", color: "#e6edf3", position: "relative", overflowX: "hidden" }}>
      {/* Grid background */}
      <div style={{ position: "fixed", inset: 0, backgroundImage: "linear-gradient(rgba(30,144,255,0.04) 1px,transparent 1px),linear-gradient(90deg,rgba(30,144,255,0.04) 1px,transparent 1px)", backgroundSize: "60px 60px", pointerEvents: "none", zIndex: 0 }} />
      {/* Glow */}
      <div style={{ position: "fixed", width: 700, height: 700, borderRadius: "50%", background: tool.accent, filter: "blur(180px)", top: -200, right: -200, opacity: 0.07, pointerEvents: "none", zIndex: 0 }} />

      <div style={{ position: "relative", zIndex: 1, maxWidth: 1100, margin: "0 auto", padding: "56px 48px 80px" }}>
        {/* Back button */}
        <motion.button
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4 }}
          onClick={() => navigate("/")}
          style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, padding: "10px 20px", fontSize: 13, fontWeight: 700, color: "#8b949e", cursor: "pointer", display: "flex", alignItems: "center", gap: 8, marginBottom: 40 }}
        >
          ← Back to Hub
        </motion.button>

        {/* Hero */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} style={{ marginBottom: 56 }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 24, marginBottom: 24 }}>
            <div style={{ width: 72, height: 72, borderRadius: 16, background: tool.accentBg, border: `1px solid ${tool.accentBorder}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 36, flexShrink: 0 }}>{tool.emoji}</div>
            <div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: tool.accentBg, border: `1px solid ${tool.accentBorder}`, borderRadius: 20, padding: "4px 14px", marginBottom: 10 }}>
                <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" as const, color: tool.accent }}>{tool.subtitle}</span>
              </div>
              <h1 style={{ fontSize: 46, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.05, marginBottom: 10 }}>{tool.title}</h1>
              <p style={{ fontSize: 16, color: "#8b949e", lineHeight: 1.7, maxWidth: 600 }}>{tool.tagline}</p>
            </div>
          </div>
          {/* Stats row */}
          <div style={{ display: "flex", gap: 0, background: "#111820", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, overflow: "hidden", maxWidth: 600 }}>
            {tool.stats.map((s, i) => (
              <div key={i} style={{ flex: 1, padding: "18px 0", textAlign: "center", borderRight: i < tool.stats.length - 1 ? "1px solid rgba(255,255,255,0.06)" : "none" }}>
                <div style={{ fontSize: 26, fontWeight: 900, fontFamily: "'Space Mono', monospace", background: `linear-gradient(135deg,${tool.accent},#9c5fff)`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>{s.val}</div>
                <div style={{ fontSize: 11, color: "#8b949e", marginTop: 4 }}>{s.label}</div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Step-by-step section */}
        <div style={{ marginBottom: 56 }}>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 20, padding: "5px 18px", marginBottom: 20 }}>
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" as const, color: "#8b949e" }}>Step-by-Step Deploy Guide</span>
            </div>
            <h2 style={{ fontSize: 32, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 8 }}>Deploy in 15 Minutes</h2>
            <p style={{ fontSize: 14, color: "#8b949e", marginBottom: 32 }}>Follow these steps to get your portal live — no engineering required.</p>
          </motion.div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
            {tool.steps.map((step, i) => (
              <motion.div key={i} custom={i} variants={fadeUp} initial="hidden" animate="visible" style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, padding: "24px 22px", display: "flex", gap: 16, alignItems: "flex-start" }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, background: `linear-gradient(135deg,${tool.accent},#9c5fff)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 900, fontFamily: "'Space Mono', monospace", color: "#fff", flexShrink: 0 }}>{step.num}</div>
                <div>
                  <div style={{ fontSize: 16, marginBottom: 6 }}>{step.icon}</div>
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 6 }}>{step.title}</div>
                  <div style={{ fontSize: 12, color: "#8b949e", lineHeight: 1.6 }}>{step.description}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* CONFIG Keys */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.5 }} style={{ marginBottom: 56 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(255,165,2,0.08)", border: "1px solid rgba(255,165,2,0.2)", borderRadius: 20, padding: "5px 18px", marginBottom: 20 }}>
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" as const, color: "#ffa502" }}>Configuration Reference</span>
          </div>
          <h2 style={{ fontSize: 28, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 20 }}>Key CONFIG Values to Edit</h2>
          <div style={{ background: "#111820", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, overflow: "hidden" }}>
            <div style={{ background: "#0d1117", borderBottom: "1px solid rgba(255,255,255,0.06)", padding: "12px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#8b949e", fontFamily: "'Space Mono', monospace" }}>Code.gs — CONFIG block</span>
              <span style={{ fontSize: 9, fontWeight: 700, color: "#ffa502", background: "rgba(255,165,2,0.12)", padding: "2px 8px", borderRadius: 4 }}>● EDIT THESE VALUES</span>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse" as const }}>
              <thead>
                <tr>
                  <th style={{ fontSize: 10, fontWeight: 700, color: "#8b949e", textTransform: "uppercase" as const, letterSpacing: 1, padding: "10px 20px", textAlign: "left", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>Variable</th>
                  <th style={{ fontSize: 10, fontWeight: 700, color: "#8b949e", textTransform: "uppercase" as const, letterSpacing: 1, padding: "10px 20px", textAlign: "left", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>What It Controls</th>
                </tr>
              </thead>
              <tbody>
                {tool.configKeys.map((ck, i) => (
                  <tr key={i}>
                    <td style={{ padding: "12px 20px", borderBottom: i < tool.configKeys.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none", fontFamily: "'Space Mono', monospace", fontSize: 12, color: "#ffa502", fontWeight: 700 }}>{ck.key}</td>
                    <td style={{ padding: "12px 20px", borderBottom: i < tool.configKeys.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none", fontSize: 13, color: "#c9d1d9" }}>{ck.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>

        {/* CTA */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.5 }} style={{ background: "#111820", border: `1px solid ${tool.accentBorder}`, borderRadius: 16, padding: "36px 40px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 32 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 900, marginBottom: 8 }}>Ready to deploy {tool.title}?</div>
            <div style={{ fontSize: 14, color: "#8b949e" }}>Follow the 6 steps above — you'll be live in 15 minutes.</div>
          </div>
          <div style={{ display: "flex", gap: 12, flexShrink: 0 }}>
            <button onClick={() => navigate("/")} style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 10, padding: "14px 28px", fontSize: 14, fontWeight: 700, color: "#8b949e", cursor: "pointer" }}>← All Tools</button>
            <button style={{ background: `linear-gradient(135deg,${tool.accent},#9c5fff)`, border: "none", borderRadius: 10, padding: "14px 28px", fontSize: 14, fontWeight: 800, color: "#fff", cursor: "pointer" }}>⚡ Deploy Now</button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
