CREATE TABLE IF NOT EXISTS `app_config` (
  `id` int AUTO_INCREMENT NOT NULL,
  `configKey` varchar(128) NOT NULL,
  `configValue` text NOT NULL,
  `updatedBy` int,
  `updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `app_config_pk` PRIMARY KEY(`id`),
  CONSTRAINT `app_config_key_unique` UNIQUE(`configKey`)
);
