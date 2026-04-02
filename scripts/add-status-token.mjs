import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { randomBytes } from 'crypto';

dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);
try {
  // Add statusToken column if it doesn't exist
  try {
    await conn.execute('ALTER TABLE service_requests ADD COLUMN statusToken VARCHAR(64)');
    console.log('Added statusToken column');
  } catch (e) {
    if (e.code === 'ER_DUP_FIELDNAME') {
      console.log('statusToken column already exists');
    } else {
      throw e;
    }
  }

  // Backfill existing rows with tokens
  const [rows] = await conn.execute('SELECT id FROM service_requests WHERE statusToken IS NULL');
  for (const row of rows) {
    const token = randomBytes(24).toString('hex');
    await conn.execute('UPDATE service_requests SET statusToken=? WHERE id=?', [token, row.id]);
  }
  console.log('Backfilled', rows.length, 'rows with tokens');
} finally {
  await conn.end();
}
