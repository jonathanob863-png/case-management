/**
 * SAR/STR Report Generator — pre-populates Suspicious Activity Reports
 * from KYC/AML subject profiles and AML flags.
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { invokeLLM } from "../_core/llm";

export const sarGeneratorRouter = router({
  /** Generate a SAR from a KYC profile */
  generateFromProfile: protectedProcedure
    .input(z.object({ profileId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      // Fetch the KYC profile
      const profiles = await rawQuery(
        `SELECT * FROM kyc_profiles WHERE id = ?`, [input.profileId]
      ) as any[];
      if (!profiles.length) throw new TRPCError({ code: "NOT_FOUND", message: "KYC profile not found" });
      const profile = profiles[0];

      // Fetch AML searches for this profile
      const searches = await rawQuery(
        `SELECT * FROM aml_searches WHERE profile_id = ? ORDER BY searched_at DESC LIMIT 20`, [input.profileId]
      ) as any[];

      // Build the SAR template with profile data
      const sarData = {
        reportType: "SAR",
        status: "draft",
        subjectName: profile.full_name || "",
        subjectDob: profile.date_of_birth || "",
        subjectNationality: profile.nationality || "",
        subjectAddress: profile.address || "",
        subjectIdType: profile.id_type || "",
        subjectIdNumber: profile.id_number || "",
        occupation: profile.occupation || "",
        sourceOfWealth: profile.source_of_wealth || "",
        sourceOfFunds: profile.source_of_funds || "",
        pepStatus: profile.pep_status || "not_pep",
        riskScore: profile.risk_score || "unknown",
        riskNarrative: profile.risk_narrative || "",
        amlFlags: profile.aml_flags_json || "[]",
        searchResults: JSON.stringify(searches.map((s: any) => ({
          platform: s.platform,
          query: s.search_query,
          resultCount: s.result_count,
          flagged: s.flagged_results,
          date: s.searched_at,
        }))),
        generatedBy: ctx.user?.name || "Unknown",
        generatedAt: Date.now(),
        kycProfileId: input.profileId,
      };

      // Use AI to draft the narrative sections
      const profileSummary = `Subject: ${sarData.subjectName}, DOB: ${sarData.subjectDob}, Nationality: ${sarData.subjectNationality}, Occupation: ${sarData.occupation}, PEP Status: ${sarData.pepStatus}, Risk Score: ${sarData.riskScore}, Source of Wealth: ${sarData.sourceOfWealth}, Source of Funds: ${sarData.sourceOfFunds}, AML Flags: ${sarData.amlFlags}, Risk Narrative: ${sarData.riskNarrative}`;

      let aiNarrative = "";
      try {
        const resp = await invokeLLM({
          messages: [
            { role: "system", content: `You are a compliance officer drafting a Suspicious Activity Report (SAR). Write a professional narrative section for the SAR based on the subject profile data provided. Include:
1. Reason for suspicion
2. Summary of suspicious activity/indicators
3. Subject background and risk factors
4. AML red flags identified
5. Recommended actions

Use formal regulatory language. Do NOT fabricate any facts — only use the data provided. If information is missing, note it as "Not available" rather than guessing.` },
            { role: "user", content: profileSummary },
          ],
        });
        const content = resp.choices?.[0]?.message?.content;
        aiNarrative = typeof content === "string" ? content : "";
      } catch {
        aiNarrative = "[AI narrative generation failed — please draft manually]";
      }

      // Save the SAR to database
      await rawExecute(
        `CREATE TABLE IF NOT EXISTS sar_reports (
          id INT AUTO_INCREMENT PRIMARY KEY,
          tenant_id INT NOT NULL DEFAULT 1,
          report_type ENUM('SAR','STR') NOT NULL DEFAULT 'SAR',
          status ENUM('draft','review','submitted','rejected') NOT NULL DEFAULT 'draft',
          kyc_profile_id INT,
          subject_name VARCHAR(512),
          subject_data_json TEXT,
          narrative TEXT,
          ai_narrative TEXT,
          generated_by VARCHAR(256),
          reviewed_by VARCHAR(256),
          submitted_at TIMESTAMP NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_sar_tenant (tenant_id),
          INDEX idx_sar_profile (kyc_profile_id)
        )`
      );

      const result = await rawExecute(
        `INSERT INTO sar_reports (tenant_id, report_type, status, kyc_profile_id, subject_name, subject_data_json, narrative, ai_narrative, generated_by)
         VALUES (1, 'SAR', 'draft', ?, ?, ?, '', ?, ?)`,
        [input.profileId, sarData.subjectName, JSON.stringify(sarData), aiNarrative, sarData.generatedBy]
      );

      return {
        success: true,
        sarId: (result as any).insertId,
        subjectName: sarData.subjectName,
        aiNarrative,
      };
    }),

  /** List SAR/STR reports */
  list: protectedProcedure
    .input(z.object({
      status: z.string().optional(),
      search: z.string().optional(),
    }))
    .query(async ({ input }) => {
      const conditions: string[] = ["tenant_id = 1"];
      const params: any[] = [];
      if (input.status) { conditions.push("status = ?"); params.push(input.status); }
      if (input.search) { conditions.push("(subject_name LIKE ? OR narrative LIKE ?)"); params.push(`%${input.search}%`, `%${input.search}%`); }
      try {
        const rows = await rawQuery(
          `SELECT id, report_type AS reportType, status, kyc_profile_id AS kycProfileId,
                  subject_name AS subjectName, narrative, ai_narrative AS aiNarrative,
                  generated_by AS generatedBy, reviewed_by AS reviewedBy,
                  submitted_at AS submittedAt, created_at AS createdAt
           FROM sar_reports WHERE ${conditions.join(" AND ")}
           ORDER BY created_at DESC LIMIT 100`,
          params
        );
        return rows;
      } catch {
        return [];
      }
    }),

  /** Get a single SAR */
  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery(
        `SELECT id, report_type AS reportType, status, kyc_profile_id AS kycProfileId,
                subject_name AS subjectName, subject_data_json AS subjectDataJson,
                narrative, ai_narrative AS aiNarrative,
                generated_by AS generatedBy, reviewed_by AS reviewedBy,
                submitted_at AS submittedAt, created_at AS createdAt
         FROM sar_reports WHERE id = ?`, [input.id]
      );
      if (!rows.length) throw new TRPCError({ code: "NOT_FOUND", message: "SAR not found" });
      return rows[0];
    }),

  /** Update SAR narrative/status */
  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      narrative: z.string().optional(),
      status: z.enum(["draft", "review", "submitted", "rejected"]).optional(),
      reviewedBy: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const sets: string[] = [];
      const params: any[] = [];
      if (input.narrative !== undefined) { sets.push("narrative = ?"); params.push(input.narrative); }
      if (input.status !== undefined) {
        sets.push("status = ?"); params.push(input.status);
        if (input.status === "submitted") { sets.push("submitted_at = NOW()"); }
      }
      if (input.reviewedBy !== undefined) { sets.push("reviewed_by = ?"); params.push(input.reviewedBy); }
      if (sets.length === 0) return { success: true };
      params.push(input.id);
      await rawExecute(`UPDATE sar_reports SET ${sets.join(", ")} WHERE id = ?`, params);
      return { success: true };
    }),

  /** Delete a SAR */
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute(`DELETE FROM sar_reports WHERE id = ?`, [input.id]);
      return { success: true };
    }),
});
