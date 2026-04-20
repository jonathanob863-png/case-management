import { logger } from "./logger";
import { rawQuery, rawExecute } from "./rawDb";

let digestInterval: ReturnType<typeof setInterval> | null = null;

export function startComplianceDigestJob() {
  logger.info("[ComplianceDigest] Job started — checking every 30 minutes");

  digestInterval = setInterval(async () => {
    try {
      const configRows = await rawQuery<any>("SELECT * FROM compliance_digest_config LIMIT 1");
      if (configRows.length === 0 || !configRows[0].enabled) return;

      const config = configRows[0];
      const frequency = config.frequency ?? "weekly";
      const lastSent = config.lastSentAt ? new Date(config.lastSentAt) : null;
      const now = new Date();

      // Check if it's time to send
      if (lastSent) {
        const hoursSinceLast = (now.getTime() - lastSent.getTime()) / (1000 * 60 * 60);
        if (frequency === "daily" && hoursSinceLast < 23) return;
        if (frequency === "weekly" && hoursSinceLast < 167) return; // ~7 days
      }

      logger.info(`[ComplianceDigest] Generating ${frequency} digest...`);

      // Gather stats for the digest period
      const periodHours = frequency === "daily" ? 24 : 168;
      const since = new Date(now.getTime() - periodHours * 60 * 60 * 1000).toISOString();

      // Integrity checks
      const integrityRuns = await rawQuery<any>(
        "SELECT COUNT(*) as cnt, SUM(failed) as totalFailed FROM integrity_check_runs WHERE completedAt >= ?",
        [since]
      );
      const intChecks = integrityRuns[0]?.cnt ?? 0;
      const intFailed = integrityRuns[0]?.totalFailed ?? 0;

      // SLA breaches
      const slaBreaches = await rawQuery<any>(
        "SELECT COUNT(*) as cnt FROM subject_alerts WHERE slaBreachedAt IS NOT NULL AND slaBreachedAt >= ?",
        [since]
      );
      const breachCount = slaBreaches[0]?.cnt ?? 0;

      // DPIA approvals
      const dpiaApprovals = await rawQuery<any>(
        "SELECT COUNT(*) as cnt, SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved, SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected FROM dpia_approvals WHERE updatedAt >= ?",
        [since]
      );
      const dpiaTotal = dpiaApprovals[0]?.cnt ?? 0;
      const dpiaApproved = dpiaApprovals[0]?.approved ?? 0;
      const dpiaRejected = dpiaApprovals[0]?.rejected ?? 0;

      // Template changes
      const templateChanges = await rawQuery<any>(
        "SELECT COUNT(*) as cnt FROM dpia_template_versions WHERE createdAt >= ?",
        [since]
      );
      const templateCount = templateChanges[0]?.cnt ?? 0;

      // Build digest content
      const periodLabel = frequency === "daily" ? "Daily" : "Weekly";
      const content = [
        `📊 ${periodLabel} Compliance Digest — ${now.toLocaleDateString()}`,
        "",
        `🔍 Evidence Integrity: ${intChecks} check(s) run, ${intFailed} failure(s) detected`,
        `⚠️ SLA Breaches: ${breachCount} breach(es) in the period`,
        `📋 DPIA Reviews: ${dpiaTotal} total — ${dpiaApproved} approved, ${dpiaRejected} rejected`,
        `📝 Template Changes: ${templateCount} version(s) created`,
        "",
        `Report generated at ${now.toISOString()}`,
      ].join("\n");

      // Send via notifyOwner
      const { notifyOwner } = await import("./_core/notification");
      await notifyOwner({
        title: `${periodLabel} Compliance Digest — ${now.toLocaleDateString()}`,
        content,
      });

      // Update lastSentAt
      await rawExecute(
        "UPDATE compliance_digest_config SET lastSentAt = ? WHERE id = ?",
        [now, config.id]
      );

      logger.info(`[ComplianceDigest] ${periodLabel} digest sent successfully`);
    } catch (err) {
      logger.error({ err: err }, "[ComplianceDigest] Error:");
    }
  }, 30 * 60 * 1000); // Check every 30 minutes
}

export function stopComplianceDigestJob() {
  if (digestInterval) {
    clearInterval(digestInterval);
    digestInterval = null;
    logger.info("[ComplianceDigest] Job stopped");
  }
}
