/**
 * KYC / AML Intelligence Router
 * Handles KYC profile CRUD, AML search log, and AI-powered risk analysis
 */
import { z } from "zod";
import { getTenantId } from "../tenantScope";
import { router, protectedProcedure, tenantProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { invokeLLM } from "../_core/llm";
import { validatePhone, validatePhoneNumverify, lookupBin, checkDisposableEmail } from "../services/publicApis";

const PROFILE_TYPES = ["Individual", "Entity", "Trust", "Fund", "PEP", "Unknown"] as const;
const RISK_LEVELS = ["Low", "Medium", "High", "Critical"] as const;
const WORKFLOW_STATUSES = ["draft", "in_review", "approved", "escalated", "closed"] as const;

export const kycAmlRouter = router({
  // ─── KYC Profiles ──────────────────────────────────────────────────────────
  listProfiles: tenantProcedure
    .input(z.object({ search: z.string().optional(), status: z.string().optional() }))
    .query(async ({ input, ctx }) => {
      const tid = getTenantId(ctx as any);
      let sql = "SELECT * FROM kyc_profiles WHERE deletedAt IS NULL AND tenantId = ?";
      const params: any[] = [tid];
      if (input.search) {
        sql += " AND (subjectName LIKE ? OR profileRef LIKE ?)";
        params.push(`%${input.search}%`, `%${input.search}%`);
      }
      if (input.status) {
        sql += " AND workflowStatus = ?";
        params.push(input.status);
      }
      sql += " ORDER BY createdAt DESC LIMIT 100";
      return rawQuery(sql, params);
    }),

  getProfile: tenantProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const tid = getTenantId(ctx as any);
      const rows = await rawQuery("SELECT * FROM kyc_profiles WHERE id = ? AND deletedAt IS NULL AND tenantId = ?", [input.id, tid]);
      return (rows[0] as any) ?? null;
    }),

  saveProfile: tenantProcedure
    .input(z.object({
      id: z.number().int().positive().optional(),
      subjectName: z.string().min(1).max(512),
      subjectType: z.enum(PROFILE_TYPES).optional(),
      dateOfBirth: z.string().optional(), nationality: z.string().optional(),
      residenceCountry: z.string().optional(), occupation: z.string().optional(),
      employer: z.string().optional(), sourceOfWealth: z.string().optional(),
      sourceOfFunds: z.string().optional(), pepStatus: z.string().optional(),
      sanctionsHit: z.boolean().optional(), adverseMediaHit: z.boolean().optional(),
      overallRisk: z.enum(RISK_LEVELS).optional(), riskNarrative: z.string().optional(),
      amlRedFlags: z.string().optional(), socialMediaFindings: z.string().optional(),
      cryptoFindings: z.string().optional(), idDocuments: z.string().optional(),
      addresses: z.string().optional(), phoneNumbers: z.string().optional(),
      emailAddresses: z.string().optional(), workflowStatus: z.enum(WORKFLOW_STATUSES).optional(),
      assignedTo: z.string().optional(), notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, ...data } = input;
      const tenantId = getTenantId(ctx as any);
      const cleanData = Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined));
      if (id) {
        const fields = Object.keys(cleanData);
        if (fields.length === 0) return { id };
        const sets = fields.map(field => `${field} = ?`).join(", ");
        const result = await rawExecute(
          `UPDATE kyc_profiles SET ${sets} WHERE id = ? AND tenantId = ? AND deletedAt IS NULL`,
          [...Object.values(cleanData), id, tenantId]
        );
        if (!result.affectedRows) throw new Error("KYC profile not found.");
        return { id };
      }
      const ref = `KYC-${Date.now().toString(36).toUpperCase()}`;
      const fields = Object.keys(cleanData);
      const cols = ["tenantId", "profileRef", "createdBy", ...fields];
      const vals = [tenantId, ref, ctx.user?.name ?? "system", ...Object.values(cleanData)];
      const placeholders = cols.map(() => "?").join(", ");
      const result = await rawExecute(`INSERT INTO kyc_profiles (${cols.join(", ")}) VALUES (${placeholders})`, vals);
      return { id: result.insertId };
    }),

  deleteProfile: tenantProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input, ctx }) => {
      const tenantId = getTenantId(ctx as any);
      const result = await rawExecute(
        "UPDATE kyc_profiles SET deletedAt = NOW() WHERE id = ? AND tenantId = ? AND deletedAt IS NULL",
        [input.id, tenantId]
      );
      if (!result.affectedRows) throw new Error("KYC profile not found.");
      return { ok: true };
    }),
  // ─── AI Risk Analysis ───────────────────────────────────────────────────────
  analyseRisk: protectedProcedure
    .input(z.object({
      subjectName: z.string(),
      subjectType: z.string(),
      nationality: z.string().optional(),
      occupation: z.string().optional(),
      employer: z.string().optional(),
      sourceOfWealth: z.string().optional(),
      pepStatus: z.string().optional(),
      sanctionsHit: z.boolean().optional(),
      adverseMediaHit: z.boolean().optional(),
      notes: z.string().optional(),
      amlRedFlags: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const prompt = `You are a financial crime compliance analyst. Analyse the following KYC subject profile and provide a structured risk assessment.

Subject: ${input.subjectName}
Type: ${input.subjectType}
Nationality: ${input.nationality || "Unknown"}
Occupation: ${input.occupation || "Unknown"}
Employer: ${input.employer || "Unknown"}
Source of Wealth: ${input.sourceOfWealth || "Not stated"}
PEP Status: ${input.pepStatus || "None"}
Sanctions Hit: ${input.sanctionsHit ? "YES" : "No"}
Adverse Media Hit: ${input.adverseMediaHit ? "YES" : "No"}
Notes: ${input.notes || "None"}
Existing Red Flags: ${input.amlRedFlags || "None identified"}

Respond in JSON format with these exact fields:
{
  "riskRating": "Low|Medium|High|Critical",
  "riskNarrative": "2-3 sentence summary of risk assessment",
  "redFlags": [{"flag": "description", "severity": "Low|Medium|High", "notes": "explanation"}],
  "eddSteps": ["step 1", "step 2"],
  "typologies": ["typology name"]
}`;

      const response = await invokeLLM({
        messages: [
          { role: "system", content: "You are a financial crime compliance expert. Always respond in valid JSON only." },
          { role: "user", content: prompt },
        ],
      });

      const content = response.choices[0]?.message?.content;
      const text = typeof content === "string" ? content : JSON.stringify(content);
      try {
        return JSON.parse(text);
      } catch {
        return { riskRating: "Medium", riskNarrative: text, redFlags: [], eddSteps: [], typologies: [] };
      }
    }),

  // ─── AML Search Log ─────────────────────────────────────────────────────────
  logSearch: tenantProcedure
    .input(z.object({
      searchQuery: z.string().min(1),
      searchType: z.enum(["social_media", "crypto_wallet", "dark_web_adjacent", "sanctions", "pep", "adverse_media", "company_registry", "court_records", "phone", "email", "domain", "ip"]),
      platform: z.string().optional(),
      resultSummary: z.string().optional(),
      riskIndicators: z.string().optional(),
      linkedProfileId: z.number().optional(),
      gdprLawfulBasis: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const tenantId = getTenantId(ctx as any);
      if (input.linkedProfileId) {
        const profile = await rawQuery("SELECT id FROM kyc_profiles WHERE id = ? AND tenantId = ? AND deletedAt IS NULL", [input.linkedProfileId, tenantId]);
        if (!profile.length) throw new Error("KYC profile not found.");
      }
      await rawExecute(
        `INSERT INTO aml_search_log (tenantId, searchQuery, searchType, platform, resultSummary, riskIndicators, linkedProfileId, conductedBy, gdprLawfulBasis)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [tenantId, input.searchQuery, input.searchType, input.platform ?? null, input.resultSummary ?? null,
         input.riskIndicators ?? null, input.linkedProfileId ?? null,
         ctx.user?.name ?? "system", input.gdprLawfulBasis ?? "Legitimate Interest"]
      );
      return { ok: true };
    }),

  getSearchLog: tenantProcedure
    .input(z.object({ profileId: z.number().optional() }))
    .query(async ({ input, ctx }) => {
      const tenantId = getTenantId(ctx as any);
      if (input.profileId) {
        return rawQuery("SELECT * FROM aml_search_log WHERE linkedProfileId = ? AND tenantId = ? ORDER BY createdAt DESC LIMIT 50", [input.profileId, tenantId]);
      }
      return rawQuery("SELECT * FROM aml_search_log WHERE tenantId = ? ORDER BY createdAt DESC LIMIT 100", [tenantId]);
    }),

  // ─── Stats ──────────────────────────────────────────────────────────────────
  getStats: tenantProcedure.query(async ({ ctx }) => {
    const tid = getTenantId(ctx as any);
    const [total] = await rawQuery<any>("SELECT COUNT(*) as cnt FROM kyc_profiles WHERE deletedAt IS NULL AND tenantId = ?", [tid]);
    const [highRisk] = await rawQuery<any>("SELECT COUNT(*) as cnt FROM kyc_profiles WHERE overallRisk IN ('High','Critical') AND deletedAt IS NULL AND tenantId = ?", [tid]);
    const [peps] = await rawQuery<any>("SELECT COUNT(*) as cnt FROM kyc_profiles WHERE pepStatus != 'None' AND deletedAt IS NULL AND tenantId = ?", [tid]);
    const [sanctions] = await rawQuery<any>("SELECT COUNT(*) as cnt FROM kyc_profiles WHERE sanctionsHit = 1 AND deletedAt IS NULL AND tenantId = ?", [tid]);
    const [searches] = await rawQuery<any>("SELECT COUNT(*) as cnt FROM aml_search_log WHERE createdAt > DATE_SUB(NOW(), INTERVAL 30 DAY) AND tenantId = ?", [tid]);
    return {
      total: total?.cnt ?? 0,
      highRisk: highRisk?.cnt ?? 0,
      peps: peps?.cnt ?? 0,
      sanctions: sanctions?.cnt ?? 0,
      recentSearches: searches?.cnt ?? 0,
    };
  }),

  // ─── Public API Validation Tools ─────────────────────────────────────────

  /** Veriphone — phone number validation */
  validatePhone: protectedProcedure
    .input(z.object({ phone: z.string().min(5).max(20) }))
    .mutation(async ({ input }) => validatePhone(input.phone)),

  /** Numverify — alternative phone validation */
  validatePhoneAlt: protectedProcedure
    .input(z.object({ phone: z.string().min(5).max(20) }))
    .mutation(async ({ input }) => validatePhoneNumverify(input.phone)),

  /** Binlist — card BIN/IIN lookup */
  lookupBin: protectedProcedure
    .input(z.object({ bin: z.string().min(6).max(8) }))
    .mutation(async ({ input }) => lookupBin(input.bin)),

  /** Disify — disposable email detection */
  checkDisposableEmail: protectedProcedure
    .input(z.object({ email: z.string().max(200) }))
    .mutation(async ({ input }) => checkDisposableEmail(input.email)),
});
