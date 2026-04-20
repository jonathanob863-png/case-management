/**
 * Migration: Fill in missing subCategory, serviceType, estimatedDays, SLA,
 * searchRequirements, and reviewChecklist for all legacy templates.
 * 
 * These templates were imported from the original Google Sheet and only had
 * name, category, defaultPhc, reviewPhc, and sometimes SLA.
 * 
 * 24/7/365 SLA model — all SLA values are calendar days (no business-hours exclusion).
 */
import { rawExecute, rawQuery } from "../rawDb";
import { logger } from "../logger";

interface LegacyFill {
  name: string;
  subCategory?: string;
  serviceType?: string;
  estimatedDays?: number;
  slaNormalPri?: string;
  slaHiPri?: string;
  defaultPhc?: number;
  reviewPhc?: number;
  searchRequirements: string[];
  reviewChecklist: string[];
}

const LEGACY_FILLS: LegacyFill[] = [
  // ─── Due Diligence (Due Diligence) ─────────────────────────────────────────────
  { name: "Due Diligence", subCategory: "Standard", serviceType: "DDRS", estimatedDays: 5, slaNormalPri: "5 days", slaHiPri: "3 days", searchRequirements: ["Company registries", "UBO databases", "Sanctions lists (OFAC/EU/UN/HMT)", "Adverse media", "Litigation databases", "Regulatory filings"], reviewChecklist: ["UBO chain verified", "Sanctions screening complete", "Adverse media reviewed", "PEP check done", "Source of wealth assessed", "Risk rating assigned"] },
  { name: "Due Diligence (Complex)", subCategory: "Complex", serviceType: "DDRS", estimatedDays: 10, slaNormalPri: "10 days", slaHiPri: "5 days", searchRequirements: ["Company registries (multi-jurisdiction)", "UBO databases", "Sanctions lists (OFAC/EU/UN/HMT)", "Adverse media (deep search)", "Litigation databases", "Regulatory filings", "Offshore databases", "Property records"], reviewChecklist: ["UBO chain verified across jurisdictions", "Sanctions screening complete", "Adverse media deep-dive done", "PEP check done", "Source of wealth assessed", "Corporate structure mapped", "Risk rating assigned", "Peer review complete"] },
  { name: "Due Diligence Review", subCategory: "QC Review", serviceType: "DDRS", estimatedDays: 2, slaNormalPri: "2 days", slaHiPri: "1 day", searchRequirements: ["Original Due Diligence report", "Updated sanctions lists", "Recent adverse media"], reviewChecklist: ["Report accuracy verified", "Sanctions re-screened", "Methodology confirmed", "Risk rating validated", "Grammar and formatting checked"] },
  { name: "Due Diligence Review (Complex)", subCategory: "QC Review", serviceType: "DDRS", estimatedDays: 3, slaNormalPri: "3 days", slaHiPri: "2 days", searchRequirements: ["Original complex Due Diligence report", "Updated sanctions lists", "Recent adverse media", "UBO verification"], reviewChecklist: ["Report accuracy verified", "UBO chain re-verified", "Sanctions re-screened", "Methodology confirmed", "Risk rating validated", "Peer review findings addressed"] },

  // ─── Investigations ────────────────────────────────────────────────────
  { name: "Background Investigation", subCategory: "Background", serviceType: "IR", estimatedDays: 5, slaNormalPri: "5 days", slaHiPri: "3 days", searchRequirements: ["Identity databases", "Employment verification", "Education verification", "Criminal records", "Court records", "Social media", "Adverse media"], reviewChecklist: ["Identity confirmed", "Employment history verified", "Education confirmed", "Criminal records checked", "Court records searched", "Social media reviewed", "Report complete"] },
  { name: "Background Investigation (Complex)", subCategory: "Background", serviceType: "IR", estimatedDays: 10, slaNormalPri: "10 days", slaHiPri: "5 days", searchRequirements: ["Identity databases (multi-jurisdiction)", "Employment verification", "Education verification", "Criminal records", "Court records", "Social media", "Adverse media", "Financial records", "Property records"], reviewChecklist: ["Identity confirmed across jurisdictions", "Employment history verified", "Education confirmed", "Criminal records checked", "Court records searched", "Social media deep-dive done", "Financial background assessed", "Report complete"] },
  { name: "Background Investigation Review", subCategory: "QC Review", serviceType: "IR", estimatedDays: 2, slaNormalPri: "2 days", slaHiPri: "1 day", searchRequirements: ["Original investigation report", "Updated databases"], reviewChecklist: ["Report accuracy verified", "All sources checked", "Methodology confirmed", "Findings validated"] },
  { name: "Background Investigation Review (Complex)", subCategory: "QC Review", serviceType: "IR", estimatedDays: 3, slaNormalPri: "3 days", slaHiPri: "2 days", searchRequirements: ["Original complex investigation report", "Updated databases", "Additional jurisdictions"], reviewChecklist: ["Report accuracy verified", "Multi-jurisdiction findings validated", "Methodology confirmed", "Peer review complete"] },
  { name: "Deep Dive Investigation", subCategory: "Deep Dive", serviceType: "IR", estimatedDays: 14, slaNormalPri: "14 days", slaHiPri: "7 days", searchRequirements: ["Company registries", "Court records", "Financial databases", "Property records", "Social media", "Dark web", "OSINT tools", "Adverse media", "Regulatory databases"], reviewChecklist: ["All sources exhausted", "Entity network mapped", "Financial analysis complete", "Timeline constructed", "Evidence catalogued", "Risk assessment done", "Report peer-reviewed"] },
  { name: "Deep Dive Investigation Review", subCategory: "QC Review", serviceType: "IR", estimatedDays: 3, slaNormalPri: "3 days", slaHiPri: "2 days", searchRequirements: ["Original deep dive report", "Updated databases"], reviewChecklist: ["Report accuracy verified", "Network analysis validated", "Methodology confirmed", "Evidence chain verified"] },
  { name: "Online Investigations", subCategory: "OSINT", serviceType: "IR", estimatedDays: 5, slaNormalPri: "5 days", slaHiPri: "3 days", searchRequirements: ["Social media platforms", "Forums and message boards", "Dark web", "Data breach databases", "Domain registrations", "OSINT tools"], reviewChecklist: ["All online platforms searched", "Digital footprint mapped", "Findings documented", "Screenshots captured", "Attribution assessed"] },
  { name: "Potential Threat", subCategory: "Threat Assessment", serviceType: "IR", estimatedDays: 3, slaNormalPri: "3 days", slaHiPri: "1 day", searchRequirements: ["Threat intelligence feeds", "Social media", "Criminal records", "Court records", "News sources", "Law enforcement databases"], reviewChecklist: ["Threat level assessed", "Subject identified", "History reviewed", "Proximity analysis done", "Recommendations provided", "Escalation decision documented"] },
  { name: "RIScS", subCategory: "Risk Intelligence", serviceType: "IR", estimatedDays: 7, slaNormalPri: "7 days", slaHiPri: "4 days", searchRequirements: ["Risk intelligence databases", "Sanctions lists", "Adverse media", "Company registries", "Court records", "Regulatory filings"], reviewChecklist: ["Risk indicators identified", "Sanctions screened", "Adverse media reviewed", "Corporate structure analysed", "Risk rating assigned", "Report complete"] },
  { name: "Supply Chain Investigation", subCategory: "Supply Chain", serviceType: "IR", estimatedDays: 10, searchRequirements: ["Company registries", "Trade databases", "Sanctions lists", "Adverse media", "Regulatory filings", "Customs records", "ESG databases"], reviewChecklist: ["Supply chain mapped", "Key entities identified", "Sanctions screened", "Adverse media reviewed", "ESG risks assessed", "Recommendations provided"] },
  { name: "TRA", subCategory: "Travel Risk", serviceType: "RA", estimatedDays: 3, slaNormalPri: "3 days", slaHiPri: "1 day", searchRequirements: ["Travel advisories", "Security reports", "Political stability indices", "Crime statistics", "Health advisories", "Local news sources"], reviewChecklist: ["Destination risk assessed", "Security recommendations provided", "Health risks documented", "Emergency contacts listed", "Travel route analysed"] },
  { name: "TRA Review", subCategory: "QC Review", serviceType: "RA", estimatedDays: 1, slaNormalPri: "1 day", slaHiPri: "4 hours", searchRequirements: ["Original TRA report", "Updated travel advisories"], reviewChecklist: ["Report accuracy verified", "Current advisories checked", "Recommendations validated"] },
  { name: "VR Scrub", subCategory: "Verification", serviceType: "DDRS", estimatedDays: 1, slaNormalPri: "1 day", slaHiPri: "4 hours", searchRequirements: ["Sanctions lists", "PEP databases", "Basic adverse media"], reviewChecklist: ["Sanctions screened", "PEP status checked", "Basic adverse media reviewed", "Result documented"] },
  { name: "VR/IR", subCategory: "Verification & Investigation", serviceType: "IR", estimatedDays: 5, slaNormalPri: "5 days", slaHiPri: "3 days", searchRequirements: ["Identity databases", "Company registries", "Sanctions lists", "Adverse media", "Court records", "Social media"], reviewChecklist: ["Identity verified", "Sanctions screened", "Adverse media reviewed", "Court records checked", "Investigation findings documented"] },
  { name: "VR/IR (Complex)", subCategory: "Verification & Investigation", serviceType: "IR", estimatedDays: 10, slaNormalPri: "10 days", slaHiPri: "5 days", searchRequirements: ["Identity databases (multi-jurisdiction)", "Company registries", "Sanctions lists", "Adverse media (deep search)", "Court records", "Social media", "Financial records", "Property records"], reviewChecklist: ["Identity verified across jurisdictions", "Sanctions screened", "Adverse media deep-dive done", "Court records checked", "Financial background assessed", "Investigation findings documented"] },
  { name: "VR/IR Review", subCategory: "QC Review", serviceType: "IR", estimatedDays: 2, slaNormalPri: "2 days", slaHiPri: "1 day", searchRequirements: ["Original VR/IR report", "Updated databases"], reviewChecklist: ["Report accuracy verified", "Methodology confirmed", "Findings validated"] },
  { name: "VR/IR Review (Complex)", subCategory: "QC Review", serviceType: "IR", estimatedDays: 3, slaNormalPri: "3 days", slaHiPri: "2 days", searchRequirements: ["Original complex VR/IR report", "Updated databases"], reviewChecklist: ["Report accuracy verified", "Multi-jurisdiction findings validated", "Methodology confirmed", "Peer review complete"] },

  // ─── Legal ─────────────────────────────────────────────────────────────
  { name: "LIS", subCategory: "Legal Information Sharing", serviceType: "IR", estimatedDays: 3, slaNormalPri: "3 days", slaHiPri: "1 day", searchRequirements: ["Legal databases", "Court records", "Regulatory filings", "Company registries"], reviewChecklist: ["Legal requirements identified", "Information compiled", "Compliance verified", "Sharing authorisation confirmed"] },
  { name: "LIS - Legal Information Sharing", subCategory: "Legal Information Sharing", serviceType: "IR", estimatedDays: 3, searchRequirements: ["Legal databases", "Court records", "Regulatory filings", "Company registries", "Sanctions lists"], reviewChecklist: ["Legal requirements identified", "Information compiled", "Compliance verified", "Sharing authorisation confirmed", "Data protection assessed"] },

  // ─── Monitoring ────────────────────────────────────────────────────────
  { name: "360 Monitoring Travel", subCategory: "Travel Monitoring", serviceType: "Monitoring", estimatedDays: 1, slaNormalPri: "Ongoing", slaHiPri: "Immediate", searchRequirements: ["Travel itinerary data", "Location tracking feeds", "Security alerts", "Local news sources", "Weather alerts"], reviewChecklist: ["Travel route monitored", "Security alerts reviewed", "Local conditions assessed", "Emergency contacts verified"] },
  { name: "BOD Monitoring", subCategory: "Board Monitoring", serviceType: "Monitoring", estimatedDays: 1, slaNormalPri: "Ongoing", slaHiPri: "Immediate", searchRequirements: ["News feeds", "Social media", "Regulatory filings", "Adverse media alerts", "PEP databases"], reviewChecklist: ["Board member alerts reviewed", "Adverse media checked", "Regulatory changes noted", "Report updated"] },
  { name: "CEO Daily Monitoring", subCategory: "Executive Monitoring", serviceType: "Monitoring", estimatedDays: 1, slaNormalPri: "Daily", slaHiPri: "Immediate", searchRequirements: ["News feeds", "Social media", "Threat intelligence", "Adverse media alerts", "Dark web monitoring"], reviewChecklist: ["Daily alerts reviewed", "Threats assessed", "PII exposure checked", "Report delivered"] },
  { name: "Executive team Global Monitoring", subCategory: "Executive Monitoring", serviceType: "Monitoring", estimatedDays: 1, slaNormalPri: "Ongoing", slaHiPri: "Immediate", searchRequirements: ["Global news feeds", "Social media", "Threat intelligence", "Adverse media alerts", "PEP databases", "Dark web monitoring"], reviewChecklist: ["All executives monitored", "Alerts reviewed", "Threats assessed", "PII exposure checked", "Report updated"] },
  { name: "Global Continuous Intel Monitoring (Primary)", subCategory: "Continuous Intel", serviceType: "Monitoring", estimatedDays: 1, slaNormalPri: "Ongoing", slaHiPri: "Immediate", searchRequirements: ["Threat intelligence feeds", "News aggregators", "Social media", "Dark web", "Geopolitical risk databases"], reviewChecklist: ["Intel feeds reviewed", "Threats categorised", "Alerts triaged", "Escalations documented", "Daily brief prepared"] },
  { name: "Global Continuous Intel Monitoring (Support)", subCategory: "Continuous Intel", serviceType: "Monitoring", estimatedDays: 1, slaNormalPri: "Ongoing", slaHiPri: "Immediate", searchRequirements: ["Threat intelligence feeds", "News aggregators", "Social media", "Regional sources"], reviewChecklist: ["Support alerts reviewed", "Primary team updated", "Handover notes prepared"] },
  { name: "Hi-Pri Monitoring", subCategory: "High Priority", serviceType: "Monitoring", estimatedDays: 1, searchRequirements: ["Real-time news feeds", "Social media", "Threat intelligence", "Law enforcement feeds", "Dark web"], reviewChecklist: ["Immediate threats assessed", "Stakeholders notified", "Response actions documented", "Follow-up scheduled"] },
  { name: "IDC Monitoring", subCategory: "Data Centre Monitoring", serviceType: "Monitoring", estimatedDays: 1, slaNormalPri: "Ongoing", slaHiPri: "Immediate", searchRequirements: ["Local news feeds", "Weather services", "Security alerts", "Infrastructure status", "Utility reports"], reviewChecklist: ["Location status checked", "Security alerts reviewed", "Environmental risks assessed", "Report updated"] },
  { name: "Intel Monitoring", subCategory: "Intelligence", serviceType: "Monitoring", estimatedDays: 1, slaNormalPri: "Ongoing", slaHiPri: "Immediate", searchRequirements: ["Intelligence feeds", "News aggregators", "Social media", "Dark web", "Geopolitical databases"], reviewChecklist: ["Intel feeds reviewed", "Threats categorised", "Alerts triaged", "Report prepared"] },
  { name: "Monitoring", subCategory: "General", serviceType: "Monitoring", estimatedDays: 1, searchRequirements: ["News feeds", "Social media", "Adverse media alerts", "Sanctions updates"], reviewChecklist: ["Alerts reviewed", "Changes documented", "Report updated"] },
  { name: "Monitoring Service", subCategory: "Managed Service", serviceType: "Monitoring", estimatedDays: 1, searchRequirements: ["Client-specific monitoring feeds", "News aggregators", "Social media", "Adverse media"], reviewChecklist: ["Service level met", "Alerts reviewed", "Client report prepared", "Escalations documented"] },
  { name: "Protest Monitoring/VCC", subCategory: "Event Monitoring", serviceType: "Monitoring", estimatedDays: 1, slaNormalPri: "Ongoing", slaHiPri: "Immediate", searchRequirements: ["Social media", "Local news", "Police scanners", "Protest organiser channels", "Traffic data"], reviewChecklist: ["Protest activity tracked", "Location impact assessed", "Safety recommendations provided", "Stakeholders notified"] },

  // ─── ORP (legacy category) ────────────────────────────────────────────
  { name: "ORP", subCategory: "Standard", serviceType: "ORP", estimatedDays: 7, slaNormalPri: "7 days", slaHiPri: "4 days", searchRequirements: ["Social media platforms", "Data broker sites", "Public records", "Domain registrations", "Image reverse search", "Dark web monitoring"], reviewChecklist: ["All social accounts identified", "PII exposure mapped", "Threat assessment complete", "Recommendations drafted", "Report complete"] },
  { name: "ORP (Complex)", subCategory: "Complex", serviceType: "ORP", estimatedDays: 14, slaNormalPri: "14 days", slaHiPri: "7 days", searchRequirements: ["Social media platforms (deep search)", "Data broker sites", "Public records", "Domain registrations", "Image reverse search", "Dark web monitoring", "Family member exposure", "Professional networks"], reviewChecklist: ["All social accounts identified", "PII exposure mapped (extended)", "Family exposure assessed", "Threat assessment complete", "Removal recommendations drafted", "Report peer-reviewed"] },
  { name: "ORP Review", subCategory: "QC Review", serviceType: "ORP", estimatedDays: 2, slaNormalPri: "2 days", slaHiPri: "1 day", searchRequirements: ["Original ORP report", "Updated data broker results"], reviewChecklist: ["Report accuracy verified", "PII findings validated", "Recommendations reviewed", "Formatting checked"] },
  { name: "ORP Review (Complex)", subCategory: "QC Review", serviceType: "ORP", estimatedDays: 3, slaNormalPri: "3 days", slaHiPri: "2 days", searchRequirements: ["Original complex ORP report", "Updated data broker results", "Family member findings"], reviewChecklist: ["Report accuracy verified", "Extended PII findings validated", "Family exposure validated", "Recommendations reviewed", "Peer review complete"] },

  // ─── Other / Ad-Hoc ────────────────────────────────────────────────────
  { name: "Ad-Hoc Request", subCategory: "General", serviceType: "AdHoc", estimatedDays: 5, searchRequirements: ["As defined by request scope"], reviewChecklist: ["Scope confirmed with requestor", "Research complete", "Findings documented", "Quality check done"] },
  { name: "Ad-Hoc — Research Request", subCategory: "Research", serviceType: "AdHoc", estimatedDays: 5, searchRequirements: ["As defined by research scope", "Academic databases", "Industry reports", "News archives"], reviewChecklist: ["Research scope confirmed", "Sources identified", "Analysis complete", "Report drafted", "Quality check done"] },
  { name: "Ad-Hoc — Urgent Briefing", subCategory: "Urgent", serviceType: "AdHoc", estimatedDays: 1, searchRequirements: ["Real-time news feeds", "Social media", "Intelligence databases", "Subject-specific sources"], reviewChecklist: ["Briefing scope confirmed", "Key facts verified", "Briefing delivered", "Follow-up actions documented"] },

  // ─── Reviews ───────────────────────────────────────────────────────────
  { name: "Periodic Review", subCategory: "Annual Review", serviceType: "Monitoring", estimatedDays: 10, slaNormalPri: "10 days", slaHiPri: "5 days", searchRequirements: ["Previous reports", "Sanctions lists", "Adverse media", "Company registries", "Financial data", "PEP databases"], reviewChecklist: ["Previous findings reviewed", "All screenings refreshed", "Changes documented", "Risk rating updated", "Next review date set"] },

  // ─── Risk ──────────────────────────────────────────────────────────────
  { name: "Risk Assessment", subCategory: "General", serviceType: "RA", estimatedDays: 7, slaNormalPri: "7 days", slaHiPri: "4 days", searchRequirements: ["Risk databases", "Industry reports", "Regulatory frameworks", "Adverse media", "Financial data"], reviewChecklist: ["Risk factors identified", "Impact assessment complete", "Mitigation recommendations provided", "Risk rating assigned", "Report complete"] },

  // ─── Risk Assessment (legacy category) ─────────────────────────────────
  { name: "ERA - Event Risk Assessment", subCategory: "Event Risk", serviceType: "RA", estimatedDays: 5, searchRequirements: ["Event venue data", "Local security reports", "Protest activity", "Weather forecasts", "Travel advisories", "Historical incident data"], reviewChecklist: ["Venue risk assessed", "Security recommendations provided", "Emergency procedures documented", "Stakeholder briefing prepared"] },
  { name: "ORP - Online Risk Profile", subCategory: "Online Risk", serviceType: "ORP", estimatedDays: 7, searchRequirements: ["Social media platforms", "Data broker sites", "Public records", "Domain registrations", "Image reverse search"], reviewChecklist: ["Social accounts identified", "PII exposure mapped", "Threat assessment complete", "Recommendations drafted"] },
  { name: "TRA - Travel Risk Assessment", subCategory: "Travel Risk", serviceType: "RA", estimatedDays: 3, searchRequirements: ["Travel advisories", "Security reports", "Political stability indices", "Crime statistics", "Health advisories"], reviewChecklist: ["Destination risk assessed", "Security recommendations provided", "Health risks documented", "Emergency contacts listed"] },

  // ─── Training ──────────────────────────────────────────────────────────
  { name: "New Hire Training", subCategory: "Onboarding", serviceType: "AdHoc", estimatedDays: 5, slaNormalPri: "5 days", slaHiPri: "3 days", searchRequirements: ["Training materials", "SOPs", "Platform access guides", "Tool documentation"], reviewChecklist: ["Training modules completed", "Platform access verified", "SOPs reviewed", "Assessment passed", "Mentor assigned"] },
  { name: "Training", subCategory: "Ongoing", serviceType: "AdHoc", estimatedDays: 3, slaNormalPri: "3 days", slaHiPri: "2 days", searchRequirements: ["Training materials", "Updated SOPs", "New tool documentation"], reviewChecklist: ["Training completed", "Knowledge assessed", "Feedback collected"] },

  // ─── Location/Incident Monitor ─────────────────────────────────────────
  { name: "Location / Incident Monitor", subCategory: "Location", serviceType: "LocationMonitor", estimatedDays: 1, searchRequirements: ["Location data feeds", "Security alerts", "Local news", "Weather services", "Traffic data"], reviewChecklist: ["Location status monitored", "Incidents documented", "Alerts triaged", "Stakeholders notified"] },
  { name: "Subject Monitoring — Corporate", subCategory: "Corporate", serviceType: "Monitoring", estimatedDays: 1, searchRequirements: ["Company registries", "News feeds", "Sanctions updates", "Regulatory filings", "Adverse media"], reviewChecklist: ["Entity monitored", "Changes documented", "Sanctions re-screened", "Report updated"] },
  { name: "Subject Monitoring — Individual", subCategory: "Individual", serviceType: "Monitoring", estimatedDays: 1, searchRequirements: ["PEP databases", "Sanctions lists", "Adverse media", "Social media", "Court records"], reviewChecklist: ["Subject monitored", "PEP status checked", "Sanctions re-screened", "Changes documented"] },
];

export async function fillLegacyTemplates() {
  let updated = 0;
  let skipped = 0;
  for (const fill of LEGACY_FILLS) {
    try {
      // Build SET clause dynamically based on what's provided
      const sets: string[] = [];
      const params: any[] = [];

      if (fill.subCategory) { sets.push("subCategory = ?"); params.push(fill.subCategory); }
      if (fill.serviceType) { sets.push("serviceType = ?"); params.push(fill.serviceType); }
      if (fill.estimatedDays) { sets.push("estimatedDays = ?"); params.push(fill.estimatedDays); }
      if (fill.slaNormalPri) { sets.push("slaNormalPri = ?"); params.push(fill.slaNormalPri); }
      if (fill.slaHiPri) { sets.push("slaHiPri = ?"); params.push(fill.slaHiPri); }
      if (fill.defaultPhc) { sets.push("defaultPhc = ?"); params.push(fill.defaultPhc); }
      if (fill.reviewPhc) { sets.push("reviewPhc = ?"); params.push(fill.reviewPhc); }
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
      logger.error({ err: e?.message }, `[LegacyFill] Error updating "${fill.name}":`);
    }
  }
  logger.info(`[LegacyFill] Complete — ${updated} updated, ${skipped} skipped (${LEGACY_FILLS.length} total)`);
}
