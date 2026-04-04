import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// Seed companies
const companies = [
  ["Meridian Capital Group", "Financial Services", "EMEA", "high", "Major client — 4 executives under monitoring", "active"],
  ["Apex Ventures Ltd", "Private Equity", "AMER", "medium", "New engagement — Q1 2026 onboarding", "active"],
  ["Nordic Shield Technologies", "Cybersecurity", "EMEA", "critical", "Active threat landscape — CEO targeted", "active"],
  ["Pacific Rim Holdings", "Real Estate", "APAC", "medium", "Quarterly cadence — low activity", "active"],
  ["Sentinel Defence Corp", "Defence & Aerospace", "EMEA", "high", "Government contracts — enhanced monitoring", "active"],
];

for (const c of companies) {
  await conn.execute(
    `INSERT IGNORE INTO exec_companies (companyName, industry, region, riskLevel, notes, status) VALUES (?, ?, ?, ?, ?, ?)`,
    c
  );
}
console.log("✓ Companies seeded");

// Get company IDs
const [companyRows] = await conn.execute("SELECT id, companyName FROM exec_companies ORDER BY id");

// Seed executives
const executives = [
  [companyRows[0].id, "James Harrington", "CEO", "EMEA", "j.harrington@meridian.com", "https://linkedin.com/in/jharrington", "@jharrington_ceo", "high", "Primary monitoring target — public profile", "active", "approved"],
  [companyRows[0].id, "Sarah Chen-Williams", "CFO", "EMEA", "s.chen@meridian.com", "", "@sarahcw_finance", "medium", "Financial exposure monitoring", "active", "approved"],
  [companyRows[0].id, "Marcus Okonkwo", "CTO", "EMEA", "m.okonkwo@meridian.com", "https://linkedin.com/in/mokonkwo", "", "medium", "Tech reputation monitoring", "active", "approved"],
  [companyRows[0].id, "Elena Vasquez", "General Counsel", "EMEA", "e.vasquez@meridian.com", "", "", "low", "Legal exposure monitoring", "active", "approved"],
  [companyRows[1].id, "Robert Blackwell III", "Managing Partner", "AMER", "r.blackwell@apex.com", "https://linkedin.com/in/rblackwell", "@rblackwell_pe", "high", "High-profile PE figure — media exposure", "active", "approved"],
  [companyRows[1].id, "Diana Frost", "COO", "AMER", "d.frost@apex.com", "", "", "medium", "Operational risk monitoring", "active", "pending"],
  [companyRows[2].id, "Erik Lindqvist", "CEO", "EMEA", "e.lindqvist@nordicshield.io", "https://linkedin.com/in/elindqvist", "@erik_ns", "critical", "Active threat actor targeting — daily monitoring", "active", "approved"],
  [companyRows[2].id, "Ingrid Svensson", "CISO", "EMEA", "i.svensson@nordicshield.io", "", "", "high", "Cybersecurity executive — impersonation risk", "active", "approved"],
  [companyRows[3].id, "David Tanaka", "Chairman", "APAC", "d.tanaka@pacificrim.hk", "", "@dtanaka_prh", "medium", "Quarterly monitoring cadence", "active", "approved"],
  [companyRows[4].id, "Brigadier (Ret.) Alistair McPherson", "CEO", "EMEA", "a.mcpherson@sentinel.co.uk", "https://linkedin.com/in/amcpherson", "", "high", "Defence sector — enhanced vetting", "active", "approved"],
];

for (const e of executives) {
  await conn.execute(
    `INSERT IGNORE INTO exec_profiles (companyId, fullName, title, region, email, linkedinUrl, twitterHandle, riskLevel, notes, status, approvalStatus) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    e
  );
}
console.log("✓ Executives seeded");

// Get exec IDs
const [execRows] = await conn.execute("SELECT id, fullName, companyId FROM exec_profiles ORDER BY id");

// Seed monitoring entries (last 30 days)
const sentiments = ["negative", "neutral", "positive", "nstr"];
const cadences = ["daily", "weekly", "monthly"];
const sourceTypes = ["social_media", "news", "dark_web", "data_broker", "court_records", "public_records"];
const monitoringEntries = [];

for (let day = 0; day < 30; day++) {
  const date = new Date(Date.now() - day * 86400000).toISOString().slice(0, 10);
  // Generate 2-5 entries per day
  const count = 2 + Math.floor(Math.random() * 4);
  for (let i = 0; i < count; i++) {
    const exec = execRows[Math.floor(Math.random() * execRows.length)];
    const sentiment = sentiments[Math.floor(Math.random() * sentiments.length)];
    const cadence = cadences[Math.floor(Math.random() * cadences.length)];
    const sourceType = sourceTypes[Math.floor(Math.random() * sourceTypes.length)];
    const piiIdentified = Math.random() < 0.15 ? 1 : 0;
    const potentialThreatActor = Math.random() < 0.08 ? 1 : 0;
    const actionRequired = sentiment === "negative" || potentialThreatActor ? 1 : 0;
    const severity = potentialThreatActor ? "critical" : sentiment === "negative" ? "high" : "medium";

    const summaries = {
      negative: [
        "Negative media coverage regarding regulatory investigation",
        "Social media criticism about company practices",
        "Unfavourable press mention in industry publication",
        "Online forum discussion raising concerns about leadership",
        "Negative sentiment detected in financial news coverage",
      ],
      neutral: [
        "Routine mention in industry newsletter",
        "Conference attendance noted in trade publication",
        "Standard corporate announcement covered by media",
        "LinkedIn activity — professional networking",
        "Board appointment announcement — neutral coverage",
      ],
      positive: [
        "Positive press coverage of recent business deal",
        "Industry award nomination mentioned in media",
        "Favourable analyst report referencing executive",
        "Positive social media engagement with stakeholders",
        "Charitable initiative receiving positive coverage",
      ],
      nstr: [
        "No significant findings in daily sweep",
        "Routine monitoring — nothing to report",
        "Standard check completed — no new findings",
        "Automated search returned no actionable results",
        "Periodic review — all clear",
      ],
    };

    const summary = summaries[sentiment][Math.floor(Math.random() * 5)];

    const analysts = ["Sarah Mitchell", "James Cooper", "Priya Sharma", "Tom Eriksen", "Ana Rodriguez"];
    const analyst = analysts[Math.floor(Math.random() * analysts.length)];
    monitoringEntries.push([
      exec.id, exec.companyId, date, cadence, sentiment, summary,
      potentialThreatActor, "", sourceType, piiIdentified, "",
      severity, actionRequired, analyst
    ]);
  }
}

for (const e of monitoringEntries) {
  await conn.execute(
    `INSERT INTO exec_monitoring_entries (execId, companyId, monitoringDate, cadenceType, sentiment, summary, potentialThreatActor, sourceUrl, sourceType, piiIdentified, piiDetails, severity, actionRequired, analystName) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    e
  );
}
console.log(`✓ ${monitoringEntries.length} monitoring entries seeded`);

// Seed PII gaps
const piiTypes = ["Home Address", "Phone Number", "Email Address", "Date of Birth", "Family Members", "Vehicle Registration", "Financial Records", "Social Media Accounts"];
const platforms = ["Google Search", "LinkedIn", "Data Broker — Spokeo", "Data Broker — BeenVerified", "WhitePages", "Court Records", "Company Registry", "Social Media"];
const piiGaps = [];

for (let i = 0; i < 25; i++) {
  const exec = execRows[Math.floor(Math.random() * execRows.length)];
  const piiType = piiTypes[Math.floor(Math.random() * piiTypes.length)];
  const platform = platforms[Math.floor(Math.random() * platforms.length)];
  const statuses = ["identified", "requested", "in_progress", "removed", "unable_to_remove"];
  const status = statuses[Math.floor(Math.random() * statuses.length)];
  const priority = ["low", "medium", "high", "critical"][Math.floor(Math.random() * 4)];
  const discoveredDate = new Date(Date.now() - Math.floor(Math.random() * 60) * 86400000).toISOString().slice(0, 10);

  piiGaps.push([exec.id, exec.companyId, piiType, platform, discoveredDate, status, priority, `${piiType} found on ${platform} for ${exec.fullName}`]);
}

for (const g of piiGaps) {
  await conn.execute(
    `INSERT INTO exec_pii_gaps (execId, companyId, piiType, platform, discoveredDate, removalStatus, priority, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    g
  );
}
console.log(`✓ ${piiGaps.length} PII gaps seeded`);

// Seed search schedules
const searchTypes = ["sentiment", "pii_exposure", "threat_monitoring", "impersonation", "data_broker_check", "news_mention"];
const searchPlatforms = ["google", "twitter", "linkedin", "reddit", "news_aggregator", "dark_web", "data_broker", "court_records"];

for (const exec of execRows.slice(0, 7)) {
  const numSchedules = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < numSchedules; i++) {
    const searchType = searchTypes[Math.floor(Math.random() * searchTypes.length)];
    const platform = searchPlatforms[Math.floor(Math.random() * searchPlatforms.length)];
    const frequency = ["daily", "weekly", "monthly"][Math.floor(Math.random() * 3)];
    const query = `"${exec.fullName}" ${searchType === "sentiment" ? "reputation" : searchType === "pii_exposure" ? "personal information" : searchType === "threat_monitoring" ? "threat" : ""}`;

    await conn.execute(
      `INSERT INTO exec_search_schedules (execId, companyId, searchType, platform, query, frequency, isActive) VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [exec.id, exec.companyId, searchType, platform, query, frequency]
    );
  }
}
console.log("✓ Search schedules seeded");

// Seed cadence configs
for (const exec of execRows) {
  const cadenceType = exec.fullName.includes("Lindqvist") ? "daily" : exec.fullName.includes("Tanaka") ? "quarterly" : "weekly";
  await conn.execute(
    `INSERT IGNORE INTO exec_cadence_config (execId, cadenceType, isActive, enableSentiment, enablePiiScan, enableThreatMonitor, enableImpersonation, enableDarkWeb, enableCourtRecords) VALUES (?, ?, 1, 1, 1, 1, ?, ?, ?)`,
    [exec.id, cadenceType,
     exec.fullName.includes("Lindqvist") || exec.fullName.includes("Svensson") ? 1 : 0,
     exec.fullName.includes("Lindqvist") ? 1 : 0,
     exec.fullName.includes("McPherson") ? 1 : 0]
  );
}
console.log("✓ Cadence configs seeded");

// Seed approval requests
const approvalRequests = [
  [execRows[0].id, execRows[0].companyId, "initial_monitoring", "High-profile CEO with significant public exposure. Monitoring required for reputation risk management.", "approved", "Admin User", "Admin User", "admin@portal.com", null],
  [execRows[4].id, execRows[4].companyId, "initial_monitoring", "Managing Partner at major PE firm. Media exposure and deal-related risk.", "approved", "Admin User", "Admin User", "admin@portal.com", null],
  [execRows[5].id, execRows[5].companyId, "initial_monitoring", "COO onboarding — standard monitoring request.", "pending", "Admin User", null, "admin@portal.com", null],
  [execRows[6].id, execRows[6].companyId, "extended_monitoring", "Active threat actor targeting CEO. Escalation to daily monitoring with dark web coverage.", "approved", "Admin User", "Admin User", "admin@portal.com", null],
  [execRows[0].id, execRows[0].companyId, "pii_removal", "Multiple PII exposures identified on data broker sites. Requesting bulk removal authorisation.", "pending", "Admin User", null, "admin@portal.com", null],
  [execRows[9].id, execRows[9].companyId, "report_sharing", "Defence sector client requesting quarterly report sharing with their internal security team.", "rejected", "Admin User", "Admin User", "admin@portal.com", "Requires additional NDA review before report sharing can be authorised."],
];

for (const a of approvalRequests) {
  await conn.execute(
    `INSERT INTO exec_approval_requests (execId, companyId, requestType, justification, status, requestedBy, approverName, approverEmail, rejectionReason) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    a
  );
}
console.log("✓ Approval requests seeded");

// Seed sentiment reports
const reports = [
  [companyRows[0].id, null, "weekly", "2026-03-24", "2026-03-30", 28, 4, 12, 8, 4, 2, 1, "Weekly report for Meridian Capital Group. 4 negative findings, 2 PII issues identified.", "Admin User"],
  [null, execRows[6].id, "daily", "2026-04-03", "2026-04-03", 5, 2, 1, 1, 1, 1, 1, "Daily report for Erik Lindqvist. 2 negative findings including threat actor activity.", "Admin User"],
  [null, null, "monthly", "2026-03-01", "2026-03-31", 95, 14, 38, 28, 15, 8, 3, "Monthly portfolio report. 14 negative findings across all monitored executives.", "Admin User"],
];

for (const r of reports) {
  await conn.execute(
    `INSERT INTO exec_sentiment_reports (companyId, execId, reportType, periodStart, periodEnd, totalEntries, negativeCount, neutralCount, positiveCount, nstrCount, piiIssuesFound, threatActorsIdentified, summaryText, generatedBy) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    r
  );
}
console.log("✓ Sentiment reports seeded");

await conn.end();
console.log("\n✅ Executive Intelligence demo data seeded successfully!");
