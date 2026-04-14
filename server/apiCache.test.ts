/**
 * Tests for the API Cache & Rate Limiter
 */
import { describe, it, expect, beforeEach } from "vitest";
import { cachedApiCall, getCacheStats, invalidateCache, getRateLimitRemaining } from "./services/apiCache";

describe("API Cache & Rate Limiter", () => {
  beforeEach(() => {
    // Clear cache between tests
    invalidateCache();
  });

  describe("cachedApiCall", () => {
    it("should call the fetcher on first invocation", async () => {
      let callCount = 0;
      const result = await cachedApiCall("test_api", { key: "val" }, async () => {
        callCount++;
        return { data: "hello" };
      });
      expect(result).toEqual({ data: "hello" });
      expect(callCount).toBe(1);
    });

    it("should return cached result on second invocation with same params", async () => {
      let callCount = 0;
      const fetcher = async () => {
        callCount++;
        return { data: "cached" };
      };
      await cachedApiCall("test_cache", { k: "v" }, fetcher, { ttlMs: 60_000 });
      const result = await cachedApiCall("test_cache", { k: "v" }, fetcher, { ttlMs: 60_000 });
      expect(result).toEqual({ data: "cached" });
      expect(callCount).toBe(1); // Only called once — second was cached
    });

    it("should call fetcher again with different params", async () => {
      let callCount = 0;
      const fetcher = async () => {
        callCount++;
        return { data: `call-${callCount}` };
      };
      await cachedApiCall("test_diff", { k: "a" }, fetcher);
      await cachedApiCall("test_diff", { k: "b" }, fetcher);
      expect(callCount).toBe(2);
    });

    it("should bypass cache when skipCache is true", async () => {
      let callCount = 0;
      const fetcher = async () => {
        callCount++;
        return { data: callCount };
      };
      await cachedApiCall("test_skip", { k: "v" }, fetcher);
      await cachedApiCall("test_skip", { k: "v" }, fetcher, { skipCache: true });
      expect(callCount).toBe(2);
    });

    it("should respect rate limits", async () => {
      // Use a custom API name that has a very low rate limit
      // The default rate limit is 30/min, so we need many calls to trigger it
      // Instead, test with a known limited API
      let callCount = 0;
      const fetcher = async () => {
        callCount++;
        return { data: callCount };
      };

      // Make calls with different params to avoid cache hits
      const promises = [];
      for (let i = 0; i < 35; i++) {
        promises.push(
          cachedApiCall("test_rate", { i }, fetcher).catch((e) => e.message)
        );
      }
      const results = await Promise.all(promises);
      // Default rate limit is 30/min, so some should fail
      const errors = results.filter((r) => typeof r === "string" && r.includes("Rate limit"));
      expect(errors.length).toBeGreaterThan(0);
    });
  });

  describe("getCacheStats", () => {
    it("should return stats object with expected fields", () => {
      const stats = getCacheStats();
      expect(stats).toHaveProperty("hits");
      expect(stats).toHaveProperty("misses");
      expect(stats).toHaveProperty("evictions");
      expect(stats).toHaveProperty("rateLimitBlocks");
      expect(stats).toHaveProperty("cacheSize");
      expect(stats).toHaveProperty("rateLimitWindows");
      expect(stats).toHaveProperty("ttlConfig");
      expect(stats).toHaveProperty("rateLimitConfig");
    });

    it("should track hits and misses", async () => {
      const fetcher = async () => ({ data: "test" });
      await cachedApiCall("stat_test", { k: "v" }, fetcher, { ttlMs: 60_000 });
      await cachedApiCall("stat_test", { k: "v" }, fetcher, { ttlMs: 60_000 });
      const stats = getCacheStats();
      expect(stats.hits).toBeGreaterThanOrEqual(1);
      expect(stats.misses).toBeGreaterThanOrEqual(1);
    });
  });

  describe("invalidateCache", () => {
    it("should clear all cache entries when no apiName provided", async () => {
      const fetcher = async () => ({ data: "test" });
      await cachedApiCall("inv_a", { k: "1" }, fetcher);
      await cachedApiCall("inv_b", { k: "2" }, fetcher);
      const cleared = invalidateCache();
      expect(cleared).toBeGreaterThanOrEqual(2);
      expect(getCacheStats().cacheSize).toBe(0);
    });

    it("should clear only entries for a specific API", async () => {
      const fetcher = async () => ({ data: "test" });
      await cachedApiCall("inv_x", { k: "1" }, fetcher);
      await cachedApiCall("inv_y", { k: "2" }, fetcher);
      const cleared = invalidateCache("inv_x");
      expect(cleared).toBe(1);
      expect(getCacheStats().cacheSize).toBeGreaterThanOrEqual(1);
    });
  });

  describe("getRateLimitRemaining", () => {
    it("should return full remaining for unused API", () => {
      const result = getRateLimitRemaining("unused_api");
      expect(result.remaining).toBeGreaterThan(0);
      expect(result.resetMs).toBe(0);
    });

    it("should decrease remaining after calls", async () => {
      const fetcher = async () => ({ data: "test" });
      await cachedApiCall("rl_test", { k: "1" }, fetcher);
      await cachedApiCall("rl_test", { k: "2" }, fetcher);
      const result = getRateLimitRemaining("rl_test");
      expect(result.remaining).toBeLessThan(30); // default is 30/min
    });
  });

  describe("TTL configuration", () => {
    it("should have TTL configs for all major API categories", () => {
      const stats = getCacheStats();
      const ttl = stats.ttlConfig;
      expect(ttl.restCountries).toBe(3600_000); // 1 hour
      expect(ttl.interpol).toBe(300_000); // 5 min
      expect(ttl.gnews).toBe(120_000); // 2 min
      expect(ttl.hibp).toBe(180_000); // 3 min
    });
  });

  describe("Rate limit configuration", () => {
    it("should have rate limit configs for restricted APIs", () => {
      const stats = getCacheStats();
      const rl = stats.rateLimitConfig;
      expect(rl.ipGeo.maxRequests).toBe(45);
      expect(rl.hibp.maxRequests).toBe(10);
      expect(rl.etherscan.maxRequests).toBe(5);
      expect(rl._default.maxRequests).toBe(30);
    });
  });
});
