/**
 * Digital Footprint Scanner Router
 * AI-powered username/platform search for Online Risk Profiles
 * Inspired by sherlock, MOSAIC, osint-skill
 * Self-contained — no external dependencies
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { TRPCError } from "@trpc/server";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { checkHibpBreaches, getSecurityTrailsDns, searchIntelligenceX, searchCensys } from "../services/publicApis";

// Platform categories for structured scanning
const PLATFORM_CATEGORIES = {
  social_media: [
    "Facebook", "Instagram", "Twitter/X", "LinkedIn", "TikTok", "Snapchat",
    "Reddit", "Pinterest", "YouTube", "Tumblr", "Mastodon", "Threads",
  ],
  professional: [
    "LinkedIn", "GitHub", "GitLab", "Stack Overflow", "AngelList", "Crunchbase",
    "Glassdoor", "Indeed", "ResearchGate", "ORCID", "Medium", "Substack",
  ],
  messaging: [
    "Telegram", "Discord", "Signal", "WhatsApp", "Slack",
  ],
  forums: [
    "Reddit", "Quora", "Hacker News", "4chan", "Stack Exchange",
  ],
  media: [
    "YouTube", "Vimeo", "SoundCloud", "Spotify", "Twitch", "Flickr", "DeviantArt",
  ],
  crypto: [
    "Bitcointalk", "Etherscan", "OpenSea", "CoinGecko", "CoinMarketCap",
  ],
  dark_web: [
    "Tor Hidden Services", "Paste Sites", "Dark Web Forums",
  ],
  data_brokers: [
    "Spokeo", "BeenVerified", "Whitepages", "Pipl", "ThatsThem",
  ],
};

export const digitalFootprintRouter = router({
  /**
   * Scan for digital footprint of a subject
   * Uses AI to generate a comprehensive digital presence assessment
   */
  scan: protectedProcedure
    .input(z.object({
      subjectName: z.string().min(1).max(500),
      usernames: z.array(z.string().max(100)).optional(),
      emailAddresses: z.array(z.string().max(320)).optional(),
      phoneNumbers: z.array(z.string().max(30)).optional(),
      categories: z.array(z.enum([
        "social_media", "professional", "messaging", "forums",
        "media", "crypto", "dark_web", "data_brokers"
      ])).optional(),
      gdprConsent: z.boolean(),
    }))
    .mutation(async ({ input, ctx }) => {
      if (!input.gdprConsent) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "GDPR consent is required before running a digital footprint scan.",
        });
      }

      const selectedCategories = input.categories || ["social_media", "professional", "forums", "media"];
      const platforms = selectedCategories.flatMap(
        cat => PLATFORM_CATEGORIES[cat] || []
      );
      const uniquePlatforms = Array.from(new Set(platforms));

      const prompt = `You are a senior OSINT analyst conducting a digital footprint assessment. Based on the subject details below, generate a structured digital presence report.

Subject: ${input.subjectName}
${input.usernames?.length ? `Known Usernames: ${input.usernames.join(", ")}` : ""}
${input.emailAddresses?.length ? `Email Addresses: ${input.emailAddresses.join(", ")}` : ""}
${input.phoneNumbers?.length ? `Phone Numbers: ${input.phoneNumbers.join(", ")}` : ""}

Platforms to assess: ${uniquePlatforms.join(", ")}

For each platform where the subject could plausibly have a presence, assess:
- Likelihood of presence (high/medium/low/none)
- Potential username patterns
- Type of information typically exposed
- Risk level for the subject

Return a JSON object with this structure:
{
  "subjectName": "Name",
  "overallRiskScore": 1-10,
  "overallRiskLevel": "Critical/High/Medium/Low",
  "digitalExposureSummary": "2-3 sentence summary",
  "platformResults": [
    {
      "platform": "Platform name",
      "category": "social_media|professional|etc",
      "likelihood": "high|medium|low|none",
      "potentialUsernames": ["possible usernames"],
      "exposureType": "What info might be exposed",
      "riskLevel": "high|medium|low",
      "notes": "Additional context"
    }
  ],
  "usernamePatterns": ["Common patterns found"],
  "dataExposureRisks": [
    {
      "risk": "Description of risk",
      "severity": "critical|high|medium|low",
      "mitigation": "Recommended action"
    }
  ],
  "recommendations": ["Actionable recommendations for the subject or team"]
}`;

      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "You are an OSINT analyst. Return ONLY valid JSON, no markdown." },
            { role: "user", content: prompt },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "digital_footprint",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  subjectName: { type: "string" },
                  overallRiskScore: { type: "number" },
                  overallRiskLevel: { type: "string" },
                  digitalExposureSummary: { type: "string" },
                  platformResults: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        platform: { type: "string" },
                        category: { type: "string" },
                        likelihood: { type: "string" },
                        potentialUsernames: { type: "array", items: { type: "string" } },
                        exposureType: { type: "string" },
                        riskLevel: { type: "string" },
                        notes: { type: "string" },
                      },
                      required: ["platform", "category", "likelihood", "potentialUsernames", "exposureType", "riskLevel", "notes"],
                      additionalProperties: false,
                    },
                  },
                  usernamePatterns: { type: "array", items: { type: "string" } },
                  dataExposureRisks: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        risk: { type: "string" },
                        severity: { type: "string" },
                        mitigation: { type: "string" },
                      },
                      required: ["risk", "severity", "mitigation"],
                      additionalProperties: false,
                    },
                  },
                  recommendations: { type: "array", items: { type: "string" } },
                },
                required: [
                  "subjectName", "overallRiskScore", "overallRiskLevel",
                  "digitalExposureSummary", "platformResults", "usernamePatterns",
                  "dataExposureRisks", "recommendations"
                ],
                additionalProperties: false,
              },
            },
          },
        });

        const rawContent = response.choices?.[0]?.message?.content;
        if (!rawContent) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "No response from AI" });
        const content = typeof rawContent === "string" ? rawContent : JSON.stringify(rawContent);
        const result = JSON.parse(content);

        // Store the scan for audit trail
        try {
          await rawExecute(
            `INSERT INTO digital_footprint_scans (subject_name, scan_json, risk_score, risk_level, scanned_by, created_at)
             VALUES (?, ?, ?, ?, ?, NOW())`,
            [input.subjectName, JSON.stringify(result), result.overallRiskScore, result.overallRiskLevel, ctx.user.openId]
          );
        } catch { /* table may not exist — non-blocking */ }

        return result;
      } catch (err: any) {
        if (err instanceof TRPCError) throw err;
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: `Scan failed: ${err.message}` });
      }
    }),

  /** List previous scans */
  history: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(100).optional() }))
    .query(async () => {
      try {
        return await rawQuery(
          `SELECT id, searchQuery AS subject_name, 0 AS risk_score, 'low' AS risk_level, scannedBy AS scanned_by, createdAt AS created_at
           FROM digital_footprint_scans ORDER BY createdAt DESC LIMIT 20`
        );
      } catch {
        return [];
      }
    }),

  /** Get platform categories */
  getCategories: protectedProcedure.query(() => {
    return Object.entries(PLATFORM_CATEGORIES).map(([key, platforms]) => ({
      key,
      label: key.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()),
      platforms,
      count: platforms.length,
    }));
  }),

  // ─── Public API Enrichment ───────────────────────────────────────────────────

  /** HaveIBeenPwned — check email breaches */
  checkBreaches: protectedProcedure
    .input(z.object({ email: z.string().email().max(200) }))
    .mutation(async ({ input }) => checkHibpBreaches(input.email)),

  /** SecurityTrails — historical DNS records */
  getDnsHistory: protectedProcedure
    .input(z.object({ domain: z.string().min(1).max(200) }))
    .mutation(async ({ input }) => getSecurityTrailsDns(input.domain)),

  /** Intelligence X — darknet/leak search */
  searchDarknet: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(500) }))
    .mutation(async ({ input }) => searchIntelligenceX(input.query)),

  /** Censys — certificate and device search */
  searchCensys: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(500) }))
    .mutation(async ({ input }) => searchCensys(input.query)),
});
