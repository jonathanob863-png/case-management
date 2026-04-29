import {
  int, mysqlEnum, mysqlTable, text, longtext, timestamp, varchar, boolean, json, float, date,
  decimal, tinyint, bigint, index, datetime,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Tenant this user belongs to. Null for super-admins with cross-tenant access. */
  tenantId: int("tenantId"),
  /** Unique user identifier — set by OAuth callback (openId) or generated for local-auth users. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin", "requester", "analyst", "manager"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
  /** bcrypt hash for email+password auth (null for OAuth-only users) */
  passwordHash: varchar("passwordHash", { length: 256 }),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── PASSWORD RESET TOKENS ───────────────────────────────────────────────────
export const passwordResetTokens = mysqlTable("password_reset_tokens", {
  id: int("id").autoincrement().primaryKey(),
  /** The user's openId (matches users.openId) */
  openId: varchar("openId", { length: 64 }).notNull(),
  /** Cryptographically random token (hex, 64 chars = 32 bytes) */
  token: varchar("token", { length: 128 }).notNull().unique(),
  /** When this token expires (15 minutes from creation) */
  expiresAt: timestamp("expiresAt").notNull(),
  /** Set when the token has been consumed */
  usedAt: timestamp("usedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
export type InsertPasswordResetToken = typeof passwordResetTokens.$inferInsert;

// ─── TOOL 1: SOP BOT ─────────────────────────────────────────────────────────
export const sops = mysqlTable("sops", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  title: varchar("title", { length: 512 }).notNull(),
  category: varchar("category", { length: 128 }),
  content: text("content"),
  tags: varchar("tags", { length: 512 }),
  driveUrl: varchar("driveUrl", { length: 1024 }),
  version: varchar("version", { length: 32 }),
  owner: varchar("owner", { length: 128 }),
  sopType: varchar("sopType", { length: 32 }).default("sop"),  // sop | wi | guide
  toolKey: varchar("toolKey", { length: 128 }),  // links SOP to platform tool for training
  estimatedMinutes: int("estimatedMinutes").default(60),  // estimated time to study for training
  nextReviewDate: timestamp("nextReviewDate"),  // next scheduled review date
  reviewCycle: varchar("reviewCycle", { length: 20 }),  // quarterly | semi-annual
  reviewAssignedTo: varchar("reviewAssignedTo", { length: 128 }),  // analyst assigned to review
  reviewAssignedAt: timestamp("reviewAssignedAt"),  // when the review was delegated
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  deletedAt: timestamp("deletedAt"),
});

// ─── TOOL 2: MONITORING SEARCHES ─────────────────────────────────────────────
export const monitoringSearches = mysqlTable("monitoring_searches", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  name: varchar("name", { length: 256 }).notNull(),
  query: text("query").notNull(),
  platforms: json("platforms").$type<string[]>(),
  category: varchar("category", { length: 128 }),
  description: text("description"),
  isActive: boolean("isActive").default(true),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

// ─── TOOL 3: MONITORING ESCALATION ───────────────────────────────────────────
export const escalations = mysqlTable("escalations", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  subject: varchar("subject", { length: 512 }).notNull(),
  description: text("description"),
  severity: mysqlEnum("severity", ["low", "medium", "high", "critical"]).default("medium"),
  status: mysqlEnum("status", ["open", "in_progress", "escalated", "closed"]).default("open"),
  platform: varchar("platform", { length: 128 }),
  sourceUrl: varchar("sourceUrl", { length: 1024 }),
  assignedTo: varchar("assignedTo", { length: 128 }),
  butterflyRef: varchar("butterflyRef", { length: 256 }),
  notes: text("notes"),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

// ─── TOOL 4: T&D TASK DASHBOARD ──────────────────────────────────────────────
export const tdTasks = mysqlTable("td_tasks", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  name: varchar("name", { length: 512 }).notNull(),
  assignee: varchar("assignee", { length: 128 }),
  status: mysqlEnum("status", ["not_started", "in_progress", "on_hold", "completed"]).default("not_started"),
  priority: mysqlEnum("priority", ["low", "medium", "high", "critical"]).default("medium"),
  areaOfFocus: varchar("areaOfFocus", { length: 256 }),
  dueDate: timestamp("dueDate"),
  completedDate: timestamp("completedDate"),
  hoursSpent: float("hoursSpent").default(0),
  estimatedHours: float("estimatedHours").default(0),
  notes: text("notes"),
  smsLink: varchar("smsLink", { length: 1024 }),
  weekKey: varchar("weekKey", { length: 16 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  deletedAt: timestamp("deletedAt"),
});

export const tdQcStatus = mysqlTable("td_qc_status", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  product: varchar("product", { length: 256 }).notNull(),
  status: mysqlEnum("status", ["pass", "fail", "pending", "na"]).default("pending"),
  notes: text("notes"),
  link: varchar("link", { length: 1024 }),
  weekKey: varchar("weekKey", { length: 16 }),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const tdPto = mysqlTable("td_pto", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  coordinator: varchar("coordinator", { length: 128 }).notNull(),
  startDate: timestamp("startDate").notNull(),
  endDate: timestamp("endDate").notNull(),
  type: mysqlEnum("type", ["annual", "sick", "public_holiday", "other"]).default("annual"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const tdHours = mysqlTable("td_hours", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  coordinator: varchar("coordinator", { length: 128 }).notNull(),
  weekKey: varchar("weekKey", { length: 16 }).notNull(),
  hours: float("hours").default(0),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

// ─── TOOL 5: NEW HIRE ONBOARDING PORTAL ─────────────────────────────────────
export const trainees = mysqlTable("trainees", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  name: varchar("name", { length: 256 }).notNull(),
  email: varchar("email", { length: 320 }),
  region: varchar("region", { length: 64 }),
  coordinator: varchar("coordinator", { length: 128 }),
  startDate: timestamp("startDate"),
  currentWeek: int("currentWeek").default(1),
  status: mysqlEnum("status", ["active", "completed", "on_hold", "withdrawn"]).default("active"),
  readinessScore: float("readinessScore").default(0),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const traineeProgress = mysqlTable("trainee_progress", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  traineeId: int("traineeId").notNull(),
  week: int("week").notNull(),
  day: int("day").notNull(),
  taskName: varchar("taskName", { length: 512 }).notNull(),
  taskType: mysqlEnum("taskType", ["quiz", "reflection", "meeting", "document"]).default("quiz"),
  status: mysqlEnum("status", ["not_started", "in_progress", "completed", "skipped"]).default("not_started"),
  score: float("score"),
  notes: text("notes"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

// ─── TOOL 6: REPORTS DASHBOARD ───────────────────────────────────────────────
export const reports = mysqlTable("reports", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  title: varchar("title", { length: 512 }).notNull(),
  type: mysqlEnum("type", ["orp", "ddrs", "era", "tra", "intel", "investigation", "other"]).default("other"),
  status: mysqlEnum("status", ["draft", "in_review", "approved", "published", "archived"]).default("draft"),
  subject: varchar("subject", { length: 512 }),
  region: varchar("region", { length: 128 }),
  priority: mysqlEnum("priority", ["low", "medium", "high", "critical"]).default("medium"),
  content: text("content"),
  summary: text("summary"),
  assignedTo: varchar("assignedTo", { length: 128 }),
  reviewedBy: varchar("reviewedBy", { length: 128 }),
  docsUrl: varchar("docsUrl", { length: 1024 }),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

// ─── CASE MANAGEMENT SYSTEM ───────────────────────────────────────────────────────────────

// Case Templates (product types with default PHC/AHC)
export const caseTemplates = mysqlTable("case_templates", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  name: varchar("name", { length: 256 }).notNull().unique(),
  category: varchar("category", { length: 128 }),
  subCategory: varchar("subCategory", { length: 256 }),
  serviceType: varchar("serviceType", { length: 64 }),  // ORP, IR, DDRS, FinCrime, Crypto, RA, Monitoring, GDPR, AdHoc
  description: text("description"),
  defaultPhc: float("defaultPhc").default(0),    // Projected Hours to Complete
  reviewPhc: float("reviewPhc").default(0),       // Review hours
  slaNormalPri: varchar("slaNormalPri", { length: 64 }),
  slaHiPri: varchar("slaHiPri", { length: 64 }),
  priorityDefault: mysqlEnum("priorityDefault", ["regular", "high"]).default("regular"),
  estimatedDays: int("estimatedDays"),
  searchRequirements: text("searchRequirements"),
  reviewChecklist: text("reviewChecklist"),
  isActive: boolean("isActive").default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type CaseTemplate = typeof caseTemplates.$inferSelect;
export type InsertCaseTemplate = typeof caseTemplates.$inferInsert;

// Team Members (analyst roster)
export const teamMembers = mysqlTable("team_members", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  name: varchar("name", { length: 256 }).notNull(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  region: varchar("region", { length: 64 }).notNull(),
  role: mysqlEnum("role", ["analyst", "som", "admin"]).default("analyst"),
  smeProducts: text("smeProducts"),               // comma-separated SME product names
  team: varchar("team", { length: 128 }),
  hourlyRate: float("hourlyRate").default(0),
  ptoAllowance: float("ptoAllowance").default(25),
  ptoUsed: float("ptoUsed").default(0),
  isActive: boolean("isActive").default(true),
  weeklyCapacityHours: float("weeklyCapacityHours").default(36),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type TeamMember = typeof teamMembers.$inferSelect;
export type InsertTeamMember = typeof teamMembers.$inferInsert;

// Main Cases (Assigned Work)
export const cases = mysqlTable("cases", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  caseRef: varchar("caseRef", { length: 64 }).notNull().unique(),
  title: varchar("title", { length: 512 }).notNull(),
  template: varchar("template", { length: 256 }),   // links to caseTemplates.name
  serviceType: varchar("serviceType", { length: 64 }),  // ORP, IR, DDRS, FinCrime, Crypto, RA, Monitoring, LocationMonitor, GDPR, AdHoc
  workflowStage: varchar("workflowStage", { length: 64 }),  // current workflow stage for this service type
  status: mysqlEnum("status", ["new", "in_progress", "in_review", "on_hold", "completed"]).default("new"),
  priority: mysqlEnum("priority", ["regular", "high"]).default("regular"),
  region: varchar("region", { length: 64 }).notNull(),
  analyst: varchar("analyst", { length: 256 }),       // lead analyst name
  analystEmail: varchar("analystEmail", { length: 320 }),
  supporting: text("supporting"),                    // comma-separated supporting analyst names
  reviewer: varchar("reviewer", { length: 256 }),
  phc: float("phc").default(0),                      // Projected Hours to Complete
  ahc: float("ahc").default(0),                      // Actual Hours to Complete
  dueDate: timestamp("dueDate"),
  startedAt: timestamp("startedAt"),                  // Auto-set when status first changes to in_progress
  completedDate: timestamp("completedDate"),
  notes: text("notes"),
  isMonitoring: boolean("isMonitoring").default(false),
  isLis: boolean("isLis").default(false),             // Legal Information Sharing
  razorEntryId: int("razor_entry_id"),               // RAZOR OSINT entry ID if escalated
  templateId: int("templateId"),                      // FK to caseTemplates.id
  templateChecklist: json("templateChecklist").$type<string[]>(),  // review checklist from template
  templateSearchReqs: json("templateSearchReqs").$type<string[]>(), // search requirements from template
  checklistProgress: json("checklistProgress").$type<boolean[]>(), // analyst progress on checklist
  linkedProjectId: int("linkedProjectId"),          // FK to projects.id when case creates a project
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  deletedAt: timestamp("deletedAt"),
});
export type Case = typeof cases.$inferSelect;
export type InsertCase = typeof cases.$inferInsert;

// Case Comments / Activity
export const caseNotes = mysqlTable("case_notes", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  caseId: int("caseId").notNull(),
  content: text("content").notNull(),
  type: mysqlEnum("type", ["note", "passdown", "update", "escalation", "mention"]).default("note"),
  authorName: varchar("authorName", { length: 256 }),
  authorEmail: varchar("authorEmail", { length: 320 }),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  deletedAt: timestamp("deletedAt"),
});
export type CaseNote = typeof caseNotes.$inferSelect;

// Archive (completed cases)
export const caseArchive = mysqlTable("case_archive", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  caseRef: varchar("caseRef", { length: 64 }).notNull(),
  title: varchar("title", { length: 512 }).notNull(),
  template: varchar("template", { length: 256 }),
  priority: mysqlEnum("priority", ["regular", "high"]).default("regular"),
  region: varchar("region", { length: 64 }).notNull(),
  analyst: varchar("analyst", { length: 256 }),
  analystEmail: varchar("analystEmail", { length: 320 }),
  supporting: text("supporting"),
  reviewer: varchar("reviewer", { length: 256 }),
  phc: float("phc").default(0),
  ahc: float("ahc").default(0),
  isMonitoring: boolean("isMonitoring").default(false),
  isLis: boolean("isLis").default(false),
  notes: text("notes"),
  serviceType: varchar("serviceType", { length: 128 }),
  workflowStage: varchar("workflowStage", { length: 128 }),
  startedAt: timestamp("startedAt"),
  dueDate: timestamp("dueDate"),
  completedDate: timestamp("completedDate"),
  archivedAt: timestamp("archivedAt").defaultNow().notNull(),
  weekKey: varchar("weekKey", { length: 16 }),       // e.g. "2025-W14"
  createdAt: timestamp("createdAt").notNull(),
});
export type CaseArchive = typeof caseArchive.$inferSelect;

// PTO Requests
export const ptoRequests = mysqlTable("pto_requests", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  memberEmail: varchar("memberEmail", { length: 320 }).notNull(),
  memberName: varchar("memberName", { length: 256 }),
  region: varchar("region", { length: 64 }),
  startDate: timestamp("startDate").notNull(),
  endDate: timestamp("endDate").notNull(),
  days: float("days").default(1),
  type: mysqlEnum("type", ["annual", "sick", "public_holiday", "wfh", "other"]).default("annual"),
  status: mysqlEnum("status", ["pending", "approved", "rejected"]).default("pending"),
  notes: text("notes"),
  approvedBy: varchar("approvedBy", { length: 256 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type PtoRequest = typeof ptoRequests.$inferSelect;
export type InsertPtoRequest = typeof ptoRequests.$inferInsert;

// SOM Passdowns
export const somPassdowns = mysqlTable("som_passdowns", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  somName: varchar("somName", { length: 256 }).notNull(),
  somEmail: varchar("somEmail", { length: 320 }),
  region: varchar("region", { length: 64 }).notNull(),
  weekKey: varchar("weekKey", { length: 16 }).notNull(),
  content: text("content").notNull(),              // passdown text / notes
  highlights: text("highlights"),                  // JSON: key highlights array
  escalations: text("escalations"),                // JSON: active escalations
  staffingNotes: text("staffingNotes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type SomPassdown = typeof somPassdowns.$inferSelect;
export type InsertSomPassdown = typeof somPassdowns.$inferInsert;

// Case Audit Log
export const caseAuditLog = mysqlTable("case_audit_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  caseRef: varchar("caseRef", { length: 64 }),
  userEmail: varchar("userEmail", { length: 320 }),
  userName: varchar("userName", { length: 256 }),
  action: varchar("action", { length: 256 }).notNull(),
  level: mysqlEnum("level", ["INFO", "WARN", "ERROR", "SECURITY"]).default("INFO"),
  detail: text("detail"),
  metadata: text("metadata"),                      // JSON
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type CaseAuditEntry = typeof caseAuditLog.$inferSelect;

// ─── TOOL 8: MONITORING & SCORECARD DASHBOARD ────────────────────────────────
export const scorecardMetrics = mysqlTable("scorecard_metrics", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  weekKey: varchar("weekKey", { length: 16 }).notNull(),
  analyst: varchar("analyst", { length: 128 }),
  region: varchar("region", { length: 64 }),
  metricType: varchar("metricType", { length: 128 }).notNull(),
  value: float("value").default(0),
  target: float("target"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
// ─── TOOL 9: ONLINE RISK PROFILE ─────────────────────────────────────────────
export const orpProfiles = mysqlTable("orp_profiles", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  profileRef: varchar("profileRef", { length: 64 }).notNull().unique(),
  caseId: int("caseId"),
  subjectName: varchar("subjectName", { length: 512 }).notNull(),
  titleCompany: varchar("titleCompany", { length: 512 }),
  caseRef: varchar("caseRef", { length: 128 }),
  riskCategory: mysqlEnum("riskCategory", ["UNASSESSED", "LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("UNASSESSED"),
  mediaProfileLevel: mysqlEnum("mediaProfileLevel", ["Low", "Average", "High"]).default("Low"),
  workflowStatus: mysqlEnum("workflowStatus", ["analyst_draft", "sme_review", "analyst_accept", "ready"]).default("analyst_draft"),
  // Section content
  execSummary: text("execSummary"),
  subjectNotes: text("subjectNotes"),
  addressNotes: text("addressNotes"),
  socialMediaNotes: text("socialMediaNotes"),
  mediaNegative: text("mediaNegative"),
  mediaAffiliations: text("mediaAffiliations"),
  familyNotes: text("familyNotes"),
  cyberNotes: text("cyberNotes"),
  // Recommendations & Mitigations
  recommendations: text("recommendations"),
  // PII (stored as text — encrypt at application layer)
  piiAka: text("piiAka"),
  piiDob: text("piiDob"),
  piiResAddress: text("piiResAddress"),
  piiBusAddress: text("piiBusAddress"),
  piiPhones: text("piiPhones"),
  piiEmails: text("piiEmails"),
  piiSpouse: text("piiSpouse"),
  piiChildren: text("piiChildren"),
  // Section completion flags
  doneExec: boolean("doneExec").default(false),
  doneSubject: boolean("doneSubject").default(false),
  doneAddress: boolean("doneAddress").default(false),
  doneSocial: boolean("doneSocial").default(false),
  doneMedia: boolean("doneMedia").default(false),
  doneFamily: boolean("doneFamily").default(false),
  doneCyber: boolean("doneCyber").default(false),
  doneRecommendations: boolean("doneRecommendations").default(false),
  // Metadata
  analyst: varchar("analyst", { length: 256 }),
  timeSpentSeconds: int("timeSpentSeconds").default(0),
  reportUrl: varchar("reportUrl", { length: 1024 }),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type OrpProfile = typeof orpProfiles.$inferSelect;
export type InsertOrpProfile = typeof orpProfiles.$inferInsert;

// ─── MONITORING: POI PROFILES ─────────────────────────────────────────────────
export const poiProfiles = mysqlTable("poi_profiles", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  subjectName: varchar("subjectName", { length: 256 }).notNull(),
  caseRef: varchar("caseRef", { length: 128 }),
  reportDate: varchar("reportDate", { length: 32 }),
  employer: varchar("employer", { length: 256 }),
  jobTitle: varchar("jobTitle", { length: 256 }),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 64 }),
  address: text("address"),
  twitterHandle: varchar("twitterHandle", { length: 128 }),
  instagramHandle: varchar("instagramHandle", { length: 128 }),
  linkedInProfile: varchar("linkedInProfile", { length: 256 }),
  tiktokHandle: varchar("tiktokHandle", { length: 128 }),
  youtubeChannel: varchar("youtubeChannel", { length: 256 }),
  telegramHandle: varchar("telegramHandle", { length: 128 }),
  organizations: text("organizations"),
  associates: text("associates"),
  keywords: text("keywords"),
  excludeTerms: text("excludeTerms"),
  notes: text("notes"),
  status: mysqlEnum("status", ["draft", "active", "closed"]).default("draft").notNull(),
  analystName: varchar("analystName", { length: 128 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  deletedAt: timestamp("deletedAt"),
});

// ─── MONITORING: CITATIONS ────────────────────────────────────────────────────
export const poiCitations = mysqlTable("poi_citations", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  poiProfileId: int("poiProfileId"),
  url: text("url").notNull(),
  section: varchar("section", { length: 128 }),
  notes: text("notes"),
  addedBy: varchar("addedBy", { length: 128 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

// ─── MONITORING: WATCHLIST ────────────────────────────────────────────────────
export const watchlist = mysqlTable("watchlist", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  name: varchar("name", { length: 256 }).notNull(),
  company: varchar("company", { length: 256 }),
  reason: text("reason"),
  sentiment: mysqlEnum("sentiment", ["positive", "negative", "neutral"]).default("neutral"),
  addedBy: varchar("addedBy", { length: 128 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  deletedAt: timestamp("deletedAt"),
});

// ─── MONITORING: AUDIT LOG ────────────────────────────────────────────────────
export const monitoringAuditLog = mysqlTable("monitoring_audit_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  userEmail: varchar("userEmail", { length: 320 }),
  userName: varchar("userName", { length: 128 }),
  action: varchar("action", { length: 256 }).notNull(),
  detail: text("detail"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

// ─── MONITORING DASHBOARD: Categories & Alerts ───────────────────────────────
export const monitoringCategories = mysqlTable("monitoring_categories", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  key: varchar("key", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 128 }).notNull(),
  description: text("description"),
  icon: varchar("icon", { length: 8 }),
  color: varchar("color", { length: 32 }),
  sortOrder: int("sort_order").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const monitoringAlerts = mysqlTable("monitoring_alerts", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  categoryKey: varchar("category_key", { length: 64 }).notNull(),
  title: text("title").notNull(),
  summary: text("summary"),
  severity: mysqlEnum("severity", ["low", "medium", "high", "critical"]).default("medium").notNull(),
  status: mysqlEnum("status", ["pending", "reviewed", "escalated", "closed"]).default("pending").notNull(),
  sourceUrl: text("source_url"),
  sourceLabel: varchar("source_label", { length: 128 }),
  region: varchar("region", { length: 64 }),
  assignedTo: varchar("assigned_to", { length: 128 }),
  escalationRef: varchar("escalation_ref", { length: 64 }),
  createdBy: int("created_by"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type MonitoringCategory = typeof monitoringCategories.$inferSelect;
export type MonitoringAlert = typeof monitoringAlerts.$inferSelect;

// ─── INVESTIGATION REPORTS ────────────────────────────────────────────────────
export const irReports = mysqlTable("ir_reports", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  // Case identification
  caseName: varchar("caseName", { length: 512 }).notNull(),
  incidentDate: varchar("incidentDate", { length: 32 }),
  businessUnit: varchar("businessUnit", { length: 256 }),
  caseId: int("caseId"),
  caseRef: varchar("caseRef", { length: 64 }),
  secondaryRef: varchar("secondaryRef", { length: 64 }),
  incidentLocation: varchar("incidentLocation", { length: 512 }),
  investigator: varchar("investigator", { length: 256 }),
  department: varchar("department", { length: 512 }),
  category: varchar("category", { length: 256 }),
  subcategory: varchar("subcategory", { length: 256 }),
  // Workflow
  workflowStatus: mysqlEnum("workflowStatus", ["analyst_draft", "sme_review_1", "rtl_review", "finalized"]).default("analyst_draft"),
  isHighPriority: boolean("isHighPriority").default(false),
  // Main content sections
  basisOfInvestigation: text("basisOfInvestigation"),
  summaryOfInvestigation: text("summaryOfInvestigation"),
  findings: text("findings"),
  // Timeline (JSON)
  timeline: text("timeline"),
  timelineDescription: varchar("timelineDescription", { length: 1024 }),
  // Evidence checklist (JSON)
  evidence: text("evidence"),
  additionalEvidence: varchar("additionalEvidence", { length: 1024 }),
  // Metadata
  analyst: varchar("analyst", { length: 256 }),
  reportUrl: varchar("reportUrl", { length: 1024 }),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  deletedAt: timestamp("deletedAt"),
});
export type IrReport = typeof irReports.$inferSelect;
export type InsertIrReport = typeof irReports.$inferInsert;

// ─── DDRS REPORTS ─────────────────────────────────────────────────────────────
export const ddrsReports = mysqlTable("ddrs_reports", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  reportRef: varchar("reportRef", { length: 64 }).notNull().unique(),
  caseId: int("caseId"),
  caseRef: varchar("caseRef", { length: 64 }),
  subjectName: varchar("subjectName", { length: 512 }).notNull(),
  /** DDRS report type: individual | entity | affiliations | human_rights */
  ddrsType: varchar("ddrsType", { length: 32 }).notNull().default("entity"),
  reportType: mysqlEnum("reportType", ["Standard", "Enhanced", "Expedited", "Continuous"]).default("Standard"),
  company: varchar("company", { length: 512 }),
  region: varchar("region", { length: 128 }),
  workflowStatus: mysqlEnum("workflowStatus", ["analyst_draft", "sme_review", "analyst_accept", "ready"]).default("analyst_draft"),
  riskRating: mysqlEnum("riskRating", ["Low", "Medium", "High", "Critical"]).default("Medium"),
  // Section content stored as JSON text — keys match the section IDs per ddrsType
  sectionResponses: json("sectionResponses").$type<Record<string, string>>(),
  sectionCompleted: json("sectionCompleted").$type<Record<string, boolean>>(),
  // Legacy flat fields (kept for backward compat)
  corporateNotes: text("corporateNotes"),
  financialNotes: text("financialNotes"),
  legalNotes: text("legalNotes"),
  reputationalNotes: text("reputationalNotes"),
  sanctionsNotes: text("sanctionsNotes"),
  adverseMediaNotes: text("adverseMediaNotes"),
  pepsNotes: text("pepsNotes"),
  cyberNotes: text("cyberNotes"),
  execSummary: text("execSummary"),
  // Legacy section completion flags (kept for backward compat)
  doneCorporate: boolean("doneCorporate").default(false),
  doneFinancial: boolean("doneFinancial").default(false),
  doneLegal: boolean("doneLegal").default(false),
  doneReputational: boolean("doneReputational").default(false),
  doneSanctions: boolean("doneSanctions").default(false),
  doneAdverseMedia: boolean("doneAdverseMedia").default(false),
  donePeps: boolean("donePeps").default(false),
  doneCyber: boolean("doneCyber").default(false),
  // Metadata
  analyst: varchar("analyst", { length: 256 }),
  subjectWebsite: varchar("subjectWebsite", { length: 1024 }),
  reportDate: varchar("reportDate", { length: 32 }),
  timeSpentSeconds: int("timeSpentSeconds").default(0),
  reportUrl: varchar("reportUrl", { length: 1024 }),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type DdrsReport = typeof ddrsReports.$inferSelect;
export type InsertDdrsReport = typeof ddrsReports.$inferInsert;

// ─── RISK ASSESSMENT REPORTS ──────────────────────────────────────────────────
export const raReports = mysqlTable("ra_reports", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  reportRef: varchar("reportRef", { length: 64 }).notNull().unique(),
  caseId: int("caseId"),
  caseRef: varchar("caseRef", { length: 64 }),
  reportType: mysqlEnum("reportType", ["TRA", "ERA"]).default("TRA"),
  // TRA fields
  location: varchar("location", { length: 512 }),
  country: varchar("country", { length: 256 }),
  // ERA fields
  eventName: varchar("eventName", { length: 512 }),
  venue: varchar("venue", { length: 512 }),
  eventDate: varchar("eventDate", { length: 64 }),
  // Common
  pubDate: varchar("pubDate", { length: 32 }),
  asOfDate: varchar("asOfDate", { length: 32 }),
  riskRating: mysqlEnum("riskRating", ["Low", "Medium", "High", "Critical"]).default("Medium"),
  workflowStatus: mysqlEnum("workflowStatus", ["analyst_draft", "sme_review", "analyst_accept", "ready"]).default("analyst_draft"),
  // Section content (shared TRA + ERA)
  execSummary: text("execSummary"),
  countryOverview: text("countryOverview"),
  securityEnvironment: text("securityEnvironment"),
  terrorismNotes: text("terrorismNotes"),
  crimeNotes: text("crimeNotes"),
  civilUnrestNotes: text("civilUnrestNotes"),
  healthNotes: text("healthNotes"),
  naturalDisasterNotes: text("naturalDisasterNotes"),
  transportNotes: text("transportNotes"),
  recommendations: text("recommendations"),
  // ERA-specific sections
  venueSecurityNotes: text("venueSecurityNotes"),
  crowdManagementNotes: text("crowdManagementNotes"),
  reputationalRiskNotes: text("reputationalRiskNotes"),
  // Section completion flags (shared)
  doneExec: boolean("doneExec").default(false),
  doneCountry: boolean("doneCountry").default(false),
  doneSecurity: boolean("doneSecurity").default(false),
  doneTerrorism: boolean("doneTerrorism").default(false),
  doneCrime: boolean("doneCrime").default(false),
  doneCivilUnrest: boolean("doneCivilUnrest").default(false),
  doneHealth: boolean("doneHealth").default(false),
  doneNaturalDisaster: boolean("doneNaturalDisaster").default(false),
  doneTransport: boolean("doneTransport").default(false),
  doneRecommendations: boolean("doneRecommendations").default(false),
  // ERA-specific completion flags
  doneVenueSecurity: boolean("doneVenueSecurity").default(false),
  doneCrowdManagement: boolean("doneCrowdManagement").default(false),
  doneReputationalRisk: boolean("doneReputationalRisk").default(false),
  // Metadata
  analyst: varchar("analyst", { length: 256 }),
  timeSpentSeconds: int("timeSpentSeconds").default(0),
  reportUrl: varchar("reportUrl", { length: 1024 }),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type RaReport = typeof raReports.$inferSelect;
export type InsertRaReport = typeof raReports.$inferInsert;

// ─── SCORECARD TARGETS ────────────────────────────────────────────────────────
export const scorecardTargets = mysqlTable("scorecard_targets", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  metricKey: varchar("metricKey", { length: 64 }).notNull().unique(),
  targetValue: float("targetValue").notNull().default(0),
  updatedAt: int("updatedAt").notNull().default(0),
});
export type ScorecardTarget = typeof scorecardTargets.$inferSelect;

// ─── REPORT EXPORTS HISTORY ──────────────────────────────────────────────────
export const reportExports = mysqlTable("report_exports", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  reportType: varchar("reportType", { length: 64 }).notNull(), // "ir", "ddrs", "orp", "ra", "td_recap", "batch"
  title: varchar("title", { length: 512 }).notNull(),
  docsUrl: varchar("docsUrl", { length: 1024 }).notNull(),
  exportedBy: varchar("exportedBy", { length: 256 }),
  exportedByEmail: varchar("exportedByEmail", { length: 320 }),
  fileCount: int("fileCount").default(1),  // for batch exports
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type ReportExport = typeof reportExports.$inferSelect;
export type InsertReportExport = typeof reportExports.$inferInsert;
// ─── IN-APP NOTIFICATIONS ─────────────────────────────────────────────────────
export const inAppNotifications = mysqlTable("in_app_notifications", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  type: varchar("type", { length: 64 }).notNull(), // "sla_alert", "weekly_recap", "case_update", "smart_assign", "export"
  title: varchar("title", { length: 256 }).notNull(),
  message: text("message").notNull(),
  severity: varchar("severity", { length: 16 }).default("info"), // "info", "warning", "error", "success"
  read: boolean("read").default(false).notNull(),
  link: varchar("link", { length: 512 }), // optional deep link
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type InAppNotification = typeof inAppNotifications.$inferSelect;
export type InsertInAppNotification = typeof inAppNotifications.$inferInsert;

// ─── FINANCIAL CRIME INVESTIGATION REPORTS ───────────────────────────────────
export const fincrimeReports = mysqlTable("fincrime_reports", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  reportRef: varchar("reportRef", { length: 64 }).notNull().unique(),
  caseId: int("caseId"),
  caseRef: varchar("caseRef", { length: 64 }),
  caseName: varchar("caseName", { length: 512 }).notNull(),
  subjectName: varchar("subjectName", { length: 512 }).notNull(),
  subjectType: mysqlEnum("subjectType", ["Individual", "Entity", "Both"]).default("Individual"),
  investigator: varchar("investigator", { length: 256 }),
  region: varchar("region", { length: 128 }),
  category: mysqlEnum("category", ["Money Laundering", "Fraud", "Bribery & Corruption", "Sanctions Evasion", "Tax Evasion", "Insider Trading", "Embezzlement", "Other"]).default("Money Laundering"),
  riskRating: mysqlEnum("riskRating", ["Low", "Medium", "High", "Critical"]).default("Medium"),
  workflowStatus: mysqlEnum("workflowStatus", ["analyst_draft", "sme_review", "analyst_accept", "finalized"]).default("analyst_draft"),
  isHighPriority: boolean("isHighPriority").default(false),
  execSummary: text("execSummary"),
  subjectEntityOverview: text("subjectEntityOverview"),
  transactionTimeline: text("transactionTimeline"),
  sourceOfFundsAnalysis: text("sourceOfFundsAnalysis"),
  beneficialOwnership: text("beneficialOwnership"),
  adverseMediaSanctions: text("adverseMediaSanctions"),
  regulatoryFilings: text("regulatoryFilings"),
  financialIntelligence: text("financialIntelligence"),
  findingsTypologies: text("findingsTypologies"),
  recommendations: text("recommendations"),
  doneExecSummary: boolean("doneExecSummary").default(false),
  doneSubjectOverview: boolean("doneSubjectOverview").default(false),
  doneTransactionTimeline: boolean("doneTransactionTimeline").default(false),
  doneSourceOfFunds: boolean("doneSourceOfFunds").default(false),
  doneBeneficialOwnership: boolean("doneBeneficialOwnership").default(false),
  doneAdverseMedia: boolean("doneAdverseMedia").default(false),
  doneRegulatoryFilings: boolean("doneRegulatoryFilings").default(false),
  doneFinancialIntelligence: boolean("doneFinancialIntelligence").default(false),
  doneFindingsTypologies: boolean("doneFindingsTypologies").default(false),
  doneRecommendations: boolean("doneRecommendations").default(false),
  analyst: varchar("analyst", { length: 256 }),
  timeSpentSeconds: int("timeSpentSeconds").default(0),
  reportUrl: varchar("reportUrl", { length: 1024 }),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type FincrimeReport = typeof fincrimeReports.$inferSelect;
export type InsertFincrimeReport = typeof fincrimeReports.$inferInsert;

// ─── CRYPTO INVESTIGATION REPORTS ────────────────────────────────────────────
export const cryptoReports = mysqlTable("crypto_reports", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  reportRef: varchar("reportRef", { length: 64 }).notNull().unique(),
  caseId: int("caseId"),
  caseRef: varchar("caseRef", { length: 64 }),
  caseName: varchar("caseName", { length: 512 }).notNull(),
  walletAddress: varchar("walletAddress", { length: 256 }).notNull(),
  blockchain: mysqlEnum("blockchain", ["Bitcoin", "Ethereum", "Tron", "BNB Chain", "Solana", "Polygon", "Other"]).default("Ethereum"),
  investigator: varchar("investigator", { length: 256 }),
  category: mysqlEnum("category", ["Ransomware", "Scam / Fraud", "Darknet Market", "Stolen Funds", "Sanctions Evasion", "Money Laundering", "NFT Fraud", "Other"]).default("Scam / Fraud"),
  riskScore: int("riskScore").default(0),
  riskRating: mysqlEnum("riskRating", ["Low", "Medium", "High", "Critical"]).default("Medium"),
  workflowStatus: mysqlEnum("workflowStatus", ["analyst_draft", "sme_review", "analyst_accept", "finalized"]).default("analyst_draft"),
  isHighPriority: boolean("isHighPriority").default(false),
  execSummary: text("execSummary"),
  walletProfile: text("walletProfile"),
  transactionGraphAnalysis: text("transactionGraphAnalysis"),
  exchangeCounterpartyId: text("exchangeCounterpartyId"),
  mixerTumblerDetection: text("mixerTumblerDetection"),
  riskScoringRationale: text("riskScoringRationale"),
  attributionClustering: text("attributionClustering"),
  onOffRampAnalysis: text("onOffRampAnalysis"),
  findingsReferral: text("findingsReferral"),
  doneExecSummary: boolean("doneExecSummary").default(false),
  doneWalletProfile: boolean("doneWalletProfile").default(false),
  doneTransactionGraph: boolean("doneTransactionGraph").default(false),
  doneExchangeId: boolean("doneExchangeId").default(false),
  doneMixerDetection: boolean("doneMixerDetection").default(false),
  doneRiskScoring: boolean("doneRiskScoring").default(false),
  doneAttribution: boolean("doneAttribution").default(false),
  doneOnOffRamp: boolean("doneOnOffRamp").default(false),
  doneFindingsReferral: boolean("doneFindingsReferral").default(false),
  analyst: varchar("analyst", { length: 256 }),
  timeSpentSeconds: int("timeSpentSeconds").default(0),
  reportUrl: varchar("reportUrl", { length: 1024 }),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type CryptoReport = typeof cryptoReports.$inferSelect;
export type InsertCryptoReport = typeof cryptoReports.$inferInsert;

// ─── ISO AUDIT TRACKER ───────────────────────────────────────────────────────

export const isoAudits = mysqlTable("iso_audits", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  title: varchar("title", { length: 255 }).notNull(),
  name: varchar("name", { length: 255 }),
  standard: varchar("standard", { length: 100 }).default("ISO 27001"),
  auditType: varchar("auditType", { length: 100 }),
  scheduledDate: date("scheduledDate"),
  leadAuditor: varchar("leadAuditor", { length: 255 }),
  notes: text("notes"),
  createdBy: int("createdBy"),
  scope: text("scope"),
  status: mysqlEnum("status", ["planned", "in_progress", "completed", "overdue", "Planned", "In Progress", "Complete", "Cancelled"]).default("planned").notNull(),
  auditDate: date("auditDate"),
  completedDate: date("completedDate"),
  auditor: varchar("auditor", { length: 255 }),
  findings: int("findings").default(0),
  complianceScore: float("complianceScore"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  deletedAt: timestamp("deletedAt"),
});
export type IsoAudit = typeof isoAudits.$inferSelect;
export type InsertIsoAudit = typeof isoAudits.$inferInsert;

export const isoFindings = mysqlTable("iso_findings", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  auditId: int("auditId").notNull(),
  controlRef: varchar("controlRef", { length: 50 }),
  controlTitle: varchar("controlTitle", { length: 255 }),
  owner: varchar("owner", { length: 255 }),
  dueDate: date("dueDate"),
  evidenceUrl: text("evidenceUrl"),
  evidenceKey: text("evidenceKey"),
  standard: mysqlEnum("standard", ["ISO 27001", "ISO 27009", "DORA", "GDPR", "NIST", "SOX", "ITIL"]),
  title: varchar("title", { length: 255 }),
  description: text("description"),
  severity: mysqlEnum("severity", ["minor", "major", "critical"]),
  status: mysqlEnum("status", ["open", "in_progress", "closed", "Compliant", "Partial", "Non-Compliant", "Not Applicable"]),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
  deletedAt: timestamp("deletedAt"),
  evidenceFileName: varchar("evidenceFileName", { length: 255 }),
  riskRating: mysqlEnum("riskRating", ["Low", "Medium", "High", "Critical"]),
  findingNotes: text("findingNotes"),
  controlDomain: varchar("controlDomain", { length: 255 }),
  evidence: text("evidence"),
});
export type IsoFinding = typeof isoFindings.$inferSelect;
export type InsertIsoFinding = typeof isoFindings.$inferInsert;

export const isoCorrectiveActions = mysqlTable("iso_corrective_actions", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  findingId: int("findingId"),
  title: varchar("title", { length: 255 }),
  description: text("description"),
  assignee: varchar("assignee", { length: 255 }),
  dueDate: date("dueDate"),
  status: mysqlEnum("status", ["open", "in_progress", "completed", "overdue", "Open", "In Progress", "Pending Verification", "Closed", "Overdue"]),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
  deletedAt: timestamp("deletedAt"),
  rootCause: text("rootCause"),
  actionOwner: varchar("actionOwner", { length: 256 }),
  targetDate: timestamp("targetDate"),
  closedDate: timestamp("closedDate"),
  priority: mysqlEnum("priority", ["Low", "Medium", "High", "Critical"]),
  evidence: text("evidence"),
  standard: mysqlEnum("standard", ["ISO 27001", "ISO 27009", "DORA", "GDPR"]),
  auditId: int("auditId"),
  evidenceUrl: varchar("evidenceUrl", { length: 1024 }),
  evidenceKey: varchar("evidenceKey", { length: 512 }),
  evidenceFileName: varchar("evidenceFileName", { length: 255 }),
});
export type IsoCorrectiveAction = typeof isoCorrectiveActions.$inferSelect;
export type InsertIsoCorrectiveAction = typeof isoCorrectiveActions.$inferInsert;

export const doraControls = mysqlTable("dora_controls", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  articleRef: varchar("articleRef", { length: 20 }),
  title: varchar("title", { length: 255 }),
  chapter: varchar("chapter", { length: 100 }),
  requirement: text("requirement"),
  status: mysqlEnum("status", ["Compliant", "Partial", "Non-Compliant", "Not Applicable", "In Progress"]).default("In Progress"),
  maturityLevel: varchar("maturityLevel", { length: 50 }),
  evidence: text("evidence"),
  owner: varchar("owner", { length: 100 }),
  notes: text("notes"),
  lastReviewed: timestamp("lastReviewed"),
  nextReview: timestamp("nextReview"),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
});
export type DoraControl = typeof doraControls.$inferSelect;
export type InsertDoraControl = typeof doraControls.$inferInsert;

export const gdprControls = mysqlTable("gdpr_controls", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  articleRef: varchar("articleRef", { length: 64 }).notNull(),
  articleTitle: varchar("articleTitle", { length: 512 }).notNull(),
  requirement: text("requirement").notNull(),
  status: mysqlEnum("status", ["Compliant", "Partial", "Non-Compliant", "In Progress", "Not Applicable"]).default("In Progress").notNull(),
  evidence: text("evidence"),
  owner: varchar("owner", { length: 256 }),
  lastReviewed: timestamp("lastReviewed"),
  nextReview: timestamp("nextReview"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type GdprControl = typeof gdprControls.$inferSelect;
export type InsertGdprControl = typeof gdprControls.$inferInsert;

// ─── SOC 2 CONTROLS ──────────────────────────────────────────────────────────
export const soc2Controls = mysqlTable("soc2_controls", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  trustServiceCategory: varchar("trustServiceCategory", { length: 128 }).notNull(),  // Security, Availability, Processing Integrity, Confidentiality, Privacy
  controlRef: varchar("controlRef", { length: 32 }).notNull(),       // e.g. CC1.1, A1.1, PI1.1
  controlTitle: varchar("controlTitle", { length: 512 }).notNull(),
  criteria: text("criteria").notNull(),                               // The SOC 2 criteria text
  status: mysqlEnum("status", ["Effective", "Deficient", "Needs Improvement", "In Progress", "Not Applicable"]).default("In Progress").notNull(),
  maturityLevel: mysqlEnum("maturityLevel", ["Initial", "Managed", "Defined", "Quantitatively Managed", "Optimizing"]).default("Initial"),
  testingFrequency: mysqlEnum("testingFrequency", ["Annual", "Quarterly", "Monthly", "Continuous"]).default("Annual"),
  lastTested: timestamp("lastTested"),
  nextTest: timestamp("nextTest"),
  evidence: text("evidence"),
  owner: varchar("owner", { length: 256 }),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Soc2Control = typeof soc2Controls.$inferSelect;
export type InsertSoc2Control = typeof soc2Controls.$inferInsert;

// ─── COUNTRY RISK REGISTER ────────────────────────────────────────────────────
export const countryRiskRegister = mysqlTable("country_risk_register", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  countryName: varchar("country_name", { length: 256 }).notNull(),
  isoCode: varchar("iso_code", { length: 3 }),
  countryCode: varchar("country_code", { length: 8 }),
  region: varchar("region", { length: 64 }).default("EMEA"),
  riskRating: mysqlEnum("risk_rating", ["LOW", "MEDIUM", "HIGH", "CRITICAL", "UNASSESSED", "Low", "Medium", "Medium-Low", "Medium-High", "High", "Critical"]).default("Medium"),
  trend: mysqlEnum("trend", ["Improving", "Stable", "Deteriorating"]).default("Stable"),
  terrorismScore: int("terrorism_score").default(0),
  crimeScore: int("crime_score").default(0),
  civilUnrestScore: int("civil_unrest_score").default(0),
  healthScore: int("health_score").default(0),
  naturalDisasterScore: int("natural_disaster_score").default(0),
  transportScore: int("transport_score").default(0),
  summary: text("summary"),
  travelAdvice: text("travel_advice"),
  threatSummary: text("threat_summary"),
  politicalStability: text("political_stability"),
  securityEnvironment: text("security_environment"),
  crimeLevel: varchar("crime_level", { length: 50 }),
  healthRisks: text("health_risks"),
  travelAdvisory: varchar("travel_advisory", { length: 100 }),
  keyThreats: text("key_threats"),
  analyst: varchar("analyst", { length: 256 }),
  lastReviewedAt: timestamp("last_reviewed_at"),
  reviewedBy: varchar("reviewed_by", { length: 255 }),
  createdBy: varchar("created_by", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});
export type CountryRisk = typeof countryRiskRegister.$inferSelect;
export type InsertCountryRisk = typeof countryRiskRegister.$inferInsert;

// ─── SUBJECT / ENTITY REGISTER ───────────────────────────────────────────────
export const subjectEntities = mysqlTable("subject_entities", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  entityRef: varchar("entityRef", { length: 64 }).notNull().unique(),
  entityType: mysqlEnum("entityType", ["Person", "Organisation", "Vessel", "Vehicle", "Location", "Other"]).default("Person").notNull(),
  name: varchar("name", { length: 512 }).notNull(),
  aliases: text("aliases"),
  nationality: varchar("nationality", { length: 128 }),
  dateOfBirth: varchar("dateOfBirth", { length: 32 }),
  employer: varchar("employer", { length: 256 }),
  jobTitle: varchar("jobTitle", { length: 256 }),
  riskRating: mysqlEnum("riskRating", ["UNASSESSED", "LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("UNASSESSED"),
  linkedCaseRefs: text("linkedCaseRefs"),
  linkedOrpIds: text("linkedOrpIds"),
  linkedDdrsIds: text("linkedDdrsIds"),
  linkedWatchlistIds: text("linkedWatchlistIds"),
  linkedRazorEntryIds: text("linkedRazorEntryIds"),
  summary: text("summary"),
  notes: text("notes"),
  analyst: varchar("analyst", { length: 256 }),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type SubjectEntity = typeof subjectEntities.$inferSelect;
export type InsertSubjectEntity = typeof subjectEntities.$inferInsert;

// ─── PERIODIC REVIEWS ─────────────────────────────────────────────────────────
export const periodicReviews = mysqlTable("periodic_reviews", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  reviewRef: varchar("reviewRef", { length: 64 }).notNull().unique(),
  subjectEntityId: int("subjectEntityId"),
  subjectName: varchar("subjectName", { length: 512 }).notNull(),
  reviewType: mysqlEnum("reviewType", ["Quarterly", "Annual", "Ad-Hoc", "Triggered"]).default("Quarterly"),
  status: mysqlEnum("status", ["Draft", "In Review", "Approved", "Superseded"]).default("Draft"),
  reviewNumber: int("reviewNumber").default(1),
  previousReviewId: int("previousReviewId"),
  subjectBackground: text("subjectBackground"),
  recentActivity: text("recentActivity"),
  riskChanges: text("riskChanges"),
  newIntelligence: text("newIntelligence"),
  deltaAnalysis: text("deltaAnalysis"),
  recommendations: text("recommendations"),
  riskRating: mysqlEnum("riskRating", ["Low", "Medium", "High", "Critical"]).default("Medium"),
  previousRiskRating: mysqlEnum("previousRiskRating", ["Low", "Medium", "High", "Critical"]),
  analyst: varchar("analyst", { length: 256 }),
  dueDate: timestamp("dueDate"),
  completedAt: timestamp("completedAt"),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type PeriodicReview = typeof periodicReviews.$inferSelect;
export type InsertPeriodicReview = typeof periodicReviews.$inferInsert;

// ─── STAKEHOLDER PORTAL TOKENS ────────────────────────────────────────────────
export const stakeholderTokens = mysqlTable("stakeholder_tokens", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  token: varchar("token", { length: 128 }).notNull().unique(),
  label: varchar("label", { length: 256 }).notNull(),
  recipientName: varchar("recipientName", { length: 256 }),
  recipientEmail: varchar("recipientEmail", { length: 320 }),
  allowedSections: text("allowedSections"),
  allowedRegions: text("allowedRegions"),
  maxRiskLevel: mysqlEnum("maxRiskLevel", ["Low", "Medium", "High", "Critical"]).default("High"),
  expiresAt: timestamp("expiresAt"),
  isActive: boolean("isActive").default(true),
  lastAccessedAt: timestamp("lastAccessedAt"),
  accessCount: int("accessCount").default(0),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type StakeholderToken = typeof stakeholderTokens.$inferSelect;
export type InsertStakeholderToken = typeof stakeholderTokens.$inferInsert;

// ─── NOTIFICATION RULES ───────────────────────────────────────────────────────
export const notificationRules = mysqlTable("notification_rules", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  name: varchar("name", { length: 256 }).notNull(),
  description: text("description"),
  triggerType: mysqlEnum("triggerType", [
    "razor_severity",
    "case_sla_breach",
    "watchlist_match",
    "country_risk_change",
    "corrective_action_due",
    "new_case",
    "daily_digest",
  ]).notNull(),
  triggerParams: text("triggerParams"),
  deliveryMethod: mysqlEnum("deliveryMethod", ["in_app", "email", "both"]).default("in_app"),
  recipientUserId: int("recipientUserId"),
  recipientEmail: varchar("recipientEmail", { length: 320 }),
  isActive: boolean("isActive").default(true),
  lastTriggeredAt: timestamp("lastTriggeredAt"),
  triggerCount: int("triggerCount").default(0),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type NotificationRule = typeof notificationRules.$inferSelect;
export type InsertNotificationRule = typeof notificationRules.$inferInsert;

// ─── RSS FEED SOURCES ─────────────────────────────────────────────────────────
export const rssFeedSources = mysqlTable("rss_feed_sources", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  monitorId: varchar("monitorId", { length: 64 }).notNull(),
  name: varchar("name", { length: 256 }).notNull(),
  feedUrl: varchar("feedUrl", { length: 1024 }).notNull(),
  region: varchar("region", { length: 64 }),
  isActive: boolean("isActive").default(true),
  lastPolledAt: timestamp("lastPolledAt"),
  lastEntryCount: int("lastEntryCount").default(0),
  totalEntriesCreated: int("totalEntriesCreated").default(0),
  errorCount: int("errorCount").default(0),
  lastError: text("lastError"),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type RssFeedSource = typeof rssFeedSources.$inferSelect;
export type InsertRssFeedSource = typeof rssFeedSources.$inferInsert;

// ─── ANALYST CAPACITY & HOURS LOGGING ────────────────────────────────────────
export const analystCapacity = mysqlTable("analyst_capacity", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  analystName: varchar("analystName", { length: 256 }).notNull(),
  analystEmail: varchar("analystEmail", { length: 320 }),
  region: varchar("region", { length: 64 }),
  weekStart: varchar("weekStart", { length: 10 }).notNull(),
  totalCapacityHours: float("totalCapacityHours").default(40),
  ptoHours: float("ptoHours").default(0),
  trainingHours: float("trainingHours").default(0),
  meetingHours: float("meetingHours").default(0),
  availableHours: float("availableHours").default(40),
  allocatedHours: float("allocatedHours").default(0),
  loggedHours: float("loggedHours").default(0),
  notes: text("notes"),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type AnalystCapacity = typeof analystCapacity.$inferSelect;
export type InsertAnalystCapacity = typeof analystCapacity.$inferInsert;

export const caseTimeLogs = mysqlTable("case_time_logs", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  caseId: int("caseId").notNull(),
  caseRef: varchar("caseRef", { length: 64 }),
  analystName: varchar("analystName", { length: 256 }).notNull(),
  analystEmail: varchar("analystEmail", { length: 320 }),
  logDate: varchar("logDate", { length: 10 }).notNull(),
  hoursLogged: float("hoursLogged").notNull(),
  activityType: mysqlEnum("activityType", ["research", "writing", "review", "meeting", "admin", "other"]).default("research"),
  description: text("description"),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type CaseTimeLog = typeof caseTimeLogs.$inferSelect;
export type InsertCaseTimeLog = typeof caseTimeLogs.$inferInsert;

// ─── AUTOMATED REPORT TEMPLATES & HISTORY ────────────────────────────────────
export const automatedReports = mysqlTable("automated_reports", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  reportType: mysqlEnum("reportType", ["daily_brief", "weekly_ops", "monthly_summary", "qbr_pack", "weekly_recap"]).notNull(),
  title: varchar("title", { length: 512 }).notNull(),
  periodStart: varchar("periodStart", { length: 10 }).notNull(),
  periodEnd: varchar("periodEnd", { length: 10 }).notNull(),
  status: mysqlEnum("status", ["generating", "draft", "ready", "approved", "sent", "rejected", "archived"]).default("generating"),
  content: longtext("content"),
  recipientEmails: text("recipientEmails"),
  generatedBy: varchar("generatedBy", { length: 256 }),
  // Approval workflow
  approvedBy: varchar("approvedBy", { length: 256 }),
  approvedByEmail: varchar("approvedByEmail", { length: 320 }),
  approvedAt: timestamp("approvedAt"),
  rejectionReason: text("rejectionReason"),
  sentAt: timestamp("sentAt"),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type AutomatedReport = typeof automatedReports.$inferSelect;
export type InsertAutomatedReport = typeof automatedReports.$inferInsert;

// ─── WORKSPACE INTEGRATIONS ───────────────────────────────────────────────────
export const workspaceIntegrations = mysqlTable("workspace_integrations", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  name: varchar("name", { length: 256 }).notNull(),
  platform: mysqlEnum("platform", ["slack", "teams", "google_chat", "email"]).notNull(),
  webhookUrl: varchar("webhookUrl", { length: 2048 }),
  channelName: varchar("channelName", { length: 256 }),
  isActive: boolean("isActive").default(true),
  triggerEvents: text("triggerEvents"),
  testStatus: mysqlEnum("testStatus", ["untested", "ok", "failed"]).default("untested"),
  lastTestedAt: timestamp("lastTestedAt"),
  lastSentAt: timestamp("lastSentAt"),
  messagesSent: int("messagesSent").default(0),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type WorkspaceIntegration = typeof workspaceIntegrations.$inferSelect;
export type InsertWorkspaceIntegration = typeof workspaceIntegrations.$inferInsert;

export const workspaceEventLog = mysqlTable("workspace_event_log", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  integrationId: int("integrationId").notNull(),
  eventType: varchar("eventType", { length: 128 }).notNull(),
  payload: text("payload"),
  status: mysqlEnum("status", ["sent", "failed", "skipped"]).default("sent"),
  errorMessage: text("errorMessage"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type WorkspaceEventLog = typeof workspaceEventLog.$inferSelect;

// ─── COMPLIANCE HUB (GRC MODULE) ─────────────────────────────────────────────

export const complianceFrameworks = mysqlTable("compliance_frameworks", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  name: varchar("name", { length: 128 }).notNull(),
  acronym: varchar("acronym", { length: 32 }).notNull(),
  description: text("description"),
  status: mysqlEnum("status", ["active", "in-scope", "not-applicable", "under-review"]).default("in-scope").notNull(),
  owner: varchar("owner", { length: 128 }),
  complianceScore: int("complianceScore").default(0), // 0-100 percentage
  lastReviewDate: timestamp("lastReviewDate"),
  nextReviewDate: timestamp("nextReviewDate"),
  color: varchar("color", { length: 16 }).default("#3b82f6"), // hex for UI badge
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type ComplianceFramework = typeof complianceFrameworks.$inferSelect;
export type InsertComplianceFramework = typeof complianceFrameworks.$inferInsert;

export const complianceControls = mysqlTable("compliance_controls", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  controlRef: varchar("controlRef", { length: 64 }).notNull(), // e.g. "ISO-A.5.1"
  title: varchar("title", { length: 256 }).notNull(),
  description: text("description"),
  frameworkIds: json("frameworkIds").$type<number[]>().default([]), // array of framework IDs
  frameworkTags: json("frameworkTags").$type<string[]>().default([]), // e.g. ["ISO 27001", "NIST"]
  owner: varchar("owner", { length: 128 }),
  evidenceStatus: mysqlEnum("evidenceStatus", ["met", "partial", "gap", "not-applicable"]).default("gap").notNull(),
  lineOfDefence: mysqlEnum("lineOfDefence", ["1", "2", "3"]).default("2").notNull(),
  linkedCaseIds: json("linkedCaseIds").$type<number[]>().default([]),
  notes: text("notes"),
  lastTestedDate: timestamp("lastTestedDate"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type ComplianceControl = typeof complianceControls.$inferSelect;
export type InsertComplianceControl = typeof complianceControls.$inferInsert;

export const complianceAudits = mysqlTable("compliance_audits", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  frameworkId: int("frameworkId").notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  auditor: varchar("auditor", { length: 128 }),
  status: mysqlEnum("status", ["scheduled", "in-progress", "completed", "cancelled"]).default("scheduled").notNull(),
  scheduledDate: timestamp("scheduledDate").notNull(),
  completedDate: timestamp("completedDate"),
  scope: text("scope"),
  findings: json("findings").$type<{ controlRef: string; result: "pass" | "fail" | "na"; notes: string }[]>().default([]),
  overallResult: mysqlEnum("overallResult", ["pass", "fail", "conditional-pass"]),
  reportUrl: text("reportUrl"),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type ComplianceAudit = typeof complianceAudits.$inferSelect;
export type InsertComplianceAudit = typeof complianceAudits.$inferInsert;

export const fraudControls = mysqlTable("fraud_controls", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  controlName: varchar("controlName", { length: 256 }).notNull(),
  requirement: varchar("requirement", { length: 128 }), // e.g. "PSR Article 4", "PSD3 Article 12"
  regulation: mysqlEnum("regulation", ["PSR", "PSD3", "Both"]).default("Both").notNull(),
  status: mysqlEnum("status", ["implemented", "in-progress", "gap", "not-applicable"]).default("gap").notNull(),
  owner: varchar("owner", { length: 128 }),
  targetDate: timestamp("targetDate"),
  notes: text("notes"),
  priority: mysqlEnum("priority", ["critical", "high", "medium", "low"]).default("medium").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type FraudControl = typeof fraudControls.$inferSelect;
export type InsertFraudControl = typeof fraudControls.$inferInsert;

export const gdprBreachStakeholders = mysqlTable("gdpr_breach_stakeholders", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  breachId: int("breachId").notNull(),
  userId: int("userId"),
  name: varchar("name", { length: 128 }).notNull(),
  email: varchar("email", { length: 320 }),
  department: varchar("department", { length: 64 }), // Legal, Product, Tech, Risk, Compliance
  role: mysqlEnum("role", ["lead", "legal", "product", "tech", "risk", "compliance", "dpo", "observer"]).default("observer").notNull(),
  assignedAt: timestamp("assignedAt").defaultNow().notNull(),
});
export type GdprBreachStakeholder = typeof gdprBreachStakeholders.$inferSelect;

export const gdprBreachActions = mysqlTable("gdpr_breach_actions", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  breachId: int("breachId").notNull(),
  actionItem: text("actionItem").notNull(),
  assignedTo: varchar("assignedTo", { length: 128 }),
  assignedUserId: int("assignedUserId"),
  status: mysqlEnum("status", ["open", "in-progress", "completed", "blocked"]).default("open").notNull(),
  dueDate: timestamp("dueDate"),
  completedAt: timestamp("completedAt"),
  notes: text("notes"),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type GdprBreachAction = typeof gdprBreachActions.$inferSelect;

// ── Service Requests ─────────────────────────────────────────────────────────
export const serviceRequests = mysqlTable("service_requests", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  requestRef: varchar("requestRef", { length: 32 }).notNull(),
  requesterId: int("requesterId"),
  requesterName: varchar("requesterName", { length: 128 }).notNull(),
  requesterEmail: varchar("requesterEmail", { length: 320 }),
  requesterDepartment: varchar("requesterDepartment", { length: 128 }),
  requestType: varchar("requestType", { length: 64 }).notNull(),
  priority: mysqlEnum("sr_priority", ["low", "medium", "high", "critical"]).default("medium").notNull(),
  region: varchar("region", { length: 32 }),
  subjectName: varchar("subjectName", { length: 256 }),
  subjectType: varchar("subjectType", { length: 64 }),
  subjectRegion: varchar("subjectRegion", { length: 64 }),
  title: varchar("sr_title", { length: 512 }),
  description: text("sr_description"),
  requesterPhone: varchar("requesterPhone", { length: 64 }),
  // Template link
  templateId: int("templateId"),
  templateName: varchar("templateName", { length: 256 }),
  // Delivery preferences
  deliveryMethod: mysqlEnum("deliveryMethod", [
    "email_report", "google_docs", "dashboard_only", "presentation", "monitoring_alerts"
  ]).default("email_report"),
  deliveryFrequency: mysqlEnum("deliveryFrequency", [
    "one_time", "daily", "weekly", "monthly", "ongoing"
  ]).default("one_time"),
  deliveryRecipients: text("deliveryRecipients"),
  dateNeeded: varchar("dateNeeded", { length: 32 }),
  additionalNotes: text("additionalNotes"),
  requestDetails: json("requestDetails"),
  businessJustification: text("businessJustification"),
  gdprLawfulBasis: varchar("gdprLawfulBasis", { length: 128 }),
  gdprDataCategories: json("gdprDataCategories"),
  gdprRetentionDays: int("gdprRetentionDays"),
  gdprConfirmedAt: timestamp("gdprConfirmedAt"),
  gdprConfirmedBy: int("gdprConfirmedBy"),
  assignedAnalystId: int("assignedAnalystId"),
  assignedAnalystName: varchar("assignedAnalystName", { length: 128 }),
  status: mysqlEnum("sr_status", ["pending_gdpr", "pending_approval", "approved", "active", "completed", "rejected"]).default("pending_gdpr").notNull(),
  reviewedById: int("reviewedById"),
  reviewedByName: varchar("reviewedByName", { length: 128 }),
  managerNotes: text("managerNotes"),
  reviewedAt: timestamp("reviewedAt"),
  linkedCaseId: int("linkedCaseId"),
  dueDate: timestamp("dueDate"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  deletedAt: timestamp("deletedAt"),
});
export type ServiceRequest = typeof serviceRequests.$inferSelect;
export type InsertServiceRequest = typeof serviceRequests.$inferInsert;

export const serviceRequestComments = mysqlTable("service_request_comments", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  requestId: int("requestId").notNull(),
  authorId: int("authorId"),
  authorName: varchar("authorName", { length: 128 }).notNull(),
  content: text("content").notNull(),
  isInternal: boolean("isInternal").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type ServiceRequestComment = typeof serviceRequestComments.$inferSelect;

// ─── NIST CSF CONTROLS ────────────────────────────────────────────────────────
export const nistControls = mysqlTable("nist_controls", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  functionArea: varchar("functionArea", { length: 64 }).notNull(),   // Identify / Protect / Detect / Respond / Recover
  categoryRef: varchar("categoryRef", { length: 32 }).notNull(),     // e.g. ID.AM-1
  categoryTitle: varchar("categoryTitle", { length: 512 }).notNull(),
  subcategoryRef: varchar("subcategoryRef", { length: 32 }),
  requirement: text("requirement").notNull(),
  status: mysqlEnum("status", ["Met", "Partial", "Not Met", "In Progress", "Not Applicable"]).default("Not Met").notNull(),
  maturityLevel: mysqlEnum("maturityLevel", ["1", "2", "3", "4"]).default("1"),
  evidence: text("evidence"),
  owner: varchar("owner", { length: 256 }),
  notes: text("notes"),
  lastReviewed: timestamp("lastReviewed"),
  nextReview: timestamp("nextReview"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type NistControl = typeof nistControls.$inferSelect;
export type InsertNistControl = typeof nistControls.$inferInsert;

// ─── SOX CONTROLS ─────────────────────────────────────────────────────────────
export const soxControls = mysqlTable("sox_controls", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  section: varchar("section", { length: 64 }).notNull(),             // e.g. 302 / 404 / 906
  controlRef: varchar("controlRef", { length: 32 }).notNull(),       // e.g. SOX-302-01
  controlTitle: varchar("controlTitle", { length: 512 }).notNull(),
  requirement: text("requirement").notNull(),
  controlType: mysqlEnum("controlType", ["Preventive", "Detective", "Corrective"]).default("Preventive"),
  status: mysqlEnum("status", ["Effective", "Deficient", "Material Weakness", "In Progress", "Not Applicable"]).default("In Progress").notNull(),
  testingFrequency: mysqlEnum("testingFrequency", ["Annual", "Quarterly", "Monthly", "Continuous"]).default("Annual"),
  lastTested: timestamp("lastTested"),
  nextTest: timestamp("nextTest"),
  evidence: text("evidence"),
  owner: varchar("owner", { length: 256 }),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type SoxControl = typeof soxControls.$inferSelect;
export type InsertSoxControl = typeof soxControls.$inferInsert;

// ─── ITIL CONTROLS ────────────────────────────────────────────────────────────
export const itilControls = mysqlTable("itil_controls", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  practiceArea: varchar("practiceArea", { length: 128 }).notNull(),  // e.g. Service Desk / Change Enablement
  controlRef: varchar("controlRef", { length: 32 }).notNull(),       // e.g. ITIL-SD-01
  controlTitle: varchar("controlTitle", { length: 512 }).notNull(),
  requirement: text("requirement").notNull(),
  itilVersion: varchar("itilVersion", { length: 16 }).default("ITIL 4"),
  status: mysqlEnum("status", ["Implemented", "Partial", "Not Implemented", "In Progress", "Not Applicable"]).default("Not Implemented").notNull(),
  maturityLevel: mysqlEnum("maturityLevel", ["1", "2", "3", "4", "5"]).default("1"),
  evidence: text("evidence"),
  owner: varchar("owner", { length: 256 }),
  notes: text("notes"),
  lastReviewed: timestamp("lastReviewed"),
  nextReview: timestamp("nextReview"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type ItilControl = typeof itilControls.$inferSelect;
export type InsertItilControl = typeof itilControls.$inferInsert;

// ─── API KEYS (programmatic access) ──────────────────────────────────────────
export const apiKeys = mysqlTable("api_keys", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  name: varchar("name", { length: 256 }).notNull(),
  keyHash: varchar("keyHash", { length: 64 }).notNull().unique(),  // SHA-256 of the raw key
  keyPrefix: varchar("keyPrefix", { length: 16 }).notNull(),       // first 8 chars for display
  scopes: varchar("scopes", { length: 512 }).notNull().default("read"),  // comma-separated: read,write,admin
  createdBy: varchar("createdBy", { length: 256 }).notNull(),       // user openId
  lastUsedAt: timestamp("lastUsedAt"),
  expiresAt: timestamp("expiresAt"),
  revokedAt: timestamp("revokedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  deletedAt: timestamp("deletedAt"),
});
export type ApiKey = typeof apiKeys.$inferSelect;
export type InsertApiKey = typeof apiKeys.$inferInsert;

// ─── DEMO LEADS (access request captures from /demo page) ────────────────────
export const demoLeads = mysqlTable("demo_leads", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 256 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  organisation: varchar("organisation", { length: 256 }),
  teamSize: varchar("teamSize", { length: 64 }),
  message: text("message"),
  source: varchar("source", { length: 128 }).default("demo_page"), // e.g. demo_page, pricing, landing
  status: mysqlEnum("status", ["new", "contacted", "converted", "closed"]).default("new").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type DemoLead = typeof demoLeads.$inferSelect;
export type InsertDemoLead = typeof demoLeads.$inferInsert;

// ─── TRAINING MODULE PROGRESS ─────────────────────────────────────────────────
export const trainingModuleProgress = mysqlTable("training_module_progress", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  moduleId: varchar("moduleId", { length: 128 }).notNull(),
  completedSteps: json("completedSteps").$type<number[]>().default([]),
  sopDownloaded: boolean("sopDownloaded").default(false),
  wiDownloaded: boolean("wiDownloaded").default(false),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  tenantId: int("tenantId").notNull().default(1),
});
export type TrainingModuleProgress = typeof trainingModuleProgress.$inferSelect;
export type InsertTrainingModuleProgress = typeof trainingModuleProgress.$inferInsert;

// ─── ANALYST SCHEDULES ────────────────────────────────────────────────────────
export const analystSchedules = mysqlTable("analyst_schedules", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  workPattern: mysqlEnum("workPattern", [
    "mon_fri_5x8",
    "wed_sat_4x10",
    "sun_wed_4x10",
    "split_a",
    "split_b",
  ]).notNull(),
  shiftTime: mysqlEnum("shiftTime", [
    "am_7_5",
    "am_6_4",
    "pm_12_10",
    "pm_1_11",
  ]).notNull(),
  effectiveFrom: varchar("effectiveFrom", { length: 10 }).notNull(),
  notes: varchar("notes", { length: 512 }),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  tenantId: int("tenantId").notNull().default(1),
});
export type AnalystSchedule = typeof analystSchedules.$inferSelect;
export type InsertAnalystSchedule = typeof analystSchedules.$inferInsert;

// ─── CASE SCHEDULES (Recurring / Cadence Work) ──────────────────────────────
export const caseSchedules = mysqlTable("case_schedules", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  templateId: int("templateId").notNull(),
  title: varchar("title", { length: 512 }).notNull(),
  cadence: mysqlEnum("cadence", ["daily", "weekly", "bi_weekly", "monthly", "every_2_days", "every_3_days", "quarterly", "yearly"]).notNull(),
  region: varchar("region", { length: 64 }).notNull(),
  assignee: varchar("assignee", { length: 256 }),
  assigneeEmail: varchar("assigneeEmail", { length: 320 }),
  priority: mysqlEnum("priority", ["regular", "high"]).default("regular"),
  startDate: timestamp("startDate").notNull(),
  nextRunDate: timestamp("nextRunDate").notNull(),
  lastRunDate: timestamp("lastRunDate"),
  isActive: boolean("isActive").default(true).notNull(),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type CaseSchedule = typeof caseSchedules.$inferSelect;
export type InsertCaseSchedule = typeof caseSchedules.$inferInsert;

// ─── KYC / AML PROFILES ───────────────────────────────────────────────────────
export const kycProfiles = mysqlTable("kyc_profiles", {
  id: int("id").autoincrement().primaryKey(),
  profileRef: varchar("profileRef", { length: 64 }).notNull(),
  subjectName: varchar("subjectName", { length: 512 }).notNull(),
  subjectType: mysqlEnum("subjectType", ["Individual", "Entity", "Trust", "Fund", "PEP", "Unknown"]).default("Individual").notNull(),
  dateOfBirth: varchar("dateOfBirth", { length: 32 }),
  nationality: varchar("nationality", { length: 128 }),
  residenceCountry: varchar("residenceCountry", { length: 128 }),
  idDocuments: text("idDocuments"),
  addresses: text("addresses"),
  phoneNumbers: text("phoneNumbers"),
  emailAddresses: text("emailAddresses"),
  occupation: varchar("occupation", { length: 256 }),
  employer: varchar("employer", { length: 256 }),
  sourceOfWealth: text("sourceOfWealth"),
  sourceOfFunds: text("sourceOfFunds"),
  pepStatus: mysqlEnum("pepStatus", ["None", "Domestic PEP", "Foreign PEP", "International Organisation", "PEP Associate", "PEP Family Member"]).default("None"),
  sanctionsHit: boolean("sanctionsHit").default(false),
  adverseMediaHit: boolean("adverseMediaHit").default(false),
  overallRisk: mysqlEnum("overallRisk", ["Low", "Medium", "High", "Critical"]).default("Low"),
  riskNarrative: text("riskNarrative"),
  amlRedFlags: text("amlRedFlags"),
  socialMediaFindings: text("socialMediaFindings"),
  cryptoFindings: text("cryptoFindings"),
  workflowStatus: mysqlEnum("workflowStatus", ["draft", "in_review", "approved", "escalated", "closed"]).default("draft"),
  assignedTo: varchar("assignedTo", { length: 256 }),
  createdBy: varchar("createdBy", { length: 256 }),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  deletedAt: timestamp("deletedAt"),
  tenantId: int("tenantId").notNull().default(1),
});
export type KycProfile = typeof kycProfiles.$inferSelect;
export type InsertKycProfile = typeof kycProfiles.$inferInsert;

// ─── HR INVESTIGATIONS ────────────────────────────────────────────────────────
export const hrInvestigations = mysqlTable("hr_investigations", {
  id: int("id").autoincrement().primaryKey(),
  caseRef: varchar("caseRef", { length: 64 }).notNull(),
  title: varchar("title", { length: 512 }).notNull(),
  complaintType: mysqlEnum("complaintType", [
    "Misconduct", "Harassment", "Discrimination", "Bullying",
    "Fraud / Theft", "Policy Violation", "Whistleblower",
    "Conflict of Interest", "Data Breach", "Other"
  ]).notNull(),
  severity: mysqlEnum("severity", ["Low", "Medium", "High", "Critical"]).default("Medium"),
  status: mysqlEnum("status", [
    "intake", "preliminary_review", "formal_investigation",
    "findings_draft", "outcome_review", "closed", "appealed"
  ]).default("intake"),
  complainantName: varchar("complainantName", { length: 256 }),
  complainantAnonymous: boolean("complainantAnonymous").default(false),
  respondentName: varchar("respondentName", { length: 256 }),
  respondentDepartment: varchar("respondentDepartment", { length: 256 }),
  respondentJobTitle: varchar("respondentJobTitle", { length: 256 }),
  witnesses: text("witnesses"),
  incidentDate: varchar("incidentDate", { length: 32 }),
  reportedDate: varchar("reportedDate", { length: 32 }),
  assignedDate: varchar("assignedDate", { length: 32 }),
  targetCompletionDate: varchar("targetCompletionDate", { length: 32 }),
  closedDate: varchar("closedDate", { length: 32 }),
  incidentDescription: text("incidentDescription"),
  investigationPlan: text("investigationPlan"),
  evidenceLog: text("evidenceLog"),
  interviewNotes: text("interviewNotes"),
  findings: text("findings"),
  conclusion: text("conclusion"),
  recommendations: text("recommendations"),
  outcome: mysqlEnum("outcome", [
    "Substantiated", "Partially Substantiated", "Unsubstantiated",
    "Inconclusive", "Withdrawn", "Referred to Police"
  ]),
  disciplinaryAction: varchar("disciplinaryAction", { length: 512 }),
  checklistProgress: text("checklistProgress"),
  whoInvolved: text("whoInvolved"),
  whatHappened: text("whatHappened"),
  whenOccurred: text("whenOccurred"),
  whereOccurred: text("whereOccurred"),
  whyMotivation: text("whyMotivation"),
  investigatorName: varchar("investigatorName", { length: 256 }),
  createdBy: varchar("createdBy", { length: 256 }),
  isConfidential: boolean("isConfidential").default(true),
  gdprLawfulBasis: varchar("gdprLawfulBasis", { length: 128 }).default("Legal Obligation"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  deletedAt: timestamp("deletedAt"),
  tenantId: int("tenantId").notNull().default(1),
});
export type HrInvestigation = typeof hrInvestigations.$inferSelect;
export type InsertHrInvestigation = typeof hrInvestigations.$inferInsert;

// ─── INVESTIGATION CASE FILES (5 W's Framework) ───────────────────────────────
export const investigationCaseFiles = mysqlTable("investigation_case_files", {
  id: int("id").autoincrement().primaryKey(),
  caseRef: varchar("caseRef", { length: 64 }).notNull(),
  title: varchar("title", { length: 512 }).notNull(),
  caseType: mysqlEnum("caseType", [
    "Financial Crime", "Fraud", "Corruption", "Cyber Crime",
    "HR / Misconduct", "Physical Security", "Reputational Risk",
    "Sanctions / Compliance", "Insider Threat", "Supply Chain",
    "Counter-Terrorism", "Other"
  ]).notNull(),
  priority: mysqlEnum("priority", ["Low", "Medium", "High", "Critical"]).default("Medium"),
  status: mysqlEnum("status", [
    "intake", "scoping", "active_investigation", "analysis",
    "report_drafting", "review", "closed", "referred"
  ]).default("intake"),
  classification: mysqlEnum("classification", [
    "UNCLASSIFIED", "RESTRICTED", "CONFIDENTIAL", "SECRET"
  ]).default("RESTRICTED"),
  who: text("who"),
  what: text("what"),
  when: text("when"),
  where: text("where"),
  why: text("why"),
  how: text("how"),
  checklist: text("checklist"),
  evidenceRegister: text("evidenceRegister"),
  keyFindings: text("keyFindings"),
  executiveSummary: text("executiveSummary"),
  recommendations: text("recommendations"),
  linkedEntityGraphId: varchar("linkedEntityGraphId", { length: 64 }),
  linkedCaseId: int("linkedCaseId"),
  incidentDate: varchar("incidentDate", { length: 32 }),
  assignedDate: varchar("assignedDate", { length: 32 }),
  targetCompletionDate: varchar("targetCompletionDate", { length: 32 }),
  closedDate: varchar("closedDate", { length: 32 }),
  leadInvestigator: varchar("leadInvestigator", { length: 256 }),
  supportingInvestigators: text("supportingInvestigators"),
  createdBy: varchar("createdBy", { length: 256 }),
  region: varchar("region", { length: 128 }),
  jurisdiction: varchar("jurisdiction", { length: 256 }),
  isTemplate: boolean("isTemplate").default(false),
  isSampleCase: boolean("isSampleCase").default(false),
  gdprCompliant: boolean("gdprCompliant").default(true),
  gdprLawfulBasis: varchar("gdprLawfulBasis", { length: 128 }).default("Legal Obligation"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  deletedAt: timestamp("deletedAt"),
  tenantId: int("tenantId").notNull().default(1),
});
export type InvestigationCaseFile = typeof investigationCaseFiles.$inferSelect;
export type InsertInvestigationCaseFile = typeof investigationCaseFiles.$inferInsert;

// ─── AML SEARCH LOG ───────────────────────────────────────────────────────────
export const amlSearchLog = mysqlTable("aml_search_log", {
  id: int("id").autoincrement().primaryKey(),
  searchQuery: varchar("searchQuery", { length: 512 }).notNull(),
  searchType: mysqlEnum("searchType", [
    "social_media", "crypto_wallet", "dark_web_adjacent",
    "sanctions", "pep", "adverse_media", "company_registry",
    "court_records", "phone", "email", "domain", "ip"
  ]).notNull(),
  platform: varchar("platform", { length: 128 }),
  resultSummary: text("resultSummary"),
  riskIndicators: text("riskIndicators"),
  linkedProfileId: int("linkedProfileId"),
  conductedBy: varchar("conductedBy", { length: 256 }),
  gdprLawfulBasis: varchar("gdprLawfulBasis", { length: 128 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  tenantId: int("tenantId").notNull().default(1),
});
export type AmlSearchLog = typeof amlSearchLog.$inferSelect;
export type InsertAmlSearchLog = typeof amlSearchLog.$inferInsert;

// ─── Supply Chain / Cargo Theft Investigations ──────────────────────────────
export const supplyChainInvestigations = mysqlTable("supply_chain_investigations", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  caseRef: varchar("caseRef", { length: 64 }).notNull(),
  title: varchar("title", { length: 512 }).notNull(),
  incidentType: mysqlEnum("incidentType", [
    "Cargo Theft", "Warehouse Theft", "Freight Fraud",
    "Supply Chain Disruption", "Counterfeit Goods",
    "Diversion / Misrouting", "Internal Theft",
    "Organised Crime", "Hijacking", "Pilferage", "Other"
  ]).notNull(),
  severity: mysqlEnum("severity", ["Low", "Medium", "High", "Critical"]).default("Medium"),
  status: mysqlEnum("status", [
    "reported", "initial_assessment", "active_investigation",
    "recovery_in_progress", "evidence_review", "closed", "referred_to_law_enforcement"
  ]).default("reported"),
  region: varchar("region", { length: 64 }).default("AMER"),
  incidentDate: varchar("incidentDate", { length: 32 }),
  reportedDate: varchar("reportedDate", { length: 32 }),
  incidentLocation: varchar("incidentLocation", { length: 512 }),
  routeOrigin: varchar("routeOrigin", { length: 256 }),
  routeDestination: varchar("routeDestination", { length: 256 }),
  carrierName: varchar("carrierName", { length: 256 }),
  trackingNumbers: text("trackingNumbers"),
  goodsDescription: text("goodsDescription"),
  estimatedValue: varchar("estimatedValue", { length: 64 }),
  actualLoss: varchar("actualLoss", { length: 64 }),
  recoveredValue: varchar("recoveredValue", { length: 64 }),
  insuranceClaim: varchar("insuranceClaim", { length: 64 }),
  currency: varchar("currency", { length: 8 }).default("USD"),
  assignedAnalyst: varchar("assignedAnalyst", { length: 256 }),
  assignedDate: varchar("assignedDate", { length: 32 }),
  targetCompletionDate: varchar("targetCompletionDate", { length: 32 }),
  closedDate: varchar("closedDate", { length: 32 }),
  whoInvolved: text("whoInvolved"),
  whatHappened: text("whatHappened"),
  whenOccurred: text("whenOccurred"),
  whereOccurred: text("whereOccurred"),
  whyMotivation: text("whyMotivation"),
  evidenceLog: text("evidenceLog"),
  chainOfCustody: text("chainOfCustody"),
  interviewNotes: text("interviewNotes"),
  findings: text("findings"),
  conclusion: text("conclusion"),
  recommendations: text("recommendations"),
  lawEnforcementRef: varchar("lawEnforcementRef", { length: 128 }),
  policeReportNumber: varchar("policeReportNumber", { length: 128 }),
  createdBy: varchar("createdBy", { length: 256 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});
export type SupplyChainInvestigation = typeof supplyChainInvestigations.$inferSelect;
export type InsertSupplyChainInvestigation = typeof supplyChainInvestigations.$inferInsert;

// ─── BACKGROUND INVESTIGATIONS ──────────────────────────────────────────────
export const backgroundInvestigations = mysqlTable("background_investigations", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  caseRef: varchar("caseRef", { length: 64 }).notNull(),
  title: varchar("title", { length: 512 }).notNull(),
  caseType: mysqlEnum("caseType", [
    "Court Investigation", "Insurance Fraud", "Employment Background",
    "Asset Trace", "Missing Person", "Witness Location",
    "Surveillance", "Skip Trace", "Tenant Screening", "Other"
  ]).notNull(),
  severity: mysqlEnum("severity", ["Low", "Medium", "High", "Critical"]).default("Medium"),
  status: mysqlEnum("status", [
    "intake", "research", "field_work", "analysis",
    "report_drafting", "review", "delivered", "closed"
  ]).default("intake"),
  priority: mysqlEnum("priority", ["Routine", "Urgent", "Rush"]).default("Routine"),
  // Client info
  clientName: varchar("clientName", { length: 256 }),
  clientType: mysqlEnum("clientType", [
    "Law Firm", "Insurance Company", "Corporation",
    "Private Individual", "Government Agency", "Other"
  ]),
  clientRef: varchar("clientRef", { length: 128 }),
  clientContact: varchar("clientContact", { length: 256 }),
  clientEmail: varchar("clientEmail", { length: 320 }),
  // Subject info
  subjectName: varchar("subjectName", { length: 256 }),
  subjectDob: varchar("subjectDob", { length: 32 }),
  subjectAddress: text("subjectAddress"),
  subjectPhone: varchar("subjectPhone", { length: 64 }),
  subjectEmployer: varchar("subjectEmployer", { length: 256 }),
  subjectNotes: text("subjectNotes"),
  // Case details
  caseDescription: text("caseDescription"),
  courtName: varchar("courtName", { length: 256 }),
  courtCaseNumber: varchar("courtCaseNumber", { length: 128 }),
  insurancePolicyNumber: varchar("insurancePolicyNumber", { length: 128 }),
  claimAmount: varchar("claimAmount", { length: 64 }),
  jurisdiction: varchar("jurisdiction", { length: 256 }),
  // Investigation fields (5 W's)
  whoInvolved: text("whoInvolved"),
  whatHappened: text("whatHappened"),
  whenOccurred: text("whenOccurred"),
  whereOccurred: text("whereOccurred"),
  whyMotivation: text("whyMotivation"),
  // Evidence & findings
  searchesCompleted: text("searchesCompleted"),
  evidenceLog: text("evidenceLog"),
  interviewNotes: text("interviewNotes"),
  surveillanceLog: text("surveillanceLog"),
  findings: text("findings"),
  conclusion: text("conclusion"),
  recommendations: text("recommendations"),
  // Assignment
  assignedInvestigator: varchar("assignedInvestigator", { length: 256 }),
  assignedDate: varchar("assignedDate", { length: 32 }),
  dueDate: varchar("dueDate", { length: 32 }),
  deliveredDate: varchar("deliveredDate", { length: 32 }),
  closedDate: varchar("closedDate", { length: 32 }),
  // Billing
  hoursWorked: float("hoursWorked").default(0),
  hourlyRate: float("hourlyRate").default(0),
  expenses: float("expenses").default(0),
  totalBilled: float("totalBilled").default(0),
  billingStatus: mysqlEnum("billingStatus", ["unbilled", "invoiced", "paid"]).default("unbilled"),
  // GDPR
  gdprApplicable: boolean("gdprApplicable").default(false),
  retentionDate: varchar("retentionDate", { length: 32 }),
  // Metadata
  createdBy: varchar("createdBy", { length: 256 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  deletedAt: timestamp("deletedAt"),
});
export type BackgroundInvestigation = typeof backgroundInvestigations.$inferSelect;
export type InsertBackgroundInvestigation = typeof backgroundInvestigations.$inferInsert;


// ─── WEEKLY RECAP SCHEDULES ──────────────────────────────────────────────────
// DST-aware, region-specific weekly recap automation.
// 24/7 teams: Saturday 23:59 cutoff (week = Sun–Sat)
// Mon–Fri teams: Friday 23:59 cutoff (ready for Monday review)
export const recapSchedules = mysqlTable("recap_schedules", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  region: varchar("region", { length: 64 }).notNull(),
  timezone: varchar("timezone", { length: 64 }).notNull().default("UTC"),
  scheduleType: mysqlEnum("scheduleType", ["24_7", "mon_fri"]).notNull().default("24_7"),
  // 24/7 → cutoff Saturday 23:59 local; Mon-Fri → cutoff Friday 23:59 local
  cutoffDay: mysqlEnum("cutoffDay", ["friday", "saturday"]).notNull().default("saturday"),
  cutoffHour: int("cutoffHour").notNull().default(23),
  cutoffMinute: int("cutoffMinute").notNull().default(59),
  recipientEmails: text("recipientEmails"), // comma-separated
  isActive: boolean("isActive").default(true).notNull(),
  lastGeneratedAt: timestamp("lastGeneratedAt"),
  lastReportId: int("lastReportId"),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type RecapSchedule = typeof recapSchedules.$inferSelect;
export type InsertRecapSchedule = typeof recapSchedules.$inferInsert;

// ─── INQUIRIES (Contact Form Submissions) ────────────────────────────────────
export const inquiries = mysqlTable("inquiries", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 256 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  company: varchar("company", { length: 256 }),
  phone: varchar("phone", { length: 64 }),
  message: text("message").notNull(),
  source: varchar("source", { length: 64 }).default("landing_page"),
  status: mysqlEnum("status", ["new", "contacted", "closed"]).default("new"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  tenantId: int("tenantId").notNull().default(1),
});
export type Inquiry = typeof inquiries.$inferSelect;
export type InsertInquiry = typeof inquiries.$inferInsert;




// ─── SANCTIONS & PEP SCREENING ──────────────────────────────────────────────
export const sanctionsScreenings = mysqlTable("sanctions_screenings", {
  id: int("id").autoincrement().primaryKey(),
  /** What was screened: person, company, vessel, etc. */
  subjectType: mysqlEnum("subjectType", ["person", "company", "vessel", "other"]).default("person").notNull(),
  subjectName: varchar("subjectName", { length: 512 }).notNull(),
  /** Optional link to a case */
  caseId: int("caseId"),
  /** Optional link to a DDRS report */
  ddrsReportId: int("ddrsReportId"),
  /** Number of matches found */
  matchCount: int("matchCount").default(0),
  /** Highest match score (0-100) */
  highestScore: int("highestScore").default(0),
  /** Overall screening result */
  result: mysqlEnum("result", ["clear", "potential_match", "confirmed_match", "review_required"]).default("clear").notNull(),
  /** Full match details as JSON */
  matchDetails: json("matchDetails"),
  /** Data sources checked */
  dataSources: text("dataSources"),
  /** GDPR: consent for data retention */
  gdprConsent: boolean("gdprConsent").default(false),
  /** Who ran the screening */
  screenedBy: varchar("screenedBy", { length: 256 }),
  screenedByUserId: int("screenedByUserId"),
  /** Notes from analyst review */
  reviewNotes: text("reviewNotes"),
  reviewedBy: varchar("reviewedBy", { length: 256 }),
  reviewedAt: timestamp("reviewedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  tenantId: int("tenantId").notNull().default(1),
});
export type SanctionsScreening = typeof sanctionsScreenings.$inferSelect;
export type InsertSanctionsScreening = typeof sanctionsScreenings.$inferInsert;

// ─── COUNTRY RISK PROFILES ──────────────────────────────────────────────────
export const countryRiskProfiles = mysqlTable("country_risk_profiles", {
  id: int("id").autoincrement().primaryKey(),
  countryCode: varchar("countryCode", { length: 3 }).notNull(),
  countryName: varchar("countryName", { length: 256 }).notNull(),
  /** Composite risk score 0-100 (higher = more risk) */
  compositeScore: int("compositeScore").default(0),
  /** Individual risk category scores as JSON */
  categoryScores: json("categoryScores"),
  /** Risk level derived from composite score */
  riskLevel: mysqlEnum("riskLevel", ["low", "medium", "high", "critical"]).default("low").notNull(),
  /** Travel advisory level */
  travelAdvisory: mysqlEnum("travelAdvisory", ["normal", "exercise_caution", "reconsider_travel", "do_not_travel"]).default("normal"),
  /** Sanctions regimes active for this country */
  sanctionsRegimes: text("sanctionsRegimes"),
  /** Key risk factors narrative */
  keyRiskFactors: text("keyRiskFactors"),
  /** Data sources and last update timestamps */
  dataSources: json("dataSources"),
  /** Last time risk data was refreshed */
  lastRefreshed: timestamp("lastRefreshed"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  tenantId: int("tenantId").notNull().default(1),
});
export type CountryRiskProfile = typeof countryRiskProfiles.$inferSelect;
export type InsertCountryRiskProfile = typeof countryRiskProfiles.$inferInsert;

// ─── CORPORATE REGISTRY LOOKUPS ─────────────────────────────────────────────
export const corporateRegistryLookups = mysqlTable("corporate_registry_lookups", {
  id: int("id").autoincrement().primaryKey(),
  companyName: varchar("companyName", { length: 512 }).notNull(),
  companyNumber: varchar("companyNumber", { length: 64 }),
  jurisdiction: varchar("jurisdiction", { length: 64 }).default("GB"),
  /** Link to DDRS report */
  ddrsReportId: int("ddrsReportId"),
  /** Company profile data */
  profileData: json("profileData"),
  /** Officers/directors data */
  officersData: json("officersData"),
  /** Persons of Significant Control */
  pscData: json("pscData"),
  /** Filing history summary */
  filingHistory: json("filingHistory"),
  /** Risk flags identified */
  riskFlags: json("riskFlags"),
  /** GDPR consent */
  gdprConsent: boolean("gdprConsent").default(false),
  lookupBy: varchar("lookupBy", { length: 256 }),
  lookupByUserId: int("lookupByUserId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  tenantId: int("tenantId").notNull().default(1),
});
export type CorporateRegistryLookup = typeof corporateRegistryLookups.$inferSelect;
export type InsertCorporateRegistryLookup = typeof corporateRegistryLookups.$inferInsert;

// ─── DIGITAL FOOTPRINT SCANS ────────────────────────────────────────────────
export const digitalFootprintScans = mysqlTable("digital_footprint_scans", {
  id: int("id").autoincrement().primaryKey(),
  /** Username or identifier searched */
  searchQuery: varchar("searchQuery", { length: 256 }).notNull(),
  searchType: mysqlEnum("searchType", ["username", "email", "phone", "name"]).default("username").notNull(),
  /** Link to ORP profile */
  orpProfileId: int("orpProfileId"),
  /** Number of platforms checked */
  platformsChecked: int("platformsChecked").default(0),
  /** Number of confirmed accounts found */
  accountsFound: int("accountsFound").default(0),
  /** Detailed results per platform */
  results: json("results"),
  /** Summary of digital presence */
  presenceSummary: text("presenceSummary"),
  /** GDPR consent */
  gdprConsent: boolean("gdprConsent").default(false),
  scannedBy: varchar("scannedBy", { length: 256 }),
  scannedByUserId: int("scannedByUserId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  tenantId: int("tenantId").notNull().default(1),
});
export type DigitalFootprintScan = typeof digitalFootprintScans.$inferSelect;
export type InsertDigitalFootprintScan = typeof digitalFootprintScans.$inferInsert;

// ─── PLAYBOOK TEMPLATES (enriched definition at end of file) ────────────────

// ─── UNIFIED TEMPLATE SYSTEM (Copy-on-Write) ────────────────────────────────
// platform_templates: master/system templates that ship with the platform.
// Teams get editable copies in tenant_templates; edits never touch the originals.

export const platformTemplates = mysqlTable("platform_templates", {
  id: int("id").autoincrement().primaryKey(),
  /** Template category: case, report, playbook, review, search, sop */
  category: varchar("category", { length: 64 }).notNull(),
  /** Sub-category for grouping within a category */
  subCategory: varchar("subCategory", { length: 128 }),
  /** Human-readable name */
  name: varchar("name", { length: 512 }).notNull(),
  /** Description / overview */
  description: text("description"),
  /** Structured template content as JSON (sections, steps, checklists, etc.) */
  content: json("content"),
  /** Service type linkage (IR, DDRS, ORP, RA, FinCrime, Crypto, Monitoring, etc.) */
  serviceType: varchar("serviceType", { length: 64 }),
  /** Extra metadata as JSON (SLA, PHC, severity, MITRE IDs, etc.) */
  metadata: json("metadata"),
  /** Version string */
  version: varchar("version", { length: 32 }).default("1.0"),
  /** Whether this template is active/visible */
  isActive: boolean("isActive").default(true),
  /** System-level: true = shipped with platform, false = user-created at platform level */
  isSystem: boolean("isSystem").default(true),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type PlatformTemplate = typeof platformTemplates.$inferSelect;
export type InsertPlatformTemplate = typeof platformTemplates.$inferInsert;

export const tenantTemplates = mysqlTable("tenant_templates", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  /** FK to platform_templates.id — null if created from scratch by the team */
  sourceTemplateId: int("sourceTemplateId"),
  /** Template category: case, report, playbook, review, search, sop */
  category: varchar("category", { length: 64 }).notNull(),
  subCategory: varchar("subCategory", { length: 128 }),
  name: varchar("name", { length: 512 }).notNull(),
  description: text("description"),
  /** Editable copy of the template content (JSON) */
  content: json("content"),
  serviceType: varchar("serviceType", { length: 64 }),
  metadata: json("metadata"),
  version: varchar("version", { length: 32 }).default("1.0"),
  isActive: boolean("isActive").default(true),
  /** Who last edited this template */
  editedById: int("editedById"),
  editedByName: varchar("editedByName", { length: 256 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type TenantTemplate = typeof tenantTemplates.$inferSelect;
export type InsertTenantTemplate = typeof tenantTemplates.$inferInsert;


// ─── TRAINING PLANS (Automated) ──────────────────────────────────────────────
export const trainingPlans = mysqlTable("training_plans", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  /** Trainee name */
  traineeName: varchar("traineeName", { length: 256 }).notNull(),
  /** Trainee user ID (if they have an account) */
  traineeUserId: int("traineeUserId"),
  /** Trainer / mentor name */
  trainerName: varchar("trainerName", { length: 256 }).notNull(),
  /** Trainer user ID */
  trainerUserId: int("trainerUserId"),
  /** Role level: analyst, senior_analyst, specialist */
  roleLevel: varchar("roleLevel", { length: 64 }).notNull().default("analyst"),
  /** Start date (must be a Monday) */
  startDate: timestamp("startDate").notNull(),
  /** Number of training days (default 5 = 1 week Mon-Fri) */
  totalDays: int("totalDays").notNull().default(5),
  /** Hours per day (default 8) */
  hoursPerDay: int("hoursPerDay").notNull().default(8),
  /** Break duration in minutes (default 60) */
  breakMinutes: int("breakMinutes").notNull().default(60),
  /** Selected tool keys for training (JSON array of toolKey strings) */
  selectedTools: json("selectedTools").$type<string[]>().notNull(),
  /** Plan status */
  status: mysqlEnum("status", ["draft", "active", "completed", "cancelled"]).notNull().default("active"),
  /** Overall progress percentage (0-100) */
  progress: int("progress").notNull().default(0),
  /** Notes */
  notes: text("notes"),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type TrainingPlan = typeof trainingPlans.$inferSelect;
export type InsertTrainingPlan = typeof trainingPlans.$inferInsert;

export const trainingPlanDays = mysqlTable("training_plan_days", {
  id: int("id").autoincrement().primaryKey(),
  planId: int("planId").notNull(),
  /** Day number (1-based) */
  dayNumber: int("dayNumber").notNull(),
  /** Date for this training day */
  date: timestamp("date").notNull(),
  /** Day label (e.g., "Monday — Day 1") */
  dayLabel: varchar("dayLabel", { length: 128 }).notNull(),
  /** Schedule blocks as JSON array */
  scheduleBlocks: json("scheduleBlocks").$type<{
    startTime: string;
    endTime: string;
    duration: number; // minutes
    type: "training" | "break" | "briefing" | "practice" | "assessment";
    title: string;
    sopId: number | null;
    sopTitle: string | null;
    description: string;
    completed: boolean;
  }[]>().notNull(),
  /** Day status */
  status: mysqlEnum("status", ["upcoming", "in_progress", "completed"]).notNull().default("upcoming"),
  /** Trainer notes for this day */
  trainerNotes: text("trainerNotes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type TrainingPlanDay = typeof trainingPlanDays.$inferSelect;
export type InsertTrainingPlanDay = typeof trainingPlanDays.$inferInsert;


// ─── TRAINING QUIZZES & ASSESSMENTS ───────────────────────────────────────────────────────

export const trainingQuizzes = mysqlTable("training_quizzes", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  /** Quiz title */
  title: varchar("title", { length: 512 }).notNull(),
  /** Description / instructions */
  description: text("description"),
  /** Linked SOP ID (optional) */
  sopId: int("sopId"),
  /** Linked training plan ID (optional) */
  planId: int("planId"),
  /** Category: sop_knowledge, tool_proficiency, process_compliance, scenario_based */
  category: mysqlEnum("category", ["sop_knowledge", "tool_proficiency", "process_compliance", "scenario_based"]).notNull().default("sop_knowledge"),
  /** Questions as JSON array */
  questions: json("questions").$type<{
    id: number;
    question: string;
    type: "multiple_choice" | "true_false" | "short_answer";
    options?: string[];
    correctAnswer: string;
    explanation?: string;
    points: number;
  }[]>().notNull(),
  /** Passing score percentage (0-100) */
  passingScore: int("passingScore").notNull().default(80),
  /** Time limit in minutes (0 = no limit) */
  timeLimitMinutes: int("timeLimitMinutes").notNull().default(0),
  /** Whether quiz can be retaken */
  allowRetake: boolean("allowRetake").notNull().default(true),
  /** Max retake attempts (0 = unlimited) */
  maxAttempts: int("maxAttempts").notNull().default(3),
  /** Status */
  status: mysqlEnum("status", ["draft", "active", "archived"]).notNull().default("draft"),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type TrainingQuiz = typeof trainingQuizzes.$inferSelect;
export type InsertTrainingQuiz = typeof trainingQuizzes.$inferInsert;

export const trainingQuizAttempts = mysqlTable("training_quiz_attempts", {
  id: int("id").autoincrement().primaryKey(),
  quizId: int("quizId").notNull(),
  userId: int("userId").notNull(),
  userName: varchar("userName", { length: 256 }).notNull(),
  /** Answers as JSON array */
  answers: json("answers").$type<{
    questionId: number;
    answer: string;
    correct: boolean;
    pointsEarned: number;
  }[]>().notNull(),
  /** Total score achieved */
  score: int("score").notNull().default(0),
  /** Max possible score */
  maxScore: int("maxScore").notNull().default(0),
  /** Percentage score */
  percentage: int("percentage").notNull().default(0),
  /** Whether the attempt passed */
  passed: boolean("passed").notNull().default(false),
  /** Time taken in seconds */
  timeTakenSeconds: int("timeTakenSeconds"),
  /** Attempt number for this user+quiz */
  attemptNumber: int("attemptNumber").notNull().default(1),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  completedAt: timestamp("completedAt"),
});
export type TrainingQuizAttempt = typeof trainingQuizAttempts.$inferSelect;
export type InsertTrainingQuizAttempt = typeof trainingQuizAttempts.$inferInsert;

// ─── PROJECT DASHBOARD ───────────────────────────────────────────────────────
export const projects = mysqlTable("projects", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  /** Project reference e.g. PRJ-001 */
  projectRef: varchar("projectRef", { length: 64 }).notNull().unique(),
  /** Operational category: T&D, Audits, Reviews, SOPs, Process Improvements, Compliance, Training */
  category: mysqlEnum("category", [
    "t_and_d", "audits", "reviews", "sops",
    "process_improvements", "compliance", "training", "other"
  ]).notNull().default("other"),
  title: varchar("title", { length: 512 }).notNull(),
  description: text("description"),
  /** Kanban status */
  status: mysqlEnum("status", ["backlog", "in_progress", "review", "completed", "archived"]).notNull().default("backlog"),
  priority: mysqlEnum("priority", ["low", "medium", "high", "critical"]).notNull().default("medium"),
  /** Assigned owner */
  owner: varchar("owner", { length: 256 }),
  ownerEmail: varchar("ownerEmail", { length: 320 }),
  /** Due date */
  dueDate: varchar("dueDate", { length: 32 }),
  /** Start date */
  startDate: varchar("startDate", { length: 32 }),
  /** Notes / additional context */
  notes: text("notes"),
  /** Template key used to create this project (null if custom) */
  templateKey: varchar("templateKey", { length: 128 }),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Project = typeof projects.$inferSelect;
export type InsertProject = typeof projects.$inferInsert;

export const projectTasks = mysqlTable("project_tasks", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull(),
  /** Task title */
  title: varchar("title", { length: 512 }).notNull(),
  /** Optional description */
  description: text("description"),
  /** Completion status */
  completed: boolean("completed").default(false),
  /** Sort order within the project */
  sortOrder: int("sortOrder").default(0),
  /** Assignee */
  assignee: varchar("assignee", { length: 256 }),
  /** Due date for this specific task */
  dueDate: varchar("dueDate", { length: 32 }),
  /** Section grouping within the project (e.g. "Planning", "Execution", "Review") */
  section: varchar("section", { length: 128 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type ProjectTask = typeof projectTasks.$inferSelect;
export type InsertProjectTask = typeof projectTasks.$inferInsert;

// ─── CASE EVIDENCE FILES ──────────────────────────────────────────────────────
export const caseEvidenceFiles = mysqlTable("case_evidence_files", {
  id: int("id").autoincrement().primaryKey(),
  caseId: int("caseId").notNull(),
  caseRef: varchar("caseRef", { length: 64 }).notNull(),
  fileName: varchar("fileName", { length: 512 }).notNull(),
  fileKey: varchar("fileKey", { length: 1024 }).notNull(),
  fileUrl: varchar("fileUrl", { length: 2048 }).notNull(),
  fileSize: int("fileSize").default(0),
  mimeType: varchar("mimeType", { length: 128 }).default("application/octet-stream"),
  category: mysqlEnum("category", [
    "witness_statement", "cctv_footage", "email_correspondence", "financial_record",
    "identity_document", "contract", "screenshot", "audio_recording",
    "forensic_report", "legal_document", "other"
  ]).default("other"),
  description: text("description"),
  classification: mysqlEnum("classification", [
    "UNCLASSIFIED", "RESTRICTED", "CONFIDENTIAL", "SECRET"
  ]).default("RESTRICTED"),
  uploadedById: varchar("uploadedById", { length: 128 }).notNull(),
  uploadedByName: varchar("uploadedByName", { length: 256 }).notNull(),
  isoAuditId: int("isoAuditId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  deletedAt: timestamp("deletedAt"),
});
export type CaseEvidenceFile = typeof caseEvidenceFiles.$inferSelect;
export type InsertCaseEvidenceFile = typeof caseEvidenceFiles.$inferInsert;


// ─── EXECUTIVE PROTECTION TABLES ──────────────────────────────────────────────

export const execCompanies = mysqlTable("exec_companies", {
  id: int("id").autoincrement().primaryKey(),
  companyName: varchar("companyName", { length: 512 }).notNull(),
  industry: varchar("industry", { length: 256 }),
  region: varchar("region", { length: 64 }).default("Global"),
  riskLevel: mysqlEnum("riskLevel", ["low", "medium", "high", "critical"]).default("medium"),
  status: mysqlEnum("status", ["active", "paused", "archived"]).default("active"),
  notes: text("notes"),
  createdBy: varchar("createdBy", { length: 256 }),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
  tenantId: int("tenantId"),
});
export type ExecCompany = typeof execCompanies.$inferSelect;
export type InsertExecCompany = typeof execCompanies.$inferInsert;

export const execProfiles = mysqlTable("exec_profiles", {
  id: int("id").autoincrement().primaryKey(),
  companyId: int("companyId").notNull(),
  fullName: varchar("fullName", { length: 512 }).notNull(),
  title: varchar("title", { length: 512 }),
  region: mysqlEnum("region", ["EMEA", "APAC", "AMER", "LATAM", "Global"]).default("Global"),
  email: varchar("email", { length: 320 }),
  photoUrl: text("photoUrl"),
  linkedinUrl: text("linkedinUrl"),
  twitterHandle: varchar("twitterHandle", { length: 256 }),
  riskLevel: mysqlEnum("riskLevel", ["low", "medium", "high", "critical"]).default("medium"),
  status: mysqlEnum("status", ["active", "paused", "archived"]).default("active"),
  approvalStatus: mysqlEnum("approvalStatus", ["pending", "approved", "rejected"]).default("pending"),
  approvedBy: varchar("approvedBy", { length: 256 }),
  approvedAt: timestamp("approvedAt"),
  notes: text("notes"),
  createdBy: varchar("createdBy", { length: 256 }),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
  orpProfileId: int("orpProfileId"),
  tenantId: int("tenantId").default(1),
});
export type ExecProfile = typeof execProfiles.$inferSelect;
export type InsertExecProfile = typeof execProfiles.$inferInsert;

export const execMonitoringEntries = mysqlTable("exec_monitoring_entries", {
  id: int("id").autoincrement().primaryKey(),
  execId: int("execId").notNull(),
  companyId: int("companyId").notNull(),
  analystName: varchar("analystName", { length: 256 }).notNull(),
  monitoringDate: date("monitoringDate").notNull(),
  cadenceType: mysqlEnum("cadenceType", ["daily", "weekly", "monthly", "quarterly"]).notNull().default("daily"),
  sentiment: mysqlEnum("sentiment", ["negative", "neutral", "positive", "nstr"]).notNull(),
  summary: text("summary").notNull(),
  potentialThreatActor: boolean("potentialThreatActor").default(false),
  sourceUrl: text("sourceUrl"),
  sourceType: varchar("sourceType", { length: 256 }),
  piiIdentified: boolean("piiIdentified").default(false),
  piiDetails: text("piiDetails"),
  severity: mysqlEnum("severity", ["low", "medium", "high", "critical"]).default("medium"),
  actionRequired: boolean("actionRequired").default(false),
  actionTaken: text("actionTaken"),
  status: mysqlEnum("status", ["draft", "submitted", "reviewed", "escalated"]).default("submitted"),
  reviewedBy: varchar("reviewedBy", { length: 256 }),
  reviewedAt: timestamp("reviewedAt"),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
  tenantId: int("tenantId").default(1),
});
export type ExecMonitoringEntry = typeof execMonitoringEntries.$inferSelect;
export type InsertExecMonitoringEntry = typeof execMonitoringEntries.$inferInsert;

export const execPiiGaps = mysqlTable("exec_pii_gaps", {
  id: int("id").autoincrement().primaryKey(),
  execId: int("execId").notNull(),
  companyId: int("companyId").notNull(),
  piiType: varchar("piiType", { length: 256 }).notNull(),
  platform: varchar("platform", { length: 256 }),
  discoveredDate: date("discoveredDate").notNull(),
  removalStatus: mysqlEnum("removalStatus", ["identified", "requested", "in_progress", "removed", "unable_to_remove"]).default("identified"),
  removalRequestedAt: timestamp("removalRequestedAt"),
  removalConfirmedAt: timestamp("removalConfirmedAt"),
  analystName: varchar("analystName", { length: 256 }),
  notes: text("notes"),
  priority: mysqlEnum("priority", ["low", "medium", "high", "critical"]).default("medium"),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
  tenantId: int("tenantId").default(1),
});
export type ExecPiiGap = typeof execPiiGaps.$inferSelect;
export type InsertExecPiiGap = typeof execPiiGaps.$inferInsert;

export const execSentimentReports = mysqlTable("exec_sentiment_reports", {
  id: int("id").autoincrement().primaryKey(),
  companyId: int("companyId"),
  execId: int("execId"),
  reportType: mysqlEnum("reportType", ["daily", "weekly", "monthly", "quarterly"]).notNull(),
  periodStart: date("periodStart").notNull(),
  periodEnd: date("periodEnd").notNull(),
  totalEntries: int("totalEntries").default(0),
  negativeCount: int("negativeCount").default(0),
  neutralCount: int("neutralCount").default(0),
  positiveCount: int("positiveCount").default(0),
  nstrCount: int("nstrCount").default(0),
  piiIssuesFound: int("piiIssuesFound").default(0),
  threatActorsIdentified: int("threatActorsIdentified").default(0),
  summaryText: text("summaryText"),
  generatedBy: varchar("generatedBy", { length: 256 }),
  sentTo: text("sentTo"),
  sentAt: timestamp("sentAt"),
  createdAt: timestamp("createdAt").defaultNow(),
  tenantId: int("tenantId").default(1),
});
export type ExecSentimentReport = typeof execSentimentReports.$inferSelect;
export type InsertExecSentimentReport = typeof execSentimentReports.$inferInsert;

export const execSearchSchedules = mysqlTable("exec_search_schedules", {
  id: int("id").autoincrement().primaryKey(),
  execId: int("execId").notNull(),
  companyId: int("companyId").notNull(),
  searchType: varchar("searchType", { length: 128 }).notNull(),
  platform: varchar("platform", { length: 256 }).notNull(),
  query: text("query").notNull(),
  frequency: mysqlEnum("frequency", ["daily", "weekly", "monthly", "quarterly"]).notNull().default("daily"),
  isActive: boolean("isActive").default(true),
  lastRunAt: timestamp("lastRunAt"),
  nextRunAt: timestamp("nextRunAt"),
  resultCount: int("resultCount").default(0),
  createdBy: varchar("createdBy", { length: 256 }),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
  tenantId: int("tenantId").default(1),
});
export type ExecSearchSchedule = typeof execSearchSchedules.$inferSelect;
export type InsertExecSearchSchedule = typeof execSearchSchedules.$inferInsert;

export const execApprovalRequests = mysqlTable("exec_approval_requests", {
  id: int("id").autoincrement().primaryKey(),
  execId: int("execId").notNull(),
  companyId: int("companyId").notNull(),
  requestedBy: varchar("requestedBy", { length: 256 }).notNull(),
  requestType: mysqlEnum("requestType", ["initial_monitoring", "extended_monitoring", "pii_removal", "report_sharing"]).default("initial_monitoring"),
  justification: text("justification"),
  status: mysqlEnum("status", ["pending", "approved", "rejected", "expired"]).default("pending"),
  approverName: varchar("approverName", { length: 256 }),
  approverEmail: varchar("approverEmail", { length: 320 }),
  approvedAt: timestamp("approvedAt"),
  rejectionReason: text("rejectionReason"),
  expiresAt: timestamp("expiresAt"),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
  tenantId: int("tenantId").default(1),
});
export type ExecApprovalRequest = typeof execApprovalRequests.$inferSelect;
export type InsertExecApprovalRequest = typeof execApprovalRequests.$inferInsert;

export const execCadenceConfig = mysqlTable("exec_cadence_config", {
  id: int("id").autoincrement().primaryKey(),
  execId: int("execId").notNull(),
  companyId: int("companyId"),
  cadenceType: mysqlEnum("cadenceType", ["daily", "weekly", "monthly", "quarterly"]).default("weekly"),
  isActive: boolean("isActive").default(true),
  dailyEnabled: boolean("dailyEnabled").default(true),
  weeklyEnabled: boolean("weeklyEnabled").default(true),
  monthlyEnabled: boolean("monthlyEnabled").default(false),
  quarterlyEnabled: boolean("quarterlyEnabled").default(false),
  dailyTime: varchar("dailyTime", { length: 8 }).default("09:00"),
  weeklyDay: mysqlEnum("weeklyDay", ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]).default("monday"),
  assignedAnalyst: varchar("assignedAnalyst", { length: 256 }),
  autoSearchEnabled: boolean("autoSearchEnabled").default(false),
  searchKeywords: text("searchKeywords"),
  searchPlatforms: varchar("searchPlatforms", { length: 512 }).default("google,twitter,linkedin,news"),
  lastDailyRun: timestamp("lastDailyRun"),
  lastWeeklyRun: timestamp("lastWeeklyRun"),
  lastMonthlyRun: timestamp("lastMonthlyRun"),
  lastQuarterlyRun: timestamp("lastQuarterlyRun"),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
  enableSentiment: boolean("enableSentiment").default(true),
  enablePiiScan: boolean("enablePiiScan").default(true),
  enableThreatMonitor: boolean("enableThreatMonitor").default(true),
  enableImpersonation: boolean("enableImpersonation").default(false),
  enableDarkWeb: boolean("enableDarkWeb").default(false),
  enableCourtRecords: boolean("enableCourtRecords").default(false),
  createdBy: varchar("createdBy", { length: 256 }),
  tenantId: int("tenantId").default(1),
});
export type ExecCadenceConfig = typeof execCadenceConfig.$inferSelect;
export type InsertExecCadenceConfig = typeof execCadenceConfig.$inferInsert;

// ─── White Paper Leads ──────────────────────────────────────────────────────
export const whitepaperLeads = mysqlTable("whitepaper_leads", {
  id: int("id").primaryKey().autoincrement(),
  refNumber: varchar("refNumber", { length: 32 }).notNull(),
  name: varchar("name", { length: 256 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  company: varchar("company", { length: 256 }).notNull(),
  role: varchar("role", { length: 128 }),
  teamSize: varchar("teamSize", { length: 64 }),
  gdprConsent: boolean("gdprConsent").notNull().default(false),
  status: varchar("status", { length: 32 }).notNull().default("new"),
  notes: text("notes"),
  createdAt: int("createdAt").notNull(),
  updatedAt: int("updatedAt"),
});
export type WhitepaperLead = typeof whitepaperLeads.$inferSelect;
export type InsertWhitepaperLead = typeof whitepaperLeads.$inferInsert;


// ─── Case Stage Transitions ──────────────────────────────────────────────────
export const caseStageTransitions = mysqlTable("case_stage_transitions", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  caseId: int("caseId").notNull(),
  caseRef: varchar("caseRef", { length: 64 }),
  fromStage: varchar("fromStage", { length: 64 }),
  toStage: varchar("toStage", { length: 64 }).notNull(),
  changedBy: varchar("changedBy", { length: 256 }),
  changedByEmail: varchar("changedByEmail", { length: 320 }),
  durationMinutes: int("durationMinutes"),
  transitionedAt: timestamp("transitionedAt").defaultNow(),
});
export type CaseStageTransition = typeof caseStageTransitions.$inferSelect;

// ─── Case Reports ────────────────────────────────────────────────────────────
export const caseReports = mysqlTable("case_reports", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenantId").notNull().default(1),
  caseId: int("caseId").notNull(),
  caseRef: varchar("caseRef", { length: 64 }).notNull(),
  templateId: int("templateId"),
  productName: varchar("productName", { length: 256 }),
  title: varchar("title", { length: 512 }).notNull(),
  status: mysqlEnum("status", ["draft", "in_progress", "pending_review", "revision_requested", "approved", "finalised"]).default("draft"),
  sections: json("sections").notNull(),
  analystId: int("analystId"),
  analystName: varchar("analystName", { length: 256 }),
  reviewerId: int("reviewerId"),
  reviewerName: varchar("reviewerName", { length: 256 }),
  reviewNotes: text("reviewNotes"),
  reviewedAt: timestamp("reviewedAt"),
  submittedAt: timestamp("submittedAt"),
  finalisedAt: timestamp("finalisedAt"),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
});
export type CaseReport = typeof caseReports.$inferSelect;

// ─── GDPR Retention Rules ────────────────────────────────────────────────────
export const gdprRetentionRules = mysqlTable("gdpr_retention_rules", {
  id: int("id").autoincrement().primaryKey(),
  region: mysqlEnum("region", ["EU_EEA", "UK", "US", "APAC", "LATAM", "GLOBAL"]).notNull(),
  recordType: mysqlEnum("record_type", ["orp", "ddrs", "monitoring", "case", "entity", "investigation", "other"]).notNull(),
  lawfulBasis: mysqlEnum("lawful_basis", ["legitimate_interest", "legal_obligation", "vital_interests", "public_task", "consent", "contract"]).notNull(),
  retentionDays: int("retention_days").notNull(),
  legalReference: varchar("legal_reference", { length: 500 }),
  notes: text("notes"),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});
export type GdprRetentionRule = typeof gdprRetentionRules.$inferSelect;

// ─── Corporate Lookups ───────────────────────────────────────────────────────
export const corporateLookups = mysqlTable("corporate_lookups", {
  id: int("id").autoincrement().primaryKey(),
  companyName: varchar("company_name", { length: 500 }).notNull(),
  jurisdiction: varchar("jurisdiction", { length: 100 }),
  companyNumber: varchar("company_number", { length: 100 }),
  profileJson: longtext("profile_json"),
  lookedUpBy: varchar("looked_up_by", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow(),
});
export type CorporateLookup = typeof corporateLookups.$inferSelect;

// ─── Data Retention Flags ────────────────────────────────────────────────────
export const dataRetentionFlags = mysqlTable("data_retention_flags", {
  id: int("id").autoincrement().primaryKey(),
  tenantId: int("tenant_id").notNull().default(1),
  caseRef: varchar("case_ref", { length: 50 }).notNull(),
  caseTitle: varchar("case_title", { length: 500 }),
  region: varchar("region", { length: 100 }),
  recordType: varchar("record_type", { length: 100 }),
  retentionDays: int("retention_days").notNull().default(365),
  retentionExpiry: timestamp("retention_expiry").notNull(),
  legalReference: varchar("legal_reference", { length: 500 }),
  flaggedBy: varchar("flagged_by", { length: 255 }),
  status: mysqlEnum("status", ["active", "expired", "deleted", "extended"]).notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});
export type DataRetentionFlag = typeof dataRetentionFlags.$inferSelect;

// ─── RAZOR Intelligence Tables ────────────────────────────────────────────────

export const razorOsintEntries = mysqlTable("razor_osint_entries", {
  id: int("id").autoincrement().primaryKey(),
  monitorId: varchar("monitor_id", { length: 50 }).notNull(),
  title: varchar("title", { length: 500 }).notNull(),
  summary: text("summary"),
  source: varchar("source", { length: 200 }),
  sourceUrl: text("source_url"),
  region: varchar("region", { length: 50 }),
  severity: mysqlEnum("severity", ["low", "medium", "high", "critical"]).default("low"),
  category: varchar("category", { length: 100 }),
  location: varchar("location", { length: 200 }),
  lat: decimal("lat", { precision: 10, scale: 6 }),
  lng: decimal("lng", { precision: 10, scale: 6 }),
  escalated: tinyint("escalated").default(0),
  dismissed: tinyint("dismissed").default(0),
  dismissReason: varchar("dismiss_reason", { length: 500 }),
  analyst: varchar("analyst", { length: 200 }),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  tenantId: int("tenantId"),
  // AI auto-classification fields
  aiCategory: varchar("ai_category", { length: 100 }),
  aiSeverity: varchar("ai_severity", { length: 20 }),
  aiConfidence: int("ai_confidence"),
  aiReasoning: text("ai_reasoning"),
  aiWorkspace: varchar("ai_workspace", { length: 100 }),
  aiTags: json("ai_tags"),
  classifiedAt: bigint("classified_at", { mode: "number" }),
}, (t) => [
  index("idx_razor_osint_severity").on(t.severity),
  index("idx_razor_osint_created").on(t.createdAt),
  index("idx_razor_osint_monitor").on(t.monitorId),
  index("idx_razor_osint_escalated").on(t.escalated),
  index("idx_razor_osint_ts").on(t.tenantId, t.severity),
  index("idx_razor_osint_tc").on(t.tenantId, t.createdAt),
  index("idx_razor_ai_workspace").on(t.aiWorkspace),
  index("idx_razor_ai_category").on(t.aiCategory),
  index("idx_razor_classified").on(t.classifiedAt),
]);

export const razorWatchlist = mysqlTable("razor_watchlist", {
  id: int("id").autoincrement().primaryKey(),
  subject: varchar("subject", { length: 500 }).notNull(),
  category: mysqlEnum("category", ["person", "location", "organisation", "keyword", "vessel", "vehicle"]).notNull(),
  description: text("description"),
  aliases: text("aliases"),
  region: varchar("region", { length: 50 }),
  priority: mysqlEnum("priority", ["low", "medium", "high", "critical"]).default("medium"),
  linkedMonitors: text("linked_monitors"),
  status: mysqlEnum("status", ["active", "inactive", "archived"]).default("active"),
  createdBy: varchar("created_by", { length: 200 }),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
}, (t) => [
  index("idx_wl_category").on(t.category),
  index("idx_wl_status").on(t.status),
  index("idx_wl_priority").on(t.priority),
]);

export const razorShiftBriefs = mysqlTable("razor_shift_briefs", {
  id: int("id").autoincrement().primaryKey(),
  shiftType: varchar("shift_type", { length: 100 }).notNull(),
  content: text("content").notNull(),
  generatedBy: varchar("generated_by", { length: 200 }),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
}, (t) => [
  index("idx_sb_created").on(t.createdAt),
]);

export const razorSearchResults = mysqlTable("razor_search_results", {
  id: int("id").autoincrement().primaryKey(),
  searchId: int("search_id"),
  queryText: text("query_text"),
  region: varchar("region", { length: 64 }),
  severity: varchar("severity", { length: 64 }),
  monitors: text("monitors"),
  resultCount: int("result_count").default(0),
  resultsJson: text("results_json"),
  executedBy: varchar("executed_by", { length: 255 }).notNull(),
  executedAt: bigint("executed_at", { mode: "number" }).notNull(),
}, (t) => [
  index("idx_sr_search").on(t.searchId),
  index("idx_sr_executed").on(t.executedAt),
]);

export const razorSavedSearches = mysqlTable("razor_saved_searches", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 256 }).notNull(),
  description: text("description"),
  queryText: text("query_text").notNull(),
  region: varchar("region", { length: 64 }),
  severity: varchar("severity", { length: 64 }),
  monitors: text("monitors"),
  cadence: mysqlEnum("cadence", ["manual", "hourly", "daily", "weekly"]).default("manual"),
  isActive: tinyint("is_active").default(1),
  lastRunAt: bigint("last_run_at", { mode: "number" }),
  nextRunAt: bigint("next_run_at", { mode: "number" }),
  createdBy: varchar("created_by", { length: 255 }).notNull(),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
}, (t) => [
  index("idx_ss_cadence").on(t.cadence, t.isActive),
  index("idx_ss_next_run").on(t.nextRunAt),
]);

// ─── Evidence Chain (AI Timeline / Compliance) ────────────────────────────────

export const evidenceChain = mysqlTable("evidence_chain", {
  id: int("id").autoincrement().primaryKey(),
  caseId: int("caseId"),
  caseRef: varchar("caseRef", { length: 128 }),
  sourceType: mysqlEnum("sourceType", ["video_timeline", "image_timeline", "manual"]).notNull().default("manual"),
  entryIndex: int("entryIndex"),
  timestamp: varchar("timestamp", { length: 128 }),
  cameraName: varchar("cameraName", { length: 512 }),
  location: varchar("location", { length: 512 }),
  description: text("description"),
  annotation: text("annotation"),
  fileUrl: text("fileUrl"),
  fileKey: varchar("fileKey", { length: 512 }),
  sha256Hash: varchar("sha256Hash", { length: 64 }),
  classification: mysqlEnum("classification", ["UNCLASSIFIED", "RESTRICTED", "CONFIDENTIAL", "SECRET"]).default("RESTRICTED"),
  gdprConsent: boolean("gdprConsent").default(false),
  gdprLawfulBasis: varchar("gdprLawfulBasis", { length: 64 }),
  gdprRegion: varchar("gdprRegion", { length: 32 }),
  retentionDays: int("retentionDays").default(365),
  retentionExpiresAt: timestamp("retentionExpiresAt"),
  registeredById: varchar("registeredById", { length: 128 }).notNull(),
  registeredByName: varchar("registeredByName", { length: 255 }),
  status: mysqlEnum("status", ["active", "review_due", "purge_due", "purged", "deleted"]).default("active"),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
  deletedAt: timestamp("deletedAt"),
});
export type EvidenceChainEntry = typeof evidenceChain.$inferSelect;


// ─── AI TIMELINE — COMPLIANCE & DPIA TABLES ──────────────────────────────────

export const subjectAlerts = mysqlTable("subject_alerts", {
  id: int("id").primaryKey().autoincrement(),
  subjectName: varchar("subjectName", { length: 255 }).notNull(),
  incidentCount: int("incidentCount").default(0),
  threshold: int("threshold").default(3),
  alertLevel: varchar("alertLevel", { length: 64 }).default("warning"),
  acknowledged: tinyint("acknowledged").default(0),
  acknowledgedById: int("acknowledgedById"),
  acknowledgedByName: varchar("acknowledgedByName", { length: 255 }),
  acknowledgedAt: timestamp("acknowledgedAt"),
  notificationSent: tinyint("notificationSent").default(0),
  incidentIds: text("incidentIds"),
  createdAt: timestamp("createdAt").defaultNow(),
  slaBreachedAt: timestamp("slaBreachedAt"),
});

export const dpiaApprovals = mysqlTable("dpia_approvals", {
  id: int("id").primaryKey().autoincrement(),
  dpiaId: varchar("dpiaId", { length: 64 }).notNull(),
  dpiaName: varchar("dpiaName", { length: 255 }),
  stage: mysqlEnum("stage", ["dpo_review", "legal_review", "management_approval"]).notNull(),
  status: mysqlEnum("status", ["pending", "approved", "rejected", "skipped"]).default("pending"),
  reviewerId: varchar("reviewerId", { length: 128 }),
  reviewerName: varchar("reviewerName", { length: 255 }),
  comments: text("comments"),
  submittedById: varchar("submittedById", { length: 128 }),
  submittedByName: varchar("submittedByName", { length: 255 }),
  createdAt: datetime("createdAt"),
  updatedAt: datetime("updatedAt"),
});

export const dpiaTemplateVersions = mysqlTable("dpia_template_versions", {
  id: int("id").primaryKey().autoincrement(),
  templateId: int("templateId").notNull(),
  versionNumber: int("versionNumber").default(1),
  name: varchar("name", { length: 256 }).notNull(),
  icon: varchar("icon", { length: 64 }),
  riskLevel: mysqlEnum("riskLevel", ["high", "medium", "low"]).default("medium"),
  projectName: varchar("projectName", { length: 512 }),
  processingDescription: text("processingDescription"),
  dataControllerName: varchar("dataControllerName", { length: 256 }),
  dpoName: varchar("dpoName", { length: 256 }),
  dpoEmail: varchar("dpoEmail", { length: 256 }),
  description: text("description"),
  changeSummary: text("changeSummary"),
  changedById: int("changedById"),
  changedByName: varchar("changedByName", { length: 256 }),
  createdAt: timestamp("createdAt").defaultNow(),
});

export const dpiaCustomTemplates = mysqlTable("dpia_custom_templates", {
  id: int("id").primaryKey().autoincrement(),
  templateId: varchar("templateId", { length: 128 }).notNull(),
  name: varchar("name", { length: 256 }).notNull(),
  icon: varchar("icon", { length: 64 }).default("shield"),
  riskLevel: mysqlEnum("riskLevel", ["high", "medium", "low"]).default("medium"),
  projectName: varchar("projectName", { length: 512 }).notNull(),
  processingDescription: text("processingDescription").notNull(),
  dataControllerName: varchar("dataControllerName", { length: 256 }).default(""),
  dpoName: varchar("dpoName", { length: 256 }).default(""),
  dpoEmail: varchar("dpoEmail", { length: 256 }).default(""),
  description: text("description"),
  createdById: int("createdById"),
  createdByName: varchar("createdByName", { length: 256 }),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
});

export const evidenceChainAudit = mysqlTable("evidence_chain_audit", {
  id: int("id").primaryKey().autoincrement(),
  evidenceChainId: int("evidenceChainId").notNull(),
  action: mysqlEnum("action", [
    "registered", "accessed", "modified", "exported", "verified", "purged", "deleted",
    "consent_given", "consent_withdrawn",
  ]).notNull(),
  actorId: varchar("actorId", { length: 128 }).notNull(),
  actorName: varchar("actorName", { length: 255 }),
  details: text("details"),
  ipAddress: varchar("ipAddress", { length: 45 }),
  createdAt: timestamp("createdAt").defaultNow(),
});

export const alertSlaConfig = mysqlTable("alert_sla_config", {
  id: int("id").primaryKey().autoincrement(),
  configJson: text("configJson").notNull(),
  updatedById: varchar("updatedById", { length: 255 }),
  updatedByName: varchar("updatedByName", { length: 255 }),
  updatedAt: timestamp("updatedAt").defaultNow(),
  createdAt: timestamp("createdAt").defaultNow(),
});

export const timelineComparisons = mysqlTable("timeline_comparisons", {
  id: int("id").primaryKey().autoincrement(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  timelineAJson: text("timelineAJson"),
  timelineBJson: text("timelineBJson"),
  patternsJson: text("patternsJson"),
  createdById: varchar("createdById", { length: 128 }),
  createdByName: varchar("createdByName", { length: 255 }),
  createdAt: datetime("createdAt"),
});

export const biometricConsent = mysqlTable("biometric_consent", {
  id: int("id").primaryKey().autoincrement(),
  userId: varchar("userId", { length: 128 }).notNull(),
  userName: varchar("userName", { length: 255 }),
  consentType: mysqlEnum("consentType", [
    "facial_recognition", "biometric_categorization", "emotion_recognition",
  ]).notNull(),
  consentGiven: tinyint("consentGiven").default(0),
  lawfulBasis: varchar("lawfulBasis", { length: 64 }),
  dpiaCompleted: tinyint("dpiaCompleted").default(0),
  dpiaReference: varchar("dpiaReference", { length: 255 }),
  region: varchar("region", { length: 32 }).default("EU_EEA"),
  purpose: text("purpose"),
  withdrawnAt: timestamp("withdrawnAt"),
  expiresAt: timestamp("expiresAt"),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
});

export const integrityCheckRuns = mysqlTable("integrity_check_runs", {
  id: int("id").primaryKey().autoincrement(),
  runType: mysqlEnum("runType", ["manual", "scheduled"]).default("manual"),
  totalChecked: int("totalChecked").default(0),
  passed: int("passed").default(0),
  failed: int("failed").default(0),
  missingHash: int("missingHash").default(0),
  tamperedIds: text("tamperedIds"),
  triggeredBy: varchar("triggeredBy", { length: 256 }).default("system"),
  completedAt: timestamp("completedAt").defaultNow(),
  notificationSent: tinyint("notificationSent").default(0),
});

export const integrityCheckConfig = mysqlTable("integrity_check_config", {
  id: int("id").primaryKey().autoincrement(),
  enabled: tinyint("enabled").default(1),
  cronHour: int("cronHour").default(2),
  cronMinute: int("cronMinute").default(0),
  lastRunAt: timestamp("lastRunAt"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
});

export const complianceDigestConfig = mysqlTable("compliance_digest_config", {
  id: int("id").primaryKey().autoincrement(),
  enabled: tinyint("enabled").default(0),
  frequency: varchar("frequency", { length: 20 }).default("weekly"),
  lastSentAt: timestamp("lastSentAt"),
  configJson: text("configJson"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
});

export const complianceRetentionConfig = mysqlTable("compliance_retention_config", {
  id: int("id").primaryKey().autoincrement(),
  enabled: tinyint("enabled").default(0),
  retentionDays: int("retentionDays").default(90),
  autoArchive: tinyint("autoArchive").default(1),
  lastRunAt: timestamp("lastRunAt"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
});

export const complianceAuditArchive = mysqlTable("compliance_audit_archive", {
  id: int("id").primaryKey().autoincrement(),
  originalId: varchar("originalId", { length: 100 }).notNull(),
  eventType: varchar("eventType", { length: 50 }).notNull(),
  severity: varchar("severity", { length: 20 }).notNull(),
  title: varchar("title", { length: 500 }).notNull(),
  description: text("description"),
  actor: varchar("actor", { length: 200 }),
  eventTimestamp: timestamp("eventTimestamp").notNull(),
  metadata: text("metadata"),
  archivedAt: timestamp("archivedAt").defaultNow(),
  archivedBy: varchar("archivedBy", { length: 200 }).default("System"),
});

export const complianceCalendarReminders = mysqlTable("compliance_calendar_reminders", {
  id: int("id").primaryKey().autoincrement(),
  eventType: varchar("eventType", { length: 50 }).notNull(),
  eventId: varchar("eventId", { length: 100 }),
  eventTitle: varchar("eventTitle", { length: 255 }).notNull(),
  eventDate: timestamp("eventDate").notNull(),
  reminderDays: int("reminderDays").default(1),
  email: varchar("email", { length: 255 }),
  sent: tinyint("sent").default(0),
  sentAt: timestamp("sentAt"),
  createdAt: timestamp("createdAt").defaultNow(),
});

// ─── COMPLIANCE WEBHOOKS ────────────────────────────────────────────────────
export const complianceWebhooks = mysqlTable("compliance_webhooks", {
  id: int("id").primaryKey().autoincrement(),
  name: varchar("name", { length: 255 }),
  url: varchar("url", { length: 1024 }),
  secret: varchar("secret", { length: 512 }),
  eventTypes: json("eventTypes"),
  enabled: tinyint("enabled"),
  createdAt: datetime("createdAt"),
  updatedAt: datetime("updatedAt"),
  payloadConfig: json("payloadConfig"),
  alertThreshold: json("alertThreshold"),
});
export type ComplianceWebhook = typeof complianceWebhooks.$inferSelect;
export type InsertComplianceWebhook = typeof complianceWebhooks.$inferInsert;

export const complianceWebhookDeliveries = mysqlTable("compliance_webhook_deliveries", {
  id: int("id").primaryKey().autoincrement(),
  webhookId: int("webhookId"),
  eventType: varchar("eventType", { length: 100 }),
  status: varchar("status", { length: 20 }),
  httpStatus: int("httpStatus"),
  responseBody: text("responseBody"),
  payload: json("payload"),
  deliveredAt: datetime("deliveredAt"),
  createdAt: datetime("createdAt"),
  retryCount: int("retryCount").default(0),
  nextRetryAt: datetime("nextRetryAt"),
  maxRetries: int("maxRetries").default(3),
});
export type ComplianceWebhookDelivery = typeof complianceWebhookDeliveries.$inferSelect;
export type InsertComplianceWebhookDelivery = typeof complianceWebhookDeliveries.$inferInsert;

export const complianceWebhookAlerts = mysqlTable("compliance_webhook_alerts", {
  id: int("id").primaryKey().autoincrement(),
  webhookId: int("webhookId"),
  failureRate: decimal("failureRate", { precision: 5, scale: 2 }),
  threshold: decimal("threshold", { precision: 5, scale: 2 }),
  windowMinutes: int("windowMinutes"),
  totalDeliveries: int("totalDeliveries"),
  failedDeliveries: int("failedDeliveries"),
  acknowledged: tinyint("acknowledged").default(0),
  createdAt: timestamp("createdAt").defaultNow(),
});
export type ComplianceWebhookAlert = typeof complianceWebhookAlerts.$inferSelect;
export type InsertComplianceWebhookAlert = typeof complianceWebhookAlerts.$inferInsert;

// ─── COMPLIANCE CALENDAR NOTES ──────────────────────────────────────────────
export const complianceCalendarNotes = mysqlTable("compliance_calendar_notes", {
  id: int("id").primaryKey().autoincrement(),
  noteDate: date("noteDate"),
  content: text("content"),
  author: varchar("author", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow(),
});
export type ComplianceCalendarNote = typeof complianceCalendarNotes.$inferSelect;
export type InsertComplianceCalendarNote = typeof complianceCalendarNotes.$inferInsert;

// ─── RAZOR MONITORING GROUPS ────────────────────────────────────────────────
export const monitoringGroups = mysqlTable("monitoring_groups", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().default(1),
  name: varchar("name", { length: 256 }).notNull(),
  description: text("description"),
  monitorId: varchar("monitorId", { length: 64 }),         // links to monitor config id (cyber, financial, etc.)
  assignedAnalystId: int("assignedAnalystId"),
  assignedAnalystName: varchar("assignedAnalystName", { length: 128 }),
  linkedCaseId: int("linkedCaseId"),                        // FK to cases.id
  linkedCaseRef: varchar("linkedCaseRef", { length: 64 }),
  requesterName: varchar("requesterName", { length: 128 }),
  requesterEmail: varchar("requesterEmail", { length: 320 }),
  requesterDepartment: varchar("requesterDepartment", { length: 128 }),
  status: mysqlEnum("mg_status", ["active", "paused", "completed", "cancelled"]).default("active").notNull(),
  cadence: mysqlEnum("mg_cadence", ["continuous", "daily", "weekly", "monthly"]).default("continuous"),
  region: varchar("mg_region", { length: 64 }),
  priority: mysqlEnum("mg_priority", ["low", "medium", "high", "critical"]).default("medium"),
  keywords: text("keywords"),                               // comma-separated keywords to monitor
  notes: text("notes"),
  lastReviewedAt: timestamp("lastReviewedAt"),
  nextReviewDue: timestamp("nextReviewDue"),
  digestCadence: varchar("digestCadence", { length: 16 }).default("none"),   // none, daily, weekly, monthly
  digestRecipients: text("digestRecipients"),                                 // comma-separated emails
  lastDigestSentAt: timestamp("lastDigestSentAt"),
  assignedAnalystEmail: varchar("assignedAnalystEmail", { length: 320 }),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type MonitoringGroup = typeof monitoringGroups.$inferSelect;
export type InsertMonitoringGroup = typeof monitoringGroups.$inferInsert;

export const monitoringGroupEntries = mysqlTable("monitoring_group_entries", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull().default(1),
  groupId: int("groupId").notNull(),                        // FK to monitoring_groups.id
  title: varchar("mge_title", { length: 512 }).notNull(),
  content: text("mge_content"),
  source: varchar("mge_source", { length: 1024 }),          // URL or source name
  sentiment: mysqlEnum("mge_sentiment", ["positive", "neutral", "negative", "mixed"]).default("neutral"),
  severity: mysqlEnum("mge_severity", ["low", "medium", "high", "critical"]).default("medium"),
  escalated: boolean("mge_escalated").default(false),
  escalatedTo: varchar("escalatedTo", { length: 256 }),     // name/email of person escalated to
  escalatedAt: timestamp("escalatedAt"),
  escalationNotes: text("escalationNotes"),
  dismissed: boolean("mge_dismissed").default(false),
  dismissReason: varchar("mge_dismissReason", { length: 256 }),
  analystNotes: text("analystNotes"),
  razorEntryId: int("razorEntryId"),                        // FK to razor_osint_entries.id if linked
  createdBy: int("mge_createdBy"),
  createdAt: timestamp("mge_createdAt").defaultNow().notNull(),
});
export type MonitoringGroupEntry = typeof monitoringGroupEntries.$inferSelect;
export type InsertMonitoringGroupEntry = typeof monitoringGroupEntries.$inferInsert;

// ─── API PERSISTENT CACHE ────────────────────────────────────────────────────
export const apiCache = mysqlTable("api_cache", {
  id: int("id").autoincrement().primaryKey(),
  cacheKey: varchar("cacheKey", { length: 512 }).notNull().unique(),
  apiName: varchar("apiName", { length: 128 }).notNull(),
  data: longtext("data").notNull(),
  expiresAt: bigint("expiresAt", { mode: "number" }).notNull(),
  createdAt: bigint("createdAt", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_api_cache_api").on(table.apiName),
  index("idx_api_cache_expires").on(table.expiresAt),
]);
export type ApiCacheRow = typeof apiCache.$inferSelect;
export type InsertApiCacheRow = typeof apiCache.$inferInsert;

// ─── API USAGE LOG (Analytics) ───────────────────────────────────────────────
export const apiUsageLog = mysqlTable("api_usage_log", {
  id: int("id").autoincrement().primaryKey(),
  apiName: varchar("apiName", { length: 128 }).notNull(),
  userId: int("userId"),
  responseTimeMs: int("responseTimeMs").notNull(),
  statusCode: int("statusCode"),
  cached: boolean("cached").default(false).notNull(),
  rateLimited: boolean("rateLimited").default(false).notNull(),
  errorMessage: varchar("errorMessage", { length: 512 }),
  inputHash: varchar("inputHash", { length: 64 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  index("idx_usage_api").on(table.apiName),
  index("idx_usage_created").on(table.createdAt),
  index("idx_usage_user").on(table.userId),
]);
export type ApiUsageLogRow = typeof apiUsageLog.$inferSelect;
export type InsertApiUsageLogRow = typeof apiUsageLog.$inferInsert;


// ── Investigation Playbooks ──────────────────────────────────────────

export type PlaybookStep = {
  name: string;
  description: string;
  objectives: string[];
  tools: string[];
  apiCalls: string[];
  checklistItems: string[];
  outputFormat: string;
};

export const playbookTemplates = mysqlTable("playbook_templates", {
  id: int("id").primaryKey().autoincrement(),
  name: varchar("name", { length: 200 }).notNull(),
  category: varchar("category", { length: 100 }).notNull(),
  description: text("description").notNull(),
  icon: varchar("icon", { length: 50 }).default("Shield"),
  difficulty: varchar("difficulty", { length: 20 }).default("intermediate"),
  estimatedMinutes: int("estimatedMinutes").default(60),
  steps: json("steps").$type<PlaybookStep[]>().notNull(),
  apiSources: json("apiSources").$type<string[]>().default([]),
  tags: json("tags").$type<string[]>().default([]),
  isBuiltIn: boolean("isBuiltIn").default(true),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow(),
});
export type PlaybookTemplate = typeof playbookTemplates.$inferSelect;
export type InsertPlaybookTemplate = typeof playbookTemplates.$inferInsert;

export const playbookSessions = mysqlTable("playbook_sessions", {
  id: int("id").primaryKey().autoincrement(),
  userId: int("userId").notNull(),
  templateId: int("templateId").notNull(),
  title: varchar("title", { length: 300 }).notNull(),
  targetSubject: varchar("targetSubject", { length: 500 }),
  status: varchar("status", { length: 30 }).default("in_progress"),
  currentStepIndex: int("currentStepIndex").default(0),
  findings: json("findings").$type<Record<string, unknown>>().default({}),
  metadata: json("metadata").$type<Record<string, unknown>>().default({}),
  startedAt: timestamp("startedAt").defaultNow(),
  completedAt: timestamp("completedAt"),
  updatedAt: timestamp("updatedAt").defaultNow(),
});
export type PlaybookSession = typeof playbookSessions.$inferSelect;
export type InsertPlaybookSession = typeof playbookSessions.$inferInsert;

export const playbookStepResults = mysqlTable("playbook_step_results", {
  id: int("id").primaryKey().autoincrement(),
  sessionId: int("sessionId").notNull(),
  stepIndex: int("stepIndex").notNull(),
  stepName: varchar("stepName", { length: 200 }).notNull(),
  status: varchar("status", { length: 30 }).default("pending"),
  aiGuidance: text("aiGuidance"),
  userNotes: text("userNotes"),
  apiResults: json("apiResults").$type<Record<string, unknown>>().default({}),
  evidenceLinks: json("evidenceLinks").$type<string[]>().default([]),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow(),
});
export type PlaybookStepResult = typeof playbookStepResults.$inferSelect;
export type InsertPlaybookStepResult = typeof playbookStepResults.$inferInsert;

// ─── COMPLIANCE ONBOARDING ────────────────────────────────────────────────────
export const complianceOnboarding = mysqlTable("compliance_onboarding", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  tenantId: int("tenantId").notNull().default(1),
  completed: boolean("completed").default(false).notNull(),
  currentStep: int("currentStep").default(0).notNull(),
  selectedFrameworks: json("selectedFrameworks").$type<string[]>().default([]),
  seededFrameworks: json("seededFrameworks").$type<string[]>().default([]),
  gapAssessmentRun: boolean("gapAssessmentRun").default(false).notNull(),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type ComplianceOnboarding = typeof complianceOnboarding.$inferSelect;
export type InsertComplianceOnboarding = typeof complianceOnboarding.$inferInsert;


// ─── COMPLIANCE SCORE SNAPSHOTS (weekly trend tracking) ───────────────────────
export const complianceScoreSnapshots = mysqlTable("compliance_score_snapshots", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  tenantId: int("tenantId").notNull().default(1),
  frameworkKey: varchar("frameworkKey", { length: 50 }).notNull(),
  score: int("score").notNull().default(0),
  total: int("total").notNull().default(0),
  compliant: int("compliant").notNull().default(0),
  gaps: int("gaps").notNull().default(0),
  snapshotDate: timestamp("snapshotDate").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type ComplianceScoreSnapshot = typeof complianceScoreSnapshots.$inferSelect;

// ─── COMPLIANCE DASHBOARD PREFERENCES (customisable tiles) ────────────────────
export const complianceDashboardPrefs = mysqlTable("compliance_dashboard_prefs", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  tenantId: int("tenantId").notNull().default(1),
  visibleFrameworks: json("visibleFrameworks").$type<string[]>().default([]),
  tileOrder: json("tileOrder").$type<string[]>().default([]),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type ComplianceDashboardPrefs = typeof complianceDashboardPrefs.$inferSelect;

// ─── COMPLIANCE ALERT CONFIG (threshold alerts) ───────────────────────────────
export const complianceAlertConfig = mysqlTable("compliance_alert_config", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  tenantId: int("tenantId").notNull().default(1),
  frameworkKey: varchar("frameworkKey", { length: 50 }).notNull(),
  threshold: int("threshold").notNull().default(70),
  enabled: boolean("enabled").default(true).notNull(),
  lastAlertedAt: timestamp("lastAlertedAt"),
  lastScore: int("lastScore"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type ComplianceAlertConfig = typeof complianceAlertConfig.$inferSelect;


// ─── SOP RECOMMENDATION FEEDBACK ────────────────────────────────────────────
// Tracks analyst votes (up/down) on SOP recommendations shown in cases/reports.
// Used to tune recommendation scoring over time.
export const sopRecommendationFeedback = mysqlTable("sop_recommendation_feedback", {
  id: int("id").autoincrement().primaryKey(),
  sopId: int("sopId").notNull(),
  /** The context type where the recommendation was shown */
  contextType: varchar("contextType", { length: 32 }).notNull(), // 'case' | 'report'
  /** The case or report ID */
  contextId: varchar("contextId", { length: 128 }),
  userId: int("userId").notNull(),
  /** 1 = thumbs up, -1 = thumbs down */
  vote: int("vote").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type SopRecommendationFeedback = typeof sopRecommendationFeedback.$inferSelect;
export type InsertSopRecommendationFeedback = typeof sopRecommendationFeedback.$inferInsert;


// ── SOP Usage Tracking ──────────────────────────────────────────────────────
export const sopViews = mysqlTable("sop_views", {
  id: int("id").autoincrement().primaryKey(),
  sopId: int("sopId").notNull(),
  userId: int("userId").notNull(),
  /** Where the view originated: 'recommendation', 'search', 'browse', 'direct' */
  source: varchar("source", { length: 32 }).notNull().default("direct"),
  /** Context type if from recommendation: 'case', 'report' */
  contextType: varchar("contextType", { length: 32 }),
  /** The case or report ID if from recommendation */
  contextId: varchar("contextId", { length: 128 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type SopView = typeof sopViews.$inferSelect;
export type InsertSopView = typeof sopViews.$inferInsert;

// ─── SOP VERSION HISTORY ────────────────────────────────────────────────────────
// Note: actual DB columns use snake_case (sop_id, edited_by_id, etc.)
// Procedures in sopRecommendations.ts use rawQuery with actual column names.
export const sopVersions = mysqlTable("sop_versions", {
  id: int("id").autoincrement().primaryKey(),
  sopId: int("sop_id").notNull(),
  version: varchar("version", { length: 32 }),
  title: varchar("title", { length: 512 }).notNull(),
  content: text("content"),
  tags: varchar("tags", { length: 512 }),
  driveUrl: varchar("drive_url", { length: 1024 }),
  owner: varchar("owner", { length: 256 }),
  editedById: int("edited_by_id"),
  editedByName: varchar("edited_by_name", { length: 256 }),
  changeNote: varchar("change_note", { length: 512 }),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  // Added columns
  category: varchar("category", { length: 128 }),
  sopType: varchar("sopType", { length: 128 }),
  changeType: varchar("changeType", { length: 128 }),
}, (table) => [
  index("idx_sv_sop_id").on(table.sopId),
]);

// ─── Tag Usage Snapshots (weekly trend tracking) ──────────────────────────────
export const tagUsageSnapshots = mysqlTable("tag_usage_snapshots", {
  id: int("id").primaryKey().autoincrement(),
  snapshotDate: varchar("snapshot_date", { length: 10 }).notNull(), // YYYY-MM-DD
  tag: varchar("tag", { length: 256 }).notNull(),
  sopCount: int("sop_count").notNull().default(0),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
}, (table) => [
  index("idx_tus_date").on(table.snapshotDate),
  index("idx_tus_tag").on(table.tag),
]);
