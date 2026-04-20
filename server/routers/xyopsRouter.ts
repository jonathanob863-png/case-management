/**
 * xyOps Router — tRPC procedures for the Job Monitor dashboard
 *
 * Exposes job registry data (local or remote xyOps) to the frontend.
 * All procedures are admin-only.
 */
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc.js";
import { TRPCError } from "@trpc/server";
import { logger } from "../logger";
import {
  isXyOpsConnected,
  getLocalJobs,
  getLocalJob,
  listEvents,
  getActiveJobs,
  getEvent,
  runEvent,
  abortJob,
  JOB_DEFINITIONS,
  type LocalJobDefinition,
  type XyOpsJob,
} from "../services/xyops.js";

const adminOnly = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
  return next({ ctx });
});

export const xyopsRouter = router({
  /** Get connection status */
  status: adminOnly.query(() => ({
    connected: isXyOpsConnected(),
    jobCount: JOB_DEFINITIONS.length,
    baseUrl: process.env.XYOPS_BASE_URL || null,
  })),

  /** List all registered jobs with their current status */
  listJobs: adminOnly.query(async () => {
    if (isXyOpsConnected()) {
      try {
        const [events, activeJobs] = await Promise.all([
          listEvents(),
          getActiveJobs({ limit: 200 }),
        ]);

        const activeByEvent = new Map<string, XyOpsJob[]>();
        for (const job of activeJobs) {
          const arr = activeByEvent.get(job.event) ?? [];
          arr.push(job);
          activeByEvent.set(job.event, arr);
        }

        return {
          source: "xyops" as const,
          jobs: events.map(e => ({
            id: e.id,
            title: e.title,
            enabled: e.enabled,
            category: e.category,
            activeJobs: activeByEvent.get(e.id) ?? [],
            definition: JOB_DEFINITIONS.find(d => d.id === e.id) ?? null,
          })),
        };
      } catch (e: any) {
        // Fall back to local if xyOps is unreachable
        logger.error(`[xyOps Router] Remote query failed, falling back to local: ${e.message}`);
      }
    }

    // Local fallback
    return {
      source: "local" as const,
      jobs: getLocalJobs().map(j => ({
        id: j.id,
        title: j.title,
        enabled: true,
        category: j.category,
        activeJobs: j.lastStatus === "running" ? [{ id: `local-${j.id}`, event: j.id, state: "active" as const }] : [],
        definition: j,
      })),
    };
  }),

  /** Get detailed info for a single job */
  getJob: adminOnly.input(z.object({ id: z.string() })).query(async ({ input }) => {
    if (isXyOpsConnected()) {
      try {
        const { event, jobs } = await getEvent(input.id);
        const def = JOB_DEFINITIONS.find(d => d.id === input.id);
        return { source: "xyops" as const, event, activeJobs: jobs, definition: def ?? null };
      } catch {
        // fall through
      }
    }

    const local = getLocalJob(input.id);
    if (!local) throw new TRPCError({ code: "NOT_FOUND", message: "Job not found" });
    return { source: "local" as const, event: null, activeJobs: [], definition: local };
  }),

  /** Trigger an on-demand run of a job */
  triggerRun: adminOnly.input(z.object({ id: z.string() })).mutation(async ({ input }) => {
    if (isXyOpsConnected()) {
      const jobId = await runEvent(input.id);
      return { triggered: true, jobId };
    }
    // For local mode, we can't trigger — the jobs run on their timers
    return { triggered: false, jobId: null, message: "Manual trigger requires xyOps connection" };
  }),

  /** Abort a running job */
  abortRunningJob: adminOnly.input(z.object({ jobId: z.string() })).mutation(async ({ input }) => {
    if (!isXyOpsConnected()) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Abort requires xyOps connection" });
    }
    await abortJob(input.jobId);
    return { aborted: true };
  }),

  /** Get summary stats for the dashboard header */
  summary: adminOnly.query(async () => {
    const jobs = getLocalJobs();
    const now = Date.now();

    const totalJobs = jobs.length;
    const activeJobs = jobs.filter(j => j.lastStatus === "running").length;
    const failedJobs = jobs.filter(j => j.lastStatus === "error").length;
    const successJobs = jobs.filter(j => j.lastStatus === "success").length;
    const idleJobs = jobs.filter(j => j.lastStatus === "idle").length;

    const totalRuns = jobs.reduce((s, j) => s + j.runCount, 0);
    const totalErrors = jobs.reduce((s, j) => s + j.errorCount, 0);
    const errorRate = totalRuns > 0 ? (totalErrors / totalRuns) * 100 : 0;

    const avgDuration = jobs.filter(j => j.lastDurationMs !== null).reduce((s, j) => s + (j.lastDurationMs ?? 0), 0) / Math.max(jobs.filter(j => j.lastDurationMs !== null).length, 1);

    const nextRun = jobs
      .filter(j => j.nextRunAt !== null)
      .sort((a, b) => (a.nextRunAt ?? Infinity) - (b.nextRunAt ?? Infinity))[0];

    const categories = {
      compliance: jobs.filter(j => j.category === "compliance").length,
      intelligence: jobs.filter(j => j.category === "intelligence").length,
      monitoring: jobs.filter(j => j.category === "monitoring").length,
      maintenance: jobs.filter(j => j.category === "maintenance").length,
      notifications: jobs.filter(j => j.category === "notifications").length,
    };

    return {
      totalJobs,
      activeJobs,
      failedJobs,
      successJobs,
      idleJobs,
      totalRuns,
      totalErrors,
      errorRate: Math.round(errorRate * 100) / 100,
      avgDurationMs: Math.round(avgDuration),
      nextRunJob: nextRun ? { id: nextRun.id, title: nextRun.title, nextRunAt: nextRun.nextRunAt } : null,
      categories,
      connected: isXyOpsConnected(),
    };
  }),
});
