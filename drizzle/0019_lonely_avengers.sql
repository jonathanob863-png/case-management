CREATE TABLE `compliance_alert_config` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`frameworkKey` varchar(50) NOT NULL,
	`threshold` int NOT NULL DEFAULT 70,
	`enabled` boolean NOT NULL DEFAULT true,
	`lastAlertedAt` timestamp,
	`lastScore` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `compliance_alert_config_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `compliance_dashboard_prefs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`visibleFrameworks` json DEFAULT ('[]'),
	`tileOrder` json DEFAULT ('[]'),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `compliance_dashboard_prefs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `compliance_score_snapshots` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`frameworkKey` varchar(50) NOT NULL,
	`score` int NOT NULL DEFAULT 0,
	`total` int NOT NULL DEFAULT 0,
	`compliant` int NOT NULL DEFAULT 0,
	`gaps` int NOT NULL DEFAULT 0,
	`snapshotDate` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `compliance_score_snapshots_id` PRIMARY KEY(`id`)
);
