import mysql from 'mysql2/promise';

const conn = await mysql.createConnection(process.env.DATABASE_URL);

await conn.execute(`
  CREATE TABLE IF NOT EXISTS lms_progress (
    id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
    userId VARCHAR(255) NOT NULL,
    trackId VARCHAR(50) NOT NULL,
    moduleId VARCHAR(100) NOT NULL,
    weekNumber INT NOT NULL,
    completed TINYINT(1) NOT NULL DEFAULT 0,
    completedAt BIGINT,
    timeSpentSeconds INT NOT NULL DEFAULT 0,
    createdAt BIGINT NOT NULL,
    updatedAt BIGINT NOT NULL,
    UNIQUE KEY uq_user_module (userId, moduleId)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
`);

await conn.execute(`
  CREATE TABLE IF NOT EXISTS lms_quiz_attempts (
    id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
    userId VARCHAR(255) NOT NULL,
    moduleId VARCHAR(100) NOT NULL,
    trackId VARCHAR(50) NOT NULL,
    answers JSON NOT NULL,
    score INT NOT NULL,
    totalQuestions INT NOT NULL,
    passed TINYINT(1) NOT NULL DEFAULT 0,
    attemptNumber INT NOT NULL DEFAULT 1,
    createdAt BIGINT NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
`);

await conn.execute(`
  CREATE TABLE IF NOT EXISTS lms_assignments (
    id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
    userId VARCHAR(255) NOT NULL,
    trackId VARCHAR(50) NOT NULL,
    weekNumber INT NOT NULL,
    assignmentId VARCHAR(100) NOT NULL,
    title VARCHAR(255) NOT NULL,
    status ENUM('not_started','in_progress','submitted','graded') NOT NULL DEFAULT 'not_started',
    submissionText LONGTEXT,
    submittedAt BIGINT,
    aiFeedback LONGTEXT,
    aiScore INT,
    aiGrade VARCHAR(10),
    managerFeedback LONGTEXT,
    managerScore INT,
    managerGrade VARCHAR(10),
    gradedBy VARCHAR(255),
    gradedAt BIGINT,
    createdAt BIGINT NOT NULL,
    updatedAt BIGINT NOT NULL,
    UNIQUE KEY uq_user_assignment (userId, assignmentId)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
`);

await conn.execute(`
  CREATE TABLE IF NOT EXISTS lms_enrollments (
    id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
    userId VARCHAR(255) NOT NULL,
    trackId VARCHAR(50) NOT NULL,
    enrolledAt BIGINT NOT NULL,
    targetCompletionDate BIGINT,
    completedAt BIGINT,
    status ENUM('active','completed','paused') NOT NULL DEFAULT 'active',
    UNIQUE KEY uq_user_track (userId, trackId)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
`);

console.log('All LMS tables created successfully');
await conn.end();
