import { router, protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { storagePut } from "../storage";
import { z } from "zod";
import { getDb } from "../db";
import {
  isoAudits, isoFindings, isoCorrectiveActions, doraControls, gdprControls,
  nistControls, soxControls, itilControls, sops as sopsTable, caseEvidenceFiles,
  type IsoAudit, type IsoFinding, type IsoCorrectiveAction, type DoraControl, type GdprControl,
} from "../../drizzle/schema";
import { eq, isNull, desc, and, lt, ne, inArray } from "drizzle-orm";
import { invokeLLM } from "../_core/llm";
import { evaluateNotificationRules } from "../notificationEvaluator";
import { cacheDel } from "../cache";
import { rawQuery, rawExecute } from "../rawDb";
import { softDelete as doSoftDelete, withoutDeleted, restoreDeleted as doRestoreDeleted } from "../softDelete";
import { randomBytes } from "crypto";

// ─── Standalone scheduler helper (no auth context) ──────────────────────────
export async function scanOverdueCorrectiveActions(): Promise<{ flagged: number }> {
  const db = await getDb();
  const now = new Date();
  const overdueRows = await db
    .select()
    .from(isoCorrectiveActions)
    .where(
      and(
        lt(isoCorrectiveActions.targetDate, now),
        ne(isoCorrectiveActions.status, "completed"),
        ne(isoCorrectiveActions.status, "overdue")
      )
    );
  const flagged = overdueRows.length;
  if (flagged > 0) {
    // Bulk UPDATE — single query instead of N individual updates
    await db.update(isoCorrectiveActions)
      .set({ status: "overdue" })
      .where(inArray(isoCorrectiveActions.id, overdueRows.map((r) => r.id)));
    for (const row of overdueRows) {
      evaluateNotificationRules("iso_action_overdue", {
        id: row.id,
        title: `ISO Corrective Action Overdue: ${row.description?.substring(0, 80) ?? 'Action #' + row.id}`,
      }).catch(() => {});
    }
  }
  return { flagged };
}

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
      scheduledDate: z.string().max(1024).optional(),
      leadAuditor: z.string().max(1024).optional(),
      scope: z.string().max(1024).optional(),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const [result] = await (await getDb()).insert(isoAudits).values({
        title: input.name,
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
    .mutation(async ({ input, ctx }) => {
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
    .mutation(async ({ input, ctx }) => {
      await (await getDb()).delete(isoFindings).where(eq(isoFindings.auditId, input.id));
      await (await getDb()).delete(isoCorrectiveActions).where(eq(isoCorrectiveActions.auditId, input.id));
      await (await getDb()).delete(isoAudits).where(eq(isoAudits.id, input.id));
      return { ok: true };
    }),

  // ─── FINDINGS ──────────────────────────────────────────────────────────────

  listFindings: protectedProcedure
    .input(z.object({ auditId: z.number() }))
    .query(async ({ input, ctx }) => {
      return (await getDb()).select().from(isoFindings)
        .where(eq(isoFindings.auditId, input.auditId))
        .orderBy(isoFindings.controlRef);
    }),

  createFinding: protectedProcedure
    .input(z.object({
      auditId: z.number(),
      controlDomain: z.string().max(1024),
      controlRef: z.string().max(1024),
      controlTitle: z.string().max(1024).optional(),
      status: z.enum(["Compliant", "Partial", "Non-Compliant", "Not Applicable"]),
      riskRating: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
      findingNotes: z.string().max(1024).optional(),
      evidence: z.string().max(100000).optional(),
      standard: z.enum(["ISO 27001", "ISO 27009", "DORA", "GDPR"]),
    }))
    .mutation(async ({ input, ctx }) => {
      const [result] = await (await getDb()).insert(isoFindings).values(input as any);
      return { id: (result as any).insertId };
    }),

  updateFinding: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["Compliant", "Partial", "Non-Compliant", "Not Applicable"]).optional(),
      riskRating: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
      findingNotes: z.string().max(1024).optional(),
      evidence: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, ...rest } = input;
      await (await getDb()).update(isoFindings).set(rest).where(and(eq(isoFindings.id, id), isNull(isoFindings.deletedAt)));
      return { ok: true };
    }),

  deleteFinding: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await (await getDb()).delete(isoFindings).where(and(eq(isoFindings.id, input.id), isNull(isoFindings.deletedAt)));
      return { ok: true };
    }),

  /** Upload a file as evidence for a finding and store the S3 URL on the finding row */
  uploadFindingEvidence: protectedProcedure
    .input(z.object({
      findingId: z.number(),
      fileName: z.string().max(255),
      fileBase64: z.string(), // base64-encoded file content
      mimeType: z.string().max(127).default("application/octet-stream"),
    }))
    .mutation(async ({ input, ctx }) => {
      const suffix = Date.now().toString(36) + randomBytes(4).toString('hex');
      const fileKey = `iso-evidence/${ctx.user.id}/${suffix}-${input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const buffer = Buffer.from(input.fileBase64, "base64");
      const { url } = await storagePut(fileKey, buffer, input.mimeType);
      await (await getDb()).update(isoFindings)
        .set({ evidenceUrl: url, evidenceKey: fileKey, evidenceFileName: input.fileName })
        .where(and(eq(isoFindings.id, input.findingId), isNull(isoFindings.deletedAt)));
      return { ok: true, url, fileKey };
    }),

  // ─── CORRECTIVE ACTIONS ────────────────────────────────────────────────────

  listCorrectiveActions: protectedProcedure
    .input(z.object({ auditId: z.number().optional() }))
    .query(async ({ input, ctx }) => {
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
      rootCause: z.string().max(1024).optional(),
      actionOwner: z.string().max(1024).optional(),
      targetDate: z.string().max(1024).optional(),
      priority: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
      standard: z.enum(["ISO 27001", "ISO 27009", "DORA", "GDPR"]),
    }))
    .mutation(async ({ input, ctx }) => {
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
      evidence: z.string().max(100000).optional(),
      actionOwner: z.string().max(1024).optional(),
      targetDate: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, targetDate, ...rest } = input;
      await (await getDb()).update(isoCorrectiveActions).set({
        ...rest,
        ...(targetDate ? { targetDate: new Date(targetDate) } : {}),
        ...(rest.status === "Closed" ? { closedDate: new Date() } : {}),
      }).where(and(eq(isoCorrectiveActions.id, id), isNull(isoCorrectiveActions.deletedAt)));
      // Fire notification if explicitly marked Overdue
      if (rest.status === "Overdue") {
        const rows = await (await getDb()).select().from(isoCorrectiveActions).where(and(eq(isoCorrectiveActions.id, id), isNull(isoCorrectiveActions.deletedAt))).limit(1);
        if (rows[0]) {
          evaluateNotificationRules("iso_action_overdue", {
            id,
            title: `ISO Corrective Action Overdue: ${rows[0].description?.substring(0, 80) ?? 'Action #' + id}`,
          }).catch(() => {});
        }
      }
      return { ok: true };
    }),

  /** Upload a file as closure evidence for a corrective action and store the S3 URL */
  uploadCorrectiveActionEvidence: protectedProcedure
    .input(z.object({
      caId: z.number(),
      fileName: z.string().max(255),
      fileBase64: z.string(),
      mimeType: z.string().max(127).default("application/octet-stream"),
    }))
    .mutation(async ({ input, ctx }) => {
      const suffix = Date.now().toString(36) + randomBytes(4).toString('hex');
      const fileKey = `iso-ca-evidence/${ctx.user.id}/${suffix}-${input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const buffer = Buffer.from(input.fileBase64, "base64");
      const { url } = await storagePut(fileKey, buffer, input.mimeType);
      await (await getDb()).update(isoCorrectiveActions)
        .set({ evidenceUrl: url, evidenceKey: fileKey, evidenceFileName: input.fileName })
        .where(and(eq(isoCorrectiveActions.id, input.caId), isNull(isoCorrectiveActions.deletedAt)));
      return { ok: true, url, fileKey };
    }),

  // Scan and auto-mark overdue corrective actions (called by scheduler or on-demand)
  scanOverdueActions: protectedProcedure.mutation(async () => {
    const db = await getDb();
    const now = new Date();
    // Find open/in-progress actions past their target date
    const overdueRows = await db
      .select()
      .from(isoCorrectiveActions)
      .where(
        and(
          lt(isoCorrectiveActions.targetDate, now),
          ne(isoCorrectiveActions.status, "completed"),
          ne(isoCorrectiveActions.status, "overdue")
        )
      );
    const marked = overdueRows.length;
    if (marked > 0) {
      // Bulk UPDATE — single query instead of N individual updates
      await db.update(isoCorrectiveActions)
        .set({ status: "overdue" })
        .where(inArray(isoCorrectiveActions.id, overdueRows.map((r) => r.id)));
      for (const row of overdueRows) {
        evaluateNotificationRules("iso_action_overdue", {
          id: row.id,
          title: `ISO Corrective Action Overdue: ${row.description?.substring(0, 80) ?? 'Action #' + row.id}`,
        }).catch(() => {});
      }
    }
    return { marked };
  }),

  // ─── DORA CONTROLS ─────────────────────────────────────────────────────────

  listDoraControls: protectedProcedure.query(async () => {
    return (await getDb()).select().from(doraControls).orderBy(doraControls.articleRef);
  }),

  upsertDoraControl: protectedProcedure
    .input(z.object({
      id: z.number().optional(),
      articleRef: z.string().max(1024),
      title: z.string().max(1024),
      chapter: z.string().max(1024).optional(),
      requirement: z.string().max(1024),
      status: z.enum(["Compliant", "Partial", "Non-Compliant", "In Progress", "Not Applicable"]),
      maturityLevel: z.string().max(50).optional(),
      evidence: z.string().max(100000).optional(),
      owner: z.string().max(1024).optional(),
      notes: z.string().max(100000).optional(),
      nextReview: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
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
      articleRef: z.string().max(1024),
      title: z.string().max(1024),
      requirement: z.string().max(1024),
      status: z.enum(["Compliant", "Partial", "Non-Compliant", "In Progress", "Not Applicable"]),
      evidence: z.string().max(100000).optional(),
      owner: z.string().max(1024).optional(),
      notes: z.string().max(100000).optional(),
      nextReview: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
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
    const compliantFindings = findings.filter((f: IsoFinding) => f.status === "closed").length;
    const nonCompliantFindings = findings.filter((f: IsoFinding) => f.status === "open").length;
    const partialFindings = findings.filter((f: IsoFinding) => f.status === "in_progress").length;
    const complianceRate = totalFindings > 0 ? Math.round((compliantFindings / totalFindings) * 100) : 0;

    const openCAs = cas.filter((c: IsoCorrectiveAction) => c.status === "open" || c.status === "in_progress").length;
    const overdueCAs = cas.filter((c: IsoCorrectiveAction) => {
      if (!c.targetDate) return false;
      return new Date(c.targetDate) < new Date() && c.status !== "completed";
    }).length;
    const criticalOpenCAs = cas.filter((c: IsoCorrectiveAction) => c.priority === "Critical" && c.status !== "completed").length;

    const doraCompliant = dora.filter((d: DoraControl) => d.status === "Compliant").length;
    const doraRate = dora.length > 0 ? Math.round((doraCompliant / dora.length) * 100) : 0;

    const gdprCompliant = gdpr.filter((g: GdprControl) => g.status === "Compliant").length;
    const gdprRate = gdpr.length > 0 ? Math.round((gdprCompliant / gdpr.length) * 100) : 0;

    return {
      totalAudits: audits.length,
      activeAudits: audits.filter((a: IsoAudit) => a.status === "in_progress").length,
      completedAudits: audits.filter((a: IsoAudit) => a.status === "completed").length,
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
    .mutation(async ({ input, ctx }) => {
      const findings = await (await getDb()).select().from(isoFindings)
        .where(and(eq(isoFindings.auditId, input.auditId), eq(isoFindings.standard, input.standard)));

      const cas = await (await getDb()).select().from(isoCorrectiveActions)
        .where(eq(isoCorrectiveActions.auditId, input.auditId));

      const findingSummary = findings.map((f: IsoFinding) =>
        `${f.controlRef} (${f.controlTitle}): ${f.status} — ${f.description ?? "No notes"}`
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
      { articleRef: "Art. 5-10", title: "ICT Risk Management Framework", requirement: "Establish and maintain a comprehensive ICT risk management framework including policies, procedures, and governance structures." },
      { articleRef: "Art. 11", title: "ICT Business Continuity Management", requirement: "Implement ICT business continuity policies and plans to ensure continuity of critical functions during disruptions." },
      { articleRef: "Art. 12", title: "ICT Response and Recovery Plans", requirement: "Develop and test response and recovery plans for ICT-related incidents, including communication procedures." },
      { articleRef: "Art. 13", title: "ICT Learning and Evolving", requirement: "Establish mechanisms to learn from ICT incidents and continuously improve resilience capabilities." },
      { articleRef: "Art. 17", title: "ICT-related Incident Management", requirement: "Implement an ICT-related incident management process to detect, manage, notify, and report incidents." },
      { articleRef: "Art. 19", title: "Major ICT Incident Reporting", requirement: "Report major ICT-related incidents to competent authorities within prescribed timeframes (4h initial, 72h intermediate, 1 month final)." },
      { articleRef: "Art. 24-27", title: "Digital Operational Resilience Testing", requirement: "Conduct regular DORA testing including vulnerability assessments, penetration tests, and threat-led penetration testing (TLPT) for significant entities." },
      { articleRef: "Art. 28-44", title: "ICT Third-Party Risk Management", requirement: "Manage ICT third-party risks through due diligence, contractual arrangements, and ongoing monitoring of critical ICT service providers." },
      { articleRef: "Art. 45-49", title: "Information Sharing", requirement: "Participate in cyber threat intelligence sharing arrangements to enhance collective resilience." },
    ];

    for (const article of doraArticles) {
      await (await getDb()).insert(doraControls).values({ ...article, status: "In Progress" });
    }
    return { seeded: true, count: doraArticles.length };
  }),

  // ─── ISO 27009 CONTROLS ────────────────────────────────────────────────────
  // ISO/IEC 27009 — Sector-specific application of ISO/IEC 27001
  // Provides guidance on how to use, apply, and supplement ISO 27001 Annex A
  // controls for specific industry sectors (finance, healthcare, cloud, telecoms).

  listIso27009Controls: protectedProcedure.query(async () => {
      const rows = await rawQuery('SELECT * FROM iso27009_controls ORDER BY clause_ref') as any[];
      return rows;
  }),

  upsertIso27009Control: protectedProcedure
    .input(z.object({
      id: z.number().optional(),
      clauseRef: z.string().max(1024),
      clauseTitle: z.string().max(1024),
      sector: z.string().max(1024),
      requirement: z.string().max(1024),
      guidance: z.string().max(1024).optional(),
      status: z.enum(["Compliant", "Partial", "Non-Compliant", "In Progress", "Not Applicable"]),
      owner: z.string().max(1024).optional(),
      evidence: z.string().max(100000).optional(),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
        if (input.id) {
          await rawExecute(
            'UPDATE iso27009_controls SET clause_ref=?, clause_title=?, sector=?, requirement=?, guidance=?, status=?, owner=?, evidence=?, notes=?, last_reviewed=CURDATE(), updated_at=NOW() WHERE id=?',
            [input.clauseRef, input.clauseTitle, input.sector, input.requirement, input.guidance ?? null, input.status, input.owner ?? null, input.evidence ?? null, input.notes ?? null, input.id]
          );
          return { id: input.id };
        } else {
          const result = await rawExecute(
            'INSERT INTO iso27009_controls (clause_ref, clause_title, sector, requirement, guidance, status, owner, evidence, notes) VALUES (?,?,?,?,?,?,?,?,?)',
            [input.clauseRef, input.clauseTitle, input.sector, input.requirement, input.guidance ?? null, input.status, input.owner ?? null, input.evidence ?? null, input.notes ?? null]
          ) as any;
          return { id: result.insertId };
        }
    }),

  aiAssessIso27009: protectedProcedure
    .input(z.object({ sector: z.string() }))
    .mutation(async ({ input, ctx }) => {
      let controls: any[] = [];
        const rows = await rawQuery('SELECT * FROM iso27009_controls ORDER BY clause_ref') as any[];
        controls = rows;

      const summary = controls.map(c => `${c.clause_ref} — ${c.clause_title} [${c.status}]: ${c.requirement.slice(0, 120)}`).join('\n');
      const response = await invokeLLM({
        messages: [
          { role: 'system', content: `You are an ISO/IEC 27009 compliance expert specialising in sector-specific information security management for the ${input.sector} sector. Provide a concise gap assessment.` },
          { role: 'user', content: `Assess the following ISO 27009 control statuses for the ${input.sector} sector and identify the top 5 gaps and recommended actions:\n\n${summary}` },
        ],
      });
      return { assessment: String(response.choices?.[0]?.message?.content ?? '') };
    }),

  seedIso27009Controls: protectedProcedure.mutation(async () => {
      const existing = await rawQuery('SELECT COUNT(*) as cnt FROM iso27009_controls') as any[];
      if (existing[0]?.cnt > 0) return { seeded: false, message: 'ISO 27009 controls already seeded' };

      // Authoritative ISO/IEC 27009:2020 sector-specific control extensions
      // These supplement ISO 27001 Annex A controls with sector-specific requirements
      const controls = [
        // ── Sector-Specific Context & Scope ──────────────────────────────────────
        { clauseRef: '4.1-EXT', clauseTitle: 'Sector Regulatory Context', sector: 'General', requirement: 'Identify and document all sector-specific laws, regulations, and supervisory authority requirements that apply to the organisation (e.g. FCA, PRA, EBA, ENISA, NIS2, DORA, HIPAA, PCI-DSS) and incorporate them into the ISMS scope and risk assessment.', guidance: 'Map each regulatory obligation to the relevant ISO 27001 Annex A control. Maintain a regulatory change log reviewed quarterly.' },
        { clauseRef: '4.2-EXT', clauseTitle: 'Sector Stakeholder Requirements', sector: 'General', requirement: 'Identify sector-specific interested parties (regulators, supervisory bodies, industry associations, sector CERTs) and document their specific information security requirements beyond those of generic stakeholders.', guidance: 'Include sector supervisory bodies in the stakeholder register. Document their reporting and notification requirements.' },
        // ── Financial Services ────────────────────────────────────────────────────
        { clauseRef: 'FS-1', clauseTitle: 'Operational Resilience (Financial)', sector: 'Financial Services', requirement: 'Define important business services, set impact tolerances, and demonstrate the ability to remain within those tolerances during severe but plausible disruption scenarios, in line with FCA/PRA/EBA operational resilience requirements.', guidance: 'Map ICT assets to important business services. Test resilience annually. Document lessons learned.' },
        { clauseRef: 'FS-2', clauseTitle: 'Transaction Fraud Controls', sector: 'Financial Services', requirement: 'Implement controls to detect, prevent, and respond to fraudulent transactions including real-time monitoring, anomaly detection, and customer authentication controls aligned to PSD2 Strong Customer Authentication (SCA) requirements.', guidance: 'Deploy behavioural analytics. Maintain fraud event logs for minimum 5 years. Report material fraud to supervisors.' },
        { clauseRef: 'FS-3', clauseTitle: 'Algorithmic & Model Risk', sector: 'Financial Services', requirement: 'Establish a model risk management framework covering model development, validation, deployment, monitoring, and retirement for all models used in credit, market, operational risk, and AML/fraud detection.', guidance: 'Conduct independent model validation annually. Document model inventories and approval records.' },
        { clauseRef: 'FS-4', clauseTitle: 'Regulatory Reporting Integrity', sector: 'Financial Services', requirement: 'Ensure integrity, completeness, and timeliness of all regulatory reports (COREP, FINREP, suspicious activity reports, DORA incident reports) through automated controls, reconciliation, and audit trails.', guidance: 'Implement four-eyes principle on regulatory submissions. Maintain submission logs.' },
        { clauseRef: 'FS-5', clauseTitle: 'AML/CFT Information Security', sector: 'Financial Services', requirement: 'Protect the confidentiality of AML/CFT investigations, suspicious activity reports (SARs), and related data from tipping-off risks, with strict need-to-know access controls and audit logging.', guidance: 'Segregate SAR data from general case management systems. Restrict access to compliance and nominated officers only.' },
        // ── Healthcare ────────────────────────────────────────────────────────────
        { clauseRef: 'HC-1', clauseTitle: 'Clinical Data Protection', sector: 'Healthcare', requirement: 'Implement enhanced controls for clinical and patient data including pseudonymisation, encryption at rest and in transit, and strict access controls based on clinical role and patient consent, aligned to applicable health data regulations (GDPR Art. 9, HIPAA, NHS DSP Toolkit).', guidance: 'Classify all clinical data. Implement role-based access tied to clinical system roles. Audit access quarterly.' },
        { clauseRef: 'HC-2', clauseTitle: 'Medical Device Security', sector: 'Healthcare', requirement: 'Manage information security risks associated with networked medical devices including asset inventory, vulnerability management, network segmentation, and incident response procedures for device compromise.', guidance: 'Maintain a medical device asset register. Apply network segmentation (VLAN) for clinical devices. Coordinate with device manufacturers on patching.' },
        { clauseRef: 'HC-3', clauseTitle: 'Clinical Continuity', sector: 'Healthcare', requirement: 'Ensure clinical operations can continue during ICT disruptions through downtime procedures, paper-based fallback processes, and recovery time objectives aligned to patient safety requirements.', guidance: 'Test downtime procedures at least annually. Document manual fallback for all critical clinical systems.' },
        // ── Cloud Services ────────────────────────────────────────────────────────
        { clauseRef: 'CLD-1', clauseTitle: 'Cloud Service Customer Controls', sector: 'Cloud Services', requirement: 'Implement controls addressing the shared responsibility model: document which security controls are the responsibility of the cloud service provider (CSP) vs the customer, and ensure customer-side controls are implemented and evidenced.', guidance: 'Maintain a shared responsibility matrix per cloud service. Review annually and on material service changes.' },
        { clauseRef: 'CLD-2', clauseTitle: 'Multi-Tenancy Isolation', sector: 'Cloud Services', requirement: 'Implement and verify controls ensuring logical separation between tenants, preventing cross-tenant data access, and detecting isolation failures.', guidance: 'Conduct penetration testing of tenant isolation annually. Review CSP audit reports (SOC 2, ISO 27017).' },
        { clauseRef: 'CLD-3', clauseTitle: 'Cloud Data Portability & Exit', sector: 'Cloud Services', requirement: 'Maintain documented data portability and exit procedures to enable migration of data and services away from a CSP within defined timeframes without data loss or excessive cost.', guidance: 'Test exit procedures annually. Document data export formats and estimated migration timelines.' },
        // ── Telecommunications ────────────────────────────────────────────────────
        { clauseRef: 'TC-1', clauseTitle: 'Network Infrastructure Security', sector: 'Telecommunications', requirement: 'Implement security controls for core network infrastructure including BGP route security (RPKI), SS7/Diameter protocol protection, DNS security (DNSSEC), and DDoS mitigation aligned to ENISA and NIS2 requirements for essential service operators.', guidance: 'Deploy RPKI for all BGP announcements. Implement SS7 firewall. Conduct network security assessments annually.' },
        { clauseRef: 'TC-2', clauseTitle: 'Lawful Interception Security', sector: 'Telecommunications', requirement: 'Implement strict controls over lawful interception (LI) systems to prevent unauthorised access, ensure audit trails, and protect the confidentiality of interception activities from subjects.', guidance: 'Restrict LI system access to authorised personnel only. Maintain immutable audit logs. Conduct annual access reviews.' },
        // ── Critical Infrastructure ───────────────────────────────────────────────
        { clauseRef: 'CI-1', clauseTitle: 'OT/ICS Security Integration', sector: 'Critical Infrastructure', requirement: 'Extend the ISMS to cover Operational Technology (OT) and Industrial Control Systems (ICS) with appropriate controls addressing the unique characteristics of OT environments (availability priority, legacy systems, physical safety implications) aligned to IEC 62443.', guidance: 'Conduct OT-specific risk assessments. Implement network segmentation between IT and OT. Apply IEC 62443 security levels.' },
        { clauseRef: 'CI-2', clauseTitle: 'Physical-Cyber Convergence', sector: 'Critical Infrastructure', requirement: 'Implement integrated physical and cyber security controls for critical infrastructure, ensuring physical security incidents are assessed for cyber implications and vice versa.', guidance: 'Establish joint physical-cyber incident response procedures. Include physical security in cyber risk assessments.' },
        // ── Intelligence & Security Services ─────────────────────────────────────
        { clauseRef: 'IS-1', clauseTitle: 'Classified Information Handling', sector: 'Intelligence & Security', requirement: 'Implement controls for handling classified and sensitive information aligned to applicable government security classifications (e.g. UK GSC: OFFICIAL, SECRET, TOP SECRET) including marking, storage, transmission, and disposal requirements.', guidance: 'Train all staff on classification scheme. Implement technical controls enforcing classification policies. Audit compliance quarterly.' },
        { clauseRef: 'IS-2', clauseTitle: 'Personnel Security Vetting', sector: 'Intelligence & Security', requirement: 'Implement enhanced personnel security controls including pre-employment vetting proportionate to access level, ongoing personnel security monitoring, and procedures for managing insider threat risks.', guidance: 'Align vetting levels to information classification. Implement continuous vetting for high-risk roles. Maintain vetting records.' },
        { clauseRef: 'IS-3', clauseTitle: 'Source & Informant Protection', sector: 'Intelligence & Security', requirement: 'Implement strict controls protecting the identity and safety of human intelligence sources, informants, and undercover personnel, including compartmentalisation, need-to-know access, and secure communication channels.', guidance: 'Apply strict compartmentalisation. Use pseudonymisation for source identifiers in all systems. Restrict access to source handlers only.' },
        { clauseRef: 'IS-4', clauseTitle: 'Operational Security (OPSEC)', sector: 'Intelligence & Security', requirement: 'Implement OPSEC processes to identify and protect critical information that could be exploited by adversaries to gain intelligence about operations, capabilities, or intentions.', guidance: 'Conduct OPSEC assessments before operational deployments. Train all operational staff on OPSEC principles.' },
        // ── Cross-Sector: Supply Chain ────────────────────────────────────────────
        { clauseRef: 'SC-1', clauseTitle: 'Critical Supplier Security Assessment', sector: 'General', requirement: 'Conduct enhanced security assessments of critical and high-risk suppliers including on-site audits, penetration testing of supplier-provided systems, and review of supplier security certifications (ISO 27001, SOC 2, Cyber Essentials Plus).', guidance: 'Classify suppliers by criticality and risk. Conduct annual audits of critical suppliers. Include security requirements in contracts.' },
        { clauseRef: 'SC-2', clauseTitle: 'Software Supply Chain Security', sector: 'General', requirement: 'Implement controls to manage software supply chain risks including software composition analysis (SCA), software bill of materials (SBOM), and verification of software integrity for all third-party and open-source components.', guidance: 'Require SBOMs from software suppliers. Implement automated SCA in CI/CD pipelines. Monitor for known vulnerabilities in dependencies.' },
      ];

      for (const c of controls) {
        await rawExecute(
          'INSERT INTO iso27009_controls (clause_ref, clause_title, sector, requirement, guidance, status) VALUES (?,?,?,?,?,?)',
          [c.clauseRef, c.clauseTitle, c.sector, c.requirement, c.guidance ?? null, 'In Progress']
        );
      }
      return { seeded: true, count: controls.length };
  }),

  // Seed GDPR controls
  seedGdprControls: protectedProcedure.mutation(async () => {
    const existing = await (await getDb()).select().from(gdprControls);
    if (existing.length > 0) return { seeded: false, message: "GDPR controls already exist" };

    const gdprArticles = [
      { articleRef: "Art. 5", title: "Principles of Data Processing", requirement: "Ensure data is processed lawfully, fairly, transparently, for specified purposes, minimised, accurate, retained appropriately, and with integrity and confidentiality." },
      { articleRef: "Art. 6", title: "Lawful Basis for Processing", requirement: "Identify and document a valid lawful basis for every processing activity." },
      { articleRef: "Art. 12-23", title: "Data Subject Rights", requirement: "Implement processes to handle data subject rights: access, rectification, erasure, restriction, portability, objection, and automated decision-making rights." },
      { articleRef: "Art. 25", title: "Data Protection by Design and Default", requirement: "Implement data protection by design and by default in all systems and processes handling personal data." },
      { articleRef: "Art. 28", title: "Data Processor Agreements", requirement: "Ensure all data processors have appropriate data processing agreements in place." },
      { articleRef: "Art. 30", title: "Records of Processing Activities", requirement: "Maintain a comprehensive and up-to-date record of all processing activities (ROPA)." },
      { articleRef: "Art. 32", title: "Security of Processing", requirement: "Implement appropriate technical and organisational measures to ensure security of personal data, including encryption, pseudonymisation, and access controls." },
      { articleRef: "Art. 33-34", title: "Breach Notification", requirement: "Notify supervisory authority within 72 hours of becoming aware of a personal data breach likely to result in risk. Notify affected individuals for high-risk breaches." },
      { articleRef: "Art. 35", title: "Data Protection Impact Assessment", requirement: "Conduct DPIAs for high-risk processing activities before commencing processing." },
      { articleRef: "Art. 37-39", title: "Data Protection Officer", requirement: "Appoint a DPO where required and ensure they can fulfil their tasks independently." },
    ];

    for (const article of gdprArticles) {
      await (await getDb()).insert(gdprControls).values({ ...article, status: "In Progress" });
    }
    return { seeded: true, count: gdprArticles.length };
  }),

  /**
   * Collect all unique SOP titles referenced as evidence across all audit control tables,
   * then fetch their full content from the sops table for ZIP export.
   */
  getEvidencePack: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return { sops: [], summary: [] };

    // Pull evidence text from all 7 tables
    const [findings, corrective, dora, gdpr, nist, sox, itil] = await Promise.all([
      db.select({ evidence: isoFindings.description }).from(isoFindings),
      db.select({ evidence: isoCorrectiveActions.evidence }).from(isoCorrectiveActions),
      db.select({ evidence: doraControls.evidence }).from(doraControls),
      db.select({ evidence: gdprControls.evidence }).from(gdprControls),
      db.select({ evidence: nistControls.evidence }).from(nistControls),
      db.select({ evidence: soxControls.evidence }).from(soxControls),
      db.select({ evidence: itilControls.evidence }).from(itilControls),
    ]);

    // Collect all non-empty evidence strings
    const allEvidence: string[] = [
      ...findings, ...corrective, ...dora, ...gdpr, ...nist, ...sox, ...itil,
    ]
      .map((r: any) => r?.evidence)
      .filter((e): e is string => typeof e === 'string' && e.trim().length > 0);

    // Deduplicate
    const uniqueEvidence = Array.from(new Set(allEvidence));

    // Fetch matching SOPs by title (evidence field is set to SOP title via SopEvidenceSelector)
    const allSops = await db.select().from(sopsTable).where(isNull(sopsTable.deletedAt));

    // Match SOPs whose title appears in any evidence string
    const matchedSops = allSops.filter(sop =>
      uniqueEvidence.some(ev => ev.toLowerCase().includes(sop.title.toLowerCase()))
    );

    return {
      sops: matchedSops,
      summary: uniqueEvidence,
      totalControls: allEvidence.length,
      uniqueDocuments: matchedSops.length,
    };
  }),

  // ─── MULTI-EVIDENCE FILE MANAGEMENT ──────────────────────────────────────────

  /** List all evidence files attached to a specific finding */
  listFindingEvidenceFiles: protectedProcedure
    .input(z.object({ findingId: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      // Get the finding to find its auditId
      const finding = await db.select({ auditId: isoFindings.auditId })
        .from(isoFindings).where(eq(isoFindings.id, input.findingId)).limit(1);
      if (!finding.length) return [];
      return db.select().from(caseEvidenceFiles)
        .where(and(
          eq(caseEvidenceFiles.isoAuditId, finding[0].auditId),
          eq(caseEvidenceFiles.caseId, input.findingId),
          isNull(caseEvidenceFiles.deletedAt)
        ))
        .orderBy(desc(caseEvidenceFiles.createdAt));
    }),

  /** Upload an evidence file for a finding (multi-file support via caseEvidenceFiles table) */
  uploadFindingEvidenceFile: protectedProcedure
    .input(z.object({
      findingId: z.number(),
      fileName: z.string().max(512),
      fileBase64: z.string(),
      mimeType: z.string().max(127).default("application/octet-stream"),
      category: z.enum([
        "witness_statement", "cctv_footage", "email_correspondence", "financial_record",
        "identity_document", "contract", "screenshot", "audio_recording",
        "forensic_report", "legal_document", "other"
      ]).default("other"),
      description: z.string().max(2000).optional(),
      classification: z.enum(["UNCLASSIFIED", "RESTRICTED", "CONFIDENTIAL", "SECRET"]).default("RESTRICTED"),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      // Get the finding to find its auditId
      const finding = await db.select({ auditId: isoFindings.auditId, controlRef: isoFindings.controlRef })
        .from(isoFindings).where(and(eq(isoFindings.id, input.findingId), isNull(isoFindings.deletedAt))).limit(1);
      if (!finding.length) throw new TRPCError({ code: "NOT_FOUND", message: "Finding not found" });

      const suffix = Date.now().toString(36) + randomBytes(4).toString('hex');
      const safeFileName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
      const fileKey = `iso-evidence/${ctx.user.id}/${suffix}-${safeFileName}`;
      const buffer = Buffer.from(input.fileBase64, "base64");
      const { url } = await storagePut(fileKey, buffer, input.mimeType);

      const [result] = await db.insert(caseEvidenceFiles).values({
        caseId: input.findingId,
        caseRef: `FINDING-${input.findingId}`,
        fileName: input.fileName,
        fileKey,
        fileUrl: url,
        fileSize: buffer.length,
        mimeType: input.mimeType,
        category: input.category,
        description: input.description ?? null,
        classification: input.classification,
        uploadedById: ctx.user.openId,
        uploadedByName: ctx.user.name ?? "Unknown",
        isoAuditId: finding[0].auditId,
      });

      return { ok: true, id: (result as any).insertId, url, fileKey, fileName: input.fileName };
    }),

  /** Delete an evidence file (soft delete) */
  deleteFindingEvidenceFile: protectedProcedure
    .input(z.object({ fileId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      await db.update(caseEvidenceFiles)
        .set({ deletedAt: new Date() })
        .where(eq(caseEvidenceFiles.id, input.fileId));
      return { ok: true };
    }),

  /** List all evidence files for an entire audit */
  listAuditEvidenceFiles: protectedProcedure
    .input(z.object({ auditId: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      return db.select().from(caseEvidenceFiles)
        .where(and(
          eq(caseEvidenceFiles.isoAuditId, input.auditId),
          isNull(caseEvidenceFiles.deletedAt)
        ))
        .orderBy(desc(caseEvidenceFiles.createdAt));
    }),

  /** Upload evidence file for a corrective action (multi-file) */
  uploadCorrectiveActionEvidenceFile: protectedProcedure
    .input(z.object({
      caId: z.number(),
      auditId: z.number(),
      fileName: z.string().max(512),
      fileBase64: z.string(),
      mimeType: z.string().max(127).default("application/octet-stream"),
      category: z.enum([
        "witness_statement", "cctv_footage", "email_correspondence", "financial_record",
        "identity_document", "contract", "screenshot", "audio_recording",
        "forensic_report", "legal_document", "other"
      ]).default("other"),
      description: z.string().max(2000).optional(),
      classification: z.enum(["UNCLASSIFIED", "RESTRICTED", "CONFIDENTIAL", "SECRET"]).default("RESTRICTED"),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      const suffix = Date.now().toString(36) + randomBytes(4).toString('hex');
      const safeFileName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
      const fileKey = `iso-ca-evidence/${ctx.user.id}/${suffix}-${safeFileName}`;
      const buffer = Buffer.from(input.fileBase64, "base64");
      const { url } = await storagePut(fileKey, buffer, input.mimeType);

      const [result] = await db.insert(caseEvidenceFiles).values({
        caseId: input.caId,
        caseRef: `CA-${input.caId}`,
        fileName: input.fileName,
        fileKey,
        fileUrl: url,
        fileSize: buffer.length,
        mimeType: input.mimeType,
        category: input.category,
        description: input.description ?? null,
        classification: input.classification,
        uploadedById: ctx.user.openId,
        uploadedByName: ctx.user.name ?? "Unknown",
        isoAuditId: input.auditId,
      });

      return { ok: true, id: (result as any).insertId, url, fileKey, fileName: input.fileName };
    }),

  /** Bulk create findings from CSV import */
  bulkCreateFindings: protectedProcedure
    .input(z.object({
      findings: z.array(z.object({
        auditId: z.number(),
        controlDomain: z.string().max(1024),
        controlRef: z.string().max(1024),
        controlTitle: z.string().max(1024).optional(),
        status: z.enum(["Compliant", "Partial", "Non-Compliant", "Not Applicable"]),
        riskRating: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
        findingNotes: z.string().max(1024).optional(),
        evidence: z.string().max(100000).optional(),
        standard: z.enum(["ISO 27001", "ISO 27009", "DORA", "GDPR"]),
      })).min(1).max(500),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      // Insert in batches of 50 to avoid query size limits
      let imported = 0;
      for (let i = 0; i < input.findings.length; i += 50) {
        const batch = input.findings.slice(i, i + 50);
        await db.insert(isoFindings).values(batch as any);
        imported += batch.length;
      }
      return { imported };
    }),

  /** List evidence files for a corrective action */
  listCorrectiveActionEvidenceFiles: protectedProcedure
    .input(z.object({ caId: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      return db.select().from(caseEvidenceFiles)
        .where(and(
          eq(caseEvidenceFiles.caseId, input.caId),
          eq(caseEvidenceFiles.caseRef, `CA-${input.caId}`),
          isNull(caseEvidenceFiles.deletedAt)
        ))
        .orderBy(desc(caseEvidenceFiles.createdAt));
    }),
});
