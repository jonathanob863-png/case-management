import { logger } from "./logger";
import { rawQuery, rawExecute } from "./rawDb";

let retentionInterval: ReturnType<typeof setInterval> | null = null;

export function startRetentionArchiveJob() {
  logger.info("[RetentionArchive] Job started — checking every 60 minutes");

  retentionInterval = setInterval(async () => {
    try {
      const configRows = await rawQuery<any>("SELECT * FROM compliance_retention_config LIMIT 1");
      if (configRows.length === 0 || !configRows[0].enabled) return;

      const config = configRows[0];
      const retentionDays = config.retentionDays ?? 90;
      const autoArchive = !!config.autoArchive;

      // Only run once per day
      if (config.lastRunAt) {
        const hoursSinceLast = (Date.now() - new Date(config.lastRunAt).getTime()) / (1000 * 60 * 60);
        if (hoursSinceLast < 23) return;
      }

      logger.info(`[RetentionArchive] Running retention check — ${retentionDays} day window, autoArchive: ${autoArchive}`);

      const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
      const cutoffStr = cutoffDate.toISOString().slice(0, 19).replace("T", " ");
      let totalArchived = 0;

      if (autoArchive) {
        // 1. Archive old integrity check runs
        const oldIntegrity = await rawQuery<any>(
          "SELECT * FROM integrity_check_runs WHERE completedAt < ?",
          [cutoffStr]
        );
        for (const run of oldIntegrity) {
          const failed = run.failed ?? 0;
          const sev = failed > 5 ? "critical" : failed > 0 ? "high" : "info";
          await rawExecute(
            `INSERT INTO compliance_audit_archive (originalId, eventType, severity, title, description, actor, eventTimestamp, metadata, archivedBy)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              `ic-${run.id}`, "integrity_check", sev,
              `Evidence Integrity Check ${failed > 0 ? "— Tampering Detected" : "— All Passed"}`,
              `Checked ${run.totalChecked ?? 0} items: ${run.passed ?? 0} passed, ${failed} failed`,
              run.triggeredBy === "scheduled" ? "System (Scheduled)" : "Manual Trigger",
              run.completedAt ?? new Date(),
              JSON.stringify({ totalChecked: run.totalChecked, passed: run.passed, failed, tamperedIds: run.tamperedIds }),
              "System (Auto-Archive)",
            ]
          );
          await rawExecute("DELETE FROM integrity_check_runs WHERE id = ?", [run.id]);
          totalArchived++;
        }

        // 2. Archive old SLA breach alerts (only acknowledged ones)
        const oldSla = await rawQuery<any>(
          "SELECT * FROM subject_alerts WHERE acknowledged = 1 AND slaBreachedAt IS NOT NULL AND slaBreachedAt < ?",
          [cutoffStr]
        );
        for (const alert of oldSla) {
          const sev = alert.incidentCount >= 5 ? "critical" : alert.incidentCount >= 4 ? "high" : "medium";
          await rawExecute(
            `INSERT INTO compliance_audit_archive (originalId, eventType, severity, title, description, actor, eventTimestamp, metadata, archivedBy)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              `sla-${alert.id}`, "sla_breach", sev,
              `SLA Breach — ${alert.subjectName}`,
              `Alert for ${alert.subjectName} (${alert.incidentCount} incidents). Level: ${alert.alertLevel}`,
              alert.acknowledgedByName || "System",
              alert.slaBreachedAt ?? alert.createdAt ?? new Date(),
              JSON.stringify({ subjectName: alert.subjectName, incidentCount: alert.incidentCount, alertLevel: alert.alertLevel }),
              "System (Auto-Archive)",
            ]
          );
          // Don't delete alerts — just mark as archived
          totalArchived++;
        }

        // 3. Archive old DPIA approvals
        const oldDpia = await rawQuery<any>(
          "SELECT * FROM dpia_approvals WHERE status IN ('approved', 'rejected') AND updatedAt < ?",
          [cutoffStr]
        );
        for (const approval of oldDpia) {
          const sev = approval.status === "rejected" ? "high" : "info";
          await rawExecute(
            `INSERT INTO compliance_audit_archive (originalId, eventType, severity, title, description, actor, eventTimestamp, metadata, archivedBy)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              `dpia-${approval.id}`, "dpia_approval", sev,
              `DPIA ${approval.status === "approved" ? "Approved" : "Rejected"} — ${approval.dpiaName ?? "Unknown"}`,
              `Stage: ${(approval.stage ?? "").replace(/_/g, " ")}. Reviewer: ${approval.reviewerName ?? "N/A"}`,
              approval.reviewerName ?? "Unknown",
              approval.updatedAt ?? approval.createdAt ?? new Date(),
              JSON.stringify({ dpiaId: approval.dpiaId, stage: approval.stage, status: approval.status }),
              "System (Auto-Archive)",
            ]
          );
          totalArchived++;
        }

        // 4. Archive old template versions
        const oldTemplates = await rawQuery<any>(
          "SELECT * FROM dpia_template_versions WHERE createdAt < ?",
          [cutoffStr]
        );
        for (const ver of oldTemplates) {
          await rawExecute(
            `INSERT INTO compliance_audit_archive (originalId, eventType, severity, title, description, actor, eventTimestamp, metadata, archivedBy)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              `tv-${ver.id}`, "template_change", "info",
              `Template Updated — ${ver.name ?? "Unknown"}`,
              `Version ${ver.versionNumber} by ${ver.changedByName ?? "Unknown"}`,
              ver.changedByName ?? "Unknown",
              ver.createdAt ?? new Date(),
              JSON.stringify({ templateId: ver.templateId, versionNumber: ver.versionNumber, riskLevel: ver.riskLevel }),
              "System (Auto-Archive)",
            ]
          );
          await rawExecute("DELETE FROM dpia_template_versions WHERE id = ?", [ver.id]);
          totalArchived++;
        }
      }

      // Update lastRunAt
      await rawExecute(
        "UPDATE compliance_retention_config SET lastRunAt = ? WHERE id = ?",
        [new Date(), config.id]
      );

      if (totalArchived > 0) {
        logger.info(`[RetentionArchive] Archived ${totalArchived} events older than ${retentionDays} days`);
        const { notifyOwner } = await import("./_core/notification");
        await notifyOwner({
          title: `Audit Log Retention — ${totalArchived} Events Archived`,
          content: `Auto-archival completed: ${totalArchived} compliance events older than ${retentionDays} days have been moved to the archive. Review them at /compliance-audit-log (Archive tab).`,
        });

        // Dispatch compliance webhooks for archival events
        try {
          const { dispatchComplianceWebhooks } = await import("./routers/aiTimeline");
          await dispatchComplianceWebhooks({
            eventType: "archival",
            severity: "info",
            title: `Compliance Archival: ${totalArchived} event(s) archived`,
            description: `Auto-archival completed: ${totalArchived} compliance events older than ${retentionDays} days have been moved to the archive.`,
            metadata: { totalArchived, retentionDays },
          });
        } catch { /* webhook dispatch should never block main flow */ }
      } else {
        logger.info("[RetentionArchive] No events to archive");
      }
    } catch (err) {
      logger.error({ err: err }, "[RetentionArchive] Error:");
    }
  }, 60 * 60 * 1000); // Check every 60 minutes
}

export function stopRetentionArchiveJob() {
  if (retentionInterval) {
    clearInterval(retentionInterval);
    retentionInterval = null;
    logger.info("[RetentionArchive] Job stopped");
  }
}
