/**
 * Entity / Subject Register Router
 * Central register linking subjects across ORP, Cases, DDRS, Watchlist, RAZOR
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure, tenantProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import mysql from "mysql2/promise";

async function getRawConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

export const entityRegisterRouter = router({
  list: tenantProcedure
    .input(z.object({
      search: z.string().max(1024).optional(),
      entityType: z.string().max(1024).optional(),
      riskRating: z.string().max(1024).optional(),
    }))
    .query(async ({ input, ctx }) => {
      const conn = await getRawConn();
      const tid = (ctx as any).tenantId ?? 1;
      try {
        let sql = "SELECT * FROM subject_entities WHERE tenantId = ?";
        const params: any[] = [tid];
        if (input.search) {
          sql += " AND (name LIKE ? OR aliases LIKE ? OR entity_ref LIKE ?)";
          const q = `%${input.search}%`;
          params.push(q, q, q);
        }
        if (input.entityType) { sql += " AND entity_type = ?"; params.push(input.entityType); }
        if (input.riskRating) { sql += " AND risk_level = ?"; params.push(input.riskRating); }
        sql += " ORDER BY updated_at DESC LIMIT 200";
        const [rows] = await conn.execute(sql, params) as [any[], any];
        return rows as any[];
      } finally {
        await conn.end();
      }
    }),

  get: tenantProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const conn = await getRawConn();
      const tid = (ctx as any).tenantId ?? 1;
      try {
        const [rows] = await conn.execute(
          "SELECT * FROM subject_entities WHERE id = ? AND tenantId = ? LIMIT 1",
          [input.id, tid]
        ) as [any[], any];
        if (!rows[0]) return null;
        const entity = rows[0] as any;

        // Fetch linked records
        const linkedCaseRefs: string[] = entity.linked_case_refs ? JSON.parse(entity.linked_case_refs) : [];
        const linkedOrpIds: number[] = entity.linked_orp_ids ? JSON.parse(entity.linked_orp_ids) : [];
        const linkedDdrsIds: number[] = entity.linked_ddrs_ids ? JSON.parse(entity.linked_ddrs_ids) : [];
        const linkedWatchlistIds: number[] = entity.linked_watchlist_ids ? JSON.parse(entity.linked_watchlist_ids) : [];
        const linkedRazorIds: number[] = entity.linked_razor_entry_ids ? JSON.parse(entity.linked_razor_entry_ids) : [];

        // Fetch case summaries
        let cases: any[] = [];
        if (linkedCaseRefs.length > 0) {
          const placeholders = linkedCaseRefs.map(() => "?").join(",");
          const [caseRows] = await conn.execute(
            `SELECT id, case_ref, title, status, priority, created_at FROM cases WHERE case_ref IN (${placeholders}) LIMIT 20`,
            linkedCaseRefs
          ) as [any[], any];
          cases = caseRows;
        }

        // Fetch ORP summaries
        let orps: any[] = [];
        if (linkedOrpIds.length > 0) {
          const placeholders = linkedOrpIds.map(() => "?").join(",");
          const [orpRows] = await conn.execute(
            `SELECT id, subject_name, risk_level, created_at FROM orp_profiles WHERE id IN (${placeholders}) LIMIT 10`,
            linkedOrpIds
          ) as [any[], any];
          orps = orpRows;
        }

        // Fetch RAZOR entries
        let razorEntries: any[] = [];
        if (linkedRazorIds.length > 0) {
          const placeholders = linkedRazorIds.map(() => "?").join(",");
          const [razorRows] = await conn.execute(
            `SELECT id, title, severity, category, created_at FROM razor_osint_feed WHERE id IN (${placeholders}) LIMIT 20`,
            linkedRazorIds
          ) as [any[], any];
          razorEntries = razorRows;
        }

        return { ...entity, cases, orps, razorEntries };
      } finally {
        await conn.end();
      }
    }),

  create: protectedProcedure
    .input(z.object({
      entityType: z.enum(["Person", "Organisation", "Vessel", "Vehicle", "Location", "Other"]),
      name: z.string().min(1),
      aliases: z.string().max(1024).optional(),
      nationality: z.string().max(1024).optional(),
      dateOfBirth: z.string().max(1024).optional(),
      employer: z.string().max(1024).optional(),
      jobTitle: z.string().max(1024).optional(),
      riskRating: z.enum(["UNASSESSED", "LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
      summary: z.string().max(100000).optional(),
      notes: z.string().max(100000).optional(),
      analyst: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        // Generate entity ref
        const prefix = input.entityType === "Person" ? "PER" : input.entityType === "Organisation" ? "ORG" : input.entityType === "Vessel" ? "VES" : input.entityType === "Vehicle" ? "VEH" : input.entityType === "Location" ? "LOC" : "ENT";
        const [countRows] = await conn.execute("SELECT COUNT(*) as cnt FROM subject_entities") as [any[], any];
        const entityRef = `${prefix}-${String((countRows[0]?.cnt ?? 0) + 1).padStart(4, "0")}`;

        await conn.execute(
          `INSERT INTO subject_entities (entity_ref, entity_type, name, aliases, nationality, dob, risk_level, summary, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
          [
            entityRef, input.entityType, input.name,
            input.aliases ?? null, input.nationality ?? null, input.dateOfBirth ?? null,
            input.riskRating ?? "UNKNOWN",
            input.summary ?? null,
            ctx.user.id,
          ]
        );
        return { success: true, entityRef };
      } finally {
        await conn.end();
      }
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      riskRating: z.enum(["UNASSESSED", "LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
      summary: z.string().max(100000).optional(),
      notes: z.string().max(100000).optional(),
      analyst: z.string().max(1024).optional(),
      aliases: z.string().max(1024).optional(),
      linkedCaseRefs: z.array(z.string().max(512)).optional(),
      linkedOrpIds: z.array(z.number()).optional(),
      linkedDdrsIds: z.array(z.number()).optional(),
      linkedWatchlistIds: z.array(z.number()).optional(),
      linkedRazorEntryIds: z.array(z.number()).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const updates: string[] = [];
        const values: any[] = [];
        if (input.riskRating !== undefined) { updates.push("risk_level = ?"); values.push(input.riskRating); }
        if (input.summary !== undefined) { updates.push("summary = ?"); values.push(input.summary); }
        if (input.notes !== undefined) { updates.push("notes = ?"); values.push(input.notes); }
        if (input.analyst !== undefined) { updates.push("analyst = ?"); values.push(input.analyst); }
        if (input.aliases !== undefined) { updates.push("aliases = ?"); values.push(input.aliases); }
        if (input.linkedCaseRefs !== undefined) { updates.push("linked_case_refs = ?"); values.push(JSON.stringify(input.linkedCaseRefs)); }
        if (input.linkedOrpIds !== undefined) { updates.push("linked_orp_ids = ?"); values.push(JSON.stringify(input.linkedOrpIds)); }
        if (input.linkedDdrsIds !== undefined) { updates.push("linked_ddrs_ids = ?"); values.push(JSON.stringify(input.linkedDdrsIds)); }
        if (input.linkedWatchlistIds !== undefined) { updates.push("linked_watchlist_ids = ?"); values.push(JSON.stringify(input.linkedWatchlistIds)); }
        if (input.linkedRazorEntryIds !== undefined) { updates.push("linked_razor_entry_ids = ?"); values.push(JSON.stringify(input.linkedRazorEntryIds)); }
        if (updates.length === 0) return { success: true };
        updates.push("updated_at = NOW()");
        values.push(input.id);
        await conn.execute(`UPDATE subject_entities SET ${updates.join(", ")} WHERE id = ?`, values);
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        await conn.execute("DELETE FROM subject_entities WHERE id = ?", [input.id]);
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  // AI: build a comprehensive entity profile from all linked data
  aiProfileSynthesis: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute("SELECT * FROM subject_entities WHERE id = ? LIMIT 1", [input.id]) as [any[], any];
        if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Entity not found" });
        const entity = rows[0] as any;

        // Fetch linked data
        const linkedCaseRefs: string[] = entity.linked_case_refs ? JSON.parse(entity.linked_case_refs) : [];
        const linkedRazorIds: number[] = entity.linked_razor_entry_ids ? JSON.parse(entity.linked_razor_entry_ids) : [];

        let caseContext = "";
        if (linkedCaseRefs.length > 0) {
          const placeholders = linkedCaseRefs.map(() => "?").join(",");
          const [caseRows] = await conn.execute(
            `SELECT case_ref, title, status, priority, notes FROM cases WHERE case_ref IN (${placeholders})`,
            linkedCaseRefs
          ) as [any[], any];
          caseContext = caseRows.map((c: any) => `Case ${c.case_ref}: ${c.title} (${c.status}) — ${c.notes?.slice(0, 200) ?? ""}`).join("\n");
        }

        let razorContext = "";
        if (linkedRazorIds.length > 0) {
          const placeholders = linkedRazorIds.map(() => "?").join(",");
          const [razorRows] = await conn.execute(
            `SELECT title, summary, severity FROM razor_osint_feed WHERE id IN (${placeholders})`,
            linkedRazorIds
          ) as [any[], any];
          razorContext = razorRows.map((r: any) => `[${r.severity}] ${r.title}: ${r.summary?.slice(0, 200) ?? ""}`).join("\n");
        }

        const resp = await invokeLLM({
          messages: [
            {
              role: "system",
              content: "You are a senior intelligence analyst. Synthesise a comprehensive intelligence profile for the subject based on all available data. Include: background summary, risk assessment rationale, key associations, patterns of behaviour, and recommended next steps. Be professional and evidence-based.",
            },
            {
              role: "user",
              content: `Subject: ${entity.name} (${entity.entity_type})
Entity Ref: ${entity.entity_ref}
Aliases: ${entity.aliases ?? "None recorded"}
Nationality: ${entity.nationality ?? "Unknown"}
Employer: ${entity.employer ?? "Unknown"} — ${entity.jobTitle ?? ""}
Current Risk Rating: ${entity.risk_level}
Existing Summary: ${entity.summary ?? "None"}
Notes: ${entity.notes ?? "None"}

Linked Cases:\n${caseContext || "None"}

Linked RAZOR Intelligence:\n${razorContext || "None"}

Generate a comprehensive intelligence profile.`,
            },
          ],
        });

        const profile = String(resp.choices?.[0]?.message?.content ?? "");
        // Update the entity summary
        await conn.execute("UPDATE subject_entities SET summary = ?, updated_at = NOW() WHERE id = ?", [profile.slice(0, 5000), input.id]);
        return { profile };
      } finally {
        await conn.end();
      }
    }),

  // Get stats for the entity register
  stats: protectedProcedure.query(async () => {
    const conn = await getRawConn();
    try {
      const [rows] = await conn.execute(
        "SELECT entity_type, risk_level, COUNT(*) as cnt FROM subject_entities GROUP BY entity_type, risk_level"
      ) as [any[], any];
      return rows as any[];
    } finally {
      await conn.end();
    }
  }),
});
