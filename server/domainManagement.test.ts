import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock rawDb before importing the router
vi.mock("./rawDb", () => ({
  rawQuery: vi.fn(),
  rawExecute: vi.fn(),
}));

import { rawQuery, rawExecute } from "./rawDb";
const mockRawQuery = rawQuery as ReturnType<typeof vi.fn>;
const mockRawExecute = rawExecute as ReturnType<typeof vi.fn>;

import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function makeCaller(user?: Partial<NonNullable<TrpcContext["user"]>>) {
  const defaultUser = {
    id: 1,
    openId: "test-user",
    name: "Test Admin",
    email: "admin@example.com",
    loginMethod: "manus" as const,
    role: "admin" as const,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    ...user,
  };
  return appRouter.createCaller({
    user: defaultUser as TrpcContext["user"],
    setCookie: vi.fn(),
    getCookie: vi.fn(),
    res: {} as any,
  });
}

describe("domainManagement router", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("list", () => {
    it("returns all domains for admin", async () => {
      const mockDomains = [
        { id: 1, domain: "portal.example.com", status: "active", dnsRecords: JSON.stringify({ a: [] }) },
        { id: 2, domain: "app.test.com", status: "pending_verification", dnsRecords: null },
      ];
      mockRawQuery.mockResolvedValueOnce(mockDomains);

      const caller = makeCaller();
      const result = await caller.domainManagement.list();

      expect(result).toHaveLength(2);
      expect(result[0].domain).toBe("portal.example.com");
      expect(result[0].dnsRecords).toEqual({ a: [] }); // parsed from JSON
      expect(result[1].dnsRecords).toBeNull();
    });

    it("rejects non-admin users", async () => {
      const caller = makeCaller({ role: "user" });
      await expect(caller.domainManagement.list()).rejects.toThrow("You do not have required permission");
    });
  });

  describe("addDomain", () => {
    it("creates a new domain with verification token", async () => {
      mockRawQuery.mockResolvedValueOnce([]); // no duplicates
      mockRawExecute.mockResolvedValueOnce({ insertId: 42 });

      const caller = makeCaller();
      const result = await caller.domainManagement.addDomain({ domain: "portal.mycompany.com" });

      expect(result.id).toBe(42);
      expect(result.domain).toBe("portal.mycompany.com");
      expect(result.verificationToken).toMatch(/^manus-verify-/);
      expect(result.instructions).toBeDefined();
      expect(result.instructions.recordType).toBe("TXT");
    });

    it("rejects duplicate domains", async () => {
      mockRawQuery.mockResolvedValueOnce([{ id: 1 }]); // duplicate found

      const caller = makeCaller();
      await expect(
        caller.domainManagement.addDomain({ domain: "existing.com" })
      ).rejects.toThrow("Domain already registered");
    });

    it("rejects non-admin users", async () => {
      const caller = makeCaller({ role: "user" });
      await expect(
        caller.domainManagement.addDomain({ domain: "test.com" })
      ).rejects.toThrow("You do not have required permission");
    });
  });

  describe("verifyDomain", () => {
    it("verifies a pending domain", async () => {
      mockRawQuery.mockResolvedValueOnce([
        { id: 1, domain: "test.com", status: "pending_verification", verificationToken: "tok" },
      ]);
      mockRawExecute.mockResolvedValueOnce({}); // update status

      const caller = makeCaller();
      const result = await caller.domainManagement.verifyDomain({ id: 1 });

      expect(result.verified).toBe(true);
      expect(result.dnsRecords).toBeDefined();
      expect(result.dnsRecords.a).toBeDefined();
    });

    it("returns already verified for active domains", async () => {
      mockRawQuery.mockResolvedValueOnce([
        { id: 1, domain: "test.com", status: "active" },
      ]);

      const caller = makeCaller();
      const result = await caller.domainManagement.verifyDomain({ id: 1 });

      expect(result.verified).toBe(true);
      expect(result.message).toContain("already verified");
    });

    it("throws for non-existent domain", async () => {
      mockRawQuery.mockResolvedValueOnce([]);

      const caller = makeCaller();
      await expect(
        caller.domainManagement.verifyDomain({ id: 999 })
      ).rejects.toThrow("Domain not found");
    });
  });

  describe("removeDomain", () => {
    it("removes a domain and clears tenant customDomain", async () => {
      mockRawQuery.mockResolvedValueOnce([
        { id: 1, domain: "test.com", tenantId: 5 },
      ]);
      mockRawExecute.mockResolvedValue({}); // clear tenant + delete

      const caller = makeCaller();
      const result = await caller.domainManagement.removeDomain({ id: 1 });

      expect(result.success).toBe(true);
      // Should have called rawExecute twice: clear tenant + delete domain
      expect(mockRawExecute).toHaveBeenCalledTimes(2);
    });

    it("removes a domain without tenant", async () => {
      mockRawQuery.mockResolvedValueOnce([
        { id: 1, domain: "test.com", tenantId: null },
      ]);
      mockRawExecute.mockResolvedValueOnce({});

      const caller = makeCaller();
      const result = await caller.domainManagement.removeDomain({ id: 1 });

      expect(result.success).toBe(true);
      // Only delete, no tenant update
      expect(mockRawExecute).toHaveBeenCalledTimes(1);
    });
  });

  describe("getSetupGuide", () => {
    it("returns setup steps and FAQs", async () => {
      const caller = makeCaller();
      const result = await caller.domainManagement.getSetupGuide();

      expect(result.steps).toHaveLength(5);
      expect(result.steps[0].title).toBe("Add Your Domain");
      expect(result.faqs).toBeDefined();
      expect(result.faqs.length).toBeGreaterThan(0);
    });
  });

  describe("refreshDns", () => {
    it("refreshes DNS records for a domain", async () => {
      mockRawQuery.mockResolvedValueOnce([
        { id: 1, domain: "test.com" },
      ]);
      mockRawExecute.mockResolvedValueOnce({});

      const caller = makeCaller();
      const result = await caller.domainManagement.refreshDns({ id: 1 });

      expect(result.dnsRecords).toBeDefined();
      expect(result.dnsRecords.a).toBeDefined();
      expect(result.dnsRecords.cname).toBeDefined();
      expect(result.checkedAt).toBeGreaterThan(0);
    });
  });
});
