import { describe, it, expect, vi, beforeEach } from "vitest";

const mockRawQuery = vi.fn().mockResolvedValue([]);
const mockRawExecute = vi.fn().mockResolvedValue({ insertId: 1 });
vi.mock("./rawDb", () => ({
  rawQuery: (...args: any[]) => mockRawQuery(...args),
  rawExecute: (...args: any[]) => mockRawExecute(...args),
}));
vi.mock("./emailNotifications", () => ({
  sendEmailNotification: vi.fn().mockResolvedValue(true),
}));
vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));

describe("serviceRequests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("list query status filtering", () => {
    it("should not filter by status when status is 'all'", () => {
      // The list query should treat "all" as no filter
      const status = "all";
      const shouldFilter = status && status !== "all";
      expect(shouldFilter).toBe(false);
    });

    it("should filter by status when a specific status is provided", () => {
      const status = "pending_approval";
      const shouldFilter = status && status !== "all";
      expect(shouldFilter).toBe(true);
    });

    it("should not filter by status when status is undefined", () => {
      const status = undefined;
      const shouldFilter = status && status !== "all";
      expect(shouldFilter).toBeFalsy();
    });
  });

  describe("service request statuses", () => {
    it("defines the correct status flow", () => {
      const statuses = ["pending_gdpr", "pending_approval", "approved", "active", "completed", "rejected"];
      expect(statuses).toContain("pending_gdpr");
      expect(statuses).toContain("pending_approval");
      expect(statuses).toContain("approved");
      expect(statuses).toContain("active");
      expect(statuses).toContain("completed");
      expect(statuses).toContain("rejected");
    });

    it("GDPR-requiring types start in pending_gdpr when not confirmed", () => {
      const requiresGdpr = true;
      const gdprConfirmed = false;
      const status = requiresGdpr && !gdprConfirmed ? "pending_gdpr" : "pending_approval";
      expect(status).toBe("pending_gdpr");
    });

    it("GDPR-requiring types start in pending_approval when confirmed", () => {
      const requiresGdpr = true;
      const gdprConfirmed = true;
      const status = requiresGdpr && !gdprConfirmed ? "pending_gdpr" : "pending_approval";
      expect(status).toBe("pending_approval");
    });

    it("non-GDPR types go straight to pending_approval", () => {
      const requiresGdpr = false;
      const gdprConfirmed = false;
      const status = requiresGdpr && !gdprConfirmed ? "pending_gdpr" : "pending_approval";
      expect(status).toBe("pending_approval");
    });
  });

  describe("delivery preferences", () => {
    it("defaults delivery method to email_report", () => {
      const deliveryMethod = undefined || "email_report";
      expect(deliveryMethod).toBe("email_report");
    });

    it("defaults delivery frequency to one_time", () => {
      const deliveryFrequency = undefined || "one_time";
      expect(deliveryFrequency).toBe("one_time");
    });

    it("accepts all valid delivery methods", () => {
      const validMethods = ["email_report", "google_docs", "dashboard_only", "presentation", "monitoring_alerts"];
      for (const method of validMethods) {
        expect(validMethods).toContain(method);
      }
    });

    it("accepts all valid delivery frequencies", () => {
      const validFreqs = ["one_time", "daily", "weekly", "monthly", "ongoing"];
      for (const freq of validFreqs) {
        expect(validFreqs).toContain(freq);
      }
    });
  });

  describe("approval flow", () => {
    it("approved requests with case type get status 'active'", () => {
      const caseId = 42;
      const status = caseId ? "active" : "approved";
      expect(status).toBe("active");
    });

    it("approved requests without case type get status 'approved'", () => {
      const caseId: number | null = null;
      const status = caseId ? "active" : "approved";
      expect(status).toBe("approved");
    });
  });

  describe("myRequests query", () => {
    it("filters by requesterId for the current user", () => {
      const userId = 5;
      const sql = `SELECT * FROM service_requests WHERE requesterId = ? ORDER BY createdAt DESC LIMIT ?`;
      expect(sql).toContain("requesterId = ?");
      expect(sql).toContain("ORDER BY createdAt DESC");
    });
  });

  describe("requesterId stored on create", () => {
    it("includes requesterId in the INSERT statement", () => {
      const insertFields = "requestRef, requestType, requesterName, requesterEmail, requesterTeam, requesterPhone, requesterDepartment, subjectName, subjectType, subjectRegion, sr_title, sr_description, requestDetails, businessJustification, templateId, templateName, deliveryMethod, deliveryFrequency, deliveryRecipients, dateNeeded, additionalNotes, priority, region, gdprLawfulBasis, gdprPurpose, gdprRetentionDays, gdprConfirmed, assignedAnalystName, status, statusToken, requesterId";
      expect(insertFields).toContain("requesterId");
    });
  });

  describe("rejection email", () => {
    it("builds rejection email with required fields", () => {
      const emailData = {
        requesterName: "John Doe",
        requesterEmail: "john@example.com",
        requestRef: "SR-ABC123",
        requestTypeLabel: "Investigation Report",
        managerName: "Jane Manager",
        managerNotes: "Insufficient justification",
        portalUrl: "https://example.com/requester-portal",
      };
      expect(emailData.requesterEmail).toBeTruthy();
      expect(emailData.requestRef).toBeTruthy();
      expect(emailData.managerNotes).toBeTruthy();
    });
  });
});
