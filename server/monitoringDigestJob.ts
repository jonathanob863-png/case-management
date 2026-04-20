/**
 * Monitoring Group Digest Job
 * Generates and sends periodic digest reports for active monitoring groups.
 * Runs every 30 minutes, checks each group's cadence to decide if a digest is due.
 */
import { rawQuery, rawExecute } from "./rawDb";
import { sendEmailNotification } from "./emailNotifications";
import { notifyOwner } from "./_core/notification";
import { logger } from "./logger";

let digestInterval: ReturnType<typeof setInterval> | null = null;

export function startMonitoringDigestJob() {
  logger.info("[MonitoringDigest] Job started — checking every 30 minutes");
  digestInterval = setInterval(runDigest, 30 * 60 * 1000);
  // Run once on startup after a short delay
  setTimeout(runDigest, 15_000);
}

export function stopMonitoringDigestJob() {
  if (digestInterval) {
    clearInterval(digestInterval);
    digestInterval = null;
    logger.info("[MonitoringDigest] Job stopped");
  }
}

async function runDigest() {
  try {
    // Get all active monitoring groups with a cadence set
    // digestCadence is the authoritative field; mg_cadence is the legacy fallback
    const groups = await rawQuery<any>(
      `SELECT *, COALESCE(NULLIF(digestCadence, 'none'), mg_cadence) AS effectiveCadence FROM monitoring_groups WHERE mg_status = 'active' AND COALESCE(NULLIF(digestCadence, 'none'), mg_cadence) IN ('daily', 'weekly', 'monthly')`,
      []
    );

    if (groups.length === 0) return;

    const now = new Date();

    for (const group of groups) {
      try {
        const lastDigest = group.lastDigestSentAt ? new Date(group.lastDigestSentAt) : null;
        const hoursSinceLast = lastDigest
          ? (now.getTime() - lastDigest.getTime()) / (1000 * 60 * 60)
          : Infinity;

        // effectiveCadence is computed in the SQL query: COALESCE(NULLIF(digestCadence,'none'), mg_cadence)
        const cadence = group.effectiveCadence;
        if (cadence === "daily" && hoursSinceLast < 23) continue;
        if (cadence === "weekly" && hoursSinceLast < 167) continue;
        if (cadence === "monthly" && hoursSinceLast < 719) continue; // ~30 days

        // Determine the period to report on
        const periodHours = cadence === "daily" ? 24 : cadence === "weekly" ? 168 : 720;
        const since = new Date(now.getTime() - periodHours * 60 * 60 * 1000).toISOString();

        // Gather entry stats for the period
        const entryStats = await rawQuery<any>(
          `SELECT 
            COUNT(*) as totalEntries,
            SUM(CASE WHEN mge_escalated = 1 THEN 1 ELSE 0 END) as escalatedCount,
            SUM(CASE WHEN mge_dismissed = 1 THEN 1 ELSE 0 END) as dismissedCount,
            SUM(CASE WHEN mge_severity = 'critical' THEN 1 ELSE 0 END) as criticalCount,
            SUM(CASE WHEN mge_severity = 'high' THEN 1 ELSE 0 END) as highCount,
            SUM(CASE WHEN mge_sentiment = 'negative' THEN 1 ELSE 0 END) as negativeCount,
            SUM(CASE WHEN mge_sentiment = 'positive' THEN 1 ELSE 0 END) as positiveCount
           FROM monitoring_group_entries 
           WHERE groupId = ? AND mge_createdAt >= ?`,
          [group.id, since]
        );
        const stats = entryStats[0] || {};
        const total = Number(stats.totalEntries) || 0;

        // Get recent escalated entries for highlights
        const escalatedEntries = await rawQuery<any>(
          `SELECT mge_title, mge_severity, mge_sentiment, escalatedTo, escalationNotes, escalatedAt
           FROM monitoring_group_entries 
           WHERE groupId = ? AND mge_escalated = 1 AND mge_createdAt >= ?
           ORDER BY escalatedAt DESC LIMIT 5`,
          [group.id, since]
        );

        // Get top entries by severity
        const topEntries = await rawQuery<any>(
          `SELECT mge_title, mge_severity, mge_sentiment, mge_source, mge_createdAt
           FROM monitoring_group_entries 
           WHERE groupId = ? AND mge_createdAt >= ? AND mge_dismissed = 0
           ORDER BY FIELD(mge_severity, 'critical', 'high', 'medium', 'low'), mge_createdAt DESC
           LIMIT 10`,
          [group.id, since]
        );

        // Build the digest content
        const periodLabel = cadence === "daily" ? "Daily" : cadence === "weekly" ? "Weekly" : "Monthly";
        const escalatedCount = Number(stats.escalatedCount) || 0;
        const criticalCount = Number(stats.criticalCount) || 0;
        const highCount = Number(stats.highCount) || 0;
        const negativeCount = Number(stats.negativeCount) || 0;

        const subject = `${periodLabel} Monitoring Digest: ${group.name} — ${total} entries${escalatedCount > 0 ? `, ${escalatedCount} escalated` : ""}`;

        // Build plain text body
        let bodyText = `${periodLabel} Monitoring Digest\n`;
        bodyText += `${"=".repeat(50)}\n\n`;
        bodyText += `Group: ${group.name}\n`;
        bodyText += `Period: ${new Date(since).toLocaleDateString()} — ${now.toLocaleDateString()}\n`;
        bodyText += `Case: ${group.linkedCaseRef || "N/A"}\n`;
        bodyText += `Analyst: ${group.assignedAnalystName || "Unassigned"}\n\n`;

        bodyText += `SUMMARY\n${"-".repeat(30)}\n`;
        bodyText += `Total Entries: ${total}\n`;
        bodyText += `Escalated: ${escalatedCount}\n`;
        bodyText += `Critical: ${criticalCount}\n`;
        bodyText += `High: ${highCount}\n`;
        bodyText += `Negative Sentiment: ${negativeCount}\n`;
        bodyText += `Positive Sentiment: ${Number(stats.positiveCount) || 0}\n\n`;

        if (escalatedEntries.length > 0) {
          bodyText += `ESCALATIONS\n${"-".repeat(30)}\n`;
          for (const e of escalatedEntries) {
            bodyText += `• [${(e.mge_severity || "medium").toUpperCase()}] ${e.mge_title}\n`;
            bodyText += `  Escalated to: ${e.escalatedTo || "Team"}\n`;
            if (e.escalationNotes) bodyText += `  Notes: ${e.escalationNotes.slice(0, 200)}\n`;
            bodyText += "\n";
          }
        }

        if (topEntries.length > 0) {
          bodyText += `TOP ENTRIES\n${"-".repeat(30)}\n`;
          for (const e of topEntries) {
            bodyText += `• [${(e.mge_severity || "medium").toUpperCase()}] ${e.mge_title}`;
            if (e.mge_sentiment) bodyText += ` (${e.mge_sentiment})`;
            bodyText += "\n";
            if (e.mge_source) bodyText += `  Source: ${e.mge_source}\n`;
          }
        }

        bodyText += `\n${"=".repeat(50)}\n`;
        bodyText += `Generated: ${now.toISOString()}\n`;

        // Build HTML body
        const severityBadge = (sev: string) => {
          const colors: Record<string, string> = { critical: "#dc2626", high: "#ea580c", medium: "#2563eb", low: "#6b7280" };
          return `<span style="background:${colors[sev] || "#6b7280"};color:#fff;padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600">${(sev || "medium").toUpperCase()}</span>`;
        };

        let bodyHtml = `
          <div style="font-family:system-ui,-apple-system,sans-serif;max-width:640px;margin:0 auto;background:#0f172a;color:#e2e8f0;border-radius:8px;overflow:hidden">
            <div style="background:#1e293b;padding:20px 24px;border-bottom:2px solid #334155">
              <h1 style="margin:0;font-size:18px;color:#f1f5f9">${periodLabel} Monitoring Digest</h1>
              <p style="margin:4px 0 0;font-size:13px;color:#94a3b8">${group.name} — ${new Date(since).toLocaleDateString()} to ${now.toLocaleDateString()}</p>
            </div>
            <div style="padding:20px 24px">
              <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:20px">
                <div style="background:#1e293b;border-radius:6px;padding:12px 16px;flex:1;min-width:100px;text-align:center">
                  <div style="font-size:24px;font-weight:700;color:#f1f5f9">${total}</div>
                  <div style="font-size:11px;color:#94a3b8;text-transform:uppercase">Entries</div>
                </div>
                <div style="background:#1e293b;border-radius:6px;padding:12px 16px;flex:1;min-width:100px;text-align:center">
                  <div style="font-size:24px;font-weight:700;color:${escalatedCount > 0 ? '#ef4444' : '#f1f5f9'}">${escalatedCount}</div>
                  <div style="font-size:11px;color:#94a3b8;text-transform:uppercase">Escalated</div>
                </div>
                <div style="background:#1e293b;border-radius:6px;padding:12px 16px;flex:1;min-width:100px;text-align:center">
                  <div style="font-size:24px;font-weight:700;color:${criticalCount > 0 ? '#dc2626' : '#f1f5f9'}">${criticalCount}</div>
                  <div style="font-size:11px;color:#94a3b8;text-transform:uppercase">Critical</div>
                </div>
                <div style="background:#1e293b;border-radius:6px;padding:12px 16px;flex:1;min-width:100px;text-align:center">
                  <div style="font-size:24px;font-weight:700;color:${negativeCount > 0 ? '#f97316' : '#f1f5f9'}">${negativeCount}</div>
                  <div style="font-size:11px;color:#94a3b8;text-transform:uppercase">Negative</div>
                </div>
              </div>`;

        if (escalatedEntries.length > 0) {
          bodyHtml += `<h2 style="font-size:14px;color:#f1f5f9;margin:20px 0 10px;border-bottom:1px solid #334155;padding-bottom:6px">Escalations</h2>`;
          for (const e of escalatedEntries) {
            bodyHtml += `
              <div style="background:#1e293b;border-left:3px solid #ef4444;padding:10px 14px;margin-bottom:8px;border-radius:0 6px 6px 0">
                <div>${severityBadge(e.mge_severity)} <strong style="color:#f1f5f9">${e.mge_title}</strong></div>
                <div style="font-size:12px;color:#94a3b8;margin-top:4px">To: ${e.escalatedTo || "Team"}</div>
                ${e.escalationNotes ? `<div style="font-size:12px;color:#cbd5e1;margin-top:4px">${e.escalationNotes.slice(0, 200)}</div>` : ""}
              </div>`;
          }
        }

        if (topEntries.length > 0) {
          bodyHtml += `<h2 style="font-size:14px;color:#f1f5f9;margin:20px 0 10px;border-bottom:1px solid #334155;padding-bottom:6px">Top Entries</h2>`;
          for (const e of topEntries) {
            const sentimentColor = e.mge_sentiment === "negative" ? "#ef4444" : e.mge_sentiment === "positive" ? "#22c55e" : "#94a3b8";
            bodyHtml += `
              <div style="padding:8px 0;border-bottom:1px solid #1e293b">
                <div>${severityBadge(e.mge_severity)} <span style="color:#f1f5f9">${e.mge_title}</span> <span style="color:${sentimentColor};font-size:11px">(${e.mge_sentiment || "neutral"})</span></div>
                ${e.mge_source ? `<div style="font-size:11px;color:#60a5fa;margin-top:2px">${e.mge_source}</div>` : ""}
              </div>`;
          }
        }

        bodyHtml += `
              <div style="margin-top:20px;padding-top:12px;border-top:1px solid #334155;font-size:11px;color:#64748b">
                Case: ${group.linkedCaseRef || "N/A"} | Analyst: ${group.assignedAnalystName || "Unassigned"} | Generated: ${now.toISOString().slice(0, 16)}
              </div>
            </div>
          </div>`;

        // Build recipient list: digestRecipients (comma-separated) + requester + analyst
        const recipientSet = new Set<string>();
        if (group.digestRecipients) {
          group.digestRecipients.split(',').map((e: string) => e.trim()).filter(Boolean).forEach((e: string) => recipientSet.add(e));
        }
        if (group.requesterEmail) recipientSet.add(group.requesterEmail);
        if (group.assignedAnalystEmail) recipientSet.add(group.assignedAnalystEmail);

        for (const recipientEmail of recipientSet) {
          try {
            await sendEmailNotification({
              to: recipientEmail,
              subject,
              bodyText,
              bodyHtml,
            });
          } catch (emailErr) {
            logger.error({ err: emailErr }, `[MonitoringDigest] Email failed for ${recipientEmail} on group ${group.id}:`);
          }
        }

        // Always notify owner for visibility
        if (total > 0 || escalatedCount > 0) {
          try {
            await notifyOwner({ title: subject, content: bodyText.slice(0, 2000) });
          } catch { /* non-blocking */ }
        }

        // Store digest in in_app_notifications
        try {
          await rawExecute(
            `INSERT INTO in_app_notifications (title, message, type, \`read\`, link, created_at) VALUES (?, ?, 'digest', 0, ?, NOW())`,
            [subject, bodyText.slice(0, 2000), `/razor`]
          );
        } catch { /* non-blocking */ }

        // Update last digest sent timestamp
        await rawExecute(
          `UPDATE monitoring_groups SET lastDigestSentAt = NOW() WHERE id = ?`,
          [group.id]
        );

        logger.info(`[MonitoringDigest] Sent ${cadence} digest for group "${group.name}" (${total} entries, ${escalatedCount} escalated)`);
      } catch (groupErr) {
        logger.error({ err: groupErr }, `[MonitoringDigest] Error processing group ${group.id}:`);
      }
    }
  } catch (err) {
    logger.error({ err: err }, "[MonitoringDigest] Error:");
  }
}
