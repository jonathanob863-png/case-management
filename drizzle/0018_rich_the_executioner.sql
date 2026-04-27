CREATE TABLE `compliance_onboarding` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`tenantId` int NOT NULL DEFAULT 1,
	`completed` boolean NOT NULL DEFAULT false,
	`currentStep` int NOT NULL DEFAULT 0,
	`selectedFrameworks` json DEFAULT ('[]'),
	`seededFrameworks` json DEFAULT ('[]'),
	`gapAssessmentRun` boolean NOT NULL DEFAULT false,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `compliance_onboarding_id` PRIMARY KEY(`id`)
);
