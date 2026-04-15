CREATE TABLE `alert_sla_config` (
	`id` int AUTO_INCREMENT NOT NULL,
	`configJson` text NOT NULL,
	`updatedById` varchar(255),
	`updatedByName` varchar(255),
	`updatedAt` timestamp DEFAULT (now()),
	`createdAt` timestamp DEFAULT (now()),
	CONSTRAINT `alert_sla_config_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `aml_search_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`searchQuery` varchar(512) NOT NULL,
	`searchType` enum('social_media','crypto_wallet','dark_web_adjacent','sanctions','pep','adverse_media','company_registry','court_records','phone','email','domain','ip') NOT NULL,
	`platform` varchar(128),
	`resultSummary` text,
	`riskIndicators` text,
	`linkedProfileId` int,
	`conductedBy` varchar(256),
	`gdprLawfulBasis` varchar(128),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`tenantId` int NOT NULL DEFAULT 1,
	CONSTRAINT `aml_search_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `analyst_capacity` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`analystName` varchar(256) NOT NULL,
	`analystEmail` varchar(320),
	`region` varchar(64),
	`weekStart` varchar(10) NOT NULL,
	`totalCapacityHours` float DEFAULT 40,
	`ptoHours` float DEFAULT 0,
	`trainingHours` float DEFAULT 0,
	`meetingHours` float DEFAULT 0,
	`availableHours` float DEFAULT 40,
	`allocatedHours` float DEFAULT 0,
	`loggedHours` float DEFAULT 0,
	`notes` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `analyst_capacity_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `analyst_schedules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`workPattern` enum('mon_fri_5x8','wed_sat_4x10','sun_wed_4x10','split_a','split_b') NOT NULL,
	`shiftTime` enum('am_7_5','am_6_4','pm_12_10','pm_1_11') NOT NULL,
	`effectiveFrom` varchar(10) NOT NULL,
	`notes` varchar(512),
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`tenantId` int NOT NULL DEFAULT 1,
	CONSTRAINT `analyst_schedules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `api_cache` (
	`id` int AUTO_INCREMENT NOT NULL,
	`cacheKey` varchar(512) NOT NULL,
	`apiName` varchar(128) NOT NULL,
	`data` longtext NOT NULL,
	`expiresAt` bigint NOT NULL,
	`createdAt` bigint NOT NULL,
	CONSTRAINT `api_cache_id` PRIMARY KEY(`id`),
	CONSTRAINT `api_cache_cacheKey_unique` UNIQUE(`cacheKey`)
);
--> statement-breakpoint
CREATE TABLE `api_keys` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`name` varchar(256) NOT NULL,
	`keyHash` varchar(64) NOT NULL,
	`keyPrefix` varchar(16) NOT NULL,
	`scopes` varchar(512) NOT NULL DEFAULT 'read',
	`createdBy` varchar(256) NOT NULL,
	`lastUsedAt` timestamp,
	`expiresAt` timestamp,
	`revokedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`deletedAt` timestamp,
	CONSTRAINT `api_keys_id` PRIMARY KEY(`id`),
	CONSTRAINT `api_keys_keyHash_unique` UNIQUE(`keyHash`)
);
--> statement-breakpoint
CREATE TABLE `api_usage_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`apiName` varchar(128) NOT NULL,
	`userId` int,
	`responseTimeMs` int NOT NULL,
	`statusCode` int,
	`cached` boolean NOT NULL DEFAULT false,
	`rateLimited` boolean NOT NULL DEFAULT false,
	`errorMessage` varchar(512),
	`inputHash` varchar(64),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `api_usage_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `automated_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`reportType` enum('daily_brief','weekly_ops','monthly_summary','qbr_pack','weekly_recap') NOT NULL,
	`title` varchar(512) NOT NULL,
	`periodStart` varchar(10) NOT NULL,
	`periodEnd` varchar(10) NOT NULL,
	`status` enum('generating','draft','ready','approved','sent','rejected','archived') DEFAULT 'generating',
	`content` longtext,
	`recipientEmails` text,
	`generatedBy` varchar(256),
	`approvedBy` varchar(256),
	`approvedByEmail` varchar(320),
	`approvedAt` timestamp,
	`rejectionReason` text,
	`sentAt` timestamp,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `automated_reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `background_investigations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`caseRef` varchar(64) NOT NULL,
	`title` varchar(512) NOT NULL,
	`caseType` enum('Court Investigation','Insurance Fraud','Employment Background','Asset Trace','Missing Person','Witness Location','Surveillance','Skip Trace','Tenant Screening','Other') NOT NULL,
	`severity` enum('Low','Medium','High','Critical') DEFAULT 'Medium',
	`status` enum('intake','research','field_work','analysis','report_drafting','review','delivered','closed') DEFAULT 'intake',
	`priority` enum('Routine','Urgent','Rush') DEFAULT 'Routine',
	`clientName` varchar(256),
	`clientType` enum('Law Firm','Insurance Company','Corporation','Private Individual','Government Agency','Other'),
	`clientRef` varchar(128),
	`clientContact` varchar(256),
	`clientEmail` varchar(320),
	`subjectName` varchar(256),
	`subjectDob` varchar(32),
	`subjectAddress` text,
	`subjectPhone` varchar(64),
	`subjectEmployer` varchar(256),
	`subjectNotes` text,
	`caseDescription` text,
	`courtName` varchar(256),
	`courtCaseNumber` varchar(128),
	`insurancePolicyNumber` varchar(128),
	`claimAmount` varchar(64),
	`jurisdiction` varchar(256),
	`whoInvolved` text,
	`whatHappened` text,
	`whenOccurred` text,
	`whereOccurred` text,
	`whyMotivation` text,
	`searchesCompleted` text,
	`evidenceLog` text,
	`interviewNotes` text,
	`surveillanceLog` text,
	`findings` text,
	`conclusion` text,
	`recommendations` text,
	`assignedInvestigator` varchar(256),
	`assignedDate` varchar(32),
	`dueDate` varchar(32),
	`deliveredDate` varchar(32),
	`closedDate` varchar(32),
	`hoursWorked` float DEFAULT 0,
	`hourlyRate` float DEFAULT 0,
	`expenses` float DEFAULT 0,
	`totalBilled` float DEFAULT 0,
	`billingStatus` enum('unbilled','invoiced','paid') DEFAULT 'unbilled',
	`gdprApplicable` boolean DEFAULT false,
	`retentionDate` varchar(32),
	`createdBy` varchar(256),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`deletedAt` timestamp,
	CONSTRAINT `background_investigations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `biometric_consent` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` varchar(128) NOT NULL,
	`userName` varchar(255),
	`consentType` enum('facial_recognition','biometric_categorization','emotion_recognition') NOT NULL,
	`consentGiven` tinyint DEFAULT 0,
	`lawfulBasis` varchar(64),
	`dpiaCompleted` tinyint DEFAULT 0,
	`dpiaReference` varchar(255),
	`region` varchar(32) DEFAULT 'EU_EEA',
	`purpose` text,
	`withdrawnAt` timestamp,
	`expiresAt` timestamp,
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `biometric_consent_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `case_archive` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`caseRef` varchar(64) NOT NULL,
	`title` varchar(512) NOT NULL,
	`template` varchar(256),
	`priority` enum('regular','high') DEFAULT 'regular',
	`region` varchar(64) NOT NULL,
	`analyst` varchar(256),
	`analystEmail` varchar(320),
	`supporting` text,
	`reviewer` varchar(256),
	`phc` float DEFAULT 0,
	`ahc` float DEFAULT 0,
	`isMonitoring` boolean DEFAULT false,
	`isLis` boolean DEFAULT false,
	`notes` text,
	`serviceType` varchar(128),
	`workflowStage` varchar(128),
	`startedAt` timestamp,
	`dueDate` timestamp,
	`completedDate` timestamp,
	`archivedAt` timestamp NOT NULL DEFAULT (now()),
	`weekKey` varchar(16),
	`createdAt` timestamp NOT NULL,
	CONSTRAINT `case_archive_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `case_audit_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`caseRef` varchar(64),
	`userEmail` varchar(320),
	`userName` varchar(256),
	`action` varchar(256) NOT NULL,
	`level` enum('INFO','WARN','ERROR','SECURITY') DEFAULT 'INFO',
	`detail` text,
	`metadata` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `case_audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `case_evidence_files` (
	`id` int AUTO_INCREMENT NOT NULL,
	`caseId` int NOT NULL,
	`caseRef` varchar(64) NOT NULL,
	`fileName` varchar(512) NOT NULL,
	`fileKey` varchar(1024) NOT NULL,
	`fileUrl` varchar(2048) NOT NULL,
	`fileSize` int DEFAULT 0,
	`mimeType` varchar(128) DEFAULT 'application/octet-stream',
	`category` enum('witness_statement','cctv_footage','email_correspondence','financial_record','identity_document','contract','screenshot','audio_recording','forensic_report','legal_document','other') DEFAULT 'other',
	`description` text,
	`classification` enum('UNCLASSIFIED','RESTRICTED','CONFIDENTIAL','SECRET') DEFAULT 'RESTRICTED',
	`uploadedById` varchar(128) NOT NULL,
	`uploadedByName` varchar(256) NOT NULL,
	`isoAuditId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`deletedAt` timestamp,
	CONSTRAINT `case_evidence_files_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `case_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`caseId` int NOT NULL,
	`caseRef` varchar(64) NOT NULL,
	`templateId` int,
	`productName` varchar(256),
	`title` varchar(512) NOT NULL,
	`status` enum('draft','in_progress','pending_review','revision_requested','approved','finalised') DEFAULT 'draft',
	`sections` json NOT NULL,
	`analystId` int,
	`analystName` varchar(256),
	`reviewerId` int,
	`reviewerName` varchar(256),
	`reviewNotes` text,
	`reviewedAt` timestamp,
	`submittedAt` timestamp,
	`finalisedAt` timestamp,
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `case_reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `case_schedules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`templateId` int NOT NULL,
	`title` varchar(512) NOT NULL,
	`cadence` enum('daily','weekly','bi_weekly','monthly','every_2_days','every_3_days','quarterly','yearly') NOT NULL,
	`region` varchar(64) NOT NULL,
	`assignee` varchar(256),
	`assigneeEmail` varchar(320),
	`priority` enum('regular','high') DEFAULT 'regular',
	`startDate` timestamp NOT NULL,
	`nextRunDate` timestamp NOT NULL,
	`lastRunDate` timestamp,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `case_schedules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `case_stage_transitions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`caseId` int NOT NULL,
	`caseRef` varchar(64),
	`fromStage` varchar(64),
	`toStage` varchar(64) NOT NULL,
	`changedBy` varchar(256),
	`changedByEmail` varchar(320),
	`durationMinutes` int,
	`transitionedAt` timestamp DEFAULT (now()),
	CONSTRAINT `case_stage_transitions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `case_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`name` varchar(256) NOT NULL,
	`category` varchar(128),
	`subCategory` varchar(256),
	`serviceType` varchar(64),
	`description` text,
	`defaultPhc` float DEFAULT 0,
	`reviewPhc` float DEFAULT 0,
	`slaNormalPri` varchar(64),
	`slaHiPri` varchar(64),
	`priorityDefault` enum('regular','high') DEFAULT 'regular',
	`estimatedDays` int,
	`searchRequirements` text,
	`reviewChecklist` text,
	`isActive` boolean DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `case_templates_id` PRIMARY KEY(`id`),
	CONSTRAINT `case_templates_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `case_time_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`caseId` int NOT NULL,
	`caseRef` varchar(64),
	`analystName` varchar(256) NOT NULL,
	`analystEmail` varchar(320),
	`logDate` varchar(10) NOT NULL,
	`hoursLogged` float NOT NULL,
	`activityType` enum('research','writing','review','meeting','admin','other') DEFAULT 'research',
	`description` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `case_time_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `compliance_audit_archive` (
	`id` int AUTO_INCREMENT NOT NULL,
	`originalId` varchar(100) NOT NULL,
	`eventType` varchar(50) NOT NULL,
	`severity` varchar(20) NOT NULL,
	`title` varchar(500) NOT NULL,
	`description` text,
	`actor` varchar(200),
	`eventTimestamp` timestamp NOT NULL,
	`metadata` text,
	`archivedAt` timestamp DEFAULT (now()),
	`archivedBy` varchar(200) DEFAULT 'System',
	CONSTRAINT `compliance_audit_archive_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `compliance_audits` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`frameworkId` int NOT NULL,
	`title` varchar(256) NOT NULL,
	`auditor` varchar(128),
	`status` enum('scheduled','in-progress','completed','cancelled') NOT NULL DEFAULT 'scheduled',
	`scheduledDate` timestamp NOT NULL,
	`completedDate` timestamp,
	`scope` text,
	`findings` json DEFAULT ('[]'),
	`overallResult` enum('pass','fail','conditional-pass'),
	`reportUrl` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `compliance_audits_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `compliance_calendar_notes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`noteDate` date,
	`content` text,
	`author` varchar(255),
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `compliance_calendar_notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `compliance_calendar_reminders` (
	`id` int AUTO_INCREMENT NOT NULL,
	`eventType` varchar(50) NOT NULL,
	`eventId` varchar(100),
	`eventTitle` varchar(255) NOT NULL,
	`eventDate` timestamp NOT NULL,
	`reminderDays` int DEFAULT 1,
	`email` varchar(255),
	`sent` tinyint DEFAULT 0,
	`sentAt` timestamp,
	`createdAt` timestamp DEFAULT (now()),
	CONSTRAINT `compliance_calendar_reminders_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `compliance_controls` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`controlRef` varchar(64) NOT NULL,
	`title` varchar(256) NOT NULL,
	`description` text,
	`frameworkIds` json DEFAULT ('[]'),
	`frameworkTags` json DEFAULT ('[]'),
	`owner` varchar(128),
	`evidenceStatus` enum('met','partial','gap','not-applicable') NOT NULL DEFAULT 'gap',
	`lineOfDefence` enum('1','2','3') NOT NULL DEFAULT '2',
	`linkedCaseIds` json DEFAULT ('[]'),
	`notes` text,
	`lastTestedDate` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `compliance_controls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `compliance_digest_config` (
	`id` int AUTO_INCREMENT NOT NULL,
	`enabled` tinyint DEFAULT 0,
	`frequency` varchar(20) DEFAULT 'weekly',
	`lastSentAt` timestamp,
	`configJson` text,
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `compliance_digest_config_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `compliance_frameworks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`name` varchar(128) NOT NULL,
	`acronym` varchar(32) NOT NULL,
	`description` text,
	`status` enum('active','in-scope','not-applicable','under-review') NOT NULL DEFAULT 'in-scope',
	`owner` varchar(128),
	`complianceScore` int DEFAULT 0,
	`lastReviewDate` timestamp,
	`nextReviewDate` timestamp,
	`color` varchar(16) DEFAULT '#3b82f6',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `compliance_frameworks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `compliance_retention_config` (
	`id` int AUTO_INCREMENT NOT NULL,
	`enabled` tinyint DEFAULT 0,
	`retentionDays` int DEFAULT 90,
	`autoArchive` tinyint DEFAULT 1,
	`lastRunAt` timestamp,
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `compliance_retention_config_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `compliance_webhook_alerts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`webhookId` int,
	`failureRate` decimal(5,2),
	`threshold` decimal(5,2),
	`windowMinutes` int,
	`totalDeliveries` int,
	`failedDeliveries` int,
	`acknowledged` tinyint DEFAULT 0,
	`createdAt` timestamp DEFAULT (now()),
	CONSTRAINT `compliance_webhook_alerts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `compliance_webhook_deliveries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`webhookId` int,
	`eventType` varchar(100),
	`status` varchar(20),
	`httpStatus` int,
	`responseBody` text,
	`payload` json,
	`deliveredAt` datetime,
	`createdAt` datetime,
	`retryCount` int DEFAULT 0,
	`nextRetryAt` datetime,
	`maxRetries` int DEFAULT 3,
	CONSTRAINT `compliance_webhook_deliveries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `compliance_webhooks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255),
	`url` varchar(1024),
	`secret` varchar(512),
	`eventTypes` json,
	`enabled` tinyint,
	`createdAt` datetime,
	`updatedAt` datetime,
	`payloadConfig` json,
	`alertThreshold` json,
	CONSTRAINT `compliance_webhooks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `corporate_lookups` (
	`id` int AUTO_INCREMENT NOT NULL,
	`company_name` varchar(500) NOT NULL,
	`jurisdiction` varchar(100),
	`company_number` varchar(100),
	`profile_json` longtext,
	`looked_up_by` varchar(255),
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `corporate_lookups_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `corporate_registry_lookups` (
	`id` int AUTO_INCREMENT NOT NULL,
	`companyName` varchar(512) NOT NULL,
	`companyNumber` varchar(64),
	`jurisdiction` varchar(64) DEFAULT 'GB',
	`ddrsReportId` int,
	`profileData` json,
	`officersData` json,
	`pscData` json,
	`filingHistory` json,
	`riskFlags` json,
	`gdprConsent` boolean DEFAULT false,
	`lookupBy` varchar(256),
	`lookupByUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`tenantId` int NOT NULL DEFAULT 1,
	CONSTRAINT `corporate_registry_lookups_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `country_risk_profiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`countryCode` varchar(3) NOT NULL,
	`countryName` varchar(256) NOT NULL,
	`compositeScore` int DEFAULT 0,
	`categoryScores` json,
	`riskLevel` enum('low','medium','high','critical') NOT NULL DEFAULT 'low',
	`travelAdvisory` enum('normal','exercise_caution','reconsider_travel','do_not_travel') DEFAULT 'normal',
	`sanctionsRegimes` text,
	`keyRiskFactors` text,
	`dataSources` json,
	`lastRefreshed` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`tenantId` int NOT NULL DEFAULT 1,
	CONSTRAINT `country_risk_profiles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `country_risk_register` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`countryName` varchar(256) NOT NULL,
	`countryCode` varchar(8) NOT NULL,
	`region` varchar(64) DEFAULT 'EMEA',
	`riskRating` enum('Low','Medium','High','Critical') NOT NULL DEFAULT 'Medium',
	`trend` enum('Improving','Stable','Deteriorating') DEFAULT 'Stable',
	`terrorismScore` int DEFAULT 0,
	`crimeScore` int DEFAULT 0,
	`civilUnrestScore` int DEFAULT 0,
	`healthScore` int DEFAULT 0,
	`naturalDisasterScore` int DEFAULT 0,
	`transportScore` int DEFAULT 0,
	`summary` text,
	`travelAdvice` text,
	`keyThreats` text,
	`analyst` varchar(256),
	`lastReviewedAt` timestamp,
	`nextReviewDue` timestamp,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `country_risk_register_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `crypto_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`reportRef` varchar(64) NOT NULL,
	`caseId` int,
	`caseRef` varchar(64),
	`caseName` varchar(512) NOT NULL,
	`walletAddress` varchar(256) NOT NULL,
	`blockchain` enum('Bitcoin','Ethereum','Tron','BNB Chain','Solana','Polygon','Other') DEFAULT 'Ethereum',
	`investigator` varchar(256),
	`category` enum('Ransomware','Scam / Fraud','Darknet Market','Stolen Funds','Sanctions Evasion','Money Laundering','NFT Fraud','Other') DEFAULT 'Scam / Fraud',
	`riskScore` int DEFAULT 0,
	`riskRating` enum('Low','Medium','High','Critical') DEFAULT 'Medium',
	`workflowStatus` enum('analyst_draft','sme_review','analyst_accept','finalized') DEFAULT 'analyst_draft',
	`isHighPriority` boolean DEFAULT false,
	`execSummary` text,
	`walletProfile` text,
	`transactionGraphAnalysis` text,
	`exchangeCounterpartyId` text,
	`mixerTumblerDetection` text,
	`riskScoringRationale` text,
	`attributionClustering` text,
	`onOffRampAnalysis` text,
	`findingsReferral` text,
	`doneExecSummary` boolean DEFAULT false,
	`doneWalletProfile` boolean DEFAULT false,
	`doneTransactionGraph` boolean DEFAULT false,
	`doneExchangeId` boolean DEFAULT false,
	`doneMixerDetection` boolean DEFAULT false,
	`doneRiskScoring` boolean DEFAULT false,
	`doneAttribution` boolean DEFAULT false,
	`doneOnOffRamp` boolean DEFAULT false,
	`doneFindingsReferral` boolean DEFAULT false,
	`analyst` varchar(256),
	`timeSpentSeconds` int DEFAULT 0,
	`reportUrl` varchar(1024),
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `crypto_reports_id` PRIMARY KEY(`id`),
	CONSTRAINT `crypto_reports_reportRef_unique` UNIQUE(`reportRef`)
);
--> statement-breakpoint
CREATE TABLE `data_retention_flags` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenant_id` int NOT NULL DEFAULT 1,
	`case_ref` varchar(50) NOT NULL,
	`case_title` varchar(500),
	`region` varchar(100),
	`record_type` varchar(100),
	`retention_days` int NOT NULL DEFAULT 365,
	`retention_expiry` timestamp NOT NULL,
	`legal_reference` varchar(500),
	`flagged_by` varchar(255),
	`status` enum('active','expired','deleted','extended') NOT NULL DEFAULT 'active',
	`created_at` timestamp DEFAULT (now()),
	`updated_at` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `data_retention_flags_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ddrs_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`reportRef` varchar(64) NOT NULL,
	`caseId` int,
	`caseRef` varchar(64),
	`subjectName` varchar(512) NOT NULL,
	`ddrsType` varchar(32) NOT NULL DEFAULT 'entity',
	`reportType` enum('Standard','Enhanced','Expedited','Continuous') DEFAULT 'Standard',
	`company` varchar(512),
	`region` varchar(128),
	`workflowStatus` enum('analyst_draft','sme_review','analyst_accept','ready') DEFAULT 'analyst_draft',
	`riskRating` enum('Low','Medium','High','Critical') DEFAULT 'Medium',
	`sectionResponses` json,
	`sectionCompleted` json,
	`corporateNotes` text,
	`financialNotes` text,
	`legalNotes` text,
	`reputationalNotes` text,
	`sanctionsNotes` text,
	`adverseMediaNotes` text,
	`pepsNotes` text,
	`cyberNotes` text,
	`execSummary` text,
	`doneCorporate` boolean DEFAULT false,
	`doneFinancial` boolean DEFAULT false,
	`doneLegal` boolean DEFAULT false,
	`doneReputational` boolean DEFAULT false,
	`doneSanctions` boolean DEFAULT false,
	`doneAdverseMedia` boolean DEFAULT false,
	`donePeps` boolean DEFAULT false,
	`doneCyber` boolean DEFAULT false,
	`analyst` varchar(256),
	`subjectWebsite` varchar(1024),
	`reportDate` varchar(32),
	`timeSpentSeconds` int DEFAULT 0,
	`reportUrl` varchar(1024),
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `ddrs_reports_id` PRIMARY KEY(`id`),
	CONSTRAINT `ddrs_reports_reportRef_unique` UNIQUE(`reportRef`)
);
--> statement-breakpoint
CREATE TABLE `demo_leads` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(256) NOT NULL,
	`email` varchar(320) NOT NULL,
	`organisation` varchar(256),
	`teamSize` varchar(64),
	`message` text,
	`source` varchar(128) DEFAULT 'demo_page',
	`status` enum('new','contacted','converted','closed') NOT NULL DEFAULT 'new',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `demo_leads_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `digital_footprint_scans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`searchQuery` varchar(256) NOT NULL,
	`searchType` enum('username','email','phone','name') NOT NULL DEFAULT 'username',
	`orpProfileId` int,
	`platformsChecked` int DEFAULT 0,
	`accountsFound` int DEFAULT 0,
	`results` json,
	`presenceSummary` text,
	`gdprConsent` boolean DEFAULT false,
	`scannedBy` varchar(256),
	`scannedByUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`tenantId` int NOT NULL DEFAULT 1,
	CONSTRAINT `digital_footprint_scans_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `dora_controls` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`articleRef` varchar(20),
	`title` varchar(255),
	`chapter` varchar(100),
	`requirement` text,
	`status` enum('Compliant','Partial','Non-Compliant','Not Applicable','In Progress') DEFAULT 'In Progress',
	`maturityLevel` varchar(50),
	`evidence` text,
	`owner` varchar(100),
	`notes` text,
	`lastReviewed` timestamp,
	`nextReview` timestamp,
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `dora_controls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `dpia_approvals` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dpiaId` varchar(64) NOT NULL,
	`dpiaName` varchar(255),
	`stage` enum('dpo_review','legal_review','management_approval') NOT NULL,
	`status` enum('pending','approved','rejected','skipped') DEFAULT 'pending',
	`reviewerId` varchar(128),
	`reviewerName` varchar(255),
	`comments` text,
	`submittedById` varchar(128),
	`submittedByName` varchar(255),
	`createdAt` datetime,
	`updatedAt` datetime,
	CONSTRAINT `dpia_approvals_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `dpia_custom_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`templateId` varchar(128) NOT NULL,
	`name` varchar(256) NOT NULL,
	`icon` varchar(64) DEFAULT 'shield',
	`riskLevel` enum('high','medium','low') DEFAULT 'medium',
	`projectName` varchar(512) NOT NULL,
	`processingDescription` text NOT NULL,
	`dataControllerName` varchar(256) DEFAULT '',
	`dpoName` varchar(256) DEFAULT '',
	`dpoEmail` varchar(256) DEFAULT '',
	`description` text,
	`createdById` int,
	`createdByName` varchar(256),
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `dpia_custom_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `dpia_template_versions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`templateId` int NOT NULL,
	`versionNumber` int DEFAULT 1,
	`name` varchar(256) NOT NULL,
	`icon` varchar(64),
	`riskLevel` enum('high','medium','low') DEFAULT 'medium',
	`projectName` varchar(512),
	`processingDescription` text,
	`dataControllerName` varchar(256),
	`dpoName` varchar(256),
	`dpoEmail` varchar(256),
	`description` text,
	`changeSummary` text,
	`changedById` int,
	`changedByName` varchar(256),
	`createdAt` timestamp DEFAULT (now()),
	CONSTRAINT `dpia_template_versions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `evidence_chain` (
	`id` int AUTO_INCREMENT NOT NULL,
	`caseId` int,
	`caseRef` varchar(128),
	`sourceType` enum('video_timeline','image_timeline','manual') NOT NULL DEFAULT 'manual',
	`entryIndex` int,
	`timestamp` varchar(128),
	`cameraName` varchar(512),
	`location` varchar(512),
	`description` text,
	`annotation` text,
	`fileUrl` text,
	`fileKey` varchar(512),
	`sha256Hash` varchar(64),
	`classification` enum('UNCLASSIFIED','RESTRICTED','CONFIDENTIAL','SECRET') DEFAULT 'RESTRICTED',
	`gdprConsent` boolean DEFAULT false,
	`gdprLawfulBasis` varchar(64),
	`gdprRegion` varchar(32),
	`retentionDays` int DEFAULT 365,
	`retentionExpiresAt` timestamp,
	`registeredById` varchar(128) NOT NULL,
	`registeredByName` varchar(255),
	`status` enum('active','review_due','purge_due','purged','deleted') DEFAULT 'active',
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`deletedAt` timestamp,
	CONSTRAINT `evidence_chain_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `evidence_chain_audit` (
	`id` int AUTO_INCREMENT NOT NULL,
	`evidenceChainId` int NOT NULL,
	`action` enum('registered','accessed','modified','exported','verified','purged','deleted','consent_given','consent_withdrawn') NOT NULL,
	`actorId` varchar(128) NOT NULL,
	`actorName` varchar(255),
	`details` text,
	`ipAddress` varchar(45),
	`createdAt` timestamp DEFAULT (now()),
	CONSTRAINT `evidence_chain_audit_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `exec_approval_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`execId` int NOT NULL,
	`companyId` int NOT NULL,
	`requestedBy` varchar(256) NOT NULL,
	`requestType` enum('initial_monitoring','extended_monitoring','pii_removal','report_sharing') DEFAULT 'initial_monitoring',
	`justification` text,
	`status` enum('pending','approved','rejected','expired') DEFAULT 'pending',
	`approverName` varchar(256),
	`approverEmail` varchar(320),
	`approvedAt` timestamp,
	`rejectionReason` text,
	`expiresAt` timestamp,
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`tenantId` int DEFAULT 1,
	CONSTRAINT `exec_approval_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `exec_cadence_config` (
	`id` int AUTO_INCREMENT NOT NULL,
	`execId` int NOT NULL,
	`companyId` int,
	`cadenceType` enum('daily','weekly','monthly','quarterly') DEFAULT 'weekly',
	`isActive` boolean DEFAULT true,
	`dailyEnabled` boolean DEFAULT true,
	`weeklyEnabled` boolean DEFAULT true,
	`monthlyEnabled` boolean DEFAULT false,
	`quarterlyEnabled` boolean DEFAULT false,
	`dailyTime` varchar(8) DEFAULT '09:00',
	`weeklyDay` enum('monday','tuesday','wednesday','thursday','friday','saturday','sunday') DEFAULT 'monday',
	`assignedAnalyst` varchar(256),
	`autoSearchEnabled` boolean DEFAULT false,
	`searchKeywords` text,
	`searchPlatforms` varchar(512) DEFAULT 'google,twitter,linkedin,news',
	`lastDailyRun` timestamp,
	`lastWeeklyRun` timestamp,
	`lastMonthlyRun` timestamp,
	`lastQuarterlyRun` timestamp,
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`enableSentiment` boolean DEFAULT true,
	`enablePiiScan` boolean DEFAULT true,
	`enableThreatMonitor` boolean DEFAULT true,
	`enableImpersonation` boolean DEFAULT false,
	`enableDarkWeb` boolean DEFAULT false,
	`enableCourtRecords` boolean DEFAULT false,
	`createdBy` varchar(256),
	`tenantId` int DEFAULT 1,
	CONSTRAINT `exec_cadence_config_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `exec_companies` (
	`id` int AUTO_INCREMENT NOT NULL,
	`companyName` varchar(512) NOT NULL,
	`industry` varchar(256),
	`region` varchar(64) DEFAULT 'Global',
	`riskLevel` enum('low','medium','high','critical') DEFAULT 'medium',
	`status` enum('active','paused','archived') DEFAULT 'active',
	`notes` text,
	`createdBy` varchar(256),
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`tenantId` int,
	CONSTRAINT `exec_companies_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `exec_monitoring_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`execId` int NOT NULL,
	`companyId` int NOT NULL,
	`analystName` varchar(256) NOT NULL,
	`monitoringDate` date NOT NULL,
	`cadenceType` enum('daily','weekly','monthly','quarterly') NOT NULL DEFAULT 'daily',
	`sentiment` enum('negative','neutral','positive','nstr') NOT NULL,
	`summary` text NOT NULL,
	`potentialThreatActor` boolean DEFAULT false,
	`sourceUrl` text,
	`sourceType` varchar(256),
	`piiIdentified` boolean DEFAULT false,
	`piiDetails` text,
	`severity` enum('low','medium','high','critical') DEFAULT 'medium',
	`actionRequired` boolean DEFAULT false,
	`actionTaken` text,
	`status` enum('draft','submitted','reviewed','escalated') DEFAULT 'submitted',
	`reviewedBy` varchar(256),
	`reviewedAt` timestamp,
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`tenantId` int DEFAULT 1,
	CONSTRAINT `exec_monitoring_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `exec_pii_gaps` (
	`id` int AUTO_INCREMENT NOT NULL,
	`execId` int NOT NULL,
	`companyId` int NOT NULL,
	`piiType` varchar(256) NOT NULL,
	`platform` varchar(256),
	`discoveredDate` date NOT NULL,
	`removalStatus` enum('identified','requested','in_progress','removed','unable_to_remove') DEFAULT 'identified',
	`removalRequestedAt` timestamp,
	`removalConfirmedAt` timestamp,
	`analystName` varchar(256),
	`notes` text,
	`priority` enum('low','medium','high','critical') DEFAULT 'medium',
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`tenantId` int DEFAULT 1,
	CONSTRAINT `exec_pii_gaps_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `exec_profiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`companyId` int NOT NULL,
	`fullName` varchar(512) NOT NULL,
	`title` varchar(512),
	`region` enum('EMEA','APAC','AMER','LATAM','Global') DEFAULT 'Global',
	`email` varchar(320),
	`photoUrl` text,
	`linkedinUrl` text,
	`twitterHandle` varchar(256),
	`riskLevel` enum('low','medium','high','critical') DEFAULT 'medium',
	`status` enum('active','paused','archived') DEFAULT 'active',
	`approvalStatus` enum('pending','approved','rejected') DEFAULT 'pending',
	`approvedBy` varchar(256),
	`approvedAt` timestamp,
	`notes` text,
	`createdBy` varchar(256),
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`orpProfileId` int,
	`tenantId` int DEFAULT 1,
	CONSTRAINT `exec_profiles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `exec_search_schedules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`execId` int NOT NULL,
	`companyId` int NOT NULL,
	`searchType` varchar(128) NOT NULL,
	`platform` varchar(256) NOT NULL,
	`query` text NOT NULL,
	`frequency` enum('daily','weekly','monthly','quarterly') NOT NULL DEFAULT 'daily',
	`isActive` boolean DEFAULT true,
	`lastRunAt` timestamp,
	`nextRunAt` timestamp,
	`resultCount` int DEFAULT 0,
	`createdBy` varchar(256),
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`tenantId` int DEFAULT 1,
	CONSTRAINT `exec_search_schedules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `exec_sentiment_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`companyId` int,
	`execId` int,
	`reportType` enum('daily','weekly','monthly','quarterly') NOT NULL,
	`periodStart` date NOT NULL,
	`periodEnd` date NOT NULL,
	`totalEntries` int DEFAULT 0,
	`negativeCount` int DEFAULT 0,
	`neutralCount` int DEFAULT 0,
	`positiveCount` int DEFAULT 0,
	`nstrCount` int DEFAULT 0,
	`piiIssuesFound` int DEFAULT 0,
	`threatActorsIdentified` int DEFAULT 0,
	`summaryText` text,
	`generatedBy` varchar(256),
	`sentTo` text,
	`sentAt` timestamp,
	`createdAt` timestamp DEFAULT (now()),
	`tenantId` int DEFAULT 1,
	CONSTRAINT `exec_sentiment_reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `fincrime_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`reportRef` varchar(64) NOT NULL,
	`caseId` int,
	`caseRef` varchar(64),
	`caseName` varchar(512) NOT NULL,
	`subjectName` varchar(512) NOT NULL,
	`subjectType` enum('Individual','Entity','Both') DEFAULT 'Individual',
	`investigator` varchar(256),
	`region` varchar(128),
	`category` enum('Money Laundering','Fraud','Bribery & Corruption','Sanctions Evasion','Tax Evasion','Insider Trading','Embezzlement','Other') DEFAULT 'Money Laundering',
	`riskRating` enum('Low','Medium','High','Critical') DEFAULT 'Medium',
	`workflowStatus` enum('analyst_draft','sme_review','analyst_accept','finalized') DEFAULT 'analyst_draft',
	`isHighPriority` boolean DEFAULT false,
	`execSummary` text,
	`subjectEntityOverview` text,
	`transactionTimeline` text,
	`sourceOfFundsAnalysis` text,
	`beneficialOwnership` text,
	`adverseMediaSanctions` text,
	`regulatoryFilings` text,
	`financialIntelligence` text,
	`findingsTypologies` text,
	`recommendations` text,
	`doneExecSummary` boolean DEFAULT false,
	`doneSubjectOverview` boolean DEFAULT false,
	`doneTransactionTimeline` boolean DEFAULT false,
	`doneSourceOfFunds` boolean DEFAULT false,
	`doneBeneficialOwnership` boolean DEFAULT false,
	`doneAdverseMedia` boolean DEFAULT false,
	`doneRegulatoryFilings` boolean DEFAULT false,
	`doneFinancialIntelligence` boolean DEFAULT false,
	`doneFindingsTypologies` boolean DEFAULT false,
	`doneRecommendations` boolean DEFAULT false,
	`analyst` varchar(256),
	`timeSpentSeconds` int DEFAULT 0,
	`reportUrl` varchar(1024),
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `fincrime_reports_id` PRIMARY KEY(`id`),
	CONSTRAINT `fincrime_reports_reportRef_unique` UNIQUE(`reportRef`)
);
--> statement-breakpoint
CREATE TABLE `fraud_controls` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`controlName` varchar(256) NOT NULL,
	`requirement` varchar(128),
	`regulation` enum('PSR','PSD3','Both') NOT NULL DEFAULT 'Both',
	`status` enum('implemented','in-progress','gap','not-applicable') NOT NULL DEFAULT 'gap',
	`owner` varchar(128),
	`targetDate` timestamp,
	`notes` text,
	`priority` enum('critical','high','medium','low') NOT NULL DEFAULT 'medium',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `fraud_controls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `gdpr_breach_actions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`breachId` int NOT NULL,
	`actionItem` text NOT NULL,
	`assignedTo` varchar(128),
	`assignedUserId` int,
	`status` enum('open','in-progress','completed','blocked') NOT NULL DEFAULT 'open',
	`dueDate` timestamp,
	`completedAt` timestamp,
	`notes` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `gdpr_breach_actions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `gdpr_breach_stakeholders` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`breachId` int NOT NULL,
	`userId` int,
	`name` varchar(128) NOT NULL,
	`email` varchar(320),
	`department` varchar(64),
	`role` enum('lead','legal','product','tech','risk','compliance','dpo','observer') NOT NULL DEFAULT 'observer',
	`assignedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `gdpr_breach_stakeholders_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `gdpr_controls` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`articleRef` varchar(64) NOT NULL,
	`articleTitle` varchar(512) NOT NULL,
	`requirement` text NOT NULL,
	`status` enum('Compliant','Partial','Non-Compliant','In Progress','Not Applicable') NOT NULL DEFAULT 'In Progress',
	`evidence` text,
	`owner` varchar(256),
	`lastReviewed` timestamp,
	`nextReview` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `gdpr_controls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `gdpr_retention_rules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`region` enum('EU_EEA','UK','US','APAC','LATAM','GLOBAL') NOT NULL,
	`record_type` enum('orp','ddrs','monitoring','case','entity','investigation','other') NOT NULL,
	`lawful_basis` enum('legitimate_interest','legal_obligation','vital_interests','public_task','consent','contract') NOT NULL,
	`retention_days` int NOT NULL,
	`legal_reference` varchar(500),
	`notes` text,
	`updated_at` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `gdpr_retention_rules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `hr_investigations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`caseRef` varchar(64) NOT NULL,
	`title` varchar(512) NOT NULL,
	`complaintType` enum('Misconduct','Harassment','Discrimination','Bullying','Fraud / Theft','Policy Violation','Whistleblower','Conflict of Interest','Data Breach','Other') NOT NULL,
	`severity` enum('Low','Medium','High','Critical') DEFAULT 'Medium',
	`status` enum('intake','preliminary_review','formal_investigation','findings_draft','outcome_review','closed','appealed') DEFAULT 'intake',
	`complainantName` varchar(256),
	`complainantAnonymous` boolean DEFAULT false,
	`respondentName` varchar(256),
	`respondentDepartment` varchar(256),
	`respondentJobTitle` varchar(256),
	`witnesses` text,
	`incidentDate` varchar(32),
	`reportedDate` varchar(32),
	`assignedDate` varchar(32),
	`targetCompletionDate` varchar(32),
	`closedDate` varchar(32),
	`incidentDescription` text,
	`investigationPlan` text,
	`evidenceLog` text,
	`interviewNotes` text,
	`findings` text,
	`conclusion` text,
	`recommendations` text,
	`outcome` enum('Substantiated','Partially Substantiated','Unsubstantiated','Inconclusive','Withdrawn','Referred to Police'),
	`disciplinaryAction` varchar(512),
	`checklistProgress` text,
	`whoInvolved` text,
	`whatHappened` text,
	`whenOccurred` text,
	`whereOccurred` text,
	`whyMotivation` text,
	`investigatorName` varchar(256),
	`createdBy` varchar(256),
	`isConfidential` boolean DEFAULT true,
	`gdprLawfulBasis` varchar(128) DEFAULT 'Legal Obligation',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`deletedAt` timestamp,
	`tenantId` int NOT NULL DEFAULT 1,
	CONSTRAINT `hr_investigations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `in_app_notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`type` varchar(64) NOT NULL,
	`title` varchar(256) NOT NULL,
	`message` text NOT NULL,
	`severity` varchar(16) DEFAULT 'info',
	`read` boolean NOT NULL DEFAULT false,
	`link` varchar(512),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `in_app_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `inquiries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(256) NOT NULL,
	`email` varchar(320) NOT NULL,
	`company` varchar(256),
	`phone` varchar(64),
	`message` text NOT NULL,
	`source` varchar(64) DEFAULT 'landing_page',
	`status` enum('new','contacted','closed') DEFAULT 'new',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`tenantId` int NOT NULL DEFAULT 1,
	CONSTRAINT `inquiries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `integrity_check_config` (
	`id` int AUTO_INCREMENT NOT NULL,
	`enabled` tinyint DEFAULT 1,
	`cronHour` int DEFAULT 2,
	`cronMinute` int DEFAULT 0,
	`lastRunAt` timestamp,
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `integrity_check_config_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `integrity_check_runs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`runType` enum('manual','scheduled') DEFAULT 'manual',
	`totalChecked` int DEFAULT 0,
	`passed` int DEFAULT 0,
	`failed` int DEFAULT 0,
	`missingHash` int DEFAULT 0,
	`tamperedIds` text,
	`triggeredBy` varchar(256) DEFAULT 'system',
	`completedAt` timestamp DEFAULT (now()),
	`notificationSent` tinyint DEFAULT 0,
	CONSTRAINT `integrity_check_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `investigation_case_files` (
	`id` int AUTO_INCREMENT NOT NULL,
	`caseRef` varchar(64) NOT NULL,
	`title` varchar(512) NOT NULL,
	`caseType` enum('Financial Crime','Fraud','Corruption','Cyber Crime','HR / Misconduct','Physical Security','Reputational Risk','Sanctions / Compliance','Insider Threat','Supply Chain','Counter-Terrorism','Other') NOT NULL,
	`priority` enum('Low','Medium','High','Critical') DEFAULT 'Medium',
	`status` enum('intake','scoping','active_investigation','analysis','report_drafting','review','closed','referred') DEFAULT 'intake',
	`classification` enum('UNCLASSIFIED','RESTRICTED','CONFIDENTIAL','SECRET') DEFAULT 'RESTRICTED',
	`who` text,
	`what` text,
	`when` text,
	`where` text,
	`why` text,
	`how` text,
	`checklist` text,
	`evidenceRegister` text,
	`keyFindings` text,
	`executiveSummary` text,
	`recommendations` text,
	`linkedEntityGraphId` varchar(64),
	`linkedCaseId` int,
	`incidentDate` varchar(32),
	`assignedDate` varchar(32),
	`targetCompletionDate` varchar(32),
	`closedDate` varchar(32),
	`leadInvestigator` varchar(256),
	`supportingInvestigators` text,
	`createdBy` varchar(256),
	`region` varchar(128),
	`jurisdiction` varchar(256),
	`isTemplate` boolean DEFAULT false,
	`isSampleCase` boolean DEFAULT false,
	`gdprCompliant` boolean DEFAULT true,
	`gdprLawfulBasis` varchar(128) DEFAULT 'Legal Obligation',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`deletedAt` timestamp,
	`tenantId` int NOT NULL DEFAULT 1,
	CONSTRAINT `investigation_case_files_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ir_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`caseName` varchar(512) NOT NULL,
	`incidentDate` varchar(32),
	`businessUnit` varchar(256),
	`caseId` int,
	`caseRef` varchar(64),
	`secondaryRef` varchar(64),
	`incidentLocation` varchar(512),
	`investigator` varchar(256),
	`department` varchar(512),
	`category` varchar(256),
	`subcategory` varchar(256),
	`workflowStatus` enum('analyst_draft','sme_review_1','rtl_review','finalized') DEFAULT 'analyst_draft',
	`isHighPriority` boolean DEFAULT false,
	`basisOfInvestigation` text,
	`summaryOfInvestigation` text,
	`findings` text,
	`timeline` text,
	`timelineDescription` varchar(1024),
	`evidence` text,
	`additionalEvidence` varchar(1024),
	`analyst` varchar(256),
	`reportUrl` varchar(1024),
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`deletedAt` timestamp,
	CONSTRAINT `ir_reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `iso_audits` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`title` varchar(255) NOT NULL,
	`standard` varchar(100) DEFAULT 'ISO 27001',
	`scope` text,
	`status` enum('planned','in_progress','completed','overdue') NOT NULL DEFAULT 'planned',
	`auditDate` date,
	`auditor` varchar(255),
	`findings` int DEFAULT 0,
	`complianceScore` float,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`deletedAt` timestamp,
	CONSTRAINT `iso_audits_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `iso_corrective_actions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`findingId` int,
	`title` varchar(255),
	`description` text,
	`assignee` varchar(255),
	`dueDate` date,
	`status` enum('open','in_progress','completed','overdue'),
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`deletedAt` timestamp,
	`rootCause` text,
	`actionOwner` varchar(256),
	`targetDate` timestamp,
	`closedDate` timestamp,
	`priority` enum('Low','Medium','High','Critical'),
	`evidence` text,
	`standard` enum('ISO 27001','ISO 27009','DORA','GDPR'),
	`auditId` int,
	`evidenceUrl` varchar(1024),
	`evidenceKey` varchar(512),
	`evidenceFileName` varchar(255),
	CONSTRAINT `iso_corrective_actions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `iso_findings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`auditId` int NOT NULL,
	`controlRef` varchar(50),
	`controlTitle` varchar(255),
	`owner` varchar(255),
	`dueDate` date,
	`evidenceUrl` text,
	`evidenceKey` text,
	`standard` enum('ISO 27001','ISO 27009','DORA','GDPR','NIST','SOX','ITIL'),
	`title` varchar(255),
	`description` text,
	`severity` enum('minor','major','critical'),
	`status` enum('open','in_progress','closed'),
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`deletedAt` timestamp,
	`evidenceFileName` varchar(255),
	CONSTRAINT `iso_findings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `itil_controls` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`practiceArea` varchar(128) NOT NULL,
	`controlRef` varchar(32) NOT NULL,
	`controlTitle` varchar(512) NOT NULL,
	`requirement` text NOT NULL,
	`itilVersion` varchar(16) DEFAULT 'ITIL 4',
	`status` enum('Implemented','Partial','Not Implemented','In Progress','Not Applicable') NOT NULL DEFAULT 'Not Implemented',
	`maturityLevel` enum('1','2','3','4','5') DEFAULT '1',
	`evidence` text,
	`owner` varchar(256),
	`notes` text,
	`lastReviewed` timestamp,
	`nextReview` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `itil_controls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kyc_profiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`profileRef` varchar(64) NOT NULL,
	`subjectName` varchar(512) NOT NULL,
	`subjectType` enum('Individual','Entity','Trust','Fund','PEP','Unknown') NOT NULL DEFAULT 'Individual',
	`dateOfBirth` varchar(32),
	`nationality` varchar(128),
	`residenceCountry` varchar(128),
	`idDocuments` text,
	`addresses` text,
	`phoneNumbers` text,
	`emailAddresses` text,
	`occupation` varchar(256),
	`employer` varchar(256),
	`sourceOfWealth` text,
	`sourceOfFunds` text,
	`pepStatus` enum('None','Domestic PEP','Foreign PEP','International Organisation','PEP Associate','PEP Family Member') DEFAULT 'None',
	`sanctionsHit` boolean DEFAULT false,
	`adverseMediaHit` boolean DEFAULT false,
	`overallRisk` enum('Low','Medium','High','Critical') DEFAULT 'Low',
	`riskNarrative` text,
	`amlRedFlags` text,
	`socialMediaFindings` text,
	`cryptoFindings` text,
	`workflowStatus` enum('draft','in_review','approved','escalated','closed') DEFAULT 'draft',
	`assignedTo` varchar(256),
	`createdBy` varchar(256),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`deletedAt` timestamp,
	`tenantId` int NOT NULL DEFAULT 1,
	CONSTRAINT `kyc_profiles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `monitoring_group_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`groupId` int NOT NULL,
	`mge_title` varchar(512) NOT NULL,
	`mge_content` text,
	`mge_source` varchar(1024),
	`mge_sentiment` enum('positive','neutral','negative','mixed') DEFAULT 'neutral',
	`mge_severity` enum('low','medium','high','critical') DEFAULT 'medium',
	`mge_escalated` boolean DEFAULT false,
	`escalatedTo` varchar(256),
	`escalatedAt` timestamp,
	`escalationNotes` text,
	`mge_dismissed` boolean DEFAULT false,
	`mge_dismissReason` varchar(256),
	`analystNotes` text,
	`razorEntryId` int,
	`mge_createdBy` int,
	`mge_createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `monitoring_group_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `monitoring_groups` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`name` varchar(256) NOT NULL,
	`description` text,
	`monitorId` varchar(64),
	`assignedAnalystId` int,
	`assignedAnalystName` varchar(128),
	`linkedCaseId` int,
	`linkedCaseRef` varchar(64),
	`requesterName` varchar(128),
	`requesterEmail` varchar(320),
	`requesterDepartment` varchar(128),
	`mg_status` enum('active','paused','completed','cancelled') NOT NULL DEFAULT 'active',
	`mg_cadence` enum('continuous','daily','weekly','monthly') DEFAULT 'continuous',
	`mg_region` varchar(64),
	`mg_priority` enum('low','medium','high','critical') DEFAULT 'medium',
	`keywords` text,
	`notes` text,
	`lastReviewedAt` timestamp,
	`nextReviewDue` timestamp,
	`digestCadence` varchar(16) DEFAULT 'none',
	`digestRecipients` text,
	`lastDigestSentAt` timestamp,
	`assignedAnalystEmail` varchar(320),
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `monitoring_groups_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `nist_controls` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`functionArea` varchar(64) NOT NULL,
	`categoryRef` varchar(32) NOT NULL,
	`categoryTitle` varchar(512) NOT NULL,
	`subcategoryRef` varchar(32),
	`requirement` text NOT NULL,
	`status` enum('Met','Partial','Not Met','In Progress','Not Applicable') NOT NULL DEFAULT 'Not Met',
	`maturityLevel` enum('1','2','3','4') DEFAULT '1',
	`evidence` text,
	`owner` varchar(256),
	`notes` text,
	`lastReviewed` timestamp,
	`nextReview` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `nist_controls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notification_rules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`name` varchar(256) NOT NULL,
	`description` text,
	`triggerType` enum('razor_severity','case_sla_breach','watchlist_match','country_risk_change','corrective_action_due','new_case','daily_digest') NOT NULL,
	`triggerParams` text,
	`deliveryMethod` enum('in_app','email','both') DEFAULT 'in_app',
	`recipientUserId` int,
	`recipientEmail` varchar(320),
	`isActive` boolean DEFAULT true,
	`lastTriggeredAt` timestamp,
	`triggerCount` int DEFAULT 0,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `notification_rules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `password_reset_tokens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`openId` varchar(64) NOT NULL,
	`token` varchar(128) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `password_reset_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `password_reset_tokens_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `periodic_reviews` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`reviewRef` varchar(64) NOT NULL,
	`subjectEntityId` int,
	`subjectName` varchar(512) NOT NULL,
	`reviewType` enum('Quarterly','Annual','Ad-Hoc','Triggered') DEFAULT 'Quarterly',
	`status` enum('Draft','In Review','Approved','Superseded') DEFAULT 'Draft',
	`reviewNumber` int DEFAULT 1,
	`previousReviewId` int,
	`subjectBackground` text,
	`recentActivity` text,
	`riskChanges` text,
	`newIntelligence` text,
	`deltaAnalysis` text,
	`recommendations` text,
	`riskRating` enum('Low','Medium','High','Critical') DEFAULT 'Medium',
	`previousRiskRating` enum('Low','Medium','High','Critical'),
	`analyst` varchar(256),
	`dueDate` timestamp,
	`completedAt` timestamp,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `periodic_reviews_id` PRIMARY KEY(`id`),
	CONSTRAINT `periodic_reviews_reviewRef_unique` UNIQUE(`reviewRef`)
);
--> statement-breakpoint
CREATE TABLE `platform_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`category` varchar(64) NOT NULL,
	`subCategory` varchar(128),
	`name` varchar(512) NOT NULL,
	`description` text,
	`content` json,
	`serviceType` varchar(64),
	`metadata` json,
	`version` varchar(32) DEFAULT '1.0',
	`isActive` boolean DEFAULT true,
	`isSystem` boolean DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `platform_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `playbook_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`templateId` int NOT NULL,
	`title` varchar(300) NOT NULL,
	`targetSubject` varchar(500),
	`status` varchar(30) DEFAULT 'in_progress',
	`currentStepIndex` int DEFAULT 0,
	`findings` json DEFAULT ('{}'),
	`metadata` json DEFAULT ('{}'),
	`startedAt` timestamp DEFAULT (now()),
	`completedAt` timestamp,
	`updatedAt` timestamp DEFAULT (now()),
	CONSTRAINT `playbook_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `playbook_step_results` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`stepIndex` int NOT NULL,
	`stepName` varchar(200) NOT NULL,
	`status` varchar(30) DEFAULT 'pending',
	`aiGuidance` text,
	`userNotes` text,
	`apiResults` json DEFAULT ('{}'),
	`evidenceLinks` json DEFAULT ('[]'),
	`completedAt` timestamp,
	`createdAt` timestamp DEFAULT (now()),
	CONSTRAINT `playbook_step_results_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `playbook_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(200) NOT NULL,
	`category` varchar(100) NOT NULL,
	`description` text NOT NULL,
	`icon` varchar(50) DEFAULT 'Shield',
	`difficulty` varchar(20) DEFAULT 'intermediate',
	`estimatedMinutes` int DEFAULT 60,
	`steps` json NOT NULL,
	`apiSources` json DEFAULT ('[]'),
	`tags` json DEFAULT ('[]'),
	`isBuiltIn` boolean DEFAULT true,
	`createdBy` int,
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()),
	CONSTRAINT `playbook_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `project_tasks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`projectId` int NOT NULL,
	`title` varchar(512) NOT NULL,
	`description` text,
	`completed` boolean DEFAULT false,
	`sortOrder` int DEFAULT 0,
	`assignee` varchar(256),
	`dueDate` varchar(32),
	`section` varchar(128),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `project_tasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`projectRef` varchar(64) NOT NULL,
	`category` enum('t_and_d','audits','reviews','sops','process_improvements','compliance','training','other') NOT NULL DEFAULT 'other',
	`title` varchar(512) NOT NULL,
	`description` text,
	`status` enum('backlog','in_progress','review','completed','archived') NOT NULL DEFAULT 'backlog',
	`priority` enum('low','medium','high','critical') NOT NULL DEFAULT 'medium',
	`owner` varchar(256),
	`ownerEmail` varchar(320),
	`dueDate` varchar(32),
	`startDate` varchar(32),
	`notes` text,
	`templateKey` varchar(128),
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `projects_id` PRIMARY KEY(`id`),
	CONSTRAINT `projects_projectRef_unique` UNIQUE(`projectRef`)
);
--> statement-breakpoint
CREATE TABLE `pto_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`memberEmail` varchar(320) NOT NULL,
	`memberName` varchar(256),
	`region` varchar(64),
	`startDate` timestamp NOT NULL,
	`endDate` timestamp NOT NULL,
	`days` float DEFAULT 1,
	`type` enum('annual','sick','public_holiday','wfh','other') DEFAULT 'annual',
	`status` enum('pending','approved','rejected') DEFAULT 'pending',
	`notes` text,
	`approvedBy` varchar(256),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `pto_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ra_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`reportRef` varchar(64) NOT NULL,
	`caseId` int,
	`caseRef` varchar(64),
	`reportType` enum('TRA','ERA') DEFAULT 'TRA',
	`location` varchar(512),
	`country` varchar(256),
	`eventName` varchar(512),
	`venue` varchar(512),
	`eventDate` varchar(64),
	`pubDate` varchar(32),
	`asOfDate` varchar(32),
	`riskRating` enum('Low','Medium','High','Critical') DEFAULT 'Medium',
	`workflowStatus` enum('analyst_draft','sme_review','analyst_accept','ready') DEFAULT 'analyst_draft',
	`execSummary` text,
	`countryOverview` text,
	`securityEnvironment` text,
	`terrorismNotes` text,
	`crimeNotes` text,
	`civilUnrestNotes` text,
	`healthNotes` text,
	`naturalDisasterNotes` text,
	`transportNotes` text,
	`recommendations` text,
	`venueSecurityNotes` text,
	`crowdManagementNotes` text,
	`reputationalRiskNotes` text,
	`doneExec` boolean DEFAULT false,
	`doneCountry` boolean DEFAULT false,
	`doneSecurity` boolean DEFAULT false,
	`doneTerrorism` boolean DEFAULT false,
	`doneCrime` boolean DEFAULT false,
	`doneCivilUnrest` boolean DEFAULT false,
	`doneHealth` boolean DEFAULT false,
	`doneNaturalDisaster` boolean DEFAULT false,
	`doneTransport` boolean DEFAULT false,
	`doneRecommendations` boolean DEFAULT false,
	`doneVenueSecurity` boolean DEFAULT false,
	`doneCrowdManagement` boolean DEFAULT false,
	`doneReputationalRisk` boolean DEFAULT false,
	`analyst` varchar(256),
	`timeSpentSeconds` int DEFAULT 0,
	`reportUrl` varchar(1024),
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `ra_reports_id` PRIMARY KEY(`id`),
	CONSTRAINT `ra_reports_reportRef_unique` UNIQUE(`reportRef`)
);
--> statement-breakpoint
CREATE TABLE `razor_osint_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`monitor_id` varchar(50) NOT NULL,
	`title` varchar(500) NOT NULL,
	`summary` text,
	`source` varchar(200),
	`source_url` text,
	`region` varchar(50),
	`severity` enum('low','medium','high','critical') DEFAULT 'low',
	`category` varchar(100),
	`location` varchar(200),
	`lat` decimal(10,6),
	`lng` decimal(10,6),
	`escalated` tinyint DEFAULT 0,
	`dismissed` tinyint DEFAULT 0,
	`dismiss_reason` varchar(500),
	`analyst` varchar(200),
	`created_at` bigint NOT NULL,
	`tenantId` int,
	`ai_category` varchar(100),
	`ai_severity` varchar(20),
	`ai_confidence` int,
	`ai_reasoning` text,
	`ai_workspace` varchar(100),
	`ai_tags` json,
	`classified_at` bigint,
	CONSTRAINT `razor_osint_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `razor_saved_searches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(256) NOT NULL,
	`description` text,
	`query_text` text NOT NULL,
	`region` varchar(64),
	`severity` varchar(64),
	`monitors` text,
	`cadence` enum('manual','hourly','daily','weekly') DEFAULT 'manual',
	`is_active` tinyint DEFAULT 1,
	`last_run_at` bigint,
	`next_run_at` bigint,
	`created_by` varchar(255) NOT NULL,
	`created_at` bigint NOT NULL,
	CONSTRAINT `razor_saved_searches_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `razor_search_results` (
	`id` int AUTO_INCREMENT NOT NULL,
	`search_id` int,
	`query_text` text,
	`region` varchar(64),
	`severity` varchar(64),
	`monitors` text,
	`result_count` int DEFAULT 0,
	`results_json` text,
	`executed_by` varchar(255) NOT NULL,
	`executed_at` bigint NOT NULL,
	CONSTRAINT `razor_search_results_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `razor_shift_briefs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`shift_type` varchar(100) NOT NULL,
	`content` text NOT NULL,
	`generated_by` varchar(200),
	`created_at` bigint NOT NULL,
	CONSTRAINT `razor_shift_briefs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `razor_watchlist` (
	`id` int AUTO_INCREMENT NOT NULL,
	`subject` varchar(500) NOT NULL,
	`category` enum('person','location','organisation','keyword','vessel','vehicle') NOT NULL,
	`description` text,
	`aliases` text,
	`region` varchar(50),
	`priority` enum('low','medium','high','critical') DEFAULT 'medium',
	`linked_monitors` text,
	`status` enum('active','inactive','archived') DEFAULT 'active',
	`created_by` varchar(200),
	`created_at` bigint NOT NULL,
	CONSTRAINT `razor_watchlist_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `recap_schedules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`region` varchar(64) NOT NULL,
	`timezone` varchar(64) NOT NULL DEFAULT 'UTC',
	`scheduleType` enum('24_7','mon_fri') NOT NULL DEFAULT '24_7',
	`cutoffDay` enum('friday','saturday') NOT NULL DEFAULT 'saturday',
	`cutoffHour` int NOT NULL DEFAULT 23,
	`cutoffMinute` int NOT NULL DEFAULT 59,
	`recipientEmails` text,
	`isActive` boolean NOT NULL DEFAULT true,
	`lastGeneratedAt` timestamp,
	`lastReportId` int,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `recap_schedules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `report_exports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`reportType` varchar(64) NOT NULL,
	`title` varchar(512) NOT NULL,
	`docsUrl` varchar(1024) NOT NULL,
	`exportedBy` varchar(256),
	`exportedByEmail` varchar(320),
	`fileCount` int DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `report_exports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `rss_feed_sources` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`monitorId` varchar(64) NOT NULL,
	`name` varchar(256) NOT NULL,
	`feedUrl` varchar(1024) NOT NULL,
	`region` varchar(64),
	`isActive` boolean DEFAULT true,
	`lastPolledAt` timestamp,
	`lastEntryCount` int DEFAULT 0,
	`totalEntriesCreated` int DEFAULT 0,
	`errorCount` int DEFAULT 0,
	`lastError` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rss_feed_sources_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sanctions_screenings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`subjectType` enum('person','company','vessel','other') NOT NULL DEFAULT 'person',
	`subjectName` varchar(512) NOT NULL,
	`caseId` int,
	`ddrsReportId` int,
	`matchCount` int DEFAULT 0,
	`highestScore` int DEFAULT 0,
	`result` enum('clear','potential_match','confirmed_match','review_required') NOT NULL DEFAULT 'clear',
	`matchDetails` json,
	`dataSources` text,
	`gdprConsent` boolean DEFAULT false,
	`screenedBy` varchar(256),
	`screenedByUserId` int,
	`reviewNotes` text,
	`reviewedBy` varchar(256),
	`reviewedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`tenantId` int NOT NULL DEFAULT 1,
	CONSTRAINT `sanctions_screenings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `scorecard_targets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`metricKey` varchar(64) NOT NULL,
	`targetValue` float NOT NULL DEFAULT 0,
	`updatedAt` int NOT NULL DEFAULT 0,
	CONSTRAINT `scorecard_targets_id` PRIMARY KEY(`id`),
	CONSTRAINT `scorecard_targets_metricKey_unique` UNIQUE(`metricKey`)
);
--> statement-breakpoint
CREATE TABLE `service_request_comments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`requestId` int NOT NULL,
	`authorId` int,
	`authorName` varchar(128) NOT NULL,
	`content` text NOT NULL,
	`isInternal` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `service_request_comments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `service_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`requestRef` varchar(32) NOT NULL,
	`requesterId` int,
	`requesterName` varchar(128) NOT NULL,
	`requesterEmail` varchar(320),
	`requesterDepartment` varchar(128),
	`requestType` varchar(64) NOT NULL,
	`sr_priority` enum('low','medium','high','critical') NOT NULL DEFAULT 'medium',
	`region` varchar(32),
	`subjectName` varchar(256),
	`subjectType` varchar(64),
	`subjectRegion` varchar(64),
	`sr_title` varchar(512),
	`sr_description` text,
	`requesterPhone` varchar(64),
	`templateId` int,
	`templateName` varchar(256),
	`deliveryMethod` enum('email_report','google_docs','dashboard_only','presentation','monitoring_alerts') DEFAULT 'email_report',
	`deliveryFrequency` enum('one_time','daily','weekly','monthly','ongoing') DEFAULT 'one_time',
	`deliveryRecipients` text,
	`dateNeeded` varchar(32),
	`additionalNotes` text,
	`requestDetails` json,
	`businessJustification` text,
	`gdprLawfulBasis` varchar(128),
	`gdprDataCategories` json,
	`gdprRetentionDays` int,
	`gdprConfirmedAt` timestamp,
	`gdprConfirmedBy` int,
	`assignedAnalystId` int,
	`assignedAnalystName` varchar(128),
	`sr_status` enum('pending_gdpr','pending_approval','approved','active','completed','rejected') NOT NULL DEFAULT 'pending_gdpr',
	`reviewedById` int,
	`reviewedByName` varchar(128),
	`managerNotes` text,
	`reviewedAt` timestamp,
	`linkedCaseId` int,
	`dueDate` timestamp,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`deletedAt` timestamp,
	CONSTRAINT `service_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `soc2_controls` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`trustServiceCategory` varchar(128) NOT NULL,
	`controlRef` varchar(32) NOT NULL,
	`controlTitle` varchar(512) NOT NULL,
	`criteria` text NOT NULL,
	`status` enum('Effective','Deficient','Needs Improvement','In Progress','Not Applicable') NOT NULL DEFAULT 'In Progress',
	`maturityLevel` enum('Initial','Managed','Defined','Quantitatively Managed','Optimizing') DEFAULT 'Initial',
	`testingFrequency` enum('Annual','Quarterly','Monthly','Continuous') DEFAULT 'Annual',
	`lastTested` timestamp,
	`nextTest` timestamp,
	`evidence` text,
	`owner` varchar(256),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `soc2_controls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `som_passdowns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`somName` varchar(256) NOT NULL,
	`somEmail` varchar(320),
	`region` varchar(64) NOT NULL,
	`weekKey` varchar(16) NOT NULL,
	`content` text NOT NULL,
	`highlights` text,
	`escalations` text,
	`staffingNotes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `som_passdowns_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sox_controls` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`section` varchar(64) NOT NULL,
	`controlRef` varchar(32) NOT NULL,
	`controlTitle` varchar(512) NOT NULL,
	`requirement` text NOT NULL,
	`controlType` enum('Preventive','Detective','Corrective') DEFAULT 'Preventive',
	`status` enum('Effective','Deficient','Material Weakness','In Progress','Not Applicable') NOT NULL DEFAULT 'In Progress',
	`testingFrequency` enum('Annual','Quarterly','Monthly','Continuous') DEFAULT 'Annual',
	`lastTested` timestamp,
	`nextTest` timestamp,
	`evidence` text,
	`owner` varchar(256),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `sox_controls_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `stakeholder_tokens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`token` varchar(128) NOT NULL,
	`label` varchar(256) NOT NULL,
	`recipientName` varchar(256),
	`recipientEmail` varchar(320),
	`allowedSections` text,
	`allowedRegions` text,
	`maxRiskLevel` enum('Low','Medium','High','Critical') DEFAULT 'High',
	`expiresAt` timestamp,
	`isActive` boolean DEFAULT true,
	`lastAccessedAt` timestamp,
	`accessCount` int DEFAULT 0,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `stakeholder_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `stakeholder_tokens_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `subject_alerts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`subjectName` varchar(255) NOT NULL,
	`incidentCount` int DEFAULT 0,
	`threshold` int DEFAULT 3,
	`alertLevel` varchar(64) DEFAULT 'warning',
	`acknowledged` tinyint DEFAULT 0,
	`acknowledgedById` int,
	`acknowledgedByName` varchar(255),
	`acknowledgedAt` timestamp,
	`notificationSent` tinyint DEFAULT 0,
	`incidentIds` text,
	`createdAt` timestamp DEFAULT (now()),
	`slaBreachedAt` timestamp,
	CONSTRAINT `subject_alerts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `subject_entities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`entityRef` varchar(64) NOT NULL,
	`entityType` enum('Person','Organisation','Vessel','Vehicle','Location','Other') NOT NULL DEFAULT 'Person',
	`name` varchar(512) NOT NULL,
	`aliases` text,
	`nationality` varchar(128),
	`dateOfBirth` varchar(32),
	`employer` varchar(256),
	`jobTitle` varchar(256),
	`riskRating` enum('UNASSESSED','LOW','MEDIUM','HIGH','CRITICAL') DEFAULT 'UNASSESSED',
	`linkedCaseRefs` text,
	`linkedOrpIds` text,
	`linkedDdrsIds` text,
	`linkedWatchlistIds` text,
	`linkedRazorEntryIds` text,
	`summary` text,
	`notes` text,
	`analyst` varchar(256),
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `subject_entities_id` PRIMARY KEY(`id`),
	CONSTRAINT `subject_entities_entityRef_unique` UNIQUE(`entityRef`)
);
--> statement-breakpoint
CREATE TABLE `supply_chain_investigations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`caseRef` varchar(64) NOT NULL,
	`title` varchar(512) NOT NULL,
	`incidentType` enum('Cargo Theft','Warehouse Theft','Freight Fraud','Supply Chain Disruption','Counterfeit Goods','Diversion / Misrouting','Internal Theft','Organised Crime','Hijacking','Pilferage','Other') NOT NULL,
	`severity` enum('Low','Medium','High','Critical') DEFAULT 'Medium',
	`status` enum('reported','initial_assessment','active_investigation','recovery_in_progress','evidence_review','closed','referred_to_law_enforcement') DEFAULT 'reported',
	`region` varchar(64) DEFAULT 'AMER',
	`incidentDate` varchar(32),
	`reportedDate` varchar(32),
	`incidentLocation` varchar(512),
	`routeOrigin` varchar(256),
	`routeDestination` varchar(256),
	`carrierName` varchar(256),
	`trackingNumbers` text,
	`goodsDescription` text,
	`estimatedValue` varchar(64),
	`actualLoss` varchar(64),
	`recoveredValue` varchar(64),
	`insuranceClaim` varchar(64),
	`currency` varchar(8) DEFAULT 'USD',
	`assignedAnalyst` varchar(256),
	`assignedDate` varchar(32),
	`targetCompletionDate` varchar(32),
	`closedDate` varchar(32),
	`whoInvolved` text,
	`whatHappened` text,
	`whenOccurred` text,
	`whereOccurred` text,
	`whyMotivation` text,
	`evidenceLog` text,
	`chainOfCustody` text,
	`interviewNotes` text,
	`findings` text,
	`conclusion` text,
	`recommendations` text,
	`lawEnforcementRef` varchar(128),
	`policeReportNumber` varchar(128),
	`createdBy` varchar(256),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `supply_chain_investigations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `team_members` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`name` varchar(256) NOT NULL,
	`email` varchar(320) NOT NULL,
	`region` varchar(64) NOT NULL,
	`role` enum('analyst','som','admin') DEFAULT 'analyst',
	`smeProducts` text,
	`team` varchar(128),
	`hourlyRate` float DEFAULT 0,
	`ptoAllowance` float DEFAULT 25,
	`ptoUsed` float DEFAULT 0,
	`isActive` boolean DEFAULT true,
	`weeklyCapacityHours` float DEFAULT 36,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `team_members_id` PRIMARY KEY(`id`),
	CONSTRAINT `team_members_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `tenant_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`sourceTemplateId` int,
	`category` varchar(64) NOT NULL,
	`subCategory` varchar(128),
	`name` varchar(512) NOT NULL,
	`description` text,
	`content` json,
	`serviceType` varchar(64),
	`metadata` json,
	`version` varchar(32) DEFAULT '1.0',
	`isActive` boolean DEFAULT true,
	`editedById` int,
	`editedByName` varchar(256),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tenant_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `timeline_comparisons` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`description` text,
	`timelineAJson` text,
	`timelineBJson` text,
	`patternsJson` text,
	`createdById` varchar(128),
	`createdByName` varchar(255),
	`createdAt` datetime,
	CONSTRAINT `timeline_comparisons_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `training_module_progress` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`moduleId` varchar(128) NOT NULL,
	`completedSteps` json DEFAULT ('[]'),
	`sopDownloaded` boolean DEFAULT false,
	`wiDownloaded` boolean DEFAULT false,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`tenantId` int NOT NULL DEFAULT 1,
	CONSTRAINT `training_module_progress_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `training_plan_days` (
	`id` int AUTO_INCREMENT NOT NULL,
	`planId` int NOT NULL,
	`dayNumber` int NOT NULL,
	`date` timestamp NOT NULL,
	`dayLabel` varchar(128) NOT NULL,
	`scheduleBlocks` json NOT NULL,
	`status` enum('upcoming','in_progress','completed') NOT NULL DEFAULT 'upcoming',
	`trainerNotes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `training_plan_days_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `training_plans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`traineeName` varchar(256) NOT NULL,
	`traineeUserId` int,
	`trainerName` varchar(256) NOT NULL,
	`trainerUserId` int,
	`roleLevel` varchar(64) NOT NULL DEFAULT 'analyst',
	`startDate` timestamp NOT NULL,
	`totalDays` int NOT NULL DEFAULT 5,
	`hoursPerDay` int NOT NULL DEFAULT 8,
	`breakMinutes` int NOT NULL DEFAULT 60,
	`selectedTools` json NOT NULL,
	`status` enum('draft','active','completed','cancelled') NOT NULL DEFAULT 'active',
	`progress` int NOT NULL DEFAULT 0,
	`notes` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `training_plans_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `training_quiz_attempts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`quizId` int NOT NULL,
	`userId` int NOT NULL,
	`userName` varchar(256) NOT NULL,
	`answers` json NOT NULL,
	`score` int NOT NULL DEFAULT 0,
	`maxScore` int NOT NULL DEFAULT 0,
	`percentage` int NOT NULL DEFAULT 0,
	`passed` boolean NOT NULL DEFAULT false,
	`timeTakenSeconds` int,
	`attemptNumber` int NOT NULL DEFAULT 1,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`completedAt` timestamp,
	CONSTRAINT `training_quiz_attempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `training_quizzes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`title` varchar(512) NOT NULL,
	`description` text,
	`sopId` int,
	`planId` int,
	`category` enum('sop_knowledge','tool_proficiency','process_compliance','scenario_based') NOT NULL DEFAULT 'sop_knowledge',
	`questions` json NOT NULL,
	`passingScore` int NOT NULL DEFAULT 80,
	`timeLimitMinutes` int NOT NULL DEFAULT 0,
	`allowRetake` boolean NOT NULL DEFAULT true,
	`maxAttempts` int NOT NULL DEFAULT 3,
	`status` enum('draft','active','archived') NOT NULL DEFAULT 'draft',
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `training_quizzes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `whitepaper_leads` (
	`id` int AUTO_INCREMENT NOT NULL,
	`refNumber` varchar(32) NOT NULL,
	`name` varchar(256) NOT NULL,
	`email` varchar(320) NOT NULL,
	`company` varchar(256) NOT NULL,
	`role` varchar(128),
	`teamSize` varchar(64),
	`gdprConsent` boolean NOT NULL DEFAULT false,
	`status` varchar(32) NOT NULL DEFAULT 'new',
	`notes` text,
	`createdAt` int NOT NULL,
	`updatedAt` int,
	CONSTRAINT `whitepaper_leads_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workspace_event_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`integrationId` int NOT NULL,
	`eventType` varchar(128) NOT NULL,
	`payload` text,
	`status` enum('sent','failed','skipped') DEFAULT 'sent',
	`errorMessage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workspace_event_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workspace_integrations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`name` varchar(256) NOT NULL,
	`platform` enum('slack','teams','google_chat','email') NOT NULL,
	`webhookUrl` varchar(2048),
	`channelName` varchar(256),
	`isActive` boolean DEFAULT true,
	`triggerEvents` text,
	`testStatus` enum('untested','ok','failed') DEFAULT 'untested',
	`lastTestedAt` timestamp,
	`lastSentAt` timestamp,
	`messagesSent` int DEFAULT 0,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workspace_integrations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `case_notes` MODIFY COLUMN `type` enum('note','passdown','update','escalation','mention') DEFAULT 'note';--> statement-breakpoint
ALTER TABLE `cases` MODIFY COLUMN `status` enum('new','in_progress','in_review','on_hold','completed') DEFAULT 'new';--> statement-breakpoint
ALTER TABLE `cases` MODIFY COLUMN `priority` enum('regular','high') DEFAULT 'regular';--> statement-breakpoint
ALTER TABLE `cases` MODIFY COLUMN `region` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('user','admin','requester','analyst','manager') NOT NULL DEFAULT 'user';--> statement-breakpoint
ALTER TABLE `case_notes` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `case_notes` ADD `authorName` varchar(256);--> statement-breakpoint
ALTER TABLE `case_notes` ADD `authorEmail` varchar(320);--> statement-breakpoint
ALTER TABLE `case_notes` ADD `deletedAt` timestamp;--> statement-breakpoint
ALTER TABLE `cases` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `cases` ADD `template` varchar(256);--> statement-breakpoint
ALTER TABLE `cases` ADD `serviceType` varchar(64);--> statement-breakpoint
ALTER TABLE `cases` ADD `workflowStage` varchar(64);--> statement-breakpoint
ALTER TABLE `cases` ADD `analyst` varchar(256);--> statement-breakpoint
ALTER TABLE `cases` ADD `analystEmail` varchar(320);--> statement-breakpoint
ALTER TABLE `cases` ADD `supporting` text;--> statement-breakpoint
ALTER TABLE `cases` ADD `reviewer` varchar(256);--> statement-breakpoint
ALTER TABLE `cases` ADD `phc` float DEFAULT 0;--> statement-breakpoint
ALTER TABLE `cases` ADD `ahc` float DEFAULT 0;--> statement-breakpoint
ALTER TABLE `cases` ADD `startedAt` timestamp;--> statement-breakpoint
ALTER TABLE `cases` ADD `completedDate` timestamp;--> statement-breakpoint
ALTER TABLE `cases` ADD `isMonitoring` boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE `cases` ADD `isLis` boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE `cases` ADD `razor_entry_id` int;--> statement-breakpoint
ALTER TABLE `cases` ADD `templateId` int;--> statement-breakpoint
ALTER TABLE `cases` ADD `templateChecklist` json;--> statement-breakpoint
ALTER TABLE `cases` ADD `templateSearchReqs` json;--> statement-breakpoint
ALTER TABLE `cases` ADD `checklistProgress` json;--> statement-breakpoint
ALTER TABLE `cases` ADD `linkedProjectId` int;--> statement-breakpoint
ALTER TABLE `cases` ADD `deletedAt` timestamp;--> statement-breakpoint
ALTER TABLE `escalations` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `monitoring_alerts` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `monitoring_audit_log` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `monitoring_categories` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `monitoring_searches` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `orp_profiles` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `orp_profiles` ADD `caseId` int;--> statement-breakpoint
ALTER TABLE `orp_profiles` ADD `recommendations` text;--> statement-breakpoint
ALTER TABLE `orp_profiles` ADD `doneRecommendations` boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE `poi_citations` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `poi_profiles` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `poi_profiles` ADD `deletedAt` timestamp;--> statement-breakpoint
ALTER TABLE `reports` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `scorecard_metrics` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `sops` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `sops` ADD `sopType` varchar(32) DEFAULT 'sop';--> statement-breakpoint
ALTER TABLE `sops` ADD `toolKey` varchar(128);--> statement-breakpoint
ALTER TABLE `sops` ADD `estimatedMinutes` int DEFAULT 60;--> statement-breakpoint
ALTER TABLE `sops` ADD `nextReviewDate` timestamp;--> statement-breakpoint
ALTER TABLE `sops` ADD `reviewCycle` varchar(20);--> statement-breakpoint
ALTER TABLE `sops` ADD `reviewAssignedTo` varchar(128);--> statement-breakpoint
ALTER TABLE `sops` ADD `reviewAssignedAt` timestamp;--> statement-breakpoint
ALTER TABLE `sops` ADD `deletedAt` timestamp;--> statement-breakpoint
ALTER TABLE `td_hours` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `td_pto` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `td_qc_status` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `td_tasks` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `td_tasks` ADD `deletedAt` timestamp;--> statement-breakpoint
ALTER TABLE `trainee_progress` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `trainees` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `tenantId` int;--> statement-breakpoint
ALTER TABLE `users` ADD `passwordHash` varchar(256);--> statement-breakpoint
ALTER TABLE `watchlist` ADD `tenantId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `watchlist` ADD `deletedAt` timestamp;--> statement-breakpoint
CREATE INDEX `idx_api_cache_api` ON `api_cache` (`apiName`);--> statement-breakpoint
CREATE INDEX `idx_api_cache_expires` ON `api_cache` (`expiresAt`);--> statement-breakpoint
CREATE INDEX `idx_usage_api` ON `api_usage_log` (`apiName`);--> statement-breakpoint
CREATE INDEX `idx_usage_created` ON `api_usage_log` (`createdAt`);--> statement-breakpoint
CREATE INDEX `idx_usage_user` ON `api_usage_log` (`userId`);--> statement-breakpoint
CREATE INDEX `idx_razor_osint_severity` ON `razor_osint_entries` (`severity`);--> statement-breakpoint
CREATE INDEX `idx_razor_osint_created` ON `razor_osint_entries` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_razor_osint_monitor` ON `razor_osint_entries` (`monitor_id`);--> statement-breakpoint
CREATE INDEX `idx_razor_osint_escalated` ON `razor_osint_entries` (`escalated`);--> statement-breakpoint
CREATE INDEX `idx_razor_osint_ts` ON `razor_osint_entries` (`tenantId`,`severity`);--> statement-breakpoint
CREATE INDEX `idx_razor_osint_tc` ON `razor_osint_entries` (`tenantId`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_razor_ai_workspace` ON `razor_osint_entries` (`ai_workspace`);--> statement-breakpoint
CREATE INDEX `idx_razor_ai_category` ON `razor_osint_entries` (`ai_category`);--> statement-breakpoint
CREATE INDEX `idx_razor_classified` ON `razor_osint_entries` (`classified_at`);--> statement-breakpoint
CREATE INDEX `idx_ss_cadence` ON `razor_saved_searches` (`cadence`,`is_active`);--> statement-breakpoint
CREATE INDEX `idx_ss_next_run` ON `razor_saved_searches` (`next_run_at`);--> statement-breakpoint
CREATE INDEX `idx_sr_search` ON `razor_search_results` (`search_id`);--> statement-breakpoint
CREATE INDEX `idx_sr_executed` ON `razor_search_results` (`executed_at`);--> statement-breakpoint
CREATE INDEX `idx_sb_created` ON `razor_shift_briefs` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_wl_category` ON `razor_watchlist` (`category`);--> statement-breakpoint
CREATE INDEX `idx_wl_status` ON `razor_watchlist` (`status`);--> statement-breakpoint
CREATE INDEX `idx_wl_priority` ON `razor_watchlist` (`priority`);--> statement-breakpoint
ALTER TABLE `cases` DROP COLUMN `type`;--> statement-breakpoint
ALTER TABLE `cases` DROP COLUMN `assignedTo`;--> statement-breakpoint
ALTER TABLE `cases` DROP COLUMN `description`;--> statement-breakpoint
ALTER TABLE `cases` DROP COLUMN `closedAt`;