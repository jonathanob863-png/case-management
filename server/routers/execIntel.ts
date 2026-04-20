import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { notifyOwner } from "../_core/notification";
import { TRPCError } from "@trpc/server";
import { encryptField, decryptField, isEncryptionConfigured } from "../encryption";
import { rawQuery, rawExecute } from "../rawDb";
import { logger } from "../logger";

// PII fields that are encrypted at rest in exec_profiles
const ENCRYPTED_EXEC_FIELDS = ["email", "linkedinUrl", "twitterHandle", "notes"] as const;

/** Decrypt PII fields in an exec profile row */
function decryptExecRow(row: any): any {
  if (!row || !isEncryptionConfigured()) return row;
  const decrypted = { ...row };
  for (const field of ENCRYPTED_EXEC_FIELDS) {
    if (decrypted[field]) decrypted[field] = decryptField(decrypted[field]);
  }
  return decrypted;
}

/** Encrypt a value if encryption is configured, otherwise return as-is */
function maybeEncrypt(val: string | null | undefined): string | null {
  if (!val) return null;
  if (!isEncryptionConfigured()) return val;
  return encryptField(val);
}

/* ── Table creation ────────────────────────────────────────────────── */
// All exec intel tables are now defined in drizzle/schema.ts and created via migrations.
// This function is kept as a no-op for backward compatibility with startup calls.
export async function ensureExecIntelTables() {
  return; // Tables managed by Drizzle ORM
}

async function _legacyEnsureExecIntelTables_UNUSED() {
    // Companies being monitored
    await rawExecute(`
      CREATE TABLE IF NOT EXISTS exec_companies (
        id INT AUTO_INCREMENT PRIMARY KEY,
        companyName VARCHAR(512) NOT NULL,
        industry VARCHAR(256),
        region VARCHAR(64) DEFAULT 'Global',
        riskLevel ENUM('low','medium','high','critical') DEFAULT 'medium',
        status ENUM('active','paused','archived') DEFAULT 'active',
        notes TEXT,
        createdBy VARCHAR(256),
        tenantId INT DEFAULT 1,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_tenant (tenantId)
      )
    `);

    // Executive profiles
    await rawExecute(`
      CREATE TABLE IF NOT EXISTS exec_profiles (
        id INT AUTO_INCREMENT PRIMARY KEY,
        companyId INT NOT NULL,
        fullName VARCHAR(512) NOT NULL,
        title VARCHAR(512),
        region ENUM('EMEA','APAC','AMER','LATAM','Global') DEFAULT 'Global',
        email VARCHAR(320),
        photoUrl TEXT,
        linkedinUrl TEXT,
        twitterHandle VARCHAR(256),
        riskLevel ENUM('low','medium','high','critical') DEFAULT 'medium',
        status ENUM('active','paused','archived') DEFAULT 'active',
        approvalStatus ENUM('pending','approved','rejected') DEFAULT 'pending',
        approvedBy VARCHAR(256),
        approvedAt TIMESTAMP NULL,
        notes TEXT,
        createdBy VARCHAR(256),
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        tenantId INT DEFAULT 1,
        INDEX idx_company (companyId),
        INDEX idx_status (status),
        INDEX idx_tenant (tenantId)
      )
    `);

    // Monitoring entries (the core data — each finding per exec)
    await rawExecute(`
      CREATE TABLE IF NOT EXISTS exec_monitoring_entries (
        id INT AUTO_INCREMENT PRIMARY KEY,
        execId INT NOT NULL,
        companyId INT NOT NULL,
        analystName VARCHAR(256) NOT NULL,
        monitoringDate DATE NOT NULL,
        cadenceType ENUM('daily','weekly','monthly','quarterly') NOT NULL DEFAULT 'daily',
        sentiment ENUM('negative','neutral','positive','nstr') NOT NULL,
        summary TEXT NOT NULL,
        potentialThreatActor TINYINT(1) DEFAULT 0,
        sourceUrl TEXT,
        sourceType VARCHAR(256),
        piiIdentified TINYINT(1) DEFAULT 0,
        piiDetails TEXT,
        severity ENUM('low','medium','high','critical') DEFAULT 'medium',
        actionRequired TINYINT(1) DEFAULT 0,
        actionTaken TEXT,
        status ENUM('draft','submitted','reviewed','escalated') DEFAULT 'submitted',
        reviewedBy VARCHAR(256),
        reviewedAt TIMESTAMP NULL,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        tenantId INT DEFAULT 1,
        INDEX idx_exec (execId),
        INDEX idx_date (monitoringDate),
        INDEX idx_sentiment (sentiment),
        INDEX idx_tenant (tenantId)
      )
    `);

    // PII Gap Analysis
    await rawExecute(`
      CREATE TABLE IF NOT EXISTS exec_pii_gaps (
        id INT AUTO_INCREMENT PRIMARY KEY,
        execId INT NOT NULL,
        companyId INT NOT NULL,
        piiType VARCHAR(256) NOT NULL,
        platform VARCHAR(256),
        discoveredDate DATE NOT NULL,
        removalStatus ENUM('identified','requested','in_progress','removed','unable_to_remove') DEFAULT 'identified',
        removalRequestedAt TIMESTAMP NULL,
        removalConfirmedAt TIMESTAMP NULL,
        analystName VARCHAR(256),
        notes TEXT,
        priority ENUM('low','medium','high','critical') DEFAULT 'medium',
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        tenantId INT DEFAULT 1,
        INDEX idx_exec (execId),
        INDEX idx_status (removalStatus),
        INDEX idx_tenant (tenantId)
      )
    `);

    // Cadence configuration per executive
    await rawExecute(`
      CREATE TABLE IF NOT EXISTS exec_cadence_config (
        id INT AUTO_INCREMENT PRIMARY KEY,
        execId INT NOT NULL,
        dailyEnabled TINYINT(1) DEFAULT 1,
        weeklyEnabled TINYINT(1) DEFAULT 1,
        monthlyEnabled TINYINT(1) DEFAULT 0,
        quarterlyEnabled TINYINT(1) DEFAULT 0,
        dailyTime VARCHAR(8) DEFAULT '09:00',
        weeklyDay ENUM('monday','tuesday','wednesday','thursday','friday','saturday','sunday') DEFAULT 'monday',
        assignedAnalyst VARCHAR(256),
        autoSearchEnabled TINYINT(1) DEFAULT 0,
        searchKeywords TEXT,
        searchPlatforms VARCHAR(512) DEFAULT 'google,twitter,linkedin,news',
        lastDailyRun TIMESTAMP NULL,
        lastWeeklyRun TIMESTAMP NULL,
        lastMonthlyRun TIMESTAMP NULL,
        lastQuarterlyRun TIMESTAMP NULL,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        tenantId INT DEFAULT 1,
        UNIQUE KEY uk_exec (execId)
      )
    `);

    // Automated search schedules
    await rawExecute(`
      CREATE TABLE IF NOT EXISTS exec_search_schedules (
        id INT AUTO_INCREMENT PRIMARY KEY,
        execId INT NOT NULL,
        companyId INT NOT NULL,
        searchType VARCHAR(128) NOT NULL,
        platform VARCHAR(256) NOT NULL,
        query TEXT NOT NULL,
        frequency ENUM('daily','weekly','monthly','quarterly') NOT NULL DEFAULT 'daily',
        isActive TINYINT(1) DEFAULT 1,
        lastRunAt TIMESTAMP NULL,
        nextRunAt TIMESTAMP NULL,
        resultCount INT DEFAULT 0,
        createdBy VARCHAR(256),
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        tenantId INT DEFAULT 1,
        INDEX idx_exec (execId),
        INDEX idx_active (isActive),
        INDEX idx_tenant (tenantId)
      )
    `);

    // Approval requests (consent from executives)
    await rawExecute(`
      CREATE TABLE IF NOT EXISTS exec_approval_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        execId INT NOT NULL,
        companyId INT NOT NULL,
        requestedBy VARCHAR(256) NOT NULL,
        requestType ENUM('initial_monitoring','extended_monitoring','pii_removal','report_sharing') DEFAULT 'initial_monitoring',
        justification TEXT,
        status ENUM('pending','approved','rejected','expired') DEFAULT 'pending',
        approverName VARCHAR(256),
        approverEmail VARCHAR(320),
        approvedAt TIMESTAMP NULL,
        rejectionReason TEXT,
        expiresAt TIMESTAMP NULL,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        tenantId INT DEFAULT 1,
        INDEX idx_exec (execId),
        INDEX idx_status (status),
        INDEX idx_tenant (tenantId)
      )
    `);

    // Sentiment reports (generated reports)
    await rawExecute(`
      CREATE TABLE IF NOT EXISTS exec_sentiment_reports (
        id INT AUTO_INCREMENT PRIMARY KEY,
        companyId INT,
        execId INT,
        reportType ENUM('daily','weekly','monthly','quarterly') NOT NULL,
        periodStart DATE NOT NULL,
        periodEnd DATE NOT NULL,
        totalEntries INT DEFAULT 0,
        negativeCount INT DEFAULT 0,
        neutralCount INT DEFAULT 0,
        positiveCount INT DEFAULT 0,
        nstrCount INT DEFAULT 0,
        piiIssuesFound INT DEFAULT 0,
        threatActorsIdentified INT DEFAULT 0,
        summaryText TEXT,
        generatedBy VARCHAR(256),
        sentTo TEXT,
        sentAt TIMESTAMP NULL,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        tenantId INT DEFAULT 1,
        INDEX idx_company (companyId),
        INDEX idx_exec (execId),
        INDEX idx_type (reportType),
        INDEX idx_tenant (tenantId)
      )
    `);

    logger.info("[ExecIntel] All tables created successfully");
}

/* ── Router ────────────────────────────────────────────────────────── */
export const execIntelRouter = router({

  /* ── COMPANIES ───────────────────────────────────────────────────── */
  listCompanies: protectedProcedure.query(async ({ ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      const rows = await rawQuery(
        `SELECT c.*, 
          (SELECT COUNT(*) FROM exec_profiles WHERE companyId = c.id AND status = 'active' AND tenantId = ?) as execCount,
          (SELECT COUNT(*) FROM exec_monitoring_entries WHERE companyId = c.id AND monitoringDate >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) AND tenantId = ?) as recentEntries
         FROM exec_companies c WHERE c.tenantId = ? ORDER BY c.companyName`,
        [tid, tid, tid]
      ) as any[];
      return rows;
  }),

  createCompany: protectedProcedure
    .input(z.object({
      companyName: z.string().min(1),
      industry: z.string().optional(),
      region: z.string().optional(),
      riskLevel: z.enum(["low", "medium", "high", "critical"]).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
        const tid = ctx.user?.tenantId ?? 1;
        const result = await rawExecute(
          `INSERT INTO exec_companies (companyName, industry, region, riskLevel, notes, createdBy, tenantId)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [input.companyName, input.industry || null, input.region || "Global",
           input.riskLevel || "medium", input.notes || null, ctx.user.name, tid]
        );
        return { success: true, id: (result as any).insertId };
    }),

  updateCompany: protectedProcedure
    .input(z.object({
      id: z.number(),
      companyName: z.string().optional(),
      industry: z.string().optional(),
      region: z.string().optional(),
      riskLevel: z.enum(["low", "medium", "high", "critical"]).optional(),
      status: z.enum(["active", "paused", "archived"]).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
        const tid = ctx.user?.tenantId ?? 1;
        const sets: string[] = [];
        const vals: any[] = [];
        for (const [k, v] of Object.entries(input)) {
          if (k === "id" || v === undefined) continue;
          sets.push(`${k} = ?`);
          vals.push(v);
        }
        if (sets.length === 0) return { success: true };
        vals.push(input.id, tid);
        await rawExecute(`UPDATE exec_companies SET ${sets.join(", ")} WHERE id = ? AND tenantId = ?`, vals);
        return { success: true };
    }),

  /* ── EXECUTIVE PROFILES ──────────────────────────────────────────── */
  listProfiles: protectedProcedure
    .input(z.object({ companyId: z.number().optional() }).optional())
    .query(async ({ input, ctx }) => {
        const tid = ctx.user?.tenantId ?? 1;
        let q = "SELECT p.*, c.companyName FROM exec_profiles p JOIN exec_companies c ON p.companyId = c.id WHERE p.tenantId = ?";
        const params: any[] = [tid];
        if (input?.companyId) {
          q += " AND p.companyId = ?";
          params.push(input.companyId);
        }
        q += " ORDER BY p.fullName";
        const rows = await rawQuery(q, params) as any[];
        return rows.map(decryptExecRow);
    }),

  getProfile: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
        const tid = ctx.user?.tenantId ?? 1;
        const _rows = await rawQuery("SELECT * FROM exec_profiles WHERE id = ? AND tenantId = ?", [input.id, tid]) as any[];
        const row = _rows[0];
        return decryptExecRow(row);
    }),

  createProfile: protectedProcedure
    .input(z.object({
      companyId: z.number(),
      fullName: z.string(),
      title: z.string().optional(),
      region: z.enum(['EMEA','APAC','AMER','LATAM','Global']).optional(),
      email: z.string().optional(),
      photoUrl: z.string().optional(),
      linkedinUrl: z.string().optional(),
      twitterHandle: z.string().optional(),
      riskLevel: z.enum(['low','medium','high','critical']).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
        const result = await rawExecute(
          `INSERT INTO exec_profiles (companyId, fullName, title, region, email, photoUrl, linkedinUrl, twitterHandle, riskLevel, notes, createdBy, tenantId)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [input.companyId, input.fullName, input.title || null, input.region || "Global",
           maybeEncrypt(input.email), input.photoUrl || null, maybeEncrypt(input.linkedinUrl),
           maybeEncrypt(input.twitterHandle), input.riskLevel || "medium", maybeEncrypt(input.notes), ctx.user.name, ctx.user?.tenantId ?? 1]
        );
        return { success: true, id: (result as any).insertId };
    }),

  updateProfile: protectedProcedure
    .input(z.object({
      id: z.number(),
      fullName: z.string().optional(),
      title: z.string().optional(),
      region: z.enum(['EMEA','APAC','AMER','LATAM','Global']).optional(),
      email: z.string().optional(),
      photoUrl: z.string().optional(),
      linkedinUrl: z.string().optional(),
      twitterHandle: z.string().optional(),
      riskLevel: z.enum(['low','medium','high','critical']).optional(),
      status: z.enum(['active','paused','archived']).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
        const tid = ctx.user?.tenantId ?? 1;
        const sets: string[] = [];
        const vals: any[] = [];
        for (let [k, v] of Object.entries(input)) {
          if (k === "id" || v === undefined) continue;
          if (ENCRYPTED_EXEC_FIELDS.includes(k as any) && v != null) {
            v = maybeEncrypt(v as string) ?? v;
          }
          sets.push(`${k} = ?`);
          vals.push(v);
        }
        if (sets.length === 0) return { success: true };
        vals.push(input.id, tid);
        await rawExecute(`UPDATE exec_profiles SET ${sets.join(", ")} WHERE id = ? AND tenantId = ?`, vals);
        return { success: true };
    }),

  /* ── MONITORING ENTRIES ──────────────────────────────────────────── */
  listMonitoringEntries: protectedProcedure
    .input(z.object({ execId: z.number().optional(), companyId: z.number().optional(), cadenceType: z.string().optional(), sentiment: z.string().optional(), dateFrom: z.string().optional(), dateTo: z.string().optional() }).optional())
    .query(async ({ input, ctx }) => {
        const tid = ctx.user?.tenantId ?? 1;
        let q = `SELECT m.*, e.fullName as execName, c.companyName
          FROM exec_monitoring_entries m
          LEFT JOIN exec_profiles e ON m.execId = e.id
          LEFT JOIN exec_companies c ON m.companyId = c.id WHERE m.tenantId = ?`;
        const params: any[] = [tid];
        if (input?.execId) { q += " AND m.execId = ?"; params.push(input.execId); }
        if (input?.companyId) { q += " AND m.companyId = ?"; params.push(input.companyId); }
        q += " ORDER BY m.monitoringDate DESC, m.createdAt DESC LIMIT 500";
        const rows = await rawQuery(q, params) as any[];
        return rows;
    }),

  createMonitoringEntry: protectedProcedure
    .input(z.object({
      execId: z.number(),
      companyId: z.number(),
      monitoringDate: z.string(),
      cadenceType: z.enum(['daily','weekly','monthly','quarterly']),
      sentiment: z.enum(['negative','neutral','positive','nstr']),
      summary: z.string(),
      potentialThreatActor: z.boolean().optional(),
      sourceUrl: z.string().optional(),
      sourceType: z.string().optional(),
      piiIdentified: z.boolean().optional(),
      piiDetails: z.string().optional(),
      severity: z.enum(['low','medium','high','critical']).optional(),
      actionRequired: z.boolean().optional(),
      actionTaken: z.string().optional(),
      status: z.enum(['draft','submitted','reviewed','escalated']).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
        const result = await rawExecute(
          `INSERT INTO exec_monitoring_entries (execId, companyId, analystName, monitoringDate, cadenceType, sentiment, summary,
            potentialThreatActor, sourceUrl, sourceType, piiIdentified, piiDetails, severity, actionRequired, actionTaken, status, tenantId)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [input.execId, input.companyId, ctx.user.name, input.monitoringDate, input.cadenceType, input.sentiment, input.summary,
           input.potentialThreatActor || false, input.sourceUrl || null, input.sourceType || null,
           input.piiIdentified || false, input.piiDetails || null, input.severity || "medium",
           input.actionRequired || false, input.actionTaken || null, input.status || "submitted", ctx.user?.tenantId ?? 1]
        );
        return { success: true, id: (result as any).insertId };
    }),

  updateMonitoringEntryStatus: protectedProcedure
    .input(z.object({ id: z.number(), status: z.enum(['draft','submitted','reviewed','escalated']) }))
    .mutation(async ({ input, ctx }) => {
        await rawExecute(
          "UPDATE exec_monitoring_entries SET status = ?, reviewedBy = ?, reviewedAt = NOW() WHERE id = ? AND tenantId = ?",
          [input.status, ctx.user.name, input.id, ctx.user?.tenantId ?? 1]
        );
        return { success: true };
    }),

  /* ── PII GAP ANALYSIS ────────────────────────────────────────────── */
  listPiiGaps: protectedProcedure
    .input(z.object({ execId: z.number().optional(), companyId: z.number().optional() }).optional())
    .query(async ({ input, ctx }) => {
        const tid = ctx.user?.tenantId ?? 1;
        let q = `SELECT g.*, e.fullName as execName, c.companyName
          FROM exec_pii_gaps g
          LEFT JOIN exec_profiles e ON g.execId = e.id
          LEFT JOIN exec_companies c ON g.companyId = c.id WHERE g.tenantId = ?`;
        const params: any[] = [tid];
        if (input?.execId) { q += " AND g.execId = ?"; params.push(input.execId); }
        if (input?.companyId) { q += " AND g.companyId = ?"; params.push(input.companyId); }
        q += " ORDER BY g.priority DESC, g.createdAt DESC";
        const rows = await rawQuery(q, params) as any[];
        return rows;
    }),

  createPiiGap: protectedProcedure
    .input(z.object({
      execId: z.number(),
      companyId: z.number(),
      piiType: z.string(),
      platform: z.string().optional(),
      discoveredDate: z.string(),
      priority: z.enum(["low", "medium", "high", "critical"]).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
        await rawExecute(
          `INSERT INTO exec_pii_gaps (execId, companyId, piiType, platform, discoveredDate, priority, analystName, notes, tenantId)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [input.execId, input.companyId, input.piiType, input.platform || null,
           input.discoveredDate, input.priority || "medium", ctx.user.name, input.notes || null, ctx.user?.tenantId ?? 1]
        );
        return { success: true };
    }),

  updatePiiGapStatus: protectedProcedure
    .input(z.object({
      id: z.number(),
      removalStatus: z.enum(["identified", "requested", "in_progress", "removed", "unable_to_remove"]),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
        const extra = input.removalStatus === "requested" ? ", removalRequestedAt = NOW()" :
                       input.removalStatus === "removed" ? ", removalConfirmedAt = NOW()" : "";
        await rawExecute(
          `UPDATE exec_pii_gaps SET removalStatus = ?${extra}, notes = COALESCE(?, notes) WHERE id = ? AND tenantId = ?`,
          [input.removalStatus, input.notes || null, input.id, ctx.user?.tenantId ?? 1]
        );
        return { success: true };
    }),

  /* ── CADENCE CONFIG ──────────────────────────────────────────────── */
  getCadenceConfig: protectedProcedure
    .input(z.object({ execId: z.number() }))
    .query(async ({ input, ctx }) => {
        const tid = ctx.user?.tenantId ?? 1;
        const _rows = await rawQuery(
          "SELECT * FROM exec_cadence_config WHERE execId = ? AND tenantId = ?", [input.execId, tid]
        ) as any[];
        const row = _rows[0];
        return row || null;
    }),

  updateCadenceConfig: protectedProcedure
    .input(z.object({
      execId: z.number(),
      dailyEnabled: z.boolean().optional(),
      weeklyEnabled: z.boolean().optional(),
      monthlyEnabled: z.boolean().optional(),
      quarterlyEnabled: z.boolean().optional(),
      dailyTime: z.string().optional(),
      weeklyDay: z.string().optional(),
      assignedAnalyst: z.string().optional(),
      autoSearchEnabled: z.boolean().optional(),
      searchKeywords: z.string().optional(),
      searchPlatforms: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
        const tid = ctx.user?.tenantId ?? 1;
        const sets: string[] = [];
        const vals: any[] = [];
        for (const [k, v] of Object.entries(input)) {
          if (k === "execId" || v === undefined) continue;
          if (typeof v === "boolean") {
            sets.push(`${k} = ?`);
            vals.push(v ? 1 : 0);
          } else {
            sets.push(`${k} = ?`);
            vals.push(v);
          }
        }
        if (sets.length === 0) return { success: true };
        vals.push(input.execId, tid);
        await rawExecute(`UPDATE exec_cadence_config SET ${sets.join(", ")} WHERE execId = ? AND tenantId = ?`, vals);
        return { success: true };
    }),

  /* ── AUTOMATED SEARCH SCHEDULES ──────────────────────────────────── */
  listSearchSchedules: protectedProcedure
    .input(z.object({ execId: z.number().optional() }).optional())
    .query(async ({ input, ctx }) => {
        const tid = ctx.user?.tenantId ?? 1;
        let q = `SELECT s.*, e.fullName as execName FROM exec_search_schedules s
          LEFT JOIN exec_profiles e ON s.execId = e.id WHERE s.tenantId = ?`;
        const params: any[] = [tid];
        if (input?.execId) { q += " AND s.execId = ?"; params.push(input.execId); }
        q += " ORDER BY s.createdAt DESC";
        const rows = await rawQuery(q, params) as any[];
        return rows;
    }),

  createSearchSchedule: protectedProcedure
    .input(z.object({
      execId: z.number(),
      companyId: z.number(),
      searchType: z.string(),
      platform: z.string(),
      query: z.string(),
      frequency: z.enum(["daily", "weekly", "monthly", "quarterly"]),
    }))
    .mutation(async ({ input, ctx }) => {
        await rawExecute(
          `INSERT INTO exec_search_schedules (execId, companyId, searchType, platform, \`query\`, frequency, createdBy, nextRunAt, tenantId)
           VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), ?)`,
          [input.execId, input.companyId, input.searchType, input.platform, input.query, input.frequency, ctx.user.name, ctx.user?.tenantId ?? 1]
        );
        return { success: true };
    }),

  toggleSearchSchedule: protectedProcedure
    .input(z.object({ id: z.number(), isActive: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
        await rawExecute("UPDATE exec_search_schedules SET isActive = ? WHERE id = ? AND tenantId = ?", [input.isActive ? 1 : 0, input.id, ctx.user?.tenantId ?? 1]);
        return { success: true };
    }),

  /* ── APPROVAL REQUESTS ───────────────────────────────────────────── */
  listApprovalRequests: protectedProcedure
    .input(z.object({ status: z.string().optional(), execId: z.number().optional() }).optional())
    .query(async ({ input, ctx }) => {
        const tid = ctx.user?.tenantId ?? 1;
        let q = `SELECT a.*, e.fullName as execName, c.companyName
          FROM exec_approval_requests a
          LEFT JOIN exec_profiles e ON a.execId = e.id
          LEFT JOIN exec_companies c ON a.companyId = c.id WHERE a.tenantId = ?`;
        const params: any[] = [tid];
        if (input?.status) { q += " AND a.status = ?"; params.push(input.status); }
        if (input?.execId) { q += " AND a.execId = ?"; params.push(input.execId); }
        q += " ORDER BY a.createdAt DESC";
        const rows = await rawQuery(q, params) as any[];
        return rows;
    }),

  createApprovalRequest: protectedProcedure
    .input(z.object({
      execId: z.number(),
      companyId: z.number(),
      requestType: z.enum(["initial_monitoring", "extended_monitoring", "pii_removal", "report_sharing"]),
      justification: z.string().optional(),
      approverName: z.string().optional(),
      approverEmail: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
        const result = await rawExecute(
          `INSERT INTO exec_approval_requests (execId, companyId, requestedBy, requestType,
            justification, approverName, approverEmail, expiresAt, tenantId)
           VALUES (?, ?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY), ?)`,
          [input.execId, input.companyId, ctx.user.name, input.requestType,
           input.justification || null, input.approverName || null, input.approverEmail || null, ctx.user?.tenantId ?? 1]
        );
        // Notify
        const _rows = await rawQuery("SELECT fullName FROM exec_profiles WHERE id = ?", [input.execId]) as any[];
        const exec = _rows[0];
        await notifyOwner({
          title: `Executive Monitoring Approval Request`,
          content: `Requested by: ${ctx.user.name}\nExecutive: ${exec?.fullName || 'Unknown'}\nType: ${input.requestType}\nJustification: ${input.justification || 'Not provided'}\n\nPlease review and approve or reject in the platform.`,
        });
        return { success: true, id: (result as any).insertId };
    }),

  processApprovalRequest: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["approved", "rejected"]),
      rejectionReason: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
        await rawExecute(
          `UPDATE exec_approval_requests SET status = ?, approverName = ?, approvedAt = NOW(),
           rejectionReason = ? WHERE id = ? AND tenantId = ?`,
          [input.status, ctx.user.name, input.rejectionReason || null, input.id, ctx.user?.tenantId ?? 1]
        );
        // If approved, update exec profile
        if (input.status === "approved") {
          const _rows = await rawQuery("SELECT execId FROM exec_approval_requests WHERE id = ?", [input.id]) as any[];
          const req = _rows[0];
          if (req) {
            await rawExecute(
              "UPDATE exec_profiles SET approvalStatus = 'approved', approvedBy = ?, approvedAt = NOW() WHERE id = ?",
              [ctx.user.name, req.execId]
            );
          }
        }
        return { success: true };
    }),

  /* ── SENTIMENT REPORTS ───────────────────────────────────────────── */
  listSentimentReports: protectedProcedure
    .input(z.object({ companyId: z.number().optional(), execId: z.number().optional(), reportType: z.string().optional() }).optional())
    .query(async ({ input, ctx }) => {
        const tid = ctx.user?.tenantId ?? 1;
        let q = "SELECT * FROM exec_sentiment_reports WHERE tenantId = ?";
        const params: any[] = [tid];
        if (input?.companyId) { q += " AND companyId = ?"; params.push(input.companyId); }
        if (input?.execId) { q += " AND execId = ?"; params.push(input.execId); }
        if (input?.reportType) { q += " AND reportType = ?"; params.push(input.reportType); }
        q += " ORDER BY createdAt DESC LIMIT 50";
        const rows = await rawQuery(q, params) as any[];
        return rows;
    }),

  generateSentimentReport: protectedProcedure
    .input(z.object({
      companyId: z.number().optional(),
      execId: z.number().optional(),
      reportType: z.enum(["daily", "weekly", "monthly", "quarterly"]),
      periodStart: z.string(),
      periodEnd: z.string(),
    }))
    .mutation(async ({ input, ctx }) => {
        let q = `SELECT sentiment, COUNT(*) as cnt,
          SUM(piiIdentified) as piiCount, SUM(potentialThreatActor) as threatCount
          FROM exec_monitoring_entries WHERE monitoringDate BETWEEN ? AND ?`;
        const params: any[] = [input.periodStart, input.periodEnd];
        if (input.execId) { q += " AND execId = ?"; params.push(input.execId); }
        if (input.companyId) { q += " AND companyId = ?"; params.push(input.companyId); }
        q += " GROUP BY sentiment";
        const rows = await rawQuery(q, params) as any[];

        let neg = 0, neu = 0, pos = 0, nstr = 0, total = 0, pii = 0, threats = 0;
        for (const r of rows) {
          const c = Number(r.cnt);
          total += c;
          pii += Number(r.piiCount || 0);
          threats += Number(r.threatCount || 0);
          if (r.sentiment === "negative") neg = c;
          else if (r.sentiment === "neutral") neu = c;
          else if (r.sentiment === "positive") pos = c;
          else if (r.sentiment === "nstr") nstr = c;
        }

        const summary = `Period: ${input.periodStart} to ${input.periodEnd}\nTotal Entries: ${total}\nNegative: ${neg} | Neutral: ${neu} | Positive: ${pos} | NSTR: ${nstr}\nPII Issues: ${pii} | Threat Actors: ${threats}`;

        const result = await rawExecute(
          `INSERT INTO exec_sentiment_reports (companyId, execId, reportType, periodStart, periodEnd,
            totalEntries, negativeCount, neutralCount, positiveCount, nstrCount,
            piiIssuesFound, threatActorsIdentified, summaryText, generatedBy, tenantId)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [input.companyId || null, input.execId || null, input.reportType,
           input.periodStart, input.periodEnd, total, neg, neu, pos, nstr,
           pii, threats, summary, ctx.user.name, ctx.user?.tenantId ?? 1]
        );
        // Send email notification with the report
        const reportId = (result as any).insertId;
        let execName = "All Executives";
        let companyName = "All Companies";
        if (input.execId) {
          const _rows = await rawQuery("SELECT fullName FROM exec_profiles WHERE id = ?", [input.execId]) as any[];
          const execRows = _rows[0];
          if (execRows) execName = execRows.fullName;
        }
        if (input.companyId) {
          const _rows = await rawQuery("SELECT companyName FROM exec_companies WHERE id = ?", [input.companyId]) as any[];
          const compRows = _rows[0];
          if (compRows) companyName = compRows.companyName;
        }

        await notifyOwner({
          title: `Executive Intelligence ${input.reportType.charAt(0).toUpperCase() + input.reportType.slice(1)} Report — ${companyName}`,
          content: [
            `📊 Executive Intelligence Sentiment Report`,
            `Report Type: ${input.reportType.toUpperCase()}`,
            `Period: ${input.periodStart} to ${input.periodEnd}`,
            `Scope: ${execName} | ${companyName}`,
            ``,
            `── Sentiment Breakdown ──`,
            `🔴 Negative: ${neg} (${total ? Math.round(neg/total*100) : 0}%)`,
            `⚪ Neutral: ${neu} (${total ? Math.round(neu/total*100) : 0}%)`,
            `🟢 Positive: ${pos} (${total ? Math.round(pos/total*100) : 0}%)`,
            `⬜ NSTR: ${nstr}`,
            ``,
            `── Key Metrics ──`,
            `Total Monitoring Entries: ${total}`,
            `PII Issues Identified: ${pii}`,
            `Threat Actors Flagged: ${threats}`,
            ``,
            `Generated by: ${ctx.user.name}`,
            `Report ID: #${reportId}`,
          ].join("\n"),
        });

        // Update delivery status
        await rawExecute(
          "UPDATE exec_sentiment_reports SET deliveryStatus = 'sent', deliveredAt = NOW() WHERE id = ?",
          [reportId]
        );

        return { success: true, id: reportId, summary, stats: { total, neg, neu, pos, nstr, pii, threats } };
    }),

  /* ── DASHBOARD STATS ─────────────────────────────────────────────── */
  getDashboard: protectedProcedure.query(async ({ ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      const _companies = await rawQuery("SELECT COUNT(*) as total FROM exec_companies WHERE status = 'active' AND tenantId = ?", [tid]) as any[];
      const companies = _companies[0];
      const _execs = await rawQuery("SELECT COUNT(*) as total FROM exec_profiles WHERE status = 'active' AND tenantId = ?", [tid]) as any[];
      const execs = _execs[0];
      const _entries24h = await rawQuery("SELECT COUNT(*) as total FROM exec_monitoring_entries WHERE monitoringDate >= DATE_SUB(CURDATE(), INTERVAL 1 DAY) AND tenantId = ?", [tid]) as any[];
      const entries24h = _entries24h[0];
      const _entries7d = await rawQuery("SELECT COUNT(*) as total FROM exec_monitoring_entries WHERE monitoringDate >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) AND tenantId = ?", [tid]) as any[];
      const entries7d = _entries7d[0];
      const _negatives7d = await rawQuery("SELECT COUNT(*) as total FROM exec_monitoring_entries WHERE sentiment = 'negative' AND monitoringDate >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) AND tenantId = ?", [tid]) as any[];
      const negatives7d = _negatives7d[0];
      const _piiOpen = await rawQuery("SELECT COUNT(*) as total FROM exec_pii_gaps WHERE removalStatus NOT IN ('removed') AND tenantId = ?", [tid]) as any[];
      const piiOpen = _piiOpen[0];
      const _pendingApprovals = await rawQuery("SELECT COUNT(*) as total FROM exec_approval_requests WHERE status = 'pending' AND tenantId = ?", [tid]) as any[];
      const pendingApprovals = _pendingApprovals[0];
      const _activeSearches = await rawQuery("SELECT COUNT(*) as total FROM exec_search_schedules WHERE isActive = 1 AND tenantId = ?", [tid]) as any[];
      const activeSearches = _activeSearches[0];

      // Sentiment trend (last 30 days)
      const trend = await rawQuery(`
        SELECT monitoringDate as date,
          SUM(sentiment='negative') as negative,
          SUM(sentiment='neutral') as neutral,
          SUM(sentiment='positive') as positive,
          SUM(sentiment='nstr') as nstr
        FROM exec_monitoring_entries
        WHERE monitoringDate >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) AND tenantId = ?
        GROUP BY monitoringDate ORDER BY monitoringDate
      `, [tid]) as any[];

      // Top execs by negative findings
      const topNegative = await rawQuery(`
        SELECT e.fullName, c.companyName, COUNT(*) as negCount
        FROM exec_monitoring_entries m
        JOIN exec_profiles e ON m.execId = e.id
        JOIN exec_companies c ON m.companyId = c.id
        WHERE m.sentiment = 'negative' AND m.monitoringDate >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) AND m.tenantId = ?
        GROUP BY m.execId, e.fullName, c.companyName ORDER BY negCount DESC LIMIT 5
      `, [tid]) as any[];

      return {
        activeCompanies: companies.total,
        activeExecs: execs.total,
        entries24h: entries24h.total,
        entries7d: entries7d.total,
        negatives7d: negatives7d.total,
        openPiiGaps: piiOpen.total,
        pendingApprovals: pendingApprovals.total,
        activeSearches: activeSearches.total,
        sentimentTrend: trend,
        topNegative,
      };
  }),

  /* ── ORP → Exec Intel Bridge ──────────────────────────────────── */
  createFromOrp: protectedProcedure
    .input(z.object({
      orpProfileId: z.number(),
      companyId: z.number(),
      cadenceType: z.enum(["daily", "weekly", "monthly", "quarterly"]).default("weekly"),
      autoSearch: z.boolean().default(true),
    }))
    .mutation(async ({ input, ctx }) => {
        // Fetch ORP profile data
        const orpRows = await rawQuery(
          `SELECT subjectName, titleCompany, piiEmails, piiPhones, piiResAddress, piiBusAddress,
                  piiAka, piiDob, piiSpouse, piiChildren, riskCategory
           FROM orp_profiles WHERE id = ?`, [input.orpProfileId]
        ) as any[];
        if (!orpRows.length) throw new TRPCError({ code: "NOT_FOUND", message: "ORP profile not found" });
        const orp = orpRows[0];
        const riskMap: Record<string, string> = { UNASSESSED: "medium", LOW: "low", MEDIUM: "medium", HIGH: "high", CRITICAL: "critical" };

        // Create executive profile
        const result = await rawExecute(
          `INSERT INTO exec_profiles (companyId, fullName, title, email, riskLevel, approvalStatus, notes, createdBy, orpProfileId, tenantId)
           VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
          [input.companyId, orp.subjectName, orp.titleCompany || "", orp.piiEmails || "",
           riskMap[orp.riskCategory] || "medium",
           `Imported from ORP. AKA: ${orp.piiAka || "N/A"}. DOB: ${orp.piiDob || "N/A"}.`,
           ctx.user?.name || "system", input.orpProfileId, ctx.user?.tenantId ?? 1]
        ) as any;
        const execId = result.insertId;

        // Auto-create PII gaps from ORP PII fields
        const piiFields = [
          { field: orp.piiEmails, type: "Email Address" },
          { field: orp.piiPhones, type: "Phone Number" },
          { field: orp.piiResAddress, type: "Home Address" },
          { field: orp.piiBusAddress, type: "Home Address" },
          { field: orp.piiDob, type: "Date of Birth" },
          { field: orp.piiSpouse, type: "Family Member Details" },
          { field: orp.piiChildren, type: "Family Member Details" },
        ];
        for (const pii of piiFields) {
          if (pii.field && pii.field.trim()) {
            await rawExecute(
              `INSERT INTO exec_pii_gaps (execId, companyId, piiType, platform, priority, notes, discoveredDate, createdBy, tenantId)
               VALUES (?, ?, ?, 'ORP Import', 'medium', ?, CURDATE(), ?, ?)`,
              [execId, input.companyId, pii.type, `Imported from ORP: ${pii.field.substring(0, 200)}`, ctx.user?.name || "system", ctx.user?.tenantId ?? 1]
            );
          }
        }

        // Set up cadence configuration
        await rawExecute(
          `INSERT INTO exec_cadence_config (execId, companyId, cadenceType, isActive, createdBy, tenantId)
           VALUES (?, ?, ?, 1, ?, ?)`,
          [execId, input.companyId, input.cadenceType, ctx.user?.name || "system", ctx.user?.tenantId ?? 1]
        );

        // Auto-create search schedules if requested
        if (input.autoSearch) {
          const defaultSearches = [
            { searchType: "sentiment", platform: "google", query: `"${orp.subjectName}"` },
            { searchType: "sentiment", platform: "news_aggregator", query: `"${orp.subjectName}"` },
            { searchType: "pii_exposure", platform: "data_broker", query: `"${orp.subjectName}"` },
            { searchType: "threat_monitoring", platform: "dark_web", query: `"${orp.subjectName}" OR "${orp.piiEmails || ""}"` },
            { searchType: "impersonation", platform: "twitter", query: `"${orp.subjectName}"` },
          ];
          for (const s of defaultSearches) {
            await rawExecute(
              `INSERT INTO exec_search_schedules (execId, companyId, searchType, platform, query, frequency, isActive, createdBy, tenantId)
               VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
              [execId, input.companyId, s.searchType, s.platform, s.query, input.cadenceType, ctx.user?.name || "system", ctx.user?.tenantId ?? 1]
            );
          }
        }

        await notifyOwner({
          title: "Executive Intelligence: New Profile from ORP",
          content: `Executive \"${orp.subjectName}\" imported from ORP #${input.orpProfileId}. Cadence: ${input.cadenceType}. Auto-search: ${input.autoSearch ? "enabled" : "disabled"}.`,
        });

        return { execId, piiGapsCreated: piiFields.filter(p => p.field?.trim()).length };
    }),

  /* ── List all cadence configs ──────────────────────────────────── */
  listCadenceConfigs: protectedProcedure
    .query(async ({ ctx }) => {
        const tid = ctx.user?.tenantId ?? 1;
        const rows = await rawQuery(
          `SELECT cc.*, ep.fullName as execName, ec.companyName
           FROM exec_cadence_config cc
           JOIN exec_profiles ep ON cc.execId = ep.id
           LEFT JOIN exec_companies ec ON cc.companyId = ec.id
           WHERE cc.tenantId = ?
           ORDER BY cc.updatedAt DESC`, [tid]
        ) as any[];
        return rows;
    }),

  /* ── List Executives (alias for listProfiles) ────────────────── */
  listExecs: protectedProcedure
    .input(z.object({ companyId: z.number().optional() }).optional())
    .query(async ({ input, ctx }) => {
        const tid = ctx.user?.tenantId ?? 1;
        let q = "SELECT p.*, c.companyName FROM exec_profiles p JOIN exec_companies c ON p.companyId = c.id WHERE p.tenantId = ?";
        const params: any[] = [tid];
        if (input?.companyId) {
          q += " AND p.companyId = ?";
          params.push(input.companyId);
        }
        q += " ORDER BY p.fullName";
        const rows = await rawQuery(q, params) as any[];
        return rows.map(decryptExecRow);
    }),

  /* ── Create Executive (alias for createProfile) ──────────────── */
  createExec: protectedProcedure
    .input(z.object({
      companyId: z.number(),
      fullName: z.string(),
      title: z.string().optional(),
      region: z.enum(['EMEA','APAC','AMER','LATAM','Global']).optional(),
      email: z.string().optional(),
      photoUrl: z.string().optional(),
      linkedinUrl: z.string().optional(),
      twitterHandle: z.string().optional(),
      riskLevel: z.enum(['low','medium','high','critical']).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
        const result = await rawExecute(
          `INSERT INTO exec_profiles (companyId, fullName, title, region, email, photoUrl, linkedinUrl, twitterHandle, riskLevel, notes, createdBy, tenantId)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [input.companyId, input.fullName, input.title || null, input.region || "Global",
           maybeEncrypt(input.email), input.photoUrl || null, maybeEncrypt(input.linkedinUrl),
           maybeEncrypt(input.twitterHandle), input.riskLevel || "medium", maybeEncrypt(input.notes), ctx.user.name, ctx.user?.tenantId ?? 1]
        );
        return { success: true, id: (result as any).insertId };
    }),
});
