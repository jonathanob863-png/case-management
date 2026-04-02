import { protectedProcedure, router } from "../_core/trpc";
import { z } from "zod";
import { getDb } from "../db";
import { invokeLLM } from "../_core/llm";
import { sendWorkspaceNotification } from "./workspaceIntegrations";

// ─── Service type catalogue ────────────────────────────────────────────────────
export const SERVICE_TYPES = [
  { value: "monitoring_individual",  label: "Subject Monitoring — Individual",    category: "Monitoring",   requiresSubject: true,  caseType: true  },
  { value: "monitoring_incident",    label: "Incident Monitoring",                category: "Monitoring",   requiresSubject: false, caseType: true  },
  { value: "orp",                    label: "Online Risk Profile (ORP)",          category: "Reports",      requiresSubject: true,  caseType: true  },
  { value: "ir",                     label: "Investigation Report (IR)",          category: "Reports",      requiresSubject: true,  caseType: true  },
  { value: "ddrs",                   label: "Due Diligence Research Summary",     category: "Reports",      requiresSubject: true,  caseType: true  },
  { value: "ra",                     label: "Risk Assessment (ERA/TRA)",          category: "Reports",      requiresSubject: false, caseType: true  },
  { value: "fincrime",               label: "Financial Crime Investigation",      category: "Reports",      requiresSubject: true,  caseType: true  },
  { value: "crypto",                 label: "Crypto Investigation",               category: "Reports",      requiresSubject: true,  caseType: true  },
  { value: "location_monitor",       label: "Location / Personnel Monitoring",   category: "Monitoring",   requiresSubject: false, caseType: false },
  { value: "gdpr_dsar",              label: "GDPR Data Subject Access Request",  category: "Compliance",   requiresSubject: true,  caseType: false },
  { value: "gdpr_erasure",           label: "GDPR Right to Erasure",             category: "Compliance",   requiresSubject: true,  caseType: false },
  { value: "other",                  label: "Other / Ad-hoc Request",            category: "Other",        requiresSubject: false, caseType: true  },
];

// GDPR lawful bases
export const LAWFUL_BASES = [
  { value: "legitimate_interest",  label: "Legitimate Interest" },
  { value: "legal_obligation",     label: "Legal Obligation" },
  { value: "vital_interests",      label: "Vital Interests" },
  { value: "public_task",          label: "Public Task" },
  { value: "consent",              label: "Consent" },
  { value: "contract",             label: "Contract" },
];

// Regional retention defaults (days)
const RETENTION_DEFAULTS: Record<string, number> = {
  "EU/EEA": 90, "UK": 90, "US": 180, "APAC": 90, "LATAM": 90, "MENA": 90, "Africa": 90, "Global": 90,
};

export const serviceRequestsRouter = router({
  // ─── List requests (with status filter) ──────────────────────────────────
  list: protectedProcedure
    .input(z.object({
      status: z.string().optional(),
      requestType: z.string().optional(),
      limit: z.number().default(50),
    }))
    .query(async ({ input }) => {
      const db = getDb();
      let sql = `SELECT * FROM service_requests WHERE 1=1`;
      const params: any[] = [];
      if (input.status) { sql += ` AND status = ?`; params.push(input.status); }
      if (input.requestType) { sql += ` AND requestType = ?`; params.push(input.requestType); }
      sql += ` ORDER BY createdAt DESC LIMIT ?`;
      params.push(input.limit);
      const [rows] = await (db as any).execute(sql, params) as [any[], any];
      return rows.map((r: any) => ({
        ...r,
        requestDetails: r.requestDetails ? (typeof r.requestDetails === "string" ? JSON.parse(r.requestDetails) : r.requestDetails) : {},
      }));
    }),

  // ─── Get single request with comments ────────────────────────────────────
  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = getDb();
      const [[row]] = await (db as any).execute(`SELECT * FROM service_requests WHERE id = ?`, [input.id]) as [any[], any];
      if (!row) return null;
      const [comments] = await (db as any).execute(
        `SELECT * FROM service_request_comments WHERE requestId = ? ORDER BY createdAt ASC`,
        [input.id]
      ) as [any[], any];
      return {
        ...row,
        requestDetails: row.requestDetails ? (typeof row.requestDetails === "string" ? JSON.parse(row.requestDetails) : row.requestDetails) : {},
        comments,
      };
    }),

  // ─── Get service type catalogue ───────────────────────────────────────────
  getServiceTypes: protectedProcedure.query(() => SERVICE_TYPES),

  // ─── Get GDPR lawful bases + retention defaults ───────────────────────────
  getGdprOptions: protectedProcedure
    .input(z.object({ region: z.string().optional() }))
    .query(({ input }) => ({
      lawfulBases: LAWFUL_BASES,
      retentionDays: RETENTION_DEFAULTS[input.region || "Global"] ?? 90,
    })),

  // ─── Auto-assign suggestion ───────────────────────────────────────────────
  getAutoAssignSuggestion: protectedProcedure
    .input(z.object({
      requestType: z.string(),
      subjectRegion: z.string().optional(),
    }))
    .query(async ({ input }) => {
      const db = getDb();
      // Get current week start
      const now = new Date();
      const day = now.getDay();
      const diff = (day === 0 ? -6 : 1 - day);
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() + diff);
      const weekStartStr = weekStart.toISOString().slice(0, 10);

      // Get analysts on shift this week (from schedule_entries)
      const [onShift] = await (db as any).execute(
        `SELECT DISTINCT analyst_name, region FROM schedule_entries 
         WHERE week_start = ? AND shift_type NOT IN ('PTO','LOA','Training')
         ORDER BY analyst_name`,
        [weekStartStr]
      ) as [any[], any];

      // Get capacity data for current week
      const [capacity] = await (db as any).execute(
        `SELECT analystName, region, availableHours, loggedHours,
          ROUND((loggedHours / NULLIF(availableHours, 0)) * 100, 1) as utilizationPct
         FROM analyst_capacity WHERE weekStart = ?
         ORDER BY utilizationPct ASC`,
        [weekStartStr]
      ) as [any[], any];

      // Filter by region if provided
      const regionFilter = input.subjectRegion;
      let candidates = capacity.filter((c: any) => {
        const isOnShift = onShift.some((s: any) => s.analyst_name === c.analystName);
        const regionMatch = !regionFilter || c.region === regionFilter || c.region === "Global";
        return isOnShift && regionMatch;
      });

      // Fall back to any on-shift analyst if no region match
      if (candidates.length === 0) {
        candidates = capacity.filter((c: any) =>
          onShift.some((s: any) => s.analyst_name === c.analystName)
        );
      }

      // Fall back to any analyst with capacity data
      if (candidates.length === 0) candidates = capacity;

      if (candidates.length === 0) {
        return { analyst: null, reason: "No analysts with capacity data found for this week." };
      }

      const best = candidates[0];
      const reason = `${best.analystName} has the lowest utilisation this week (${best.utilizationPct ?? 0}% of ${best.availableHours ?? 0}h available)${regionFilter ? ` and is assigned to the ${regionFilter} region` : ""}.`;

      return {
        analyst: {
          name: best.analystName,
          region: best.region,
          utilizationPct: best.utilizationPct ?? 0,
          availableHours: best.availableHours ?? 0,
          loggedHours: best.loggedHours ?? 0,
        },
        reason,
        allCandidates: candidates.slice(0, 5).map((c: any) => ({
          name: c.analystName,
          region: c.region,
          utilizationPct: c.utilizationPct ?? 0,
          availableHours: c.availableHours ?? 0,
        })),
      };
    }),

  // ─── Create new service request ───────────────────────────────────────────
  create: protectedProcedure
    .input(z.object({
      requestType: z.string(),
      subjectName: z.string().optional(),
      subjectType: z.string().optional(),
      subjectNationality: z.string().optional(),
      subjectRegion: z.string().optional(),
      requestDetails: z.record(z.string(), z.any()).optional(),
      requesterName: z.string(),
      requesterEmail: z.string(),
      requesterTeam: z.string().optional(),
      gdprLawfulBasis: z.string().optional(),
      gdprPurpose: z.string().optional(),
      gdprRetentionDays: z.number().optional(),
      gdprConfirmed: z.boolean().default(false),
      assignedAnalystName: z.string().optional(),
      assignedReason: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const serviceType = SERVICE_TYPES.find(s => s.value === input.requestType);
      const requiresGdpr = serviceType?.requiresSubject ?? false;
      const status = requiresGdpr && !input.gdprConfirmed ? "pending_gdpr" : "pending_approval";

      const [result] = await (db as any).execute(
        `INSERT INTO service_requests 
          (requestType, subjectName, subjectType, subjectNationality, subjectRegion,
           requestDetails, requesterName, requesterEmail, requesterTeam,
           gdprLawfulBasis, gdprPurpose, gdprRetentionDays, gdprConfirmed,
           assignedAnalystName, assignedReason, status)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          input.requestType,
          input.subjectName || null,
          input.subjectType || null,
          input.subjectNationality || null,
          input.subjectRegion || null,
          JSON.stringify(input.requestDetails || {}),
          input.requesterName,
          input.requesterEmail,
          input.requesterTeam || null,
          input.gdprLawfulBasis || null,
          input.gdprPurpose || null,
          input.gdprRetentionDays || null,
          input.gdprConfirmed ? 1 : 0,
          input.assignedAnalystName || null,
          input.assignedReason || null,
          status,
        ]
      ) as [any, any];

      const newId = result.insertId;

      // Notify workspace integrations
      try {
        await sendWorkspaceNotification("new_case", `New Service Request — ${serviceType?.label || input.requestType}`, `${input.requesterName} submitted a ${serviceType?.label || input.requestType} request${input.subjectName ? ` for subject: ${input.subjectName}` : ""}. Status: ${status === "pending_gdpr" ? "Awaiting GDPR confirmation" : "Awaiting manager approval"}.`, "info");
      } catch {}

      return { id: newId, status };
    }),

  // ─── Update GDPR confirmation on existing request ─────────────────────────
  confirmGdpr: protectedProcedure
    .input(z.object({
      id: z.number(),
      gdprLawfulBasis: z.string(),
      gdprPurpose: z.string(),
      gdprRetentionDays: z.number(),
    }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await (db as any).execute(
        `UPDATE service_requests SET gdprLawfulBasis=?, gdprPurpose=?, gdprRetentionDays=?, gdprConfirmed=1, status='pending_approval', updatedAt=NOW() WHERE id=?`,
        [input.gdprLawfulBasis, input.gdprPurpose, input.gdprRetentionDays, input.id]
      );
      return { success: true };
    }),

  // ─── Update analyst assignment ────────────────────────────────────────────
  updateAssignment: protectedProcedure
    .input(z.object({
      id: z.number(),
      assignedAnalystName: z.string(),
      assignedReason: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await (db as any).execute(
        `UPDATE service_requests SET assignedAnalystName=?, assignedReason=?, updatedAt=NOW() WHERE id=?`,
        [input.assignedAnalystName, input.assignedReason || null, input.id]
      );
      return { success: true };
    }),

  // ─── Manager approve ──────────────────────────────────────────────────────
  approve: protectedProcedure
    .input(z.object({
      id: z.number(),
      managerNotes: z.string().optional(),
      overrideAnalystName: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const [[req]] = await (db as any).execute(`SELECT * FROM service_requests WHERE id = ?`, [input.id]) as [any[], any];
      if (!req) throw new Error("Request not found");

      const analystName = input.overrideAnalystName || req.assignedAnalystName;

      await (db as any).execute(
        `UPDATE service_requests SET status='approved', approvedBy=?, approvedAt=NOW(), managerNotes=?, assignedAnalystName=?, updatedAt=NOW() WHERE id=?`,
        [ctx.user.name || ctx.user.email, input.managerNotes || null, analystName, input.id]
      );

      // Auto-create case if this is a case-type request
      const serviceType = SERVICE_TYPES.find(s => s.value === req.requestType);
      let caseId: number | null = null;

      if (serviceType?.caseType) {
        const details = req.requestDetails ? (typeof req.requestDetails === "string" ? JSON.parse(req.requestDetails) : req.requestDetails) : {};
        const caseTitle = `[${serviceType.label}] ${req.subjectName || details.title || "Untitled"} — ${req.requesterTeam || req.requesterName}`;
        const [caseResult] = await (db as any).execute(
          `INSERT INTO cases (title, status, priority, region, analyst, template_id, description, created_by)
           VALUES (?, 'open', 'medium', ?, ?, 1, ?, ?)`,
          [
            caseTitle,
            req.subjectRegion || "Global",
            analystName || "Unassigned",
            `Auto-created from Service Request #${input.id}. Requester: ${req.requesterName} (${req.requesterEmail}). ${details.description || ""}`,
            ctx.user.name || ctx.user.email,
          ]
        ) as [any, any];
        caseId = caseResult.insertId;

        // Link case back to request
        await (db as any).execute(
          `UPDATE service_requests SET caseId=?, status='active', updatedAt=NOW() WHERE id=?`,
          [caseId, input.id]
        );
      } else {
        await (db as any).execute(
          `UPDATE service_requests SET status='active', updatedAt=NOW() WHERE id=?`,
          [input.id]
        );
      }

      // Notify workspace
      try {
        await sendWorkspaceNotification("new_case", `Service Request Approved — ${serviceType?.label || req.requestType}`, `Request #${input.id} approved by ${ctx.user.name || ctx.user.email}. Assigned to: ${analystName || "TBD"}.${caseId ? ` Case #${caseId} created.` : ""}`, "info");
      } catch {}

      return { success: true, caseId };
    }),

  // ─── Manager reject ───────────────────────────────────────────────────────
  reject: protectedProcedure
    .input(z.object({
      id: z.number(),
      managerNotes: z.string(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
       const [[rejReq]] = await (db as any).execute(`SELECT requestType, requesterName FROM service_requests WHERE id=?`, [input.id]) as [any[], any];
      await (db as any).execute(
        `UPDATE service_requests SET status='rejected', rejectedBy=?, rejectedAt=NOW(), managerNotes=?, updatedAt=NOW() WHERE id=?`,
        [ctx.user.name || ctx.user.email, input.managerNotes, input.id]
      );
      // Notify workspace integrations on rejection
      try {
        const serviceType = SERVICE_TYPES.find(s => s.value === (rejReq as any)?.requestType);
        await sendWorkspaceNotification("new_case", `Service Request Rejected — #${input.id}`, `Request from ${(rejReq as any)?.requesterName || "Unknown"} (${serviceType?.label || (rejReq as any)?.requestType || ""}) was rejected by ${ctx.user.name || ctx.user.email}. Reason: ${input.managerNotes}`, "warning");
      } catch { /* non-blocking */ }
      return { success: true };
    }),
  // ─── Add comment ──────────────────────────────────────────────────────────
  addComment: protectedProcedure
    .input(z.object({
      requestId: z.number(),
      content: z.string().min(1),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      await (db as any).execute(
        `INSERT INTO service_request_comments (requestId, authorName, authorEmail, content) VALUES (?,?,?,?)`,
        [input.requestId, ctx.user.name || ctx.user.email, ctx.user.email, input.content]
      );
      return { success: true };
    }),

  // ─── Stats for Hub / dashboard ────────────────────────────────────────────
  getStats: protectedProcedure.query(async () => {
    const db = getDb();
    const [[stats]] = await (db as any).execute(
      `SELECT
        COUNT(*) as total,
        SUM(status='pending_gdpr') as pendingGdpr,
        SUM(status='pending_approval') as pendingApproval,
        SUM(status='approved' OR status='active') as active,
        SUM(status='completed') as completed,
        SUM(status='rejected') as rejected
       FROM service_requests`
    ) as [any[], any];
    return stats;
  }),
});
