import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, adminProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  complianceFrameworks,
  complianceControls,
  complianceAudits,
  fraudControls,
  gdprBreachStakeholders,
  gdprBreachActions,
} from "../../drizzle/schema";
import { eq, desc, asc, and, like, or, sql } from "drizzle-orm";
import { cacheDel } from "../cache";

// ─── FRAMEWORK PROCEDURES ────────────────────────────────────────────────────

const frameworkRouter = router({
  list: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    return db
      .select()
      .from(complianceFrameworks)
      .orderBy(asc(complianceFrameworks.name));
  }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) return null;
      const [fw] = await db
        .select()
        .from(complianceFrameworks)
        .where(eq(complianceFrameworks.id, input.id));
      return fw ?? null;
    }),

  upsert: adminProcedure
    .input(
      z.object({
        id: z.number().optional(),
        name: z.string().max(512),
        acronym: z.string().max(1024),
        description: z.string().max(100000).optional(),
        status: z.enum(["active", "in-scope", "not-applicable", "under-review"]).optional(),
        owner: z.string().max(1024).optional(),
        complianceScore: z.number().min(0).max(100).optional(),
        lastReviewDate: z.date().optional(),
        nextReviewDate: z.date().optional(),
        color: z.string().max(1024).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { id, ...data } = input;
      if (id) {
        await db
          .update(complianceFrameworks)
          .set(data)
          .where(eq(complianceFrameworks.id, id));
        return { id };
      }
      const [result] = await db.insert(complianceFrameworks).values(data as any);
      return { id: (result as any).insertId };
    }),

  delete: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await db
        .delete(complianceFrameworks)
        .where(eq(complianceFrameworks.id, input.id));
      await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
      return { success: true };
    }),

  getSummary: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return { total: 0, active: 0, avgScore: 0, gaps: 0 };
    const frameworks = await db.select().from(complianceFrameworks);
    const total = frameworks.length;
    const active = frameworks.filter((f) => f.status === "active" || f.status === "in-scope").length;
    const avgScore = total > 0
      ? Math.round(frameworks.reduce((sum, f) => sum + (f.complianceScore ?? 0), 0) / total)
      : 0;
    const gaps = frameworks.filter((f) => (f.complianceScore ?? 0) < 70).length;
    return { total, active, avgScore, gaps };
  }),
});

// ─── CONTROL PROCEDURES ──────────────────────────────────────────────────────

const controlRouter = router({
  list: protectedProcedure
    .input(
      z.object({
        search: z.string().max(1024).optional(),
        frameworkTag: z.string().max(1024).optional(),
        evidenceStatus: z.enum(["met", "partial", "gap", "not-applicable"]).optional(),
        lineOfDefence: z.enum(["1", "2", "3"]).optional(),
        owner: z.string().max(1024).optional(),
      }).optional()
    )
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) return [];
      const all = await db.select().from(complianceControls).orderBy(asc(complianceControls.controlRef));
      return all.filter((c) => {
        if (input?.evidenceStatus && c.evidenceStatus !== input.evidenceStatus) return false;
        if (input?.lineOfDefence && c.lineOfDefence !== input.lineOfDefence) return false;
        if (input?.owner && c.owner !== input.owner) return false;
        if (input?.search) {
          const s = input.search.toLowerCase();
          if (!c.title.toLowerCase().includes(s) && !c.controlRef.toLowerCase().includes(s) && !(c.description ?? "").toLowerCase().includes(s)) return false;
        }
        if (input?.frameworkTag) {
          const tags = (c.frameworkTags as string[]) ?? [];
          if (!tags.some((t) => t.toLowerCase().includes(input.frameworkTag!.toLowerCase()))) return false;
        }
        return true;
      });
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) return null;
      const [ctrl] = await db
        .select()
        .from(complianceControls)
        .where(eq(complianceControls.id, input.id));
      return ctrl ?? null;
    }),

  upsert: adminProcedure
    .input(
      z.object({
        id: z.number().optional(),
        controlRef: z.string().max(1024),
        title: z.string().max(512),
        description: z.string().max(100000).optional(),
        frameworkIds: z.array(z.number()).optional(),
        frameworkTags: z.array(z.string().max(512)).optional(),
        owner: z.string().max(1024).optional(),
        evidenceStatus: z.enum(["met", "partial", "gap", "not-applicable"]).optional(),
        lineOfDefence: z.enum(["1", "2", "3"]).optional(),
        linkedCaseIds: z.array(z.number()).optional(),
        notes: z.string().max(100000).optional(),
        lastTestedDate: z.date().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { id, ...data } = input;
      if (id) {
        await db
          .update(complianceControls)
          .set(data as any)
          .where(eq(complianceControls.id, id));
        return { id };
      }
      const [result] = await db.insert(complianceControls).values(data as any);
      return { id: (result as any).insertId };
    }),

  updateLoD: adminProcedure
    .input(z.object({ id: z.number(), lineOfDefence: z.enum(["1", "2", "3"]) }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await db
        .update(complianceControls)
        .set({ lineOfDefence: input.lineOfDefence })
        .where(eq(complianceControls.id, input.id));
      await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
      return { success: true };
    }),

  get3LoDBreakdown: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return { line1: [], line2: [], line3: [] };
    const all = await db.select().from(complianceControls).orderBy(asc(complianceControls.controlRef));
    return {
      line1: all.filter((c) => c.lineOfDefence === "1"),
      line2: all.filter((c) => c.lineOfDefence === "2"),
      line3: all.filter((c) => c.lineOfDefence === "3"),
    };
  }),

  getStats: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return { total: 0, met: 0, partial: 0, gap: 0 };
    const all = await db.select().from(complianceControls);
    return {
      total: all.length,
      met: all.filter((c) => c.evidenceStatus === "met").length,
      partial: all.filter((c) => c.evidenceStatus === "partial").length,
      gap: all.filter((c) => c.evidenceStatus === "gap").length,
    };
  }),
});

// ─── AUDIT PROCEDURES ────────────────────────────────────────────────────────

const auditRouter = router({
  list: protectedProcedure
    .input(
      z.object({
        frameworkId: z.number().optional(),
        status: z.enum(["scheduled", "in-progress", "completed", "cancelled"]).optional(),
      }).optional()
    )
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) return [];
      const all = await db.select().from(complianceAudits).orderBy(asc(complianceAudits.scheduledDate));
      return all.filter((a) => {
        if (input?.frameworkId && a.frameworkId !== input.frameworkId) return false;
        if (input?.status && a.status !== input.status) return false;
        return true;
      });
    }),

  create: adminProcedure
    .input(
      z.object({
        frameworkId: z.number(),
        title: z.string().max(512),
        auditor: z.string().max(1024).optional(),
        scheduledDate: z.date(),
        scope: z.string().max(1024).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [result] = await db.insert(complianceAudits).values({
        ...input,
        createdBy: ctx.user.id,
      } as any);
      return { id: (result as any).insertId };
    }),

  update: adminProcedure
    .input(
      z.object({
        id: z.number(),
        status: z.enum(["scheduled", "in-progress", "completed", "cancelled"]).optional(),
        findings: z.array(z.object({
          controlRef: z.string().max(1024),
          result: z.enum(["pass", "fail", "na"]),
          notes: z.string().max(100000),
        })).optional(),
        overallResult: z.enum(["pass", "fail", "conditional-pass"]).optional(),
        completedDate: z.date().optional(),
        reportUrl: z.string().max(1024).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { id, ...data } = input;
      await db
        .update(complianceAudits)
        .set(data as any)
        .where(eq(complianceAudits.id, id));
      await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
      return { success: true };
    }),
});

// ─── FRAUD CONTROL PROCEDURES ────────────────────────────────────────────────

const fraudRouter = router({
  list: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    return db
      .select()
      .from(fraudControls)
      .orderBy(asc(fraudControls.requirement));
  }),

  upsert: adminProcedure
    .input(
      z.object({
        id: z.number().optional(),
        controlName: z.string().max(1024),
        requirement: z.string().max(1024).optional(),
        regulation: z.enum(["PSR", "PSD3", "Both"]).optional(),
        status: z.enum(["implemented", "in-progress", "gap", "not-applicable"]).optional(),
        owner: z.string().max(1024).optional(),
        targetDate: z.date().optional(),
        notes: z.string().max(100000).optional(),
        priority: z.enum(["critical", "high", "medium", "low"]).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { id, ...data } = input;
      if (id) {
        await db
          .update(fraudControls)
          .set(data as any)
          .where(eq(fraudControls.id, id));
        return { id };
      }
      const [result] = await db.insert(fraudControls).values(data as any);
      return { id: (result as any).insertId };
    }),

  getReadinessSummary: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return { total: 0, implemented: 0, inProgress: 0, gaps: 0, readinessPercent: 0 };
    const all = await db.select().from(fraudControls);
    const total = all.length;
    const implemented = all.filter((c) => c.status === "implemented").length;
    const inProgress = all.filter((c) => c.status === "in-progress").length;
    const gaps = all.filter((c) => c.status === "gap").length;
    const readinessPercent = total > 0 ? Math.round((implemented / total) * 100) : 0;
    return { total, implemented, inProgress, gaps, readinessPercent };
  }),
});

// ─── GDPR COLLABORATION PROCEDURES ──────────────────────────────────────────

const gdprCollabRouter = router({
  getStakeholders: protectedProcedure
    .input(z.object({ breachId: z.number() }))
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) return [];
      return db
        .select()
        .from(gdprBreachStakeholders)
        .where(eq(gdprBreachStakeholders.breachId, input.breachId))
        .orderBy(asc(gdprBreachStakeholders.assignedAt));
    }),

  addStakeholder: protectedProcedure
    .input(
      z.object({
        breachId: z.number(),
        name: z.string().max(512),
        email: z.string().max(320).optional(),
        department: z.string().max(1024).optional(),
        role: z.enum(["lead", "legal", "product", "tech", "risk", "compliance", "dpo", "observer"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [result] = await db.insert(gdprBreachStakeholders).values(input as any);
      return { id: (result as any).insertId };
    }),

  removeStakeholder: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await db
        .delete(gdprBreachStakeholders)
        .where(eq(gdprBreachStakeholders.id, input.id));
      await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
      return { success: true };
    }),

  getActions: protectedProcedure
    .input(z.object({ breachId: z.number() }))
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) return [];
      return db
        .select()
        .from(gdprBreachActions)
        .where(eq(gdprBreachActions.breachId, input.breachId))
        .orderBy(asc(gdprBreachActions.createdAt));
    }),

  addAction: protectedProcedure
    .input(
      z.object({
        breachId: z.number(),
        actionItem: z.string().max(1024),
        assignedTo: z.string().max(1024).optional(),
        status: z.enum(["open", "in-progress", "completed", "blocked"]).optional(),
        dueDate: z.date().optional(),
        notes: z.string().max(100000).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [result] = await db.insert(gdprBreachActions).values({
        ...input,
        createdBy: ctx.user.id,
      } as any);
      return { id: (result as any).insertId };
    }),

  updateAction: protectedProcedure
    .input(
      z.object({
        id: z.number(),
        status: z.enum(["open", "in-progress", "completed", "blocked"]).optional(),
        notes: z.string().max(100000).optional(),
        completedAt: z.date().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { id, ...data } = input;
      await db
        .update(gdprBreachActions)
        .set(data as any)
        .where(eq(gdprBreachActions.id, id));
      await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
      return { success: true };
    }),
});

// ─── SEED PROCEDURE ──────────────────────────────────────────────────────────

const seedRouter = router({
  seedAll: adminProcedure.mutation(async () => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

    // Check if already seeded
    const existing = await db.select().from(complianceFrameworks).limit(1);
    if (existing.length > 0) return { message: "Already seeded", count: 0 };

    const now = new Date();
    const frameworks = [
      { name: "Control Objectives for Information Technologies", acronym: "COBIT", description: "IT governance and management framework by ISACA", status: "active" as const, owner: "IT Governance", complianceScore: 72, color: "#3b82f6", nextReviewDate: new Date(now.getTime() + 90 * 86400000) },
      { name: "IT Infrastructure Library", acronym: "ITIL", description: "IT service management best practices framework", status: "active" as const, owner: "IT Operations", complianceScore: 85, color: "#8b5cf6", nextReviewDate: new Date(now.getTime() + 120 * 86400000) },
      { name: "ISO/IEC 27001", acronym: "ISO 27001", description: "International standard for information security management", status: "active" as const, owner: "Information Security", complianceScore: 78, color: "#10b981", nextReviewDate: new Date(now.getTime() + 60 * 86400000) },
      { name: "SOC 2 Type II", acronym: "SOC 2", description: "Service Organization Control 2 — Trust Services Criteria", status: "in-scope" as const, owner: "Compliance Team", complianceScore: 65, color: "#f59e0b", nextReviewDate: new Date(now.getTime() + 45 * 86400000) },
      { name: "NIST Cybersecurity Framework", acronym: "NIST CSF", description: "Voluntary framework for managing cybersecurity risk", status: "active" as const, owner: "Cyber Security", complianceScore: 81, color: "#ef4444", nextReviewDate: new Date(now.getTime() + 180 * 86400000) },
      { name: "Cloud Security Alliance CCM", acronym: "CSA CCM", description: "Cloud controls matrix for cloud security assurance", status: "in-scope" as const, owner: "Cloud Security", complianceScore: 58, color: "#06b6d4", nextReviewDate: new Date(now.getTime() + 90 * 86400000) },
      { name: "Committee of Sponsoring Organizations", acronym: "COSO", description: "Internal control and enterprise risk management framework", status: "active" as const, owner: "Risk & Compliance", complianceScore: 74, color: "#ec4899", nextReviewDate: new Date(now.getTime() + 150 * 86400000) },
      { name: "Digital Operational Resilience Act", acronym: "DORA", description: "EU regulation for digital operational resilience in financial services", status: "in-scope" as const, owner: "Compliance Team", complianceScore: 42, color: "#f97316", nextReviewDate: new Date(now.getTime() + 30 * 86400000) },
    ];

    for (const fw of frameworks) {
      await db.insert(complianceFrameworks).values(fw as any);
    }

    const fwRows = await db.select().from(complianceFrameworks);
    const fwMap = Object.fromEntries(fwRows.map((f) => [f.acronym, f.id]));

    const controls = [
      { controlRef: "ISO-A.5.1", title: "Policies for information security", frameworkTags: ["ISO 27001", "NIST CSF"], owner: "CISO", evidenceStatus: "met" as const, lineOfDefence: "2" as const },
      { controlRef: "ISO-A.6.1", title: "Internal organisation roles and responsibilities", frameworkTags: ["ISO 27001"], owner: "HR", evidenceStatus: "met" as const, lineOfDefence: "1" as const },
      { controlRef: "ISO-A.8.1", title: "Inventory of assets", frameworkTags: ["ISO 27001", "COBIT"], owner: "IT Operations", evidenceStatus: "partial" as const, lineOfDefence: "1" as const },
      { controlRef: "ISO-A.9.1", title: "Access control policy", frameworkTags: ["ISO 27001", "SOC 2"], owner: "IT Security", evidenceStatus: "met" as const, lineOfDefence: "1" as const },
      { controlRef: "ISO-A.12.1", title: "Operational procedures and responsibilities", frameworkTags: ["ISO 27001", "ITIL"], owner: "IT Operations", evidenceStatus: "met" as const, lineOfDefence: "1" as const },
      { controlRef: "ISO-A.12.6", title: "Management of technical vulnerabilities", frameworkTags: ["ISO 27001", "NIST CSF"], owner: "Cyber Security", evidenceStatus: "partial" as const, lineOfDefence: "2" as const },
      { controlRef: "ISO-A.16.1", title: "Management of information security incidents", frameworkTags: ["ISO 27001", "ITIL"], owner: "SOC Team", evidenceStatus: "met" as const, lineOfDefence: "1" as const },
      { controlRef: "ISO-A.18.1", title: "Compliance with legal and contractual requirements", frameworkTags: ["ISO 27001", "COSO"], owner: "Legal", evidenceStatus: "partial" as const, lineOfDefence: "2" as const },
      { controlRef: "NIST-ID.AM-1", title: "Physical devices and systems inventoried", frameworkTags: ["NIST CSF"], owner: "IT Operations", evidenceStatus: "met" as const, lineOfDefence: "1" as const },
      { controlRef: "NIST-PR.AC-1", title: "Identities and credentials managed", frameworkTags: ["NIST CSF", "SOC 2"], owner: "IT Security", evidenceStatus: "met" as const, lineOfDefence: "1" as const },
      { controlRef: "NIST-DE.CM-1", title: "Network monitoring for cybersecurity events", frameworkTags: ["NIST CSF"], owner: "SOC Team", evidenceStatus: "partial" as const, lineOfDefence: "1" as const },
      { controlRef: "NIST-RS.CO-1", title: "Personnel know their roles in incident response", frameworkTags: ["NIST CSF"], owner: "SOC Team", evidenceStatus: "met" as const, lineOfDefence: "1" as const },
      { controlRef: "SOC2-CC6.1", title: "Logical access security measures", frameworkTags: ["SOC 2"], owner: "IT Security", evidenceStatus: "met" as const, lineOfDefence: "1" as const },
      { controlRef: "SOC2-CC7.2", title: "System monitoring for anomalies", frameworkTags: ["SOC 2"], owner: "SOC Team", evidenceStatus: "partial" as const, lineOfDefence: "2" as const },
      { controlRef: "SOC2-CC9.1", title: "Risk mitigation activities", frameworkTags: ["SOC 2", "COSO"], owner: "Risk Team", evidenceStatus: "gap" as const, lineOfDefence: "2" as const },
      { controlRef: "DORA-Art5", title: "ICT risk management framework", frameworkTags: ["DORA"], owner: "IT Risk", evidenceStatus: "in-progress" as const, lineOfDefence: "2" as const },
      { controlRef: "DORA-Art9", title: "Protection and prevention of ICT systems", frameworkTags: ["DORA"], owner: "IT Security", evidenceStatus: "gap" as const, lineOfDefence: "1" as const },
      { controlRef: "DORA-Art17", title: "ICT-related incident management process", frameworkTags: ["DORA"], owner: "SOC Team", evidenceStatus: "partial" as const, lineOfDefence: "1" as const },
      { controlRef: "DORA-Art24", title: "Digital operational resilience testing", frameworkTags: ["DORA"], owner: "IT Risk", evidenceStatus: "gap" as const, lineOfDefence: "3" as const },
      { controlRef: "COBIT-APO12", title: "Manage risk", frameworkTags: ["COBIT", "COSO"], owner: "Risk Team", evidenceStatus: "partial" as const, lineOfDefence: "2" as const },
      { controlRef: "COBIT-DSS05", title: "Manage security services", frameworkTags: ["COBIT"], owner: "IT Security", evidenceStatus: "met" as const, lineOfDefence: "1" as const },
      { controlRef: "COBIT-MEA03", title: "Manage compliance with external requirements", frameworkTags: ["COBIT", "COSO"], owner: "Compliance Team", evidenceStatus: "partial" as const, lineOfDefence: "2" as const },
      { controlRef: "CSA-IAM-01", title: "Identity and access management policy", frameworkTags: ["CSA CCM", "ISO 27001"], owner: "IT Security", evidenceStatus: "met" as const, lineOfDefence: "1" as const },
      { controlRef: "CSA-DSI-01", title: "Data security and information lifecycle management", frameworkTags: ["CSA CCM"], owner: "Data Team", evidenceStatus: "gap" as const, lineOfDefence: "2" as const },
      { controlRef: "CSA-BCR-01", title: "Business continuity planning", frameworkTags: ["CSA CCM", "ISO 27001"], owner: "IT Operations", evidenceStatus: "partial" as const, lineOfDefence: "2" as const },
      { controlRef: "COSO-IC-1", title: "Control environment — tone at the top", frameworkTags: ["COSO"], owner: "Executive Team", evidenceStatus: "met" as const, lineOfDefence: "3" as const },
      { controlRef: "COSO-RA-1", title: "Risk assessment process", frameworkTags: ["COSO", "COBIT"], owner: "Risk Team", evidenceStatus: "partial" as const, lineOfDefence: "2" as const },
      { controlRef: "COSO-MA-1", title: "Monitoring activities — ongoing evaluations", frameworkTags: ["COSO"], owner: "Internal Audit", evidenceStatus: "met" as const, lineOfDefence: "3" as const },
    ];

    for (const ctrl of controls) {
      await db.insert(complianceControls).values({
        ...ctrl,
        frameworkIds: [],
        linkedCaseIds: [],
      } as any);
    }

    // Seed fraud controls
    const fraudData = [
      { controlName: "Strong Customer Authentication (SCA) implementation", requirement: "PSR Article 4", regulation: "PSR" as const, status: "implemented" as const, owner: "Product Security", priority: "critical" as const },
      { controlName: "Transaction monitoring for authorised push payment fraud", requirement: "PSR Article 7", regulation: "PSR" as const, status: "implemented" as const, owner: "Fraud Operations", priority: "critical" as const },
      { controlName: "Consumer reimbursement process for APP fraud", requirement: "PSR Article 9", regulation: "PSR" as const, status: "in-progress" as const, owner: "Compliance Team", priority: "critical" as const },
      { controlName: "Confirmation of Payee (CoP) integration", requirement: "PSR Article 11", regulation: "PSR" as const, status: "implemented" as const, owner: "Payments Team", priority: "high" as const },
      { controlName: "Fraud reporting to PSR within 24 hours", requirement: "PSR Article 15", regulation: "PSR" as const, status: "in-progress" as const, owner: "Compliance Team", priority: "high" as const },
      { controlName: "Open banking fraud controls and liability framework", requirement: "PSD3 Article 12", regulation: "PSD3" as const, status: "gap" as const, owner: "Product Team", priority: "critical" as const, targetDate: new Date(now.getTime() + 180 * 86400000) },
      { controlName: "Enhanced due diligence for high-risk payment corridors", requirement: "PSD3 Article 18", regulation: "PSD3" as const, status: "in-progress" as const, owner: "Risk Team", priority: "high" as const },
      { controlName: "Real-time fraud scoring on all payment initiation", requirement: "Both", regulation: "Both" as const, status: "implemented" as const, owner: "Fraud Operations", priority: "critical" as const },
      { controlName: "Mule account detection and reporting", requirement: "Both", regulation: "Both" as const, status: "in-progress" as const, owner: "Fraud Operations", priority: "high" as const },
      { controlName: "Annual fraud control framework review and board sign-off", requirement: "Both", regulation: "Both" as const, status: "gap" as const, owner: "Risk & Compliance", priority: "medium" as const, targetDate: new Date(now.getTime() + 90 * 86400000) },
    ];

    for (const fc of fraudData) {
      await db.insert(fraudControls).values(fc as any);
    }

    // Seed audit schedule
    const fwIds = fwRows.map((f) => f.id);
    if (fwIds.length >= 4) {
      const audits = [
        { frameworkId: fwMap["ISO 27001"], title: "ISO 27001 Annual Surveillance Audit", auditor: "BSI Group", status: "completed" as const, scheduledDate: new Date(now.getTime() - 30 * 86400000), completedDate: new Date(now.getTime() - 25 * 86400000), overallResult: "conditional-pass" as const, scope: "Annex A controls A.5 through A.18" },
        { frameworkId: fwMap["SOC 2"], title: "SOC 2 Type II Readiness Assessment", auditor: "Deloitte", status: "in-progress" as const, scheduledDate: new Date(now.getTime() - 7 * 86400000), scope: "Trust Services Criteria: Security, Availability, Confidentiality" },
        { frameworkId: fwMap["DORA"], title: "DORA Gap Analysis", auditor: "Internal Audit", status: "scheduled" as const, scheduledDate: new Date(now.getTime() + 14 * 86400000), scope: "DORA Articles 5-30 — ICT risk, incident management, resilience testing" },
        { frameworkId: fwMap["NIST CSF"], title: "NIST CSF Maturity Assessment", auditor: "Internal Audit", status: "scheduled" as const, scheduledDate: new Date(now.getTime() + 45 * 86400000), scope: "Identify, Protect, Detect, Respond, Recover functions" },
        { frameworkId: fwMap["COBIT"], title: "COBIT IT Governance Review", auditor: "PwC", status: "scheduled" as const, scheduledDate: new Date(now.getTime() + 90 * 86400000), scope: "APO, DSS, MEA domains" },
      ];
      for (const audit of audits) {
        await db.insert(complianceAudits).values({ ...audit, findings: [] } as any);
      }
    }

    // No cache invalidation needed — seed is a one-time admin operation
    return { message: "Seeded successfully", count: frameworks.length };
  }),
});

// ─── EXPORT ──────────────────────────────────────────────────────────────────

export const complianceRouter = router({
  frameworks: frameworkRouter,
  controls: controlRouter,
  audits: auditRouter,
  fraud: fraudRouter,
  gdprCollab: gdprCollabRouter,
  seed: seedRouter,
});
