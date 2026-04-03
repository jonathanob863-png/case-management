import mysql from "mysql2/promise";
import { config } from "dotenv";
config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const tables = [
  {
    name: "kyc_profiles",
    sql: `CREATE TABLE IF NOT EXISTS kyc_profiles (
      id INT AUTO_INCREMENT PRIMARY KEY,
      profileRef VARCHAR(64) NOT NULL,
      subjectName VARCHAR(512) NOT NULL,
      subjectType ENUM('Individual','Entity','Trust','Fund','PEP','Unknown') DEFAULT 'Individual' NOT NULL,
      dateOfBirth VARCHAR(32),
      nationality VARCHAR(128),
      residenceCountry VARCHAR(128),
      idDocuments TEXT,
      addresses TEXT,
      phoneNumbers TEXT,
      emailAddresses TEXT,
      occupation VARCHAR(256),
      employer VARCHAR(256),
      sourceOfWealth TEXT,
      sourceOfFunds TEXT,
      pepStatus ENUM('None','Domestic PEP','Foreign PEP','International Organisation','PEP Associate','PEP Family Member') DEFAULT 'None',
      sanctionsHit BOOLEAN DEFAULT FALSE,
      adverseMediaHit BOOLEAN DEFAULT FALSE,
      overallRisk ENUM('Low','Medium','High','Critical') DEFAULT 'Low',
      riskNarrative TEXT,
      amlRedFlags TEXT,
      socialMediaFindings TEXT,
      cryptoFindings TEXT,
      workflowStatus ENUM('draft','in_review','approved','escalated','closed') DEFAULT 'draft',
      assignedTo VARCHAR(256),
      createdBy VARCHAR(256),
      notes TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL,
      deletedAt TIMESTAMP NULL
    )`,
  },
  {
    name: "hr_investigations",
    sql: `CREATE TABLE IF NOT EXISTS hr_investigations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      caseRef VARCHAR(64) NOT NULL,
      title VARCHAR(512) NOT NULL,
      complaintType ENUM('Misconduct','Harassment','Discrimination','Bullying','Fraud / Theft','Policy Violation','Whistleblower','Conflict of Interest','Data Breach','Other') NOT NULL,
      severity ENUM('Low','Medium','High','Critical') DEFAULT 'Medium',
      status ENUM('intake','preliminary_review','formal_investigation','findings_draft','outcome_review','closed','appealed') DEFAULT 'intake',
      complainantName VARCHAR(256),
      complainantAnonymous BOOLEAN DEFAULT FALSE,
      respondentName VARCHAR(256),
      respondentDepartment VARCHAR(256),
      respondentJobTitle VARCHAR(256),
      witnesses TEXT,
      incidentDate VARCHAR(32),
      reportedDate VARCHAR(32),
      assignedDate VARCHAR(32),
      targetCompletionDate VARCHAR(32),
      closedDate VARCHAR(32),
      incidentDescription TEXT,
      investigationPlan TEXT,
      evidenceLog TEXT,
      interviewNotes TEXT,
      findings TEXT,
      conclusion TEXT,
      recommendations TEXT,
      outcome ENUM('Substantiated','Partially Substantiated','Unsubstantiated','Inconclusive','Withdrawn','Referred to Police'),
      disciplinaryAction VARCHAR(512),
      checklistProgress TEXT,
      whoInvolved TEXT,
      whatHappened TEXT,
      whenOccurred TEXT,
      whereOccurred TEXT,
      whyMotivation TEXT,
      investigatorName VARCHAR(256),
      createdBy VARCHAR(256),
      isConfidential BOOLEAN DEFAULT TRUE,
      gdprLawfulBasis VARCHAR(128) DEFAULT 'Legal Obligation',
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL,
      deletedAt TIMESTAMP NULL
    )`,
  },
  {
    name: "investigation_case_files",
    sql: `CREATE TABLE IF NOT EXISTS investigation_case_files (
      id INT AUTO_INCREMENT PRIMARY KEY,
      caseRef VARCHAR(64) NOT NULL,
      title VARCHAR(512) NOT NULL,
      caseType ENUM('Financial Crime','Fraud','Corruption','Cyber Crime','HR / Misconduct','Physical Security','Reputational Risk','Sanctions / Compliance','Insider Threat','Supply Chain','Counter-Terrorism','Other') NOT NULL,
      priority ENUM('Low','Medium','High','Critical') DEFAULT 'Medium',
      status ENUM('intake','scoping','active_investigation','analysis','report_drafting','review','closed','referred') DEFAULT 'intake',
      classification ENUM('UNCLASSIFIED','RESTRICTED','CONFIDENTIAL','SECRET') DEFAULT 'RESTRICTED',
      who_involved TEXT,
      what_happened TEXT,
      when_occurred TEXT,
      where_occurred TEXT,
      why_context TEXT,
      how_method TEXT,
      checklist TEXT,
      evidenceRegister TEXT,
      keyFindings TEXT,
      executiveSummary TEXT,
      recommendations TEXT,
      linkedEntityGraphId VARCHAR(64),
      linkedCaseId INT,
      incidentDate VARCHAR(32),
      assignedDate VARCHAR(32),
      targetCompletionDate VARCHAR(32),
      closedDate VARCHAR(32),
      leadInvestigator VARCHAR(256),
      supportingInvestigators TEXT,
      createdBy VARCHAR(256),
      region VARCHAR(128),
      jurisdiction VARCHAR(256),
      isTemplate BOOLEAN DEFAULT FALSE,
      isSampleCase BOOLEAN DEFAULT FALSE,
      gdprCompliant BOOLEAN DEFAULT TRUE,
      gdprLawfulBasis VARCHAR(128) DEFAULT 'Legal Obligation',
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP NOT NULL,
      deletedAt TIMESTAMP NULL
    )`,
  },
  {
    name: "aml_search_log",
    sql: `CREATE TABLE IF NOT EXISTS aml_search_log (
      id INT AUTO_INCREMENT PRIMARY KEY,
      searchQuery VARCHAR(512) NOT NULL,
      searchType ENUM('social_media','crypto_wallet','dark_web_adjacent','sanctions','pep','adverse_media','company_registry','court_records','phone','email','domain','ip') NOT NULL,
      platform VARCHAR(128),
      resultSummary TEXT,
      riskIndicators TEXT,
      linkedProfileId INT,
      conductedBy VARCHAR(256),
      gdprLawfulBasis VARCHAR(128),
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
    )`,
  },
];

for (const { name, sql } of tables) {
  try {
    await conn.execute(sql);
    console.log("✓", name);
  } catch (e) {
    console.error("✗", name, e.message);
  }
}

// Seed sample investigation case file
try {
  const sampleChecklist = JSON.stringify([
    { id: "1", stage: "Intake", item: "Complaint / referral received and logged", completed: true, completedBy: "J. O'Brien", completedAt: "2025-01-10" },
    { id: "2", stage: "Intake", item: "GDPR lawful basis confirmed", completed: true, completedBy: "J. O'Brien", completedAt: "2025-01-10" },
    { id: "3", stage: "Intake", item: "Classification level assigned", completed: true, completedBy: "J. O'Brien", completedAt: "2025-01-10" },
    { id: "4", stage: "Scoping", item: "5 W's framework completed", completed: true, completedBy: "J. O'Brien", completedAt: "2025-01-11" },
    { id: "5", stage: "Scoping", item: "Lead investigator assigned", completed: true, completedBy: "J. O'Brien", completedAt: "2025-01-11" },
    { id: "6", stage: "Scoping", item: "Investigation plan drafted", completed: true, completedBy: "J. O'Brien", completedAt: "2025-01-12" },
    { id: "7", stage: "Scoping", item: "Jurisdiction and applicable law confirmed", completed: true, completedBy: "J. O'Brien", completedAt: "2025-01-12" },
    { id: "8", stage: "Active Investigation", item: "Subject background research completed", completed: true, completedBy: "S. Patel", completedAt: "2025-01-15" },
    { id: "9", stage: "Active Investigation", item: "Financial records / transaction data obtained", completed: true, completedBy: "S. Patel", completedAt: "2025-01-16" },
    { id: "10", stage: "Active Investigation", item: "Sanctions and PEP screening conducted", completed: true, completedBy: "S. Patel", completedAt: "2025-01-16" },
    { id: "11", stage: "Active Investigation", item: "Adverse media search completed", completed: true, completedBy: "S. Patel", completedAt: "2025-01-17" },
    { id: "12", stage: "Active Investigation", item: "Social media / OSINT search completed", completed: true, completedBy: "S. Patel", completedAt: "2025-01-17" },
    { id: "13", stage: "Active Investigation", item: "Entity graph / link analysis built", completed: true, completedBy: "S. Patel", completedAt: "2025-01-18" },
    { id: "14", stage: "Active Investigation", item: "Crypto wallet analysis conducted", completed: false, completedBy: null, completedAt: null },
    { id: "15", stage: "Active Investigation", item: "Company registry / UBO checked", completed: true, completedBy: "S. Patel", completedAt: "2025-01-19" },
    { id: "16", stage: "Analysis", item: "Evidence log finalised and indexed", completed: false, completedBy: null, completedAt: null },
    { id: "17", stage: "Analysis", item: "Typologies / red flags identified", completed: false, completedBy: null, completedAt: null },
    { id: "18", stage: "Analysis", item: "Key findings documented", completed: false, completedBy: null, completedAt: null },
    { id: "19", stage: "Report Drafting", item: "Executive summary drafted", completed: false, completedBy: null, completedAt: null },
    { id: "20", stage: "Report Drafting", item: "Recommendations section completed", completed: false, completedBy: null, completedAt: null },
    { id: "21", stage: "Review", item: "SME / peer review completed", completed: false, completedBy: null, completedAt: null },
    { id: "22", stage: "Review", item: "Legal / compliance sign-off obtained", completed: false, completedBy: null, completedAt: null },
    { id: "23", stage: "Closure", item: "Report delivered to requestor", completed: false, completedBy: null, completedAt: null },
    { id: "24", stage: "Closure", item: "Case file archived and retention date set", completed: false, completedBy: null, completedAt: null },
  ]);

  const sampleEvidence = JSON.stringify([
    { id: "E001", type: "Financial Record", description: "Bank statements — Acme Holdings Ltd (Jan–Dec 2024)", date: "2025-01-16", source: "Subject disclosure", url: null, riskLevel: "High" },
    { id: "E002", type: "Corporate Document", description: "Companies House filing — Acme Holdings Ltd (incorporation, directors)", date: "2025-01-15", source: "Companies House", url: "https://find-and-update.company-information.service.gov.uk", riskLevel: "Medium" },
    { id: "E003", type: "OSINT", description: "LinkedIn profile — Marcus Webb, Director, Acme Holdings", date: "2025-01-17", source: "LinkedIn", url: null, riskLevel: "Low" },
    { id: "E004", type: "Sanctions Screening", description: "OFAC SDN List check — no match. UN Consolidated List — no match. EU Sanctions — no match.", date: "2025-01-16", source: "Internal screening tool", url: null, riskLevel: "Low" },
    { id: "E005", type: "Adverse Media", description: "BBC News article (2023): Acme Holdings linked to offshore tax avoidance scheme", date: "2025-01-17", source: "Adverse media search", url: "https://www.bbc.co.uk", riskLevel: "High" },
    { id: "E006", type: "Social Media", description: "Twitter/X account @marcuswebb_fin — posts referencing crypto investments and offshore accounts", date: "2025-01-17", source: "OSINT search", url: null, riskLevel: "Medium" },
    { id: "E007", type: "Company Registry", description: "BVI company registry — Acme Holdings International Ltd — same director, registered 2021", date: "2025-01-19", source: "BVI Registry", url: null, riskLevel: "High" },
  ]);

  await conn.execute(
    `INSERT INTO investigation_case_files 
    (caseRef, title, caseType, priority, status, classification,
     who_involved, what_happened, when_occurred, where_occurred, why_context, how_method,
     checklist, evidenceRegister, keyFindings, executiveSummary, recommendations,
     incidentDate, assignedDate, targetCompletionDate,
     leadInvestigator, supportingInvestigators, createdBy, region, jurisdiction,
     isTemplate, isSampleCase, gdprCompliant, gdprLawfulBasis)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      "ICF-SAMPLE-001",
      "SAMPLE CASE — Acme Holdings Ltd: Suspected Money Laundering via Offshore Structures",
      "Financial Crime",
      "High",
      "active_investigation",
      "RESTRICTED",
      // WHO
      JSON.stringify({
        subjects: [
          { name: "Marcus Webb", role: "Director / Beneficial Owner", type: "Individual", notes: "UK national, DOB 1978. Director of Acme Holdings Ltd and suspected beneficial owner of BVI entity." },
          { name: "Acme Holdings Ltd", role: "Subject Entity", type: "Company", notes: "UK-registered company (Companies House No. 12345678). Incorporated 2019. Financial services sector." },
          { name: "Acme Holdings International Ltd", role: "Linked Entity", type: "Company", notes: "BVI-registered entity. Same director as UK entity. Suspected shell company." },
        ],
        victims: "Multiple retail investors — estimated 47 individuals",
        witnesses: [
          { name: "Anonymous Whistleblower", role: "Former employee", notes: "Reported suspicious transaction patterns to compliance team" },
        ],
        referredBy: "Internal compliance team",
      }),
      // WHAT
      JSON.stringify({
        summary: "Suspected layering and integration of criminal proceeds through a network of UK and offshore entities. Funds from retail investor deposits are transferred to a BVI shell company before being reinvested into UK property.",
        typologies: [
          "Layering through offshore shell companies",
          "Use of nominee directors to obscure beneficial ownership",
          "Structuring of transactions below reporting thresholds",
          "Commingling of legitimate and illicit funds",
          "Real estate investment as integration mechanism",
        ],
        estimatedAmount: "£2.3 million (estimated)",
        currency: "GBP",
        transactionPeriod: "January 2023 — December 2024",
      }),
      // WHEN
      JSON.stringify({
        incidentStart: "January 2023",
        incidentEnd: "Ongoing",
        reportedDate: "10 January 2025",
        keyDates: [
          { date: "Jan 2023", event: "Acme Holdings Ltd begins accepting retail investor deposits" },
          { date: "Mar 2023", event: "First transfer to BVI entity identified — £180,000" },
          { date: "Jun 2023", event: "Pattern of sub-threshold transfers begins (£9,500 per transaction)" },
          { date: "Sep 2023", event: "BVI entity purchases UK property for £1.2M" },
          { date: "Dec 2024", event: "Whistleblower report received by compliance team" },
          { date: "Jan 2025", event: "Formal investigation opened" },
        ],
      }),
      // WHERE
      JSON.stringify({
        primaryJurisdiction: "United Kingdom",
        additionalJurisdictions: ["British Virgin Islands", "Isle of Man"],
        locations: [
          { type: "Registered Office", address: "123 Finance Street, London, EC2V 8RT", entity: "Acme Holdings Ltd" },
          { type: "BVI Entity", address: "Road Town, Tortola, British Virgin Islands", entity: "Acme Holdings International Ltd" },
          { type: "Property Purchase", address: "45 Mayfair Lane, London, W1K 4AB", notes: "£1.2M residential property purchased Sep 2023" },
        ],
        onlinePresence: ["LinkedIn", "Twitter/X", "Company website (acmeholdings.co.uk)"],
      }),
      // WHY
      JSON.stringify({
        suspectedMotive: "Financial gain through concealment of criminal proceeds from investor fraud",
        background: "Marcus Webb has a prior history of involvement in two dissolved companies that were subject to regulatory action by the FCA (2017, 2019). The current structure appears designed to replicate previous patterns while obscuring beneficial ownership through offshore layering.",
        contextualFactors: [
          "High-risk jurisdiction involvement (BVI)",
          "Complex corporate structure with no apparent legitimate business rationale",
          "Prior regulatory history of subject",
          "Adverse media linking subject to offshore tax avoidance",
        ],
        riskRating: "High",
      }),
      // HOW
      JSON.stringify({
        method: "Three-stage money laundering: Placement (retail investor deposits), Layering (offshore transfers via BVI entity), Integration (UK property purchase)",
        steps: [
          "1. Retail investors deposit funds into Acme Holdings Ltd UK bank account",
          "2. Funds transferred in sub-threshold tranches to Acme Holdings International Ltd (BVI)",
          "3. BVI entity accumulates funds and purchases UK residential property",
          "4. Property is rented out, generating apparently legitimate rental income",
          "5. Rental income returned to UK as 'investment returns' to original investors",
        ],
        toolsUsed: ["UK bank accounts", "BVI shell company", "Nominee directors", "Real estate"],
      }),
      sampleChecklist,
      sampleEvidence,
      // keyFindings
      JSON.stringify([
        "Subject has prior regulatory history with FCA (2017, 2019) — pattern of behaviour identified",
        "BVI entity has no apparent legitimate business purpose beyond holding UK property",
        "Transaction structuring below £10,000 threshold is consistent with deliberate smurfing",
        "Adverse media confirms prior adverse reporting on subject",
        "Social media indicates subject's awareness of offshore financial structures",
        "Total estimated proceeds: £2.3M over 24-month period",
      ]),
      // executiveSummary
      "This investigation was opened following a whistleblower report alleging suspicious transaction patterns at Acme Holdings Ltd. Initial analysis indicates a suspected three-stage money laundering scheme involving placement of retail investor funds, layering through a BVI shell company, and integration via UK real estate. The subject, Marcus Webb, has a prior regulatory history and the corporate structure exhibits multiple red flags consistent with financial crime typologies. This case is assessed as HIGH RISK and is recommended for referral to the National Crime Agency (NCA) and the Financial Conduct Authority (FCA).",
      // recommendations
      JSON.stringify([
        "File a Suspicious Activity Report (SAR) with the National Crime Agency (NCA) immediately",
        "Notify the Financial Conduct Authority (FCA) of suspected regulatory breaches",
        "Apply for a Production Order to obtain full bank records from Acme Holdings Ltd",
        "Conduct enhanced due diligence on all retail investors to identify potential victims",
        "Instruct legal counsel to assess asset freezing options",
        "Expand investigation scope to include Isle of Man entity identified in company registry",
        "Conduct crypto wallet analysis on addresses linked to Marcus Webb's social media",
      ]),
      "January 2023",
      "2025-01-10",
      "2025-02-28",
      "Jonathan O'Brien",
      JSON.stringify(["Sarah Patel", "David Chen"]),
      "system",
      "EMEA",
      "United Kingdom / British Virgin Islands",
      false,
      true,
      true,
      "Legal Obligation",
    ]
  );
  console.log("✓ Sample case file seeded");
} catch (e) {
  console.error("✗ Sample case seed:", e.message);
}

await conn.end();
console.log("Migration complete");
