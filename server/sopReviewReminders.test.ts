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
import { sopReviewRemindersRouter } from "./sopReviewReminders";

function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/scheduled/sop-review-reminders", sopReviewRemindersRouter);
  return app;
}

describe("SOP Review Reminders Endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns overdue and upcoming SOPs with default 7-day window", async () => {
    const now = new Date();
    const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
    const inFiveDays = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);
    const inTenDays = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);

    mockRawQuery.mockResolvedValueOnce([
      { id: 1, title: "SOP A", category: "Security", nextReviewDate: threeDaysAgo.toISOString(), reviewCycle: "quarterly", reviewAssignedTo: "Alice" },
      { id: 2, title: "SOP B", category: "Operations", nextReviewDate: inFiveDays.toISOString(), reviewCycle: "semi-annual", reviewAssignedTo: "Bob" },
      { id: 3, title: "SOP C", category: "Compliance", nextReviewDate: inTenDays.toISOString(), reviewCycle: "quarterly", reviewAssignedTo: "Charlie" },
    ]);

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/sop-review-reminders")
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.summary.overdue).toBe(1); // SOP A (3 days overdue)
    expect(res.body.summary.upcoming).toBe(1); // SOP B (5 days, within 7-day window)
    // SOP C is 10 days out, outside 7-day window
    expect(res.body.notificationSent).toBe(true);
    expect(mockNotifyOwner).toHaveBeenCalledOnce();
    expect(mockNotifyOwner.mock.calls[0][0].title).toContain("Overdue");
  });

  it("respects custom warningDays parameter", async () => {
    const now = new Date();
    const inFiveDays = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

    mockRawQuery.mockResolvedValueOnce([
      { id: 1, title: "SOP A", category: "Security", nextReviewDate: inFiveDays.toISOString(), reviewCycle: "quarterly", reviewAssignedTo: "Alice" },
    ]);

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/sop-review-reminders")
      .send({ warningDays: 3 });

    expect(res.status).toBe(200);
    // 5 days out is beyond 3-day window
    expect(res.body.summary.upcoming).toBe(0);
    expect(res.body.notificationSent).toBe(false);
  });

  it("does not send notification when no SOPs are due", async () => {
    const now = new Date();
    const inTenDays = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);

    mockRawQuery.mockResolvedValueOnce([
      { id: 1, title: "SOP A", category: "Security", nextReviewDate: inTenDays.toISOString(), reviewCycle: "quarterly", reviewAssignedTo: "Alice" },
    ]);

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/sop-review-reminders")
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.notificationSent).toBe(false);
    expect(res.body.message).toContain("No SOPs due");
    expect(mockNotifyOwner).not.toHaveBeenCalled();
  });

  it("handles empty SOP list gracefully", async () => {
    mockRawQuery.mockResolvedValueOnce([]);

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/sop-review-reminders")
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.summary.totalChecked).toBe(0);
    expect(res.body.notificationSent).toBe(false);
  });

  it("handles database error gracefully", async () => {
    mockRawQuery.mockRejectedValueOnce(new Error("Connection timeout"));

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/sop-review-reminders")
      .send({});

    expect(res.status).toBe(500);
    expect(res.body.error).toContain("Connection timeout");
  });

  it("uses 'Unassigned' when reviewAssignedTo is null", async () => {
    const now = new Date();
    const yesterday = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000);

    mockRawQuery.mockResolvedValueOnce([
      { id: 1, title: "SOP A", category: null, nextReviewDate: yesterday.toISOString(), reviewCycle: null, reviewAssignedTo: null },
    ]);

    const app = createApp();
    const res = await request(app)
      .post("/api/scheduled/sop-review-reminders")
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.summary.overdue).toBe(1);
    // The notification HTML should contain "Unassigned"
    expect(mockNotifyOwner.mock.calls[0][0].content).toContain("Unassigned");
  });
});
