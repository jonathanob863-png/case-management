/**
 * Auto-Escalation Service
 * 
 * Evaluates incoming OSINT items against configurable escalation rules.
 * When an item matches a rule (severity + confidence + optional category/workspace/region/keyword filters),
 * it auto-escalates the entry, creates an escalation record, and notifies the owner.
 */

import { rawQuery, rawExecute } from "../rawDb";
import { notifyOwner } from "../_core/notification";
import { logger } from "../logger";

// ─── Types ──────────────────────────────────────────────────────────────

export interface EscalationRule {
  id: number;
  name: string;
  description: string | null;
  severity_threshold: "low" | "medium" | "high" | "critical";
  confidence_min: number;
  category_filter: string[] | null;
  workspace_filter: string[] | null;
  region_filter: string[] | null;
  keyword_filter: string[] | null;
  auto_escalate: boolean;
  notify_owner: boolean;
  enabled: boolean;
}

export interface ClassificationResult {
  severity: string;
  confidence: number;
  category: string;
  workspace: string;
  tags: string[];
  reasoning: string;
}

export interface OsintEntry {
  id: number;
  title: string;
  summary: string;
  region: string;
  source: string;
}

const SEV_ORDER = ["info", "low", "medium", "high", "critical"];

// ─── Rule Evaluation ────────────────────────────────────────────────────

function severityMeetsThreshold(entrySeverity: string, threshold: string): boolean {
  const entryIdx = SEV_ORDER.indexOf(entrySeverity.toLowerCase());
  const thresholdIdx = SEV_ORDER.indexOf(threshold.toLowerCase());
  return entryIdx >= thresholdIdx && thresholdIdx >= 0;
}

function matchesFilter(value: string, filter: string[] | null): boolean {
  if (!filter || filter.length === 0) return true; // no filter = match all
  return filter.some(f => value.toLowerCase().includes(f.toLowerCase()));
}

function matchesKeywordFilter(title: string, summary: string, keywords: string[] | null): boolean {
  if (!keywords || keywords.length === 0) return true;
  const combined = `${title} ${summary}`.toLowerCase();
  return keywords.some(kw => combined.includes(kw.toLowerCase()));
}

export function evaluateRule(
  rule: EscalationRule,
  classification: ClassificationResult,
  entry: OsintEntry,
): boolean {
  // 1. Severity must meet threshold
  if (!severityMeetsThreshold(classification.severity, rule.severity_threshold)) return false;

  // 2. Confidence must meet minimum
  if (classification.confidence < rule.confidence_min) return false;

  // 3. Category filter (if set)
  if (!matchesFilter(classification.category, rule.category_filter)) return false;

  // 4. Workspace filter (if set)
  if (!matchesFilter(classification.workspace, rule.workspace_filter)) return false;

  // 5. Region filter (if set)
  if (!matchesFilter(entry.region, rule.region_filter)) return false;

  // 6. Keyword filter (if set)
  if (!matchesKeywordFilter(entry.title, entry.summary, rule.keyword_filter)) return false;

  return true;
}

// ─── Auto-Escalation Pipeline ───────────────────────────────────────────

/**
 * Evaluate an OSINT entry against all active escalation rules.
 * If any rule matches, auto-escalate the entry and notify.
 * Returns the list of triggered rule names.
 */
export async function evaluateAndEscalate(
  entryId: number,
  classification: ClassificationResult,
  entry: OsintEntry,
): Promise<string[]> {
  try {
    // Fetch all active rules
    const rules = await rawQuery(
      "SELECT * FROM escalation_rules WHERE enabled = 1"
    ) as any[];

    if (!rules || rules.length === 0) return [];

    const triggeredRules: string[] = [];

    for (const row of rules) {
      const rule: EscalationRule = {
        id: row.id,
        name: row.name,
        description: row.description,
        severity_threshold: row.severity_threshold,
        confidence_min: Number(row.confidence_min),
        category_filter: parseJsonField(row.category_filter),
        workspace_filter: parseJsonField(row.workspace_filter),
        region_filter: parseJsonField(row.region_filter),
        keyword_filter: parseJsonField(row.keyword_filter),
        auto_escalate: !!row.auto_escalate,
        notify_owner: !!row.notify_owner,
        enabled: !!row.enabled,
      };

      if (evaluateRule(rule, classification, entry)) {
        triggeredRules.push(rule.name);

        // Auto-escalate the OSINT entry
        if (rule.auto_escalate) {
          await rawExecute(
            "UPDATE razor_osint_entries SET escalated = 1 WHERE id = ?",
            [entryId]
          );

          // Create escalation record
          await rawExecute(
            `INSERT INTO escalations (tenantId, subject, description, severity, status, platform, sourceUrl, notes, createdBy, createdAt)
             VALUES (1, ?, ?, ?, 'open', 'RAZOR Auto-Escalation', ?, ?, NULL, NOW())`,
            [
              `[Auto] ${entry.title}`.slice(0, 512),
              `Auto-escalated by rule "${rule.name}". Classification: ${classification.category} (${(classification.confidence * 100).toFixed(0)}% confidence). ${classification.reasoning}`.slice(0, 65535),
              classification.severity,
              entry.source,
              `Rule: ${rule.name} | Severity: ${classification.severity} | Confidence: ${(classification.confidence * 100).toFixed(0)}% | Category: ${classification.category} | Workspace: ${classification.workspace}`,
            ]
          );

          // Create in-app notification
          await rawExecute(
            "INSERT INTO in_app_notifications (title, message, type, severity, `read`, link) VALUES (?, ?, 'escalation', ?, 0, '/razor')",
            [
              `Auto-Escalation: ${entry.title}`.slice(0, 256),
              `Rule "${rule.name}" triggered. ${classification.severity.toUpperCase()} severity, ${(classification.confidence * 100).toFixed(0)}% confidence. ${classification.reasoning}`.slice(0, 1024),
              classification.severity,
            ]
          );
        }

        // Notify owner
        if (rule.notify_owner) {
          await notifyOwner({
            title: `🚨 Auto-Escalation: ${entry.title}`.slice(0, 128),
            content: [
              `**Rule:** ${rule.name}`,
              `**Severity:** ${classification.severity.toUpperCase()}`,
              `**Confidence:** ${(classification.confidence * 100).toFixed(0)}%`,
              `**Category:** ${classification.category}`,
              `**Workspace:** ${classification.workspace}`,
              `**Region:** ${entry.region}`,
              `**Source:** ${entry.source}`,
              ``,
              `**Reasoning:** ${classification.reasoning}`,
              ``,
              `**Tags:** ${classification.tags.join(", ")}`,
            ].join("\n"),
          });
        }

        // Update rule stats
        await rawExecute(
          "UPDATE escalation_rules SET escalation_count = escalation_count + 1, last_triggered_at = NOW() WHERE id = ?",
          [rule.id]
        );
      }
    }

    if (triggeredRules.length > 0) {
      logger.info(`[AutoEscalation] Entry ${entryId} triggered ${triggeredRules.length} rule(s): ${triggeredRules.join(", ")}`);
    }

    return triggeredRules;
  } catch (err: any) {
    logger.error({ err: err.message }, "[AutoEscalation] Evaluation error:");
    return [];
  }
}

// ─── Helpers ────────────────────────────────────────────────────────────

function parseJsonField(val: any): string[] | null {
  if (!val) return null;
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    try { return JSON.parse(val); } catch { return null; }
  }
  return null;
}

// ─── Seed Default Rules ─────────────────────────────────────────────────

export async function seedDefaultEscalationRules(): Promise<void> {
  const existing = await rawQuery("SELECT COUNT(*) as cnt FROM escalation_rules") as any[];
  if (existing[0]?.cnt > 0) return;

  const defaults = [
    {
      name: "Critical Threat Auto-Escalate",
      description: "Automatically escalate any OSINT item classified as critical severity with high confidence",
      severity_threshold: "critical",
      confidence_min: 0.70,
      category_filter: null,
      workspace_filter: null,
      region_filter: null,
      keyword_filter: null,
    },
    {
      name: "High Severity Cyber Threats",
      description: "Escalate high+ severity items classified under cyber security",
      severity_threshold: "high",
      confidence_min: 0.80,
      category_filter: JSON.stringify(["cyber_security", "cyber"]),
      workspace_filter: null,
      region_filter: null,
      keyword_filter: JSON.stringify(["ransomware", "zero-day", "breach", "APT", "exploit"]),
    },
    {
      name: "Executive Protection Alerts",
      description: "Escalate any executive protection related items at medium+ severity",
      severity_threshold: "medium",
      confidence_min: 0.75,
      category_filter: null,
      workspace_filter: JSON.stringify(["executive_protection"]),
      region_filter: null,
      keyword_filter: null,
    },
  ];

  for (const rule of defaults) {
    await rawExecute(
      `INSERT INTO escalation_rules (name, description, severity_threshold, confidence_min, category_filter, workspace_filter, region_filter, keyword_filter, auto_escalate, notify_owner, enabled)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 1)`,
      [
        rule.name,
        rule.description,
        rule.severity_threshold,
        rule.confidence_min,
        rule.category_filter,
        rule.workspace_filter,
        rule.region_filter,
        rule.keyword_filter,
      ]
    );
  }
  logger.info("[AutoEscalation] Seeded 3 default escalation rules");
}
