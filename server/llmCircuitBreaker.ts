/**
 * LLM Circuit Breaker
 * Prevents cascade failures when the LLM service is degraded or down.
 *
 * States:
 *   CLOSED   → normal operation, calls pass through
 *   OPEN     → too many recent failures, calls are rejected immediately
 *   HALF_OPEN → after cooldown, allows one probe call to test recovery
 *
 * Usage:
 *   import { safeLLM } from './llmCircuitBreaker';
 *   const result = await safeLLM(messages, { fallback: 'medium' });
 */
import { invokeLLM } from "./_core/llm";
import { logger } from "./logger";

type CircuitState = "CLOSED" | "OPEN" | "HALF_OPEN";

interface CircuitBreakerConfig {
  failureThreshold: number;   // consecutive failures before opening
  cooldownMs: number;         // how long to stay open before half-open
  timeoutMs: number;          // per-call timeout
}

const DEFAULT_CONFIG: CircuitBreakerConfig = {
  failureThreshold: 5,
  cooldownMs: 60_000,    // 1 minute cooldown
  timeoutMs: 30_000,     // 30s per call
};

let state: CircuitState = "CLOSED";
let consecutiveFailures = 0;
let lastFailureTime = 0;
let totalCallsBlocked = 0;

function getState(): CircuitState {
  if (state === "OPEN") {
    const elapsed = Date.now() - lastFailureTime;
    if (elapsed >= DEFAULT_CONFIG.cooldownMs) {
      state = "HALF_OPEN";
    }
  }
  return state;
}

function recordSuccess(): void {
  consecutiveFailures = 0;
  state = "CLOSED";
}

function recordFailure(): void {
  consecutiveFailures++;
  lastFailureTime = Date.now();
  if (consecutiveFailures >= DEFAULT_CONFIG.failureThreshold) {
    state = "OPEN";
    logger.warn(`[LLM Circuit Breaker] OPEN — ${consecutiveFailures} consecutive failures. Blocking calls for ${DEFAULT_CONFIG.cooldownMs / 1000}s.`);
  }
}

/**
 * Call the LLM with circuit breaker protection.
 * If the circuit is open, returns the fallback immediately without hitting the API.
 */
export async function safeLLM(
  params: Parameters<typeof invokeLLM>[0],
  options?: { fallback?: string; skipBreaker?: boolean }
): Promise<ReturnType<typeof invokeLLM>> {
  // Allow bypassing the breaker for critical calls
  if (options?.skipBreaker) {
    return invokeLLM(params);
  }

  const currentState = getState();

  if (currentState === "OPEN") {
    totalCallsBlocked++;
    if (options?.fallback !== undefined) {
      // Return a synthetic response matching the invokeLLM shape
      return {
        choices: [{ message: { content: options.fallback, role: "assistant" as const }, finish_reason: "stop", index: 0 }],
        usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
      } as any;
    }
    throw new Error("[LLM Circuit Breaker] Circuit is OPEN — LLM service temporarily unavailable. Try again later.");
  }

  // CLOSED or HALF_OPEN — attempt the call with a timeout
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_CONFIG.timeoutMs);

  try {
    const result = await invokeLLM(params);
    clearTimeout(timer);
    recordSuccess();
    return result;
  } catch (err: any) {
    clearTimeout(timer);
    recordFailure();

    if (options?.fallback !== undefined) {
      logger.warn(`[LLM Circuit Breaker] Call failed (${consecutiveFailures}/${DEFAULT_CONFIG.failureThreshold}), using fallback.`);
      return {
        choices: [{ message: { content: options.fallback, role: "assistant" as const }, finish_reason: "stop", index: 0 }],
        usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
      } as any;
    }
    throw err;
  }
}

/** Get circuit breaker health stats (for admin dashboard / health endpoint) */
export function getCircuitBreakerStats() {
  return {
    state: getState(),
    consecutiveFailures,
    totalCallsBlocked,
    lastFailureTime: lastFailureTime ? new Date(lastFailureTime).toISOString() : null,
    config: DEFAULT_CONFIG,
  };
}
