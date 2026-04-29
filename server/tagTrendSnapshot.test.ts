import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock rawDb before importing
vi.mock("./rawDb", () => ({
  rawQuery: vi.fn(),
  rawExecute: vi.fn(),
}));

import { rawQuery, rawExecute } from "./rawDb";
const mockRawQuery = rawQuery as ReturnType<typeof vi.fn>;
const mockRawExecute = rawExecute as ReturnType<typeof vi.fn>;

import express from "express";
import request from "supertest";
import { tagTrendSnapshotRouter } from "./tagTrendSnapshot";

function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/scheduled/tag-trend-snapshot", tagTrendSnapshotRouter);
  return app;
}

describe("Tag Trend Snapshot Endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("captures tag usage snapshot and returns counts", async () => {
    // First call: check if snapshot exists
    mockRawQuery.mockResolvedValueOnce([{ cnt: 0 }]);
    // Second call: get SOPs with tags
    mockRawQuery.mockResolvedValueOnce([
      { tags: "compliance,gdpr,risk" },
      { tags: "compliance,gdpr,audit" },
      { tags: "security,risk" },
    ]);
    mockRawExecute.mockResolvedValue({});

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/tag-trend-snapshot")
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.tagsRecorded).toBe(5); // compliance, gdpr, risk, audit, security
    expect(res.body.totalSopsScanned).toBe(3);
    expect(mockRawExecute).toHaveBeenCalled();
  });

  it("skips if snapshot already exists for the date", async () => {
    mockRawQuery.mockResolvedValueOnce([{ cnt: 5 }]);

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/tag-trend-snapshot")
      .send({ date: "2026-04-28" });

    expect(res.status).toBe(200);
    expect(res.body.skipped).toBe(true);
    expect(res.body.tagsRecorded).toBe(0);
    expect(mockRawExecute).not.toHaveBeenCalled();
  });

  it("accepts custom date parameter", async () => {
    mockRawQuery.mockResolvedValueOnce([{ cnt: 0 }]);
    mockRawQuery.mockResolvedValueOnce([{ tags: "test-tag" }]);
    mockRawExecute.mockResolvedValue({});

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/tag-trend-snapshot")
      .send({ date: "2026-04-15" });

    expect(res.status).toBe(200);
    expect(res.body.snapshotDate).toBe("2026-04-15");
    expect(res.body.tagsRecorded).toBe(1);
  });

  it("handles empty SOP list (no tags to record)", async () => {
    mockRawQuery.mockResolvedValueOnce([{ cnt: 0 }]);
    mockRawQuery.mockResolvedValueOnce([]);

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/tag-trend-snapshot")
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.tagsRecorded).toBe(0);
    expect(res.body.totalSopsScanned).toBe(0);
    expect(mockRawExecute).not.toHaveBeenCalled();
  });

  it("handles database error gracefully", async () => {
    mockRawQuery.mockRejectedValueOnce(new Error("Table not found"));

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/tag-trend-snapshot")
      .send({});

    expect(res.status).toBe(500);
    expect(res.body.error).toContain("Table not found");
  });

  it("normalises tags to lowercase", async () => {
    mockRawQuery.mockResolvedValueOnce([{ cnt: 0 }]);
    mockRawQuery.mockResolvedValueOnce([
      { tags: "GDPR,Compliance" },
      { tags: "gdpr,compliance" },
    ]);
    mockRawExecute.mockResolvedValue({});

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/tag-trend-snapshot")
      .send({});

    expect(res.status).toBe(200);
    // "gdpr" and "compliance" should be counted as 2 unique tags (case-insensitive)
    expect(res.body.tagsRecorded).toBe(2);
  });
});
