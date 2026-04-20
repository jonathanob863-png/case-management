import { router, protectedProcedure, publicProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { randomBytes } from "crypto";
import { z } from "zod";
import { rawQuery, rawExecute } from "../rawDb";
import { sendWorkspaceNotification } from "./workspaceIntegrations";
import { sendEmailNotification, buildApprovalEmail, buildRejectionEmail, buildSubmissionConfirmationEmail } from "../emailNotifications";
import { ENV } from "../_core/env";
import { cacheDel } from "../cache";
import { softDelete as doSoftDelete, withoutDeleted, restoreDeleted as doRestoreDeleted } from "../softDelete";
import { logger } from "../logger";

// ─── Service type catalogue ────────────────────────────────────────────────────
export const SERVICE_TYPES = [
  { value: "monitoring_individual",  label: "Subject Monitoring — Individual",   category: "Monitoring",  requiresSubject: true,  caseType: true  },
  { value: "monitoring_incident",    label: "Incident Monitoring",               category: "Monitoring",  requiresSubject: false, caseType: true  },
  { value: "orp",                    label: "Online Risk Profile (ORP)",         category: "Reports",     requiresSubject: true,  caseType: true  },
  { value: "ir",                     label: "Investigation Report (IR)",         category: "Reports",     requiresSubject: true,  caseType: true  },
  { value: "ddrs",                   label: "Due Diligence Research Summary",    category: "Reports",     requiresSubject: true,  caseType: true  },
  { value: "ra",                     label: "Risk Assessment (ERA/TRA)",         category: "Reports",     requiresSubject: false, caseType: true  },
  { value: "fincrime",               label: "Financial Crime Investigation",     category: "Reports",     requiresSubject: true,  caseType: true  },
  { value: "crypto",                 label: "Crypto Investigation",              category: "Reports",     requiresSubject: true,  caseType: true  },
  { value: "location_monitor",       label: "Location / Personnel Monitoring",  category: "Monitoring",  requiresSubject: false, caseType: false },
  { value: "gdpr_dsar",              label: "GDPR Data Subject Access Request", category: "Compliance",  requiresSubject: true,  caseType: false },
  { value: "gdpr_erasure",           label: "GDPR Right to Erasure",            category: "Compliance",  requiresSubject: true,  caseType: false },
  { value: "other",                  label: "Other / Ad-hoc Request",           category: "Other",       requiresSubject: false, caseType: true  },
];

export const LAWFUL_BASES = [
  { value: "legitimate_interest", label: "Legitimate Interest" },
  { value: "legal_obligation",    label: "Legal Obligation" },
  { value: "vital_interests",     label: "Vital Interests" },
  { value: "public_task",         label: "Public Task" },
  { value: "consent",             label: "Consent" },
  { value: "contract",            label: "Contract" },
];

const RETENTION_DEFAULTS: Record<string, number> = {
  "EU/EEA": 90, "UK": 90, "US": 180, "APAC": 90, "LATAM": 90, "MENA": 90, "Africa": 90, "Global": 90,
};

function parseJsonField(val: any) {
  if (!val) return {};
  if (typeof val === "string") { try { return JSON.parse(val); } catch { return {}; } }
  return val;
}

function genRef() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `SR-${ts}-${rand}`;
}

export const serviceRequestsRouter = router({
  // ─── List ─────────────────────────────────────────────────────────────────
  list: protectedProcedure
    .input(z.object({
      status: z.string().max(1024).optional(),
      requestType: z.string().max(1024).optional(),
      limit: z.number().default(50),
    }))
    .query(async ({ input, ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      let sql = `SELECT * FROM service_requests WHERE tenantId = ?`;
      const params: any[] = [tid];
      if (input.status && input.status !== "all") { sql += ` AND status = ?`; params.push(input.status); }
      if (input.requestType) { sql += ` AND requestType = ?`; params.push(input.requestType); }
      sql += ` ORDER BY createdAt DESC LIMIT ?`;
      params.push(input.limit);
      const rows = await rawQuery(sql, params);
      return rows.map((r: any) => ({
        ...r,
        requestDetails: parseJsonField(r.requestDetails),
        gdprDataCategories: parseJsonField(r.gdprDataCategories),
        // Ensure new fields are surfaced
        title: r.sr_title || null,
        description: r.sr_description || null,
        deliveryMethod: r.deliveryMethod || "email_report",
        deliveryFrequency: r.deliveryFrequency || "one_time",
        deliveryRecipients: r.deliveryRecipients || null,
        dateNeeded: r.dateNeeded || null,
        additionalNotes: r.additionalNotes || null,
        requesterPhone: r.requesterPhone || null,
        templateId: r.templateId || null,
        templateName: r.templateName || null,
      }));
    }),

  // ─── My Requests (for Requester Portal) ──────────────────────────────────
  myRequests: protectedProcedure
    .input(z.object({ limit: z.number().default(50) }))
    .query(async ({ input, ctx }) => {
      const rows = await rawQuery(
        `SELECT * FROM service_requests WHERE requesterId = ? ORDER BY createdAt DESC LIMIT ?`,
        [ctx.user.id, input.limit]
      );
      return rows.map((r: any) => ({
        ...r,
        requestDetails: parseJsonField(r.requestDetails),
        gdprDataCategories: parseJsonField(r.gdprDataCategories),
        title: r.sr_title || null,
        description: r.sr_description || null,
        deliveryMethod: r.deliveryMethod || "email_report",
        deliveryFrequency: r.deliveryFrequency || "one_time",
        deliveryRecipients: r.deliveryRecipients || null,
        dateNeeded: r.dateNeeded || null,
        additionalNotes: r.additionalNotes || null,
        requesterPhone: r.requesterPhone || null,
        templateId: r.templateId || null,
        templateName: r.templateName || null,
      }));
    }),

  // ─── Get single with comments ──────────────────────────────────────────────
  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      const rows = await rawQuery(`SELECT * FROM service_requests WHERE id = ? AND tenantId = ?`, [input.id, tid]);
      const row = rows[0];
      if (!row) return null;
      const comments = await rawQuery(
        `SELECT * FROM service_request_comments WHERE requestId = ? ORDER BY createdAt ASC`,
        [input.id]
      );
      return {
        ...row,
        requestDetails: parseJsonField(row.requestDetails),
        gdprDataCategories: parseJsonField(row.gdprDataCategories),
        comments,
      };
    }),

  // ─── Service type catalogue ────────────────────────────────────────────────
  getServiceTypes: protectedProcedure.query(() => SERVICE_TYPES),

  // ─── GDPR options ──────────────────────────────────────────────────────────
  getGdprOptions: protectedProcedure
    .input(z.object({ region: z.string().optional() }))
    .query(({ input }) => ({
      lawfulBases: LAWFUL_BASES,
      retentionDays: RETENTION_DEFAULTS[input.region || "Global"] ?? 90,
    })),

  // ─── Auto-assign suggestion ────────────────────────────────────────────────
  getAutoAssignSuggestion: protectedProcedure
    .input(z.object({
      requestType: z.string().max(1024),
      subjectRegion: z.string().max(1024).optional(),
    }))
    .query(async ({ input, ctx }) => {

      const now = new Date();
      const day = now.getDay();
      const diff = (day === 0 ? -6 : 1 - day);
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() + diff);
      const weekStartStr = weekStart.toISOString().slice(0, 10);

      try {
        const onShift = await rawQuery(
          `SELECT DISTINCT analyst_name, region FROM schedule_entries 
           WHERE week_start = ? AND shift_type NOT IN ('PTO','LOA','Training')
           ORDER BY analyst_name`,
          [weekStartStr]
        );

        const capacity = await rawQuery(
          `SELECT analystName, region, availableHours, loggedHours,
            ROUND((loggedHours / NULLIF(availableHours, 0)) * 100, 1) as utilizationPct
           FROM analyst_capacity WHERE weekStart = ?
           ORDER BY utilizationPct ASC`,
          [weekStartStr]
        );

        const regionFilter = input.subjectRegion;
        let candidates = capacity.filter((c: any) => {
          const isOnShift = onShift.some((s: any) => s.analyst_name === c.analystName);
          const regionMatch = !regionFilter || c.region === regionFilter || c.region === "Global";
          return isOnShift && regionMatch;
        });
        if (candidates.length === 0) candidates = capacity.filter((c: any) => onShift.some((s: any) => s.analyst_name === c.analystName));
        if (candidates.length === 0) candidates = capacity;
        if (candidates.length === 0) return { analyst: null, reason: "No capacity data available." };

        const best = candidates[0];
        return {
          analyst: { name: best.analystName, region: best.region, utilizationPct: best.utilizationPct ?? 0, availableHours: best.availableHours ?? 0 },
          reason: `${best.analystName} has the lowest utilisation this week (${best.utilizationPct ?? 0}%).`,
          allCandidates: candidates.slice(0, 5).map((c: any) => ({ name: c.analystName, region: c.region, utilizationPct: c.utilizationPct ?? 0 })),
        };
      } catch {
        return { analyst: null, reason: "Capacity data not available yet." };
      }
    }),

  // ─── Create ────────────────────────────────────────────────────────────────
  create: protectedProcedure
    .input(z.object({
      requestType: z.string().max(1024),
      priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
      region: z.string().max(1024).optional(),
      subjectName: z.string().max(1024).optional(),
      subjectType: z.string().max(1024).optional(),
      subjectRegion: z.string().max(1024).optional(),
      requestDetails: z.record(z.string(), z.any()).optional(),
      businessJustification: z.string().max(1024).optional(),
      requesterName: z.string().max(1024),
      requesterEmail: z.string().max(1024).optional(),
      requesterDepartment: z.string().max(1024).optional(),
      requesterPhone: z.string().max(64).optional(),
      gdprLawfulBasis: z.string().max(1024).optional(),
      gdprDataCategories: z.array(z.string().max(512)).optional(),
      gdprRetentionDays: z.number().optional(),
      gdprConfirmed: z.boolean().default(false),
      assignedAnalystName: z.string().max(1024).optional(),
      // New delivery & details fields
      title: z.string().max(512).optional(),
      description: z.string().max(4000).optional(),
      templateId: z.number().optional(),
      templateName: z.string().max(256).optional(),
      deliveryMethod: z.enum(["email_report", "google_docs", "dashboard_only", "presentation", "monitoring_alerts"]).default("email_report"),
      deliveryFrequency: z.enum(["one_time", "daily", "weekly", "monthly", "ongoing"]).default("one_time"),
      deliveryRecipients: z.string().max(2000).optional(),
      dateNeeded: z.string().max(32).optional(),
      additionalNotes: z.string().max(4000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const serviceType = SERVICE_TYPES.find(s => s.value === input.requestType);
      const requiresGdpr = serviceType?.requiresSubject ?? false;
      const status = requiresGdpr && !input.gdprConfirmed ? "pending_gdpr" : "pending_approval";
      const ref = genRef();
      const statusToken = randomBytes(24).toString('hex');

      const result = await rawExecute(
        `INSERT INTO service_requests
          (requestRef, requestType, requesterName, requesterEmail, requesterTeam,
           requesterPhone, requesterDepartment,
           subjectName, subjectType, subjectRegion,
           sr_title, sr_description, requestDetails, businessJustification,
           templateId, templateName,
           deliveryMethod, deliveryFrequency, deliveryRecipients,
           dateNeeded, additionalNotes, priority, region,
           gdprLawfulBasis, gdprPurpose, gdprRetentionDays,
           gdprConfirmed,
           assignedAnalystName, status, statusToken, requesterId, tenantId)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          ref,
          input.requestType,
          input.requesterName,
          input.requesterEmail || ctx.user.email || null,
          input.requesterDepartment || null,
          input.requesterPhone || null,
          input.requesterDepartment || null,
          input.subjectName || null,
          input.subjectType || null,
          input.subjectRegion || null,
          input.title || null,
          input.description || null,
          JSON.stringify(input.requestDetails || {}),
          input.businessJustification || null,
          input.templateId || null,
          input.templateName || null,
          input.deliveryMethod || "email_report",
          input.deliveryFrequency || "one_time",
          input.deliveryRecipients || null,
          input.dateNeeded || null,
          input.additionalNotes || null,
          input.priority || "medium",
          input.region || null,
          input.gdprLawfulBasis || null,
          input.businessJustification || null,
          input.gdprRetentionDays || null,
          input.gdprConfirmed ? 1 : 0,
          input.assignedAnalystName || null,
          status,
          statusToken,
          ctx.user.id,
          ctx.user?.tenantId ?? 1,
        ]
      );

      const newId = result.insertId;
      try {
        await sendWorkspaceNotification(
          "new_case",
          `New Service Request — ${serviceType?.label || input.requestType}`,
          `${input.requesterName} submitted a ${serviceType?.label || input.requestType} request${input.subjectName ? ` for: ${input.subjectName}` : ""}. Status: ${status === "pending_gdpr" ? "Awaiting GDPR confirmation" : "Awaiting approval"}.`,
          "info"
        );
      } catch { /* non-blocking */ }

      // Send confirmation email to requester
      const requesterEmail = input.requesterEmail || ctx.user.email;
      if (requesterEmail) {
        try {
          const svcType = SERVICE_TYPES.find(s => s.value === input.requestType);
          const emailPayload = buildSubmissionConfirmationEmail({
            requesterName: input.requesterName,
            requesterEmail,
            requestRef: ref,
            requestTypeLabel: svcType?.label || input.requestType,
            subjectName: input.subjectName || undefined,
            portalUrl: `https://${process.env.VITE_APP_ID || 'portal'}.manus.space`,
            statusToken,
          });
          await sendEmailNotification({ ...emailPayload, referenceId: newId });
        } catch { /* non-blocking */ }
      }

      return { id: newId, ref, status, statusToken };
    }),

  // ─── Confirm GDPR ──────────────────────────────────────────────────────────
  confirmGdpr: protectedProcedure
    .input(z.object({
      id: z.number(),
      gdprLawfulBasis: z.string().max(1024),
      gdprDataCategories: z.array(z.string().max(512)).optional(),
      gdprRetentionDays: z.number(),
    }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `UPDATE service_requests
         SET gdprLawfulBasis=?, gdprDataCategories=?, gdprRetentionDays=?,
             gdprConfirmedAt=NOW(), gdprConfirmedBy=?,
             status='pending_approval', updatedAt=NOW()
         WHERE id=? AND tenantId=?`,
        [
          input.gdprLawfulBasis,
          input.gdprDataCategories ? JSON.stringify(input.gdprDataCategories) : null,
          input.gdprRetentionDays,
          ctx.user.id,
          input.id,
          ctx.user?.tenantId ?? 1,
        ]
      );
      await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
      return { success: true };
    }),

  // ─── Update assignment ─────────────────────────────────────────────────────
  updateAssignment: protectedProcedure
    .input(z.object({
      id: z.number(),
      assignedAnalystName: z.string().max(1024),
    }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `UPDATE service_requests SET assignedAnalystName=?, updatedAt=NOW() WHERE id=? AND tenantId=?`,
        [input.assignedAnalystName, input.id, ctx.user?.tenantId ?? 1]
      );
      await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
      return { success: true };
    }),

  // ─── Approve ───────────────────────────────────────────────────────────────
  approve: protectedProcedure
    .input(z.object({
      id: z.number(),
      managerNotes: z.string().max(1024).optional(),
      overrideAnalystName: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      const reqRows = await rawQuery(`SELECT * FROM service_requests WHERE id = ? AND tenantId = ?`, [input.id, tid]);
      const req = reqRows[0];
      if (!req) throw new TRPCError({ code: "NOT_FOUND", message: "Request not found" });

      const analystName = input.overrideAnalystName || req.assignedAnalystName;
      const serviceType = SERVICE_TYPES.find(s => s.value === req.requestType);
      let caseId: number | null = null;

      // Auto-create a case if this is a case-type request
      if (serviceType?.caseType) {
        const details = parseJsonField(req.requestDetails);
        const caseTitle = `[${serviceType.label}] ${req.subjectName || details.title || "Untitled"} — ${req.requesterDepartment || req.requesterName}`;
        // Look up product template from catalogue for PHC auto-fill
        let templateName: string | null = null;
        let phcHours = 0;
        try {
          const templateRows = await rawQuery(
            `SELECT name, defaultPhc FROM case_templates WHERE isActive = 1 AND LOWER(name) LIKE ? LIMIT 1`,
            [`%${(serviceType.label || req.requestType).toLowerCase()}%`]
          );
          if (templateRows[0]) {
            templateName = (templateRows[0] as any).name;
            phcHours = (templateRows[0] as any).defaultPhc || 0;
          }
        } catch { /* template lookup non-fatal */ }
        const caseRef = `CASE-${Date.now().toString(36).toUpperCase()}`;
        try {
          const caseResult = await rawExecute(
            `INSERT INTO cases (caseRef, title, template, status, priority, region, analyst, analystEmail, phc, notes, createdBy)
             VALUES (?,?,?,'new','regular',?,?,?,?,?,?)`,
            [
              caseRef,
              caseTitle,
              templateName,
              req.subjectRegion || "Unspecified",
              analystName || "Unassigned",
              null,
              phcHours,
              `Auto-created from Service Request ${req.requestRef}. Requester: ${req.requesterName} (${req.requesterEmail || ""}). ${details.description || ""}`,
              ctx.user.id,
            ]
          );
          caseId = caseResult.insertId;
          // Update service request with linked case ref
          try {
            await rawExecute(`UPDATE service_requests SET linkedCaseRef=?, autoCreatedCase=1 WHERE id=?`, [caseRef, input.id]);
          } catch { /* non-fatal */ }
          // Evaluate notification rules for new high-priority case (non-fatal)
          try {
            const caseRules = await rawQuery(
              "SELECT id, name, trigger_type, notify_via_owner FROM notification_rules WHERE is_active = 1 AND trigger_type = 'new_case_high_priority'"
            );
            if (caseRules.length > 0) {
              const { notifyOwner } = await import("../_core/notification.js");
              for (const rule of caseRules) {
                await notifyOwner({ title: `Case Alert: ${rule.name}`, content: `New case created: ${caseTitle}\nAnalyst: ${analystName || "Unassigned"}` }).catch(() => {});
              }
            }
          } catch { /* non-fatal */ }
        } catch { /* cases table may have different schema */ }
      }

      await rawExecute(
        `UPDATE service_requests
         SET status=?, reviewedById=?, reviewedByName=?, managerNotes=?,
             reviewedAt=NOW(), assignedAnalystName=?,
             linkedCaseId=?, updatedAt=NOW()
         WHERE id=? AND tenantId=?`,
        [
          caseId ? "active" : "approved",
          ctx.user.id,
          ctx.user.name || ctx.user.email,
          input.managerNotes || null,
          analystName,
          caseId,
          input.id,
          tid,
        ]
      );

      try {
        await sendWorkspaceNotification(
          "new_case",
          `Service Request Approved — ${serviceType?.label || req.requestType}`,
          `Request ${req.requestRef} approved by ${ctx.user.name || ctx.user.email}. Assigned to: ${analystName || "TBD"}.${caseId ? ` Case created.` : ""}`,
          "info"
        );
      } catch { /* non-blocking */ }

      // Send email notification to requester
      if (req.requesterEmail) {
        try {
          const emailPayload = buildApprovalEmail({
            requesterName: req.requesterName || "Requester",
            requesterEmail: req.requesterEmail,
            requestRef: req.requestRef,
            requestTypeLabel: serviceType?.label || req.requestType,
            managerName: ctx.user.name || ctx.user.email || "Manager",
            managerNotes: input.managerNotes,
            caseId,
            portalUrl: ENV.appBaseUrl ? `${ENV.appBaseUrl}/requester-portal` : "",
          });
          await sendEmailNotification({ ...emailPayload, referenceId: input.id });
        } catch { /* non-blocking */ }
      }

      // ── Auto-create Monitoring Group for monitoring-type requests ──────────
      if (caseId && serviceType && serviceType.category === "Monitoring") {
        (async () => {
          try {
            const monitorCategoryMap: Record<string, string> = {
              monitoring_individual: "reputational",
              monitoring_incident: "physical",
              location_monitor: "geopolitical",
            };
            const monitorId = monitorCategoryMap[req.requestType] || "";
            const details = typeof req.requestDetails === 'string' ? JSON.parse(req.requestDetails || '{}') : (req.requestDetails || {});
            const keywords = [req.subjectName, details.keywords, details.aliases].filter(Boolean).join(", ");
            const caseRefRow = await rawQuery(`SELECT caseRef FROM cases WHERE id = ? LIMIT 1`, [caseId]);
            const caseRef = caseRefRow[0]?.caseRef || null;
            await rawExecute(
              `INSERT INTO monitoring_groups (tenantId, name, description, monitorId, assignedAnalystName, linkedCaseId, linkedCaseRef, requesterName, requesterEmail, requesterDepartment, mg_status, mg_cadence, mg_region, mg_priority, keywords, notes, createdBy)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?)`,
              [
                tid,
                `[Auto] ${req.subjectName || serviceType.label} — ${req.requesterName}`,
                `Auto-created from Service Request ${req.requestRef}. ${req.sr_description || details.description || ""}`.slice(0, 5000),
                monitorId,
                analystName || null,
                caseId,
                caseRef,
                req.requesterName || null,
                req.requesterEmail || null,
                req.requesterDepartment || null,
                req.deliveryFrequency === "one_time" ? "daily" : (req.deliveryFrequency || "continuous"),
                req.subjectRegion || req.region || null,
                req.sr_priority || "medium",
                keywords || null,
                `Requester: ${req.requesterName}\nRequest: ${req.requestRef}\nType: ${serviceType.label}`,
                ctx.user.id,
              ]
            );
            logger.info(`[AutoMonitorGroup] Created monitoring group for case ${caseRef} from SR ${req.requestRef}`);
          } catch (mgErr) {
            logger.error({ err: mgErr }, '[AutoMonitorGroup Error]');
          }
        })();
      }

      await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
      return { success: true, caseId };
    }),

  // ─── Reject ────────────────────────────────────────────────────────────────
  reject: protectedProcedure
    .input(z.object({
      id: z.number(),
      managerNotes: z.string().min(1, "Rejection reason is required"),
    }))
    .mutation(async ({ input, ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      const reqRowsR = await rawQuery(`SELECT requestType, requesterName, requestRef FROM service_requests WHERE id=? AND tenantId=?`, [input.id, tid]);
      const req = reqRowsR[0];

      await rawExecute(
        `UPDATE service_requests
         SET status='rejected', reviewedById=?, reviewedByName=?, managerNotes=?,
             reviewedAt=NOW(), updatedAt=NOW()
         WHERE id=? AND tenantId=?`,
        [ctx.user.id, ctx.user.name || ctx.user.email, input.managerNotes, input.id, tid]
      );

      try {
        const serviceType = SERVICE_TYPES.find(s => s.value === req?.requestType);
        await sendWorkspaceNotification(
          "new_case",
          `Service Request Rejected — ${req?.requestRef || `#${input.id}`}`,
          `Request from ${req?.requesterName || "Unknown"} (${serviceType?.label || req?.requestType || ""}) was rejected by ${ctx.user.name || ctx.user.email}. Reason: ${input.managerNotes}`,
          "warning"
        );

        // Send email notification to requester
        const fullReqRows = await rawQuery(
          `SELECT requesterEmail, requesterName, requestType, requestRef FROM service_requests WHERE id=?`, [input.id]
        );
        const fullReq = fullReqRows[0];
        if (fullReq?.requesterEmail) {
          const emailPayload = buildRejectionEmail({
            requesterName: fullReq.requesterName || "Requester",
            requesterEmail: fullReq.requesterEmail,
            requestRef: fullReq.requestRef,
            requestTypeLabel: serviceType?.label || fullReq.requestType,
            managerName: ctx.user.name || ctx.user.email || "Manager",
            managerNotes: input.managerNotes,
            portalUrl: ENV.appBaseUrl ? `${ENV.appBaseUrl}/requester-portal` : "",
          });
          await sendEmailNotification({ ...emailPayload, referenceId: input.id });
        }
      } catch { /* non-blocking */ }

      await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
      return { success: true };
    }),

  // ─── Add comment ───────────────────────────────────────────────────────────
  addComment: protectedProcedure
    .input(z.object({
      requestId: z.number(),
      content: z.string().min(1),
      isInternal: z.boolean().default(false),
    }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `INSERT INTO service_request_comments (requestId, authorId, authorName, content, isInternal)
         VALUES (?,?,?,?,?)`,
        [input.requestId, ctx.user.id, ctx.user.name || ctx.user.email, input.content, input.isInternal ? 1 : 0]
      );
      await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
      return { success: true };
    }),

  // ─── Public status by token (no login required) ────────────────────────────
  getByToken: publicProcedure
    .input(z.object({ token: z.string().min(1) }))
    .query(async ({ input, ctx }) => {
      const tokenRows = await rawQuery(
        `SELECT id, requestRef, requestType, status, priority, region,
                subjectName, requesterName, requesterDepartment,
                businessJustification, managerNotes, reviewedByName,
                assignedAnalystName, linkedCaseId,
                createdAt, updatedAt, reviewedAt
         FROM service_requests WHERE statusToken = ?`,
        [input.token]
      );
      const row = tokenRows[0];
      if (!row) return null;
      // Return only safe public fields — no PII beyond what the requester already knows
      return {
        id: row.id,
        requestRef: row.requestRef,
        requestType: row.requestType,
        status: row.status,
        priority: row.priority,
        region: row.region,
        subjectName: row.subjectName,
        requesterName: row.requesterName,
        requesterDepartment: row.requesterDepartment,
        businessJustification: row.businessJustification,
        managerNotes: row.managerNotes,
        reviewedByName: row.reviewedByName,
        assignedAnalystName: row.assignedAnalystName,
        linkedCaseId: row.linkedCaseId,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        reviewedAt: row.reviewedAt,
      };
    }),

  // ─── Stats ─────────────────────────────────────────────────────────────────
  getStats: protectedProcedure.query(async ({ ctx }) => {
    const tid = ctx.user?.tenantId ?? 1;
    const rows = await rawQuery(
      `SELECT
        COUNT(*) as total,
        SUM(status='pending_gdpr') as pendingGdpr,
        SUM(status='pending_approval') as pendingApproval,
        SUM(status='approved' OR status='active') as active,
        SUM(status='completed') as completed,
        SUM(status='rejected') as rejected
       FROM service_requests WHERE tenantId = ?`, [tid]
    );
    return rows[0] ?? { total: 0, pendingGdpr: 0, pendingApproval: 0, active: 0, completed: 0, rejected: 0 };
  }),

  // ─── SLA Status (for Hub warning banner) ──────────────────────────────────
  getSlaStatus: protectedProcedure.query(async ({ ctx }) => {
    const now = new Date();
    const in12h = new Date(now.getTime() + 12 * 60 * 60 * 1000);

    // Breaching = dueDate is in the past and still pending
    const tid = ctx.user?.tenantId ?? 1;
    const breachRows = await rawQuery(
      `SELECT COUNT(*) as cnt FROM service_requests
       WHERE tenantId = ? AND status IN ('pending_approval','pending_gdpr')
         AND dueDate IS NOT NULL AND dueDate < NOW()`, [tid]
    );

    // Approaching = dueDate within next 12 hours and still pending
    const approachRows = await rawQuery(
      `SELECT COUNT(*) as cnt FROM service_requests
       WHERE tenantId = ? AND status IN ('pending_approval','pending_gdpr')
         AND dueDate IS NOT NULL AND dueDate >= NOW() AND dueDate <= ?`,
      [tid, in12h]
    );

    return {
      breaching: Number(breachRows[0]?.cnt ?? 0),
      approaching: Number(approachRows[0]?.cnt ?? 0),
    };
  }),
});
