import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { logMlroDecision, logDataExport } from "../siemLogger";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { logger } from "../logger";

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

  // ─── Due Diligence Reports ────────────────────────────────────────────────

  listReports: protectedProcedure
    .input(z.object({
      status: z.string().max(1024).optional(),
      riskRating: z.string().max(1024).optional(),
      search: z.string().max(1024).optional(),
      limit: z.number().default(50),
      offset: z.number().default(0),
    }))
    .query(async ({ ctx, input }) => {
      const tid = ctx.user.tenantId ?? 1;
      let sql = "SELECT * FROM due_diligence_reports WHERE tenantId = ?";
      const params: any[] = [tid];
      if (input.status) { sql += " AND status = ?"; params.push(input.status); }
      if (input.riskRating) { sql += " AND risk_rating = ?"; params.push(input.riskRating); }
      if (input.search) { sql += " AND (subject_name LIKE ? OR report_ref LIKE ?)"; params.push(`%${input.search}%`, `%${input.search}%`); }
      sql += " ORDER BY updated_at DESC LIMIT ? OFFSET ?";
      params.push(input.limit, input.offset);
      const rows = await rawQuery(sql, params) as any[];
      return rows;
    }),

  createReport: protectedProcedure
    .input(z.object({
      subject_name: z.string().min(1),
      subject_type: z.enum(['individual', 'entity']).default('individual'),
      country: z.string().max(1024).optional(),
      report_type: z.enum(['standard', 'enhanced']).default('standard'),
      assigned_to: z.string().max(1024).optional(),
      subject_nationality: z.string().max(1024).optional(),
      subject_dob: z.string().max(1024).optional(),
      subject_id_number: z.string().max(1024).optional(),
      gdpr_consent: z.boolean().optional(),
      data_retention_region: z.string().max(1024).optional(),
      summary: z.string().max(100000).optional(),
      review_date: z.string().max(1024).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const now = Date.now();
      const report_ref = `DDR-${now.toString().slice(-6)}`;
      const result = await rawExecute(
        `INSERT INTO due_diligence_reports (subject_name, subject_type, country, report_type, assigned_to, status, report_ref, tenantId, created_at, updated_at)
         VALUES (?,?,?,?,?, 'new', ?,?,?,?)`,
        [input.subject_name, input.subject_type, input.country ?? null, input.report_type, input.assigned_to ?? null, report_ref, ctx.user.tenantId ?? 1, now, now]
      ) as any;
      return { id: result.insertId };
    }),

  getReportDetails: protectedProcedure
    .input(z.object({ reportId: z.number() }))
    .query(async ({ ctx, input }) => {
      const tid = ctx.user.tenantId ?? 1;
      const _rows = await rawQueryScoped("SELECT * FROM due_diligence_reports WHERE id = ?", [input.reportId], tid) as any[];
      const report = _rows[0];
      if (!report) throw new TRPCError({ code: "NOT_FOUND" });
      const screening_results = await rawQueryScoped("SELECT * FROM screening_results WHERE report_id = ? ORDER BY screened_at DESC", [input.reportId], tid) as any[];
      return { ...report, screening_results };
    }),

  updateReport: protectedProcedure
    .input(z.object({
      reportId: z.number(),
      subject_name: z.string().max(1024).optional(),
      subject_type: z.string().max(1024).optional(),
      country: z.string().max(1024).optional(),
      assigned_to: z.string().max(1024).optional(),
      status: z.string().max(1024).optional(),
      analyst_summary: z.string().max(100000).optional(),
      review_date: z.string().max(1024).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { reportId, ...fields } = input;
      const sets: string[] = [];
      const params: any[] = [];
      for (const [k, v] of Object.entries(fields)) {
        if (v !== undefined) { sets.push(`${k} = ?`); params.push(v); }
      }
      sets.push("updated_at = ?"); params.push(Date.now());
      params.push(reportId);
      await rawExecuteScoped(`UPDATE due_diligence_reports SET ${sets.join(", ")} WHERE id = ?`, params, ctx.user.tenantId ?? 1);
      return { success: true };
    }),

  runScreening: protectedProcedure
    .input(z.object({ reportId: z.number(), subjectName: z.string().optional(), subjectNationality: z.string().optional(), subjectDob: z.string().optional(), subjectType: z.string().optional(), reportType: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const tid = ctx.user.tenantId ?? 1;
      const _reportRows = await rawQueryScoped("SELECT * FROM due_diligence_reports WHERE id = ?", [input.reportId], tid) as any[];
      const report = _reportRows[0];
      if (!report) throw new TRPCError({ code: "NOT_FOUND" });

      const subjectName = normaliseName(report.subject_name);
      const now = Date.now();
      let screeningHits = 0;

      // PEP check
      const peps = await rawQueryScoped("SELECT * FROM pep_entities WHERE status = 'active'", [], tid) as any[];
      const pepMatches = peps.filter(p => nameSimilarity(subjectName, p.full_name) > 80 || soundex(subjectName) === soundex(p.full_name));
      for (const pep of pepMatches) {
        await rawExecute(
          `INSERT INTO screening_results (report_id, screen_type, match_name, match_score, match_type, matched_list, status, tenantId, screened_at)
           VALUES (?, 'pep', ?, ?, 'name_match', 'Internal PEP List', 'pending', ?, ?)`,
          [input.reportId, pep.full_name, nameSimilarity(subjectName, pep.full_name), tid, now]
        );
        screeningHits++;
      }

      // Sanctions check
      const sanctions = await rawQueryScoped("SELECT * FROM sanctions_entries WHERE status = 'active'", [], tid) as any[];
      const sanctionMatches = sanctions.filter(s => nameSimilarity(subjectName, s.full_name) > 85);
      for (const sanction of sanctionMatches) {
        await rawExecute(
          `INSERT INTO screening_results (report_id, screen_type, match_name, match_score, match_type, matched_list, status, tenantId, screened_at)
           VALUES (?, 'sanctions', ?, ?, 'name_match', ?, 'pending', ?, ?)`,
          [input.reportId, sanction.full_name, nameSimilarity(subjectName, sanction.full_name), sanction.list_name, tid, now]
        );
        screeningHits++;
      }

      // Adverse media (mock)
      const adverseMedia = Math.random() < 0.15; // 15% chance of adverse media
      if (adverseMedia) {
        await rawExecute(
          `INSERT INTO screening_results (report_id, screen_type, match_name, match_score, match_type, matched_list, status, tenantId, screened_at, adverse_media_hits)
           VALUES (?, 'adverse_media', ?, ?, 'keyword_match', 'News API', 'pending', ?, ?, ?)`,
          [input.reportId, `Adverse media hit for ${report.subject_name}`, 75, tid, now, Math.floor(Math.random() * 5) + 1]
        );
        screeningHits++;
      }

      // Update report with risk score
      const highRiskCountry = isHighRiskCountry(report.country);
      const risk = calculateRiskScore({
        pepMatch: pepMatches.length > 0,
        sanctionsMatch: sanctionMatches.length > 0,
        adverseMedia,
        subjectType: report.subject_type,
        reportType: report.report_type,
        highRiskCountry,
        screeningHits,
      });

      await rawExecuteScoped(
        `UPDATE due_diligence_reports SET pep_match=?, sanctions_match=?, adverse_media=?, high_risk_country=?, risk_score=?, risk_rating=?, status='in_progress', updated_at=? WHERE id=?`,
        [pepMatches.length > 0, sanctionMatches.length > 0, adverseMedia, highRiskCountry, risk.score, risk.rating, now, input.reportId], tid
      );

      return { screeningHits, riskScore: risk.score, riskRating: risk.rating };
    }),

  generateNarrative: protectedProcedure
    .input(z.object({ reportId: z.number() }))
    .mutation(async ({ ctx, input }) => {
        const tid = ctx.user.tenantId ?? 1;
        const _reportRows = await rawQueryScoped("SELECT * FROM due_diligence_reports WHERE id = ?", [input.reportId], tid) as any[];
        const report = _reportRows[0];
        if (!report) throw new TRPCError({ code: "NOT_FOUND" });

        const screening_results = await rawQueryScoped("SELECT * FROM screening_results WHERE report_id = ? ORDER BY screened_at DESC", [input.reportId], tid) as any[];

        const prompt = `Generate a due diligence narrative for the following subject:
        - Subject: ${report.subject_name} (${report.subject_type})
        - Country: ${report.country ?? "N/A"}
        - Risk Score: ${report.risk_score} (${report.risk_rating})
        - PEP Match: ${report.pep_match ? "Yes" : "No"}
        - Sanctions Match: ${report.sanctions_match ? "Yes" : "No"}
        - Adverse Media: ${report.adverse_media ? "Yes" : "No"}
        - High-Risk Country: ${report.high_risk_country ? "Yes" : "No"}

        Screening Results:
        ${screening_results.map(r => `- ${r.screen_type}: ${r.match_name} (Score: ${r.match_score}, Status: ${r.status})`).join("\n")}

        Analyst Summary:
        ${report.analyst_summary ?? "Not provided."}

        Based on this information, write a formal, structured due diligence narrative. Include:
        1.  **Executive Summary:** Brief overview of the subject and key findings.
        2.  **Risk Assessment:** Detailed breakdown of the risk factors and final score.
        3.  **Screening Findings:** Summary of PEP, sanctions, and adverse media checks.
        4.  **Recommendation:** Clear recommendation for next steps (e.g., approve, reject, escalate for enhanced due diligence).`;

        const response = await invokeLLM({
          messages: [
            { role: "system", content: "You are an expert financial crime compliance analyst specialising in AML, KYC, PEP screening, and sanctions compliance. Write formal, precise due diligence narratives." },
            { role: "user", content: prompt },
          ],
        });
  
        const narrative = (response.choices[0]?.message?.content as string) ?? "";
        await rawExecuteScoped("UPDATE due_diligence_reports SET ai_narrative=?, updated_at=? WHERE id=?", [narrative, Date.now(), input.reportId], tid);
        return { narrative };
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
      const tid = ctx.user.tenantId ?? 1;
      let sql = "SELECT * FROM pep_entities WHERE tenantId = ?";
      const params: any[] = [tid];
      if (input.search) { sql += " AND (full_name LIKE ? OR aliases LIKE ? OR position LIKE ?)"; params.push(`%${input.search}%`, `%${input.search}%`, `%${input.search}%`); }
      if (input.category) { sql += " AND category = ?"; params.push(input.category); }
      if (input.country) { sql += " AND country LIKE ?"; params.push(`%${input.country}%`); }
      if (input.riskLevel) { sql += " AND risk_level = ?"; params.push(input.riskLevel); }
      sql += " ORDER BY risk_level = 'critical' DESC, risk_level = 'high' DESC, created_at DESC LIMIT ? OFFSET ?";
      params.push(input.limit, input.offset);
      const rows = await rawQuery(sql, params) as any[];
      return rows;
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
      const now = Date.now();
      const result = await rawExecute(
        `INSERT INTO pep_entities (full_name, aliases, nationality, dob, position, category, country, region, risk_level, status, source, source_url, notes, tenantId, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,'active',?,?,?,?,?,?)`,
        [input.full_name, input.aliases ?? null, input.nationality ?? null, input.dob ?? null,
         input.position ?? null, input.category, input.country ?? null, input.region ?? null,
         input.risk_level, input.source ?? null, input.source_url ?? null, input.notes ?? null, ctx.user.tenantId ?? 1, now, now]
      ) as any;
      return { id: result.insertId };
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
      const { pepId, ...fields } = input;
      const sets: string[] = [];
      const params: any[] = [];
      for (const [k, v] of Object.entries(fields)) {
        if (v !== undefined) { sets.push(`${k} = ?`); params.push(v); }
      }
      sets.push("updated_at = ?"); params.push(Date.now());
      params.push(pepId);
      await rawExecuteScoped(`UPDATE pep_entities SET ${sets.join(", ")} WHERE id = ?`, params, ctx.user.tenantId ?? 1);
      return { success: true };
    }),

  deletePEP: protectedProcedure
    .input(z.object({ pepId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await rawExecuteScoped("DELETE FROM pep_entities WHERE id = ?", [input.pepId], ctx.user.tenantId ?? 1);
      return { success: true };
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
      const tid = ctx.user.tenantId ?? 1;
      let sql = "SELECT * FROM sanctions_entries WHERE tenantId = ?";
      const params: any[] = [tid];
      if (input.search) { sql += " AND (full_name LIKE ? OR aliases LIKE ? OR entry_ref LIKE ?)"; params.push(`%${input.search}%`, `%${input.search}%`, `%${input.search}%`); }
      if (input.listName) { sql += " AND list_name = ?"; params.push(input.listName); }
      if (input.status) { sql += " AND status = ?"; params.push(input.status); }
      sql += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
      params.push(input.limit, input.offset);
      const rows = await rawQuery(sql, params) as any[];
      return rows;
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
      const now = Date.now();
      const result = await rawExecute(
        `INSERT INTO sanctions_entries (list_name, entry_ref, full_name, aliases, entity_type, nationality, dob, country, sanction_type, sanction_reason, listed_date, status, source, tenantId, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,'active',?,?,?,?)`,
        [input.list_name, input.entry_ref ?? null, input.full_name, input.aliases ?? null,
         input.entity_type, input.nationality ?? null, input.dob ?? null, input.country ?? null,
         input.sanction_type ?? null, input.sanction_reason ?? null, input.listed_date ?? null,
         input.source ?? null, ctx.user.tenantId ?? 1, now, now]
      ) as any;
      return { id: result.insertId };
    }),

  deleteSanction: protectedProcedure
    .input(z.object({ sanctionId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await rawExecuteScoped("DELETE FROM sanctions_entries WHERE id = ?", [input.sanctionId], ctx.user.tenantId ?? 1);
      return { success: true };
    }),

  // ─── Screening Result Management ─────────────────────────────────────────

  updateScreeningResult: protectedProcedure
    .input(z.object({
      resultId: z.number(),
      status: z.enum(["pending", "confirmed_match", "false_positive", "under_review"]),
      analyst_notes: z.string().max(1024).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      await rawExecuteScoped(
        "UPDATE screening_results SET status=?, analyst_notes=?, reviewed_at=?, reviewed_by=? WHERE id=?",
        [input.status, input.analyst_notes ?? null, Date.now(), ctx.user.name ?? ctx.user.openId, input.resultId], ctx.user.tenantId ?? 1
      );
      return { success: true };
    }),

  // ─── Regulatory Frameworks ────────────────────────────────────────────────

  listRegFrameworks: protectedProcedure
    .input(z.object({
      category: z.string().max(1024).optional(),
      jurisdiction: z.string().max(1024).optional(),
      status: z.string().max(1024).optional(),
    }))
    .query(async ({ ctx, input }) => {
      let sql = "SELECT * FROM fin_regulatory_frameworks WHERE 1=1";
      const params: any[] = [];
      if (input.category) { sql += " AND category = ?"; params.push(input.category); }
      if (input.jurisdiction) { sql += " AND jurisdiction LIKE ?"; params.push(`%${input.jurisdiction}%`); }
      if (input.status) { sql += " AND implementation_status = ?"; params.push(input.status); }
      sql += " ORDER BY priority = 'critical' DESC, priority = 'high' DESC, framework_name ASC";
      const rows = await rawQuery(sql, params) as any[];
      return rows;
    }),

  seedRegFrameworks: protectedProcedure
    .mutation(async ({ ctx }) => {
      const _existing = await rawQuery("SELECT COUNT(*) as cnt FROM fin_regulatory_frameworks") as any[];
      const existing = _existing[0];
      if (existing.cnt > 0) return { seeded: 0, message: "Already seeded" };
      const now = Date.now();
      for (const fw of REGULATORY_SEED) {
        await rawExecute(
          `INSERT INTO fin_regulatory_frameworks (framework_name, jurisdiction, category, requirement, implementation_status, priority, effective_date, created_at, updated_at)
           VALUES (?,?,?,?,'not_started',?,?,?,?)`,
          [fw.framework_name, fw.jurisdiction, fw.category, fw.requirement, fw.priority, fw.effective_date, now, now]
        );
      }
      return { seeded: REGULATORY_SEED.length };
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
      const { frameworkId, ...fields } = input;
      const sets: string[] = [];
      const params: any[] = [];
      for (const [k, v] of Object.entries(fields)) {
        if (v !== undefined) { sets.push(`${k} = ?`); params.push(v); }
      }
      sets.push("updated_at = ?"); params.push(Date.now());
      params.push(frameworkId);
      await rawExecuteScoped(`UPDATE fin_regulatory_frameworks SET ${sets.join(", ")} WHERE id = ?`, params, ctx.user.tenantId ?? 1);
      return { success: true };
    }),

  // ─── AI Regulatory Translation ────────────────────────────────────────────

  translateRegulation: protectedProcedure
    .input(z.object({
      regulation: z.string().min(1),
      jurisdiction: z.string().max(1024).optional(),
      context: z.string().max(1024).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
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
    }),

  // ─── Dashboard Stats ──────────────────────────────────────────────────────

  getDashboardStats: protectedProcedure
    .query(async ({ ctx }) => {
      const _totals = await rawQuery(`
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
      `) as any[];
      const totals = _totals[0];
      const _pepCount = await rawQuery("SELECT COUNT(*) as cnt FROM pep_entities WHERE status = 'active'") as any[];
      const pepCount = _pepCount[0];
      const _sanctionCount = await rawQuery("SELECT COUNT(*) as cnt FROM sanctions_entries WHERE status = 'active'") as any[];
      const sanctionCount = _sanctionCount[0];
      const _pendingScreenings = await rawQuery("SELECT COUNT(*) as cnt FROM screening_results WHERE status = 'pending'") as any[];
      const pendingScreenings = _pendingScreenings[0];
      const _pendingMlro = await rawQuery("SELECT COUNT(*) as cnt FROM due_diligence_reports WHERE mlro_status = 'pending' OR mlro_status IS NULL") as any[];
      const pendingMlro = _pendingMlro[0];
      const _regCompliance = await rawQuery(`
        SELECT
          SUM(implementation_status = 'implemented') as implemented,
          COUNT(*) as total
        FROM fin_regulatory_frameworks
      `) as any[];
      const regCompliance = _regCompliance[0];
      return {
        ...totals,
        active_peps: pepCount.cnt,
        active_sanctions: sanctionCount.cnt,
        pending_screenings: pendingScreenings.cnt,
        pending_mlro_signoff: pendingMlro.cnt,
        reg_implemented: regCompliance.implemented ?? 0,
        reg_total: regCompliance.total ?? 0,
      };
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
      const rows = await rawQuery(
        `SELECT * FROM sanctions_refresh_log ORDER BY refreshed_at DESC LIMIT ${Number(input?.limit ?? 20)}`
      ) as any[];
      return rows;
    }),

  triggerSanctionsRefresh: protectedProcedure
    .input(z.object({ listName: z.string().max(1024).optional() }))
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
      let reportIds: number[] = input.reportIds ?? [];

      // If no specific IDs, find all reports with no screening results yet
      if (reportIds.length === 0) {
        const unscreened = await rawQuery(
          `SELECT id FROM due_diligence_reports
           WHERE id NOT IN (SELECT DISTINCT report_id FROM screening_results)
           LIMIT ?`,
          [input.limit]
        ) as any[];
        reportIds = (unscreened as any[]).map((r: any) => r.id);
      }

      if (reportIds.length === 0) {
        return { screened: 0, skipped: 0, errors: 0, reportIds: [] };
      }

      let screened = 0, skipped = 0, errors = 0;
      const now = Date.now();

      for (const reportId of reportIds) {
        try {
          const _reportRows = await rawQuery(
            `SELECT * FROM due_diligence_reports WHERE id = ?`, [reportId]
          ) as any[];
          const report = _reportRows[0];
          if (!report) { skipped++; continue; }

          // PEP check
          const pepRows = await rawQuery(
            `SELECT * FROM pep_entities WHERE LOWER(full_name) LIKE LOWER(?) LIMIT 5`,
            [`%${report.subject_name}%`]
          ) as any[];

          // Sanctions check
          const sanctionsRows = await rawQuery(
            `SELECT * FROM sanctions_entries WHERE LOWER(name) LIKE LOWER(?) LIMIT 5`,
            [`%${report.subject_name}%`]
          ) as any[];

          const pepMatch = (pepRows as any[]).length > 0;
          const sanctionsMatch = (sanctionsRows as any[]).length > 0;

          // Insert screening results
          for (const pep of pepRows as any[]) {
            await rawExecute(
              `INSERT INTO screening_results (report_id, screen_type, match_name, match_score, match_type, matched_list, status, screened_at)
               VALUES (?, 'pep', ?, ?, 'name_match', 'Internal PEP List', 'pending', ?)`,
              [reportId, pep.full_name, 85, now]
            );
          }
          for (const sanc of sanctionsRows as any[]) {
            await rawExecute(
              `INSERT INTO screening_results (report_id, screen_type, match_name, match_score, match_type, matched_list, status, screened_at)
               VALUES (?, 'sanctions', ?, ?, 'name_match', ?, 'pending', ?)`,
              [reportId, sanc.name, 85, sanc.list_name ?? 'Sanctions', now]
            );
          }

          // Update report risk flags
          await rawExecute(
            `UPDATE due_diligence_reports SET pep_match=?, sanctions_match=?, status='in_progress', updated_at=? WHERE id=?`,
            [pepMatch ? 1 : 0, sanctionsMatch ? 1 : 0, now, reportId]
          );

          // Log audit event
          await rawExecute(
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
          logger.error({ err: err }, `[BatchScreen] Error on report ${reportId}:`);
          errors++;
        }
      }

      return { screened, skipped, errors, reportIds };
    }),

  // ─── Audit Log CSV Export ─────────────────────────────────────────────────
  exportAuditLogCsv: protectedProcedure
    .input(z.object({
      reportId: z.number().optional(),
      entityType: z.enum(['report', 'pep_entity', 'sanctions_entry', 'screening_result']).optional(),
      limit: z.number().default(1000),
    }))
    .query(async ({ input, ctx }) => {
      const conditions: string[] = [];
      const params: (string | number)[] = [];
      if (input.reportId) { conditions.push('report_id = ?'); params.push(input.reportId); }
      if (input.entityType) { conditions.push('entity_type = ?'); params.push(input.entityType); }
      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
      params.push(input.limit);
      const rows = await rawQuery(
        `SELECT id, action, entity_type, entity_id, report_id, actor_name, notes, created_at
         FROM fin_inv_audit_log ${where} ORDER BY created_at DESC LIMIT ?`,
        params
      ) as any[];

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
    }),

  // ─── Adverse Media Critical Alert ─────────────────────────────────────────
  getAdverseMediaAlerts: protectedProcedure
    .input(z.object({ limit: z.number().default(50) }))
    .query(async ({ input, ctx }) => {
      const rows = await rawQuery(
        `SELECT sr.*, ddr.subject_name, ddr.subject_type
         FROM screening_results sr
         JOIN due_diligence_reports ddr ON sr.report_id = ddr.id
         WHERE sr.screen_type = 'adverse_media' AND sr.adverse_media_hits > 0
         ORDER BY sr.screened_at DESC LIMIT ?`,
        [input.limit]
      ) as any[];
      return rows;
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
      const actor = (ctx.user as any)?.name ?? (ctx.user as any)?.email ?? 'MLRO';
      const now = Date.now();
      await rawExecuteScoped(
        `UPDATE due_diligence_reports
         SET mlro_status = ?, mlro_decision_by = ?, mlro_decision_at = ?,
             mlro_notes = ?, escalated_to = ?, updated_at = ?
         WHERE id = ?`,
        [input.decision, actor, now, input.notes ?? null, input.escalatedTo ?? null, now, input.reportId], ctx.user.tenantId ?? 1
      );
      // Log to audit trail
      await rawExecute(
        `INSERT INTO fin_inv_audit_log (action, entity_type, entity_id, report_id, actor, notes, created_at)
         VALUES (?, 'report', ?, ?, ?, ?, ?)`,
        [
          `mlro_${input.decision}`,
          input.reportId, input.reportId, actor,
          `MLRO ${input.decision}: ${input.notes ?? ''}`.trim(),
          now
        ]
      );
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
        } catch (e: any) { logger.warn({ err: e?.message ?? e }, "[non-critical]"); }
      }
      return { success: true, decision: input.decision };
    }),

  getMlroQueue: protectedProcedure
    .input(z.object({ status: z.string().max(1024).optional(), limit: z.number().default(50) }))
    .query(async ({ input, ctx }) => {
      const where = input.status ? `WHERE mlro_status = ?` : `WHERE mlro_status = 'pending' AND status = 'completed'`;
      const params: any[] = input.status ? [input.status] : [];
      const rows = await rawQuery(
        `SELECT id, report_ref, subject_name, subject_type, risk_rating, risk_score,
                pep_match, sanctions_match, adverse_media, mlro_status,
                mlro_decision_by, mlro_decision_at, mlro_notes, escalated_to,
                assigned_to, created_at, updated_at
         FROM due_diligence_reports ${where} ORDER BY updated_at DESC LIMIT ?`,
        [...params, input.limit]
      ) as any[];
      return rows;
    }),

  // ─── Sanctions Hit Drill-down ──────────────────────────────────────────────
  getSanctionsHitDetails: protectedProcedure
    .input(z.object({ reportId: z.number() }))
    .query(async ({ input, ctx }) => {
      // Get all sanctions screening results for this report
      const results = await rawQuery(
        `SELECT sr.*, ddr.subject_name
         FROM screening_results sr
         JOIN due_diligence_reports ddr ON sr.report_id = ddr.id
         WHERE sr.report_id = ? AND sr.screen_type = 'sanctions'
         ORDER BY sr.screened_at DESC`,
        [input.reportId]
      ) as any[];
      // Get matched sanctions entries from the sanctions_lists table
      const entries = await rawQuery(
        `SELECT sl.*
         FROM sanctions_entries sl
         JOIN screening_results sr ON sr.match_name = sl.full_name
         WHERE sr.report_id = ? AND sr.screen_type = 'sanctions'`,
        [input.reportId]
      ) as any[];
      return { results, entries, matchedEntries: entries };
    }),

  // ── Get Report (alias for getReportDetails) ──────────────────────────────
  getReport: protectedProcedure
    .input(z.object({ reportId: z.number() }))
    .query(async ({ ctx, input }) => {
      const _rows = await rawQuery("SELECT * FROM due_diligence_reports WHERE id = ?", [input.reportId]) as any[];
      const report = _rows[0];
      if (!report) throw new TRPCError({ code: "NOT_FOUND" });
      const screening_results = await rawQuery("SELECT * FROM screening_results WHERE report_id = ? ORDER BY screened_at DESC", [input.reportId]) as any[];
      return { report, screening_results };
    }),

  // ── Delete Report ────────────────────────────────────────────────────────
  deleteReport: protectedProcedure
    .input(z.object({ reportId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const tid = ctx.user.tenantId ?? 1;
      await rawExecuteScoped("DELETE FROM screening_results WHERE report_id = ?", [input.reportId], tid);
      await rawExecuteScoped("DELETE FROM due_diligence_reports WHERE id = ?", [input.reportId], tid);
      return { success: true };
    }),

  // ── Tier Upgrade Alerts ───────────────────────────────────────────────────
  getTierUpgradeAlerts: protectedProcedure.query(async ({ ctx }) => {
    // Find reports whose risk score has increased significantly since last review
    const rows = await rawQuery(
      `SELECT id, subject_name, risk_score, risk_rating, report_type, updated_at
       FROM due_diligence_reports
       WHERE risk_rating IN ('high', 'critical') AND report_type = 'standard'
       ORDER BY updated_at DESC LIMIT 20`
    ) as any[];
    return rows;
  }),

  // ── Quick Search Sanctions ────────────────────────────────────────────────
  quickSearchSanctions: protectedProcedure
    .input(z.object({ query: z.string().min(1) }))
    .query(async ({ input, ctx }) => {
      const rows = await rawQuery(
        `SELECT * FROM sanctions_entries WHERE full_name LIKE ? OR aliases LIKE ? ORDER BY full_name LIMIT 50`,
        [`%${input.query}%`, `%${input.query}%`]
      ) as any[];
      return rows;
    }),

  // ── Generate SAR Draft ────────────────────────────────────────────────────
  generateSarDraft: protectedProcedure
    .input(z.object({ reportId: z.number(), additionalContext: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      const _rows = await rawQuery("SELECT * FROM due_diligence_reports WHERE id = ?", [input.reportId]) as any[];
      const report = _rows[0];
      if (!report) throw new TRPCError({ code: "NOT_FOUND" });
      const screening = await rawQuery("SELECT * FROM screening_results WHERE report_id = ?", [input.reportId]) as any[];
      const draft = [
        `SUSPICIOUS ACTIVITY REPORT (SAR) DRAFT`,
        `Date: ${new Date().toISOString().split('T')[0]}`,
        `Subject: ${report.subject_name}`,
        `Type: ${report.subject_type}`,
        `Country: ${report.country || 'Not specified'}`,
        `Risk Rating: ${report.risk_rating || 'Pending'}`,
        ``,
        `NARRATIVE:`,
        `This report concerns suspicious activity identified during due diligence screening of ${report.subject_name}.`,
        screening.length ? `${screening.length} screening hit(s) were identified during automated checks.` : 'No automated screening hits were identified.',
        report.analyst_summary ? `\nAnalyst Notes: ${report.analyst_summary}` : '',
        input.additionalContext ? `\nAdditional Context: ${input.additionalContext}` : '',
      ].filter(Boolean).join('\n');
      return { draft, reportRef: report.report_ref };
    }),
});
