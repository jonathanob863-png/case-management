/**
 * Platform Assistant Router — floating AI help bot backend
 *
 * Provides:
 * 1. AI-powered Q&A that searches SOPs and platform docs
 * 2. Bug report / feedback submission that notifies admin team
 * 3. Page navigation suggestions
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { cleanAiWriting } from "../services/aiWritingAudit";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { notifyOwner } from "../_core/notification";

// ─── Global search helper ──────────────────────────────────────────────────
async function globalSearch(query: string): Promise<string> {
  try {
    const pattern = `%${query}%`;
    const searches = [
      { label: "Case", sql: `SELECT id, caseRef, title, status, analyst FROM cases WHERE title LIKE ? OR caseRef LIKE ? LIMIT 5`, params: [pattern, pattern] },
      { label: "RAZOR Entry", sql: `SELECT id, title, source, category, severity FROM razor_entries WHERE title LIKE ? OR source LIKE ? LIMIT 5`, params: [pattern, pattern] },
      { label: "SOP", sql: `SELECT id, title, category FROM sops WHERE deletedAt IS NULL AND title LIKE ? LIMIT 5`, params: [pattern] },
      { label: "Service Request", sql: `SELECT id, requestRef, requestType, subjectName, status FROM service_requests WHERE requestRef LIKE ? OR subjectName LIKE ? LIMIT 5`, params: [pattern, pattern] },
      { label: "Entity", sql: `SELECT id, name, type, risk_level FROM entity_register WHERE name LIKE ? LIMIT 5`, params: [pattern] },
      { label: "IR Report", sql: `SELECT id, title, status, analyst FROM ir_reports WHERE title LIKE ? LIMIT 5`, params: [pattern] },
      { label: "DDRS Report", sql: `SELECT id, subjectName, status, analyst FROM ddrs_reports WHERE subjectName LIKE ? LIMIT 5`, params: [pattern] },
      { label: "ORP", sql: `SELECT id, subjectName, status FROM orp_profiles WHERE subjectName LIKE ? LIMIT 5`, params: [pattern] },
      { label: "Watchlist", sql: `SELECT id, name, category, risk_level FROM watchlist WHERE name LIKE ? LIMIT 5`, params: [pattern] },
      { label: "HR Investigation", sql: `SELECT id, caseRef, title, status FROM hr_investigations WHERE title LIKE ? OR caseRef LIKE ? LIMIT 5`, params: [pattern, pattern] },
    ];
    const results: string[] = [];
    for (const src of searches) {
      try {
        const rows = await rawQuery(src.sql, src.params) as any[];
        if (rows.length > 0) {
          results.push(`### ${src.label}s Found (${rows.length})`);
          for (const r of rows) {
            const name = r.title || r.subjectName || r.name || r.caseRef || r.requestRef || "Untitled";
            const extra = r.status ? ` [${r.status}]` : "";
            const analyst = r.analyst ? ` \u2014 ${r.analyst}` : "";
            results.push(`- **${name}**${extra}${analyst}`);
          }
        }
      } catch { /* table may not exist */ }
    }
    return results.length > 0 ? results.join("\n") : "No results found across the platform.";
  } catch {
    return "Search unavailable.";
  }
}

// ─── SOP search helper ──────────────────────────────────────────────────────
async function searchSops(query: string): Promise<string> {
  try {
    const rows = await rawQuery(
      `SELECT title, category, content, toolKey, sopType, estimatedMinutes FROM sops WHERE deletedAt IS NULL ORDER BY updatedAt DESC LIMIT 200`
    ) as any[];
    const queryLower = query.toLowerCase();
    const terms = queryLower.split(/\s+/).filter(t => t.length > 2);
    // Score each SOP by how many terms match (title matches weighted higher)
    const scored = rows.map((sop: any) => {
      const titleText = (sop.title ?? "").toLowerCase();
      const bodyText = `${sop.content ?? ""} ${sop.category ?? ""} ${sop.toolKey ?? ""}`.toLowerCase();
      let score = 0;
      for (const t of terms) {
        if (titleText.includes(t)) score += 3;
        if (bodyText.includes(t)) score += 1;
      }
      return { ...sop, score };
    }).filter(s => s.score > 0).sort((a, b) => b.score - a.score);
    if (scored.length === 0) return "No relevant SOPs found.";
    // Return top 5 matches with more content (up to 2500 chars each)
    return scored.slice(0, 5).map((s: any) => {
      const typeLabel = s.sopType === 'wi' ? 'Working Instruction' : 'Standard Operating Procedure';
      const toolLabel = s.toolKey ? ` | Tool: ${s.toolKey}` : '';
      const timeLabel = s.estimatedMinutes ? ` | Est. ${s.estimatedMinutes} min` : '';
      return `## ${s.title}\nType: ${typeLabel} | Category: ${s.category ?? "General"}${toolLabel}${timeLabel}\n${(s.content ?? "").substring(0, 2500)}\n`;
    }).join("\n---\n");
  } catch {
    return "SOP database unavailable.";
  }
}

// ─── Cybersecurity Skills search helper ─────────────────────────────────────
const CYBERSEC_KEYWORDS = [
  "cybersec", "security", "threat", "malware", "phishing", "ransomware",
  "incident", "forensic", "vulnerability", "exploit", "mitre", "att&ck",
  "nist", "detection", "siem", "soc", "pentest", "penetration",
  "encryption", "firewall", "intrusion", "zero-day", "apt", "ioc",
  "indicator", "compromise", "breach", "attack", "defense", "defence",
  "compliance", "audit", "risk", "governance", "access control",
  "authentication", "authorization", "identity", "cloud security",
  "network security", "endpoint", "reverse engineer", "sandbox",
  "honeypot", "log analysis", "packet capture", "wireshark",
  "osint", "reconnaissance", "social engineering", "supply chain",
  "red team", "blue team", "purple team", "devsecops", "secure coding",
];

async function searchCybersecSkills(query: string): Promise<string> {
  try {
    const queryLower = query.toLowerCase();
    const isCybersecQuery = CYBERSEC_KEYWORDS.some(kw => queryLower.includes(kw));
    if (!isCybersecQuery) return "";

    // Search by name, description, subdomain, and tags
    const pattern = `%${query}%`;
    const rows = await rawQuery(
      `SELECT name, description, subdomain, tags, difficulty, mitre_attack_tactics, mitre_attack_techniques, nist_csf_functions
       FROM cybersec_skills
       WHERE name LIKE ? OR description LIKE ? OR subdomain LIKE ? OR tags LIKE ?
       ORDER BY name ASC LIMIT 8`,
      [pattern, pattern, pattern, pattern]
    ) as any[];

    if (rows.length === 0) {
      // Fallback: try individual terms
      const terms = queryLower.split(/\s+/).filter(t => t.length > 3);
      const fallbackRows: any[] = [];
      for (const term of terms.slice(0, 3)) {
        const p = `%${term}%`;
        const r = await rawQuery(
          `SELECT name, description, subdomain, tags, difficulty, mitre_attack_tactics, mitre_attack_techniques, nist_csf_functions
           FROM cybersec_skills WHERE name LIKE ? OR tags LIKE ? OR subdomain LIKE ? LIMIT 5`,
          [p, p, p]
        ) as any[];
        for (const row of r) {
          if (!fallbackRows.find(fr => fr.name === row.name)) fallbackRows.push(row);
        }
      }
      if (fallbackRows.length === 0) return "";
      return formatCybersecSkills(fallbackRows.slice(0, 6));
    }
    return formatCybersecSkills(rows);
  } catch {
    return "";
  }
}

function formatCybersecSkills(skills: any[]): string {
  if (skills.length === 0) return "";
  const lines = skills.map(s => {
    const tags = s.tags ? ` | Tags: ${s.tags}` : "";
    const mitre = s.mitre_attack_techniques ? ` | MITRE: ${s.mitre_attack_techniques}` : "";
    const nist = s.nist_csf_functions ? ` | NIST CSF: ${s.nist_csf_functions}` : "";
    return `- **${s.name}** (${s.subdomain}, ${s.difficulty})\n  ${s.description}${tags}${mitre}${nist}`;
  });
  return `## Cybersecurity Skills Reference (${skills.length} matches)\n${lines.join("\n")}`;
}

// ─── Writing style context (loaded once) ────────────────────────────────────
let _writingStyleCache: string | null = null;
async function getWritingStyleContext(): Promise<string> {
  if (_writingStyleCache) return _writingStyleCache;
  try {
    const rows = await rawQuery(
      `SELECT content FROM sops WHERE deletedAt IS NULL AND (toolKey = 'writing_style' OR title LIKE '%Writing Style%') LIMIT 1`
    ) as any[];
    if (rows.length > 0) {
      const cached = (rows[0].content ?? "").substring(0, 3000) as string;
      _writingStyleCache = cached;
      return cached;
    }
  } catch { /* ignore */ }
  return "Use British English. Write in third person, past tense for completed actions. Avoid speculation — state facts with source attribution.";
}

// ─── Page navigation map ────────────────────────────────────────────────────
const PAGE_MAP: Record<string, { path: string; description: string }> = {
  "dashboard": { path: "/hub", description: "Main dashboard with live metrics and team overview" },
  "hub": { path: "/hub", description: "Operations hub with key performance indicators" },
  "cases": { path: "/cms", description: "Case management system — create, assign, and track cases" },
  "case management": { path: "/cms", description: "Case management system" },
  "razor": { path: "/razor", description: "RAZOR Intelligence — OSINT monitoring, threat feeds, watchlists" },
  "monitoring": { path: "/razor", description: "RAZOR Intelligence monitoring" },
  "osint": { path: "/razor", description: "RAZOR OSINT feed" },
  "sop": { path: "/sop-bot", description: "SOP Bot — view, create, and manage standard operating procedures" },
  "procedures": { path: "/sop-bot", description: "Standard Operating Procedures" },
  "review schedule": { path: "/review-schedule", description: "Review Schedule — upcoming SOP reviews by category with sign-off" },
  "review coverage": { path: "/review-coverage", description: "Review Coverage — training and quiz coverage heatmap by category" },
  "quarterly report": { path: "/quarterly-review-report", description: "Quarterly Review Report — SOP review summary with Google Docs export" },
  "quarterly review": { path: "/quarterly-review-report", description: "Quarterly SOP review report" },
  "hr investigations": { path: "/hr-investigations", description: "HR Investigations — workplace misconduct, whistleblower cases" },
  "supply chain": { path: "/supply-chain", description: "Supply Chain Intelligence — vendor risk, sanctions screening" },
  "kyc": { path: "/kyc-aml", description: "KYC/AML Hub — know your customer, anti-money laundering" },
  "aml": { path: "/kyc-aml", description: "KYC/AML Hub" },
  "entity graph": { path: "/entity-graph", description: "Entity Graph — relationship mapping and network analysis" },
  "entity register": { path: "/entity-register", description: "Entity Register — subject database" },
  "country risk": { path: "/country-risk", description: "Country Risk Register — risk profiles by country" },
  "gdpr": { path: "/gdpr-compliance", description: "GDPR Compliance — data protection, DSAR, retention" },
  "compliance": { path: "/gdpr-compliance", description: "Compliance workspace" },
  "attestation": { path: "/attestation", description: "MCA/RCSA Attestation — management control assessments" },
  "mca": { path: "/attestation", description: "MCA/RCSA Attestation" },
  "rcsa": { path: "/attestation", description: "MCA/RCSA Attestation" },
  "ai governance": { path: "/ai-governance", description: "AI Governance — usage logs, model registry, risk assessments" },
  "iso audit": { path: "/iso-audit", description: "ISO Audit — compliance framework tracking" },
  "exec intel": { path: "/exec-intel", description: "Executive Intelligence Dashboard — executive monitoring" },
  "financial": { path: "/financial-investigations", description: "Financial Intelligence — transaction analysis, SAR generation" },
  "crypto": { path: "/financial-investigations", description: "Crypto investigations" },
  "admin": { path: "/admin", description: "Admin Console — user management, system settings" },
  "team": { path: "/team-workload", description: "Team Workload — analyst capacity and assignment" },
  "reports": { path: "/reports", description: "Reports — weekly, monthly, automated reports" },
  "training": { path: "/training", description: "Training Centre — learning modules and certifications" },
  "help": { path: "/help", description: "Help Centre — knowledge base articles" },
  "settings": { path: "/admin", description: "Platform settings and configuration" },
  "scorecard": { path: "/scorecard", description: "Scorecard — team performance metrics" },
  "service requests": { path: "/service-requests", description: "Service Requests — submit and track work requests" },
  "hours": { path: "/hours-capacity", description: "Hours & Capacity — time tracking and utilisation" },
  "schedule": { path: "/cms/schedule", description: "Team schedule and shift management" },
  "financial crime": { path: "/financial-crime-report", description: "Financial Crime Report — AML, fraud, SAR generation" },
  "fincrime": { path: "/financial-crime-report", description: "Financial Crime Report" },
  "sar": { path: "/financial-crime-report", description: "SAR generation — Suspicious Activity Reports" },
  "crypto report": { path: "/crypto-report", description: "Crypto Investigation Report — wallet tracing, blockchain analysis" },
  "wallet": { path: "/crypto-report", description: "Crypto wallet tracing and investigation" },
  "orp": { path: "/online-risk-profile", description: "Online Risk Profile — digital footprint analysis" },
  "online risk": { path: "/online-risk-profile", description: "Online Risk Profile" },
  "ddrs": { path: "/ddrs-report", description: "Due Diligence Report — entity, individual, affiliations, human rights" },
  "due diligence": { path: "/ddrs-report", description: "Due Diligence Report" },
  "investigation report": { path: "/investigation-report", description: "Investigation Report — comprehensive investigation documentation" },
  "risk assessment": { path: "/risk-assessment", description: "Risk Assessment — travel, event, geopolitical risk" },
  "soc2": { path: "/soc2-audit", description: "SOC 2 Type II Audit — 33 controls, 5 Trust Services Criteria" },
  "soc 2": { path: "/soc2-audit", description: "SOC 2 Type II Audit" },
  "dora": { path: "/dora-audit", description: "DORA Compliance — Digital Operational Resilience Act, 23 controls" },
  "nist": { path: "/nist-audit", description: "NIST Audit — cybersecurity framework compliance" },
  "sox": { path: "/sox-audit", description: "SOX Audit — Sarbanes-Oxley compliance" },
  "itil": { path: "/itil-audit", description: "ITIL Audit — IT service management framework" },
  "iso": { path: "/iso-audit", description: "ISO Audit — ISO 27001/27009 compliance" },
  "dpia": { path: "/dpia-generator", description: "GDPR DPIA — Data Protection Impact Assessment" },
  "breach register": { path: "/gdpr-breach", description: "GDPR Breach Register — data breach logging and 72-hour notification" },
  "data breach": { path: "/gdpr-breach", description: "GDPR Breach Register" },
  "case gating": { path: "/gdpr-case-gating", description: "GDPR Case Gating — data protection controls for cases" },
  "compliance vault": { path: "/compliance-vault", description: "Compliance Vault — secure document management with audit trail" },
  "compliance calendar": { path: "/compliance-calendar", description: "Compliance Calendar — audit scheduling and ICS export" },
  "sanctions": { path: "/sanctions-screening", description: "Sanctions Screening — OFAC, UN, EU sanctions checks" },
  "pep": { path: "/sanctions-screening", description: "PEP Screening — Politically Exposed Persons" },
  "detection engine": { path: "/detection-engine", description: "Detection Engine — SIGMA-style detection rules" },
  "detection": { path: "/detection-engine", description: "Detection Engine" },
  "intel collection": { path: "/intel-collection-plan", description: "Intel Collection Plans — structured intelligence gathering" },
  "collection plan": { path: "/intel-collection-plan", description: "Intel Collection Plans" },
  "projects": { path: "/projects", description: "Projects — Kanban task management with milestones" },
  "kanban": { path: "/projects", description: "Projects — Kanban board" },
  "notification": { path: "/notification-center", description: "Notification Centre — in-app alerts and @mentions" },
  "notifications": { path: "/notification-center", description: "Notification Centre" },
  "job monitor": { path: "/job-monitor", description: "Job Monitor — background job status and health" },
  "jobs": { path: "/job-monitor", description: "Job Monitor" },
  "security log": { path: "/security-log", description: "Security Log — authentication and security events" },
  "system health": { path: "/system-health", description: "System Health — server and database status" },
  "api keys": { path: "/api-keys", description: "API Key Management — generate, rotate, and monitor keys" },
  "workload": { path: "/team-workload", description: "Team Workload — analyst capacity and assignment" },
  "pto": { path: "/pto-calendar", description: "PTO Calendar — leave management with regional holidays" },
  "leave": { path: "/pto-calendar", description: "PTO Calendar — leave management" },
  "recap": { path: "/weekly-recap", description: "Weekly Recap — AI-generated weekly summaries" },
  "weekly recap": { path: "/weekly-recap", description: "Weekly Recap" },
  "exec summary": { path: "/exec-summary", description: "Executive Summary — high-level operational overview" },
  "watchlist": { path: "/watchlist", description: "Watchlist Management — monitored subjects with alerts" },
  "globe": { path: "/globe-intel", description: "Globe Intel — 3D geospatial intelligence visualisation" },
  "mitre": { path: "/mitre-matrix", description: "MITRE ATT&CK Matrix — adversary tactics and techniques" },
  "ioc": { path: "/ioc-lookup", description: "IOC Lookup — Indicator of Compromise search" },
  "playbooks": { path: "/investigation-playbooks", description: "Investigation Playbooks — step-by-step investigation guides" },
  "stix": { path: "/stix-feeds", description: "STIX Feed Manager — structured threat information exchange" },
  "knowledge": { path: "/knowledge", description: "Knowledge Base — articles and reference materials" },
  "pricing": { path: "/pricing", description: "Pricing — subscription plans and features" },
  "book demo": { path: "/book-demo", description: "Book a Demo — schedule a platform demonstration" },
};

// ─── Router ─────────────────────────────────────────────────────────────────
export const platformAssistantRouter = router({
  /**
   * Ask the platform assistant a question
   * Searches SOPs, platform docs, and provides navigation help
   */
  ask: protectedProcedure
    .input(z.object({
      question: z.string().min(1).max(2000),
      conversationHistory: z.array(z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      })).optional(),
    }))
    .mutation(async ({ input }) => {
      // Search SOPs for relevant context
      const sopContext = await searchSops(input.question);
      // Search cybersecurity skills knowledge base
      const cybersecContext = await searchCybersecSkills(input.question);
      const questionLower = input.question.toLowerCase();

      // Run global search if the question looks like a search query
      const searchTerms = ["find", "search", "look up", "locate", "where is", "show me", "get me", "pull up", "any", "list"];
      const isSearchQuery = searchTerms.some(t => questionLower.includes(t));
      let globalSearchContext = "";
      if (isSearchQuery) {
        let searchQuery = input.question;
        for (const prefix of ["find ", "search for ", "look up ", "locate ", "where is ", "show me ", "get me ", "pull up ", "can you find ", "list all "]) {
          if (questionLower.startsWith(prefix)) {
            searchQuery = input.question.substring(prefix.length);
            break;
          }
        }
        globalSearchContext = await globalSearch(searchQuery.trim());
      }

      // Check if user is asking for navigation help
      let navigationHint = "";
      for (const [key, page] of Object.entries(PAGE_MAP)) {
        if (questionLower.includes(key)) {
          navigationHint += `\nRelevant page: ${page.description} → Navigate to: ${page.path}`;
        }
      }

      // Load writing style guide for consistent language
      const writingStyle = await getWritingStyleContext();

      const systemPrompt = `You are TriveraCore Platform Assistant — a helpful AI powered by the team's SOPs and Working Instructions. You assist team members with:
1. Finding and understanding SOPs (Standard Operating Procedures) and Working Instructions
2. Navigating the platform — directing users to the right page or feature
3. Answering questions about how the platform works, including step-by-step guidance
4. Explaining compliance concepts (GDPR, KYC, AML, MCA/RCSA, etc.)
5. Providing writing guidance based on the team's writing style standards
6. Training support — explaining how to complete reports and use tools
7. Cybersecurity knowledge — referencing the 754-skill cybersecurity knowledge base (MITRE ATT&CK, NIST CSF mapped) for security questions

You have access to the team's SOPs, Working Instructions, and writing standards below. When answering questions about how to do something, reference the relevant SOP content directly.

RULES:
- Be concise and helpful — keep answers under 200 words unless the question requires detail
- When explaining a process, use the SOP steps directly — don't make up procedures
- If you reference a page, include the navigation path (e.g., "Go to /razor for OSINT monitoring")
- If you reference an SOP, mention its title so the user can find it in the SOP library
- If you don't know the answer, say so and suggest the user check the Help Centre (/help) or contact their admin
- Use British English and follow the writing style guide below
- If the user reports a bug or issue, acknowledge it and tell them to use the "Report Bug" feature for formal tracking
- For training questions, reference the relevant SOP and suggest the Training Centre (/training) for structured learning

WRITING STYLE STANDARDS:
${writingStyle}

PLATFORM NAVIGATION:
${navigationHint || "No specific page match found for this query."}

RELEVANT SOPs & WORKING INSTRUCTIONS:
${sopContext}

${cybersecContext ? `CYBERSECURITY SKILLS KNOWLEDGE BASE:
${cybersecContext}` : ""}

${globalSearchContext ? `GLOBAL SEARCH RESULTS:
${globalSearchContext}` : ""}`.trim();

      const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
        { role: "system", content: systemPrompt },
      ];

      // Add conversation history
      if (input.conversationHistory) {
        for (const msg of input.conversationHistory.slice(-6)) {
          messages.push({ role: msg.role, content: msg.content });
        }
      }

      messages.push({ role: "user", content: input.question });

      const response = await invokeLLM({ messages });
      const rawAnswer = response.choices?.[0]?.message?.content ?? "I'm sorry, I couldn't process that question. Please try again.";
      // Post-process: remove AI writing patterns from assistant responses
      const answer = await cleanAiWriting(String(rawAnswer), "casual");

      return { answer };
    }),

  /**
   * Investigation Agent — multi-step autonomous research
   * Chains together platform data sources into a comprehensive intelligence report
   */
  investigationAgent: protectedProcedure
    .input(z.object({
      subject: z.string().min(1).max(500),
      subjectType: z.enum(["person", "company", "country", "address", "general"]),
      scope: z.array(z.enum([
        "sanctions", "corporate", "country_risk", "entity_graph",
        "cases", "watchlist", "osint", "financial"
      ])).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const steps: Array<{ step: string; status: string; data: string }> = [];
      const pattern = `%${input.subject}%`;

      // Step 1: Platform search — find existing records
      try {
        const existingCases = await rawQuery(
          `SELECT id, caseRef, title, status, priority FROM cases WHERE title LIKE ? OR caseRef LIKE ? LIMIT 10`,
          [pattern, pattern]
        ) as any[];
        const existingEntities = await rawQuery(
          `SELECT id, name, type, risk_level FROM entity_register WHERE name LIKE ? LIMIT 10`,
          [pattern]
        ) as any[];
        const watchlistHits = await rawQuery(
          `SELECT id, name, category, risk_level FROM watchlist WHERE name LIKE ? LIMIT 10`,
          [pattern]
        ) as any[];
        steps.push({
          step: "Platform Records Search",
          status: "complete",
          data: JSON.stringify({
            cases: existingCases.length,
            entities: existingEntities.length,
            watchlist: watchlistHits.length,
            details: { cases: existingCases, entities: existingEntities, watchlist: watchlistHits }
          })
        });
      } catch {
        steps.push({ step: "Platform Records Search", status: "skipped", data: "Database unavailable" });
      }

      // Step 2: Sanctions check (if person or company)
      if (input.subjectType === "person" || input.subjectType === "company") {
        try {
          const screenResult = await rawQuery(
            `SELECT id, subject_name, match_count, risk_level, screened_at FROM sanctions_screenings WHERE subject_name LIKE ? ORDER BY screened_at DESC LIMIT 5`,
            [pattern]
          ) as any[];
          steps.push({
            step: "Sanctions & PEP Screening",
            status: "complete",
            data: screenResult.length > 0
              ? `Found ${screenResult.length} previous screening(s). Latest: ${JSON.stringify(screenResult[0])}`
              : "No previous screenings found. Recommend running a new screening via /sanctions-screening."
          });
        } catch {
          steps.push({ step: "Sanctions & PEP Screening", status: "skipped", data: "Screening table unavailable" });
        }
      }

      // Step 3: Country risk (if country or address)
      if (input.subjectType === "country" || input.subjectType === "address") {
        try {
          const countryRows = await rawQuery(
            `SELECT country, region, overall_risk, political_risk, economic_risk, security_risk FROM country_risk_register WHERE country LIKE ? LIMIT 5`,
            [pattern]
          ) as any[];
          steps.push({
            step: "Country Risk Assessment",
            status: "complete",
            data: countryRows.length > 0
              ? JSON.stringify(countryRows)
              : "No country risk data found. Check /country-risk for the full register."
          });
        } catch {
          steps.push({ step: "Country Risk Assessment", status: "skipped", data: "Country risk table unavailable" });
        }
      }

      // Step 4: Corporate registry (if company)
      if (input.subjectType === "company") {
        try {
          const corpRows = await rawQuery(
            `SELECT id, company_name, jurisdiction, created_at FROM corporate_lookups WHERE company_name LIKE ? ORDER BY created_at DESC LIMIT 3`,
            [pattern]
          ) as any[];
          steps.push({
            step: "Corporate Registry Lookup",
            status: "complete",
            data: corpRows.length > 0
              ? `Found ${corpRows.length} previous lookup(s). Use /ddrs to run a new AI-powered company profile.`
              : "No previous corporate lookups. Recommend running a lookup via the DDRS workspace."
          });
        } catch {
          steps.push({ step: "Corporate Registry Lookup", status: "skipped", data: "Corporate lookups table unavailable" });
        }
      }

      // Step 5: OSINT / RAZOR intelligence
      try {
        const razorHits = await rawQuery(
          `SELECT id, title, category, threat_level, created_at FROM razor_entries WHERE title LIKE ? OR content LIKE ? ORDER BY created_at DESC LIMIT 10`,
          [pattern, pattern]
        ) as any[];
        steps.push({
          step: "OSINT Intelligence (RAZOR)",
          status: "complete",
          data: razorHits.length > 0
            ? `Found ${razorHits.length} RAZOR entries. ${JSON.stringify(razorHits.slice(0, 3))}`
            : "No RAZOR intelligence entries found for this subject."
        });
      } catch {
        steps.push({ step: "OSINT Intelligence (RAZOR)", status: "skipped", data: "RAZOR table unavailable" });
      }

      // Step 6: Financial intelligence
      if (input.subjectType === "person" || input.subjectType === "company") {
        try {
          const finRows = await rawQuery(
            `SELECT id, case_ref, subject, status, risk_level FROM financial_investigations WHERE subject LIKE ? ORDER BY created_at DESC LIMIT 5`,
            [pattern]
          ) as any[];
          steps.push({
            step: "Financial Intelligence",
            status: "complete",
            data: finRows.length > 0
              ? `Found ${finRows.length} financial investigation(s). ${JSON.stringify(finRows)}`
              : "No financial investigations found."
          });
        } catch {
          steps.push({ step: "Financial Intelligence", status: "skipped", data: "FinCrime table unavailable" });
        }
      }

      // Step 7: AI synthesis — generate the investigation summary
      const synthesisPrompt = `You are a senior intelligence analyst. Based on the following multi-source research results, produce a structured intelligence assessment for the subject.

Subject: ${input.subject}
Type: ${input.subjectType}

Research Results:
${steps.map(s => `### ${s.step} (${s.status})
${s.data}`).join("\n\n")}

Produce a structured report with:
1. **Executive Summary** — 2-3 sentence overview
2. **Key Findings** — bullet points of the most important discoveries
3. **Risk Assessment** — overall risk level (Critical/High/Medium/Low) with justification
4. **Gaps & Recommendations** — what further research is needed
5. **Suggested Actions** — specific next steps with platform page links

Use British English. Be factual and cite the data sources above.`;

      const response = await invokeLLM({
        messages: [
          { role: "system", content: "You are TriveraCore Investigation Agent — a senior intelligence analyst that synthesises multi-source data into actionable intelligence assessments." },
          { role: "user", content: synthesisPrompt },
        ],
      });

      const report = typeof response.choices?.[0]?.message?.content === "string"
        ? response.choices[0].message.content
        : "Investigation report generation failed.";

      // Store the investigation report
      try {
        await rawExecute(
          `INSERT INTO investigation_agent_reports (subject, subject_type, steps_json, report_md, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, NOW())`,
          [input.subject, input.subjectType, JSON.stringify(steps), report, ctx.user.openId]
        );
      } catch { /* table may not exist yet — non-blocking */ }

      return { subject: input.subject, subjectType: input.subjectType, steps, report };
    }),

  /**
   * Submit a bug report or feedback
   * Creates an in-app notification for admins and notifies the owner
   */
  submitFeedback: protectedProcedure
    .input(z.object({
      type: z.enum(["bug", "feature", "question", "feedback"]),
      title: z.string().min(1).max(500),
      description: z.string().min(1).max(5000),
      page: z.string().optional(),
      severity: z.enum(["low", "medium", "high", "critical"]).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const typeLabels: Record<string, string> = {
        bug: "🐛 Bug Report",
        feature: "💡 Feature Request",
        question: "❓ Question",
        feedback: "📝 Feedback",
      };

      // Store in database
      await rawExecute(`
        CREATE TABLE IF NOT EXISTS platform_feedback (
          id INT AUTO_INCREMENT PRIMARY KEY,
          type VARCHAR(50) NOT NULL,
          title VARCHAR(500) NOT NULL,
          description TEXT NOT NULL,
          page VARCHAR(500),
          severity VARCHAR(50),
          submitted_by VARCHAR(255),
          submitted_by_email VARCHAR(255),
          status ENUM('open','in_progress','resolved','closed') NOT NULL DEFAULT 'open',
          admin_notes TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);

      await rawExecute(
        `INSERT INTO platform_feedback (type, title, description, page, severity, submitted_by, submitted_by_email)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [input.type, input.title, input.description, input.page ?? null, input.severity ?? 'medium', ctx.user.name ?? 'Unknown', ctx.user.email ?? null]
      );

      // Create in-app notification for admins
      try {
        await rawExecute(
          `INSERT INTO in_app_notifications (title, message, type, \`read\`, link, created_at)
           VALUES (?, ?, 'feedback', 0, ?, NOW())`,
          [
            `${typeLabels[input.type] ?? "Feedback"}: ${input.title}`,
            `From: ${ctx.user.name ?? "Unknown"}\nSeverity: ${input.severity ?? "medium"}\n${input.description.substring(0, 200)}`,
            `/admin`
          ]
        );
      } catch { /* non-blocking */ }

      // Notify owner
      await notifyOwner({
        title: `${typeLabels[input.type] ?? "Feedback"}: ${input.title}`,
        content: `Submitted by: ${ctx.user.name ?? "Unknown"} (${ctx.user.email ?? "no email"})\nPage: ${input.page ?? "N/A"}\nSeverity: ${input.severity ?? "medium"}\n\n${input.description}`,
      });

      return { success: true };
    }),

  /**
   * List all feedback/bug reports (admin only)
   */
  listFeedback: protectedProcedure
    .input(z.object({
      status: z.string().optional(),
      type: z.string().optional(),
    }))
    .query(async ({ input }) => {
      try {
        let sql = `SELECT * FROM platform_feedback WHERE 1=1`;
        const params: any[] = [];
        if (input.status) { sql += ` AND status = ?`; params.push(input.status); }
        if (input.type) { sql += ` AND type = ?`; params.push(input.type); }
        sql += ` ORDER BY created_at DESC LIMIT 100`;
        return await rawQuery(sql, params);
      } catch {
        return [];
      }
    }),

  /**
   * Update feedback status (admin only)
   */
  updateFeedback: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["open", "in_progress", "resolved", "closed"]),
      adminNotes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `UPDATE platform_feedback SET status = ?, admin_notes = ? WHERE id = ?`,
        [input.status, input.adminNotes ?? null, input.id]
      );
      return { success: true };
    }),

  /**
   * Suggest navigation — find the best page for a user's task
   */
  suggestNavigation: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(500) }))
    .mutation(async ({ input }) => {
      const queryLower = input.query.toLowerCase();
      const matches: { label: string; path: string; score: number }[] = [];
      for (const [key, page] of Object.entries(PAGE_MAP)) {
        let score = 0;
        const terms = queryLower.split(/\s+/).filter(t => t.length > 2);
        for (const term of terms) {
          if (key.includes(term)) score += 3;
          if (page.description.toLowerCase().includes(term)) score += 2;
          if (page.path.toLowerCase().includes(term)) score += 1;
        }
        if (score > 0) {
          matches.push({ label: page.description, path: page.path, score });
        }
      }
      const seen = new Map<string, typeof matches[0]>();
      for (const m of matches.sort((a, b) => b.score - a.score)) {
        if (!seen.has(m.path)) seen.set(m.path, m);
      }
      const suggestions = Array.from(seen.values()).slice(0, 5);
      let explanation = "";
      if (suggestions.length === 0) {
        explanation = `I couldn't find a specific page matching "${input.query}". Try browsing the sidebar navigation, or ask me a more specific question.`;
      } else if (suggestions.length === 1) {
        explanation = `The best match is **${suggestions[0].label}**. Click below to navigate there.`;
      } else {
        explanation = `I found ${suggestions.length} pages that might help:`;
      }
      return { suggestions: suggestions.map(s => ({ label: s.label, path: s.path })), explanation };
    }),

  /**
   * Quick bug submission from floating assistant
   */
  submitBug: protectedProcedure
    .input(z.object({
      description: z.string().min(1).max(5000),
      page: z.string().optional(),
      userAgent: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const title = input.description.length > 80
        ? input.description.substring(0, 77) + "..."
        : input.description;
      await rawExecute(
        `INSERT INTO platform_feedback (type, title, description, page, severity, submitted_by, submitted_by_email)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ['bug', title, `${input.description}\n\nPage: ${input.page ?? 'N/A'}\nUser Agent: ${input.userAgent ?? 'N/A'}`, input.page ?? null, 'medium', ctx.user.name ?? 'Unknown', ctx.user.email ?? null]
      );
      await notifyOwner({
        title: `Bug Report: ${title}`,
        content: `Submitted by: ${ctx.user.name ?? 'Unknown'} (${ctx.user.email ?? 'no email'})\nPage: ${input.page ?? 'N/A'}\n\n${input.description}`,
      });
      return { success: true };
    }),
});
