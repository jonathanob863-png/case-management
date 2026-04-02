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
import { invokeLLM } from "./_core/llm";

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
      `SELECT id, full_name, nationality, date_of_birth, position, tier, last_screened_at
       FROM pep_entities
       WHERE status = 'active'
       ORDER BY tier ASC, last_screened_at ASC
       LIMIT 50`
    ) as any[];

    for (const pep of rows as any[]) {
      const tier = pep.tier ?? 3;
      const intervalDays = TIER_INTERVALS[tier] ?? 90;
      const lastScreened = pep.last_screened_at ? new Date(pep.last_screened_at) : null;

      // Calculate if re-screen is due
      const daysSinceLastScreen = lastScreened
        ? Math.floor((now.getTime() - lastScreened.getTime()) / (1000 * 60 * 60 * 24))
        : 9999;

      if (daysSinceLastScreen < intervalDays) continue;

      try {
        // Run AI-powered re-screen
        const aiResponse = await invokeLLM({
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
DOB: ${pep.date_of_birth ?? "Unknown"}
Tier: ${tier}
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

        // Update PEP entity with new screening results
        await conn.execute(
          `UPDATE pep_entities SET
            risk_score = ?,
            risk_rating = ?,
            last_screened_at = NOW(),
            notes = CONCAT(IFNULL(notes, ''), '\n[Re-screen ', NOW(), '] ', ?)
          WHERE id = ?`,
          [result.riskScore, result.riskRating, result.notes, pep.id]
        );

        // Log to audit trail
        await conn.execute(
          `INSERT INTO fin_inv_audit_log (entity_type, entity_id, action, actor, details, created_at)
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
        console.error(`[PEP Rescreen] Failed for ${pep.full_name}:`, err);
        failed.push(pep.full_name);
      }
    }

    if (rescreened.length > 0) {
      console.log(`[PEP Rescreen] Completed: ${rescreened.length} entities re-screened, ${failed.length} failed`);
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
  console.log("[PEP Rescreen] Scheduler started — Tier 1: 30d, Tier 2: 60d, Tier 3: 90d cycles");
  // Run every 6 hours to check for due re-screens
  setInterval(async () => {
    try {
      await runPepRescreenScheduler();
    } catch (err) {
      console.error("[PEP Rescreen] Scheduler error:", err);
    }
  }, 6 * 60 * 60 * 1000);

  // Run once on startup after 30s delay
  setTimeout(async () => {
    try {
      await runPepRescreenScheduler();
    } catch (err) {
      console.error("[PEP Rescreen] Initial run error:", err);
    }
  }, 30_000);
}
