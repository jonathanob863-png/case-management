import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { usePdfExport } from "@/hooks/usePdfExport";
import { useReportExport } from "@/hooks/useReportExport";
import { SopRecommendations } from "@/components/SopRecommendations";

// ─── Types ───────────────────────────────────────────────────────────────────
type ReportType = "entity" | "individual" | "hrsa" | "affiliations";
type WorkflowStage = "analyst_draft" | "sme_review_1" | "finalized";

interface Section { id: string; title: string; icon: string; }
interface OsintSource { id: string; icon: string; label: string; url: string; }

// ─── Config (mirrors source JS exactly) ──────────────────────────────────────
const SECTIONS_CONFIG: Record<ReportType, Section[]> = {
  entity: [
    { id: "executive", title: "Executive Summary", icon: "📄" },
    { id: "profile", title: "Company Profile", icon: "🏢" },
    { id: "riskprofile", title: "Risk Profile", icon: "⚠️" },
  ],
  individual: [
    { id: "executive", title: "Executive Summary", icon: "📄" },
    { id: "profile", title: "Individual Profile", icon: "👤" },
    { id: "riskprofile", title: "Risk Profile", icon: "⚠️" },
  ],
  hrsa: [
    { id: "executive", title: "Executive Summary", icon: "📄" },
    { id: "profile", title: "Company Profile", icon: "🏢" },
    { id: "humanrights", title: "Human Rights Specialized Analysis", icon: "🤝" },
    { id: "hrissues", title: "Human Rights Related Issues", icon: "❗" },
    { id: "riskprofile", title: "Risk Profile", icon: "⚠️" },
  ],
  affiliations: [
    { id: "current", title: "Current Affiliations", icon: "💼" },
    { id: "past", title: "Past Affiliations", icon: "🕐" },
    { id: "notorious", title: "Past Notorious Affiliations", icon: "⚠️" },
    { id: "linkedin", title: "LinkedIn Appendix", icon: "🔗" },
  ],
};

const OSINT_SOURCES: Record<string, OsintSource[]> = {
  executive: [
    { id: "google", icon: "🔍", label: "Google", url: "https://www.google.com/search?q={{QUERY}}" },
    { id: "internal-search", icon: "🔵", label: "Internal Database", url: "" },
  ],
  profile: [
    { id: "google", icon: "🔍", label: "Google", url: "https://www.google.com/search?q={{QUERY}}" },
    { id: "linkedin", icon: "💼", label: "LinkedIn", url: "https://www.linkedin.com/search/results/all/?keywords={{QUERY}}" },
    { id: "opencorp", icon: "🏛️", label: "OpenCorp", url: "https://opencorporates.com/companies?q={{QUERY}}" },
    { id: "crunchbase", icon: "🚀", label: "Crunchbase", url: "https://www.crunchbase.com/textsearch?q={{QUERY}}" },
  ],
  riskprofile: [
    { id: "google-news", icon: "📰", label: "News", url: "https://news.google.com/search?q={{QUERY}}" },
    { id: "ofac", icon: "🇺🇸", label: "OFAC", url: "https://sanctionssearch.ofac.treas.gov/" },
    { id: "pacer", icon: "⚖️", label: "PACER", url: "https://pacer.uscourts.gov/" },
  ],
  humanrights: [
    { id: "google", icon: "🔍", label: "Google", url: "https://www.google.com/search?q={{QUERY}}+human+rights+policy" },
    { id: "hrw", icon: "🤝", label: "HRW", url: "https://www.hrw.org/sitesearch?search={{QUERY}}" },
  ],
  hrissues: [
    { id: "google-news", icon: "📰", label: "News", url: "https://news.google.com/search?q={{QUERY}}+human+rights" },
    { id: "hrw", icon: "🤝", label: "HRW", url: "https://www.hrw.org/sitesearch?search={{QUERY}}" },
  ],
  current: [
    { id: "linkedin", icon: "💼", label: "LinkedIn", url: "https://www.linkedin.com/search/results/all/?keywords={{QUERY}}" },
    { id: "opencorp", icon: "🏛️", label: "OpenCorp", url: "https://opencorporates.com/companies?q={{QUERY}}" },
  ],
  past: [
    { id: "linkedin", icon: "💼", label: "LinkedIn", url: "https://www.linkedin.com/search/results/all/?keywords={{QUERY}}" },
    { id: "google", icon: "🔍", label: "Google", url: "https://www.google.com/search?q={{QUERY}}" },
  ],
  notorious: [
    { id: "google-news", icon: "📰", label: "News", url: "https://news.google.com/search?q={{QUERY}}" },
    { id: "ofac", icon: "🇺🇸", label: "OFAC", url: "https://sanctionssearch.ofac.treas.gov/" },
  ],
  linkedin: [
    { id: "linkedin", icon: "💼", label: "LinkedIn", url: "https://www.linkedin.com/search/results/all/?keywords={{QUERY}}" },
  ],
};

const PROMPTS: Record<string, Record<string, string[]>> = {
  entity: {
    executive: [
      "Provide an executive summary for {{COMPANY_NAME}} noting any derogatory findings.",
      "Did internal database searches show a relationship with {{COMPANY_NAME}}?",
      "Identify any adverse media references for {{COMPANY_NAME}}.",
      "What global compliance findings exist about {{COMPANY_NAME}}?",
      "What global compliance findings about {{COMPANY_NAME}}'s key personnel?",
      "Summarize findings for the executive summary.",
      "Draft: 'Our review identified no/derogatory findings about {{COMPANY_NAME}}.'",
    ],
    profile: [
      "What is the registered company name and headquarters of {{COMPANY_NAME}}?",
      "When was {{COMPANY_NAME}} founded?",
      "What industry does {{COMPANY_NAME}} operate in?",
      "Is {{COMPANY_NAME}} publicly or privately owned?",
      "Who are the key personnel of {{COMPANY_NAME}}?",
      "What is the company status?",
      "Compile a company profile in standard due diligence format.",
    ],
    riskprofile: [
      "Search for adverse media references naming {{COMPANY_NAME}}.",
      "Check global sanctions and compliance lists for {{COMPANY_NAME}} or its key personnel.",
      "Are there any regulatory actions against {{COMPANY_NAME}}?",
      "Summarize Adverse Media findings.",
      "Summarize Global Compliance findings.",
      "Draft the Risk Profile section.",
      "Provide final risk assessment.",
    ],
  },
  individual: {
    executive: [
      "Provide an executive summary for {{PERSON_NAME}} noting any derogatory findings.",
      "Did internal database searches show a relationship with {{PERSON_NAME}}?",
      "Identify any adverse media references for {{PERSON_NAME}}.",
      "What global compliance findings exist about {{PERSON_NAME}}?",
      "What global compliance findings about {{PERSON_NAME}}'s affiliate companies?",
      "Summarize findings for the executive summary.",
      "Draft: 'Our review identified no/derogatory findings about {{PERSON_NAME}}.'",
    ],
    profile: [
      "What is {{PERSON_NAME}}'s current position and affiliated company?",
      "What is {{PERSON_NAME}}'s public profile level?",
      "List notable current affiliations.",
      "List notable former affiliations.",
      "What are key roles and responsibilities?",
      "Compile an individual profile in standard due diligence format.",
      "Create hyperlinks for affiliated companies.",
    ],
    riskprofile: [
      "Search for adverse media references naming {{PERSON_NAME}}.",
      "Check global sanctions and compliance lists.",
      "Are there any regulatory actions against {{PERSON_NAME}}?",
      "Summarize Adverse Media findings.",
      "Summarize Global Compliance findings.",
      "Draft the Risk Profile section.",
      "Provide final risk assessment.",
    ],
  },
  hrsa: {
    executive: [
      "Provide an executive summary for {{COMPANY_NAME}} noting any derogatory findings.",
      "Did internal database searches show a relationship?",
      "Identify any adverse media references.",
      "What global compliance findings exist?",
      "What findings about key personnel?",
      "Summarize for the HRSA executive summary.",
      "Draft: 'Our review identified no/derogatory findings about {{COMPANY_NAME}}.'",
    ],
    profile: [
      "What is the registered company name and headquarters?",
      "When was {{COMPANY_NAME}} founded?",
      "What industry does it operate in?",
      "Is it publicly or privately owned?",
      "Who are the key personnel?",
      "What is the company status?",
      "Compile profile in standard HRSA format.",
    ],
    humanrights: [
      "Does {{COMPANY_NAME}} have a public commitment to UN Guiding Principles?",
      "Does it have a Sustainability Policy?",
      "Does it have a Human Rights Policy?",
      "Does it have a Data Protection Policy?",
      "Does it have a Privacy Policy and Code of Conduct?",
      "Does it have a human rights reporting mechanism?",
      "Has it acted contrary to its policies?",
    ],
    hrissues: [
      "Are there human rights red flags associated with {{COMPANY_NAME}}?",
      "Has it engaged in or implemented remediation measures?",
      "Does it operate in human rights red zones?",
      "What jurisdictions have HR concerns?",
      "What do HRW or Freedom House say about its jurisdictions?",
      "Summarize Human Rights Related Issues.",
      "Draft the Human Rights section.",
    ],
    riskprofile: [
      "Search for adverse media references.",
      "Check global sanctions and compliance lists.",
      "Summarize Adverse Media findings.",
      "Summarize Global Compliance findings.",
      "Draft the Risk Profile.",
      "Provide final HRSA risk assessment.",
      "Complete the HRSA report summary.",
    ],
  },
  affiliations: {
    current: [
      "List all current affiliations for {{PERSON_NAME}} with dates.",
      "Describe main activities for each current role.",
      "Can we verify current roles via open-source research?",
      "Can we order corporate registration records?",
      "Format: 'Legal Company Name, MMM YYYY - Present'.",
      "Add verification notes for each affiliation.",
      "Compile current affiliations in standard format.",
    ],
    past: [
      "List all past affiliations with date ranges.",
      "Describe main activities for each past role.",
      "Can we verify past roles?",
      "Format: 'Legal Company Name, MMM YYYY - MMM YYYY'.",
      "Add verification notes.",
      "Identify gaps or inconsistencies in employment history.",
      "Compile past affiliations in standard format.",
    ],
    notorious: [
      "Are any affiliations with notorious or controversial entities?",
      "List past notorious affiliations with dates.",
      "Describe activities and concerns.",
      "What verification exists?",
      "Format notorious affiliations.",
      "Add context about why each is notorious.",
      "Compile Past Notorious Affiliations in standard format.",
    ],
    linkedin: [
      "Extract LinkedIn About section content.",
      "List Experience entries.",
      "List Organizations entries.",
      "List Volunteering entries.",
      "Note where to insert screenshots.",
      "Cross-reference LinkedIn data with other sources.",
      "Compile LinkedIn Appendix in standard format.",
    ],
  },
};

const WORKFLOW_STAGES: { id: WorkflowStage; label: string }[] = [
  { id: "analyst_draft", label: "Analyst Draft" },
  { id: "sme_review_1", label: "SME Review" },
  { id: "finalized", label: "Finalized" },
];

const REPORT_TYPE_CARDS = [
  { type: "entity" as ReportType, icon: "🏢", label: "Entity" },
  { type: "individual" as ReportType, icon: "👤", label: "Individual" },
  { type: "hrsa" as ReportType, icon: "🏥", label: "HRSA Entity" },
  { type: "affiliations" as ReportType, icon: "🔗", label: "Affiliations" },
];

// ─── Dashboard List View ──────────────────────────────────────────────────────
function DdrsDashboard({ onOpen, onNew }: { onOpen: (r: any) => void; onNew: () => void }) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const ddrsTypeParam = typeFilter === "all" ? undefined : typeFilter as any;
  const { data, isLoading, refetch } = trpc.ddrs.list.useQuery({ search: search || undefined, ddrsType: ddrsTypeParam });
  const deleteMut = trpc.ddrs.delete.useMutation({ onSuccess: () => { refetch(); toast.success("Report deleted"); } });

  const stageColor: Record<string, string> = {
    analyst_draft: "#1a5fb4",
    sme_review: "#FF6B35",
    sme_review_1: "#FF6B35",
    analyst_accept: "#9c5fff",
    ready: "#34a853",
    finalized: "#34a853",
  };
  const stageLabel: Record<string, string> = {
    analyst_draft: "Analyst Draft",
    sme_review: "SME Review",
    sme_review_1: "SME Review",
    analyst_accept: "Analyst Accept",
    ready: "Ready",
    finalized: "Finalized",
  };

  const typeIcon: Record<string, string> = { entity: "🏢", individual: "👤", affiliations: "🔗", human_rights: "🤝" };
  const typeLabel: Record<string, string> = { entity: "Entity", individual: "Individual", affiliations: "Affiliations", human_rights: "Human Rights" };
  const typeColor: Record<string, string> = { entity: "#1a5fb4", individual: "#9c5fff", affiliations: "#FF6B35", human_rights: "#e02c2d" };

  const TYPE_TABS = [
    { key: "all", label: "All Reports", icon: "🛡️" },
    { key: "entity", label: "Entity", icon: "🏢" },
    { key: "individual", label: "Individual", icon: "👤" },
    { key: "affiliations", label: "Affiliations", icon: "🔗" },
    { key: "human_rights", label: "Human Rights", icon: "🤝" },
  ];

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "24px" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, color: "#1a3c6e", margin: 0 }}>
            🛡️ Due Diligence — Due Diligence Risk Scanner
          </h1>
          <p style={{ color: "#65676b", fontSize: 14, marginTop: 4 }}>
            4 Report Templates: Entity · Individual · Affiliations · Human Rights
          </p>
        </div>
        <button
          onClick={onNew}
          style={{ background: "#1a5fb4", color: "#fff", border: "none", borderRadius: 8, padding: "10px 20px", fontSize: 14, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}
        >
          + New Report
        </button>
      </div>

      {/* Type filter tabs */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        {TYPE_TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setTypeFilter(tab.key)}
            style={{
              padding: "7px 16px", borderRadius: 8, border: typeFilter === tab.key ? "2px solid #1a5fb4" : "1px solid #e4e6eb",
              background: typeFilter === tab.key ? "#ebf5ff" : "var(--card)", color: typeFilter === tab.key ? "#1a5fb4" : "#65676b",
              fontSize: 13, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6,
            }}
          >
            <span>{tab.icon}</span> {tab.label}
          </button>
        ))}
      </div>

      {/* Search */}
      <div style={{ marginBottom: 20 }}>
        <input
          type="text"
          placeholder="Search by subject name or company..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ width: "100%", padding: "10px 14px", border: "1px solid #ced0d4", borderRadius: 8, fontSize: 14 }}
        />
      </div>

      {/* Reports list */}
      {isLoading ? (
        <div style={{ textAlign: "center", padding: 60, color: "#65676b" }}>Loading reports...</div>
      ) : !data || data.length === 0 ? (
        <div style={{ textAlign: "center", padding: 60, color: "#65676b", background: "var(--card)", borderRadius: 12, border: "1px solid #e4e6eb" }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🛡️</div>
          <h3 style={{ margin: 0, marginBottom: 8 }}>No reports yet</h3>
          <p style={{ margin: 0, marginBottom: 20 }}>Create your first Due Diligence report to get started</p>
          <button onClick={onNew} style={{ background: "#1a5fb4", color: "#fff", border: "none", borderRadius: 8, padding: "10px 20px", cursor: "pointer", fontWeight: 600 }}>
            + New Report
          </button>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {(data as any[]).map((r: any) => {
            const dt = r.ddrsType || "entity";
            return (
              <div
                key={r.id}
                onClick={() => onOpen(r)}
                style={{ background: "var(--card)", border: "1px solid #e4e6eb", borderRadius: 12, padding: "16px 20px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", transition: "box-shadow 0.2s" }}
                onMouseEnter={e => (e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,0,0,0.1)")}
                onMouseLeave={e => (e.currentTarget.style.boxShadow = "none")}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <div style={{ width: 44, height: 44, borderRadius: 10, background: "#ebf5ff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
                    {typeIcon[dt] || "🛡️"}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 15, color: "#050505" }}>{r.subjectName}</div>
                    <div style={{ fontSize: 13, color: "#65676b", marginTop: 2 }}>
                      <span style={{ padding: "2px 8px", borderRadius: 8, fontSize: 11, fontWeight: 600, background: `${typeColor[dt] || '#1a5fb4'}15`, color: typeColor[dt] || '#1a5fb4', marginRight: 8 }}>
                        {typeLabel[dt] || dt}
                      </span>
                      {r.company && r.company !== r.subjectName && <span>{r.company} · </span>}
                      {r.region && <span>{r.region} · </span>}
                      <span>{r.reportRef}</span>
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ padding: "4px 10px", borderRadius: 12, fontSize: 12, fontWeight: 600, background: "#ebf5ff", color: stageColor[r.workflowStatus] || "#1a5fb4" }}>
                    {stageLabel[r.workflowStatus] || r.workflowStatus}
                  </span>
                  <span style={{ padding: "4px 10px", borderRadius: 12, fontSize: 12, fontWeight: 600, background: r.riskRating === "High" || r.riskRating === "Critical" ? "#ffebe9" : "#e7f3e9", color: r.riskRating === "High" || r.riskRating === "Critical" ? "#e02c2d" : "#31a24c" }}>
                    {r.riskRating || "TBD"}
                  </span>
                  <span style={{ fontSize: 12, color: "#8a8d91" }}>
                    {new Date(r.updatedAt).toLocaleDateString()}
                  </span>
                  <button
                    onClick={e => { e.stopPropagation(); if (confirm("Delete this report?")) deleteMut.mutate({ id: r.id }); }}
                    style={{ background: "none", border: "none", color: "#e02c2d", cursor: "pointer", padding: "4px 8px", borderRadius: 6 }}
                  >
                    🗑️
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Research Section Component ───────────────────────────────────────────────
function ResearchSection({
  section,
  subjectName,
  prompts,
  osintSources,
  response,
  onResponseChange,
  isComplete,
  onToggleComplete,
}: {
  section: Section;
  subjectName: string;
  prompts: string[];
  osintSources: OsintSource[];
  response: string;
  onResponseChange: (v: string) => void;
  isComplete: boolean;
  onToggleComplete: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [promptsOpen, setPromptsOpen] = useState(false);

  const replaceQuery = (url: string) => {
    const q = encodeURIComponent(subjectName || "");
    return url.replace(/{{QUERY}}/g, q).replace(/{{COMPANY_NAME}}/g, q).replace(/{{PERSON_NAME}}/g, q);
  };

  const replacePrompt = (p: string) => {
    const n = subjectName || "Subject";
    return p.replace(/{{COMPANY_NAME}}/g, n).replace(/{{PERSON_NAME}}/g, n).replace(/{{QUERY}}/g, n);
  };

  return (
    <div style={{ background: "var(--card)", border: "1px solid #e4e6eb", borderRadius: 12, marginBottom: 16, overflow: "hidden" }}>
      {/* Section header */}
      <div
        onClick={() => setCollapsed(!collapsed)}
        style={{ padding: "14px 20px", background: "#f0f2f5", borderBottom: collapsed ? "none" : "1px solid #e4e6eb", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}
      >
        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, display: "flex", alignItems: "center", gap: 10 }}>
          <span>{section.icon}</span> {section.title}
        </h3>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ padding: "3px 10px", borderRadius: 12, fontSize: 11, fontWeight: 600, background: isComplete ? "#d4edda" : "#fef3cd", color: isComplete ? "#155724" : "#856404" }}>
            {isComplete ? "✓ Complete" : "Pending"}
          </span>
          <span style={{ fontSize: 16, transform: collapsed ? "rotate(-90deg)" : "none", transition: "transform 0.2s" }}>⌄</span>
        </div>
      </div>

      {!collapsed && (
        <div style={{ padding: 20 }}>
          {/* OSINT Tabs */}
          {osintSources.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
              {osintSources.map(s => (
                <a
                  key={s.id}
                  href={replaceQuery(s.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 13px", background: "#f0f2f5", border: "1px solid #e4e6eb", borderRadius: 8, fontSize: 12, fontWeight: 500, color: "#65676b", textDecoration: "none", cursor: "pointer" }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = "#1a5fb4"; (e.currentTarget as HTMLElement).style.color = "#1a5fb4"; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "#e4e6eb"; (e.currentTarget as HTMLElement).style.color = "#65676b"; }}
                >
                  {s.icon} {s.label}
                </a>
              ))}
            </div>
          )}

          {/* Prompt Library */}
          {prompts.length > 0 && (
            <div style={{ background: "#f8f9fa", border: "1px solid #e4e6eb", borderRadius: 8, marginBottom: 14 }}>
              <div
                onClick={() => setPromptsOpen(!promptsOpen)}
                style={{ padding: "11px 15px", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", borderBottom: promptsOpen ? "1px solid #e4e6eb" : "none" }}
              >
                <h4 style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "#65676b", display: "flex", alignItems: "center", gap: 8 }}>
                  📚 Prompt Library ({prompts.length} prompts)
                </h4>
                <span>{promptsOpen ? "▲" : "▼"}</span>
              </div>
              {promptsOpen && (
                <div style={{ padding: "12px 15px", maxHeight: 360, overflowY: "auto" }}>
                  {prompts.map((p, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "10px 12px", background: "var(--card)", border: "1px solid #e4e6eb", borderRadius: 8, marginBottom: 8 }}>
                      <div style={{ width: 24, height: 24, borderRadius: "50%", background: "#9b51e0", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 600, flexShrink: 0 }}>
                        {i + 1}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, color: "#050505", marginBottom: 8, lineHeight: 1.5 }}>{replacePrompt(p)}</div>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            onClick={() => { navigator.clipboard.writeText(replacePrompt(p)); toast.success("Prompt copied!"); }}
                            style={{ padding: "4px 10px", border: "1px solid #e4e6eb", borderRadius: 4, fontSize: 11, cursor: "pointer", background: "var(--card)", color: "#1a5fb4" }}
                          >
                            📋 Copy
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Response textarea */}
          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 500, color: "#65676b", marginBottom: 8 }}>Research Findings</label>
            <textarea
              value={response}
              onChange={e => onResponseChange(e.target.value)}
              placeholder="Paste AI Assistant response or enter your research findings here..."
              style={{ width: "100%", minHeight: 140, padding: "10px 12px", border: "1px solid #e4e6eb", borderRadius: 8, fontSize: 14, resize: "vertical", fontFamily: "inherit", lineHeight: 1.5 }}
            />
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
              <button onClick={()=>{navigator.clipboard.writeText(response);toast.success("Copied!");}} style={{ fontSize: 11, color: "#65676b", background: "none", border: "none", cursor: "pointer" }}>📋 Copy section</button>
              <span style={{ fontSize: 11, color: "#65676b" }}>{response.trim().split(/\s+/).filter(Boolean).length} words</span>
            </div>
          </div>

          {/* Mark complete */}
          <div style={{ marginTop: 12, display: "flex", justifyContent: "flex-end" }}>
            <button
              onClick={onToggleComplete}
              style={{ padding: "7px 16px", borderRadius: 8, border: "none", background: isComplete ? "#d4edda" : "#1a5fb4", color: isComplete ? "#155724" : "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
            >
              {isComplete ? "✓ Marked Complete" : "Mark as Complete"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Builder View ─────────────────────────────────────────────────────────────
function DdrsBuilder({
  initial,
  onBack,
  onSaved,
}: {
  initial: any | null;
  onBack: () => void;
  onSaved: (r: any) => void;
}) {
  // Map backend ddrsType values to frontend ReportType
  const mapDdrsType = (t: string | undefined): ReportType => {
    if (t === 'human_rights' || t === 'hrsa') return 'hrsa';
    if (t === 'individual') return 'individual';
    if (t === 'affiliations') return 'affiliations';
    return 'entity';
  };
  const [reportType, setReportType] = useState<ReportType>(mapDdrsType(initial?.ddrsType ?? initial?.reportType));
  const [subjectName, setSubjectName] = useState(initial?.subjectName || "");
  const [subjectWebsite, setSubjectWebsite] = useState(initial?.subjectWebsite || "");
  const [subjectCountry, setSubjectCountry] = useState(initial?.region || "");
  const { exportToPdf, exporting } = usePdfExport();
  const { exportDdrs } = useReportExport();
  const [reportDate, setReportDate] = useState(initial?.reportDate || new Date().toISOString().split("T")[0]);
  const [workflowStage, setWorkflowStage] = useState<WorkflowStage>(initial?.workflowStatus || "analyst_draft");
  const [activeView, setActiveView] = useState<"research" | "template">("research");
  const [responses, setResponses] = useState<Record<string, string>>(
    initial?.sectionResponses && typeof initial.sectionResponses === 'object' ? initial.sectionResponses : {}
  );
  const [completedSections, setCompletedSections] = useState<Record<string, boolean>>(
    initial?.sectionCompleted && typeof initial.sectionCompleted === 'object' ? initial.sectionCompleted : {}
  );
  const [savedId, setSavedId] = useState<number | undefined>(initial?.id);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const autoSaveRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const ddrsUtils = trpc.useUtils();
  const agentRunMut = trpc.ddrs.agentRunInvestigation.useMutation({
    onSuccess: (data) => {
      toast.dismiss("ddrs-pipeline");
      toast.success(`Investigation complete — ${data.completedSteps}/${data.totalSteps} sections written${data.riskRating ? `, risk: ${data.riskRating}` : ""}`);
      if (savedId) ddrsUtils.ddrs.get.invalidate({ id: savedId });
    },
    onError: (err) => {
      toast.dismiss("ddrs-pipeline");
      toast.error("Investigation failed: " + err.message);
    },
  });
  const saveMut = trpc.ddrs.save.useMutation({
    onSuccess: (result: any) => {
      if (result?.report) { onSaved(result.report); setSavedId(result.report.id); }
      setLastSaved(new Date());
      toast.success("Draft saved!");
    },
    onError: () => toast.error("Save failed"),
  });

  const exportDocsMut = trpc.ddrs.exportToGoogleDocs.useMutation({
    onSuccess: (data) => {
      toast.success("Exported to Google Docs — opening now");
      window.open(data.url, "_blank");
    },
    onError: (err) => toast.error("Export failed: " + err.message),
  });

  const sections = SECTIONS_CONFIG[reportType] || SECTIONS_CONFIG.entity;
  const completedCount = sections.filter(s => completedSections[s.id]).length;

  // Map frontend ReportType back to backend ddrsType
  const toDdrsType = (rt: ReportType): string => {
    if (rt === 'hrsa') return 'human_rights';
    return rt;
  };

  const save = () => {
    saveMut.mutate({
      report: {
        id: savedId,
        ddrsType: toDdrsType(reportType) as any,
        reportType,
        subjectName,
        subjectWebsite,
        subjectCountry,
        reportDate,
        workflowStage,
        responses,
        completedSections,
      },
    });
  };

  // Auto-save every 60s
  useEffect(() => {
    if (autoSaveRef.current) clearTimeout(autoSaveRef.current);
    autoSaveRef.current = setTimeout(() => { if (subjectName) save(); }, 60000);
    return () => { if (autoSaveRef.current) clearTimeout(autoSaveRef.current); };
  }, [subjectName, responses, completedSections, workflowStage]);

  const advanceStage = () => {
    const idx = WORKFLOW_STAGES.findIndex(s => s.id === workflowStage);
    if (idx < WORKFLOW_STAGES.length - 1) setWorkflowStage(WORKFLOW_STAGES[idx + 1].id);
  };
  const revertStage = () => {
    const idx = WORKFLOW_STAGES.findIndex(s => s.id === workflowStage);
    if (idx > 0) setWorkflowStage(WORKFLOW_STAGES[idx - 1].id);
  };

  const stageColors: Record<WorkflowStage, string> = {
    analyst_draft: "#1a5fb4",
    sme_review_1: "#FF6B35",
    finalized: "#34a853",
  };

  return (
    <div id="ddrs-report-content" style={{ maxWidth: 1200, margin: "0 auto", padding: "0 24px 40px" }}>
      {/* Top nav bar */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 0", borderBottom: "1px solid #e4e6eb", marginBottom: 20, flexWrap: "wrap" }}>
        <button onClick={onBack} style={{ padding: "8px 14px", border: "1px solid #e4e6eb", borderRadius: 8, background: "var(--card)", cursor: "pointer", fontSize: 13, fontWeight: 500 }}>
          ← Back
        </button>
        <button onClick={save} disabled={saveMut.isPending} style={{ padding: "8px 14px", border: "none", borderRadius: 8, background: "#1a5fb4", color: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>
          {saveMut.isPending ? "Saving..." : "💾 Save Draft"}
        </button>
        <button
          onClick={() => {
            if (!savedId) { toast.error("Save the report first"); return; }
            toast.loading("Running full investigation pipeline...", { id: "ddrs-pipeline" });
            agentRunMut.mutate({ id: savedId });
          }}
          disabled={!savedId || agentRunMut.isPending}
          style={{ padding: "8px 14px", border: "1px solid #f59e0b", borderRadius: 8, background: "transparent", color: "#f59e0b", cursor: !savedId ? "not-allowed" : "pointer", fontSize: 13, fontWeight: 600, opacity: !savedId ? 0.5 : 1 }}
        >
          {agentRunMut.isPending ? "⏳ Running Investigation..." : "⚡ Run Full Investigation"}
        </button>
        <button
          onClick={() => {
            if (!savedId) { toast.error("Save the report first"); return; }
            toast.loading("Exporting to Google Docs...");
            exportDocsMut.mutate({ id: savedId });
          }}
          disabled={!savedId || exportDocsMut.isPending}
          style={{ padding: "8px 14px", border: "1px solid #34a853", borderRadius: 8, background: "transparent", color: "#34a853", cursor: !savedId ? "not-allowed" : "pointer", fontSize: 13, fontWeight: 600, opacity: !savedId ? 0.5 : 1 }}
        >
          {exportDocsMut.isPending ? "⏳ Exporting..." : "📄 Export to Google Docs"}
        </button>
        <button
          onClick={() => exportToPdf("ddrs-report-content", `DDR-${subjectName || "Report"}-${new Date().toISOString().slice(0,10)}`)}
          disabled={exporting}
          style={{ padding: "8px 14px", border: "1px solid #9c5fff", borderRadius: 8, background: "transparent", color: "#9c5fff", cursor: "pointer", fontSize: 13, fontWeight: 600 }}
        >
          {exporting ? "⏳ Generating PDF..." : "📥 Export as PDF (Screenshot)"}
        </button>
        <button
          onClick={() => { if (savedId) exportDdrs.mutate({ id: savedId }); else toast.error("Save the report first"); }}
          disabled={!savedId || exportDdrs.isPending}
          style={{ padding: "8px 14px", border: "1px solid #a855f7", borderRadius: 8, background: "transparent", color: "#a855f7", cursor: !savedId ? "not-allowed" : "pointer", fontSize: 13, fontWeight: 600, opacity: !savedId ? 0.5 : 1 }}
        >
          {exportDdrs.isPending ? "⏳ Generating..." : "📄 Download PDF Report"}
        </button>
        {lastSaved && <span style={{ fontSize: 12, color: "#34a853" }}>✓ Saved {lastSaved.toLocaleTimeString()}</span>}
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 13, color: "#65676b" }}>
          {completedCount}/{sections.length} sections complete
        </span>
        <div style={{ width: 120, height: 6, background: "#e4e6eb", borderRadius: 3, overflow: "hidden" }}>
          <div style={{ width: `${(completedCount / sections.length) * 100}%`, height: "100%", background: "#34a853", borderRadius: 3, transition: "width 0.3s" }} />
        </div>
      </div>

      {/* Workflow bar */}
      <div style={{ background: "var(--card)", border: "1px solid #e4e6eb", borderRadius: 12, padding: "14px 20px", marginBottom: 20, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {WORKFLOW_STAGES.map((s, i) => (
            <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div
                style={{ padding: "6px 14px", borderRadius: 20, fontSize: 13, fontWeight: 600, background: workflowStage === s.id ? stageColors[s.id] : "#f0f2f5", color: workflowStage === s.id ? "#fff" : "#65676b", cursor: "pointer" }}
                onClick={() => setWorkflowStage(s.id)}
              >
                {s.label}
              </div>
              {i < WORKFLOW_STAGES.length - 1 && <span style={{ color: "#ced0d4" }}>›</span>}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={revertStage} disabled={workflowStage === "analyst_draft"} style={{ padding: "7px 14px", border: "1px solid #e4e6eb", borderRadius: 8, background: "var(--card)", cursor: "pointer", fontSize: 13, opacity: workflowStage === "analyst_draft" ? 0.4 : 1 }}>
            ← Previous
          </button>
          <button onClick={advanceStage} disabled={workflowStage === "finalized"} style={{ padding: "7px 14px", border: "none", borderRadius: 8, background: "#1a5fb4", color: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 600, opacity: workflowStage === "finalized" ? 0.4 : 1 }}>
            Advance →
          </button>
        </div>
      </div>

      {/* SOP Recommendations */}
      <SopRecommendations
        context={[subjectName, subjectCountry, subjectWebsite].filter(Boolean).join(" ")}
        serviceType="DDRS"
      />

      {/* Report type cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 20 }}>
        {REPORT_TYPE_CARDS.map(c => (
          <div
            key={c.type}
            onClick={() => setReportType(c.type)}
            style={{ background: reportType === c.type ? "#ebf5ff" : "#fff", border: `2px solid ${reportType === c.type ? "#1a5fb4" : "#e4e6eb"}`, borderRadius: 12, padding: "18px 16px", textAlign: "center", cursor: "pointer" } as any}
          >
            <div style={{ fontSize: 28, marginBottom: 8 }}>{c.icon}</div>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: reportType === c.type ? "#1a5fb4" : "#050505" }}>{c.label}</h3>
          </div>
        ))}
      </div>

      {/* Subject bar */}
      <div style={{ background: "var(--card)", border: "1px solid #e4e6eb", borderRadius: 12, padding: 20, marginBottom: 20, display: "grid", gridTemplateColumns: "2fr 2fr 1fr 1fr", gap: 16 }}>
        <div>
          <label style={{ display: "block", fontSize: 12, fontWeight: 500, color: "#65676b", marginBottom: 6 }}>Subject Name</label>
          <input type="text" value={subjectName} onChange={e => setSubjectName(e.target.value)} placeholder="Enter company or person name" style={{ width: "100%", padding: "10px 12px", border: "1px solid #e4e6eb", borderRadius: 8, fontSize: 14 }} />
        </div>
        <div>
          <label style={{ display: "block", fontSize: 12, fontWeight: 500, color: "#65676b", marginBottom: 6 }}>Website</label>
          <input type="text" value={subjectWebsite} onChange={e => setSubjectWebsite(e.target.value)} placeholder="https://example.com" style={{ width: "100%", padding: "10px 12px", border: "1px solid #e4e6eb", borderRadius: 8, fontSize: 14 }} />
        </div>
        <div>
          <label style={{ display: "block", fontSize: 12, fontWeight: 500, color: "#65676b", marginBottom: 6 }}>Country</label>
          <input type="text" value={subjectCountry} onChange={e => setSubjectCountry(e.target.value)} placeholder="Enter country" style={{ width: "100%", padding: "10px 12px", border: "1px solid #e4e6eb", borderRadius: 8, fontSize: 14 }} />
        </div>
        <div>
          <label style={{ display: "block", fontSize: 12, fontWeight: 500, color: "#65676b", marginBottom: 6 }}>Date</label>
          <input type="date" value={reportDate} onChange={e => setReportDate(e.target.value)} style={{ width: "100%", padding: "10px 12px", border: "1px solid #e4e6eb", borderRadius: 8, fontSize: 14 }} />
        </div>
      </div>

      {/* View toggle */}
      <div style={{ display: "flex", background: "var(--card)", border: "1px solid #e4e6eb", borderRadius: 12, overflow: "hidden", marginBottom: 20 }}>
        <button
          onClick={() => setActiveView("research")}
          style={{ flex: 1, padding: 16, border: "none", background: activeView === "research" ? "#1a5fb4" : "transparent", color: activeView === "research" ? "#fff" : "#65676b", fontSize: 15, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}
        >
          🔍 Research
        </button>
        <button
          onClick={() => setActiveView("template")}
          style={{ flex: 1, padding: 16, border: "none", background: activeView === "template" ? "#1a5fb4" : "transparent", color: activeView === "template" ? "#fff" : "#65676b", fontSize: 15, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}
        >
          📄 Template Preview
        </button>
      </div>

      {/* Research view */}
      {activeView === "research" && (
        <div>
          {sections.map(section => (
            <ResearchSection
              key={section.id}
              section={section}
              subjectName={subjectName}
              prompts={(PROMPTS[reportType] || {})[section.id] || []}
              osintSources={OSINT_SOURCES[section.id] || []}
              response={responses[section.id] || ""}
              onResponseChange={v => setResponses(prev => ({ ...prev, [section.id]: v }))}
              isComplete={!!completedSections[section.id]}
              onToggleComplete={() => setCompletedSections(prev => ({ ...prev, [section.id]: !prev[section.id] }))}
            />
          ))}
        </div>
      )}

      {/* Template preview */}
      {activeView === "template" && (
        <div style={{ background: "var(--card)", border: "1px solid #e4e6eb", borderRadius: 12, padding: 32 }}>
          {/* Report header */}
          <div style={{ display: "flex", alignItems: "center", padding: "16px 0", borderBottom: "1px solid #e0e0e0", marginBottom: 24 }}>
            <div style={{ width: 40, height: 45, marginRight: 12, fontSize: 32 }}>🛡️</div>
            <span style={{ fontSize: 18, fontWeight: 500, color: "#1a5fb4", letterSpacing: "0.5px" }}>Security Operations</span>
            <div style={{ flex: 1, height: 20, background: "linear-gradient(90deg,#1a5fb4 0%,#4a90d9 100%)", marginLeft: 20, borderRadius: 2 }} />
          </div>
          <h2 style={{ color: "#1a3c6e", fontSize: 20, fontWeight: 700, marginBottom: 4 }}>{subjectName || "Company / Individual Name"}</h2>
          <p style={{ fontStyle: "italic", color: "#666", marginBottom: 4, fontSize: 13 }}>Information current as of {reportDate}</p>
          <p style={{ color: "#1a5fb4", marginBottom: 24, fontSize: 13 }}>
            Due Diligence | Level 1 Risk Scanner | {subjectCountry || "Country"}
          </p>
          {sections.map(s => (
            <div key={s.id} style={{ marginBottom: 24 }}>
              <h3 style={{ color: "#c65911", fontSize: 14, fontWeight: 600, marginBottom: 10, borderBottom: "1px solid #e4e6eb", paddingBottom: 8 }}>{s.title}</h3>
              <div style={{ fontSize: 13, lineHeight: 1.7, color: "#050505", whiteSpace: "pre-wrap", minHeight: 60, padding: "10px 12px", background: "#f8f9fa", borderRadius: 6 }}>
                {responses[s.id] || <span style={{ color: "#8a8d91", fontStyle: "italic" }}>No content yet — complete the research section above.</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function DdrsReport() {
  const [view, setView] = useState<"dashboard" | "builder">("dashboard");
  const [editingReport, setEditingReport] = useState<any | null>(null);
  const [, navigate] = useLocation();

  const handleOpen = (r: any) => { setEditingReport(r); setView("builder"); };
  const handleNew = () => { setEditingReport(null); setView("builder"); };
  const handleBack = () => { setEditingReport(null); setView("dashboard"); };
  const handleSaved = (r: any) => { setEditingReport(r); };

  return (
    <div style={{ minHeight: "100vh", background: "#f0f2f5", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" }}>
      {view === "dashboard" ? (
        <DdrsDashboard onOpen={handleOpen} onNew={handleNew} />
      ) : (
        <DdrsBuilder initial={editingReport} onBack={handleBack} onSaved={handleSaved} />
      )}
    </div>
  );
}
