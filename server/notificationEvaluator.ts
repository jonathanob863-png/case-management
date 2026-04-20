/**
 * Standalone notification rules evaluator
 * Called internally from any router (cases, country risk, ISO audit, RAZOR)
 * without creating circular import chains.
 */
import mysql from "mysql2/promise";
import { notifyOwner } from "./_core/notification";
import { logger } from "./logger";

export type NotificationEventType =
  | "razor_new"
  | "case_created"
  | "case_status_changed"
  | "country_risk_changed"
  | "iso_action_overdue";

export interface NotificationEventData {
  id?: number;
  title?: string;
  summary?: string;
  severity?: string;
  country?: string;
  location?: string;
  status?: string;
  priority?: string;
  countryName?: string;
  oldRating?: string;
  newRating?: string;
}

async function getRawConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

/**
 * Evaluate all active notification rules against an incoming event.
 * Fire-and-forget: errors are swallowed so they never block the caller.
 */
export async function evaluateNotificationRules(
  eventType: NotificationEventType,
  eventData: NotificationEventData
): Promise<void> {
  let conn: mysql.Connection | null = null;
  try {
    conn = await getRawConn();
    const [rules] = await conn.execute(
      "SELECT * FROM notification_rules WHERE is_active = 1"
    ) as [any[], any];

    const SEV_ORDER = ["INFO", "LOW", "MEDIUM", "HIGH", "CRITICAL"];

    for (const rule of rules as any[]) {
      let shouldFire = false;
      const ev = eventData;

      switch (rule.trigger_type) {
        case "razor_severity":
          if (eventType === "razor_new" && ev.severity) {
            const threshold = SEV_ORDER.indexOf((rule.trigger_value ?? "HIGH").toUpperCase());
            const actual = SEV_ORDER.indexOf(ev.severity.toUpperCase());
            shouldFire = actual >= 0 && threshold >= 0 && actual >= threshold;
          }
          break;
        case "razor_keyword":
          if (eventType === "razor_new" && rule.trigger_value) {
            const kw = rule.trigger_value.toLowerCase();
            shouldFire =
              (ev.title ?? "").toLowerCase().includes(kw) ||
              (ev.summary ?? "").toLowerCase().includes(kw);
          }
          break;
        case "razor_country":
          if (eventType === "razor_new" && rule.trigger_value) {
            const country = rule.trigger_value.toLowerCase();
            shouldFire =
              (ev.country ?? "").toLowerCase().includes(country) ||
              (ev.location ?? "").toLowerCase().includes(country);
          }
          break;
        case "case_status_change":
          if (eventType === "case_status_changed" && rule.trigger_value) {
            shouldFire = ev.status?.toLowerCase() === rule.trigger_value.toLowerCase();
          }
          break;
        case "new_case_high_priority":
          if (eventType === "case_created") {
            // Schema uses "high" (lowercase); also accept "critical" for future-proofing
            const p = (ev.priority ?? "").toLowerCase();
            shouldFire = p === "high" || p === "critical";
          }
          break;
        case "country_risk_change":
          if (eventType === "country_risk_changed") {
            // Fire if no country filter, or if the country matches
            shouldFire =
              !rule.trigger_value ||
              !!(ev.countryName?.toLowerCase().includes(rule.trigger_value.toLowerCase()));
          }
          break;
        case "iso_overdue_action":
          if (eventType === "iso_action_overdue") {
            shouldFire = true;
          }
          break;
      }

      if (!shouldFire) continue;

      // Log the rule fire
      await conn.execute(
        `INSERT INTO notification_rule_logs (rule_id, event_type, event_data, fired_at)
         VALUES (?, ?, ?, NOW())`,
        [rule.id, eventType, JSON.stringify(eventData)]
      );

      // In-app notification
      if (rule.notify_via_in_app) {
        await conn.execute(
          `INSERT INTO notifications (user_id, title, message, type, is_read, created_at)
           VALUES (?, ?, ?, 'alert', 0, NOW())`,
          [
            rule.created_by,
            `Alert: ${rule.name}`,
            `${ev.title ?? ev.countryName ?? "Event"} triggered rule "${rule.name}"`,
          ]
        );
      }

      // Owner notification
      if (rule.notify_via_owner) {
        await notifyOwner({
          title: `Alert: ${rule.name}`,
          content: `Rule "${rule.name}" fired.\nEvent: ${eventType}\nDetails: ${ev.title ?? ev.countryName ?? JSON.stringify(ev)}`,
        }).catch(() => {});
      }
    }
  } catch (err) {
    // Never let notification failures propagate to the caller
    logger.error({ err: err }, "[NotificationEvaluator] Error:");
  } finally {
    if (conn) await conn.end().catch(() => {});
  }
}
