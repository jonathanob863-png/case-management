import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { notifyOwner } from "../_core/notification";
import mysql from "mysql2/promise";
import { cacheDel } from "../cache";

async function getConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

// Send workspace webhook notification
async function sendWorkspaceAlert(conn: mysql.Connection, title: string, body: string) {
  try {
    const [rows] = await conn.execute(
      "SELECT * FROM workspace_integrations WHERE is_active = TRUE"
    ) as [any[], any];
    for (const integration of rows) {
      if (!integration.webhook_url) continue;
      const payload = integration.integration_type === "slack"
        ? { text: `*${title}*\n${body}` }
        : integration.integration_type === "teams"
        ? { "@type": "MessageCard", "@context": "http://schema.org/extensions", summary: title, themeColor: "FF0000", title, text: body }
        : { text: `**${title}**\n${body}` };
      await fetch(integration.webhook_url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).catch(() => {}); // fire and forget
    }
  } catch (e: any) { console.warn("[non-critical]", e?.message ?? e); }
}

export const gdprBreachRouter = router({
  // ── List all breaches ─────────────────────────────────────────────────────
  list: protectedProcedure
    .input(z.object({ status: z.string().optional() }).optional())
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        let sql = "SELECT * FROM gdpr_breach_register";
        const params: any[] = [];
        if (input?.status) { sql += " WHERE status = ?"; params.push(input.status); }
        sql += " ORDER BY discovered_at DESC";
        const [rows] = await conn.execute(sql, params) as [any[], any];
        return rows.map((r: any) => ({
          ...r,
          hoursElapsed: Math.floor((Date.now() - new Date(r.discovered_at).getTime()) / 3600000),
          hoursRemaining: r.deadline_72h
            ? Math.max(0, Math.ceil((new Date(r.deadline_72h).getTime() - Date.now()) / 3600000))
            : null,
          isOverdue: r.deadline_72h && new Date(r.deadline_72h) < new Date() && r.status !== "closed",
          requiresAuthority: r.supervisory_authority_required && !r.authority_notified_at,
        }));
      } finally { await conn.end(); }
    }),

  // ── Get single breach ─────────────────────────────────────────────────────
  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [[row]] = await conn.execute("SELECT * FROM gdpr_breach_register WHERE id = ?", [input.id]) as [any[], any];
        if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Breach not found" });
        return {
          ...row,
          hoursElapsed: Math.floor((Date.now() - new Date(row.discovered_at).getTime()) / 3600000),
          hoursRemaining: row.deadline_72h
            ? Math.max(0, Math.ceil((new Date(row.deadline_72h).getTime() - Date.now()) / 3600000))
            : null,
          isOverdue: row.deadline_72h && new Date(row.deadline_72h) < new Date() && row.status !== "closed",
        };
      } finally { await conn.end(); }
    }),

  // ── Report a new breach ───────────────────────────────────────────────────
  report: protectedProcedure
    .input(z.object({
      title: z.string().min(1),
      severity: z.enum(["low", "medium", "high", "critical"]),
      breachType: z.enum(["confidentiality", "integrity", "availability", "combined"]),
      description: z.string().min(1),
      dataCategories: z.array(z.string().max(512)).optional(),
      estimatedRecords: z.number().optional(),
      affectedRegions: z.array(z.string().max(512)).optional(),
      immediateActions: z.string().max(1024).optional(),
      managerEmail: z.string().email().optional(),
      supervisoryAuthorityRequired: z.boolean().default(false),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const deadline72h = new Date(Date.now() + 72 * 3600000);
        const [result] = await conn.execute(
          `INSERT INTO gdpr_breach_register
           (title, severity, breach_type, description, data_categories, estimated_records,
            affected_regions, immediate_actions, reported_by, manager_email,
            supervisory_authority_required, deadline_72h, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'discovered')`,
          [
            input.title, input.severity, input.breachType, input.description,
            JSON.stringify(input.dataCategories ?? []),
            input.estimatedRecords ?? null,
            JSON.stringify(input.affectedRegions ?? []),
            input.immediateActions ?? null,
            ctx.user.email, input.managerEmail ?? null,
            input.supervisoryAuthorityRequired ? 1 : 0,
            deadline72h,
          ]
        ) as [any, any];

        const breachId = result.insertId;

        // Immediate notifications
        const urgencyText = input.severity === "critical" || input.severity === "high"
          ? "🚨 URGENT — Supervisory authority notification may be required within 72 hours."
          : "⚠️ Please assess whether supervisory authority notification is required.";

        await notifyOwner({
          title: `GDPR Breach Reported: ${input.title}`,
          content: `Severity: ${input.severity.toUpperCase()}\nReported by: ${ctx.user.email}\n72-hour deadline: ${deadline72h.toISOString()}\n\n${urgencyText}\n\nDescription: ${input.description}`,
        }).catch(() => {});

        await sendWorkspaceAlert(conn,
          `🔴 GDPR Breach: ${input.title}`,
          `Severity: ${input.severity.toUpperCase()} | Reported by: ${ctx.user.email}\n72h deadline: ${deadline72h.toLocaleString()}\n${urgencyText}`
        );

        return { id: breachId, deadline72h };
      } finally { await conn.end(); }
    }),

  // ── Update breach status/details ──────────────────────────────────────────
  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["discovered", "assessing", "notifying", "remediated", "closed"]).optional(),
      rootCause: z.string().max(1024).optional(),
      immediateActions: z.string().max(1024).optional(),
      supervisoryAuthorityRequired: z.boolean().optional(),
      authorityNotificationDraft: z.string().max(1024).optional(),
      subjectsNotified: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const updates: string[] = [];
        const params: any[] = [];

        if (input.status !== undefined) { updates.push("status = ?"); params.push(input.status); }
        if (input.rootCause !== undefined) { updates.push("root_cause = ?"); params.push(input.rootCause); }
        if (input.immediateActions !== undefined) { updates.push("immediate_actions = ?"); params.push(input.immediateActions); }
        if (input.supervisoryAuthorityRequired !== undefined) { updates.push("supervisory_authority_required = ?"); params.push(input.supervisoryAuthorityRequired ? 1 : 0); }
        if (input.authorityNotificationDraft !== undefined) { updates.push("authority_notification_draft = ?"); params.push(input.authorityNotificationDraft); }
        if (input.subjectsNotified !== undefined) {
          updates.push("subjects_notified = ?"); params.push(input.subjectsNotified ? 1 : 0);
          if (input.subjectsNotified) { updates.push("subjects_notified_at = NOW()"); }
        }
        if (input.status === "closed") { updates.push("closed_at = NOW()"); }

        if (updates.length === 0) return { success: true };
        params.push(input.id);
        await conn.execute(`UPDATE gdpr_breach_register SET ${updates.join(", ")} WHERE id = ?`, params);
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      } finally { await conn.end(); }
    }),

  // ── Mark authority notified ───────────────────────────────────────────────
  markAuthorityNotified: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        await conn.execute(
          "UPDATE gdpr_breach_register SET authority_notified_at = NOW(), status = 'notifying' WHERE id = ?",
          [input.id]
        );
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      } finally { await conn.end(); }
    }),

  // ── AI: Generate supervisory authority notification draft ─────────────────
  generateAuthorityDraft: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [[breach]] = await conn.execute("SELECT * FROM gdpr_breach_register WHERE id = ?", [input.id]) as [any[], any];
        if (!breach) throw new TRPCError({ code: "NOT_FOUND", message: "Breach not found" });

        const hoursElapsed = Math.floor((Date.now() - new Date(breach.discovered_at).getTime()) / 3600000);
        const regions = JSON.parse(breach.affected_regions || "[]");
        const dataCategories = JSON.parse(breach.data_categories || "[]");

        const response = await invokeLLM({
          messages: [
            {
              role: "system",
              content: `You are a GDPR compliance expert. Generate a formal supervisory authority breach notification following Article 33 GDPR requirements. Be precise, factual, and professional. Format as a formal letter.`,
            },
            {
              role: "user",
              content: `Generate a supervisory authority notification for this data breach:

Title: ${breach.title}
Severity: ${breach.severity}
Type: ${breach.breach_type}
Discovered: ${new Date(breach.discovered_at).toISOString()} (${hoursElapsed} hours ago)
Reported by: ${breach.reported_by}
Description: ${breach.description}
Root cause: ${breach.root_cause || "Under investigation"}
Immediate actions taken: ${breach.immediate_actions || "None documented yet"}
Categories of data affected: ${dataCategories.join(", ") || "Under assessment"}
Approximate number of records: ${breach.estimated_records || "Under assessment"}
Affected regions/jurisdictions: ${regions.join(", ") || "Under assessment"}

The notification must include:
1. Nature of the personal data breach
2. Categories and approximate number of data subjects concerned
3. Categories and approximate number of personal data records concerned
4. Name and contact details of the Data Protection Officer
5. Likely consequences of the breach
6. Measures taken or proposed to address the breach
7. Whether the breach is likely to result in high risk to individuals

Format as a formal letter addressed to the relevant supervisory authority.`,
            },
          ],
        });

        const draft = (response.choices[0].message.content as string) || "";
        await conn.execute(
          "UPDATE gdpr_breach_register SET authority_notification_draft = ? WHERE id = ?",
          [draft, input.id]
        );
        return { draft };
      } finally { await conn.end(); }
    }),

  // ── Dashboard stats ───────────────────────────────────────────────────────
  getDashboard: protectedProcedure.query(async () => {
    const conn = await getConn();
    try {
      const [[stats]] = await conn.execute(`
        SELECT
          COUNT(*) as total,
          SUM(CASE WHEN status NOT IN ('closed','remediated') THEN 1 ELSE 0 END) as active,
          SUM(CASE WHEN severity IN ('high','critical') AND status NOT IN ('closed','remediated') THEN 1 ELSE 0 END) as high_severity,
          SUM(CASE WHEN deadline_72h < NOW() AND status NOT IN ('closed','remediated') THEN 1 ELSE 0 END) as overdue,
          SUM(CASE WHEN supervisory_authority_required = 1 AND authority_notified_at IS NULL AND status NOT IN ('closed') THEN 1 ELSE 0 END) as pending_authority
        FROM gdpr_breach_register
      `) as [any[], any];

      const [recent] = await conn.execute(`
        SELECT * FROM gdpr_breach_register
        WHERE status NOT IN ('closed')
        ORDER BY discovered_at DESC LIMIT 10
      `) as [any[], any];

      return {
        stats,
        recent: (recent as any[]).map(r => ({
          ...r,
          hoursElapsed: Math.floor((Date.now() - new Date(r.discovered_at).getTime()) / 3600000),
          hoursRemaining: r.deadline_72h
            ? Math.max(0, Math.ceil((new Date(r.deadline_72h).getTime() - Date.now()) / 3600000))
            : null,
          isOverdue: r.deadline_72h && new Date(r.deadline_72h) < new Date() && r.status !== "closed",
        })),
      };
    } finally { await conn.end(); }
  }),
});
