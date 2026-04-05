import { router, protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Map of dashboard keys to their SOP document filenames
const SOP_DOCS: Record<string, { filename: string; title: string }> = {
  // Platform guides
  "triveracore-user-guide": { filename: "triveracore-user-guide.md", title: "Team Operations Portal Platform User Guide" },
  // Core tools
  "case-management": { filename: "case-management.md", title: "Case Management SOP" },
  "razor-intelligence": { filename: "razor-intelligence.md", title: "RAZOR Intelligence SOP" },
  "monitoring-searches": { filename: "monitoring-searches.md", title: "Monitoring Searches SOP" },
  "sop-bot": { filename: "sop-bot.md", title: "SOP BOT Working Instructions" },
  // Analytics & reporting
  "scorecard": { filename: "scorecard.md", title: "Scorecard Dashboard SOP" },
  "reports-dashboard": { filename: "reports-dashboard.md", title: "Reports Dashboard SOP" },
  "automated-reports": { filename: "automated-reports.md", title: "Automated Report Builder SOP" },
  "hours-capacity": { filename: "hours-capacity.md", title: "Hours Capacity Management SOP" },
  // Compliance
  "iso-audit-tracker": { filename: "iso-audit-tracker.md", title: "ISO Audit Tracker SOP" },
  // Requests & integrations
  "service-requests": { filename: "service-requests.md", title: "Service Request Portal SOP" },
  "analyst-workflow": { filename: "analyst-workflow.md", title: "Analyst Workflow SOP" },
  "manager-approval-process": { filename: "manager-approval-process.md", title: "Manager Approval Process SOP" },
  "workspace-integrations": { filename: "workspace-integrations.md", title: "Workspace Integrations SOP" },
  // Case workflow SOPs
  "analyst-queue": { filename: "analyst-queue.md", title: "Analyst Queue SOP" },
  "search-builder": { filename: "search-builder.md", title: "Search Builder SOP" },
  "report-templates": { filename: "report-templates.md", title: "Report Template Engine SOP" },
  "review-workflow": { filename: "review-workflow.md", title: "Review Workflow SOP" },
  "cost-scorecard": { filename: "cost-scorecard.md", title: "Cost ScoreCard Dashboard SOP" },
  "bulk-team-upload": { filename: "bulk-team-upload.md", title: "Bulk Team Upload SOP" },
  "supply-chain-investigations": { filename: "supply-chain-investigations.md", title: "Supply Chain & Cargo Theft Investigations SOP" },
  // Report type SOPs
  "report-orp": { filename: "report-orp.md", title: "ORP Report SOP" },
  "report-ddrs": { filename: "report-ddrs.md", title: "DDRS Report SOP" },
  "report-ir": { filename: "report-ir.md", title: "Investigation Report SOP" },
  "report-ra": { filename: "report-ra.md", title: "Risk Assessment Report SOP" },
  "report-fcr": { filename: "report-fcr.md", title: "Financial Crime Report SOP" },
  "report-cr": { filename: "report-cr.md", title: "Compliance Report SOP" },
  // Other SOPs
  "country-risk-register": { filename: "country-risk-register.md", title: "Country Risk Register SOP" },
  "entity-register": { filename: "entity-register.md", title: "Entity Register SOP" },
  "periodic-reviews": { filename: "periodic-reviews.md", title: "Periodic Reviews SOP" },
  "stakeholder-portal": { filename: "stakeholder-portal.md", title: "Stakeholder Portal SOP" },
};

const SOP_DOCS_DIR = path.resolve(__dirname, "../sop-docs");

export const sopDownloadRouter = router({
  list: protectedProcedure.query(() => {
    return Object.entries(SOP_DOCS).map(([key, meta]) => ({
      key,
      title: meta.title,
      filename: meta.filename,
    }));
  }),

  getContent: protectedProcedure
    .input(z.object({ key: z.string() }))
    .query(({ input }) => {
      const doc = SOP_DOCS[input.key];
      if (!doc) throw new TRPCError({ code: "NOT_FOUND", message: "SOP document not found" });
      const filePath = path.join(SOP_DOCS_DIR, doc.filename);
      if (!fs.existsSync(filePath)) throw new TRPCError({ code: "NOT_FOUND", message: "SOP file not found on server" });
      const content = fs.readFileSync(filePath, "utf-8");
      return { key: input.key, title: doc.title, content, filename: doc.filename };
    }),
});
