/**
 * Migration: Create quiz_certificates table
 */
import { rawExecute, rawQuery } from "../rawDb";
import { logger } from "../logger";

export async function createQuizCertificatesTable(): Promise<void> {
  const tables = await rawQuery<any>(
    "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'quiz_certificates'",
    []
  );
  if (tables.length) return; // Already exists

  await rawExecute(`
    CREATE TABLE quiz_certificates (
      id INT AUTO_INCREMENT PRIMARY KEY,
      userId INT NOT NULL,
      userName VARCHAR(255) NOT NULL,
      certificateType ENUM('quiz', 'program') NOT NULL DEFAULT 'quiz',
      certificateId VARCHAR(64) NOT NULL,
      quizId INT NULL,
      score INT NOT NULL DEFAULT 0,
      url TEXT NOT NULL,
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_cert_user (userId),
      INDEX idx_cert_type (certificateType),
      UNIQUE KEY uk_cert_id (certificateId)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `, []);

  logger.info("[Migration] quiz_certificates table created");
}
