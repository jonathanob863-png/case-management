/**
 * Centralised Cron Scheduler
 * Replaces the pattern of `setInterval` + manual hour/minute checks with proper cron expressions.
 * All scheduled jobs are registered here for visibility and graceful shutdown.
 *
 * Uses node-cron (v4) — cron expressions are 6-field (second minute hour dom month dow).
 */
import cron, { ScheduledTask } from "node-cron";
import { logger, cronLog } from "./logger";

interface RegisteredJob {
  name: string;
  schedule: string;
  task: ScheduledTask;
}

const _jobs: RegisteredJob[] = [];

/**
 * Register a cron job. The job starts immediately.
 * @param name  Human-readable name for logging
 * @param schedule  6-field cron expression (second minute hour dom month dow)
 * @param fn  Async function to execute
 */
export function registerCronJob(name: string, schedule: string, fn: () => Promise<void>): void {
  const task = cron.schedule(schedule, async () => {
    try {
      await fn();
    } catch (e: any) {
      logger.error({ err: e?.message }, `[Cron:${name}] Error:`);
    }
  }, { timezone: "UTC" });
  _jobs.push({ name, schedule, task });
  cronLog.info(`[Cron] Registered: "${name}" → ${schedule}`);
}

/**
 * Stop all registered cron jobs (called during graceful shutdown).
 */
export function stopAllCronJobs(): void {
  for (const job of _jobs) {
    job.task.stop();
  }
  cronLog.info(`[Cron] Stopped ${_jobs.length} scheduled jobs`);
}

/**
 * List all registered jobs (for admin/health endpoint).
 */
export function listCronJobs(): Array<{ name: string; schedule: string }> {
  return _jobs.map(j => ({ name: j.name, schedule: j.schedule }));
}
