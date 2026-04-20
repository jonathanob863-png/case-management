/**
 * Migration: Fill remaining legacy templates that still have gaps.
 * These are templates created via the admin UI or seeded in earlier iterations
 * that need subCategory, serviceType, estimatedDays, searchRequirements, reviewChecklist.
 */
import { rawExecute } from "../rawDb";
import { logger } from "../logger";

interface Fill {
  name: string;
  subCategory?: string;
  serviceType?: string;
  estimatedDays?: number;
  slaNormalPri?: string;
  slaHiPri?: string;
  searchRequirements: string[];
  reviewChecklist: string[];
}

const FILLS: Fill[] = [
  // ─── Compliance ────────────────────────────────────────────────────────
  { name: "Compliance Review", subCategory: "General", serviceType: "RA", estimatedDays: 5, slaNormalPri: "5 days", slaHiPri: "3 days", searchRequirements: ["Regulatory databases", "Internal policies", "Audit reports", "Industry standards"], reviewChecklist: ["Compliance gaps identified", "Regulatory requirements mapped", "Remediation plan drafted", "Report complete"] },
  { name: "Compliance — GDPR Audit", subCategory: "GDPR", serviceType: "GDPR", estimatedDays: 10, searchRequirements: ["Data processing records", "Privacy policies", "Consent logs", "Third-party processor agreements", "Data flow maps"], reviewChecklist: ["Data inventory complete", "Legal basis verified", "Consent mechanisms reviewed", "Processor agreements checked", "Gap analysis done"] },
  { name: "Compliance — SOX Audit", subCategory: "SOX", serviceType: "RA", estimatedDays: 14, searchRequirements: ["Financial controls documentation", "IT general controls", "Access management logs", "Change management records"], reviewChecklist: ["Controls tested", "Deficiencies documented", "Remediation tracked", "Management assertions verified"] },

  // ─── Due Diligence (additional) ─────────────────────────────────────────────────
  { name: "DDRS Corporate", subCategory: "Corporate", serviceType: "DDRS", estimatedDays: 5, slaNormalPri: "5 days", slaHiPri: "3 days", searchRequirements: ["Company registries", "UBO databases", "Sanctions lists", "Adverse media", "Litigation databases", "Regulatory filings"], reviewChecklist: ["UBO chain verified", "Sanctions screening complete", "Adverse media reviewed", "PEP check done", "Risk rating assigned"] },
  { name: "DDRS Corporate Review", subCategory: "QC Review", serviceType: "DDRS", estimatedDays: 2, slaNormalPri: "2 days", slaHiPri: "1 day", searchRequirements: ["Original Due Diligence report", "Updated sanctions lists", "Recent adverse media"], reviewChecklist: ["Report accuracy verified", "Sanctions re-screened", "Methodology confirmed", "Risk rating validated"] },
  { name: "DDRS HRSA", subCategory: "HRSA", serviceType: "DDRS", estimatedDays: 5, slaNormalPri: "5 days", slaHiPri: "3 days", searchRequirements: ["Company registries", "HRSA databases", "Sanctions lists", "Adverse media", "Regulatory filings"], reviewChecklist: ["HRSA compliance verified", "Sanctions screening complete", "Adverse media reviewed", "Risk rating assigned"] },
  { name: "DDRS HRSA Review", subCategory: "QC Review", serviceType: "DDRS", estimatedDays: 2, slaNormalPri: "2 days", slaHiPri: "1 day", searchRequirements: ["Original HRSA report", "Updated databases"], reviewChecklist: ["Report accuracy verified", "HRSA findings validated", "Risk rating confirmed"] },
  { name: "DDRS Individual", subCategory: "Individual", serviceType: "DDRS", estimatedDays: 4, slaNormalPri: "4 days", slaHiPri: "2 days", searchRequirements: ["Identity databases", "PEP lists", "Sanctions screening", "Social media", "Adverse media", "Court records"], reviewChecklist: ["Identity confirmed", "PEP status checked", "Sanctions clear", "Adverse media reviewed", "Risk rating assigned"] },
  { name: "DDRS Individual Review", subCategory: "QC Review", serviceType: "DDRS", estimatedDays: 2, slaNormalPri: "2 days", slaHiPri: "1 day", searchRequirements: ["Original individual DDRS report", "Updated databases"], reviewChecklist: ["Report accuracy verified", "Identity re-confirmed", "Risk rating validated"] },

  // ─── Due Diligence (alternative naming) ────────────────────────────────
  { name: "Due Diligence - Enhanced", subCategory: "Enhanced", serviceType: "DDRS", estimatedDays: 8, searchRequirements: ["Company registries", "UBO databases", "Sanctions lists (OFAC/EU/UN/HMT)", "Adverse media", "Litigation databases", "Regulatory filings", "Property records"], reviewChecklist: ["UBO chain verified", "Sanctions screening complete", "Adverse media reviewed", "PEP check done", "Source of wealth assessed", "Risk rating assigned"] },
  { name: "Due Diligence - Standard", subCategory: "Standard", serviceType: "DDRS", estimatedDays: 4, searchRequirements: ["Company registries", "Sanctions lists", "Basic adverse media", "PEP databases"], reviewChecklist: ["Entity verified", "Sanctions clear", "Basic adverse media reviewed", "Risk rating assigned"] },

  // ─── Events ────────────────────────────────────────────────────────────
  { name: "Event Scrub", subCategory: "Event Security", serviceType: "RA", estimatedDays: 2, slaNormalPri: "2 days", slaHiPri: "4 hours", searchRequirements: ["Attendee lists", "Sanctions lists", "Adverse media", "Social media", "Criminal records"], reviewChecklist: ["Attendees screened", "Threats identified", "Security recommendations provided", "Briefing prepared"] },

  // ─── FinCrime ──────────────────────────────────────────────────────────
  { name: "Crypto — DeFi Investigation", subCategory: "DeFi", serviceType: "Crypto", searchRequirements: ["Blockchain explorers", "Smart contract auditors", "DeFi protocol data", "NFT marketplaces", "Dark web monitoring"], reviewChecklist: ["Smart contracts reviewed", "Fund flow traced", "Counterparties identified", "Risk assessment complete"] },
  { name: "Crypto — Wallet Tracing", subCategory: "Wallet Analysis", serviceType: "Crypto", searchRequirements: ["Blockchain explorers", "Chainalysis/Elliptic", "Exchange databases", "OSINT tools", "Dark web monitoring"], reviewChecklist: ["Wallet cluster identified", "Transaction flow mapped", "Exchange touchpoints documented", "Risk indicators flagged"] },
  { name: "FinCrime — AML Alert", subCategory: "AML", serviceType: "FinCrime", searchRequirements: ["Transaction monitoring alerts", "KYC records", "Sanctions lists", "PEP databases", "Adverse media"], reviewChecklist: ["Transaction patterns analysed", "KYC gaps identified", "Sanctions re-screened", "Alert disposition documented"] },
  { name: "FinCrime — KYC Remediation", subCategory: "KYC", serviceType: "FinCrime", searchRequirements: ["Customer records", "Company registries", "Sanctions lists", "PEP databases", "Adverse media"], reviewChecklist: ["KYC gaps identified", "Missing documents requested", "Sanctions re-screened", "Risk rating updated"] },
  { name: "FinCrime — SAR Investigation", subCategory: "SAR", serviceType: "FinCrime", searchRequirements: ["Transaction data", "Customer profile", "Previous SARs", "Law enforcement databases", "Adverse media"], reviewChecklist: ["Suspicious activity documented", "Transaction timeline complete", "SAR narrative drafted", "Filing decision documented"] },
  { name: "Financial Crime Investigation", subCategory: "General", serviceType: "FinCrime", estimatedDays: 10, slaNormalPri: "10 days", slaHiPri: "5 days", searchRequirements: ["Transaction records", "Company registries", "Court records", "Adverse media", "Sanctions lists", "Financial databases"], reviewChecklist: ["Transaction analysis complete", "Entity network mapped", "Evidence catalogued", "Legal review done", "Report complete"] },
  { name: "Financial Crime Report", subCategory: "Reporting", serviceType: "FinCrime", estimatedDays: 5, searchRequirements: ["Investigation findings", "Transaction data", "Entity analysis", "Legal requirements"], reviewChecklist: ["Report structure complete", "Findings accurately documented", "Legal requirements met", "Quality check done"] },

  // ─── Intelligence ──────────────────────────────────────────────────────
  { name: "DDRS — Enhanced", subCategory: "Enhanced DD", serviceType: "DDRS", searchRequirements: ["Company registries (multi-jurisdiction)", "UBO databases", "Sanctions lists", "Adverse media (deep search)", "Litigation databases", "Regulatory filings"], reviewChecklist: ["UBO chain verified", "Sanctions screening complete", "Adverse media deep-dive done", "PEP check done", "Risk rating assigned"] },
  { name: "DDRS — Standard", subCategory: "Standard DD", serviceType: "DDRS", searchRequirements: ["Company registries", "Sanctions lists", "Basic adverse media", "PEP databases"], reviewChecklist: ["Entity verified", "Sanctions clear", "Adverse media reviewed", "Risk rating assigned"] },
  { name: "DDRS — Vendor/Third-Party", subCategory: "Vendor DD", serviceType: "DDRS", searchRequirements: ["Company registries", "Financial statements", "Sanctions lists", "Adverse media", "Industry databases", "ESG databases"], reviewChecklist: ["Financial health assessed", "Sanctions screened", "Adverse media reviewed", "Compliance status verified", "Risk rating assigned"] },
  { name: "Due Diligence Report (DDRS)", subCategory: "Report", serviceType: "DDRS", estimatedDays: 5, searchRequirements: ["Investigation findings", "Company registries", "Sanctions lists", "Adverse media"], reviewChecklist: ["Report structure complete", "Findings documented", "Risk rating assigned", "Quality check done"] },
  { name: "Event Risk Assessment", subCategory: "Event Risk", serviceType: "RA", searchRequirements: ["Event venue data", "Local security reports", "Protest activity", "Weather forecasts", "Travel advisories"], reviewChecklist: ["Venue risk assessed", "Security recommendations provided", "Emergency procedures documented"] },
  { name: "Event Risk Assessment (ERA)", subCategory: "Event Risk", serviceType: "RA", estimatedDays: 5, searchRequirements: ["Event venue data", "Local security reports", "Protest activity", "Weather forecasts", "Travel advisories", "Historical incident data"], reviewChecklist: ["Venue risk assessed", "Security recommendations provided", "Emergency procedures documented", "Stakeholder briefing prepared"] },
  { name: "ORP — Corporate", subCategory: "Corporate ORP", serviceType: "ORP", searchRequirements: ["Company websites", "Social media", "Data broker sites", "Domain registrations", "Adverse media", "Public filings"], reviewChecklist: ["Corporate digital footprint mapped", "PII exposure assessed", "Reputational risks identified", "Recommendations provided"] },
  { name: "ORP — Enhanced", subCategory: "Enhanced ORP", serviceType: "ORP", searchRequirements: ["Social media (deep search)", "Data broker sites", "Dark web monitoring", "Public records", "Domain registrations", "Image reverse search", "Family exposure"], reviewChecklist: ["All social accounts identified", "PII exposure mapped (extended)", "Dark web exposure checked", "Family exposure assessed", "Removal recommendations provided"] },
  { name: "ORP — Individual", subCategory: "Individual ORP", serviceType: "ORP", searchRequirements: ["Social media platforms", "Data broker sites", "Public records", "Domain registrations", "Image reverse search"], reviewChecklist: ["Social accounts identified", "PII exposure mapped", "Threat assessment complete", "Recommendations drafted"] },
  { name: "Online Risk Profile (ORP)", subCategory: "Standard ORP", serviceType: "ORP", estimatedDays: 7, searchRequirements: ["Social media platforms", "Data broker sites", "Public records", "Domain registrations", "Image reverse search"], reviewChecklist: ["Social accounts identified", "PII exposure mapped", "Threat assessment complete", "Recommendations drafted"] },
  { name: "PEP Screening Report", subCategory: "PEP Screening", serviceType: "FinCrime", searchRequirements: ["PEP databases", "Sanctions lists", "Government records", "News archives", "Company registries"], reviewChecklist: ["PEP status determined", "Family/associate connections checked", "Risk level assessed", "Screening documented"] },
  { name: "Sanctions Screening", subCategory: "Sanctions", serviceType: "FinCrime", searchRequirements: ["OFAC SDN", "EU Consolidated", "UN Sanctions", "HMT", "DFAT", "Adverse media"], reviewChecklist: ["All lists screened", "Match quality assessed", "Identity confirmed/denied", "Screening log updated"] },
  { name: "Travel Risk Assessment", subCategory: "Travel Risk", serviceType: "RA", searchRequirements: ["Travel advisories", "Security reports", "Political stability indices", "Crime statistics", "Health advisories"], reviewChecklist: ["Destination risk assessed", "Security recommendations provided", "Health risks documented", "Emergency contacts listed"] },
  { name: "Travel Risk Assessment (TRA)", subCategory: "Travel Risk", serviceType: "RA", estimatedDays: 3, searchRequirements: ["Travel advisories", "Security reports", "Political stability indices", "Crime statistics", "Health advisories", "Local news sources"], reviewChecklist: ["Destination risk assessed", "Security recommendations provided", "Health risks documented", "Emergency contacts listed", "Travel route analysed"] },

  // ─── Investigation (category) ──────────────────────────────────────────
  { name: "Investigation - Complex", subCategory: "Complex", serviceType: "IR", estimatedDays: 14, searchRequirements: ["Company registries (multi-jurisdiction)", "Court records", "Financial databases", "Property records", "Social media", "Dark web", "OSINT tools", "Adverse media"], reviewChecklist: ["All sources exhausted", "Entity network mapped", "Financial analysis complete", "Timeline constructed", "Evidence catalogued", "Report peer-reviewed"] },
  { name: "Investigation - Standard", subCategory: "Standard", serviceType: "IR", estimatedDays: 7, searchRequirements: ["Company registries", "Court records", "Adverse media", "Social media", "Public records"], reviewChecklist: ["Key sources searched", "Findings documented", "Timeline constructed", "Risk assessment done", "Report complete"] },

  // ─── Investigations (additional) ───────────────────────────────────────
  { name: "Asset Tracing", subCategory: "Asset Recovery", serviceType: "IR", searchRequirements: ["Property records", "Vehicle registrations", "Company registries", "Court records", "Bankruptcy filings", "Offshore databases", "Financial databases"], reviewChecklist: ["All asset classes searched", "Ownership chains verified", "Valuation estimates provided", "Jurisdictions covered"] },
  { name: "Background Investigation — Executive", subCategory: "Executive Background", serviceType: "IR", searchRequirements: ["Identity databases", "Employment verification", "Education verification", "Criminal records", "Court records", "Social media", "Financial disclosures", "Board memberships"], reviewChecklist: ["Identity confirmed", "Career history verified", "Education confirmed", "Criminal records checked", "Financial disclosures reviewed", "Report complete"] },
  { name: "Background Investigation — Pre-Employment", subCategory: "Pre-Employment", serviceType: "IR", searchRequirements: ["Identity databases", "Employment verification", "Education verification", "Criminal records", "Credit checks", "Reference contacts"], reviewChecklist: ["Identity confirmed", "Employment history verified", "Education confirmed", "Criminal records checked", "References contacted", "Report complete"] },
  { name: "Cyber Incident Response", subCategory: "Cyber", serviceType: "IR", searchRequirements: ["Threat intelligence feeds", "Dark web monitoring", "Malware databases", "IP/domain reputation", "Log analysis tools", "Breach databases"], reviewChecklist: ["Incident scope determined", "Attack vector identified", "Indicators of compromise documented", "Remediation steps provided", "Report complete"] },
  { name: "DOI", subCategory: "Declaration of Interest", serviceType: "IR", estimatedDays: 5, slaNormalPri: "5 days", slaHiPri: "3 days", searchRequirements: ["Company registries", "Board memberships", "Financial disclosures", "Adverse media", "PEP databases"], reviewChecklist: ["Interests identified", "Conflicts assessed", "Disclosures verified", "Risk rating assigned"] },
  { name: "DOI Review", subCategory: "QC Review", serviceType: "IR", estimatedDays: 2, slaNormalPri: "2 days", slaHiPri: "1 day", searchRequirements: ["Original DOI report", "Updated databases"], reviewChecklist: ["Report accuracy verified", "Interests validated", "Risk rating confirmed"] },
  { name: "ERA", subCategory: "Event Risk", serviceType: "RA", estimatedDays: 5, slaNormalPri: "5 days", slaHiPri: "2 days", searchRequirements: ["Event venue data", "Local security reports", "Protest activity", "Weather forecasts", "Travel advisories", "Historical incident data"], reviewChecklist: ["Venue risk assessed", "Security recommendations provided", "Emergency procedures documented", "Briefing prepared"] },
  { name: "ERA Review", subCategory: "QC Review", serviceType: "RA", estimatedDays: 2, slaNormalPri: "2 days", slaHiPri: "1 day", searchRequirements: ["Original ERA report", "Updated security data"], reviewChecklist: ["Report accuracy verified", "Recommendations validated", "Formatting checked"] },
  { name: "HR Investigation", subCategory: "HR", serviceType: "IR", estimatedDays: 7, searchRequirements: ["HR records", "Email metadata", "Access logs", "Witness statements", "Policy documents", "Social media"], reviewChecklist: ["Allegations documented", "Evidence collected", "Witnesses interviewed", "Policy violations identified", "Report complete"] },
  { name: "IR — Corporate Fraud", subCategory: "Corporate Fraud", serviceType: "IR", searchRequirements: ["Financial records", "Company registries", "Court records", "Adverse media", "Transaction data", "Property records"], reviewChecklist: ["Fraud scheme documented", "Financial analysis complete", "Entity network mapped", "Evidence catalogued", "Legal review done"] },
  { name: "IR — Employee Misconduct", subCategory: "Employee Misconduct", serviceType: "IR", searchRequirements: ["HR records", "Email metadata", "Access logs", "Social media", "Financial records", "Witness statements"], reviewChecklist: ["Misconduct documented", "Evidence collected", "Witnesses interviewed", "Policy violations identified", "Report complete"] },
  { name: "IR — IP/Trademark", subCategory: "IP/Trademark", serviceType: "IR", searchRequirements: ["Patent databases", "Trademark registries", "Domain registrations", "Social media", "E-commerce platforms", "Court records"], reviewChecklist: ["IP infringement documented", "Infringing parties identified", "Evidence collected", "Legal options outlined"] },
  { name: "IR — Insurance Fraud", subCategory: "Insurance Fraud", serviceType: "IR", searchRequirements: ["Claim records", "Social media", "Surveillance data", "Medical records", "Public records", "Court records"], reviewChecklist: ["Claim timeline verified", "Social media analysed", "Surveillance reviewed", "Evidence compiled", "Fraud indicators documented"] },
  { name: "IR — Litigation Support", subCategory: "Litigation Support", serviceType: "IR", searchRequirements: ["Court records", "Company registries", "Social media", "Professional databases", "News archives", "Witness backgrounds"], reviewChecklist: ["All subjects researched", "Court history reviewed", "Document analysis complete", "Timeline constructed"] },
  { name: "IR — Whistleblower", subCategory: "Whistleblower", serviceType: "IR", searchRequirements: ["Whistleblower report", "Internal records", "Financial data", "Email metadata", "Regulatory filings"], reviewChecklist: ["Allegations documented", "Evidence collected", "Corroboration assessed", "Regulatory implications reviewed", "Report complete"] },
  { name: "Investigation Report (IR)", subCategory: "Report", serviceType: "IR", estimatedDays: 5, searchRequirements: ["Investigation findings", "Evidence catalogue", "Witness statements", "Legal requirements"], reviewChecklist: ["Report structure complete", "Findings documented", "Evidence referenced", "Quality check done"] },
  { name: "LOD [Functions]", subCategory: "Line of Defence", serviceType: "RA", estimatedDays: 7, slaNormalPri: "7 days", slaHiPri: "4 days", searchRequirements: ["Organisational structure", "Risk frameworks", "Control documentation", "Audit reports", "Regulatory requirements"], reviewChecklist: ["LOD responsibilities mapped", "Control gaps identified", "Recommendations provided", "Report complete"] },
  { name: "OOI", subCategory: "Object of Interest", serviceType: "IR", estimatedDays: 5, slaNormalPri: "5 days", slaHiPri: "3 days", searchRequirements: ["Company registries", "Public records", "Adverse media", "Social media", "Court records", "Sanctions lists"], reviewChecklist: ["Object identified", "Background researched", "Risk assessment complete", "Report documented"] },
];

export async function fillLegacyTemplates2() {
  let updated = 0;
  let skipped = 0;
  for (const fill of FILLS) {
    try {
      const sets: string[] = [];
      const params: any[] = [];

      if (fill.subCategory) { sets.push("subCategory = ?"); params.push(fill.subCategory); }
      if (fill.serviceType) { sets.push("serviceType = ?"); params.push(fill.serviceType); }
      if (fill.estimatedDays) { sets.push("estimatedDays = ?"); params.push(fill.estimatedDays); }
      if (fill.slaNormalPri) { sets.push("slaNormalPri = ?"); params.push(fill.slaNormalPri); }
      if (fill.slaHiPri) { sets.push("slaHiPri = ?"); params.push(fill.slaHiPri); }
      if (fill.searchRequirements.length > 0) {
        sets.push("searchRequirements = ?");
        params.push(JSON.stringify(fill.searchRequirements));
      }
      if (fill.reviewChecklist.length > 0) {
        sets.push("reviewChecklist = ?");
        params.push(JSON.stringify(fill.reviewChecklist));
      }

      if (sets.length === 0) { skipped++; continue; }

      params.push(fill.name);
      const result = await rawExecute(
        `UPDATE case_templates SET ${sets.join(", ")} WHERE name = ?`,
        params
      );
      if (result.affectedRows > 0) updated++;
      else skipped++;
    } catch (e: any) {
      logger.error({ err: e?.message }, `[LegacyFill2] Error updating "${fill.name}":`);
    }
  }
  logger.info(`[LegacyFill2] Complete — ${updated} updated, ${skipped} skipped (${FILLS.length} total)`);
}
