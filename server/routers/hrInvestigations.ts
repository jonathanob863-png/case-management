/**
 * HR Investigations Router
 * Handles complaint intake, investigation workflow, 5 W's, and outcome tracking
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { invokeLLM } from "../_core/llm";

const COMPLAINT_TYPES = [
  "Misconduct", "Harassment", "Discrimination", "Bullying",
  "Fraud / Theft", "Policy Violation", "Whistleblower",
  "Conflict of Interest", "Data Breach", "Other"
] as const;

const STATUSES = [
  "intake", "preliminary_review", "formal_investigation",
  "findings_draft", "outcome_review", "closed", "appealed"
] as const;

const OUTCOMES = [
  "Substantiated", "Partially Substantiated", "Unsubstantiated",
  "Inconclusive", "Withdrawn", "Referred to Police"
] as const;

export const hrInvestigationsRouter = router({
  list: protectedProcedure
    .input(z.object({
      search: z.string().optional(),
      status: z.string().optional(),
      severity: z.string().optional(),
    }))
    .query(async ({ input }) => {
      let sql = "SELECT * FROM hr_investigations WHERE deletedAt IS NULL";
      const params: any[] = [];
      if (input.search) {
        sql += " AND (title LIKE ? OR caseRef LIKE ? OR respondentName LIKE ?)";
        params.push(`%${input.search}%`, `%${input.search}%`, `%${input.search}%`);
      }
      if (input.status) { sql += " AND status = ?"; params.push(input.status); }
      if (input.severity) { sql += " AND severity = ?"; params.push(input.severity); }
      sql += " ORDER BY createdAt DESC LIMIT 100";
      return rawQuery(sql, params);
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery<any>("SELECT * FROM hr_investigations WHERE id = ? AND deletedAt IS NULL", [input.id]);
      return rows[0] ?? null;
    }),

  save: protectedProcedure
    .input(z.object({
      id: z.number().optional(),
      title: z.string().min(1).max(512),
      complaintType: z.enum(COMPLAINT_TYPES),
      severity: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
      status: z.enum(STATUSES).optional(),
      complainantName: z.string().optional(),
      complainantAnonymous: z.boolean().optional(),
      respondentName: z.string().optional(),
      respondentDepartment: z.string().optional(),
      respondentJobTitle: z.string().optional(),
      witnesses: z.string().optional(),
      incidentDate: z.string().optional(),
      reportedDate: z.string().optional(),
      assignedDate: z.string().optional(),
      targetCompletionDate: z.string().optional(),
      closedDate: z.string().optional(),
      incidentDescription: z.string().optional(),
      investigationPlan: z.string().optional(),
      evidenceLog: z.string().optional(),
      interviewNotes: z.string().optional(),
      findings: z.string().optional(),
      conclusion: z.string().optional(),
      recommendations: z.string().optional(),
      outcome: z.enum(OUTCOMES).optional(),
      disciplinaryAction: z.string().optional(),
      checklistProgress: z.string().optional(),
      whoInvolved: z.string().optional(),
      whatHappened: z.string().optional(),
      whenOccurred: z.string().optional(),
      whereOccurred: z.string().optional(),
      whyMotivation: z.string().optional(),
      investigatorName: z.string().optional(),
      isConfidential: z.boolean().optional(),
      gdprLawfulBasis: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, ...data } = input;
      const cleanData = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
      if (id) {
        const sets = Object.keys(cleanData).map(k => `${k} = ?`).join(", ");
        await rawExecute(`UPDATE hr_investigations SET ${sets} WHERE id = ?`, [...Object.values(cleanData), id]);
        return { id };
      } else {
        const ref = `HR-${Date.now().toString(36).toUpperCase()}`;
        const cols = ["caseRef", "createdBy", ...Object.keys(cleanData)];
        const vals = [ref, ctx.user?.name ?? "system", ...Object.values(cleanData)];
        const placeholders = cols.map(() => "?").join(", ");
        const result = await rawExecute(
          `INSERT INTO hr_investigations (${cols.join(", ")}) VALUES (${placeholders})`,
          vals
        );
        return { id: result.insertId };
      }
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute("UPDATE hr_investigations SET deletedAt = NOW() WHERE id = ?", [input.id]);
      return { ok: true };
    }),

  // ─── AI Investigation Plan Generator ────────────────────────────────────────
  generatePlan: protectedProcedure
    .input(z.object({
      complaintType: z.string(),
      severity: z.string(),
      incidentDescription: z.string(),
      respondentRole: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const response = await invokeLLM({
        messages: [
          { role: "system", content: "You are an experienced HR investigator. Generate structured investigation plans in JSON format only." },
          { role: "user", content: `Generate an HR investigation plan for the following case:
Complaint Type: ${input.complaintType}
Severity: ${input.severity}
Respondent Role: ${input.respondentRole || "Unknown"}
Description: ${input.incidentDescription}

Respond in JSON:
{
  "investigationPlan": "detailed plan text",
  "keySteps": ["step 1", "step 2", ...],
  "interviewOrder": ["who to interview first", ...],
  "evidenceToGather": ["evidence type 1", ...],
  "timelineRecommendation": "e.g. 20 working days",
  "legalConsiderations": ["consideration 1", ...]
}` },
        ],
      });
      const content = response.choices[0]?.message?.content;
      const text = typeof content === "string" ? content : JSON.stringify(content);
      try { return JSON.parse(text); }
      catch { return { investigationPlan: text, keySteps: [], interviewOrder: [], evidenceToGather: [], timelineRecommendation: "20 working days", legalConsiderations: [] }; }
    }),

  // ─── AI Findings Summary ─────────────────────────────────────────────────────
  generateFindings: protectedProcedure
    .input(z.object({
      complaintType: z.string(),
      incidentDescription: z.string(),
      evidenceLog: z.string().optional(),
      interviewNotes: z.string().optional(),
      whoInvolved: z.string().optional(),
      whatHappened: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const response = await invokeLLM({
        messages: [
          { role: "system", content: "You are an experienced HR investigator writing a formal findings report. Respond in JSON only." },
          { role: "user", content: `Draft investigation findings for:
Complaint Type: ${input.complaintType}
Incident: ${input.incidentDescription}
Evidence: ${input.evidenceLog || "Not provided"}
Interview Notes: ${input.interviewNotes || "Not provided"}
Parties: ${input.whoInvolved || "Not specified"}
What Happened: ${input.whatHappened || "Not specified"}

Respond in JSON:
{
  "findings": "formal findings narrative",
  "conclusion": "conclusion statement",
  "recommendations": ["recommendation 1", "recommendation 2", ...]
}` },
        ],
      });
      const content = response.choices[0]?.message?.content;
      const text = typeof content === "string" ? content : JSON.stringify(content);
      try { return JSON.parse(text); }
      catch { return { findings: text, conclusion: "", recommendations: [] }; }
    }),

  // ─── Stats ───────────────────────────────────────────────────────────────────
  getStats: protectedProcedure.query(async () => {
    const [total] = await rawQuery<any>("SELECT COUNT(*) as cnt FROM hr_investigations WHERE deletedAt IS NULL", []);
    const [open] = await rawQuery<any>("SELECT COUNT(*) as cnt FROM hr_investigations WHERE status NOT IN ('closed','appealed') AND deletedAt IS NULL", []);
    const [high] = await rawQuery<any>("SELECT COUNT(*) as cnt FROM hr_investigations WHERE severity IN ('High','Critical') AND deletedAt IS NULL", []);
    const byStatus = await rawQuery<any>("SELECT status, COUNT(*) as cnt FROM hr_investigations WHERE deletedAt IS NULL GROUP BY status", []);
    return { total: total?.cnt ?? 0, open: open?.cnt ?? 0, highSeverity: high?.cnt ?? 0, byStatus };
  }),
});
