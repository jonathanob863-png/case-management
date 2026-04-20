/**
 * Migration: Fill the final 16 legacy templates with missing data.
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
  // ─── Admin ─────────────────────────────────────────────────────────────
  { name: "Badge Request", subCategory: "Access Control", serviceType: "Admin", estimatedDays: 1, slaNormalPri: "1 day", slaHiPri: "4 hours", searchRequirements: ["Identity verification", "Access request form", "Manager approval"], reviewChecklist: ["Identity verified", "Approval obtained", "Badge issued", "Access log updated"] },
  { name: "Internal Tasks", subCategory: "Internal Tasks", serviceType: "Admin", estimatedDays: 3, slaNormalPri: "3 days", slaHiPri: "1 day", searchRequirements: ["System records", "Task assignment data", "Priority queue"], reviewChecklist: ["Task scope confirmed", "Work completed", "Quality check done", "Status updated"] },
  { name: "Internal Record Check", subCategory: "Records", serviceType: "Admin", estimatedDays: 1, slaNormalPri: "1 day", slaHiPri: "4 hours", searchRequirements: ["Internal databases", "Previous case records", "Client records"], reviewChecklist: ["Records searched", "Matches documented", "Results reported"] },
  { name: "Meeting", subCategory: "Scheduling", serviceType: "Admin", estimatedDays: 1, slaNormalPri: "1 day", slaHiPri: "Same day", searchRequirements: ["Calendar availability", "Meeting agenda", "Attendee list"], reviewChecklist: ["Agenda prepared", "Attendees confirmed", "Notes documented", "Action items assigned"] },
  { name: "Product Review Sync", subCategory: "Product Review", serviceType: "Admin", estimatedDays: 1, slaNormalPri: "1 day", slaHiPri: "Same day", searchRequirements: ["Product metrics", "Quality reports", "Team feedback"], reviewChecklist: ["Metrics reviewed", "Issues identified", "Action items assigned", "Follow-up scheduled"] },
  { name: "Projects", subCategory: "Project Management", serviceType: "Admin", estimatedDays: 5, slaNormalPri: "5 days", slaHiPri: "3 days", searchRequirements: ["Project brief", "Resource allocation", "Timeline requirements"], reviewChecklist: ["Scope defined", "Resources assigned", "Timeline set", "Milestones tracked"] },
  { name: "Weekly Admin Time", subCategory: "Admin Time", serviceType: "Admin", estimatedDays: 1, slaNormalPri: "Weekly", slaHiPri: "Weekly", searchRequirements: ["Admin task queue", "Email backlog", "System updates"], reviewChecklist: ["Admin tasks completed", "Emails processed", "Systems updated", "Time logged"] },

  // ─── Compliance (additional) ───────────────────────────────────────────
  { name: "GDPR — DSAR Response", subCategory: "DSAR", serviceType: "GDPR", searchRequirements: ["Data subject records", "Processing logs", "Third-party processors", "Consent records", "Data retention policies"], reviewChecklist: ["Data subject identified", "All data located", "Response drafted", "Redactions applied", "Deadline tracked"] },
  { name: "GDPR — Data Erasure", subCategory: "Data Erasure", serviceType: "GDPR", searchRequirements: ["Data subject records", "System inventories", "Backup schedules", "Third-party processor records"], reviewChecklist: ["All systems identified", "Erasure executed", "Third parties notified", "Confirmation documented", "Exceptions noted"] },
  { name: "PII Removal Follow Up", subCategory: "PII Removal", serviceType: "GDPR", estimatedDays: 3, slaNormalPri: "3 days", slaHiPri: "1 day", searchRequirements: ["Previous PII removal records", "Data broker sites", "Search engine results", "Social media"], reviewChecklist: ["Previous removals verified", "Remaining exposure checked", "Follow-up requests sent", "Status documented"] },
  { name: "PII Removal [AdHoc]", subCategory: "PII Removal", serviceType: "GDPR", estimatedDays: 5, slaNormalPri: "5 days", slaHiPri: "3 days", searchRequirements: ["Data broker sites", "Search engine results", "Social media", "Public records", "Dark web monitoring"], reviewChecklist: ["PII exposure mapped", "Removal requests submitted", "Confirmation received", "Residual exposure documented"] },

  // ─── Crypto ────────────────────────────────────────────────────────────
  { name: "Crypto Investigation", subCategory: "General", serviceType: "Crypto", estimatedDays: 10, slaNormalPri: "10 days", slaHiPri: "5 days", searchRequirements: ["Blockchain explorers", "Chainalysis/Elliptic", "Exchange databases", "OSINT tools", "Dark web monitoring", "Smart contract auditors"], reviewChecklist: ["Wallet clusters identified", "Transaction flow mapped", "Exchange touchpoints documented", "Risk indicators flagged", "Report complete"] },

  // ─── Due Diligence (additional) ─────────────────────────────────────────────────
  { name: "DDRS Affiliations", subCategory: "Affiliations", serviceType: "DDRS", estimatedDays: 5, slaNormalPri: "5 days", slaHiPri: "3 days", searchRequirements: ["Company registries", "Board memberships", "Professional associations", "Sanctions lists", "Adverse media", "PEP databases"], reviewChecklist: ["Affiliations identified", "Board memberships verified", "Sanctions screened", "Adverse media reviewed", "Risk rating assigned"] },
  { name: "DDRS Affiliations Report Review", subCategory: "QC Review", serviceType: "DDRS", estimatedDays: 2, slaNormalPri: "2 days", slaHiPri: "1 day", searchRequirements: ["Original affiliations report", "Updated databases"], reviewChecklist: ["Report accuracy verified", "Affiliations validated", "Risk rating confirmed"] },
  { name: "DDRS Entity", subCategory: "Entity", serviceType: "DDRS", estimatedDays: 5, slaNormalPri: "5 days", slaHiPri: "3 days", searchRequirements: ["Company registries", "UBO databases", "Sanctions lists", "Adverse media", "Litigation databases", "Regulatory filings"], reviewChecklist: ["Entity verified", "UBO chain confirmed", "Sanctions screening complete", "Adverse media reviewed", "Risk rating assigned"] },
  { name: "DDRS Entity Review", subCategory: "QC Review", serviceType: "DDRS", estimatedDays: 2, slaNormalPri: "2 days", slaHiPri: "1 day", searchRequirements: ["Original entity DDRS report", "Updated sanctions lists"], reviewChecklist: ["Report accuracy verified", "Entity details confirmed", "Risk rating validated"] },
];

export async function fillLegacyTemplates3() {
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
      logger.error({ err: e?.message }, `[LegacyFill3] Error updating "${fill.name}":`);
    }
  }
  logger.info(`[LegacyFill3] Complete — ${updated} updated, ${skipped} skipped (${FILLS.length} total)`);
}
