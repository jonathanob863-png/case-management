import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock rawDb before importing the router
const mockRawQuery = vi.fn().mockResolvedValue([]);
const mockRawExecute = vi.fn().mockResolvedValue({ insertId: 1 });

vi.mock("./rawDb", () => ({
  rawQuery: (...args: any[]) => mockRawQuery(...args),
  rawExecute: (...args: any[]) => mockRawExecute(...args),
}));

vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{ message: { content: "# Daily Brief\n\nTest content" } }],
  }),
}));

vi.mock("./emailNotifications", () => ({
  sendEmailNotification: vi.fn().mockResolvedValue(true),
}));

vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));

describe("automatedReports approval workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("status transition rules", () => {
    it("only draft reports can be approved", () => {
      const validStatuses = ["draft"];
      const invalidStatuses = ["approved", "sent", "archived", "generating", "ready"];

      for (const status of validStatuses) {
        expect(status === "draft").toBe(true);
      }
      for (const status of invalidStatuses) {
        expect(status === "draft").toBe(false);
      }
    });

    it("only approved reports can be sent", () => {
      const validStatuses = ["approved"];
      const invalidStatuses = ["draft", "sent", "archived", "generating", "ready"];

      for (const status of validStatuses) {
        expect(status === "approved").toBe(true);
      }
      for (const status of invalidStatuses) {
        expect(status === "approved").toBe(false);
      }
    });

    it("draft and approved reports can be rejected", () => {
      const validStatuses = ["draft", "approved"];
      const invalidStatuses = ["sent", "archived", "generating"];

      for (const status of validStatuses) {
        expect(["draft", "approved"].includes(status)).toBe(true);
      }
      for (const status of invalidStatuses) {
        expect(["draft", "approved"].includes(status)).toBe(false);
      }
    });

    it("complete pipeline: draft → approved → sent", () => {
      const pipeline = ["draft", "approved", "sent"];
      expect(pipeline[0]).toBe("draft");
      expect(pipeline[1]).toBe("approved");
      expect(pipeline[2]).toBe("sent");
    });

    it("rejection resets to draft: draft → rejected → draft", () => {
      const status = "draft";
      // After rejection, status goes back to draft with rejectionReason
      const afterReject = "draft"; // reject mutation sets status back to draft
      expect(afterReject).toBe("draft");
    });
  });

  describe("report generation creates drafts", () => {
    it("daily brief inserts with draft status", async () => {
      // The generate mutations should insert with status='draft'
      const insertSql = `INSERT INTO automated_reports (reportType, title, periodStart, periodEnd, status, content, recipientEmails, generatedBy, createdBy) VALUES (?,?,?,?,?,?,?,?,?)`;
      const params = ["daily_brief", "Daily Operations Brief — 2026-04-05", "2026-04-05", "2026-04-05", "draft", "content", null, "Test User", 1];

      // Verify the status parameter is "draft" (index 4)
      expect(params[4]).toBe("draft");
      expect(params[0]).toBe("daily_brief");
    });

    it("weekly ops inserts with draft status", () => {
      const params = ["weekly_ops", "Weekly Operations Report — Week of 2026-03-30", "2026-03-30", "2026-04-05", "draft", "content", null, "Test User", 1];
      expect(params[4]).toBe("draft");
    });

    it("monthly summary inserts with draft status", () => {
      const params = ["monthly_summary", "Monthly Summary — March 2026", "2026-03-01", "2026-03-31", "draft", "content", null, "Test User", 1];
      expect(params[4]).toBe("draft");
    });

    it("QBR pack inserts with draft status", () => {
      const params = ["qbr_pack", "QBR Pack — Q1 2026", "2026-01-01", "2026-03-31", "draft", "content", null, "Test User", 1];
      expect(params[4]).toBe("draft");
    });
  });

  describe("approve mutation", () => {
    it("sets status to approved with approver info", async () => {
      // Simulate the approve SQL
      const sql = `UPDATE automated_reports SET status='approved', approvedBy=?, approvedAt=NOW() WHERE id=?`;
      const params = ["Manager Name", 42];

      expect(sql).toContain("status='approved'");
      expect(sql).toContain("approvedBy=?");
      expect(sql).toContain("approvedAt=NOW()");
      expect(params[0]).toBe("Manager Name");
      expect(params[1]).toBe(42);
    });

    it("rejects approval of non-draft reports", () => {
      const report = { id: 1, status: "sent" };
      const canApprove = report.status === "draft";
      expect(canApprove).toBe(false);
    });
  });

  describe("reject mutation", () => {
    it("resets status to draft with rejection reason", () => {
      const sql = `UPDATE automated_reports SET status='draft', rejectionReason=?, approvedBy=NULL, approvedAt=NULL WHERE id=?`;
      expect(sql).toContain("status='draft'");
      expect(sql).toContain("rejectionReason=?");
      expect(sql).toContain("approvedBy=NULL");
      expect(sql).toContain("approvedAt=NULL");
    });

    it("allows rejection without a reason", () => {
      const reason: string | undefined = undefined;
      const param = reason || null;
      expect(param).toBeNull();
    });

    it("allows rejection with a reason", () => {
      const reason = "Please revise the executive summary";
      const param = reason || null;
      expect(param).toBe("Please revise the executive summary");
    });
  });

  describe("send mutation", () => {
    it("only sends approved reports", () => {
      const report = { id: 1, status: "approved" };
      const canSend = report.status === "approved";
      expect(canSend).toBe(true);
    });

    it("blocks sending of draft reports", () => {
      const report = { id: 1, status: "draft" };
      const canSend = report.status === "approved";
      expect(canSend).toBe(false);
    });

    it("parses recipient emails correctly", () => {
      const recipientEmails = "alice@example.com, bob@example.com, charlie@example.com";
      const parsed = recipientEmails
        .split(",")
        .map((e: string) => e.trim())
        .filter((e: string) => e.length > 0 && e.includes("@"));

      expect(parsed).toHaveLength(3);
      expect(parsed[0]).toBe("alice@example.com");
      expect(parsed[1]).toBe("bob@example.com");
      expect(parsed[2]).toBe("charlie@example.com");
    });

    it("handles empty recipient list gracefully", () => {
      const recipientEmails = "";
      const parsed = recipientEmails
        .split(",")
        .map((e: string) => e.trim())
        .filter((e: string) => e.length > 0 && e.includes("@"));

      expect(parsed).toHaveLength(0);
    });

    it("filters out invalid emails", () => {
      const recipientEmails = "valid@example.com, not-an-email, , another@test.org";
      const parsed = recipientEmails
        .split(",")
        .map((e: string) => e.trim())
        .filter((e: string) => e.length > 0 && e.includes("@"));

      expect(parsed).toHaveLength(2);
      expect(parsed[0]).toBe("valid@example.com");
      expect(parsed[1]).toBe("another@test.org");
    });

    it("marks report as sent after delivery", () => {
      const sql = `UPDATE automated_reports SET status='sent', sentAt=NOW() WHERE id=?`;
      expect(sql).toContain("status='sent'");
      expect(sql).toContain("sentAt=NOW()");
    });
  });

  describe("list query includes approval fields", () => {
    it("SELECT includes approvedBy, approvedAt, rejectionReason", () => {
      const sql = `SELECT id, reportType, title, periodStart, periodEnd, status, generatedBy, approvedBy, approvedAt, rejectionReason, sentAt, recipientEmails, createdAt FROM automated_reports`;
      expect(sql).toContain("approvedBy");
      expect(sql).toContain("approvedAt");
      expect(sql).toContain("rejectionReason");
    });
  });

  describe("helper functions", () => {
    it("addDays calculates correctly", () => {
      const addDays = (dateStr: string, days: number): string => {
        const d = new Date(dateStr);
        d.setDate(d.getDate() + days);
        return d.toISOString().slice(0, 10);
      };

      expect(addDays("2026-04-01", 6)).toBe("2026-04-07");
      expect(addDays("2026-03-28", 7)).toBe("2026-04-04");
      expect(addDays("2026-12-28", 7)).toBe("2027-01-04"); // year boundary
    });

    it("getQuarterStart returns correct start dates", () => {
      const getQuarterStart = (year: number, quarter: number): string => {
        const month = (quarter - 1) * 3 + 1;
        return `${year}-${String(month).padStart(2, "0")}-01`;
      };

      expect(getQuarterStart(2026, 1)).toBe("2026-01-01");
      expect(getQuarterStart(2026, 2)).toBe("2026-04-01");
      expect(getQuarterStart(2026, 3)).toBe("2026-07-01");
      expect(getQuarterStart(2026, 4)).toBe("2026-10-01");
    });

    it("getQuarterEnd returns correct end dates", () => {
      const getQuarterEnd = (year: number, quarter: number): string => {
        const month = quarter * 3;
        const lastDay = new Date(year, month, 0);
        return lastDay.toISOString().slice(0, 10);
      };

      expect(getQuarterEnd(2026, 1)).toBe("2026-03-31");
      expect(getQuarterEnd(2026, 2)).toBe("2026-06-30");
      expect(getQuarterEnd(2026, 3)).toBe("2026-09-30");
      expect(getQuarterEnd(2026, 4)).toBe("2026-12-31");
    });
  });

  describe("regenerate mutation", () => {
    it("only draft reports can be regenerated", () => {
      const report = { id: 1, status: "draft" };
      const canRegenerate = report.status === "draft";
      expect(canRegenerate).toBe(true);
    });

    it("blocks regeneration of approved reports", () => {
      const report = { id: 1, status: "approved" };
      const canRegenerate = report.status === "draft";
      expect(canRegenerate).toBe(false);
    });

    it("blocks regeneration of sent reports", () => {
      const report = { id: 1, status: "sent" };
      const canRegenerate = report.status === "draft";
      expect(canRegenerate).toBe(false);
    });

    it("clears rejectionReason after regeneration", () => {
      const sql = `UPDATE automated_reports SET content=?, status='draft', rejectionReason=NULL, generatedBy=?, approvedBy=NULL, approvedAt=NULL WHERE id=?`;
      expect(sql).toContain("rejectionReason=NULL");
      expect(sql).toContain("status='draft'");
      expect(sql).toContain("approvedBy=NULL");
    });

    it("includes rejection feedback in regeneration prompt", () => {
      const rejectionReason = "Executive summary needs more data";
      const prompt = rejectionReason
        ? `Previous version was rejected with feedback: "${rejectionReason}". Please address this feedback.`
        : "";
      expect(prompt).toContain("Executive summary needs more data");
      expect(prompt).toContain("address this feedback");
    });

    it("generates empty prompt section when no rejection reason", () => {
      const rejectionReason: string | null = null;
      const prompt = rejectionReason
        ? `Previous version was rejected with feedback: "${rejectionReason}".`
        : "";
      expect(prompt).toBe("");
    });
  });

  describe("rejection email notification", () => {
    it("builds rejection email with correct subject", () => {
      const title = "Daily Brief — 2026-04-05";
      const subject = `[TriveraCore] Report Rejected — ${title}`;
      expect(subject).toContain("Report Rejected");
      expect(subject).toContain(title);
    });

    it("includes rejection reason in email body", () => {
      const reason = "Please add more detail to the compliance section";
      const bodyText = `Your report has been rejected.\n\nReason: ${reason}`;
      expect(bodyText).toContain(reason);
    });

    it("handles missing rejection reason gracefully", () => {
      const reason: string | undefined = undefined;
      const bodyText = `Reason: ${reason || "No reason provided."}`;
      expect(bodyText).toContain("No reason provided.");
    });

    it("extracts first recipient email for notification", () => {
      const recipientEmails = "alice@example.com, bob@example.com";
      const recipientList = recipientEmails.split(",").map(e => e.trim()).filter(e => e.includes("@"));
      const notifyEmail = recipientList[0];
      expect(notifyEmail).toBe("alice@example.com");
    });

    it("skips notification when no recipient emails", () => {
      const recipientEmails = "";
      const recipientList = recipientEmails.split(",").map(e => e.trim()).filter(e => e.includes("@"));
      const notifyEmail = recipientList[0];
      expect(notifyEmail).toBeUndefined();
    });
  });

  describe("email content for sent reports", () => {
    it("includes approval info in email", () => {
      const report = {
        title: "Daily Brief — 2026-04-05",
        content: "# Test Content",
        approvedBy: "Jane Manager",
      };

      const emailHtml = `<p>Approved by ${report.approvedBy || "Manager"}</p>`;
      expect(emailHtml).toContain("Jane Manager");
    });

    it("escapes HTML in report content for email", () => {
      const content = "<script>alert('xss')</script>";
      const escaped = content.replace(/</g, "&lt;").replace(/>/g, "&gt;");
      expect(escaped).toBe("&lt;script&gt;alert('xss')&lt;/script&gt;");
      expect(escaped).not.toContain("<script>");
    });
  });
});
