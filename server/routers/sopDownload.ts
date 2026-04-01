import { router, protectedProcedure } from "../_core/trpc";
import { z } from "zod";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Map of dashboard keys to their SOP document filenames
const SOP_DOCS: Record<string, { filename: string; title: string }> = {
  "case-management": { filename: "case-management.md", title: "Case Management SOP" },
  "razor-intelligence": { filename: "razor-intelligence.md", title: "RAZOR Intelligence SOP" },
  "monitoring-searches": { filename: "monitoring-searches.md", title: "Monitoring Searches SOP" },
  "sop-bot": { filename: "sop-bot.md", title: "SOP BOT Working Instructions" },
  "scorecard": { filename: "scorecard.md", title: "Scorecard Dashboard SOP" },
  "reports-dashboard": { filename: "reports-dashboard.md", title: "Reports Dashboard SOP" },
  "iso-audit-tracker": { filename: "iso-audit-tracker.md", title: "ISO Audit Tracker SOP" },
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
      if (!doc) throw new Error("SOP document not found");
      const filePath = path.join(SOP_DOCS_DIR, doc.filename);
      if (!fs.existsSync(filePath)) throw new Error("SOP file not found on server");
      const content = fs.readFileSync(filePath, "utf-8");
      return { key: input.key, title: doc.title, content, filename: doc.filename };
    }),
});
