/**
 * Investigation Case Files Router — 5 W's Framework
 * Handles case file CRUD, checklist management, and AI-powered analysis
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { invokeLLM } from "../_core/llm";

const CASE_TYPES = [
  "Financial Crime", "Fraud", "Corruption", "Cyber Crime",
  "HR / Misconduct", "Physical Security", "Reputational Risk",
  "Sanctions / Compliance", "Insider Threat", "Supply Chain",
  "Counter-Terrorism", "Other"
] as const;

const STATUSES = [
  "intake", "scoping", "active_investigation", "analysis",
  "report_drafting", "review", "closed", "referred"
] as const;

export const investigationCaseFilesRouter = router({
  list: protectedProcedure
    .input(z.object({
      search: z.string().optional(),
      status: z.string().optional(),
      caseType: z.string().optional(),
      includeSamples: z.boolean().optional().default(true),
    }))
    .query(async ({ input }) => {
      let sql = "SELECT id, caseRef, title, caseType, priority, status, classification, leadInvestigator, createdBy, region, isSampleCase, isTemplate, incidentDate, targetCompletionDate, createdAt, updatedAt FROM investigation_case_files WHERE deletedAt IS NULL";
      const params: any[] = [];
      if (input.search) {
        sql += " AND (title LIKE ? OR caseRef LIKE ?)";
        params.push(`%${input.search}%`, `%${input.search}%`);
      }
      if (input.status) { sql += " AND status = ?"; params.push(input.status); }
      if (input.caseType) { sql += " AND caseType = ?"; params.push(input.caseType); }
      sql += " ORDER BY isSampleCase DESC, createdAt DESC LIMIT 100";
      return rawQuery(sql, params);
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery<any>("SELECT * FROM investigation_case_files WHERE id = ? AND deletedAt IS NULL", [input.id]);
      return rows[0] ?? null;
    }),

  save: protectedProcedure
    .input(z.object({
      id: z.number().optional(),
      title: z.string().min(1).max(512),
      caseType: z.enum(CASE_TYPES),
      priority: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
      status: z.enum(STATUSES).optional(),
      classification: z.enum(["UNCLASSIFIED", "RESTRICTED", "CONFIDENTIAL", "SECRET"]).optional(),
      // 5 W's + How (stored as JSON strings)
      who_involved: z.string().optional(),
      what_happened: z.string().optional(),
      when_occurred: z.string().optional(),
      where_occurred: z.string().optional(),
      why_context: z.string().optional(),
      how_method: z.string().optional(),
      // Content
      checklist: z.string().optional(),
      evidenceRegister: z.string().optional(),
      keyFindings: z.string().optional(),
      executiveSummary: z.string().optional(),
      recommendations: z.string().optional(),
      // Links
      linkedEntityGraphId: z.string().optional(),
      linkedCaseId: z.number().optional(),
      // Dates
      incidentDate: z.string().optional(),
      assignedDate: z.string().optional(),
      targetCompletionDate: z.string().optional(),
      closedDate: z.string().optional(),
      // Metadata
      leadInvestigator: z.string().optional(),
      supportingInvestigators: z.string().optional(),
      region: z.string().optional(),
      jurisdiction: z.string().optional(),
      isTemplate: z.boolean().optional(),
      gdprLawfulBasis: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, ...data } = input;
      const cleanData = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
      if (id) {
        const sets = Object.keys(cleanData).map(k => `\`${k}\` = ?`).join(", ");
        await rawExecute(`UPDATE investigation_case_files SET ${sets} WHERE id = ?`, [...Object.values(cleanData), id]);
        return { id };
      } else {
        const ref = `ICF-${Date.now().toString(36).toUpperCase()}`;
        const cols = ["caseRef", "createdBy", ...Object.keys(cleanData)];
        const vals = [ref, ctx.user?.name ?? "system", ...Object.values(cleanData)];
        const placeholders = cols.map(() => "?").join(", ");
        const result = await rawExecute(
          `INSERT INTO investigation_case_files (\`${cols.join("`, `")}\`) VALUES (${placeholders})`,
          vals
        );
        return { id: result.insertId };
      }
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute("UPDATE investigation_case_files SET deletedAt = NOW() WHERE id = ?", [input.id]);
      return { ok: true };
    }),

  // ─── Update checklist item ───────────────────────────────────────────────────
  updateChecklistItem: protectedProcedure
    .input(z.object({
      caseId: z.number(),
      itemId: z.string(),
      completed: z.boolean(),
      completedBy: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const rows = await rawQuery<any>("SELECT checklist FROM investigation_case_files WHERE id = ?", [input.caseId]);
      if (!rows[0]) return { ok: false };
      let checklist: any[] = [];
      try { checklist = JSON.parse(rows[0].checklist || "[]"); } catch { checklist = []; }
      checklist = checklist.map((item: any) =>
        item.id === input.itemId
          ? { ...item, completed: input.completed, completedBy: input.completed ? (input.completedBy ?? ctx.user?.name ?? "unknown") : null, completedAt: input.completed ? new Date().toISOString().split("T")[0] : null }
          : item
      );
      await rawExecute("UPDATE investigation_case_files SET checklist = ? WHERE id = ?", [JSON.stringify(checklist), input.caseId]);
      return { ok: true };
    }),

  // ─── AI 5 W's Analysis ──────────────────────────────────────────────────────
  analyse5Ws: protectedProcedure
    .input(z.object({
      caseType: z.string(),
      who_involved: z.string().optional(),
      what_happened: z.string().optional(),
      when_occurred: z.string().optional(),
      where_occurred: z.string().optional(),
      why_context: z.string().optional(),
      how_method: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const response = await invokeLLM({
        messages: [
          { role: "system", content: "You are an experienced investigator. Analyse the 5 W's of an investigation and provide structured insights. Respond in JSON only." },
          { role: "user", content: `Analyse this investigation case using the 5 W's framework:

Case Type: ${input.caseType}
WHO: ${input.who_involved || "Not specified"}
WHAT: ${input.what_happened || "Not specified"}
WHEN: ${input.when_occurred || "Not specified"}
WHERE: ${input.where_occurred || "Not specified"}
WHY: ${input.why_context || "Not specified"}
HOW: ${input.how_method || "Not specified"}

Provide:
1. Gaps in the 5 W's that need investigation
2. Key investigative leads to pursue
3. Recommended next steps
4. Risk assessment
5. Draft executive summary

Respond in JSON:
{
  "gaps": ["gap 1", "gap 2"],
  "leads": ["lead 1", "lead 2"],
  "nextSteps": ["step 1", "step 2"],
  "riskLevel": "Low|Medium|High|Critical",
  "riskRationale": "explanation",
  "executiveSummary": "draft summary paragraph"
}` },
        ],
      });
      const content = response.choices[0]?.message?.content;
      const text = typeof content === "string" ? content : JSON.stringify(content);
      try { return JSON.parse(text); }
      catch { return { gaps: [], leads: [], nextSteps: [], riskLevel: "Medium", riskRationale: text, executiveSummary: "" }; }
    }),

  // ─── Generate default checklist ─────────────────────────────────────────────
  generateChecklist: protectedProcedure
    .input(z.object({ caseType: z.string() }))
    .query(async ({ input }) => {
      // Return the standard investigation checklist based on case type
      const baseChecklist = [
        // Intake
        { id: "1", stage: "Intake", item: "Complaint / referral received and logged", completed: false, completedBy: null, completedAt: null },
        { id: "2", stage: "Intake", item: "GDPR lawful basis confirmed", completed: false, completedBy: null, completedAt: null },
        { id: "3", stage: "Intake", item: "Classification level assigned", completed: false, completedBy: null, completedAt: null },
        { id: "4", stage: "Intake", item: "Conflict of interest check completed", completed: false, completedBy: null, completedAt: null },
        // Scoping
        { id: "5", stage: "Scoping", item: "5 W's framework completed", completed: false, completedBy: null, completedAt: null },
        { id: "6", stage: "Scoping", item: "Lead investigator assigned", completed: false, completedBy: null, completedAt: null },
        { id: "7", stage: "Scoping", item: "Investigation plan drafted", completed: false, completedBy: null, completedAt: null },
        { id: "8", stage: "Scoping", item: "Jurisdiction and applicable law confirmed", completed: false, completedBy: null, completedAt: null },
        { id: "9", stage: "Scoping", item: "Target completion date set", completed: false, completedBy: null, completedAt: null },
        // Active Investigation
        { id: "10", stage: "Active Investigation", item: "Subject background research completed", completed: false, completedBy: null, completedAt: null },
        { id: "11", stage: "Active Investigation", item: "Evidence preservation / collection initiated", completed: false, completedBy: null, completedAt: null },
        { id: "12", stage: "Active Investigation", item: "Witness / subject interviews conducted", completed: false, completedBy: null, completedAt: null },
        { id: "13", stage: "Active Investigation", item: "Digital / documentary evidence reviewed", completed: false, completedBy: null, completedAt: null },
        { id: "14", stage: "Active Investigation", item: "OSINT / open-source research completed", completed: false, completedBy: null, completedAt: null },
        { id: "15", stage: "Active Investigation", item: "Entity / link analysis completed", completed: false, completedBy: null, completedAt: null },
        // Analysis
        { id: "16", stage: "Analysis", item: "Evidence log finalised and indexed", completed: false, completedBy: null, completedAt: null },
        { id: "17", stage: "Analysis", item: "Red flags / typologies identified", completed: false, completedBy: null, completedAt: null },
        { id: "18", stage: "Analysis", item: "Key findings documented", completed: false, completedBy: null, completedAt: null },
        { id: "19", stage: "Analysis", item: "Gaps in evidence identified", completed: false, completedBy: null, completedAt: null },
        // Report Drafting
        { id: "20", stage: "Report Drafting", item: "Executive summary drafted", completed: false, completedBy: null, completedAt: null },
        { id: "21", stage: "Report Drafting", item: "Recommendations section completed", completed: false, completedBy: null, completedAt: null },
        { id: "22", stage: "Report Drafting", item: "Report proofread and formatted", completed: false, completedBy: null, completedAt: null },
        // Review
        { id: "23", stage: "Review", item: "Peer / SME review completed", completed: false, completedBy: null, completedAt: null },
        { id: "24", stage: "Review", item: "Legal / compliance sign-off obtained", completed: false, completedBy: null, completedAt: null },
        // Closure
        { id: "25", stage: "Closure", item: "Report delivered to requestor / stakeholder", completed: false, completedBy: null, completedAt: null },
        { id: "26", stage: "Closure", item: "Referrals made (law enforcement, regulator, etc.)", completed: false, completedBy: null, completedAt: null },
        { id: "27", stage: "Closure", item: "Case file archived and retention date set", completed: false, completedBy: null, completedAt: null },
        { id: "28", stage: "Closure", item: "Lessons learned documented", completed: false, completedBy: null, completedAt: null },
      ];

      // Add type-specific items
      const typeSpecific: Record<string, Array<{id: string; stage: string; item: string; completed: boolean; completedBy: null; completedAt: null}>> = {
        "Financial Crime": [
          { id: "fc1", stage: "Active Investigation", item: "Financial records / transaction data obtained", completed: false, completedBy: null, completedAt: null },
          { id: "fc2", stage: "Active Investigation", item: "Sanctions and PEP screening conducted", completed: false, completedBy: null, completedAt: null },
          { id: "fc3", stage: "Active Investigation", item: "Adverse media search completed", completed: false, completedBy: null, completedAt: null },
          { id: "fc4", stage: "Active Investigation", item: "Crypto wallet analysis conducted (if applicable)", completed: false, completedBy: null, completedAt: null },
          { id: "fc5", stage: "Active Investigation", item: "Company registry / UBO checked", completed: false, completedBy: null, completedAt: null },
          { id: "fc6", stage: "Closure", item: "SAR / STR filed with relevant authority (if required)", completed: false, completedBy: null, completedAt: null },
        ],
        "HR / Misconduct": [
          { id: "hr1", stage: "Intake", item: "Complainant notified of process and timeline", completed: false, completedBy: null, completedAt: null },
          { id: "hr2", stage: "Intake", item: "Respondent notified and given opportunity to respond", completed: false, completedBy: null, completedAt: null },
          { id: "hr3", stage: "Active Investigation", item: "HR policy review completed", completed: false, completedBy: null, completedAt: null },
          { id: "hr4", stage: "Active Investigation", item: "Employment records reviewed", completed: false, completedBy: null, completedAt: null },
          { id: "hr5", stage: "Closure", item: "Disciplinary outcome communicated to parties", completed: false, completedBy: null, completedAt: null },
        ],
        "Cyber Crime": [
          { id: "cy1", stage: "Active Investigation", item: "Digital forensics / device imaging completed", completed: false, completedBy: null, completedAt: null },
          { id: "cy2", stage: "Active Investigation", item: "Network logs / access logs reviewed", completed: false, completedBy: null, completedAt: null },
          { id: "cy3", stage: "Active Investigation", item: "IP address / domain attribution completed", completed: false, completedBy: null, completedAt: null },
          { id: "cy4", stage: "Closure", item: "NCSC / law enforcement referral made (if required)", completed: false, completedBy: null, completedAt: null },
        ],
      };

      const extra = typeSpecific[input.caseType] ?? [];
      return [...baseChecklist, ...extra];
    }),

  // ─── Stats ───────────────────────────────────────────────────────────────────
  getStats: protectedProcedure.query(async () => {
    const [total] = await rawQuery<any>("SELECT COUNT(*) as cnt FROM investigation_case_files WHERE deletedAt IS NULL AND isSampleCase = 0", []);
    const [active] = await rawQuery<any>("SELECT COUNT(*) as cnt FROM investigation_case_files WHERE status IN ('active_investigation','analysis','report_drafting') AND deletedAt IS NULL", []);
    const [critical] = await rawQuery<any>("SELECT COUNT(*) as cnt FROM investigation_case_files WHERE priority = 'Critical' AND deletedAt IS NULL", []);
    const byType = await rawQuery<any>("SELECT caseType, COUNT(*) as cnt FROM investigation_case_files WHERE deletedAt IS NULL GROUP BY caseType ORDER BY cnt DESC LIMIT 5", []);
    return { total: total?.cnt ?? 0, active: active?.cnt ?? 0, critical: critical?.cnt ?? 0, byType };
  }),
});
