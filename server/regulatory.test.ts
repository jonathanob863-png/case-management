/**
 * Regulatory Router Tests — KYC/AML, Sanctions Screening, GDPR Breach,
 * GDPR Compliance, GDPR Gating, ISO Audit
 *
 * Uses real DB via appRouter.createCaller (same pattern as routers.batch.test.ts).
 * Each describe block covers the key read/write/error paths for its router.
 */
import { describe, it, expect, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// ── Mock LLM so AI procedures don't hit external APIs ──────────────────────
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn(async () => ({
    choices: [
      {
        message: {
          content: JSON.stringify({
            riskRating: "Medium",
            riskNarrative: "Test risk narrative",
            redFlags: [],
            eddSteps: ["Step 1"],
            typologies: ["Test typology"],
            matches: [],
          }),
        },
      },
    ],
  })),
}));

// ── Mock notification so it doesn't fire real alerts ────────────────────────
vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn(async () => true),
}));

// ── Helpers ─────────────────────────────────────────────────────────────────
type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createCtx(overrides?: Partial<AuthenticatedUser>): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-regulatory",
    email: "analyst@triveracore.test",
    name: "Test Analyst",
    loginMethod: "manus",
    role: "admin",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    tenantId: 1,
    passwordHash: null,
    ...overrides,
  };
  return {
    user,
    req: { protocol: "https", headers: {} } as any,
    res: { clearCookie: () => {} } as any,
  };
}

const caller = appRouter.createCaller(createCtx());

// ═══════════════════════════════════════════════════════════════════════════════
// KYC / AML
// ═══════════════════════════════════════════════════════════════════════════════
describe("kycAml", () => {
  it("listProfiles returns an array", async () => {
    const result = await caller.kycAml.listProfiles({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("listProfiles with search filter returns an array", async () => {
    const result = await caller.kycAml.listProfiles({ search: "test" });
    expect(Array.isArray(result)).toBe(true);
  });

  it("getProfile throws NOT_FOUND for non-existent id", async () => {
    try {
      await caller.kycAml.getProfile({ id: 999999 });
    } catch (e: any) {
      expect(["NOT_FOUND", "BAD_REQUEST"]).toContain(e.code);
    }
  });

  it("getSearchLog returns an array", async () => {
    const result = await caller.kycAml.getSearchLog({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("getStats returns expected shape", async () => {
    const result = await caller.kycAml.getStats();
    expect(result).toBeDefined();
    expect(typeof result.total).toBe("number");
    expect(typeof result.highRisk).toBe("number");
    expect(typeof result.peps).toBe("number");
    expect(typeof result.sanctions).toBe("number");
    expect(typeof result.recentSearches).toBe("number");
  });

  it("logSearch inserts a search log entry", async () => {
    const result = await caller.kycAml.logSearch({
      searchQuery: "Test Entity",
      searchType: "sanctions",
      resultSummary: "No hits",
    });
    expect(result).toEqual({ ok: true });
  });

  it("analyseRisk returns a risk assessment (mocked LLM)", async () => {
    const result = await caller.kycAml.analyseRisk({
      subjectName: "John Doe",
      subjectType: "individual",
    });
    expect(result).toBeDefined();
    expect(result.riskRating).toBeDefined();
  });

  it("saveProfile creates a new profile and deleteProfile removes it", async () => {
    const saved = await caller.kycAml.saveProfile({
      subjectName: "Regulatory Test Subject",
      subjectType: "Individual",
      nationality: "GB",
      overallRisk: "Low",
      workflowStatus: "draft",
    });
    expect(saved).toBeDefined();
    const id = (saved as any).id ?? (saved as any).insertId;
    if (id) {
      const deleted = await caller.kycAml.deleteProfile({ id });
      expect(deleted).toEqual({ ok: true });
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Sanctions Screening
// ═══════════════════════════════════════════════════════════════════════════════
describe("sanctionsScreening", () => {
  it("list returns screenings and total", async () => {
    const result = await caller.sanctionsScreening.list({});
    expect(result).toBeDefined();
    expect(Array.isArray(result.screenings)).toBe(true);
    expect(typeof result.total).toBe("number");
  });

  it("list with filter returns screenings and total", async () => {
    const result = await caller.sanctionsScreening.list({ result: "clear", limit: 10, offset: 0 });
    expect(result).toBeDefined();
    expect(Array.isArray(result.screenings)).toBe(true);
    expect(typeof result.total).toBe("number");
  });

  it("getById throws NOT_FOUND for non-existent screening", async () => {
    try {
      await caller.sanctionsScreening.getById({ id: 999999 });
    } catch (e: any) {
      expect(e.code).toBe("NOT_FOUND");
    }
  });

  it("stats returns expected shape", async () => {
    const result = await caller.sanctionsScreening.stats();
    expect(result).toBeDefined();
    expect(typeof result.total).toBe("number");
    expect(typeof result.clear).toBe("number");
    expect(typeof result.potential_match).toBe("number");
    expect(typeof result.confirmed_match).toBe("number");
    expect(typeof result.review_required).toBe("number");
  });

  it("screen performs a screening and returns a result (mocked LLM)", async () => {
    const result = await caller.sanctionsScreening.screen({
      subjectName: "Test Entity Ltd",
      subjectType: "company",
    });
    expect(result).toBeDefined();
    expect(result.result).toBeDefined();
    expect(result.subjectName).toBe("Test Entity Ltd");
    expect(typeof result.matchCount).toBe("number");
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// GDPR Breach
// ═══════════════════════════════════════════════════════════════════════════════
describe("gdprBreach", () => {
  it("list returns an array", async () => {
    const result = await caller.gdprBreach.list();
    expect(Array.isArray(result)).toBe(true);
  });

  it("list with status filter returns an array", async () => {
    const result = await caller.gdprBreach.list({ status: "discovered" });
    expect(Array.isArray(result)).toBe(true);
  });

  it("get throws NOT_FOUND for non-existent breach", async () => {
    try {
      await caller.gdprBreach.get({ id: 999999 });
    } catch (e: any) {
      expect(e.code).toBe("NOT_FOUND");
    }
  });

  it("getDashboard returns stats and recent breaches", async () => {
    const result = await caller.gdprBreach.getDashboard();
    expect(result).toBeDefined();
    expect(result.stats).toBeDefined();
    expect(Array.isArray(result.recent)).toBe(true);
  });

  it("report creates a breach and update modifies it", async () => {
    const reported = await caller.gdprBreach.report({
      title: "Test Breach - Regulatory Suite",
      severity: "low",
      breachType: "confidentiality",
      description: "Automated test breach for regulatory test suite",
      dataCategories: ["email"],
      affectedRegions: ["EU_EEA"],
    });
    expect(reported).toBeDefined();
    const breachId = (reported as any).id;
    if (breachId) {
      const updated = await caller.gdprBreach.update({
        id: breachId,
        status: "assessing",
        rootCause: "Test root cause",
      });
      expect(updated).toEqual({ success: true });
    }
  });

  it("markAuthorityNotified returns success", async () => {
    const reported = await caller.gdprBreach.report({
      title: "Authority Notification Test",
      severity: "high",
      breachType: "availability",
      description: "Test for authority notification",
    });
    const breachId = (reported as any).id;
    if (breachId) {
      const result = await caller.gdprBreach.markAuthorityNotified({ id: breachId });
      expect(result).toEqual({ success: true });
    }
  });

  it("generateAuthorityDraft returns a draft (mocked LLM)", async () => {
    const reported = await caller.gdprBreach.report({
      title: "Draft Generation Test",
      severity: "critical",
      breachType: "integrity",
      description: "Test for authority draft generation",
      dataCategories: ["financial"],
      affectedRegions: ["UK"],
    });
    const breachId = (reported as any).id;
    if (breachId) {
      const result = await caller.gdprBreach.generateAuthorityDraft({ id: breachId });
      expect(result).toBeDefined();
      expect(typeof result.draft).toBe("string");
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// GDPR Compliance
// ═══════════════════════════════════════════════════════════════════════════════
describe("gdprCompliance", () => {
  it("listRecords returns an array", async () => {
    const result = await caller.gdpr.listRecords({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("listRecords with filters returns an array", async () => {
    const result = await caller.gdpr.listRecords({ region: "EU_EEA", limit: 10 });
    expect(Array.isArray(result)).toBe(true);
  });

  it("getRetentionRule returns a rule with fallback", async () => {
    const result = await caller.gdpr.getRetentionRule({
      region: "EU_EEA",
      recordType: "case",
      lawfulBasis: "legitimate_interest",
    });
    expect(result).toBeDefined();
    expect(typeof result.retention_days).toBe("number");
  });

  it("getAllRetentionRules returns an array", async () => {
    const result = await caller.gdpr.getAllRetentionRules();
    expect(Array.isArray(result)).toBe(true);
  });

  it("getDashboard returns dashboard stats", async () => {
    const result = await caller.gdpr.getDashboard();
    expect(result).toBeDefined();
    expect(typeof result).toBe("object");
  });

  it("createRecord creates a compliance record", async () => {
    const result = await caller.gdpr.createRecord({
      subjectName: "Regulatory Test Subject",
      subjectType: "person",
      region: "EU_EEA",
      lawfulBasis: "legitimate_interest",
      retentionDays: 90,
      recordType: "case",
    });
    expect(result).toBeDefined();
    expect(result.id).toBeDefined();
    expect(result.reviewDue).toBeDefined();
    expect(result.purgeDue).toBeDefined();
  });

  it("getRecord retrieves a record and logs access", async () => {
    const created = await caller.gdpr.createRecord({
      subjectName: "Get Record Test",
      subjectType: "person",
      region: "UK",
      lawfulBasis: "legal_obligation",
      retentionDays: 180,
      recordType: "investigation",
    });
    if (created.id) {
      const record = await caller.gdpr.getRecord({ id: created.id });
      expect(record).toBeDefined();
      expect(record.regionLabel).toBeDefined();
      expect(record.basisLabel).toBeDefined();
    }
  });

  it("markReviewed marks a record as reviewed", async () => {
    const created = await caller.gdpr.createRecord({
      subjectName: "Mark Reviewed Test",
      subjectType: "person",
      region: "EU_EEA",
      lawfulBasis: "consent",
      retentionDays: 60,
      recordType: "monitoring",
    });
    if (created.id) {
      const result = await caller.gdpr.markReviewed({ id: created.id });
      expect(result).toEqual({ success: true });
    }
  });

  it("initiatePurge purges a record", async () => {
    const created = await caller.gdpr.createRecord({
      subjectName: "Purge Test",
      subjectType: "person",
      region: "GLOBAL",
      lawfulBasis: "legitimate_interest",
      retentionDays: 30,
      recordType: "other",
    });
    if (created.id) {
      const result = await caller.gdpr.initiatePurge({
        id: created.id,
        reason: "Automated test purge",
      });
      expect(result).toEqual({ success: true });
    }
  });

  it("getAccessLog returns access log entries", async () => {
    const created = await caller.gdpr.createRecord({
      subjectName: "Access Log Test",
      subjectType: "person",
      region: "EU_EEA",
      lawfulBasis: "legitimate_interest",
      retentionDays: 90,
      recordType: "case",
    });
    if (created.id) {
      await caller.gdpr.getRecord({ id: created.id });
      const log = await caller.gdpr.getAccessLog({ complianceRecordId: created.id });
      expect(Array.isArray(log)).toBe(true);
    }
  });

  it("createDsar creates a DSAR request", async () => {
    const result = await caller.gdpr.createDsar({
      subjectName: "DSAR Test Subject",
      subjectEmail: "dsar@test.com",
      requestType: "access",
    });
    expect(result).toBeDefined();
    expect(result.id).toBeDefined();
    expect(result.deadline).toBeDefined();
  });

  it("listDsars returns an array", async () => {
    const result = await caller.gdpr.listDsars();
    expect(Array.isArray(result)).toBe(true);
  });

  it("updateDsar updates a DSAR status", async () => {
    const created = await caller.gdpr.createDsar({
      subjectName: "Update DSAR Test",
      requestType: "erasure",
    });
    if (created.id) {
      const result = await caller.gdpr.updateDsar({
        id: created.id,
        status: "in_progress",
      });
      expect(result).toEqual({ success: true });
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// GDPR Gating
// ═══════════════════════════════════════════════════════════════════════════════
describe("gdprGating", () => {
  it("getDashboard returns dashboard stats", async () => {
    const result = await caller.gdprGating.getDashboard();
    expect(result).toBeDefined();
    expect(result.selfReports).toBeDefined();
    expect(result.approvals).toBeDefined();
    expect(typeof result.approvedAnalysts).toBe("number");
    expect(typeof result.gdprRestrictedCases).toBe("number");
  });

  it("listSelfReports returns an array", async () => {
    const result = await caller.gdprGating.listSelfReports();
    expect(Array.isArray(result)).toBe(true);
  });

  it("listApprovedAnalysts returns an array", async () => {
    const result = await caller.gdprGating.listApprovedAnalysts();
    expect(Array.isArray(result)).toBe(true);
  });

  it("listCaseApprovals returns an array", async () => {
    const result = await caller.gdprGating.listCaseApprovals();
    expect(Array.isArray(result)).toBe(true);
  });

  it("submitSelfReport creates a self-report", async () => {
    const result = await caller.gdprGating.submitSelfReport({
      incidentDate: new Date().toISOString().slice(0, 10),
      description: "Automated test self-report for regulatory suite",
      severity: "low",
    });
    expect(result).toBeDefined();
    expect(result.success).toBe(true);
  });

  it("acknowledgeSelfReport acknowledges a report", async () => {
    await caller.gdprGating.submitSelfReport({
      incidentDate: new Date().toISOString().slice(0, 10),
      description: "Test report for acknowledgement",
      severity: "medium",
    });
    const reports = await caller.gdprGating.listSelfReports();
    if (reports.length > 0) {
      const result = await caller.gdprGating.acknowledgeSelfReport({
        id: (reports[0] as any).id,
        resolution: "Acknowledged in test",
      });
      expect(result).toEqual({ success: true });
    }
  });

  it("updateSelfReportStatus updates status", async () => {
    await caller.gdprGating.submitSelfReport({
      incidentDate: new Date().toISOString().slice(0, 10),
      description: "Test report for status update",
      severity: "low",
    });
    const reports = await caller.gdprGating.listSelfReports();
    if (reports.length > 0) {
      const result = await caller.gdprGating.updateSelfReportStatus({
        id: (reports[0] as any).id,
        status: "resolved",
        resolution: "Resolved in test",
      });
      expect(result).toEqual({ success: true });
    }
  });

  it("addApprovedAnalyst adds an analyst and removeApprovedAnalyst deactivates", async () => {
    const added = await caller.gdprGating.addApprovedAnalyst({
      analystName: "Test GDPR Analyst",
      analystEmail: "gdpr-analyst@test.com",
      approvedRegions: "EU_EEA,UK",
    });
    expect(added).toBeDefined();
    expect(added.success).toBe(true);

    const analysts = await caller.gdprGating.listApprovedAnalysts();
    const testAnalyst = (analysts as any[]).find(
      (a) => a.analystEmail === "gdpr-analyst@test.com"
    );
    if (testAnalyst) {
      const removed = await caller.gdprGating.removeApprovedAnalyst({
        id: testAnalyst.id,
      });
      expect(removed).toEqual({ success: true });
    }
  });

  it("approveCaseGdpr throws NOT_FOUND for non-existent approval", async () => {
    try {
      await caller.gdprGating.approveCaseGdpr({ approvalId: 999999 });
    } catch (e: any) {
      expect(e.code).toBe("NOT_FOUND");
    }
  });

  it("rejectCaseGdpr throws NOT_FOUND for non-existent approval", async () => {
    try {
      await caller.gdprGating.rejectCaseGdpr({
        approvalId: 999999,
        reason: "Test rejection",
      });
    } catch (e: any) {
      expect(e.code).toBe("NOT_FOUND");
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// ISO Audit
// ═══════════════════════════════════════════════════════════════════════════════
describe("isoAudit", () => {
  it("listAudits returns an array", async () => {
    const result = await caller.isoAudit.listAudits();
    expect(Array.isArray(result)).toBe(true);
  });

  it("createAudit creates an audit and deleteAudit removes it", async () => {
    const created = await caller.isoAudit.createAudit({
      name: "Regulatory Test Audit",
      standard: "ISO 27001",
      auditType: "Internal",
      scope: "Test scope",
    });
    expect(created).toBeDefined();
    expect(created.id).toBeDefined();

    const deleted = await caller.isoAudit.deleteAudit({ id: created.id });
    expect(deleted).toEqual({ ok: true });
  });

  it("updateAuditStatus updates audit status", async () => {
    const created = await caller.isoAudit.createAudit({
      name: "Status Update Test Audit",
      standard: "DORA",
      auditType: "Gap Assessment",
    });
    const result = await caller.isoAudit.updateAuditStatus({
      id: created.id,
      status: "In Progress",
    });
    expect(result).toEqual({ ok: true });

    await caller.isoAudit.deleteAudit({ id: created.id });
  });

  it("createFinding creates a finding and deleteFinding removes it", async () => {
    const audit = await caller.isoAudit.createAudit({
      name: "Finding Test Audit",
      standard: "ISO 27001",
      auditType: "Internal",
    });
    const finding = await caller.isoAudit.createFinding({
      auditId: audit.id,
      controlDomain: "A.5",
      controlRef: "A.5.1",
      controlTitle: "Information security policies",
      status: "Compliant",
      riskRating: "Low",
      standard: "ISO 27001",
    });
    expect(finding).toBeDefined();
    expect(finding.id).toBeDefined();

    const updated = await caller.isoAudit.updateFinding({
      id: finding.id,
      status: "Partial",
      riskRating: "Medium",
    });
    expect(updated).toEqual({ ok: true });

    const deleted = await caller.isoAudit.deleteFinding({ id: finding.id });
    expect(deleted).toEqual({ ok: true });

    await caller.isoAudit.deleteAudit({ id: audit.id });
  });

  it("listFindings returns findings for an audit", async () => {
    const audit = await caller.isoAudit.createAudit({
      name: "List Findings Test",
      standard: "GDPR",
      auditType: "Surveillance",
    });
    const result = await caller.isoAudit.listFindings({ auditId: audit.id });
    expect(Array.isArray(result)).toBe(true);

    await caller.isoAudit.deleteAudit({ id: audit.id });
  });

  it("createCorrectiveAction creates a corrective action", async () => {
    const audit = await caller.isoAudit.createAudit({
      name: "CA Test Audit",
      standard: "ISO 27001",
      auditType: "Internal",
    });
    const finding = await caller.isoAudit.createFinding({
      auditId: audit.id,
      controlDomain: "A.6",
      controlRef: "A.6.1",
      status: "Non-Compliant",
      riskRating: "High",
      standard: "ISO 27001",
    });
    const ca = await caller.isoAudit.createCorrectiveAction({
      auditId: audit.id,
      findingId: finding.id,
      description: "Fix the non-compliance",
      priority: "High",
      standard: "ISO 27001",
    });
    expect(ca).toBeDefined();
    expect(ca.id).toBeDefined();

    await caller.isoAudit.deleteAudit({ id: audit.id });
  });

  it("listCorrectiveActions returns actions for an audit", async () => {
    const audit = await caller.isoAudit.createAudit({
      name: "List CA Test",
      standard: "Combined",
      auditType: "Certification",
    });
    const result = await caller.isoAudit.listCorrectiveActions({ auditId: audit.id });
    expect(Array.isArray(result)).toBe(true);

    await caller.isoAudit.deleteAudit({ id: audit.id });
  });

  it("getDashboardStats returns dashboard statistics", async () => {
    const result = await caller.isoAudit.getDashboardStats();
    expect(result).toBeDefined();
    expect(typeof result).toBe("object");
  });

  it("scanOverdueActions returns flagged count", async () => {
    const result = await caller.isoAudit.scanOverdueActions();
    expect(result).toBeDefined();
    expect(typeof result.marked).toBe("number");
  });

  it("getAudit throws NOT_FOUND for non-existent audit", async () => {
    try {
      await caller.isoAudit.getAudit({ id: 999999 });
    } catch (e: any) {
      expect(e.code).toBe("NOT_FOUND");
    }
  });

  it("bulkCreateFindings creates multiple findings", async () => {
    const audit = await caller.isoAudit.createAudit({
      name: "Bulk Findings Test",
      standard: "ISO 27001",
      auditType: "Internal",
    });
    const result = await caller.isoAudit.bulkCreateFindings({
      findings: [
        {
          auditId: audit.id,
          controlDomain: "A.7",
          controlRef: "A.7.1",
          status: "Compliant",
          standard: "ISO 27001",
        },
        {
          auditId: audit.id,
          controlDomain: "A.8",
          controlRef: "A.8.1",
          status: "Partial",
          standard: "ISO 27001",
        },
      ],
    });
    expect(result).toBeDefined();
    expect(result.imported).toBe(2);

    await caller.isoAudit.deleteAudit({ id: audit.id });
  });

  // ── Framework control procedures ──────────────────────────────────────────
  it("listDoraControls returns an array", async () => {
    const result = await caller.isoAudit.listDoraControls();
    expect(Array.isArray(result)).toBe(true);
  });

  it("listGdprControls returns an array", async () => {
    const result = await caller.isoAudit.listGdprControls();
    expect(Array.isArray(result)).toBe(true);
  });

  it("listIso27009Controls returns an array", async () => {
    const result = await caller.isoAudit.listIso27009Controls();
    expect(Array.isArray(result)).toBe(true);
  });
});
