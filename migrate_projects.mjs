import mysql from 'mysql2/promise';

async function main() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);
  
  // Create projects table
  await conn.query(`
    CREATE TABLE IF NOT EXISTS projects (
      id INT AUTO_INCREMENT PRIMARY KEY,
      tenantId INT NOT NULL DEFAULT 1,
      projectRef VARCHAR(64) NOT NULL UNIQUE,
      category ENUM('t_and_d','audits','reviews','sops','process_improvements','compliance','training','other') NOT NULL DEFAULT 'other',
      title VARCHAR(512) NOT NULL,
      description TEXT,
      status ENUM('backlog','in_progress','review','completed','archived') NOT NULL DEFAULT 'backlog',
      priority ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
      owner VARCHAR(256),
      ownerEmail VARCHAR(320),
      dueDate VARCHAR(32),
      startDate VARCHAR(32),
      notes TEXT,
      templateKey VARCHAR(128),
      createdBy INT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL
    )
  `);
  console.log('Created projects table');
  
  // Create project_tasks table
  await conn.query(`
    CREATE TABLE IF NOT EXISTS project_tasks (
      id INT AUTO_INCREMENT PRIMARY KEY,
      projectId INT NOT NULL,
      title VARCHAR(512) NOT NULL,
      description TEXT,
      completed BOOLEAN DEFAULT false,
      sortOrder INT DEFAULT 0,
      assignee VARCHAR(256),
      dueDate VARCHAR(32),
      section VARCHAR(128),
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL,
      INDEX idx_project (projectId)
    )
  `);
  console.log('Created project_tasks table');
  
  // Check cases columns
  const [cols] = await conn.query('SHOW COLUMNS FROM cases');
  const colNames = cols.map(c => c.Field);
  console.log('Cases columns include template:', colNames.includes('template'));
  console.log('Cases columns include serviceType:', colNames.includes('serviceType'));
  
  // Add linkedProjectId to cases if not exists
  if (colNames.includes('linkedProjectId')) {
    console.log('linkedProjectId already exists on cases');
  } else {
    await conn.query('ALTER TABLE cases ADD COLUMN linkedProjectId INT');
    console.log('Added linkedProjectId to cases');
  }
  
  await conn.end();
  console.log('Done!');
}

main().catch(e => { console.error(e.message); process.exit(1); });
