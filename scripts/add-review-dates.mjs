import mysql from "mysql2/promise";

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// 1. Add columns if they don't exist
const [cols] = await conn.execute("SHOW COLUMNS FROM sops");
const colNames = cols.map((c) => c.Field);

if (!colNames.includes("nextReviewDate")) {
  await conn.execute("ALTER TABLE sops ADD COLUMN nextReviewDate TIMESTAMP NULL");
  console.log("Added nextReviewDate column");
}
if (!colNames.includes("reviewCycle")) {
  await conn.execute(
    "ALTER TABLE sops ADD COLUMN reviewCycle VARCHAR(20) NULL"
  );
  console.log("Added reviewCycle column");
}

// 2. Define review cycles per category
// High-change categories: quarterly (every 3 months)
// Stable categories: semi-annual (every 6 months)
const REVIEW_CYCLES = {
  // Quarterly — these change frequently with platform updates
  Compliance: "quarterly",
  Investigations: "quarterly",
  "Case Management": "quarterly",
  "AI & Automation": "quarterly",
  Monitoring: "quarterly",
  Reports: "quarterly",

  // Semi-annual — more stable processes
  Administration: "semi-annual",
  Intelligence: "semi-annual",
  "Analyst Operations": "semi-annual",
  "Team Management": "semi-annual",
  "Training & Development": "semi-annual",
  "Service Management": "semi-annual",
  Scorecard: "semi-annual",
};

// 3. Stagger review dates across the year to avoid all reviews landing in the same month
// Q3 2026: Jul, Aug, Sep — spread categories across these months
const CATEGORY_REVIEW_MONTHS = {
  // Quarterly cycle — first reviews staggered Jul/Aug/Sep 2026
  Compliance: "2026-07-01",
  Investigations: "2026-07-15",
  "Case Management": "2026-08-01",
  "AI & Automation": "2026-08-15",
  Monitoring: "2026-09-01",
  Reports: "2026-09-15",

  // Semi-annual cycle — first reviews Oct/Nov 2026
  Administration: "2026-10-01",
  Intelligence: "2026-10-15",
  "Analyst Operations": "2026-11-01",
  "Team Management": "2026-11-15",
  "Training & Development": "2026-12-01",
  "Service Management": "2026-12-15",
  Scorecard: "2027-01-01",
};

// 4. Update all SOPs
const [allSops] = await conn.execute(
  "SELECT id, category FROM sops WHERE deletedAt IS NULL"
);

let updated = 0;
for (const sop of allSops) {
  const cycle = REVIEW_CYCLES[sop.category] || "semi-annual";
  const reviewDate = CATEGORY_REVIEW_MONTHS[sop.category] || "2026-10-01";

  await conn.execute(
    "UPDATE sops SET reviewCycle = ?, nextReviewDate = ? WHERE id = ?",
    [cycle, reviewDate, sop.id]
  );
  updated++;
}

console.log(`\nUpdated ${updated} SOPs with review dates`);

// 5. Summary
const [summary] = await conn.execute(
  "SELECT category, reviewCycle, DATE_FORMAT(nextReviewDate, '%Y-%m-%d') as reviewDate, COUNT(*) as cnt FROM sops WHERE deletedAt IS NULL GROUP BY category, reviewCycle, reviewDate ORDER BY reviewDate, category"
);
console.log("\n=== REVIEW SCHEDULE ===");
summary.forEach((r) =>
  console.log(
    `  ${r.reviewDate} | ${r.reviewCycle.padEnd(12)} | ${r.category} (${r.cnt} SOPs)`
  )
);

const [noDate] = await conn.execute(
  "SELECT COUNT(*) as cnt FROM sops WHERE deletedAt IS NULL AND nextReviewDate IS NULL"
);
console.log(`\nSOPs without review date: ${noDate[0].cnt}`);

await conn.end();
console.log("Done.");
