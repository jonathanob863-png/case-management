import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Loader2, ShieldCheck, BookOpen, HelpCircle, CheckCircle2, XCircle, AlertTriangle, BarChart3, Filter } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import { Redirect } from "wouter";
import { STALE_STANDARD } from "../lib/queryConfig";

const BG = "#0a0e1a";
const CARD_BG = "rgba(255,255,255,0.03)";
const BORDER = "rgba(255,255,255,0.07)";
const ACCENT = "#2563eb";
const GREEN = "#22c55e";
const YELLOW = "#f59e0b";
const RED = "#ef4444";
const MUTED = "#475569";

type CoverageLevel = "full" | "partial" | "none";

function getCoverageLevel(trainingCoverage: number): CoverageLevel {
  if (trainingCoverage >= 2) return "full";
  if (trainingCoverage >= 1) return "partial";
  return "none";
}

function getCoverageColor(level: CoverageLevel): string {
  if (level === "full") return GREEN;
  if (level === "partial") return YELLOW;
  return RED;
}

function getCoverageIcon(level: CoverageLevel) {
  if (level === "full") return <CheckCircle2 className="w-4 h-4" style={{ color: GREEN }} />;
  if (level === "partial") return <AlertTriangle className="w-4 h-4" style={{ color: YELLOW }} />;
  return <XCircle className="w-4 h-4" style={{ color: RED }} />;
}

export default function ReviewCoverage() {
  const { user, loading: authLoading } = useAuth();
  const { data: trainingLinks, isLoading } = trpc.sop.getTrainingLinks.useQuery(undefined, { staleTime: STALE_STANDARD });
  const [filterLevel, setFilterLevel] = useState<CoverageLevel | "all">("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen" style={{ background: BG }}>
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: ACCENT }} />
      </div>
    );
  }
  if (!user) return <Redirect to="/" />;

  // Derive categories and stats
  const categories = useMemo(() => {
    if (!trainingLinks) return [];
    const catMap = new Map<string, { total: number; full: number; partial: number; none: number }>();
    for (const sop of trainingLinks) {
      const cat = sop.category || "Uncategorised";
      if (!catMap.has(cat)) catMap.set(cat, { total: 0, full: 0, partial: 0, none: 0 });
      const entry = catMap.get(cat)!;
      entry.total++;
      const level = getCoverageLevel(sop.trainingCoverage);
      entry[level]++;
    }
    return Array.from(catMap.entries())
      .map(([name, stats]) => ({ name, ...stats, pct: Math.round((stats.full / stats.total) * 100) }))
      .sort((a, b) => a.pct - b.pct); // worst coverage first
  }, [trainingLinks]);

  const globalStats = useMemo(() => {
    if (!trainingLinks) return { total: 0, full: 0, partial: 0, none: 0, pct: 0 };
    const s = { total: trainingLinks.length, full: 0, partial: 0, none: 0, pct: 0 };
    for (const sop of trainingLinks) {
      const level = getCoverageLevel(sop.trainingCoverage);
      s[level]++;
    }
    s.pct = s.total > 0 ? Math.round((s.full / s.total) * 100) : 0;
    return s;
  }, [trainingLinks]);

  const filteredSops = useMemo(() => {
    if (!trainingLinks) return [];
    return trainingLinks.filter(s => {
      if (filterLevel !== "all" && getCoverageLevel(s.trainingCoverage) !== filterLevel) return false;
      if (filterCategory !== "all" && (s.category || "Uncategorised") !== filterCategory) return false;
      return true;
    });
  }, [trainingLinks, filterLevel, filterCategory]);

  return (
    <div className="min-h-screen" style={{ background: BG }}>
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <BarChart3 className="w-6 h-6" style={{ color: ACCENT }} />
              <h1 className="text-2xl font-bold" style={{ color: "var(--foreground)" }}>Review Coverage Heatmap</h1>
            </div>
            <p className="text-sm" style={{ color: MUTED }}>
              Training plan and quiz coverage across all {globalStats.total} SOPs — {globalStats.pct}% fully covered
            </p>
          </div>
        </div>

        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 animate-spin" style={{ color: ACCENT }} />
          </div>
        )}

        {!isLoading && trainingLinks && (
          <>
            {/* Global Stats Cards */}
            <div className="grid grid-cols-4 gap-4 mb-8">
              {[
                { label: "Total SOPs", value: globalStats.total, color: ACCENT, icon: <BookOpen className="w-5 h-5" /> },
                { label: "Full Coverage", value: globalStats.full, color: GREEN, icon: <CheckCircle2 className="w-5 h-5" /> },
                { label: "Partial Coverage", value: globalStats.partial, color: YELLOW, icon: <AlertTriangle className="w-5 h-5" /> },
                { label: "No Coverage", value: globalStats.none, color: RED, icon: <XCircle className="w-5 h-5" /> },
              ].map((card) => (
                <div
                  key={card.label}
                  className="rounded-xl p-5"
                  style={{ background: CARD_BG, border: `1px solid ${BORDER}` }}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span style={{ color: card.color }}>{card.icon}</span>
                    <span className="text-xs font-medium uppercase tracking-wider" style={{ color: MUTED }}>{card.label}</span>
                  </div>
                  <div className="text-3xl font-bold" style={{ color: card.color }}>{card.value}</div>
                </div>
              ))}
            </div>

            {/* Category Heatmap Grid */}
            <div className="mb-8">
              <h2 className="text-lg font-semibold mb-4" style={{ color: "var(--foreground)" }}>Coverage by Category</h2>
              <div className="grid grid-cols-3 gap-3">
                {categories.map((cat) => {
                  const barWidth = cat.total > 0 ? (cat.full / cat.total) * 100 : 0;
                  const partialWidth = cat.total > 0 ? (cat.partial / cat.total) * 100 : 0;
                  return (
                    <button
                      key={cat.name}
                      onClick={() => setFilterCategory(filterCategory === cat.name ? "all" : cat.name)}
                      className="rounded-xl p-4 text-left"
                      style={{
                        background: filterCategory === cat.name ? "rgba(37,99,235,0.1)" : CARD_BG,
                        border: `1px solid ${filterCategory === cat.name ? "rgba(37,99,235,0.4)" : BORDER}`,
                        cursor: "pointer",
                      }}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold truncate" style={{ color: "var(--foreground)" }}>{cat.name}</span>
                        <span className="text-xs font-bold" style={{ color: cat.pct >= 80 ? GREEN : cat.pct >= 40 ? YELLOW : RED }}>
                          {cat.pct}%
                        </span>
                      </div>
                      <div className="text-xs mb-2" style={{ color: MUTED }}>
                        {cat.total} SOP{cat.total !== 1 ? "s" : ""} — {cat.full} full, {cat.partial} partial, {cat.none} none
                      </div>
                      {/* Stacked bar */}
                      <div className="h-2 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.05)" }}>
                        <div className="h-full flex">
                          <div style={{ width: `${barWidth}%`, background: GREEN }} />
                          <div style={{ width: `${partialWidth}%`, background: YELLOW }} />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Filters */}
            <div className="flex items-center gap-3 mb-4">
              <Filter className="w-4 h-4" style={{ color: MUTED }} />
              <span className="text-xs font-medium" style={{ color: MUTED }}>Filter:</span>
              {(["all", "none", "partial", "full"] as const).map((level) => (
                <Button
                  key={level}
                  size="sm"
                  variant={filterLevel === level ? "default" : "outline"}
                  onClick={() => setFilterLevel(level)}
                  className="text-xs h-7"
                >
                  {level === "all" ? "All" : level === "full" ? "Full" : level === "partial" ? "Partial" : "None"}
                </Button>
              ))}
              {filterCategory !== "all" && (
                <Badge
                  className="text-xs cursor-pointer"
                  style={{ background: "rgba(37,99,235,0.15)", color: "#60a5fa", border: "1px solid rgba(37,99,235,0.3)" }}
                  onClick={() => setFilterCategory("all")}
                >
                  {filterCategory} ×
                </Badge>
              )}
            </div>

            {/* SOP Detail Table */}
            <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${BORDER}` }}>
              <table className="w-full" style={{ fontSize: 13 }}>
                <thead>
                  <tr style={{ background: "rgba(255,255,255,0.03)" }}>
                    <th className="text-left px-4 py-3 font-semibold" style={{ color: MUTED, borderBottom: `1px solid ${BORDER}` }}>SOP Title</th>
                    <th className="text-left px-4 py-3 font-semibold" style={{ color: MUTED, borderBottom: `1px solid ${BORDER}` }}>Category</th>
                    <th className="text-left px-4 py-3 font-semibold" style={{ color: MUTED, borderBottom: `1px solid ${BORDER}` }}>Type</th>
                    <th className="text-center px-4 py-3 font-semibold" style={{ color: MUTED, borderBottom: `1px solid ${BORDER}` }}>
                      <div className="flex items-center justify-center gap-1"><BookOpen className="w-3 h-3" /> Training Plan</div>
                    </th>
                    <th className="text-center px-4 py-3 font-semibold" style={{ color: MUTED, borderBottom: `1px solid ${BORDER}` }}>
                      <div className="flex items-center justify-center gap-1"><HelpCircle className="w-3 h-3" /> Quiz</div>
                    </th>
                    <th className="text-center px-4 py-3 font-semibold" style={{ color: MUTED, borderBottom: `1px solid ${BORDER}` }}>
                      <div className="flex items-center justify-center gap-1"><ShieldCheck className="w-3 h-3" /> Coverage</div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSops.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-12" style={{ color: MUTED }}>
                        No SOPs match the current filters.
                      </td>
                    </tr>
                  )}
                  {filteredSops.map((sop) => {
                    const level = getCoverageLevel(sop.trainingCoverage);
                    return (
                      <tr key={sop.id} style={{ borderBottom: `1px solid ${BORDER}` }}>
                        <td className="px-4 py-3" style={{ color: "var(--foreground)" }}>
                          <span className="font-medium">{sop.title}</span>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="outline" className="text-xs" style={{ borderColor: BORDER, color: MUTED }}>
                            {sop.category || "—"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-xs uppercase tracking-wider" style={{ color: MUTED }}>{sop.sopType || "sop"}</span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {sop.hasTrainingPlan ? (
                            <CheckCircle2 className="w-4 h-4 mx-auto" style={{ color: GREEN }} />
                          ) : (
                            <XCircle className="w-4 h-4 mx-auto" style={{ color: "rgba(255,255,255,0.15)" }} />
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {sop.hasQuiz ? (
                            <CheckCircle2 className="w-4 h-4 mx-auto" style={{ color: GREEN }} />
                          ) : (
                            <XCircle className="w-4 h-4 mx-auto" style={{ color: "rgba(255,255,255,0.15)" }} />
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {getCoverageIcon(level)}
                            <span className="text-xs font-semibold" style={{ color: getCoverageColor(level) }}>
                              {level === "full" ? "Full" : level === "partial" ? "Partial" : "None"}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Legend */}
            <div className="flex items-center gap-6 mt-4">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: GREEN }} />
                <span className="text-xs" style={{ color: MUTED }}>Full = Training Plan + Quiz</span>
              </div>
              <div className="flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" style={{ color: YELLOW }} />
                <span className="text-xs" style={{ color: MUTED }}>Partial = Training Plan or Quiz</span>
              </div>
              <div className="flex items-center gap-1.5">
                <XCircle className="w-3.5 h-3.5" style={{ color: RED }} />
                <span className="text-xs" style={{ color: MUTED }}>None = Neither</span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
