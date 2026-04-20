/**
 * Migration: Add training_quizzes and training_quiz_attempts tables
 */
import { rawExecute } from "../rawDb";
import { logger } from "../logger";

export async function migrateTrainingQuizzes() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS training_quizzes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      tenantId INT NOT NULL DEFAULT 1,
      title VARCHAR(512) NOT NULL,
      description TEXT,
      sopId INT,
      planId INT,
      category ENUM('sop_knowledge','tool_proficiency','process_compliance','scenario_based') NOT NULL DEFAULT 'sop_knowledge',
      questions JSON NOT NULL,
      passingScore INT NOT NULL DEFAULT 80,
      timeLimitMinutes INT NOT NULL DEFAULT 0,
      allowRetake TINYINT(1) NOT NULL DEFAULT 1,
      maxAttempts INT NOT NULL DEFAULT 3,
      status ENUM('draft','active','archived') NOT NULL DEFAULT 'draft',
      createdBy INT,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_tenant (tenantId),
      INDEX idx_sop (sopId),
      INDEX idx_plan (planId),
      INDEX idx_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await rawExecute(`
    CREATE TABLE IF NOT EXISTS training_quiz_attempts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      quizId INT NOT NULL,
      userId INT NOT NULL,
      userName VARCHAR(256) NOT NULL,
      answers JSON NOT NULL,
      score INT NOT NULL DEFAULT 0,
      maxScore INT NOT NULL DEFAULT 0,
      percentage INT NOT NULL DEFAULT 0,
      passed TINYINT(1) NOT NULL DEFAULT 0,
      timeTakenSeconds INT,
      attemptNumber INT NOT NULL DEFAULT 1,
      startedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      completedAt TIMESTAMP,
      INDEX idx_quiz (quizId),
      INDEX idx_user (userId),
      INDEX idx_quiz_user (quizId, userId)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  logger.info("[Migration] training_quizzes and training_quiz_attempts tables created");
}
