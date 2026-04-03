import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);
const [rows] = await conn.query('SELECT name, url, last_error, error_count FROM rss_feed_sources WHERE error_count > 0 LIMIT 10');
console.log('RSS feeds with errors:');
console.log(JSON.stringify(rows, null, 2));
await conn.end();
