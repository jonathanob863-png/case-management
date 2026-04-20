import { logger } from "../logger";
/**
 * xyOps Integration Service
 * 
 * Provides a typed client for communicating with a self-hosted xyOps instance
 * via its REST API. Used by TriveraCore to:
 *   1. Register background jobs as xyOps events (on startup)
 *   2. Query job status / history for the Job Monitor dashboard
 *   3. Trigger on-demand runs
 *   4. Receive webhook callbacks from xyOps actions
 *
 * When XYOPS_BASE_URL is not set, the service operates in "local fallback" mode —
 * all background jobs continue to run via setInterval as before, and the Job Monitor
 * page shows data from an in-memory registry instead.
 */

// ENV import removed — not used; config comes from process.env directly

// ─── Configuration ──────────────────────────────────────────────────────────

const XYOPS_BASE_URL = process.env.XYOPS_BASE_URL || "";
const XYOPS_API_KEY = process.env.XYOPS_API_KEY || "";
const XYOPS_CATEGORY = "triveracore";

/** Whether a real xyOps instance is configured */
export function isXyOpsConnected(): boolean {
  return !!(XYOPS_BASE_URL && XYOPS_API_KEY);
}

// ─── Types ──────────────────────────────────────────────────────────────────

export interface XyOpsEvent {
  id: string;
  title: string;
  enabled: boolean;
  category: string;
  targets: string[];
  plugin: string;
  algo: string;
  params: Record<string, unknown>;
  triggers: XyOpsTrigger[];
}

export interface XyOpsTrigger {
  type: "schedule" | "interval" | "manual";
  enabled: boolean;
  hours?: number[];
  minutes?: number[];
  value?: number; // interval seconds
}

export interface XyOpsJob {
  id: string;
  event: string;
  state: "queued" | "active" | "complete";
  code?: number;
  description?: string;
  progress?: number;
  started?: number;
  completed?: number;
  elapsed?: number;
  cpu?: { total: number };
  mem?: { max: number };
}

export interface XyOpsApiResponse<T = unknown> {
  code: number | string;
  description?: string;
  rows?: T[];
  list?: { length: number };
  event?: T;
  job?: T;
  id?: string;
}

// ─── HTTP Client ────────────────────────────────────────────────────────────

async function xyFetch<T = unknown>(
  endpoint: string,
  method: "GET" | "POST" = "GET",
  body?: Record<string, unknown>,
): Promise<XyOpsApiResponse<T>> {
  if (!isXyOpsConnected()) {
    throw new Error("xyOps is not configured (XYOPS_BASE_URL / XYOPS_API_KEY missing)");
  }

  const url = `${XYOPS_BASE_URL}/api/app/${endpoint}/v1`;
  const headers: Record<string, string> = {
    "X-API-Key": XYOPS_API_KEY,
    "Content-Type": "application/json",
  };

  const opts: RequestInit = { method, headers };
  if (body && method === "POST") {
    opts.body = JSON.stringify(body);
  }

  const res = await fetch(url, opts);
  if (!res.ok) {
    throw new Error(`xyOps API error: ${res.status} ${res.statusText}`);
  }

  return res.json() as Promise<XyOpsApiResponse<T>>;
}

// ─── Events API ─────────────────────────────────────────────────────────────

export async function listEvents(): Promise<XyOpsEvent[]> {
  const res = await xyFetch<XyOpsEvent>("get_events");
  return res.rows ?? [];
}

export async function getEvent(id: string): Promise<{ event: XyOpsEvent; jobs: XyOpsJob[] }> {
  const res = await xyFetch<any>(`get_event?id=${encodeURIComponent(id)}`);
  return { event: res.event as XyOpsEvent, jobs: (res as any).jobs ?? [] };
}

export async function createEvent(event: Partial<XyOpsEvent> & { title: string }): Promise<string> {
  const res = await xyFetch("create_event", "POST", {
    ...event,
    category: event.category ?? XYOPS_CATEGORY,
    algo: event.algo ?? "random",
    targets: event.targets ?? ["main"],
    plugin: event.plugin ?? "shellplug",
    enabled: event.enabled ?? true,
  });
  return (res.id as string) ?? event.id ?? "";
}

export async function updateEvent(id: string, updates: Partial<XyOpsEvent>): Promise<void> {
  await xyFetch("update_event", "POST", { id, ...updates });
}

export async function deleteEvent(id: string): Promise<void> {
  await xyFetch("delete_event", "POST", { id, delete_jobs: true });
}

export async function runEvent(id: string, params?: Record<string, unknown>): Promise<string> {
  const res = await xyFetch("run_event", "POST", { id, params, test: true });
  return (res.id as string) ?? "";
}

// ─── Jobs API ───────────────────────────────────────────────────────────────

export async function getActiveJobs(opts?: {
  state?: "queued" | "active";
  event?: string;
  limit?: number;
}): Promise<XyOpsJob[]> {
  const params = new URLSearchParams();
  if (opts?.state) params.set("state", opts.state);
  if (opts?.event) params.set("event", opts.event);
  if (opts?.limit) params.set("limit", String(opts.limit));
  const qs = params.toString();
  const res = await xyFetch<XyOpsJob>(`get_active_jobs${qs ? `?${qs}` : ""}`);
  return res.rows ?? [];
}

export async function getJob(id: string): Promise<XyOpsJob | null> {
  const res = await xyFetch<XyOpsJob>(`get_job?id=${encodeURIComponent(id)}`);
  return (res.job as XyOpsJob) ?? null;
}

export async function abortJob(id: string): Promise<void> {
  await xyFetch("abort_job", "POST", { id });
}

// ─── Local Job Registry (fallback when xyOps is not connected) ──────────────

export interface LocalJobDefinition {
  id: string;
  title: string;
  intervalMs: number;
  description: string;
  category: "compliance" | "intelligence" | "monitoring" | "maintenance" | "notifications";
  lastRunAt: number | null;
  lastDurationMs: number | null;
  lastStatus: "success" | "error" | "running" | "idle";
  lastError: string | null;
  runCount: number;
  errorCount: number;
  nextRunAt: number | null;
}

const _localJobs = new Map<string, LocalJobDefinition>();

export function registerLocalJob(def: Omit<LocalJobDefinition, "lastRunAt" | "lastDurationMs" | "lastStatus" | "lastError" | "runCount" | "errorCount" | "nextRunAt">): void {
  _localJobs.set(def.id, {
    ...def,
    lastRunAt: null,
    lastDurationMs: null,
    lastStatus: "idle",
    lastError: null,
    runCount: 0,
    errorCount: 0,
    nextRunAt: Date.now() + def.intervalMs,
  });
}

export function reportJobRun(id: string, result: { durationMs: number; success: boolean; error?: string }): void {
  const job = _localJobs.get(id);
  if (!job) return;
  job.lastRunAt = Date.now();
  job.lastDurationMs = result.durationMs;
  job.lastStatus = result.success ? "success" : "error";
  job.lastError = result.error ?? null;
  job.runCount++;
  if (!result.success) job.errorCount++;
  job.nextRunAt = Date.now() + job.intervalMs;
}

export function markJobRunning(id: string): void {
  const job = _localJobs.get(id);
  if (job) job.lastStatus = "running";
}

export function getLocalJobs(): LocalJobDefinition[] {
  return Array.from(_localJobs.values());
}

export function getLocalJob(id: string): LocalJobDefinition | undefined {
  return _localJobs.get(id);
}

// ─── Startup Registration ───────────────────────────────────────────────────

/** All TriveraCore background jobs with their metadata */
export const JOB_DEFINITIONS: Array<Omit<LocalJobDefinition, "lastRunAt" | "lastDurationMs" | "lastStatus" | "lastError" | "runCount" | "errorCount" | "nextRunAt">> = [
  { id: "rss-poll",               title: "RSS Feed Ingestion",           intervalMs: 15 * 60 * 1000,  description: "Polls configured RSS/Atom feeds and ingests new intelligence entries",                     category: "intelligence" },
  { id: "sla-breach-scan",        title: "SLA Breach Scanner",           intervalMs: 5 * 60 * 1000,   description: "Checks all open cases against SLA thresholds and sends breach notifications",             category: "compliance" },
  { id: "compliance-digest",      title: "Compliance Digest",            intervalMs: 30 * 60 * 1000,  description: "Generates and sends compliance digest emails based on per-user frequency preferences",    category: "compliance" },
  { id: "monitoring-digest",      title: "Monitoring Digest",            intervalMs: 30 * 60 * 1000,  description: "Generates monitoring group digests based on per-group cadence (daily/weekly/monthly)",     category: "monitoring" },
  { id: "email-drip",             title: "Email Drip Processor",         intervalMs: 5 * 60 * 1000,   description: "Processes the email drip queue — sends scheduled follow-up emails to leads",              category: "notifications" },
  { id: "dd-review-reminder",     title: "DD Review Reminder",           intervalMs: 24 * 60 * 60 * 1000, description: "Sends reminders for due diligence reports approaching review deadlines",              category: "compliance" },
  { id: "gdpr-notification",      title: "GDPR Notification Job",        intervalMs: 24 * 60 * 60 * 1000, description: "Checks data retention schedules and sends GDPR purge/consent renewal notices",       category: "compliance" },
  { id: "integrity-check",        title: "Data Integrity Check",         intervalMs: 60 * 1000,       description: "Runs scheduled integrity checks (hash verification, record count validation)",            category: "maintenance" },
  { id: "pep-rescreen",           title: "PEP Re-screening",             intervalMs: 6 * 60 * 60 * 1000, description: "Re-screens PEP/sanctions matches based on tiered risk intervals",                     category: "compliance" },
  { id: "retention-archive",      title: "Retention Archive",            intervalMs: 60 * 60 * 1000,  description: "Archives records past their retention period according to configured policies",           category: "maintenance" },
  { id: "saved-search-poll",      title: "RAZOR Saved Search Poll",      intervalMs: 15 * 60 * 1000,  description: "Executes saved RAZOR searches and creates new intel entries from results",                category: "intelligence" },
  { id: "exec-intel-cadence",     title: "Exec Intel Cadence",           intervalMs: 30 * 60 * 1000,  description: "Checks executive intelligence cadence schedules and triggers collection runs",            category: "intelligence" },
  { id: "webhook-retry",          title: "Compliance Webhook Retry",     intervalMs: 5 * 60 * 1000,   description: "Retries failed compliance webhook deliveries with exponential backoff",                   category: "notifications" },
  { id: "calendar-reminder",      title: "Calendar Reminder",            intervalMs: 30 * 60 * 1000,  description: "Sends upcoming calendar event reminders to team members",                                 category: "notifications" },
  { id: "iso-audit-overdue",      title: "ISO Audit Overdue Scan",       intervalMs: 24 * 60 * 60 * 1000, description: "Flags overdue corrective actions from ISO audit findings",                            category: "compliance" },
  { id: "weekly-recap",           title: "Weekly Recap Scheduler",       intervalMs: 15 * 60 * 1000,  description: "DST-aware weekly recap generation — checks per-region schedules every 15 minutes",        category: "notifications" },
  { id: "monthly-compliance",     title: "Monthly Compliance Report",    intervalMs: 60 * 60 * 1000,  description: "Sends compliance summary email to admins on the 1st of each month at 08:00 UTC",          category: "compliance" },
  { id: "sop-expiry-digest",      title: "SOP Expiry Digest",            intervalMs: 60 * 60 * 1000,  description: "Weekly digest of SOPs expiring within 30 days, sent every Monday at 08:00 UTC",           category: "compliance" },
  { id: "performance-report",     title: "Performance Report Scheduler", intervalMs: 60 * 60 * 1000,  description: "Generates weekly (Monday) and monthly (1st) performance PDF reports",                     category: "monitoring" },
  { id: "soft-delete-purge",      title: "Nightly Soft-Delete Purge",    intervalMs: 60 * 60 * 1000,  description: "Permanently hard-deletes records where deletedAt > 90 days (runs at 02:30 UTC)",          category: "maintenance" },
  { id: "sla-escalation",         title: "2nd-Tier SLA Escalation",      intervalMs: 30 * 60 * 1000,  description: "Escalates cases overdue 24+ hours to regional lead (SOM) via email",                     category: "compliance" },
  { id: "regulatory-monitor",     title: "Regulatory Change Monitor",    intervalMs: 6 * 60 * 60 * 1000, description: "Scans regulatory feeds for changes affecting configured jurisdictions",               category: "compliance" },
];

/**
 * Called on server startup. Registers all job definitions in the local registry.
 * If xyOps is connected, it will also sync events to the remote instance.
 */
export async function initJobRegistry(): Promise<void> {
  // Always register locally for the Job Monitor page
  for (const def of JOB_DEFINITIONS) {
    registerLocalJob(def);
  }
  logger.info(`[xyOps] Registered ${JOB_DEFINITIONS.length} jobs in local registry`);

  // If xyOps is connected, sync events
  if (isXyOpsConnected()) {
    try {
      const existing = await listEvents();
      const existingIds = new Set(existing.map(e => e.id));

      for (const def of JOB_DEFINITIONS) {
        if (!existingIds.has(def.id)) {
          await createEvent({
            id: def.id,
            title: def.title,
            params: { description: def.description, intervalMs: def.intervalMs },
            triggers: [
              { type: "interval", enabled: true, value: Math.round(def.intervalMs / 1000) },
              { type: "manual", enabled: true },
            ],
          });
          logger.info(`[xyOps] Created event: ${def.title}`);
        }
      }
      logger.info(`[xyOps] Synced ${JOB_DEFINITIONS.length} events to remote xyOps instance`);
    } catch (e: any) {
      logger.error(`[xyOps] Failed to sync events to remote instance: ${e.message}`);
      logger.info("[xyOps] Falling back to local-only mode");
    }
  } else {
    logger.info("[xyOps] No remote instance configured — running in local-only mode");
  }
}
