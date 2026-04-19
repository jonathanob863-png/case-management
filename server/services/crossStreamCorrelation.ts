/**
 * Cross-Stream Correlation Engine — WorldMonitor-inspired
 *
 * Detects convergence across military, economic, disaster, and escalation
 * signals. Surfaces correlated clusters where multiple signal categories
 * spike simultaneously for the same region or country.
 *
 * A "correlation cluster" is formed when 3+ signal categories show
 * elevated activity for the same geographic area within a 48-hour window.
 */

import { rawQuery } from "../rawDb";
import { safeLLM } from "../llmCircuitBreaker";

// ── Signal streams for correlation ───────────────────────────────────
export const CORRELATION_STREAMS = [
  "military",
  "economic",
  "disaster",
  "escalation",
  "cyber",
  "civil_unrest",
  "health",
  "infrastructure",
] as const;

export type CorrelationStream = (typeof CORRELATION_STREAMS)[number];

// ── Map OSINT categories to correlation streams ──────────────────────
const CATEGORY_TO_STREAM: Record<string, CorrelationStream> = {
  geopolitics: "escalation",
  elections: "escalation",
  military: "military",
  cyber: "cyber",
  terrorism: "escalation",
  civil_unrest: "civil_unrest",
  climate: "disaster",
  health: "health",
  infrastructure: "infrastructure",
  finance: "economic",
  energy: "economic",
  maritime: "military",
  aviation: "infrastructure",
  sanctions: "economic",
  technology: "cyber",
};

export interface CorrelationCluster {
  id: string;
  region: string;
  location: string | null;
  streams: CorrelationStream[];
  eventCount: number;
  avgSeverity: number;
  criticalCount: number;
  highCount: number;
  timeRange: { start: number; end: number };
  topEvents: Array<{
    id: number;
    title: string;
    severity: string;
    stream: CorrelationStream;
    createdAt: number;
  }>;
  riskScore: number; // 0-100
  narrative: string | null;
}

/**
 * Detect cross-stream correlation clusters in the last N hours.
 * Groups events by region and identifies where multiple signal streams converge.
 */
export async function detectCorrelations(hours = 48): Promise<CorrelationCluster[]> {
  const since = Date.now() - hours * 60 * 60 * 1000;

  // Fetch recent events with categories
  const rows = (await rawQuery(
    `SELECT id, monitor_id, title, severity, region, location,
     COALESCE(ai_category, category) as cat, created_at
     FROM razor_osint_entries
     WHERE dismissed = 0 AND created_at >= ?
     ORDER BY created_at DESC LIMIT 1000`,
    [since]
  )) as any[];

  // Group by region
  const regionGroups: Record<string, typeof rows> = {};
  for (const r of rows) {
    const key = (r.region || "GLOBAL").toUpperCase();
    if (!regionGroups[key]) regionGroups[key] = [];
    regionGroups[key].push(r);
  }

  const clusters: CorrelationCluster[] = [];

  for (const [region, events] of Object.entries(regionGroups)) {
    // Count unique streams
    const streamSet = new Set<CorrelationStream>();
    const streamEvents: Record<string, typeof rows> = {};

    for (const evt of events) {
      const stream = CATEGORY_TO_STREAM[evt.cat] ?? "escalation";
      streamSet.add(stream);
      if (!streamEvents[stream]) streamEvents[stream] = [];
      streamEvents[stream].push(evt);
    }

    // Correlation threshold: 3+ distinct streams
    if (streamSet.size >= 3) {
      const severityMap: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };
      const avgSeverity = events.reduce((sum: number, e: any) => sum + (severityMap[e.severity] ?? 1), 0) / events.length;
      const criticalCount = events.filter((e: any) => e.severity === "critical").length;
      const highCount = events.filter((e: any) => e.severity === "high").length;

      // Risk score: based on stream count, severity, and volume
      const streamBonus = (streamSet.size - 2) * 15;
      const severityBonus = Math.min(40, avgSeverity * 10);
      const volumeBonus = Math.min(30, events.length * 0.5);
      const riskScore = Math.min(100, Math.round(streamBonus + severityBonus + volumeBonus));

      // Top events: highest severity from each stream
      const topEvents = Array.from(streamSet).flatMap((stream) => {
        const streamEvts = streamEvents[stream] ?? [];
        return streamEvts
          .sort((a: any, b: any) => (severityMap[b.severity] ?? 0) - (severityMap[a.severity] ?? 0))
          .slice(0, 2)
          .map((e: any) => ({
            id: e.id,
            title: e.title,
            severity: e.severity,
            stream,
            createdAt: e.created_at,
          }));
      }).sort((a, b) => b.createdAt - a.createdAt).slice(0, 10);

      // Determine primary location
      const locationCounts: Record<string, number> = {};
      for (const e of events) {
        if (e.location) {
          locationCounts[e.location] = (locationCounts[e.location] || 0) + 1;
        }
      }
      const topLocation = Object.entries(locationCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

      const timestamps = events.map((e: any) => e.created_at);

      clusters.push({
        id: `corr-${region}-${Date.now()}`,
        region,
        location: topLocation,
        streams: Array.from(streamSet),
        eventCount: events.length,
        avgSeverity: Math.round(avgSeverity * 25), // normalise to 0-100
        criticalCount,
        highCount,
        timeRange: {
          start: Math.min(...timestamps),
          end: Math.max(...timestamps),
        },
        topEvents,
        riskScore,
        narrative: null, // populated on demand via generateCorrelationNarrative
      });
    }
  }

  return clusters.sort((a, b) => b.riskScore - a.riskScore);
}

/**
 * Generate an AI narrative for a correlation cluster.
 */
export async function generateCorrelationNarrative(cluster: CorrelationCluster): Promise<string> {
  try {
    const resp = await safeLLM({
      messages: [
        {
          role: "system",
          content: `You are a senior intelligence analyst. Write a concise 2-paragraph correlation analysis.
Paragraph 1: Describe the convergence of signals and what it indicates.
Paragraph 2: Assess the risk implications and recommend monitoring priorities.
Be specific and avoid speculation. Use professional intelligence language.`,
        },
        {
          role: "user",
          content: `Region: ${cluster.region}
Location: ${cluster.location ?? "Multiple locations"}
Converging Streams: ${cluster.streams.join(", ")}
Event Count: ${cluster.eventCount} events in ${Math.round((cluster.timeRange.end - cluster.timeRange.start) / 3600000)}h
Risk Score: ${cluster.riskScore}/100
Critical Events: ${cluster.criticalCount} | High Events: ${cluster.highCount}
Top Events:
${cluster.topEvents.slice(0, 5).map((e) => `- [${e.stream}/${e.severity}] ${e.title}`).join("\n")}`,
        },
      ],
    });
    return String(resp.choices?.[0]?.message?.content ?? "").trim();
  } catch {
    return "Narrative generation unavailable — AI service temporarily offline.";
  }
}

/**
 * Get a summary of all active correlation clusters for the dashboard.
 */
export async function getCorrelationSummary(): Promise<{
  activeClusters: number;
  highRiskClusters: number;
  affectedRegions: string[];
  topCluster: CorrelationCluster | null;
}> {
  const clusters = await detectCorrelations(48);
  const highRisk = clusters.filter((c) => c.riskScore >= 60);
  const regions = [...new Set(clusters.map((c) => c.region))];

  return {
    activeClusters: clusters.length,
    highRiskClusters: highRisk.length,
    affectedRegions: regions,
    topCluster: clusters[0] ?? null,
  };
}
