import { logger } from "../logger";
import { rawExecute } from "../rawDb";

export async function migrateCustomDomains() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS custom_domains (
      id INT AUTO_INCREMENT PRIMARY KEY,
      domain VARCHAR(253) NOT NULL UNIQUE,
      tenantId INT DEFAULT NULL,
      status ENUM('pending_verification', 'verified', 'active', 'error', 'suspended') NOT NULL DEFAULT 'pending_verification',
      verificationToken VARCHAR(128) DEFAULT NULL,
      verificationMethod ENUM('txt_record', 'cname', 'file') DEFAULT 'txt_record',
      verifiedAt BIGINT DEFAULT NULL,
      sslStatus ENUM('none', 'provisioning', 'active', 'expired', 'error') DEFAULT 'none',
      sslExpiresAt BIGINT DEFAULT NULL,
      dnsRecords JSON DEFAULT NULL,
      lastDnsCheck BIGINT DEFAULT NULL,
      addedBy INT DEFAULT NULL,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL,
      INDEX idx_domain_status (status),
      INDEX idx_domain_tenant (tenantId)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  logger.info("[Migration] custom_domains table ready");
}
