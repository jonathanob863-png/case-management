-- Migration: Add password_reset_tokens table for self-hosted forgot-password flow
CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `id` int AUTO_INCREMENT PRIMARY KEY NOT NULL,
  `openId` varchar(64) NOT NULL,
  `token` varchar(128) NOT NULL,
  `expiresAt` timestamp NOT NULL,
  `usedAt` timestamp,
  `createdAt` timestamp DEFAULT (now()) NOT NULL,
  CONSTRAINT `password_reset_tokens_token_unique` UNIQUE(`token`)
);
