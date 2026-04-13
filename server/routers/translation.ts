/**
 * Translation Router — AI-powered content translation via LLM
 */
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { translateText as libreTranslate } from "../services/publicApis";

const SUPPORTED_LANGS: Record<string, string> = {
  en: "English",
  es: "Spanish",
  fr: "French",
  de: "German",
  pt: "Portuguese",
  zh: "Chinese (Simplified)",
  ar: "Arabic",
};

export const translationRouter = router({
  /**
   * Translate a batch of text strings to the target language.
   * Accepts up to 50 strings at once to minimise round-trips.
   */
  translateBatch: protectedProcedure
    .input(z.object({
      texts: z.array(z.string().max(2000)).min(1).max(50),
      targetLang: z.string().min(2).max(5),
      sourceLang: z.string().min(2).max(5).default("en"),
    }))
    .mutation(async ({ input }) => {
      const targetName = SUPPORTED_LANGS[input.targetLang] ?? input.targetLang;
      const sourceName = SUPPORTED_LANGS[input.sourceLang] ?? input.sourceLang;

      // Build a numbered list for the LLM to translate
      const numberedTexts = input.texts.map((t, i) => `[${i}] ${t}`).join("\n");

      const resp = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a professional translator. Translate the following numbered text strings from ${sourceName} to ${targetName}. 
Maintain the exact same numbering format. Preserve any HTML tags, markdown, numbers, proper nouns, and technical terms.
Do NOT add explanations — only return the translated strings in the same numbered format.
If a string is already in the target language or is a proper noun/brand name, return it unchanged.

Output format (one per line):
[0] translated text
[1] translated text
...`
          },
          {
            role: "user",
            content: numberedTexts,
          }
        ],
      });

      const rawOutput = String(resp.choices?.[0]?.message?.content ?? "");

      // Parse the numbered output back into an array
      const translations: string[] = new Array(input.texts.length).fill("");
      const lines = rawOutput.split("\n");
      for (const line of lines) {
        const match = line.match(/^\[(\d+)\]\s*(.*)$/);
        if (match) {
          const idx = parseInt(match[1], 10);
          if (idx >= 0 && idx < input.texts.length) {
            translations[idx] = match[2].trim();
          }
        }
      }

      // Fill any missing translations with originals
      for (let i = 0; i < translations.length; i++) {
        if (!translations[i]) translations[i] = input.texts[i];
      }

      return { translations, targetLang: input.targetLang };
    }),

  /** LibreTranslate — free fallback translation for single texts */
  translateSingle: protectedProcedure
    .input(z.object({ text: z.string().min(1).max(5000), sourceLang: z.string(), targetLang: z.string() }))
    .mutation(async ({ input }) => libreTranslate(input.text, input.sourceLang, input.targetLang)),
});
