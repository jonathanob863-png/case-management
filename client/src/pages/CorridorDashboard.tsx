/**
 * Corridor Dashboard — aggregated view of all threat corridor reports
 *
 * Features:
 *   - Country-pair risk matrix (heatmap grid)
 *   - Sortable table of all corridor reports
 *   - Trend tracking: shows score delta when multiple reports exist for same pair
 *   - Quick links to view full report or generate PDF
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import {
  ArrowLeftRight, Download, Eye, Loader2, ArrowUpDown,
  TrendingUp, TrendingDown, Minus, Search, Grid3X3, List,
  AlertTriangle, ChevronDown,
} from "lucide-react";
import { toast } from "sonner";

const RISK_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Critical: { bg: "rgba(239,68,68,0.15)", text: "#ef4444", border: "rgba(239,68,68,0.3)" },
  High:     { bg: "rgba(249,115,22,0.15)", text: "#f97316", border: "rgba(249,115,22,0.3)" },
  Medium:   { bg: "rgba(234,179,8,0.15)",  text: "#eab308", border: "rgba(234,179,8,0.3)" },
  Low:      { bg: "rgba(34,197,94,0.15)",  text: "#22c55e", border: "rgba(34,197,94,0.3)" },
};

type SortField = "created_at" | "corridor_risk_score" | "country_a" | "country_b";
type SortDir = "asc" | "desc";

export default function CorridorDashboard() {
  const [, navigate] = useLocation();
  const [sortBy, setSortBy] = useState<SortField>("created_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "matrix">("table");

  const allQ = trpc.countryRisk.corridorAll.useQuery({ limit: 200, sortBy, sortDir });
  const deleteMut = trpc.countryRisk.corridorDelete.useMutation({
    onSuccess: () => { allQ.refetch(); toast.success("Report deleted"); },
    onError: (e: any) => toast.error(e.message),
  });

  const reports = allQ.data ?? [];

  // Filter by search
  const filtered = useMemo(() => {
    if (!search.trim()) return reports;
    const q = search.toLowerCase();
    return reports.filter((r: any) =>
      r.countryA?.toLowerCase().includes(q) ||
      r.countryB?.toLowerCase().includes(q) ||
      r.corridorRiskRating?.toLowerCase().includes(q)
    );
  }, [reports, search]);

  // Build matrix data: unique countries and pair scores
  const matrixData = useMemo(() => {
    const countries = new Set<string>();
    const pairMap = new Map<string, { score: number; rating: string; id: number; count: number; prevScore?: number }>();

    for (const r of reports) {
      countries.add(r.countryA);
      countries.add(r.countryB);
      const key = [r.countryA, r.countryB].sort().join("↔");
      const existing = pairMap.get(key);
      if (!existing || new Date(r.createdAt) > new Date(existing.id)) {
        pairMap.set(key, {
          score: r.corridorRiskScore,
          rating: r.corridorRiskRating,
          id: r.id,
          count: (existing?.count ?? 0) + 1,
          prevScore: existing?.score,
        });
      } else {
        pairMap.set(key, { ...existing, count: existing.count + 1 });
      }
    }

    const sortedCountries = Array.from(countries).sort();
    return { countries: sortedCountries, pairMap };
  }, [reports]);

  // Stats
  const stats = useMemo(() => {
    const total = reports.length;
    const critical = reports.filter((r: any) => r.corridorRiskRating === "Critical").length;
    const high = reports.filter((r: any) => r.corridorRiskRating === "High").length;
    const uniquePairs = new Set(reports.map((r: any) => [r.countryA, r.countryB].sort().join("↔"))).size;
    const avgScore = total > 0 ? Math.round(reports.reduce((s: number, r: any) => s + (r.corridorRiskScore || 0), 0) / total) : 0;
    return { total, critical, high, uniquePairs, avgScore };
  }, [reports]);

  const toggleSort = (field: SortField) => {
    if (sortBy === field) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortBy(field); setSortDir("desc"); }
  };

  const handlePdf = async (report: any) => {
    // Need to fetch full report for PDF
    const { generateCorridorPdf } = await import("@/utils/corridorPdfExport");
    // For the dashboard we only have summary data, fetch full report
    try {
      const full = await (trpc as any).countryRisk.corridorGet.query?.({ id: report.id });
      if (full) {
        generateCorridorPdf(full);
      } else {
        // Fallback: generate with available data
        generateCorridorPdf(report);
      }
    } catch {
      generateCorridorPdf(report);
    }
    toast.success("PDF downloaded");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold font-mono tracking-tight text-foreground flex items-center gap-2">
            <ArrowLeftRight className="w-6 h-6 text-purple-400" />
            Corridor Dashboard
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Aggregated threat corridor analysis across all country pairs
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode("table")}
            className={`p-2 rounded text-xs font-mono ${viewMode === "table" ? "bg-purple-500/20 text-purple-400 border border-purple-500/30" : "text-muted-foreground hover:text-foreground border border-white/10"}`}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewMode("matrix")}
            className={`p-2 rounded text-xs font-mono ${viewMode === "matrix" ? "bg-purple-500/20 text-purple-400 border border-purple-500/30" : "text-muted-foreground hover:text-foreground border border-white/10"}`}
          >
            <Grid3X3 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: "Total Reports", value: stats.total, color: "#8b5cf6" },
          { label: "Unique Pairs", value: stats.uniquePairs, color: "#3b82f6" },
          { label: "Avg Score", value: `${stats.avgScore}/100`, color: "#eab308" },
          { label: "Critical", value: stats.critical, color: "#ef4444" },
          { label: "High", value: stats.high, color: "#f97316" },
        ].map((s) => (
          <div key={s.label} className="p-3 rounded-lg border border-white/10 bg-white/[0.02]">
            <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">{s.label}</div>
            <div className="text-xl font-bold font-mono mt-1" style={{ color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search countries or risk rating..."
          className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg bg-white/[0.03] border border-white/10 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-purple-500/40"
        />
      </div>

      {allQ.isLoading && (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      )}

      {!allQ.isLoading && reports.length === 0 && (
        <div className="text-center py-16 space-y-3">
          <AlertTriangle className="w-10 h-10 text-muted-foreground mx-auto" />
          <p className="text-sm text-muted-foreground">No corridor reports generated yet.</p>
          <p className="text-xs text-muted-foreground">
            Generate corridor reports from the Intel Hub → Country Detail → Threat Corridor Report section.
          </p>
        </div>
      )}

      {/* Matrix View */}
      {viewMode === "matrix" && matrixData.countries.length > 0 && (
        <div className="overflow-x-auto">
          <div className="space-y-2">
            <h2 className="text-sm font-mono font-semibold text-foreground/80">Country-Pair Risk Matrix</h2>
            <div className="inline-block">
              <table className="border-collapse">
                <thead>
                  <tr>
                    <th className="p-2 text-[10px] font-mono text-muted-foreground sticky left-0 bg-background z-10" />
                    {matrixData.countries.map((c) => (
                      <th key={c} className="p-2 text-[10px] font-mono text-muted-foreground whitespace-nowrap" style={{ writingMode: "vertical-lr", transform: "rotate(180deg)" }}>
                        {c.length > 12 ? c.slice(0, 12) + "…" : c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrixData.countries.map((rowC) => (
                    <tr key={rowC}>
                      <td className="p-2 text-[10px] font-mono text-muted-foreground whitespace-nowrap sticky left-0 bg-background z-10">
                        {rowC.length > 14 ? rowC.slice(0, 14) + "…" : rowC}
                      </td>
                      {matrixData.countries.map((colC) => {
                        if (rowC === colC) {
                          return <td key={colC} className="w-8 h-8 bg-white/[0.02]" />;
                        }
                        const key = [rowC, colC].sort().join("↔");
                        const pair = matrixData.pairMap.get(key);
                        if (!pair) {
                          return <td key={colC} className="w-8 h-8 border border-white/5" />;
                        }
                        const rc = RISK_COLORS[pair.rating] ?? RISK_COLORS.Low;
                        return (
                          <td
                            key={colC}
                            className="w-8 h-8 text-center cursor-pointer hover:opacity-80 relative group"
                            style={{ background: rc.bg, border: `1px solid ${rc.border}` }}
                            onClick={() => navigate(`/intel-hub`)}
                            title={`${rowC} ↔ ${colC}: ${pair.rating} (${pair.score}/100)`}
                          >
                            <span className="text-[9px] font-mono font-bold" style={{ color: rc.text }}>
                              {pair.score}
                            </span>
                            {pair.count > 1 && (
                              <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-purple-500 text-[7px] font-mono text-white flex items-center justify-center">
                                {pair.count}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center gap-4 text-[10px] font-mono text-muted-foreground pt-2">
              <span>Legend:</span>
              {Object.entries(RISK_COLORS).map(([label, c]) => (
                <span key={label} className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded" style={{ background: c.bg, border: `1px solid ${c.border}` }} />
                  <span style={{ color: c.text }}>{label}</span>
                </span>
              ))}
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-full bg-purple-500 text-[7px] text-white flex items-center justify-center font-bold">n</span>
                Multiple reports
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Table View */}
      {viewMode === "table" && filtered.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10">
                {[
                  { label: "Country A", field: "country_a" as SortField },
                  { label: "Country B", field: "country_b" as SortField },
                  { label: "Risk Rating", field: "corridor_risk_score" as SortField },
                  { label: "Score", field: "corridor_risk_score" as SortField },
                  { label: "Trend", field: "created_at" as SortField },
                  { label: "Analyst", field: "created_at" as SortField },
                  { label: "Date", field: "created_at" as SortField },
                  { label: "Actions", field: "created_at" as SortField },
                ].map((col, i) => (
                  <th
                    key={i}
                    onClick={() => col.field && toggleSort(col.field)}
                    className="px-3 py-2.5 text-left text-[10px] font-mono uppercase tracking-wider text-muted-foreground cursor-pointer hover:text-foreground select-none"
                  >
                    <span className="flex items-center gap-1">
                      {col.label}
                      {sortBy === col.field && (
                        <ChevronDown className={`w-3 h-3 ${sortDir === "asc" ? "rotate-180" : ""}`} />
                      )}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r: any) => {
                const rc = RISK_COLORS[r.corridorRiskRating] ?? RISK_COLORS.Low;
                // Find trend: check if there's a previous report for same pair
                const pairKey = [r.countryA, r.countryB].sort().join("↔");
                const pairReports = reports.filter((rr: any) =>
                  [rr.countryA, rr.countryB].sort().join("↔") === pairKey
                ).sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
                const currentIdx = pairReports.findIndex((rr: any) => rr.id === r.id);
                const prevReport = pairReports[currentIdx + 1];
                const trend = prevReport ? r.corridorRiskScore - prevReport.corridorRiskScore : null;

                return (
                  <tr key={r.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                    <td className="px-3 py-2.5 font-mono text-xs text-foreground/90">{r.countryA}</td>
                    <td className="px-3 py-2.5 font-mono text-xs text-foreground/90">{r.countryB}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-mono font-bold"
                        style={{ background: rc.bg, color: rc.text, border: `1px solid ${rc.border}` }}
                      >
                        {r.corridorRiskRating}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs font-bold" style={{ color: rc.text }}>
                      {r.corridorRiskScore}/100
                    </td>
                    <td className="px-3 py-2.5">
                      {trend !== null ? (
                        <span className={`flex items-center gap-0.5 text-[10px] font-mono ${trend > 0 ? "text-red-400" : trend < 0 ? "text-green-400" : "text-muted-foreground"}`}>
                          {trend > 0 ? <TrendingUp className="w-3 h-3" /> : trend < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                          {trend > 0 ? "+" : ""}{trend}
                        </span>
                      ) : (
                        <span className="text-[10px] text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-muted-foreground">{r.createdByName || "—"}</td>
                    <td className="px-3 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => navigate("/intel-hub")}
                          className="p-1 rounded text-blue-400 hover:text-blue-300 hover:bg-blue-500/10"
                          title="View in Intel Hub"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handlePdf(r)}
                          className="p-1 rounded text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
                          title="Download PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => { if (confirm("Delete this report?")) deleteMut.mutate({ id: r.id }); }}
                          className="p-1 rounded text-red-400 hover:text-red-300 hover:bg-red-500/10"
                          title="Delete"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Summary */}
      {!allQ.isLoading && reports.length > 0 && (
        <div className="text-[10px] font-mono text-muted-foreground text-center pt-2 border-t border-white/5">
          Showing {filtered.length} of {reports.length} corridor reports • {stats.uniquePairs} unique country pairs
        </div>
      )}
    </div>
  );
}
