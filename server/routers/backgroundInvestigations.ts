/**
 * Background Investigations Router
 * PI work for court cases, insurance fraud, employment screening, asset tracing, etc.
 * Full CRUD + AI investigation plan + search templates + stats + billing
 */
import { z } from "zod";
import { router, protectedProcedure, adminProcedure } from "../_core/trpc";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { invokeLLM } from "../_core/llm";

const CASE_TYPES = [
  "Court Investigation", "Insurance Fraud", "Employment Background",
  "Asset Trace", "Missing Person", "Witness Location",
  "Surveillance", "Skip Trace", "Tenant Screening", "Other"
] as const;

const STATUSES = [
  "intake", "research", "field_work", "analysis",
  "report_drafting", "review", "delivered", "closed"
] as const;

const PRIORITIES = ["Routine", "Urgent", "Rush"] as const;
const SEVERITIES = ["Low", "Medium", "High", "Critical"] as const;
const CLIENT_TYPES = [
  "Law Firm", "Insurance Company", "Corporation",
  "Private Individual", "Government Agency", "Other"
] as const;
const BILLING_STATUSES = ["unbilled", "invoiced", "paid"] as const;

export const backgroundInvestigationsRouter = router({
  list: protectedProcedure
    .input(z.object({
      search: z.string().max(500).optional(),
      status: z.string().max(64).optional(),
      caseType: z.string().max(128).optional(),
      clientType: z.string().max(128).optional(),
      priority: z.string().max(64).optional(),
    }).optional())
    .query(async ({ input, ctx }) => {
      const tenantId = ctx.user.tenantId ?? 1;
      let sql = "SELECT * FROM background_investigations WHERE deletedAt IS NULL AND tenantId = ?";
      const params: any[] = [tenantId];
      if (input?.search) {
        sql += " AND (title LIKE ? OR caseRef LIKE ? OR subjectName LIKE ? OR clientName LIKE ?)";
        params.push(`%${input.search}%`, `%${input.search}%`, `%${input.search}%`, `%${input.search}%`);
      }
      if (input?.status) { sql += " AND status = ?"; params.push(input.status); }
      if (input?.caseType) { sql += " AND caseType = ?"; params.push(input.caseType); }
      if (input?.clientType) { sql += " AND clientType = ?"; params.push(input.clientType); }
      if (input?.priority) { sql += " AND priority = ?"; params.push(input.priority); }
      sql += " ORDER BY createdAt DESC LIMIT 200";
      return rawQuery(sql, params);
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const tenantId = ctx.user.tenantId ?? 1;
      const rows = await rawQuery<any>("SELECT * FROM background_investigations WHERE id = ? AND deletedAt IS NULL AND tenantId = ?", [input.id, tenantId]);
      return rows[0] ?? null;
    }),

  save: adminProcedure
    .input(z.object({
      id: z.number().optional(),
      title: z.string().min(1).max(512),
      caseType: z.enum(CASE_TYPES),
      severity: z.enum(SEVERITIES).optional(),
      status: z.enum(STATUSES).optional(),
      priority: z.enum(PRIORITIES).optional(),
      clientName: z.string().optional(),
      clientType: z.enum(CLIENT_TYPES).optional(),
      clientRef: z.string().optional(),
      clientContact: z.string().optional(),
      clientEmail: z.string().optional(),
      subjectName: z.string().optional(),
      subjectDob: z.string().optional(),
      subjectAddress: z.string().optional(),
      subjectPhone: z.string().optional(),
      subjectEmployer: z.string().optional(),
      subjectNotes: z.string().optional(),
      caseDescription: z.string().optional(),
      courtName: z.string().optional(),
      courtCaseNumber: z.string().optional(),
      insurancePolicyNumber: z.string().optional(),
      claimAmount: z.string().optional(),
      jurisdiction: z.string().optional(),
      whoInvolved: z.string().optional(),
      whatHappened: z.string().optional(),
      whenOccurred: z.string().optional(),
      whereOccurred: z.string().optional(),
      whyMotivation: z.string().optional(),
      searchesCompleted: z.string().optional(),
      evidenceLog: z.string().optional(),
      interviewNotes: z.string().optional(),
      surveillanceLog: z.string().optional(),
      findings: z.string().optional(),
      conclusion: z.string().optional(),
      recommendations: z.string().optional(),
      assignedInvestigator: z.string().optional(),
      assignedDate: z.string().optional(),
      dueDate: z.string().optional(),
      deliveredDate: z.string().optional(),
      closedDate: z.string().optional(),
      hoursWorked: z.number().optional(),
      hourlyRate: z.number().optional(),
      expenses: z.number().optional(),
      totalBilled: z.number().optional(),
      billingStatus: z.enum(BILLING_STATUSES).optional(),
      gdprApplicable: z.boolean().optional(),
      retentionDate: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, ...data } = input;
      if (id) {
        const setClauses: string[] = [];
        const params: any[] = [];
        // Whitelist of allowed column names for defense-in-depth
        const ALLOWED_COLUMNS = new Set([
          "title","caseType","severity","status","priority","clientName","clientType","clientRef","clientContact","clientEmail",
          "subjectName","subjectDob","subjectAddress","subjectPhone","subjectEmployer","subjectNotes",
          "caseDescription","courtName","courtCaseNumber","insurancePolicyNumber","claimAmount","jurisdiction",
          "whoInvolved","whatHappened","whenOccurred","whereOccurred","whyMotivation",
          "searchesCompleted","evidenceLog","interviewNotes","surveillanceLog","findings","conclusion","recommendations",
          "assignedInvestigator","assignedDate","dueDate","deliveredDate","closedDate",
          "hoursWorked","hourlyRate","expenses","totalBilled","billingStatus","gdprApplicable","retentionDate",
        ]);
        for (const [key, value] of Object.entries(data)) {
          if (value !== undefined && ALLOWED_COLUMNS.has(key)) {
            setClauses.push(`${key} = ?`);
            params.push(value);
          }
        }
        if (setClauses.length > 0) {
          setClauses.push("updatedAt = NOW()");
          params.push(id);
          params.push(ctx.user.tenantId ?? 1);
          await rawExecute(`UPDATE background_investigations SET ${setClauses.join(", ")} WHERE id = ? AND tenantId = ?`, params);
        }
        return { id };
      }
      // Generate case ref: BGI-YYYYMMDD-XXXX
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const { randomBytes } = await import('crypto');
      const rand = randomBytes(3).toString('hex').toUpperCase().slice(0, 4);
      const caseRef = `BGI-${dateStr}-${rand}`;
      const createdBy = ctx.user?.name || ctx.user?.openId || "system";
      const result = await rawExecute(
        `INSERT INTO background_investigations (caseRef, title, caseType, severity, status, priority,
          clientName, clientType, clientRef, clientContact, clientEmail,
          subjectName, subjectDob, subjectAddress, subjectPhone, subjectEmployer, subjectNotes,
          caseDescription, courtName, courtCaseNumber, insurancePolicyNumber, claimAmount, jurisdiction,
          assignedInvestigator, assignedDate, dueDate, hoursWorked, hourlyRate, expenses,
          gdprApplicable, createdBy, tenantId)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          caseRef, data.title, data.caseType, data.severity || "Medium",
          data.status || "intake", data.priority || "Routine",
          data.clientName || null, data.clientType || null,
          data.clientRef || null, data.clientContact || null, data.clientEmail || null,
          data.subjectName || null, data.subjectDob || null, data.subjectAddress || null,
          data.subjectPhone || null, data.subjectEmployer || null, data.subjectNotes || null,
          data.caseDescription || null, data.courtName || null, data.courtCaseNumber || null,
          data.insurancePolicyNumber || null, data.claimAmount || null, data.jurisdiction || null,
          data.assignedInvestigator || null, data.assignedDate || null, data.dueDate || null,
          data.hoursWorked ?? 0, data.hourlyRate ?? 0, data.expenses ?? 0,
          data.gdprApplicable ?? false, createdBy, ctx.user.tenantId ?? 1,
        ]
      );
      return { id: result.insertId, caseRef };
    }),

  delete: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const tenantId = ctx.user.tenantId ?? 1;
      await rawExecute("UPDATE background_investigations SET deletedAt = NOW() WHERE id = ? AND tenantId = ?", [input.id, tenantId]);
      return { success: true };
    }),

  generatePlan: adminProcedure
    .input(z.object({
      title: z.string(),
      caseType: z.string(),
      subjectName: z.string().optional(),
      caseDescription: z.string().optional(),
      jurisdiction: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const response = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a senior private investigator with 20+ years of experience in background investigations, court investigations, and insurance fraud cases. Generate a structured investigation plan. Include:
1. Immediate Research Steps (database searches, public records)
2. Open Source Intelligence (OSINT) Strategy
3. Field Investigation Plan (if applicable)
4. Interview Strategy
5. Surveillance Plan (if applicable)
6. Document Collection Checklist
7. Evidence Preservation Steps
8. Report & Delivery Timeline
9. Legal Considerations & Compliance Notes

Be specific, actionable, and reference industry best practices. Consider jurisdiction-specific requirements.`
          },
          {
            role: "user",
            content: `Investigation: ${input.title}
Type: ${input.caseType}
Subject: ${input.subjectName || "Not specified"}
Jurisdiction: ${input.jurisdiction || "Not specified"}
Description: ${input.caseDescription || "Not yet documented"}`
          }
        ],
      });
      return {
        investigationPlan: response.choices?.[0]?.message?.content || "Unable to generate plan. Please try again.",
      };
    }),

  generateFindings: adminProcedure
    .input(z.object({
      title: z.string(),
      caseType: z.string(),
      whoInvolved: z.string().optional(),
      whatHappened: z.string().optional(),
      whereOccurred: z.string().optional(),
      evidenceLog: z.string().optional(),
      interviewNotes: z.string().optional(),
      searchesCompleted: z.string().optional(),
      surveillanceLog: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const response = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a senior private investigator. Based on the investigation data provided, generate a professional findings report suitable for court submission or insurance claim review. Include:
1. Executive Summary
2. Key Findings (factual, evidence-based)
3. Subject Analysis
4. Evidence Assessment
5. Conclusion
6. Recommendations
7. Limitations & Caveats

Write in a professional, objective tone. Distinguish between facts and opinions. Reference specific evidence items.`
          },
          {
            role: "user",
            content: `Case: ${input.title} (${input.caseType})
Who: ${input.whoInvolved || "N/A"}
What: ${input.whatHappened || "N/A"}
Where: ${input.whereOccurred || "N/A"}
Evidence: ${input.evidenceLog || "N/A"}
Interviews: ${input.interviewNotes || "N/A"}
Searches Completed: ${input.searchesCompleted || "N/A"}
Surveillance: ${input.surveillanceLog || "N/A"}`
          }
        ],
      });
      const content = response.choices?.[0]?.message?.content || "";
      return { findings: content };
    }),

  getStats: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId ?? 1;
    const stats = await rawQuery(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status NOT IN ('delivered','closed') THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) as delivered,
        SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) as closed,
        COALESCE(SUM(hoursWorked),0) as totalHours,
        COALESCE(SUM(totalBilled),0) as totalBilled,
        COALESCE(SUM(expenses),0) as totalExpenses
      FROM background_investigations WHERE deletedAt IS NULL AND tenantId = ?
    `, [tenantId]);
    const byType = await rawQuery(`
      SELECT caseType, COUNT(*) as count
      FROM background_investigations WHERE deletedAt IS NULL AND tenantId = ? GROUP BY caseType ORDER BY count DESC
    `, [tenantId]);
    const byClient = await rawQuery(`
      SELECT clientType, COUNT(*) as count
      FROM background_investigations WHERE deletedAt IS NULL AND clientType IS NOT NULL AND tenantId = ? GROUP BY clientType ORDER BY count DESC
    `, [tenantId]);
    const byStatus = await rawQuery(`
      SELECT status, COUNT(*) as count
      FROM background_investigations WHERE deletedAt IS NULL AND tenantId = ? GROUP BY status ORDER BY count DESC
    `, [tenantId]);
    return { ...(stats[0] || {}), byType, byClient, byStatus };
  }),

  // Pre-built search templates for background investigations
  getSearchTemplates: protectedProcedure.query(async () => {
    return [
      {
        id: "court-records",
        name: "Court Records & Legal Filings",
        description: "Search court records, legal filings, judgments, and case law",
        searches: [
          { label: "PACER (US Federal Courts)", url: "https://pacer.uscourts.gov/" },
          { label: "CourtListener", url: "https://www.courtlistener.com/?q=" },
          { label: "Google Scholar (Case Law)", url: "https://scholar.google.com/scholar?q=" },
          { label: "UK Courts & Tribunals", url: "https://www.gov.uk/search/all?keywords=" },
          { label: "State Court Search", url: "https://www.google.com/search?q=court+records+" },
        ],
      },
      {
        id: "company-registry",
        name: "Company & Business Registry",
        description: "Verify company registrations, directors, and corporate filings",
        searches: [
          { label: "OpenCorporates", url: "https://opencorporates.com/companies?q=" },
          { label: "Companies House (UK)", url: "https://find-and-update.company-information.service.gov.uk/search?q=" },
          { label: "SEC EDGAR (US)", url: "https://www.sec.gov/cgi-bin/browse-edgar?company=" },
          { label: "D&B Business", url: "https://www.dnb.com/business-directory/company-search.html?term=" },
          { label: "LinkedIn Company", url: "https://www.linkedin.com/search/results/companies/?keywords=" },
        ],
      },
      {
        id: "social-media",
        name: "Social Media & Digital Footprint",
        description: "Search social media profiles, online presence, and digital footprint",
        searches: [
          { label: "Google (Person)", url: "https://www.google.com/search?q=" },
          { label: "LinkedIn People", url: "https://www.linkedin.com/search/results/people/?keywords=" },
          { label: "Facebook", url: "https://www.facebook.com/search/top/?q=" },
          { label: "Instagram", url: "https://www.google.com/search?q=site:instagram.com+" },
          { label: "X / Twitter", url: "https://x.com/search?q=" },
          { label: "TikTok", url: "https://www.google.com/search?q=site:tiktok.com+" },
        ],
      },
      {
        id: "property-assets",
        name: "Property & Asset Records",
        description: "Search property ownership, land registry, and asset records",
        searches: [
          { label: "UK Land Registry", url: "https://www.gov.uk/search-property-information-land-registry" },
          { label: "Zillow (US Property)", url: "https://www.zillow.com/homes/" },
          { label: "Google Maps (Address)", url: "https://www.google.com/maps/search/" },
          { label: "Property Records", url: "https://www.google.com/search?q=property+records+" },
          { label: "Vehicle Registration", url: "https://www.google.com/search?q=vehicle+registration+check+" },
        ],
      },
      {
        id: "criminal-records",
        name: "Criminal Records & Watchlists",
        description: "Search criminal databases, sex offender registries, and sanctions lists",
        searches: [
          { label: "OFAC Sanctions", url: "https://sanctionssearch.ofac.treas.gov/" },
          { label: "Interpol Notices", url: "https://www.interpol.int/How-we-work/Notices/View-Red-Notices" },
          { label: "FBI Most Wanted", url: "https://www.fbi.gov/wanted" },
          { label: "UK Police Search", url: "https://www.police.uk/" },
          { label: "Sex Offender Registry", url: "https://www.nsopw.gov/search-public-sex-offender-registries" },
        ],
      },
      {
        id: "insurance-claims",
        name: "Insurance & Claims Investigation",
        description: "Research insurance claims history, fraud indicators, and medical records",
        searches: [
          { label: "NICB VINCheck", url: "https://www.nicb.org/vincheck?vin=" },
          { label: "Google News (Claims)", url: "https://news.google.com/search?q=insurance+fraud+" },
          { label: "Better Business Bureau", url: "https://www.bbb.org/search?find_text=" },
          { label: "Yelp Reviews", url: "https://www.yelp.com/search?find_desc=" },
          { label: "GoFundMe (Subject)", url: "https://www.gofundme.com/s?q=" },
        ],
      },
      {
        id: "employment-education",
        name: "Employment & Education Verification",
        description: "Verify employment history, qualifications, and professional licenses",
        searches: [
          { label: "LinkedIn Profile", url: "https://www.linkedin.com/search/results/people/?keywords=" },
          { label: "Professional License", url: "https://www.google.com/search?q=professional+license+verification+" },
          { label: "University Verification", url: "https://www.google.com/search?q=degree+verification+" },
          { label: "Glassdoor", url: "https://www.glassdoor.com/Search/results.htm?keyword=" },
          { label: "Indeed Resume", url: "https://www.google.com/search?q=site:indeed.com+" },
        ],
      },
      {
        id: "skip-trace",
        name: "Skip Trace & Person Location",
        description: "Locate individuals, find current addresses, and trace movements",
        searches: [
          { label: "Whitepages", url: "https://www.whitepages.com/name/" },
          { label: "192.com (UK)", url: "https://www.192.com/people/search/?name=" },
          { label: "TruePeopleSearch", url: "https://www.truepeoplesearch.com/results?name=" },
          { label: "Pipl", url: "https://pipl.com/search/?q=" },
          { label: "Google (Address)", url: "https://www.google.com/search?q=" },
        ],
      },
    ];
  }),

  // Enums for frontend dropdowns
  getEnums: protectedProcedure.query(async () => {
    return {
      caseTypes: [...CASE_TYPES],
      statuses: [...STATUSES],
      priorities: [...PRIORITIES],
      severities: [...SEVERITIES],
      clientTypes: [...CLIENT_TYPES],
      billingStatuses: [...BILLING_STATUSES],
    };
  }),
});
