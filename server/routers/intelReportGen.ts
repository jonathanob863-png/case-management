import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import mysql from "mysql2/promise";

async function getConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

export const intelReportGenRouter = router({
  // ── Generate an ad-hoc intelligence report ────────────────────────────────
  generate: protectedProcedure
    .input(z.object({
      query: z.string().min(3, "Please describe what you need a report on"),
      timeframeHours: z.number().min(1).max(720).default(24),
      reportType: z.enum(["intelligence_assessment", "situation_report", "threat_assessment", "country_brief", "subject_profile", "incident_report"]).default("intelligence_assessment"),
      includeRazor: z.boolean().default(true),
      includeCountryRisk: z.boolean().default(true),
      includeEntities: z.boolean().default(true),
      classificationLevel: z.enum(["UNCLASSIFIED", "RESTRICTED", "CONFIDENTIAL", "SECRET"]).default("RESTRICTED"),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const since = new Date(Date.now() - input.timeframeHours * 3600000);
        const contextParts: string[] = [];

        // 1. Pull RAZOR intelligence entries (table: razor_osint_entries)
        if (input.includeRazor) {
          try {
            const [razorEntries] = await conn.execute(`
              SELECT title, summary, category, severity, source, location, created_at
              FROM razor_osint_entries
              WHERE created_at >= ?
              ORDER BY severity DESC, created_at DESC
              LIMIT 50
            `, [since]) as [any[], any];

            if (razorEntries.length > 0) {
              const relevant = razorEntries.filter((e: any) => {
                const q = input.query.toLowerCase();
                return (e.title + " " + e.summary + " " + (e.location || "")).toLowerCase().includes(q.split(" ")[0]);
              });
              const toUse = relevant.length > 0 ? relevant : razorEntries.slice(0, 20);
              contextParts.push(`## RAZOR Intelligence Feed (Last ${input.timeframeHours}h)\n${toUse.map((e: any) =>
                `- [${e.severity?.toUpperCase()}] ${e.title} | ${e.category} | ${e.location || "Global"} | ${new Date(e.created_at).toISOString().split("T")[0]}\n  ${e.summary}`
              ).join("\n")}`);
            }
          } catch (_) { /* table may not exist yet — skip gracefully */ }
        }

        // 2. Pull country risk data (columns: countryName, countryCode, riskRating, travelAdvice, keyThreats, summary)
        if (input.includeCountryRisk) {
          try {
            const [countryData] = await conn.execute(`
              SELECT countryName, countryCode, riskRating, travelAdvice, keyThreats, summary
              FROM country_risk_register
              ORDER BY FIELD(riskRating, 'Critical', 'High', 'Medium', 'Low') ASC
              LIMIT 30
            `, []) as [any[], any];

            if (countryData.length > 0) {
              const q = input.query.toLowerCase();
              const relevant = countryData.filter((c: any) =>
                q.includes((c.countryName || "").toLowerCase()) || q.includes((c.countryCode || "").toLowerCase())
              );
              const toUse = relevant.length > 0 ? relevant : countryData.slice(0, 5);
              contextParts.push(`## Country Risk Register\n${toUse.map((c: any) =>
                `- ${c.countryName} (${c.countryCode}): Risk Rating ${c.riskRating}\n  Travel Advice: ${c.travelAdvice || "None"}\n  Key Threats: ${c.keyThreats || "N/A"}\n  Summary: ${c.summary || "N/A"}`
              ).join("\n")}`);
            }
          } catch (_) { /* skip gracefully */ }
        }

        // 3. Pull entity register data (columns: name, entityType, riskRating, aliases, notes)
        if (input.includeEntities) {
          try {
            const [entities] = await conn.execute(`
              SELECT name, entityType, riskRating, aliases, notes
              FROM subject_entities
              ORDER BY FIELD(riskRating, 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'UNASSESSED') ASC
              LIMIT 30
            `, []) as [any[], any];

            if (entities.length > 0) {
              const q = input.query.toLowerCase();
              const relevant = entities.filter((e: any) =>
                (e.name + " " + (e.aliases || "") + " " + (e.notes || "")).toLowerCase().split(" ").some((w: string) => q.includes(w) && w.length > 3)
              );
              if (relevant.length > 0) {
                contextParts.push(`## Relevant Entities (from Entity Register)\n${relevant.map((e: any) =>
                  `- ${e.name} (${e.entityType}) | Risk: ${e.riskRating}\n  ${e.notes || ""}`
                ).join("\n")}`);
              }
            }
          } catch (_) { /* skip gracefully */ }
        }

        // 4. Pull open cases related to query (columns: title, serviceType, status, priority)
        try {
          const [cases] = await conn.execute(`
            SELECT title, serviceType, status, priority, createdAt
            FROM cases
            WHERE status NOT IN ('completed')
            AND deletedAt IS NULL
            ORDER BY priority DESC, createdAt DESC
            LIMIT 20
          `, []) as [any[], any];

          if (cases.length > 0) {
            const q = input.query.toLowerCase();
            const relevant = cases.filter((c: any) =>
              (c.title || "").toLowerCase().split(" ").some((w: string) => q.includes(w) && w.length > 3)
            );
            if (relevant.length > 0) {
              contextParts.push(`## Related Active Cases\n${relevant.map((c: any) =>
                `- [${c.priority?.toUpperCase()}] ${c.title} | ${c.serviceType || "General"} | Status: ${c.status}`
              ).join("\n")}`);
            }
          }
        } catch (_) { /* skip gracefully */ }

        const reportTypeLabels: Record<string, string> = {
          intelligence_assessment: "Intelligence Assessment",
          situation_report: "Situation Report (SITREP)",
          threat_assessment: "Threat Assessment",
          country_brief: "Country Brief",
          subject_profile: "Subject Intelligence Profile",
          incident_report: "Incident Report",
        };

        const contextBlock = contextParts.length > 0
          ? `\n\n## SOURCE INTELLIGENCE\n${contextParts.join("\n\n")}`
          : "\n\n## SOURCE INTELLIGENCE\nNo specific intelligence found in the database for this query. Generate based on general knowledge and note the limitation.";

        const systemPrompt = `You are a senior intelligence analyst producing a formal ${reportTypeLabels[input.reportType]}.
Your reports are precise, structured, evidence-based, and follow professional intelligence writing standards (bottom-line-up-front, clear source attribution, calibrated language).
Use hedged language where appropriate (assessed, likely, probably, possibly, cannot confirm).
Classification: ${input.classificationLevel}
Date of report: ${new Date().toUTCString()}
Analyst: ${ctx.user.name || ctx.user.email}`;

        const userPrompt = `Produce a ${reportTypeLabels[input.reportType]} on the following subject:

QUERY: ${input.query}
TIMEFRAME: Last ${input.timeframeHours} hours
${contextBlock}

The report MUST include these sections:
1. CLASSIFICATION AND HANDLING
2. EXECUTIVE SUMMARY (3-5 sentences, bottom-line-up-front)
3. KEY DEVELOPMENTS (chronological, with dates/times where available)
4. THREAT ASSESSMENT (current threat level, key threat actors, vectors)
5. IMPACT ON OPERATIONS (what this means for the organisation)
6. RECOMMENDED ACTIONS (prioritised, actionable)
7. INTELLIGENCE GAPS (what is unknown or unconfirmed)
8. SOURCES AND RELIABILITY (list sources used, grade each A-F for reliability)

Format professionally with clear section headers. Use intelligence writing conventions.`;

        const response = await invokeLLM({
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        });

        const reportContent = (response.choices[0].message.content as string) || "";

        // Save to automated_reports table (correct table name)
        try {
          const today = new Date().toISOString().split("T")[0];
          await conn.execute(
            `INSERT INTO automated_reports (reportType, title, periodStart, periodEnd, status, content, generatedBy, createdBy)
             VALUES ('daily_brief', ?, ?, ?, 'ready', ?, ?, ?)`,
            [
              `Intel Report: ${input.query.slice(0, 80)}`,
              today, today,
              reportContent,
              ctx.user.name || ctx.user.email,
              ctx.user.id ?? 0,
            ]
          );
        } catch (_) { /* non-critical — report still returned to user */ }

        return {
          content: reportContent,
          query: input.query,
          timeframeHours: input.timeframeHours,
          reportType: input.reportType,
          classificationLevel: input.classificationLevel,
          generatedAt: new Date().toISOString(),
          generatedBy: ctx.user.name || ctx.user.email,
          sourceCount: contextParts.length,
        };
      } finally { await conn.end(); }
    }),

  // ── List recent ad-hoc reports ────────────────────────────────────────────
  listRecent: protectedProcedure.query(async () => {
    const conn = await getConn();
    try {
      const [rows] = await conn.execute(`
        SELECT id, title, createdAt as last_generated_at, generatedBy as last_generated_by
        FROM automated_reports
        WHERE reportType = 'daily_brief'
        AND title LIKE 'Intel Report:%'
        ORDER BY createdAt DESC
        LIMIT 20
      `) as [any[], any];
      return rows;
    } catch (_) {
      return [];
    } finally { await conn.end(); }
  }),

  // ── Get a saved report ────────────────────────────────────────────────────
  getReport: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [[row]] = await conn.execute(
          "SELECT * FROM automated_reports WHERE id = ? AND reportType = 'daily_brief'",
          [input.id]
        ) as [any[], any];
        if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Report not found" });
        return row;
      } finally { await conn.end(); }
    }),
});
