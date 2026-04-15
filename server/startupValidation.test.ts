import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { detectDeployMode, validateEnvironment } from "./startupValidation";

describe("startupValidation", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    // Reset env to a clean state before each test
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe("detectDeployMode", () => {
    it("returns 'manus' when DEPLOY_MODE=manus", () => {
      process.env.DEPLOY_MODE = "manus";
      expect(detectDeployMode()).toBe("manus");
    });

    it("returns 'standalone' when DEPLOY_MODE=standalone", () => {
      process.env.DEPLOY_MODE = "standalone";
      expect(detectDeployMode()).toBe("standalone");
    });

    it("auto-detects 'manus' when BUILT_IN_FORGE_API_KEY is present", () => {
      delete process.env.DEPLOY_MODE;
      process.env.BUILT_IN_FORGE_API_KEY = "some-key";
      expect(detectDeployMode()).toBe("manus");
    });

    it("auto-detects 'standalone' when BUILT_IN_FORGE_API_KEY is absent", () => {
      delete process.env.DEPLOY_MODE;
      delete process.env.BUILT_IN_FORGE_API_KEY;
      expect(detectDeployMode()).toBe("standalone");
    });

    it("explicit DEPLOY_MODE overrides auto-detection", () => {
      process.env.DEPLOY_MODE = "standalone";
      process.env.BUILT_IN_FORGE_API_KEY = "some-key";
      expect(detectDeployMode()).toBe("standalone");
    });

    it("is case-insensitive for DEPLOY_MODE", () => {
      process.env.DEPLOY_MODE = "STANDALONE";
      expect(detectDeployMode()).toBe("standalone");
    });
  });

  describe("validateEnvironment", () => {
    it("returns errors when DATABASE_URL is missing", () => {
      delete process.env.DATABASE_URL;
      process.env.JWT_SECRET = "test-secret";
      process.env.LOCAL_AUTH_ENABLED = "true";
      const result = validateEnvironment();
      expect(result.errors.some((e) => e.includes("DATABASE_URL"))).toBe(true);
    });

    it("returns errors when JWT_SECRET is missing", () => {
      process.env.DATABASE_URL = "mysql://test";
      delete process.env.JWT_SECRET;
      process.env.LOCAL_AUTH_ENABLED = "true";
      const result = validateEnvironment();
      expect(result.errors.some((e) => e.includes("JWT_SECRET"))).toBe(true);
    });

    it("returns auth error in standalone mode when no auth is configured", () => {
      process.env.DATABASE_URL = "mysql://test";
      process.env.JWT_SECRET = "test-secret";
      delete process.env.LOCAL_AUTH_ENABLED;
      delete process.env.VITE_APP_ID;
      delete process.env.OAUTH_SERVER_URL;
      delete process.env.BUILT_IN_FORGE_API_KEY;
      delete process.env.DEPLOY_MODE;
      const result = validateEnvironment();
      expect(result.mode).toBe("standalone");
      expect(result.errors.some((e) => e.includes("authentication"))).toBe(true);
    });

    it("does not return auth error in manus mode even without local auth", () => {
      process.env.DATABASE_URL = "mysql://test";
      process.env.JWT_SECRET = "test-secret";
      delete process.env.LOCAL_AUTH_ENABLED;
      process.env.BUILT_IN_FORGE_API_KEY = "forge-key";
      const result = validateEnvironment();
      expect(result.mode).toBe("manus");
      expect(result.errors.some((e) => e.includes("authentication"))).toBe(false);
    });

    it("returns no errors with minimum standalone config", () => {
      process.env.DATABASE_URL = "mysql://test";
      process.env.JWT_SECRET = "test-secret";
      process.env.LOCAL_AUTH_ENABLED = "true";
      delete process.env.BUILT_IN_FORGE_API_KEY;
      const result = validateEnvironment();
      expect(result.errors).toHaveLength(0);
      expect(result.mode).toBe("standalone");
    });

    it("warns about missing OPENAI_API_KEY", () => {
      process.env.DATABASE_URL = "mysql://test";
      process.env.JWT_SECRET = "test-secret";
      process.env.LOCAL_AUTH_ENABLED = "true";
      delete process.env.OPENAI_API_KEY;
      delete process.env.BUILT_IN_FORGE_API_KEY;
      const result = validateEnvironment();
      expect(result.warnings.some((w) => w.includes("OPENAI_API_KEY"))).toBe(true);
    });

    it("warns about missing SMTP config", () => {
      process.env.DATABASE_URL = "mysql://test";
      process.env.JWT_SECRET = "test-secret";
      process.env.LOCAL_AUTH_ENABLED = "true";
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_USER;
      const result = validateEnvironment();
      expect(result.warnings.some((w) => w.includes("SMTP"))).toBe(true);
    });

    it("warns about missing S3 in standalone mode", () => {
      process.env.DATABASE_URL = "mysql://test";
      process.env.JWT_SECRET = "test-secret";
      process.env.LOCAL_AUTH_ENABLED = "true";
      delete process.env.AWS_ACCESS_KEY_ID;
      delete process.env.S3_ACCESS_KEY_ID;
      delete process.env.S3_BUCKET_NAME;
      delete process.env.S3_BUCKET;
      delete process.env.BUILT_IN_FORGE_API_KEY;
      const result = validateEnvironment();
      expect(result.warnings.some((w) => w.includes("S3"))).toBe(true);
    });

    it("warns about missing Google Maps key", () => {
      process.env.DATABASE_URL = "mysql://test";
      process.env.JWT_SECRET = "test-secret";
      process.env.LOCAL_AUTH_ENABLED = "true";
      delete process.env.GOOGLE_MAPS_API_KEY;
      delete process.env.VITE_GOOGLE_MAPS_API_KEY;
      const result = validateEnvironment();
      expect(result.warnings.some((w) => w.includes("GOOGLE_MAPS_API_KEY"))).toBe(true);
    });

    it("warns about missing Redis", () => {
      process.env.DATABASE_URL = "mysql://test";
      process.env.JWT_SECRET = "test-secret";
      process.env.LOCAL_AUTH_ENABLED = "true";
      delete process.env.REDIS_URL;
      const result = validateEnvironment();
      expect(result.warnings.some((w) => w.includes("REDIS_URL"))).toBe(true);
    });

    it("warns about missing Stripe", () => {
      process.env.DATABASE_URL = "mysql://test";
      process.env.JWT_SECRET = "test-secret";
      process.env.LOCAL_AUTH_ENABLED = "true";
      delete process.env.STRIPE_SECRET_KEY;
      const result = validateEnvironment();
      expect(result.warnings.some((w) => w.includes("STRIPE_SECRET_KEY"))).toBe(true);
    });

    it("no OPENAI warning when BUILT_IN_FORGE_API_KEY is set", () => {
      process.env.DATABASE_URL = "mysql://test";
      process.env.JWT_SECRET = "test-secret";
      process.env.BUILT_IN_FORGE_API_KEY = "forge-key";
      const result = validateEnvironment();
      expect(result.warnings.some((w) => w.includes("OPENAI_API_KEY"))).toBe(false);
    });

    it("accepts OAuth as valid auth in standalone mode", () => {
      process.env.DATABASE_URL = "mysql://test";
      process.env.JWT_SECRET = "test-secret";
      process.env.VITE_APP_ID = "app-id";
      process.env.OAUTH_SERVER_URL = "https://auth.example.com";
      delete process.env.LOCAL_AUTH_ENABLED;
      delete process.env.BUILT_IN_FORGE_API_KEY;
      const result = validateEnvironment();
      expect(result.errors.some((e) => e.includes("authentication"))).toBe(false);
    });
  });
});
