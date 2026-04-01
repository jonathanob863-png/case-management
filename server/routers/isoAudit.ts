import { router, protectedProcedure } from "../_core/trpc";
import { z } from "zod";
import { getDb } from "../db";
import {
  isoAudits, isoFindings, isoCorrectiveActions, doraControls, gdprControls,
  type IsoAudit, type IsoFinding, type IsoCorrectiveAction, type DoraControl, type GdprControl,
} from "../../drizzle/schema";
import { eq, desc, and } from "drizzle-orm";
import { invokeLLM } from "../_core/llm";

// ─── AUDITS ──────────────────────────────────────────────────────────────────
export const isoAuditRouter = router({

  listAudits: protectedProcedure.query(async () => {
    return (await getDb()).select().from(isoAudits).orderBy(desc(isoAudits.createdAt));
  }),

  createAudit: protectedProcedure
    .input(z.object({
      name: z.string().min(1),
      standard: z.enum(["ISO 27001", "ISO 27009", "DORA", "GDPR", "Combined"]),
      auditType: z.enum(["Internal", "External", "Surveillance", "Certification", "Gap Assessment"]),
      scheduledDate: z.string().optional(),
      leadAuditor: z.string().optional(),
      scope: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const [result] = await (await getDb()).insert(isoAudits).values({
        name: input.name,
        standard: input.standard,
        auditType: input.auditType,
        status: "Planned",
        scheduledDate: input.scheduledDate ? new Date(input.scheduledDate) : undefined,
        leadAuditor: input.leadAuditor,
        scope: input.scope,
        notes: input.notes,
        createdBy: ctx.user.id,
      });
      return { id: (result as any).insertId };
    }),

  updateAuditStatus: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["Planned", "In Progress", "Complete", "Cancelled"]),
      complianceScore: z.number().optional(),
    }))
    .mutation(async ({ input }) => {
      await (await getDb()).update(isoAudits)
        .set({
          status: input.status,
          complianceScore: input.complianceScore,
          completedDate: input.status === "Complete" ? new Date() : undefined,
        })
        .where(eq(isoAudits.id, input.id));
      return { ok: true };
    }),

  deleteAudit: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await (await getDb()).delete(isoFindings).where(eq(isoFindings.auditId, input.id));
      await (await getDb()).delete(isoCorrectiveActions).where(eq(isoCorrectiveActions.auditId, input.id));
      await (await getDb()).delete(isoAudits).where(eq(isoAudits.id, input.id));
      return { ok: true };
    }),

  // ─── FINDINGS ──────────────────────────────────────────────────────────────

  listFindings: protectedProcedure
    .input(z.object({ auditId: z.number() }))
    .query(async ({ input }) => {
      return (await getDb()).select().from(isoFindings)
        .where(eq(isoFindings.auditId, input.auditId))
        .orderBy(isoFindings.controlRef);
    }),

  createFinding: protectedProcedure
    .input(z.object({
      auditId: z.number(),
      controlDomain: z.string(),
      controlRef: z.string(),
      controlTitle: z.string().optional(),
      status: z.enum(["Compliant", "Partial", "Non-Compliant", "Not Applicable"]),
      riskRating: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
      findingNotes: z.string().optional(),
      evidence: z.string().optional(),
      standard: z.enum(["ISO 27001", "ISO 27009", "DORA", "GDPR"]),
    }))
    .mutation(async ({ input }) => {
      const [result] = await (await getDb()).insert(isoFindings).values(input as any);
      return { id: (result as any).insertId };
    }),

  updateFinding: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["Compliant", "Partial", "Non-Compliant", "Not Applicable"]).optional(),
      riskRating: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
      findingNotes: z.string().optional(),
      evidence: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const { id, ...rest } = input;
      await (await getDb()).update(isoFindings).set(rest).where(eq(isoFindings.id, id));
      return { ok: true };
    }),

  deleteFinding: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await (await getDb()).delete(isoFindings).where(eq(isoFindings.id, input.id));
      return { ok: true };
    }),

  // ─── CORRECTIVE ACTIONS ────────────────────────────────────────────────────

  listCorrectiveActions: protectedProcedure
    .input(z.object({ auditId: z.number().optional() }))
    .query(async ({ input }) => {
      if (input.auditId) {
        return (await getDb()).select().from(isoCorrectiveActions)
          .where(eq(isoCorrectiveActions.auditId, input.auditId))
          .orderBy(desc(isoCorrectiveActions.createdAt));
      }
      return (await getDb()).select().from(isoCorrectiveActions)
        .orderBy(desc(isoCorrectiveActions.createdAt));
    }),

  createCorrectiveAction: protectedProcedure
    .input(z.object({
      findingId: z.number().optional(),
      auditId: z.number(),
      description: z.string().min(1),
      rootCause: z.string().optional(),
      actionOwner: z.string().optional(),
      targetDate: z.string().optional(),
      priority: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
      standard: z.enum(["ISO 27001", "ISO 27009", "DORA", "GDPR"]),
    }))
    .mutation(async ({ input }) => {
      const { targetDate, ...rest } = input;
      const [result] = await (await getDb()).insert(isoCorrectiveActions).values({
        ...rest,
        targetDate: targetDate ? new Date(targetDate) : undefined,
        status: "Open",
      } as any);
      return { id: (result as any).insertId };
    }),

  updateCorrectiveAction: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["Open", "In Progress", "Pending Verification", "Closed", "Overdue"]).optional(),
      evidence: z.string().optional(),
      actionOwner: z.string().optional(),
      targetDate: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const { id, targetDate, ...rest } = input;
      await (await getDb()).update(isoCorrectiveActions).set({
        ...rest,
        ...(targetDate ? { targetDate: new Date(targetDate) } : {}),
        ...(rest.status === "Closed" ? { closedDate: new Date() } : {}),
      }).where(eq(isoCorrectiveActions.id, id));
      return { ok: true };
    }),

  // ─── DORA CONTROLS ─────────────────────────────────────────────────────────

  listDoraControls: protectedProcedure.query(async () => {
    return (await getDb()).select().from(doraControls).orderBy(doraControls.articleRef);
  }),

  upsertDoraControl: protectedProcedure
    .input(z.object({
      id: z.number().optional(),
      articleRef: z.string(),
      articleTitle: z.string(),
      requirement: z.string(),
      status: z.enum(["Compliant", "Partial", "Non-Compliant", "In Progress", "Not Applicable"]),
      evidence: z.string().optional(),
      owner: z.string().optional(),
      notes: z.string().optional(),
      nextReview: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const { id, nextReview, ...rest } = input;
      if (id) {
        await (await getDb()).update(doraControls).set({
          ...rest,
          lastReviewed: new Date(),
          ...(nextReview ? { nextReview: new Date(nextReview) } : {}),
        }).where(eq(doraControls.id, id));
        return { id };
      } else {
        const [result] = await (await getDb()).insert(doraControls).values({
          ...rest,
          lastReviewed: new Date(),
          ...(nextReview ? { nextReview: new Date(nextReview) } : {}),
        } as any);
        return { id: (result as any).insertId };
      }
    }),

  // ─── GDPR CONTROLS ─────────────────────────────────────────────────────────

  listGdprControls: protectedProcedure.query(async () => {
    return (await getDb()).select().from(gdprControls).orderBy(gdprControls.articleRef);
  }),

  upsertGdprControl: protectedProcedure
    .input(z.object({
      id: z.number().optional(),
      articleRef: z.string(),
      articleTitle: z.string(),
      requirement: z.string(),
      status: z.enum(["Compliant", "Partial", "Non-Compliant", "In Progress", "Not Applicable"]),
      evidence: z.string().optional(),
      owner: z.string().optional(),
      notes: z.string().optional(),
      nextReview: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const { id, nextReview, ...rest } = input;
      if (id) {
        await (await getDb()).update(gdprControls).set({
          ...rest,
          lastReviewed: new Date(),
          ...(nextReview ? { nextReview: new Date(nextReview) } : {}),
        }).where(eq(gdprControls.id, id));
        return { id };
      } else {
        const [result] = await (await getDb()).insert(gdprControls).values({
          ...rest,
          lastReviewed: new Date(),
          ...(nextReview ? { nextReview: new Date(nextReview) } : {}),
        } as any);
        return { id: (result as any).insertId };
      }
    }),

  // ─── DASHBOARD STATS ───────────────────────────────────────────────────────

  getDashboardStats: protectedProcedure.query(async () => {
    const [audits, findings, cas, dora, gdpr] = await Promise.all([
      (await getDb()).select().from(isoAudits),
      (await getDb()).select().from(isoFindings),
      (await getDb()).select().from(isoCorrectiveActions),
      (await getDb()).select().from(doraControls),
      (await getDb()).select().from(gdprControls),
    ]);

    const totalFindings = findings.length;
    const compliantFindings = findings.filter((f: IsoFinding) => f.status === "Compliant").length;
    const nonCompliantFindings = findings.filter((f: IsoFinding) => f.status === "Non-Compliant").length;
    const partialFindings = findings.filter((f: IsoFinding) => f.status === "Partial").length;
    const complianceRate = totalFindings > 0 ? Math.round((compliantFindings / totalFindings) * 100) : 0;

    const openCAs = cas.filter((c: IsoCorrectiveAction) => c.status === "Open" || c.status === "In Progress").length;
    const overdueCAs = cas.filter((c: IsoCorrectiveAction) => {
      if (!c.targetDate) return false;
      return new Date(c.targetDate) < new Date() && c.status !== "Closed";
    }).length;
    const criticalOpenCAs = cas.filter((c: IsoCorrectiveAction) => c.priority === "Critical" && c.status !== "Closed").length;

    const doraCompliant = dora.filter((d: DoraControl) => d.status === "Compliant").length;
    const doraRate = dora.length > 0 ? Math.round((doraCompliant / dora.length) * 100) : 0;

    const gdprCompliant = gdpr.filter((g: GdprControl) => g.status === "Compliant").length;
    const gdprRate = gdpr.length > 0 ? Math.round((gdprCompliant / gdpr.length) * 100) : 0;

    return {
      totalAudits: audits.length,
      activeAudits: audits.filter((a: IsoAudit) => a.status === "In Progress").length,
      completedAudits: audits.filter((a: IsoAudit) => a.status === "Complete").length,
      totalFindings,
      compliantFindings,
      nonCompliantFindings,
      partialFindings,
      complianceRate,
      openCAs,
      overdueCAs,
      criticalOpenCAs,
      doraControls: dora.length,
      doraCompliant,
      doraRate,
      gdprControls: gdpr.length,
      gdprCompliant,
      gdprRate,
    };
  }),

  // ─── AI COMPLIANCE ASSESSMENT ──────────────────────────────────────────────

  aiAssessCompliance: protectedProcedure
    .input(z.object({
      auditId: z.number(),
      standard: z.enum(["ISO 27001", "ISO 27009", "DORA", "GDPR"]),
    }))
    .mutation(async ({ input }) => {
      const findings = await (await getDb()).select().from(isoFindings)
        .where(and(eq(isoFindings.auditId, input.auditId), eq(isoFindings.standard, input.standard)));

      const cas = await (await getDb()).select().from(isoCorrectiveActions)
        .where(eq(isoCorrectiveActions.auditId, input.auditId));

      const findingSummary = findings.map((f: IsoFinding) =>
        `${f.controlRef} (${f.controlTitle}): ${f.status} — ${f.findingNotes ?? "No notes"}`
      ).join("\n");

      const caSummary = cas.map((c: IsoCorrectiveAction) =>
        `CA: ${c.description} | Status: ${c.status} | Priority: ${c.priority}`
      ).join("\n");

      const response = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are an expert ${input.standard} compliance auditor. Analyse the audit findings and corrective actions provided and produce a structured compliance assessment. Be specific, actionable, and reference the relevant standard clauses.`,
          },
          {
            role: "user",
            content: `Standard: ${input.standard}\n\nFindings:\n${findingSummary || "No findings recorded yet."}\n\nCorrective Actions:\n${caSummary || "No corrective actions recorded yet."}\n\nProvide:\n1. Overall compliance summary (2-3 sentences)\n2. Key strengths (2-3 bullet points)\n3. Priority gaps requiring immediate action (2-3 bullet points)\n4. Recommended next steps (3-4 bullet points)\n5. Estimated compliance score (0-100%)`,
          },
        ],
      });

      const content = response.choices?.[0]?.message?.content ?? "Unable to generate assessment.";
      return { assessment: content };
    }),

  // Seed DORA controls with standard articles
  seedDoraControls: protectedProcedure.mutation(async () => {
    const existing = await (await getDb()).select().from(doraControls);
    if (existing.length > 0) return { seeded: false, message: "DORA controls already exist" };

    const doraArticles = [
      { articleRef: "Art. 5-10", articleTitle: "ICT Risk Management Framework", requirement: "Establish and maintain a comprehensive ICT risk management framework including policies, procedures, and governance structures." },
      { articleRef: "Art. 11", articleTitle: "ICT Business Continuity Management", requirement: "Implement ICT business continuity policies and plans to ensure continuity of critical functions during disruptions." },
      { articleRef: "Art. 12", articleTitle: "ICT Response and Recovery Plans", requirement: "Develop and test response and recovery plans for ICT-related incidents, including communication procedures." },
      { articleRef: "Art. 13", articleTitle: "ICT Learning and Evolving", requirement: "Establish mechanisms to learn from ICT incidents and continuously improve resilience capabilities." },
      { articleRef: "Art. 17", articleTitle: "ICT-related Incident Management", requirement: "Implement an ICT-related incident management process to detect, manage, notify, and report incidents." },
      { articleRef: "Art. 19", articleTitle: "Major ICT Incident Reporting", requirement: "Report major ICT-related incidents to competent authorities within prescribed timeframes (4h initial, 72h intermediate, 1 month final)." },
      { articleRef: "Art. 24-27", articleTitle: "Digital Operational Resilience Testing", requirement: "Conduct regular DORA testing including vulnerability assessments, penetration tests, and threat-led penetration testing (TLPT) for significant entities." },
      { articleRef: "Art. 28-44", articleTitle: "ICT Third-Party Risk Management", requirement: "Manage ICT third-party risks through due diligence, contractual arrangements, and ongoing monitoring of critical ICT service providers." },
      { articleRef: "Art. 45-49", articleTitle: "Information Sharing", requirement: "Participate in cyber threat intelligence sharing arrangements to enhance collective resilience." },
    ];

    for (const article of doraArticles) {
      await (await getDb()).insert(doraControls).values({ ...article, status: "In Progress" });
    }
    return { seeded: true, count: doraArticles.length };
  }),

  // Seed GDPR controls
  seedGdprControls: protectedProcedure.mutation(async () => {
    const existing = await (await getDb()).select().from(gdprControls);
    if (existing.length > 0) return { seeded: false, message: "GDPR controls already exist" };

    const gdprArticles = [
      { articleRef: "Art. 5", articleTitle: "Principles of Data Processing", requirement: "Ensure data is processed lawfully, fairly, transparently, for specified purposes, minimised, accurate, retained appropriately, and with integrity and confidentiality." },
      { articleRef: "Art. 6", articleTitle: "Lawful Basis for Processing", requirement: "Identify and document a valid lawful basis for every processing activity." },
      { articleRef: "Art. 12-23", articleTitle: "Data Subject Rights", requirement: "Implement processes to handle data subject rights: access, rectification, erasure, restriction, portability, objection, and automated decision-making rights." },
      { articleRef: "Art. 25", articleTitle: "Data Protection by Design and Default", requirement: "Implement data protection by design and by default in all systems and processes handling personal data." },
      { articleRef: "Art. 28", articleTitle: "Data Processor Agreements", requirement: "Ensure all data processors have appropriate data processing agreements in place." },
      { articleRef: "Art. 30", articleTitle: "Records of Processing Activities", requirement: "Maintain a comprehensive and up-to-date record of all processing activities (ROPA)." },
      { articleRef: "Art. 32", articleTitle: "Security of Processing", requirement: "Implement appropriate technical and organisational measures to ensure security of personal data, including encryption, pseudonymisation, and access controls." },
      { articleRef: "Art. 33-34", articleTitle: "Breach Notification", requirement: "Notify supervisory authority within 72 hours of becoming aware of a personal data breach likely to result in risk. Notify affected individuals for high-risk breaches." },
      { articleRef: "Art. 35", articleTitle: "Data Protection Impact Assessment", requirement: "Conduct DPIAs for high-risk processing activities before commencing processing." },
      { articleRef: "Art. 37-39", articleTitle: "Data Protection Officer", requirement: "Appoint a DPO where required and ensure they can fulfil their tasks independently." },
    ];

    for (const article of gdprArticles) {
      await (await getDb()).insert(gdprControls).values({ ...article, status: "In Progress" });
    }
    return { seeded: true, count: gdprArticles.length };
  }),
});
