import { z } from "zod";
import { eq, desc, and, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { projects, projectTasks } from "../../drizzle/schema";

// ─── OPERATIONAL TEMPLATES ───────────────────────────────────────────────────
// Each template defines the default task checklist for a project category.
// When a project is created from CMS or manually, these tasks auto-populate.

const PROJECT_TEMPLATES: Record<string, {
  label: string;
  category: string;
  sections: { section: string; tasks: string[] }[];
}> = {
  // ── T&D ──────────────────────────────────────────────────────────────────
  td_weekly_recap: {
    label: "T&D Weekly Recap",
    category: "t_and_d",
    sections: [
      { section: "Data Collection", tasks: [
        "Collect task completion data from all coordinators",
        "Gather hours logged for the week",
        "Review overdue tasks and escalations",
        "Check QC status updates",
      ]},
      { section: "Report Drafting", tasks: [
        "Generate weekly recap summary",
        "Compile coordinator performance highlights",
        "Document blockers and risks",
        "Draft recommendations for next week",
      ]},
      { section: "Review & Distribution", tasks: [
        "Peer review the recap document",
        "Manager sign-off",
        "Export to Google Slides",
        "Distribute to stakeholders",
      ]},
    ],
  },
  td_onboarding: {
    label: "T&D New Starter Onboarding",
    category: "t_and_d",
    sections: [
      { section: "Pre-Arrival", tasks: [
        "Set up system accounts and access",
        "Prepare onboarding pack and reading materials",
        "Assign mentor/buddy",
        "Schedule induction meetings",
      ]},
      { section: "Week 1", tasks: [
        "Platform walkthrough and tool training",
        "SOP and WI review session",
        "Shadow experienced analyst on live case",
        "Complete compliance e-learning modules",
      ]},
      { section: "Week 2-4", tasks: [
        "Supervised casework with mentor review",
        "QC assessment on first 3 cases",
        "Feedback session with manager",
        "Sign off competency checklist",
      ]},
    ],
  },
  td_training_programme: {
    label: "T&D Training Programme",
    category: "t_and_d",
    sections: [
      { section: "Planning", tasks: [
        "Identify training needs and skill gaps",
        "Define learning objectives",
        "Select training materials and resources",
        "Schedule training sessions",
      ]},
      { section: "Delivery", tasks: [
        "Deliver training sessions",
        "Provide hands-on exercises",
        "Collect participant feedback",
        "Assess participant understanding",
      ]},
      { section: "Follow-up", tasks: [
        "Review training effectiveness",
        "Update training materials based on feedback",
        "Document lessons learned",
        "Plan refresher sessions if needed",
      ]},
    ],
  },

  // ── AUDITS ───────────────────────────────────────────────────────────────
  internal_audit: {
    label: "Internal Audit Cycle",
    category: "audits",
    sections: [
      { section: "Planning", tasks: [
        "Define audit scope and objectives",
        "Identify key controls and risk areas",
        "Prepare audit plan and timeline",
        "Notify auditees and schedule interviews",
      ]},
      { section: "Fieldwork", tasks: [
        "Gather and review documentation",
        "Conduct interviews with process owners",
        "Test control effectiveness",
        "Document findings and evidence",
      ]},
      { section: "Reporting", tasks: [
        "Draft audit report with findings",
        "Rate findings by severity (Critical/High/Medium/Low)",
        "Agree corrective actions with auditees",
        "Present findings to management",
      ]},
      { section: "Follow-up", tasks: [
        "Track corrective action implementation",
        "Verify remediation evidence",
        "Close findings when resolved",
        "Update audit register",
      ]},
    ],
  },
  iso_audit: {
    label: "ISO Compliance Audit",
    category: "audits",
    sections: [
      { section: "Preparation", tasks: [
        "Review previous audit findings and CARs",
        "Update document control register",
        "Verify policy and procedure currency",
        "Prepare evidence packs for each control",
      ]},
      { section: "Stage 1 - Documentation", tasks: [
        "Submit management system documentation",
        "Address auditor document review queries",
        "Confirm readiness for Stage 2",
      ]},
      { section: "Stage 2 - On-site", tasks: [
        "Opening meeting with auditor",
        "Facilitate control walkthroughs",
        "Provide evidence for sampled controls",
        "Closing meeting and preliminary findings",
      ]},
      { section: "Post-Audit", tasks: [
        "Receive formal audit report",
        "Raise CARs for non-conformities",
        "Implement corrective actions",
        "Submit evidence of closure to auditor",
      ]},
    ],
  },
  supplier_audit: {
    label: "Supplier / Vendor Audit",
    category: "audits",
    sections: [
      { section: "Pre-Audit", tasks: [
        "Review supplier contract and SLAs",
        "Send pre-audit questionnaire",
        "Analyse questionnaire responses",
        "Schedule on-site or remote audit",
      ]},
      { section: "Audit Execution", tasks: [
        "Assess information security controls",
        "Review data handling and privacy practices",
        "Evaluate business continuity arrangements",
        "Check regulatory compliance evidence",
      ]},
      { section: "Reporting & Actions", tasks: [
        "Draft supplier audit report",
        "Agree remediation plan with supplier",
        "Set follow-up review date",
        "Update supplier risk register",
      ]},
    ],
  },

  // ── REVIEWS ──────────────────────────────────────────────────────────────
  quality_review: {
    label: "Quality Control Review",
    category: "reviews",
    sections: [
      { section: "Sample Selection", tasks: [
        "Select sample of completed reports/cases",
        "Define QC criteria and scoring rubric",
        "Assign reviewers to samples",
      ]},
      { section: "Review Execution", tasks: [
        "Review accuracy of findings",
        "Check report formatting and structure",
        "Verify source citations and evidence",
        "Score against QC rubric",
      ]},
      { section: "Feedback & Actions", tasks: [
        "Compile QC results and trends",
        "Provide individual feedback to analysts",
        "Identify training needs from QC gaps",
        "Update QC dashboard metrics",
      ]},
    ],
  },
  process_review: {
    label: "Process Review",
    category: "reviews",
    sections: [
      { section: "Scoping", tasks: [
        "Identify process to review",
        "Map current process flow (as-is)",
        "Gather stakeholder input",
        "Define review criteria",
      ]},
      { section: "Analysis", tasks: [
        "Identify bottlenecks and inefficiencies",
        "Benchmark against best practices",
        "Assess compliance with SOPs",
        "Document improvement opportunities",
      ]},
      { section: "Recommendations", tasks: [
        "Draft to-be process flow",
        "Propose changes with impact assessment",
        "Get stakeholder sign-off",
        "Create implementation plan",
      ]},
    ],
  },
  performance_review: {
    label: "Team Performance Review",
    category: "reviews",
    sections: [
      { section: "Preparation", tasks: [
        "Gather KPI data for review period",
        "Collect 360 feedback from peers",
        "Review previous objectives and targets",
        "Prepare individual review documents",
      ]},
      { section: "Review Meetings", tasks: [
        "Conduct 1:1 review meetings",
        "Discuss achievements and areas for development",
        "Set new objectives for next period",
        "Agree development plan",
      ]},
      { section: "Documentation", tasks: [
        "Finalise review records",
        "Submit to HR / management system",
        "Schedule follow-up check-ins",
        "Update team development tracker",
      ]},
    ],
  },

  // ── SOPs ─────────────────────────────────────────────────────────────────
  sop_creation: {
    label: "SOP Creation / Update",
    category: "sops",
    sections: [
      { section: "Drafting", tasks: [
        "Identify process owner and SME",
        "Document step-by-step procedure",
        "Add screenshots and examples",
        "Include compliance references",
      ]},
      { section: "Review", tasks: [
        "Peer review for accuracy",
        "Manager review and approval",
        "Compliance team sign-off (if applicable)",
        "Version control and document numbering",
      ]},
      { section: "Publication", tasks: [
        "Upload to SOP repository",
        "Notify affected team members",
        "Schedule awareness training if needed",
        "Set next review date",
      ]},
    ],
  },

  // ── PROCESS IMPROVEMENTS ─────────────────────────────────────────────────
  process_improvement: {
    label: "Process Improvement Initiative",
    category: "process_improvements",
    sections: [
      { section: "Discovery", tasks: [
        "Define problem statement",
        "Gather data and metrics on current state",
        "Identify root causes",
        "Benchmark against industry standards",
      ]},
      { section: "Design", tasks: [
        "Propose solution options",
        "Assess feasibility and impact",
        "Select preferred solution",
        "Create implementation plan",
      ]},
      { section: "Implementation", tasks: [
        "Execute changes",
        "Train affected staff",
        "Monitor initial results",
        "Adjust based on feedback",
      ]},
      { section: "Closure", tasks: [
        "Measure improvement against baseline",
        "Document lessons learned",
        "Update SOPs and WIs",
        "Present results to management",
      ]},
    ],
  },

  // ── COMPLIANCE ───────────────────────────────────────────────────────────
  compliance_assessment: {
    label: "Compliance Assessment",
    category: "compliance",
    sections: [
      { section: "Scoping", tasks: [
        "Identify applicable regulations and standards",
        "Map controls to regulatory requirements",
        "Define assessment methodology",
        "Schedule assessment activities",
      ]},
      { section: "Assessment", tasks: [
        "Review policy and procedure documentation",
        "Test control implementation",
        "Interview process owners",
        "Document compliance gaps",
      ]},
      { section: "Remediation", tasks: [
        "Prioritise gaps by risk level",
        "Assign remediation owners",
        "Track remediation progress",
        "Verify closure evidence",
      ]},
    ],
  },

  // ── TRAINING ─────────────────────────────────────────────────────────────
  training_delivery: {
    label: "Training Session Delivery",
    category: "training",
    sections: [
      { section: "Preparation", tasks: [
        "Define learning objectives",
        "Prepare training materials and slides",
        "Set up training environment / sandbox",
        "Send calendar invites to participants",
      ]},
      { section: "Delivery", tasks: [
        "Deliver training session",
        "Facilitate hands-on exercises",
        "Answer participant questions",
        "Collect attendance records",
      ]},
      { section: "Post-Training", tasks: [
        "Distribute training materials",
        "Collect feedback surveys",
        "Assess participant competency",
        "Update training records",
      ]},
    ],
  },
};

// Map CMS serviceType values to project categories
const SERVICE_TYPE_TO_CATEGORY: Record<string, string> = {
  "T&D": "t_and_d",
  "TD": "t_and_d",
  "Audit": "audits",
  "ISO": "audits",
  "Review": "reviews",
  "QC": "reviews",
  "SOP": "sops",
  "Process": "process_improvements",
  "Compliance": "compliance",
  "Training": "training",
};

// ─── ROUTER ──────────────────────────────────────────────────────────────────

export const projectsRouter = router({
  // List all projects with optional filters
  list: protectedProcedure
    .input(z.object({
      category: z.string().optional(),
      status: z.string().optional(),
    }).optional())
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      const rows = await db.select().from(projects).orderBy(desc(projects.updatedAt));
      let filtered = rows;
      if (input?.category) filtered = filtered.filter(r => r.category === input.category);
      if (input?.status) filtered = filtered.filter(r => r.status === input.status);
      return filtered;
    }),

  // Get single project with tasks
  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const [project] = await db.select().from(projects).where(eq(projects.id, input.id)).limit(1);
      if (!project) throw new TRPCError({ code: "NOT_FOUND", message: "Project not found" });
      const tasks = await db.select().from(projectTasks)
        .where(eq(projectTasks.projectId, input.id))
        .orderBy(projectTasks.sortOrder);
      return { ...project, tasks };
    }),

  // Create project (manual or from CMS)
  create: protectedProcedure
    .input(z.object({
      title: z.string().min(1),
      category: z.enum(["t_and_d", "audits", "reviews", "sops", "process_improvements", "compliance", "training", "other"]),
      description: z.string().optional(),
      priority: z.enum(["low", "medium", "high", "critical"]).optional(),
      owner: z.string().optional(),
      ownerEmail: z.string().optional(),
      dueDate: z.string().optional(),
      startDate: z.string().optional(),
      templateKey: z.string().optional(),
      // CMS integration fields
      caseId: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      // Generate project ref
      const [countResult] = await db.select({ count: sql<number>`COUNT(*)` }).from(projects);
      const nextNum = (countResult?.count ?? 0) + 1;
      const projectRef = `PRJ-${String(nextNum).padStart(4, "0")}`;

      const [inserted] = await db.insert(projects).values({
        projectRef,
        title: input.title,
        category: input.category as any,
        description: input.description,
        priority: (input.priority ?? "medium") as any,
        owner: input.owner,
        ownerEmail: input.ownerEmail,
        dueDate: input.dueDate,
        startDate: input.startDate,
        templateKey: input.templateKey,
        createdBy: ctx.user?.id,
      }).$returningId();

      const projectId = inserted.id;

      // Auto-populate tasks from template if provided
      if (input.templateKey && PROJECT_TEMPLATES[input.templateKey]) {
        const tmpl = PROJECT_TEMPLATES[input.templateKey];
        let sortOrder = 0;
        for (const sec of tmpl.sections) {
          for (const taskTitle of sec.tasks) {
            await db.insert(projectTasks).values({
              projectId,
              title: taskTitle,
              section: sec.section,
              sortOrder: sortOrder++,
            });
          }
        }
      }

      // Link to CMS case if provided
      if (input.caseId) {
        const { cases } = await import("../../drizzle/schema");
        await db.update(cases).set({ linkedProjectId: projectId }).where(eq(cases.id, input.caseId));
      }

      return { id: projectId, projectRef };
    }),

  // Update project metadata
  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      title: z.string().optional(),
      description: z.string().optional(),
      status: z.enum(["backlog", "in_progress", "review", "completed", "archived"]).optional(),
      priority: z.enum(["low", "medium", "high", "critical"]).optional(),
      owner: z.string().optional(),
      ownerEmail: z.string().optional(),
      dueDate: z.string().optional(),
      startDate: z.string().optional(),
      notes: z.string().optional(),
      category: z.enum(["t_and_d", "audits", "reviews", "sops", "process_improvements", "compliance", "training", "other"]).optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { id, ...updates } = input;
      await db.update(projects).set(updates).where(eq(projects.id, id));
      const [row] = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
      return row;
    }),

  // Delete project
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await db.delete(projectTasks).where(eq(projectTasks.projectId, input.id));
      await db.delete(projects).where(eq(projects.id, input.id));
      return { success: true };
    }),

  // ── Task operations ────────────────────────────────────────────────────

  listTasks: protectedProcedure
    .input(z.object({ projectId: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];
      return db.select().from(projectTasks)
        .where(eq(projectTasks.projectId, input.projectId))
        .orderBy(projectTasks.sortOrder);
    }),

  addTask: protectedProcedure
    .input(z.object({
      projectId: z.number(),
      title: z.string().min(1),
      description: z.string().optional(),
      section: z.string().optional(),
      assignee: z.string().optional(),
      dueDate: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      // Get max sort order
      const [maxRow] = await db.select({ max: sql<number>`COALESCE(MAX(sortOrder), 0)` })
        .from(projectTasks).where(eq(projectTasks.projectId, input.projectId));
      const nextOrder = (maxRow?.max ?? 0) + 1;
      const [inserted] = await db.insert(projectTasks).values({
        ...input,
        sortOrder: nextOrder,
      }).$returningId();
      return { id: inserted.id };
    }),

  updateTask: protectedProcedure
    .input(z.object({
      id: z.number(),
      title: z.string().optional(),
      description: z.string().optional(),
      completed: z.boolean().optional(),
      section: z.string().optional(),
      assignee: z.string().optional(),
      dueDate: z.string().optional(),
      sortOrder: z.number().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { id, ...updates } = input;
      await db.update(projectTasks).set(updates).where(eq(projectTasks.id, id));
      return { success: true };
    }),

  deleteTask: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await db.delete(projectTasks).where(eq(projectTasks.id, input.id));
      return { success: true };
    }),

  toggleTask: protectedProcedure
    .input(z.object({ id: z.number(), completed: z.boolean() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await db.update(projectTasks).set({ completed: input.completed }).where(eq(projectTasks.id, input.id));
      return { success: true };
    }),

  // ── Templates ──────────────────────────────────────────────────────────

  getTemplates: publicProcedure
    .input(z.object({ category: z.string().optional() }).optional())
    .query(({ input }) => {
      const entries = Object.entries(PROJECT_TEMPLATES).map(([key, tmpl]) => ({
        key,
        label: tmpl.label,
        category: tmpl.category,
        taskCount: tmpl.sections.reduce((sum, s) => sum + s.tasks.length, 0),
        sections: tmpl.sections.map(s => ({ section: s.section, taskCount: s.tasks.length })),
      }));
      if (input?.category) return entries.filter(e => e.category === input.category);
      return entries;
    }),

  // ── CMS Integration helper ────────────────────────────────────────────

  getCategoryForServiceType: publicProcedure
    .input(z.object({ serviceType: z.string() }))
    .query(({ input }) => {
      const cat = SERVICE_TYPE_TO_CATEGORY[input.serviceType] ?? "other";
      const templates = Object.entries(PROJECT_TEMPLATES)
        .filter(([, t]) => t.category === cat)
        .map(([key, t]) => ({ key, label: t.label }));
      return { category: cat, templates };
    }),

  // ── Summary Report ────────────────────────────────────────────────────
  getSummaryReport: protectedProcedure
    .query(async () => {
      const db = await getDb();
      if (!db) return { projects: [], tasks: [], stats: { total: 0, backlog: 0, inProgress: 0, review: 0, completed: 0, overdue: 0, completionRate: 0 }, byCategory: [] as { category: string; total: number; backlog: number; inProgress: number; review: number; completed: number; overdue: number }[], byOwner: [] as { owner: string; active: number; completed: number; overdue: number; categories: string[] }[], generatedAt: new Date().toISOString() };
      const allProjects = await db.select().from(projects).orderBy(desc(projects.createdAt));
      const allTasks = await db.select().from(projectTasks);
      const today = new Date().toISOString().split("T")[0];
      let backlog = 0, inProgress = 0, review = 0, completed = 0, overdue = 0;
      const catMap: Record<string, { total: number; backlog: number; inProgress: number; review: number; completed: number; overdue: number }> = {};
      const ownerMap: Record<string, { active: number; completed: number; overdue: number; categories: Set<string> }> = {};
      for (const p of allProjects) {
        const isOverdue = p.dueDate && p.dueDate < today && p.status !== "completed" && p.status !== "archived";
        if (p.status === "backlog") backlog++;
        else if (p.status === "in_progress") inProgress++;
        else if (p.status === "review") review++;
        else if (p.status === "completed" || p.status === "archived") completed++;
        if (isOverdue) overdue++;
        // Category breakdown
        if (!catMap[p.category]) catMap[p.category] = { total: 0, backlog: 0, inProgress: 0, review: 0, completed: 0, overdue: 0 };
        catMap[p.category].total++;
        if (p.status === "backlog") catMap[p.category].backlog++;
        else if (p.status === "in_progress") catMap[p.category].inProgress++;
        else if (p.status === "review") catMap[p.category].review++;
        else if (p.status === "completed" || p.status === "archived") catMap[p.category].completed++;
        if (isOverdue) catMap[p.category].overdue++;
        // Owner breakdown
        const owner = p.assignee || "Unassigned";
        if (!ownerMap[owner]) ownerMap[owner] = { active: 0, completed: 0, overdue: 0, categories: new Set() };
        ownerMap[owner].categories.add(p.category);
        if (p.status === "completed" || p.status === "archived") ownerMap[owner].completed++;
        else ownerMap[owner].active++;
        if (isOverdue) ownerMap[owner].overdue++;
      }
      const total = allProjects.length;
      return {
        projects: allProjects,
        tasks: allTasks,
        stats: { total, backlog, inProgress, review, completed, overdue, completionRate: total > 0 ? Math.round((completed / total) * 100) : 0 },
        byCategory: Object.entries(catMap).map(([category, data]) => ({ category, ...data })),
        byOwner: Object.entries(ownerMap).map(([owner, data]) => ({ owner, active: data.active, completed: data.completed, overdue: data.overdue, categories: Array.from(data.categories) })),
        generatedAt: new Date().toISOString(),
      };
    }),

  // Stats for dashboard
  getStats: protectedProcedure
    .query(async () => {
      const db = await getDb();
      if (!db) return { total: 0, backlog: 0, inProgress: 0, review: 0, completed: 0, byCategory: {} };
      const rows = await db.select().from(projects);
      const byCategory: Record<string, number> = {};
      let backlog = 0, inProgress = 0, review = 0, completed = 0;
      for (const r of rows) {
        if (r.status === "backlog") backlog++;
        else if (r.status === "in_progress") inProgress++;
        else if (r.status === "review") review++;
        else if (r.status === "completed" || r.status === "archived") completed++;
        byCategory[r.category] = (byCategory[r.category] ?? 0) + 1;
      }
      return { total: rows.length, backlog, inProgress, review, completed, byCategory };
    }),
});
