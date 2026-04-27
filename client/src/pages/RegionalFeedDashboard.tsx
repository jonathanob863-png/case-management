/**
 * Regional Feed Dashboard — Choropleth world map + country-selector showing feed coverage
 * per region, monitor distribution, and geographic intelligence gaps.
 * Click a country on the map to open a side panel with feed details + risk profile link.
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Globe, MapPin, BarChart2, Rss, ChevronRight, ExternalLink,
  AlertTriangle, CheckCircle, TrendingUp, Filter, Plus, Shield, X, Download, FileText
} from "lucide-react";
import WorldChoroplethMap from "@/components/WorldChoroplethMap";
import { STALE_REALTIME } from "../lib/queryConfig";

// ── Country → Region mapping (matches awesomeRssFeeds.ts) ─────────────────────
const COUNTRY_DATA: { name: string; code: string; region: string; flag: string }[] = [
  { name: "United States", code: "Us", region: "AMER", flag: "🇺🇸" },
  { name: "Canada", code: "Canada", region: "AMER", flag: "🇨🇦" },
  { name: "Mexico", code: "Mexico", region: "LATAM", flag: "🇲🇽" },
  { name: "Brazil", code: "Brazil", region: "LATAM", flag: "🇧🇷" },
  { name: "United Kingdom", code: "Uk", region: "EMEA", flag: "🇬🇧" },
  { name: "Germany", code: "Germany", region: "EMEA", flag: "🇩🇪" },
  { name: "France", code: "France", region: "EMEA", flag: "🇫🇷" },
  { name: "Italy", code: "Italy", region: "EMEA", flag: "🇮🇹" },
  { name: "Spain", code: "Spain", region: "EMEA", flag: "🇪🇸" },
  { name: "Poland", code: "Poland", region: "EMEA", flag: "🇵🇱" },
  { name: "Ireland", code: "Ireland", region: "EMEA", flag: "🇮🇪" },
  { name: "Ukraine", code: "Ukraine", region: "EMEA", flag: "🇺🇦" },
  { name: "Russia", code: "Russia", region: "EMEA", flag: "🇷🇺" },
  { name: "South Africa", code: "South Africa", region: "EMEA", flag: "🇿🇦" },
  { name: "Nigeria", code: "Nigeria", region: "EMEA", flag: "🇳🇬" },
  { name: "India", code: "India", region: "APAC", flag: "🇮🇳" },
  { name: "Japan", code: "Japan", region: "APAC", flag: "🇯🇵" },
  { name: "Australia", code: "Australia", region: "APAC", flag: "🇦🇺" },
  { name: "Philippines", code: "Philippines", region: "APAC", flag: "🇵🇭" },
  { name: "Indonesia", code: "Indonesia", region: "APAC", flag: "🇮🇩" },
];

const REGIONS = [
  { id: "ALL", label: "All Regions", color: "#4f8ef7" },
  { id: "AMER", label: "Americas", color: "#2ed573" },
  { id: "EMEA", label: "EMEA", color: "#ffa502" },
  { id: "APAC", label: "APAC", color: "#9c5fff" },
  { id: "LATAM", label: "LATAM", color: "#ff4757" },
  { id: "GLOBAL", label: "Global (no country)", color: "#64748b" },
];

const MONITORS = [
  { id: "elections", label: "Elections & Politics", color: "#4f8ef7" },
  { id: "worldleaders", label: "World Leaders", color: "#9c5fff" },
  { id: "protest", label: "Protests & Unrest", color: "#ff4757" },
  { id: "cyber", label: "Cyber Threats", color: "#06b6d4" },
  { id: "naval", label: "Naval & Maritime", color: "#3b82f6" },
  { id: "idc", label: "IDC / Intelligence", color: "#ffa502" },
  { id: "insider", label: "Insider Threats", color: "#f97316" },
];

const S = {
  muted: "var(--muted-foreground)",
  border: "rgba(255,255,255,0.08)",
  cardBg: "rgba(255,255,255,0.03)",
  accent: "#4f8ef7",
};

export default function RegionalFeedDashboard() {
  const [selectedRegion, setSelectedRegion] = useState("ALL");
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);

  // Fetch all feed sources from DB
  const feedSources = trpc.rssFeeds.list.useQuery(undefined, { staleTime: STALE_REALTIME });
  const feeds = feedSources.data ?? [];

  // ── Computed stats ──────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const byRegion: Record<string, number> = {};
    const byMonitor: Record<string, number> = {};
    const byCountry: Record<string, number> = {};
    const activeCount = feeds.filter((f: any) => f.is_active).length;

    feeds.forEach((f: any) => {
      const r = f.region || "GLOBAL";
      byRegion[r] = (byRegion[r] || 0) + 1;
      byMonitor[f.monitor_id] = (byMonitor[f.monitor_id] || 0) + 1;

      // Extract country from feed name (in parentheses)
      const match = f.name?.match(/\(([A-Za-z ]+)\)$/);
      if (match) {
        byCountry[match[1]] = (byCountry[match[1]] || 0) + 1;
      }
    });

    return { byRegion, byMonitor, byCountry, total: feeds.length, active: activeCount };
  }, [feeds]);

  // Filter countries by selected region
  const filteredCountries = useMemo(() => {
    if (selectedRegion === "ALL") return COUNTRY_DATA;
    return COUNTRY_DATA.filter(c => c.region === selectedRegion);
  }, [selectedRegion]);

  // Feeds for selected country
  const countryFeeds = useMemo(() => {
    if (!selectedCountry) return [];
    return feeds.filter((f: any) => {
      const match = f.name?.match(/\(([A-Za-z ]+)\)$/);
      return match && match[1] === selectedCountry;
    });
  }, [feeds, selectedCountry]);

  const maxCountryFeeds = useMemo(() => {
    return Math.max(...COUNTRY_DATA.map(c => stats.byCountry[c.code] || 0), 1);
  }, [stats.byCountry]);

  // Prepare data for choropleth map
  const choroplethData = useMemo(() => {
    return COUNTRY_DATA.map(c => ({
      code: c.code,
      name: c.name,
      feedCount: stats.byCountry[c.code] || 0,
      region: c.region,
      flag: c.flag,
    }));
  }, [stats.byCountry]);

  const selectedCountryData = COUNTRY_DATA.find(c => c.code === selectedCountry);

  // ── Gap Analysis Report Export ─────────────────────────────────────────────
  const exportGapReport = () => {
    const now = new Date().toISOString().slice(0, 10);
    const lines: string[] = [];

    lines.push("REGIONAL FEED COVERAGE — GAP ANALYSIS REPORT");
    lines.push(`Generated: ${now}`);
    lines.push(`Total Feeds: ${stats.total} | Active: ${stats.active}`);
    lines.push("=".repeat(70));
    lines.push("");

    // Executive Summary
    lines.push("EXECUTIVE SUMMARY");
    lines.push("-".repeat(40));
    const coveredCountries = COUNTRY_DATA.filter(c => (stats.byCountry[c.code] || 0) > 0);
    const gapCountries = COUNTRY_DATA.filter(c => (stats.byCountry[c.code] || 0) === 0);
    const weakCountries = COUNTRY_DATA.filter(c => {
      const count = stats.byCountry[c.code] || 0;
      return count > 0 && count < 5;
    });
    lines.push(`Countries with coverage: ${coveredCountries.length} / ${COUNTRY_DATA.length}`);
    lines.push(`Countries with NO coverage: ${gapCountries.length}`);
    lines.push(`Countries with WEAK coverage (<5 feeds): ${weakCountries.length}`);
    lines.push("");

    // Regional Breakdown
    lines.push("REGIONAL BREAKDOWN");
    lines.push("-".repeat(40));
    REGIONS.filter(r => r.id !== "ALL").forEach(region => {
      const count = stats.byRegion[region.id] || 0;
      const regionCountries = COUNTRY_DATA.filter(c => c.region === region.id);
      const coveredInRegion = regionCountries.filter(c => (stats.byCountry[c.code] || 0) > 0).length;
      const status = count === 0 ? "[CRITICAL GAP]" : count < 10 ? "[WEAK]" : count < 30 ? "[MODERATE]" : "[STRONG]";
      lines.push(`  ${region.label.padEnd(20)} ${String(count).padStart(4)} feeds | ${coveredInRegion}/${regionCountries.length} countries | ${status}`);
    });
    lines.push("");

    // Monitor Distribution
    lines.push("MONITOR DISTRIBUTION");
    lines.push("-".repeat(40));
    MONITORS.forEach(m => {
      const count = stats.byMonitor[m.id] || 0;
      const bar = "\u2588".repeat(Math.min(Math.round(count / 3), 30));
      lines.push(`  ${m.label.padEnd(22)} ${String(count).padStart(4)} feeds  ${bar}`);
    });
    lines.push("");

    // Critical Gaps
    if (gapCountries.length > 0) {
      lines.push("CRITICAL GAPS — NO COVERAGE");
      lines.push("-".repeat(40));
      gapCountries.forEach(c => {
        lines.push(`  ${c.flag} ${c.name.padEnd(20)} Region: ${c.region.padEnd(6)} — 0 feeds`);
      });
      lines.push("");
    }

    // Weak Coverage
    if (weakCountries.length > 0) {
      lines.push("WEAK COVERAGE — BELOW 5 FEEDS");
      lines.push("-".repeat(40));
      weakCountries.forEach(c => {
        lines.push(`  ${c.flag} ${c.name.padEnd(20)} Region: ${c.region.padEnd(6)} — ${stats.byCountry[c.code] || 0} feeds`);
      });
      lines.push("");
    }

    // Strong Coverage
    const strongCountries = COUNTRY_DATA.filter(c => (stats.byCountry[c.code] || 0) >= 10).sort((a, b) => (stats.byCountry[b.code] || 0) - (stats.byCountry[a.code] || 0));
    if (strongCountries.length > 0) {
      lines.push("STRONG COVERAGE — 10+ FEEDS");
      lines.push("-".repeat(40));
      strongCountries.forEach(c => {
        lines.push(`  ${c.flag} ${c.name.padEnd(20)} Region: ${c.region.padEnd(6)} — ${stats.byCountry[c.code]} feeds`);
      });
      lines.push("");
    }

    // Recommendations
    lines.push("RECOMMENDATIONS");
    lines.push("-".repeat(40));
    if (gapCountries.length > 0) {
      lines.push(`  1. PRIORITY: Add feeds for ${gapCountries.slice(0, 5).map(c => c.name).join(", ")}${gapCountries.length > 5 ? ` (+${gapCountries.length - 5} more)` : ""}`);
    }
    if (weakCountries.length > 0) {
      lines.push(`  2. STRENGTHEN: Increase feed count for ${weakCountries.slice(0, 5).map(c => c.name).join(", ")}`);
    }
    const underservedMonitors = MONITORS.filter(m => (stats.byMonitor[m.id] || 0) < 10);
    if (underservedMonitors.length > 0) {
      lines.push(`  3. DIVERSIFY: Add more feeds for monitors: ${underservedMonitors.map(m => m.label).join(", ")}`);
    }
    lines.push(`  4. Use Feed Discovery to search RSSHub for feeds in gap countries`);
    lines.push(`  5. Enable AI Auto-Categorise on OPML imports to accelerate onboarding`);
    lines.push("");
    lines.push("=".repeat(70));
    lines.push("End of Report");

    // Download as text file
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `feed-gap-analysis-${now}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Gap analysis report downloaded");
  };

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: "rgba(79,142,247,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Globe size={20} color={S.accent} />
          </div>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Regional Feed Coverage</h1>
            <p style={{ fontSize: 13, color: S.muted, margin: 0 }}>
              Geographic intelligence coverage across {COUNTRY_DATA.length} countries and {REGIONS.length - 1} regions
            </p>
          </div>
          <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            <Button variant="outline" size="sm" onClick={exportGapReport}
              style={{ background: "rgba(255,165,2,0.08)", color: "#ffa502", borderColor: "rgba(255,165,2,0.3)" }}>
              <Download size={14} style={{ marginRight: 6 }} /> Export Gap Report
            </Button>
            <Button variant="outline" size="sm" onClick={() => feedSources.refetch()}>
              Refresh
            </Button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 12, marginBottom: 24 }}>
        {[
          { label: "Total Feeds", value: stats.total, color: S.accent, icon: Rss },
          { label: "Active Feeds", value: stats.active, color: "#2ed573", icon: CheckCircle },
          { label: "Countries", value: Object.keys(stats.byCountry).length, color: "#9c5fff", icon: MapPin },
          { label: "Monitors", value: Object.keys(stats.byMonitor).length, color: "#ffa502", icon: BarChart2 },
          { label: "Regions", value: Object.keys(stats.byRegion).length, color: "#ff4757", icon: Globe },
        ].map((card, i) => {
          const Icon = card.icon;
          return (
            <div key={i} style={{ background: S.cardBg, border: `1px solid ${S.border}`, borderRadius: 12, padding: "16px 18px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <Icon size={14} color={card.color} />
                <span style={{ fontSize: 11, color: S.muted, textTransform: "uppercase", letterSpacing: 0.5 }}>{card.label}</span>
              </div>
              <div style={{ fontSize: 28, fontWeight: 800, color: card.color }}>{card.value}</div>
            </div>
          );
        })}
      </div>

      {/* ═══ CHOROPLETH WORLD MAP ═══ */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10, display: "flex", alignItems: "center", gap: 8 }}>
          <Globe size={16} color={S.accent} /> Intelligence Coverage Map
          <span style={{ fontSize: 11, color: S.muted, fontWeight: 400 }}>— click a country to drill down</span>
        </div>
        <WorldChoroplethMap
          countries={choroplethData}
          selectedCountry={selectedCountry}
          onSelectCountry={setSelectedCountry}
          maxFeeds={maxCountryFeeds}
        />
      </div>

      {/* Region Distribution Bar */}
      <div style={{ background: S.cardBg, border: `1px solid ${S.border}`, borderRadius: 12, padding: 18, marginBottom: 24 }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
          <BarChart2 size={16} color={S.accent} /> Feed Distribution by Region
        </div>
        <div style={{ display: "flex", gap: 2, height: 32, borderRadius: 8, overflow: "hidden", marginBottom: 12 }}>
          {REGIONS.filter(r => r.id !== "ALL").map(region => {
            const count = stats.byRegion[region.id] || 0;
            const pct = stats.total > 0 ? (count / stats.total) * 100 : 0;
            if (pct === 0) return null;
            return (
              <div key={region.id} style={{
                width: `${pct}%`, background: region.color, display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 11, fontWeight: 700, color: "#fff", cursor: "pointer", minWidth: pct > 3 ? "auto" : 0,
                transition: "opacity 0.2s", opacity: selectedRegion === "ALL" || selectedRegion === region.id ? 1 : 0.3
              }} onClick={() => setSelectedRegion(region.id === selectedRegion ? "ALL" : region.id)}
                title={`${region.label}: ${count} feeds (${pct.toFixed(1)}%)`}>
                {pct > 8 ? `${region.label} (${count})` : pct > 4 ? count : ""}
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          {REGIONS.filter(r => r.id !== "ALL").map(region => (
            <div key={region.id} style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", opacity: selectedRegion === "ALL" || selectedRegion === region.id ? 1 : 0.4 }}
              onClick={() => setSelectedRegion(region.id === selectedRegion ? "ALL" : region.id)}>
              <div style={{ width: 10, height: 10, borderRadius: 3, background: region.color }} />
              <span style={{ fontSize: 12, color: S.muted }}>{region.label}: <strong style={{ color: "var(--foreground)" }}>{stats.byRegion[region.id] || 0}</strong></span>
            </div>
          ))}
        </div>
      </div>

      {/* Monitor Distribution */}
      <div style={{ background: S.cardBg, border: `1px solid ${S.border}`, borderRadius: 12, padding: 18, marginBottom: 24 }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
          <TrendingUp size={16} color={S.accent} /> Feed Distribution by Monitor
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10 }}>
          {MONITORS.map(monitor => {
            const count = stats.byMonitor[monitor.id] || 0;
            const pct = stats.total > 0 ? (count / stats.total) * 100 : 0;
            return (
              <div key={monitor.id} style={{ padding: "12px 14px", background: "rgba(0,0,0,0.2)", borderRadius: 8, border: `1px solid ${S.border}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 600 }}>{monitor.label}</span>
                  <span style={{ fontSize: 18, fontWeight: 800, color: monitor.color }}>{count}</span>
                </div>
                <div style={{ height: 4, background: "rgba(255,255,255,0.05)", borderRadius: 2 }}>
                  <div style={{ height: "100%", width: `${pct}%`, background: monitor.color, borderRadius: 2, transition: "width 0.3s" }} />
                </div>
                <div style={{ fontSize: 10, color: S.muted, marginTop: 4 }}>{pct.toFixed(1)}% of total</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Region Filter Tabs */}
      <div style={{ display: "flex", gap: 6, marginBottom: 16, flexWrap: "wrap" }}>
        {REGIONS.map(region => (
          <button key={region.id} onClick={() => { setSelectedRegion(region.id); setSelectedCountry(null); }}
            style={{
              padding: "8px 16px", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer",
              background: selectedRegion === region.id ? region.color : "rgba(255,255,255,0.05)",
              color: selectedRegion === region.id ? "#fff" : S.muted,
              border: `1px solid ${selectedRegion === region.id ? region.color : S.border}`,
              transition: "all 0.2s"
            }}>
            {region.label}
          </button>
        ))}
      </div>

      {/* Country Grid + Detail Panel */}
      <div style={{ display: "grid", gridTemplateColumns: selectedCountry ? "1fr 1fr" : "1fr", gap: 20 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}>
            <MapPin size={16} color={S.accent} /> Country Coverage ({filteredCountries.length} countries)
          </div>
          <div style={{ display: "grid", gap: 6 }}>
            {filteredCountries.map(country => {
              const count = stats.byCountry[country.code] || 0;
              const barWidth = maxCountryFeeds > 0 ? (count / maxCountryFeeds) * 100 : 0;
              const isSelected = selectedCountry === country.code;
              const hasGap = count < 5;
              return (
                <div key={country.code} role="button" tabIndex={0} onClick={() => setSelectedCountry(isSelected ? null : country.code)}
                  style={{
                    display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderRadius: 8, cursor: "pointer",
                    background: isSelected ? "rgba(79,142,247,0.1)" : "rgba(0,0,0,0.15)",
                    border: `1px solid ${isSelected ? "rgba(79,142,247,0.4)" : S.border}`,
                    transition: "all 0.2s"
                  }}>
                  <span style={{ fontSize: 20, width: 28, textAlign: "center" }}>{country.flag}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>{country.name}</span>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        {hasGap && count > 0 && (
                          <span title="Low coverage — consider adding more feeds"><AlertTriangle size={12} color="#ffa502" /></span>
                        )}
                        {count === 0 && (
                          <Badge variant="outline" style={{ borderColor: "rgba(255,71,87,0.3)", color: "#ff4757", fontSize: 10 }}>No feeds</Badge>
                        )}
                        <span style={{ fontSize: 14, fontWeight: 800, color: count > 10 ? "#2ed573" : count > 5 ? "#ffa502" : count > 0 ? "#ff4757" : S.muted }}>
                          {count}
                        </span>
                      </div>
                    </div>
                    <div style={{ height: 4, background: "rgba(255,255,255,0.05)", borderRadius: 2 }}>
                      <div style={{
                        height: "100%", width: `${barWidth}%`, borderRadius: 2, transition: "width 0.3s",
                        background: count > 10 ? "#2ed573" : count > 5 ? "#ffa502" : count > 0 ? "#ff4757" : "transparent"
                      }} />
                    </div>
                  </div>
                  <ChevronRight size={14} color={S.muted} style={{ opacity: isSelected ? 1 : 0.3 }} />
                </div>
              );
            })}
          </div>
        </div>

        {/* ═══ Country Detail Side Panel ═══ */}
        {selectedCountry && selectedCountryData && (
          <div style={{ position: "sticky", top: 20 }}>
            {/* Panel Header */}
            <div style={{
              background: S.cardBg, border: `1px solid ${S.border}`, borderRadius: 12, padding: 18, marginBottom: 12
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 28 }}>{selectedCountryData.flag}</span>
                  <div>
                    <h3 style={{ fontSize: 16, fontWeight: 800, margin: 0 }}>{selectedCountryData.name}</h3>
                    <span style={{ fontSize: 12, color: S.muted }}>
                      {selectedCountryData.region} Region — {countryFeeds.length} feeds active
                    </span>
                  </div>
                </div>
                <button onClick={() => setSelectedCountry(null)} style={{ background: "none", border: "none", cursor: "pointer", color: S.muted, padding: 4 }}>
                  <X size={16} />
                </button>
              </div>

              {/* Risk Profile Link */}
              <a href={`/country-risk-assessment?country=${encodeURIComponent(selectedCountryData.name)}`}
                style={{
                  display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", borderRadius: 8,
                  background: "rgba(156,95,255,0.08)", border: "1px solid rgba(156,95,255,0.2)",
                  textDecoration: "none", color: "var(--foreground)", transition: "all 0.2s"
                }}>
                <Shield size={16} color="#9c5fff" />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 700 }}>View Country Risk Profile</div>
                  <div style={{ fontSize: 10, color: S.muted }}>Compliance data, sanctions status, and risk indicators</div>
                </div>
                <ExternalLink size={12} color="#9c5fff" />
              </a>
            </div>

            {/* Feed List */}
            {countryFeeds.length === 0 ? (
              <div style={{ background: "rgba(255,71,87,0.08)", border: "1px solid rgba(255,71,87,0.2)", borderRadius: 12, padding: 24, textAlign: "center" }}>
                <AlertTriangle size={24} color="#ff4757" style={{ marginBottom: 8 }} />
                <div style={{ fontWeight: 700, fontSize: 14, color: "#ff4757", marginBottom: 4 }}>Coverage Gap Detected</div>
                <p style={{ fontSize: 12, color: S.muted, marginBottom: 12 }}>
                  No feeds configured for this country. Visit Feed Discovery to add sources.
                </p>
                <Button size="sm" onClick={() => { window.location.href = "/feed-discovery"; }}
                  style={{ background: "rgba(79,142,247,0.2)", color: S.accent, border: "1px solid rgba(79,142,247,0.3)" }}>
                  <Plus size={12} style={{ marginRight: 4 }} /> Discover Feeds
                </Button>
              </div>
            ) : (
              <div style={{ display: "grid", gap: 6 }}>
                {countryFeeds.map((feed: any, i: number) => (
                  <div key={i} style={{
                    display: "flex", alignItems: "center", gap: 10, padding: "10px 14px",
                    background: feed.is_active ? "rgba(46,213,115,0.04)" : "rgba(255,255,255,0.02)",
                    border: `1px solid ${feed.is_active ? "rgba(46,213,115,0.15)" : S.border}`,
                    borderRadius: 8
                  }}>
                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: feed.is_active ? "#2ed573" : "#64748b", flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {feed.name?.replace(/\s*\([^)]+\)$/, "")}
                      </div>
                      <div style={{ fontSize: 10, color: S.muted }}>
                        Monitor: {MONITORS.find(m => m.id === feed.monitor_id)?.label || feed.monitor_id}
                      </div>
                    </div>
                    <Badge variant="outline" style={{ fontSize: 9, borderColor: S.border }}>
                      {feed.monitor_id}
                    </Badge>
                    <a href={feed.feed_url} target="_blank" rel="noopener noreferrer" style={{ color: S.muted, flexShrink: 0 }}>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                ))}
              </div>
            )}

            {/* UK Police Crime Data (UK only) */}
            {selectedCountryData.code === "Uk" && (
              <RegionalUkPolicePanel />
            )}

            {/* Public Holidays */}
            <RegionalHolidaysPanel country={selectedCountryData.code === "Us" ? "US" : selectedCountryData.code === "Uk" ? "GB" : selectedCountryData.code} />
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── UK Police Crime Panel ────────────────────────────────────────────────────────────────── */
function RegionalUkPolicePanel() {
  const [lat, setLat] = useState("51.5074");
  const [lng, setLng] = useState("-0.1278");
  const [enabled, setEnabled] = useState(false);

  const crimeQ = trpc.publicApis.getUkCrimes.useQuery(
    { lat: parseFloat(lat.trim()), lng: parseFloat(lng.trim()) },
    { enabled: enabled && !!lat.trim() && !!lng.trim() }
  );

  return (
    <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: 14, marginTop: 12 }}>
      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
        <Shield size={14} color="#1e90ff" /> UK Street-Level Crime
      </div>
      <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
        <input placeholder="Lat" value={lat} onChange={e => { setLat(e.target.value); setEnabled(false); }}
          style={{ flex: 1, fontSize: 11, padding: "4px 8px", borderRadius: 6, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--foreground)" }} />
        <input placeholder="Lng" value={lng} onChange={e => { setLng(e.target.value); setEnabled(false); }}
          style={{ flex: 1, fontSize: 11, padding: "4px 8px", borderRadius: 6, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--foreground)" }} />
        <Button size="sm" onClick={() => setEnabled(true)} style={{ fontSize: 10, height: 28 }}>Search</Button>
      </div>
      {enabled && crimeQ.isLoading && <div style={{ fontSize: 11, color: "#64748b" }}>Loading crime data...</div>}
      {enabled && crimeQ.data && Array.isArray(crimeQ.data) && (
        <div style={{ fontSize: 11, color: "var(--foreground)" }}>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>{crimeQ.data.length} crimes reported nearby</div>
          {crimeQ.data.slice(0, 5).map((c: any, i: number) => (
            <div key={i} style={{ padding: "4px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
              <span style={{ fontWeight: 600 }}>{c.category?.replace(/-/g, " ")}</span>
              <span style={{ color: "#64748b", marginLeft: 6 }}>{c.month}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Public Holidays Panel ─────────────────────────────────────────────────────────────── */
function RegionalHolidaysPanel({ country }: { country: string }) {
  const year = new Date().getFullYear();
  const holidaysQ = trpc.publicApis.getPublicHolidays.useQuery(
    { country, year }, { staleTime: STALE_REALTIME, enabled: !!country });

  return (
    <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: 14, marginTop: 12 }}>
      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
        <Globe size={14} color="#ffa502" /> Public Holidays {year}
      </div>
      {holidaysQ.isLoading && <div style={{ fontSize: 11, color: "#64748b" }}>Loading holidays...</div>}
      {holidaysQ.data && Array.isArray((holidaysQ.data as any)?.holidays ?? holidaysQ.data) && (
        <div style={{ display: "grid", gap: 4 }}>
          {((holidaysQ.data as any)?.holidays ?? holidaysQ.data).slice(0, 10).map((h: any, i: number) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 11, padding: "3px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
              <span style={{ fontWeight: 600 }}>{h.name}</span>
              <span style={{ color: "#64748b" }}>{h.date?.iso ?? h.date}</span>
            </div>
          ))}
        </div>
      )}
      {holidaysQ.error && <div style={{ fontSize: 11, color: "#ff4757" }}>Requires Calendarific API key</div>}
    </div>
  );
}
