-- Setup audit log: tracks every env var change made through the wizard
CREATE TABLE IF NOT EXISTS `setup_audit_log` (
  `id` int AUTO_INCREMENT NOT NULL,
  `action` varchar(32) NOT NULL COMMENT 'save | delete | import | export | complete_setup',
  `envKey` varchar(128) COMMENT 'The env var key affected (null for bulk actions)',
  `oldValue` text COMMENT 'Previous value (null for new keys; masked for secrets)',
  `newValue` text COMMENT 'New value (masked for secrets)',
  `userId` int COMMENT 'User who made the change (null during first-run)',
  `userName` varchar(255) COMMENT 'Snapshot of user name at time of action',
  `ipAddress` varchar(64),
  `metadata` json COMMENT 'Extra context: import count, skipped count, etc.',
  `createdAt` timestamp DEFAULT (now()) NOT NULL,
  CONSTRAINT `setup_audit_log_pk` PRIMARY KEY(`id`),
  INDEX `idx_setup_audit_action` (`action`),
  INDEX `idx_setup_audit_created` (`createdAt`)
);

-- Setup step progress: tracks which wizard steps each admin has reviewed
CREATE TABLE IF NOT EXISTS `setup_step_progress` (
  `id` int AUTO_INCREMENT NOT NULL,
  `userId` int NOT NULL,
  `stepKey` varchar(64) NOT NULL COMMENT 'database | auth | smtp | llm | s3 | maps | stripe | redis',
  `reviewed` tinyint(1) DEFAULT 0 NOT NULL,
  `reviewedAt` timestamp COMMENT 'When the step was marked as reviewed',
  `createdAt` timestamp DEFAULT (now()) NOT NULL,
  `updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `setup_step_progress_pk` PRIMARY KEY(`id`),
  CONSTRAINT `setup_step_user_step_unique` UNIQUE(`userId`, `stepKey`)
);
