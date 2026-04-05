/**
 * Seed test accounts for external testers.
 * Creates 3 accounts: test-analyst, test-manager, test-admin
 * All use password: TestAccess2026!
 */
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
dotenv.config();

const BCRYPT_ROUNDS = 12;
const PASSWORD = "TestAccess2026!";

const TEST_ACCOUNTS = [
  {
    email: "test-analyst@triveracore.com",
    name: "Test Analyst",
    role: "analyst",
  },
  {
    email: "test-manager@triveracore.com",
    name: "Test Manager",
    role: "manager",
  },
  {
    email: "test-admin@triveracore.com",
    name: "Test Admin",
    role: "admin",
  },
];

async function main() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);
  const passwordHash = await bcrypt.hash(PASSWORD, BCRYPT_ROUNDS);

  for (const account of TEST_ACCOUNTS) {
    const openId = `local:${account.email}`;

    // Check if already exists
    const [existing] = await conn.query(
      "SELECT id FROM users WHERE openId = ? LIMIT 1",
      [openId]
    );

    if (existing.length > 0) {
      // Update role and password
      await conn.query(
        "UPDATE users SET role = ?, passwordHash = ?, name = ? WHERE openId = ?",
        [account.role, passwordHash, account.name, openId]
      );
      console.log(`Updated: ${account.email} (${account.role})`);
    } else {
      await conn.query(
        `INSERT INTO users (openId, email, name, role, passwordHash, loginMethod, tenantId)
         VALUES (?, ?, ?, ?, ?, 'email', 1)`,
        [openId, account.email, account.name, account.role, passwordHash]
      );
      console.log(`Created: ${account.email} (${account.role})`);
    }
  }

  console.log("\n--- Test Account Credentials ---");
  console.log("Password for all accounts: TestAccess2026!");
  console.log("Accounts:");
  TEST_ACCOUNTS.forEach((a) => {
    console.log(`  ${a.role.padEnd(10)} → ${a.email}`);
  });

  await conn.end();
}

main().catch((e) => {
  console.error("Error:", e.message);
  process.exit(1);
});
