/**
 * Corporate Registry Lookup Router
 * AI-powered company profile generation for DDRS reports
 * Inspired by companies-house-mcp, uk-due-diligence-mcp, company-due-diligence-ai
 * Self-contained — no external API dependencies
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { rawQuery, rawExecute } from "../rawDb";
import { TRPCError } from "@trpc/server";
import { searchOpenCorporates, getEdgarFilings, getClearbitLogoUrl } from "../services/publicApis";
import { logger } from "../logger";

/**
 * Standalone corporate lookup function for use by auto-triggers.
 * Does NOT store the result — caller is responsible for persistence.
 */
export async function runCorporateLookup(companyName: string, jurisdiction?: string): Promise<any | null> {
  try {
    const prompt = `You are a corporate intelligence analyst. Generate a comprehensive company profile for due diligence purposes.\n\nCompany: ${companyName}\n${jurisdiction ? `Jurisdiction: ${jurisdiction}` : ""}\n\nReturn a JSON object with: companyName, tradingNames, companyNumber, jurisdiction, status, incorporationDate, companyType, registeredAddress, industry, directors (array with name, role, appointedDate, nationality, otherDirectorships), personsOfSignificantControl (array with name, natureOfControl, shareholding), financialSummary (lastFiledAccounts, revenue, employees, netAssets), filingHistory (array with date, type, description), riskIndicators (array of strings), relatedEntities (array with name, relationship), summary.`;
    const response = await invokeLLM({
      messages: [
        { role: "system", content: "You are a corporate registry analyst. Return ONLY valid JSON, no markdown." },
        { role: "user", content: prompt },
      ],
    });
    const rawContent = response.choices?.[0]?.message?.content;
    if (!rawContent) return null;
    const content = typeof rawContent === "string" ? rawContent : JSON.stringify(rawContent);
    // Try to parse, stripping markdown fences if present
    const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    return JSON.parse(cleaned);
  } catch (err) {
    logger.error({ err: err }, '[runCorporateLookup Error]');
    return null;
  }
}

export const corporateRegistryRouter = router({
  /**
   * AI-powered company lookup — generates a structured corporate profile
   * using LLM knowledge. Returns directors, PSC, filings summary, financials.
   */
  lookup: protectedProcedure
    .input(z.object({
      companyName: z.string().min(1).max(500),
      jurisdiction: z.string().max(100).optional(),
      companyNumber: z.string().max(100).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const prompt = `You are a corporate intelligence analyst. Generate a comprehensive company profile for due diligence purposes.

	Company: ${input.companyName}
	${input.jurisdiction ? `Jurisdiction: ${input.jurisdiction}` : ""}
	${input.companyNumber ? `Company Number: ${input.companyNumber}` : ""}
	
	Return a JSON object with the following structure. Use your knowledge to provide realistic, accurate information where available. If information is unknown, use null.
	
	{
	  "companyName": "Full registered name",
	  "tradingNames": ["Any trading names"],
	  "companyNumber": "Registration number if known",
	  "jurisdiction": "Country/state of incorporation",
	  "status": "Active/Dissolved/Dormant",
	  "incorporationDate": "YYYY-MM-DD or null",
	  "companyType": "Private Limited/PLC/LLC etc",
	  "registeredAddress": "Full address",
	  "industry": "Primary industry/SIC code description",
	  "directors": [
	    {
	      "name": "Director name",
	      "role": "Director/Secretary/CEO",
	      "appointedDate": "YYYY-MM-DD or null",
	      "nationality": "Nationality",
	      "otherDirectorships": 0
	    }
	  ],
	  "personsOfSignificantControl": [
	    {
	      "name": "PSC name",
	      "natureOfControl": "Ownership description",
	      "shareholding": "Percentage or range"
	    }
	  ],
	  "financialSummary": {
	    "lastFiledAccounts": "YYYY-MM-DD or null",
	    "revenue": "Approximate or null",
	    "employees": "Number or range",
	    "netAssets": "Value or null"
	  },
	  "filingHistory": [
	    {
	      "date": "YYYY-MM-DD",
	      "type": "Filing type",
	      "description": "Brief description"
	    }
	  ],
	  "riskIndicators": [
	    "Any risk flags e.g. recent director changes, dormant periods, adverse media"
	  ],
	  "relatedEntities": [
	    {
	      "name": "Related company name",
	      "relationship": "Parent/Subsidiary/Associated"
	    }
	  ],
	  "summary": "2-3 sentence executive summary of the company for due diligence purposes"
	}`;

      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "You are a corporate registry analyst. Return ONLY valid JSON, no markdown." },
            { role: "user", content: prompt },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "company_profile",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  companyName: { type: "string" },
                  tradingNames: { type: "array", items: { type: "string" } },
                  companyNumber: { type: ["string", "null"] },
                  jurisdiction: { type: "string" },
                  status: { type: "string" },
                  incorporationDate: { type: ["string", "null"] },
                  companyType: { type: "string" },
                  registeredAddress: { type: ["string", "null"] },
                  industry: { type: ["string", "null"] },
                  directors: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        name: { type: "string" },
                        role: { type: "string" },
                        appointedDate: { type: ["string", "null"] },
                        nationality: { type: ["string", "null"] },
                        otherDirectorships: { type: "number" },
                      },
                      required: ["name", "role", "appointedDate", "nationality", "otherDirectorships"],
                      additionalProperties: false,
                    },
                  },
                  personsOfSignificantControl: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        name: { type: "string" },
                        natureOfControl: { type: "string" },
                        shareholding: { type: ["string", "null"] },
                      },
                      required: ["name", "natureOfControl", "shareholding"],
                      additionalProperties: false,
                    },
                  },
                  financialSummary: {
                    type: "object",
                    properties: {
                      lastFiledAccounts: { type: ["string", "null"] },
                      revenue: { type: ["string", "null"] },
                      employees: { type: ["string", "null"] },
                      netAssets: { type: ["string", "null"] },
                    },
                    required: ["lastFiledAccounts", "revenue", "employees", "netAssets"],
                    additionalProperties: false,
                  },
                  filingHistory: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        date: { type: "string" },
                        type: { type: "string" },
                        description: { type: "string" },
                      },
                      required: ["date", "type", "description"],
                      additionalProperties: false,
                    },
                  },
                  riskIndicators: { type: "array", items: { type: "string" } },
                  relatedEntities: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        name: { type: "string" },
                        relationship: { type: "string" },
                      },
                      required: ["name", "relationship"],
                      additionalProperties: false,
                    },
                  },
                  summary: { type: "string" },
                },
                required: [
                  "companyName", "tradingNames", "companyNumber", "jurisdiction",
                  "status", "incorporationDate", "companyType", "registeredAddress",
                  "industry", "directors", "personsOfSignificantControl",
                  "financialSummary", "filingHistory", "riskIndicators",
                  "relatedEntities", "summary"
                ],
                additionalProperties: false,
              },
            },
          },
        });

        const rawContent = response.choices?.[0]?.message?.content;
        if (!rawContent) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "No response from AI" });
        const content = typeof rawContent === "string" ? rawContent : JSON.stringify(rawContent);
        const profile = JSON.parse(content);

        // Store the lookup in DB for audit trail
        await rawExecute(
          `INSERT INTO corporate_lookups (company_name, jurisdiction, company_number, profile_json, looked_up_by, created_at)
           VALUES (?, ?, ?, ?, ?, NOW())`,
          [
            input.companyName,
            input.jurisdiction || null,
            input.companyNumber || null,
            JSON.stringify(profile),
            ctx.user.openId,
          ]
        );

        return profile;
      } catch (err: any) {
        if (err instanceof TRPCError) throw err;
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: `Lookup failed: ${err.message}` });
      }
    }),

  /** List previous lookups */
  history: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(100).optional() }))
    .query(async ({ input, ctx }) => {
      const rows = await rawQuery(
        `SELECT id, company_name, jurisdiction, company_number, looked_up_by, created_at
         FROM corporate_lookups ORDER BY created_at DESC LIMIT ?`,
        [input.limit || 20]
      ) as any[];
      return rows;
    }),

  /** Get a specific lookup result */
  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery(
        "SELECT * FROM corporate_lookups WHERE id = ? LIMIT 1",
        [input.id]
      ) as any[];
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Lookup not found" });
      const row = rows[0];
      return {
        ...row,
        profile: row.profile_json ? JSON.parse(row.profile_json) : null,
      };
    }),

  // ─── Public API Integrations ─────────────────────────────────────────────────

  /** Search OpenCorporates — 140+ jurisdictions */
  searchOpenCorporates: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(200), jurisdictionCode: z.string().optional() }))
    .mutation(async ({ input }) => searchOpenCorporates(input.query, input.jurisdictionCode)),

  /** SEC EDGAR filings by CIK */
  getEdgarFilings: protectedProcedure
    .input(z.object({ cik: z.string().min(1).max(20), formType: z.string().optional() }))
    .mutation(async ({ input }) => getEdgarFilings(input.cik, input.formType)),

  /** Clearbit company logo URL */
  getClearbitLogo: protectedProcedure
    .input(z.object({ domain: z.string().min(1).max(200), size: z.number().optional() }))
    .query(({ input }) => ({ url: getClearbitLogoUrl(input.domain, input.size) })),
});
