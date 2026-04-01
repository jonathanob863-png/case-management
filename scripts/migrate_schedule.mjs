import mysql from 'mysql2/promise';
import { readFileSync } from 'fs';
import dotenv from 'dotenv';
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// Create tables
await conn.execute(`DROP TABLE IF EXISTS schedule_entries`);
await conn.execute(`DROP TABLE IF EXISTS schedule_holidays`);

await conn.execute(`
  CREATE TABLE schedule_entries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    analyst_name VARCHAR(100) NOT NULL,
    region VARCHAR(20) NOT NULL,
    products TEXT,
    entry_date DATE NOT NULL,
    shift VARCHAR(50) NOT NULL,
    month_sheet VARCHAR(20) NOT NULL,
    created_at BIGINT NOT NULL,
    INDEX idx_date (entry_date),
    INDEX idx_analyst (analyst_name),
    INDEX idx_region (region),
    INDEX idx_month (month_sheet)
  )
`);

await conn.execute(`
  CREATE TABLE schedule_holidays (
    id INT AUTO_INCREMENT PRIMARY KEY,
    holiday_date DATE NOT NULL,
    holiday_name VARCHAR(200) NOT NULL,
    region VARCHAR(20) NOT NULL DEFAULT 'ALL',
    INDEX idx_date (holiday_date)
  )
`);

console.log('Tables created');

// Load data
const data = JSON.parse(readFileSync('./scripts/schedule_data.json', 'utf8'));

// Insert entries in batches of 500
const batchSize = 500;
let inserted = 0;
for (let i = 0; i < data.entries.length; i += batchSize) {
  const batch = data.entries.slice(i, i + batchSize);
  const now = Date.now();
  const values = batch.map(e => [e.analyst_name, e.region, e.products, e.date, e.shift, e.month_sheet, now]);
  await conn.query(
    `INSERT INTO schedule_entries (analyst_name, region, products, entry_date, shift, month_sheet, created_at) VALUES ?`,
    [values]
  );
  inserted += batch.length;
  process.stdout.write(`\rInserted ${inserted}/${data.entries.length} entries...`);
}
console.log(`\nInserted ${inserted} schedule entries`);

// Insert holidays
for (const h of data.holidays) {
  await conn.execute(
    `INSERT INTO schedule_holidays (holiday_date, holiday_name, region) VALUES (?, ?, ?)`,
    [h.date, h.name, h.region]
  );
}
console.log(`Inserted ${data.holidays.length} holidays`);

await conn.end();
console.log('Done!');
