import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  complianceOnboarding,
  nistControls,
  soc2Controls,
  soxControls,
  itilControls,
  gdprControls,
  isoAudits,
  periodicReviews,
  complianceFrameworks,
  complianceControls,
} from "../../drizzle/schema";
import { eq, and, sql, count } from "drizzle-orm";
import { TRPCError } from "@trpc/server";

// ─── ONBOARDING PROCEDURES ─────────────────────────────────────────────────

const onboardingRouter = router({
  /** Get the current user's onboarding state */
  getState: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) return null;
    const [row] = await db
      .select()
      .from(complianceOnboarding)
      .where(eq(complianceOnboarding.userId, ctx.user.id));
    return row ?? null;
  }),

  /** Save progress on a wizard step */
  saveStep: protectedProcedure
    .input(
      z.object({
        currentStep: z.number().min(0).max(5),
        selectedFrameworks: z.array(z.string()).optional(),
        seededFrameworks: z.array(z.string()).optional(),
        gapAssessmentRun: z.boolean().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const [existing] = await db
        .select()
        .from(complianceOnboarding)
        .where(eq(complianceOnboarding.userId, ctx.user.id));

      if (existing) {
        const updates: Record<string, unknown> = { currentStep: input.currentStep };
        if (input.selectedFrameworks !== undefined) updates.selectedFrameworks = input.selectedFrameworks;
        if (input.seededFrameworks !== undefined) updates.seededFrameworks = input.seededFrameworks;
        if (input.gapAssessmentRun !== undefined) updates.gapAssessmentRun = input.gapAssessmentRun;
        await db
          .update(complianceOnboarding)
          .set(updates)
          .where(eq(complianceOnboarding.id, existing.id));
        return { id: existing.id };
      } else {
        const [result] = await db.insert(complianceOnboarding).values({
          userId: ctx.user.id,
          currentStep: input.currentStep,
          selectedFrameworks: input.selectedFrameworks ?? [],
          seededFrameworks: input.seededFrameworks ?? [],
          gapAssessmentRun: input.gapAssessmentRun ?? false,
        });
        return { id: (result as any).insertId };
      }
    }),

  /** Mark onboarding as complete */
  complete: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

    const [existing] = await db
      .select()
      .from(complianceOnboarding)
      .where(eq(complianceOnboarding.userId, ctx.user.id));

    if (existing) {
      await db
        .update(complianceOnboarding)
        .set({ completed: true, completedAt: new Date() })
        .where(eq(complianceOnboarding.id, existing.id));
    } else {
      await db.insert(complianceOnboarding).values({
        userId: ctx.user.id,
        completed: true,
        currentStep: 4,
        completedAt: new Date(),
      });
    }
    return { success: true };
  }),

  /** Reset onboarding (allow re-running the wizard) */
  reset: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
    await db
      .update(complianceOnboarding)
      .set({
        completed: false,
        currentStep: 0,
        selectedFrameworks: [],
        seededFrameworks: [],
        gapAssessmentRun: false,
        completedAt: null,
      })
      .where(eq(complianceOnboarding.userId, ctx.user.id));
    return { success: true };
  }),
});

// ─── DASHBOARD AGGREGATE PROCEDURES ─────────────────────────────────────────

interface FrameworkScore {
  key: string;
  label: string;
  total: number;
  compliant: number;
  partial: number;
  nonCompliant: number;
  inProgress: number;
  notApplicable: number;
  score: number; // 0-100
}

const dashboardRouter = router({
  /** Aggregate compliance scores across all framework control tables */
  getAggregateScores: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return { frameworks: [], overallScore: 0, totalControls: 0, totalCompliant: 0, totalGaps: 0 };

    const frameworks: FrameworkScore[] = [];

    // 1. GDPR Controls
    try {
      const gdpr = await db.select().from(gdprControls);
      if (gdpr.length > 0) {
        const compliant = gdpr.filter(c => c.status === "Compliant").length;
        const partial = gdpr.filter(c => c.status === "Partial").length;
        const nonCompliant = gdpr.filter(c => c.status === "Non-Compliant").length;
        const inProgress = gdpr.filter(c => c.status === "In Progress").length;
        const na = gdpr.filter(c => c.status === "Not Applicable").length;
        const applicable = gdpr.length - na;
        const score = applicable > 0 ? Math.round(((compliant + partial * 0.5) / applicable) * 100) : 0;
        frameworks.push({ key: "gdpr", label: "GDPR", total: gdpr.length, compliant, partial, nonCompliant, inProgress, notApplicable: na, score });
      }
    } catch { /* table may not exist yet */ }

    // 2. ISO 27001 (from complianceControls with ISO tag or isoAudits)
    try {
      const isoAuditList = await db.select().from(isoAudits);
      if (isoAuditList.length > 0) {
        const completed = isoAuditList.filter(a => a.status === "completed" || a.status === "Complete");
        const avgScore = completed.length > 0
          ? Math.round(completed.reduce((s, a) => s + (a.complianceScore ?? 0), 0) / completed.length)
          : 0;
        frameworks.push({
          key: "iso27001",
          label: "ISO 27001",
          total: isoAuditList.length,
          compliant: completed.length,
          partial: isoAuditList.filter(a => a.status === "in_progress" || a.status === "In Progress").length,
          nonCompliant: isoAuditList.filter(a => a.status === "overdue").length,
          inProgress: isoAuditList.filter(a => a.status === "planned" || a.status === "Planned").length,
          notApplicable: 0,
          score: avgScore,
        });
      }
    } catch { /* */ }

    // 3. NIST CSF 2.0
    try {
      const nist = await db.select().from(nistControls);
      if (nist.length > 0) {
        const met = nist.filter(c => c.status === "Met").length;
        const partial = nist.filter(c => c.status === "Partial").length;
        const notMet = nist.filter(c => c.status === "Not Met").length;
        const inProg = nist.filter(c => c.status === "In Progress").length;
        const na = nist.filter(c => c.status === "Not Applicable").length;
        const applicable = nist.length - na;
        const score = applicable > 0 ? Math.round(((met + partial * 0.5) / applicable) * 100) : 0;
        frameworks.push({ key: "nist", label: "NIST CSF 2.0", total: nist.length, compliant: met, partial, nonCompliant: notMet, inProgress: inProg, notApplicable: na, score });
      }
    } catch { /* */ }

    // 4. SOC 2 Type II
    try {
      const soc2 = await db.select().from(soc2Controls);
      if (soc2.length > 0) {
        const effective = soc2.filter(c => c.status === "Effective").length;
        const needsImprovement = soc2.filter(c => c.status === "Needs Improvement").length;
        const deficient = soc2.filter(c => c.status === "Deficient").length;
        const inProg = soc2.filter(c => c.status === "In Progress").length;
        const na = soc2.filter(c => c.status === "Not Applicable").length;
        const applicable = soc2.length - na;
        const score = applicable > 0 ? Math.round(((effective + needsImprovement * 0.5) / applicable) * 100) : 0;
        frameworks.push({ key: "soc2", label: "SOC 2 Type II", total: soc2.length, compliant: effective, partial: needsImprovement, nonCompliant: deficient, inProgress: inProg, notApplicable: na, score });
      }
    } catch { /* */ }

    // 5. SOX
    try {
      const sox = await db.select().from(soxControls);
      if (sox.length > 0) {
        const effective = sox.filter(c => c.status === "Effective").length;
        const deficient = sox.filter(c => c.status === "Deficient").length;
        const materialWeakness = sox.filter(c => c.status === "Material Weakness").length;
        const inProg = sox.filter(c => c.status === "In Progress").length;
        const na = sox.filter(c => c.status === "Not Applicable").length;
        const applicable = sox.length - na;
        const score = applicable > 0 ? Math.round(((effective + deficient * 0.3) / applicable) * 100) : 0;
        frameworks.push({ key: "sox", label: "SOX", total: sox.length, compliant: effective, partial: deficient, nonCompliant: materialWeakness, inProgress: inProg, notApplicable: na, score });
      }
    } catch { /* */ }

    // 6. ITIL 4
    try {
      const itil = await db.select().from(itilControls);
      if (itil.length > 0) {
        const implemented = itil.filter(c => c.status === "Implemented").length;
        const partial = itil.filter(c => c.status === "Partial").length;
        const notImpl = itil.filter(c => c.status === "Not Implemented").length;
        const inProg = itil.filter(c => c.status === "In Progress").length;
        const na = itil.filter(c => c.status === "Not Applicable").length;
        const applicable = itil.length - na;
        const score = applicable > 0 ? Math.round(((implemented + partial * 0.5) / applicable) * 100) : 0;
        frameworks.push({ key: "itil", label: "ITIL 4", total: itil.length, compliant: implemented, partial, nonCompliant: notImpl, inProgress: inProg, notApplicable: na, score });
      }
    } catch { /* */ }

    // 7. Periodic Reviews
    try {
      const reviews = await db.select().from(periodicReviews);
      if (reviews.length > 0) {
        const approved = reviews.filter(r => r.status === "Approved").length;
        const inReview = reviews.filter(r => r.status === "In Review").length;
        const draft = reviews.filter(r => r.status === "Draft").length;
        const superseded = reviews.filter(r => r.status === "Superseded").length;
        const applicable = reviews.length - superseded;
        const score = applicable > 0 ? Math.round(((approved + inReview * 0.5) / applicable) * 100) : 0;
        frameworks.push({ key: "reviews", label: "Periodic Reviews", total: reviews.length, compliant: approved, partial: inReview, nonCompliant: draft, inProgress: draft, notApplicable: superseded, score });
      }
    } catch { /* */ }

    // 8. Compliance Frameworks (general)
    try {
      const fws = await db.select().from(complianceFrameworks);
      if (fws.length > 0) {
        const active = fws.filter(f => f.status === "active" || f.status === "in-scope").length;
        const avgScore = fws.length > 0
          ? Math.round(fws.reduce((s, f) => s + (f.complianceScore ?? 0), 0) / fws.length)
          : 0;
        // Only add if we don't already have framework-specific entries
        if (frameworks.length === 0) {
          frameworks.push({
            key: "general",
            label: "General Frameworks",
            total: fws.length,
            compliant: active,
            partial: fws.filter(f => f.status === "under-review").length,
            nonCompliant: fws.filter(f => f.status === "not-applicable").length,
            inProgress: 0,
            notApplicable: 0,
            score: avgScore,
          });
        }
      }
    } catch { /* */ }

    // Calculate overall
    const totalControls = frameworks.reduce((s, f) => s + f.total, 0);
    const totalCompliant = frameworks.reduce((s, f) => s + f.compliant, 0);
    const totalGaps = frameworks.reduce((s, f) => s + f.nonCompliant, 0);
    const overallScore = frameworks.length > 0
      ? Math.round(frameworks.reduce((s, f) => s + f.score, 0) / frameworks.length)
      : 0;

    return { frameworks, overallScore, totalControls, totalCompliant, totalGaps };
  }),

  /** Get recent compliance activity (latest audits, reviews, control changes) */
  getRecentActivity: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];

    const activities: { type: string; title: string; detail: string; date: Date | null; color: string }[] = [];

    // Recent ISO audits
    try {
      const audits = await db.select().from(isoAudits).orderBy(sql`${isoAudits.updatedAt} DESC`).limit(3);
      audits.forEach(a => {
        activities.push({
          type: "audit",
          title: `ISO Audit: ${a.title}`,
          detail: `Status: ${a.status}${a.complianceScore ? ` · Score: ${a.complianceScore}%` : ""}`,
          date: a.updatedAt,
          color: "#3b82f6",
        });
      });
    } catch { /* */ }

    // Recent periodic reviews
    try {
      const reviews = await db.select().from(periodicReviews).orderBy(sql`${periodicReviews.updatedAt} DESC`).limit(3);
      reviews.forEach(r => {
        activities.push({
          type: "review",
          title: `Review: ${r.subjectName}`,
          detail: `Status: ${r.status} · Risk: ${r.riskRating}`,
          date: r.updatedAt,
          color: "#8b5cf6",
        });
      });
    } catch { /* */ }

    // Sort by date descending
    activities.sort((a, b) => {
      const da = a.date ? new Date(a.date).getTime() : 0;
      const db2 = b.date ? new Date(b.date).getTime() : 0;
      return db2 - da;
    });

    return activities.slice(0, 8);
  }),
});

// ─── EXPORT ─────────────────────────────────────────────────────────────────

export const complianceOnboardingRouter = router({
  onboarding: onboardingRouter,
  dashboard: dashboardRouter,
});
