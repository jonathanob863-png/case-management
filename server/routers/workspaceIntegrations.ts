import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";

// ─── WORKSPACE INTEGRATIONS ROUTER ───────────────────────────────────────────
// Manages Slack, Teams, Google Chat, and Email webhook integrations.
// Sends notifications to configured channels when platform events occur.

const EVENT_TYPES = [
  "new_case",
  "case_completed",
  "high_priority_case",
  "razor_critical",
  "razor_high",
  "gdpr_breach",
  "location_alert",
  "daily_brief_ready",
  "weekly_report_ready",
  "proximity_alert",
  "subject_alert",
] as const;

export const workspaceIntegrationsRouter = router({
  // List all integrations
  list: protectedProcedure.query(async () => {
    const db = getDb();
    const [rows] = await (db as any).execute(
      `SELECT id, name, platform, channelName, isActive, triggerEvents, testStatus, lastTestedAt, lastSentAt, messagesSent, createdAt 
       FROM workspace_integrations ORDER BY platform, name`
    ) as [any[], any];
    return rows.map((r: any) => ({
      ...r,
      triggerEvents: r.triggerEvents ? JSON.parse(r.triggerEvents) : [],
    }));
  }),

  // Get event log for an integration
  getEventLog: protectedProcedure
    .input(z.object({ integrationId: z.number(), limit: z.number().default(50) }))
    .query(async ({ input }) => {
      const db = getDb();
      const [rows] = await (db as any).execute(
        `SELECT * FROM workspace_event_log WHERE integrationId = ? ORDER BY createdAt DESC LIMIT ?`,
        [input.integrationId, input.limit]
      ) as [any[], any];
      return rows;
    }),

  // Create a new integration
  create: protectedProcedure
    .input(z.object({
      name: z.string().min(1),
      platform: z.enum(["slack", "teams", "google_chat", "email"]),
      webhookUrl: z.string().url().optional(),
      channelName: z.string().optional(),
      triggerEvents: z.array(z.string()).default([]),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const [result] = await (db as any).execute(
        `INSERT INTO workspace_integrations (name, platform, webhookUrl, channelName, triggerEvents, createdBy) VALUES (?,?,?,?,?,?)`,
        [input.name, input.platform, input.webhookUrl || null, input.channelName || null, JSON.stringify(input.triggerEvents), ctx.user.id]
      ) as [any, any];
      return { id: result.insertId };
    }),

  // Update an integration
  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().optional(),
      webhookUrl: z.string().optional(),
      channelName: z.string().optional(),
      isActive: z.boolean().optional(),
      triggerEvents: z.array(z.string()).optional(),
    }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const updates: string[] = [];
      const values: any[] = [];

      if (input.name !== undefined) { updates.push("name=?"); values.push(input.name); }
      if (input.webhookUrl !== undefined) { updates.push("webhookUrl=?"); values.push(input.webhookUrl); }
      if (input.channelName !== undefined) { updates.push("channelName=?"); values.push(input.channelName); }
      if (input.isActive !== undefined) { updates.push("isActive=?"); values.push(input.isActive ? 1 : 0); }
      if (input.triggerEvents !== undefined) { updates.push("triggerEvents=?"); values.push(JSON.stringify(input.triggerEvents)); }

      if (updates.length === 0) return { success: true };
      updates.push("updatedAt=NOW()");
      values.push(input.id);

      await (db as any).execute(
        `UPDATE workspace_integrations SET ${updates.join(", ")} WHERE id=?`, values
      );
      return { success: true };
    }),

  // Delete an integration
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await (db as any).execute(`DELETE FROM workspace_integrations WHERE id=?`, [input.id]);
      return { success: true };
    }),

  // Test an integration by sending a test message
  test: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const [[integration]] = await (db as any).execute(
        `SELECT * FROM workspace_integrations WHERE id=?`, [input.id]
      ) as [any[], any];
      if (!integration) throw new Error("Integration not found");

      const testPayload = buildTestPayload(integration.platform);
      let success = false;
      let errorMessage = "";

      try {
        if (integration.webhookUrl) {
          const response = await fetch(integration.webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(testPayload),
          });
          success = response.ok;
          if (!success) {
            errorMessage = `HTTP ${response.status}: ${await response.text()}`;
          }
        } else {
          // Email integration - just mark as tested
          success = true;
        }
      } catch (err: any) {
        errorMessage = err.message;
      }

      await (db as any).execute(
        `UPDATE workspace_integrations SET testStatus=?, lastTestedAt=NOW(), updatedAt=NOW() WHERE id=?`,
        [success ? "ok" : "failed", input.id]
      );

      await (db as any).execute(
        `INSERT INTO workspace_event_log (integrationId, eventType, payload, status, errorMessage) VALUES (?,?,?,?,?)`,
        [input.id, "test", JSON.stringify(testPayload), success ? "sent" : "failed", errorMessage || null]
      );

      return { success, errorMessage };
    }),

  // Send a notification to all active integrations for an event type
  sendNotification: protectedProcedure
    .input(z.object({
      eventType: z.string(),
      title: z.string(),
      message: z.string(),
      severity: z.enum(["info", "warning", "critical"]).default("info"),
      link: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const [integrations] = await (db as any).execute(
        `SELECT * FROM workspace_integrations WHERE isActive=1`
      ) as [any[], any];

      let sent = 0;
      let failed = 0;

      for (const integration of integrations) {
        const events: string[] = integration.triggerEvents ? JSON.parse(integration.triggerEvents) : [];
        if (events.length > 0 && !events.includes(input.eventType)) continue;

        const payload = buildNotificationPayload(integration.platform, {
          title: input.title,
          message: input.message,
          severity: input.severity,
          link: input.link,
          eventType: input.eventType,
        });

        let success = false;
        let errorMessage = "";

        try {
          if (integration.webhookUrl) {
            const response = await fetch(integration.webhookUrl, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });
            success = response.ok;
            if (!success) errorMessage = `HTTP ${response.status}`;
          } else {
            success = true; // Email handled separately
          }
        } catch (err: any) {
          errorMessage = err.message;
        }

        await (db as any).execute(
          `INSERT INTO workspace_event_log (integrationId, eventType, payload, status, errorMessage) VALUES (?,?,?,?,?)`,
          [integration.id, input.eventType, JSON.stringify(payload), success ? "sent" : "failed", errorMessage || null]
        );

        if (success) {
          await (db as any).execute(
            `UPDATE workspace_integrations SET messagesSent=messagesSent+1, lastSentAt=NOW() WHERE id=?`,
            [integration.id]
          );
          sent++;
        } else {
          failed++;
        }
      }

      return { sent, failed };
    }),

  // Get available event types
  getEventTypes: protectedProcedure.query(() => {
    return EVENT_TYPES.map(e => ({
      value: e,
      label: e.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase()),
    }));
  }),
});

// ─── PAYLOAD BUILDERS ─────────────────────────────────────────────────────────

function buildTestPayload(platform: string) {
  const text = "✅ *Operations Intelligence Platform* — Test connection successful. Your webhook integration is working correctly.";
  
  if (platform === "slack") {
    return { text, blocks: [{ type: "section", text: { type: "mrkdwn", text } }] };
  }
  if (platform === "teams") {
    return {
      "@type": "MessageCard",
      "@context": "http://schema.org/extensions",
      themeColor: "0076D7",
      summary: "Test Connection",
      sections: [{ activityTitle: "Test Connection", activityText: "Webhook integration is working correctly." }]
    };
  }
  if (platform === "google_chat") {
    return { text };
  }
  return { text };
}

function buildNotificationPayload(platform: string, opts: {
  title: string;
  message: string;
  severity: string;
  link?: string;
  eventType: string;
}) {
  const emoji = opts.severity === "critical" ? "🔴" : opts.severity === "warning" ? "🟡" : "🟢";
  const text = `${emoji} *${opts.title}*\n${opts.message}${opts.link ? `\n<${opts.link}|View in Portal>` : ""}`;

  if (platform === "slack") {
    return {
      text: `${emoji} ${opts.title}`,
      blocks: [
        {
          type: "section",
          text: { type: "mrkdwn", text: `${emoji} *${opts.title}*\n${opts.message}` }
        },
        ...(opts.link ? [{
          type: "actions",
          elements: [{ type: "button", text: { type: "plain_text", text: "View in Portal" }, url: opts.link }]
        }] : [])
      ]
    };
  }
  if (platform === "teams") {
    const colorMap: Record<string, string> = { critical: "FF0000", warning: "FFA500", info: "0076D7" };
    return {
      "@type": "MessageCard",
      "@context": "http://schema.org/extensions",
      themeColor: colorMap[opts.severity] || "0076D7",
      summary: opts.title,
      sections: [{
        activityTitle: opts.title,
        activityText: opts.message,
        ...(opts.link ? { potentialAction: [{ "@type": "OpenUri", name: "View in Portal", targets: [{ os: "default", uri: opts.link }] }] } : {})
      }]
    };
  }
  if (platform === "google_chat") {
    return {
      cards: [{
        header: { title: opts.title },
        sections: [{
          widgets: [
            { textParagraph: { text: opts.message } },
            ...(opts.link ? [{ buttons: [{ textButton: { text: "View in Portal", onClick: { openLink: { url: opts.link } } } }] }] : [])
          ]
        }]
      }]
    };
  }
  return { text };
}

// Export the send function for use by other routers
export async function sendWorkspaceNotification(eventType: string, title: string, message: string, severity: "info" | "warning" | "critical" = "info", link?: string) {
  const db = getDb();
  try {
    const [integrations] = await (db as any).execute(
      `SELECT * FROM workspace_integrations WHERE isActive=1`
    ) as [any[], any];

    for (const integration of integrations) {
      const events: string[] = integration.triggerEvents ? JSON.parse(integration.triggerEvents) : [];
      if (events.length > 0 && !events.includes(eventType)) continue;

      const payload = buildNotificationPayload(integration.platform, { title, message, severity, link, eventType });

      try {
        if (integration.webhookUrl) {
          const response = await fetch(integration.webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          const success = response.ok;
          await (db as any).execute(
            `INSERT INTO workspace_event_log (integrationId, eventType, payload, status) VALUES (?,?,?,?)`,
            [integration.id, eventType, JSON.stringify(payload), success ? "sent" : "failed"]
          );
          if (success) {
            await (db as any).execute(
              `UPDATE workspace_integrations SET messagesSent=messagesSent+1, lastSentAt=NOW() WHERE id=?`,
              [integration.id]
            );
          }
        }
      } catch (err) {
        // Silent fail for background notifications
      }
    }
  } catch (err) {
    // Silent fail
  }
}
