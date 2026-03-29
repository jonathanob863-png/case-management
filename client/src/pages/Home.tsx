/*
 * Design: Elevated Corporate Midnight
 * Deep navy (#0a0e1a) base, indigo accents, glass morphism cards, bento feature grid
 * Typography: Sora (headings) + Inter (body)
 */

import { useEffect, useRef, useState } from "react";

const HERO_BG = "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/hero-bg-iqbBjpxSGhe3nQsFEAiAny.webp";
const PORTAL_MOCKUP = "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/portal-mockup-hFGduWGpoeWMEqeX2xoEa5.webp";
const AI_MOCKUP = "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/feature-ai-DLZSadXWiA4ALdmW84ZiRD.webp";

// ─── Intersection observer hook for scroll animations ───
function useInView(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setInView(true); },
      { threshold }
    );
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, inView };
}

// ─── Animated counter ───
function Counter({ end, suffix = "" }: { end: number; suffix?: string }) {
  const [count, setCount] = useState(0);
  const { ref, inView } = useInView(0.3);
  useEffect(() => {
    if (!inView) return;
    let start = 0;
    const step = Math.ceil(end / 40);
    const timer = setInterval(() => {
      start += step;
      if (start >= end) { setCount(end); clearInterval(timer); }
      else setCount(start);
    }, 30);
    return () => clearInterval(timer);
  }, [inView, end]);
  return <span ref={ref}>{count}{suffix}</span>;
}

// ─── Feature card ───
function FeatureCard({
  icon, title, description, delay = 0
}: { icon: string; title: string; description: string; delay?: number }) {
  const { ref, inView } = useInView();
  return (
    <div
      ref={ref}
      style={{
        opacity: inView ? 1 : 0,
        transform: inView ? "translateY(0)" : "translateY(24px)",
        transition: `opacity 0.5s ease ${delay}ms, transform 0.5s ease ${delay}ms`,
      }}
      className="group glass-card rounded-2xl p-6 hover:border-indigo-500/30 transition-all duration-300 hover:-translate-y-1"
    >
      <div className="text-3xl mb-4">{icon}</div>
      <h3 className="font-semibold text-white mb-2 text-lg" style={{ fontFamily: "Sora, sans-serif" }}>{title}</h3>
      <p className="text-sm leading-relaxed" style={{ color: "oklch(0.65 0.015 265)" }}>{description}</p>
    </div>
  );
}

// ─── Phase badge ───
function PhaseBadge({ phase, title, items }: { phase: string; title: string; items: string[] }) {
  const { ref, inView } = useInView();
  return (
    <div
      ref={ref}
      style={{
        opacity: inView ? 1 : 0,
        transform: inView ? "translateY(0)" : "translateY(20px)",
        transition: "opacity 0.5s ease, transform 0.5s ease",
      }}
      className="glass-card rounded-2xl p-5 border border-indigo-500/10"
    >
      <div className="flex items-center gap-3 mb-3">
        <span className="text-xs font-mono px-2 py-1 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/20">
          {phase}
        </span>
        <span className="text-sm font-semibold text-white" style={{ fontFamily: "Sora, sans-serif" }}>{title}</span>
      </div>
      <ul className="space-y-1">
        {items.map((item, i) => (
          <li key={i} className="text-xs flex items-start gap-2" style={{ color: "oklch(0.65 0.015 265)" }}>
            <span className="text-indigo-400 mt-0.5">›</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Home() {
  const heroRef = useRef<HTMLDivElement>(null);
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const features = [
    { icon: "🔍", title: "Live Search", description: "Instant Ctrl+K search across all app names, descriptions, and tags. Voice search supported via browser speech API." },
    { icon: "⭐", title: "Favourites & Recents", description: "Star any app to pin it. Recently used apps surface automatically. Preferences persist per-user via PropertiesService." },
    { icon: "📊", title: "Usage Analytics", description: "Track team-wide and personal app launch counts. Sort by most-used to surface your team's top tools." },
    { icon: "🔔", title: "Announcements", description: "System-wide banners, maintenance alerts, and a What's New feed keep the whole team informed." },
    { icon: "🌐", title: "Timezone Clocks", description: "Live clocks for up to three configurable timezones — perfect for globally distributed teams." },
    { icon: "🤖", title: "AI Assistant", description: "Powered by Gemini 2.0 Flash. Ask natural-language questions about workloads, schedules, and cases." },
    { icon: "🔗", title: "Health Monitoring", description: "Automated broken-link detection checks every app URL and surfaces dead links in the admin panel." },
    { icon: "⚙️", title: "Admin Panel", description: "Manage announcements, view usage dashboards, process app requests, and run health checks — admin-only." },
    { icon: "📋", title: "Zero-Code Management", description: "Add, remove, or update apps by editing a single Google Sheet row. No code changes, no redeployment." },
  ];

  const phases = [
    {
      phase: "Phase 1", title: "User Experience",
      items: ["Recently Used Apps", "Usage Analytics", "Ctrl+K Live Search", "Sort by name / category / usage", "Light & Dark mode toggle"]
    },
    {
      phase: "Phase 2", title: "Enhanced App Cards",
      items: ["Health check indicators", "Last updated timestamps", "App owner display", "Star ratings & feedback", "NEW badge for recent additions"]
    },
    {
      phase: "Phase 3", title: "Announcements",
      items: ["System-wide banner notifications", "Maintenance alerts", "What's New changelog feed", "Browser push notifications"]
    },
    {
      phase: "Phase 4", title: "Team Features",
      items: ["Team directory", "Shift handoff notes", "On-call rotation display", "Curated quick links"]
    },
    {
      phase: "Phase 5", title: "Advanced Search",
      items: ["Search history recall", "AI-powered suggestions", "Deep search in metadata", "Voice search (Web Speech API)"]
    },
    {
      phase: "Phase 6", title: "Admin Features",
      items: ["Admin panel with access control", "Usage dashboard", "Broken link detector", "App request system"]
    },
  ];

  const stats = [
    { value: 6, suffix: "", label: "Feature Phases" },
    { value: 0, suffix: " code changes", label: "to add a new app" },
    { value: 3, suffix: " timezones", label: "Live clocks" },
    { value: 1, suffix: " spreadsheet", label: "to manage everything" },
  ];

  return (
    <div className="min-h-screen" style={{ background: "oklch(0.10 0.018 265)" }}>

      {/* ── NAV ── */}
      <nav
        className="fixed top-0 left-0 right-0 z-50 transition-all duration-300"
        style={{
          background: scrollY > 40 ? "oklch(0.10 0.018 265 / 90%)" : "transparent",
          backdropFilter: scrollY > 40 ? "blur(16px)" : "none",
          borderBottom: scrollY > 40 ? "1px solid oklch(1 0 0 / 6%)" : "none",
        }}
      >
        <div className="container flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold"
              style={{ background: "linear-gradient(135deg, oklch(0.60 0.22 265), oklch(0.55 0.20 200))" }}
            >
              ⚡
            </div>
            <span className="font-semibold text-white text-sm" style={{ fontFamily: "Sora, sans-serif" }}>
              Team Operations Portal
            </span>
          </div>
          <div className="hidden md:flex items-center gap-6 text-sm" style={{ color: "oklch(0.65 0.015 265)" }}>
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a>
            <a href="#phases" className="hover:text-white transition-colors">Phases</a>
            <a href="#deploy" className="hover:text-white transition-colors">Deploy</a>
          </div>
          <a
            href="#deploy"
            className="text-sm font-medium px-4 py-2 rounded-lg transition-all duration-200 hover:opacity-90"
            style={{ background: "oklch(0.60 0.22 265)", color: "white" }}
          >
            Get Started
          </a>
        </div>
      </nav>

      {/* ── HERO ── */}
      <section
        ref={heroRef}
        className="relative min-h-screen flex items-center overflow-hidden"
        style={{
          background: `url(${HERO_BG}) center/cover no-repeat`,
        }}
      >
        {/* Overlay */}
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(135deg, oklch(0.08 0.018 265 / 85%) 0%, oklch(0.10 0.018 265 / 60%) 60%, transparent 100%)" }}
        />
        {/* Grid pattern */}
        <div className="absolute inset-0 grid-pattern opacity-30" />

        <div className="container relative z-10 pt-24 pb-16">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left — copy */}
            <div>
              <div
                className="inline-flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full mb-6"
                style={{
                  background: "oklch(0.60 0.22 265 / 15%)",
                  border: "1px solid oklch(0.60 0.22 265 / 30%)",
                  color: "oklch(0.75 0.18 265)",
                  animationDelay: "0ms",
                  animation: "fadeUp 0.6s ease-out forwards",
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                Built on Google Apps Script · Zero Infrastructure
              </div>

              <h1
                className="text-5xl lg:text-6xl font-bold leading-tight mb-6"
                style={{
                  fontFamily: "Sora, sans-serif",
                  color: "white",
                  animation: "fadeUp 0.6s ease-out 100ms both",
                }}
              >
                One Portal.<br />
                <span className="gradient-text">Every Tool.</span><br />
                Any Team.
              </h1>

              <p
                className="text-lg mb-8 leading-relaxed max-w-lg"
                style={{
                  color: "oklch(0.72 0.012 265)",
                  animation: "fadeUp 0.6s ease-out 200ms both",
                }}
              >
                A fully-featured operations hub that reads your apps directly from a Google Sheet.
                Add a row — the app appears. Delete a row — it's gone. No code changes. No redeployment.
              </p>

              <div
                className="flex flex-wrap gap-4"
                style={{ animation: "fadeUp 0.6s ease-out 300ms both" }}
              >
                <a
                  href="#deploy"
                  className="flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-white transition-all duration-200 hover:opacity-90 hover:-translate-y-0.5"
                  style={{
                    background: "linear-gradient(135deg, oklch(0.60 0.22 265), oklch(0.55 0.20 200))",
                    boxShadow: "0 8px 32px oklch(0.60 0.22 265 / 30%)",
                  }}
                >
                  Deploy to Your Team →
                </a>
                <a
                  href="#features"
                  className="flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition-all duration-200 hover:-translate-y-0.5"
                  style={{
                    background: "oklch(1 0 0 / 6%)",
                    border: "1px solid oklch(1 0 0 / 12%)",
                    color: "oklch(0.85 0.008 265)",
                  }}
                >
                  See Features
                </a>
              </div>

              {/* Mini stats */}
              <div
                className="flex flex-wrap gap-6 mt-10 pt-8"
                style={{
                  borderTop: "1px solid oklch(1 0 0 / 8%)",
                  animation: "fadeUp 0.6s ease-out 400ms both",
                }}
              >
                {[
                  { n: "6", label: "Feature phases" },
                  { n: "0", label: "Code changes to add an app" },
                  { n: "∞", label: "Teams it can serve" },
                ].map((s) => (
                  <div key={s.label}>
                    <div className="text-2xl font-bold text-white" style={{ fontFamily: "Sora, sans-serif" }}>{s.n}</div>
                    <div className="text-xs mt-0.5" style={{ color: "oklch(0.55 0.015 265)" }}>{s.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right — portal mockup */}
            <div
              className="hidden lg:block relative"
              style={{ animation: "fadeUp 0.8s ease-out 300ms both" }}
            >
              <div
                className="relative rounded-2xl overflow-hidden animate-float"
                style={{
                  boxShadow: "0 32px 80px oklch(0.60 0.22 265 / 25%), 0 0 0 1px oklch(1 0 0 / 8%)",
                }}
              >
                <img
                  src={PORTAL_MOCKUP}
                  alt="Team Operations Portal screenshot"
                  className="w-full rounded-2xl"
                />
                {/* Glow overlay */}
                <div
                  className="absolute inset-0 rounded-2xl pointer-events-none"
                  style={{ background: "linear-gradient(180deg, transparent 60%, oklch(0.10 0.018 265 / 40%) 100%)" }}
                />
              </div>
              {/* Floating badge */}
              <div
                className="absolute -bottom-4 -left-4 glass-card rounded-xl px-4 py-3 flex items-center gap-3"
                style={{ boxShadow: "0 8px 32px oklch(0 0 0 / 40%)" }}
              >
                <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                <span className="text-sm font-medium text-white">Live — reads from Google Sheets</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom fade */}
        <div
          className="absolute bottom-0 left-0 right-0 h-32 pointer-events-none"
          style={{ background: "linear-gradient(to bottom, transparent, oklch(0.10 0.018 265))" }}
        />
      </section>

      {/* ── HOW IT WORKS ── */}
      <section id="how-it-works" className="py-24">
        <div className="container">
          <div className="text-center mb-16">
            <p className="text-xs font-mono tracking-widest mb-3" style={{ color: "oklch(0.60 0.22 265)" }}>ARCHITECTURE</p>
            <h2 className="text-4xl font-bold text-white mb-4" style={{ fontFamily: "Sora, sans-serif" }}>
              How It Works
            </h2>
            <p className="text-base max-w-xl mx-auto" style={{ color: "oklch(0.65 0.015 265)" }}>
              The portal is a single Google Apps Script web app. It reads your app catalog from a Google Sheet on every page load — no database, no backend, no infrastructure.
            </p>
          </div>

          {/* Flow diagram */}
          <div className="flex flex-col md:flex-row items-center justify-center gap-4 max-w-4xl mx-auto">
            {[
              { icon: "📊", title: "Google Sheet", desc: "Your app catalog lives here. Add a row → app appears. Delete → gone." },
              { icon: "→", isArrow: true },
              { icon: "⚙️", title: "Apps Script", desc: "Reads the sheet on every load. Serves the web app. No server needed." },
              { icon: "→", isArrow: true },
              { icon: "🌐", title: "Team Portal", desc: "A polished, dark-themed web app your team accesses via a single URL." },
            ].map((step, i) => (
              step.isArrow ? (
                <div key={i} className="text-2xl hidden md:block" style={{ color: "oklch(0.40 0.015 265)" }}>→</div>
              ) : (
                <div
                  key={i}
                  className="glass-card rounded-2xl p-6 text-center flex-1 max-w-xs hover:border-indigo-500/20 transition-all"
                >
                  <div className="text-4xl mb-3">{step.icon}</div>
                  <h3 className="font-semibold text-white mb-2" style={{ fontFamily: "Sora, sans-serif" }}>{step.title}</h3>
                  <p className="text-xs leading-relaxed" style={{ color: "oklch(0.60 0.015 265)" }}>{step.desc}</p>
                </div>
              )
            ))}
          </div>

          {/* Spreadsheet columns reference */}
          <div className="mt-16 glass-card rounded-2xl p-8 max-w-3xl mx-auto">
            <h3 className="font-semibold text-white mb-4 text-center" style={{ fontFamily: "Sora, sans-serif" }}>
              Spreadsheet Column Reference
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: "1px solid oklch(1 0 0 / 8%)" }}>
                    {["Column", "Purpose", "Required"].map((h) => (
                      <th key={h} className="text-left py-2 px-3 text-xs font-medium" style={{ color: "oklch(0.55 0.015 265)" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["Project Name", "App display name on the card", "✅"],
                    ["Dashboard Link", "URL that opens when the card is clicked", "✅"],
                    ["Status", "Active / In Progress / Maintenance / Blocked", "✅"],
                    ["Description", "Short text shown on the card", "Recommended"],
                    ["Icon", "Emoji displayed on the card", "Optional"],
                    ["Category", "Filter group (e.g. Operations, Training)", "Optional"],
                    ["Color", "Hex accent color for the card border", "Optional"],
                    ["Tags", "Comma-separated search tags", "Optional"],
                    ["Owner", "Person responsible for the app", "Optional"],
                    ["Script Link", "Link to the Apps Script editor", "Optional"],
                  ].map(([col, purpose, req]) => (
                    <tr key={col} style={{ borderBottom: "1px solid oklch(1 0 0 / 4%)" }}>
                      <td className="py-2.5 px-3 font-mono text-xs text-indigo-300">{col}</td>
                      <td className="py-2.5 px-3 text-xs" style={{ color: "oklch(0.70 0.012 265)" }}>{purpose}</td>
                      <td className="py-2.5 px-3 text-xs" style={{ color: req === "✅" ? "oklch(0.70 0.18 150)" : "oklch(0.55 0.015 265)" }}>{req}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ── FEATURES GRID ── */}
      <section id="features" className="py-24" style={{ background: "oklch(0.09 0.016 265)" }}>
        <div className="container">
          <div className="text-center mb-16">
            <p className="text-xs font-mono tracking-widest mb-3" style={{ color: "oklch(0.60 0.22 265)" }}>CAPABILITIES</p>
            <h2 className="text-4xl font-bold text-white mb-4" style={{ fontFamily: "Sora, sans-serif" }}>
              Everything Your Team Needs
            </h2>
            <p className="text-base max-w-xl mx-auto" style={{ color: "oklch(0.65 0.015 265)" }}>
              From live search to AI-powered summaries, the portal ships with a full suite of features out of the box.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((f, i) => (
              <FeatureCard key={f.title} {...f} delay={i * 60} />
            ))}
          </div>

          {/* AI feature highlight */}
          <div className="mt-8 grid lg:grid-cols-2 gap-6 items-center">
            <div
              className="glass-card rounded-2xl p-8"
              style={{ border: "1px solid oklch(0.60 0.22 265 / 20%)" }}
            >
              <div className="text-xs font-mono tracking-widest mb-3" style={{ color: "oklch(0.60 0.22 265)" }}>AI ASSISTANT</div>
              <h3 className="text-2xl font-bold text-white mb-3" style={{ fontFamily: "Sora, sans-serif" }}>
                Ask Anything About Your Team's Work
              </h3>
              <p className="text-sm leading-relaxed mb-6" style={{ color: "oklch(0.65 0.015 265)" }}>
                The built-in Gemini 2.0 Flash AI assistant reads live data from your connected Google Sheets.
                Ask about workloads, generate shift handover reports, query cases, or get daily summaries — all in natural language.
              </p>
              <div className="flex flex-wrap gap-2">
                {["📊 Daily Summary", "🔄 Shift Handover", "👥 Who's Working", "⚡ High Priority", "🎯 Passdown"].map((q) => (
                  <span
                    key={q}
                    className="text-xs px-3 py-1.5 rounded-full"
                    style={{
                      background: "oklch(0.60 0.22 265 / 12%)",
                      border: "1px solid oklch(0.60 0.22 265 / 20%)",
                      color: "oklch(0.75 0.15 265)",
                    }}
                  >
                    {q}
                  </span>
                ))}
              </div>
            </div>
            <div className="rounded-2xl overflow-hidden" style={{ boxShadow: "0 20px 60px oklch(0 0 0 / 40%)" }}>
              <img src={AI_MOCKUP} alt="AI Assistant interface" className="w-full" />
            </div>
          </div>
        </div>
      </section>

      {/* ── PHASES ── */}
      <section id="phases" className="py-24">
        <div className="container">
          <div className="text-center mb-16">
            <p className="text-xs font-mono tracking-widest mb-3" style={{ color: "oklch(0.60 0.22 265)" }}>ROADMAP</p>
            <h2 className="text-4xl font-bold text-white mb-4" style={{ fontFamily: "Sora, sans-serif" }}>
              Six Phases. Fully Shipped.
            </h2>
            <p className="text-base max-w-xl mx-auto" style={{ color: "oklch(0.65 0.015 265)" }}>
              Every phase is already implemented and ready to use. No roadmap items — this is the complete build.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {phases.map((p) => (
              <PhaseBadge key={p.phase} {...p} />
            ))}
          </div>
        </div>
      </section>

      {/* ── DEPLOY ── */}
      <section id="deploy" className="py-24" style={{ background: "oklch(0.09 0.016 265)" }}>
        <div className="container">
          <div className="text-center mb-16">
            <p className="text-xs font-mono tracking-widest mb-3" style={{ color: "oklch(0.60 0.22 265)" }}>DEPLOYMENT</p>
            <h2 className="text-4xl font-bold text-white mb-4" style={{ fontFamily: "Sora, sans-serif" }}>
              Up and Running in 6 Steps
            </h2>
            <p className="text-base max-w-xl mx-auto" style={{ color: "oklch(0.65 0.015 265)" }}>
              No servers. No databases. No DevOps. Just Google Apps Script and a spreadsheet.
            </p>
          </div>

          <div className="max-w-2xl mx-auto space-y-3">
            {[
              { n: "01", title: "Create an Apps Script project", desc: "Go to script.google.com → New Project → paste Code.gs, Index.html, Script.html, Styles.html" },
              { n: "02", title: "Set your Tracker Sheet ID", desc: "Replace YOUR_TRACKER_SHEET_ID in Code.gs with your team's Google Sheet ID" },
              { n: "03", title: "Configure the admin list", desc: "Add your team lead's email to the ADMINS array in Code.gs" },
              { n: "04", title: "Add your Gemini API key", desc: "Project Settings → Script Properties → add AI_API_KEY with your Gemini 2.0 Flash key" },
              { n: "05", title: "Deploy as a Web App", desc: "Deploy → New Deployment → Web App → Execute as Me → Anyone in your org → Deploy" },
              { n: "06", title: "Share the URL", desc: "Copy the deployment URL and share it with your team. That's your portal." },
            ].map((step, i) => {
              const { ref, inView } = useInView();
              return (
                <div
                  key={step.n}
                  ref={ref}
                  style={{
                    opacity: inView ? 1 : 0,
                    transform: inView ? "translateX(0)" : "translateX(-20px)",
                    transition: `opacity 0.5s ease ${i * 80}ms, transform 0.5s ease ${i * 80}ms`,
                  }}
                  className="glass-card rounded-xl p-5 flex gap-4 items-start hover:border-indigo-500/20 transition-all"
                >
                  <span
                    className="text-xs font-mono font-bold shrink-0 w-8 h-8 rounded-lg flex items-center justify-center"
                    style={{
                      background: "oklch(0.60 0.22 265 / 15%)",
                      color: "oklch(0.70 0.20 265)",
                      border: "1px solid oklch(0.60 0.22 265 / 25%)",
                    }}
                  >
                    {step.n}
                  </span>
                  <div>
                    <h4 className="font-semibold text-white text-sm mb-1" style={{ fontFamily: "Sora, sans-serif" }}>{step.title}</h4>
                    <p className="text-xs leading-relaxed" style={{ color: "oklch(0.60 0.015 265)" }}>{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Config reference */}
          <div className="mt-12 glass-card rounded-2xl p-8 max-w-2xl mx-auto">
            <h3 className="font-semibold text-white mb-4 text-center" style={{ fontFamily: "Sora, sans-serif" }}>
              Script Properties Reference
            </h3>
            <div className="space-y-3">
              {[
                { key: "AI_API_KEY", desc: "Gemini 2.0 Flash API key — get one free at aistudio.google.com", req: true },
                { key: "AI_ENGINE", desc: '"gemini" (default) or "manus"', req: false },
                { key: "MANUS_API_KEY", desc: "Only needed if AI_ENGINE is set to manus", req: false },
              ].map((p) => (
                <div key={p.key} className="flex items-start gap-3 text-sm" style={{ borderBottom: "1px solid oklch(1 0 0 / 5%)", paddingBottom: "0.75rem" }}>
                  <code
                    className="text-xs px-2 py-1 rounded shrink-0"
                    style={{ background: "oklch(0.60 0.22 265 / 12%)", color: "oklch(0.75 0.18 265)", fontFamily: "monospace" }}
                  >
                    {p.key}
                  </code>
                  <span className="text-xs" style={{ color: "oklch(0.65 0.012 265)" }}>{p.desc}</span>
                  <span className="ml-auto text-xs shrink-0" style={{ color: p.req ? "oklch(0.70 0.18 150)" : "oklch(0.50 0.015 265)" }}>
                    {p.req ? "Required" : "Optional"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="py-24 relative overflow-hidden">
        <div
          className="absolute inset-0"
          style={{ background: "radial-gradient(ellipse 80% 60% at 50% 50%, oklch(0.60 0.22 265 / 12%) 0%, transparent 70%)" }}
        />
        <div className="container relative z-10 text-center">
          <h2 className="text-4xl lg:text-5xl font-bold text-white mb-6" style={{ fontFamily: "Sora, sans-serif" }}>
            Ready to Deploy to Your Team?
          </h2>
          <p className="text-lg mb-10 max-w-lg mx-auto" style={{ color: "oklch(0.65 0.015 265)" }}>
            The code is ready. The docs are written. All you need is a Google Sheet and 15 minutes.
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <a
              href="#deploy"
              className="px-8 py-4 rounded-xl font-semibold text-white text-lg transition-all duration-200 hover:opacity-90 hover:-translate-y-1"
              style={{
                background: "linear-gradient(135deg, oklch(0.60 0.22 265), oklch(0.55 0.20 200))",
                boxShadow: "0 12px 40px oklch(0.60 0.22 265 / 35%)",
              }}
            >
              Deploy Now →
            </a>
            <a
              href="#how-it-works"
              className="px-8 py-4 rounded-xl font-medium text-lg transition-all duration-200 hover:-translate-y-1"
              style={{
                background: "oklch(1 0 0 / 5%)",
                border: "1px solid oklch(1 0 0 / 12%)",
                color: "oklch(0.80 0.008 265)",
              }}
            >
              Learn More
            </a>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer
        className="py-10 text-center text-sm"
        style={{
          borderTop: "1px solid oklch(1 0 0 / 6%)",
          color: "oklch(0.45 0.015 265)",
        }}
      >
        <div className="container">
          <p>Team Operations Portal — Built on Google Apps Script · Powered by Gemini 2.0 Flash</p>
          <p className="mt-1 text-xs" style={{ color: "oklch(0.35 0.012 265)" }}>
            Zero infrastructure · Zero code changes to manage apps · Deployable to any team
          </p>
        </div>
      </footer>
    </div>
  );
}
