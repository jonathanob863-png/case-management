/**
 * Notification Rules Engine
 * User-configurable alert triggers — e.g. "alert me when RAZOR entry matches a monitored location"
 * or "SLA breach on a case triggers a notification"
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { notifyOwner } from "../_core/notification";
import mysql from "mysql2/promise";

async function getRawConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

export const RULE_TRIGGERS = [
  { key: "razor_severity", label: "RAZOR entry at or above severity", description: "Fires when a new RAZOR entry is created matching the configured severity threshold" },
  { key: "razor_keyword", label: "RAZOR entry contains keyword", description: "Fires when a RAZOR entry title or summary contains the configured keyword" },
  { key: "razor_country", label: "RAZOR entry for monitored country", description: "Fires when a RAZOR entry is created for a specific country" },
  { key: "case_sla_breach", label: "Case SLA breach", description: "Fires when a case exceeds its SLA deadline without being resolved" },
  { key: "case_status_change", label: "Case status change", description: "Fires when any case changes to the configured status" },
  { key: "country_risk_change", label: "Country risk rating change", description: "Fires when a country's risk rating changes" },
  { key: "iso_overdue_action", label: "ISO overdue corrective action", description: "Fires when a corrective action passes its due date without being completed" },
  { key: "new_case_high_priority", label: "New high-priority case", description: "Fires when a new case is created with HIGH or CRITICAL priority" },
] as const;

export const notificationRulesRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    const conn = await getRawConn();
    try {
      const [rows] = await conn.execute(
        "SELECT * FROM notification_rules WHERE created_by = ? OR is_global = 1 ORDER BY created_at DESC",
        [ctx.user.id]
      ) as [any[], any];
      return rows as any[];
    } finally {
      await conn.end();
    }
  }),

  create: protectedProcedure
    .input(z.object({
      name: z.string().min(1),
      triggerType: z.string().min(1),
      triggerValue: z.string().max(1024).optional(),
      notifyViaInApp: z.boolean().default(true),
      notifyViaOwner: z.boolean().default(false),
      isGlobal: z.boolean().default(false),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        await conn.execute(
          `INSERT INTO notification_rules (name, trigger_type, trigger_value, notify_via_in_app, notify_via_owner, is_global, is_active, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?, NOW(), NOW())`,
          [
            input.name, input.triggerType, input.triggerValue ?? null,
            input.notifyViaInApp ? 1 : 0, input.notifyViaOwner ? 1 : 0,
            input.isGlobal ? 1 : 0, ctx.user.id,
          ]
        );
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  toggle: protectedProcedure
    .input(z.object({ id: z.number(), isActive: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        await conn.execute(
          "UPDATE notification_rules SET is_active = ?, updated_at = NOW() WHERE id = ?",
          [input.isActive ? 1 : 0, input.id]
        );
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
        await conn.execute("DELETE FROM notification_rules WHERE id = ?", [input.id]);
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  // Evaluate all active rules against a new event
  // Called internally when RAZOR entries, cases, etc. are created/updated
  evaluateRules: protectedProcedure
    .input(z.object({
      eventType: z.enum(["razor_new", "case_created", "case_status_changed", "country_risk_changed", "iso_action_overdue", "case_sla_breached"]),
      eventData: z.object({
        id: z.number().optional(),
        title: z.string().max(512).optional(),
        summary: z.string().max(100000).optional(),
        severity: z.string().max(1024).optional(),
        country: z.string().max(1024).optional(),
        location: z.string().max(1024).optional(),
        status: z.string().max(1024).optional(),
        priority: z.string().max(1024).optional(),
        countryName: z.string().max(1024).optional(),
        oldRating: z.string().max(1024).optional(),
        newRating: z.string().max(1024).optional(),
      }),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const [rules] = await conn.execute(
          "SELECT * FROM notification_rules WHERE is_active = 1"
        ) as [any[], any];

        const SEV_ORDER = ["INFO", "LOW", "MEDIUM", "HIGH", "CRITICAL"];
        const fired: string[] = [];

        for (const rule of rules as any[]) {
          let shouldFire = false;
          const ev = input.eventData;

          switch (rule.trigger_type) {
            case "razor_severity":
              if (input.eventType === "razor_new" && ev.severity) {
                const threshold = SEV_ORDER.indexOf(rule.trigger_value ?? "HIGH");
                const actual = SEV_ORDER.indexOf(ev.severity);
                shouldFire = actual >= threshold;
              }
              break;
            case "razor_keyword":
              if (input.eventType === "razor_new" && rule.trigger_value) {
                const kw = rule.trigger_value.toLowerCase();
                shouldFire = (ev.title ?? "").toLowerCase().includes(kw) ||
                             (ev.summary ?? "").toLowerCase().includes(kw);
              }
              break;
            case "razor_country":
              if (input.eventType === "razor_new" && rule.trigger_value) {
                const country = rule.trigger_value.toLowerCase();
                shouldFire = (ev.country ?? "").toLowerCase().includes(country) ||
                             (ev.location ?? "").toLowerCase().includes(country);
              }
              break;
            case "case_status_change":
              if (input.eventType === "case_status_changed" && rule.trigger_value) {
                shouldFire = ev.status?.toLowerCase() === rule.trigger_value.toLowerCase();
              }
              break;
            case "new_case_high_priority":
              if (input.eventType === "case_created") {
                shouldFire = ev.priority === "HIGH" || ev.priority === "CRITICAL";
              }
              break;
            case "country_risk_change":
              if (input.eventType === "country_risk_changed") {
                shouldFire = !rule.trigger_value || !!(ev.countryName?.toLowerCase().includes(rule.trigger_value.toLowerCase()));
              }
              break;
            case "case_sla_breach":
              if (input.eventType === "case_sla_breached") {
                // Fire for any SLA breach, or filter by priority if trigger_value is set
                if (rule.trigger_value) {
                  shouldFire = ev.priority?.toLowerCase() === rule.trigger_value.toLowerCase();
                } else {
                  shouldFire = true;
                }
              }
              break;
            case "iso_overdue_action":
              if (input.eventType === "iso_action_overdue") {
                shouldFire = true;
              }
              break;
          }

          if (shouldFire) {
            fired.push(rule.name);
            // Log the notification
            await conn.execute(
              `INSERT INTO notification_rule_logs (rule_id, event_type, event_data, fired_at) VALUES (?, ?, ?, NOW())`,
              [rule.id, input.eventType, JSON.stringify(input.eventData)]
            );
            // Send in-app notification
            if (rule.notify_via_in_app) {
              await conn.execute(
                `INSERT INTO notifications (user_id, title, message, type, is_read, created_at) VALUES (?, ?, ?, 'alert', 0, NOW())`,
                [
                  rule.created_by,
                  `Alert: ${rule.name}`,
                  `${ev.title ?? ev.countryName ?? "Event"} triggered rule "${rule.name}"`,
                ]
              );
            }
            // Send owner notification
            if (rule.notify_via_owner) {
              await notifyOwner({
                title: `Alert: ${rule.name}`,
                content: `Rule "${rule.name}" fired.\nEvent: ${input.eventType}\nDetails: ${ev.title ?? ev.countryName ?? JSON.stringify(ev)}`,
              });
            }
          }
        }

        return { fired, count: fired.length };
      } finally {
        await conn.end();
      }
    }),

  // Get recent rule fire log
  recentLogs: protectedProcedure
    .input(z.object({ limit: z.number().default(20) }))
    .query(async () => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute(
          `SELECT l.*, r.name as rule_name, r.trigger_type
           FROM notification_rule_logs l
           LEFT JOIN notification_rules r ON r.id = l.rule_id
           ORDER BY l.fired_at DESC LIMIT 50`
        ) as [any[], any];
        return rows as any[];
      } finally {
        await conn.end();
      }
    }),

  getTriggerTypes: protectedProcedure.query(async () => {
    return RULE_TRIGGERS;
  }),
});
