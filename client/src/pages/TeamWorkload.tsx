import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Users, TrendingUp, Clock, AlertCircle, CheckCircle2, ArrowRight, RefreshCw, UserCheck, History, Download, Loader2 } from "lucide-react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export default function TeamWorkload() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [selectedAnalyst, setSelectedAnalyst] = useState<string | null>(null);
  const [reassigningCaseId, setReassigningCaseId] = useState<number | null>(null);
  const [reassignTarget, setReassignTarget] = useState<string>("");
  const [reassigning, setReassigning] = useState(false);
  const [reassignSuccess, setReassignSuccess] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const utils = trpc.useUtils();

  // Real analyst workload from DB
  const { data: analysts = [], isLoading: loadingAnalysts, refetch } = trpc.hub.getAnalystWorkload.useQuery();

  // Reassignment history from DB
  const { data: reassignmentHistory = [] } = trpc.hub.listReassignments.useQuery();
  const logReassignMutation = trpc.hub.logReassignment.useMutation({
    onSuccess: () => {
      utils.hub.listReassignments.invalidate();
      utils.hub.getAnalystWorkload.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const selected = selectedAnalyst ? analysts.find((a: any) => a.name === selectedAnalyst) : null;
  const activeCases = selected?.recentCases ?? [];

  const isManager = user?.role === "admin" || (user as any)?.role === "manager";

  const handleReassign = async (caseId: number) => {
    if (!reassignTarget || !selected) return;
    setReassigning(true);
    const caseObj = activeCases.find((c: any) => c.id === caseId);
    try {
      await logReassignMutation.mutateAsync({
        caseId: String(caseId),
        caseTitle: caseObj?.title || `Case #${caseId}`,
        fromAnalyst: selected.name,
        toAnalyst: reassignTarget,
      });
      setReassignSuccess(`Case #${caseId} reassigned to ${reassignTarget}`);
      setReassigningCaseId(null);
      setReassignTarget("");
      setTimeout(() => setReassignSuccess(null), 3000);
    } finally {
      setReassigning(false);
    }
  };

  const exportHistory = () => {
    const csv = [
      ["Timestamp", "Case ID", "Case Title", "From Analyst", "To Analyst", "Reassigned By"].join(","),
      ...reassignmentHistory.map((r: any) => [
        new Date(r.timestamp).toLocaleString(),
        r.caseId,
        `"${r.caseTitle.replace(/"/g, '""')}"`,
        r.fromAnalyst,
        r.toAnalyst,
        r.reassignedBy,
      ].join(","))
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reassignment-history-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isManager) {
    return (
      <div style={{ minHeight: "100vh", background: "oklch(0.090 0.010 250)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ color: "oklch(0.540 0.012 250)", fontSize: 14 }}>Access restricted to managers and admins.</div>
      </div>
    );
  }

  const totalActive = analysts.reduce((s: number, a: any) => s + a.activeCases, 0);
  const totalOverdue = analysts.reduce((s: number, a: any) => s + a.overdue, 0);
  const totalHighPri = analysts.reduce((s: number, a: any) => s + a.highPriority, 0);
  const totalCompleted = analysts.reduce((s: number, a: any) => s + a.completedCases, 0);

  return (
    <div style={{ minHeight: "100vh", background: "oklch(0.095 0.010 250)", color: "oklch(0.920 0.004 250)", fontFamily: "Inter, system-ui, sans-serif", padding: "28px" }}>
      <div style={{ maxWidth: 1400, margin: "0 auto" }}>
        {/* Success toast */}
        {reassignSuccess && (
          <div style={{ position: "fixed", top: 20, right: 20, background: "#388e3c", color: "white", padding: "12px 20px", borderRadius: 8, fontSize: 12, fontWeight: 600, zIndex: 9999, boxShadow: "0 4px 12px rgba(0,0,0,0.3)" }}>
            ✓ {reassignSuccess}
          </div>
        )}

        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
              <Users size={20} color="oklch(0.720 0.180 250)" />
              <div style={{ fontSize: 20, fontWeight: 800, color: "oklch(0.920 0.004 250)" }}>Team Workload</div>
            </div>
            <div style={{ fontSize: 12, color: "oklch(0.540 0.012 250)" }}>
              Live case load and capacity per analyst — sourced from Case Management System
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={() => setShowHistory(!showHistory)}
              style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 600, background: showHistory ? "oklch(0.720 0.190 65)" : "oklch(0.720 0.190 65 / 10%)", color: showHistory ? "white" : "oklch(0.720 0.190 65)", border: `1px solid oklch(0.720 0.190 65 / ${showHistory ? "100" : "25"}%)`, borderRadius: 6, padding: "7px 14px", cursor: "pointer" }}
            >
              <History size={12} /> {showHistory ? "Hide History" : `History (${reassignmentHistory.length})`}
            </button>
            <button
              onClick={() => refetch()}
              style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 600, background: "oklch(0.720 0.180 250 / 10%)", color: "oklch(0.720 0.180 250)", border: "1px solid oklch(0.720 0.180 250 / 25%)", borderRadius: 6, padding: "7px 14px", cursor: "pointer" }}
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>
        </div>

        {/* Reassignment History Panel */}
        {showHistory && (
          <div style={{ background: "oklch(0.115 0.010 250)", border: "1px solid oklch(0.720 0.190 65 / 30%)", borderRadius: 10, padding: "18px 22px", marginBottom: 24 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.720 0.190 65)" }}>
                Case Reassignment History
              </div>
              {reassignmentHistory.length > 0 && (
                <button
                  onClick={exportHistory}
                  style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, fontWeight: 600, background: "oklch(0.720 0.190 65 / 10%)", color: "oklch(0.720 0.190 65)", border: "1px solid oklch(0.720 0.190 65 / 25%)", borderRadius: 5, padding: "5px 12px", cursor: "pointer" }}
                >
                  <Download size={10} /> Export CSV
                </button>
              )}
            </div>
            {reassignmentHistory.length === 0 ? (
              <div style={{ textAlign: "center", padding: "20px", color: "oklch(0.540 0.012 250)", fontSize: 11 }}>
                No reassignments yet. Reassign a case to see the audit trail here.
              </div>
            ) : (
              <div style={{ maxHeight: 400, overflowY: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid oklch(1 0 0 / 8%)", textAlign: "left" }}>
                      <th style={{ padding: "8px 10px", fontSize: 9, fontWeight: 700, color: "oklch(0.540 0.012 250)", letterSpacing: "0.08em", textTransform: "uppercase" }}>Timestamp</th>
                      <th style={{ padding: "8px 10px", fontSize: 9, fontWeight: 700, color: "oklch(0.540 0.012 250)", letterSpacing: "0.08em", textTransform: "uppercase" }}>Case</th>
                      <th style={{ padding: "8px 10px", fontSize: 9, fontWeight: 700, color: "oklch(0.540 0.012 250)", letterSpacing: "0.08em", textTransform: "uppercase" }}>From</th>
                      <th style={{ padding: "8px 10px", fontSize: 9, fontWeight: 700, color: "oklch(0.540 0.012 250)", letterSpacing: "0.08em", textTransform: "uppercase" }}>To</th>
                      <th style={{ padding: "8px 10px", fontSize: 9, fontWeight: 700, color: "oklch(0.540 0.012 250)", letterSpacing: "0.08em", textTransform: "uppercase" }}>By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reassignmentHistory.slice(0, 50).map((record: any) => (
                      <tr key={record.id} style={{ borderBottom: "1px solid oklch(1 0 0 / 5%)" }}>
                        <td style={{ padding: "10px", color: "oklch(0.540 0.012 250)", fontSize: 10 }}>
                          {new Date(record.timestamp).toLocaleString()}
                        </td>
                        <td style={{ padding: "10px", color: "oklch(0.920 0.004 250)", fontWeight: 600 }}>
                          #{record.caseId} — {record.caseTitle.length > 40 ? record.caseTitle.slice(0, 40) + "…" : record.caseTitle}
                        </td>
                        <td style={{ padding: "10px", color: "oklch(0.720 0.004 250)" }}>{record.fromAnalyst}</td>
                        <td style={{ padding: "10px", color: "oklch(0.720 0.190 65)", fontWeight: 600 }}>{record.toAnalyst}</td>
                        <td style={{ padding: "10px", color: "oklch(0.540 0.012 250)" }}>{record.reassignedBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {reassignmentHistory.length > 50 && (
                  <div style={{ textAlign: "center", padding: "10px", color: "oklch(0.540 0.012 250)", fontSize: 10 }}>
                    Showing latest 50 of {reassignmentHistory.length} records. Export CSV for full history.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Loading state */}
        {loadingAnalysts ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "80px 0", gap: 12, color: "oklch(0.540 0.012 250)" }}>
            <Loader2 size={20} style={{ animation: "spin 1s linear infinite" }} />
            <span style={{ fontSize: 13 }}>Loading analyst workload from Case Management System...</span>
          </div>
        ) : analysts.length === 0 ? (
          <div style={{ textAlign: "center", padding: "80px 0", color: "oklch(0.540 0.012 250)" }}>
            <Users size={40} style={{ marginBottom: 16, opacity: 0.3 }} />
            <div style={{ fontSize: 14, marginBottom: 8 }}>No analyst data found</div>
            <div style={{ fontSize: 11 }}>Cases need to have analyst names assigned to appear here.</div>
          </div>
        ) : (
          <>
            {/* Summary KPIs */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, marginBottom: 28 }}>
              {[
                { label: "Total Active Cases", value: totalActive, icon: <CheckCircle2 size={14} />, color: "oklch(0.720 0.180 250)" },
                { label: "Completed Cases", value: totalCompleted, icon: <TrendingUp size={14} />, color: "oklch(0.680 0.180 145)" },
                { label: "High Priority", value: totalHighPri, icon: <AlertCircle size={14} />, color: "oklch(0.580 0.240 27)" },
                { label: "Overdue", value: totalOverdue, icon: <Clock size={14} />, color: totalOverdue > 0 ? "oklch(0.580 0.240 27)" : "oklch(0.680 0.180 145)" },
              ].map(kpi => (
                <div key={kpi.label} style={{ background: "oklch(0.115 0.010 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: "14px 18px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8, color: kpi.color }}>
                    {kpi.icon}
                    <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}>{kpi.label}</div>
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: "oklch(0.920 0.004 250)", lineHeight: 1 }}>{kpi.value}</div>
                </div>
              ))}
            </div>

            {/* Analyst grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 14, marginBottom: 28 }}>
              {analysts.map((analyst: any) => {
                const isSelected = selectedAnalyst === analyst.name;
                const capacityPct = analyst.capacity
                  ? Math.round((analyst.capacity.allocatedHours / Math.max(analyst.capacity.availableHours, 1)) * 100)
                  : null;
                const capacityColor = capacityPct != null
                  ? (capacityPct > 85 ? "#d32f2f" : capacityPct > 70 ? "#f57c00" : "#388e3c")
                  : "#888";
                const overdueColor = analyst.overdue > 0 ? "#d32f2f" : "#388e3c";

                return (
                  <div
                    key={analyst.name}
                    onClick={() => { setSelectedAnalyst(isSelected ? null : analyst.name); setReassigningCaseId(null); }}
                    style={{
                      background: isSelected ? "oklch(0.720 0.180 250 / 8%)" : "oklch(0.115 0.010 250)",
                      border: `1px solid ${isSelected ? "oklch(0.720 0.180 250 / 40%)" : "oklch(1 0 0 / 7%)"}`,
                      borderRadius: 10, padding: "16px 18px", cursor: "pointer",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 12 }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.920 0.004 250)", marginBottom: 2 }}>{analyst.name}</div>
                        <div style={{ fontSize: 10, color: "oklch(0.540 0.012 250)" }}>
                          {analyst.region}
                          {analyst.capacity ? ` · ${analyst.capacity.availableHours}h available this week` : ""}
                        </div>
                      </div>
                      {capacityPct != null && (
                        <div style={{ fontSize: 9, fontWeight: 700, padding: "3px 8px", borderRadius: 4, background: `${capacityColor}22`, color: capacityColor }}>
                          {capacityPct}% ALLOC
                        </div>
                      )}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 12 }}>
                      <div>
                        <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)", marginBottom: 2 }}>Active</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: "oklch(0.720 0.180 250)", lineHeight: 1 }}>{analyst.activeCases}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)", marginBottom: 2 }}>High Pri</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: analyst.highPriority > 0 ? "oklch(0.580 0.240 27)" : "oklch(0.720 0.004 250)", lineHeight: 1 }}>{analyst.highPriority}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)", marginBottom: 2 }}>Overdue</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: overdueColor, lineHeight: 1 }}>{analyst.overdue}</div>
                      </div>
                    </div>
                    {capacityPct != null && (
                      <div style={{ background: "oklch(0.160 0.010 250)", borderRadius: 4, height: 6, overflow: "hidden", marginBottom: 8 }}>
                        <div style={{ background: capacityColor, height: "100%", width: `${Math.min(capacityPct, 100)}%` }} />
                      </div>
                    )}
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9, color: "oklch(0.540 0.012 250)" }}>
                      <span>{analyst.completedCases} completed</span>
                      <span>{analyst.totalPhc > 0 ? `${analyst.totalPhc.toFixed(1)}h PHC` : ""}</span>
                    </div>
                    {isSelected && (
                      <div style={{ fontSize: 10, color: "oklch(0.720 0.180 250)", fontWeight: 600, display: "flex", alignItems: "center", gap: 4, marginTop: 8 }}>
                        <ArrowRight size={10} /> View {activeCases.length} recent cases below
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Selected analyst drill-down with reassign */}
            {selected && (
              <div style={{ background: "oklch(0.115 0.010 250)", border: "1px solid oklch(0.720 0.180 250 / 30%)", borderRadius: 10, padding: "20px 24px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.720 0.180 250)" }}>
                    {selected.name} — Recent Cases ({activeCases.length})
                  </div>
                  <button
                    onClick={() => navigate("/cms")}
                    style={{ fontSize: 10, fontWeight: 600, color: "oklch(0.720 0.180 250)", background: "oklch(0.720 0.180 250 / 10%)", border: "1px solid oklch(0.720 0.180 250 / 25%)", borderRadius: 5, padding: "5px 12px", cursor: "pointer" }}
                  >
                    View All in CMS →
                  </button>
                </div>

                {activeCases.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "24px", color: "oklch(0.540 0.012 250)", fontSize: 11 }}>
                    No cases found for this analyst.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {activeCases.map((c: any) => (
                      <div key={c.id} style={{ background: "oklch(0.130 0.010 250)", border: `1px solid ${reassigningCaseId === c.id ? "oklch(0.720 0.180 250 / 40%)" : "oklch(1 0 0 / 7%)"}`, borderRadius: 8, padding: "12px 16px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.920 0.004 250)", marginBottom: 4 }}>
                              {c.caseRef ? `[${c.caseRef}] ` : ""}{c.title}
                            </div>
                            <div style={{ fontSize: 10, color: "oklch(0.540 0.012 250)" }}>
                              {c.serviceType ?? ""}
                              {c.dueDate ? ` · Due: ${new Date(c.dueDate).toLocaleDateString("en-GB")}` : ""}
                            </div>
                          </div>
                          <div style={{ fontSize: 9, fontWeight: 700, padding: "3px 8px", borderRadius: 4, background: c.priority === "high" ? "#d32f2f22" : "#38838322", color: c.priority === "high" ? "#d32f2f" : "#388e3c" }}>
                            {(c.priority ?? "regular").toUpperCase()}
                          </div>
                          <div style={{ fontSize: 9, fontWeight: 700, padding: "3px 8px", borderRadius: 4, background: "oklch(0.720 0.180 250 / 10%)", color: "oklch(0.720 0.180 250)" }}>
                            {(c.status ?? "").replace(/_/g, " ").toUpperCase()}
                          </div>
                          {isManager && (
                            <button
                              onClick={(e) => { e.stopPropagation(); setReassigningCaseId(reassigningCaseId === c.id ? null : c.id); setReassignTarget(""); }}
                              style={{ fontSize: 10, fontWeight: 600, color: "oklch(0.720 0.190 65)", background: "oklch(0.720 0.190 65 / 10%)", border: "1px solid oklch(0.720 0.190 65 / 25%)", borderRadius: 4, padding: "4px 10px", cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}
                            >
                              <UserCheck size={10} /> Reassign
                            </button>
                          )}
                          <button
                            onClick={(e) => { e.stopPropagation(); navigate(`/cms?case=${c.id}`); }}
                            style={{ fontSize: 10, fontWeight: 600, color: "oklch(0.720 0.180 250)", background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}
                          >
                            Open <ArrowRight size={10} />
                          </button>
                        </div>

                        {/* Reassign panel */}
                        {reassigningCaseId === c.id && (
                          <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid oklch(1 0 0 / 8%)", display: "flex", alignItems: "center", gap: 10 }}>
                            <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.720 0.004 250)", whiteSpace: "nowrap" }}>Reassign to:</div>
                            <select
                              value={reassignTarget}
                              onChange={e => setReassignTarget(e.target.value)}
                              onClick={e => e.stopPropagation()}
                              style={{ flex: 1, fontSize: 11, background: "oklch(0.150 0.010 250)", color: "oklch(0.920 0.004 250)", border: "1px solid oklch(1 0 0 / 15%)", borderRadius: 6, padding: "6px 10px" }}
                            >
                              <option value="">— Select analyst —</option>
                              {analysts
                                .filter((a: any) => a.name !== selected.name)
                                .map((a: any) => (
                                  <option key={a.name} value={a.name}>
                                    {a.name} ({a.activeCases} active cases · {a.region})
                                  </option>
                                ))}
                            </select>
                            <button
                              disabled={!reassignTarget || reassigning}
                              onClick={(e) => { e.stopPropagation(); handleReassign(c.id); }}
                              style={{
                                fontSize: 11, fontWeight: 600, background: reassignTarget ? "oklch(0.720 0.190 65)" : "oklch(0.540 0.012 250)", color: "white",
                                border: "none", borderRadius: 6, padding: "6px 16px", cursor: reassignTarget ? "pointer" : "not-allowed",
                                display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap",
                              }}
                            >
                              {reassigning ? "Reassigning..." : "Confirm Reassign"}
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); setReassigningCaseId(null); setReassignTarget(""); }}
                              style={{ fontSize: 10, color: "oklch(0.540 0.012 250)", background: "none", border: "none", cursor: "pointer" }}
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
