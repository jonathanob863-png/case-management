/**
 * Sprint v20 Migration — Report Template Engine, Search Builder, Review Workflow
 */
import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// 1. Report Templates — product-linked report templates with pre-built sections
await conn.execute(`
  CREATE TABLE IF NOT EXISTS report_templates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenantId INT NOT NULL DEFAULT 1,
    productName VARCHAR(256) NOT NULL,
    templateType VARCHAR(64) NOT NULL DEFAULT 'investigation',
    title VARCHAR(512) NOT NULL,
    description TEXT,
    sections JSON NOT NULL,
    searchRequirements JSON,
    reviewChecklist JSON,
    isActive BOOLEAN DEFAULT TRUE,
    createdBy INT,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_product_type (tenantId, productName, templateType)
  )
`);
console.log("✅ report_templates table created");

// 2. Case Reports — generated reports linked to cases
await conn.execute(`
  CREATE TABLE IF NOT EXISTS case_reports (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenantId INT NOT NULL DEFAULT 1,
    caseId INT NOT NULL,
    caseRef VARCHAR(64) NOT NULL,
    templateId INT,
    productName VARCHAR(256),
    title VARCHAR(512) NOT NULL,
    status ENUM('draft','in_progress','pending_review','revision_requested','approved','finalised') DEFAULT 'draft',
    sections JSON NOT NULL,
    analystId INT,
    analystName VARCHAR(256),
    reviewerId INT,
    reviewerName VARCHAR(256),
    reviewNotes TEXT,
    reviewedAt TIMESTAMP NULL,
    submittedAt TIMESTAMP NULL,
    finalisedAt TIMESTAMP NULL,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_case (caseId),
    INDEX idx_analyst (analystId),
    INDEX idx_reviewer (reviewerId),
    INDEX idx_status (status)
  )
`);
console.log("✅ case_reports table created");

// 3. Search Builder Configs — auto-generated search configs from monitoring/case requests
await conn.execute(`
  CREATE TABLE IF NOT EXISTS search_builder_configs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenantId INT NOT NULL DEFAULT 1,
    caseId INT,
    caseRef VARCHAR(64),
    productName VARCHAR(256),
    subjectName VARCHAR(512),
    subjectType VARCHAR(64),
    searchSets JSON NOT NULL,
    status ENUM('pending','in_progress','completed','archived') DEFAULT 'pending',
    completedSearches INT DEFAULT 0,
    totalSearches INT DEFAULT 0,
    analystId INT,
    analystName VARCHAR(256),
    notes TEXT,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_case (caseId),
    INDEX idx_analyst (analystId),
    INDEX idx_status (status)
  )
`);
console.log("✅ search_builder_configs table created");

// 4. Review Queue — tracks review assignments and outcomes
await conn.execute(`
  CREATE TABLE IF NOT EXISTS review_queue (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenantId INT NOT NULL DEFAULT 1,
    reportId INT NOT NULL,
    caseId INT NOT NULL,
    caseRef VARCHAR(64) NOT NULL,
    productName VARCHAR(256),
    analystName VARCHAR(256),
    reviewerName VARCHAR(256),
    reviewerId INT,
    status ENUM('pending','in_review','approved','revision_requested','escalated') DEFAULT 'pending',
    checklist JSON,
    findings TEXT,
    decision ENUM('approve','revise','escalate'),
    decisionNotes TEXT,
    assignedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completedAt TIMESTAMP NULL,
    INDEX idx_reviewer (reviewerId),
    INDEX idx_status (status)
  )
`);
console.log("✅ review_queue table created");

// 5. Seed default report templates for the 54 products
const defaultSections = {
  investigation: [
    { key: "subject_details", title: "Subject Details", type: "form", fields: ["fullName","dob","nationality","address","identifiers"], required: true },
    { key: "basis", title: "Basis of Investigation", type: "text", required: true },
    { key: "methodology", title: "Methodology", type: "text", required: true },
    { key: "open_source", title: "Open Source Research", type: "text", required: true },
    { key: "database_checks", title: "Database Checks", type: "checklist", items: ["WorldCheck","Dow Jones","LexisNexis","Companies House","Court Records","Sanctions Lists","PEP Screening","Adverse Media"], required: true },
    { key: "social_media", title: "Social Media Analysis", type: "checklist", items: ["LinkedIn","Twitter/X","Facebook","Instagram","TikTok","YouTube","Reddit","Other"], required: false },
    { key: "findings", title: "Findings & Analysis", type: "text", required: true },
    { key: "risk_rating", title: "Risk Rating", type: "select", options: ["Low","Medium","High","Critical"], required: true },
    { key: "recommendations", title: "Recommendations", type: "text", required: true },
    { key: "appendices", title: "Appendices & Evidence", type: "evidence", required: false }
  ],
  monitoring: [
    { key: "subject_details", title: "Subject Details", type: "form", fields: ["fullName","identifiers","monitoringPeriod"], required: true },
    { key: "search_parameters", title: "Search Parameters", type: "text", required: true },
    { key: "alerts_summary", title: "Alerts Summary", type: "text", required: true },
    { key: "findings", title: "Findings", type: "text", required: true },
    { key: "risk_change", title: "Risk Change Assessment", type: "select", options: ["No Change","Increased","Decreased","Escalate"], required: true },
    { key: "recommendations", title: "Recommendations", type: "text", required: true }
  ],
  review: [
    { key: "accuracy", title: "Accuracy & Completeness", type: "rating", required: true },
    { key: "methodology_review", title: "Methodology Review", type: "text", required: true },
    { key: "findings_review", title: "Findings Review", type: "text", required: true },
    { key: "risk_concurrence", title: "Risk Rating Concurrence", type: "select", options: ["Agree","Disagree - Too High","Disagree - Too Low"], required: true },
    { key: "quality_score", title: "Quality Score", type: "rating", required: true },
    { key: "reviewer_notes", title: "Reviewer Notes", type: "text", required: false },
    { key: "decision", title: "Decision", type: "select", options: ["Approve","Revise","Escalate"], required: true }
  ]
};

const defaultSearchRequirements = {
  "DDRS Individual": ["WorldCheck","Dow Jones","LexisNexis","Companies House","Court Records","Sanctions","PEP","Adverse Media","Social Media","Google","Bing"],
  "DDRS Entity": ["WorldCheck","Dow Jones","LexisNexis","Companies House","OpenCorporates","Court Records","Sanctions","Adverse Media","Google","Bing","SEC/FCA"],
  "DDRS HRSA": ["WorldCheck","Dow Jones","LexisNexis","Companies House","Court Records","Sanctions","PEP","Adverse Media","HRSA Database","Google"],
  "ORP": ["Google","Bing","Social Media (All)","Dark Web","Data Breaches","Domain WHOIS","Reverse Image","Cached Pages","Wayback Machine","Pastebin","Forums"],
  "ORP (Complex)": ["Google","Bing","Social Media (All)","Dark Web","Data Breaches","Domain WHOIS","Reverse Image","Cached Pages","Wayback Machine","Pastebin","Forums","Deep Web","Crypto Wallets","Telegram","Signal"],
  "VR/IR": ["Google","Bing","Social Media","Court Records","Companies House","Adverse Media","Sanctions","PEP","WorldCheck","Dow Jones","LexisNexis","Property Records","Vehicle Records"],
  "VR/IR (Complex)": ["Google","Bing","Social Media (All)","Court Records","Companies House","Adverse Media","Sanctions","PEP","WorldCheck","Dow Jones","LexisNexis","Property Records","Vehicle Records","Financial Records","Offshore Leaks","ICIJ","Dark Web"],
  "DOI": ["Google","Bing","Social Media","Court Records","Companies House","Adverse Media","Sanctions","PEP","WorldCheck","Interview Records","CCTV","Digital Forensics","Email Analysis"],
  "Online Investigations": ["Google","Bing","Social Media (All)","Dark Web","Forums","Telegram","Discord","Reddit","Pastebin","Domain WHOIS","IP Lookup","Reverse Image"],
  "TRA": ["Google","Bing","Country Risk Databases","Travel Advisories","Security Reports","OSINT Sources","Local Media","Government Alerts"],
  "ERA": ["Google","Bing","Social Media","Court Records","Companies House","Adverse Media","Sanctions","PEP","WorldCheck","Dow Jones","Event Records","Venue Records"],
  "LIS": ["Court Records","Legal Databases","Companies House","Land Registry","Financial Records","Sanctions","PEP","WorldCheck"],
  "Intel Monitoring": ["Google Alerts","Bing News","Social Media Monitoring","RSS Feeds","Dark Web Monitoring","Sanctions Updates","Adverse Media Alerts"],
  "CEO Daily Monitoring": ["Google News","Bing News","Social Media","Financial News","Industry News","Regulatory Updates","Competitor Analysis"],
  "Executive team Global Monitoring": ["Google News","Bing News","Social Media","Financial News","Industry News","Regulatory Updates","Geopolitical Updates","Travel Alerts"],
  "Global Continuous Intel Monitoring (Primary)": ["Google Alerts","Bing News","Social Media","Dark Web","Financial News","Regulatory Updates","Sanctions Updates","Geopolitical Intel","Threat Intel Feeds"],
  "Global Continuous Intel Monitoring (Support)": ["Google Alerts","Bing News","Social Media","Regulatory Updates","Sanctions Updates"],
  "360 Monitoring Travel": ["Travel Advisories","Security Reports","Local Media","Government Alerts","Social Media","Google News"],
  "BOD Monitoring": ["Google News","Bing News","Social Media","Financial News","Regulatory Updates","Board Records","SEC/FCA Filings"],
  "IDC Monitoring": ["Google Alerts","Bing News","Social Media","Industry Reports","Competitor Analysis","Patent Databases"],
  "Protest Monitoring/VCC": ["Social Media","Google News","Local Media","Event Calendars","Police Reports","Activist Networks"],
};

// Get all active products
const [products] = await conn.execute(`SELECT id, name, category FROM case_templates WHERE isActive = 1`);

let seeded = 0;
for (const p of products) {
  const productName = p.name;
  const isMonitoring = productName.toLowerCase().includes("monitoring") || productName.toLowerCase().includes("scrub") || productName.toLowerCase().includes("360");
  const templateType = isMonitoring ? "monitoring" : "investigation";
  const sections = JSON.stringify(defaultSections[templateType]);
  const searchReqs = defaultSearchRequirements[productName] ? JSON.stringify(defaultSearchRequirements[productName]) : null;
  const reviewChecklist = JSON.stringify(defaultSections.review);

  try {
    await conn.execute(
      `INSERT INTO report_templates (tenantId, productName, templateType, title, description, sections, searchRequirements, reviewChecklist)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE sections = VALUES(sections), searchRequirements = VALUES(searchRequirements), reviewChecklist = VALUES(reviewChecklist)`,
      [
        productName,
        templateType,
        `${productName} Report Template`,
        `Standard ${templateType} template for ${productName}`,
        sections,
        searchReqs,
        reviewChecklist
      ]
    );
    seeded++;
  } catch (e) {
    console.log(`  ⚠ Skipped ${productName}: ${e.message}`);
  }
}
console.log(`✅ Seeded ${seeded} report templates`);

await conn.end();
console.log("✅ Migration v20 complete");
