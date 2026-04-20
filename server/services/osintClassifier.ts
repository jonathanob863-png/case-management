/**
 * osintClassifier.ts — LLM-powered auto-classification for OSINT/RSS feed items.
 *
 * Classifies incoming intelligence items into:
 *  - category (geopolitical, cyber, financial, physical, reputational, regulatory, environmental, insider)
 *  - severity (low, medium, high, critical)
 *  - workspace routing (razor, exec-protection, financial-intelligence, compliance, cyber-security, investigations, operations)
 *  - tags (array of relevant keywords for filtering)
 *
 * Designed to run inline during RSS ingestion (via classifyOsintEntry)
 * or in batch mode for re-classifying existing entries (via batchClassify).
 */
import { safeLLM } from "../llmCircuitBreaker";
import { rawExecute, rawQuery } from "../rawDb";
import { logger } from "../logger";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ClassificationResult {
  category: string;
  severity: string;
  workspace: string;
  confidence: number;
  reasoning: string;
  tags: string[];
}

// ─── Workspace Routing Map ───────────────────────────────────────────────────

const WORKSPACE_DESCRIPTIONS: Record<string, string> = {
  razor:
    "RAZOR Intelligence — real-time threat monitoring, geopolitical events, protests, civil unrest, natural disasters, terrorism, armed conflict, travel risk",
  "exec-protection":
    "Executive Protection — threats to named individuals, VIP security, stalking, doxxing, physical threats, online harassment targeting executives",
  "financial-intelligence":
    "Financial Intelligence — money laundering, sanctions evasion, fraud, cryptocurrency crime, MLRO concerns, suspicious transactions, financial crime",
  compliance:
    "Compliance & Audit — regulatory changes, sanctions updates, data protection (GDPR/CCPA), ISO standards, audit findings, policy violations",
  "cyber-security":
    "Cyber Security — data breaches, malware, ransomware, phishing, vulnerability disclosures, APT activity, DDoS, supply chain attacks",
  investigations:
    "Investigations — due diligence, background checks, corporate fraud, insider threats, whistleblower reports, evidence of misconduct",
  operations:
    "Operations — business continuity, supply chain disruption, infrastructure outages, workforce issues, operational risk",
};

const VALID_CATEGORIES = [
  "geopolitical",
  "cyber",
  "financial",
  "physical",
  "reputational",
  "regulatory",
  "environmental",
  "insider",
] as const;

const VALID_SEVERITIES = ["low", "medium", "high", "critical"] as const;
const VALID_WORKSPACES = Object.keys(WORKSPACE_DESCRIPTIONS);

// ─── Classification Prompt ───────────────────────────────────────────────────

function buildClassificationPrompt(): string {
  const workspaceList = Object.entries(WORKSPACE_DESCRIPTIONS)
    .map(([key, desc]) => `  - "${key}": ${desc}`)
    .join("\n");

  return `You are an intelligence analyst at a corporate security operations centre. Classify the given OSINT item.

CATEGORIES (pick exactly one):
  geopolitical, cyber, financial, physical, reputational, regulatory, environmental, insider

SEVERITY (pick exactly one):
  low — informational, no immediate action needed
  medium — notable, monitor closely
  high — significant threat, requires attention within hours
  critical — immediate action required, potential harm imminent

WORKSPACE ROUTING (pick the single best-fit workspace):
${workspaceList}

TAGS: provide 2-5 short keyword tags for filtering (e.g. "ransomware", "sanctions", "protest", "data-breach").

Return ONLY valid JSON matching this schema exactly.`;
}

// ─── Core Classification Function ────────────────────────────────────────────

export async function classifyOsintEntry(
  title: string,
  summary: string,
  monitorId: string,
  region?: string,
  source?: string,
): Promise<ClassificationResult> {
  try {
    const resp = await safeLLM({
      messages: [
        { role: "system", content: buildClassificationPrompt() },
        {
          role: "user",
          content: `Classify this intelligence item:\n\nTitle: ${title}\nSummary: ${(summary ?? "").slice(0, 600)}\nMonitor: ${monitorId}\nRegion: ${region ?? "GLOBAL"}\nSource: ${source ?? "Unknown"}\n\nReturn JSON with fields: category, severity, workspace, confidence (0-100), reasoning (one sentence), tags (array of strings).`,
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "osint_classification",
          strict: true,
          schema: {
            type: "object",
            properties: {
              category: {
                type: "string",
                enum: [...VALID_CATEGORIES],
              },
              severity: {
                type: "string",
                enum: [...VALID_SEVERITIES],
              },
              workspace: {
                type: "string",
                enum: VALID_WORKSPACES,
              },
              confidence: { type: "integer" },
              reasoning: { type: "string" },
              tags: {
                type: "array",
                items: { type: "string" },
              },
            },
            required: [
              "category",
              "severity",
              "workspace",
              "confidence",
              "reasoning",
              "tags",
            ],
            additionalProperties: false,
          },
        },
      },
    });

    const raw = (resp.choices?.[0]?.message?.content ?? "{}") as string;
    const parsed = JSON.parse(raw);

    // Validate and sanitise
    const category = VALID_CATEGORIES.includes(parsed.category)
      ? parsed.category
      : fallbackCategory(monitorId);
    const severity = VALID_SEVERITIES.includes(parsed.severity)
      ? parsed.severity
      : "medium";
    const workspace = VALID_WORKSPACES.includes(parsed.workspace)
      ? parsed.workspace
      : fallbackWorkspace(monitorId);
    const confidence = Math.max(0, Math.min(100, parsed.confidence ?? 70));
    const reasoning =
      typeof parsed.reasoning === "string"
        ? parsed.reasoning.slice(0, 500)
        : "Auto-classified by AI";
    const tags = Array.isArray(parsed.tags)
      ? parsed.tags.filter((t: unknown) => typeof t === "string").slice(0, 8)
      : [];

    return { category, severity, workspace, confidence, reasoning, tags };
  } catch (err) {
    logger.error({ err: err }, "[OSINT Classifier] LLM classification failed:");
    // Deterministic fallback based on monitor ID
    return {
      category: fallbackCategory(monitorId),
      severity: "medium",
      workspace: fallbackWorkspace(monitorId),
      confidence: 30,
      reasoning: "Fallback classification — LLM unavailable",
      tags: [monitorId],
    };
  }
}

// ─── Fallback Heuristics ─────────────────────────────────────────────────────

function fallbackCategory(monitorId: string): string {
  const map: Record<string, string> = {
    cyber: "cyber",
    protest: "physical",
    worldleaders: "geopolitical",
    elections: "geopolitical",
    naval: "geopolitical",
    idc: "cyber",
    insider: "insider",
    financial: "financial",
    sanctions: "regulatory",
    fraud: "financial",
    exec: "physical",
  };
  for (const [key, cat] of Object.entries(map)) {
    if (monitorId.toLowerCase().includes(key)) return cat;
  }
  return "geopolitical";
}

function fallbackWorkspace(monitorId: string): string {
  const map: Record<string, string> = {
    cyber: "cyber-security",
    insider: "investigations",
    financial: "financial-intelligence",
    fraud: "financial-intelligence",
    sanctions: "compliance",
    exec: "exec-protection",
    protest: "razor",
    worldleaders: "razor",
    elections: "razor",
    naval: "razor",
    idc: "operations",
  };
  for (const [key, ws] of Object.entries(map)) {
    if (monitorId.toLowerCase().includes(key)) return ws;
  }
  return "razor";
}

// ─── Persist Classification ──────────────────────────────────────────────────

export async function persistClassification(
  entryId: number,
  result: ClassificationResult,
): Promise<void> {
  await rawExecute(
    `UPDATE razor_osint_entries 
     SET ai_category = ?, ai_severity = ?, ai_confidence = ?, ai_reasoning = ?, 
         ai_workspace = ?, ai_tags = ?, classified_at = ?,
         category = COALESCE(category, ?), severity = ?
     WHERE id = ?`,
    [
      result.category,
      result.severity,
      result.confidence,
      result.reasoning,
      result.workspace,
      JSON.stringify(result.tags),
      Date.now(),
      result.category,           // also set the legacy category if null
      result.severity as any,    // update severity to AI-determined value
      entryId,
    ],
  );
}

// ─── Batch Re-Classify ───────────────────────────────────────────────────────

export async function batchClassify(
  limit: number = 50,
): Promise<{ classified: number; errors: number }> {
  const rows = (await rawQuery(
    `SELECT id, title, summary, monitor_id, region, source 
     FROM razor_osint_entries 
     WHERE classified_at IS NULL 
     ORDER BY created_at DESC 
     LIMIT ?`,
    [limit],
  )) as any[];

  let classified = 0;
  let errors = 0;

  for (const row of rows) {
    try {
      const result = await classifyOsintEntry(
        row.title,
        row.summary ?? "",
        row.monitor_id,
        row.region,
        row.source,
      );
      await persistClassification(row.id, result);
      classified++;
    } catch {
      errors++;
    }
  }

  return { classified, errors };
}

// ─── Stats ───────────────────────────────────────────────────────────────────

export async function getClassificationStats(): Promise<{
  total: number;
  classified: number;
  unclassified: number;
  byCategory: Record<string, number>;
  byWorkspace: Record<string, number>;
  bySeverity: Record<string, number>;
  avgConfidence: number;
}> {
  const [totalRows] = (await rawQuery(
    "SELECT COUNT(*) as cnt FROM razor_osint_entries",
  )) as any[];
  const [classifiedRows] = (await rawQuery(
    "SELECT COUNT(*) as cnt FROM razor_osint_entries WHERE classified_at IS NOT NULL",
  )) as any[];

  const catRows = (await rawQuery(
    "SELECT ai_category as cat, COUNT(*) as cnt FROM razor_osint_entries WHERE ai_category IS NOT NULL GROUP BY ai_category",
  )) as any[];
  const wsRows = (await rawQuery(
    "SELECT ai_workspace as ws, COUNT(*) as cnt FROM razor_osint_entries WHERE ai_workspace IS NOT NULL GROUP BY ai_workspace",
  )) as any[];
  const sevRows = (await rawQuery(
    "SELECT ai_severity as sev, COUNT(*) as cnt FROM razor_osint_entries WHERE ai_severity IS NOT NULL GROUP BY ai_severity",
  )) as any[];
  const [avgRow] = (await rawQuery(
    "SELECT AVG(ai_confidence) as avg_conf FROM razor_osint_entries WHERE ai_confidence IS NOT NULL",
  )) as any[];

  const total = Number(totalRows?.cnt ?? 0);
  const classified = Number(classifiedRows?.cnt ?? 0);

  return {
    total,
    classified,
    unclassified: total - classified,
    byCategory: Object.fromEntries(catRows.map((r: any) => [r.cat, Number(r.cnt)])),
    byWorkspace: Object.fromEntries(wsRows.map((r: any) => [r.ws, Number(r.cnt)])),
    bySeverity: Object.fromEntries(sevRows.map((r: any) => [r.sev, Number(r.cnt)])),
    avgConfidence: Number(avgRow?.avg_conf ?? 0),
  };
}
