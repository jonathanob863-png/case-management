CREATE TABLE `case_notes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`caseId` int NOT NULL,
	`content` text NOT NULL,
	`type` enum('note','passdown','update','escalation') DEFAULT 'note',
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `case_notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `cases` (
	`id` int AUTO_INCREMENT NOT NULL,
	`caseRef` varchar(64) NOT NULL,
	`title` varchar(512) NOT NULL,
	`type` enum('monitoring','investigation','due_diligence','era','tra','orp','other') DEFAULT 'other',
	`status` enum('open','in_progress','pending_review','closed','archived') DEFAULT 'open',
	`priority` enum('low','medium','high','critical') DEFAULT 'medium',
	`region` varchar(128),
	`assignedTo` varchar(128),
	`description` text,
	`notes` text,
	`dueDate` timestamp,
	`closedAt` timestamp,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `cases_id` PRIMARY KEY(`id`),
	CONSTRAINT `cases_caseRef_unique` UNIQUE(`caseRef`)
);
--> statement-breakpoint
CREATE TABLE `escalations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`subject` varchar(512) NOT NULL,
	`description` text,
	`severity` enum('low','medium','high','critical') DEFAULT 'medium',
	`status` enum('open','in_progress','escalated','closed') DEFAULT 'open',
	`platform` varchar(128),
	`sourceUrl` varchar(1024),
	`assignedTo` varchar(128),
	`butterflyRef` varchar(256),
	`notes` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `escalations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `monitoring_searches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(256) NOT NULL,
	`query` text NOT NULL,
	`platforms` json,
	`category` varchar(128),
	`description` text,
	`isActive` boolean DEFAULT true,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `monitoring_searches_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(512) NOT NULL,
	`type` enum('orp','ddrs','era','tra','intel','investigation','other') DEFAULT 'other',
	`status` enum('draft','in_review','approved','published','archived') DEFAULT 'draft',
	`subject` varchar(512),
	`region` varchar(128),
	`priority` enum('low','medium','high','critical') DEFAULT 'medium',
	`content` text,
	`summary` text,
	`assignedTo` varchar(128),
	`reviewedBy` varchar(128),
	`docsUrl` varchar(1024),
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `scorecard_metrics` (
	`id` int AUTO_INCREMENT NOT NULL,
	`weekKey` varchar(16) NOT NULL,
	`analyst` varchar(128),
	`region` varchar(64),
	`metricType` varchar(128) NOT NULL,
	`value` float DEFAULT 0,
	`target` float,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `scorecard_metrics_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sops` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(512) NOT NULL,
	`category` varchar(128),
	`content` text,
	`tags` varchar(512),
	`driveUrl` varchar(1024),
	`version` varchar(32),
	`owner` varchar(128),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `sops_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `td_hours` (
	`id` int AUTO_INCREMENT NOT NULL,
	`coordinator` varchar(128) NOT NULL,
	`weekKey` varchar(16) NOT NULL,
	`hours` float DEFAULT 0,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `td_hours_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `td_pto` (
	`id` int AUTO_INCREMENT NOT NULL,
	`coordinator` varchar(128) NOT NULL,
	`startDate` timestamp NOT NULL,
	`endDate` timestamp NOT NULL,
	`type` enum('annual','sick','public_holiday','other') DEFAULT 'annual',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `td_pto_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `td_qc_status` (
	`id` int AUTO_INCREMENT NOT NULL,
	`product` varchar(256) NOT NULL,
	`status` enum('pass','fail','pending','na') DEFAULT 'pending',
	`notes` text,
	`link` varchar(1024),
	`weekKey` varchar(16),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `td_qc_status_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `td_tasks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(512) NOT NULL,
	`assignee` varchar(128),
	`status` enum('not_started','in_progress','on_hold','completed') DEFAULT 'not_started',
	`priority` enum('low','medium','high','critical') DEFAULT 'medium',
	`areaOfFocus` varchar(256),
	`dueDate` timestamp,
	`completedDate` timestamp,
	`hoursSpent` float DEFAULT 0,
	`estimatedHours` float DEFAULT 0,
	`notes` text,
	`smsLink` varchar(1024),
	`weekKey` varchar(16),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `td_tasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `trainee_progress` (
	`id` int AUTO_INCREMENT NOT NULL,
	`traineeId` int NOT NULL,
	`week` int NOT NULL,
	`day` int NOT NULL,
	`taskName` varchar(512) NOT NULL,
	`taskType` enum('quiz','reflection','meeting','document') DEFAULT 'quiz',
	`status` enum('not_started','in_progress','completed','skipped') DEFAULT 'not_started',
	`score` float,
	`notes` text,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `trainee_progress_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `trainees` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(256) NOT NULL,
	`email` varchar(320),
	`region` varchar(64),
	`coordinator` varchar(128),
	`startDate` timestamp,
	`currentWeek` int DEFAULT 1,
	`status` enum('active','completed','on_hold','withdrawn') DEFAULT 'active',
	`readinessScore` float DEFAULT 0,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `trainees_id` PRIMARY KEY(`id`)
);
