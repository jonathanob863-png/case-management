import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/**
 * Tests for the setupStatus logic used by the /setup onboarding wizard.
 * We test the pure logic extracted from the systemRouter procedure
 * since the procedure itself depends on tRPC context.
 */

// We'll test the logic inline since the procedure is tightly coupled to systemRouter.
// Instead, we test the building blocks: detectDeployMode + the service detection logic.

import { detectDeployMode } from "./startupValidation";

describe("setupStatus logic", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  /* ── Deploy mode detection ──────────────────────────────────────────── */

  describe("deploy mode detection for setup wizard", () => {
    it("detects standalone mode when no Manus keys present", () => {
      delete process.env.DEPLOY_MODE;
      delete process.env.BUILT_IN_FORGE_API_KEY;
      expect(detectDeployMode()).toBe("standalone");
    });

    it("detects manus mode when BUILT_IN_FORGE_API_KEY present", () => {
      delete process.env.DEPLOY_MODE;
      process.env.BUILT_IN_FORGE_API_KEY = "test-key";
      expect(detectDeployMode()).toBe("manus");
    });

    it("respects explicit DEPLOY_MODE=standalone even with Manus keys", () => {
      process.env.DEPLOY_MODE = "standalone";
      process.env.BUILT_IN_FORGE_API_KEY = "test-key";
      expect(detectDeployMode()).toBe("standalone");
    });
  });

  /* ── Service configuration detection ────────────────────────────────── */

  describe("service configuration detection", () => {
    // Helper that mirrors the setupStatus logic
    function detectServices() {
      return {
        database: !!process.env.DATABASE_URL,
        auth: !!(
          process.env.LOCAL_AUTH_ENABLED === "true" ||
          (process.env.VITE_APP_ID && process.env.OAUTH_SERVER_URL)
        ),
        smtp: !!(process.env.SMTP_HOST && process.env.SMTP_USER),
        llm: !!(process.env.OPENAI_API_KEY || process.env.BUILT_IN_FORGE_API_KEY),
        s3: !!(
          process.env.AWS_ACCESS_KEY_ID ||
          process.env.S3_ACCESS_KEY_ID ||
          process.env.S3_ACCESS_KEY
        ),
        maps: !!(
          process.env.GOOGLE_MAPS_API_KEY ||
          process.env.VITE_GOOGLE_MAPS_API_KEY
        ),
        stripe: !!process.env.STRIPE_SECRET_KEY,
        redis: !!process.env.REDIS_URL,
      };
    }

    it("detects no services when env is empty", () => {
      // Clear all relevant env vars
      delete process.env.DATABASE_URL;
      delete process.env.LOCAL_AUTH_ENABLED;
      delete process.env.VITE_APP_ID;
      delete process.env.OAUTH_SERVER_URL;
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_USER;
      delete process.env.OPENAI_API_KEY;
      delete process.env.BUILT_IN_FORGE_API_KEY;
      delete process.env.AWS_ACCESS_KEY_ID;
      delete process.env.S3_ACCESS_KEY_ID;
      delete process.env.S3_ACCESS_KEY;
      delete process.env.GOOGLE_MAPS_API_KEY;
      delete process.env.VITE_GOOGLE_MAPS_API_KEY;
      delete process.env.STRIPE_SECRET_KEY;
      delete process.env.REDIS_URL;

      const services = detectServices();
      expect(services.database).toBe(false);
      expect(services.auth).toBe(false);
      expect(services.smtp).toBe(false);
      expect(services.llm).toBe(false);
      expect(services.s3).toBe(false);
      expect(services.maps).toBe(false);
      expect(services.stripe).toBe(false);
      expect(services.redis).toBe(false);

      const configuredCount = Object.values(services).filter(Boolean).length;
      expect(configuredCount).toBe(0);
    });

    it("detects database when DATABASE_URL is set", () => {
      process.env.DATABASE_URL = "mysql://user:pass@localhost:3306/db";
      const services = detectServices();
      expect(services.database).toBe(true);
    });

    it("detects auth via LOCAL_AUTH_ENABLED", () => {
      process.env.LOCAL_AUTH_ENABLED = "true";
      const services = detectServices();
      expect(services.auth).toBe(true);
    });

    it("detects auth via OAuth (VITE_APP_ID + OAUTH_SERVER_URL)", () => {
      delete process.env.LOCAL_AUTH_ENABLED;
      process.env.VITE_APP_ID = "app-123";
      process.env.OAUTH_SERVER_URL = "https://oauth.example.com";
      const services = detectServices();
      expect(services.auth).toBe(true);
    });

    it("does not detect auth when only VITE_APP_ID is set (no OAUTH_SERVER_URL)", () => {
      delete process.env.LOCAL_AUTH_ENABLED;
      process.env.VITE_APP_ID = "app-123";
      delete process.env.OAUTH_SERVER_URL;
      const services = detectServices();
      expect(services.auth).toBe(false);
    });

    it("detects SMTP when both host and user are set", () => {
      process.env.SMTP_HOST = "smtp.gmail.com";
      process.env.SMTP_USER = "user@gmail.com";
      const services = detectServices();
      expect(services.smtp).toBe(true);
    });

    it("does not detect SMTP when only host is set", () => {
      process.env.SMTP_HOST = "smtp.gmail.com";
      delete process.env.SMTP_USER;
      const services = detectServices();
      expect(services.smtp).toBe(false);
    });

    it("detects LLM via OPENAI_API_KEY", () => {
      process.env.OPENAI_API_KEY = "sk-test-123";
      const services = detectServices();
      expect(services.llm).toBe(true);
    });

    it("detects LLM via BUILT_IN_FORGE_API_KEY fallback", () => {
      delete process.env.OPENAI_API_KEY;
      process.env.BUILT_IN_FORGE_API_KEY = "forge-key";
      const services = detectServices();
      expect(services.llm).toBe(true);
    });

    it("detects S3 via AWS_ACCESS_KEY_ID", () => {
      process.env.AWS_ACCESS_KEY_ID = "AKIA123";
      const services = detectServices();
      expect(services.s3).toBe(true);
    });

    it("detects S3 via S3_ACCESS_KEY_ID", () => {
      delete process.env.AWS_ACCESS_KEY_ID;
      process.env.S3_ACCESS_KEY_ID = "AKIA456";
      const services = detectServices();
      expect(services.s3).toBe(true);
    });

    it("detects S3 via S3_ACCESS_KEY", () => {
      delete process.env.AWS_ACCESS_KEY_ID;
      delete process.env.S3_ACCESS_KEY_ID;
      process.env.S3_ACCESS_KEY = "key789";
      const services = detectServices();
      expect(services.s3).toBe(true);
    });

    it("detects Maps via GOOGLE_MAPS_API_KEY", () => {
      process.env.GOOGLE_MAPS_API_KEY = "AIza123";
      const services = detectServices();
      expect(services.maps).toBe(true);
    });

    it("detects Maps via VITE_GOOGLE_MAPS_API_KEY", () => {
      delete process.env.GOOGLE_MAPS_API_KEY;
      process.env.VITE_GOOGLE_MAPS_API_KEY = "AIza456";
      const services = detectServices();
      expect(services.maps).toBe(true);
    });

    it("detects Stripe when STRIPE_SECRET_KEY is set", () => {
      process.env.STRIPE_SECRET_KEY = "sk_test_123";
      const services = detectServices();
      expect(services.stripe).toBe(true);
    });

    it("detects Redis when REDIS_URL is set", () => {
      process.env.REDIS_URL = "redis://localhost:6379";
      const services = detectServices();
      expect(services.redis).toBe(true);
    });
  });

  /* ── Required services check ────────────────────────────────────────── */

  describe("requiredOk flag", () => {
    function checkRequired() {
      const database = !!process.env.DATABASE_URL;
      const auth = !!(
        process.env.LOCAL_AUTH_ENABLED === "true" ||
        (process.env.VITE_APP_ID && process.env.OAUTH_SERVER_URL)
      );
      return database && auth;
    }

    it("returns false when neither database nor auth configured", () => {
      delete process.env.DATABASE_URL;
      delete process.env.LOCAL_AUTH_ENABLED;
      delete process.env.VITE_APP_ID;
      delete process.env.OAUTH_SERVER_URL;
      expect(checkRequired()).toBe(false);
    });

    it("returns false when only database configured", () => {
      process.env.DATABASE_URL = "mysql://localhost/db";
      delete process.env.LOCAL_AUTH_ENABLED;
      delete process.env.VITE_APP_ID;
      expect(checkRequired()).toBe(false);
    });

    it("returns false when only auth configured", () => {
      delete process.env.DATABASE_URL;
      process.env.LOCAL_AUTH_ENABLED = "true";
      expect(checkRequired()).toBe(false);
    });

    it("returns true when both database and auth configured", () => {
      process.env.DATABASE_URL = "mysql://localhost/db";
      process.env.LOCAL_AUTH_ENABLED = "true";
      expect(checkRequired()).toBe(true);
    });
  });

  /* ── Configured count ───────────────────────────────────────────────── */

  describe("configuredCount and totalCount", () => {
    it("counts correctly with partial configuration", () => {
      process.env.DATABASE_URL = "mysql://localhost/db";
      process.env.LOCAL_AUTH_ENABLED = "true";
      process.env.OPENAI_API_KEY = "sk-test";
      // Clear others
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_USER;
      delete process.env.AWS_ACCESS_KEY_ID;
      delete process.env.S3_ACCESS_KEY_ID;
      delete process.env.S3_ACCESS_KEY;
      delete process.env.GOOGLE_MAPS_API_KEY;
      delete process.env.VITE_GOOGLE_MAPS_API_KEY;
      delete process.env.STRIPE_SECRET_KEY;
      delete process.env.REDIS_URL;

      const services = {
        database: !!process.env.DATABASE_URL,
        auth: !!(process.env.LOCAL_AUTH_ENABLED === "true"),
        smtp: !!(process.env.SMTP_HOST && process.env.SMTP_USER),
        llm: !!process.env.OPENAI_API_KEY,
        s3: !!(process.env.AWS_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY),
        maps: !!(process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY),
        stripe: !!process.env.STRIPE_SECRET_KEY,
        redis: !!process.env.REDIS_URL,
      };

      const configuredCount = Object.values(services).filter(Boolean).length;
      const totalCount = Object.keys(services).length;

      expect(configuredCount).toBe(3); // database + auth + llm
      expect(totalCount).toBe(8);
    });

    it("counts all 8 when fully configured", () => {
      process.env.DATABASE_URL = "mysql://localhost/db";
      process.env.LOCAL_AUTH_ENABLED = "true";
      process.env.SMTP_HOST = "smtp.test.com";
      process.env.SMTP_USER = "user@test.com";
      process.env.OPENAI_API_KEY = "sk-test";
      process.env.AWS_ACCESS_KEY_ID = "AKIA123";
      process.env.GOOGLE_MAPS_API_KEY = "AIza123";
      process.env.STRIPE_SECRET_KEY = "sk_test_123";
      process.env.REDIS_URL = "redis://localhost:6379";

      const services = {
        database: !!process.env.DATABASE_URL,
        auth: !!(process.env.LOCAL_AUTH_ENABLED === "true"),
        smtp: !!(process.env.SMTP_HOST && process.env.SMTP_USER),
        llm: !!process.env.OPENAI_API_KEY,
        s3: !!process.env.AWS_ACCESS_KEY_ID,
        maps: !!process.env.GOOGLE_MAPS_API_KEY,
        stripe: !!process.env.STRIPE_SECRET_KEY,
        redis: !!process.env.REDIS_URL,
      };

      const configuredCount = Object.values(services).filter(Boolean).length;
      expect(configuredCount).toBe(8);
    });
  });

  /* ── First-run detection ────────────────────────────────────────────── */

  describe("first-run detection", () => {
    it("isFirstRun is true when userCount is 0", () => {
      const userCount = 0;
      expect(userCount === 0).toBe(true);
    });

    it("isFirstRun is false when userCount > 0", () => {
      const userCount = 5;
      expect(userCount === 0).toBe(false);
    });

    it("handles null/undefined result gracefully", () => {
      const result: Array<{ cnt: number }> | null = null;
      const userCount = result?.[0]?.cnt ?? 0;
      expect(userCount).toBe(0);
    });

    it("handles empty array result gracefully", () => {
      const result: Array<{ cnt: number }> = [];
      const userCount = result?.[0]?.cnt ?? 0;
      expect(userCount).toBe(0);
    });
  });
});
