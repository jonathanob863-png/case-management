/**
 * Supply Chain / Cargo Theft Investigations Router
 * Full CRUD + AI investigation plan generation + stats + search templates
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { invokeLLM } from "../_core/llm";

const INCIDENT_TYPES = [
  "Cargo Theft", "Warehouse Theft", "Freight Fraud",
  "Supply Chain Disruption", "Counterfeit Goods",
  "Diversion / Misrouting", "Internal Theft",
  "Organised Crime", "Hijacking", "Pilferage", "Other"
] as const;

const STATUSES = [
  "reported", "initial_assessment", "active_investigation",
  "recovery_in_progress", "evidence_review", "closed", "referred_to_law_enforcement"
] as const;

// Regions are now dynamic — no hardcoded list
const SEVERITIES = ["Low", "Medium", "High", "Critical"] as const;

export const supplyChainRouter = router({
  list: protectedProcedure
    .input(z.object({
      status: z.string().optional(),
      region: z.string().optional(),
      incidentType: z.string().optional(),
    }).optional())
    .query(async ({ input }) => {
      let sql = "SELECT * FROM supply_chain_investigations WHERE 1=1";
      const params: any[] = [];
      if (input?.status) { sql += " AND status = ?"; params.push(input.status); }
      if (input?.region) { sql += " AND region = ?"; params.push(input.region); }
      if (input?.incidentType) { sql += " AND incidentType = ?"; params.push(input.incidentType); }
      sql += " ORDER BY createdAt DESC";
      return rawQuery(sql, params);
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery("SELECT * FROM supply_chain_investigations WHERE id = ?", [input.id]);
      return rows[0] ?? null;
    }),

  save: protectedProcedure
    .input(z.object({
      id: z.number().optional(),
      caseRef: z.string().optional(),
      title: z.string(),
      incidentType: z.enum(INCIDENT_TYPES),
      severity: z.enum(SEVERITIES).optional(),
      status: z.enum(STATUSES).optional(),
      region: z.string().max(64).optional(),
      incidentDate: z.string().optional(),
      reportedDate: z.string().optional(),
      incidentLocation: z.string().optional(),
      routeOrigin: z.string().optional(),
      routeDestination: z.string().optional(),
      carrierName: z.string().optional(),
      trackingNumbers: z.string().optional(),
      goodsDescription: z.string().optional(),
      estimatedValue: z.string().optional(),
      actualLoss: z.string().optional(),
      recoveredValue: z.string().optional(),
      insuranceClaim: z.string().optional(),
      currency: z.string().optional(),
      assignedAnalyst: z.string().optional(),
      assignedDate: z.string().optional(),
      targetCompletionDate: z.string().optional(),
      closedDate: z.string().optional(),
      whoInvolved: z.string().optional(),
      whatHappened: z.string().optional(),
      whenOccurred: z.string().optional(),
      whereOccurred: z.string().optional(),
      whyMotivation: z.string().optional(),
      evidenceLog: z.string().optional(),
      chainOfCustody: z.string().optional(),
      interviewNotes: z.string().optional(),
      findings: z.string().optional(),
      conclusion: z.string().optional(),
      recommendations: z.string().optional(),
      lawEnforcementRef: z.string().optional(),
      policeReportNumber: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, ...data } = input;
      if (id) {
        const setClauses: string[] = [];
        const params: any[] = [];
        for (const [key, value] of Object.entries(data)) {
          if (value !== undefined) {
            setClauses.push(`${key} = ?`);
            params.push(value);
          }
        }
        if (setClauses.length > 0) {
          params.push(id);
          await rawExecute(`UPDATE supply_chain_investigations SET ${setClauses.join(", ")} WHERE id = ?`, params);
        }
        return { id };
      }
      // Generate case ref: SC-YYYYMMDD-XXXX
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
      const caseRef = `SC-${dateStr}-${rand}`;
      const createdBy = ctx.user?.name || ctx.user?.openId || "system";
      const result = await rawExecute(
        `INSERT INTO supply_chain_investigations (caseRef, title, incidentType, severity, status, region,
          incidentDate, reportedDate, incidentLocation, routeOrigin, routeDestination, carrierName,
          trackingNumbers, goodsDescription, estimatedValue, actualLoss, recoveredValue, insuranceClaim,
          currency, assignedAnalyst, assignedDate, targetCompletionDate, createdBy)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          caseRef, data.title, data.incidentType, data.severity || "Medium",
          data.status || "reported", data.region || "",
          data.incidentDate || null, data.reportedDate || null,
          data.incidentLocation || null, data.routeOrigin || null,
          data.routeDestination || null, data.carrierName || null,
          data.trackingNumbers || null, data.goodsDescription || null,
          data.estimatedValue || null, data.actualLoss || null,
          data.recoveredValue || null, data.insuranceClaim || null,
          data.currency || "USD", data.assignedAnalyst || null,
          data.assignedDate || null, data.targetCompletionDate || null,
          createdBy,
        ]
      );
      return { id: result.insertId, caseRef };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute("DELETE FROM supply_chain_investigations WHERE id = ?", [input.id]);
      return { success: true };
    }),

  generatePlan: protectedProcedure
    .input(z.object({
      title: z.string(),
      incidentType: z.string(),
      goodsDescription: z.string().optional(),
      incidentLocation: z.string().optional(),
      routeOrigin: z.string().optional(),
      routeDestination: z.string().optional(),
      whatHappened: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const response = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a senior supply chain security investigator. Generate a structured investigation plan for a cargo theft / supply chain investigation. Include:
1. Immediate Actions (first 24-48 hours)
2. Evidence Collection Plan
3. Interview Strategy
4. OSINT Research Steps
5. Recovery Actions
6. Law Enforcement Coordination
7. Insurance & Documentation
8. Prevention Recommendations

Be specific, actionable, and reference industry best practices (TAPA, CargoNet, FreightWatch).`
          },
          {
            role: "user",
            content: `Investigation: ${input.title}
Type: ${input.incidentType}
Goods: ${input.goodsDescription || "Not specified"}
Location: ${input.incidentLocation || "Not specified"}
Route: ${input.routeOrigin || "?"} → ${input.routeDestination || "?"}
Description: ${input.whatHappened || "Not yet documented"}`
          }
        ],
      });
      return {
        investigationPlan: response.choices?.[0]?.message?.content || "Unable to generate plan. Please try again.",
      };
    }),

  generateFindings: protectedProcedure
    .input(z.object({
      title: z.string(),
      incidentType: z.string(),
      whoInvolved: z.string().optional(),
      whatHappened: z.string().optional(),
      whereOccurred: z.string().optional(),
      evidenceLog: z.string().optional(),
      interviewNotes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const response = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a senior supply chain security investigator. Based on the investigation data provided, generate:
1. Key Findings (factual summary of what was discovered)
2. Root Cause Analysis
3. Loss Assessment
4. Conclusion
5. Recommendations (preventive measures, security improvements)

Write in a professional, evidence-based tone suitable for executive review and insurance claims.`
          },
          {
            role: "user",
            content: `Case: ${input.title} (${input.incidentType})
Who: ${input.whoInvolved || "N/A"}
What: ${input.whatHappened || "N/A"}
Where: ${input.whereOccurred || "N/A"}
Evidence: ${input.evidenceLog || "N/A"}
Interviews: ${input.interviewNotes || "N/A"}`
          }
        ],
      });
      const content = response.choices?.[0]?.message?.content || "";
      return { findings: content };
    }),

  getStats: protectedProcedure.query(async () => {
    const stats = await rawQuery(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status NOT IN ('closed','referred_to_law_enforcement') THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) as closed,
        SUM(CASE WHEN status = 'referred_to_law_enforcement' THEN 1 ELSE 0 END) as referred,
        COALESCE(SUM(CAST(NULLIF(estimatedValue,'') AS DECIMAL(15,2))),0) as totalEstimatedLoss,
        COALESCE(SUM(CAST(NULLIF(recoveredValue,'') AS DECIMAL(15,2))),0) as totalRecovered
      FROM supply_chain_investigations
    `);
    const byRegion = await rawQuery(`
      SELECT region, COUNT(*) as count,
        COALESCE(SUM(CAST(NULLIF(estimatedValue,'') AS DECIMAL(15,2))),0) as totalLoss
      FROM supply_chain_investigations GROUP BY region
    `);
    const byType = await rawQuery(`
      SELECT incidentType, COUNT(*) as count
      FROM supply_chain_investigations GROUP BY incidentType ORDER BY count DESC
    `);
    return { ...(stats[0] || {}), byRegion, byType };
  }),

  // Pre-built search templates for cargo investigations
  getSearchTemplates: protectedProcedure.query(async () => {
    return [
      {
        id: "cargo-tracking",
        name: "Cargo Tracking & Shipment Verification",
        description: "Track shipments across carrier networks and verify delivery chains",
        searches: [
          { label: "Google Maps Route", url: "https://www.google.com/maps/dir/" },
          { label: "Marine Traffic", url: "https://www.marinetraffic.com/en/ais/index/search/all?keyword=" },
          { label: "FlightAware Cargo", url: "https://www.flightaware.com/live/flight/" },
          { label: "Track & Trace", url: "https://www.google.com/search?q=track+shipment+" },
        ],
      },
      {
        id: "carrier-due-diligence",
        name: "Carrier & Freight Broker Due Diligence",
        description: "Verify carrier credentials, authority, and insurance status",
        searches: [
          { label: "FMCSA Carrier Search", url: "https://safer.fmcsa.dot.gov/CompanySnapshot.aspx?searchterm=" },
          { label: "Better Business Bureau", url: "https://www.bbb.org/search?find_text=" },
          { label: "Google Business", url: "https://www.google.com/search?q=freight+carrier+reviews+" },
          { label: "LinkedIn Company", url: "https://www.linkedin.com/search/results/companies/?keywords=" },
          { label: "OpenCorporates", url: "https://opencorporates.com/companies?q=" },
        ],
      },
      {
        id: "theft-pattern-analysis",
        name: "Theft Pattern & Crime Analysis",
        description: "Research theft patterns, hotspots, and criminal networks",
        searches: [
          { label: "CargoNet Reports", url: "https://www.google.com/search?q=cargonet+" },
          { label: "FBI IC3 Search", url: "https://www.ic3.gov/Search?q=" },
          { label: "Google News", url: "https://news.google.com/search?q=cargo+theft+" },
          { label: "Reddit Trucking", url: "https://www.reddit.com/r/Truckers/search/?q=" },
        ],
      },
      {
        id: "warehouse-security",
        name: "Warehouse & Facility Investigation",
        description: "Research warehouse locations, security assessments, and facility records",
        searches: [
          { label: "Google Maps Satellite", url: "https://www.google.com/maps/search/" },
          { label: "Property Records", url: "https://www.google.com/search?q=property+records+warehouse+" },
          { label: "OSHA Inspections", url: "https://www.osha.gov/pls/imis/establishment.search?p_logger=1&establishment=" },
          { label: "TAPA Standards", url: "https://www.google.com/search?q=TAPA+FSR+certification+" },
        ],
      },
      {
        id: "insurance-recovery",
        name: "Insurance & Recovery Investigation",
        description: "Research insurance claims, recovery networks, and stolen goods markets",
        searches: [
          { label: "NICB VINCheck", url: "https://www.nicb.org/vincheck?vin=" },
          { label: "eBay", url: "https://www.ebay.com/sch/i.html?_nkw=" },
          { label: "Facebook Marketplace", url: "https://www.facebook.com/marketplace/search/?query=" },
          { label: "Craigslist", url: "https://www.craigslist.org/search/sss?query=" },
        ],
      },
      {
        id: "supply-chain-risk",
        name: "Supply Chain Risk Assessment",
        description: "Evaluate supply chain vulnerabilities and third-party risks",
        searches: [
          { label: "D&B Company", url: "https://www.dnb.com/business-directory/company-search.html?term=" },
          { label: "OpenCorporates", url: "https://opencorporates.com/companies?q=" },
          { label: "OFAC Sanctions", url: "https://sanctionssearch.ofac.treas.gov/" },
          { label: "World Bank Debarment", url: "https://www.worldbank.org/en/projects-operations/procurement/debarred-firms?search=" },
        ],
      },
    ];
  }),
});
