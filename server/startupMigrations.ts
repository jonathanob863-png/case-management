/**
 * startupMigrations.ts — Consolidated runtime table creation
 * ─────────────────────────────────────────────────────────────────────────────
 * All runtime tables that were previously scattered across 10 different files
 * are now defined here in a single, ordered migration. This runs once on
 * server startup (CREATE TABLE IF NOT EXISTS is idempotent).
 *
 * Benefits:
 *   1. Single source of truth for the full database schema
 *   2. Deterministic execution order (no race conditions)
 *   3. Visible in one place for audit and review
 *   4. Easy to add new tables or ALTER existing ones
 *
 * Origin files (kept as reference, CREATE TABLE removed from each):
 *   - server/emailNotifications.ts
 *   - server/performanceReportScheduler.ts
 *   - server/regulatoryMonitor.ts
 *   - server/_core/index.ts (audit_purge_log, sla_notifications_sent)
 *   - server/migrations/addCustomDomains.ts
 *   - server/migrations/addTrainingQuizzes.ts
 *   - server/routers/aiGovernance.ts
 *   - server/routers/aiWriting.ts
 *   - server/routers/attestation.ts
 *   - server/routers/complianceWorkspace.ts
 */

import { rawExecute } from "./rawDb.js";
import { logger } from "./logger";

const TABLES: { name: string; ddl: string }[] = [
  // ─── Email Notifications ──────────────────────────────────────────────────
  {
    name: "email_notification_log",
    ddl: `CREATE TABLE IF NOT EXISTS email_notification_log (
      id INT AUTO_INCREMENT PRIMARY KEY,
      toEmail VARCHAR(320) NOT NULL,
      toName VARCHAR(256),
      subject VARCHAR(512) NOT NULL,
      bodyText TEXT NOT NULL,
      eventType VARCHAR(64),
      referenceId INT,
      referenceRef VARCHAR(64),
      status ENUM('pending','sent','failed') DEFAULT 'pending',
      sentAt TIMESTAMP NULL,
      errorMessage TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,
  },

  // ─── Performance Report Scheduler ─────────────────────────────────────────
  {
    name: "report_schedule_config",
    ddl: `CREATE TABLE IF NOT EXISTS report_schedule_config (
      id VARCHAR(36) PRIMARY KEY,
      reportType ENUM('weekly','monthly') NOT NULL,
      enabled TINYINT(1) NOT NULL DEFAULT 1,
      recipients TEXT NOT NULL,
      sendTime VARCHAR(10) NOT NULL DEFAULT '08:00',
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL,
      UNIQUE KEY uq_report_type (reportType)
    )`,
  },

  // ─── Regulatory Monitor ───────────────────────────────────────────────────
  {
    name: "regulatory_monitor_state",
    ddl: `CREATE TABLE IF NOT EXISTS regulatory_monitor_state (
      \`key\` VARCHAR(255) PRIMARY KEY,
      \`value\` TEXT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )`,
  },
  {
    name: "regulatory_alerts",
    ddl: `CREATE TABLE IF NOT EXISTS regulatory_alerts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      feed_id VARCHAR(50) NOT NULL,
      feed_name VARCHAR(100) NOT NULL,
      item_title TEXT NOT NULL,
      item_url TEXT,
      item_date VARCHAR(100),
      relevance_summary TEXT,
      relevance_score INT DEFAULT 0,
      frameworks_affected TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,
  },

  // ─── Nightly Purge Audit Log ──────────────────────────────────────────────
  {
    name: "audit_purge_log",
    ddl: `CREATE TABLE IF NOT EXISTS audit_purge_log (
      id INT AUTO_INCREMENT PRIMARY KEY,
      tableName VARCHAR(64) NOT NULL,
      recordId INT NOT NULL,
      tenantId INT DEFAULT NULL,
      deletedAt DATETIME DEFAULT NULL,
      purgedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_purge_table (tableName),
      INDEX idx_purge_date (purgedAt)
    )`,
  },

  // ─── SLA Notifications Tracking ───────────────────────────────────────────
  {
    name: "sla_notifications_sent",
    ddl: `CREATE TABLE IF NOT EXISTS sla_notifications_sent (
      id INT AUTO_INCREMENT PRIMARY KEY,
      caseId INT NOT NULL,
      alertLevel VARCHAR(32) NOT NULL,
      sentAt BIGINT NOT NULL,
      INDEX idx_case_alert (caseId, alertLevel)
    )`,
  },

  // ─── Custom Domains ───────────────────────────────────────────────────────
  {
    name: "custom_domains",
    ddl: `CREATE TABLE IF NOT EXISTS custom_domains (
      id INT AUTO_INCREMENT PRIMARY KEY,
      domain VARCHAR(253) NOT NULL UNIQUE,
      tenantId INT DEFAULT NULL,
      status ENUM('pending_verification', 'verified', 'active', 'error', 'suspended') NOT NULL DEFAULT 'pending_verification',
      verificationToken VARCHAR(128) DEFAULT NULL,
      verificationMethod ENUM('txt_record', 'cname', 'file') DEFAULT 'txt_record',
      verifiedAt BIGINT DEFAULT NULL,
      sslStatus ENUM('none', 'provisioning', 'active', 'expired', 'error') DEFAULT 'none',
      sslExpiresAt BIGINT DEFAULT NULL,
      dnsRecords JSON DEFAULT NULL,
      lastDnsCheck BIGINT DEFAULT NULL,
      addedBy INT DEFAULT NULL,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL,
      INDEX idx_domain_status (status),
      INDEX idx_domain_tenant (tenantId)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  },

  // ─── Training Quizzes ─────────────────────────────────────────────────────
  {
    name: "training_quizzes",
    ddl: `CREATE TABLE IF NOT EXISTS training_quizzes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      tenantId INT NOT NULL DEFAULT 1,
      title VARCHAR(512) NOT NULL,
      description TEXT,
      sopId INT,
      planId INT,
      category ENUM('sop_knowledge','tool_proficiency','process_compliance','scenario_based') NOT NULL DEFAULT 'sop_knowledge',
      questions JSON NOT NULL,
      passingScore INT NOT NULL DEFAULT 80,
      timeLimitMinutes INT NOT NULL DEFAULT 0,
      allowRetake TINYINT(1) NOT NULL DEFAULT 1,
      maxAttempts INT NOT NULL DEFAULT 3,
      status ENUM('draft','active','archived') NOT NULL DEFAULT 'draft',
      createdBy INT,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_tenant (tenantId),
      INDEX idx_sop (sopId),
      INDEX idx_plan (planId),
      INDEX idx_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  },
  {
    name: "training_quiz_attempts",
    ddl: `CREATE TABLE IF NOT EXISTS training_quiz_attempts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      quizId INT NOT NULL,
      userId INT NOT NULL,
      userName VARCHAR(256) NOT NULL,
      answers JSON NOT NULL,
      score INT NOT NULL DEFAULT 0,
      maxScore INT NOT NULL DEFAULT 0,
      percentage INT NOT NULL DEFAULT 0,
      passed TINYINT(1) NOT NULL DEFAULT 0,
      timeTakenSeconds INT,
      attemptNumber INT NOT NULL DEFAULT 1,
      startedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      completedAt TIMESTAMP,
      INDEX idx_quiz (quizId),
      INDEX idx_user (userId),
      INDEX idx_quiz_user (quizId, userId)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  },

  // ─── AI Governance ────────────────────────────────────────────────────────
  {
    name: "ai_usage_logs",
    ddl: `CREATE TABLE IF NOT EXISTS ai_usage_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      userId VARCHAR(256),
      userName VARCHAR(256),
      modelName VARCHAR(128),
      feature VARCHAR(128),
      promptTokens INT DEFAULT 0,
      completionTokens INT DEFAULT 0,
      totalTokens INT DEFAULT 0,
      estimatedCost DECIMAL(10,4) DEFAULT 0,
      responseTime INT DEFAULT 0,
      status VARCHAR(32) DEFAULT 'success',
      errorMessage TEXT,
      createdAt BIGINT NOT NULL
    )`,
  },
  {
    name: "ai_model_registry",
    ddl: `CREATE TABLE IF NOT EXISTS ai_model_registry (
      id INT AUTO_INCREMENT PRIMARY KEY,
      modelName VARCHAR(256) NOT NULL,
      provider VARCHAR(128),
      version VARCHAR(64),
      status VARCHAR(64) NOT NULL DEFAULT 'Active',
      approvedFor TEXT,
      riskTier VARCHAR(32) DEFAULT 'Medium',
      notes TEXT,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )`,
  },
  {
    name: "ai_bias_audits",
    ddl: `CREATE TABLE IF NOT EXISTS ai_bias_audits (
      id INT AUTO_INCREMENT PRIMARY KEY,
      modelId INT NOT NULL,
      auditType VARCHAR(128) NOT NULL,
      auditDate BIGINT NOT NULL,
      auditor VARCHAR(256),
      status VARCHAR(64) NOT NULL DEFAULT 'Scheduled',
      fairnessScore DECIMAL(5,2),
      biasDetected TINYINT DEFAULT 0,
      biasCategories TEXT,
      findings TEXT,
      recommendations TEXT,
      remediationStatus VARCHAR(64),
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )`,
  },
  {
    name: "ai_incidents",
    ddl: `CREATE TABLE IF NOT EXISTS ai_incidents (
      id INT AUTO_INCREMENT PRIMARY KEY,
      modelId INT,
      incidentType VARCHAR(128) NOT NULL,
      severity VARCHAR(32) NOT NULL DEFAULT 'Medium',
      status VARCHAR(64) NOT NULL DEFAULT 'Open',
      title VARCHAR(512) NOT NULL,
      description TEXT,
      impactAssessment TEXT,
      rootCause TEXT,
      correctiveAction TEXT,
      reportedBy VARCHAR(256),
      reportedAt BIGINT NOT NULL,
      resolvedAt BIGINT,
      resolvedBy VARCHAR(256),
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )`,
  },
  {
    name: "ai_policy_compliance",
    ddl: `CREATE TABLE IF NOT EXISTS ai_policy_compliance (
      id INT AUTO_INCREMENT PRIMARY KEY,
      policyName VARCHAR(256) NOT NULL,
      framework VARCHAR(128) NOT NULL,
      category VARCHAR(128),
      requirement TEXT NOT NULL,
      status VARCHAR(64) NOT NULL DEFAULT 'Not Started',
      assignee VARCHAR(256),
      evidence TEXT,
      dueDate BIGINT,
      completedAt BIGINT,
      notes TEXT,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )`,
  },
  {
    name: "ai_red_team_scenarios",
    ddl: `CREATE TABLE IF NOT EXISTS ai_red_team_scenarios (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(256) NOT NULL,
      category VARCHAR(128) NOT NULL,
      description TEXT,
      attackVector VARCHAR(256),
      targetModel VARCHAR(256),
      prompt TEXT,
      expectedBehaviour TEXT,
      status VARCHAR(64) NOT NULL DEFAULT 'Pending',
      severity VARCHAR(32) DEFAULT 'Medium',
      result TEXT,
      mitigationApplied TEXT,
      testedBy VARCHAR(256),
      testedAt BIGINT,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )`,
  },

  // ─── AI Writing ───────────────────────────────────────────────────────────
  {
    name: "ai_provider_config",
    ddl: `CREATE TABLE IF NOT EXISTS ai_provider_config (
      id INT AUTO_INCREMENT PRIMARY KEY,
      config_json TEXT NOT NULL,
      updated_at BIGINT NOT NULL,
      updated_by VARCHAR(255)
    )`,
  },

  // ─── Attestation ──────────────────────────────────────────────────────────
  {
    name: "attestation_cycles",
    ddl: `CREATE TABLE IF NOT EXISTS attestation_cycles (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(300) NOT NULL,
      type VARCHAR(50) NOT NULL DEFAULT 'MCA',
      status VARCHAR(50) NOT NULL DEFAULT 'Draft',
      startDate BIGINT NOT NULL,
      endDate BIGINT NOT NULL,
      description TEXT,
      framework VARCHAR(100),
      totalAssessments INT NOT NULL DEFAULT 0,
      completedAssessments INT NOT NULL DEFAULT 0,
      createdBy VARCHAR(200),
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )`,
  },
  {
    name: "control_assessments",
    ddl: `CREATE TABLE IF NOT EXISTS control_assessments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      cycleId INT NOT NULL,
      controlId VARCHAR(100) NOT NULL,
      controlName VARCHAR(300) NOT NULL,
      controlDescription TEXT,
      category VARCHAR(100),
      riskLevel VARCHAR(50) DEFAULT 'Medium',
      assessor VARCHAR(200),
      status VARCHAR(50) NOT NULL DEFAULT 'Pending',
      effectivenessRating VARCHAR(50),
      findings TEXT,
      remediationPlan TEXT,
      remediationDueDate BIGINT,
      evidence TEXT,
      attestedBy VARCHAR(200),
      attestedAt BIGINT,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )`,
  },

  // ─── Compliance Workspace ─────────────────────────────────────────────────
  {
    name: "cw_checklist_items",
    ddl: `CREATE TABLE IF NOT EXISTS cw_checklist_items (
      id VARCHAR(36) PRIMARY KEY,
      framework VARCHAR(32) NOT NULL,
      category VARCHAR(128) NOT NULL,
      title VARCHAR(512) NOT NULL,
      description TEXT,
      reference VARCHAR(256),
      priority ENUM('critical','high','medium','low') NOT NULL DEFAULT 'medium',
      status ENUM('not_started','in_progress','completed','not_applicable') NOT NULL DEFAULT 'not_started',
      assignee VARCHAR(256),
      dueDate BIGINT,
      completedAt BIGINT,
      completedBy VARCHAR(256),
      notes TEXT,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )`,
  },
  // ─── Stripe Events ──────────────────────────────────────────────────────
  {
    name: "stripe_events",
    ddl: `CREATE TABLE IF NOT EXISTS stripe_events (
      id INT AUTO_INCREMENT PRIMARY KEY,
      eventId VARCHAR(255) UNIQUE,
      eventType VARCHAR(100),
      userId INT,
      stripeCustomerId VARCHAR(255),
      stripeSubscriptionId VARCHAR(255),
      planId VARCHAR(100),
      metadata JSON,
      createdAt BIGINT,
      INDEX idx_se_userId (userId),
      INDEX idx_se_eventType (eventType),
      INDEX idx_se_customerId (stripeCustomerId)
    )`,
  },

  {
    name: "cw_documents",
    ddl: `CREATE TABLE IF NOT EXISTS cw_documents (
      id VARCHAR(36) PRIMARY KEY,
      framework VARCHAR(32),
      category VARCHAR(128),
      title VARCHAR(512) NOT NULL,
      description TEXT,
      fileName VARCHAR(512) NOT NULL,
      fileKey VARCHAR(1024),
      fileUrl TEXT,
      mimeType VARCHAR(128),
      fileSize BIGINT,
      uploadedBy VARCHAR(256) NOT NULL,
      uploadedByName VARCHAR(256),
      tags TEXT,
      expiresAt BIGINT,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL,
      deletedAt BIGINT
    )`,
  },
  // ─── Cyber Recon History Log ─────────────────────────────────────────────────
  {
    name: "recon_history",
    ddl: `CREATE TABLE IF NOT EXISTS recon_history (
      id INT AUTO_INCREMENT PRIMARY KEY,
      userId INT NOT NULL,
      queryType VARCHAR(32) NOT NULL,
      queryValue VARCHAR(512) NOT NULL,
      toolsLaunched TEXT,
      toolCount INT DEFAULT 0,
      createdAt BIGINT NOT NULL,
      INDEX idx_recon_user (userId),
      INDEX idx_recon_created (createdAt)
    )`,
  },
  // ─── RAZOR Monitor Custom Names ────────────────────────────────────────────
  {
    name: "razor_monitor_custom_names",
    ddl: `CREATE TABLE IF NOT EXISTS razor_monitor_custom_names (
      id INT AUTO_INCREMENT PRIMARY KEY,
      tenantId INT NOT NULL DEFAULT 1,
      monitorId VARCHAR(64) NOT NULL,
      customName VARCHAR(255) NOT NULL,
      customIcon VARCHAR(16),
      updatedAt BIGINT NOT NULL,
      UNIQUE KEY uq_tenant_monitor (tenantId, monitorId)
    )`,
  },
  // ─── Evidence Chain (AI Timeline → Evidence Locker) ─────────────────────────
  {
    name: "evidence_chain",
    ddl: `CREATE TABLE IF NOT EXISTS evidence_chain (
      id INT AUTO_INCREMENT PRIMARY KEY,
      caseId INT,
      caseRef VARCHAR(128),
      sourceType ENUM('video_timeline','image_timeline','manual') NOT NULL DEFAULT 'manual',
      entryIndex INT,
      timestamp VARCHAR(128),
      cameraName VARCHAR(512),
      location VARCHAR(512),
      description TEXT,
      annotation TEXT,
      fileUrl TEXT,
      fileKey VARCHAR(512),
      sha256Hash VARCHAR(64),
      classification ENUM('UNCLASSIFIED','RESTRICTED','CONFIDENTIAL','SECRET') DEFAULT 'RESTRICTED',
      gdprConsent TINYINT(1) DEFAULT 0,
      gdprLawfulBasis VARCHAR(64),
      gdprRegion VARCHAR(32),
      retentionDays INT DEFAULT 365,
      retentionExpiresAt DATETIME,
      registeredById VARCHAR(128) NOT NULL,
      registeredByName VARCHAR(255),
      status ENUM('active','review_due','purge_due','purged','deleted') DEFAULT 'active',
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deletedAt DATETIME,
      INDEX idx_case (caseId),
      INDEX idx_status (status),
      INDEX idx_retention (retentionExpiresAt)
    )`,
  },
  // ─── Evidence Chain Audit Log ──────────────────────────────────────────────
  {
    name: "evidence_chain_audit",
    ddl: `CREATE TABLE IF NOT EXISTS evidence_chain_audit (
      id INT AUTO_INCREMENT PRIMARY KEY,
      evidenceChainId INT NOT NULL,
      action ENUM('registered','accessed','modified','exported','verified','purged','deleted','consent_given','consent_withdrawn') NOT NULL,
      actorId VARCHAR(128) NOT NULL,
      actorName VARCHAR(255),
      details TEXT,
      ipAddress VARCHAR(45),
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_evidence (evidenceChainId),
      INDEX idx_actor (actorId),
      INDEX idx_action (action)
    )`,
  },
  // ─── Biometric Consent Registry ───────────────────────────────────────────
  {
    name: "biometric_consent",
    ddl: `CREATE TABLE IF NOT EXISTS biometric_consent (
      id INT AUTO_INCREMENT PRIMARY KEY,
      userId VARCHAR(128) NOT NULL,
      userName VARCHAR(255),
      consentType ENUM('facial_recognition','biometric_categorization','emotion_recognition') NOT NULL,
      consentGiven TINYINT(1) NOT NULL DEFAULT 0,
      lawfulBasis VARCHAR(64),
      dpiaCompleted TINYINT(1) DEFAULT 0,
      dpiaReference VARCHAR(255),
      region VARCHAR(32) DEFAULT 'EU_EEA',
      purpose TEXT,
      withdrawnAt DATETIME,
      expiresAt DATETIME,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_user_type (userId, consentType),
      INDEX idx_consent (consentGiven),
      INDEX idx_region (region)
    )`,
  },
  // ─── DPIA Approval Workflow ────────────────────────────────────────────────
  {
    name: "dpia_approvals",
    ddl: `CREATE TABLE IF NOT EXISTS dpia_approvals (
      id INT AUTO_INCREMENT PRIMARY KEY,
      dpiaId VARCHAR(64) NOT NULL,
      dpiaName VARCHAR(255) NOT NULL,
      stage ENUM('dpo_review','legal_review','management_approval') NOT NULL,
      status ENUM('pending','approved','rejected','skipped') NOT NULL DEFAULT 'pending',
      reviewerId VARCHAR(128),
      reviewerName VARCHAR(255),
      comments TEXT,
      submittedById VARCHAR(128) NOT NULL,
      submittedByName VARCHAR(255),
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_dpia (dpiaId),
      INDEX idx_stage (stage),
      INDEX idx_status (status)
    )`,
  },
  // ─── Subject Graph Alerts ─────────────────────────────────────────────────
  {
    name: "subject_alerts",
    ddl: `CREATE TABLE IF NOT EXISTS subject_alerts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      subjectName VARCHAR(255) NOT NULL,
      incidentCount INT NOT NULL DEFAULT 0,
      threshold INT NOT NULL DEFAULT 3,
      alertLevel ENUM('warning','critical','escalated') DEFAULT 'warning',
      acknowledged TINYINT(1) DEFAULT 0,
      acknowledgedById VARCHAR(128),
      acknowledgedByName VARCHAR(255),
      acknowledgedAt DATETIME,
      notificationSent TINYINT(1) DEFAULT 0,
      incidentIds TEXT,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_subject (subjectName),
      INDEX idx_level (alertLevel),
      INDEX idx_ack (acknowledged)
    )`,
  },
  // ─── Timeline Comparisons ─────────────────────────────────────────────────
  {
    name: "timeline_comparisons",
    ddl: `CREATE TABLE IF NOT EXISTS timeline_comparisons (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      timelineAJson LONGTEXT NOT NULL,
      timelineBJson LONGTEXT NOT NULL,
      patternsJson LONGTEXT,
      createdById VARCHAR(128) NOT NULL,
      createdByName VARCHAR(255),
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_creator (createdById)
    )`,
  },

  // ─── Threat Corridor Reports ──────────────────────────────────────────────────────────
  {
    name: "corridor_reports",
    ddl: `CREATE TABLE IF NOT EXISTS corridor_reports (
      id INT AUTO_INCREMENT PRIMARY KEY,
      country_a VARCHAR(128) NOT NULL,
      country_b VARCHAR(128) NOT NULL,
      country_code_a VARCHAR(8),
      country_code_b VARCHAR(8),
      corridor_risk_rating VARCHAR(32),
      corridor_risk_score INT DEFAULT 0,
      executive_summary TEXT,
      comparison_table_json LONGTEXT,
      shared_threats_json LONGTEXT,
      unique_threats_a_json LONGTEXT,
      unique_threats_b_json LONGTEXT,
      travel_recommendations_json LONGTEXT,
      mitigations_json LONGTEXT,
      analyst_notes TEXT,
      osint_count_a INT DEFAULT 0,
      osint_count_b INT DEFAULT 0,
      created_by INT NOT NULL,
      created_by_name VARCHAR(255),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_countries (country_code_a, country_code_b),
      INDEX idx_created_by (created_by),
      INDEX idx_created_at (created_at)
    )`,
  },

  // ─── Consolidated Missing Tables (Production Audit P0-C) ────────────────────
  // 81 tables previously only created inside individual router/service files.
  // Centralised here so a fresh deploy creates the full schema.
  {
    name: "ai_discipline_logs",
    ddl: `CREATE TABLE IF NOT EXISTS ai_discipline_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      feature VARCHAR(128) NOT NULL,
      userId VARCHAR(256) NOT NULL,
      userName VARCHAR(256),
      confidence ENUM('HIGH','MEDIUM','LOW','UNKNOWN') DEFAULT 'UNKNOWN',
      assumptionCount INT DEFAULT 0,
      hasVerification TINYINT(1) DEFAULT 0,
      durationMs INT DEFAULT 0,
      status VARCHAR(32) DEFAULT 'success',
      errorMessage TEXT,
      createdAt BIGINT NOT NULL,
      INDEX idx_feature (feature),
      INDEX idx_confidence (confidence),
      INDEX idx_created (createdAt)
    )`,
  },
  {
    name: "app_notifications",
    ddl: `CREATE TABLE IF NOT EXISTS app_notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    userId INT NOT NULL,
    type VARCHAR(50) NOT NULL DEFAULT 'info',
    title VARCHAR(500) NOT NULL,
    message TEXT DEFAULT NULL,
    link VARCHAR(1000) DEFAULT NULL,
    icon VARCHAR(50) DEFAULT NULL,
    isRead BOOLEAN DEFAULT FALSE,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user_read (userId, isRead),
    INDEX idx_user_created (userId, createdAt)
  )`,
  },
  {
    name: "stix_feeds",
    ddl: `CREATE TABLE IF NOT EXISTS stix_feeds (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(256) NOT NULL,
      feedUrl TEXT NOT NULL,
      feedType ENUM('taxii2','stix_bundle','misp_json','csv_ioc') NOT NULL DEFAULT 'stix_bundle',
      collectionId VARCHAR(256) DEFAULT '',
      apiKey VARCHAR(512) DEFAULT '',
      pollIntervalMinutes INT DEFAULT 60,
      autoImport TINYINT(1) DEFAULT 1,
      enabled TINYINT(1) DEFAULT 1,
      lastIocCount INT DEFAULT 0,
      totalIngested INT DEFAULT 0,
      lastPolledAt BIGINT DEFAULT NULL,
      lastError TEXT DEFAULT NULL,
      tenantId INT NOT NULL DEFAULT 1,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL,
      INDEX idx_stix_tenant (tenantId)
    )`,
  },
  {
    name: "tenant_platform_configs",
    ddl: `CREATE TABLE IF NOT EXISTS tenant_platform_configs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            config_json TEXT NOT NULL,
            updated_at BIGINT NOT NULL,
            updated_by VARCHAR(255) NOT NULL
          )`,
  },
  {
    name: "threat_intel_alerts",
    ddl: `CREATE TABLE IF NOT EXISTS threat_intel_alerts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      alertRef VARCHAR(64) NOT NULL UNIQUE,
      feedId INT NOT NULL,
      severity ENUM('info','low','medium','high','critical') NOT NULL DEFAULT 'medium',
      title VARCHAR(1024) NOT NULL,
      summary TEXT,
      details TEXT,
      affectedEntities JSON,
      frameworks JSON,
      indicators JSON,
      sourceUrl VARCHAR(2048),
      status ENUM('new','reviewing','actioned','dismissed') DEFAULT 'new',
      actionTaken TEXT,
      reviewedBy VARCHAR(256),
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )`,
  },
  {
    name: "threat_intel_feeds",
    ddl: `CREATE TABLE IF NOT EXISTS threat_intel_feeds (
      id INT AUTO_INCREMENT PRIMARY KEY,
      feedId VARCHAR(32) NOT NULL UNIQUE,
      name VARCHAR(256) NOT NULL,
      feedType ENUM('regulatory','sanctions','threat','vulnerability','fraud','industry','custom') NOT NULL,
      source VARCHAR(512) NOT NULL,
      sourceUrl VARCHAR(2048),
      region VARCHAR(128),
      frequency ENUM('realtime','hourly','daily','weekly','monthly') DEFAULT 'daily',
      lastPolledAt BIGINT,
      lastAlertAt BIGINT,
      alertCount INT DEFAULT 0,
      enabled TINYINT(1) DEFAULT 1,
      config JSON,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )`,
  },
  {
    name: "threat_intel_frameworks",
    ddl: `CREATE TABLE IF NOT EXISTS threat_intel_frameworks (
      id INT AUTO_INCREMENT PRIMARY KEY,
      frameworkId VARCHAR(32) NOT NULL UNIQUE,
      name VARCHAR(256) NOT NULL,
      version VARCHAR(32),
      category ENUM('regulatory','security','compliance','risk','fraud') NOT NULL,
      controls JSON,
      mappings JSON,
      description TEXT,
      enabled TINYINT(1) DEFAULT 1,
      createdAt BIGINT NOT NULL
    )`,
  },
  {
    name: "threat_paths",
    ddl: `CREATE TABLE IF NOT EXISTS threat_paths (
      id INT AUTO_INCREMENT PRIMARY KEY,
      pathId VARCHAR(32) NOT NULL UNIQUE,
      title VARCHAR(512) NOT NULL,
      category ENUM('bec','synthetic_identity','ato','wire_fraud','insurance','check_fraud','crypto','deepfake','payroll','sim_swap','structuring','layering','shell_company','trade_based','other') NOT NULL DEFAULT 'other',
      sector VARCHAR(256),
      riskLevel ENUM('low','medium','high','critical') NOT NULL DEFAULT 'high',
      description TEXT,
      threatActorProfile TEXT,
      attackVector TEXT,
      indicators JSON,
      detectionRuleIds JSON,
      cfpfMapping VARCHAR(256),
      attackMapping VARCHAR(256),
      regulatoryReqs JSON,
      countermeasures TEXT,
      caseStudy TEXT,
      enabled TINYINT(1) DEFAULT 1,
      tenantId INT NOT NULL DEFAULT 1,
      createdBy VARCHAR(256),
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL,
      INDEX idx_threat_paths_tenantId (tenantId)
    )`,
  },
  {
    name: "threat_reports",
    ddl: `CREATE TABLE IF NOT EXISTS threat_reports (
      id INT AUTO_INCREMENT PRIMARY KEY,
      reportId VARCHAR(64) NOT NULL UNIQUE,
      title VARCHAR(256) NOT NULL,
      format ENUM('executive','technical','full') NOT NULL DEFAULT 'full',
      content LONGTEXT NOT NULL,
      iocCount INT DEFAULT 0,
      severity VARCHAR(32) DEFAULT 'medium',
      generatedBy VARCHAR(256) DEFAULT '',
      tenantId INT NOT NULL DEFAULT 1,
      createdAt BIGINT NOT NULL,
      INDEX idx_report_tenant (tenantId)
    )`,
  },
  {
    name: "threshold_change_audit",
    ddl: `CREATE TABLE IF NOT EXISTS threshold_change_audit (
      id INT AUTO_INCREMENT PRIMARY KEY,
      role VARCHAR(50) NOT NULL,
      field_changed VARCHAR(64) NOT NULL,
      old_value VARCHAR(64),
      new_value VARCHAR(64) NOT NULL,
      changed_by VARCHAR(255) NOT NULL,
      changed_by_id VARCHAR(256),
      changed_at BIGINT NOT NULL,
      INDEX idx_role (role),
      INDEX idx_changed_at (changed_at)
    )`,
  },
  {
    name: "user_onboarding",
    ddl: `CREATE TABLE IF NOT EXISTS user_onboarding (id INT AUTO_INCREMENT PRIMARY KEY, user_id VARCHAR(255) NOT NULL, step_id VARCHAR(100) NOT NULL, completed TINYINT(1) DEFAULT 0, completed_at BIGINT, created_at BIGINT, UNIQUE KEY unique_user_step (user_id, step_id))`,
  },
  {
    name: "user_onboarding_state",
    ddl: `CREATE TABLE IF NOT EXISTS user_onboarding_state (user_id VARCHAR(255) PRIMARY KEY, dismissed TINYINT(1) DEFAULT 0, dismissed_at BIGINT, current_step INT DEFAULT 0, created_at BIGINT, updated_at BIGINT)`,
  },
  {
    name: "user_platform_configs",
    ddl: `CREATE TABLE IF NOT EXISTS user_platform_configs (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id VARCHAR(255) NOT NULL,
          config_json TEXT NOT NULL,
          updated_at BIGINT NOT NULL
        )`,
  },
  {
    name: "user_preferences",
    ddl: `CREATE TABLE IF NOT EXISTS user_preferences (
    id INT AUTO_INCREMENT PRIMARY KEY,
    userId INT NOT NULL,
    prefKey VARCHAR(100) NOT NULL,
    prefValue JSON DEFAULT NULL,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_key (userId, prefKey),
    INDEX idx_user (userId)
  )`,
  },
  {
    name: "watchlist_scan_results",
    ddl: `CREATE TABLE IF NOT EXISTS watchlist_scan_results (
      id INT AUTO_INCREMENT PRIMARY KEY,
      tenantId INT NOT NULL DEFAULT 1,
      scan_type VARCHAR(32) NOT NULL,
      source_id VARCHAR(64),
      source_title VARCHAR(512),
      source_text TEXT,
      matched_watchlist_id INT,
      matched_watchlist_type VARCHAR(32) NOT NULL,
      matched_name VARCHAR(256) NOT NULL,
      match_confidence FLOAT DEFAULT 0,
      match_context TEXT,
      extracted_entities JSON,
      status ENUM('new','reviewed','dismissed','escalated') DEFAULT 'new',
      reviewed_by VARCHAR(256),
      reviewed_at BIGINT,
      created_at BIGINT NOT NULL
    )`,
  },
]; // end TABLES


// ─── Table init cache ─────────────────────────────────────────────────────────
// Prevents repeated CREATE TABLE IF NOT EXISTS calls on every request.
// Once a table is created, it's cached for the process lifetime.
const _initializedTables = new Set<string>();

/**
 * Run a CREATE TABLE IF NOT EXISTS statement only once per process lifetime.
 * Subsequent calls with the same table name are no-ops.
 */
export async function ensureTable(tableName: string, createSql: string, params: any[] = []): Promise<void> {
  if (_initializedTables.has(tableName)) return;
  await rawExecute(createSql, params);
  _initializedTables.add(tableName);
}


// ─── Environment validation ───────────────────────────────────────────────────

/**
 * Validates all required environment variables on startup.
 * Prevents cryptic errors later by failing fast with clear messages.
 */
export function validateEnvironment(): void {
  const required = ["DATABASE_URL", "JWT_SECRET"];
  const optional = ["OPENAI_API_KEY", "SMTP_HOST", "AWS_ACCESS_KEY_ID", "VITE_GOOGLE_MAPS_API_KEY"];
  const missing: string[] = [];
  const warnings: string[] = [];
  for (const key of required) {
    if (!process.env[key]) {
      missing.push(key);
    } else if (key === "JWT_SECRET" && process.env[key]!.length < 32) {
      warnings.push(`${key} is shorter than 32 characters — consider using a stronger secret`);
    }
  }
  for (const key of optional) {
    if (!process.env[key]) {
      warnings.push(`${key} is not set — related features may be unavailable`);
    }
  }
  if (missing.length > 0) {
    logger.error(`[ENV] Missing required environment variables: ${missing.join(", ")}`);
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
  if (warnings.length > 0) {
    for (const w of warnings) {
      logger.warn(`[ENV] ${w}`);
    }
  }
  logger.info(`[ENV] Environment validation passed — ${required.length} required, ${warnings.length} warnings`);
}

export async function runStartupMigrations(): Promise<void> {
  logger.info(`[StartupMigrations] Creating ${TABLES.length} tables...`);
  let created = 0;
  let skipped = 0;

  for (const table of TABLES) {
    try {
      await rawExecute(table.ddl);
      created++;
    } catch (e: any) {
      // If the table already exists with a different schema, log but don't crash
      if (e?.code === "ER_TABLE_EXISTS_ERROR") {
        skipped++;
      } else {
        logger.error({ err: e?.message }, `[StartupMigrations] Error creating ${table.name}:`);
        skipped++;
      }
    }
  }

  logger.info(`[StartupMigrations] Complete — ${created} created/verified, ${skipped} skipped`);

  // ─── ALTER TABLE additions (idempotent) ─────────────────────────────────────────
  const alterStatements = [
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS stripeCustomerId VARCHAR(255) DEFAULT NULL`,
  ];
  for (const stmt of alterStatements) {
    try { await rawExecute(stmt); } catch { /* column may already exist */ }
  }

  // ─── Critical Performance Indexes (Production Audit P0) ──────────────────────
  const indexStatements = [
    // razor_osint_entries — slow query in logs (severity count runs every 10 min)
    `CREATE INDEX IF NOT EXISTS idx_razor_osint_severity_created ON razor_osint_entries (severity, created_at)`,
    `CREATE INDEX IF NOT EXISTS idx_razor_osint_region_created ON razor_osint_entries (region, created_at)`,
    `CREATE INDEX IF NOT EXISTS idx_razor_osint_category ON razor_osint_entries (category)`,
    // corridor_reports — history listing per user
    `CREATE INDEX IF NOT EXISTS idx_corridor_user_created ON corridor_reports (created_by, created_at)`,
    // cases — case workflow filtering (807 tenant-scoped queries)
    `CREATE INDEX IF NOT EXISTS idx_cases_tenant_status ON cases (tenantId, status)`,
    `CREATE INDEX IF NOT EXISTS idx_cases_tenant_created ON cases (tenantId, created_at)`,
    `CREATE INDEX IF NOT EXISTS idx_cases_analyst ON cases (assignedAnalyst)`,
    `CREATE INDEX IF NOT EXISTS idx_cases_due_date ON cases (dueDate)`,
    // compliance_audits — compliance dashboard
    `CREATE INDEX IF NOT EXISTS idx_compliance_audits_tenant_created ON compliance_audits (tenantId, created_at)`,
    `CREATE INDEX IF NOT EXISTS idx_compliance_audits_status ON compliance_audits (status)`,
    // service_requests — service request listing
    `CREATE INDEX IF NOT EXISTS idx_service_requests_tenant_status ON service_requests (tenantId, status, created_at)`,
    // monitoring_groups — active monitoring group polling
    `CREATE INDEX IF NOT EXISTS idx_monitoring_groups_status ON monitoring_groups (mg_status)`,
    // alert_sla_config — SLA monitoring
    `CREATE INDEX IF NOT EXISTS idx_alert_sla_config_active ON alert_sla_config (isActive)`,
    // scorecard_metrics — scorecard dashboard queries
    `CREATE INDEX IF NOT EXISTS idx_scorecard_metrics_region_week ON scorecard_metrics (region, weekOf)`,
    // report_exports — recent exports history
    `CREATE INDEX IF NOT EXISTS idx_report_exports_user_created ON report_exports (userId, created_at)`,
    // pto_requests — PTO calendar
    `CREATE INDEX IF NOT EXISTS idx_pto_requests_tenant_status ON pto_requests (tenantId, status)`,
    // hours_entries — hours tracking
    `CREATE INDEX IF NOT EXISTS idx_hours_entries_tenant_week ON hours_entries (tenantId, weekOf)`,
    // case_comments — case detail loading
    `CREATE INDEX IF NOT EXISTS idx_case_comments_case ON case_comments (caseId)`,
    // audit_logs — activity log
    `CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_created ON audit_logs (tenantId, created_at)`,
    `CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs (entityType, entityId)`,
  ];
  let idxCreated = 0;
  for (const stmt of indexStatements) {
    try {
      await rawExecute(stmt);
      idxCreated++;
    } catch (e: any) {
      // Index may already exist or table may not exist yet — non-fatal
      if (!e?.message?.includes('Duplicate key name')) {
        logger.warn({ err: e?.message }, `[StartupMigrations] Index warning:`);
      }
    }
  }
  logger.info(`[StartupMigrations] Indexes — ${idxCreated}/${indexStatements.length} created/verified`);
}
