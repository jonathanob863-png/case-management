/**
 * queryConfig.ts
 * Centralized staleTime tiers for tRPC/React Query hooks.
 *
 * The global default in main.tsx is 30s. Pages that need fresher or
 * more stable data should import the appropriate tier constant and
 * pass it as `staleTime` to their useQuery options.
 *
 * Tiers:
 *  REALTIME   –  10s  – live feeds, dashboards with auto-refresh
 *  ACTIVE     –  30s  – default (set globally), interactive lists
 *  STANDARD   –  60s  – detail views, forms pre-fill
 *  STABLE     – 120s  – settings, configs, rarely changing data
 *  STATIC     – 300s  – regions, enums, reference data, SOPs
 *  IMMUTABLE  – 600s  – templates, schemas, onboarding content
 */

/** 10 seconds – real-time feeds, RAZOR OSINT, SSE event log, live dashboards */
export const STALE_REALTIME = 10_000;

/** 30 seconds – default interactive lists (already set globally) */
export const STALE_ACTIVE = 30_000;

/** 60 seconds – detail views, form pre-fills, drill-downs */
export const STALE_STANDARD = 60_000;

/** 2 minutes – settings panels, config endpoints, user preferences */
export const STALE_STABLE = 120_000;

/** 5 minutes – reference data: regions, enums, SOP lists, product types */
export const STALE_STATIC = 300_000;

/** 10 minutes – immutable data: templates, schemas, onboarding quiz content */
export const STALE_IMMUTABLE = 600_000;
