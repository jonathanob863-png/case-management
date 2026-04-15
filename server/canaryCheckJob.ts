/**
 * Canary Check Cron Job
 * Runs every 2 hours to evaluate all active canary baselines.
 * If any canary has regressed beyond its threshold, alerts the owner.
 */
import { registerCronJob } from "./cronScheduler";
import { rawQuery } from "./rawDb";
import { checkCanaryStatus } from "./services/opsHealth";
import { notifyOwner } from "./_core/notification";

let started = false;

export function startCanaryCheckJob(): void {
  if (started) return;
  started = true;

  // Every 2 hours: 0 0 */2 * * *
  registerCronJob("canary-health-check", "0 0 */2 * * *", async () => {
    console.log("[Canary] Running automated canary health check...");

    try {
      // Get all active canaries
      const canaries = await rawQuery(
        `SELECT id, label, dimensions FROM canary_baselines WHERE status = 'active'`
      ) as any[];

      if (!canaries.length) {
        console.log("[Canary] No active canaries to check");
        return;
      }

      let passed = 0;
      let regressed = 0;
      let expired = 0;
      const regressionDetails: string[] = [];

      for (const canary of canaries) {
        try {
          const result = await checkCanaryStatus(canary.id);

          if (result.status === "passed") {
            passed++;
          } else if (result.status === "regressed") {
            regressed++;
            regressionDetails.push(
              `• **${canary.label}** (ID: ${canary.id}) — ${result.regressions?.length ?? 0} dimension(s) regressed`
            );
          } else if (result.status === "expired") {
            expired++;
          }
        } catch (e: any) {
          console.error(`[Canary] Error checking canary ${canary.id}:`, e?.message);
        }
      }

      console.log(
        `[Canary] Check complete — ${canaries.length} canaries: ${passed} passed, ${regressed} regressed, ${expired} expired`
      );

      // Alert owner if any regressions detected
      if (regressed > 0) {
        await notifyOwner({
          title: `⚠️ Canary Alert: ${regressed} regression(s) detected`,
          content: [
            `Automated canary health check found **${regressed}** regression(s) out of ${canaries.length} active canaries.`,
            "",
            "**Regressions:**",
            ...regressionDetails,
            "",
            `Passed: ${passed} | Expired: ${expired}`,
            "",
            "Review the Ops Health Dashboard → Canary Monitor for details.",
          ].join("\n"),
        });
      }
    } catch (e: any) {
      console.error("[Canary] Automated check failed:", e?.message);
    }
  });

  console.log("[Canary] Automated canary check job registered (every 2 hours)");
}
