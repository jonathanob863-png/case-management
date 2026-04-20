/**
 * Migration: Add missing columns to case_templates table
 * and seed comprehensive product templates with sub-categories, priorities, SLAs
 */
import { rawExecute, rawQuery } from "../rawDb";
import { logger } from "../logger";

export async function addTemplateColumns() {
  const cols = [
    "ALTER TABLE case_templates ADD COLUMN IF NOT EXISTS subCategory VARCHAR(256) DEFAULT NULL",
    "ALTER TABLE case_templates ADD COLUMN IF NOT EXISTS serviceType VARCHAR(64) DEFAULT NULL",
    "ALTER TABLE case_templates ADD COLUMN IF NOT EXISTS priorityDefault ENUM('regular','high') DEFAULT 'regular'",
    "ALTER TABLE case_templates ADD COLUMN IF NOT EXISTS estimatedDays INT DEFAULT NULL",
    "ALTER TABLE case_templates ADD COLUMN IF NOT EXISTS searchRequirements TEXT DEFAULT NULL",
    "ALTER TABLE case_templates ADD COLUMN IF NOT EXISTS reviewChecklist TEXT DEFAULT NULL",
  ];
  for (const sql of cols) {
    try { await rawExecute(sql); } catch (_) { /* column may already exist */ }
  }
  logger.info("[Migration] case_templates columns ensured");
}

/** Comprehensive template seed — 33 templates across all products */
const TEMPLATES = [
  // ─── Due Diligence ─────────────────────────────────────────────────────
  { name: "Enhanced Due Diligence (EDD)", category: "Due Diligence", subCategory: "Corporate", serviceType: "DDRS", defaultPhc: 8, reviewPhc: 2, slaNormalPri: "5 days", slaHiPri: "3 days", priorityDefault: "regular", estimatedDays: 5, description: "Full enhanced due diligence on corporate entities — UBO identification, sanctions screening, adverse media, litigation, and regulatory checks.", searchRequirements: "Company registries, UBO databases, sanctions lists (OFAC/EU/UN/HMT), adverse media, litigation databases, regulatory filings", reviewChecklist: "UBO chain verified, sanctions screening complete, adverse media reviewed, PEP check done, source of wealth assessed, risk rating assigned" },
  { name: "Standard Due Diligence (SDD)", category: "Due Diligence", subCategory: "Corporate", serviceType: "DDRS", defaultPhc: 4, reviewPhc: 1, slaNormalPri: "3 days", slaHiPri: "2 days", priorityDefault: "regular", estimatedDays: 3, description: "Standard due diligence for lower-risk corporate entities — basic screening and verification.", searchRequirements: "Company registries, sanctions lists, basic adverse media", reviewChecklist: "Entity verified, sanctions clear, basic adverse media reviewed, risk rating assigned" },
  { name: "Individual Due Diligence", category: "Due Diligence", subCategory: "Individual", serviceType: "DDRS", defaultPhc: 5, reviewPhc: 1.5, slaNormalPri: "4 days", slaHiPri: "2 days", priorityDefault: "regular", estimatedDays: 4, description: "Due diligence on individual subjects — identity verification, PEP screening, adverse media, and financial background.", searchRequirements: "Identity databases, PEP lists, sanctions screening, social media, adverse media, court records", reviewChecklist: "Identity confirmed, PEP status checked, sanctions clear, adverse media reviewed, financial background assessed" },
  { name: "Simplified Due Diligence (SDD)", category: "Due Diligence", subCategory: "Low Risk", serviceType: "DDRS", defaultPhc: 2, reviewPhc: 0.5, slaNormalPri: "2 days", slaHiPri: "1 day", priorityDefault: "regular", estimatedDays: 2, description: "Simplified due diligence for low-risk, well-known entities — basic verification only.", searchRequirements: "Company registry, sanctions list", reviewChecklist: "Entity exists, sanctions clear, risk rating confirmed low" },

  // ─── Online Risk Profiling (ORP) ───────────────────────────────────────
  { name: "Executive Online Risk Profile", category: "Online Risk Profiling", subCategory: "Executive Protection", serviceType: "ORP", defaultPhc: 10, reviewPhc: 3, slaNormalPri: "7 days", slaHiPri: "4 days", priorityDefault: "high", estimatedDays: 7, description: "Comprehensive online risk profile for C-suite executives — digital footprint, PII exposure, social media analysis, and threat assessment.", searchRequirements: "Social media platforms, data broker sites, dark web monitoring, public records, domain registrations, image reverse search", reviewChecklist: "All social accounts identified, PII exposure mapped, threat assessment complete, recommendations drafted, executive summary written" },
  { name: "Board Member ORP", category: "Online Risk Profiling", subCategory: "Board & Directors", serviceType: "ORP", defaultPhc: 8, reviewPhc: 2, slaNormalPri: "5 days", slaHiPri: "3 days", priorityDefault: "regular", estimatedDays: 5, description: "Online risk profile for board members and directors — focused on PII exposure and reputational risk.", searchRequirements: "Social media, data brokers, public filings, adverse media, company registries", reviewChecklist: "Social presence mapped, PII exposure assessed, reputational risks identified, removal recommendations provided" },
  { name: "Family Member ORP", category: "Online Risk Profiling", subCategory: "Family Protection", serviceType: "ORP", defaultPhc: 6, reviewPhc: 1.5, slaNormalPri: "5 days", slaHiPri: "3 days", priorityDefault: "regular", estimatedDays: 5, description: "Online risk profile for family members of high-profile individuals — privacy exposure and social media analysis.", searchRequirements: "Social media, data brokers, public records, image search, school/university records", reviewChecklist: "Social accounts identified, PII exposure mapped, privacy risks documented, removal actions listed" },

  // ─── Investigations & Research ─────────────────────────────────────────
  { name: "Fraud Investigation", category: "Investigations", subCategory: "Financial Crime", serviceType: "IR", defaultPhc: 16, reviewPhc: 4, slaNormalPri: "10 days", slaHiPri: "5 days", priorityDefault: "high", estimatedDays: 10, description: "Full fraud investigation — transaction analysis, entity mapping, evidence collection, and forensic timeline.", searchRequirements: "Transaction records, company registries, court records, adverse media, social media, property records, vehicle registrations", reviewChecklist: "Transaction timeline complete, entity network mapped, evidence catalogued, legal review done, report sections verified" },
  { name: "Insider Threat Investigation", category: "Investigations", subCategory: "Internal", serviceType: "IR", defaultPhc: 12, reviewPhc: 3, slaNormalPri: "7 days", slaHiPri: "4 days", priorityDefault: "high", estimatedDays: 7, description: "Investigation into potential insider threats — access log analysis, communication review, and behavioral indicators.", searchRequirements: "Access logs, email metadata, HR records, social media, financial disclosures", reviewChecklist: "Access patterns analysed, communication review complete, behavioral indicators documented, risk assessment done" },
  { name: "Asset Trace Investigation", category: "Investigations", subCategory: "Asset Recovery", serviceType: "IR", defaultPhc: 14, reviewPhc: 3, slaNormalPri: "10 days", slaHiPri: "5 days", priorityDefault: "regular", estimatedDays: 10, description: "Asset tracing investigation — property, vehicles, companies, financial accounts, and beneficial ownership.", searchRequirements: "Property records, vehicle registrations, company registries, court records, bankruptcy filings, offshore databases", reviewChecklist: "All asset classes searched, ownership chains verified, valuation estimates provided, jurisdictions covered" },
  { name: "Litigation Support Research", category: "Investigations", subCategory: "Legal Support", serviceType: "IR", defaultPhc: 8, reviewPhc: 2, slaNormalPri: "5 days", slaHiPri: "3 days", priorityDefault: "regular", estimatedDays: 5, description: "Research support for ongoing litigation — witness background, document analysis, and evidence gathering.", searchRequirements: "Court records, company registries, social media, professional databases, news archives", reviewChecklist: "All subjects researched, court history reviewed, document analysis complete, timeline constructed" },

  // ─── Financial Crime ───────────────────────────────────────────────────
  { name: "AML Case Investigation", category: "Financial Crime", subCategory: "AML", serviceType: "FinCrime", defaultPhc: 10, reviewPhc: 3, slaNormalPri: "5 days", slaHiPri: "3 days", priorityDefault: "high", estimatedDays: 5, description: "Anti-money laundering investigation — suspicious transaction analysis, KYC review, and SAR preparation.", searchRequirements: "Transaction monitoring alerts, KYC records, sanctions lists, PEP databases, adverse media, STR/SAR databases", reviewChecklist: "Transaction patterns analysed, KYC gaps identified, sanctions re-screened, SAR narrative drafted, risk rating updated" },
  { name: "Sanctions Screening Alert", category: "Financial Crime", subCategory: "Sanctions", serviceType: "FinCrime", defaultPhc: 3, reviewPhc: 1, slaNormalPri: "2 days", slaHiPri: "1 day", priorityDefault: "high", estimatedDays: 2, description: "Sanctions screening alert investigation — true match determination and escalation.", searchRequirements: "OFAC SDN, EU Consolidated, UN Sanctions, HMT, DFAT, adverse media", reviewChecklist: "Match quality assessed, identity confirmed/denied, escalation decision documented, screening log updated" },
  { name: "KYC Refresh", category: "Financial Crime", subCategory: "KYC", serviceType: "FinCrime", defaultPhc: 4, reviewPhc: 1, slaNormalPri: "5 days", slaHiPri: "3 days", priorityDefault: "regular", estimatedDays: 5, description: "Periodic KYC refresh — re-verify customer information, update risk rating, and check for new adverse information.", searchRequirements: "Company registries, sanctions lists, PEP databases, adverse media, UBO databases", reviewChecklist: "Information current, sanctions re-screened, PEP status checked, risk rating reviewed, next review date set" },
  { name: "Transaction Monitoring Review", category: "Financial Crime", subCategory: "Transaction Monitoring", serviceType: "FinCrime", defaultPhc: 6, reviewPhc: 2, slaNormalPri: "3 days", slaHiPri: "2 days", priorityDefault: "regular", estimatedDays: 3, description: "Review of transaction monitoring alerts — pattern analysis, false positive determination, and escalation.", searchRequirements: "Transaction data, customer profile, previous alerts, KYC records", reviewChecklist: "Alert context reviewed, transaction patterns analysed, false positive/true positive determined, escalation decision documented" },

  // ─── Cryptocurrency ────────────────────────────────────────────────────
  { name: "Crypto Wallet Investigation", category: "Cryptocurrency", subCategory: "Wallet Analysis", serviceType: "Crypto", defaultPhc: 12, reviewPhc: 3, slaNormalPri: "7 days", slaHiPri: "4 days", priorityDefault: "high", estimatedDays: 7, description: "Cryptocurrency wallet investigation — blockchain analysis, transaction tracing, and exchange identification.", searchRequirements: "Blockchain explorers, Chainalysis/Elliptic, exchange databases, OSINT tools, dark web monitoring", reviewChecklist: "Wallet cluster identified, transaction flow mapped, exchange touchpoints documented, risk indicators flagged, attribution assessed" },
  { name: "Crypto Exchange Due Diligence", category: "Cryptocurrency", subCategory: "Exchange Review", serviceType: "Crypto", defaultPhc: 8, reviewPhc: 2, slaNormalPri: "5 days", slaHiPri: "3 days", priorityDefault: "regular", estimatedDays: 5, description: "Due diligence on cryptocurrency exchanges — licensing, compliance framework, and risk assessment.", searchRequirements: "Regulatory databases, company registries, adverse media, blockchain analytics", reviewChecklist: "Licensing verified, compliance framework assessed, adverse media reviewed, risk rating assigned" },
  { name: "NFT/DeFi Investigation", category: "Cryptocurrency", subCategory: "DeFi", serviceType: "Crypto", defaultPhc: 10, reviewPhc: 2.5, slaNormalPri: "7 days", slaHiPri: "4 days", priorityDefault: "regular", estimatedDays: 7, description: "Investigation into NFT/DeFi-related fraud or suspicious activity — smart contract analysis and fund tracing.", searchRequirements: "Blockchain explorers, smart contract auditors, NFT marketplaces, DeFi protocol data", reviewChecklist: "Smart contracts reviewed, fund flow traced, counterparties identified, risk assessment complete" },

  // ─── Risk Advisory ─────────────────────────────────────────────────────
  { name: "Country Risk Assessment", category: "Risk Advisory", subCategory: "Geopolitical", serviceType: "RA", defaultPhc: 12, reviewPhc: 3, slaNormalPri: "7 days", slaHiPri: "4 days", priorityDefault: "regular", estimatedDays: 7, description: "Comprehensive country risk assessment — political, economic, security, and regulatory risk analysis.", searchRequirements: "Government reports, international indices (CPI, FATF), news sources, academic research, travel advisories", reviewChecklist: "Political risk assessed, economic indicators reviewed, security situation analysed, regulatory framework mapped, risk rating assigned" },
  { name: "Third-Party Risk Assessment", category: "Risk Advisory", subCategory: "Vendor Risk", serviceType: "RA", defaultPhc: 8, reviewPhc: 2, slaNormalPri: "5 days", slaHiPri: "3 days", priorityDefault: "regular", estimatedDays: 5, description: "Risk assessment of third-party vendors and suppliers — financial health, compliance, and reputational risk.", searchRequirements: "Company registries, financial statements, sanctions lists, adverse media, industry databases", reviewChecklist: "Financial health assessed, compliance status verified, reputational risk reviewed, contractual risks identified" },
  { name: "Market Entry Risk Assessment", category: "Risk Advisory", subCategory: "Market Entry", serviceType: "RA", defaultPhc: 16, reviewPhc: 4, slaNormalPri: "10 days", slaHiPri: "7 days", priorityDefault: "regular", estimatedDays: 10, description: "Risk assessment for market entry into new jurisdictions — regulatory, competitive, and operational risk analysis.", searchRequirements: "Regulatory databases, market reports, competitor analysis, local legal frameworks, industry associations", reviewChecklist: "Regulatory requirements mapped, competitive landscape analysed, operational risks identified, entry strategy risks assessed" },

  // ─── Monitoring & Surveillance ─────────────────────────────────────────
  { name: "Ongoing Monitoring Setup", category: "Monitoring", subCategory: "Continuous Monitoring", serviceType: "Monitoring", defaultPhc: 4, reviewPhc: 1, slaNormalPri: "3 days", slaHiPri: "2 days", priorityDefault: "regular", estimatedDays: 3, description: "Set up ongoing monitoring for entities — adverse media alerts, sanctions changes, and regulatory updates.", searchRequirements: "Monitoring platform configuration, alert thresholds, entity identifiers, screening lists", reviewChecklist: "Monitoring parameters set, alert thresholds configured, entity identifiers verified, test alerts confirmed" },
  { name: "Periodic Review (Annual)", category: "Monitoring", subCategory: "Periodic Review", serviceType: "Monitoring", defaultPhc: 6, reviewPhc: 2, slaNormalPri: "10 days", slaHiPri: "5 days", priorityDefault: "regular", estimatedDays: 10, description: "Annual periodic review of monitored entities — refresh all screening, update risk ratings, and document changes.", searchRequirements: "Previous reports, sanctions lists, adverse media, company registries, financial data", reviewChecklist: "Previous findings reviewed, all screenings refreshed, changes documented, risk rating updated, next review scheduled" },
  { name: "Location Monitoring Setup", category: "Monitoring", subCategory: "Location Intelligence", serviceType: "LocationMonitor", defaultPhc: 3, reviewPhc: 1, slaNormalPri: "2 days", slaHiPri: "1 day", priorityDefault: "regular", estimatedDays: 2, description: "Configure location monitoring for executive protection — geofencing, travel alerts, and proximity monitoring.", searchRequirements: "Location data sources, geofence parameters, alert contacts, travel itineraries", reviewChecklist: "Geofences configured, alert contacts verified, travel routes mapped, escalation procedures documented" },

  // ─── GDPR & Privacy ────────────────────────────────────────────────────
  { name: "GDPR Data Subject Request", category: "Privacy & Compliance", subCategory: "GDPR", serviceType: "GDPR", defaultPhc: 6, reviewPhc: 2, slaNormalPri: "30 days", slaHiPri: "15 days", priorityDefault: "regular", estimatedDays: 25, description: "Process GDPR data subject access request — data mapping, extraction, and response preparation.", searchRequirements: "Internal data systems, third-party processors, data retention logs, consent records", reviewChecklist: "All data sources identified, data extracted, third-party processors contacted, response drafted, legal review complete" },
  { name: "PII Removal Request", category: "Privacy & Compliance", subCategory: "PII Removal", serviceType: "GDPR", defaultPhc: 4, reviewPhc: 1, slaNormalPri: "5 days", slaHiPri: "3 days", priorityDefault: "regular", estimatedDays: 5, description: "PII removal from data broker sites and public databases — identify exposure and submit removal requests.", searchRequirements: "Data broker sites, people search engines, public records, social media", reviewChecklist: "All exposure points identified, removal requests submitted, confirmation received, follow-up scheduled" },

  // ─── Background Investigations ─────────────────────────────────────────
  { name: "Pre-Employment Background Check", category: "Background Investigations", subCategory: "Employment", serviceType: "IR", defaultPhc: 6, reviewPhc: 1.5, slaNormalPri: "5 days", slaHiPri: "3 days", priorityDefault: "regular", estimatedDays: 5, description: "Pre-employment background investigation — identity verification, employment history, education, criminal records, and references.", searchRequirements: "Identity databases, employment verification, education verification, criminal records, credit checks, reference contacts", reviewChecklist: "Identity confirmed, employment history verified, education confirmed, criminal records checked, references contacted, report complete" },
  { name: "Court Record Investigation", category: "Background Investigations", subCategory: "Legal", serviceType: "IR", defaultPhc: 8, reviewPhc: 2, slaNormalPri: "7 days", slaHiPri: "4 days", priorityDefault: "regular", estimatedDays: 7, description: "Comprehensive court record investigation — civil, criminal, and regulatory proceedings across jurisdictions.", searchRequirements: "Court databases, regulatory enforcement databases, tribunal records, insolvency registers", reviewChecklist: "All jurisdictions searched, proceedings catalogued, outcomes documented, risk implications assessed" },
  { name: "Insurance Fraud Investigation", category: "Background Investigations", subCategory: "Insurance", serviceType: "IR", defaultPhc: 14, reviewPhc: 3, slaNormalPri: "10 days", slaHiPri: "5 days", priorityDefault: "high", estimatedDays: 10, description: "Insurance fraud investigation — claim analysis, surveillance findings, social media analysis, and evidence compilation.", searchRequirements: "Claim records, social media, surveillance data, medical records, witness statements, public records", reviewChecklist: "Claim timeline verified, social media analysed, surveillance reviewed, evidence compiled, fraud indicators documented" },
  { name: "Missing Person Investigation", category: "Background Investigations", subCategory: "Locate", serviceType: "IR", defaultPhc: 12, reviewPhc: 2, slaNormalPri: "7 days", slaHiPri: "3 days", priorityDefault: "high", estimatedDays: 7, description: "Missing person investigation — digital footprint analysis, last known contacts, and location intelligence.", searchRequirements: "Social media, phone records, financial transactions, CCTV, public records, hospital/shelter databases", reviewChecklist: "Last known location verified, digital footprint mapped, contacts interviewed, leads documented, law enforcement liaison complete" },

  // ─── Ad Hoc & Special Projects ─────────────────────────────────────────
  { name: "Ad Hoc Research Request", category: "Ad Hoc", subCategory: "General", serviceType: "AdHoc", defaultPhc: 4, reviewPhc: 1, slaNormalPri: "3 days", slaHiPri: "2 days", priorityDefault: "regular", estimatedDays: 3, description: "Ad hoc research request — flexible scope defined by the requesting team.", searchRequirements: "As defined by request", reviewChecklist: "Scope confirmed, research complete, findings documented, quality check done" },
  { name: "Competitive Intelligence Report", category: "Ad Hoc", subCategory: "Competitive Intel", serviceType: "AdHoc", defaultPhc: 10, reviewPhc: 2, slaNormalPri: "7 days", slaHiPri: "4 days", priorityDefault: "regular", estimatedDays: 7, description: "Competitive intelligence report — market positioning, product analysis, and strategic insights.", searchRequirements: "Company filings, patent databases, job postings, news archives, social media, industry reports", reviewChecklist: "Competitor profiles complete, market positioning analysed, product comparison done, strategic insights documented" },
  { name: "Regulatory Change Impact Assessment", category: "Ad Hoc", subCategory: "Regulatory", serviceType: "AdHoc", defaultPhc: 8, reviewPhc: 2, slaNormalPri: "5 days", slaHiPri: "3 days", priorityDefault: "regular", estimatedDays: 5, description: "Assessment of regulatory changes and their impact on operations — gap analysis and compliance roadmap.", searchRequirements: "Regulatory databases, government gazettes, industry guidance, legal commentary", reviewChecklist: "Regulatory changes identified, impact areas mapped, gap analysis complete, compliance roadmap drafted" },
];

export async function seedComprehensiveTemplates() {
  let inserted = 0;
  let updated = 0;
  for (const tpl of TEMPLATES) {
    try {
      // Check if template already exists
      const existing = await rawQuery(
        `SELECT id FROM case_templates WHERE name = ? LIMIT 1`,
        [tpl.name]
      ) as any;
      if (existing && existing.length > 0) {
        // Update existing template
        await rawExecute(
          `UPDATE case_templates SET
             category = ?, subCategory = ?, serviceType = ?, description = ?,
             defaultPhc = ?, reviewPhc = ?, slaNormalPri = ?, slaHiPri = ?,
             priorityDefault = ?, estimatedDays = ?, searchRequirements = ?,
             reviewChecklist = ?
           WHERE name = ?`,
          [
            tpl.category, tpl.subCategory, tpl.serviceType, tpl.description,
            tpl.defaultPhc, tpl.reviewPhc, tpl.slaNormalPri, tpl.slaHiPri,
            tpl.priorityDefault, tpl.estimatedDays,
            JSON.stringify(tpl.searchRequirements.split(', ')),
            JSON.stringify(tpl.reviewChecklist.split(', ')),
            tpl.name,
          ]
        );
        updated++;
      } else {
        // Insert new template
        await rawExecute(
          `INSERT INTO case_templates (name, category, subCategory, serviceType, description, defaultPhc, reviewPhc, slaNormalPri, slaHiPri, priorityDefault, estimatedDays, searchRequirements, reviewChecklist, isActive)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [
            tpl.name, tpl.category, tpl.subCategory, tpl.serviceType,
            tpl.description, tpl.defaultPhc, tpl.reviewPhc,
            tpl.slaNormalPri, tpl.slaHiPri, tpl.priorityDefault,
            tpl.estimatedDays,
            JSON.stringify(tpl.searchRequirements.split(', ')),
            JSON.stringify(tpl.reviewChecklist.split(', ')),
          ]
        );
        inserted++;
      }
    } catch (e: any) {
      logger.error({ err: e?.message }, `[TemplateSeed] Error seeding "${tpl.name}":`);
    }
  }
  logger.info(`[TemplateSeed] Complete — ${inserted} inserted, ${updated} updated (${TEMPLATES.length} total)`);
}
