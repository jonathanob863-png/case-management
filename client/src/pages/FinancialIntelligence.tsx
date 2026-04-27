import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Network, BookOpen, FileText, Shield, Users, DollarSign, AlertTriangle, CheckCircle2, Search, Download, Plus, ExternalLink } from "lucide-react";
import { PageLoadingState } from "@/components/PageLoadingState";
import { STALE_STANDARD } from "../lib/queryConfig";
import { InfoTooltip, type TooltipDescriptor } from "@/components/InfoTooltip";

const FI_TOOLTIPS: Record<string, TooltipDescriptor> = {
  network: {
    title: "Transaction Network",
    summary: "Visualise money flows between entities as an interactive directed graph.",
    details: "Map financial relationships by adding entities (individuals, companies, accounts) and transactions between them. The network graph highlights suspicious patterns such as circular flows, layering structures, and rapid pass-through transactions. Supports manual entry and CSV import of transaction data.",
  },
  typology: {
    title: "Typology Library",
    summary: "Pre-built library of money laundering and fraud typology patterns for pattern matching.",
    details: "Browse and search a curated collection of financial crime typologies covering trade-based laundering, real estate schemes, shell company layering, crypto mixing, and more. Each typology includes red flag indicators, example transaction patterns, and regulatory references. Use during investigations to match observed behaviour against known patterns.",
  },
  sar: {
    title: "SAR Drafting",
    summary: "AI-assisted Suspicious Activity Report drafting with structured templates and regulatory compliance.",
    details: "Generate SAR narratives using AI that analyses transaction data, subject profiles, and flagged red flags. Templates follow FinCEN/FCA reporting standards with required fields pre-populated. Supports collaborative editing, supervisor review workflow, and export to regulatory filing formats.",
  },
  sanctions: {
    title: "Sanctions Screening",
    summary: "Screen entities against OFAC, EU, UN, and OFSI sanctions lists in real time.",
    details: "Enter an individual or entity name for instant screening against major global sanctions lists. Results show match confidence scores, list details, designation dates, and associated aliases. Supports batch screening via CSV upload and scheduled re-screening of existing profiles.",
  },
  ubo: {
    title: "UBO Mapping",
    summary: "Map and visualise Ultimate Beneficial Ownership chains for complex corporate structures.",
    details: "Build ownership trees showing the chain from nominee directors and shell companies through to the ultimate beneficial owner. Supports multiple ownership layers, percentage stakes, and cross-holdings. Integrates with corporate registry data from Companies House and OpenCorporates.",
  },
  sow: {
    title: "Source of Wealth",
    summary: "Document and evidence repository for verifying declared sources of wealth and funds.",
    details: "Structured workspace for collecting, organising, and assessing source of wealth documentation. Upload evidence (bank statements, tax returns, property deeds), link to KYC profiles, and generate assessment summaries. AI-assisted analysis flags inconsistencies between declared and evidenced wealth.",
  },
};

export default function FinancialIntelligence() {
  const [activeTab, setActiveTab] = useState<"network" | "typology" | "sar" | "sanctions" | "ubo" | "sow">("network");

  const tabs = [
    { id: "network" as const, label: "Transaction Network", icon: <Network size={14} />, desc: "Visualize money flow between entities" },
    { id: "typology" as const, label: "Typology Library", icon: <BookOpen size={14} />, desc: "Pre-built fraud patterns and red flags" },
    { id: "sar" as const, label: "SAR Drafting", icon: <FileText size={14} />, desc: "AI-powered Suspicious Activity Reports" },
    { id: "sanctions" as const, label: "Sanctions Screening", icon: <Shield size={14} />, desc: "Real-time OFAC/EU/UN list checks" },
    { id: "ubo" as const, label: "UBO Mapping", icon: <Users size={14} />, desc: "Beneficial ownership chain visualization" },
    { id: "sow" as const, label: "Source of Wealth", icon: <DollarSign size={14} />, desc: "Document and evidence repository" },
  ];

  return (
    <div style={{ minHeight: "100vh", background: "var(--background)", color: "var(--foreground)", fontFamily: "Inter, system-ui, sans-serif" }}>
      {/* Header */}
      <div style={{ background: "var(--background)", borderBottom: "1px solid oklch(1 0 0 / 8%)", padding: "20px 32px" }}>
        <div style={{ maxWidth: 1400, margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
            <Shield size={22} color="oklch(0.720 0.180 250)" />
            <div style={{ fontSize: 22, fontWeight: 800, color: "var(--foreground)" }}>Financial Intelligence Suite</div>
          </div>
          <div style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
            Advanced AML/CFT tooling — transaction analysis, typology matching, SAR drafting, sanctions screening, UBO mapping, and source of wealth tracking
          </div>
        </div>
      </div>

      {/* Tab navigation */}
      <div style={{ background: "var(--background)", borderBottom: "1px solid oklch(1 0 0 / 7%)", padding: "0 32px" }}>
        <div style={{ maxWidth: 1400, margin: "0 auto", display: "flex", gap: 4 }}>
          {tabs.map(tab => (
            <div key={tab.id} style={{ display: "flex", alignItems: "center", gap: 2 }}>
              <button
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: "flex", alignItems: "center", gap: 8, padding: "12px 20px",
                  background: activeTab === tab.id ? "oklch(0.720 0.180 250 / 10%)" : "transparent",
                  borderBottom: activeTab === tab.id ? "2px solid oklch(0.720 0.180 250)" : "2px solid transparent",
                  color: activeTab === tab.id ? "oklch(0.720 0.180 250)" : "oklch(0.540 0.012 250)",
                  fontSize: 12, fontWeight: 600, cursor: "pointer", border: "none", borderRadius: 0,
                  transition: "all 0.15s",
                }}
              >
                {tab.icon}
                {tab.label}
              </button>
              {FI_TOOLTIPS[tab.id] && <InfoTooltip descriptor={FI_TOOLTIPS[tab.id]} />}
            </div>
          ))}
        </div>
      </div>

      {/* Content area */}
      <div style={{ padding: "32px", maxWidth: 1400, margin: "0 auto" }}>
        {activeTab === "network" && <TransactionNetwork />}
        {activeTab === "typology" && <TypologyLibrary />}
        {activeTab === "sar" && <SarDrafting />}
        {activeTab === "sanctions" && <SanctionsScreening />}
        {activeTab === "ubo" && <UboMapping />}
        {activeTab === "sow" && <SourceOfWealth />}
      </div>
    </div>
  );
}

// ── Transaction Network ──────────────────────────────────────────────────────
function TransactionNetwork() {
  const [selectedEntity, setSelectedEntity] = useState<string | null>(null);

  // Mock network data
  const entities = [
    { id: "E1", name: "Acme Corp Ltd", type: "company", risk: "high", country: "UAE", totalFlow: 2400000 },
    { id: "E2", name: "John Smith", type: "individual", risk: "medium", country: "UK", totalFlow: 850000 },
    { id: "E3", name: "Offshore Trust XYZ", type: "trust", risk: "high", country: "BVI", totalFlow: 5200000 },
    { id: "E4", name: "Shell Company A", type: "company", risk: "high", country: "Panama", totalFlow: 1100000 },
  ];

  const transactions = [
    { from: "E1", to: "E2", amount: 450000, date: "2026-03-15", flagged: true, reason: "Round amount, high-risk jurisdiction" },
    { from: "E2", to: "E3", amount: 400000, date: "2026-03-18", flagged: true, reason: "Offshore trust, rapid movement" },
    { from: "E1", to: "E4", amount: 1200000, date: "2026-03-20", flagged: true, reason: "Shell company, layering pattern" },
    { from: "E4", to: "E3", amount: 1100000, date: "2026-03-22", flagged: true, reason: "Structuring, tax haven destination" },
  ];

  return (
    <div>
      <div style={{ fontSize: 14, fontWeight: 700, color: "var(--foreground)", marginBottom: 16 }}>Transaction Network Graph</div>
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 20 }}>
        {/* Network visualization (placeholder SVG) */}
        <div style={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: 10, padding: "24px", minHeight: 400, position: "relative" }}>
          <svg width="100%" height="400" style={{ background: "var(--background)", borderRadius: 6 }}>
            {/* Nodes */}
            {entities.map((e, idx) => {
              const x = 150 + (idx % 2) * 300;
              const y = 100 + Math.floor(idx / 2) * 200;
              const color = e.risk === "high" ? "#d32f2f" : e.risk === "medium" ? "#f57c00" : "#388e3c";
              return (
                <g key={e.id} onClick={() => setSelectedEntity(e.id)} style={{ cursor: "pointer" }}>
                  <circle cx={x} cy={y} r={30} fill={color} fillOpacity={0.2} stroke={color} strokeWidth={2} />
                  <text x={x} y={y} textAnchor="middle" dy={4} fill="oklch(0.920 0.004 250)" fontSize={10} fontWeight={700}>{e.id}</text>
                </g>
              );
            })}
            {/* Edges */}
            {transactions.map((t, idx) => {
              const fromE = entities.find(e => e.id === t.from);
              const toE = entities.find(e => e.id === t.to);
              if (!fromE || !toE) return null;
              const x1 = 150 + (entities.indexOf(fromE) % 2) * 300;
              const y1 = 100 + Math.floor(entities.indexOf(fromE) / 2) * 200;
              const x2 = 150 + (entities.indexOf(toE) % 2) * 300;
              const y2 = 100 + Math.floor(entities.indexOf(toE) / 2) * 200;
              return (
                <g key={idx}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={t.flagged ? "#d32f2f" : "#888"} strokeWidth={t.flagged ? 2 : 1} strokeDasharray={t.flagged ? "4 2" : "none"} />
                  <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 8} textAnchor="middle" fill="oklch(0.540 0.012 250)" fontSize={9}>${(t.amount / 1000).toFixed(0)}k</text>
                </g>
              );
            })}
          </svg>
          <div style={{ position: "absolute", bottom: 16, left: 16, fontSize: 9, color: "var(--muted-foreground)" }}>
            Click any node to view entity details · Red edges = flagged transactions
          </div>
        </div>

        {/* Entity details */}
        <div>
          {selectedEntity ? (
            <div style={{ background: "var(--background)", border: "1px solid oklch(0.720 0.180 250 / 30%)", borderRadius: 10, padding: "16px" }}>
              {(() => {
                const e = entities.find(ent => ent.id === selectedEntity);
                if (!e) return null;
                const riskColor = e.risk === "high" ? "#d32f2f" : e.risk === "medium" ? "#f57c00" : "#388e3c";
                return (
                  <>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--foreground)", marginBottom: 8 }}>{e.name}</div>
                    <div style={{ fontSize: 10, color: "var(--muted-foreground)", marginBottom: 12 }}>
                      {e.type.charAt(0).toUpperCase() + e.type.slice(1)} · {e.country}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
                      <div>
                        <div style={{ fontSize: 9, color: "var(--muted-foreground)", marginBottom: 2 }}>Risk Level</div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: riskColor }}>{e.risk.toUpperCase()}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 9, color: "var(--muted-foreground)", marginBottom: 2 }}>Total Transaction Flow</div>
                        <div style={{ fontSize: 14, fontWeight: 800, color: "var(--primary)" }}>${(e.totalFlow / 1000000).toFixed(1)}M</div>
                      </div>
                    </div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.720 0.004 250)", marginBottom: 6 }}>Connected Transactions</div>
                    {transactions.filter(t => t.from === e.id || t.to === e.id).map((t, idx) => (
                      <div key={idx} style={{ background: "var(--card)", borderRadius: 6, padding: "8px 10px", marginBottom: 6 }}>
                        <div style={{ fontSize: 10, color: "oklch(0.720 0.004 250)", marginBottom: 2 }}>
                          {t.from === e.id ? `→ ${entities.find(ent => ent.id === t.to)?.name}` : `← ${entities.find(ent => ent.id === t.from)?.name}`}
                        </div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--primary)" }}>${t.amount.toLocaleString()}</div>
                        {t.flagged && <div style={{ fontSize: 8, color: "#d32f2f", marginTop: 2 }}>⚠ {t.reason}</div>}
                      </div>
                    ))}
                  </>
                );
              })()}
            </div>
          ) : (
            <div style={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: 10, padding: "24px", textAlign: "center", color: "var(--muted-foreground)", fontSize: 11 }}>
              Select an entity node to view details
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Typology Library ─────────────────────────────────────────────────────────
function TypologyLibrary() {
  const typologies = [
    { id: 1, name: "Smurfing / Structuring", category: "Placement", risk: "High", indicators: ["Multiple transactions just below reporting threshold", "Same individual across multiple branches", "Round amounts", "Rapid succession"], examples: "Deposits of $9,900 across 5 branches in 2 days" },
    { id: 2, name: "Layering via Shell Companies", category: "Layering", risk: "High", indicators: ["Complex corporate structures", "Offshore jurisdictions", "Nominee directors", "Circular transactions"], examples: "Funds moved through 3 BVI companies before returning to origin" },
    { id: 3, name: "Trade-Based Money Laundering", category: "Integration", risk: "High", indicators: ["Over/under-invoicing", "Phantom shipments", "Multiple invoicing", "Misrepresented goods"], examples: "Invoice for $2M electronics shipment, actual value $200K" },
    { id: 4, name: "Round-Tripping", category: "Layering", risk: "Medium", indicators: ["Funds leave and return to same jurisdiction", "Tax haven intermediaries", "Short timeframe", "No economic rationale"], examples: "USD 5M to Cayman entity, returns as 'investment' 30 days later" },
    { id: 5, name: "Cuckoo Smurfing", category: "Placement", risk: "High", indicators: ["Third-party deposits into customer accounts", "Unaware account holder", "Cross-border element", "Cash deposits"], examples: "Drug proceeds deposited into innocent customer's account as 'remittance'" },
  ];

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: "var(--foreground)" }}>AML/CFT Typology Library</div>
        <button style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 600, background: "oklch(0.720 0.180 250)", color: "white", border: "none", borderRadius: 6, padding: "6px 14px", cursor: "pointer" }}>
          <Plus size={12} /> Add Custom Typology
        </button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {typologies.map(t => (
          <div key={t.id} style={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: 10, padding: "16px 20px" }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 10 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--foreground)", marginBottom: 4 }}>{t.name}</div>
                <div style={{ fontSize: 10, color: "var(--muted-foreground)" }}>Category: {t.category} · Risk: <span style={{ color: t.risk === "High" ? "#d32f2f" : "#f57c00", fontWeight: 700 }}>{t.risk}</span></div>
              </div>
              <button style={{ fontSize: 10, fontWeight: 600, background: "oklch(0.720 0.180 250 / 10%)", color: "var(--primary)", border: "1px solid oklch(0.720 0.180 250 / 25%)", borderRadius: 4, padding: "4px 10px", cursor: "pointer" }}>
                View Full Details
              </button>
            </div>
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.720 0.004 250)", marginBottom: 4 }}>Red Flag Indicators</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {t.indicators.map((ind, idx) => (
                  <div key={idx} style={{ fontSize: 9, background: "oklch(0.580 0.240 27 / 10%)", color: "oklch(0.580 0.240 27)", border: "1px solid oklch(0.580 0.240 27 / 25%)", borderRadius: 4, padding: "3px 8px" }}>
                    {ind}
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.720 0.004 250)", marginBottom: 4 }}>Example Scenario</div>
              <div style={{ fontSize: 10, color: "var(--muted-foreground)", fontStyle: "italic" }}>"{t.examples}"</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── SAR Drafting ─────────────────────────────────────────────────────────────
function SarDrafting() {
  const [subjectName, setSubjectName] = useState("");
  const [activityType, setActivityType] = useState("Structuring / Smurfing");
  const [transactionDetails, setTransactionDetails] = useState("");
  const [redFlags, setRedFlags] = useState("");
  const [generatedNarrative, setGeneratedNarrative] = useState("");
  const [generatedAt, setGeneratedAt] = useState("");

  const generateMutation = trpc.finInvestigations.generateSarDraft.useMutation({
    onSuccess: (data) => {
      setGeneratedNarrative(data.draft);
      setGeneratedAt(new Date().toISOString());
    },
  });

  const handleGenerate = () => {
    if (!subjectName.trim()) return;
    generateMutation.mutate({
      reportId: 0,
      additionalContext: `Subject: ${subjectName}, Activity: ${activityType}, Transactions: ${transactionDetails || 'N/A'}, Red Flags: ${redFlags || 'N/A'}`,
    });
  };

  const handleExport = () => {
    if (!generatedNarrative) return;
    const content = `SUSPICIOUS ACTIVITY REPORT\nGenerated: ${new Date(generatedAt).toLocaleString("en-GB")}\n\n${generatedNarrative}`;
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `SAR_${subjectName.replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div style={{ fontSize: 14, fontWeight: 700, color: "var(--foreground)", marginBottom: 16 }}>AI-Powered SAR Drafting Assistant</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        {/* Input form */}
        <div style={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: 10, padding: "20px" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--foreground)", marginBottom: 12 }}>Case Information</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <label style={{ fontSize: 10, color: "var(--muted-foreground)", display: "block", marginBottom: 4 }}>Subject Name *</label>
              <input
                type="text"
                value={subjectName}
                onChange={e => setSubjectName(e.target.value)}
                placeholder="John Doe"
                style={{ width: "100%", fontSize: 11, background: "var(--card)", color: "var(--foreground)", border: "1px solid var(--border)", borderRadius: 6, padding: "8px 12px" }}
              />
            </div>
            <div>
              <label style={{ fontSize: 10, color: "var(--muted-foreground)", display: "block", marginBottom: 4 }}>Suspicious Activity Type</label>
              <select
                value={activityType}
                onChange={e => setActivityType(e.target.value)}
                style={{ width: "100%", fontSize: 11, background: "var(--card)", color: "var(--foreground)", border: "1px solid var(--border)", borderRadius: 6, padding: "8px 12px" }}
              >
                <option>Structuring / Smurfing</option>
                <option>Trade-Based Money Laundering</option>
                <option>Terrorist Financing</option>
                <option>Sanctions Evasion</option>
                <option>Fraud</option>
                <option>Bribery / Corruption</option>
                <option>Proliferation Financing</option>
                <option>Other</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 10, color: "var(--muted-foreground)", display: "block", marginBottom: 4 }}>Transaction Summary</label>
              <textarea
                value={transactionDetails}
                onChange={e => setTransactionDetails(e.target.value)}
                placeholder="Describe the suspicious transactions, amounts, dates, and parties involved..."
                rows={5}
                style={{ width: "100%", fontSize: 11, background: "var(--card)", color: "var(--foreground)", border: "1px solid var(--border)", borderRadius: 6, padding: "8px 12px", resize: "vertical" }}
              />
            </div>
            <div>
              <label style={{ fontSize: 10, color: "var(--muted-foreground)", display: "block", marginBottom: 4 }}>Red Flags Observed</label>
              <textarea
                value={redFlags}
                onChange={e => setRedFlags(e.target.value)}
                placeholder="List specific indicators, behavioral patterns, or anomalies..."
                rows={4}
                style={{ width: "100%", fontSize: 11, background: "var(--card)", color: "var(--foreground)", border: "1px solid var(--border)", borderRadius: 6, padding: "8px 12px", resize: "vertical" }}
              />
            </div>
            <button
              onClick={handleGenerate}
              disabled={generateMutation.isPending || !subjectName.trim()}
              style={{
                fontSize: 12, fontWeight: 600,
                background: generateMutation.isPending || !subjectName.trim() ? "oklch(0.540 0.012 250)" : "oklch(0.720 0.180 250)",
                color: "white", border: "none", borderRadius: 6, padding: "10px 16px",
                cursor: generateMutation.isPending || !subjectName.trim() ? "not-allowed" : "pointer",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              }}
            >
              {generateMutation.isPending ? "Generating SAR..." : "Generate SAR Draft"}
            </button>
            {generateMutation.isError && (
              <div style={{ fontSize: 10, color: "#d32f2f", padding: "8px 12px", background: "#d32f2f11", borderRadius: 6 }}>
                Error: {generateMutation.error.message}
              </div>
            )}
          </div>
        </div>

        {/* Generated SAR preview */}
        <div style={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: 10, padding: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--foreground)" }}>Generated SAR</div>
            {generatedNarrative && (
              <button
                onClick={handleExport}
                style={{ fontSize: 10, fontWeight: 600, background: "oklch(0.720 0.180 250 / 10%)", color: "var(--primary)", border: "1px solid oklch(0.720 0.180 250 / 25%)", borderRadius: 4, padding: "5px 12px", cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}
              >
                <Download size={10} /> Export TXT
              </button>
            )}
          </div>
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 6, padding: "16px", fontSize: 10, color: "oklch(0.720 0.004 250)", lineHeight: 1.7, maxHeight: 520, overflowY: "auto", whiteSpace: "pre-wrap", fontFamily: "monospace" }}>
            {generateMutation.isPending ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: "var(--muted-foreground)" }}>
                <div style={{ fontSize: 11, marginBottom: 8 }}>Generating SAR narrative...</div>
                <div style={{ fontSize: 9 }}>This may take 10–20 seconds</div>
              </div>
            ) : generatedNarrative ? (
              generatedNarrative
            ) : (
              <div style={{ textAlign: "center", padding: "60px 0", color: "var(--muted-foreground)" }}>
                <FileText size={28} style={{ marginBottom: 10, opacity: 0.4 }} />
                <div style={{ fontSize: 11 }}>Fill in the case information and click Generate SAR Draft</div>
              </div>
            )}
          </div>
          {generatedNarrative && (
            <div style={{ fontSize: 9, color: "var(--muted-foreground)", marginTop: 8 }}>
              ⚠ AI-generated draft — generated {new Date(generatedAt).toLocaleString("en-GB")}. Review and edit before submission.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


// ── Sanctions Screening ──────────────────────────────────────────────────────
function SanctionsScreening() {
  const [searchQuery, setSearchQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");

  const { data: results, isFetching } = trpc.finInvestigations.quickSearchSanctions.useQuery(
    { query: submittedQuery }, { staleTime: STALE_STANDARD, enabled: submittedQuery.length >= 2 });

  const handleSearch = () => {
    if (searchQuery.trim().length >= 2) setSubmittedQuery(searchQuery.trim());
  };

  return (
    <div>
      <div style={{ fontSize: 14, fontWeight: 700, color: "var(--foreground)", marginBottom: 16 }}>Real-Time Sanctions Screening</div>
      <div style={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: 10, padding: "20px" }}>
        <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleSearch()}
            placeholder="Enter entity name, individual, or vessel to screen..."
            style={{ flex: 1, fontSize: 12, background: "var(--card)", color: "var(--foreground)", border: "1px solid var(--border)", borderRadius: 6, padding: "10px 14px" }}
          />
          <button
            onClick={handleSearch}
            disabled={isFetching || searchQuery.trim().length < 2}
            style={{ fontSize: 12, fontWeight: 600, background: isFetching ? "oklch(0.540 0.012 250)" : "oklch(0.720 0.180 250)", color: "white", border: "none", borderRadius: 6, padding: "10px 20px", cursor: isFetching ? "not-allowed" : "pointer", display: "flex", alignItems: "center", gap: 8 }}
          >
            <Search size={14} /> {isFetching ? "Screening..." : "Screen"}
          </button>
        </div>

        <div style={{ fontSize: 10, color: "var(--muted-foreground)", marginBottom: 12 }}>
          Screening against: OFAC SDN, EU Consolidated List, UN Sanctions, HMT UK, DFAT Australia (live database)
        </div>

        {isFetching ? (
          <div style={{ textAlign: "center", padding: "40px 0", color: "var(--muted-foreground)", fontSize: 11 }}>
            Screening in progress...
          </div>
        ) : results && results.length > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontSize: 10, color: "var(--muted-foreground)", marginBottom: 4 }}>{results.length} match{results.length !== 1 ? "es" : ""} found</div>
            {results.map((r: any, idx: number) => {
              const matchColor = r.matchScore > 90 ? "#d32f2f" : r.matchScore > 70 ? "#f57c00" : "#388e3c";
              return (
                <div key={idx} style={{ background: "var(--card)", border: `1px solid ${matchColor}44`, borderRadius: 8, padding: "14px 16px" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 8 }}>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "var(--foreground)", marginBottom: 2 }}>{r.full_name}</div>
                      <div style={{ fontSize: 10, color: "var(--muted-foreground)" }}>
                        {r.list_name} · {r.country ?? "Unknown"} · {r.entity_type}
                        {r.listed_date ? ` · Listed ${r.listed_date}` : ""}
                      </div>
                    </div>
                    <div style={{ fontSize: 11, fontWeight: 800, color: matchColor }}>{r.matchScore}% Match</div>
                  </div>
                  {r.aliases && (
                    <div style={{ fontSize: 10, color: "oklch(0.720 0.004 250)", marginBottom: 6 }}>
                      <strong>Aliases:</strong> {r.aliases}
                    </div>
                  )}
                  {r.sanction_reason && (
                    <div style={{ fontSize: 10, color: "oklch(0.720 0.004 250)", marginBottom: 8 }}>
                      <strong>Reason:</strong> {r.sanction_reason}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 8 }}>
                    <span style={{ fontSize: 9, fontWeight: 600, background: matchColor + "22", color: matchColor, border: `1px solid ${matchColor}44`, borderRadius: 4, padding: "3px 8px" }}>
                      {r.sanction_type ?? "Sanctioned"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : submittedQuery.length >= 2 ? (
          <div style={{ textAlign: "center", padding: "40px 0", color: "var(--muted-foreground)", fontSize: 11 }}>
            <CheckCircle2 size={32} color="#388e3c" style={{ marginBottom: 12 }} />
            <div>No matches found — entity is clear across all active lists</div>
          </div>
        ) : (
          <div style={{ textAlign: "center", padding: "40px 0", color: "var(--muted-foreground)", fontSize: 11 }}>
            Enter a name or entity to begin screening
          </div>
        )}
      </div>
    </div>
  );
}

// ── UBO Mapping ──────────────────────────────────────────────────────────────
function UboMapping() {
  return (
    <div>
      <div style={{ fontSize: 14, fontWeight: 700, color: "var(--foreground)", marginBottom: 16 }}>Ultimate Beneficial Ownership (UBO) Chain</div>
      <div style={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: 10, padding: "24px", minHeight: 400 }}>
        <svg width="100%" height="400" style={{ background: "var(--background)", borderRadius: 6 }}>
          {/* UBO tree visualization */}
          <g>
            {/* Level 1 - Operating Company */}
            <rect x={250} y={30} width={200} height={50} fill="oklch(0.720 0.180 250 / 15%)" stroke="oklch(0.720 0.180 250)" strokeWidth={2} rx={6} />
            <text x={350} y={50} textAnchor="middle" fill="oklch(0.920 0.004 250)" fontSize={11} fontWeight={700}>Acme Trading Ltd</text>
            <text x={350} y={65} textAnchor="middle" fill="oklch(0.540 0.012 250)" fontSize={9}>Operating Company (UK)</text>

            {/* Level 2 - Holding Companies */}
            <line x1={350} y1={80} x2={250} y2={130} stroke="oklch(0.540 0.012 250)" strokeWidth={1.5} />
            <line x1={350} y1={80} x2={450} y2={130} stroke="oklch(0.540 0.012 250)" strokeWidth={1.5} />

            <rect x={150} y={130} width={180} height={50} fill="oklch(0.720 0.190 65 / 15%)" stroke="oklch(0.720 0.190 65)" strokeWidth={2} rx={6} />
            <text x={240} y={150} textAnchor="middle" fill="oklch(0.920 0.004 250)" fontSize={10} fontWeight={700}>Offshore Holdings BVI</text>
            <text x={240} y={165} textAnchor="middle" fill="oklch(0.540 0.012 250)" fontSize={8}>60% ownership</text>

            <rect x={360} y={130} width={180} height={50} fill="oklch(0.720 0.190 65 / 15%)" stroke="oklch(0.720 0.190 65)" strokeWidth={2} rx={6} />
            <text x={450} y={150} textAnchor="middle" fill="oklch(0.920 0.004 250)" fontSize={10} fontWeight={700}>Trust XYZ (Cayman)</text>
            <text x={450} y={165} textAnchor="middle" fill="oklch(0.540 0.012 250)" fontSize={8}>40% ownership</text>

            {/* Level 3 - UBOs */}
            <line x1={240} y1={180} x2={240} y2={230} stroke="oklch(0.540 0.012 250)" strokeWidth={1.5} />
            <line x1={450} y1={180} x2={350} y2={230} stroke="oklch(0.540 0.012 250)" strokeWidth={1.5} />
            <line x1={450} y1={180} x2={550} y2={230} stroke="oklch(0.540 0.012 250)" strokeWidth={1.5} />

            <circle cx={240} cy={250} r={40} fill="#d32f2f22" stroke="#d32f2f" strokeWidth={2} />
            <text x={240} y={245} textAnchor="middle" fill="oklch(0.920 0.004 250)" fontSize={10} fontWeight={700}>John Doe</text>
            <text x={240} y={260} textAnchor="middle" fill="oklch(0.540 0.012 250)" fontSize={8}>60% UBO</text>

            <circle cx={350} cy={250} r={40} fill="#f57c0022" stroke="#f57c00" strokeWidth={2} />
            <text x={350} y={245} textAnchor="middle" fill="oklch(0.920 0.004 250)" fontSize={10} fontWeight={700}>Jane Smith</text>
            <text x={350} y={260} textAnchor="middle" fill="oklch(0.540 0.012 250)" fontSize={8}>25% UBO</text>

            <circle cx={550} cy={250} r={40} fill="#f57c0022" stroke="#f57c00" strokeWidth={2} />
            <text x={550} y={245} textAnchor="middle" fill="oklch(0.920 0.004 250)" fontSize={10} fontWeight={700}>Bob Johnson</text>
            <text x={550} y={260} textAnchor="middle" fill="oklch(0.540 0.012 250)" fontSize={8}>15% UBO</text>
          </g>
        </svg>
        <div style={{ marginTop: 16, fontSize: 10, color: "var(--muted-foreground)" }}>
          Red = High-risk UBO (PEP, sanctions, adverse media) · Orange = Medium-risk UBO · Green = Low-risk UBO
        </div>
      </div>
    </div>
  );
}

// ── Source of Wealth ─────────────────────────────────────────────────────────
function SourceOfWealth() {
  const documents = [
    { id: 1, type: "Bank Statement", entity: "John Doe", date: "2026-01-15", status: "Verified", risk: "Low" },
    { id: 2, type: "Tax Return", entity: "John Doe", date: "2025-12-20", status: "Verified", risk: "Low" },
    { id: 3, type: "Employment Contract", entity: "Jane Smith", date: "2026-02-10", status: "Pending Review", risk: "Medium" },
    { id: 4, type: "Property Deed", entity: "Acme Corp", date: "2025-11-05", status: "Verified", risk: "Low" },
    { id: 5, type: "Investment Portfolio", entity: "John Doe", date: "2026-03-01", status: "Flagged", risk: "High" },
  ];

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: "var(--foreground)" }}>Source of Wealth / Funds Repository</div>
        <button style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 600, background: "oklch(0.720 0.180 250)", color: "white", border: "none", borderRadius: 6, padding: "6px 14px", cursor: "pointer" }}>
          <Plus size={12} /> Upload Document
        </button>
      </div>
      <div style={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1.5fr 1fr 1fr 1fr 0.8fr", padding: "12px 20px", background: "var(--card)", borderBottom: "1px solid oklch(1 0 0 / 7%)" }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: "var(--muted-foreground)" }}>Document Type</div>
          <div style={{ fontSize: 10, fontWeight: 700, color: "var(--muted-foreground)" }}>Entity</div>
          <div style={{ fontSize: 10, fontWeight: 700, color: "var(--muted-foreground)" }}>Date</div>
          <div style={{ fontSize: 10, fontWeight: 700, color: "var(--muted-foreground)" }}>Status</div>
          <div style={{ fontSize: 10, fontWeight: 700, color: "var(--muted-foreground)" }}>Risk</div>
          <div style={{ fontSize: 10, fontWeight: 700, color: "var(--muted-foreground)" }}>Actions</div>
        </div>
        {documents.map((doc, idx) => {
          const statusColor = doc.status === "Verified" ? "#388e3c" : doc.status === "Pending Review" ? "#f57c00" : "#d32f2f";
          const riskColor = doc.risk === "Low" ? "#388e3c" : doc.risk === "Medium" ? "#f57c00" : "#d32f2f";
          return (
            <div key={doc.id} style={{ display: "grid", gridTemplateColumns: "2fr 1.5fr 1fr 1fr 1fr 0.8fr", padding: "12px 20px", background: idx % 2 === 0 ? "transparent" : "oklch(0.120 0.008 250)", borderBottom: idx < documents.length - 1 ? "1px solid oklch(1 0 0 / 5%)" : "none", alignItems: "center" }}>
              <div style={{ fontSize: 11, color: "var(--foreground)", fontWeight: 600 }}>{doc.type}</div>
              <div style={{ fontSize: 10, color: "oklch(0.720 0.004 250)" }}>{doc.entity}</div>
              <div style={{ fontSize: 10, color: "var(--muted-foreground)" }}>{doc.date}</div>
              <div style={{ fontSize: 9, fontWeight: 700, color: statusColor }}>{doc.status}</div>
              <div style={{ fontSize: 9, fontWeight: 700, color: riskColor }}>{doc.risk}</div>
              <button style={{ fontSize: 9, fontWeight: 600, background: "oklch(0.720 0.180 250 / 10%)", color: "var(--primary)", border: "1px solid oklch(0.720 0.180 250 / 25%)", borderRadius: 4, padding: "4px 8px", cursor: "pointer" }}>
                View
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
