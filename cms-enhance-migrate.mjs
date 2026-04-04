/**
 * CMS Enhancement Migration
 * 1. Add subCategory, serviceType, priorityDefault, searchRequirements, reviewChecklist to case_templates
 * 2. Add startedAt to cases table for timer tracking
 * 3. Create case_stage_transitions table for stage-level timestamps
 * 4. Seed 30+ expanded templates with sub-categories
 */
import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

// ─── 1. ALTER case_templates ────────────────────────────────────────────────
console.log("1. Adding columns to case_templates...");
const alterTemplatesCols = [
  ["subCategory", "VARCHAR(128) DEFAULT NULL AFTER category"],
  ["serviceType", "VARCHAR(64) DEFAULT NULL AFTER subCategory"],
  ["priorityDefault", "VARCHAR(16) DEFAULT 'regular' AFTER slaHiPri"],
  ["searchRequirements", "JSON DEFAULT NULL AFTER priorityDefault"],
  ["reviewChecklist", "JSON DEFAULT NULL AFTER searchRequirements"],
  ["estimatedDays", "INT DEFAULT NULL AFTER reviewChecklist"],
];
for (const [col, def] of alterTemplatesCols) {
  try {
    await conn.execute(`ALTER TABLE case_templates ADD COLUMN ${col} ${def}`);
    console.log(`  ✓ Added ${col}`);
  } catch (e) {
    if (e.code === "ER_DUP_FIELDNAME") console.log(`  ⊘ ${col} already exists`);
    else throw e;
  }
}

// Drop unique constraint on name if it exists (to allow sub-category variants)
try {
  await conn.execute(`ALTER TABLE case_templates DROP INDEX name`);
  console.log("  ✓ Dropped unique index on name");
} catch (e) {
  console.log("  ⊘ No unique index on name to drop");
}

// ─── 2. ALTER cases — add startedAt ─────────────────────────────────────────
console.log("\n2. Adding startedAt to cases...");
try {
  await conn.execute(`ALTER TABLE cases ADD COLUMN startedAt TIMESTAMP NULL DEFAULT NULL AFTER completedDate`);
  console.log("  ✓ Added startedAt");
} catch (e) {
  if (e.code === "ER_DUP_FIELDNAME") console.log("  ⊘ startedAt already exists");
  else throw e;
}

// ─── 3. CREATE case_stage_transitions ───────────────────────────────────────
console.log("\n3. Creating case_stage_transitions table...");
await conn.execute(`
  CREATE TABLE IF NOT EXISTS case_stage_transitions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenantId INT NOT NULL DEFAULT 1,
    caseId INT NOT NULL,
    caseRef VARCHAR(64),
    fromStage VARCHAR(64),
    toStage VARCHAR(64) NOT NULL,
    changedBy VARCHAR(256),
    changedByEmail VARCHAR(320),
    durationMinutes INT DEFAULT NULL,
    transitionedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_cst_case (caseId),
    INDEX idx_cst_ref (caseRef)
  )
`);
console.log("  ✓ case_stage_transitions table ready");

// ─── 4. SEED expanded templates ─────────────────────────────────────────────
console.log("\n4. Seeding expanded templates with sub-categories...");

const TEMPLATES = [
  // ── Intelligence ──
  { name: "ORP — Individual", category: "Intelligence", subCategory: "Individual", serviceType: "ORP", defaultPhc: 8, reviewPhc: 2, slaNormalPri: "5 business days", slaHiPri: "48 hours", estimatedDays: 5, description: "Standard online risk profile for an individual subject — social media, adverse media, public records, sanctions screening." },
  { name: "ORP — Corporate", category: "Intelligence", subCategory: "Corporate", serviceType: "ORP", defaultPhc: 12, reviewPhc: 3, slaNormalPri: "7 business days", slaHiPri: "72 hours", estimatedDays: 7, description: "Corporate online risk profile — company registry, director checks, adverse media, litigation, sanctions." },
  { name: "ORP — Enhanced", category: "Intelligence", subCategory: "Enhanced", serviceType: "ORP", defaultPhc: 16, reviewPhc: 4, slaNormalPri: "10 business days", slaHiPri: "5 business days", estimatedDays: 10, description: "Enhanced ORP with deep-dive source analysis, PEP screening, UBO identification, and network mapping." },
  { name: "DDRS — Standard", category: "Intelligence", subCategory: "Standard", serviceType: "DDRS", defaultPhc: 12, reviewPhc: 3, slaNormalPri: "7 business days", slaHiPri: "72 hours", estimatedDays: 7, description: "Standard due diligence — corporate registry, director checks, adverse media, sanctions, litigation." },
  { name: "DDRS — Enhanced", category: "Intelligence", subCategory: "Enhanced", serviceType: "DDRS", defaultPhc: 20, reviewPhc: 4, slaNormalPri: "10 business days", slaHiPri: "5 business days", estimatedDays: 10, description: "Enhanced due diligence with source enquiries, site visits, UBO tracing, and financial analysis." },
  { name: "DDRS — Vendor/Third-Party", category: "Intelligence", subCategory: "Vendor", serviceType: "DDRS", defaultPhc: 14, reviewPhc: 3, slaNormalPri: "7 business days", slaHiPri: "72 hours", estimatedDays: 7, description: "Vendor/third-party due diligence — supply chain risk, beneficial ownership, sanctions, ESG screening." },
  { name: "Travel Risk Assessment", category: "Intelligence", subCategory: "Travel", serviceType: "RA", defaultPhc: 6, reviewPhc: 1.5, slaNormalPri: "3 business days", slaHiPri: "24 hours", estimatedDays: 3, description: "Country/city risk assessment for business travel — security, political, health, and infrastructure risks." },
  { name: "Event Risk Assessment", category: "Intelligence", subCategory: "Event", serviceType: "RA", defaultPhc: 10, reviewPhc: 2, slaNormalPri: "5 business days", slaHiPri: "48 hours", estimatedDays: 5, description: "Risk assessment for corporate events — venue security, crowd risk, protest activity, VIP protection." },
  { name: "PEP Screening Report", category: "Intelligence", subCategory: "PEP", serviceType: "ORP", defaultPhc: 6, reviewPhc: 1.5, slaNormalPri: "3 business days", slaHiPri: "24 hours", estimatedDays: 3, description: "Politically Exposed Person screening — PEP databases, family/associate checks, source of wealth analysis." },
  { name: "Sanctions Screening", category: "Intelligence", subCategory: "Sanctions", serviceType: "ORP", defaultPhc: 4, reviewPhc: 1, slaNormalPri: "2 business days", slaHiPri: "4 hours", estimatedDays: 2, description: "Comprehensive sanctions screening — OFAC, EU, UN, HMT, OFSI, and country-specific sanctions lists." },

  // ── Investigations ──
  { name: "IR — Corporate Fraud", category: "Investigations", subCategory: "Corporate Fraud", serviceType: "IR", defaultPhc: 24, reviewPhc: 5, slaNormalPri: "15 business days", slaHiPri: "7 business days", estimatedDays: 15, description: "Corporate fraud investigation — financial analysis, witness interviews, document review, evidence preservation." },
  { name: "IR — Employee Misconduct", category: "Investigations", subCategory: "Employee Misconduct", serviceType: "IR", defaultPhc: 18, reviewPhc: 4, slaNormalPri: "10 business days", slaHiPri: "5 business days", estimatedDays: 10, description: "HR/employee misconduct investigation — policy violations, harassment, discrimination, theft." },
  { name: "IR — Whistleblower", category: "Investigations", subCategory: "Whistleblower", serviceType: "IR", defaultPhc: 20, reviewPhc: 4, slaNormalPri: "10 business days", slaHiPri: "5 business days", estimatedDays: 10, description: "Whistleblower allegation investigation — anonymous tip triage, evidence gathering, witness interviews." },
  { name: "IR — IP/Trademark", category: "Investigations", subCategory: "IP/Trademark", serviceType: "IR", defaultPhc: 16, reviewPhc: 3, slaNormalPri: "10 business days", slaHiPri: "5 business days", estimatedDays: 10, description: "Intellectual property and trademark infringement investigation — counterfeit detection, online marketplace monitoring." },
  { name: "IR — Litigation Support", category: "Investigations", subCategory: "Litigation Support", serviceType: "IR", defaultPhc: 22, reviewPhc: 5, slaNormalPri: "15 business days", slaHiPri: "7 business days", estimatedDays: 15, description: "Litigation support investigation — asset tracing, witness location, evidence collection, expert analysis." },
  { name: "IR — Insurance Fraud", category: "Investigations", subCategory: "Insurance Fraud", serviceType: "IR", defaultPhc: 16, reviewPhc: 3, slaNormalPri: "10 business days", slaHiPri: "5 business days", estimatedDays: 10, description: "Insurance fraud investigation — claim verification, surveillance referral, social media analysis, medical record review." },
  { name: "Background Investigation — Pre-Employment", category: "Investigations", subCategory: "Pre-Employment", serviceType: "IR", defaultPhc: 10, reviewPhc: 2, slaNormalPri: "5 business days", slaHiPri: "48 hours", estimatedDays: 5, description: "Pre-employment background check — identity verification, employment history, education, criminal records, credit check." },
  { name: "Background Investigation — Executive", category: "Investigations", subCategory: "Executive", serviceType: "IR", defaultPhc: 16, reviewPhc: 3, slaNormalPri: "7 business days", slaHiPri: "72 hours", estimatedDays: 7, description: "Executive-level background investigation — deep media analysis, litigation history, regulatory actions, board affiliations." },
  { name: "Asset Tracing", category: "Investigations", subCategory: "Asset Tracing", serviceType: "IR", defaultPhc: 20, reviewPhc: 4, slaNormalPri: "10 business days", slaHiPri: "5 business days", estimatedDays: 10, description: "Asset tracing investigation — property records, corporate holdings, offshore structures, bank account identification." },

  // ── Financial Crime ──
  { name: "FinCrime — SAR Investigation", category: "FinCrime", subCategory: "SAR", serviceType: "FinCrime", defaultPhc: 16, reviewPhc: 3, slaNormalPri: "7 business days", slaHiPri: "72 hours", estimatedDays: 7, description: "Suspicious Activity Report investigation — transaction analysis, customer profiling, typology matching." },
  { name: "FinCrime — AML Alert", category: "FinCrime", subCategory: "AML Alert", serviceType: "FinCrime", defaultPhc: 8, reviewPhc: 2, slaNormalPri: "3 business days", slaHiPri: "24 hours", estimatedDays: 3, description: "AML alert investigation — transaction monitoring alert triage, enhanced due diligence, escalation assessment." },
  { name: "FinCrime — KYC Remediation", category: "FinCrime", subCategory: "KYC", serviceType: "FinCrime", defaultPhc: 10, reviewPhc: 2, slaNormalPri: "5 business days", slaHiPri: "48 hours", estimatedDays: 5, description: "KYC remediation — customer file review, document collection, risk re-assessment, enhanced screening." },
  { name: "Crypto — Wallet Tracing", category: "FinCrime", subCategory: "Wallet Tracing", serviceType: "Crypto", defaultPhc: 14, reviewPhc: 3, slaNormalPri: "7 business days", slaHiPri: "72 hours", estimatedDays: 7, description: "Cryptocurrency wallet tracing — blockchain analysis, mixer detection, exchange attribution, fund flow mapping." },
  { name: "Crypto — DeFi Investigation", category: "FinCrime", subCategory: "DeFi", serviceType: "Crypto", defaultPhc: 18, reviewPhc: 4, slaNormalPri: "10 business days", slaHiPri: "5 business days", estimatedDays: 10, description: "DeFi protocol investigation — smart contract analysis, liquidity pool tracing, bridge transaction tracking." },

  // ── Monitoring ──
  { name: "Subject Monitoring — Individual", category: "Monitoring", subCategory: "Individual", serviceType: "Monitoring", defaultPhc: 4, reviewPhc: 1, slaNormalPri: "Ongoing", slaHiPri: "Ongoing", estimatedDays: null, description: "Ongoing monitoring of an individual subject — media alerts, sanctions changes, litigation updates, social media." },
  { name: "Subject Monitoring — Corporate", category: "Monitoring", subCategory: "Corporate", serviceType: "Monitoring", defaultPhc: 6, reviewPhc: 1.5, slaNormalPri: "Ongoing", slaHiPri: "Ongoing", estimatedDays: null, description: "Ongoing monitoring of a corporate entity — regulatory filings, director changes, adverse media, credit alerts." },
  { name: "Location / Incident Monitor", category: "Monitoring", subCategory: "Location", serviceType: "LocationMonitor", defaultPhc: 4, reviewPhc: 1, slaNormalPri: "Ongoing", slaHiPri: "Ongoing", estimatedDays: null, description: "Location-based incident monitoring — proximity alerts, security incidents, natural disasters, civil unrest." },

  // ── Supply Chain ──
  { name: "Supply Chain Investigation", category: "Investigations", subCategory: "Supply Chain", serviceType: "IR", defaultPhc: 18, reviewPhc: 4, slaNormalPri: "10 business days", slaHiPri: "5 business days", estimatedDays: 10, description: "Supply chain investigation — supplier verification, forced labour screening, ESG compliance, origin tracing." },

  // ── Cyber ──
  { name: "Cyber Incident Response", category: "Investigations", subCategory: "Cyber IR", serviceType: "IR", defaultPhc: 24, reviewPhc: 5, slaNormalPri: "Immediate", slaHiPri: "Immediate", estimatedDays: 1, description: "Cyber incident response — breach assessment, threat actor attribution, IOC analysis, containment recommendations." },

  // ── GDPR ──
  { name: "GDPR — DSAR Response", category: "Compliance", subCategory: "DSAR", serviceType: "GDPR", defaultPhc: 12, reviewPhc: 2, slaNormalPri: "30 calendar days", slaHiPri: "15 calendar days", estimatedDays: 30, description: "Data Subject Access Request — data search, redaction, third-party data removal, response package preparation." },
  { name: "GDPR — Data Erasure", category: "Compliance", subCategory: "Erasure", serviceType: "GDPR", defaultPhc: 8, reviewPhc: 1.5, slaNormalPri: "30 calendar days", slaHiPri: "15 calendar days", estimatedDays: 30, description: "Right to erasure request — data mapping, deletion verification, processor notification, confirmation letter." },

  // ── Ad-Hoc ──
  { name: "Ad-Hoc — Research Request", category: "Other", subCategory: "Research", serviceType: "AdHoc", defaultPhc: 5, reviewPhc: 1, slaNormalPri: "5 business days", slaHiPri: "48 hours", estimatedDays: 5, description: "Ad-hoc research request — open-source research, data compilation, briefing document preparation." },
  { name: "Ad-Hoc — Urgent Briefing", category: "Other", subCategory: "Urgent", serviceType: "AdHoc", defaultPhc: 3, reviewPhc: 0.5, slaNormalPri: "24 hours", slaHiPri: "4 hours", estimatedDays: 1, description: "Urgent briefing request — rapid situation assessment, key findings summary, immediate risk evaluation." },
];

for (const t of TEMPLATES) {
  try {
    await conn.execute(
      `INSERT INTO case_templates (tenantId, name, category, subCategory, serviceType, description, defaultPhc, reviewPhc, slaNormalPri, slaHiPri, estimatedDays, isActive, createdAt, updatedAt)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW(), NOW())
       ON DUPLICATE KEY UPDATE subCategory=VALUES(subCategory), serviceType=VALUES(serviceType), description=VALUES(description), estimatedDays=VALUES(estimatedDays), updatedAt=NOW()`,
      [t.name, t.category, t.subCategory, t.serviceType, t.description, t.defaultPhc, t.reviewPhc, t.slaNormalPri, t.slaHiPri, t.estimatedDays]
    );
  } catch (e) {
    // If duplicate name, update instead
    await conn.execute(
      `UPDATE case_templates SET subCategory=?, serviceType=?, description=?, estimatedDays=?, updatedAt=NOW() WHERE name=?`,
      [t.subCategory, t.serviceType, t.description, t.estimatedDays, t.name]
    );
  }
}
console.log(`  ✓ ${TEMPLATES.length} templates seeded/updated`);

// ─── 5. SEED report templates for all products ─────────────────────────────
console.log("\n5. Seeding report templates for all products...");

// Create report_templates table if not exists
await conn.execute(`
  CREATE TABLE IF NOT EXISTS report_templates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tenantId INT NOT NULL DEFAULT 1,
    productName VARCHAR(128) NOT NULL,
    templateType VARCHAR(64) DEFAULT 'investigation',
    title VARCHAR(256) NOT NULL,
    description TEXT,
    sections JSON,
    searchRequirements JSON,
    reviewChecklist JSON,
    isActive TINYINT DEFAULT 1,
    createdBy INT,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_product_type (productName, templateType)
  )
`);

const REPORT_TEMPLATES = [
  {
    productName: "ORP", title: "Online Risk Profile Report",
    sections: JSON.stringify([
      { key: "executive_summary", title: "Executive Summary" },
      { key: "subject_overview", title: "Subject Overview" },
      { key: "social_media", title: "Social Media Analysis" },
      { key: "adverse_media", title: "Adverse Media Screening" },
      { key: "sanctions_pep", title: "Sanctions & PEP Screening" },
      { key: "public_records", title: "Public Records" },
      { key: "risk_assessment", title: "Risk Assessment" },
      { key: "conclusion", title: "Conclusion & Recommendations" },
    ]),
    searchRequirements: JSON.stringify(["Google Search", "Social Media Scan", "Adverse Media DB", "Sanctions Lists", "Court Records", "Company Registry"]),
    reviewChecklist: JSON.stringify(["Subject correctly identified", "All required searches completed", "Risk rating justified", "No spelling/grammar errors", "Sources cited", "Compliant with GDPR"]),
  },
  {
    productName: "DDRS", title: "Due Diligence Report",
    sections: JSON.stringify([
      { key: "executive_summary", title: "Executive Summary" },
      { key: "corporate_structure", title: "Corporate Structure & Ownership" },
      { key: "director_checks", title: "Director & Officer Checks" },
      { key: "financial_analysis", title: "Financial Analysis" },
      { key: "litigation", title: "Litigation & Regulatory" },
      { key: "adverse_media", title: "Adverse Media" },
      { key: "sanctions_screening", title: "Sanctions & Watchlist Screening" },
      { key: "risk_assessment", title: "Risk Assessment" },
      { key: "conclusion", title: "Conclusion & Recommendations" },
    ]),
    searchRequirements: JSON.stringify(["Company Registry", "Director Checks", "Financial Filings", "Litigation Search", "Adverse Media", "Sanctions Lists", "UBO Identification"]),
    reviewChecklist: JSON.stringify(["Corporate structure verified", "All directors checked", "Financial data current", "Litigation search complete", "Risk rating justified", "UBO identified where possible"]),
  },
  {
    productName: "IR", title: "Investigation Report",
    sections: JSON.stringify([
      { key: "executive_summary", title: "Executive Summary" },
      { key: "scope_methodology", title: "Scope & Methodology" },
      { key: "background", title: "Background & Context" },
      { key: "findings", title: "Key Findings" },
      { key: "evidence_analysis", title: "Evidence Analysis" },
      { key: "witness_statements", title: "Witness Statements" },
      { key: "timeline", title: "Timeline of Events" },
      { key: "conclusion", title: "Conclusion & Recommendations" },
    ]),
    searchRequirements: JSON.stringify(["Subject Background", "Public Records", "Court Records", "Company Registry", "Adverse Media", "Social Media", "Asset Search"]),
    reviewChecklist: JSON.stringify(["Scope clearly defined", "Methodology documented", "Evidence chain maintained", "Witness statements verified", "Timeline accurate", "Recommendations actionable"]),
  },
  {
    productName: "FinCrime", title: "Financial Crime Investigation Report",
    sections: JSON.stringify([
      { key: "executive_summary", title: "Executive Summary" },
      { key: "alert_details", title: "Alert Details & Typology" },
      { key: "customer_profile", title: "Customer Profile & KYC" },
      { key: "transaction_analysis", title: "Transaction Analysis" },
      { key: "source_of_funds", title: "Source of Funds / Wealth" },
      { key: "network_analysis", title: "Network & Relationship Analysis" },
      { key: "risk_indicators", title: "Red Flag / Risk Indicators" },
      { key: "conclusion", title: "Conclusion & SAR Decision" },
    ]),
    searchRequirements: JSON.stringify(["Customer KYC Review", "Transaction Monitoring", "Sanctions Screening", "PEP Check", "Adverse Media", "Network Analysis", "Source of Wealth"]),
    reviewChecklist: JSON.stringify(["Alert properly categorised", "Transaction analysis complete", "KYC data current", "SAR decision justified", "Red flags documented", "Regulatory requirements met"]),
  },
  {
    productName: "Crypto", title: "Cryptocurrency Investigation Report",
    sections: JSON.stringify([
      { key: "executive_summary", title: "Executive Summary" },
      { key: "wallet_analysis", title: "Wallet & Address Analysis" },
      { key: "transaction_flow", title: "Transaction Flow Mapping" },
      { key: "exchange_attribution", title: "Exchange Attribution" },
      { key: "mixer_detection", title: "Mixer / Tumbler Detection" },
      { key: "risk_scoring", title: "Risk Scoring" },
      { key: "conclusion", title: "Conclusion & Recommendations" },
    ]),
    searchRequirements: JSON.stringify(["Blockchain Explorer", "Chainalysis/Elliptic", "Exchange KYC", "Sanctions Screening", "Dark Web Scan", "OSINT"]),
    reviewChecklist: JSON.stringify(["Wallet addresses verified", "Transaction flow complete", "Exchange attributions sourced", "Risk score justified", "Methodology documented"]),
  },
  {
    productName: "RA", title: "Risk Assessment Report",
    sections: JSON.stringify([
      { key: "executive_summary", title: "Executive Summary" },
      { key: "threat_landscape", title: "Threat Landscape" },
      { key: "political_risk", title: "Political & Regulatory Risk" },
      { key: "security_risk", title: "Security & Crime Risk" },
      { key: "health_risk", title: "Health & Environmental Risk" },
      { key: "infrastructure", title: "Infrastructure & Logistics" },
      { key: "recommendations", title: "Mitigation Recommendations" },
    ]),
    searchRequirements: JSON.stringify(["Country Risk DB", "Travel Advisory", "Incident Reports", "Local Media", "Security Briefings", "Health Advisories"]),
    reviewChecklist: JSON.stringify(["Risk ratings current", "Sources less than 30 days old", "Mitigation recommendations specific", "Emergency contacts included"]),
  },
  {
    productName: "Monitoring", title: "Subject Monitoring Report",
    sections: JSON.stringify([
      { key: "monitoring_summary", title: "Monitoring Period Summary" },
      { key: "alerts_triggered", title: "Alerts Triggered" },
      { key: "media_changes", title: "Media & Public Record Changes" },
      { key: "sanctions_updates", title: "Sanctions & Watchlist Updates" },
      { key: "risk_change", title: "Risk Profile Changes" },
      { key: "recommendations", title: "Recommendations" },
    ]),
    searchRequirements: JSON.stringify(["Automated Media Alerts", "Sanctions List Updates", "Court Record Updates", "Social Media Monitoring", "Company Registry Changes"]),
    reviewChecklist: JSON.stringify(["All alerts reviewed", "False positives documented", "Risk change justified", "Client notification sent if required"]),
  },
  {
    productName: "GDPR", title: "GDPR DSAR Response Package",
    sections: JSON.stringify([
      { key: "request_details", title: "Request Details" },
      { key: "identity_verification", title: "Identity Verification" },
      { key: "data_inventory", title: "Data Inventory" },
      { key: "third_party_data", title: "Third-Party Data Assessment" },
      { key: "redactions", title: "Redactions & Exemptions" },
      { key: "response_letter", title: "Response Letter" },
    ]),
    searchRequirements: JSON.stringify(["CRM Search", "Email Archive", "File Server", "HR Systems", "Third-Party Processors", "Backup Systems"]),
    reviewChecklist: JSON.stringify(["Identity verified", "All systems searched", "Redactions justified", "Exemptions cited", "Response within deadline", "DPO sign-off"]),
  },
];

for (const rt of REPORT_TEMPLATES) {
  await conn.execute(
    `INSERT INTO report_templates (tenantId, productName, templateType, title, sections, searchRequirements, reviewChecklist, isActive, createdBy)
     VALUES (1, ?, 'investigation', ?, ?, ?, ?, 1, 0)
     ON DUPLICATE KEY UPDATE title=VALUES(title), sections=VALUES(sections), searchRequirements=VALUES(searchRequirements), reviewChecklist=VALUES(reviewChecklist), updatedAt=NOW()`,
    [rt.productName, rt.title, rt.sections, rt.searchRequirements, rt.reviewChecklist]
  );
}
console.log(`  ✓ ${REPORT_TEMPLATES.length} report templates seeded`);

await conn.end();
console.log("\n✅ CMS Enhancement Migration Complete");
