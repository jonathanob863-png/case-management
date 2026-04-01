import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);
try {
  await conn.execute(`ALTER TABLE cases ADD COLUMN IF NOT EXISTS razor_entry_id INT NULL DEFAULT NULL`);
  console.log("✅ Added razor_entry_id column to cases table");
} catch (e) {
  if (e.message.includes("Duplicate column")) {
    console.log("Column already exists, skipping.");
  } else {
    throw e;
  }
} finally {
  await conn.end();
}
