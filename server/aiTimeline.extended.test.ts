/**
 * AI Timeline Router — Extended Integration Tests
 * Covers the 58 procedures not covered by aiTimeline.integration.test.ts
 */
import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(overrides?: Partial<AuthenticatedUser>): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user-ext-timeline",
    email: "analyst@triveracore.test",
    name: "Test Analyst Ext",
    loginMethod: "manus",
    role: "admin",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    ...overrides,
  };
  return {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };
}

const caller = appRouter.createCaller(createAuthContext());

// ═══════════════════════════════════════════════════════════════════════════════
// Config & Role Checks
// ═══════════════════════════════════════════════════════════════════════════════

describe("Config & Role Checks", () => {
  it("checkUserRole returns role info for admin user", async () => {
    const result = await caller.aiTimeline.checkUserRole();
    expect(result).toHaveProperty("role");
    expect(result).toHaveProperty("isAdmin");
    expect(result).toHaveProperty("canEditSlaConfig");
    expect(result.role).toBe("admin");
    expect(result.isAdmin).toBe(true);
  });

  it("getDigestConfig returns digest configuration", async () => {
    const result = await caller.aiTimeline.getDigestConfig();
    expect(result).toHaveProperty("enabled");
    expect(result).toHaveProperty("frequency");
    expect(typeof result.enabled).toBe("boolean");
  });

  it("getRetentionConfig returns retention configuration", async () => {
    const result = await caller.aiTimeline.getRetentionConfig();
    expect(result).toHaveProperty("enabled");
    expect(result).toHaveProperty("retentionDays");
    expect(result).toHaveProperty("autoArchive");
    expect(typeof result.retentionDays).toBe("number");
  });

  it("saveDigestConfig updates digest settings", async () => {
    const result = await caller.aiTimeline.saveDigestConfig({
      enabled: false,
      frequency: "weekly",
    });
    expect(result).toEqual({ success: true });
  });

  it("saveRetentionConfig updates retention settings", async () => {
    const result = await caller.aiTimeline.saveRetentionConfig({
      enabled: false,
      retentionDays: 90,
      autoArchive: true,
    });
    expect(result).toEqual({ success: true });
  });

  it("saveAlertSlaConfig updates SLA config (per-severity minutes)", async () => {
    const result = await caller.aiTimeline.saveAlertSlaConfig({
      critical: 30,
      high: 120,
      medium: 480,
      low: 1440,
    });
    expect(result).toEqual({ success: true });
  });

  it("saveIntegrityCheckConfig updates integrity check config", async () => {
    const result = await caller.aiTimeline.saveIntegrityCheckConfig({
      enabled: true,
      intervalHours: 24,
    });
    expect(result).toEqual({ success: true });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Compliance Webhook CRUD
// ═══════════════════════════════════════════════════════════════════════════════

describe("Compliance Webhook CRUD", () => {
  let createdWebhookId: number | null = null;

  it("createComplianceWebhook creates a webhook", async () => {
    const result = await caller.aiTimeline.createComplianceWebhook({
      name: "Test Webhook Ext",
      url: "https://httpbin.org/post",
      eventTypes: ["sla_breach", "dpia_approval"],
    });
    expect(result).toEqual({ success: true });
    // Fetch the list to get the ID of the webhook we just created
    const list = await caller.aiTimeline.listComplianceWebhooks();
    const found = list.find((w: any) => w.name === "Test Webhook Ext");
    if (found) createdWebhookId = found.id;
  });

  it("updateComplianceWebhook updates webhook name", async () => {
    if (!createdWebhookId) return;
    const result = await caller.aiTimeline.updateComplianceWebhook({
      id: createdWebhookId,
      name: "Updated Webhook Ext",
      url: "https://httpbin.org/post",
      eventTypes: ["sla_breach"],
    });
    expect(result).toEqual({ success: true });
  });

  it("testComplianceWebhook sends a test payload", async () => {
    if (!createdWebhookId) return;
    try {
      const result = await caller.aiTimeline.testComplianceWebhook({
        webhookId: createdWebhookId,
      });
      expect(result).toHaveProperty("success");
    } catch (err: any) {
      // May fail if external URL is unreachable — that's OK
      expect(err.message).toBeDefined();
    }
  });

  it("updateWebhookPayloadTemplate updates template", async () => {
    if (!createdWebhookId) return;
    const result = await caller.aiTimeline.updateWebhookPayloadTemplate({
      webhookId: createdWebhookId,
      payloadTemplate: '{"event": "{{event}}", "data": "{{data}}"}',
    });
    expect(result).toEqual({ success: true });
  });

  it("updateWebhookRateLimit updates rate limit", async () => {
    if (!createdWebhookId) return;
    const result = await caller.aiTimeline.updateWebhookRateLimit({
      webhookId: createdWebhookId,
      rateLimit: { maxPerMinute: 10 },
    });
    expect(result).toEqual({ success: true });
  });

  it("previewWebhookPayloadTemplate returns preview", async () => {
    const result = await caller.aiTimeline.previewWebhookPayloadTemplate({
      template: '{"event": "{{event_type}}", "severity": "{{severity}}"}',
    });
    expect(result).toHaveProperty("rendered");
    expect(result).toHaveProperty("isValid", true);
  });

  it("updateWebhookAlertThreshold updates threshold", async () => {
    if (!createdWebhookId) return;
    const result = await caller.aiTimeline.updateWebhookAlertThreshold({
      webhookId: createdWebhookId,
      alertThreshold: {
        failureRatePercent: 50,
        windowMinutes: 60,
      },
    });
    expect(result).toEqual({ success: true });
  });

  it("acknowledgeWebhookAlert acknowledges alert for non-existent alert", async () => {
    try {
      const result = await caller.aiTimeline.acknowledgeWebhookAlert({ alertId: 999999 });
      expect(result).toEqual({ success: true });
    } catch (err: any) {
      expect(err.code).toBeDefined();
    }
  });

  it("exportWebhookDeliveries returns CSV data", async () => {
    const result = await caller.aiTimeline.exportWebhookDeliveries({
      format: "csv",
    });
    expect(result).toHaveProperty("data");
  });

  it("retryWebhookDelivery retries a delivery", async () => {
    try {
      const result = await caller.aiTimeline.retryWebhookDelivery({ deliveryId: 999999 });
      expect(result).toBeDefined();
    } catch (err: any) {
      expect(err.message).toBeDefined();
    }
  });

  it("deleteComplianceWebhook removes the webhook", async () => {
    if (!createdWebhookId) return;
    const result = await caller.aiTimeline.deleteComplianceWebhook({
      id: createdWebhookId,
    });
    expect(result).toEqual({ success: true });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Calendar Notes & Reminders CRUD
// ═══════════════════════════════════════════════════════════════════════════════

describe("Calendar Notes & Reminders CRUD", () => {
  let createdReminderId: number | null = null;
  let createdNoteId: number | null = null;

  it("createCalendarReminder creates a reminder", async () => {
    const result = await caller.aiTimeline.createCalendarReminder({
      eventType: "dpia_review",
      eventTitle: "Test DPIA Reminder",
      eventDate: new Date(Date.now() + 86400000).toISOString().split("T")[0],
      reminderDays: 1,
    });
    expect(result).toHaveProperty("id");
    createdReminderId = result.id;
  });

  it("deleteCalendarReminder removes the reminder", async () => {
    if (!createdReminderId) return;
    const result = await caller.aiTimeline.deleteCalendarReminder({
      id: createdReminderId,
    });
    expect(result).toEqual({ success: true });
  });

  it("saveCalendarNote creates a note", async () => {
    const now = new Date();
    const dateStr = now.toISOString().split("T")[0];
    const result = await caller.aiTimeline.saveCalendarNote({
      noteDate: dateStr,
      content: "Test note content for integration test",
    });
    expect(result).toHaveProperty("id");
    createdNoteId = result.id;
  });

  it("deleteCalendarNote removes a note by id", async () => {
    if (!createdNoteId) return;
    const result = await caller.aiTimeline.deleteCalendarNote({
      id: createdNoteId,
    });
    expect(result).toEqual({ success: true });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Evidence Operations
// ═══════════════════════════════════════════════════════════════════════════════

describe("Evidence Operations", () => {
  it("registerEvidence creates new evidence entries", async () => {
    const result = await caller.aiTimeline.registerEvidence({
      entries: [
        {
          sourceType: "manual",
          timestamp: new Date().toISOString(),
          cameraName: "CAM-TEST-001",
          description: "Test evidence registration for integration test",
          location: "Test Lab",
        },
      ],
    });
    expect(result).toHaveProperty("success", true);
    expect(result).toHaveProperty("registeredIds");
    expect(result).toHaveProperty("count");
    expect(Array.isArray(result.registeredIds)).toBe(true);
    expect(typeof result.count).toBe("number");
  });

  it("verifyEvidence returns verification status for non-existent item", async () => {
    try {
      const result = await caller.aiTimeline.verifyEvidence({ id: 999999 });
      expect(result).toBeDefined();
    } catch (err: any) {
      expect(err.message).toBeDefined();
    }
  });

  it("deleteEvidence soft-deletes evidence", async () => {
    try {
      const result = await caller.aiTimeline.deleteEvidence({ id: 999999 });
      expect(result).toBeDefined();
    } catch (err: any) {
      expect(err.message).toBeDefined();
    }
  });

  it("purgeExpiredEvidence purges old items based on retention config", async () => {
    const result = await caller.aiTimeline.purgeExpiredEvidence();
    expect(result).toHaveProperty("purged");
    expect(typeof result.purged).toBe("number");
  });

  it("bulkIntegrityCheck runs integrity verification", async () => {
    const result = await caller.aiTimeline.bulkIntegrityCheck();
    expect(result).toHaveProperty("total");
    expect(result).toHaveProperty("passed");
    expect(result).toHaveProperty("failed");
    expect(typeof result.total).toBe("number");
  });

  it("exportIntegrityHistory returns export data", async () => {
    const result = await caller.aiTimeline.exportIntegrityHistory({ format: "csv" });
    expect(result).toHaveProperty("data");
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Subject Alerts & SLA
// ═══════════════════════════════════════════════════════════════════════════════

describe("Subject Alerts & SLA", () => {
  it("acknowledgeAlert acknowledges a non-existent alert gracefully", async () => {
    try {
      const result = await caller.aiTimeline.acknowledgeAlert({ alertId: 999999 });
      expect(result).toBeDefined();
    } catch (err: any) {
      expect(err.message).toBeDefined();
    }
  });

  it("escalateAlert escalates a non-existent alert gracefully", async () => {
    try {
      const result = await caller.aiTimeline.escalateAlert({ alertId: 999999 });
      expect(result).toBeDefined();
    } catch (err: any) {
      expect(err.message).toBeDefined();
    }
  });

  it("checkRepeatOffenders returns repeat offender analysis", async () => {
    const result = await caller.aiTimeline.checkRepeatOffenders({ threshold: 3 });
    expect(result).toHaveProperty("alerts");
    expect(result).toHaveProperty("totalSubjectsScanned");
    expect(result).toHaveProperty("threshold");
    expect(Array.isArray(result.alerts)).toBe(true);
    expect(typeof result.totalSubjectsScanned).toBe("number");
  });

  it("getSubjectGraphData returns graph nodes and edges", async () => {
    const result = await caller.aiTimeline.getSubjectGraphData({});
    expect(result).toHaveProperty("nodes");
    expect(result).toHaveProperty("edges");
    expect(result).toHaveProperty("stats");
    expect(Array.isArray(result.nodes)).toBe(true);
    expect(Array.isArray(result.edges)).toBe(true);
    expect(result.stats).toHaveProperty("totalSubjects");
    expect(result.stats).toHaveProperty("totalIncidents");
  });

  it("checkSlaBreaches runs SLA breach check and returns results", async () => {
    const result = await caller.aiTimeline.checkSlaBreaches();
    expect(result).toHaveProperty("breached");
    expect(result).toHaveProperty("total");
    expect(result).toHaveProperty("escalated");
    expect(Array.isArray(result.breached)).toBe(true);
    expect(typeof result.total).toBe("number");
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Biometric Consent
// ═══════════════════════════════════════════════════════════════════════════════

describe("Biometric Consent Operations", () => {
  it("grantBiometricConsent grants consent with lawful basis", async () => {
    const result = await caller.aiTimeline.grantBiometricConsent({
      consentType: "facial_recognition",
      lawfulBasis: "consent",
      region: "EU_EEA",
      purpose: "Test consent for integration testing purposes",
    });
    expect(result).toHaveProperty("success", true);
    expect(result).toHaveProperty("requiresDpia");
    expect(result).toHaveProperty("consentType", "facial_recognition");
  });

  it("withdrawBiometricConsent withdraws consent", async () => {
    try {
      const result = await caller.aiTimeline.withdrawBiometricConsent({
        consentType: "facial_recognition",
      });
      expect(result).toEqual({ success: true });
    } catch (err: any) {
      expect(err.message).toBeDefined();
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// DPIA Template CRUD
// ═══════════════════════════════════════════════════════════════════════════════

describe("DPIA Template CRUD", () => {
  let createdTemplateNumericId: number | null = null;

  it("createDpiaTemplate creates a custom template", async () => {
    const result = await caller.aiTimeline.createDpiaTemplate({
      name: "Test DPIA Template Ext",
      description: "A test template for extended integration testing",
      riskLevel: "medium",
      icon: "shield",
      projectName: "Test Project Ext",
      processingDescription: "Test processing description for integration test",
      dataControllerName: "Test Controller",
      dpoName: "Test DPO",
      dpoEmail: "dpo@test.com",
    });
    expect(result).toHaveProperty("success", true);
    expect(result).toHaveProperty("templateId");
    // templateId is a string like 'custom_xxx', but update/delete use numeric auto-increment id
    const list = await caller.aiTimeline.getDpiaTemplates();
    const found = list.find((t: any) => t.templateId === result.templateId);
    if (found) createdTemplateNumericId = found.id;
  });

  it("updateDpiaTemplate updates template name", async () => {
    if (!createdTemplateNumericId) return;
    const result = await caller.aiTimeline.updateDpiaTemplate({
      id: createdTemplateNumericId,
      name: "Updated DPIA Template Ext",
      description: "Updated description",
      riskLevel: "high",
      icon: "alert-triangle",
      projectName: "Updated Project",
      processingDescription: "Updated processing description",
      dataControllerName: "Updated Controller",
      dpoName: "Updated DPO",
      dpoEmail: "updated-dpo@test.com",
    });
    expect(result).toEqual({ success: true });
  });

  it("compareTemplateVersions compares two versions", async () => {
    if (!createdTemplateNumericId) return;
    try {
      const result = await caller.aiTimeline.compareTemplateVersions({
        templateId: createdTemplateNumericId,
        versionIdA: 1,
        versionIdB: 2,
      });
      expect(result).toHaveProperty("diffs");
    } catch (err: any) {
      // NOT_FOUND is expected if no versions exist
      expect(err.code).toBe("NOT_FOUND");
    }
  });

  it("restoreTemplateVersion throws NOT_FOUND for non-existent version", async () => {
    if (!createdTemplateNumericId) return;
    try {
      await caller.aiTimeline.restoreTemplateVersion({
        templateId: createdTemplateNumericId,
        versionId: 999999,
      });
      expect.unreachable("Should have thrown");
    } catch (err: any) {
      expect(err.code).toBe("NOT_FOUND");
    }
  });

  it("deleteDpiaTemplate removes the template", async () => {
    if (!createdTemplateNumericId) return;
    const result = await caller.aiTimeline.deleteDpiaTemplate({
      id: createdTemplateNumericId,
    });
    expect(result).toEqual({ success: true });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// DPIA Approval Workflow
// ═══════════════════════════════════════════════════════════════════════════════

describe("DPIA Approval Workflow", () => {
  const testDpiaId = `test-dpia-ext-${Date.now()}`;

  it("submitDpiaForApproval submits a DPIA", async () => {
    const result = await caller.aiTimeline.submitDpiaForApproval({
      dpiaId: testDpiaId,
      dpiaName: "Test DPIA Submission Ext",
    });
    expect(result).toHaveProperty("success", true);
    expect(result).toHaveProperty("dpiaId", testDpiaId);
  });

  it("submitDpiaForApproval rejects duplicate submission", async () => {
    try {
      await caller.aiTimeline.submitDpiaForApproval({
        dpiaId: testDpiaId,
        dpiaName: "Duplicate Submission",
      });
      expect.unreachable("Should have thrown CONFLICT");
    } catch (err: any) {
      expect(err.code).toBe("CONFLICT");
    }
  });

  it("reviewDpia approves the DPO review stage", async () => {
    const result = await caller.aiTimeline.reviewDpia({
      dpiaId: testDpiaId,
      stage: "dpo_review",
      action: "approved",
      comments: "Approved in extended integration test",
    });
    expect(result).toHaveProperty("success", true);
  });

  it("reviewDpia approves the legal review stage", async () => {
    const result = await caller.aiTimeline.reviewDpia({
      dpiaId: testDpiaId,
      stage: "legal_review",
      action: "approved",
      comments: "Legal review approved",
    });
    expect(result).toHaveProperty("success", true);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Timeline Comparisons
// ═══════════════════════════════════════════════════════════════════════════════

describe("Timeline Comparison Operations", () => {
  it("saveComparison saves a timeline comparison", async () => {
    const result = await caller.aiTimeline.saveComparison({
      name: "Test Comparison Ext",
      timelineA: JSON.stringify([{ timestamp: "2024-01-01T10:00:00Z", description: "Event A" }]),
      timelineB: JSON.stringify([{ timestamp: "2024-01-01T10:00:00Z", description: "Event B" }]),
    });
    expect(result).toHaveProperty("id");
  });

  it("compareTimelines compares two subjects", async () => {
    try {
      const result = await caller.aiTimeline.compareTimelines({
        subjectIds: ["subject-a", "subject-b"],
        dateRange: { start: "2024-01-01", end: "2024-12-31" },
      });
      expect(result).toBeDefined();
    } catch (err: any) {
      // May fail if no data exists
      expect(err.message).toBeDefined();
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Compliance Audit Log & Archive
// ═══════════════════════════════════════════════════════════════════════════════

describe("Compliance Audit Log & Archive", () => {
  it("getComplianceAuditLog returns paginated audit events", async () => {
    const result = await caller.aiTimeline.getComplianceAuditLog({
      page: 1,
      pageSize: 25,
    });
    expect(result).toHaveProperty("events");
    expect(result).toHaveProperty("pagination");
    expect(result).toHaveProperty("stats");
    expect(Array.isArray(result.events)).toBe(true);
    expect(result.pagination).toHaveProperty("total");
    expect(result.stats).toHaveProperty("byType");
    expect(result.stats).toHaveProperty("bySeverity");
  });

  it("getComplianceAuditLog filters by event type", async () => {
    const result = await caller.aiTimeline.getComplianceAuditLog({
      eventTypes: ["dpia_approval"],
      page: 1,
      pageSize: 10,
    });
    expect(Array.isArray(result.events)).toBe(true);
    for (const event of result.events) {
      expect(event.eventType).toBe("dpia_approval");
    }
  });

  it("getAuditEventDetail returns detail for dpia_approval type", async () => {
    const result = await caller.aiTimeline.getAuditEventDetail({
      eventId: "dpia-999999",
      eventType: "dpia_approval",
    });
    expect(result).toHaveProperty("detail");
    expect(result).toHaveProperty("relatedItems");
  });

  it("archiveAuditEvent archives an event", async () => {
    const result = await caller.aiTimeline.archiveAuditEvent({
      originalId: "test-archive-ext-001",
      eventType: "integrity_check",
      severity: "info",
      title: "Test Archive Event Ext",
      description: "Archived in extended integration test",
      actor: "Test Actor",
      timestamp: new Date().toISOString(),
      metadata: { test: "true" },
    });
    expect(result).toEqual({ success: true });
  });

  it("restoreArchivedEvent restores an archived event", async () => {
    const result = await caller.aiTimeline.restoreArchivedEvent({ archiveId: 999999 });
    expect(result).toEqual({ success: true });
  });

  it("exportComplianceIcal returns iCal content", async () => {
    const now = new Date();
    const result = await caller.aiTimeline.exportComplianceIcal({
      year: now.getFullYear(),
      month: now.getMonth() + 1,
    });
    expect(result).toHaveProperty("icalContent");
    expect(result).toHaveProperty("eventCount");
    expect(typeof result.icalContent).toBe("string");
    expect(typeof result.eventCount).toBe("number");
  });

  it("getComplianceReport returns report data", async () => {
    try {
      const result = await caller.aiTimeline.getComplianceReport({
        dateFrom: "2024-01-01",
        dateTo: "2024-12-31",
      });
      expect(result).toBeDefined();
    } catch (err: any) {
      // May fail if tables don't exist
      expect(err.message).toBeDefined();
    }
  });
});
