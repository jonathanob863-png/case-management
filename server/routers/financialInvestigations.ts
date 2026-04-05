import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { logMlroDecision, logDataExport } from "../siemLogger";

async function getConn() {
  const mysql = await import('mysql2/promise');
  return mysql.createConnection(process.env.DATABASE_URL!);
}

/** Execute a callback with a DB connection; always closes the connection. */
async function withConn<T>(fn: (conn: Awaited<ReturnType<typeof getConn>>) => Promise<T>): Promise<T> {
  const conn = await getConn();
  try {
    return await fn(conn);
  } finally {
    await conn.end().catch(() => {});
  }
}

// ─── Levenshtein distance for fuzzy name matching ───────────────────────────
function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

// Normalise name for comparison
function normaliseName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
}

// Similarity score 0-100
function nameSimilarity(a: string, b: string): number {
  const na = normaliseName(a);
  const nb = normaliseName(b);
  if (na === nb) return 100;
  const maxLen = Math.max(na.length, nb.length);
  if (maxLen === 0) return 100;
  const dist = levenshtein(na, nb);
  return Math.round((1 - dist / maxLen) * 100);
}

// Phonetic encoding (simplified Soundex)
function soundex(name: string): string {
  const s = normaliseName(name).replace(/\s/g, "");
  if (!s) return "";
  const codes: Record<string, string> = {
    b: "1", f: "1", p: "1", v: "1",
    c: "2", g: "2", j: "2", k: "2", q: "2", s: "2", x: "2", z: "2",
    d: "3", t: "3",
    l: "4",
    m: "5", n: "5",
    r: "6",
  };
  let result = s[0].toUpperCase();
  let prev = codes[s[0]] ?? "0";
  for (let i = 1; i < s.length && result.length < 4; i++) {
    const code = codes[s[i]] ?? "0";
    if (code !== "0" && code !== prev) result += code;
    prev = code;
  }
  return result.padEnd(4, "0");
}

// ─── Risk scoring model ──────────────────────────────────────────────────────
function calculateRiskScore(params: {
  pepMatch: boolean;
  sanctionsMatch: boolean;
  adverseMedia: boolean;
  subjectType: string;
  reportType: string;
  highRiskCountry: boolean;
  screeningHits: number;
}): { score: number; rating: "low" | "medium" | "high" | "critical" } {
  let score = 0;

  // PEP match: +40 critical factor
  if (params.pepMatch) score += 40;
  // Sanctions match: +50 critical factor
  if (params.sanctionsMatch) score += 50;
  // Adverse media: +20
  if (params.adverseMedia) score += 20;
  // High-risk country: +15
  if (params.highRiskCountry) score += 15;
  // Multiple screening hits: +5 per additional hit
  score += Math.min(params.screeningHits * 5, 25);
  // Enhanced due diligence type: baseline +10
  if (params.reportType === "enhanced") score += 10;
  // Entity/organisation: slightly higher baseline
  if (params.subjectType !== "individual") score += 5;

  score = Math.min(score, 100);

  let rating: "low" | "medium" | "high" | "critical";
  if (score >= 70) rating = "critical";
  else if (score >= 45) rating = "high";
  else if (score >= 20) rating = "medium";
  else rating = "low";

  return { score, rating };
}

// ─── High-risk countries list (FATF grey/black list + known high-risk) ───────
const HIGH_RISK_COUNTRIES = new Set([
  "afghanistan", "myanmar", "north korea", "iran", "russia", "belarus",
  "cuba", "syria", "venezuela", "yemen", "somalia", "south sudan",
  "haiti", "mali", "burkina faso", "niger", "democratic republic of congo",
  "libya", "sudan", "eritrea", "laos", "cayman islands", "panama",
  "vanuatu", "barbados", "philippines", "pakistan", "nigeria", "kenya",
  "senegal", "tanzania", "mozambique", "ethiopia", "cambodia", "vietnam",
]);

function isHighRiskCountry(country: string | null | undefined): boolean {
  if (!country) return false;
  return HIGH_RISK_COUNTRIES.has(country.toLowerCase().trim());
}

// ─── Seed regulatory frameworks ──────────────────────────────────────────────
const REGULATORY_SEED = [
  // AML / KYC
  { framework_name: "EU 6AMLD", jurisdiction: "European Union", category: "aml", requirement: "Criminalise 22 predicate offences for money laundering; extend liability to legal persons; impose criminal penalties of minimum 4 years imprisonment.", priority: "critical", effective_date: "2021-06-03" },
  { framework_name: "EU 6AMLD", jurisdiction: "European Union", category: "aml", requirement: "Implement aiding and abetting provisions; ensure cross-border cooperation between Member States for joint investigations.", priority: "high", effective_date: "2021-06-03" },
  { framework_name: "FATF Recommendations", jurisdiction: "Global", category: "aml", requirement: "Recommendation 10: Customer Due Diligence — identify and verify customer identity using reliable, independent source documents.", priority: "critical", effective_date: "2012-02-16" },
  { framework_name: "FATF Recommendations", jurisdiction: "Global", category: "aml", requirement: "Recommendation 12: Politically Exposed Persons — apply enhanced due diligence measures to PEPs, including senior management approval and enhanced ongoing monitoring.", priority: "critical", effective_date: "2012-02-16" },
  { framework_name: "FATF Recommendations", jurisdiction: "Global", category: "aml", requirement: "Recommendation 20: Reporting of Suspicious Transactions — report to FIU when there are reasonable grounds to suspect funds are proceeds of crime.", priority: "critical", effective_date: "2012-02-16" },
  { framework_name: "UK MLR 2017", jurisdiction: "United Kingdom", category: "aml", requirement: "Regulation 28: Customer due diligence measures — verify identity before establishing business relationship or carrying out occasional transaction above €15,000.", priority: "critical", effective_date: "2017-06-26" },
  { framework_name: "UK MLR 2017", jurisdiction: "United Kingdom", category: "pep", requirement: "Regulation 35: Enhanced due diligence for PEPs — establish source of wealth and source of funds; obtain senior management approval; conduct enhanced ongoing monitoring.", priority: "critical", effective_date: "2017-06-26" },
  { framework_name: "FinCEN AML Programme Rule", jurisdiction: "United States", category: "aml", requirement: "Financial institutions must implement written AML programmes with internal controls, independent testing, designated compliance officer, and ongoing training.", priority: "critical", effective_date: "2002-04-24" },
  { framework_name: "Bank Secrecy Act (BSA)", jurisdiction: "United States", category: "reporting", requirement: "File Suspicious Activity Reports (SARs) within 30 days of detecting suspicious transactions; file Currency Transaction Reports (CTRs) for cash transactions over $10,000.", priority: "critical", effective_date: "1970-10-26" },
  // KYC
  { framework_name: "Basel KYC Guidelines", jurisdiction: "Global", category: "kyc", requirement: "Know Your Customer: establish customer acceptance policy, customer identification procedures, ongoing monitoring of high-risk accounts, and risk management.", priority: "high", effective_date: "2001-10-01" },
  { framework_name: "EU 5AMLD", jurisdiction: "European Union", category: "kyc", requirement: "Beneficial ownership registers must be publicly accessible; virtual asset service providers must register with national authorities.", priority: "high", effective_date: "2020-01-10" },
  // Sanctions
  { framework_name: "EU Sanctions Regulation", jurisdiction: "European Union", category: "sanctions", requirement: "Screen all counterparties against EU consolidated sanctions list; freeze assets and make funds unavailable to designated persons/entities.", priority: "critical", effective_date: "2012-03-18" },
  { framework_name: "OFAC SDN List Compliance", jurisdiction: "United States", category: "sanctions", requirement: "Screen against OFAC Specially Designated Nationals list; block transactions with SDN-listed parties; report blocked transactions within 10 business days.", priority: "critical", effective_date: "1994-01-01" },
  { framework_name: "UN Security Council Sanctions", jurisdiction: "Global", category: "sanctions", requirement: "Implement asset freezes, travel bans, and arms embargoes as mandated by UN Security Council resolutions; report compliance to relevant UN committees.", priority: "critical", effective_date: "1945-06-26" },
  { framework_name: "UK Financial Sanctions (OFSI)", jurisdiction: "United Kingdom", category: "sanctions", requirement: "Screen against UK HM Treasury consolidated list; report suspected sanctions breaches to OFSI within one month; obtain licences for permitted transactions.", priority: "critical", effective_date: "2017-04-01" },
  // PEP
  { framework_name: "FATF Guidance on PEPs", jurisdiction: "Global", category: "pep", requirement: "Define PEP categories: domestic PEPs, foreign PEPs, international organisation PEPs; apply risk-based approach to PEP screening with enhanced ongoing monitoring.", priority: "high", effective_date: "2013-06-01" },
  { framework_name: "Wolfsberg AML Principles", jurisdiction: "Global", category: "pep", requirement: "Establish PEP identification procedures covering family members and close associates; document source of wealth; apply enhanced scrutiny to PEP transactions.", priority: "high", effective_date: "2019-01-01" },
  // CFT
  { framework_name: "FATF Recommendation 6", jurisdiction: "Global", category: "cft", requirement: "Targeted financial sanctions related to terrorism and terrorist financing — implement without delay UN Security Council resolutions on terrorist asset freezing.", priority: "critical", effective_date: "2012-02-16" },
  { framework_name: "EU Counter-Terrorism Regulation", jurisdiction: "European Union", category: "cft", requirement: "Freeze funds and economic resources of listed terrorist individuals/groups; prohibit making funds available to listed parties.", priority: "critical", effective_date: "2001-12-27" },
  // Data Protection
  { framework_name: "GDPR Article 5", jurisdiction: "European Union", category: "data_protection", requirement: "Personal data processed for AML/KYC must be adequate, relevant, limited to what is necessary; retained only as long as necessary for compliance purposes.", priority: "high", effective_date: "2018-05-25" },
  { framework_name: "GDPR Article 30", jurisdiction: "European Union", category: "data_protection", requirement: "Maintain records of processing activities for all AML/KYC data; document purposes, data categories, recipients, and retention periods.", priority: "high", effective_date: "2018-05-25" },
];

export const financialInvestigationsRouter = router({

  // ─── Due Diligence Reports ─────────────────────────────────────────────────

  listReports: protectedProcedure
    .input(z.object({
      status: z.string().max(1024).optional(),
      riskRating: z.string().max(1024).optional(),
      search: z.string().max(1024).optional(),
      limit: z.number().default(50),
      offset: z.number().default(0),
    }))
    .query(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        let sql = "SELECT * FROM due_diligence_reports WHERE 1=1";
        const params: any[] = [];
        if (input.status) { sql += " AND status = ?"; params.push(input.status); }
        if (input.riskRating) { sql += " AND risk_rating = ?"; params.push(input.riskRating); }
        if (input.search) { sql += " AND (subject_name LIKE ? OR report_ref LIKE ?)"; params.push(`%${input.search}%`, `%${input.search}%`); }
        sql += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
        params.push(input.limit, input.offset);
        const [rows] = await conn.query(sql, params) as any;
        return rows as any[];
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  getReport: protectedProcedure
    .input(z.object({ reportId: z.number() }))
    .query(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        const [[report]] = await conn.execute("SELECT * FROM due_diligence_reports WHERE id = ?", [input.reportId]) as any;
        if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Report not found" });
        const [screenings] = await conn.execute("SELECT * FROM screening_results WHERE report_id = ? ORDER BY screened_at DESC", [input.reportId]) as any;
        return { report, screenings: screenings as any[] };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  createReport: protectedProcedure
    .input(z.object({
      report_ref: z.string().min(1),
      subject_name: z.string().min(1),
      subject_type: z.enum(["individual", "entity", "organisation"]).default("individual"),
      subject_nationality: z.string().max(1024).optional(),
      subject_dob: z.string().max(1024).optional(),
      subject_id_number: z.string().max(1024).optional(),
      report_type: z.enum(["standard", "enhanced", "simplified", "adverse_media"]).default("standard"),
      gdpr_consent: z.boolean().default(false),
      data_retention_region: z.string().max(1024).optional(),
      assigned_to: z.string().max(1024).optional(),
      summary: z.string().max(100000).optional(),
      review_date: z.string().max(1024).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        const now = Date.now();
        const [result] = await conn.execute(
          `INSERT INTO due_diligence_reports
            (report_ref, subject_name, subject_type, subject_nationality, subject_dob, subject_id_number,
             report_type, status, risk_rating, risk_score, pep_match, sanctions_match, adverse_media,
             gdpr_consent, data_retention_region, assigned_to, summary, review_date, created_by, created_at, updated_at)
           VALUES (?,?,?,?,?,?,?,'draft','medium',0,0,0,0,?,?,?,?,?,?,?,?)`,
          [
            input.report_ref, input.subject_name, input.subject_type,
            input.subject_nationality ?? null, input.subject_dob ?? null, input.subject_id_number ?? null,
            input.report_type, input.gdpr_consent ? 1 : 0,
            input.data_retention_region ?? null, input.assigned_to ?? null,
            input.summary ?? null, input.review_date ?? null,
            ctx.user.name ?? ctx.user.openId, now, now,
          ]
        ) as any;
        return { id: result.insertId };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  updateReport: protectedProcedure
    .input(z.object({
      reportId: z.number(),
      status: z.string().max(1024).optional(),
      risk_rating: z.string().max(1024).optional(),
      risk_score: z.number().optional(),
      pep_match: z.boolean().optional(),
      sanctions_match: z.boolean().optional(),
      adverse_media: z.boolean().optional(),
      findings: z.string().max(100000).optional(),
      recommendations: z.string().max(1024).optional(),
      summary: z.string().max(100000).optional(),
      assigned_to: z.string().max(1024).optional(),
      gdpr_consent: z.boolean().optional(),
      data_retention_region: z.string().max(1024).optional(),
      review_date: z.string().max(1024).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        const { reportId, ...fields } = input;
        const sets: string[] = [];
        const params: any[] = [];
        for (const [k, v] of Object.entries(fields)) {
          if (v !== undefined) {
            if (k === "pep_match" || k === "sanctions_match" || k === "adverse_media" || k === "gdpr_consent") {
              sets.push(`${k} = ?`); params.push(v ? 1 : 0);
            } else {
              sets.push(`${k} = ?`); params.push(v);
            }
          }
        }
        sets.push("updated_at = ?"); params.push(Date.now());
        params.push(reportId);
        await conn.execute(`UPDATE due_diligence_reports SET ${sets.join(", ")} WHERE id = ?`, params);
        return { success: true };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  deleteReport: protectedProcedure
    .input(z.object({ reportId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        await conn.beginTransaction();
        await conn.execute("DELETE FROM screening_results WHERE report_id = ?", [input.reportId]);
        await conn.execute("DELETE FROM due_diligence_reports WHERE id = ?", [input.reportId]);
        await conn.commit();
        return { success: true };
      } catch (txErr) {
        await conn.rollback();
        console.error('[FinInv] Delete transaction failed:', txErr);
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Failed to delete report' });
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  // ─── AI-Powered Screening Engine ──────────────────────────────────────────

  runScreening: protectedProcedure
    .input(z.object({
      reportId: z.number(),
      subjectName: z.string().max(1024),
      subjectNationality: z.string().max(1024).optional(),
      subjectDob: z.string().max(1024).optional(),
      subjectType: z.string().default("individual"),
      reportType: z.string().default("standard"),
    }))
    .mutation(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        const now = Date.now();
        const results: any[] = [];
  
        // 1. PEP Screening
        const [pepRows] = await conn.execute("SELECT * FROM pep_entities WHERE status != 'inactive' LIMIT 500") as any;
        for (const pep of pepRows as any[]) {
          const score = nameSimilarity(input.subjectName, pep.full_name);
          let aliasScore = 0;
          if (pep.aliases) {
            const aliases = pep.aliases.split(",").map((a: string) => a.trim());
            aliasScore = Math.max(...aliases.map((a: string) => nameSimilarity(input.subjectName, a)));
          }
          const phonScore = soundex(input.subjectName) === soundex(pep.full_name) ? 75 : 0;
          const bestScore = Math.max(score, aliasScore, phonScore);
  
          if (bestScore >= 70) {
            const matchType = score >= 95 ? "exact" : aliasScore > score ? "alias" : phonScore > score ? "phonetic" : "fuzzy";
            await conn.execute(
              `INSERT INTO screening_results (report_id, screen_type, match_name, match_score, match_type, matched_entity_id, matched_list, status, screened_at)
               VALUES (?, 'pep', ?, ?, ?, ?, 'Internal PEP List', 'pending', ?)`,
              [input.reportId, pep.full_name, bestScore, matchType, pep.id, now]
            );
            results.push({ type: "pep", name: pep.full_name, score: bestScore, matchType, entity: pep });
          }
        }
  
        // 2. Sanctions Screening
        const [sanctionRows] = await conn.execute("SELECT * FROM sanctions_entries WHERE status = 'active' LIMIT 500") as any;
        for (const sanction of sanctionRows as any[]) {
          const score = nameSimilarity(input.subjectName, sanction.full_name);
          let aliasScore = 0;
          if (sanction.aliases) {
            const aliases = sanction.aliases.split(",").map((a: string) => a.trim());
            aliasScore = Math.max(...aliases.map((a: string) => nameSimilarity(input.subjectName, a)));
          }
          const bestScore = Math.max(score, aliasScore);
  
          if (bestScore >= 70) {
            const matchType = score >= 95 ? "exact" : aliasScore > score ? "alias" : "fuzzy";
            await conn.execute(
              `INSERT INTO screening_results (report_id, screen_type, match_name, match_score, match_type, matched_entity_id, matched_list, status, screened_at)
               VALUES (?, 'sanctions', ?, ?, ?, ?, ?, 'pending', ?)`,
              [input.reportId, sanction.full_name, bestScore, matchType, sanction.id, sanction.list_name, now]
            );
            results.push({ type: "sanctions", name: sanction.full_name, score: bestScore, matchType, entity: sanction });
          }
        }
  
        // 3. Adverse Media Enrichment (AI-powered)
        let adverseMediaHits: Array<{ headline: string; source: string; date: string; severity: string; category: string }> = [];
        let adverseMediaSummary = "";
        let adverseMediaFound = false;
        try {
          const adverseResponse = await invokeLLM({
            messages: [
              {
                role: "system",
                content: `You are an adverse media screening specialist. Your task is to assess whether a named individual or entity has any known adverse media coverage based on your training data. Return structured JSON only.`,
              },
              {
                role: "user",
                content: `Subject: "${input.subjectName}"\nNationality: ${input.subjectNationality ?? "Unknown"}\nType: ${input.subjectType}\n\nSearch your knowledge for any adverse media, negative news, or red flags associated with this subject. Look for: fraud, corruption, bribery, money laundering, sanctions violations, criminal convictions, regulatory actions, financial misconduct, terrorism links, human rights violations.\n\nReturn JSON in this exact format:\n{\n  "adverseMediaFound": boolean,\n  "summary": "brief summary or 'No adverse media identified'",\n  "hits": [\n    {\n      "headline": "news headline or description",\n      "source": "publication/source name",\n      "date": "approximate date or year",\n      "severity": "high|medium|low",\n      "category": "fraud|corruption|sanctions|criminal|regulatory|financial|other"\n    }\n  ]\n}\nIf no adverse media found, return adverseMediaFound: false and empty hits array.`,
              },
            ],
            response_format: {
              type: "json_schema" as const,
              json_schema: {
                name: "adverse_media_result",
                strict: true,
                schema: {
                  type: "object",
                  properties: {
                    adverseMediaFound: { type: "boolean" },
                    summary: { type: "string" },
                    hits: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          headline: { type: "string" },
                          source: { type: "string" },
                          date: { type: "string" },
                          severity: { type: "string" },
                          category: { type: "string" },
                        },
                        required: ["headline", "source", "date", "severity", "category"],
                        additionalProperties: false,
                      },
                    },
                  },
                  required: ["adverseMediaFound", "summary", "hits"],
                  additionalProperties: false,
                },
              },
            },
          });
          const parsed = JSON.parse(adverseResponse.choices[0].message.content as string);
          adverseMediaFound = parsed.adverseMediaFound ?? false;
          adverseMediaHits = parsed.hits ?? [];
          adverseMediaSummary = parsed.summary ?? "";
  
          // Persist adverse media results to the latest screening result row
          if (adverseMediaHits.length > 0) {
            await conn.execute(
              `INSERT INTO screening_results (report_id, screen_type, match_name, match_score, match_type, matched_list, status, adverse_media_hits, adverse_media_summary, screened_at)
               VALUES (?, 'adverse_media', ?, ?, 'ai_enrichment', 'Adverse Media Scan', 'pending', ?, ?, ?)`,
              [input.reportId, `Adverse Media: ${adverseMediaHits.length} hit(s)`, adverseMediaHits.length * 20, JSON.stringify(adverseMediaHits), adverseMediaSummary, now]
            );
          }
        } catch (err) {
          console.error("[FinInv] Adverse media enrichment failed:", err);
        }
  
        // 4. Calculate risk score
        const pepMatch = results.some(r => r.type === "pep");
        const sanctionsMatch = results.some(r => r.type === "sanctions");
        const highRiskCountry = isHighRiskCountry(input.subjectNationality);
        const { score: riskScore, rating } = calculateRiskScore({
          pepMatch, sanctionsMatch, adverseMedia: adverseMediaFound, subjectType: input.subjectType,
          reportType: input.reportType, highRiskCountry, screeningHits: results.length,
        });
  
        // Update report with screening results
        await conn.execute(
          `UPDATE due_diligence_reports SET pep_match=?, sanctions_match=?, adverse_media=?, risk_score=?, risk_rating=?, status='in_progress', updated_at=? WHERE id=?`,
          [pepMatch ? 1 : 0, sanctionsMatch ? 1 : 0, adverseMediaFound ? 1 : 0, riskScore, rating, now, input.reportId]
        );
  
        return {
          pepHits: results.filter(r => r.type === "pep"),
          sanctionsHits: results.filter(r => r.type === "sanctions"),
          adverseMediaHits,
          adverseMediaSummary,
          adverseMediaFound,
          riskScore,
          riskRating: rating,
          totalHits: results.length + (adverseMediaFound ? 1 : 0),
          highRiskCountry,
        };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  // ─── AI Due Diligence Narrative ───────────────────────────────────────────

  generateNarrative: protectedProcedure
    .input(z.object({ reportId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        const [[report]] = await conn.execute("SELECT * FROM due_diligence_reports WHERE id = ?", [input.reportId]) as any;
        if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Report not found" });
        const [screenings] = await conn.execute("SELECT * FROM screening_results WHERE report_id = ?", [input.reportId]) as any;
  
        const prompt = `You are a Senior Financial Crime Compliance Analyst. Generate a professional due diligence narrative report for the following subject.
  
  Subject: ${report.subject_name}
  Type: ${report.subject_type}
  Nationality: ${report.subject_nationality ?? "Unknown"}
  Date of Birth: ${report.subject_dob ?? "Unknown"}
  Report Type: ${report.report_type}
  Risk Score: ${report.risk_score}/100
  Risk Rating: ${report.risk_rating?.toUpperCase()}
  PEP Match: ${report.pep_match ? "YES - FLAGGED" : "No match"}
  Sanctions Match: ${report.sanctions_match ? "YES - FLAGGED" : "No match"}
  Adverse Media: ${report.adverse_media ? "YES - Identified" : "None identified"}
  Screening Hits: ${(screenings as any[]).length} total
  
  Screening Details:
  ${(screenings as any[]).map((s: any) => `- ${s.screen_type.toUpperCase()}: ${s.match_name} (${s.match_score}% match, ${s.match_type}, List: ${s.matched_list ?? "Internal"})`).join("\n") || "No matches identified"}
  
  Analyst Findings: ${report.findings ?? "Pending"}
  
  Write a structured due diligence narrative covering:
  1. Executive Summary (2-3 sentences)
  2. Subject Profile
  3. PEP & Sanctions Screening Results
  4. Risk Assessment with justification
  5. Recommendations (Enhanced Due Diligence, Decline, Accept with monitoring, etc.)
  6. Compliance Notes (GDPR, data retention: ${report.data_retention_region ?? "EU"})
  
  Be precise, professional, and compliance-focused. Use formal financial crime compliance language.`;
  
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "You are an expert financial crime compliance analyst specialising in AML, KYC, PEP screening, and sanctions compliance. Write formal, precise due diligence narratives." },
            { role: "user", content: prompt },
          ],
        });
  
        const narrative = (response.choices[0]?.message?.content as string) ?? "";
        await conn.execute("UPDATE due_diligence_reports SET ai_narrative=?, updated_at=? WHERE id=?", [narrative, Date.now(), input.reportId]);
        return { narrative };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  // ─── PEP List Management ──────────────────────────────────────────────────

  listPEPs: protectedProcedure
    .input(z.object({
      search: z.string().max(1024).optional(),
      category: z.string().max(1024).optional(),
      country: z.string().max(1024).optional(),
      riskLevel: z.string().max(1024).optional(),
      limit: z.number().default(50),
      offset: z.number().default(0),
    }))
    .query(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        let sql = "SELECT * FROM pep_entities WHERE 1=1";
        const params: any[] = [];
        if (input.search) { sql += " AND (full_name LIKE ? OR aliases LIKE ? OR position LIKE ?)"; params.push(`%${input.search}%`, `%${input.search}%`, `%${input.search}%`); }
        if (input.category) { sql += " AND category = ?"; params.push(input.category); }
        if (input.country) { sql += " AND country LIKE ?"; params.push(`%${input.country}%`); }
        if (input.riskLevel) { sql += " AND risk_level = ?"; params.push(input.riskLevel); }
        sql += " ORDER BY risk_level = 'critical' DESC, risk_level = 'high' DESC, created_at DESC LIMIT ? OFFSET ?";
        params.push(input.limit, input.offset);
        const [rows] = await conn.query(sql, params) as any;
        return rows as any[];
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  createPEP: protectedProcedure
    .input(z.object({
      full_name: z.string().min(1),
      aliases: z.string().max(1024).optional(),
      nationality: z.string().max(1024).optional(),
      dob: z.string().max(1024).optional(),
      position: z.string().max(1024).optional(),
      category: z.enum(["head_of_state", "government_official", "judicial", "military", "state_owned_enterprise", "international_org", "family_member", "close_associate"]).default("government_official"),
      country: z.string().max(1024).optional(),
      region: z.string().max(1024).optional(),
      risk_level: z.enum(["low", "medium", "high", "critical"]).default("high"),
      source: z.string().max(1024).optional(),
      source_url: z.string().max(2048).optional(),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        const now = Date.now();
        const [result] = await conn.execute(
          `INSERT INTO pep_entities (full_name, aliases, nationality, dob, position, category, country, region, risk_level, status, source, source_url, notes, created_at, updated_at)
           VALUES (?,?,?,?,?,?,?,?,?,'active',?,?,?,?,?)`,
          [input.full_name, input.aliases ?? null, input.nationality ?? null, input.dob ?? null,
           input.position ?? null, input.category, input.country ?? null, input.region ?? null,
           input.risk_level, input.source ?? null, input.source_url ?? null, input.notes ?? null, now, now]
        ) as any;
        return { id: result.insertId };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  updatePEP: protectedProcedure
    .input(z.object({
      pepId: z.number(),
      full_name: z.string().max(1024).optional(),
      aliases: z.string().max(1024).optional(),
      position: z.string().max(1024).optional(),
      category: z.string().max(1024).optional(),
      country: z.string().max(1024).optional(),
      region: z.string().max(1024).optional(),
      risk_level: z.string().max(1024).optional(),
      status: z.string().max(1024).optional(),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        const { pepId, ...fields } = input;
        const sets: string[] = [];
        const params: any[] = [];
        for (const [k, v] of Object.entries(fields)) {
          if (v !== undefined) { sets.push(`${k} = ?`); params.push(v); }
        }
        sets.push("updated_at = ?"); params.push(Date.now());
        params.push(pepId);
        await conn.execute(`UPDATE pep_entities SET ${sets.join(", ")} WHERE id = ?`, params);
        return { success: true };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  deletePEP: protectedProcedure
    .input(z.object({ pepId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        await conn.execute("DELETE FROM pep_entities WHERE id = ?", [input.pepId]);
        return { success: true };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  // ─── Sanctions Management ─────────────────────────────────────────────────

  listSanctions: protectedProcedure
    .input(z.object({
      search: z.string().max(1024).optional(),
      listName: z.string().max(1024).optional(),
      status: z.string().max(1024).optional(),
      limit: z.number().default(50),
      offset: z.number().default(0),
    }))
    .query(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        let sql = "SELECT * FROM sanctions_entries WHERE 1=1";
        const params: any[] = [];
        if (input.search) { sql += " AND (full_name LIKE ? OR aliases LIKE ? OR entry_ref LIKE ?)"; params.push(`%${input.search}%`, `%${input.search}%`, `%${input.search}%`); }
        if (input.listName) { sql += " AND list_name = ?"; params.push(input.listName); }
        if (input.status) { sql += " AND status = ?"; params.push(input.status); }
        sql += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
        params.push(input.limit, input.offset);
        const [rows] = await conn.query(sql, params) as any;
        return rows as any[];
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  createSanction: protectedProcedure
    .input(z.object({
      list_name: z.string().min(1),
      entry_ref: z.string().max(1024).optional(),
      full_name: z.string().min(1),
      aliases: z.string().max(1024).optional(),
      entity_type: z.enum(["individual", "entity", "vessel", "aircraft"]).default("individual"),
      nationality: z.string().max(1024).optional(),
      dob: z.string().max(1024).optional(),
      country: z.string().max(1024).optional(),
      sanction_type: z.string().max(1024).optional(),
      sanction_reason: z.string().max(1024).optional(),
      listed_date: z.string().max(1024).optional(),
      source: z.string().max(1024).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        const now = Date.now();
        const [result] = await conn.execute(
          `INSERT INTO sanctions_entries (list_name, entry_ref, full_name, aliases, entity_type, nationality, dob, country, sanction_type, sanction_reason, listed_date, status, source, created_at, updated_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,'active',?,?,?)`,
          [input.list_name, input.entry_ref ?? null, input.full_name, input.aliases ?? null,
           input.entity_type, input.nationality ?? null, input.dob ?? null, input.country ?? null,
           input.sanction_type ?? null, input.sanction_reason ?? null, input.listed_date ?? null,
           input.source ?? null, now, now]
        ) as any;
        return { id: result.insertId };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  deleteSanction: protectedProcedure
    .input(z.object({ sanctionId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        await conn.execute("DELETE FROM sanctions_entries WHERE id = ?", [input.sanctionId]);
        return { success: true };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  // ─── Screening Result Management ─────────────────────────────────────────

  updateScreeningResult: protectedProcedure
    .input(z.object({
      resultId: z.number(),
      status: z.enum(["pending", "confirmed_match", "false_positive", "under_review"]),
      analyst_notes: z.string().max(1024).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        await conn.execute(
          "UPDATE screening_results SET status=?, analyst_notes=?, reviewed_at=?, reviewed_by=? WHERE id=?",
          [input.status, input.analyst_notes ?? null, Date.now(), ctx.user.name ?? ctx.user.openId, input.resultId]
        );
        return { success: true };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  // ─── Regulatory Frameworks ────────────────────────────────────────────────

  listRegFrameworks: protectedProcedure
    .input(z.object({
      category: z.string().max(1024).optional(),
      jurisdiction: z.string().max(1024).optional(),
      status: z.string().max(1024).optional(),
    }))
    .query(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        let sql = "SELECT * FROM fin_regulatory_frameworks WHERE 1=1";
        const params: any[] = [];
        if (input.category) { sql += " AND category = ?"; params.push(input.category); }
        if (input.jurisdiction) { sql += " AND jurisdiction LIKE ?"; params.push(`%${input.jurisdiction}%`); }
        if (input.status) { sql += " AND implementation_status = ?"; params.push(input.status); }
        sql += " ORDER BY priority = 'critical' DESC, priority = 'high' DESC, framework_name ASC";
        const [rows] = await conn.query(sql, params) as any;
        return rows as any[];
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  seedRegFrameworks: protectedProcedure
    .mutation(async ({ ctx }) => {
      const conn = await getConn();
      try {
        const [existing] = await conn.execute("SELECT COUNT(*) as cnt FROM fin_regulatory_frameworks") as any;
        if (existing[0].cnt > 0) return { seeded: 0, message: "Already seeded" };
        const now = Date.now();
        for (const fw of REGULATORY_SEED) {
          await conn.execute(
            `INSERT INTO fin_regulatory_frameworks (framework_name, jurisdiction, category, requirement, implementation_status, priority, effective_date, created_at, updated_at)
             VALUES (?,?,?,?,'not_started',?,?,?,?)`,
            [fw.framework_name, fw.jurisdiction, fw.category, fw.requirement, fw.priority, fw.effective_date, now, now]
          );
        }
        return { seeded: REGULATORY_SEED.length };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  updateRegFramework: protectedProcedure
    .input(z.object({
      frameworkId: z.number(),
      implementation_status: z.string().max(1024).optional(),
      owner: z.string().max(1024).optional(),
      evidence: z.string().max(100000).optional(),
      notes: z.string().max(100000).optional(),
      deadline: z.string().max(1024).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        const { frameworkId, ...fields } = input;
        const sets: string[] = [];
        const params: any[] = [];
        for (const [k, v] of Object.entries(fields)) {
          if (v !== undefined) { sets.push(`${k} = ?`); params.push(v); }
        }
        sets.push("updated_at = ?"); params.push(Date.now());
        params.push(frameworkId);
        await conn.execute(`UPDATE fin_regulatory_frameworks SET ${sets.join(", ")} WHERE id = ?`, params);
        return { success: true };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  // ─── AI Regulatory Translation ────────────────────────────────────────────

  translateRegulation: protectedProcedure
    .input(z.object({
      regulation: z.string().min(1),
      jurisdiction: z.string().max(1024).optional(),
      context: z.string().max(1024).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "You are a regulatory compliance expert specialising in AML, KYC, PEP, sanctions, and financial crime. Translate complex regulatory requirements into clear, actionable, data-driven implementation steps that can be scaled globally." },
            { role: "user", content: `Translate this regulatory requirement into actionable implementation steps:
  
  Regulation: ${input.regulation}
  Jurisdiction: ${input.jurisdiction ?? "Global"}
  Context: ${input.context ?? "Financial services compliance"}
  
  Provide:
  1. Plain English Summary (2-3 sentences)
  2. Key Obligations (bullet list)
  3. Data Requirements (what data needs to be collected/processed)
  4. Technology Implementation Steps (specific, actionable, scalable)
  5. Screening/Monitoring Requirements
  6. Reporting Obligations
  7. Risk of Non-Compliance
  8. Timeline/Deadlines
  
  Be specific, actionable, and focused on data-driven solutions that scale globally.` },
          ],
        });
        return { translation: (response.choices[0]?.message?.content as string) ?? "" };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  // ─── Dashboard Stats ──────────────────────────────────────────────────────

  getDashboardStats: protectedProcedure
    .query(async ({ ctx }) => {
      const conn = await getConn();
      try {
        const [[totals]] = await conn.execute(`
          SELECT
            COUNT(*) as total_reports,
            SUM(status = 'completed') as completed,
            SUM(status = 'flagged') as flagged,
            SUM(status = 'in_progress') as in_progress,
            SUM(pep_match = 1) as pep_matches,
            SUM(sanctions_match = 1) as sanctions_matches,
            SUM(risk_rating = 'critical') as critical_risk,
            SUM(risk_rating = 'high') as high_risk
          FROM due_diligence_reports
        `) as any;
        const [[pepCount]] = await conn.execute("SELECT COUNT(*) as cnt FROM pep_entities WHERE status = 'active'") as any;
        const [[sanctionCount]] = await conn.execute("SELECT COUNT(*) as cnt FROM sanctions_entries WHERE status = 'active'") as any;
        const [[pendingScreenings]] = await conn.execute("SELECT COUNT(*) as cnt FROM screening_results WHERE status = 'pending'") as any;
        const [[pendingMlro]] = await conn.execute("SELECT COUNT(*) as cnt FROM due_diligence_reports WHERE mlro_status = 'pending' OR mlro_status IS NULL") as any;
        const [[regCompliance]] = await conn.execute(`
          SELECT
            SUM(implementation_status = 'implemented') as implemented,
            COUNT(*) as total
          FROM fin_regulatory_frameworks
        `) as any;
        return {
          ...totals,
          active_peps: pepCount.cnt,
          active_sanctions: sanctionCount.cnt,
          pending_screenings: pendingScreenings.cnt,
          pending_mlro_signoff: pendingMlro.cnt,
          reg_implemented: regCompliance.implemented ?? 0,
          reg_total: regCompliance.total ?? 0,
        };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  // ─── Regulatory Change Alerts ────────────────────────────────────────────────

  getRegAlerts: protectedProcedure
    .input(z.object({ limit: z.number().default(50) }).optional())
    .query(async ({ input, ctx }) => {
      const { getRecentAlerts } = await import('../regulatoryMonitor.js');
      return getRecentAlerts(input?.limit ?? 50);
    }),

  runRegMonitor: protectedProcedure
    .mutation(async () => {
      const { runRegulatoryMonitor } = await import('../regulatoryMonitor.js');
      return runRegulatoryMonitor();
    }),

  // ─── Audit Trail ─────────────────────────────────────────────────────────────
  getAuditLog: protectedProcedure
    .input(z.object({
      reportId: z.number().optional(),
      entityType: z.enum(["report", "pep_entity", "sanctions_entry", "screening_result"]).optional(),
      limit: z.number().default(100),
    }).optional())
    .query(async ({ ctx, input }) => {
      const { getAuditLog } = await import('../finInvAudit.js');
      return getAuditLog(input?.reportId, input?.entityType as any, input?.limit ?? 100);
    }),

  logAuditEvent: protectedProcedure
    .input(z.object({
      reportId: z.number().optional(),
      entityType: z.enum(["report", "pep_entity", "sanctions_entry", "screening_result"]),
      entityId: z.number().optional(),
      action: z.string().max(1024),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { logAudit } = await import('../finInvAudit.js');
      await logAudit({
        reportId: input.reportId,
        entityType: input.entityType as any,
        entityId: input.entityId,
        action: input.action,
        actor: ctx.user?.name ?? ctx.user?.openId ?? "unknown",
        actorRole: ctx.user?.role ?? "user",
        notes: input.notes,
      });
      return { success: true };
    }),

  // ─── Sanctions Refresh ───────────────────────────────────────────────────────
  getSanctionsRefreshLog: protectedProcedure
    .input(z.object({ limit: z.number().default(20) }).optional())
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [rows] = await conn.execute(
          `SELECT * FROM sanctions_refresh_log ORDER BY refreshed_at DESC LIMIT ${Number(input?.limit ?? 20)}`
        ) as any;
        await conn.end();
        return rows;
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  triggerSanctionsRefresh: protectedProcedure
    .input(z.object({ listName: z.string().optional() }).optional())
    .mutation(async ({ input, ctx }) => {
      const { refreshSanctionsList } = await import('../sanctionsRefresh.js');
      return refreshSanctionsList(input?.listName);
    }),

  // ─── Batch PEP Screening ─────────────────────────────────────────────────────
  batchScreenPEPs: protectedProcedure
    .input(z.object({
      reportIds: z.array(z.number()).optional(), // if omitted, screen all unscreened
      limit: z.number().default(50),
    }))
    .mutation(async ({ ctx, input }) => {
      const conn = await getConn();
      try {
        let reportIds: number[] = input.reportIds ?? [];
  
        // If no specific IDs, find all reports with no screening results yet
        if (reportIds.length === 0) {
          const [unscreened] = await conn.query(
            `SELECT id FROM due_diligence_reports
             WHERE id NOT IN (SELECT DISTINCT report_id FROM screening_results)
             LIMIT ?`,
            [input.limit]
          ) as any;
          reportIds = (unscreened as any[]).map((r: any) => r.id);
        }
  
        if (reportIds.length === 0) {
          await conn.end();
          return { screened: 0, skipped: 0, errors: 0, reportIds: [] };
        }
  
        let screened = 0, skipped = 0, errors = 0;
        const now = Date.now();
  
        for (const reportId of reportIds) {
          try {
            const [[report]] = await conn.execute(
              `SELECT * FROM due_diligence_reports WHERE id = ?`, [reportId]
            ) as any;
            if (!report) { skipped++; continue; }
  
            // PEP check
            const [pepRows] = await conn.execute(
              `SELECT * FROM pep_entities WHERE LOWER(full_name) LIKE LOWER(?) LIMIT 5`,
              [`%${report.subject_name}%`]
            ) as any;
  
            // Sanctions check
            const [sanctionsRows] = await conn.execute(
              `SELECT * FROM sanctions_entries WHERE LOWER(name) LIKE LOWER(?) LIMIT 5`,
              [`%${report.subject_name}%`]
            ) as any;
  
            const pepMatch = (pepRows as any[]).length > 0;
            const sanctionsMatch = (sanctionsRows as any[]).length > 0;
  
            // Insert screening results
            for (const pep of pepRows as any[]) {
              await conn.execute(
                `INSERT INTO screening_results (report_id, screen_type, match_name, match_score, match_type, matched_list, status, screened_at)
                 VALUES (?, 'pep', ?, ?, 'name_match', 'Internal PEP List', 'pending', ?)`,
                [reportId, pep.full_name, 85, now]
              );
            }
            for (const sanc of sanctionsRows as any[]) {
              await conn.execute(
                `INSERT INTO screening_results (report_id, screen_type, match_name, match_score, match_type, matched_list, status, screened_at)
                 VALUES (?, 'sanctions', ?, ?, 'name_match', ?, 'pending', ?)`,
                [reportId, sanc.name, 85, sanc.list_name ?? 'Sanctions', now]
              );
            }
  
            // Update report risk flags
            await conn.execute(
              `UPDATE due_diligence_reports SET pep_match=?, sanctions_match=?, status='in_progress', updated_at=? WHERE id=?`,
              [pepMatch ? 1 : 0, sanctionsMatch ? 1 : 0, now, reportId]
            );
  
            // Log audit event
            await conn.execute(
              `INSERT INTO fin_inv_audit_log (report_id, entity_type, entity_id, action, actor, notes, created_at)
               VALUES (?, 'report', ?, 'screened', ?, 'Batch PEP/Sanctions screen', ?)`,
              [reportId, reportId, ctx.user.name ?? ctx.user.email ?? String(ctx.user.id), now]
            );
  
            // Notify owner if critical matches found
            if (pepMatch || sanctionsMatch) {
              const { notifyOwner } = await import('../_core/notification.js');
              await notifyOwner({
                title: `[TriveraCore] Batch Screen: Match Found — ${report.subject_name}`,
                content: `Report #${reportId} (${report.subject_name}) returned: ${pepMatch ? 'PEP MATCH' : ''}${pepMatch && sanctionsMatch ? ' + ' : ''}${sanctionsMatch ? 'SANCTIONS MATCH' : ''}. Review required.`,
              });
            }
  
            screened++;
          } catch (err) {
            console.error(`[BatchScreen] Error on report ${reportId}:`, err);
            errors++;
          }
        }
  
        await conn.end();
        return { screened, skipped, errors, reportIds };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  // ─── Audit Log CSV Export ─────────────────────────────────────────────────
  exportAuditLogCsv: protectedProcedure
    .input(z.object({
      reportId: z.number().optional(),
      entityType: z.enum(['report', 'pep_entity', 'sanctions_entry', 'screening_result']).optional(),
      limit: z.number().default(1000),
    }))
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const conditions: string[] = [];
        const params: (string | number)[] = [];
        if (input.reportId) { conditions.push('report_id = ?'); params.push(input.reportId); }
        if (input.entityType) { conditions.push('entity_type = ?'); params.push(input.entityType); }
        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        params.push(input.limit);
        const [rows] = await conn.execute(
          `SELECT id, action, entity_type, entity_id, report_id, actor_name, notes, created_at
           FROM fin_inv_audit_log ${where} ORDER BY created_at DESC LIMIT ?`,
          params
        ) as any;
        await conn.end();
  
        // Build CSV string
        const headers = ['ID', 'Action', 'Entity Type', 'Entity ID', 'Report ID', 'Actor', 'Notes', 'Timestamp'];
        const csvRows = (rows as any[]).map((r: any) => [
          r.id, r.action, r.entity_type, r.entity_id ?? '', r.report_id ?? '',
          r.actor_name ?? 'System',
          (r.notes ?? '').replace(/,/g, ';'),
          new Date(r.created_at).toISOString(),
        ].join(','));
        // SIEM: log data export event
        logDataExport({
          actor_id: 'user',
          resource: 'fin_inv_audit_log',
          record_count: (rows as any[]).length,
          export_format: 'csv',
        }).catch(() => {});
        return { csv: [headers.join(','), ...csvRows].join('\n'), count: (rows as any[]).length };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  // ─── Adverse Media Critical Alert ─────────────────────────────────────────
  getAdverseMediaAlerts: protectedProcedure
    .input(z.object({ limit: z.number().default(50) }))
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [rows] = await conn.execute(
          `SELECT sr.*, ddr.subject_name, ddr.subject_type
           FROM screening_results sr
           JOIN due_diligence_reports ddr ON sr.report_id = ddr.id
           WHERE sr.screen_type = 'adverse_media' AND sr.adverse_media_hits > 0
           ORDER BY sr.screened_at DESC LIMIT ?`,
          [input.limit]
        ) as any;
        await conn.end();
        return rows;
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  // ─── MLRO Sign-off ─────────────────────────────────────────────────────────
  mlroSignOff: protectedProcedure
    .input(z.object({
      reportId: z.number(),
      decision: z.enum(['approved', 'escalated', 'rejected']),
      notes: z.string().max(100000).optional(),
      escalatedTo: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const actor = (ctx.user as any)?.name ?? (ctx.user as any)?.email ?? 'MLRO';
        const now = Date.now();
        await conn.execute(
          `UPDATE due_diligence_reports
           SET mlro_status = ?, mlro_decision_by = ?, mlro_decision_at = ?,
               mlro_notes = ?, escalated_to = ?, updated_at = ?
           WHERE id = ?`,
          [input.decision, actor, now, input.notes ?? null, input.escalatedTo ?? null, now, input.reportId]
        );
        // Log to audit trail
        await conn.execute(
          `INSERT INTO fin_inv_audit_log (action, entity_type, entity_id, report_id, actor, notes, created_at)
           VALUES (?, 'report', ?, ?, ?, ?, ?)`,
          [
            `mlro_${input.decision}`,
            input.reportId, input.reportId, actor,
            `MLRO ${input.decision}: ${input.notes ?? ''}`.trim(),
            now
          ]
        );
        await conn.end();
        // SIEM: log MLRO decision
        logMlroDecision({
          actor_id: (ctx.user as any)?.openId ?? (ctx.user as any)?.id ?? 'unknown',
          actor_name: actor,
          report_id: input.reportId,
          decision: input.decision,
        }).catch(() => {});
        // Notify owner if escalated
        if (input.decision === 'escalated') {
          try {
            const { notifyOwner } = await import('../_core/notification.js');
            await notifyOwner({
              title: `DD Report Escalated — Report #${input.reportId}`,
              content: `MLRO ${actor} has escalated report #${input.reportId}${input.escalatedTo ? ` to ${input.escalatedTo}` : ''}. Notes: ${input.notes ?? 'None'}`,
            });
          } catch (e: any) { console.warn("[non-critical]", e?.message ?? e); }
        }
        return { success: true, decision: input.decision };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  getMlroQueue: protectedProcedure
    .input(z.object({ status: z.string().max(1024).optional(), limit: z.number().default(50) }))
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const where = input.status ? `WHERE mlro_status = ?` : `WHERE mlro_status = 'pending' AND status = 'completed'`;
        const params: any[] = input.status ? [input.status] : [];
        const [rows] = await conn.execute(
          `SELECT id, report_ref, subject_name, subject_type, risk_rating, risk_score,
                  pep_match, sanctions_match, adverse_media, mlro_status,
                  mlro_decision_by, mlro_decision_at, mlro_notes, escalated_to,
                  assigned_to, created_at, updated_at
           FROM due_diligence_reports ${where} ORDER BY updated_at DESC LIMIT ?`,
          [...params, input.limit]
        ) as any;
        await conn.end();
        return rows;
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  // ─── Sanctions Hit Drill-down ──────────────────────────────────────────────
  getSanctionsHitDetails: protectedProcedure
    .input(z.object({ reportId: z.number() }))
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        // Get all sanctions screening results for this report
        const [results] = await conn.execute(
          `SELECT sr.*, ddr.subject_name
           FROM screening_results sr
           JOIN due_diligence_reports ddr ON sr.report_id = ddr.id
           WHERE sr.report_id = ? AND sr.screen_type = 'sanctions'
           ORDER BY sr.screened_at DESC`,
          [input.reportId]
        ) as any;
        // Get matched sanctions entries from the sanctions_lists table
        const [entries] = await conn.execute(
          `SELECT sl.*, sl.list_source as matched_list
           FROM sanctions_lists sl
           WHERE LOWER(sl.full_name) LIKE LOWER(CONCAT('%', (
             SELECT subject_name FROM due_diligence_reports WHERE id = ?
           ), '%'))
           OR LOWER(sl.aliases) LIKE LOWER(CONCAT('%', (
             SELECT subject_name FROM due_diligence_reports WHERE id = ?
           ), '%'))
           LIMIT 20`,
          [input.reportId, input.reportId]
        ) as any;
        await conn.end();
        return {
          screeningResults: results,
          matchedEntries: entries,
        };
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  // ─── Quick Sanctions Search (for Financial Intelligence page) ─────────────────────────────────────────────
  quickSearchSanctions: protectedProcedure
    .input(z.object({ query: z.string().min(1) }))
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const q = `%${input.query}%`;
        const [rows] = await conn.execute(
          `SELECT id, full_name, aliases, list_name, entity_type, country, sanction_type, sanction_reason, listed_date, status
           FROM sanctions_entries
           WHERE (full_name LIKE ? OR aliases LIKE ? OR entry_ref LIKE ?) AND status = 'active'
           ORDER BY full_name ASC LIMIT 20`,
          [q, q, q]
        ) as any;
        await conn.end();
        // Calculate a simple fuzzy match score based on string similarity
        const query = input.query.toLowerCase();
        return (rows as any[]).map((r: any) => ({
          ...r,
          matchScore: r.full_name?.toLowerCase().includes(query) ? 95 :
                      r.aliases?.toLowerCase().includes(query) ? 70 : 55,
        }));
      } finally {
        await conn.end().catch(() => {});
      }
    }),

  // ─── AI SAR Draft Generator (for Financial Intelligence page) ───────────────────────────────────────────────
  generateSarDraft: protectedProcedure
    .input(z.object({
      subjectName: z.string().min(1),
      activityType: z.string().min(1),
      transactionDetails: z.string().max(1024).optional(),
      redFlagIndicators: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const prompt = `You are a Senior AML Compliance Officer. Generate a professional Suspicious Activity Report (SAR) narrative for the following subject and activity.

Subject Name: ${input.subjectName}
Activity Type: ${input.activityType}
Transaction Details: ${input.transactionDetails || 'Not provided'}
Red Flag Indicators: ${input.redFlagIndicators || 'Not provided'}

Write a formal SAR narrative with the following sections:
1. EXECUTIVE SUMMARY (2-3 sentences)
2. SUBJECT PROFILE
3. SUSPICIOUS ACTIVITY DESCRIPTION
4. TRANSACTION SUMMARY
5. RED FLAG INDICATORS
6. CONCLUSION AND RECOMMENDATION

Use formal AML compliance language. Be specific and factual. Include references to relevant regulatory frameworks (POCA 2002, FATF Recommendations, 6AMLD where applicable).`;

      const response = await invokeLLM({
        messages: [
          { role: 'system', content: 'You are an expert AML compliance officer specialising in SAR drafting. Write precise, professional, regulatory-compliant suspicious activity reports.' },
          { role: 'user', content: prompt },
        ],
      });
      const narrative = (response.choices[0]?.message?.content as string) ?? '';
      return { narrative, generatedAt: new Date().toISOString() };
    }),

  // ─── PEP Tier Upgrade Alerts ─────────────────────────────────────────────────────────────────────────────────
  getTierUpgradeAlerts: protectedProcedure
    .input(z.object({ limit: z.number().default(20) }).optional())
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [rows] = await conn.execute(
          `SELECT al.*, pe.full_name, pe.position, pe.nationality, pe.risk_level
           FROM fin_inv_audit_log al
           LEFT JOIN pep_entities pe ON al.entity_id = pe.id AND al.entity_type = 'pep_entity'
           WHERE al.action = 'tier_upgrade'
           ORDER BY al.created_at DESC
           LIMIT ?`,
          [input?.limit ?? 20]
        ) as any;
        await conn.end();
        return rows;
      } finally {
        await conn.end().catch(() => {});
      }
    }),
});
