/**
 * AI Writing Assistant — pluggable provider router
 *
 * Provides grammar, spelling, and sentence improvement for any text section.
 * Routes to whichever LLM provider the org has configured:
 *   - "builtin" (default) — uses the platform's invokeLLM helper
 *   - "openai" — direct OpenAI API call
 *   - "anthropic" — direct Anthropic API call
 *   - "azure" — Azure OpenAI endpoint
 *   - "custom" — any OpenAI-compatible endpoint
 *
 * Provider config is stored in the `ai_provider_config` table.
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { cleanAiWriting, auditText, type ContextProfile, type AuditMode } from "../services/aiWritingAudit";

// ─── System prompt for writing assistant ──────────────────────────────────────
const SYSTEM_PROMPT = `You are a professional writing assistant for investigation reports and compliance documents.

Your task is to improve the provided text by:
1. Fixing grammar and spelling errors
2. Improving sentence structure and clarity
3. Making the language more professional and precise
4. Maintaining the original meaning and factual content exactly
5. Keeping the same tone (formal/investigative)
6. Preserving all names, dates, numbers, and specific details unchanged
7. Using British English spelling conventions (e.g. "organisation" not "organization")

CRITICAL RULES:
- NEVER change factual content, names, dates, amounts, or reference numbers
- NEVER add information that was not in the original text
- NEVER remove substantive content — only improve how it is expressed
- If the text is already well-written, return it with minimal changes
- Return ONLY the improved text, no explanations or commentary`;

// ─── Provider abstraction ─────────────────────────────────────────────────────
interface ProviderConfig {
  provider: string;
  apiKey?: string;
  apiUrl?: string;
  model?: string;
}

async function getProviderConfig(): Promise<ProviderConfig> {
  try {
    const rows = await rawQuery(
      `SELECT config_json FROM ai_provider_config ORDER BY updated_at DESC LIMIT 1`
    ) as any[];
    if (rows.length > 0 && rows[0].config_json) {
      return JSON.parse(rows[0].config_json);
    }
  } catch {
    // Table may not exist yet — use default
  }
  return { provider: "builtin" };
}

async function callProvider(config: ProviderConfig, systemPrompt: string, userPrompt: string): Promise<string> {
  // ── Built-in (default) ────────────────────────────────────────────────────
  if (config.provider === "builtin" || !config.provider) {
    const resp = await invokeLLM({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });
    const content = resp.choices?.[0]?.message?.content;
    return typeof content === "string" ? content.trim() : "";
  }

  // ── OpenAI / Azure / Custom (all OpenAI-compatible) ───────────────────────
  if (["openai", "azure", "custom"].includes(config.provider)) {
    const apiUrl = config.apiUrl || "https://api.openai.com/v1/chat/completions";
    const model = config.model || "gpt-4o-mini";
    const headers: Record<string, string> = {
      "content-type": "application/json",
    };

    if (config.provider === "azure") {
      headers["api-key"] = config.apiKey || "";
    } else {
      headers["authorization"] = `Bearer ${config.apiKey || ""}`;
    }

    const resp = await fetch(apiUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.3,
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: `${config.provider} API error: ${resp.status} — ${errText}` });
    }

    const data = await resp.json();
    return data.choices?.[0]?.message?.content?.trim() || "";
  }

  // ── Anthropic ─────────────────────────────────────────────────────────────
  if (config.provider === "anthropic") {
    const apiUrl = config.apiUrl || "https://api.anthropic.com/v1/messages";
    const model = config.model || "claude-sonnet-4-20250514";

    const resp = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": config.apiKey || "",
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: `Anthropic API error: ${resp.status} — ${errText}` });
    }

    const data = await resp.json();
    return data.content?.[0]?.text?.trim() || "";
  }

  throw new TRPCError({ code: "BAD_REQUEST", message: `Unknown AI provider: ${config.provider}` });
}

// ─── Ensure config table exists ───────────────────────────────────────────────
async function ensureConfigTable() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS ai_provider_config (
      id INT AUTO_INCREMENT PRIMARY KEY,
      config_json TEXT NOT NULL,
      updated_at BIGINT NOT NULL,
      updated_by VARCHAR(255)
    )
  `);
}

// ─── Router ───────────────────────────────────────────────────────────────────
export const aiWritingRouter = router({
  /**
   * Improve text — grammar, spelling, sentence structure
   */
  improve: protectedProcedure
    .input(z.object({
      text: z.string().min(1).max(50000),
      context: z.string().optional(),
      itemIndex: z.number().optional(),
    }))
    .mutation(async ({ input }) => {
      const config = await getProviderConfig();

      const contextHint = input.context
        ? `\n\nContext: This text is from a ${input.context} section of an investigation/compliance report.`
        : "";

      const userPrompt = `Please improve the following text:${contextHint}\n\n---\n${input.text}\n---`;

      const improved = await callProvider(config, SYSTEM_PROMPT, userPrompt);

      return {
        improved,
        provider: config.provider || "builtin",
        model: config.model || "default",
      };
    }),

  /**
   * Get current AI provider config
   */
  getConfig: protectedProcedure.query(async () => {
    await ensureConfigTable();
    return await getProviderConfig();
  }),

  /**
   * Save AI provider config
   */
  saveConfig: protectedProcedure
    .input(z.object({
      provider: z.enum(["builtin", "openai", "anthropic", "azure", "custom"]),
      apiKey: z.string().optional(),
      apiUrl: z.string().optional(),
      model: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      await ensureConfigTable();
      // Upsert — delete old, insert new
      await rawExecute(`DELETE FROM ai_provider_config`);
      await rawExecute(
        `INSERT INTO ai_provider_config (config_json, updated_at, updated_by) VALUES (?, ?, ?)`,
        [JSON.stringify(input), Date.now(), ctx.user?.name || "unknown"]
      );
      return { success: true };
    }),

  /**
   * Test the current AI provider config
   */
  testConfig: protectedProcedure.mutation(async () => {
    const config = await getProviderConfig();
    try {
      const result = await callProvider(
        config,
        "You are a test assistant.",
        "Reply with exactly: CONNECTION_OK"
      );
      return {
        success: result.includes("CONNECTION_OK"),
        provider: config.provider,
        response: result.substring(0, 100),
      };
    } catch (e: any) {
      return {
        success: false,
        provider: config.provider,
        error: e.message,
      };
    }
  }),

  /**
   * AI Draft Writer — generates a first draft for a report section
   * Uses case context + section title to produce relevant content
   */
  draftSection: protectedProcedure
    .input(z.object({
      sectionTitle: z.string(),
      sectionKey: z.string(),
      caseContext: z.string().optional(),
      existingContent: z.string().optional(),
      instructions: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const config = await getProviderConfig();
      const draftPrompt = `You are a senior intelligence analyst writing a section of an investigation report.

Section: ${input.sectionTitle}
Section Key: ${input.sectionKey}
${input.caseContext ? `\nCase Context:\n${input.caseContext}` : ""}
${input.existingContent ? `\nExisting content to expand/improve:\n${input.existingContent}` : ""}
${input.instructions ? `\nSpecific instructions: ${input.instructions}` : ""}

Write a professional, factual draft for this section. Use British English. Be concise but thorough.
If you don't have enough factual information, write placeholder text clearly marked with [PLACEHOLDER] tags.
Return ONLY the section content, no headers or explanations.`;

      const rawDraft = await callProvider(config, SYSTEM_PROMPT, draftPrompt);
      // Post-process: remove AI writing patterns
      const draft = await cleanAiWriting(rawDraft, "technical-blog");
      return { draft, provider: config.provider || "builtin" };
    }),

  /**
   * AI Summarise — condense text while preserving key facts
   */
  summarise: protectedProcedure
    .input(z.object({ text: z.string().min(1).max(50000), maxWords: z.number().optional() }))
    .mutation(async ({ input }) => {
      const config = await getProviderConfig();
      const limit = input.maxWords || 150;
      const prompt = `Summarise the following text in approximately ${limit} words. Preserve all key facts, names, dates, and findings. Use British English.\n\n${input.text}`;
      const summary = await callProvider(config, SYSTEM_PROMPT, prompt);
      return { summary, provider: config.provider || "builtin" };
    }),

  /**
   * On-demand AI Writing Audit — detect or rewrite AI patterns in any text
   */
  auditText: protectedProcedure
    .input(z.object({
      text: z.string().min(1).max(100000),
      mode: z.enum(["detect", "rewrite"]).default("rewrite"),
      profile: z.enum(["linkedin", "blog", "technical-blog", "investor-email", "docs", "casual"]).optional(),
    }))
    .mutation(async ({ input }) => {
      const result = await auditText(
        input.text,
        input.mode as AuditMode,
        input.profile as ContextProfile | undefined,
      );
      return result;
    }),

  /**
   * Get/set the auto-audit toggle — controls whether AI output is automatically cleaned
   */
  getAutoAuditEnabled: protectedProcedure
    .query(async ({ ctx }) => {
      const rows = await rawQueryScoped(
        `SELECT config_value FROM app_config WHERE config_key = 'ai_writing_audit_enabled' LIMIT 1`,
        [],
        ctx.user.tenantId ?? 1,
      ) as Array<{ config_value: string }>;
      return { enabled: rows.length > 0 ? rows[0].config_value === "true" : true };
    }),

  setAutoAuditEnabled: protectedProcedure
    .input(z.object({ enabled: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      const tenantId = ctx.user.tenantId ?? 1;
      // Upsert into app_config
      await rawExecuteScoped(
        `INSERT INTO app_config (config_key, config_value) VALUES ('ai_writing_audit_enabled', ?)
         ON DUPLICATE KEY UPDATE config_value = VALUES(config_value), updated_at = NOW()`,
        [input.enabled ? "true" : "false"],
        tenantId,
      );
      return { enabled: input.enabled };
    }),
});
