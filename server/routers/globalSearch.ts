/**
 * Global Search Router — unified search across all platform data sources
 *
 * Searches: Cases, RAZOR entries, SOPs, Reports (IR/DDRS/ORP/RA/FinCrime/Crypto),
 * Service Requests, Entities, Watchlist, HR Investigations, Supply Chain, Background Investigations
 */
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { rawQuery, rawQueryScoped } from "../rawDb";

type SearchResult = {
  id: number | string;
  type: string;
  typeLabel: string;
  title: string;
  subtitle: string;
  status: string | null;
  date: string | null;
  path: string;
  relevance: number;
};

const SEARCH_SOURCES = [
  {
    key: "cases",
    label: "Case",
    sql: `SELECT id, caseRef, title, status, priority, analyst, template, region, createdAt
          FROM cases WHERE (title LIKE ? OR caseRef LIKE ? OR analyst LIKE ? OR notes LIKE ?) LIMIT 10`,
    paramCount: 4,
    map: (r: any): SearchResult => ({
      id: r.id, type: "case", typeLabel: "Case",
      title: `${r.caseRef} — ${r.title || "Untitled"}`,
      subtitle: `${r.template || "General"} · ${r.analyst || "Unassigned"} · ${r.region || ""}`.trim(),
      status: r.status, date: r.createdAt, path: "/cms", relevance: 0,
    }),
  },
  {
    key: "razor",
    label: "RAZOR Entry",
    sql: `SELECT id, title, source, category, severity, status, created_at
          FROM razor_entries WHERE (title LIKE ? OR source LIKE ? OR summary LIKE ? OR category LIKE ?) LIMIT 10`,
    paramCount: 4,
    map: (r: any): SearchResult => ({
      id: r.id, type: "razor", typeLabel: "RAZOR",
      title: r.title || "Untitled Entry",
      subtitle: `${r.source || ""} · ${r.category || ""} · Severity: ${r.severity || "N/A"}`.trim(),
      status: r.status, date: r.created_at, path: "/razor", relevance: 0,
    }),
  },
  {
    key: "sops",
    label: "SOP",
    sql: `SELECT id, title, category, version, owner, updated_at
          FROM sops WHERE deleted_at IS NULL AND (title LIKE ? OR content LIKE ? OR category LIKE ?) LIMIT 10`,
    paramCount: 3,
    map: (r: any): SearchResult => ({
      id: r.id, type: "sop", typeLabel: "SOP",
      title: r.title || "Untitled SOP",
      subtitle: `${r.category || "General"} · v${r.version || "1.0"} · ${r.owner || ""}`.trim(),
      status: null, date: r.updated_at, path: "/sop-bot", relevance: 0,
    }),
  },
  {
    key: "irReports",
    label: "Investigation Report",
    sql: `SELECT id, title, status, analyst, createdAt
          FROM ir_reports WHERE (title LIKE ? OR analyst LIKE ? OR executiveSummary LIKE ?) LIMIT 10`,
    paramCount: 3,
    map: (r: any): SearchResult => ({
      id: r.id, type: "ir_report", typeLabel: "IR Report",
      title: r.title || "Untitled IR", subtitle: `Analyst: ${r.analyst || "N/A"}`,
      status: r.status, date: r.createdAt, path: "/reports/ir", relevance: 0,
    }),
  },
  {
    key: "ddrsReports",
    label: "Due Diligence Report",
    sql: `SELECT id, subjectName, ddrsType, status, analyst, createdAt
          FROM ddrs_reports WHERE (subjectName LIKE ? OR analyst LIKE ? OR execSummary LIKE ?) LIMIT 10`,
    paramCount: 3,
    map: (r: any): SearchResult => {
      const typeLabels: Record<string, string> = { entity: "Entity", individual: "Individual", affiliations: "Affiliations", human_rights: "Human Rights" };
      const dt = r.ddrsType || "entity";
      return {
        id: r.id, type: "ddrs_report", typeLabel: `DDRS — ${typeLabels[dt] || dt}`,
        title: r.subjectName || "Untitled Due Diligence", subtitle: `${typeLabels[dt] || "Entity"} · Analyst: ${r.analyst || "N/A"}`,
        status: r.status, date: r.createdAt, path: `/ddrs-report?id=${r.id}&type=${dt}`, relevance: 0,
      };
    },
  },
  {
    key: "orpProfiles",
    label: "Online Risk Profile",
    sql: `SELECT id, subjectName, status, analyst, createdAt
          FROM orp_profiles WHERE (subjectName LIKE ? OR analyst LIKE ?) LIMIT 10`,
    paramCount: 2,
    map: (r: any): SearchResult => ({
      id: r.id, type: "orp", typeLabel: "ORP",
      title: r.subjectName || "Untitled ORP", subtitle: `Analyst: ${r.analyst || "N/A"}`,
      status: r.status, date: r.createdAt, path: "/reports/orp", relevance: 0,
    }),
  },
  {
    key: "serviceRequests",
    label: "Service Request",
    sql: `SELECT id, requestRef, requestType, subjectName, requesterName, status, priority, createdAt
          FROM service_requests WHERE (requestRef LIKE ? OR subjectName LIKE ? OR requesterName LIKE ? OR sr_title LIKE ?) LIMIT 10`,
    paramCount: 4,
    map: (r: any): SearchResult => ({
      id: r.id, type: "service_request", typeLabel: "Service Request",
      title: `${r.requestRef} — ${r.subjectName || r.requesterName || "Untitled"}`,
      subtitle: `${r.requestType || ""} · ${r.requesterName || ""} · ${r.priority || ""}`.trim(),
      status: r.status, date: r.createdAt, path: "/service-requests", relevance: 0,
    }),
  },
  {
    key: "entities",
    label: "Entity",
    sql: `SELECT id, name, type, risk_level, status, created_at
          FROM entity_register WHERE (name LIKE ? OR aliases LIKE ? OR type LIKE ?) LIMIT 10`,
    paramCount: 3,
    map: (r: any): SearchResult => ({
      id: r.id, type: "entity", typeLabel: "Entity",
      title: r.name || "Unknown Entity",
      subtitle: `${r.type || ""} · Risk: ${r.risk_level || "N/A"}`.trim(),
      status: r.status, date: r.created_at, path: "/entity-register", relevance: 0,
    }),
  },
  {
    key: "watchlist",
    label: "Watchlist",
    sql: `SELECT id, name, category, risk_level, status, created_at
          FROM watchlist WHERE (name LIKE ? OR notes LIKE ? OR category LIKE ?) LIMIT 10`,
    paramCount: 3,
    map: (r: any): SearchResult => ({
      id: r.id, type: "watchlist", typeLabel: "Watchlist",
      title: r.name || "Unknown Subject",
      subtitle: `${r.category || ""} · Risk: ${r.risk_level || "N/A"}`.trim(),
      status: r.status, date: r.created_at, path: "/razor", relevance: 0,
    }),
  },
  {
    key: "hrInvestigations",
    label: "HR Investigation",
    sql: `SELECT id, caseRef, title, status, investigator, createdAt
          FROM hr_investigations WHERE (title LIKE ? OR caseRef LIKE ? OR investigator LIKE ?) LIMIT 10`,
    paramCount: 3,
    map: (r: any): SearchResult => ({
      id: r.id, type: "hr_investigation", typeLabel: "HR Investigation",
      title: `${r.caseRef || ""} — ${r.title || "Untitled"}`.trim(),
      subtitle: `Investigator: ${r.investigator || "N/A"}`,
      status: r.status, date: r.createdAt, path: "/hr-investigations", relevance: 0,
    }),
  },
];

export const globalSearchRouter = router({
  search: protectedProcedure
    .input(z.object({
      query: z.string().min(1).max(500),
      types: z.array(z.string()).optional(),
      limit: z.number().min(1).max(100).default(30),
    }))
    .query(async ({ input }) => {
      const pattern = `%${input.query}%`;
      const results: SearchResult[] = [];

      const sourcesToSearch = input.types
        ? SEARCH_SOURCES.filter(s => input.types!.includes(s.key))
        : SEARCH_SOURCES;

      const promises = sourcesToSearch.map(async (source) => {
        try {
          const params = Array(source.paramCount).fill(pattern);
          const rows = await rawQuery(source.sql, params) as any[];
          return rows.map(source.map);
        } catch {
          return [];
        }
      });

      const allResults = await Promise.all(promises);
      for (const batch of allResults) results.push(...batch);

      const queryLower = input.query.toLowerCase();
      for (const r of results) {
        if (r.title.toLowerCase() === queryLower) r.relevance = 100;
        else if (r.title.toLowerCase().startsWith(queryLower)) r.relevance = 80;
        else if (r.title.toLowerCase().includes(queryLower)) r.relevance = 60;
        else r.relevance = 40;
      }

      results.sort((a, b) => {
        if (b.relevance !== a.relevance) return b.relevance - a.relevance;
        const dateA = a.date ? new Date(a.date).getTime() : 0;
        const dateB = b.date ? new Date(b.date).getTime() : 0;
        return dateB - dateA;
      });

      return { results: results.slice(0, input.limit), total: results.length, query: input.query };
    }),

  quickSearch: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(200) }))
    .query(async ({ input }) => {
      const pattern = `%${input.query}%`;
      const results: Array<{ id: number; type: string; label: string; path: string }> = [];

      const quickSources = [
        { sql: `SELECT id, CONCAT(caseRef, ' — ', title) as label FROM cases WHERE title LIKE ? OR caseRef LIKE ? LIMIT 5`, type: "case", path: "/cms", params: 2 },
        { sql: `SELECT id, title as label FROM razor_entries WHERE title LIKE ? LIMIT 5`, type: "razor", path: "/razor", params: 1 },
        { sql: `SELECT id, title as label FROM sops WHERE deleted_at IS NULL AND title LIKE ? LIMIT 5`, type: "sop", path: "/sop-bot", params: 1 },
        { sql: `SELECT id, CONCAT(requestRef, ' — ', COALESCE(subjectName, sr_title, '')) as label FROM service_requests WHERE requestRef LIKE ? OR subjectName LIKE ? LIMIT 5`, type: "request", path: "/service-requests", params: 2 },
        { sql: `SELECT id, name as label FROM entity_register WHERE name LIKE ? LIMIT 5`, type: "entity", path: "/entity-register", params: 1 },
      ];

      const promises = quickSources.map(async (src) => {
        try {
          const params = Array(src.params).fill(pattern);
          const rows = await rawQuery(src.sql, params) as any[];
          return rows.map((r: any) => ({ id: r.id, type: src.type, label: r.label || "Untitled", path: src.path }));
        } catch {
          return [];
        }
      });

      const allResults = await Promise.all(promises);
      for (const batch of allResults) results.push(...batch);
      return results.slice(0, 15);
    }),
});
