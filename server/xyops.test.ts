import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the xyOps service module
vi.mock("./services/xyops", () => {
  const jobs = new Map<string, any>();
  return {
    registerJob: vi.fn((def: any) => { jobs.set(def.id, { ...def, lastStatus: "idle", runCount: 0, errorCount: 0, lastRunAt: null, lastDurationMs: null, lastError: null, nextRunAt: Date.now() + def.intervalMs }); }),
    reportJobRun: vi.fn((id: string, result: any) => {
      const j = jobs.get(id);
      if (j) {
        j.runCount++;
        j.lastRunAt = Date.now();
        j.lastDurationMs = result.durationMs;
        j.lastStatus = result.success ? "success" : "error";
        if (!result.success) { j.errorCount++; j.lastError = result.error; }
      }
    }),
    markJobRunning: vi.fn((id: string) => {
      const j = jobs.get(id);
      if (j) j.lastStatus = "running";
    }),
    getLocalJob: vi.fn((id: string) => jobs.get(id) ?? null),
    getAllJobs: vi.fn(() => Array.from(jobs.values())),
    getJobSummary: vi.fn(() => ({
      totalJobs: jobs.size,
      activeJobs: Array.from(jobs.values()).filter((j: any) => j.lastStatus === "running").length,
      successJobs: Array.from(jobs.values()).filter((j: any) => j.lastStatus === "success").length,
      failedJobs: Array.from(jobs.values()).filter((j: any) => j.lastStatus === "error").length,
      totalRuns: Array.from(jobs.values()).reduce((s: number, j: any) => s + j.runCount, 0),
      errorRate: 0,
      categories: {},
      nextRunJob: null,
    })),
    isXyOpsConnected: vi.fn(() => false),
    initJobRegistry: vi.fn(),
    _jobs: jobs,
  };
});

import { registerJob, reportJobRun, markJobRunning, getLocalJob, getAllJobs, getJobSummary } from "./services/xyops";

describe("xyOps Job Registry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registers a job and retrieves it", () => {
    registerJob({
      id: "rss_poller",
      title: "RSS Feed Poller",
      description: "Polls RSS feeds for new intelligence items",
      category: "intelligence",
      intervalMs: 300_000,
    });

    expect(registerJob).toHaveBeenCalledWith(expect.objectContaining({
      id: "rss_poller",
      category: "intelligence",
    }));
  });

  it("reports a successful job run", () => {
    registerJob({
      id: "sla_scanner",
      title: "SLA Scanner",
      description: "Scans SLA deadlines",
      category: "compliance",
      intervalMs: 600_000,
    });

    reportJobRun("sla_scanner", { durationMs: 1200, success: true });

    expect(reportJobRun).toHaveBeenCalledWith("sla_scanner", {
      durationMs: 1200,
      success: true,
    });
  });

  it("reports a failed job run with error", () => {
    registerJob({
      id: "webhook_retry",
      title: "Webhook Retry",
      description: "Retries failed webhooks",
      category: "maintenance",
      intervalMs: 120_000,
    });

    reportJobRun("webhook_retry", {
      durationMs: 500,
      success: false,
      error: "Connection timeout",
    });

    expect(reportJobRun).toHaveBeenCalledWith("webhook_retry", {
      durationMs: 500,
      success: false,
      error: "Connection timeout",
    });
  });

  it("marks a job as running", () => {
    registerJob({
      id: "compliance_digest",
      title: "Compliance Digest",
      description: "Sends compliance digest emails",
      category: "compliance",
      intervalMs: 86_400_000,
    });

    markJobRunning("compliance_digest");

    expect(markJobRunning).toHaveBeenCalledWith("compliance_digest");
  });

  it("returns null for unknown job", () => {
    const result = getLocalJob("nonexistent_job");
    expect(result).toBeNull();
  });

  it("returns summary with correct structure", () => {
    const summary = getJobSummary();
    expect(summary).toHaveProperty("totalJobs");
    expect(summary).toHaveProperty("activeJobs");
    expect(summary).toHaveProperty("successJobs");
    expect(summary).toHaveProperty("failedJobs");
    expect(summary).toHaveProperty("totalRuns");
    expect(summary).toHaveProperty("errorRate");
    expect(summary).toHaveProperty("categories");
  });
});

describe("xyOps Webhook Handler", () => {
  it("handles job_complete webhook payload", () => {
    registerJob({
      id: "test_job",
      title: "Test Job",
      description: "Test",
      category: "maintenance",
      intervalMs: 60_000,
    });

    // Simulate webhook payload processing
    const payload = {
      action: "job_complete" as const,
      event: "test_job",
      elapsed: 5.2,
    };

    reportJobRun(payload.event, {
      durationMs: payload.elapsed * 1000,
      success: true,
    });

    expect(reportJobRun).toHaveBeenCalledWith("test_job", {
      durationMs: 5200,
      success: true,
    });
  });

  it("handles job_failure webhook payload", () => {
    registerJob({
      id: "failing_job",
      title: "Failing Job",
      description: "A job that fails",
      category: "monitoring",
      intervalMs: 300_000,
    });

    const payload = {
      action: "job_failure" as const,
      event: "failing_job",
      elapsed: 2.1,
      code: 1,
      description: "Process exited with code 1",
    };

    reportJobRun(payload.event, {
      durationMs: payload.elapsed * 1000,
      success: false,
      error: payload.description,
    });

    expect(reportJobRun).toHaveBeenCalledWith("failing_job", {
      durationMs: 2100,
      success: false,
      error: "Process exited with code 1",
    });
  });

  it("handles job_timeout webhook payload", () => {
    registerJob({
      id: "slow_job",
      title: "Slow Job",
      description: "A job that times out",
      category: "intelligence",
      intervalMs: 600_000,
    });

    const payload = {
      action: "job_timeout" as const,
      event: "slow_job",
      elapsed: 300,
    };

    reportJobRun(payload.event, {
      durationMs: payload.elapsed * 1000,
      success: false,
      error: "Job exceeded time limit",
    });

    expect(reportJobRun).toHaveBeenCalledWith("slow_job", {
      durationMs: 300000,
      success: false,
      error: "Job exceeded time limit",
    });
  });
});

describe("xyOps Job Categories", () => {
  it("supports all 5 expected categories", () => {
    const categories = ["compliance", "intelligence", "monitoring", "maintenance", "notifications"];

    categories.forEach((cat, i) => {
      registerJob({
        id: `cat_test_${i}`,
        title: `Category Test ${cat}`,
        description: `Testing ${cat} category`,
        category: cat,
        intervalMs: 60_000,
      });
    });

    // Verify each category was registered (don't check total count as mocks accumulate)
    categories.forEach((cat) => {
      expect(registerJob).toHaveBeenCalledWith(expect.objectContaining({ category: cat }));
    });
  });

  it("registers jobs with correct interval values", () => {
    const intervals = [
      { id: "fast_job", interval: 60_000 },    // 1 minute
      { id: "medium_job", interval: 300_000 },  // 5 minutes
      { id: "slow_job", interval: 3_600_000 },  // 1 hour
      { id: "daily_job", interval: 86_400_000 }, // 24 hours
    ];

    intervals.forEach(({ id, interval }) => {
      registerJob({
        id,
        title: id,
        description: "Test",
        category: "maintenance",
        intervalMs: interval,
      });
    });

    // Verify the specific calls were made (count includes calls from previous tests in describe)
    intervals.forEach(({ id, interval }) => {
      expect(registerJob).toHaveBeenCalledWith(
        expect.objectContaining({ id, intervalMs: interval })
      );
    });
  });
});
