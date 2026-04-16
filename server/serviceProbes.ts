/**
 * Active Service Health Probes
 *
 * Actively pings each configured service (Database, SMTP, LLM, S3, Stripe, Redis)
 * and returns response times in milliseconds. Only probes services that are configured.
 */

import { ENV } from "./_core/env";
import { rawQuery } from "./rawDb";

export interface ProbeResult {
  service: string;
  key: string;
  status: "healthy" | "degraded" | "unreachable" | "not_configured";
  responseMs: number | null;
  detail: string;
}

async function timedProbe(
  fn: () => Promise<string>
): Promise<{ ok: boolean; ms: number; detail: string }> {
  const start = performance.now();
  try {
    const detail = await fn();
    const ms = Math.round(performance.now() - start);
    return { ok: true, ms, detail };
  } catch (err: any) {
    const ms = Math.round(performance.now() - start);
    return { ok: false, ms, detail: err?.message ?? "Unknown error" };
  }
}

export async function probeDatabase(): Promise<ProbeResult> {
  if (!ENV.databaseUrl) {
    return { service: "Database", key: "database", status: "not_configured", responseMs: null, detail: "DATABASE_URL not set" };
  }
  const { ok, ms, detail } = await timedProbe(async () => {
    const rows = await rawQuery("SELECT 1 AS ok") as any[];
    if (!rows || rows.length === 0) throw new Error("Empty result");
    return `Query OK (${ms}ms)`;
  });
  // detail from timedProbe may reference ms before it's assigned, fix:
  return {
    service: "Database",
    key: "database",
    status: ok ? (ms < 1000 ? "healthy" : "degraded") : "unreachable",
    responseMs: ms,
    detail: ok ? `Query OK (${ms}ms)` : `Error: ${detail}`,
  };
}

export async function probeSMTP(): Promise<ProbeResult> {
  if (!(ENV.smtpHost && ENV.smtpUser)) {
    return { service: "Email / SMTP", key: "smtp", status: "not_configured", responseMs: null, detail: "SMTP not configured" };
  }
  const { ok, ms, detail } = await timedProbe(async () => {
    // TCP connect test to SMTP host
    const net = await import("net");
    return new Promise<string>((resolve, reject) => {
      const port = ENV.smtpPort ?? 587;
      const socket = net.createConnection({ host: ENV.smtpHost!, port, timeout: 5000 });
      socket.once("connect", () => {
        socket.destroy();
        resolve(`TCP connect to ${ENV.smtpHost}:${port}`);
      });
      socket.once("timeout", () => {
        socket.destroy();
        reject(new Error(`Timeout connecting to ${ENV.smtpHost}:${port}`));
      });
      socket.once("error", (err) => {
        socket.destroy();
        reject(err);
      });
    });
  });
  return {
    service: "Email / SMTP",
    key: "smtp",
    status: ok ? (ms < 2000 ? "healthy" : "degraded") : "unreachable",
    responseMs: ms,
    detail: ok ? `${ENV.smtpHost}:${ENV.smtpPort} reachable (${ms}ms)` : `Error: ${detail}`,
  };
}

export async function probeLLM(): Promise<ProbeResult> {
  if (!ENV.openaiApiKey) {
    return { service: "LLM / AI", key: "llm", status: "not_configured", responseMs: null, detail: "OPENAI_API_KEY not set" };
  }
  const { ok, ms, detail } = await timedProbe(async () => {
    const baseUrl = ENV.openaiApiUrl || "https://api.openai.com/v1";
    const resp = await fetch(`${baseUrl}/models`, {
      method: "GET",
      headers: { Authorization: `Bearer ${ENV.openaiApiKey}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return `API reachable`;
  });
  return {
    service: "LLM / AI",
    key: "llm",
    status: ok ? (ms < 3000 ? "healthy" : "degraded") : "unreachable",
    responseMs: ms,
    detail: ok ? `OpenAI API reachable (${ms}ms)` : `Error: ${detail}`,
  };
}

export async function probeS3(): Promise<ProbeResult> {
  const hasKey = !!(process.env.AWS_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY);
  if (!hasKey) {
    return { service: "File Storage (S3)", key: "s3", status: "not_configured", responseMs: null, detail: "S3 credentials not set" };
  }
  const { ok, ms, detail } = await timedProbe(async () => {
    // Try to list buckets or head the configured bucket
    const endpoint = process.env.S3_ENDPOINT || process.env.AWS_S3_ENDPOINT || "https://s3.amazonaws.com";
    const resp = await fetch(endpoint, {
      method: "HEAD",
      signal: AbortSignal.timeout(5000),
    });
    // Even a 403 means the endpoint is reachable
    return `S3 endpoint reachable (HTTP ${resp.status})`;
  });
  return {
    service: "File Storage (S3)",
    key: "s3",
    status: ok ? (ms < 2000 ? "healthy" : "degraded") : "unreachable",
    responseMs: ms,
    detail: ok ? `Endpoint reachable (${ms}ms)` : `Error: ${detail}`,
  };
}

export async function probeStripe(): Promise<ProbeResult> {
  if (!process.env.STRIPE_SECRET_KEY) {
    return { service: "Stripe Payments", key: "stripe", status: "not_configured", responseMs: null, detail: "STRIPE_SECRET_KEY not set" };
  }
  const { ok, ms, detail } = await timedProbe(async () => {
    const resp = await fetch("https://api.stripe.com/v1/balance", {
      method: "GET",
      headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return "Stripe API reachable";
  });
  return {
    service: "Stripe Payments",
    key: "stripe",
    status: ok ? (ms < 3000 ? "healthy" : "degraded") : "unreachable",
    responseMs: ms,
    detail: ok ? `Stripe API reachable (${ms}ms)` : `Error: ${detail}`,
  };
}

export async function probeRedis(): Promise<ProbeResult> {
  if (!process.env.REDIS_URL) {
    return { service: "Redis Cache", key: "redis", status: "not_configured", responseMs: null, detail: "Using in-process LRU cache" };
  }
  const { ok, ms, detail } = await timedProbe(async () => {
    const url = new URL(process.env.REDIS_URL!);
    const net = await import("net");
    return new Promise<string>((resolve, reject) => {
      const port = parseInt(url.port || "6379");
      const host = url.hostname;
      const socket = net.createConnection({ host, port, timeout: 3000 });
      socket.once("connect", () => {
        socket.destroy();
        resolve(`TCP connect to ${host}:${port}`);
      });
      socket.once("timeout", () => {
        socket.destroy();
        reject(new Error(`Timeout connecting to ${host}:${port}`));
      });
      socket.once("error", (err) => {
        socket.destroy();
        reject(err);
      });
    });
  });
  return {
    service: "Redis Cache",
    key: "redis",
    status: ok ? (ms < 500 ? "healthy" : "degraded") : "unreachable",
    responseMs: ms,
    detail: ok ? `Redis reachable (${ms}ms)` : `Error: ${detail}`,
  };
}

export async function probeMaps(): Promise<ProbeResult> {
  const hasKey = !!(process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY);
  if (!hasKey) {
    return { service: "Google Maps", key: "maps", status: "not_configured", responseMs: null, detail: "No API key configured" };
  }
  const { ok, ms, detail } = await timedProbe(async () => {
    const resp = await fetch("https://maps.googleapis.com/maps/api/geocode/json?address=test&key=" +
      (process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY), {
      signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return "Maps API reachable";
  });
  return {
    service: "Google Maps",
    key: "maps",
    status: ok ? (ms < 2000 ? "healthy" : "degraded") : "unreachable",
    responseMs: ms,
    detail: ok ? `Maps API reachable (${ms}ms)` : `Error: ${detail}`,
  };
}

export async function probeAuth(): Promise<ProbeResult> {
  if (ENV.localAuthEnabled) {
    return { service: "Authentication", key: "auth", status: "healthy", responseMs: 0, detail: "Local email/password (no external dependency)" };
  }
  if (!(ENV.appId && ENV.oAuthServerUrl)) {
    return { service: "Authentication", key: "auth", status: "not_configured", responseMs: null, detail: "No auth provider configured" };
  }
  const { ok, ms, detail } = await timedProbe(async () => {
    const resp = await fetch(`${ENV.oAuthServerUrl}/.well-known/openid-configuration`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return "OAuth server reachable";
  });
  return {
    service: "Authentication",
    key: "auth",
    status: ok ? (ms < 2000 ? "healthy" : "degraded") : "unreachable",
    responseMs: ms,
    detail: ok ? `OAuth server reachable (${ms}ms)` : `Error: ${detail}`,
  };
}

/**
 * Run all service probes in parallel and return results.
 * Each probe has its own timeout so the total time is bounded by the slowest probe (~10s max).
 */
export async function runAllProbes(): Promise<{
  probes: ProbeResult[];
  totalMs: number;
  healthyCount: number;
  degradedCount: number;
  unreachableCount: number;
  notConfiguredCount: number;
}> {
  const start = performance.now();

  const probes = await Promise.all([
    probeDatabase(),
    probeAuth(),
    probeLLM(),
    probeSMTP(),
    probeS3(),
    probeMaps(),
    probeStripe(),
    probeRedis(),
  ]);

  const totalMs = Math.round(performance.now() - start);

  return {
    probes,
    totalMs,
    healthyCount: probes.filter(p => p.status === "healthy").length,
    degradedCount: probes.filter(p => p.status === "degraded").length,
    unreachableCount: probes.filter(p => p.status === "unreachable").length,
    notConfiguredCount: probes.filter(p => p.status === "not_configured").length,
  };
}
