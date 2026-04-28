import mysql from 'mysql2/promise';
import crypto from 'crypto';
import dotenv from 'dotenv';
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);
const id = crypto.randomUUID();
const now = Date.now();
const target = now + (4 * 7 * 24 * 60 * 60 * 1000);
await conn.execute(
  'INSERT INTO lms_enrollments (id, userId, trackId, enrolledAt, targetCompletionDate, status) VALUES (?, ?, ?, ?, ?, ?)',
  [id, '660233', '4-week', now, target, 'active']
);
console.log('4-week enrollment created');
await conn.end();
