import { relations } from "drizzle-orm";
import {
  users,
  cases,
  caseNotes,
  caseArchive,
  caseAuditLog,
  caseTemplates,
  caseSchedules,
  caseEvidenceFiles,
  teamMembers,
  ptoRequests,
  somPassdowns,
  scorecardMetrics,
  scorecardTargets,
  escalations,
  inAppNotifications,
  reports,
  reportExports,
  monitoringSearches,
  monitoringAlerts,
  monitoringAuditLog,
  monitoringCategories,
  orpProfiles,
  poiProfiles,
  poiCitations,
  irReports,
  ddrsReports,
  raReports,
  fincrimeReports,
  cryptoReports,
  trainees,
  traineeProgress,
  trainingModuleProgress,
  tdTasks,
  tdQcStatus,
  tdPto,
  tdHours,
  isoAudits,
  isoFindings,
  isoCorrectiveActions,
  projects,
  projectTasks,
  execCompanies,
  execProfiles,
  execMonitoringEntries,
  execPiiGaps,
  execSentimentReports,
  execSearchSchedules,
  execApprovalRequests,
} from "./schema";

// ─── Users ──────────────────────────────────────────────────────────────────
export const usersRelations = relations(users, ({ many }) => ({
  notifications: many(inAppNotifications),
}));

// ─── Cases ──────────────────────────────────────────────────────────────────
export const casesRelations = relations(cases, ({ many }) => ({
  notes: many(caseNotes),
  auditLog: many(caseAuditLog),
  evidenceFiles: many(caseEvidenceFiles),
}));

export const caseNotesRelations = relations(caseNotes, ({ one }) => ({
  case: one(cases, { fields: [caseNotes.caseId], references: [cases.id] }),
}));

export const caseAuditLogRelations = relations(caseAuditLog, ({ one }) => ({
  case: one(cases, { fields: [caseAuditLog.caseId], references: [cases.id] }),
}));

export const caseEvidenceFilesRelations = relations(caseEvidenceFiles, ({ one }) => ({
  case: one(cases, { fields: [caseEvidenceFiles.caseId], references: [cases.id] }),
}));

export const caseTemplatesRelations = relations(caseTemplates, ({ many }) => ({
  cases: many(cases),
  schedules: many(caseSchedules),
}));

// ─── Scorecard ──────────────────────────────────────────────────────────────
export const scorecardMetricsRelations = relations(scorecardMetrics, ({ many }) => ({
  targets: many(scorecardTargets),
}));

export const scorecardTargetsRelations = relations(scorecardTargets, ({ one }) => ({
  metric: one(scorecardMetrics, { fields: [scorecardTargets.metricId], references: [scorecardMetrics.id] }),
}));

// ─── Monitoring ─────────────────────────────────────────────────────────────
export const monitoringSearchesRelations = relations(monitoringSearches, ({ many }) => ({
  alerts: many(monitoringAlerts),
  auditLog: many(monitoringAuditLog),
}));

export const monitoringAlertsRelations = relations(monitoringAlerts, ({ one }) => ({
  search: one(monitoringSearches, { fields: [monitoringAlerts.searchId], references: [monitoringSearches.id] }),
}));

// ─── POI ────────────────────────────────────────────────────────────────────
export const poiProfilesRelations = relations(poiProfiles, ({ many }) => ({
  citations: many(poiCitations),
}));

export const poiCitationsRelations = relations(poiCitations, ({ one }) => ({
  profile: one(poiProfiles, { fields: [poiCitations.profileId], references: [poiProfiles.id] }),
}));

// ─── Training ───────────────────────────────────────────────────────────────
export const traineesRelations = relations(trainees, ({ many }) => ({
  progress: many(traineeProgress),
  moduleProgress: many(trainingModuleProgress),
}));

export const traineeProgressRelations = relations(traineeProgress, ({ one }) => ({
  trainee: one(trainees, { fields: [traineeProgress.traineeId], references: [trainees.id] }),
}));

// ─── ISO Audit ──────────────────────────────────────────────────────────────
export const isoAuditsRelations = relations(isoAudits, ({ many }) => ({
  findings: many(isoFindings),
}));

export const isoFindingsRelations = relations(isoFindings, ({ one, many }) => ({
  audit: one(isoAudits, { fields: [isoFindings.auditId], references: [isoAudits.id] }),
  correctiveActions: many(isoCorrectiveActions),
}));

export const isoCorrectiveActionsRelations = relations(isoCorrectiveActions, ({ one }) => ({
  finding: one(isoFindings, { fields: [isoCorrectiveActions.findingId], references: [isoFindings.id] }),
}));

// ─── Projects ───────────────────────────────────────────────────────────────
export const projectsRelations = relations(projects, ({ many }) => ({
  tasks: many(projectTasks),
}));

export const projectTasksRelations = relations(projectTasks, ({ one }) => ({
  project: one(projects, { fields: [projectTasks.projectId], references: [projects.id] }),
}));

// ─── Exec Intel ─────────────────────────────────────────────────────────────
export const execCompaniesRelations = relations(execCompanies, ({ many }) => ({
  profiles: many(execProfiles),
  monitoringEntries: many(execMonitoringEntries),
  piiGaps: many(execPiiGaps),
  sentimentReports: many(execSentimentReports),
  searchSchedules: many(execSearchSchedules),
  approvalRequests: many(execApprovalRequests),
}));

export const execProfilesRelations = relations(execProfiles, ({ one }) => ({
  company: one(execCompanies, { fields: [execProfiles.companyId], references: [execCompanies.id] }),
}));

export const execMonitoringEntriesRelations = relations(execMonitoringEntries, ({ one }) => ({
  company: one(execCompanies, { fields: [execMonitoringEntries.companyId], references: [execCompanies.id] }),
}));

export const execPiiGapsRelations = relations(execPiiGaps, ({ one }) => ({
  company: one(execCompanies, { fields: [execPiiGaps.companyId], references: [execCompanies.id] }),
}));

export const execSentimentReportsRelations = relations(execSentimentReports, ({ one }) => ({
  company: one(execCompanies, { fields: [execSentimentReports.companyId], references: [execCompanies.id] }),
}));
