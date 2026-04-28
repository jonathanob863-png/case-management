import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock rawDb before importing
vi.mock("./rawDb", () => ({
  rawQuery: vi.fn(),
  rawExecute: vi.fn(),
}));

// Mock notification
vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));

import { rawQuery } from "./rawDb";
const mockRawQuery = rawQuery as ReturnType<typeof vi.fn>;

import { notifyOwner } from "./_core/notification";
const mockNotifyOwner = notifyOwner as ReturnType<typeof vi.fn>;

import express from "express";
import request from "supertest";
import { tagGovernanceReportRouter } from "./tagGovernanceReport";

function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/scheduled/tag-governance-report", tagGovernanceReportRouter);
  return app;
}

describe("Tag Governance Report Endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns compliance summary with default minTags=3", async () => {
    mockRawQuery.mockResolvedValueOnce([
      { id: 1, title: "SOP A", category: "Security", tags: "compliance,gdpr,audit" },
      { id: 2, title: "SOP B", category: "Security", tags: "compliance,gdpr,audit,risk" },
      { id: 3, title: "SOP C", category: "Operations", tags: "ops" },
      { id: 4, title: "SOP D", category: "Operations", tags: null },
    ]);

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/tag-governance-report")
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.summary.totalSops).toBe(4);
    expect(res.body.summary.compliantCount).toBe(2); // SOP A (3 tags) and SOP B (4 tags)
    expect(res.body.summary.nonCompliantCount).toBe(2); // SOP C (1 tag) and SOP D (0 tags)
    expect(res.body.summary.complianceRate).toBe(50);
    expect(mockNotifyOwner).toHaveBeenCalledOnce();
    expect(mockNotifyOwner.mock.calls[0][0].title).toContain("50% Compliance");
  });

  it("respects custom minTags threshold", async () => {
    mockRawQuery.mockResolvedValueOnce([
      { id: 1, title: "SOP A", category: "Security", tags: "compliance,gdpr" },
      { id: 2, title: "SOP B", category: "Security", tags: "compliance" },
    ]);

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/tag-governance-report")
      .send({ minTags: 2 });

    expect(res.status).toBe(200);
    expect(res.body.summary.compliantCount).toBe(1); // SOP A has 2 tags
    expect(res.body.summary.nonCompliantCount).toBe(1); // SOP B has 1 tag
    expect(res.body.summary.complianceRate).toBe(50);
  });

  it("reports 100% compliance when all SOPs meet threshold", async () => {
    mockRawQuery.mockResolvedValueOnce([
      { id: 1, title: "SOP A", category: "Security", tags: "a,b,c,d" },
      { id: 2, title: "SOP B", category: "Security", tags: "e,f,g" },
    ]);

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/tag-governance-report")
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.summary.complianceRate).toBe(100);
    expect(res.body.summary.nonCompliantCount).toBe(0);
    expect(mockNotifyOwner.mock.calls[0][0].title).toContain("100% Compliance");
  });

  it("handles empty SOP list gracefully", async () => {
    mockRawQuery.mockResolvedValueOnce([]);

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/tag-governance-report")
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.summary.totalSops).toBe(0);
    expect(res.body.summary.complianceRate).toBe(100);
  });

  it("handles database error gracefully", async () => {
    mockRawQuery.mockRejectedValueOnce(new Error("DB connection failed"));

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/tag-governance-report")
      .send({});

    expect(res.status).toBe(500);
    expect(res.body.error).toContain("DB connection failed");
  });

  it("counts unique tags correctly across SOPs", async () => {
    mockRawQuery.mockResolvedValueOnce([
      { id: 1, title: "SOP A", category: "Security", tags: "compliance,gdpr,risk" },
      { id: 2, title: "SOP B", category: "Security", tags: "compliance,gdpr,audit" },
    ]);

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/tag-governance-report")
      .send({});

    expect(res.status).toBe(200);
    // compliance, gdpr, risk, audit = 4 unique tags
    expect(res.body.summary.uniqueTagCount).toBe(4);
  });
});
