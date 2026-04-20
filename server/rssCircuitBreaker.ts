import { logger } from "./logger";
/**
 * RSS Feed Circuit Breaker — Per-Feed Failure Tracking
 * ─────────────────────────────────────────────────────────────────────────────
 * Tracks consecutive failures per RSS feed URL. When a feed fails 3 times
 * in a row, it is "tripped" (suspended) for a configurable cooldown period.
 * This prevents a single broken feed from:
 *   1. Wasting poll cycles on unreachable endpoints
 *   2. Generating excessive error logs
 *   3. Slowing down the overall RSS polling loop
 *
 * The circuit breaker resets automatically after the cooldown expires,
 * allowing the feed to be retried.
 */

const MAX_FAILURES = 3;
const COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes

interface FeedState {
  consecutiveFailures: number;
  lastFailureAt: number;
  trippedAt: number | null;
  lastError: string;
}

const feedStates = new Map<string, FeedState>();

/**
 * Check if a feed is currently suspended (circuit is open).
 * Returns true if the feed should be skipped this poll cycle.
 */
export function isFeedSuspended(feedUrl: string): boolean {
  const state = feedStates.get(feedUrl);
  if (!state || !state.trippedAt) return false;

  // Check if cooldown has expired
  if (Date.now() - state.trippedAt > COOLDOWN_MS) {
    // Reset — allow one retry (half-open state)
    state.trippedAt = null;
    state.consecutiveFailures = 0;
    logger.info(`[RSS-CB] Circuit reset for feed: ${feedUrl} — retrying`);
    return false;
  }

  return true;
}

/**
 * Record a successful poll for a feed. Resets the failure counter.
 */
export function recordFeedSuccess(feedUrl: string): void {
  const state = feedStates.get(feedUrl);
  if (state) {
    state.consecutiveFailures = 0;
    state.trippedAt = null;
  }
}

/**
 * Record a failed poll for a feed. Increments the failure counter
 * and trips the circuit if the threshold is reached.
 */
export function recordFeedFailure(feedUrl: string, error: string): void {
  let state = feedStates.get(feedUrl);
  if (!state) {
    state = { consecutiveFailures: 0, lastFailureAt: 0, trippedAt: null, lastError: "" };
    feedStates.set(feedUrl, state);
  }

  state.consecutiveFailures++;
  state.lastFailureAt = Date.now();
  state.lastError = error.slice(0, 200);

  if (state.consecutiveFailures >= MAX_FAILURES && !state.trippedAt) {
    state.trippedAt = Date.now();
    logger.warn(
      `[RSS-CB] Circuit TRIPPED for feed: ${feedUrl} — ${state.consecutiveFailures} consecutive failures. ` +
      `Suspended for ${COOLDOWN_MS / 60000} minutes. Last error: ${state.lastError}`
    );
  }
}

/**
 * Get the current status of all tracked feeds (for admin diagnostics).
 */
export function getFeedCircuitStatus(): Array<{
  feedUrl: string;
  consecutiveFailures: number;
  isSuspended: boolean;
  lastError: string;
  trippedAt: number | null;
  cooldownRemainingMs: number;
}> {
  const result: Array<{
    feedUrl: string;
    consecutiveFailures: number;
    isSuspended: boolean;
    lastError: string;
    trippedAt: number | null;
    cooldownRemainingMs: number;
  }> = [];

  for (const [feedUrl, state] of Array.from(feedStates.entries())) {
    const suspended = isFeedSuspended(feedUrl);
    result.push({
      feedUrl,
      consecutiveFailures: state.consecutiveFailures,
      isSuspended: suspended,
      lastError: state.lastError,
      trippedAt: state.trippedAt,
      cooldownRemainingMs: state.trippedAt ? Math.max(0, COOLDOWN_MS - (Date.now() - state.trippedAt)) : 0,
    });
  }

  return result;
}

/**
 * Reset all circuit breaker states (for testing or manual recovery).
 */
export function resetAllCircuits(): void {
  feedStates.clear();
  logger.info("[RSS-CB] All circuit breakers reset");
}
