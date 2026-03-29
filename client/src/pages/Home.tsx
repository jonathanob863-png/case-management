/**
 * Global Monitor — Showcase Landing Page
 * Design: Elevated Corporate Midnight
 * Aesthetic: Deep-space command-centre — dark navy base, electric cyan/indigo accents,
 * glass-morphism panels, bento-grid feature layout, monospace data readouts.
 */

import { motion } from "framer-motion";
import {
  Globe,
  Tv2,
  Rss,
  Brain,
  ShieldAlert,
  Map,
  Zap,
  Settings,
  ArrowRight,
  Radio,
  Eye,
  BarChart3,
  AlertTriangle,
  Layers,
  Terminal,
  ChevronRight,
} from "lucide-react";

const HERO_BG =
  "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/hero-bg_30e0261a.png";

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.1, duration: 0.55, ease: [0.25, 0.1, 0.25, 1] as [number, number, number, number] },
  }),
};

const features = [
  {
    icon: <Map className="w-6 h-6" />,
    title: "Interactive World Map",
    desc: "Leaflet.js dark-theme map auto-plots incidents from RSS feeds. Click markers for full details, zoom to extracted locations, and overlay your org's offices and data centres.",
    accent: "#1e90ff",
    size: "col-span-2",
  },
  {
    icon: <Tv2 className="w-6 h-6" />,
    title: "Live News Channels",
    desc: "22 global YouTube live streams organised by region — US, UK, EU, APAC, LATAM, and International. One-click switching with HLS fallback.",
    accent: "#9c5fff",
    size: "col-span-1",
  },
  {
    icon: <Rss className="w-6 h-6" />,
    title: "RSS Feed Aggregation",
    desc: "Fetches and merges up to 100 articles from configurable RSS feeds via Google Apps Script. Supports both RSS 2.0 and Atom formats.",
    accent: "#2ed573",
    size: "col-span-1",
  },
  {
    icon: <Brain className="w-6 h-6" />,
    title: "Maven Intelligence Analysis",
    desc: "Auto-classifies articles into 6 threat categories, calculates a live threat level (LOW → CRITICAL), extracts entities (locations, orgs, events), and detects emerging patterns with confidence scores.",
    accent: "#00d4ff",
    size: "col-span-2",
  },
  {
    icon: <Layers className="w-6 h-6" />,
    title: "Live Feed Board",
    desc: "7-column feed board with topic-filter pills. Each column maps to a keyword set you define — articles are auto-distributed in real time.",
    accent: "#ffa502",
    size: "col-span-1",
  },
  {
    icon: <ShieldAlert className="w-6 h-6" />,
    title: "Priority Alert Queue",
    desc: "Scores every article by severity, category count, and recency. Surfaces the top threats in a ranked queue with risk scores and category badges.",
    accent: "#ff4757",
    size: "col-span-1",
  },
  {
    icon: <BarChart3 className="w-6 h-6" />,
    title: "Strategic Risk Gauge",
    desc: "Conic-gradient ring gauge that reflects the live threat score. Updates automatically as new articles are ingested.",
    accent: "#1e90ff",
    size: "col-span-1",
  },
  {
    icon: <Eye className="w-6 h-6" />,
    title: "Entity Extraction",
    desc: "Scans article text for locations, organisations, and event types. Tags are clickable to filter the feed board.",
    accent: "#9c5fff",
    size: "col-span-1",
  },
];

const steps = [
  { n: "01", title: "Create GAS Project", body: "Go to script.google.com → New project → paste the 4 files." },
  { n: "02", title: "Add RSS Feeds", body: "Edit the RSS_FEEDS array in Code.gs with feeds relevant to your team." },
  { n: "03", title: "Set Your Topics", body: "Update FEED_TOPICS and FEED_COLUMNS in GlobalMonitor.html." },
  { n: "04", title: "Add Org Locations", body: "Populate YOUR_ORG_OFFICES and YOUR_ORG_DATA_CENTERS arrays." },
  { n: "05", title: "Deploy as Web App", body: "Deploy → New deployment → Web app → set access → Deploy." },
  { n: "06", title: "Share the URL", body: "Copy the deployment URL and share with your team. Done." },
];

const customPoints = [
  { label: "Branding", detail: "Update CSS variables for your team's colour palette" },
  { label: "RSS Feeds", detail: "Add any RSS 2.0 or Atom feed to Code.gs" },
  { label: "Topics & Columns", detail: "Define your own feed columns and keyword mappings" },
  { label: "News Channels", detail: "Swap in YouTube live stream IDs for your regions" },
  { label: "Map Locations", detail: "Add your org's offices and data centres to the map" },
  { label: "Intelligence Categories", detail: "Extend CATEGORY_KEYWORDS for your threat domain" },
];

const stats = [
  { value: "22", label: "Live News Channels" },
  { value: "100+", label: "RSS Articles / Refresh" },
  { value: "6", label: "Threat Categories" },
  { value: "0", label: "Lines of Backend Code" },
];

export default function Home() {
  return (
    <div
      className="min-h-screen text-white"
      style={{ background: "#0a0e14", fontFamily: "'Sora', 'Inter', sans-serif" }}
    >
      {/* ── NAV ─────────────────────────────────────────────────────────── */}
      <nav
        className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-8 py-4"
        style={{ background: "rgba(10,14,20,0.85)", backdropFilter: "blur(12px)", borderBottom: "1px solid rgba(30,144,255,0.15)" }}
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "linear-gradient(135deg,#1e90ff,#9c5fff)" }}>
            <Globe className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-sm tracking-widest uppercase" style={{ color: "#e6edf3" }}>Global Monitor</span>
        </div>
        <div className="hidden md:flex items-center gap-8 text-xs font-semibold tracking-widest uppercase" style={{ color: "#8b949e" }}>
          <a href="#features" className="hover:text-white transition-colors">Features</a>
          <a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a>
          <a href="#customize" className="hover:text-white transition-colors">Customize</a>
          <a href="#deploy" className="hover:text-white transition-colors">Deploy</a>
        </div>
        <a
          href="#deploy"
          className="hidden md:flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold tracking-widest uppercase transition-all"
          style={{ background: "linear-gradient(135deg,#1e90ff,#0668E1)", color: "#fff" }}
        >
          Get Started <ArrowRight className="w-3 h-3" />
        </a>
      </nav>

      {/* ── HERO ────────────────────────────────────────────────────────── */}
      <section
        className="relative min-h-screen flex flex-col items-center justify-center text-center px-6 pt-24 pb-16"
        style={{
          backgroundImage: `url(${HERO_BG})`,
          backgroundSize: "cover",
          backgroundPosition: "center top",
        }}
      >
        <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, rgba(10,14,20,0.55) 0%, rgba(10,14,20,0.75) 60%, rgba(10,14,20,1) 100%)" }} />

        <div className="relative z-10 max-w-4xl mx-auto">
          <motion.div
            initial="hidden" animate="visible" custom={0} variants={fadeUp}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold tracking-widest uppercase mb-8"
            style={{ background: "rgba(30,144,255,0.15)", border: "1px solid rgba(30,144,255,0.4)", color: "#1e90ff" }}
          >
            <Radio className="w-3 h-3 animate-pulse" /> Live Intelligence Dashboard
          </motion.div>

          <motion.h1
            initial="hidden" animate="visible" custom={1} variants={fadeUp}
            className="font-black leading-none mb-6"
            style={{ fontSize: "clamp(2.5rem, 7vw, 5rem)", letterSpacing: "-0.03em" }}
          >
            <span style={{ color: "#e6edf3" }}>Real-Time Global</span>
            <br />
            <span style={{ background: "linear-gradient(90deg,#1e90ff,#9c5fff,#00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              Situation Monitor
            </span>
          </motion.h1>

          <motion.p
            initial="hidden" animate="visible" custom={2} variants={fadeUp}
            className="text-lg leading-relaxed max-w-2xl mx-auto mb-10"
            style={{ color: "#8b949e" }}
          >
            A zero-backend intelligence dashboard built entirely on Google Apps Script. Interactive world map, live news streams, RSS aggregation, and an AI-style Maven analysis system — deployed in under 15 minutes.
          </motion.p>

          <motion.div initial="hidden" animate="visible" custom={3} variants={fadeUp} className="flex flex-wrap items-center justify-center gap-4">
            <a
              href="#deploy"
              className="flex items-center gap-2 px-8 py-4 rounded-xl font-bold text-sm tracking-wide transition-all"
              style={{ background: "linear-gradient(135deg,#1e90ff,#0668E1)", color: "#fff", boxShadow: "0 0 30px rgba(30,144,255,0.35)" }}
            >
              Deploy in 15 Minutes <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href="#features"
              className="flex items-center gap-2 px-8 py-4 rounded-xl font-bold text-sm tracking-wide transition-all"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)", color: "#e6edf3" }}
            >
              Explore Features
            </a>
          </motion.div>
        </div>

        {/* Live stats bar */}
        <motion.div
          initial="hidden" animate="visible" custom={5} variants={fadeUp}
          className="relative z-10 mt-20 w-full max-w-3xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-px rounded-2xl overflow-hidden"
          style={{ border: "1px solid rgba(30,144,255,0.2)", background: "rgba(30,144,255,0.1)" }}
        >
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col items-center justify-center py-6 px-4" style={{ background: "rgba(10,14,20,0.7)" }}>
              <span className="font-black text-3xl" style={{ color: "#1e90ff" }}>{s.value}</span>
              <span className="text-xs font-semibold tracking-widest uppercase mt-1" style={{ color: "#6e7681" }}>{s.label}</span>
            </div>
          ))}
        </motion.div>
      </section>

      {/* ── FEATURES BENTO GRID ─────────────────────────────────────────── */}
      <section id="features" className="py-24 px-6 max-w-6xl mx-auto">
        <motion.div
          initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} variants={fadeUp}
          className="text-center mb-16"
        >
          <p className="text-xs font-bold tracking-widest uppercase mb-3" style={{ color: "#1e90ff" }}>Capabilities</p>
          <h2 className="font-black text-4xl md:text-5xl" style={{ color: "#e6edf3", letterSpacing: "-0.02em" }}>
            Everything your team needs<br />
            <span style={{ color: "#8b949e" }}>to monitor the world</span>
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial="hidden" whileInView="visible" viewport={{ once: true }} custom={i * 0.5} variants={fadeUp}
              className={`rounded-2xl p-6 ${f.size}`}
              style={{
                background: "linear-gradient(135deg,#111820,#1a2332)",
                border: `1px solid rgba(${f.accent === "#1e90ff" ? "30,144,255" : f.accent === "#9c5fff" ? "156,95,255" : f.accent === "#2ed573" ? "46,213,115" : f.accent === "#00d4ff" ? "0,212,255" : f.accent === "#ffa502" ? "255,165,2" : f.accent === "#ff4757" ? "255,71,87" : "30,144,255"},0.25)`,
              }}
            >
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
                style={{ background: `${f.accent}22`, color: f.accent }}
              >
                {f.icon}
              </div>
              <h3 className="font-bold text-base mb-2" style={{ color: "#e6edf3" }}>{f.title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: "#8b949e" }}>{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS ────────────────────────────────────────────────── */}
      <section id="how-it-works" className="py-24 px-6" style={{ background: "#0d1117" }}>
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} variants={fadeUp}
            className="text-center mb-16"
          >
            <p className="text-xs font-bold tracking-widest uppercase mb-3" style={{ color: "#2ed573" }}>Architecture</p>
            <h2 className="font-black text-4xl md:text-5xl" style={{ color: "#e6edf3", letterSpacing: "-0.02em" }}>
              Zero backend.<br />
              <span style={{ color: "#8b949e" }}>100% Google Apps Script.</span>
            </h2>
          </motion.div>

          {/* Architecture diagram */}
          <motion.div
            initial="hidden" whileInView="visible" viewport={{ once: true }} custom={1} variants={fadeUp}
            className="rounded-2xl p-8 mb-16"
            style={{ background: "linear-gradient(135deg,#111820,#1a2332)", border: "1px solid rgba(30,144,255,0.2)" }}
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
              {[
                { icon: <Rss className="w-8 h-8" />, label: "Data Sources", items: ["BBC World RSS", "NYT World RSS", "Reuters RSS", "+ Your custom feeds"], color: "#1e90ff" },
                { icon: <Terminal className="w-8 h-8" />, label: "Google Apps Script", items: ["fetchAllRSSFeeds()", "parseRSSItem()", "parseAtomItem()", "doGet() router"], color: "#9c5fff" },
                { icon: <Globe className="w-8 h-8" />, label: "Browser Dashboard", items: ["Leaflet.js Map", "HLS / YouTube Player", "Maven Intelligence AI", "Live Feed Board"], color: "#00d4ff" },
              ].map((col, i) => (
                <div key={col.label}>
                  <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{ background: `${col.color}22`, color: col.color }}>
                    {col.icon}
                  </div>
                  <p className="font-bold text-sm tracking-widest uppercase mb-3" style={{ color: col.color }}>{col.label}</p>
                  <div className="space-y-2">
                    {col.items.map((item) => (
                      <div key={item} className="text-xs px-3 py-2 rounded-lg" style={{ background: "rgba(0,0,0,0.3)", color: "#8b949e", fontFamily: "monospace" }}>
                        {item}
                      </div>
                    ))}
                  </div>
                  {i < 2 && (
                    <div className="hidden md:flex items-center justify-center mt-4">
                      <ChevronRight className="w-5 h-5" style={{ color: "#2a3a4d" }} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── CUSTOMIZE ───────────────────────────────────────────────────── */}
      <section id="customize" className="py-24 px-6 max-w-6xl mx-auto">
        <motion.div
          initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} variants={fadeUp}
          className="text-center mb-16"
        >
          <p className="text-xs font-bold tracking-widest uppercase mb-3" style={{ color: "#ffa502" }}>Customization</p>
          <h2 className="font-black text-4xl md:text-5xl" style={{ color: "#e6edf3", letterSpacing: "-0.02em" }}>
            Built for any team.<br />
            <span style={{ color: "#8b949e" }}>Configured in minutes.</span>
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left: customize points */}
          <motion.div
            initial="hidden" whileInView="visible" viewport={{ once: true }} custom={1} variants={fadeUp}
            className="space-y-3"
          >
            {customPoints.map((p) => (
              <div
                key={p.label}
                className="flex items-start gap-4 p-4 rounded-xl"
                style={{ background: "linear-gradient(135deg,#111820,#1a2332)", border: "1px solid rgba(255,165,2,0.15)" }}
              >
                <div className="w-2 h-2 rounded-full mt-2 flex-shrink-0" style={{ background: "#ffa502" }} />
                <div>
                  <p className="font-bold text-sm" style={{ color: "#e6edf3" }}>{p.label}</p>
                  <p className="text-xs mt-1" style={{ color: "#8b949e" }}>{p.detail}</p>
                </div>
              </div>
            ))}
          </motion.div>

          {/* Right: code snippet */}
          <motion.div
            initial="hidden" whileInView="visible" viewport={{ once: true }} custom={2} variants={fadeUp}
            className="rounded-2xl overflow-hidden"
            style={{ background: "#0d1117", border: "1px solid rgba(30,144,255,0.2)" }}
          >
            <div className="flex items-center gap-2 px-4 py-3" style={{ background: "#161b22", borderBottom: "1px solid rgba(30,144,255,0.1)" }}>
              <div className="w-3 h-3 rounded-full bg-red-500 opacity-70" />
              <div className="w-3 h-3 rounded-full bg-yellow-500 opacity-70" />
              <div className="w-3 h-3 rounded-full bg-green-500 opacity-70" />
              <span className="ml-2 text-xs font-mono" style={{ color: "#6e7681" }}>GlobalMonitor.html — CUSTOMIZE</span>
            </div>
            <pre className="p-5 text-xs leading-relaxed overflow-x-auto" style={{ color: "#e6edf3", fontFamily: "monospace" }}>
{`// CUSTOMIZE: Your team's topics
var FEED_TOPICS = [
  'CONFLICT',
  'CYBER',
  'TRAVEL WARNINGS',
  'ELECTIONS',
  'NATURAL DISASTERS',
  'UNREST',
  'INFRASTRUCTURE'
];

// CUSTOMIZE: Your org's offices
var YOUR_ORG_OFFICES = [
  { code: 'HQ',  n: 'Headquarters',
    lat: 37.77, lng: -122.41,
    region: 'NORAM' },
  { code: 'LON', n: 'London',
    lat: 51.50, lng: -0.12,
    region: 'EMEA' },
];

// CUSTOMIZE: RSS feeds
var RSS_FEEDS = [
  { url: 'https://feeds.bbci.co.uk/...',
    name: 'BBC World',
    category: 'World News' },
  // Add your feeds here...
];`}
            </pre>
          </motion.div>
        </div>
      </section>

      {/* ── DEPLOY ──────────────────────────────────────────────────────── */}
      <section id="deploy" className="py-24 px-6" style={{ background: "#0d1117" }}>
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial="hidden" whileInView="visible" viewport={{ once: true }} custom={0} variants={fadeUp}
            className="text-center mb-16"
          >
            <p className="text-xs font-bold tracking-widest uppercase mb-3" style={{ color: "#1e90ff" }}>Deployment</p>
            <h2 className="font-black text-4xl md:text-5xl" style={{ color: "#e6edf3", letterSpacing: "-0.02em" }}>
              Live in 15 minutes.<br />
              <span style={{ color: "#8b949e" }}>No servers. No cost.</span>
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {steps.map((s, i) => (
              <motion.div
                key={s.n}
                initial="hidden" whileInView="visible" viewport={{ once: true }} custom={i * 0.5} variants={fadeUp}
                className="rounded-2xl p-6"
                style={{ background: "linear-gradient(135deg,#111820,#1a2332)", border: "1px solid rgba(30,144,255,0.15)" }}
              >
                <div className="font-black text-4xl mb-4" style={{ color: "rgba(30,144,255,0.25)", fontFamily: "monospace" }}>{s.n}</div>
                <h3 className="font-bold text-sm mb-2" style={{ color: "#e6edf3" }}>{s.title}</h3>
                <p className="text-xs leading-relaxed" style={{ color: "#8b949e" }}>{s.body}</p>
              </motion.div>
            ))}
          </div>

          {/* CTA */}
          <motion.div
            initial="hidden" whileInView="visible" viewport={{ once: true }} custom={4} variants={fadeUp}
            className="mt-16 rounded-2xl p-10 text-center"
            style={{ background: "linear-gradient(135deg,rgba(30,144,255,0.12),rgba(156,95,255,0.08))", border: "1px solid rgba(30,144,255,0.25)" }}
          >
            <Zap className="w-10 h-10 mx-auto mb-4" style={{ color: "#1e90ff" }} />
            <h3 className="font-black text-2xl mb-3" style={{ color: "#e6edf3" }}>Ready to deploy to your team?</h3>
            <p className="text-sm mb-8 max-w-xl mx-auto" style={{ color: "#8b949e" }}>
              Download the generic template, customise the 6 CUSTOMIZE sections, deploy as a Google Apps Script Web App, and share the URL with your team.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <div
                className="flex items-center gap-2 px-8 py-4 rounded-xl font-bold text-sm tracking-wide"
                style={{ background: "linear-gradient(135deg,#1e90ff,#0668E1)", color: "#fff", boxShadow: "0 0 30px rgba(30,144,255,0.3)" }}
              >
                <Globe className="w-4 h-4" /> script.google.com → New Project
              </div>
            </div>
            <p className="text-xs mt-6" style={{ color: "#6e7681" }}>
              Runs entirely on your Google account. No external servers, no API keys required for core features.
            </p>
          </motion.div>
        </div>
      </section>

      {/* ── FOOTER ──────────────────────────────────────────────────────── */}
      <footer className="py-10 px-6 text-center" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="flex items-center justify-center gap-3 mb-3">
          <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: "linear-gradient(135deg,#1e90ff,#9c5fff)" }}>
            <Globe className="w-3 h-3 text-white" />
          </div>
          <span className="font-bold text-sm tracking-widest uppercase" style={{ color: "#8b949e" }}>Global Monitor Template</span>
        </div>
        <p className="text-xs" style={{ color: "#6e7681" }}>
          Template v1.0 · Built on Google Apps Script · Customise freely for your team's needs
        </p>
      </footer>
    </div>
  );
}
