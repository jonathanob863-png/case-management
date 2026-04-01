import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

await conn.execute(`
  CREATE TABLE IF NOT EXISTS scorecard_targets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    metricKey VARCHAR(64) NOT NULL,
    targetValue DOUBLE NOT NULL DEFAULT 0,
    updatedAt BIGINT NOT NULL DEFAULT 0,
    UNIQUE KEY uq_metric_key (metricKey)
  )
`);

// Seed default targets
const defaults = [
  ["highPriorityCompleted", 25],
  ["avgTimeHighPriority",   2.0],
  ["avgTimeToComplete",     3.5],
  ["avgTimeAllProducts",    4.5],
  ["customerSatisfaction",  90],
  ["threatsReviewed",       50],
  ["threatsEscalated",      10],
];

for (const [key, val] of defaults) {
  await conn.execute(
    `INSERT INTO scorecard_targets (metricKey, targetValue) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE metricKey = metricKey`,
    [key, val]
  );
}

console.log("✅ scorecard_targets table created and seeded with defaults");
await conn.end();
