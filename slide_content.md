# Team Operations Portal — Presentation Slides

**Theme:** Dark navy, indigo/cyan accents, glass morphism cards. Professional and polished.
**Audience:** Team leads, operations managers, and leadership considering adopting the portal for their team.
**Tone:** Confident, practical, results-focused. No fluff.

---

## Slide 1 — Title Slide

**Title:** Team Operations Portal
**Subtitle:** One Hub. Every Tool. Any Team.
**Tagline:** A zero-infrastructure operations hub built on Google Apps Script — deployable to any team in under 15 minutes.
**Visual note:** Dark navy background with subtle indigo glow. Portal logo (⚡) prominent. Minimal text.

---

## Slide 2 — The Problem Every Ops Team Faces

**Heading:** Your team's tools are scattered. Finding the right one wastes time every day.

**Body:**
Teams accumulate tools over time — dashboards, trackers, bots, reporting apps — but they live in bookmarks, Slack messages, and email threads. New team members spend days hunting for the right links. Tools go stale and nobody knows. There is no single source of truth.

**Key points:**
- Average ops team uses 8–15 internal tools
- New hires spend up to 2 days in their first week just finding the right links
- Broken or outdated tool links are discovered only when something goes wrong
- No visibility into which tools are actually being used

**Visual note:** Split layout — left side shows a chaotic list of bookmarks/links, right side shows the clean portal grid.

---

## Slide 3 — Introducing the Team Operations Portal

**Heading:** One URL replaces every bookmark, Slack pin, and email thread.

**Body:**
The Team Operations Portal is a dark-themed, fully-featured web app that serves as the single entry point for all your team's tools. It reads your app catalog directly from a Google Sheet — add a row and the app appears, delete a row and it's gone. No code changes. No redeployment. No engineering tickets.

**Key points:**
- Single URL for your entire team's tool catalog
- Reads live from a Google Sheet — zero-code app management
- Deployed as a Google Apps Script web app — no servers, no databases
- Works for any team: operations, investigations, training, analytics, security

**Visual note:** Full-width portal mockup screenshot with the floating "Live — reads from Google Sheets" badge.

---

## Slide 4 — Zero-Code App Management Changes Everything

**Heading:** Adding a new tool takes 30 seconds — not an engineering sprint.

**Body:**
The portal's core innovation is its spreadsheet-driven catalog. The Google Sheet is the database. Every row is an app card. The portal reads it on every page load, so changes are instant. Team leads own the catalog without touching code.

**How it works (3-step flow):**
1. **Open the Google Sheet** → Add a new row with the app name, URL, category, and description
2. **Refresh the portal** → The new app card appears automatically
3. **Done** — no deployments, no PRs, no waiting

**Columns supported:** Project Name, Dashboard Link, Status, Description, Icon, Category, Color, Tags, Owner, Script Link

**Visual note:** Simple 3-step flow diagram with Google Sheets icon → arrow → portal card grid.

---

## Slide 5 — Six Feature Phases, Fully Shipped

**Heading:** Every feature is live — this is not a roadmap, it's a complete build.

**Feature phases (2-column layout):**

| Phase | What It Delivers |
|-------|-----------------|
| Phase 1 — User Experience | Recently Used, Usage Analytics, Ctrl+K Search, Sort Options, Light/Dark Mode |
| Phase 2 — Enhanced Cards | Health Check Indicators, Last Updated, App Owner, Star Ratings, NEW Badge |
| Phase 3 — Announcements | System Banners, Maintenance Alerts, What's New Feed, Push Notifications |
| Phase 4 — Team Features | Team Directory, Shift Handoff Notes, On-Call Display, Quick Links |
| Phase 5 — Advanced Search | Search History, AI Suggestions, Deep Search, Voice Search |
| Phase 6 — Admin Features | Admin Panel, Usage Dashboard, Broken Link Detector, App Request System |

**Visual note:** 6 cards in a 2×3 bento grid, each with a phase number badge and icon.

---

## Slide 6 — The AI Assistant Turns Data Into Decisions

**Heading:** Ask "who has the most cases today?" and get an answer in seconds.

**Body:**
The built-in AI assistant is powered by Gemini 2.0 Flash and reads live data from your connected Google Sheets. It understands natural language questions about workloads, schedules, and cases — and responds with structured, actionable summaries. No SQL. No pivot tables. Just ask.

**What you can ask:**
- "Generate a daily operations summary"
- "Who is working today across all regions?"
- "Show all high-priority cases"
- "Generate a shift handover report"
- "Who has the most cases right now?"
- "What are the SLA products for EMEA?"

**Quick-action buttons** in the chat panel let users trigger common queries with one click.

**Visual note:** AI chat panel mockup on the right, bullet list of example queries on the left.

---

## Slide 7 — Deploying to a New Team Takes 15 Minutes

**Heading:** From zero to live portal in 6 steps — no DevOps required.

**Steps:**
1. **Create an Apps Script project** at script.google.com — paste in the 4 files
2. **Set your Tracker Sheet ID** — replace the placeholder in Code.gs with your team's sheet
3. **Configure the admin list** — add your team lead's email to the ADMINS array
4. **Add your Gemini API key** — free from aistudio.google.com, added to Script Properties
5. **Deploy as a Web App** — Execute as Me, access for anyone in your org
6. **Share the URL** — one link, shared once, used forever

**What you need:**
- A Google account
- A Google Sheet with your app catalog
- A Gemini API key (free tier available)
- 15 minutes

**Visual note:** Numbered step list with icons, clean and scannable.

---

## Slide 8 — Built for Any Team, Not Just One

**Heading:** The same codebase powers portals for operations, training, analytics, and beyond.

**Body:**
The portal was originally built for an intelligence and investigations team. It has since been generalized — all team-specific references removed — so any team can deploy it with their own branding, categories, and app catalog. The APP_META object in Code.gs lets you define custom icons, colors, and descriptions per app.

**Customization options:**
- **Portal title** — rename to anything (e.g., "Sales Ops Portal", "Trust & Safety Hub")
- **Categories** — define your own filter groups in the spreadsheet
- **App metadata** — icons, colors, descriptions, tags all configurable
- **Timezones** — set the three clocks to your team's key locations
- **Admin access** — configure which email addresses see the admin panel
- **AI context** — connect your own case management or schedule sheets

**Visual note:** Three side-by-side portal cards showing different team names and color schemes.

---

## Slide 9 — Why Google Apps Script Is the Right Platform

**Heading:** Zero infrastructure means zero maintenance burden on your team.

**Comparison table:**

| | Team Operations Portal | Custom Web App | SaaS Tool |
|---|---|---|---|
| Infrastructure | None (Google-hosted) | Servers, DBs, CI/CD | Vendor-managed |
| Deployment | 15 minutes | Days to weeks | Hours + procurement |
| Cost | Free (GAS free tier) | Hosting + dev time | Per-seat licensing |
| Data control | Your Google Drive | Your servers | Vendor's servers |
| Customization | Full (edit the code) | Full | Limited |
| Maintenance | Minimal | High | Vendor-dependent |

**Visual note:** Clean comparison table with green checkmarks for the portal column.

---

## Slide 10 — Get Started Today

**Heading:** Your team's portal is one Google Sheet and 15 minutes away.

**Three paths forward:**

1. **Deploy it yourself** — All files are ready. Follow the 6-step guide. Share the URL with your team.
2. **Request a deployment** — Reach out to have the portal set up for your team with your branding and app catalog.
3. **Customize and extend** — Fork the codebase, add your own phases, connect your own data sources.

**What's included:**
- Code.gs (server-side logic, 1,400+ lines)
- Index.html (portal layout and UI)
- Script.html (client-side JavaScript)
- Styles.html (dark theme CSS)
- README.md and SETUP_GUIDE.md

**Closing line:** One portal. Every tool. Any team. ⚡

**Visual note:** Clean CTA layout with the three paths as cards, portal logo prominent.
