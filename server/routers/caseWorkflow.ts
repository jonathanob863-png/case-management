/**
 * Case Workflow Router — Report Template Engine, Search Builder, Review Workflow, Bulk Team Upload
 * 
 * Flow:
 * 1. Case created → auto-links report template from product
 * 2. Analyst sees case in queue → clicks "Launch Template" → report pre-populated with case data
 * 3. Monitoring case → auto-generates search builder with required searches
 * 4. Report completed → auto-routes to review queue
 * 5. Reviewer approves/revises → report finalised or sent back
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { TRPCError } from "@trpc/server";

export const caseWorkflowRouter = router({
  // ─── REPORT TEMPLATES ────────────────────────────────────────────────────────
  templates: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return rawQuery(`SELECT * FROM report_templates WHERE isActive = 1 AND tenantId = ? ORDER BY productName`, [ctx.user.tenantId ?? 1]);
    }),

    getByProduct: protectedProcedure
      .input(z.object({ productName: z.string(), templateType: z.string().optional() }))
      .query(async ({ input, ctx }) => {
        const type = input.templateType || "investigation";
        const rows = await rawQuery(
          `SELECT * FROM report_templates WHERE productName = ? AND templateType = ? AND isActive = 1 AND tenantId = ? LIMIT 1`,
          [input.productName, type, ctx.user.tenantId ?? 1]
        );
        return (rows as any[])[0] || null;
      }),

    upsert: protectedProcedure
      .input(z.object({
        id: z.number().optional(),
        productName: z.string(),
        templateType: z.string().default("investigation"),
        title: z.string(),
        description: z.string().optional(),
        sections: z.any(),
        searchRequirements: z.any().optional(),
        reviewChecklist: z.any().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        if (input.id) {
          await rawExecute(
            `UPDATE report_templates SET title=?, description=?, sections=?, searchRequirements=?, reviewChecklist=?, updatedAt=NOW() WHERE id=? AND tenantId=?`,
            [input.title, input.description || null, JSON.stringify(input.sections), input.searchRequirements ? JSON.stringify(input.searchRequirements) : null, input.reviewChecklist ? JSON.stringify(input.reviewChecklist) : null, input.id, ctx.user.tenantId ?? 1]
          );
          return { id: input.id };
        }
        const result = await rawExecute(
          `INSERT INTO report_templates (tenantId, productName, templateType, title, description, sections, searchRequirements, reviewChecklist, createdBy)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE title=VALUES(title), sections=VALUES(sections), searchRequirements=VALUES(searchRequirements), reviewChecklist=VALUES(reviewChecklist)`,
          [ctx.user.tenantId ?? 1, input.productName, input.templateType, input.title, input.description || null, JSON.stringify(input.sections), input.searchRequirements ? JSON.stringify(input.searchRequirements) : null, input.reviewChecklist ? JSON.stringify(input.reviewChecklist) : null, ctx.user.id]
        );
        return { id: (result as any).insertId };
      }),
  }),

  // ─── ANALYST QUEUE ────────────────────────────────────────────────────────────
  analystQueue: router({
    myCases: protectedProcedure.query(async ({ ctx }) => {
      return rawQuery(
        `SELECT c.*, ct.defaultPhc, ct.reviewPhc, ct.category,
                (SELECT COUNT(*) FROM case_reports cr WHERE cr.caseId = c.id) as reportCount,
                (SELECT cr.status FROM case_reports cr WHERE cr.caseId = c.id ORDER BY cr.id DESC LIMIT 1) as latestReportStatus
         FROM cases c
         LEFT JOIN case_templates ct ON ct.name = c.template
         WHERE (c.analyst = ? OR c.analystEmail = ?) AND c.status != 'completed' AND c.deletedAt IS NULL AND c.tenantId = ?
         ORDER BY FIELD(c.priority, 'high', 'regular'), c.dueDate ASC, c.createdAt DESC`,
        [ctx.user.name, ctx.user.email, ctx.user.tenantId ?? 1]
      );
    }),

    allCases: protectedProcedure
      .input(z.object({ status: z.string().optional(), analyst: z.string().optional() }).optional())
      .query(async ({ input, ctx }) => {
        let where = "c.deletedAt IS NULL AND c.tenantId = ?";
        const params: any[] = [ctx.user.tenantId ?? 1];
        if (input?.status) { where += " AND c.status = ?"; params.push(input.status); }
        if (input?.analyst) { where += " AND (c.analyst = ? OR c.analystEmail = ?)"; params.push(input.analyst, input.analyst); }
        return rawQuery(
          `SELECT c.*, ct.defaultPhc, ct.reviewPhc, ct.category,
                  (SELECT COUNT(*) FROM case_reports cr WHERE cr.caseId = c.id) as reportCount,
                  (SELECT cr.status FROM case_reports cr WHERE cr.caseId = c.id ORDER BY cr.id DESC LIMIT 1) as latestReportStatus
           FROM cases c
           LEFT JOIN case_templates ct ON ct.name = c.template
           WHERE ${where}
           ORDER BY FIELD(c.priority, 'high', 'regular'), c.dueDate ASC, c.createdAt DESC
           LIMIT 200`,
          params
        );
      }),
  }),

  // ─── CASE REPORTS (template-populated) ────────────────────────────────────────
  reports: router({
    create: protectedProcedure
      .input(z.object({
        caseId: z.number(),
        caseRef: z.string(),
        productName: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        // Find the report template for this product
        const productName = input.productName || "";
        let templateSections: any[] = [];
        let templateId: number | null = null;
        let templateTitle = "";

        if (productName) {
          const isMonitoring = productName.toLowerCase().includes("monitoring") || productName.toLowerCase().includes("scrub") || productName.toLowerCase().includes("360");
          const templateType = isMonitoring ? "monitoring" : "investigation";
          const tRows = await rawQuery(
            `SELECT * FROM report_templates WHERE productName = ? AND templateType = ? AND isActive = 1 LIMIT 1`,
            [productName, templateType]
          );
          const template = (tRows as any[])[0];
          if (template) {
            templateId = template.id;
            templateTitle = template.title;
            templateSections = typeof template.sections === "string" ? JSON.parse(template.sections) : template.sections;
          }
        }

        // Get case data to pre-populate
        const tid = ctx.user.tenantId ?? 1;
        const caseRows = await rawQuery(`SELECT * FROM cases WHERE id = ? AND tenantId = ?`, [input.caseId, tid]);
        const caseData = (caseRows as any[])[0];
        if (!caseData) throw new TRPCError({ code: "NOT_FOUND", message: "Case not found" });

        // Pre-populate sections with case data
        const populatedSections = templateSections.map((s: any) => {
          const section = { ...s, value: "", completed: false };
          if (s.key === "subject_details" && caseData.title) {
            section.value = JSON.stringify({
              fullName: caseData.title.replace(/^(ORP|IR|DDRS|VR|DOI|ERA|TRA|LIS)\s*[-–—:]\s*/i, ""),
              region: caseData.region,
              caseRef: caseData.caseRef,
              priority: caseData.priority,
            });
          }
          if (s.key === "basis" && caseData.notes) {
            section.value = caseData.notes;
          }
          return section;
        });

        const result = await rawExecute(
          `INSERT INTO case_reports (tenantId, caseId, caseRef, templateId, productName, title, status, sections, analystId, analystName)
           VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?)`,

          [tid, input.caseId, input.caseRef, templateId, productName, templateTitle || `${productName} Report - ${input.caseRef}`, JSON.stringify(populatedSections), ctx.user.id, ctx.user.name]
        );

        // Update case status to in_progress
        await rawExecute(`UPDATE cases SET status = 'in_progress', updatedAt = NOW() WHERE id = ? AND tenantId = ? AND status = 'new'`, [input.caseId, tid]);

        // ─── Workflow Auto-Advance: report launched → advance past "assigned" ───
        try {
          const stageRows = await rawQuery(`SELECT serviceType, workflowStage FROM cases WHERE id = ?`, [input.caseId]) as any[];
          const st = stageRows[0];
          if (st?.serviceType && st?.workflowStage) {
            const WORKFLOW_CONFIGS: Record<string, string[]> = {
              ORP: ["requested","gdpr_confirmed","assigned","research","drafting","qc","delivered"],
              IR: ["requested","gdpr_confirmed","assigned","scoping","research","analysis","drafting","qc","delivered"],
              DDRS: ["requested","gdpr_confirmed","assigned","research","sanctions_check","adverse_media","drafting","qc","delivered"],
              FinCrime: ["requested","assigned","transaction_analysis","entity_mapping","sanctions_check","drafting","qc","delivered"],
              Crypto: ["requested","assigned","wallet_tracing","exchange_analysis","risk_scoring","drafting","qc","delivered"],
              RA: ["requested","assigned","threat_assessment","vulnerability_review","risk_matrix","recommendations","qc","delivered"],
              Monitoring: ["requested","gdpr_confirmed","assigned","search_setup","active_monitoring","alert_review","escalation","closed"],
              LocationMonitor: ["requested","assigned","location_setup","active","alert","closed"],
              GDPR: ["received","identity_verified","assigned","data_search","review","response_drafted","delivered"],
              AdHoc: ["requested","assigned","in_progress","review","delivered"],
            };
            const stages = WORKFLOW_CONFIGS[st.serviceType];
            if (stages) {
              const curIdx = stages.indexOf(st.workflowStage);
              const assignedIdx = stages.indexOf("assigned");
              // If currently at or before "assigned", advance to the stage right after "assigned"
              if (curIdx >= 0 && assignedIdx >= 0 && curIdx <= assignedIdx && assignedIdx + 1 < stages.length) {
                const nextStage = stages[assignedIdx + 1];
                await rawExecute(`UPDATE cases SET workflowStage = ? WHERE id = ?`, [nextStage, input.caseId]);
              }
            }
          }
        } catch { /* non-fatal */ }

        // If monitoring product, auto-create search builder config
        const isMonitoring = productName.toLowerCase().includes("monitoring") || productName.toLowerCase().includes("scrub") || productName.toLowerCase().includes("360");
        if (isMonitoring || caseData.isMonitoring) {
          const tRows = await rawQuery(
            `SELECT searchRequirements FROM report_templates WHERE productName = ? AND isActive = 1 LIMIT 1`,
            [productName]
          );
          const searchReqs = (tRows as any[])[0]?.searchRequirements;
          let searchSets: any[] = [];
          if (searchReqs) {
            const reqs = typeof searchReqs === "string" ? JSON.parse(searchReqs) : searchReqs;
            searchSets = (reqs as string[]).map((name: string, idx: number) => ({
              id: idx + 1,
              name,
              url: getSearchUrl(name, caseData.title),
              completed: false,
              result: "",
              notes: "",
            }));
          }
          await rawExecute(
            `INSERT INTO search_builder_configs (tenantId, caseId, caseRef, productName, subjectName, subjectType, searchSets, totalSearches, analystId, analystName)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,

            [tid, input.caseId, input.caseRef, productName, caseData.title, "individual", JSON.stringify(searchSets), searchSets.length, ctx.user.id, ctx.user.name]
          );
        }

        return { id: (result as any).insertId };
      }),

    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input, ctx }) => {
        const rows = await rawQuery(`SELECT * FROM case_reports WHERE id = ? AND tenantId = ?`, [input.id, ctx.user.tenantId ?? 1]);
        return (rows as any[])[0] || null;
      }),

    getByCase: protectedProcedure
      .input(z.object({ caseId: z.number() }))
      .query(async ({ input, ctx }) => {
        return rawQuery(`SELECT * FROM case_reports WHERE caseId = ? AND tenantId = ? ORDER BY id DESC`, [input.caseId, ctx.user.tenantId ?? 1]);
      }),

    updateSection: protectedProcedure
      .input(z.object({
        reportId: z.number(),
        sectionKey: z.string(),
        value: z.string(),
        completed: z.boolean().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const tid = ctx.user.tenantId ?? 1;
        const rows = await rawQuery(`SELECT sections FROM case_reports WHERE id = ? AND tenantId = ?`, [input.reportId, tid]);
        const report = (rows as any[])[0];
        if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Report not found" });
        let sections = typeof report.sections === "string" ? JSON.parse(report.sections) : report.sections;
        sections = sections.map((s: any) => {
          if (s.key === input.sectionKey) {
            return { ...s, value: input.value, completed: input.completed ?? s.completed };
          }
          return s;
        });
        await rawExecute(`UPDATE case_reports SET sections = ?, status = 'in_progress', updatedAt = NOW() WHERE id = ? AND tenantId = ?`, [JSON.stringify(sections), input.reportId, tid]);
        return { success: true };
      }),

    /** Add a new section to a report */
    addSection: protectedProcedure
      .input(z.object({
        reportId: z.number(),
        sectionKey: z.string(),
        title: z.string(),
        afterKey: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const tid = ctx.user.tenantId ?? 1;
        const rows = await rawQuery(`SELECT sections FROM case_reports WHERE id = ? AND tenantId = ?`, [input.reportId, tid]);
        const report = (rows as any[])[0];
        if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Report not found" });
        let sections = typeof report.sections === "string" ? JSON.parse(report.sections) : report.sections;
        const newSection = { key: input.sectionKey, title: input.title, value: "", completed: false };
        if (input.afterKey) {
          const idx = sections.findIndex((s: any) => s.key === input.afterKey);
          sections.splice(idx + 1, 0, newSection);
        } else {
          sections.push(newSection);
        }
        await rawExecute(`UPDATE case_reports SET sections = ?, updatedAt = NOW() WHERE id = ? AND tenantId = ?`, [JSON.stringify(sections), input.reportId, tid]);
        return { success: true };
      }),

    /** Delete a section from a report (archives content first) */
    deleteSection: protectedProcedure
      .input(z.object({ reportId: z.number(), sectionKey: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const tid = ctx.user.tenantId ?? 1;
        const rows = await rawQuery(`SELECT sections FROM case_reports WHERE id = ? AND tenantId = ?`, [input.reportId, tid]);
        const report = (rows as any[])[0];
        if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Report not found" });
        let sections = typeof report.sections === "string" ? JSON.parse(report.sections) : report.sections;
        const removed = sections.find((s: any) => s.key === input.sectionKey);
        if (removed && removed.value) {
          // Archive the deleted section content for undo
          await rawExecute(
            `INSERT INTO section_archives (module, record_id, section_key, content, archived_by, notes) VALUES ('case_report', ?, ?, ?, 'system', 'auto-archived on delete')`,
            [input.reportId, input.sectionKey, typeof removed.value === 'string' ? removed.value : JSON.stringify(removed.value)]
          );
        }
        sections = sections.filter((s: any) => s.key !== input.sectionKey);
        await rawExecute(`UPDATE case_reports SET sections = ?, updatedAt = NOW() WHERE id = ? AND tenantId = ?`, [JSON.stringify(sections), input.reportId, tid]);
        return { success: true, archivedContent: removed?.value || null };
      }),

    /** Undo last section edit — restores from section_archives */
    undoSection: protectedProcedure
      .input(z.object({ reportId: z.number(), sectionKey: z.string() }))
      .mutation(async ({ input, ctx }) => {
        // Get the most recent archive for this section
        const archives = await rawQuery(
          `SELECT content FROM section_archives WHERE module = 'case_report' AND record_id = ? AND section_key = ? ORDER BY archived_at DESC LIMIT 1`,
          [input.reportId, input.sectionKey]
        ) as any[];
        if (!archives.length) throw new TRPCError({ code: "NOT_FOUND", message: "No previous version found" });
        const previousContent = archives[0].content;
        // Update the section with the archived content
        const tid = ctx.user.tenantId ?? 1;
        const rows = await rawQuery(`SELECT sections FROM case_reports WHERE id = ? AND tenantId = ?`, [input.reportId, tid]);
        const report = (rows as any[])[0];
        if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Report not found" });
        let sections = typeof report.sections === "string" ? JSON.parse(report.sections) : report.sections;
        sections = sections.map((s: any) => {
          if (s.key === input.sectionKey) return { ...s, value: previousContent };
          return s;
        });
        await rawExecute(`UPDATE case_reports SET sections = ?, updatedAt = NOW() WHERE id = ? AND tenantId = ?`, [JSON.stringify(sections), input.reportId, tid]);
        return { success: true, restoredContent: previousContent };
      }),

    /** Archive a report (mark as archived, preserve content) */
    archiveReport: protectedProcedure
      .input(z.object({ reportId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        await rawExecute(
          `UPDATE case_reports SET status = 'archived', updatedAt = NOW() WHERE id = ? AND tenantId = ?`,
          [input.reportId, ctx.user.tenantId ?? 1]
        );
        return { success: true };
      }),

    submitForReview: protectedProcedure
      .input(z.object({ reportId: z.number(), reviewerName: z.string().optional() }))
      .mutation(async ({ input, ctx }) => {
        const tid = ctx.user.tenantId ?? 1;
        const rows = await rawQuery(`SELECT * FROM case_reports WHERE id = ? AND tenantId = ?`, [input.reportId, tid]);
        const report = (rows as any[])[0];
        if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Report not found" });

        // Get reviewer from case or input
        const caseRows = await rawQuery(`SELECT reviewer FROM cases WHERE id = ? AND tenantId = ?`, [report.caseId, tid]);
        const reviewerName = input.reviewerName || (caseRows as any[])[0]?.reviewer || "Unassigned";

        await rawExecute(
          `UPDATE case_reports SET status = 'pending_review', reviewerName = ?, submittedAt = NOW(), updatedAt = NOW() WHERE id = ?`,
          [reviewerName, input.reportId]
        );

        // Get review checklist from template
        let checklist: any[] = [];
        if (report.templateId) {
          const tRows = await rawQuery(`SELECT reviewChecklist FROM report_templates WHERE id = ?`, [report.templateId]);
          const t = (tRows as any[])[0];
          if (t?.reviewChecklist) {
            checklist = typeof t.reviewChecklist === "string" ? JSON.parse(t.reviewChecklist) : t.reviewChecklist;
          }
        }

        // Create review queue entry
        await rawExecute(
          `INSERT INTO review_queue (tenantId, reportId, caseId, caseRef, productName, analystName, reviewerName, checklist)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,

          [tid, input.reportId, report.caseId, report.caseRef, report.productName, ctx.user.name, reviewerName, JSON.stringify(checklist)]
        );

        // Update case status
        await rawExecute(`UPDATE cases SET status = 'in_review', updatedAt = NOW() WHERE id = ? AND tenantId = ?`, [report.caseId, tid]);

        // ─── Workflow Auto-Advance: submitted for review → qc stage ───
        try {
          const stageRows = await rawQuery(`SELECT serviceType, workflowStage FROM cases WHERE id = ?`, [report.caseId]) as any[];
          const st = stageRows[0];
          if (st?.serviceType && st?.workflowStage) {
            const WORKFLOW_CONFIGS: Record<string, string[]> = {
              ORP: ["requested","gdpr_confirmed","assigned","research","drafting","qc","delivered"],
              IR: ["requested","gdpr_confirmed","assigned","scoping","research","analysis","drafting","qc","delivered"],
              DDRS: ["requested","gdpr_confirmed","assigned","research","sanctions_check","adverse_media","drafting","qc","delivered"],
              FinCrime: ["requested","assigned","transaction_analysis","entity_mapping","sanctions_check","drafting","qc","delivered"],
              Crypto: ["requested","assigned","wallet_tracing","exchange_analysis","risk_scoring","drafting","qc","delivered"],
              RA: ["requested","assigned","threat_assessment","vulnerability_review","risk_matrix","recommendations","qc","delivered"],
              AdHoc: ["requested","assigned","in_progress","review","delivered"],
            };
            const stages = WORKFLOW_CONFIGS[st.serviceType];
            if (stages && stages.includes("qc")) {
              const curIdx = stages.indexOf(st.workflowStage);
              const qcIdx = stages.indexOf("qc");
              if (curIdx < qcIdx) {
                await rawExecute(`UPDATE cases SET workflowStage = 'qc' WHERE id = ?`, [report.caseId]);
              }
            }
          }
        } catch { /* non-fatal */ }

        return { success: true };
      }),
  }),

  // ─── SEARCH BUILDER ──────────────────────────────────────────────────────────
  searchBuilder: router({
    getByCase: protectedProcedure
      .input(z.object({ caseId: z.number() }))
      .query(async ({ input, ctx }) => {
        const rows = await rawQuery(`SELECT * FROM search_builder_configs WHERE caseId = ? AND tenantId = ? ORDER BY id DESC LIMIT 1`, [input.caseId, ctx.user.tenantId ?? 1]);
        return (rows as any[])[0] || null;
      }),

    list: protectedProcedure
      .input(z.object({ status: z.string().optional() }).optional())
      .query(async ({ input, ctx }) => {
        let where = "tenantId = ?";
        const params: any[] = [ctx.user.tenantId ?? 1];
        if (input?.status) { where += " AND status = ?"; params.push(input.status); }
        return rawQuery(`SELECT * FROM search_builder_configs WHERE ${where} ORDER BY createdAt DESC LIMIT 100`, params);
      }),

    createFromCase: protectedProcedure
      .input(z.object({
        caseId: z.number(),
        caseRef: z.string(),
        productName: z.string(),
        subjectName: z.string(),
        subjectType: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        // Get search requirements from template
        const tRows = await rawQuery(
          `SELECT searchRequirements FROM report_templates WHERE productName = ? AND isActive = 1 LIMIT 1`,
          [input.productName]
        );
        const searchReqs = (tRows as any[])[0]?.searchRequirements;
        let searchSets: any[] = [];
        if (searchReqs) {
          const reqs = typeof searchReqs === "string" ? JSON.parse(searchReqs) : searchReqs;
          searchSets = (reqs as string[]).map((name: string, idx: number) => ({
            id: idx + 1,
            name,
            url: getSearchUrl(name, input.subjectName),
            completed: false,
            result: "",
            notes: "",
          }));
        } else {
          // Default search set
          searchSets = getDefaultSearchSets(input.subjectName);
        }

        const result = await rawExecute(
          `INSERT INTO search_builder_configs (tenantId, caseId, caseRef, productName, subjectName, subjectType, searchSets, totalSearches, analystId, analystName)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [ctx.user.tenantId ?? 1, input.caseId, input.caseRef, input.productName, input.subjectName, input.subjectType || "individual", JSON.stringify(searchSets), searchSets.length, ctx.user.id, ctx.user.name]
        );
        return { id: (result as any).insertId };
      }),

    updateSearch: protectedProcedure
      .input(z.object({
        configId: z.number(),
        searchId: z.number(),
        completed: z.boolean(),
        result: z.string().optional(),
        notes: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const tid = ctx.user.tenantId ?? 1;
        const rows = await rawQuery(`SELECT searchSets, completedSearches FROM search_builder_configs WHERE id = ? AND tenantId = ?`, [input.configId, tid]);
        const config = (rows as any[])[0];
        if (!config) throw new TRPCError({ code: "NOT_FOUND", message: "Search config not found" });
        let sets = typeof config.searchSets === "string" ? JSON.parse(config.searchSets) : config.searchSets;
        sets = sets.map((s: any) => {
          if (s.id === input.searchId) {
            return { ...s, completed: input.completed, result: input.result ?? s.result, notes: input.notes ?? s.notes };
          }
          return s;
        });
        const completedCount = sets.filter((s: any) => s.completed).length;
        const newStatus = completedCount === sets.length ? "completed" : "in_progress";
        await rawExecute(
          `UPDATE search_builder_configs SET searchSets = ?, completedSearches = ?, status = ?, updatedAt = NOW() WHERE id = ? AND tenantId = ?`,
          [JSON.stringify(sets), completedCount, newStatus, input.configId, tid]
        );
        return { success: true };
      }),
  }),

  // ─── REVIEW WORKFLOW ──────────────────────────────────────────────────────────
  reviews: router({
    queue: protectedProcedure
      .input(z.object({ status: z.string().optional() }).optional())
      .query(async ({ input, ctx }) => {
        let where = "rq.tenantId = ?";
        const params: any[] = [ctx.user.tenantId ?? 1];
        if (input?.status) { where += " AND rq.status = ?"; params.push(input.status); }
        return rawQuery(
          `SELECT rq.*, cr.title as reportTitle, cr.sections as reportSections
           FROM review_queue rq
           LEFT JOIN case_reports cr ON cr.id = rq.reportId
           WHERE ${where}
           ORDER BY rq.assignedAt DESC
           LIMIT 100`,
          params
        );
      }),

    myReviews: protectedProcedure.query(async ({ ctx }) => {
      return rawQuery(
        `SELECT rq.*, cr.title as reportTitle
         FROM review_queue rq
         LEFT JOIN case_reports cr ON cr.id = rq.reportId
         WHERE rq.reviewerName = ? AND rq.tenantId = ? AND rq.status IN ('pending', 'in_review')
         ORDER BY rq.assignedAt DESC`,
        [ctx.user.name, ctx.user.tenantId ?? 1]
      );
    }),

    submitDecision: protectedProcedure
      .input(z.object({
        reviewId: z.number(),
        decision: z.enum(["approve", "revise", "escalate"]),
        findings: z.string().optional(),
        decisionNotes: z.string().optional(),
        checklist: z.any().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const statusMap: Record<string, string> = { approve: "approved", revise: "revision_requested", escalate: "escalated" };
        await rawExecute(
          `UPDATE review_queue SET status = ?, decision = ?, findings = ?, decisionNotes = ?, checklist = ?, reviewerId = ?, completedAt = NOW() WHERE id = ? AND tenantId = ?`,
          [statusMap[input.decision], input.decision, input.findings || null, input.decisionNotes || null, input.checklist ? JSON.stringify(input.checklist) : null, ctx.user.id, input.reviewId, ctx.user.tenantId ?? 1]
        );

        // Update the report status
        const rqRows = await rawQuery(`SELECT reportId, caseId FROM review_queue WHERE id = ?`, [input.reviewId]);
        const rq = (rqRows as any[])[0];
        if (rq) {
          const reportStatusMap: Record<string, string> = { approve: "approved", revise: "revision_requested", escalate: "pending_review" };
          await rawExecute(`UPDATE case_reports SET status = ?, reviewNotes = ?, reviewedAt = NOW(), updatedAt = NOW() WHERE id = ?`,
            [reportStatusMap[input.decision], input.decisionNotes || null, rq.reportId]);

          if (input.decision === "approve") {
            // Auto-advance: QC approval → case completed + report finalised
            await rawExecute(`UPDATE cases SET status = 'completed', completedDate = NOW(), updatedAt = NOW() WHERE id = ? AND tenantId = ?`, [rq.caseId, ctx.user.tenantId ?? 1]);
            await rawExecute(`UPDATE case_reports SET status = 'finalised', finalisedAt = NOW() WHERE id = ? AND tenantId = ?`, [rq.reportId, ctx.user.tenantId ?? 1]);
            // Log stage transition: in_review → completed
            try {
              const caseRows = await rawQuery(`SELECT caseRef FROM cases WHERE id = ?`, [rq.caseId]);
              const caseRef = (caseRows as any[])?.[0]?.caseRef ?? "";
              await rawExecute(
                `INSERT INTO case_stage_transitions (tenantId, caseId, caseRef, fromStage, toStage, changedBy, changedByEmail, transitionedAt) VALUES (?, ?, ?, 'in_review', 'completed', ?, ?, NOW())`,

                [ctx.user.tenantId ?? 1, rq.caseId, caseRef, ctx.user.name ?? "", ctx.user.email ?? ""]
              );
            } catch (_) { /* ignore */ }
          } else if (input.decision === "revise") {
            // Auto-advance: Revision requested → case back to in_progress
            await rawExecute(`UPDATE cases SET status = 'in_progress', updatedAt = NOW() WHERE id = ? AND tenantId = ?`, [rq.caseId, ctx.user.tenantId ?? 1]);
            // Log stage transition: in_review → in_progress
            try {
              const caseRows = await rawQuery(`SELECT caseRef FROM cases WHERE id = ?`, [rq.caseId]);
              const caseRef = (caseRows as any[])?.[0]?.caseRef ?? "";
              await rawExecute(
                `INSERT INTO case_stage_transitions (tenantId, caseId, caseRef, fromStage, toStage, changedBy, changedByEmail, transitionedAt) VALUES (?, ?, ?, 'in_review', 'in_progress', ?, ?, NOW())`,
                [ctx.user.tenantId ?? 1, rq.caseId, caseRef, ctx.user.name ?? "", ctx.user.email ?? ""]
              );
            } catch (_) { /* ignore */ }
          }
        }

        return { success: true };
      }),
  }),

  // ─── TEAM MANAGEMENT ────────────────────────────────────────────────────────
  team: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return await rawQuery(`SELECT * FROM team_members WHERE isActive = 1 AND tenantId = ? ORDER BY region, name`, [ctx.user.tenantId ?? 1]);
    }),
    add: protectedProcedure
      .input(z.object({
        name: z.string(), email: z.string(), role: z.string().default("Analyst"),
        region: z.string(), team: z.string().optional(), hourlyRate: z.number().default(0),
      }))
      .mutation(async ({ input, ctx }) => {
        await rawExecute(
          `INSERT INTO team_members (tenantId, name, email, region, role, team, hourlyRate) VALUES (?,?,?,?,?,?,?)`,
          [ctx.user.tenantId ?? 1, input.name, input.email, input.region, input.role, input.team || null, input.hourlyRate]
        );
        return { success: true };
      }),
    update: protectedProcedure
      .input(z.object({
        id: z.number(), name: z.string(), email: z.string(), role: z.string(),
        region: z.string(), team: z.string().optional(), hourlyRate: z.number().default(0),
      }))
      .mutation(async ({ input, ctx }) => {
        await rawExecute(
          `UPDATE team_members SET name=?, email=?, region=?, role=?, team=?, hourlyRate=?, updatedAt=NOW() WHERE id=? AND tenantId=?`,
          [input.name, input.email, input.region, input.role, input.team || null, input.hourlyRate, input.id, ctx.user.tenantId ?? 1]
        );
        return { success: true };
      }),
    remove: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        await rawExecute(`UPDATE team_members SET isActive=0, updatedAt=NOW() WHERE id=? AND tenantId=?`, [input.id, ctx.user.tenantId ?? 1]);
        return { success: true };
      }),
    bulkImport: protectedProcedure
      .input(z.object({
        members: z.array(z.object({
          name: z.string(), email: z.string(), role: z.string().default("Analyst"),
          region: z.string(), team: z.string().optional(), hourlyRate: z.number().default(0),
        }))
      }))
      .mutation(async ({ input, ctx }) => {
        const tid = ctx.user.tenantId ?? 1;
        let imported = 0;
        for (const m of input.members) {
          const existing = await rawQuery(`SELECT id FROM team_members WHERE email = ? AND tenantId = ?`, [m.email, tid]);
          if ((existing as any[]).length > 0) {
            await rawExecute(
              `UPDATE team_members SET name=?, region=?, role=?, team=?, hourlyRate=?, isActive=1, updatedAt=NOW() WHERE email=? AND tenantId=?`,
              [m.name, m.region, m.role, m.team || null, m.hourlyRate, m.email, tid]
            );
          } else {
            await rawExecute(
              `INSERT INTO team_members (tenantId, name, email, region, role, team, hourlyRate) VALUES (?,?,?,?,?,?,?)`,
              [tid, m.name, m.email, m.region, m.role, m.team || null, m.hourlyRate]
            );
          }
          imported++;
        }
        return { imported };
      }),
  }),

  // ─── AUDIT TRAIL EXPORT ───────────────────────────────────────────────────────
  auditExport: protectedProcedure
    .input(z.object({ type: z.enum(["activity", "compliance", "cases"]), format: z.enum(["csv", "json"]).default("csv") }))
    .query(async ({ input, ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      let rows: any[] = [];
      if (input.type === "activity") {
        rows = await rawQuery(`SELECT * FROM case_audit_log WHERE tenantId = ? ORDER BY createdAt DESC LIMIT 5000`, [tid]);
      } else if (input.type === "compliance") {
        rows = await rawQuery(`SELECT * FROM compliance_documents WHERE tenantId = ? ORDER BY createdAt DESC LIMIT 5000`, [tid]);
      } else {
        rows = await rawQuery(`SELECT * FROM cases WHERE deletedAt IS NULL AND tenantId = ? ORDER BY createdAt DESC LIMIT 5000`, [tid]);
      }

      if (input.format === "csv" && rows.length > 0) {
        const headers = Object.keys(rows[0]).join(",");
        const csvRows = rows.map((r: any) => Object.values(r).map((v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","));
        return { data: [headers, ...csvRows].join("\n"), format: "csv", count: rows.length };
      }
      return { data: JSON.stringify(rows, null, 2), format: "json", count: rows.length };
    }),
});

// ─── HELPER: Generate search URLs ──────────────────────────────────────────────
function getSearchUrl(searchName: string, subject: string): string {
  const q = encodeURIComponent(subject);
  const urlMap: Record<string, string> = {
    "Google": `https://www.google.com/search?q=${q}`,
    "Bing": `https://www.bing.com/search?q=${q}`,
    "Google News": `https://news.google.com/search?q=${q}`,
    "Bing News": `https://www.bing.com/news/search?q=${q}`,
    "Google Alerts": `https://www.google.com/alerts#1:1:q=${q}`,
    "LinkedIn": `https://www.linkedin.com/search/results/all/?keywords=${q}`,
    "Twitter/X": `https://twitter.com/search?q=${q}`,
    "Facebook": `https://www.facebook.com/search/top/?q=${q}`,
    "Instagram": `https://www.instagram.com/explore/tags/${q.replace(/%20/g, "")}`,
    "Reddit": `https://www.reddit.com/search/?q=${q}`,
    "YouTube": `https://www.youtube.com/results?search_query=${q}`,
    "TikTok": `https://www.tiktok.com/search?q=${q}`,
    "Companies House": `https://find-and-update.company-information.service.gov.uk/search?q=${q}`,
    "OpenCorporates": `https://opencorporates.com/companies?q=${q}`,
    "Court Records": `https://www.courtserve.net/results?search=${q}`,
    "WorldCheck": `#worldcheck:${q}`,
    "Dow Jones": `#dowjones:${q}`,
    "LexisNexis": `#lexisnexis:${q}`,
    "Sanctions": `https://sanctionssearch.ofac.treas.gov/`,
    "PEP": `#pep-screening:${q}`,
    "Adverse Media": `https://www.google.com/search?q=${q}+fraud+OR+scandal+OR+investigation+OR+lawsuit`,
    "Social Media": `https://www.google.com/search?q=${q}+site:linkedin.com+OR+site:twitter.com+OR+site:facebook.com`,
    "Social Media (All)": `https://www.google.com/search?q=${q}+site:linkedin.com+OR+site:twitter.com+OR+site:facebook.com+OR+site:instagram.com`,
    "Dark Web": `#darkweb:${q}`,
    "Data Breaches": `https://haveibeenpwned.com/`,
    "Domain WHOIS": `https://who.is/whois/${q}`,
    "Reverse Image": `https://images.google.com/`,
    "Cached Pages": `https://webcache.googleusercontent.com/search?q=cache:${q}`,
    "Wayback Machine": `https://web.archive.org/web/*/${q}`,
    "Pastebin": `https://www.google.com/search?q=site:pastebin.com+${q}`,
    "Forums": `https://www.google.com/search?q=${q}+site:forum+OR+site:boards`,
    "Telegram": `https://www.google.com/search?q=site:t.me+${q}`,
    "Discord": `https://www.google.com/search?q=site:discord.com+${q}`,
    "Signal": `#signal:${q}`,
    "Deep Web": `#deepweb:${q}`,
    "Crypto Wallets": `https://www.blockchain.com/explorer/search?search=${q}`,
    "SEC/FCA": `https://www.sec.gov/cgi-bin/browse-edgar?company=${q}&CIK=&type=&dateb=&owner=include&count=40&search_text=&action=getcompany`,
    "Property Records": `https://www.google.com/search?q=${q}+property+records+land+registry`,
    "Vehicle Records": `#vehicle-records:${q}`,
    "Financial Records": `#financial-records:${q}`,
    "Offshore Leaks": `https://offshoreleaks.icij.org/search?q=${q}`,
    "ICIJ": `https://offshoreleaks.icij.org/search?q=${q}`,
    "IP Lookup": `https://www.abuseipdb.com/check/${q}`,
    "Travel Advisories": `https://www.gov.uk/foreign-travel-advice`,
    "Security Reports": `https://www.google.com/search?q=${q}+security+threat+assessment`,
    "Local Media": `https://www.google.com/search?q=${q}+news&tbm=nws`,
    "Government Alerts": `https://www.gov.uk/search/all?keywords=${q}`,
    "RSS Feeds": `#rss-monitoring:${q}`,
    "Sanctions Updates": `https://www.gov.uk/government/publications/financial-sanctions-consolidated-list-of-targets`,
    "Adverse Media Alerts": `https://www.google.com/alerts#1:1:q=${q}+fraud+OR+scandal`,
    "Financial News": `https://www.google.com/search?q=${q}&tbm=nws&tbs=qdr:w`,
    "Industry News": `https://www.google.com/search?q=${q}+industry+news&tbm=nws`,
    "Regulatory Updates": `https://www.fca.org.uk/search-results?search_term=${q}`,
    "Geopolitical Updates": `https://www.google.com/search?q=${q}+geopolitical+risk&tbm=nws`,
    "Geopolitical Intel": `https://www.google.com/search?q=${q}+geopolitical+intelligence`,
    "Threat Intel Feeds": `#threat-intel:${q}`,
    "Competitor Analysis": `https://www.google.com/search?q=${q}+competitor+analysis`,
    "Board Records": `https://www.google.com/search?q=${q}+board+director+appointment`,
    "SEC/FCA Filings": `https://www.sec.gov/cgi-bin/browse-edgar?company=${q}&action=getcompany`,
    "Industry Reports": `https://www.google.com/search?q=${q}+industry+report`,
    "Patent Databases": `https://patents.google.com/?q=${q}`,
    "Event Calendars": `https://www.google.com/search?q=${q}+protest+OR+demonstration+OR+rally`,
    "Police Reports": `https://www.google.com/search?q=${q}+police+report+OR+arrest`,
    "Activist Networks": `https://www.google.com/search?q=${q}+activist+OR+protest+group`,
    "HRSA Database": `https://data.hrsa.gov/`,
    "Event Records": `https://www.google.com/search?q=${q}+event+venue+security`,
    "Venue Records": `https://www.google.com/search?q=${q}+venue+capacity+safety`,
    "Land Registry": `https://www.gov.uk/search-property-information-service`,
    "Legal Databases": `https://www.google.com/search?q=${q}+legal+case+court+judgment`,
    "Interview Records": `#interview-records:${q}`,
    "CCTV": `#cctv-review:${q}`,
    "Digital Forensics": `#digital-forensics:${q}`,
    "Email Analysis": `#email-analysis:${q}`,
    "Dark Web Monitoring": `#darkweb-monitoring:${q}`,
    "Social Media Monitoring": `#social-media-monitoring:${q}`,
  };
  return urlMap[searchName] || `https://www.google.com/search?q=${q}+${encodeURIComponent(searchName)}`;
}

function getDefaultSearchSets(subject: string): any[] {
  const defaults = ["Google", "Bing", "LinkedIn", "Twitter/X", "Companies House", "Sanctions", "Adverse Media", "Social Media"];
  return defaults.map((name, idx) => ({
    id: idx + 1,
    name,
    url: getSearchUrl(name, subject),
    completed: false,
    result: "",
    notes: "",
  }));
}
