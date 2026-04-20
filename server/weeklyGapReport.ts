/**
 * Weekly Feed Gap Analysis Report — Scheduled Job
 * Generates a comprehensive gap analysis report from feed coverage data
 * and delivers it to the owner via the notification system.
 * Runs once per week (configured in _core/index.ts).
 */
import { rawQuery } from "./rawDb";
import { logger } from "./logger";

// ── Country / Region / Monitor constants (mirrors RegionalFeedDashboard) ──────
const COUNTRY_DATA = [
  { name: "United States", code: "Us", region: "AMER" },
  { name: "Canada", code: "Canada", region: "AMER" },
  { name: "Mexico", code: "Mexico", region: "LATAM" },
  { name: "Brazil", code: "Brazil", region: "LATAM" },
  { name: "United Kingdom", code: "Uk", region: "EMEA" },
  { name: "Germany", code: "Germany", region: "EMEA" },
  { name: "France", code: "France", region: "EMEA" },
  { name: "Italy", code: "Italy", region: "EMEA" },
  { name: "Spain", code: "Spain", region: "EMEA" },
  { name: "Poland", code: "Poland", region: "EMEA" },
  { name: "Ireland", code: "Ireland", region: "EMEA" },
  { name: "Ukraine", code: "Ukraine", region: "EMEA" },
  { name: "Russia", code: "Russia", region: "EMEA" },
  { name: "South Africa", code: "South Africa", region: "EMEA" },
  { name: "Nigeria", code: "Nigeria", region: "EMEA" },
  { name: "India", code: "India", region: "APAC" },
  { name: "Japan", code: "Japan", region: "APAC" },
  { name: "Australia", code: "Australia", region: "APAC" },
  { name: "Philippines", code: "Philippines", region: "APAC" },
  { name: "Indonesia", code: "Indonesia", region: "APAC" },
];

const REGIONS = ["AMER", "EMEA", "APAC", "LATAM", "GLOBAL"];
const REGION_LABELS: Record<string, string> = {
  AMER: "Americas", EMEA: "EMEA", APAC: "APAC", LATAM: "LATAM", GLOBAL: "Global",
};

const MONITORS = [
  { id: "elections", label: "Elections & Politics" },
  { id: "worldleaders", label: "World Leaders" },
  { id: "protest", label: "Protests & Unrest" },
  { id: "cyber", label: "Cyber Threats" },
  { id: "naval", label: "Naval & Maritime" },
  { id: "idc", label: "IDC / Intelligence" },
  { id: "insider", label: "Insider Threats" },
];

export async function generateWeeklyGapReport(): Promise<{ sent: boolean; report: string }> {
  const now = new Date().toISOString().slice(0, 10);

  // Fetch all feed sources
  const feeds = await rawQuery("SELECT * FROM rss_feed_sources") as any[];
  const activeFeeds = feeds.filter((f: any) => f.is_active);
  const disabledFeeds = feeds.filter((f: any) => !f.is_active);

  // Compute stats
  const byRegion: Record<string, number> = {};
  const byMonitor: Record<string, number> = {};
  const byCountry: Record<string, number> = {};

  feeds.forEach((f: any) => {
    const r = f.region || "GLOBAL";
    byRegion[r] = (byRegion[r] || 0) + 1;
    byMonitor[f.monitor_id] = (byMonitor[f.monitor_id] || 0) + 1;
    const match = f.name?.match(/\(([A-Za-z ]+)\)$/);
    if (match) byCountry[match[1]] = (byCountry[match[1]] || 0) + 1;
  });

  const coveredCountries = COUNTRY_DATA.filter(c => (byCountry[c.code] || 0) > 0);
  const gapCountries = COUNTRY_DATA.filter(c => (byCountry[c.code] || 0) === 0);
  const weakCountries = COUNTRY_DATA.filter(c => {
    const count = byCountry[c.code] || 0;
    return count > 0 && count < 5;
  });

  // Build report
  const lines: string[] = [];
  lines.push("WEEKLY FEED COVERAGE — GAP ANALYSIS REPORT");
  lines.push(`Generated: ${now} (automated weekly delivery)`);
  lines.push(`Total Feeds: ${feeds.length} | Active: ${activeFeeds.length} | Disabled: ${disabledFeeds.length}`);
  lines.push("=".repeat(70));
  lines.push("");

  // Executive Summary
  lines.push("EXECUTIVE SUMMARY");
  lines.push("-".repeat(40));
  lines.push(`Countries with coverage: ${coveredCountries.length} / ${COUNTRY_DATA.length}`);
  lines.push(`Countries with NO coverage: ${gapCountries.length}`);
  lines.push(`Countries with WEAK coverage (<5 feeds): ${weakCountries.length}`);
  lines.push(`Disabled feeds requiring attention: ${disabledFeeds.length}`);
  lines.push("");

  // Week-over-week change tracking
  lines.push("FEED HEALTH SNAPSHOT");
  lines.push("-".repeat(40));
  const errorFeeds = feeds.filter((f: any) => (f.error_count || 0) > 0);
  lines.push(`Feeds with errors: ${errorFeeds.length}`);
  lines.push(`Auto-disabled this cycle: ${disabledFeeds.length}`);
  if (errorFeeds.length > 0) {
    lines.push("Top error feeds:");
    errorFeeds
      .sort((a: any, b: any) => (b.error_count || 0) - (a.error_count || 0))
      .slice(0, 5)
      .forEach((f: any) => {
        lines.push(`  • ${f.name} — ${f.error_count} errors: ${f.last_error || "unknown"}`);
      });
  }
  lines.push("");

  // Regional Breakdown
  lines.push("REGIONAL BREAKDOWN");
  lines.push("-".repeat(40));
  REGIONS.forEach(region => {
    const count = byRegion[region] || 0;
    const regionCountries = COUNTRY_DATA.filter(c => c.region === region);
    const coveredInRegion = regionCountries.filter(c => (byCountry[c.code] || 0) > 0).length;
    const status = count === 0 ? "[CRITICAL GAP]" : count < 10 ? "[WEAK]" : count < 30 ? "[MODERATE]" : "[STRONG]";
    lines.push(`  ${(REGION_LABELS[region] || region).padEnd(20)} ${String(count).padStart(4)} feeds | ${coveredInRegion}/${regionCountries.length} countries | ${status}`);
  });
  lines.push("");

  // Monitor Distribution
  lines.push("MONITOR DISTRIBUTION");
  lines.push("-".repeat(40));
  MONITORS.forEach(m => {
    const count = byMonitor[m.id] || 0;
    const bar = "\u2588".repeat(Math.min(Math.round(count / 3), 30));
    lines.push(`  ${m.label.padEnd(22)} ${String(count).padStart(4)} feeds  ${bar}`);
  });
  lines.push("");

  // Critical Gaps
  if (gapCountries.length > 0) {
    lines.push("CRITICAL GAPS — NO COVERAGE");
    lines.push("-".repeat(40));
    gapCountries.forEach(c => {
      lines.push(`  ${c.name.padEnd(20)} Region: ${c.region.padEnd(6)} — 0 feeds`);
    });
    lines.push("");
  }

  // Weak Coverage
  if (weakCountries.length > 0) {
    lines.push("WEAK COVERAGE — BELOW 5 FEEDS");
    lines.push("-".repeat(40));
    weakCountries.forEach(c => {
      lines.push(`  ${c.name.padEnd(20)} Region: ${c.region.padEnd(6)} — ${byCountry[c.code] || 0} feeds`);
    });
    lines.push("");
  }

  // Recommendations
  lines.push("RECOMMENDATIONS");
  lines.push("-".repeat(40));
  if (gapCountries.length > 0) {
    lines.push(`  1. PRIORITY: Add feeds for ${gapCountries.slice(0, 5).map(c => c.name).join(", ")}${gapCountries.length > 5 ? ` (+${gapCountries.length - 5} more)` : ""}`);
  }
  if (weakCountries.length > 0) {
    lines.push(`  2. STRENGTHEN: Increase feed count for ${weakCountries.slice(0, 5).map(c => c.name).join(", ")}`);
  }
  if (disabledFeeds.length > 0) {
    lines.push(`  3. REVIEW: ${disabledFeeds.length} disabled feeds need attention — check Feed Health Monitor`);
  }
  const underservedMonitors = MONITORS.filter(m => (byMonitor[m.id] || 0) < 10);
  if (underservedMonitors.length > 0) {
    lines.push(`  4. DIVERSIFY: Add more feeds for monitors: ${underservedMonitors.map(m => m.label).join(", ")}`);
  }
  lines.push(`  5. Use Feed Discovery to search RSSHub for feeds in gap countries`);
  lines.push(`  6. Use Feed Onboarding Wizard for guided bulk import with AI categorisation`);
  lines.push("");
  lines.push("=".repeat(70));
  lines.push("End of Weekly Report — Next delivery in 7 days");

  const report = lines.join("\n");

  // Send via notification
  let sent = false;
  try {
    const { notifyOwner } = await import("./_core/notification.js");
    // Truncate for notification (keep executive summary + gaps)
    const summaryLines = lines.slice(0, 30).join("\n");
    const gapSection = gapCountries.length > 0
      ? `\n\nCRITICAL GAPS: ${gapCountries.map(c => c.name).join(", ")}`
      : "\n\nNo critical gaps detected.";

    sent = await notifyOwner({
      title: `Weekly Feed Gap Analysis — ${now}`,
      content: `${summaryLines}${gapSection}\n\n[Full report available in Regional Feed Dashboard → Export Gap Report]`,
    });
    logger.info(`[WeeklyGapReport] Report delivered to owner (${report.length} chars)`);
  } catch (e: any) {
    logger.error({ err: e?.message }, "[WeeklyGapReport] Failed to send notification:");
  }

  return { sent, report };
}
