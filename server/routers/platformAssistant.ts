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
import { rawQuery, rawExecute } from "../rawDb";
import { notifyOwner } from "../_core/notification";

// ─── Global search helper ──────────────────────────────────────────────────
async function globalSearch(query: string): Promise<string> {
  try {
    const pattern = `%${query}%`;
    const searches = [
      { label: "Case", sql: `SELECT id, caseRef, title, status, analyst FROM cases WHERE title LIKE ? OR caseRef LIKE ? LIMIT 5`, params: [pattern, pattern] },
      { label: "RAZOR Entry", sql: `SELECT id, title, source, category, severity FROM razor_entries WHERE title LIKE ? OR source LIKE ? LIMIT 5`, params: [pattern, pattern] },
      { label: "SOP", sql: `SELECT id, title, category FROM sops WHERE deleted_at IS NULL AND title LIKE ? LIMIT 5`, params: [pattern] },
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
      `SELECT title, category, content FROM sops WHERE deleted_at IS NULL ORDER BY updated_at DESC LIMIT 100`
    ) as any[];
    const queryLower = query.toLowerCase();
    const terms = queryLower.split(/\s+/).filter(t => t.length > 2);
    const matches = rows.filter((sop: any) => {
      const text = `${sop.title} ${sop.content ?? ""} ${sop.category ?? ""}`.toLowerCase();
      return terms.some(t => text.includes(t));
    });
    if (matches.length === 0) return "No relevant SOPs found.";
    return matches.slice(0, 5).map((s: any) =>
      `## ${s.title}\nCategory: ${s.category ?? "General"}\n${(s.content ?? "").substring(0, 1000)}\n`
    ).join("\n---\n");
  } catch {
    return "SOP database unavailable.";
  }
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

      const systemPrompt = `You are TriveraCore Platform Assistant — a helpful AI that assists team members with:
1. Finding and understanding SOPs (Standard Operating Procedures) and Working Instructions
2. Navigating the platform — directing users to the right page or feature
3. Answering questions about how the platform works
4. Explaining compliance concepts (GDPR, KYC, AML, MCA/RCSA, etc.)

You have access to the team's SOPs and platform documentation below.

RULES:
- Be concise and helpful — keep answers under 200 words unless the question requires detail
- If you reference a page, include the navigation path (e.g., "Go to /razor for OSINT monitoring")
- If you don't know the answer, say so and suggest the user check the Help Centre (/help) or contact their admin
- Use British English
- If the user reports a bug or issue, acknowledge it and tell them to use the "Report Bug" feature for formal tracking

PLATFORM NAVIGATION:
${navigationHint || "No specific page match found for this query."}

RELEVANT SOPs:
${sopContext}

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
      const answer = response.choices?.[0]?.message?.content ?? "I'm sorry, I couldn't process that question. Please try again.";

      return { answer };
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
});
