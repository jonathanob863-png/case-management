/**
 * Case Management System — tRPC Router
 * Covers: cases, team, templates, archive, PTO, SOM passdowns, admin
 */
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { notifyOwner } from "../_core/notification";
import { invokeLLM } from "../_core/llm";
import { disciplinedLLM } from "../services/aiDiscipline";
import { evaluateNotificationRules } from "../notificationEvaluator";
import { getLinkPreview } from "../services/publicApis";
import { getDb } from "../db";
import { rawQuery, rawExecute, rawTransaction } from "../rawDb";
import {
  cases, caseNotes, caseArchive, caseTemplates,
  teamMembers, ptoRequests, somPassdowns, caseAuditLog,
  caseSchedules, projects, projectTasks,
  caseStageTransitions, caseReports, gdprRetentionRules,
  corporateLookups, dataRetentionFlags,
} from "../../drizzle/schema";
import { eq, isNull, desc, and, sql, like, or, gte, lte, count, inArray } from "drizzle-orm";
import { z } from "zod";
import { nanoid } from "nanoid";
import { cacheDel } from "../cache";
import { softDelete as doSoftDelete, withoutDeleted, restoreDeleted as doRestoreDeleted } from "../softDelete";
import { logger } from "../logger";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getWeekKey(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function generateCaseRef(): string {
  const year = new Date().getFullYear();
  return `CASE-${year}-${nanoid(6).toUpperCase()}`;
}

async function logAudit(db: any, action: string, userEmail: string, userName: string, caseRef?: string, detail?: string, tenantId?: number) {
  try {
    await db.insert(caseAuditLog).values({ action, userEmail, userName, caseRef: caseRef ?? null, detail: detail ?? null, level: "INFO", tenantId: tenantId ?? 1 });
  } catch (e: any) { logger.warn({ err: e?.message ?? e }, "[non-critical]"); }
}

// ─── Cases Router ─────────────────────────────────────────────────────────────

export const cmsRouter = router({

  // ── Cases ──────────────────────────────────────────────────────────────────
  cases: router({
    list: protectedProcedure
      .input(z.object({
        status: z.enum(["new", "in_progress", "in_review", "on_hold", "completed"]).optional(),
        region: z.string().max(64).optional(),
        analyst: z.string().max(1024).optional(),
        priority: z.enum(["regular", "high"]).optional(),
        template: z.string().max(1024).optional(),
        search: z.string().max(1024).optional(),
        limit: z.number().min(1).max(500).optional(),
        offset: z.number().min(0).optional(),
      }))
      .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return { items: [], total: 0 };
        const pageLimit = input.limit ?? 100;
        const pageOffset = input.offset ?? 0;
        const conditions: any[] = [isNull(cases.deletedAt), eq(cases.tenantId, ctx.user.tenantId ?? 1)];
        if (input.status) conditions.push(eq(cases.status, input.status));
        if (input.region) conditions.push(eq(cases.region, input.region));
        if (input.analyst) conditions.push(eq(cases.analyst, input.analyst));
        if (input.priority) conditions.push(eq(cases.priority, input.priority));
        if (input.template) conditions.push(eq(cases.template, input.template));
        if (input.search) conditions.push(
          or(
            like(cases.title, `%${input.search}%`),
            like(cases.caseRef, `%${input.search}%`),
            like(cases.analyst, `%${input.search}%`)
          )
        );
        const whereClause = and(...conditions);
        const [items, countResult] = await Promise.all([
          db.select().from(cases).where(whereClause).orderBy(desc(cases.updatedAt)).limit(pageLimit).offset(pageOffset),
          db.select({ count: sql<number>`count(*)` }).from(cases).where(whereClause),
        ]);
        return { items, total: Number(countResult[0]?.count ?? 0) };
      }),

    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return null;
        const rows = await db.select().from(cases).where(and(eq(cases.id, input.id), eq(cases.tenantId, ctx.user.tenantId ?? 1), isNull(cases.deletedAt))).limit(1);
        return rows[0] ?? null;
      }),

    create: protectedProcedure
      .input(z.object({
        title: z.string().min(1),
        template: z.string().max(1024).optional(),
        priority: z.enum(["regular", "high"]).optional(),
        region: z.string().max(64),
        analyst: z.string().max(1024).optional(),
        analystEmail: z.string().max(320).optional(),
        supporting: z.string().max(1024).optional(),
        reviewer: z.string().max(1024).optional(),
        phc: z.number().optional(),
        ahc: z.number().optional(),
        dueDate: z.date().optional(),
        notes: z.string().max(100000).optional(),
        isMonitoring: z.boolean().optional(),
        isLis: z.boolean().optional(),
        razorEntryId: z.number().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const caseRef = generateCaseRef();

        // ── Transaction: core insert + audit log ──────────────────────────────
        try {
          await rawTransaction(async (conn) => {
            await conn.execute(
              `INSERT INTO cases (title, template, priority, region, analyst, analystEmail, supporting, reviewer, phc, ahc, dueDate, notes, isMonitoring, isLis, razorEntryId, caseRef, status, createdBy, tenantId)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, ?)`,
              [
                input.title, input.template ?? null, input.priority ?? 'regular', input.region,
                input.analyst ?? null, input.analystEmail ?? null, input.supporting ?? null,
                input.reviewer ?? null, input.phc ?? null, input.ahc ?? null,
                input.dueDate ?? null, input.notes ?? null, input.isMonitoring ?? false,
                input.isLis ?? false, input.razorEntryId ?? null, caseRef, ctx.user.id, ctx.user.tenantId ?? 1
              ]
            );
            await conn.execute(
              `INSERT INTO case_audit_log (action, userEmail, userName, caseRef, detail, tenantId, createdAt)
               VALUES ('CASE_CREATED', ?, ?, ?, ?, ?, NOW())`,
              [ctx.user.email ?? '', ctx.user.name ?? '', caseRef, `Created case: ${input.title}`, ctx.user.tenantId ?? 0]
            );
          });
        } catch (txErr) {
          logger.error({ err: txErr }, '[CMS] Case creation transaction failed:');
          throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Failed to create case' });
        }
        
        // Fire-and-forget notification rules evaluation
        evaluateNotificationRules("case_created", {
          id: undefined,
          title: input.title,
          priority: input.priority ?? "regular",
        }).catch(() => {});

        // SSE broadcast for real-time dashboard updates
        try {
          const { sseBroadcast } = await import("../sseEventBus.js");
          sseBroadcast("case:created", { caseRef, title: input.title, priority: input.priority ?? "regular", region: input.region });
        } catch { /* non-blocking */ }

        // Fire-and-forget: shared case lookup for AI triage + sanctions + corporate
        (async () => {
          try {
            const caseRow = await db.select().from(cases).where(eq(cases.caseRef, caseRef)).limit(1);
            if (caseRow.length === 0) return;
            const caseData = caseRow[0];

            // ── AI-L1 Auto-Triage ──────────────────────────────────────
            try {
              const prompt = `Triage this case:\n\nTitle: ${caseData.title}\nTemplate: ${caseData.template ?? 'N/A'}\nPriority: ${caseData.priority ?? 'regular'}\nRegion: ${caseData.region}\n\nProvide a JSON response with: escalate (boolean), confidence (0-1), reasoning (string), priority (low/medium/high/critical).`;
              const resp = await invokeLLM({ messages: [{ role: 'user', content: prompt }] });
              const rawContent = resp.choices[0]?.message?.content ?? '{}';
              const llmContent = typeof rawContent === 'string' ? rawContent : '{}';
              let decision: any = {};
              try { decision = JSON.parse(llmContent); } catch { /* ignore parse errors */ }
              const verdict = `**AI-L1 Triage:**\n- Escalate: ${decision.escalate ? 'Yes' : 'No'}\n- Confidence: ${Math.round((decision.confidence ?? 0) * 100)}%\n- Priority: ${decision.priority ?? 'medium'}\n- Reasoning: ${decision.reasoning ?? 'N/A'}`;
              await db.insert(caseNotes).values({ caseId: caseData.id, note: verdict, createdBy: 0, createdAt: new Date() });
            } catch (triageErr) {
              logger.error({ err: triageErr }, '[AI-L1 Auto-Triage Error]');
            }

            // ── Auto-Sanctions Screening ──────────────────────────────────────
            try {
              const subjectName = caseData.title.split(' - ')[0].split(' \u2013 ')[0].trim();
              if (subjectName && subjectName.length >= 2) {
                const svcType = caseData.serviceType ?? '';
                const entityType: 'person' | 'company' | 'other' = 
                  svcType.includes('DDRS') ? 'company' : 
                  svcType.includes('FinCrime') || svcType.includes('Crypto') ? 'other' : 'person';
                const { screenEntity } = await import('./sanctionsScreening');
                const { matches, dataSources } = await screenEntity(subjectName, entityType);
                const matchCount = matches.length;
                const highestScore = matchCount > 0 ? Math.max(...matches.map(m => m.score)) : 0;
                const result = matchCount === 0 ? 'clear' : highestScore >= 80 ? 'hit' : 'potential';
                await rawExecute(
                  `INSERT INTO sanctions_screenings (subjectType, subjectName, caseId, matchCount, highestScore, result, matchDetails, dataSources, gdprConsent, screenedBy, screenedByUserId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'System (Auto)', 0)`,
                  [entityType, subjectName, caseData.id, matchCount, highestScore, result, JSON.stringify(matches), JSON.stringify(dataSources)]
                );
                const statusEmoji = result === 'clear' ? '✅' : result === 'hit' ? '🚨' : '⚠️';
                await db.insert(caseNotes).values({
                  caseId: caseData.id,
                  note: `${statusEmoji} **Auto-Sanctions Screening:** ${subjectName}\n- Result: ${result.toUpperCase()}\n- Matches: ${matchCount}\n- Highest Score: ${highestScore}%\n- Sources: ${dataSources.length} databases checked`,
                  createdBy: 0, createdAt: new Date(),
                });
                logger.info(`[AutoScreen] Case ${caseRef}: ${result} (${matchCount} matches)`);
              }
            } catch (screenErr) {
              logger.error({ err: screenErr }, '[AutoScreen Error]');
            }

            // ── Auto-Corporate Lookup for DDRS cases ──────────────────────────
            try {
              const svcType2 = caseData.serviceType ?? '';
              if (svcType2.includes('DDRS')) {
                const companyName = caseData.title.split(' - ')[0].split(' \u2013 ')[0].trim();
                if (companyName && companyName.length >= 2) {
                  const { runCorporateLookup } = await import('./corporateRegistry');
                  const profile = await runCorporateLookup(companyName);
                  if (profile) {
                    await db.insert(corporateLookups).values({
                      companyName,
                      jurisdiction: profile.jurisdiction ?? null,
                      profileJson: JSON.stringify(profile),
                      lookedUpBy: 'System (Auto)',
                    });
                    await db.insert(caseNotes).values({
                      caseId: caseData.id,
                      note: `🏢 **Auto-Corporate Lookup:** ${companyName}\n- Status: ${profile.status ?? 'Unknown'}\n- Jurisdiction: ${profile.jurisdiction ?? 'N/A'}\n- Directors: ${profile.directors?.length ?? 0}\n- Type: ${profile.companyType ?? 'N/A'}`,
                      createdBy: 0, createdAt: new Date(),
                    });
                    logger.info(`[AutoCorpLookup] Case ${caseRef}: ${companyName} \u2014 ${profile.status}`);
                  }
                }
              }
            } catch (corpErr) {
              logger.error({ err: corpErr }, '[AutoCorpLookup Error]');
            }

            // ── Auto-Crypto Wallet Lookup for FinCrime/Crypto cases ────────────
            try {
              const svcType3 = caseData.serviceType ?? '';
              if (svcType3.includes('FinCrime') || svcType3.includes('Crypto')) {
                // Extract potential wallet addresses from the title/notes
                const textToScan = `${caseData.title} ${caseData.notes ?? ''}`;
                const btcRegex = /\b(1[a-km-zA-HJ-NP-Z1-9]{25,34}|3[a-km-zA-HJ-NP-Z1-9]{25,34}|bc1[a-zA-HJ-NP-Z0-9]{25,90})\b/g;
                const ethRegex = /\b(0x[a-fA-F0-9]{40})\b/g;
                const btcAddresses = textToScan.match(btcRegex) ?? [];
                const ethAddresses = textToScan.match(ethRegex) ?? [];

                const results: string[] = [];
                for (const addr of btcAddresses.slice(0, 3)) {
                  try {
                    const { lookupBitcoinAddress } = await import('../services/publicApis');
                    const btcData = await lookupBitcoinAddress(addr);
                    if (btcData.data) {
                      results.push(`BTC ${addr.slice(0,8)}…: ${btcData.data.n_tx} txns, balance ${btcData.data.final_balance} sat`);
                    }
                  } catch { /* non-blocking */ }
                }
                for (const addr of ethAddresses.slice(0, 3)) {
                  try {
                    const { getEthBalance } = await import('../services/publicApis');
                    const ethData = await getEthBalance(addr);
                    if (ethData.data) {
                      results.push(`ETH ${addr.slice(0,8)}…: balance ${ethData.data.balanceEth} ETH`);
                    }
                  } catch { /* non-blocking */ }
                }

                if (results.length > 0) {
                  await db.insert(caseNotes).values({
                    caseId: caseData.id,
                    note: `🔗 **Auto-Crypto Wallet Scan:**\n${results.map(r => `- ${r}`).join('\n')}\n\n_${btcAddresses.length + ethAddresses.length} address(es) detected, ${results.length} resolved._`,
                    createdBy: 0, createdAt: new Date(),
                  });
                  logger.info(`[AutoCrypto] Case ${caseRef}: ${results.length} wallet(s) resolved`);
                }
              }
            } catch (cryptoErr) {
              logger.error({ err: cryptoErr }, '[AutoCrypto Error]');
            }
          } catch (err) {
            logger.error({ err: err }, '[CMS] Fire-and-forget case processing error:');
          }
        })();

        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true, caseRef };
      }),

    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        title: z.string().max(512).optional(),
        template: z.string().max(1024).optional(),
        status: z.enum(["new", "in_progress", "in_review", "on_hold", "completed"]).optional(),
        priority: z.enum(["regular", "high"]).optional(),
        region: z.string().max(64).optional(),
        analyst: z.string().max(1024).optional(),
        analystEmail: z.string().max(320).optional(),
        supporting: z.string().max(1024).optional(),
        reviewer: z.string().max(1024).optional(),
        phc: z.number().optional(),
        ahc: z.number().optional(),
        dueDate: z.date().optional(),
        notes: z.string().max(100000).optional(),
        isMonitoring: z.boolean().optional(),
        isLis: z.boolean().optional(),
        razorEntryId: z.number().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const { id, ...rest } = input;
        const updateData: any = { ...rest };

        // ─── Automated Timer Logic ──────────────────────────────────
        // Fetch current case state BEFORE update to detect transitions
        const currentRows = await db.select().from(cases).where(and(eq(cases.id, id), eq(cases.tenantId, ctx.user.tenantId ?? 1), isNull(cases.deletedAt))).limit(1);
        const currentCase = currentRows[0];
        if (!currentCase) throw new TRPCError({ code: "NOT_FOUND", message: "Case not found" });

        // Auto-set startedAt when case moves to in_progress for the first time
        if (rest.status === "in_progress" && !(currentCase as any).startedAt) {
          updateData.startedAt = new Date();
        }
        // Auto-set completedDate when case moves to completed
        if (rest.status === "completed") {
          updateData.completedDate = new Date();
        }

        // ─── Workflow Auto-Advance ──────────────────────────────────
        // Auto-advance workflowStage when key actions occur
        const serviceType = (currentCase as any).serviceType;
        const currentStage = (currentCase as any).workflowStage;
        if (serviceType && currentStage) {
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
          const stages = WORKFLOW_CONFIGS[serviceType];
          if (stages) {
            const currentIdx = stages.indexOf(currentStage);
            // Auto-advance to "assigned" when analyst is first assigned
            if (rest.analyst && !currentCase.analyst && stages.includes("assigned")) {
              const assignedIdx = stages.indexOf("assigned");
              if (currentIdx < assignedIdx) {
                updateData.workflowStage = "assigned";
              }
            }
            // Auto-advance to next stage after "assigned" when status moves to in_progress
            if (rest.status === "in_progress" && currentStage === "assigned" && currentIdx + 1 < stages.length) {
              updateData.workflowStage = stages[currentIdx + 1];
            }
            // Auto-advance to "qc" when status moves to in_review
            if (rest.status === "in_review" && stages.includes("qc")) {
              const qcIdx = stages.indexOf("qc");
              if (currentIdx < qcIdx) {
                updateData.workflowStage = "qc";
              }
            }
            // Auto-advance to "delivered"/"closed" when status moves to completed
            if (rest.status === "completed") {
              const finalStage = stages[stages.length - 1]; // "delivered" or "closed"
              updateData.workflowStage = finalStage;
            }
          }
        }

        await db.update(cases).set(updateData).where(and(eq(cases.id, id), eq(cases.tenantId, ctx.user.tenantId ?? 1), isNull(cases.deletedAt)));

        // ─── Stage Transition Tracking ──────────────────────────────
        // Log status transitions for time-in-stage analysis
        if (rest.status && rest.status !== currentCase.status) {
          const fromStage = currentCase.status ?? "new";
          const toStage = rest.status;
          // Calculate duration in previous stage (minutes)
          let durationMinutes: number | null = null;
          try {
            const prevTransitions = await db.select({ transitionedAt: caseStageTransitions.transitionedAt })
              .from(caseStageTransitions)
              .where(eq(caseStageTransitions.caseId, id))
              .orderBy(desc(caseStageTransitions.id))
              .limit(1);
            const lastTransition = prevTransitions[0];
            if (lastTransition?.transitionedAt) {
              durationMinutes = Math.round((Date.now() - new Date(lastTransition.transitionedAt).getTime()) / 60000);
            } else if (currentCase.createdAt) {
              durationMinutes = Math.round((Date.now() - new Date(currentCase.createdAt).getTime()) / 60000);
            }
          } catch (_) { /* ignore */ }
          try {
            await db.insert(caseStageTransitions).values({
              tenantId: ctx.user.tenantId ?? 1,
              caseId: id,
              caseRef: currentCase.caseRef ?? "",
              fromStage: fromStage,
              toStage: toStage,
              changedBy: ctx.user.name ?? "",
              changedByEmail: ctx.user.email ?? "",
              durationMinutes,
            });
          } catch (_) { /* ignore */ }
        }

        const rows = await db.select().from(cases).where(and(eq(cases.id, id), isNull(cases.deletedAt))).limit(1);
        if (rows[0]) {
          await logAudit(db, "CASE_UPDATED", ctx.user.email ?? "", ctx.user.name ?? "", rows[0].caseRef, `Updated fields: ${Object.keys(rest).join(", ")}`);
          // Fire notification rules for status changes
          if (rest.status) {
            evaluateNotificationRules("case_status_changed", {
              id,
              title: rows[0].title,
              status: rest.status,
              priority: rows[0].priority ?? "regular",
            }).catch(() => {});
            // SSE broadcast for real-time updates
            import("../sseEventBus.js").then(({ sseBroadcast }) =>
              sseBroadcast("case:statusChanged", { id, caseRef: rows[0].caseRef, status: rest.status, title: rows[0].title })
            ).catch(() => {});
          }
        }
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const rows = await db.select().from(cases).where(and(eq(cases.id, input.id), eq(cases.tenantId, ctx.user.tenantId ?? 1), isNull(cases.deletedAt))).limit(1);
        if (rows[0]) {
          await logAudit(db, "CASE_DELETED", ctx.user.email ?? "", ctx.user.name ?? "", rows[0].caseRef, `Deleted: ${rows[0].title}`, ctx.user.tenantId ?? undefined);
        }
        await db.delete(caseNotes).where(eq(caseNotes.caseId, input.id));
        await doSoftDelete(db, cases, and(eq(cases.id, input.id), eq(cases.tenantId, ctx.user.tenantId ?? 1)));
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      }),

    toggleChecklist: protectedProcedure
      .input(z.object({ caseId: z.number(), index: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const rows = await db.select().from(cases).where(and(eq(cases.id, input.caseId), eq(cases.tenantId, ctx.user?.tenantId ?? 1), isNull(cases.deletedAt))).limit(1);
        const c = rows[0];
        if (!c) throw new TRPCError({ code: "NOT_FOUND", message: "Case not found" });
        const progress = (c as any).checklistProgress ?? [];
        if (input.index < 0 || input.index >= progress.length) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid index" });
        progress[input.index] = !progress[input.index];
        await db.update(cases).set({ checklistProgress: progress } as any).where(eq(cases.id, input.caseId));
        return { success: true, progress };
      }),

    archive: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const rows = await db.select().from(cases).where(and(eq(cases.id, input.id), eq(cases.tenantId, ctx.user.tenantId ?? 1), isNull(cases.deletedAt))).limit(1);
        if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Case not found" });
        const c = rows[0];
        await db.insert(caseArchive).values({
          tenantId: ctx.user.tenantId ?? 1,
          caseRef: c.caseRef,
          title: c.title,
          template: c.template ?? undefined,
          priority: c.priority ?? "regular",
          region: c.region,
          analyst: c.analyst ?? undefined,
          analystEmail: c.analystEmail ?? undefined,
          supporting: c.supporting ?? undefined,
          reviewer: c.reviewer ?? undefined,
          phc: c.phc ?? 0,
          ahc: c.ahc ?? 0,
          isMonitoring: c.isMonitoring ?? false,
          isLis: c.isLis ?? false,
          notes: c.notes ?? undefined,
          serviceType: (c as any).serviceType ?? undefined,
          workflowStage: (c as any).workflowStage ?? undefined,
          startedAt: (c as any).startedAt ?? undefined,
          dueDate: c.dueDate ?? undefined,
          completedDate: c.completedDate ?? new Date(),
          weekKey: getWeekKey(),
          createdAt: c.createdAt,
        });
        await db.delete(caseNotes).where(eq(caseNotes.caseId, input.id));
        // ── Archive all reports linked to this case ──────────────────────────
        try {
          await db.update(caseReports)
            .set({ status: 'approved' } as any) // archived status not in enum, use approved as closest
            .where(and(
              eq(caseReports.caseId, input.id),
              sql`${caseReports.status} != 'approved'`
            ));
        } catch { /* non-blocking */ }
        // ── Auto-flag data retention based on GDPR rules ─────────────────────
        try {
          const region = c.region || 'EU_EEA';
          const recordType = (c.template || 'orp').toLowerCase();
          const retentionRows = await db.select({
            retentionDays: gdprRetentionRules.retentionDays,
            legalReference: gdprRetentionRules.legalReference,
          })
            .from(gdprRetentionRules)
            .where(and(
              eq(gdprRetentionRules.region, (region.includes('EU') || region.includes('EMEA') ? 'EU_EEA' : region) as any),
              eq(gdprRetentionRules.recordType, recordType as any),
            ))
            .orderBy(desc(gdprRetentionRules.retentionDays))
            .limit(1);
          const retentionDays = retentionRows[0]?.retentionDays ?? 365;
          const legalRef = retentionRows[0]?.legalReference ?? 'Default 1-year retention';
          const retentionExpiry = new Date(Date.now() + retentionDays * 86400000);
          await db.insert(dataRetentionFlags).values({
            tenantId: ctx.user.tenantId ?? 1,
            caseRef: c.caseRef ?? '',
            caseTitle: c.title,
            region: c.region ?? '',
            recordType,
            retentionDays,
            retentionExpiry,
            legalReference: legalRef,
            flaggedBy: ctx.user.name ?? 'system',
          });
        } catch { /* non-blocking — table may not exist yet */ }
        await doSoftDelete(db, cases, and(eq(cases.id, input.id), eq(cases.tenantId, ctx.user.tenantId ?? 1)));
        await logAudit(db, "CASE_ARCHIVED", ctx.user.email ?? "", ctx.user.name ?? "", c.caseRef, `Archived: ${c.title}`, ctx.user.tenantId ?? undefined);
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      }),

    // ── Soft-delete management ─────────────────────────────────────────────────
    listDeleted: protectedProcedure
      .query(async ({ ctx }) => {
        const db = await getDb();
        if (!db) return [];
        return db.select().from(cases)
          .where(and(
            eq(cases.tenantId, ctx.user.tenantId ?? 1),
            sql`${cases.deletedAt} IS NOT NULL`
          ))
          .orderBy(desc(cases.deletedAt))
          .limit(100);
      }),

    restore: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await doRestoreDeleted(db, cases, and(eq(cases.id, input.id), eq(cases.tenantId, ctx.user.tenantId ?? 1)));
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        await logAudit(db, "CASE_RESTORED", ctx.user.email ?? "", ctx.user.name ?? "", undefined, `Restored case id=${input.id}`);
        return { success: true };
      }),

    hardDelete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.delete(caseNotes).where(eq(caseNotes.caseId, input.id));
        await db.delete(cases).where(and(eq(cases.id, input.id), eq(cases.tenantId, ctx.user.tenantId ?? 1)));
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        await logAudit(db, "CASE_HARD_DELETED", ctx.user.email ?? "", ctx.user.name ?? "", undefined, `Permanently deleted case id=${input.id}`);
        return { success: true };
      }),

    // Dashboard summary stats — optimised for scale (SQL aggregation, not in-memory)
    stats: protectedProcedure
      .input(z.object({ region: z.string().max(64).optional() }))
      .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return { new: 0, in_progress: 0, in_review: 0, on_hold: 0, completed: 0, total: 0, highPriority: 0 };
        const rows = await rawQuery(
          `SELECT status, priority, COUNT(*) as cnt FROM cases WHERE deletedAt IS NULL AND tenantId = ? ${input.region ? 'AND region = ?' : ''} GROUP BY status, priority`,
          input.region ? [ctx.user.tenantId ?? 1, input.region] : [ctx.user.tenantId ?? 1]
        ) as { status: string; priority: string; cnt: number }[];
        const stats = { new: 0, in_progress: 0, in_review: 0, on_hold: 0, completed: 0, total: 0, highPriority: 0 };
        for (const r of rows) {
          const count = Number(r.cnt);
          stats.total += count;
          if (r.status && r.status in stats) (stats as any)[r.status] += count;
          if (r.priority === 'high') stats.highPriority += count;
        }
        return stats;
      }),

    updateWorkflowStage: protectedProcedure
      .input(z.object({
        id: z.number(),
        serviceType: z.string().max(1024),
        workflowStage: z.string().max(1024),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.update(cases).set({
          serviceType: input.serviceType,
          workflowStage: input.workflowStage,
        } as any).where(and(eq(cases.id, input.id), eq(cases.tenantId, ctx.user.tenantId ?? 1), isNull(cases.deletedAt)));
        const rows = await db.select().from(cases).where(and(eq(cases.id, input.id), eq(cases.tenantId, ctx.user.tenantId ?? 1), isNull(cases.deletedAt))).limit(1);
        if (rows[0]) {
          await logAudit(db, "CASE_UPDATED", ctx.user.email ?? "", ctx.user.name ?? "", rows[0].caseRef,
            `Workflow stage: ${input.workflowStage} (${input.serviceType})`, ctx.user.tenantId ?? undefined);
        }
        // Notify on key stages
        const notifyStages = ["qc", "delivered", "closed", "escalation", "alert"];
        if (notifyStages.includes(input.workflowStage) && rows[0]) {
          try {
            const { sendWorkspaceNotification } = await import("./workspaceIntegrations");
            await sendWorkspaceNotification(
              "escalation",
              `\uD83D\uDD04 Case ${rows[0].caseRef} workflow updated`,
              `Case "${rows[0].title}" moved to stage: **${input.workflowStage}** (${input.serviceType})`
            );
          } catch { /* non-fatal */ }
        }
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      }),

    getWorkflowConfig: protectedProcedure
      .input(z.object({ serviceType: z.string().optional() }))
      .query(({ input }) => {
        // Import workflow config inline to avoid ESM/CJS issues
        const configs: Record<string, any> = {
          ORP: { stages: ["requested","gdpr_confirmed","assigned","research","drafting","qc","delivered"] },
          IR: { stages: ["requested","gdpr_confirmed","assigned","scoping","research","analysis","drafting","qc","delivered"] },
          DDRS: { stages: ["requested","gdpr_confirmed","assigned","research","sanctions_check","adverse_media","drafting","qc","delivered"] },
          FinCrime: { stages: ["requested","assigned","transaction_analysis","entity_mapping","sanctions_check","drafting","qc","delivered"] },
          Crypto: { stages: ["requested","assigned","wallet_tracing","exchange_analysis","risk_scoring","drafting","qc","delivered"] },
          RA: { stages: ["requested","assigned","threat_assessment","vulnerability_review","risk_matrix","recommendations","qc","delivered"] },
          Monitoring: { stages: ["requested","gdpr_confirmed","assigned","search_setup","active_monitoring","alert_review","escalation","closed"] },
          LocationMonitor: { stages: ["requested","assigned","location_setup","active","alert","closed"] },
          GDPR: { stages: ["received","identity_verified","assigned","data_search","review","response_drafted","delivered"] },
          AdHoc: { stages: ["requested","assigned","in_progress","review","delivered"] },
        };
        const options = Object.keys(configs).map(k => ({ value: k, label: k }));
        if (input.serviceType && configs[input.serviceType]) {
          return { stages: configs[input.serviceType].stages, options };
        }
        return { stages: [], options, allConfigs: configs };
      }),
  }),

  // ── Case Notes ─────────────────────────────────────────────────────────────
  notes: router({
    list: protectedProcedure
      .input(z.object({ caseId: z.number() }))
      .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return [];
        return db.select().from(caseNotes).where(and(eq(caseNotes.caseId, input.caseId), eq(caseNotes.tenantId, ctx.user.tenantId ?? 1))).orderBy(desc(caseNotes.createdAt));
      }),

    add: protectedProcedure
      .input(z.object({
        caseId: z.number(),
        content: z.string().min(1),
        type: z.enum(["note", "passdown", "update", "escalation", "mention"]).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

        // Parse @mentions from content
        const mentionRegex = /@([\w.\-]+(?:\s[\w.\-]+){0,4})/g;
        const mentions: string[] = [];
        let match;
        while ((match = mentionRegex.exec(input.content)) !== null) {
          mentions.push(match[1].trim());
        }

        // Auto-set type to "mention" if @mentions found and no type specified
        const noteType = mentions.length > 0 && !input.type ? "mention" : (input.type ?? "note");

        await db.insert(caseNotes).values({
          ...input,
          type: noteType,
          tenantId: ctx.user.tenantId ?? 1,
          authorName: ctx.user.name ?? undefined,
          authorEmail: ctx.user.email ?? undefined,
          createdBy: ctx.user.id,
        });

        // Send notification for each @mentioned team member
        if (mentions.length > 0) {
          const caseRows = await db.select().from(cases).where(eq(cases.id, input.caseId)).limit(1);
          const caseRef = caseRows[0]?.caseRef ?? `#${input.caseId}`;
          const caseTitle = caseRows[0]?.title ?? "Untitled";

          // Notify owner
          const { notifyOwner } = await import("../_core/notification");
          await notifyOwner({
            title: `@Mention in Case ${caseRef}`,
            content: [
              `${ctx.user.name} mentioned ${mentions.join(", ")} in case ${caseRef}`,
              ``,
              `Comment: ${input.content.substring(0, 500)}`,
              ``,
              `Type: ${noteType}`,
            ].join("\n"),
          });

          // Send email to each mentioned team member
          try {
            const { sendEmailNotification } = await import("../emailNotifications");
            const allMembers = await db.select().from(teamMembers).where(eq(teamMembers.isActive, true));
            for (const mentionName of mentions) {
              const member = allMembers.find(m =>
                m.name?.toLowerCase().includes(mentionName.toLowerCase()) ||
                m.name?.toLowerCase().replace(/\s+/g, ".").includes(mentionName.toLowerCase())
              );
              if (member?.email) {
                await sendEmailNotification({
                  to: member.email,
                  toName: member.name ?? undefined,
                  subject: `You were mentioned in Case ${caseRef} — ${caseTitle}`,
                  bodyText: [
                    `Hi ${member.name ?? "there"},`,
                    ``,
                    `${ctx.user.name ?? "A team member"} mentioned you in a comment on case ${caseRef} (${caseTitle}):`,
                    ``,
                    `"${input.content.substring(0, 500)}"`,
                    ``,
                    `Please review the case at your earliest convenience.`,
                  ].join("\n"),
                  bodyHtml: [
                    `<p>Hi ${member.name ?? "there"},</p>`,
                    `<p><strong>${ctx.user.name ?? "A team member"}</strong> mentioned you in a comment on case <strong>${caseRef}</strong> (${caseTitle}):</p>`,
                    `<blockquote style="border-left:3px solid #1e90ff;padding:8px 12px;margin:12px 0;background:#f8f9fa;">${input.content.substring(0, 500)}</blockquote>`,
                    `<p>Please review the case at your earliest convenience.</p>`,
                  ].join(""),
                  eventType: "sr_comment" as any,
                  referenceId: input.caseId,
                  referenceRef: caseRef,
                });
              }
            }
          } catch (emailErr) {
            logger.error({ err: emailErr }, "[CMS] @mention email notification failed:");
          }
        }

        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true, mentionsFound: mentions };
      }),
  }),

  // ── Team Members ───────────────────────────────────────────────────────────
  team: router({
    list: protectedProcedure
      .input(z.object({ region: z.string().max(64).optional(), role: z.string().optional() }))
      .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return [];
        const conditions: any[] = [eq(teamMembers.isActive, true), eq(teamMembers.tenantId, ctx.user.tenantId ?? 1)];
        if (input.region) conditions.push(eq(teamMembers.region, input.region));
        if (input.role) conditions.push(eq(teamMembers.role, input.role as any));
        return db.select().from(teamMembers).where(and(...conditions)).orderBy(teamMembers.name);
      }),

    get: protectedProcedure
      .input(z.object({ email: z.string() }))
      .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return null;
        const rows = await db.select().from(teamMembers).where(and(eq(teamMembers.email, input.email), eq(teamMembers.tenantId, ctx.user.tenantId ?? 1))).limit(1);
        return rows[0] ?? null;
      }),

    create: protectedProcedure
      .input(z.object({
        name: z.string().min(1),
        email: z.string().email(),
        region: z.string().max(64),
        role: z.enum(["analyst", "som", "admin"]).optional(),
        smeProducts: z.string().max(1024).optional(),
        ptoAllowance: z.number().optional(),
        weeklyCapacityHours: z.number().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.insert(teamMembers).values({ ...input, tenantId: ctx.user.tenantId ?? 1 });
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      }),

    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().max(512).optional(),
        region: z.string().max(64).optional(),
        role: z.enum(["analyst", "som", "admin"]).optional(),
        smeProducts: z.string().max(1024).optional(),
        ptoAllowance: z.number().optional(),
        ptoUsed: z.number().optional(),
        weeklyCapacityHours: z.number().optional(),
        isActive: z.boolean().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const { id, ...rest } = input;
        await db.update(teamMembers).set(rest).where(and(eq(teamMembers.id, id), eq(teamMembers.tenantId, ctx.user.tenantId ?? 1)));
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      }),

    // Workload view — cases per analyst
    workload: protectedProcedure
      .input(z.object({ region: z.string().max(64).optional() }))
      .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return [];
        const conditions: any[] = [eq(teamMembers.isActive, true), eq(teamMembers.tenantId, ctx.user.tenantId ?? 1)];
        if (input.region) conditions.push(eq(teamMembers.region, input.region));
        const members = await db.select().from(teamMembers).where(and(...conditions)).orderBy(teamMembers.name);
        // Optimised: use SQL aggregation per analyst instead of loading all cases
        const regionClause = input.region ? 'AND region = ?' : '';
        const regionParams = input.region ? [ctx.user.tenantId ?? 1, input.region] : [ctx.user.tenantId ?? 1];
        const leadAgg = await rawQuery(
          `SELECT analyst as name, analystEmail as email, COUNT(*) as cnt, COALESCE(SUM(phc),0) as totalPhc, COALESCE(SUM(ahc),0) as totalAhc FROM cases WHERE tenantId = ? AND deletedAt IS NULL ${regionClause} GROUP BY analyst, analystEmail`,
          regionParams
        ) as { name: string; email: string; cnt: number; totalPhc: number; totalAhc: number }[];
        const supportAgg = await rawQuery(
          `SELECT name, COUNT(*) as cnt FROM (SELECT TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(supporting, ',', n.n), ',', -1)) as name FROM cases CROSS JOIN (SELECT 1 n UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 UNION SELECT 5) n WHERE tenantId = ? AND deletedAt IS NULL ${regionClause} AND supporting IS NOT NULL AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(supporting, ',', n.n), ',', -1)) != '') sub GROUP BY name`,
          regionParams
        ) as { name: string; cnt: number }[];
        const reviewAgg = await rawQuery(
          `SELECT reviewer as name, COUNT(*) as cnt FROM cases WHERE tenantId = ? AND deletedAt IS NULL ${regionClause} AND reviewer IS NOT NULL GROUP BY reviewer`,
          regionParams
        ) as { name: string; cnt: number }[];

        const leadMap = new Map(leadAgg.map(r => [r.name, r]));
        const leadEmailMap = new Map(leadAgg.map(r => [r.email, r]));
        const supportMap = new Map(supportAgg.map(r => [r.name, Number(r.cnt)]));
        const reviewMap = new Map(reviewAgg.map(r => [r.name, Number(r.cnt)]));

        return Promise.all(members.map(async m => {
          const lead = leadMap.get(m.name) ?? leadEmailMap.get(m.email ?? '') ?? { cnt: 0, totalPhc: 0, totalAhc: 0 };
          const leadCount = Number(lead.cnt);
          const totalPhc = Number(lead.totalPhc);
          const totalAhc = Number(lead.totalAhc);
          const efficiency = totalAhc > 0 ? Math.round((totalPhc / totalAhc) * 100) : 0;
          const ptoRemaining = (m.ptoAllowance ?? 25) - (m.ptoUsed ?? 0);
          // Fetch top 5 lead cases only for this analyst
          const topCases = leadCount > 0 ? await rawQuery(
            `SELECT * FROM cases WHERE tenantId = ? AND deletedAt IS NULL AND (analyst = ? OR analystEmail = ?) ${regionClause} ORDER BY updatedAt DESC LIMIT 5`,
            input.region ? [ctx.user.tenantId ?? 1, m.name, m.email ?? '', input.region] : [ctx.user.tenantId ?? 1, m.name, m.email ?? '']
          ) : [];
          return {
            ...m,
            leadCases: leadCount,
            supportCases: supportMap.get(m.name) ?? 0,
            reviewCases: reviewMap.get(m.name) ?? 0,
            totalPhc: Math.round(totalPhc * 10) / 10,
            totalAhc: Math.round(totalAhc * 10) / 10,
            efficiency,
            ptoRemaining,
            activeCasesList: topCases,
          };
        }));
      }),

    // Analyst portal — personal data
    myPortal: protectedProcedure
      .input(z.object({ targetEmail: z.string().optional() }))
      .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return null;
        const email = input.targetEmail ?? ctx.user.email ?? "";
        const memberRows = await db.select().from(teamMembers).where(eq(teamMembers.email, email)).limit(1);
        const member = memberRows[0];
        if (!member) return { error: "Analyst not found in team roster" };

        // Optimised: targeted queries instead of loading all cases
        const tid = ctx.user.tenantId ?? 1;
        const leadCases = await rawQuery(
          `SELECT * FROM cases WHERE tenantId = ? AND deletedAt IS NULL AND (analyst = ? OR analystEmail = ?) ORDER BY updatedAt DESC`,
          [tid, member.name, email]
        ) as any[];
        const [supportCount] = await rawQuery(
          `SELECT COUNT(*) as cnt FROM cases WHERE tenantId = ? AND deletedAt IS NULL AND supporting LIKE ?`,
          [tid, `%${member.name}%`]
        ) as { cnt: number }[];
        const [reviewCount] = await rawQuery(
          `SELECT COUNT(*) as cnt FROM cases WHERE tenantId = ? AND deletedAt IS NULL AND reviewer = ?`,
          [tid, member.name]
        ) as { cnt: number }[];

        const now = new Date();
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - now.getDay());
        weekStart.setHours(0, 0, 0, 0);
        const upcomingCases = leadCases.filter(c => c.dueDate && new Date(c.dueDate) > now && c.status !== "completed");
        const currentWeekCases = leadCases.filter(c => c.updatedAt && new Date(c.updatedAt) >= weekStart);
        const completedCases = leadCases.filter(c => c.status === "completed");

        const totalPhc = leadCases.reduce((sum, c) => sum + (c.phc ?? 0), 0);
        const totalAhc = leadCases.reduce((sum, c) => sum + (c.ahc ?? 0), 0);
        const efficiency = totalAhc > 0 ? Math.round((totalPhc / totalAhc) * 100) : 0;

        return {
          member,
          totals: {
            leadCases: leadCases.length,
            supportCases: Number(supportCount?.cnt ?? 0),
            reviewCases: Number(reviewCount?.cnt ?? 0),
            totalPhc: Math.round(totalPhc * 10) / 10,
            totalAhc: Math.round(totalAhc * 10) / 10,
            efficiency,
            ptoRemaining: (member.ptoAllowance ?? 25) - (member.ptoUsed ?? 0),
          },
          currentWeek: currentWeekCases,
          upcoming: upcomingCases.slice(0, 10),
          completed: completedCases.slice(0, 20),
        };
      }),
  }),

   // ── Templates ──────────────────────────────────────────────────────────────────────────
  templates: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      return db.select().from(caseTemplates).where(and(eq(caseTemplates.isActive, true), eq(caseTemplates.tenantId, ctx.user.tenantId ?? 1))).orderBy(caseTemplates.name);
    }),
    listByCategory: protectedProcedure
      .input(z.object({ category: z.string().max(256).optional(), serviceType: z.string().max(256).optional() }))
      .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return [];
        const conditions: any[] = [eq(caseTemplates.isActive, true)];
        conditions.push(eq(caseTemplates.tenantId, ctx.user.tenantId ?? 1));
        if (input.category) conditions.push(eq(caseTemplates.category, input.category));
        if (input.serviceType) conditions.push(eq((caseTemplates as any).serviceType, input.serviceType));
        return db.select().from(caseTemplates).where(and(...conditions)).orderBy(caseTemplates.name);
      }),
    create: protectedProcedure
      .input(z.object({
        name: z.string().min(1).max(512),
        category: z.string().max(1024).optional(),
        subCategory: z.string().max(1024).optional(),
        serviceType: z.string().max(256).optional(),
        description: z.string().max(100000).optional(),
        defaultPhc: z.number().optional(),
        reviewPhc: z.number().optional(),
        slaNormalPri: z.string().max(1024).optional(),
        slaHiPri: z.string().max(1024).optional(),
        priorityDefault: z.enum(["regular", "high"]).optional(),
        searchRequirements: z.string().max(100000).optional(),
        reviewChecklist: z.string().max(100000).optional(),
        estimatedDays: z.number().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.insert(caseTemplates).values({ ...input, tenantId: ctx.user.tenantId ?? 1 });
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      }),
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().max(512).optional(),
        category: z.string().max(1024).optional(),
        subCategory: z.string().max(1024).optional(),
        serviceType: z.string().max(256).optional(),
        description: z.string().max(100000).optional(),
        defaultPhc: z.number().optional(),
        reviewPhc: z.number().optional(),
        slaNormalPri: z.string().max(1024).optional(),
        slaHiPri: z.string().max(1024).optional(),
        priorityDefault: z.enum(["regular", "high"]).optional(),
        searchRequirements: z.string().max(100000).optional(),
        reviewChecklist: z.string().max(100000).optional(),
        estimatedDays: z.number().optional(),
        isActive: z.boolean().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const { id, ...rest } = input;
        await db.update(caseTemplates).set(rest).where(and(eq(caseTemplates.id, id), eq(caseTemplates.tenantId, ctx.user.tenantId ?? 1)));
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      }),
    // ─── Create Case from Template (one-click) ───────────────────────
    createFromTemplate: protectedProcedure
      .input(z.object({
        templateId: z.number(),
        title: z.string().min(1).max(512),
        region: z.string().max(64),
        priority: z.enum(["regular", "high"]).optional(),
        analyst: z.string().max(1024).optional(),
        analystEmail: z.string().max(320).optional(),
        dueDate: z.date().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        // Fetch the template
        const tplRows = await db.select().from(caseTemplates).where(eq(caseTemplates.id, input.templateId)).limit(1);
        const tpl = tplRows[0];
        if (!tpl) throw new TRPCError({ code: "NOT_FOUND", message: "Template not found" });
        // Generate case ref
        const countResult = await rawQuery(`SELECT COUNT(*) as cnt FROM cases`, []);
        const count = ((countResult as any[])?.[0]?.cnt ?? 0) + 1;
        const prefix = (tpl.category ?? "GEN").substring(0, 3).toUpperCase();
        const caseRef = `${prefix}-${String(count).padStart(5, "0")}`;
        // Calculate due date from template estimatedDays if not provided
        let dueDate = input.dueDate;
        if (!dueDate && (tpl as any).estimatedDays) {
          dueDate = new Date();
          dueDate.setDate(dueDate.getDate() + (tpl as any).estimatedDays);
        }
        // Parse template checklist and search requirements
        let checklist: string[] = [];
        let searchReqs: string[] = [];
        try {
          const raw = (tpl as any).reviewChecklist;
          checklist = typeof raw === 'string' ? JSON.parse(raw) : (Array.isArray(raw) ? raw : []);
        } catch { checklist = []; }
        try {
          const raw = (tpl as any).searchRequirements;
          searchReqs = typeof raw === 'string' ? JSON.parse(raw) : (Array.isArray(raw) ? raw : []);
        } catch { searchReqs = []; }
        // Create the case with template defaults + attached template data
        await db.insert(cases).values({
          tenantId: ctx.user?.tenantId ?? 1,
          caseRef,
          title: input.title,
          template: tpl.name,
          type: (tpl as any).serviceType ?? tpl.category ?? "General",
          status: "new",
          priority: input.priority ?? (tpl as any).priorityDefault ?? "regular",
          region: input.region,
          analyst: input.analyst ?? null,
          analystEmail: input.analystEmail ?? null,
          phc: tpl.defaultPhc ?? 0,
          dueDate: dueDate ?? null,
          notes: tpl.description ?? null,
          templateId: input.templateId,
          templateChecklist: checklist.length > 0 ? checklist : null,
          templateSearchReqs: searchReqs.length > 0 ? searchReqs : null,
          checklistProgress: checklist.length > 0 ? checklist.map(() => false) : null,
        });
        // Log audit
        await logAudit(db, "CASE_CREATED_FROM_TEMPLATE", ctx.user.email ?? "", ctx.user.name ?? "", caseRef, `Created from template: ${tpl.name}`);
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);

        // ── Auto-create linked Project if template category is operational ──
        const PROJECT_CATEGORIES: Record<string, string> = {
          "Operations": "t_and_d",
          "T&D": "t_and_d",
          "Audit": "audits",
          "Audits": "audits",
          "Review": "reviews",
          "Reviews": "reviews",
          "SOP": "sops",
          "SOPs": "sops",
          "Compliance": "compliance",
          "Training": "training",
          "Process": "process_improvements",
        };
        const tplCat = tpl.category ?? '';
        const tplSubCat = (tpl as any).subCategory ?? '';
        const mappedCategory = PROJECT_CATEGORIES[tplCat] ?? PROJECT_CATEGORIES[tplSubCat] ?? null;
        if (mappedCategory) {
          try {
            // Get case ID
            const caseRows = await db.select().from(cases).where(eq(cases.caseRef, caseRef)).limit(1);
            const caseId = caseRows[0]?.id;
            if (caseId) {
              const [pCountResult] = await db.select({ count: sql<number>`COUNT(*)` }).from(projects);
              const pNextNum = ((pCountResult as any)?.count ?? 0) + 1;
              const projectRef = `PRJ-${String(pNextNum).padStart(4, '0')}`;
              const [insertedProject] = await db.insert(projects).values({
                projectRef,
                title: input.title,
                category: mappedCategory as any,
                description: tpl.description ?? null,
                priority: (input.priority ?? 'medium') as any,
                owner: input.analyst ?? null,
                ownerEmail: input.analystEmail ?? null,
                dueDate: dueDate ? dueDate.toISOString().split('T')[0] : null,
                createdBy: ctx.user?.id,
              }).$returningId();
              // Link case to project
              await db.update(cases).set({ linkedProjectId: insertedProject.id } as any).where(eq(cases.id, caseId));
              logger.info(`[CMS→Project] Auto-created project ${projectRef} for case ${caseRef}`);
            }
          } catch (projErr) {
            logger.error({ err: projErr }, '[CMS→Project] Auto-create failed:');
          }
        }

        return { success: true, caseRef, templateName: tpl.name };
      }),
  }),

  // ── Archive ────────────────────────────────────────────────────────────────
  archive: router({
    list: protectedProcedure
      .input(z.object({
        region: z.string().max(64).optional(),
        analyst: z.string().max(1024).optional(),
        template: z.string().max(1024).optional(),
        weekKey: z.string().max(1024).optional(),
        search: z.string().max(1024).optional(),
        limit: z.number().optional(),
        dateFrom: z.date().optional(),
        dateTo: z.date().optional(),
        priority: z.enum(["regular", "high"]).optional(),
      }))
      .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return [];
        const conditions: any[] = [eq(caseArchive.tenantId, ctx.user.tenantId ?? 1)];
        if (input.region) conditions.push(eq(caseArchive.region, input.region));
        if (input.analyst) conditions.push(eq(caseArchive.analyst, input.analyst));
        if (input.template) conditions.push(eq(caseArchive.template, input.template));
        if (input.weekKey) conditions.push(eq(caseArchive.weekKey, input.weekKey));
        if (input.priority) conditions.push(eq(caseArchive.priority, input.priority));
        if (input.dateFrom) conditions.push(gte(caseArchive.archivedAt, input.dateFrom));
        if (input.dateTo) conditions.push(lte(caseArchive.archivedAt, input.dateTo));
        if (input.search) conditions.push(
          or(like(caseArchive.title, `%${input.search}%`), like(caseArchive.caseRef, `%${input.search}%`))
        );
        const query = db.select().from(caseArchive);
        if (conditions.length > 0) query.where(and(...conditions));
        return query.orderBy(desc(caseArchive.archivedAt)).limit(input.limit ?? 200);
      }),

    analytics: protectedProcedure
      .input(z.object({
        timeFilter: z.enum(["week", "month", "quarter", "year", "all"]).optional(),
        region: z.string().max(64).optional(),
      }))
      .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return null;
        const now = new Date();
        let since: Date | null = null;
        if (input.timeFilter === "week") { since = new Date(now); since.setDate(now.getDate() - 7); }
        else if (input.timeFilter === "month") { since = new Date(now); since.setMonth(now.getMonth() - 1); }
        else if (input.timeFilter === "quarter") { since = new Date(now); since.setMonth(now.getMonth() - 3); }
        else if (input.timeFilter === "year") { since = new Date(now); since.setFullYear(now.getFullYear() - 1); }

        const conditions: any[] = [];
        conditions.push(eq(caseArchive.tenantId, ctx.user.tenantId ?? 1));
        if (since) conditions.push(gte(caseArchive.archivedAt, since));
        if (input.region) conditions.push(eq(caseArchive.region, input.region));

        const archived = conditions.length > 0
          ? await db.select().from(caseArchive).where(and(...conditions))
          : await db.select().from(caseArchive);

        const regionStats: Record<string, { tasks: number; phc: number; ahc: number; hiPri: number; monitoring: number; lis: number }> = {
          EMEA: { tasks: 0, phc: 0, ahc: 0, hiPri: 0, monitoring: 0, lis: 0 },
          APAC: { tasks: 0, phc: 0, ahc: 0, hiPri: 0, monitoring: 0, lis: 0 },
          AMER: { tasks: 0, phc: 0, ahc: 0, hiPri: 0, monitoring: 0, lis: 0 },
        };
        const templateCounts: Record<string, { name: string; count: number; phc: number; ahc: number }> = {};
        const analystCounts: Record<string, number> = {};
        let totalPhc = 0, totalAhc = 0, hiPriTotal = 0;

        for (const item of archived) {
          const r = item.region;
          if (regionStats[r]) {
            regionStats[r].tasks++;
            regionStats[r].phc += item.phc ?? 0;
            regionStats[r].ahc += item.ahc ?? 0;
            if (item.priority === "high") { regionStats[r].hiPri++; hiPriTotal++; }
            if (item.isMonitoring) regionStats[r].monitoring++;
            if (item.isLis) regionStats[r].lis++;
          }
          totalPhc += item.phc ?? 0;
          totalAhc += item.ahc ?? 0;
          const tpl = item.template ?? "Unknown";
          if (!templateCounts[tpl]) templateCounts[tpl] = { name: tpl, count: 0, phc: 0, ahc: 0 };
          templateCounts[tpl].count++;
          templateCounts[tpl].phc += item.phc ?? 0;
          templateCounts[tpl].ahc += item.ahc ?? 0;
          if (item.analyst) analystCounts[item.analyst] = (analystCounts[item.analyst] ?? 0) + 1;
        }

        const topTemplates = Object.values(templateCounts).sort((a, b) => b.count - a.count).slice(0, 10);
        const topAnalysts = Object.entries(analystCounts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, count]) => ({ name, count }));
        const efficiency = totalAhc > 0 ? Math.round((totalPhc / totalAhc) * 100) : 0;

        return {
          total: archived.length,
          totalPhc: Math.round(totalPhc * 10) / 10,
          totalAhc: Math.round(totalAhc * 10) / 10,
          efficiency,
          hiPriTotal,
          regionStats,
          topTemplates,
          topAnalysts,
          timeFilter: input.timeFilter ?? "all",
        };
      }),

    filterOptions: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return { templates: [], analysts: [], regions: [] };
      const archived = await db.select({ template: caseArchive.template, analyst: caseArchive.analyst, region: caseArchive.region }).from(caseArchive).where(eq(caseArchive.tenantId, ctx.user.tenantId ?? 1));
        const templates = Array.from(new Set(archived.map(a => a.template).filter((t): t is string => !!t))).sort();
        const analysts = Array.from(new Set(archived.map(a => a.analyst).filter((a): a is string => !!a))).sort();
      const regions = ["EMEA", "APAC", "AMER", "LATAM", "Global"];
      return { templates, analysts, regions };
    }),
  }),

  // ── PTO Requests ───────────────────────────────────────────────────────────
  pto: router({
    list: protectedProcedure
      .input(z.object({
        region: z.string().max(64).optional(),
        status: z.enum(["pending", "approved", "rejected"]).optional(),
        memberEmail: z.string().max(1024).optional(),
      }))
      .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return [];
        const conditions: any[] = [];
        conditions.push(eq(ptoRequests.tenantId, ctx.user.tenantId ?? 1));
        if (input.region) conditions.push(eq(ptoRequests.region, input.region));
        if (input.status) conditions.push(eq(ptoRequests.status, input.status));
        if (input.memberEmail) conditions.push(eq(ptoRequests.memberEmail, input.memberEmail));
        if (conditions.length > 0) return db.select().from(ptoRequests).where(and(...conditions)).orderBy(desc(ptoRequests.startDate));
        return db.select().from(ptoRequests).orderBy(desc(ptoRequests.startDate));
      }),

    create: protectedProcedure
      .input(z.object({
        memberEmail: z.string().max(1024),
        memberName: z.string().max(1024).optional(),
        region: z.string().max(64).optional(),
        startDate: z.date(),
        endDate: z.date(),
        days: z.number().optional(),
        type: z.enum(["annual", "sick", "public_holiday", "wfh", "other"]).optional(),
        notes: z.string().max(100000).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.insert(ptoRequests).values({ ...input, tenantId: ctx.user.tenantId ?? 1 });
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      }),

    approve: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const rows = await db.select().from(ptoRequests).where(and(eq(ptoRequests.id, input.id), eq(ptoRequests.tenantId, ctx.user.tenantId ?? 1))).limit(1);
        if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "PTO request not found" });
        await db.update(ptoRequests).set({ status: "approved", approvedBy: ctx.user.name ?? ctx.user.email ?? "Admin" }).where(and(eq(ptoRequests.id, input.id), eq(ptoRequests.tenantId, ctx.user.tenantId ?? 1)));
        // Update team member PTO used
        const req = rows[0];
        if (req.memberEmail && req.days) {
          const memberRows = await db.select().from(teamMembers).where(eq(teamMembers.email, req.memberEmail)).limit(1);
          if (memberRows[0]) {
            await db.update(teamMembers).set({ ptoUsed: (memberRows[0].ptoUsed ?? 0) + req.days }).where(eq(teamMembers.id, memberRows[0].id));
          }
        }
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      }),

    reject: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.update(ptoRequests).set({ status: "rejected", approvedBy: ctx.user.name ?? ctx.user.email ?? "Admin" }).where(and(eq(ptoRequests.id, input.id), eq(ptoRequests.tenantId, ctx.user.tenantId ?? 1)));
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      }),

    // Calendar view — all approved PTO in date range
    calendar: protectedProcedure
      .input(z.object({
        startDate: z.date(),
        endDate: z.date(),
        region: z.string().max(64).optional(),
      }))
      .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return [];
        const conditions: any[] = [
          eq(ptoRequests.tenantId, ctx.user.tenantId ?? 1),
          eq(ptoRequests.status, "approved"),
          gte(ptoRequests.startDate, input.startDate),
          lte(ptoRequests.endDate, input.endDate),
        ];
        if (input.region) conditions.push(eq(ptoRequests.region, input.region));
        return db.select().from(ptoRequests).where(and(...conditions)).orderBy(ptoRequests.startDate);
      }),
  }),

  // ── SOM Passdowns ──────────────────────────────────────────────────────────
  som: router({
    passdowns: router({
      list: protectedProcedure
        .input(z.object({
          region: z.string().max(64).optional(),
          weekKey: z.string().max(1024).optional(),
        }))
        .query(async ({ input, ctx }) => {
          const db = await getDb();
          if (!db) return [];
          const conditions: any[] = [];
        conditions.push(eq(somPassdowns.tenantId, ctx.user.tenantId ?? 1));
          if (input.region) conditions.push(eq(somPassdowns.region, input.region));
          if (input.weekKey) conditions.push(eq(somPassdowns.weekKey, input.weekKey));
          if (conditions.length > 0) return db.select().from(somPassdowns).where(and(...conditions)).orderBy(desc(somPassdowns.createdAt));
          return db.select().from(somPassdowns).orderBy(desc(somPassdowns.createdAt)).limit(50);
        }),

      save: protectedProcedure
        .input(z.object({
          id: z.number().optional(),
          somName: z.string().max(1024),
          somEmail: z.string().max(1024).optional(),
          region: z.string().max(64),
          weekKey: z.string().max(1024).optional(),
          content: z.string().min(1),
          highlights: z.string().max(1024).optional(),
          escalations: z.string().max(1024).optional(),
          staffingNotes: z.string().max(1024).optional(),
        }))
        .mutation(async ({ input, ctx }) => {
          const db = await getDb();
          if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
          const weekKey = input.weekKey ?? getWeekKey();
          if (input.id) {
            const { id, ...rest } = input;
            await db.update(somPassdowns).set({ ...rest, weekKey }).where(and(eq(somPassdowns.id, id), eq(somPassdowns.tenantId, ctx.user.tenantId ?? 1)));
          } else {
            await db.insert(somPassdowns).values({ ...input, weekKey, tenantId: ctx.user.tenantId ?? 1 });
          }
          await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
          return { success: true };
        }),

      sendHandoffEmail: protectedProcedure
        .input(z.object({
          passdownId: z.number(),
          region: z.string().max(64),
        }))
        .mutation(async ({ input, ctx }) => {
          const db = await getDb();
          if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

          // Fetch the passdown
          const [passdown] = await db.select().from(somPassdowns).where(and(eq(somPassdowns.id, input.passdownId), eq(somPassdowns.tenantId, ctx.user.tenantId ?? 1))).limit(1);
          if (!passdown) throw new TRPCError({ code: "NOT_FOUND", message: "Passdown not found" });

          // Get all SOMs and managers in the region to email
          const recipients = await db.select().from(teamMembers).where(
            and(
              eq(teamMembers.isActive, true),
              eq(teamMembers.tenantId, ctx.user.tenantId ?? 1),
              eq(teamMembers.region, input.region),
              sql`${teamMembers.role} IN ('som', 'admin')`
            )
          );

          // Also get the owner
          const { notifyOwner } = await import("../_core/notification");
          await notifyOwner({
            title: `Shift Handoff Complete — ${input.region} (${passdown.weekKey})`,
            content: [
              `SOM: ${passdown.somName}`,
              `Region: ${input.region}`,
              `Week: ${passdown.weekKey}`,
              ``,
              `══ Handoff Summary ══`,
              passdown.content,
              passdown.highlights ? `\n══ Highlights ══\n${passdown.highlights}` : "",
              passdown.escalations ? `\n══ Escalations ══\n${passdown.escalations}` : "",
              passdown.staffingNotes ? `\n══ Staffing Notes ══\n${passdown.staffingNotes}` : "",
            ].filter(Boolean).join("\n"),
          });

          // Send email to each SOM/manager in the region
          let sentCount = 0;
          try {
            const { sendEmailNotification } = await import("../emailNotifications");
            for (const r of recipients) {
              if (!r.email) continue;
              await sendEmailNotification({
                to: r.email,
                toName: r.name ?? undefined,
                subject: `Shift Handoff Digest — ${input.region} ${passdown.weekKey}`,
                bodyText: [
                  `Hi ${r.name ?? "there"},`,
                  ``,
                  `${passdown.somName} has completed the shift handoff for ${input.region} (${passdown.weekKey}).`,
                  ``,
                  `--- Handoff Summary ---`,
                  passdown.content,
                  passdown.highlights ? `\n--- Highlights ---\n${passdown.highlights}` : "",
                  passdown.escalations ? `\n--- Active Escalations ---\n${passdown.escalations}` : "",
                  passdown.staffingNotes ? `\n--- Staffing Notes ---\n${passdown.staffingNotes}` : "",
                  ``,
                  `Please review and acknowledge.`,
                ].filter(Boolean).join("\n"),
                bodyHtml: [
                  `<p>Hi ${r.name ?? "there"},</p>`,
                  `<p><strong>${passdown.somName}</strong> has completed the shift handoff for <strong>${input.region}</strong> (${passdown.weekKey}).</p>`,
                  `<h3 style="color:#1e90ff;border-bottom:1px solid #333;padding-bottom:4px;">Handoff Summary</h3>`,
                  `<p style="white-space:pre-wrap;">${passdown.content}</p>`,
                  passdown.highlights ? `<h3 style="color:#2ed573;border-bottom:1px solid #333;padding-bottom:4px;">Highlights</h3><p style="white-space:pre-wrap;">${passdown.highlights}</p>` : "",
                  passdown.escalations ? `<h3 style="color:#ff4757;border-bottom:1px solid #333;padding-bottom:4px;">Active Escalations</h3><p style="white-space:pre-wrap;">${passdown.escalations}</p>` : "",
                  passdown.staffingNotes ? `<h3 style="color:#ffa502;border-bottom:1px solid #333;padding-bottom:4px;">Staffing Notes</h3><p style="white-space:pre-wrap;">${passdown.staffingNotes}</p>` : "",
                ].filter(Boolean).join(""),
                eventType: "sr_status_change" as any,
              });
              sentCount++;
            }
          } catch (emailErr) {
            logger.error({ err: emailErr }, "[CMS] Handoff email failed:");
          }

          return { success: true, sentTo: sentCount };
        }),
    }),

    // SOM performance — cases handled per SOM
    performance: protectedProcedure
      .input(z.object({ weekKey: z.string().optional() }))
      .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return [];
        const soms = await db.select().from(teamMembers).where(and(eq(teamMembers.role, "som"), eq(teamMembers.tenantId, ctx.user.tenantId ?? 1)));
        // Optimised: SQL aggregation per region instead of loading all cases
        const tid = ctx.user.tenantId ?? 1;
        const caseAgg = await rawQuery(
          `SELECT region, COUNT(*) as cnt FROM cases WHERE tenantId = ? AND deletedAt IS NULL GROUP BY region`,
          [tid]
        ) as { region: string; cnt: number }[];
        const caseMap = new Map(caseAgg.map(r => [r.region, Number(r.cnt)]));

        const archiveQuery = input.weekKey
          ? `SELECT region, COUNT(*) as cnt, COALESCE(SUM(phc),0) as totalPhc, COALESCE(SUM(ahc),0) as totalAhc FROM case_archive WHERE tenantId = ? AND weekKey = ? GROUP BY region`
          : `SELECT region, COUNT(*) as cnt, COALESCE(SUM(phc),0) as totalPhc, COALESCE(SUM(ahc),0) as totalAhc FROM case_archive WHERE tenantId = ? GROUP BY region`;
        const archiveParams = input.weekKey ? [tid, input.weekKey] : [tid];
        const archiveAgg = await rawQuery(archiveQuery, archiveParams) as { region: string; cnt: number; totalPhc: number; totalAhc: number }[];
        const archiveMap = new Map(archiveAgg.map(r => [r.region, r]));

        return soms.map(som => {
          const archive = archiveMap.get(som.region ?? '') ?? { cnt: 0, totalPhc: 0, totalAhc: 0 };
          const totalPhc = Number(archive.totalPhc);
          const totalAhc = Number(archive.totalAhc);
          return {
            ...som,
            activeCases: caseMap.get(som.region ?? '') ?? 0,
            archivedCases: Number(archive.cnt),
            totalPhc: Math.round(totalPhc * 10) / 10,
            totalAhc: Math.round(totalAhc * 10) / 10,
            efficiency: totalAhc > 0 ? Math.round((totalPhc / totalAhc) * 100) : 0,
          };
        });
      }),
  }),

  // ── Admin ──────────────────────────────────────────────────────────────────
  admin: router({
    auditLog: protectedProcedure
      .input(z.object({
        caseRef: z.string().max(1024).optional(),
        userEmail: z.string().max(320).optional(),
        limit: z.number().optional(),
      }))
      .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return [];
        const conditions: any[] = [];
        conditions.push(eq(caseAuditLog.tenantId, ctx.user.tenantId ?? 1));
        if (input.caseRef) conditions.push(eq(caseAuditLog.caseRef, input.caseRef));
        if (input.userEmail) conditions.push(eq(caseAuditLog.userEmail, input.userEmail));
        if (conditions.length > 0) return db.select().from(caseAuditLog).where(and(...conditions)).orderBy(desc(caseAuditLog.createdAt)).limit(input.limit ?? 100);
        return db.select().from(caseAuditLog).orderBy(desc(caseAuditLog.createdAt)).limit(input.limit ?? 100);
      }),

    // SLA deadline alerts — check cases approaching SLA and notify owner
    checkSlaAlerts: protectedProcedure
      .mutation(async ({ ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

        const now = new Date();
        const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        const in48h = new Date(now.getTime() + 48 * 60 * 60 * 1000);

        // Get all active (non-completed) cases with due dates
        const activeCases = await db.select().from(cases).where(
          and(
            eq(cases.tenantId, ctx.user.tenantId ?? 1),
            isNull(cases.deletedAt),
            sql`status NOT IN ('completed')`,
            sql`dueDate IS NOT NULL`
          )
        );

        const overdue: string[] = [];
        const critical: string[] = []; // due within 24h
        const warning: string[] = [];  // due within 48h

        for (const c of activeCases) {
          if (!c.dueDate) continue;
          const due = new Date(c.dueDate);
          const label = `${c.caseRef} — ${c.title} (${c.analyst ?? "Unassigned"}, ${c.region})`;
          if (due < now) {
            overdue.push(label);
          } else if (due <= in24h) {
            critical.push(label);
          } else if (due <= in48h) {
            warning.push(label);
          }
        }

        const alerts: string[] = [];
        if (overdue.length > 0) alerts.push(`🔴 OVERDUE (${overdue.length}):\n${overdue.join("\n")}`);
        if (critical.length > 0) alerts.push(`🟠 DUE WITHIN 24H (${critical.length}):\n${critical.join("\n")}`);
        if (warning.length > 0) alerts.push(`🟡 DUE WITHIN 48H (${warning.length}):\n${warning.join("\n")}`);

        if (alerts.length > 0) {
          await notifyOwner({
            title: `⚠️ CMS SLA Alert — ${overdue.length + critical.length} cases need attention`,
            content: alerts.join("\n\n"),
          });
          await logAudit(db, "SLA_ALERT_SENT", ctx.user.email ?? "", ctx.user.name ?? "", undefined,
            `Sent SLA alert: ${overdue.length} overdue, ${critical.length} critical, ${warning.length} warning`);
        }

        return {
          overdue: overdue.length,
          critical: critical.length,
          warning: warning.length,
          notified: alerts.length > 0,
        };
      }),

    // AI-powered case assignment suggestion
    suggestAssignment: protectedProcedure
      .input(z.object({
        title: z.string().max(512),
        template: z.string().max(1024).optional(),
        region: z.string().max(64),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const members = await db.select().from(teamMembers).where(and(eq(teamMembers.region, input.region), eq(teamMembers.isActive, true), eq(teamMembers.tenantId, ctx.user.tenantId ?? 1)));
        const activeCases = await db.select().from(cases).where(and(eq(cases.region, input.region), eq(cases.tenantId, ctx.user.tenantId ?? 1), isNull(cases.deletedAt)));

        // ─── Schedule-Aware: Check who's on shift today ──────────────
        const today = new Date().toISOString().split("T")[0];
        let onShiftNames: string[] = [];
        try {
          const scheduleRows = await rawQuery(
            `SELECT analystName FROM analyst_schedules WHERE scheduleDate = ? AND shiftType != 'off' AND shiftType != 'pto'`,
            [today]
          );
          onShiftNames = ((scheduleRows as any)?.[0] ?? []).map((r: any) => r.analystName);
        } catch (_) { /* ignore if table doesn't exist */ }

        const workloadData = members.map(m => {
          const leadCount = activeCases.filter(c => c.analyst === m.name && c.status !== 'completed').length;
          const isOnShift = onShiftNames.length === 0 || onShiftNames.includes(m.name);
          return { name: m.name, role: m.role ?? 'Analyst', activeCases: leadCount, sme: m.smeProducts ?? 'none', onShift: isOnShift };
        });
        const workloadSummary = workloadData.map(m => `${m.name} (${m.role}): ${m.activeCases} active cases, SME: ${m.sme}, On Shift Today: ${m.onShift ? 'YES' : 'NO'}`).join("\n");
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "You are a case assignment assistant. Suggest the best analyst for a case based on workload, expertise, and schedule availability. STRONGLY prefer analysts who are ON SHIFT today. Reply with JSON: { analyst: string, reason: string }" },
            { role: "user", content: `Case: "${input.title}" (Template: ${input.template ?? "Unknown"})\nRegion: ${input.region}\n\nTeam workload & schedule:\n${workloadSummary}` },
          ],
          response_format: { type: "json_schema", json_schema: { name: "assignment", strict: true, schema: { type: "object", properties: { analyst: { type: "string" }, reason: { type: "string" } }, required: ["analyst", "reason"], additionalProperties: false } } },
        });
        const result = JSON.parse(response.choices[0].message.content as string);
        return { analyst: result.analyst as string, reason: result.reason as string, workload: workloadData };
      }),

    // ─── Get on-shift analysts for today ──────────────────────────────
    getOnShiftAnalysts: protectedProcedure
      .input(z.object({ region: z.string().max(64).optional() }))
      .query(async ({ input, ctx }) => {
        const today = new Date().toISOString().split("T")[0];
        let query = `SELECT DISTINCT s.analystName, s.shiftType, t.email, t.region, t.smeProducts
                     FROM analyst_schedules s
                     LEFT JOIN team_members t ON t.name = s.analystName AND t.isActive = 1
                     WHERE s.scheduleDate = ? AND s.shiftType NOT IN ('off', 'pto') AND t.tenantId = ?`;
        const params: any[] = [today, ctx.user.tenantId ?? 1];
        if (input.region) {
          query += ` AND t.region = ?`;
          params.push(input.region);
        }
        try {
          const rows = await rawQuery(query, params);
          return ((rows as any)?.[0] ?? []).map((r: any) => ({
            name: r.analystName,
            email: r.email ?? "",
            region: r.region ?? "",
            shiftType: r.shiftType,
            smeProducts: r.smeProducts ?? "",
          }));
        } catch (_) {
          return [];
        }
      }),

    // ─── Get stage transitions for a case ────────────────────────────
    getStageTransitions: protectedProcedure
      .input(z.object({ caseId: z.number() }))
      .query(async ({ input, ctx }) => {
        try {
          const db = await getDb();
          if (!db) return [];
          const rows = await db.select({
            id: caseStageTransitions.id,
            fromStage: caseStageTransitions.fromStage,
            toStage: caseStageTransitions.toStage,
            changedBy: caseStageTransitions.changedBy,
            changedByEmail: caseStageTransitions.changedByEmail,
            durationMinutes: caseStageTransitions.durationMinutes,
            transitionedAt: caseStageTransitions.transitionedAt,
          })
            .from(caseStageTransitions)
            .where(and(
              eq(caseStageTransitions.caseId, input.caseId),
              eq(caseStageTransitions.tenantId, ctx.user.tenantId ?? 1),
            ))
            .orderBy(caseStageTransitions.transitionedAt);
          return rows.map(r => ({
            id: r.id,
            fromStage: r.fromStage,
            toStage: r.toStage,
            changedBy: r.changedBy ?? "",
            durationMinutes: r.durationMinutes,
            transitionedAt: r.transitionedAt ? new Date(r.transitionedAt).toISOString() : "",
          }));
        } catch (_) {
          return [];
        }
      }),
    // ─── Stage Duration Analytics ─────────────────────────────────────────
    getStageDurationAnalytics: protectedProcedure
      .query(async ({ ctx }) => {
        try {
          // Avg time per stage, grouped by template
          const [rows] = await rawQuery(
            `SELECT c.template, t.fromStage, t.toStage,
                    COUNT(*) as transitionCount,
                    ROUND(AVG(t.durationMinutes), 1) as avgMinutes,
                    ROUND(MIN(t.durationMinutes), 1) as minMinutes,
                    ROUND(MAX(t.durationMinutes), 1) as maxMinutes
             FROM case_stage_transitions t
             JOIN cases c ON c.id = t.caseId
             WHERE t.durationMinutes IS NOT NULL AND t.durationMinutes > 0 AND t.tenantId = ?
             GROUP BY c.template, t.fromStage, t.toStage
             ORDER BY c.template, avgMinutes DESC`,
            [ctx.user.tenantId ?? 1]
          ) as any;
          // Overall stage averages (across all templates)
          const [overall] = await rawQuery(
            `SELECT fromStage,
                    COUNT(*) as transitionCount,
                    ROUND(AVG(durationMinutes), 1) as avgMinutes,
                    ROUND(MIN(durationMinutes), 1) as minMinutes,
                    ROUND(MAX(durationMinutes), 1) as maxMinutes
             FROM case_stage_transitions
             WHERE durationMinutes IS NOT NULL AND durationMinutes > 0 AND tenantId = ?
             GROUP BY fromStage
             ORDER BY avgMinutes DESC`,
            [ctx.user.tenantId ?? 1]
          ) as any;
          return {
            byTemplate: (rows ?? []).map((r: any) => ({
              template: r.template ?? "Unknown",
              fromStage: r.fromStage,
              toStage: r.toStage,
              transitionCount: r.transitionCount,
              avgMinutes: r.avgMinutes,
              minMinutes: r.minMinutes,
              maxMinutes: r.maxMinutes,
            })),
            overall: (overall ?? []).map((r: any) => ({
              stage: r.fromStage,
              transitionCount: r.transitionCount,
              avgMinutes: r.avgMinutes,
              minMinutes: r.minMinutes,
              maxMinutes: r.maxMinutes,
            })),
          };
        } catch (_) {
          return { byTemplate: [], overall: [] };
        }
      }),
    getCostAnalytics: protectedProcedure
      .query(async ({ ctx }) => {
        try {
          const { rawQuery } = await import('../rawDb.js');
          // Cost per template: join cases with team_members on analyst name/email to get hourlyRate
          // Cost = hourlyRate * ahc (actual hours completed)
          const [byTemplate] = await rawQuery(`
            SELECT
              c.template,
              COUNT(*) as caseCount,
              ROUND(AVG(COALESCE(c.ahc, 0)), 1) as avgHours,
              ROUND(AVG(COALESCE(tm.hourlyRate, 0) * COALESCE(c.ahc, 0)), 2) as avgCost,
              ROUND(SUM(COALESCE(tm.hourlyRate, 0) * COALESCE(c.ahc, 0)), 2) as totalCost,
              ROUND(MIN(COALESCE(tm.hourlyRate, 0) * COALESCE(c.ahc, 0)), 2) as minCost,
              ROUND(MAX(COALESCE(tm.hourlyRate, 0) * COALESCE(c.ahc, 0)), 2) as maxCost
            FROM cases c
            LEFT JOIN team_members tm ON (tm.email = c.analystEmail OR tm.name = c.analyst) AND tm.isActive = 1
            WHERE c.deletedAt IS NULL
              AND c.tenantId = ?
              AND c.status = 'completed'
              AND c.ahc IS NOT NULL
              AND c.ahc > 0
            GROUP BY c.template
            ORDER BY avgCost DESC
          `, [ctx.user.tenantId ?? 1]) as any;

          // Overall cost summary
          const [overall] = await rawQuery(`
            SELECT
              COUNT(*) as totalCases,
              ROUND(AVG(COALESCE(c.ahc, 0)), 1) as avgHours,
              ROUND(AVG(COALESCE(tm.hourlyRate, 0) * COALESCE(c.ahc, 0)), 2) as avgCost,
              ROUND(SUM(COALESCE(tm.hourlyRate, 0) * COALESCE(c.ahc, 0)), 2) as totalCost,
              ROUND(AVG(COALESCE(tm.hourlyRate, 0)), 2) as avgRate
            FROM cases c
            LEFT JOIN team_members tm ON (tm.email = c.analystEmail OR tm.name = c.analyst) AND tm.isActive = 1
            WHERE c.deletedAt IS NULL
              AND c.tenantId = ?
              AND c.status = 'completed'
              AND c.ahc IS NOT NULL
              AND c.ahc > 0
          `, [ctx.user.tenantId ?? 1]) as any;

          // Cost by region
          const [byRegion] = await rawQuery(`
            SELECT
              c.region,
              COUNT(*) as caseCount,
              ROUND(AVG(COALESCE(tm.hourlyRate, 0) * COALESCE(c.ahc, 0)), 2) as avgCost,
              ROUND(SUM(COALESCE(tm.hourlyRate, 0) * COALESCE(c.ahc, 0)), 2) as totalCost
            FROM cases c
            LEFT JOIN team_members tm ON (tm.email = c.analystEmail OR tm.name = c.analyst) AND tm.isActive = 1
            WHERE c.deletedAt IS NULL
              AND c.tenantId = ?
              AND c.status = 'completed'
              AND c.ahc IS NOT NULL
              AND c.ahc > 0
            GROUP BY c.region
            ORDER BY avgCost DESC
          `, [ctx.user.tenantId ?? 1]) as any;

          return {
            byTemplate: byTemplate ?? [],
            overall: overall?.[0] ?? { totalCases: 0, avgHours: 0, avgCost: 0, totalCost: 0, avgRate: 0 },
            byRegion: byRegion ?? [],
          };
        } catch (_) {
          return { byTemplate: [], overall: { totalCases: 0, avgHours: 0, avgCost: 0, totalCost: 0, avgRate: 0 }, byRegion: [] };
        }
      }),
  }),

  // ─── CADENCE SCHEDULES ──────────────────────────────────────────────────────
  schedules: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      return db.select().from(caseSchedules).where(eq(caseSchedules.tenantId, ctx.user.tenantId ?? 1)).orderBy(desc(caseSchedules.nextRunDate));
    }),

    create: protectedProcedure
      .input(z.object({
        templateId: z.number(),
        title: z.string().min(1).max(512),
        cadence: z.enum(["daily", "weekly", "bi_weekly", "monthly", "every_2_days", "every_3_days", "quarterly", "yearly"]),
        region: z.string().max(64),
        assignee: z.string().max(256).optional(),
        assigneeEmail: z.string().max(320).optional(),
        priority: z.enum(["regular", "high"]).optional(),
        startDate: z.date(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.insert(caseSchedules).values({
          ...input,
          nextRunDate: input.startDate,
          isActive: true,
          createdBy: ctx.user.id,
          tenantId: ctx.user.tenantId ?? 1,
        });
        return { success: true };
      }),

    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        cadence: z.enum(["daily", "weekly", "bi_weekly", "monthly", "every_2_days", "every_3_days", "quarterly", "yearly"]).optional(),
        assignee: z.string().max(256).optional(),
        assigneeEmail: z.string().max(320).optional(),
        priority: z.enum(["regular", "high"]).optional(),
        isActive: z.boolean().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const { id, ...rest } = input;
        await db.update(caseSchedules).set(rest).where(and(eq(caseSchedules.id, id), eq(caseSchedules.tenantId, ctx.user.tenantId ?? 1)));
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.delete(caseSchedules).where(and(eq(caseSchedules.id, input.id), eq(caseSchedules.tenantId, ctx.user.tenantId ?? 1)));
        return { success: true };
      }),
  }),

  // ─── AGENTIC AI ─────────────────────────────────────────────────────────────────────
  ai: router({
    summariseCase: protectedProcedure
    .input(z.object({ caseId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const caseRows = await db.select().from(cases).where(and(eq(cases.id, input.caseId), eq(cases.tenantId, ctx.user.tenantId ?? 1), isNull(cases.deletedAt))).limit(1);
      if (!caseRows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Case not found" });
      const c = caseRows[0];
      const notes = await db.select().from(caseNotes).where(eq(caseNotes.caseId, input.caseId)).orderBy(caseNotes.createdAt);
      const auditRows = await db.select().from(caseAuditLog).where(eq(caseAuditLog.caseRef, c.caseRef ?? "")).orderBy(caseAuditLog.createdAt).limit(30);
      const notesText = notes.map(n => `[${new Date(n.createdAt!).toLocaleDateString()}] ${n.authorName ?? "Unknown"}: ${n.content}`).join("\n");
      const auditText = auditRows.map(a => `[${new Date(a.createdAt!).toLocaleDateString()}] ${a.action}: ${a.detail ?? ""}`).join("\n");
      try {
        const result = await disciplinedLLM({
          feature: "case_summarise",
          systemContext: "You are a senior security analyst. Write a concise, structured executive summary for a security case. Use formal investigative language. Structure your response with these sections:\n\n## Case Overview\n## Key Events & Actions Taken\n## Current Status\n## Recommended Next Step\n\nBe specific and analytical. Do not use placeholder text.",
          userPrompt: `Case Ref: ${c.caseRef}\nTitle: ${c.title}\nType: ${c.type ?? "Unknown"}\nStatus: ${c.status}\nPriority: ${c.priority}\nRegion: ${c.region ?? "Unknown"}\nAssigned To: ${c.analyst ?? "Unassigned"}\nCreated: ${c.createdAt ? new Date(c.createdAt).toLocaleDateString() : "Unknown"}\n\nCase Notes:\n${c.notes ?? "No notes"}\n\nActivity Log:\n${notesText || "No activity"}\n\nAudit Trail:\n${auditText || "No audit entries"}`,
          userId: ctx.user.id?.toString(),
          userName: ctx.user.name ?? undefined,
        });
        return { summary: result.content };
      } catch {
        const resp = await invokeLLM({
          messages: [
            { role: "system", content: "You are a senior security analyst. Write a concise, structured executive summary for a security case. Use formal investigative language. Structure your response with these sections:\n\n## Case Overview\n## Key Events & Actions Taken\n## Current Status\n## Recommended Next Step\n\nBe specific and analytical. Do not use placeholder text." },
            { role: "user", content: `Case Ref: ${c.caseRef}\nTitle: ${c.title}\nType: ${c.type ?? "Unknown"}\nStatus: ${c.status}\nPriority: ${c.priority}\nRegion: ${c.region ?? "Unknown"}\nAssigned To: ${c.analyst ?? "Unassigned"}\nCreated: ${c.createdAt ? new Date(c.createdAt).toLocaleDateString() : "Unknown"}\n\nCase Notes:\n${c.notes ?? "No notes"}\n\nActivity Log:\n${notesText || "No activity"}\n\nAudit Trail:\n${auditText || "No audit entries"}` },
          ],
        });
        return { summary: String(resp.choices?.[0]?.message?.content ?? "") };
      }
    }),

    // ─── AGENTIC AI: Next Action Recommender ─────────────────────────────────────
    recommendNextAction: protectedProcedure
    .input(z.object({ caseId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const caseRows = await db.select().from(cases).where(and(eq(cases.id, input.caseId), eq(cases.tenantId, ctx.user.tenantId ?? 1), isNull(cases.deletedAt))).limit(1);
      if (!caseRows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Case not found" });
      const c = caseRows[0];
      const recentNotes = await db.select().from(caseNotes).where(eq(caseNotes.caseId, input.caseId)).orderBy(desc(caseNotes.createdAt)).limit(5);
      const notesText = recentNotes.map(n => `${n.authorName ?? "Unknown"}: ${n.content}`).join("\n");
      const slaDeadline = c.dueDate ? new Date(c.dueDate) : null;
      const daysUntilSla = slaDeadline ? Math.ceil((slaDeadline.getTime() - Date.now()) / 86400000) : null;
      const slaContext = daysUntilSla !== null
        ? (daysUntilSla < 0 ? `SLA BREACHED by ${Math.abs(daysUntilSla)} days` : `${daysUntilSla} days until SLA deadline`)
        : "No SLA set";
      const resp = await invokeLLM({
        messages: [
          { role: "system", content: "You are a senior security operations manager. Analyse the case and recommend the single most important next action. Reply with JSON matching the schema exactly." },
          { role: "user", content: `Case: ${c.title}\nType: ${c.type ?? "Unknown"}\nStatus: ${c.status}\nPriority: ${c.priority}\nSLA: ${slaContext}\nAssigned To: ${c.analyst ?? "Unassigned"}\n\nRecent Activity:\n${notesText || "No recent activity"}\n\nCase Notes:\n${c.notes ?? "No notes"}` },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "next_action", strict: true,
            schema: {
              type: "object",
              properties: {
                action: { type: "string" },
                rationale: { type: "string" },
                urgency: { type: "string" },
                slaBreach: { type: "boolean" },
                slaBreachMessage: { type: "string" },
              },
              required: ["action", "rationale", "urgency", "slaBreach", "slaBreachMessage"],
              additionalProperties: false,
            },
          },
        },
      });
      return JSON.parse(String(resp.choices?.[0]?.message?.content ?? "{}"));
    }),

    // ─── AGENTIC AI: Comms Drafter ───────────────────────────────────────────────
    draftComms: protectedProcedure
    .input(z.object({
      caseId: z.number(),
      recipientType: z.enum(["subject", "legal", "hr", "senior_management", "law_enforcement"]),
      commType: z.enum(["update", "closure", "escalation", "interview_request", "referral"]),
      additionalContext: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const caseRows = await db.select().from(cases).where(and(eq(cases.id, input.caseId), eq(cases.tenantId, ctx.user.tenantId ?? 1), isNull(cases.deletedAt))).limit(1);
      if (!caseRows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Case not found" });
      const c = caseRows[0];
      const recipientDescriptions: Record<string, string> = {
        subject: "the subject of the investigation (formal but not accusatory)",
        legal: "internal legal counsel (precise, factual, legally cautious)",
        hr: "Human Resources (professional, policy-focused)",
        senior_management: "senior leadership (concise, strategic, action-oriented)",
        law_enforcement: "law enforcement agency (formal, factual, structured for official record)",
      };
      const commDescriptions: Record<string, string> = {
        update: "a status update communication",
        closure: "a case closure notification",
        escalation: "an escalation memo requesting urgent action",
        interview_request: "a request to conduct an interview",
        referral: "a formal referral to another team or authority",
      };
      try {
        const result = await disciplinedLLM({
          feature: "case_draft_comms",
          systemContext: `You are a senior security investigator drafting formal communications. Write ${commDescriptions[input.commType]} addressed to ${recipientDescriptions[input.recipientType]}. Use appropriate professional tone. Include subject line, opening, body with key facts, and closing. Write complete, ready-to-send content — no placeholder brackets.`,
          userPrompt: `Case Ref: ${c.caseRef}\nCase Title: ${c.title}\nCase Type: ${c.type ?? "Unknown"}\nStatus: ${c.status}\nPriority: ${c.priority}\nRegion: ${c.region ?? "Unknown"}\nAssigned Analyst: ${c.analyst ?? "Unassigned"}\n\nCase Summary:\n${c.notes ?? "No summary available"}${input.additionalContext ? `\n\nAdditional context: ${input.additionalContext}` : ""}`,
          userId: ctx.user.id?.toString(),
          userName: ctx.user.name ?? undefined,
        });
        return { draft: result.content };
      } catch {
        const resp = await invokeLLM({
          messages: [
            { role: "system", content: `You are a senior security investigator drafting formal communications. Write ${commDescriptions[input.commType]} addressed to ${recipientDescriptions[input.recipientType]}. Use appropriate professional tone. Include subject line, opening, body with key facts, and closing. Write complete, ready-to-send content — no placeholder brackets.` },
            { role: "user", content: `Case Ref: ${c.caseRef}\nCase Title: ${c.title}\nCase Type: ${c.type ?? "Unknown"}\nStatus: ${c.status}\nPriority: ${c.priority}\nRegion: ${c.region ?? "Unknown"}\nAssigned Analyst: ${c.analyst ?? "Unassigned"}\n\nCase Summary:\n${c.notes ?? "No summary available"}${input.additionalContext ? `\n\nAdditional context: ${input.additionalContext}` : ""}` },
          ],
        });
        return { draft: String(resp.choices?.[0]?.message?.content ?? "") };
      }
    }),
    // ─── AGENTIC AI: Save AI Output to Case Notes ───────────────────────────────
    saveToNote: protectedProcedure
      .input(z.object({
        caseId: z.number(),
        content: z.string().min(1),
        noteType: z.enum(["note", "update", "escalation"]).default("note"),
        aiSource: z.enum(["summariser", "next_action", "comms_drafter"]),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const prefix: Record<string, string> = {
          summariser: "AI Case Summary",
          next_action: "AI Next Action Recommendation",
          comms_drafter: "AI Drafted Communication",
        };
        const label = prefix[input.aiSource] ?? "AI Output";
        await db.insert(caseNotes).values({
          caseId: input.caseId,
          content: `[${label}]\n\n${input.content}`,
          type: input.noteType,
          authorName: `AI Assistant (saved by ${ctx.user.name ?? "analyst"})`,
          authorEmail: ctx.user.email ?? undefined,
          createdBy: ctx.user.id,
        });
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      }),
  }),

  // ── Bulk Actions ────────────────────────────────────────────────────────────
  bulkUpdateStatus: protectedProcedure
    .input(z.object({
      caseIds: z.array(z.number()).min(1).max(500),
      status: z.enum(["new", "in_progress", "in_review", "on_hold", "completed"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId ?? 0;
      await db.update(cases)
        .set({ status: input.status as any, updatedAt: new Date() })
        .where(and(
          inArray(cases.id, input.caseIds),
          eq(cases.tenantId, tenantId),
          isNull(cases.deletedAt),
        ));
      await logAudit(db, "BULK_STATUS_UPDATE", ctx.user.email ?? "", ctx.user.name ?? "", undefined, `Updated ${input.caseIds.length} cases to ${input.status}`, tenantId);
      return { success: true, updated: input.caseIds.length };
    }),

  bulkAssign: protectedProcedure
    .input(z.object({
      caseIds: z.array(z.number()).min(1).max(500),
      analyst: z.string().min(1),
      analystEmail: z.string().email().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId ?? 0;
      const updateData: Record<string, any> = { analyst: input.analyst, updatedAt: new Date() };
      if (input.analystEmail) updateData.analystEmail = input.analystEmail;
      await db.update(cases)
        .set(updateData)
        .where(and(
          inArray(cases.id, input.caseIds),
          eq(cases.tenantId, tenantId),
          isNull(cases.deletedAt),
        ));
      await logAudit(db, "BULK_ASSIGN", ctx.user.email ?? "", ctx.user.name ?? "", undefined, `Assigned ${input.caseIds.length} cases to ${input.analyst}`, tenantId);
      return { success: true, updated: input.caseIds.length };
    }),

  bulkExport: protectedProcedure
    .input(z.object({
      caseIds: z.array(z.number()).min(1).max(500),
      format: z.enum(["csv", "json"]).default("csv"),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId ?? 0;
      const rows = await db.select({
        id: cases.id,
        caseRef: cases.caseRef,
        title: cases.title,
        status: cases.status,
        priority: cases.priority,
        region: cases.region,
        analyst: cases.analyst,
        analystEmail: cases.analystEmail,
        template: cases.template,
        createdAt: cases.createdAt,
        updatedAt: cases.updatedAt,
      })
        .from(cases)
        .where(and(
          inArray(cases.id, input.caseIds),
          eq(cases.tenantId, tenantId),
          isNull(cases.deletedAt),
        ))
        .orderBy(cases.id);

      if (input.format === "json") {
        return { data: JSON.stringify(rows, null, 2), filename: `cases-export-${Date.now()}.json`, mimeType: "application/json" };
      }

      // CSV
      if (rows.length === 0) return { data: "", filename: `cases-export-${Date.now()}.csv`, mimeType: "text/csv" };
      const headers = Object.keys(rows[0]);
      const csvLines = [headers.join(",")];
      for (const row of rows) {
        csvLines.push(headers.map(h => {
          const v = String((row as any)[h] ?? "");
          return v.includes(",") || v.includes('"') || v.includes("\n") ? `"${v.replace(/"/g, '""')}"` : v;
        }).join(","));
      }
      return { data: csvLines.join("\n"), filename: `cases-export-${Date.now()}.csv`, mimeType: "text/csv" };
    }),

  bulkDelete: protectedProcedure
    .input(z.object({
      caseIds: z.array(z.number()).min(1).max(500),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tenantId = ctx.user.tenantId ?? 0;
      await db.update(cases)
        .set({ deletedAt: new Date() })
        .where(and(
          inArray(cases.id, input.caseIds),
          eq(cases.tenantId, tenantId),
          isNull(cases.deletedAt),
        ));
      await logAudit(db, "BULK_DELETE", ctx.user.email ?? "", ctx.user.name ?? "", undefined, `Soft-deleted ${input.caseIds.length} cases`, tenantId);
      return { success: true, deleted: input.caseIds.length };
    }),

  /** LinkPreview — rich URL previews for case notes */
  getLinkPreview: protectedProcedure
    .input(z.object({ url: z.string().url().max(2000) }))
    .mutation(async ({ input }) => getLinkPreview(input.url)),
});
