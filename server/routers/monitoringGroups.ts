/**
 * Monitoring Groups — tRPC Router
 * Manages monitoring group lifecycle, entries, and escalations within RAZOR.
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { notifyOwner } from "../_core/notification";
import { cacheDel } from "../cache";

export const monitoringGroupsRouter = router({
  // ── List all monitoring groups ──────────────────────────────────────────────
  list: protectedProcedure
    .input(z.object({
      status: z.enum(["active", "paused", "completed", "cancelled"]).optional(),
      monitorId: z.string().optional(),
      region: z.string().optional(),
    }).optional())
    .query(async ({ input, ctx }) => {
      const conditions: string[] = [];
      const params: any[] = [];

      if (input?.status) { conditions.push("mg_status = ?"); params.push(input.status); }
      if (input?.monitorId) { conditions.push("monitorId = ?"); params.push(input.monitorId); }
      if (input?.region) { conditions.push("mg_region = ?"); params.push(input.region); }

      const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      const rows = await rawQuery(
        `SELECT mg.*, 
          (SELECT COUNT(*) FROM monitoring_group_entries WHERE groupId = mg.id) as entryCount,
          (SELECT COUNT(*) FROM monitoring_group_entries WHERE groupId = mg.id AND mge_escalated = 1) as escalatedCount,
          (SELECT MAX(mge_createdAt) FROM monitoring_group_entries WHERE groupId = mg.id) as lastEntryAt
         FROM monitoring_groups mg ${where} ORDER BY mg.createdAt DESC`,
        params
      );
      return rows as any[];
    }),

  // ── Get single monitoring group with entries ────────────────────────────────
  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const groups = await rawQuery(`SELECT * FROM monitoring_groups WHERE id = ?`, [input.id]) as any[];
      if (groups.length === 0) throw new TRPCError({ code: "NOT_FOUND", message: "Monitoring group not found" });

      const entries = await rawQuery(
        `SELECT * FROM monitoring_group_entries WHERE groupId = ? ORDER BY mge_createdAt DESC LIMIT 100`,
        [input.id]
      ) as any[];

      return { ...groups[0], entries };
    }),

  // ── Create monitoring group ─────────────────────────────────────────────────
  create: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(256),
      description: z.string().max(5000).optional(),
      monitorId: z.string().max(64).optional(),
      assignedAnalystName: z.string().max(128).optional(),
      linkedCaseId: z.number().optional(),
      linkedCaseRef: z.string().max(64).optional(),
      requesterName: z.string().max(128).optional(),
      requesterEmail: z.string().max(320).optional(),
      requesterDepartment: z.string().max(128).optional(),
      status: z.enum(["active", "paused", "completed", "cancelled"]).default("active"),
      cadence: z.enum(["continuous", "daily", "weekly", "monthly"]).default("continuous"),
      region: z.string().max(64).optional(),
      priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
      keywords: z.string().max(5000).optional(),
      notes: z.string().max(5000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const result = await rawExecute(
        `INSERT INTO monitoring_groups (tenantId, name, description, monitorId, assignedAnalystName, linkedCaseId, linkedCaseRef, requesterName, requesterEmail, requesterDepartment, mg_status, mg_cadence, mg_region, mg_priority, keywords, notes, createdBy)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ctx.user.tenantId ?? 1, input.name, input.description ?? null, input.monitorId ?? null,
          input.assignedAnalystName ?? null, input.linkedCaseId ?? null, input.linkedCaseRef ?? null,
          input.requesterName ?? null, input.requesterEmail ?? null, input.requesterDepartment ?? null,
          input.status, input.cadence, input.region ?? null, input.priority,
          input.keywords ?? null, input.notes ?? null, ctx.user.id,
        ]
      );
      const id = Number((result as any)[0].insertId);
      return { success: true, id };
    }),

  // ── Update monitoring group ─────────────────────────────────────────────────
  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).max(256).optional(),
      description: z.string().max(5000).optional(),
      monitorId: z.string().max(64).optional(),
      assignedAnalystName: z.string().max(128).optional(),
      linkedCaseId: z.number().nullable().optional(),
      linkedCaseRef: z.string().max(64).nullable().optional(),
      requesterName: z.string().max(128).optional(),
      requesterEmail: z.string().max(320).optional(),
      status: z.enum(["active", "paused", "completed", "cancelled"]).optional(),
      cadence: z.enum(["continuous", "daily", "weekly", "monthly"]).optional(),
      region: z.string().max(64).optional(),
      priority: z.enum(["low", "medium", "high", "critical"]).optional(),
      keywords: z.string().max(5000).optional(),
      notes: z.string().max(5000).optional(),
      digestCadence: z.enum(["none", "daily", "weekly", "monthly"]).optional(),
      digestRecipients: z.string().max(2000).optional(),
      assignedAnalystEmail: z.string().max(320).optional(),
    }))
    .mutation(async ({ input }) => {
      const { id, ...rest } = input;
      const sets: string[] = [];
      const params: any[] = [];

      const fieldMap: Record<string, string> = {
        name: "name", description: "description", monitorId: "monitorId",
        assignedAnalystName: "assignedAnalystName", linkedCaseId: "linkedCaseId",
        linkedCaseRef: "linkedCaseRef", requesterName: "requesterName",
        requesterEmail: "requesterEmail", status: "mg_status", cadence: "mg_cadence",
        region: "mg_region", priority: "mg_priority", keywords: "keywords", notes: "notes",
        digestCadence: "digestCadence", digestRecipients: "digestRecipients", assignedAnalystEmail: "assignedAnalystEmail",
      };

      for (const [key, col] of Object.entries(fieldMap)) {
        if ((rest as any)[key] !== undefined) {
          sets.push(`${col} = ?`);
          params.push((rest as any)[key]);
        }
      }

      if (sets.length === 0) return { success: true };
      params.push(id);
      await rawExecute(`UPDATE monitoring_groups SET ${sets.join(", ")} WHERE id = ?`, params);
      return { success: true };
    }),

  // ── Delete monitoring group ─────────────────────────────────────────────────
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute(`DELETE FROM monitoring_group_entries WHERE groupId = ?`, [input.id]);
      await rawExecute(`DELETE FROM monitoring_groups WHERE id = ?`, [input.id]);
      return { success: true };
    }),

  // ── Add entry to monitoring group ───────────────────────────────────────────
  addEntry: protectedProcedure
    .input(z.object({
      groupId: z.number(),
      title: z.string().min(1).max(512),
      content: z.string().max(10000).optional(),
      source: z.string().max(1024).optional(),
      sentiment: z.enum(["positive", "neutral", "negative", "mixed"]).default("neutral"),
      severity: z.enum(["low", "medium", "high", "critical"]).default("medium"),
      analystNotes: z.string().max(5000).optional(),
      razorEntryId: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const result = await rawExecute(
        `INSERT INTO monitoring_group_entries (tenantId, groupId, mge_title, mge_content, mge_source, mge_sentiment, mge_severity, analystNotes, razorEntryId, mge_createdBy)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ctx.user.tenantId ?? 1, input.groupId, input.title, input.content ?? null,
          input.source ?? null, input.sentiment, input.severity,
          input.analystNotes ?? null, input.razorEntryId ?? null, ctx.user.id,
        ]
      );
      const id = Number((result as any)[0].insertId);
      return { success: true, id };
    }),

  // ── Escalate a monitoring group entry ───────────────────────────────────────
  escalateEntry: protectedProcedure
    .input(z.object({
      entryId: z.number(),
      escalationNotes: z.string().min(1).max(5000),
    }))
    .mutation(async ({ input, ctx }) => {
      // Get the entry and its group
      const entryRows = await rawQuery(`SELECT * FROM monitoring_group_entries WHERE id = ?`, [input.entryId]) as any[];
      const entry = entryRows[0];
      if (!entry) throw new TRPCError({ code: "NOT_FOUND", message: "Entry not found" });

      const groupRows = await rawQuery(`SELECT * FROM monitoring_groups WHERE id = ?`, [entry.groupId]) as any[];
      const group = groupRows[0];
      if (!group) throw new TRPCError({ code: "NOT_FOUND", message: "Monitoring group not found" });

      // Mark entry as escalated
      const escalatedTo = group.requesterName ?? group.assignedAnalystName ?? "Team";
      await rawExecute(
        `UPDATE monitoring_group_entries SET mge_escalated = 1, escalatedTo = ?, escalatedAt = NOW(), escalationNotes = ? WHERE id = ?`,
        [escalatedTo, input.escalationNotes, input.entryId]
      );

      // Create in-app notification
      const notifTitle = `Monitoring Escalation: ${entry.mge_title}`;
      const notifBody = `Group: ${group.name}\nSeverity: ${(entry.mge_severity || 'medium').toUpperCase()}\n\n${input.escalationNotes}`;
      try {
        await rawExecute(
          `INSERT INTO in_app_notifications (title, message, type, \`read\`, link, created_at) VALUES (?, ?, 'escalation', 0, ?, NOW())`,
          [notifTitle, notifBody, group.linkedCaseId ? `/cms/cases/${group.linkedCaseId}` : '/razor']
        );
      } catch { /* non-blocking */ }

      // Add case note if linked case exists
      if (group.linkedCaseId) {
        try {
          await rawExecute(
            `INSERT INTO case_notes (caseId, content, type, authorName, authorEmail, createdBy, createdAt, tenantId) VALUES (?, ?, 'escalation', ?, ?, ?, NOW(), ?)`,
            [
              group.linkedCaseId,
              `**Monitoring Escalation**\n\nGroup: ${group.name}\nEntry: ${entry.mge_title}\nSeverity: ${(entry.mge_severity || 'medium').toUpperCase()}\n\n${input.escalationNotes}`,
              ctx.user.name ?? ctx.user.email ?? 'System',
              ctx.user.email ?? null,
              ctx.user.id,
              ctx.user.tenantId ?? 1,
            ]
          );
        } catch { /* non-blocking */ }
      }

      // Send workspace notification
      try {
        const { sendWorkspaceNotification } = await import('./workspaceIntegrations');
        await sendWorkspaceNotification(
          'monitoring_escalation',
          notifTitle,
          `To: ${escalatedTo}\nCase: ${group.linkedCaseRef ?? 'N/A'}\n${notifBody}`,
          entry.mge_severity === 'critical' ? 'critical' : 'warning',
          group.linkedCaseId ? `/cms/cases/${group.linkedCaseId}` : '/razor'
        );
      } catch { /* non-blocking */ }

      // Notify owner
      await notifyOwner({ title: notifTitle, content: `Escalated to: ${escalatedTo}\n${notifBody}` });

      return { success: true, escalatedTo };
    }),

  // ── Dismiss a monitoring group entry ────────────────────────────────────────
  dismissEntry: protectedProcedure
    .input(z.object({
      entryId: z.number(),
      reason: z.string().max(256),
    }))
    .mutation(async ({ input }) => {
      await rawExecute(
        `UPDATE monitoring_group_entries SET mge_dismissed = 1, mge_dismissReason = ? WHERE id = ?`,
        [input.reason, input.entryId]
      );
      return { success: true };
    }),

  // ── Update entry analyst notes ──────────────────────────────────────────────
  updateEntryNotes: protectedProcedure
    .input(z.object({
      entryId: z.number(),
      analystNotes: z.string().max(5000),
    }))
    .mutation(async ({ input }) => {
      await rawExecute(
        `UPDATE monitoring_group_entries SET analystNotes = ? WHERE id = ?`,
        [input.analystNotes, input.entryId]
      );
      return { success: true };
    }),

  // ── Mark group as reviewed ──────────────────────────────────────────────────
  markReviewed: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute(
        `UPDATE monitoring_groups SET lastReviewedAt = NOW() WHERE id = ?`,
        [input.id]
      );
      return { success: true };
    }),

  // ── Bulk import OSINT entries into a monitoring group ───────────────────────
  bulkImport: protectedProcedure
    .input(z.object({
      groupId: z.number(),
      entryIds: z.array(z.number()).min(1).max(500),
    }))
    .mutation(async ({ input, ctx }) => {
      // Verify group exists
      const groups = await rawQuery(`SELECT id, name FROM monitoring_groups WHERE id = ?`, [input.groupId]) as any[];
      if (groups.length === 0) throw new TRPCError({ code: "NOT_FOUND", message: "Monitoring group not found" });

      // Fetch the OSINT entries
      const placeholders = input.entryIds.map(() => "?").join(",");
      const osintEntries = await rawQuery(
        `SELECT id, title, summary, source, source_url, severity, monitor_id, region, category FROM razor_osint_entries WHERE id IN (${placeholders})`,
        input.entryIds
      ) as any[];

      if (osintEntries.length === 0) throw new TRPCError({ code: "NOT_FOUND", message: "No OSINT entries found" });

      // Check for duplicates (entries already imported)
      const existingRows = await rawQuery(
        `SELECT razorEntryId FROM monitoring_group_entries WHERE groupId = ? AND razorEntryId IN (${placeholders})`,
        [input.groupId, ...input.entryIds]
      ) as any[];
      const existingIds = new Set(existingRows.map((r: any) => r.razorEntryId));

      let imported = 0;
      let skipped = 0;

      for (const entry of osintEntries) {
        if (existingIds.has(entry.id)) {
          skipped++;
          continue;
        }

        // Map OSINT severity to monitoring entry severity
        const severity = entry.severity || "medium";
        // Derive sentiment from severity as a default
        const sentiment = severity === "critical" || severity === "high" ? "negative" : "neutral";

        await rawExecute(
          `INSERT INTO monitoring_group_entries (tenantId, groupId, mge_title, mge_content, mge_source, mge_sentiment, mge_severity, analystNotes, razorEntryId, mge_createdBy)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            ctx.user.tenantId ?? 1,
            input.groupId,
            entry.title,
            entry.summary || null,
            entry.source_url || entry.source || null,
            sentiment,
            severity,
            `Imported from OSINT feed (${entry.monitor_id || "unknown"} / ${entry.category || "general"})`,
            entry.id,
            ctx.user.id,
          ]
        );
        imported++;
      }

      return { success: true, imported, skipped, total: osintEntries.length };
    }),

  // ── Update digest settings for a monitoring group ──────────────────────────
  updateDigestSettings: protectedProcedure
    .input(z.object({
      id: z.number(),
      digestCadence: z.enum(["none", "daily", "weekly", "monthly"]),
      digestRecipients: z.string().max(2000).optional(), // comma-separated emails
    }))
    .mutation(async ({ input }) => {
      await rawExecute(
        `UPDATE monitoring_groups SET digestCadence = ?, digestRecipients = ? WHERE id = ?`,
        [input.digestCadence, input.digestRecipients ?? null, input.id]
      );
      return { success: true };
    }),

  // ── Get analytics for monitoring groups ─────────────────────────────────────
  getGroupAnalytics: protectedProcedure
    .input(z.object({
      groupId: z.number().optional(),
      days: z.number().min(7).max(365).default(30),
    }).optional())
    .query(async ({ input }) => {
      const days = input?.days ?? 30;
      const groupFilter = input?.groupId ? "AND groupId = ?" : "";
      const groupParams = input?.groupId ? [input.groupId] : [];

      // Entry volume by day
      const volumeRows = await rawQuery(
        `SELECT DATE(mge_createdAt) as date, COUNT(*) as count 
         FROM monitoring_group_entries 
         WHERE mge_createdAt >= DATE_SUB(NOW(), INTERVAL ? DAY) ${groupFilter}
         GROUP BY DATE(mge_createdAt) ORDER BY date ASC`,
        [days, ...groupParams]
      ) as any[];

      // Escalation rate by day
      const escalationRows = await rawQuery(
        `SELECT DATE(mge_createdAt) as date, 
           COUNT(*) as total, 
           SUM(CASE WHEN mge_escalated = 1 THEN 1 ELSE 0 END) as escalated
         FROM monitoring_group_entries 
         WHERE mge_createdAt >= DATE_SUB(NOW(), INTERVAL ? DAY) ${groupFilter}
         GROUP BY DATE(mge_createdAt) ORDER BY date ASC`,
        [days, ...groupParams]
      ) as any[];

      // Sentiment distribution
      const sentimentRows = await rawQuery(
        `SELECT mge_sentiment as sentiment, COUNT(*) as count 
         FROM monitoring_group_entries 
         WHERE mge_createdAt >= DATE_SUB(NOW(), INTERVAL ? DAY) ${groupFilter}
         GROUP BY mge_sentiment`,
        [days, ...groupParams]
      ) as any[];

      // Severity distribution
      const severityRows = await rawQuery(
        `SELECT mge_severity as severity, COUNT(*) as count 
         FROM monitoring_group_entries 
         WHERE mge_createdAt >= DATE_SUB(NOW(), INTERVAL ? DAY) ${groupFilter}
         GROUP BY mge_severity`,
        [days, ...groupParams]
      ) as any[];

      // Per-group breakdown (if no specific group selected)
      let groupBreakdown: any[] = [];
      if (!input?.groupId) {
        groupBreakdown = await rawQuery(
          `SELECT mg.id, mg.name, mg.mg_status as status, mg.mg_priority as priority,
             COUNT(mge.id) as entryCount,
             SUM(CASE WHEN mge.mge_escalated = 1 THEN 1 ELSE 0 END) as escalatedCount,
             SUM(CASE WHEN mge.mge_sentiment = 'negative' THEN 1 ELSE 0 END) as negativeCount
           FROM monitoring_groups mg
           LEFT JOIN monitoring_group_entries mge ON mge.groupId = mg.id 
             AND mge.mge_createdAt >= DATE_SUB(NOW(), INTERVAL ? DAY)
           GROUP BY mg.id ORDER BY entryCount DESC`,
          [days]
        ) as any[];
      }

      return {
        volumeByDay: volumeRows,
        escalationByDay: escalationRows,
        sentimentDistribution: sentimentRows,
        severityDistribution: severityRows,
        groupBreakdown,
      };
    }),

  // ── Stats for monitoring groups dashboard ───────────────────────────────────
  stats: protectedProcedure
    .query(async () => {
      const rows = await rawQuery(`
        SELECT 
          COUNT(*) as totalGroups,
          SUM(CASE WHEN mg_status = 'active' THEN 1 ELSE 0 END) as activeGroups,
          SUM(CASE WHEN mg_status = 'paused' THEN 1 ELSE 0 END) as pausedGroups,
          SUM(CASE WHEN mg_priority = 'critical' THEN 1 ELSE 0 END) as criticalGroups,
          (SELECT COUNT(*) FROM monitoring_group_entries) as totalEntries,
          (SELECT COUNT(*) FROM monitoring_group_entries WHERE mge_escalated = 1) as totalEscalated,
          (SELECT COUNT(*) FROM monitoring_group_entries WHERE mge_createdAt >= DATE_SUB(NOW(), INTERVAL 24 HOUR)) as entries24h
        FROM monitoring_groups
      `, []) as any[];
      return rows[0] ?? {};
    }),
});
