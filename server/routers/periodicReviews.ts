/**
 * Periodic Reviews Router
 * Structured recurring intelligence reviews on a subject/topic with version history
 * and AI-generated delta analysis ("what changed since last review")
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import mysql from "mysql2/promise";

async function getRawConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

const REVIEW_TEMPLATES = {
  country: {
    label: "Country Threat Review",
    sections: ["Threat Overview", "Political Stability", "Security Environment", "Crime & Civil Unrest", "Health & Natural Hazards", "Key Developments Since Last Review", "Outlook & Recommendations"],
  },
  subject: {
    label: "Subject / Entity Review",
    sections: ["Subject Overview", "Current Risk Assessment", "Recent Activity", "Associations & Networks", "Open Investigations", "Changes Since Last Review", "Recommended Actions"],
  },
  topic: {
    label: "Topic Intelligence Review",
    sections: ["Topic Overview", "Current Landscape", "Key Actors", "Recent Developments", "Trend Analysis", "Changes Since Last Review", "Outlook"],
  },
  incident: {
    label: "Incident Pattern Review",
    sections: ["Incident Summary", "Pattern Analysis", "Affected Locations", "Responsible Actors", "Response Effectiveness", "Changes Since Last Review", "Mitigation Recommendations"],
  },
};

export const periodicReviewsRouter = router({
  list: protectedProcedure
    .input(z.object({
      search: z.string().max(1024).optional(),
      reviewType: z.string().max(1024).optional(),
      status: z.string().max(1024).optional(),
    }))
    .query(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        let sql = "SELECT * FROM periodic_reviews WHERE 1=1";
        const params: any[] = [];
        if (input.search) {
          sql += " AND (title LIKE ? OR subject LIKE ? OR review_ref LIKE ?)";
          const q = `%${input.search}%`;
          params.push(q, q, q);
        }
        if (input.reviewType) { sql += " AND review_type = ?"; params.push(input.reviewType); }
        if (input.status) { sql += " AND status = ?"; params.push(input.status); }
        sql += " ORDER BY updated_at DESC LIMIT 200";
        const [rows] = await conn.execute(sql, params) as [any[], any];
        return rows as any[];
      } finally {
        await conn.end();
      }
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute(
          "SELECT * FROM periodic_reviews WHERE id = ? LIMIT 1",
          [input.id]
        ) as [any[], any];
        if (!rows[0]) return null;
        const review = rows[0] as any;
        // Get version history
        const [versions] = await conn.execute(
          "SELECT id, version_number, created_at, analyst, change_summary FROM periodic_review_versions WHERE review_id = ? ORDER BY version_number DESC LIMIT 20",
          [input.id]
        ) as [any[], any];
        return { ...review, versions };
      } finally {
        await conn.end();
      }
    }),

  create: protectedProcedure
    .input(z.object({
      title: z.string().min(1),
      subject: z.string().min(1),
      reviewType: z.enum(["country", "subject", "topic", "incident"]),
      reviewFrequency: z.enum(["weekly", "monthly", "quarterly", "ad_hoc"]).optional(),
      analyst: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const [countRows] = await conn.execute("SELECT COUNT(*) as cnt FROM periodic_reviews") as [any[], any];
        const reviewRef = `PRV-${String((countRows[0]?.cnt ?? 0) + 1).padStart(4, "0")}`;
        const template = REVIEW_TEMPLATES[input.reviewType];
        const emptySections: Record<string, string> = {};
        template.sections.forEach(s => { emptySections[s] = ""; });

        await conn.execute(
          `INSERT INTO periodic_reviews (review_ref, title, subject, review_type, review_frequency, status, sections_json, analyst, version_number, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'draft', ?, ?, 1, ?, NOW(), NOW())`,
          [
            reviewRef, input.title, input.subject, input.reviewType,
            input.reviewFrequency ?? "monthly",
            JSON.stringify(emptySections),
            input.analyst ?? null,
            ctx.user.id,
          ]
        );
        return { success: true, reviewRef };
      } finally {
        await conn.end();
      }
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      title: z.string().max(512).optional(),
      status: z.enum(["draft", "in_review", "approved", "published"]).optional(),
      sectionsJson: z.string().max(1024).optional(),
      analyst: z.string().max(1024).optional(),
      reviewFrequency: z.string().max(1024).optional(),
      changeSummary: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const updates: string[] = [];
        const values: any[] = [];
        if (input.title !== undefined) { updates.push("title = ?"); values.push(input.title); }
        if (input.status !== undefined) { updates.push("status = ?"); values.push(input.status); }
        if (input.sectionsJson !== undefined) { updates.push("sections_json = ?"); values.push(input.sectionsJson); }
        if (input.analyst !== undefined) { updates.push("analyst = ?"); values.push(input.analyst); }
        if (input.reviewFrequency !== undefined) { updates.push("review_frequency = ?"); values.push(input.reviewFrequency); }
        if (updates.length === 0) return { success: true };
        updates.push("updated_at = NOW()");
        values.push(input.id);
        await conn.execute(`UPDATE periodic_reviews SET ${updates.join(", ")} WHERE id = ?`, values);
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  // Save a new version (snapshot of current content)
  saveVersion: protectedProcedure
    .input(z.object({
      id: z.number(),
      changeSummary: z.string().max(1024).optional(),
      analyst: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute(
          "SELECT * FROM periodic_reviews WHERE id = ? LIMIT 1",
          [input.id]
        ) as [any[], any];
        if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Review not found" });
        const review = rows[0] as any;
        const newVersion = (review.version_number ?? 1) + 1;

        await conn.execute(
          `INSERT INTO periodic_review_versions (review_id, version_number, sections_json, analyst, change_summary, created_at)
           VALUES (?, ?, ?, ?, ?, NOW())`,
          [input.id, newVersion, review.sections_json, input.analyst ?? review.analyst, input.changeSummary ?? ""]
        );
        await conn.execute("UPDATE periodic_reviews SET version_number = ?, updated_at = NOW() WHERE id = ?", [newVersion, input.id]);
        return { success: true, newVersion };
      } finally {
        await conn.end();
      }
    }),

  // Get a specific version
  getVersion: protectedProcedure
    .input(z.object({ reviewId: z.number(), versionNumber: z.number() }))
    .query(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute(
          "SELECT * FROM periodic_review_versions WHERE review_id = ? AND version_number = ? LIMIT 1",
          [input.reviewId, input.versionNumber]
        ) as [any[], any];
        return rows[0] ?? null;
      } finally {
        await conn.end();
      }
    }),

  // AI: generate delta analysis between current and previous version
  aiDeltaAnalysis: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute("SELECT * FROM periodic_reviews WHERE id = ? LIMIT 1", [input.id]) as [any[], any];
        if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Review not found" });
        const current = rows[0] as any;

        const [prevRows] = await conn.execute(
          "SELECT * FROM periodic_review_versions WHERE review_id = ? ORDER BY version_number DESC LIMIT 1",
          [input.id]
        ) as [any[], any];

        const currentSections = JSON.parse(current.sections_json ?? "{}");
        const prevSections = prevRows[0] ? JSON.parse(prevRows[0].sections_json ?? "{}") : {};

        const currentText = Object.entries(currentSections).map(([k, v]) => `${k}:\n${v}`).join("\n\n");
        const prevText = Object.entries(prevSections).map(([k, v]) => `${k}:\n${v}`).join("\n\n");

        const resp = await invokeLLM({
          messages: [
            {
              role: "system",
              content: "You are a senior intelligence analyst. Compare two versions of a periodic intelligence review and produce a structured delta analysis. Identify: what has changed, what has escalated, what has de-escalated, what is new, and what has been resolved. Be specific and evidence-based.",
            },
            {
              role: "user",
              content: `Review: ${current.title} (${current.subject})
Type: ${current.review_type}
Version: ${current.version_number}

PREVIOUS VERSION:
${prevText || "No previous version — this is the first review."}

CURRENT VERSION:
${currentText}

Generate a structured delta analysis.`,
            },
          ],
        });

        const delta = String(resp.choices?.[0]?.message?.content ?? "");
        return { delta, hasPreviousVersion: !!prevRows[0] };
      } finally {
        await conn.end();
      }
    }),

  // AI: draft all sections from subject/country data
  aiDraftSections: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute("SELECT * FROM periodic_reviews WHERE id = ? LIMIT 1", [input.id]) as [any[], any];
        if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Review not found" });
        const review = rows[0] as any;
        const template = REVIEW_TEMPLATES[review.review_type as keyof typeof REVIEW_TEMPLATES];

        // Pull relevant RAZOR entries
        const [razorRows] = await conn.execute(
          "SELECT title, summary, severity, category FROM razor_osint_feed WHERE (location LIKE ? OR country LIKE ? OR summary LIKE ?) ORDER BY created_at DESC LIMIT 15",
          [`%${review.subject}%`, `%${review.subject}%`, `%${review.subject}%`]
        ) as [any[], any];

        const razorContext = (razorRows as any[]).map((r: any) => `[${r.severity}] ${r.title}: ${r.summary ?? ""}`).join("\n");

        // Pull country risk if applicable
        let countryContext = "";
        const [crRows] = await conn.execute(
          "SELECT * FROM country_risk_register WHERE country_name LIKE ? LIMIT 1",
          [`%${review.subject}%`]
        ) as [any[], any];
        if (crRows[0]) {
          const cr = crRows[0] as any;
          countryContext = `Country Risk Profile: ${cr.country_name} — Overall: ${cr.risk_rating}\nThreats: ${cr.threat_summary ?? ""}\nPolitical: ${cr.political_stability ?? ""}\nSecurity: ${cr.security_environment ?? ""}`;
        }

        const resp = await invokeLLM({
          messages: [
            {
              role: "system",
              content: `You are a senior intelligence analyst writing a ${template.label}. Draft content for each section based on the available intelligence. Be analytical, evidence-based, and professional. Format as numbered sections matching the template.`,
            },
            {
              role: "user",
              content: `Review Title: ${review.title}
Subject: ${review.subject}
Template: ${template.label}
Sections to draft: ${template.sections.join(", ")}

Available Intelligence:
${countryContext || "No country risk profile available."}

Recent RAZOR Intelligence:
${razorContext || "No recent RAZOR entries for this subject."}

Draft all sections in order.`,
            },
          ],
        });

        const content = String(resp.choices?.[0]?.message?.content ?? "");

        // Parse sections from response
        const sections: Record<string, string> = {};
        template.sections.forEach((sectionName, idx) => {
          const nextSection = template.sections[idx + 1];
          const re = new RegExp(`(?:${idx + 1}\\.|${sectionName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})\\s*[:\\n]([\\s\\S]*?)(?=${nextSection ? `(?:${idx + 2}\\.|${nextSection.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})` : "$"})`, "i");
          const m = content.match(re);
          sections[sectionName] = m ? m[1].trim() : "";
        });

        // Update the review with drafted sections
        await conn.execute(
          "UPDATE periodic_reviews SET sections_json = ?, updated_at = NOW() WHERE id = ?",
          [JSON.stringify(sections), input.id]
        );

        return { sections, razorEntriesUsed: (razorRows as any[]).length };
      } finally {
        await conn.end();
      }
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        await conn.beginTransaction();
        await conn.execute("DELETE FROM periodic_review_versions WHERE review_id = ?", [input.id]);
        await conn.execute("DELETE FROM periodic_reviews WHERE id = ?", [input.id]);
        await conn.commit();
        return { success: true };
      } catch (txErr) {
        await conn.rollback();
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Failed to delete review' });
      } finally {
        await conn.end();
      }
    }),

  templates: protectedProcedure.query(async () => {
    return Object.entries(REVIEW_TEMPLATES).map(([key, val]) => ({ key, ...val }));
  }),
});
