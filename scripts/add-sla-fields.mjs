import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);
try {
  // Add dueDate column
  try {
    await conn.execute('ALTER TABLE service_requests ADD COLUMN dueDate TIMESTAMP NULL');
    console.log('Added dueDate column');
  } catch (e) {
    if (e.sqlMessage?.includes('Duplicate column') || e.sqlMessage?.includes('already exists')) {
      console.log('dueDate already exists');
    } else { throw e; }
  }

  // Add slaHours column (default SLA window in hours)
  try {
    await conn.execute('ALTER TABLE service_requests ADD COLUMN slaHours INT DEFAULT 72');
    console.log('Added slaHours column');
  } catch (e) {
    if (e.sqlMessage?.includes('Duplicate column') || e.sqlMessage?.includes('already exists')) {
      console.log('slaHours already exists');
    } else { throw e; }
  }

  // Backfill dueDate for existing pending requests (72h from creation)
  await conn.execute(`
    UPDATE service_requests
    SET dueDate = DATE_ADD(createdAt, INTERVAL 72 HOUR)
    WHERE dueDate IS NULL AND status IN ('pending_approval', 'pending_gdpr')
  `);
  console.log('Backfilled dueDates for pending requests');
} finally {
  await conn.end();
}
