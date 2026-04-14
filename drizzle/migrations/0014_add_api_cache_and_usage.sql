CREATE TABLE IF NOT EXISTS `api_cache` (
  `id` int AUTO_INCREMENT NOT NULL,
  `cacheKey` varchar(512) NOT NULL,
  `apiName` varchar(128) NOT NULL,
  `data` longtext NOT NULL,
  `expiresAt` bigint NOT NULL,
  `createdAt` bigint NOT NULL,
  CONSTRAINT `api_cache_id` PRIMARY KEY(`id`),
  CONSTRAINT `api_cache_cacheKey_unique` UNIQUE(`cacheKey`)
);

CREATE INDEX `idx_api_cache_api` ON `api_cache` (`apiName`);
CREATE INDEX `idx_api_cache_expires` ON `api_cache` (`expiresAt`);

CREATE TABLE IF NOT EXISTS `api_usage_log` (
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

CREATE INDEX `idx_usage_api` ON `api_usage_log` (`apiName`);
CREATE INDEX `idx_usage_created` ON `api_usage_log` (`createdAt`);
CREATE INDEX `idx_usage_user` ON `api_usage_log` (`userId`);
