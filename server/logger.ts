import pino from "pino";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Structured logger for server-side code.
 * - Production: JSON output for log aggregation
 * - Development: Pretty-printed human-readable output
 *
 * Usage:
 *   import { logger } from "./logger";
 *   logger.info({ userId: 123 }, "User logged in");
 *   logger.warn({ module: "RSS" }, "Feed fetch timeout");
 *   logger.error({ err, feedId }, "Feed parse failed");
 *
 * Child loggers for modules:
 *   const log = logger.child({ module: "WeeklyRecap" });
 *   log.info("Recap generated");
 */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? (isProduction ? "info" : "debug"),
  transport: isProduction
    ? undefined
    : {
        target: "pino/file",
        options: { destination: 1 }, // stdout
      },
  formatters: {
    level(label) {
      return { level: label };
    },
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  base: { service: "triveracore" },
});

// Convenience child loggers for high-traffic modules
export const rssLog = logger.child({ module: "RSS" });
export const razorLog = logger.child({ module: "RAZOR" });
export const authLog = logger.child({ module: "Auth" });
export const aiLog = logger.child({ module: "AI" });
export const healthLog = logger.child({ module: "Health" });
export const cronLog = logger.child({ module: "Cron" });
export const webhookLog = logger.child({ module: "Webhook" });
export const dbLog = logger.child({ module: "Database" });
