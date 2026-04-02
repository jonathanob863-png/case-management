import { useState } from "react";
import { Network, BookOpen, FileText, Shield, Users, DollarSign, AlertTriangle, CheckCircle2, Search, Download, Plus, ExternalLink } from "lucide-react";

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
    <div style={{ minHeight: "100vh", background: "oklch(0.090 0.010 250)", color: "oklch(0.920 0.004 250)", fontFamily: "Inter, system-ui, sans-serif" }}>
      {/* Header */}
      <div style={{ background: "oklch(0.115 0.010 250)", borderBottom: "1px solid oklch(1 0 0 / 8%)", padding: "20px 32px" }}>
        <div style={{ maxWidth: 1400, margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
            <Shield size={22} color="oklch(0.720 0.180 250)" />
            <div style={{ fontSize: 22, fontWeight: 800, color: "oklch(0.920 0.004 250)" }}>Financial Intelligence Suite</div>
          </div>
          <div style={{ fontSize: 12, color: "oklch(0.540 0.012 250)" }}>
            Advanced AML/CFT tooling — transaction analysis, typology matching, SAR drafting, sanctions screening, UBO mapping, and source of wealth tracking
          </div>
        </div>
      </div>

      {/* Tab navigation */}
      <div style={{ background: "oklch(0.105 0.010 250)", borderBottom: "1px solid oklch(1 0 0 / 7%)", padding: "0 32px" }}>
        <div style={{ maxWidth: 1400, margin: "0 auto", display: "flex", gap: 4 }}>
          {tabs.map(tab => (
            <button
              key={tab.id}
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
      <div style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.920 0.004 250)", marginBottom: 16 }}>Transaction Network Graph</div>
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 20 }}>
        {/* Network visualization (placeholder SVG) */}
        <div style={{ background: "oklch(0.115 0.010 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: "24px", minHeight: 400, position: "relative" }}>
          <svg width="100%" height="400" style={{ background: "oklch(0.105 0.010 250)", borderRadius: 6 }}>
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
          <div style={{ position: "absolute", bottom: 16, left: 16, fontSize: 9, color: "oklch(0.540 0.012 250)" }}>
            Click any node to view entity details · Red edges = flagged transactions
          </div>
        </div>

        {/* Entity details */}
        <div>
          {selectedEntity ? (
            <div style={{ background: "oklch(0.115 0.010 250)", border: "1px solid oklch(0.720 0.180 250 / 30%)", borderRadius: 10, padding: "16px" }}>
              {(() => {
                const e = entities.find(ent => ent.id === selectedEntity);
                if (!e) return null;
                const riskColor = e.risk === "high" ? "#d32f2f" : e.risk === "medium" ? "#f57c00" : "#388e3c";
                return (
                  <>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.920 0.004 250)", marginBottom: 8 }}>{e.name}</div>
                    <div style={{ fontSize: 10, color: "oklch(0.540 0.012 250)", marginBottom: 12 }}>
                      {e.type.charAt(0).toUpperCase() + e.type.slice(1)} · {e.country}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
                      <div>
                        <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)", marginBottom: 2 }}>Risk Level</div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: riskColor }}>{e.risk.toUpperCase()}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)", marginBottom: 2 }}>Total Transaction Flow</div>
                        <div style={{ fontSize: 14, fontWeight: 800, color: "oklch(0.720 0.180 250)" }}>${(e.totalFlow / 1000000).toFixed(1)}M</div>
                      </div>
                    </div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.720 0.004 250)", marginBottom: 6 }}>Connected Transactions</div>
                    {transactions.filter(t => t.from === e.id || t.to === e.id).map((t, idx) => (
                      <div key={idx} style={{ background: "oklch(0.130 0.010 250)", borderRadius: 6, padding: "8px 10px", marginBottom: 6 }}>
                        <div style={{ fontSize: 10, color: "oklch(0.720 0.004 250)", marginBottom: 2 }}>
                          {t.from === e.id ? `→ ${entities.find(ent => ent.id === t.to)?.name}` : `← ${entities.find(ent => ent.id === t.from)?.name}`}
                        </div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: "oklch(0.720 0.180 250)" }}>${t.amount.toLocaleString()}</div>
                        {t.flagged && <div style={{ fontSize: 8, color: "#d32f2f", marginTop: 2 }}>⚠ {t.reason}</div>}
                      </div>
                    ))}
                  </>
                );
              })()}
            </div>
          ) : (
            <div style={{ background: "oklch(0.115 0.010 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: "24px", textAlign: "center", color: "oklch(0.540 0.012 250)", fontSize: 11 }}>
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
        <div style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.920 0.004 250)" }}>AML/CFT Typology Library</div>
        <button style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 600, background: "oklch(0.720 0.180 250)", color: "white", border: "none", borderRadius: 6, padding: "6px 14px", cursor: "pointer" }}>
          <Plus size={12} /> Add Custom Typology
        </button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {typologies.map(t => (
          <div key={t.id} style={{ background: "oklch(0.115 0.010 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: "16px 20px" }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 10 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "oklch(0.920 0.004 250)", marginBottom: 4 }}>{t.name}</div>
                <div style={{ fontSize: 10, color: "oklch(0.540 0.012 250)" }}>Category: {t.category} · Risk: <span style={{ color: t.risk === "High" ? "#d32f2f" : "#f57c00", fontWeight: 700 }}>{t.risk}</span></div>
              </div>
              <button style={{ fontSize: 10, fontWeight: 600, background: "oklch(0.720 0.180 250 / 10%)", color: "oklch(0.720 0.180 250)", border: "1px solid oklch(0.720 0.180 250 / 25%)", borderRadius: 4, padding: "4px 10px", cursor: "pointer" }}>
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
              <div style={{ fontSize: 10, color: "oklch(0.540 0.012 250)", fontStyle: "italic" }}>"{t.examples}"</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── SAR Drafting ─────────────────────────────────────────────────────────────
function SarDrafting() {
  const [generating, setGenerating] = useState(false);

  return (
    <div>
      <div style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.920 0.004 250)", marginBottom: 16 }}>AI-Powered SAR Drafting Assistant</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        {/* Input form */}
        <div style={{ background: "oklch(0.115 0.010 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: "20px" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.920 0.004 250)", marginBottom: 12 }}>Case Information</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <label style={{ fontSize: 10, color: "oklch(0.540 0.012 250)", display: "block", marginBottom: 4 }}>Subject Name</label>
              <input type="text" placeholder="John Doe" style={{ width: "100%", fontSize: 11, background: "oklch(0.130 0.010 250)", color: "oklch(0.920 0.004 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 6, padding: "8px 12px" }} />
            </div>
            <div>
              <label style={{ fontSize: 10, color: "oklch(0.540 0.012 250)", display: "block", marginBottom: 4 }}>Suspicious Activity Type</label>
              <select style={{ width: "100%", fontSize: 11, background: "oklch(0.130 0.010 250)", color: "oklch(0.920 0.004 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 6, padding: "8px 12px" }}>
                <option>Structuring / Smurfing</option>
                <option>Trade-Based Money Laundering</option>
                <option>Terrorist Financing</option>
                <option>Sanctions Evasion</option>
                <option>Fraud</option>
                <option>Other</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 10, color: "oklch(0.540 0.012 250)", display: "block", marginBottom: 4 }}>Transaction Summary</label>
              <textarea placeholder="Describe the suspicious transactions, amounts, dates, and parties involved..." rows={6} style={{ width: "100%", fontSize: 11, background: "oklch(0.130 0.010 250)", color: "oklch(0.920 0.004 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 6, padding: "8px 12px", resize: "vertical" }} />
            </div>
            <div>
              <label style={{ fontSize: 10, color: "oklch(0.540 0.012 250)", display: "block", marginBottom: 4 }}>Red Flags Observed</label>
              <textarea placeholder="List specific indicators, behavioral patterns, or anomalies..." rows={4} style={{ width: "100%", fontSize: 11, background: "oklch(0.130 0.010 250)", color: "oklch(0.920 0.004 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 6, padding: "8px 12px", resize: "vertical" }} />
            </div>
            <button
              onClick={() => { setGenerating(true); setTimeout(() => setGenerating(false), 2000); }}
              disabled={generating}
              style={{ fontSize: 12, fontWeight: 600, background: generating ? "oklch(0.540 0.012 250)" : "oklch(0.720 0.180 250)", color: "white", border: "none", borderRadius: 6, padding: "10px 16px", cursor: generating ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
            >
              {generating ? "Generating SAR..." : "Generate SAR Draft"}
            </button>
          </div>
        </div>

        {/* Generated SAR preview */}
        <div style={{ background: "oklch(0.115 0.010 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.920 0.004 250)" }}>Generated SAR (Preview)</div>
            <button style={{ fontSize: 10, fontWeight: 600, background: "oklch(0.720 0.180 250 / 10%)", color: "oklch(0.720 0.180 250)", border: "1px solid oklch(0.720 0.180 250 / 25%)", borderRadius: 4, padding: "5px 12px", cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              <Download size={10} /> Export DOCX
            </button>
          </div>
          <div style={{ background: "oklch(0.130 0.010 250)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 6, padding: "16px", fontSize: 10, color: "oklch(0.720 0.004 250)", lineHeight: 1.6, maxHeight: 500, overflowY: "auto" }}>
            <p style={{ fontWeight: 700, marginBottom: 8 }}>SUSPICIOUS ACTIVITY REPORT</p>
            <p style={{ marginBottom: 8 }}><strong>Subject:</strong> [Subject Name]</p>
            <p style={{ marginBottom: 8 }}><strong>Activity Type:</strong> [Selected Type]</p>
            <p style={{ marginBottom: 12 }}><strong>Report Date:</strong> {new Date().toLocaleDateString("en-GB")}</p>
            <p style={{ fontWeight: 700, marginBottom: 6 }}>NARRATIVE:</p>
            <p style={{ marginBottom: 12 }}>
              This Suspicious Activity Report (SAR) is filed pursuant to [Regulation] concerning transactions and activities observed in relation to the above-named subject. The following narrative outlines the suspicious conduct, relevant transaction details, and red flag indicators identified during the course of monitoring and investigation.
            </p>
            <p style={{ fontWeight: 700, marginBottom: 6 }}>TRANSACTION SUMMARY:</p>
            <p style={{ marginBottom: 12 }}>[AI-generated summary based on input will appear here]</p>
            <p style={{ fontWeight: 700, marginBottom: 6 }}>RED FLAG INDICATORS:</p>
            <p style={{ marginBottom: 12 }}>[AI-generated list of red flags based on input will appear here]</p>
            <p style={{ fontWeight: 700, marginBottom: 6 }}>CONCLUSION:</p>
            <p>Based on the foregoing, the reporting institution has determined that the described activity warrants filing of this SAR. The institution has taken appropriate steps to preserve relevant records and will cooperate fully with any subsequent investigation.</p>
          </div>
          <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)", marginTop: 8 }}>
            ⚠ This is an AI-generated draft. Review and edit before submission to ensure accuracy and compliance.
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Sanctions Screening ──────────────────────────────────────────────────────
function SanctionsScreening() {
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);

  const mockResults = searchQuery.length > 2 ? [
    { name: "ACME TRADING LLC", list: "OFAC SDN", country: "Iran", added: "2024-11-15", matchScore: 98, reason: "Proliferation financing" },
    { name: "John Smith", list: "EU Sanctions", country: "Russia", added: "2025-02-20", matchScore: 65, reason: "Asset freeze - Ukraine-related" },
  ] : [];

  return (
    <div>
      <div style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.920 0.004 250)", marginBottom: 16 }}>Real-Time Sanctions Screening</div>
      <div style={{ background: "oklch(0.115 0.010 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: "20px" }}>
        <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Enter entity name, individual, or vessel to screen..."
            style={{ flex: 1, fontSize: 12, background: "oklch(0.130 0.010 250)", color: "oklch(0.920 0.004 250)", border: "1px solid oklch(1 0 0 / 15%)", borderRadius: 6, padding: "10px 14px" }}
          />
          <button
            onClick={() => { setSearching(true); setTimeout(() => setSearching(false), 1000); }}
            disabled={searching}
            style={{ fontSize: 12, fontWeight: 600, background: "oklch(0.720 0.180 250)", color: "white", border: "none", borderRadius: 6, padding: "10px 20px", cursor: searching ? "not-allowed" : "pointer", display: "flex", alignItems: "center", gap: 8 }}
          >
            <Search size={14} /> {searching ? "Screening..." : "Screen"}
          </button>
        </div>

        <div style={{ fontSize: 10, color: "oklch(0.540 0.012 250)", marginBottom: 12 }}>
          Screening against: OFAC SDN, EU Consolidated List, UN Sanctions, HMT UK, DFAT Australia
        </div>

        {mockResults.length > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {mockResults.map((r, idx) => {
              const matchColor = r.matchScore > 90 ? "#d32f2f" : r.matchScore > 70 ? "#f57c00" : "#388e3c";
              return (
                <div key={idx} style={{ background: "oklch(0.130 0.010 250)", border: `1px solid ${matchColor}44`, borderRadius: 8, padding: "14px 16px" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 8 }}>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.920 0.004 250)", marginBottom: 2 }}>{r.name}</div>
                      <div style={{ fontSize: 10, color: "oklch(0.540 0.012 250)" }}>{r.list} · {r.country} · Added {r.added}</div>
                    </div>
                    <div style={{ fontSize: 11, fontWeight: 800, color: matchColor }}>{r.matchScore}% Match</div>
                  </div>
                  <div style={{ fontSize: 10, color: "oklch(0.720 0.004 250)", marginBottom: 8 }}>
                    <strong>Reason:</strong> {r.reason}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button style={{ fontSize: 9, fontWeight: 600, background: "oklch(0.720 0.180 250 / 10%)", color: "oklch(0.720 0.180 250)", border: "1px solid oklch(0.720 0.180 250 / 25%)", borderRadius: 4, padding: "4px 10px", cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}>
                      <ExternalLink size={8} /> View Full Entry
                    </button>
                    <button style={{ fontSize: 9, fontWeight: 600, background: "#d32f2f22", color: "#d32f2f", border: "1px solid #d32f2f44", borderRadius: 4, padding: "4px 10px", cursor: "pointer" }}>
                      Flag for Review
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : searchQuery.length > 2 ? (
          <div style={{ textAlign: "center", padding: "40px 0", color: "oklch(0.540 0.012 250)", fontSize: 11 }}>
            <CheckCircle2 size={32} color="#388e3c" style={{ marginBottom: 12 }} />
            <div>No matches found — entity is clear</div>
          </div>
        ) : (
          <div style={{ textAlign: "center", padding: "40px 0", color: "oklch(0.540 0.012 250)", fontSize: 11 }}>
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
      <div style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.920 0.004 250)", marginBottom: 16 }}>Ultimate Beneficial Ownership (UBO) Chain</div>
      <div style={{ background: "oklch(0.115 0.010 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: "24px", minHeight: 400 }}>
        <svg width="100%" height="400" style={{ background: "oklch(0.105 0.010 250)", borderRadius: 6 }}>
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
        <div style={{ marginTop: 16, fontSize: 10, color: "oklch(0.540 0.012 250)" }}>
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
        <div style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.920 0.004 250)" }}>Source of Wealth / Funds Repository</div>
        <button style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 600, background: "oklch(0.720 0.180 250)", color: "white", border: "none", borderRadius: 6, padding: "6px 14px", cursor: "pointer" }}>
          <Plus size={12} /> Upload Document
        </button>
      </div>
      <div style={{ background: "oklch(0.115 0.010 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1.5fr 1fr 1fr 1fr 0.8fr", padding: "12px 20px", background: "oklch(0.130 0.010 250)", borderBottom: "1px solid oklch(1 0 0 / 7%)" }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.540 0.012 250)" }}>Document Type</div>
          <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.540 0.012 250)" }}>Entity</div>
          <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.540 0.012 250)" }}>Date</div>
          <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.540 0.012 250)" }}>Status</div>
          <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.540 0.012 250)" }}>Risk</div>
          <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.540 0.012 250)" }}>Actions</div>
        </div>
        {documents.map((doc, idx) => {
          const statusColor = doc.status === "Verified" ? "#388e3c" : doc.status === "Pending Review" ? "#f57c00" : "#d32f2f";
          const riskColor = doc.risk === "Low" ? "#388e3c" : doc.risk === "Medium" ? "#f57c00" : "#d32f2f";
          return (
            <div key={doc.id} style={{ display: "grid", gridTemplateColumns: "2fr 1.5fr 1fr 1fr 1fr 0.8fr", padding: "12px 20px", background: idx % 2 === 0 ? "transparent" : "oklch(0.120 0.008 250)", borderBottom: idx < documents.length - 1 ? "1px solid oklch(1 0 0 / 5%)" : "none", alignItems: "center" }}>
              <div style={{ fontSize: 11, color: "oklch(0.920 0.004 250)", fontWeight: 600 }}>{doc.type}</div>
              <div style={{ fontSize: 10, color: "oklch(0.720 0.004 250)" }}>{doc.entity}</div>
              <div style={{ fontSize: 10, color: "oklch(0.540 0.012 250)" }}>{doc.date}</div>
              <div style={{ fontSize: 9, fontWeight: 700, color: statusColor }}>{doc.status}</div>
              <div style={{ fontSize: 9, fontWeight: 700, color: riskColor }}>{doc.risk}</div>
              <button style={{ fontSize: 9, fontWeight: 600, background: "oklch(0.720 0.180 250 / 10%)", color: "oklch(0.720 0.180 250)", border: "1px solid oklch(0.720 0.180 250 / 25%)", borderRadius: 4, padding: "4px 8px", cursor: "pointer" }}>
                View
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
