/**
 * Feed Quality Scoring — Rank feeds by article frequency, freshness, and reliability.
 * Each feed receives a composite score (0-100) and letter grade (A-F).
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Star, TrendingUp, Clock, Shield, RefreshCw, ChevronDown,
  ChevronUp, BarChart3, Award, AlertTriangle, Filter
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const GRADE_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  A: { bg: "rgba(46,213,115,0.12)", text: "#2ed573", border: "rgba(46,213,115,0.3)" },
  B: { bg: "rgba(30,144,255,0.12)", text: "#1e90ff", border: "rgba(30,144,255,0.3)" },
  C: { bg: "rgba(255,165,2,0.12)", text: "#ffa502", border: "rgba(255,165,2,0.3)" },
  D: { bg: "rgba(255,107,71,0.12)", text: "#ff6b47", border: "rgba(255,107,71,0.3)" },
  F: { bg: "rgba(255,71,87,0.12)", text: "#ff4757", border: "rgba(255,71,87,0.3)" },
};

const MONITOR_LABELS: Record<string, string> = {
  elections: "Elections", worldleaders: "World Leaders", protest: "Protests",
  cyber: "Cyber", naval: "Naval", idc: "IDC", insider: "Insider",
  financial: "Financial", geopolitical: "Geopolitical", physical: "Physical",
  reputational: "Reputational", sanctions: "Sanctions", supply_chain: "Supply Chain",
  darkweb: "Dark Web",
};

type SortField = "totalScore" | "frequencyScore" | "freshnessScore" | "reliabilityScore" | "name";

export default function FeedQualityScoring() {
  const { data, isLoading, refetch } = trpc.rssFeeds.qualityScores.useQuery(undefined, { staleTime: STALE_STANDARD });
  const [sortField, setSortField] = useState<SortField>("totalScore");
  const [sortAsc, setSortAsc] = useState(false);
  const [filterGrade, setFilterGrade] = useState<string>("ALL");
  const [filterMonitor, setFilterMonitor] = useState<string>("ALL");

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortAsc(!sortAsc);
    else { setSortField(field); setSortAsc(false); }
  };

  const filteredFeeds = useMemo(() => {
    if (!data) return [];
    let feeds = [...data.feeds];
    if (filterGrade !== "ALL") feeds = feeds.filter(f => f.grade === filterGrade);
    if (filterMonitor !== "ALL") feeds = feeds.filter(f => f.monitorId === filterMonitor);
    feeds.sort((a, b) => {
      const aVal = a[sortField] ?? "";
      const bVal = b[sortField] ?? "";
      if (typeof aVal === "number" && typeof bVal === "number") return sortAsc ? aVal - bVal : bVal - aVal;
      return sortAsc ? String(aVal).localeCompare(String(bVal)) : String(bVal).localeCompare(String(aVal));
    });
    return feeds;
  }, [data, sortField, sortAsc, filterGrade, filterMonitor]);

  if (isLoading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 400 }}>
        <RefreshCw size={24} className="animate-spin" color="#1e90ff" />
      </div>
    );
  }

  const d = data!;
  const { summary } = d;

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "32px 24px" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 8, display: "flex", alignItems: "center", gap: 10 }}>
            <Star size={24} color="#ffa502" /> Feed Quality Scoring
          </h1>
          <p style={{ color: "#888", fontSize: 14 }}>
            Each feed is scored 0-100 based on article frequency (40pts), freshness (30pts), and reliability (30pts).
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          <RefreshCw size={14} style={{ marginRight: 6 }} /> Refresh
        </Button>
      </div>

      {/* Summary cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 14, marginBottom: 24 }}>
        <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 10, padding: "18px 14px", textAlign: "center" }}>
          <div style={{ fontSize: 28, fontWeight: 800, color: "#1e90ff" }}>{summary.total}</div>
          <div style={{ fontSize: 11, color: "#888", marginTop: 4 }}>Total Feeds</div>
        </div>
        <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 10, padding: "18px 14px", textAlign: "center" }}>
          <div style={{ fontSize: 28, fontWeight: 800, color: "#ffa502" }}>{summary.avgScore}</div>
          <div style={{ fontSize: 11, color: "#888", marginTop: 4 }}>Avg Score</div>
        </div>
        {(["A", "B", "C", "D", "F"] as const).map(grade => (
          <div key={grade} style={{
            background: GRADE_COLORS[grade].bg, border: `1px solid ${GRADE_COLORS[grade].border}`,
            borderRadius: 10, padding: "18px 14px", textAlign: "center", cursor: "pointer",
          }} onClick={() => setFilterGrade(filterGrade === grade ? "ALL" : grade)}>
            <div style={{ fontSize: 28, fontWeight: 800, color: GRADE_COLORS[grade].text }}>{summary.gradeDistribution[grade]}</div>
            <div style={{ fontSize: 11, color: "#888", marginTop: 4 }}>Grade {grade}</div>
          </div>
        ))}
      </div>

      {/* Top / Bottom performers */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
        <div style={{ background: "rgba(46,213,115,0.04)", border: "1px solid rgba(46,213,115,0.12)", borderRadius: 10, padding: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 12 }}>
            <Award size={16} color="#2ed573" />
            <span style={{ fontSize: 14, fontWeight: 700 }}>Top Performers</span>
          </div>
          {summary.topPerformers.map((f, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0" }}>
              <span style={{ fontSize: 12, color: "#888", width: 20 }}>#{i + 1}</span>
              <span style={{ fontSize: 13, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
              <Badge style={{ ...GRADE_COLORS[f.grade], fontSize: 10, fontWeight: 700, color: GRADE_COLORS[f.grade].text, background: GRADE_COLORS[f.grade].bg }}>{f.grade}</Badge>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#2ed573" }}>{f.score}</span>
            </div>
          ))}
        </div>
        <div style={{ background: "rgba(255,71,87,0.04)", border: "1px solid rgba(255,71,87,0.12)", borderRadius: 10, padding: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 12 }}>
            <AlertTriangle size={16} color="#ff4757" />
            <span style={{ fontSize: 14, fontWeight: 700 }}>Needs Attention</span>
          </div>
          {summary.bottomPerformers.map((f, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0" }}>
              <span style={{ fontSize: 12, color: "#888", width: 20 }}>#{summary.total - i}</span>
              <span style={{ fontSize: 13, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
              <Badge style={{ ...GRADE_COLORS[f.grade], fontSize: 10, fontWeight: 700, color: GRADE_COLORS[f.grade].text, background: GRADE_COLORS[f.grade].bg }}>{f.grade}</Badge>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#ff4757" }}>{f.score}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <Filter size={14} color="#888" />
        <select
          value={filterGrade}
          onChange={e => setFilterGrade(e.target.value)}
          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 6, padding: "6px 10px", fontSize: 12, color: "inherit" }}
        >
          <option value="ALL">All Grades</option>
          {["A", "B", "C", "D", "F"].map(g => <option key={g} value={g}>Grade {g}</option>)}
        </select>
        <select
          value={filterMonitor}
          onChange={e => setFilterMonitor(e.target.value)}
          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 6, padding: "6px 10px", fontSize: 12, color: "inherit" }}
        >
          <option value="ALL">All Monitors</option>
          {Object.entries(MONITOR_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <span style={{ fontSize: 12, color: "#888" }}>{filteredFeeds.length} feeds</span>
      </div>

      {/* Feed table */}
      <div style={{ overflowX: "auto", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 10 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
              {[
                { field: "name" as SortField, label: "Feed Name", width: "auto" },
                { field: "totalScore" as SortField, label: "Score", width: 70 },
                { field: "frequencyScore" as SortField, label: "Frequency", width: 90 },
                { field: "freshnessScore" as SortField, label: "Freshness", width: 90 },
                { field: "reliabilityScore" as SortField, label: "Reliability", width: 90 },
              ].map(col => (
                <th key={col.field}
                  onClick={() => toggleSort(col.field)}
                  style={{ padding: "10px 12px", textAlign: "left", cursor: "pointer", fontWeight: 600, fontSize: 11, color: "#888", width: col.width, whiteSpace: "nowrap" }}
                >
                  {col.label}
                  {sortField === col.field && (sortAsc ? <ChevronUp size={11} style={{ marginLeft: 2 }} /> : <ChevronDown size={11} style={{ marginLeft: 2 }} />)}
                </th>
              ))}
              <th style={{ padding: "10px 12px", textAlign: "center", fontWeight: 600, fontSize: 11, color: "#888", width: 60 }}>Grade</th>
              <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 600, fontSize: 11, color: "#888", width: 80 }}>Monitor</th>
              <th style={{ padding: "10px 12px", textAlign: "left", fontWeight: 600, fontSize: 11, color: "#888", width: 60 }}>Region</th>
            </tr>
          </thead>
          <tbody>
            {filteredFeeds.map(feed => {
              const gc = GRADE_COLORS[feed.grade];
              return (
                <tr key={feed.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                  <td style={{ padding: "10px 12px" }}>
                    <div style={{ fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 300 }}>
                      {feed.name}
                    </div>
                    <div style={{ fontSize: 10, color: "#666", marginTop: 2 }}>
                      {feed.entriesPerDay}/day &middot; {feed.hoursSincePolled < 999 ? `${feed.hoursSincePolled}h ago` : "never polled"}
                    </div>
                  </td>
                  <td style={{ padding: "10px 12px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{
                        width: 40, height: 6, borderRadius: 3, background: "rgba(255,255,255,0.06)", overflow: "hidden",
                      }}>
                        <div style={{
                          width: `${feed.totalScore}%`, height: "100%", borderRadius: 3,
                          background: gc.text,
                        }} />
                      </div>
                      <span style={{ fontWeight: 700, fontSize: 13, color: gc.text }}>{feed.totalScore}</span>
                    </div>
                  </td>
                  <td style={{ padding: "10px 12px" }}>
                    <ScoreBar value={feed.frequencyScore} max={40} color="#1e90ff" />
                  </td>
                  <td style={{ padding: "10px 12px" }}>
                    <ScoreBar value={feed.freshnessScore} max={30} color="#2ed573" />
                  </td>
                  <td style={{ padding: "10px 12px" }}>
                    <ScoreBar value={feed.reliabilityScore} max={30} color="#9c5fff" />
                  </td>
                  <td style={{ padding: "10px 12px", textAlign: "center" }}>
                    <Badge style={{ background: gc.bg, color: gc.text, border: `1px solid ${gc.border}`, fontWeight: 700, fontSize: 12 }}>
                      {feed.grade}
                    </Badge>
                  </td>
                  <td style={{ padding: "10px 12px" }}>
                    <span style={{ fontSize: 11, color: "#888" }}>{MONITOR_LABELS[feed.monitorId] || feed.monitorId}</span>
                  </td>
                  <td style={{ padding: "10px 12px" }}>
                    <Badge variant="outline" style={{ fontSize: 10 }}>{feed.region}</Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ScoreBar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <div style={{ width: 36, height: 5, borderRadius: 3, background: "rgba(255,255,255,0.06)", overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", borderRadius: 3, background: color }} />
      </div>
      <span style={{ fontSize: 11, color: "#888" }}>{value}/{max}</span>
    </div>
  );
}
