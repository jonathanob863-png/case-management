ALTER TABLE `iso_audits` MODIFY COLUMN `status` enum('planned','in_progress','completed','overdue','Planned','In Progress','Complete','Cancelled') NOT NULL DEFAULT 'planned';--> statement-breakpoint
ALTER TABLE `iso_corrective_actions` MODIFY COLUMN `status` enum('open','in_progress','completed','overdue','Open','In Progress','Pending Verification','Closed','Overdue');--> statement-breakpoint
ALTER TABLE `iso_findings` MODIFY COLUMN `status` enum('open','in_progress','closed','Compliant','Partial','Non-Compliant','Not Applicable');--> statement-breakpoint
ALTER TABLE `iso_audits` ADD `name` varchar(255);--> statement-breakpoint
ALTER TABLE `iso_audits` ADD `auditType` varchar(100);--> statement-breakpoint
ALTER TABLE `iso_audits` ADD `scheduledDate` date;--> statement-breakpoint
ALTER TABLE `iso_audits` ADD `leadAuditor` varchar(255);--> statement-breakpoint
ALTER TABLE `iso_audits` ADD `notes` text;--> statement-breakpoint
ALTER TABLE `iso_audits` ADD `createdBy` int;--> statement-breakpoint
ALTER TABLE `iso_audits` ADD `completedDate` date;--> statement-breakpoint
ALTER TABLE `iso_findings` ADD `riskRating` enum('Low','Medium','High','Critical');--> statement-breakpoint
ALTER TABLE `iso_findings` ADD `findingNotes` text;--> statement-breakpoint
ALTER TABLE `iso_findings` ADD `controlDomain` varchar(255);--> statement-breakpoint
ALTER TABLE `iso_findings` ADD `evidence` text;