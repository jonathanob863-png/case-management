CREATE TABLE IF NOT EXISTS `soc2_controls` (
  `id` int AUTO_INCREMENT NOT NULL,
  `tenantId` int NOT NULL DEFAULT 1,
  `trustServiceCategory` varchar(128) NOT NULL,
  `controlRef` varchar(32) NOT NULL,
  `controlTitle` varchar(512) NOT NULL,
  `criteria` text NOT NULL,
  `status` enum('Effective','Deficient','Needs Improvement','In Progress','Not Applicable') NOT NULL DEFAULT 'In Progress',
  `maturityLevel` enum('Initial','Managed','Defined','Quantitatively Managed','Optimizing') DEFAULT 'Initial',
  `testingFrequency` enum('Annual','Quarterly','Monthly','Continuous') DEFAULT 'Annual',
  `lastTested` timestamp NULL,
  `nextTest` timestamp NULL,
  `evidence` text,
  `owner` varchar(256),
  `notes` text,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  `updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `soc2_controls_id` PRIMARY KEY(`id`)
);
