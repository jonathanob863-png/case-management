/**
 * PEP Re-screen Scheduler
 * Automatically re-screens PEP entities on a rolling cycle based on risk tier:
 *   Tier 1 (Head of State / Senior Official) → every 30 days
 *   Tier 2 (Senior Public Function)           → every 60 days
 *   Tier 3 (Associate / Family Member)        → every 90 days
 */

import mysql from "mysql2/promise";
import { ENV } from "./_core/env";
import { notifyOwner } from "./_core/notification";
import { safeLLM } from "./llmCircuitBreaker";
import { logPepTierUpgrade } from "./siemLogger";
import { logger } from "./logger";

const DB_URL = ENV.databaseUrl;

function getConn() {
  return mysql.createConnection(DB_URL);
}

const TIER_INTERVALS: Record<number, number> = {
  1: 30,
  2: 60,
  3: 90,
};

export async function runPepRescreenScheduler() {
  const conn = await getConn();
  try {
    const now = new Date();
    const rescreened: string[] = [];
    const failed: string[] = [];

    // Fetch all active PEP entities
    const [rows] = await conn.execute(
      `SELECT id, full_name, nationality, dob, position, risk_level, updated_at
       FROM pep_entities
       WHERE status = 'active'
       ORDER BY risk_level DESC, updated_at ASC
       LIMIT 50`
    ) as any[];

    for (const pep of rows as any[]) {
      // Map risk_level to tier for interval calculation
      const riskToTier: Record<string, number> = { critical: 1, high: 1, medium: 2, low: 3 };
      const tier = riskToTier[pep.risk_level] ?? 3;
      const intervalDays = TIER_INTERVALS[tier] ?? 90;
      const lastScreened = pep.updated_at ? new Date(Number(pep.updated_at)) : null;

      // Calculate if re-screen is due
      const daysSinceLastScreen = lastScreened
        ? Math.floor((now.getTime() - lastScreened.getTime()) / (1000 * 60 * 60 * 24))
        : 9999;

      if (daysSinceLastScreen < intervalDays) continue;

      try {
        // Run AI-powered re-screen
        const aiResponse = await safeLLM({
          messages: [
            {
              role: "system",
              content: `You are a financial crime compliance expert performing PEP re-screening. 
              Analyse the subject and return a JSON object with:
              - riskScore (0-100)
              - riskRating (low/medium/high/critical)
              - pepConfirmed (boolean)
              - adverseMediaHits (array of {headline, severity: low/medium/high/critical, category})
              - sanctionsRisk (boolean)
              - notes (brief assessment)`,
            },
            {
              role: "user",
              content: `Re-screen PEP entity:
Name: ${pep.full_name}
Nationality: ${pep.nationality ?? "Unknown"}
Position: ${pep.position ?? "Unknown"}
DOB: ${pep.dob ?? "Unknown"}
Risk Level: ${pep.risk_level ?? "Unknown"} (Tier ${tier})
Last screened: ${lastScreened ? lastScreened.toISOString().split("T")[0] : "Never"}

Check for: adverse media, sanctions exposure, political changes, criminal proceedings.`,
            },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "pep_rescreen",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  riskScore: { type: "number" },
                  riskRating: { type: "string" },
                  pepConfirmed: { type: "boolean" },
                  adverseMediaHits: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        headline: { type: "string" },
                        severity: { type: "string" },
                        category: { type: "string" },
                      },
                      required: ["headline", "severity", "category"],
                      additionalProperties: false,
                    },
                  },
                  sanctionsRisk: { type: "boolean" },
                  notes: { type: "string" },
                },
                required: ["riskScore", "riskRating", "pepConfirmed", "adverseMediaHits", "sanctionsRisk", "notes"],
                additionalProperties: false,
              },
            },
          },
        });

        const result = JSON.parse(aiResponse.choices[0].message.content as string);

        // ─── Tier upgrade detection ───────────────────────────────────────────
        const newRiskLevel = result.riskRating === 'critical' ? 'critical'
          : result.riskRating === 'high' ? 'high'
          : result.riskRating === 'medium' ? 'medium' : 'low';
        const riskOrder: Record<string, number> = { low: 1, medium: 2, high: 3, critical: 4 };
        const prevOrder = riskOrder[pep.risk_level] ?? 1;
        const newOrder = riskOrder[newRiskLevel] ?? 1;
        const tierUpgrade = newOrder > prevOrder;
        const newTier = { critical: 1, high: 1, medium: 2, low: 3 }[newRiskLevel] ?? 3;

        if (tierUpgrade) {
          logger.info(`[PEP Rescreen] TIER UPGRADE: ${pep.full_name} ${pep.risk_level} → ${newRiskLevel} (Tier ${tier} → Tier ${newTier})`);
          // Log tier upgrade to audit trail
          await conn.execute(
            `INSERT INTO fin_inv_audit_log (entity_type, entity_id, action, actor, notes, created_at)
             VALUES ('pep_entity', ?, 'tier_upgrade', 'system', ?, NOW())`,
            [
              pep.id,
              JSON.stringify({
                previousRiskLevel: pep.risk_level,
                newRiskLevel,
                previousTier: tier,
                newTier,
                riskScore: result.riskScore,
                notes: result.notes,
                triggeredBy: 'auto_rescreen',
              }),
            ]
          );
          // SIEM: log tier upgrade event
          logPepTierUpgrade({
            pep_id: pep.id,
            pep_name: pep.full_name,
            previous_risk_level: pep.risk_level,
            new_risk_level: newRiskLevel,
            previous_tier: tier,
            new_tier: newTier,
            risk_score: result.riskScore,
          }).catch(() => {});
          // Notify owner of tier upgrade
          await notifyOwner({
            title: `🔺 PEP Tier Upgrade Alert: ${pep.full_name}`,
            content: `PEP subject has been promoted to a higher risk tier during automated re-screening:\n` +
              `Subject: ${pep.full_name}\n` +
              `Position: ${pep.position ?? 'Unknown'}\n` +
              `Previous Risk Level: ${pep.risk_level.toUpperCase()} (Tier ${tier})\n` +
              `New Risk Level: ${newRiskLevel.toUpperCase()} (Tier ${newTier})\n` +
              `Risk Score: ${result.riskScore}/100\n` +
              `Notes: ${result.notes}\n\n` +
              `Enhanced due diligence and MLRO review required.`,
          });
        }

        // Update PEP entity with new screening results
        await conn.execute(
          `UPDATE pep_entities SET
            risk_level = ?,
            updated_at = ?,
            notes = CONCAT(IFNULL(notes, ''), '\n[Re-screen ', NOW(), '] ', ?)
          WHERE id = ?`,
          [newRiskLevel, Date.now(), result.notes, pep.id]
        );

        // Log to audit trail
        await conn.execute(
          `INSERT INTO fin_inv_audit_log (entity_type, entity_id, action, actor, notes, created_at)
           VALUES ('pep_entity', ?, 'auto_rescreen', 'system', ?, NOW())`,
          [
            pep.id,
            JSON.stringify({
              riskScore: result.riskScore,
              riskRating: result.riskRating,
              adverseMediaHits: result.adverseMediaHits.length,
              sanctionsRisk: result.sanctionsRisk,
              daysSinceLastScreen,
              tier,
              tierUpgrade,
              previousRiskLevel: tierUpgrade ? pep.risk_level : undefined,
            }),
          ]
        );

        rescreened.push(pep.full_name);

        // Alert on critical findings
        if (result.riskRating === "critical" || result.sanctionsRisk || result.adverseMediaHits.some((h: any) => h.severity === "critical")) {
          await notifyOwner({
            title: `⚠️ PEP Re-screen Alert: ${pep.full_name}`,
            content: `Tier ${tier} PEP re-screen returned critical findings:\n` +
              `Risk Score: ${result.riskScore}/100 (${result.riskRating.toUpperCase()})\n` +
              `Sanctions Risk: ${result.sanctionsRisk ? "YES" : "No"}\n` +
              `Adverse Media Hits: ${result.adverseMediaHits.length}\n` +
              `Notes: ${result.notes}\n\n` +
              `Immediate MLRO review recommended.`,
          });
        }
      } catch (err) {
        logger.error({ err: err }, `[PEP Rescreen] Failed for ${pep.full_name}:`);
        failed.push(pep.full_name);
      }
    }

    if (rescreened.length > 0) {
      logger.info(`[PEP Rescreen] Completed: ${rescreened.length} entities re-screened, ${failed.length} failed`);
      if (rescreened.length > 0) {
        await notifyOwner({
          title: `PEP Re-screen Cycle Complete`,
          content: `Automated re-screen completed:\n` +
            `✓ Re-screened: ${rescreened.length} entities\n` +
            `✗ Failed: ${failed.length} entities\n\n` +
            `Entities screened: ${rescreened.slice(0, 10).join(", ")}${rescreened.length > 10 ? ` +${rescreened.length - 10} more` : ""}`,
        });
      }
    }
  } finally {
    await conn.end();
  }
}

export function startPepRescreenScheduler() {
  logger.info("[PEP Rescreen] Scheduler started — Tier 1: 30d, Tier 2: 60d, Tier 3: 90d cycles");
  // Run every 6 hours to check for due re-screens
  setInterval(async () => {
    try {
      await runPepRescreenScheduler();
    } catch (err) {
      logger.error({ err: err }, "[PEP Rescreen] Scheduler error:");
    }
  }, 6 * 60 * 60 * 1000);

  // Run once on startup after 60s delay (gives DB pool time to warm up)
  setTimeout(async () => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await runPepRescreenScheduler();
        break;
      } catch (err: any) {
        const isTransient = err?.code === 'ETIMEDOUT' || err?.code === 'ECONNREFUSED' || err?.code === 'ECONNRESET';
        if (attempt < 3 && isTransient) {
          logger.warn(`[PEP Rescreen] Initial run attempt ${attempt} failed (${err.code}), retrying in 30s...`);
          await new Promise(r => setTimeout(r, 30_000));
        } else {
          logger.error({ err: err?.message ?? err }, '[PEP Rescreen] Initial run error:');
          break;
        }
      }
    }
  }, 60_000);
}
