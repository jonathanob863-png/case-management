/**
 * Data Export & Backup Router
 *
 * Provides admin-level data export capabilities:
 * - Per-module CSV export (cases, RAZOR, SOPs, watchlist, etc.)
 * - Full database backup as JSON
 * - Export history tracking
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery } from "../rawDb";
import { logger } from "../logger";

// Exportable data modules with their SQL queries
const EXPORT_MODULES: Record<string, { label: string; category: string; table: string; description: string }> = {
  cases: { label: "Cases", category: "Case Management", table: "cases", description: "All case records with status, priority, and assignment data" },
  case_notes: { label: "Case Notes", category: "Case Management", table: "case_notes", description: "Notes and comments attached to cases" },
  case_audit_log: { label: "Case Audit Log", category: "Case Management", table: "case_audit_log", description: "Full audit trail of case actions" },
  case_reports: { label: "Case Reports", category: "Case Management", table: "case_reports", description: "Generated reports linked to cases" },
  razor_osint: { label: "RAZOR OSINT Entries", category: "RAZOR", table: "razor_osint_entries", description: "OSINT feed entries and escalations" },
  razor_watchlist: { label: "RAZOR Watchlist", category: "RAZOR", table: "razor_watchlist", description: "Active watchlist subjects" },
  razor_shift_briefs: { label: "RAZOR Shift Briefs", category: "RAZOR", table: "razor_shift_briefs", description: "Generated shift briefing documents" },
  sops: { label: "SOPs", category: "Knowledge Base", table: "sops", description: "Standard Operating Procedures" },
  watchlist: { label: "Watchlist", category: "Intelligence", table: "watchlist", description: "Monitored entities and subjects" },
  sanctions_screenings: { label: "Sanctions Screenings", category: "Compliance", table: "sanctions_screenings", description: "Sanctions screening results and matches" },
  entity_register: { label: "Entity Register", category: "Intelligence", table: "subject_entities", description: "Registered entities (companies, individuals)" },
  country_risk: { label: "Country Risk Register", category: "Intelligence", table: "country_risk_register", description: "Country risk assessments" },
  poi_profiles: { label: "POI Profiles", category: "Intelligence", table: "poi_profiles", description: "Persons of Interest profiles" },
  team_members: { label: "Team Members", category: "Administration", table: "team_members", description: "Team member records" },
  td_tasks: { label: "T&D Tasks", category: "Training", table: "td_tasks", description: "Training and development task records" },
  notification_rules: { label: "Notification Rules", category: "Administration", table: "notification_rules", description: "Configured notification automation rules" },
  evidence_chain: { label: "Evidence Chain", category: "Compliance", table: "evidence_chain", description: "Evidence chain of custody records" },
  compliance_audits: { label: "Compliance Audits", category: "Compliance", table: "compliance_audits", description: "Audit records across frameworks" },
  iso_audits: { label: "ISO Audits", category: "Compliance", table: "iso_audits", description: "ISO audit cycles and findings" },
  report_exports: { label: "Report Export History", category: "Administration", table: "report_exports", description: "History of all report exports" },
};

function escapeCSV(val: unknown): string {
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function rowsToCSV(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map(h => escapeCSV(row[h])).join(","));
  }
  return lines.join("\n");
}

export const dataExportRouter = router({
  /** List available export modules */
  listModules: protectedProcedure.query(() => {
    return Object.entries(EXPORT_MODULES).map(([key, mod]) => ({
      key,
      ...mod,
    }));
  }),

  /** Export a specific module's data as CSV */
  exportModule: protectedProcedure
    .input(z.object({
      moduleKey: z.string(),
      format: z.enum(["csv", "json"]).default("csv"),
      limit: z.number().min(1).max(50000).default(10000),
    }))
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required for data export" });
      }

      const mod = EXPORT_MODULES[input.moduleKey];
      if (!mod) throw new TRPCError({ code: "NOT_FOUND", message: "Unknown export module" });

      try {
        const rows = await rawQuery(
          `SELECT * FROM \`${mod.table}\` ORDER BY id DESC LIMIT ?`,
          [input.limit]
        ) as Record<string, unknown>[];

        logger.info({ module: input.moduleKey, rows: rows.length, format: input.format, user: ctx.user.email }, "[DataExport] Module exported");

        if (input.format === "json") {
          return {
            data: JSON.stringify(rows, null, 2),
            filename: `${input.moduleKey}_export_${Date.now()}.json`,
            rowCount: rows.length,
            mimeType: "application/json",
          };
        }

        return {
          data: rowsToCSV(rows),
          filename: `${input.moduleKey}_export_${Date.now()}.csv`,
          rowCount: rows.length,
          mimeType: "text/csv",
        };
      } catch (err) {
        logger.error({ err, module: input.moduleKey }, "[DataExport] Export failed");
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Export failed — table may not exist yet" });
      }
    }),

  /** Full database backup — exports all core tables as JSON bundle */
  fullBackup: protectedProcedure
    .mutation(async ({ ctx }) => {
      if (ctx.user.role !== "admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required for full backup" });
      }

      const backup: Record<string, unknown[]> = {};
      const errors: string[] = [];
      let totalRows = 0;

      for (const [key, mod] of Object.entries(EXPORT_MODULES)) {
        try {
          const rows = await rawQuery(
            `SELECT * FROM \`${mod.table}\` ORDER BY id DESC LIMIT 50000`,
            []
          ) as unknown[];
          backup[key] = rows;
          totalRows += rows.length;
        } catch {
          errors.push(key);
        }
      }

      logger.info({ tables: Object.keys(backup).length, totalRows, errors: errors.length, user: ctx.user.email }, "[DataExport] Full backup generated");

      return {
        data: JSON.stringify({
          exportedAt: new Date().toISOString(),
          exportedBy: ctx.user.email,
          platform: "TriveraCore",
          version: "1.0",
          tables: backup,
          errors,
        }, null, 2),
        filename: `triveracore_full_backup_${Date.now()}.json`,
        tableCount: Object.keys(backup).length,
        totalRows,
        errors,
      };
    }),

  /** Get export stats for the admin dashboard */
  stats: protectedProcedure.query(async () => {
    const modules = Object.entries(EXPORT_MODULES);
    const stats: Array<{ key: string; label: string; category: string; rowCount: number }> = [];

    for (const [key, mod] of modules) {
      try {
        const result = await rawQuery(
          `SELECT COUNT(*) as cnt FROM \`${mod.table}\``,
          []
        ) as Array<{ cnt: number }>;
        stats.push({ key, label: mod.label, category: mod.category, rowCount: result[0]?.cnt ?? 0 });
      } catch {
        stats.push({ key, label: mod.label, category: mod.category, rowCount: -1 });
      }
    }

    return stats;
  }),
});
