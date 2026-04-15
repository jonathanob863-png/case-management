/**
 * AI Discipline Framework
 * 
 * Inspired by Andrej Karpathy's observations on LLM coding pitfalls
 * (github.com/forrestchang/andrej-karpathy-skills) and adapted for
 * intelligence operations.
 *
 * Four principles:
 *   1. Think Before Acting   — State assumptions, surface tradeoffs
 *   2. Precision First       — Minimum output, no speculation
 *   3. Surgical Scope        — Only address what was asked
 *   4. Goal-Driven Execution — Define success criteria, verify
 *
 * Provides:
 *   - DISCIPLINE_SYSTEM_PROMPT — inject into any LLM call
 *   - wrapWithDiscipline()    — wraps invokeLLM with reasoning trace
 *   - parseReasoningTrace()   — extracts structured trace from AI response
 */

import { invokeLLM } from "../_core/llm";
import { rawExecute, rawQuery } from "../rawDb";

// ─── SYSTEM PROMPT ──────────────────────────────────────────────────────────

export const DISCIPLINE_SYSTEM_PROMPT = `
## AI Discipline Protocol (Karpathy-Inspired)

You MUST follow these four principles in every response:

### 1. Think Before Acting
- State your assumptions explicitly before proceeding.
- If the request is ambiguous, present 2-3 interpretations and ask which is intended.
- If a simpler approach exists, say so and explain the tradeoff.
- If something is unclear, name what is unclear and ask — do not guess silently.

### 2. Precision First
- Provide the minimum output that fully answers the request. No filler.
- Do not add speculative analysis, hypothetical scenarios, or "nice-to-have" extras.
- If you reference data, cite the source or note it as an assumption.
- Every claim must be verifiable or explicitly flagged as inference.

### 3. Surgical Scope
- Address only what was asked. Do not "improve" adjacent topics.
- If you notice something unrelated that may be important, mention it briefly at the end — do not act on it.
- Match the level of detail to the question: short question → concise answer.

### 4. Goal-Driven Execution
- Before starting, state the success criteria for this response.
- Structure multi-part answers as: Step → Verification Check.
- End with a confidence assessment: HIGH / MEDIUM / LOW with a one-line justification.

### Output Structure
When providing analysis or recommendations, use this format:

**Assumptions:** [list any assumptions made]
**Approach:** [brief description of method]
**Analysis:** [the actual content]
**Confidence:** [HIGH|MEDIUM|LOW] — [one-line justification]
**Verification:** [how the user can verify this output]
`.trim();

// ─── REASONING TRACE ────────────────────────────────────────────────────────

export interface ReasoningTrace {
  assumptions: string[];
  approach: string;
  confidence: "HIGH" | "MEDIUM" | "LOW" | "UNKNOWN";
  confidenceReason: string;
  verification: string;
  scope: string[];       // what was addressed
  outOfScope: string[];  // what was noticed but not acted on
}

/**
 * Parse a reasoning trace from an AI response that followed the discipline prompt.
 * Gracefully handles responses that don't follow the format.
 */
export function parseReasoningTrace(content: string): ReasoningTrace {
  const trace: ReasoningTrace = {
    assumptions: [],
    approach: "",
    confidence: "UNKNOWN",
    confidenceReason: "",
    verification: "",
    scope: [],
    outOfScope: [],
  };

  // Extract assumptions
  const assumptionsMatch = content.match(/\*\*Assumptions?:\*\*\s*([\s\S]*?)(?=\*\*(?:Approach|Analysis|Confidence|Verification))/i);
  if (assumptionsMatch) {
    trace.assumptions = assumptionsMatch[1]
      .split(/[\n\r]+/)
      .map(l => l.replace(/^[-•*]\s*/, "").trim())
      .filter(l => l.length > 0);
  }

  // Extract approach
  const approachMatch = content.match(/\*\*Approach:\*\*\s*([\s\S]*?)(?=\*\*(?:Analysis|Confidence|Verification))/i);
  if (approachMatch) {
    trace.approach = approachMatch[1].trim();
  }

  // Extract confidence
  const confMatch = content.match(/\*\*Confidence:\*\*\s*(HIGH|MEDIUM|LOW)\s*[-—]\s*(.*?)(?:\n|$)/i);
  if (confMatch) {
    trace.confidence = confMatch[1].toUpperCase() as "HIGH" | "MEDIUM" | "LOW";
    trace.confidenceReason = confMatch[2].trim();
  }

  // Extract verification
  const verifyMatch = content.match(/\*\*Verification:\*\*\s*([\s\S]*?)(?=\*\*|$)/i);
  if (verifyMatch) {
    trace.verification = verifyMatch[1].trim();
  }

  return trace;
}

// ─── DISCIPLINED LLM WRAPPER ────────────────────────────────────────────────

interface DisciplinedCallOptions {
  feature: string;           // e.g. "razor_classify", "case_analysis"
  userPrompt: string;
  systemContext?: string;    // additional system context (merged with discipline prompt)
  userId?: string;
  userName?: string;
  maxTokens?: number;
}

interface DisciplinedResult {
  content: string;
  trace: ReasoningTrace;
  raw: any;
}

/**
 * Wraps invokeLLM with the discipline system prompt and logs the reasoning trace.
 */
export async function disciplinedLLM(opts: DisciplinedCallOptions): Promise<DisciplinedResult> {
  const systemPrompt = opts.systemContext
    ? `${opts.systemContext}\n\n${DISCIPLINE_SYSTEM_PROMPT}`
    : DISCIPLINE_SYSTEM_PROMPT;

  const start = Date.now();
  let result: any;
  let content = "";
  let trace: ReasoningTrace;

  try {
    result = await invokeLLM({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: opts.userPrompt },
      ],
    });

    content = result?.choices?.[0]?.message?.content || "";
    trace = parseReasoningTrace(content);

    // Log the disciplined call
    const durationMs = Date.now() - start;
    await logDisciplinedCall({
      feature: opts.feature,
      userId: opts.userId || "system",
      userName: opts.userName || "System",
      confidence: trace.confidence,
      assumptionCount: trace.assumptions.length,
      hasVerification: trace.verification.length > 0,
      durationMs,
      status: "success",
    }).catch(() => {}); // non-blocking

    return { content, trace, raw: result };
  } catch (err: any) {
    const durationMs = Date.now() - start;
    await logDisciplinedCall({
      feature: opts.feature,
      userId: opts.userId || "system",
      userName: opts.userName || "System",
      confidence: "UNKNOWN",
      assumptionCount: 0,
      hasVerification: false,
      durationMs,
      status: "error",
      errorMessage: err.message,
    }).catch(() => {});

    throw err;
  }
}

// ─── AUDIT LOGGING ──────────────────────────────────────────────────────────

export async function ensureAiDisciplineTables() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS ai_discipline_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      feature VARCHAR(128) NOT NULL,
      userId VARCHAR(256) NOT NULL,
      userName VARCHAR(256),
      confidence ENUM('HIGH','MEDIUM','LOW','UNKNOWN') DEFAULT 'UNKNOWN',
      assumptionCount INT DEFAULT 0,
      hasVerification TINYINT(1) DEFAULT 0,
      durationMs INT DEFAULT 0,
      status VARCHAR(32) DEFAULT 'success',
      errorMessage TEXT,
      createdAt BIGINT NOT NULL,
      INDEX idx_feature (feature),
      INDEX idx_confidence (confidence),
      INDEX idx_created (createdAt)
    )
  `);
}

interface LogEntry {
  feature: string;
  userId: string;
  userName: string;
  confidence: string;
  assumptionCount: number;
  hasVerification: boolean;
  durationMs: number;
  status: string;
  errorMessage?: string;
}

async function logDisciplinedCall(entry: LogEntry) {
  await rawExecute(
    `INSERT INTO ai_discipline_logs (feature, userId, userName, confidence, assumptionCount, hasVerification, durationMs, status, errorMessage, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      entry.feature,
      entry.userId,
      entry.userName,
      entry.confidence,
      entry.assumptionCount,
      entry.hasVerification ? 1 : 0,
      entry.durationMs,
      entry.status,
      entry.errorMessage || null,
      Date.now(),
    ]
  );
}

// ─── DISCIPLINE ANALYTICS ───────────────────────────────────────────────────

export async function getDisciplineStats() {
  const [total] = await rawQuery("SELECT COUNT(*) as cnt FROM ai_discipline_logs") as any[];
  const [highConf] = await rawQuery("SELECT COUNT(*) as cnt FROM ai_discipline_logs WHERE confidence = 'HIGH'") as any[];
  const [medConf] = await rawQuery("SELECT COUNT(*) as cnt FROM ai_discipline_logs WHERE confidence = 'MEDIUM'") as any[];
  const [lowConf] = await rawQuery("SELECT COUNT(*) as cnt FROM ai_discipline_logs WHERE confidence = 'LOW'") as any[];
  const [withVerification] = await rawQuery("SELECT COUNT(*) as cnt FROM ai_discipline_logs WHERE hasVerification = 1") as any[];
  const [avgAssumptions] = await rawQuery("SELECT AVG(assumptionCount) as avg FROM ai_discipline_logs") as any[];
  const [avgDuration] = await rawQuery("SELECT AVG(durationMs) as avg FROM ai_discipline_logs") as any[];
  const [errorCount] = await rawQuery("SELECT COUNT(*) as cnt FROM ai_discipline_logs WHERE status = 'error'") as any[];

  const byFeature = await rawQuery(
    `SELECT feature, COUNT(*) as calls,
            SUM(confidence = 'HIGH') as highCount,
            SUM(confidence = 'MEDIUM') as medCount,
            SUM(confidence = 'LOW') as lowCount,
            AVG(assumptionCount) as avgAssumptions,
            AVG(durationMs) as avgDuration
     FROM ai_discipline_logs
     GROUP BY feature ORDER BY calls DESC`
  );

  // Trend: last 14 days
  const fourteenDaysAgo = Date.now() - 14 * 86400000;
  const dailyTrend = await rawQuery(
    `SELECT DATE(FROM_UNIXTIME(createdAt / 1000)) as day,
            COUNT(*) as calls,
            SUM(confidence = 'HIGH') as highCount,
            SUM(hasVerification = 1) as verifiedCount,
            AVG(assumptionCount) as avgAssumptions
     FROM ai_discipline_logs WHERE createdAt > ?
     GROUP BY day ORDER BY day`,
    [fourteenDaysAgo]
  );

  return {
    totalCalls: Number(total?.cnt || 0),
    confidenceBreakdown: {
      high: Number(highConf?.cnt || 0),
      medium: Number(medConf?.cnt || 0),
      low: Number(lowConf?.cnt || 0),
    },
    verificationRate: total?.cnt > 0
      ? Number(((withVerification?.cnt / total?.cnt) * 100).toFixed(1))
      : 0,
    avgAssumptionsPerCall: Number(Number(avgAssumptions?.avg || 0).toFixed(1)),
    avgDurationMs: Math.round(Number(avgDuration?.avg || 0)),
    errorRate: total?.cnt > 0
      ? Number(((errorCount?.cnt / total?.cnt) * 100).toFixed(1))
      : 0,
    byFeature,
    dailyTrend,
  };
}
