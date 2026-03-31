CREATE TABLE `monitoring_audit_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userEmail` varchar(320),
	`userName` varchar(128),
	`action` varchar(256) NOT NULL,
	`detail` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `monitoring_audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `poi_citations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`poiProfileId` int,
	`url` text NOT NULL,
	`section` varchar(128),
	`notes` text,
	`addedBy` varchar(128),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `poi_citations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `poi_profiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`subjectName` varchar(256) NOT NULL,
	`caseRef` varchar(128),
	`reportDate` varchar(32),
	`employer` varchar(256),
	`jobTitle` varchar(256),
	`email` varchar(320),
	`phone` varchar(64),
	`address` text,
	`twitterHandle` varchar(128),
	`instagramHandle` varchar(128),
	`linkedInProfile` varchar(256),
	`tiktokHandle` varchar(128),
	`youtubeChannel` varchar(256),
	`telegramHandle` varchar(128),
	`organizations` text,
	`associates` text,
	`keywords` text,
	`excludeTerms` text,
	`notes` text,
	`status` enum('draft','active','closed') NOT NULL DEFAULT 'draft',
	`analystName` varchar(128),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `poi_profiles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `watchlist` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(256) NOT NULL,
	`company` varchar(256),
	`reason` text,
	`sentiment` enum('positive','negative','neutral') DEFAULT 'neutral',
	`addedBy` varchar(128),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `watchlist_id` PRIMARY KEY(`id`)
);
