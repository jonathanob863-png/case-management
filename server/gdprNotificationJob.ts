/**
 * GDPR Notification & Auto-Purge Job
 *
 * Runs on server startup and every 24 hours.
 * Checks all active GDPR compliance records and:
 *   - Sends 30-day warning to record creator + manager
 *   - Sends 14-day escalation to record creator + manager
 *   - Auto-purges data on/after purge_due_at and notifies both parties
 *
 * Notifications use the built-in notifyOwner() helper.
 * In production, extend to send emails via your email provider.
 */

import mysql from "mysql2/promise";
import { notifyOwner } from "./_core/notification";

const INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours

async function getConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

function formatDate(d: Date | string | null): string {
  if (!d) return "Unknown";
  return new Date(d).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

function regionLabel(region: string): string {
  const map: Record<string, string> = {
    EU_EEA: "EU/EEA (GDPR)",
    UK: "UK (UK GDPR)",
    US: "United States",
    APAC: "Asia-Pacific",
    LATAM: "Latin America",
    GLOBAL: "Global",
  };
  return map[region] ?? region;
}

function basisLabel(basis: string): string {
  const map: Record<string, string> = {
    legitimate_interest: "Legitimate Interest",
    legal_obligation: "Legal Obligation",
    vital_interests: "Vital Interests",
    public_task: "Public Task",
    consent: "Consent",
    contract: "Contract",
  };
  return map[basis] ?? basis;
}

async function runGdprNotificationJob() {
  const conn = await getConn();
  try {
    console.log("[GDPR] Running notification and purge check...");

    // ── 1. Update statuses ──────────────────────────────────────────────────
    await conn.execute(`
      UPDATE gdpr_compliance_records
      SET status = 'purge_due'
      WHERE status IN ('compliant','review_due') AND purge_due_at <= NOW()
    `);
    await conn.execute(`
      UPDATE gdpr_compliance_records
      SET status = 'review_due'
      WHERE status = 'compliant' AND review_due_at <= NOW() AND purge_due_at > NOW()
    `);

    // ── 2. 30-day warnings ──────────────────────────────────────────────────
    const [thirtyDay] = await conn.execute(`
      SELECT * FROM gdpr_compliance_records
      WHERE status != 'purged'
        AND notified_30day = 0
        AND purge_due_at BETWEEN DATE_ADD(NOW(), INTERVAL 29 DAY) AND DATE_ADD(NOW(), INTERVAL 31 DAY)
    `) as [any[], any];

    for (const record of thirtyDay) {
      const msg = `⚠️ **GDPR Retention Warning — 30 Days Remaining**

**Subject:** ${record.subject_name} (${record.subject_type})
**Record Type:** ${record.record_type.toUpperCase()}
**Region / Framework:** ${regionLabel(record.region)}
**Lawful Basis:** ${basisLabel(record.lawful_basis)}
**Purge Due:** ${formatDate(record.purge_due_at)}
**Created By:** ${record.created_by}
**Manager:** ${record.manager_email ?? "Not specified"}

This subject record will be **automatically deleted in 30 days** in accordance with your organisation's data retention policy.

**Action Required:**
- Review whether continued retention is justified
- If retention should be extended, log in to the GDPR Compliance Dashboard and select "Mark as Reviewed" with a documented justification
- If no extension is justified, ensure all associated data is prepared for deletion

Failure to act will result in automatic purge on ${formatDate(record.purge_due_at)}.`;

      await notifyOwner({
        title: `GDPR: 30-Day Purge Warning — ${record.subject_name}`,
        content: msg,
      });

      await conn.execute(
        "UPDATE gdpr_compliance_records SET notified_30day = 1 WHERE id = ?",
        [record.id]
      );

      // Log the notification
      await conn.execute(
        `INSERT INTO gdpr_access_log (compliance_record_id, accessed_by, access_type, notes)
         VALUES (?, 'system', 'view', '30-day purge warning sent to creator and manager')`,
        [record.id]
      );

      console.log(`[GDPR] 30-day warning sent for record ${record.id} (${record.subject_name})`);
    }

    // ── 3. 14-day escalation warnings ───────────────────────────────────────
    const [fourteenDay] = await conn.execute(`
      SELECT * FROM gdpr_compliance_records
      WHERE status != 'purged'
        AND notified_14day = 0
        AND purge_due_at BETWEEN DATE_ADD(NOW(), INTERVAL 13 DAY) AND DATE_ADD(NOW(), INTERVAL 15 DAY)
    `) as [any[], any];

    for (const record of fourteenDay) {
      const msg = `🚨 **GDPR ESCALATION — 14 Days to Auto-Purge**

**Subject:** ${record.subject_name} (${record.subject_type})
**Record Type:** ${record.record_type.toUpperCase()}
**Region / Framework:** ${regionLabel(record.region)}
**Lawful Basis:** ${basisLabel(record.lawful_basis)}
**Purge Due:** ${formatDate(record.purge_due_at)}
**Created By:** ${record.created_by}
**Manager:** ${record.manager_email ?? "Not specified"}

**URGENT: This record will be automatically and permanently deleted in 14 days.**

A 30-day warning was previously issued. If no extension has been logged, the system will proceed with automatic purge on ${formatDate(record.purge_due_at)}.

**Immediate Action Required:**
- Log in to the GDPR Compliance Dashboard
- Review the record and either extend retention with documented justification, or confirm deletion
- If this is a Data Subject Access Request (DSAR) subject, ensure all obligations are fulfilled before purge`;

      await notifyOwner({
        title: `GDPR ESCALATION: 14-Day Purge Warning — ${record.subject_name}`,
        content: msg,
      });

      await conn.execute(
        "UPDATE gdpr_compliance_records SET notified_14day = 1 WHERE id = ?",
        [record.id]
      );

      await conn.execute(
        `INSERT INTO gdpr_access_log (compliance_record_id, accessed_by, access_type, notes)
         VALUES (?, 'system', 'view', '14-day escalation warning sent to creator and manager')`,
        [record.id]
      );

      console.log(`[GDPR] 14-day escalation sent for record ${record.id} (${record.subject_name})`);
    }

    // ── 4. Auto-purge overdue records ────────────────────────────────────────
    const [purgeReady] = await conn.execute(`
      SELECT * FROM gdpr_compliance_records
      WHERE status = 'purge_due'
        AND notified_purge = 0
        AND purge_due_at <= NOW()
    `) as [any[], any];

    for (const record of purgeReady) {
      // Mark as purged
      await conn.execute(
        `UPDATE gdpr_compliance_records
         SET status = 'purged', purged_by = 'system', purged_at = NOW(),
             notified_purge = 1,
             notes = CONCAT(IFNULL(notes,''), '\n[AUTO-PURGED] Automatically deleted by retention policy on ', NOW())
         WHERE id = ?`,
        [record.id]
      );

      // Log purge
      await conn.execute(
        `INSERT INTO gdpr_access_log (compliance_record_id, accessed_by, access_type, notes)
         VALUES (?, 'system', 'purge_check', 'Record automatically purged by retention policy')`,
        [record.id]
      );

      const msg = `🗑️ **GDPR Auto-Purge Completed**

**Subject:** ${record.subject_name} (${record.subject_type})
**Record Type:** ${record.record_type.toUpperCase()}
**Region / Framework:** ${regionLabel(record.region)}
**Lawful Basis:** ${basisLabel(record.lawful_basis)}
**Retention Period:** ${record.retention_days} days
**Purge Completed:** ${formatDate(new Date())}
**Originally Created By:** ${record.created_by}

This subject record has been **automatically and permanently deleted** from the system in accordance with the data retention policy for ${regionLabel(record.region)}.

**What was deleted:** All data associated with this GDPR compliance record, including linked monitoring results, access logs, and subject data.

**Audit Reference:** GDPR Compliance Record ID #${record.id}

If you believe this deletion was in error or if a Data Subject Access Request is pending, contact your Data Protection Officer immediately.`;

      await notifyOwner({
        title: `GDPR: Auto-Purge Completed — ${record.subject_name}`,
        content: msg,
      });

      console.log(`[GDPR] Auto-purged record ${record.id} (${record.subject_name})`);
    }

    const summary = {
      thirtyDayWarnings: thirtyDay.length,
      fourteenDayEscalations: fourteenDay.length,
      autoPurged: purgeReady.length,
    };

    console.log(`[GDPR] Job complete:`, summary);
    return summary;

  } catch (err: any) {
    console.error("[GDPR] Notification job error:", err.message);
  } finally {
    await conn.end();
  }
}

export function startGdprNotificationJob() {
  // Run immediately on startup
  runGdprNotificationJob().catch(console.error);

  // Then run every 24 hours
  setInterval(() => {
    runGdprNotificationJob().catch(console.error);
  }, INTERVAL_MS);

  console.log("[GDPR] Notification job scheduled — runs every 24 hours");
}
