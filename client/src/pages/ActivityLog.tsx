import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Activity, Search, RefreshCw, User, Shield, AlertTriangle, Info, ChevronDown } from "lucide-react";

const PAGE_SIZE = 50;

const LEVEL_CONFIG: Record<string, { color: string; bg: string; icon: React.ReactNode }> = {
  INFO:     { color: "#60a5fa", bg: "rgba(96,165,250,0.1)",   icon: <Info size={14} /> },
  WARN:     { color: "#fbbf24", bg: "rgba(251,191,36,0.1)",   icon: <AlertTriangle size={14} /> },
  ERROR:    { color: "#f87171", bg: "rgba(248,113,113,0.1)",  icon: <AlertTriangle size={14} /> },
  SECURITY: { color: "#a78bfa", bg: "rgba(167,139,250,0.1)",  icon: <Shield size={14} /> },
};

export default function ActivityLog() {
  const [search, setSearch]           = useState("");
  const [levelFilter, setLevelFilter] = useState<string>("");
  const [userFilter, setUserFilter]   = useState("");
  const [caseFilter, setCaseFilter]   = useState("");
  const [page, setPage]               = useState(1);

  const { data: logs = [], isLoading, refetch } = trpc.cms.admin.auditLog.useQuery({
    caseRef:   caseFilter || undefined,
    userEmail: userFilter || undefined,
    limit:     500,
  });

  const filtered = logs.filter((log) => {
    const matchSearch = !search ||
      log.action?.toLowerCase().includes(search.toLowerCase()) ||
      log.detail?.toLowerCase().includes(search.toLowerCase()) ||
      log.userName?.toLowerCase().includes(search.toLowerCase()) ||
      log.caseRef?.toLowerCase().includes(search.toLowerCase());
    const matchLevel = !levelFilter || log.level === levelFilter;
    return matchSearch && matchLevel;
  });

  const visibleCount = Math.min(page * PAGE_SIZE, filtered.length);
  const hasMore      = filtered.length > visibleCount;
  const remaining    = filtered.length - visibleCount;

  // Reset page when filters change
  const handleSearch = (v: string)      => { setSearch(v);      setPage(1); };
  const handleLevel  = (v: string)      => { setLevelFilter(v); setPage(1); };
  const handleUser   = (v: string)      => { setUserFilter(v);  setPage(1); };
  const handleCase   = (v: string)      => { setCaseFilter(v);  setPage(1); };

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 0 40px" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: "rgba(96,165,250,0.15)", border: "1px solid rgba(96,165,250,0.3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Activity size={20} style={{ color: "#60a5fa" }} />
          </div>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--foreground)", margin: 0 }}>Activity Log</h1>
            <p style={{ fontSize: 13, color: "var(--muted-foreground)", margin: 0 }}>Portal-wide audit trail — who did what and when</p>
          </div>
        </div>
        <button
          onClick={() => refetch()}
          style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", border: "1px solid var(--border)", borderRadius: 8, background: "transparent", color: "var(--muted-foreground)", cursor: "pointer", fontSize: 13 }}
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap" }}>
        <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
          <Search size={14} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--muted-foreground)" }} />
          <input
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Search actions, details, users..."
            style={{ width: "100%", padding: "8px 10px 8px 32px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--foreground)", fontSize: 13, boxSizing: "border-box" }}
          />
        </div>
        <select
          value={levelFilter}
          onChange={(e) => handleLevel(e.target.value)}
          style={{ padding: "8px 12px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--foreground)", fontSize: 13 }}
        >
          <option value="">All Levels</option>
          <option value="INFO">INFO</option>
          <option value="WARN">WARN</option>
          <option value="ERROR">ERROR</option>
          <option value="SECURITY">SECURITY</option>
        </select>
        <input
          value={caseFilter}
          onChange={(e) => handleCase(e.target.value)}
          placeholder="Filter by case ref..."
          style={{ padding: "8px 12px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--foreground)", fontSize: 13, width: 180 }}
        />
        <input
          value={userFilter}
          onChange={(e) => handleUser(e.target.value)}
          placeholder="Filter by user email..."
          style={{ padding: "8px 12px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--foreground)", fontSize: 13, width: 200 }}
        />
      </div>

      {/* Stats row */}
      <div style={{ display: "flex", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
        {["INFO", "WARN", "ERROR", "SECURITY"].map((level) => {
          const count = logs.filter((l) => l.level === level).length;
          const cfg   = LEVEL_CONFIG[level];
          return (
            <div
              key={level}
              onClick={() => handleLevel(levelFilter === level ? "" : level)}
              style={{ padding: "10px 16px", borderRadius: 8, background: levelFilter === level ? cfg.bg : "#161b22", border: `1px solid ${levelFilter === level ? cfg.color : "#30363d"}`, cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}
            >
              <span style={{ color: cfg.color }}>{cfg.icon}</span>
              <span style={{ fontSize: 13, color: cfg.color, fontWeight: 600 }}>{level}</span>
              <span style={{ fontSize: 13, color: "var(--muted-foreground)" }}>{count}</span>
            </div>
          );
        })}
        <div style={{ marginLeft: "auto", padding: "10px 16px", borderRadius: 8, background: "var(--card)", border: "1px solid var(--border)", fontSize: 13, color: "var(--muted-foreground)" }}>
          Showing {visibleCount} of {filtered.length} entries
        </div>
      </div>

      {/* Log table */}
      <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden" }}>
        {isLoading ? (
          <div style={{ padding: 40, textAlign: "center", color: "var(--muted-foreground)" }}>Loading activity log...</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: 40, textAlign: "center", color: "var(--muted-foreground)" }}>
            <Activity size={32} style={{ marginBottom: 12, opacity: 0.4 }} />
            <div>No activity found matching your filters</div>
          </div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #30363d" }}>
                {["Time", "Level", "User", "Action", "Case Ref", "Detail"].map((h) => (
                  <th key={h} style={{ padding: "10px 14px", textAlign: "left", fontSize: 12, fontWeight: 600, color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, visibleCount).map((log, i) => {
                const cfg = LEVEL_CONFIG[log.level ?? "INFO"] ?? LEVEL_CONFIG.INFO;
                return (
                  <tr key={log.id} style={{ borderBottom: "1px solid #21262d", background: i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.01)" }}>
                    <td style={{ padding: "10px 14px", fontSize: 12, color: "var(--muted-foreground)", whiteSpace: "nowrap" }}>
                      {log.createdAt ? new Date(log.createdAt).toLocaleString() : "—"}
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 4, background: cfg.bg, color: cfg.color, fontSize: 11, fontWeight: 600 }}>
                        {cfg.icon}
                        {log.level ?? "INFO"}
                      </span>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <User size={13} style={{ color: "var(--muted-foreground)" }} />
                        <div>
                          <div style={{ fontSize: 12, color: "var(--foreground)" }}>{log.userName ?? "—"}</div>
                          <div style={{ fontSize: 11, color: "var(--muted-foreground)" }}>{log.userEmail ?? ""}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px", fontSize: 13, color: "var(--foreground)", fontWeight: 500 }}>
                      {log.action}
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      {log.caseRef ? (
                        <span style={{ padding: "2px 8px", borderRadius: 4, background: "rgba(30,144,255,0.1)", color: "var(--primary)", fontSize: 12, fontFamily: "monospace" }}>
                          {log.caseRef}
                        </span>
                      ) : <span style={{ color: "var(--muted-foreground)", fontSize: 12 }}>—</span>}
                    </td>
                    <td style={{ padding: "10px 14px", fontSize: 12, color: "var(--muted-foreground)", maxWidth: 300 }}>
                      <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={log.detail ?? ""}>
                        {log.detail ?? "—"}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Load more */}
      {hasMore && (
        <div style={{ display: "flex", justifyContent: "center", marginTop: 16 }}>
          <button
            onClick={() => setPage(p => p + 1)}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "10px 28px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, color: "#60a5fa", cursor: "pointer", fontSize: 13, fontWeight: 600 }}
          >
            <ChevronDown size={15} />
            Load more ({remaining} remaining)
          </button>
        </div>
      )}
      {!hasMore && page > 1 && filtered.length > 0 && (
        <div style={{ textAlign: "center", marginTop: 12, fontSize: 12, color: "var(--muted-foreground)" }}>
          All {filtered.length} entries loaded
        </div>
      )}
    </div>
  );
}
