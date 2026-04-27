import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { formatDistanceToNow } from "date-fns";
import { trpc } from "@/lib/trpc";
import { MapView } from "@/components/Map";
import {
  Loader2, MapPin, AlertTriangle, X, Clock, ChevronDown, ChevronUp,
  Globe, BarChart2, Shield, ExternalLink, Filter,
  TrendingUp, TrendingDown, Minus, Siren, Heart, Activity, Car, Flame,
  Sword, Zap, DollarSign, CloudLightning, Layers
} from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { STALE_STANDARD } from "../lib/queryConfig";

const SEV_CONFIG: Record<string, { color: string; label: string; level: number; bg: string; border: string }> = {
  critical: { color: "#ef4444", label: "S1", level: 1, bg: "rgba(239,68,68,0.15)", border: "rgba(239,68,68,0.4)" },
  high:     { color: "#f97316", label: "S2", level: 2, bg: "rgba(249,115,22,0.15)", border: "rgba(249,115,22,0.4)" },
  medium:   { color: "#eab308", label: "S3", level: 3, bg: "rgba(234,179,8,0.15)",  border: "rgba(234,179,8,0.4)"  },
  low:      { color: "#22c55e", label: "S4", level: 4, bg: "rgba(34,197,94,0.15)",  border: "rgba(34,197,94,0.4)"  },
  info:     { color: "#3b82f6", label: "S5", level: 5, bg: "rgba(59,130,246,0.15)", border: "rgba(59,130,246,0.4)" },
};

// Country risk colors for choropleth
const RISK_COLORS: Record<string, string> = {
  "Critical":      "#ef444488",
  "High":          "#f9731688",
  "Medium-High":   "#f59e0b88",
  "Medium":        "#eab30888",
  "Medium-Low":    "#84cc1688",
  "Low":           "#22c55e88",
};
// Approximate capital city lat/lng by ISO-2 country code for choropleth circles
const COUNTRY_COORDS: Record<string, [number, number]> = {
  GB:[51.5,-0.12], US:[38.9,-77.0], DE:[52.5,13.4], FR:[48.9,2.3], IT:[41.9,12.5],
  ES:[40.4,-3.7], NL:[52.4,4.9], BE:[50.8,4.4], CH:[46.9,7.4], AT:[48.2,16.4],
  SE:[59.3,18.1], NO:[59.9,10.7], DK:[55.7,12.6], FI:[60.2,24.9], PL:[52.2,21.0],
  RU:[55.8,37.6], UA:[50.5,30.5], TR:[39.9,32.9], SA:[24.7,46.7], AE:[24.5,54.4],
  IL:[31.8,35.2], EG:[30.0,31.2], ZA:[25.7,28.2], NG:[9.1,7.4], KE:[1.3,36.8],
  IN:[28.6,77.2], CN:[39.9,116.4], JP:[35.7,139.7], KR:[37.6,126.9], AU:[-35.3,149.1],
  BR:[-15.8,-47.9], MX:[19.4,-99.1], AR:[-34.6,-58.4], CA:[45.4,-75.7], CO:[4.7,-74.1],
  PK:[33.7,73.1], AF:[34.5,69.2], IQ:[33.3,44.4], IR:[35.7,51.4], SY:[33.5,36.3],
  LY:[32.9,13.2], SO:[2.0,45.3], YE:[15.4,44.2], VE:[10.5,-66.9], MM:[19.7,96.1],
  PH:[14.6,121.0], ID:[-6.2,106.8], TH:[13.8,100.5], VN:[21.0,105.8], MY:[3.1,101.7],
};


function timeAgo(ts: number | string | null | undefined): string {
  if (!ts) return "";
  const ms = typeof ts === "number" ? ts : new Date(ts).getTime();
  const diff = Date.now() - ms;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function getSevKey(sev: string | null | undefined): string {
  return (sev ?? "info").toLowerCase();
}

export default function GeoIntelMap() {
  const [activeSeverities, setActiveSeverities] = useState<Set<string>>(
    new Set(["critical", "high", "medium", "low", "info"])
  );
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [selectedEntry, setSelectedEntry] = useState<any>(null);
  const [selectedCountry, setSelectedCountry] = useState<any>(null);
  const [showIntelTable, setShowIntelTable] = useState(true);
  const [showChoropleth, setShowChoropleth] = useState(false);
  const [activeLayers, setActiveLayers] = useState<Set<string>>(new Set());
  const [showLayerPanel, setShowLayerPanel] = useState(false);
  const dataLayersRef = useRef<any[]>([]);
  const [, navigate] = useLocation();
  const [tableSearch, setTableSearch] = useState("");
  const [tableSortCol, setTableSortCol] = useState<"severity" | "region" | "created_at">("created_at");
  const [tableSortDir, setTableSortDir] = useState<"asc" | "desc">("desc");
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<any[]>([]);
  const choroplethLayersRef = useRef<any[]>([]);

  const osintQuery = trpc.razor.getOsintFeed.useQuery({
    limit: 500,
    severity: undefined,
    region: undefined,
    monitorId: undefined,
  });
  const razorEntries = osintQuery.data?.items ?? (Array.isArray(osintQuery.data) ? osintQuery.data as any[] : []);
  const isLoading = osintQuery.isLoading;

  const { data: countryRisks = [] } = trpc.countryRisk.list.useQuery({});

  // WorldMonitor data for enhanced map layers
  const { data: normalisedFeed } = trpc.worldMonitor.getNormalisedFeed.useQuery(
    { limit: 200, sinceHours: 72 }, { staleTime: STALE_STANDARD, refetchInterval: 120000 });

  const categories = useMemo(() => {
    const cats = new Set<string>();
    (razorEntries as any[]).forEach((e: any) => { if (e.category) cats.add(e.category); });
    return ["All", ...Array.from(cats)];
  }, [razorEntries]);

  const filteredEntries = useMemo(() => {
    return (razorEntries as any[]).filter((e: any) => {
      const sevKey = getSevKey(e.severity);
      return activeSeverities.has(sevKey) && (activeCategory === "All" || e.category === activeCategory);
    });
  }, [razorEntries, activeSeverities, activeCategory]);

  // Table data with search + sort
  const tableEntries = useMemo(() => {
    let entries = [...filteredEntries];
    if (tableSearch) {
      const q = tableSearch.toLowerCase();
      entries = entries.filter((e: any) =>
        (e.title ?? "").toLowerCase().includes(q) ||
        (e.region ?? "").toLowerCase().includes(q) ||
        (e.category ?? "").toLowerCase().includes(q) ||
        (e.location ?? "").toLowerCase().includes(q)
      );
    }
    entries.sort((a: any, b: any) => {
      let av = a[tableSortCol] ?? "";
      let bv = b[tableSortCol] ?? "";
      if (tableSortCol === "severity") {
        const order = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
        av = (order as any)[getSevKey(av)] ?? 5;
        bv = (order as any)[getSevKey(bv)] ?? 5;
      }
      if (av < bv) return tableSortDir === "asc" ? -1 : 1;
      if (av > bv) return tableSortDir === "asc" ? 1 : -1;
      return 0;
    });
    return entries;
  }, [filteredEntries, tableSearch, tableSortCol, tableSortDir]);

  const toggleSeverity = (sev: string) => {
    setActiveSeverities(prev => {
      const next = new Set(prev);
      if (next.has(sev)) next.delete(sev); else next.add(sev);
      return next;
    });
  };

  const clearMarkers = () => {
    markersRef.current.forEach((m: any) => m.setMap(null));
    markersRef.current = [];
  };

  const clearChoropleth = () => {
    choroplethLayersRef.current.forEach((l: any) => l.setMap(null));
    choroplethLayersRef.current = [];
  };

  const clearDataLayers = () => {
    dataLayersRef.current.forEach((m: any) => m.setMap(null));
    dataLayersRef.current = [];
  };

  // Data layer category → icon shape + color
  const DATA_LAYER_CONFIG: Record<string, { color: string; label: string; icon: string; categories: string[] }> = {
    military: { color: "#ef4444", label: "Military Activity", icon: "⚔", categories: ["military", "maritime", "aviation"] },
    cyber: { color: "#a855f7", label: "Cyber Incidents", icon: "⚡", categories: ["cyber", "technology"] },
    disaster: { color: "#f97316", label: "Disaster Alerts", icon: "🌩", categories: ["climate", "health", "infrastructure"] },
    financial: { color: "#eab308", label: "Financial Stress", icon: "💰", categories: ["finance", "energy", "sanctions"] },
    civil: { color: "#ec4899", label: "Civil Unrest", icon: "🔥", categories: ["civil_unrest", "elections", "geopolitics"] },
  };

  const renderDataLayers = useCallback(() => {
    if (!mapRef.current || !normalisedFeed?.events) return;
    clearDataLayers();
    const g = (window as any).google;
    if (!g) return;

    const items = normalisedFeed.events as any[];
    items.forEach((item: any) => {
      const lat = parseFloat(item.lat);
      const lng = parseFloat(item.lng);
      if (isNaN(lat) || isNaN(lng)) return;

      // Check if this item's category matches any active layer
      const cat = (item.category ?? "").toLowerCase();
      let matchedLayer: string | null = null;
      for (const [layerKey, cfg] of Object.entries(DATA_LAYER_CONFIG)) {
        if (activeLayers.has(layerKey) && cfg.categories.some(c => cat.includes(c))) {
          matchedLayer = layerKey;
          break;
        }
      }
      if (!matchedLayer) return;

      const layerCfg = DATA_LAYER_CONFIG[matchedLayer];
      const marker = new g.maps.Marker({
        position: { lat, lng },
        map: mapRef.current,
        title: item.title,
        icon: {
          path: g.maps.SymbolPath.BACKWARD_CLOSED_ARROW,
          scale: 7,
          fillColor: layerCfg.color,
          fillOpacity: 0.85,
          strokeColor: "#fff",
          strokeWeight: 1,
        },
        zIndex: 10,
      });

      marker.addListener("click", () => {
        setSelectedEntry(item);
        mapRef.current?.panTo({ lat, lng });
      });

      dataLayersRef.current.push(marker);
    });
  }, [normalisedFeed, activeLayers]);

  // Re-render data layers when active layers or feed data changes
  useEffect(() => {
    if (activeLayers.size > 0) {
      renderDataLayers();
    } else {
      clearDataLayers();
    }
  }, [activeLayers, normalisedFeed, renderDataLayers]);

  const renderChoropleth = useCallback(() => {
    if (!mapRef.current) return;
    clearChoropleth();
    // We use a simple circle overlay per country risk entry as a visual proxy
    // (full polygon choropleth requires GeoJSON country boundaries)
    const g = (window as any).google;
    if (!g) return;
    (countryRisks as any[]).forEach((cr: any) => {
      const code = (cr.countryCode ?? cr.country_code ?? "").toUpperCase();
      const coords = COUNTRY_COORDS[code];
      if (!coords) return;
      const rating = cr.riskRating ?? cr.risk_rating ?? "Medium";
      const riskColor = RISK_COLORS[rating] ?? "#eab30888";
      const circle = new g.maps.Circle({
        map: mapRef.current,
        center: { lat: coords[0], lng: coords[1] },
        radius: 500000, // ~500km radius as country proxy
        fillColor: riskColor,
        fillOpacity: 0.3,
        strokeColor: riskColor.replace("88", "dd"),
        strokeWeight: 1,
        strokeOpacity: 0.5,
        clickable: true,
        zIndex: 0,
      });
      circle.addListener("click", () => {
        setSelectedCountry(cr);
        if (mapRef.current) {
          mapRef.current.panTo({ lat: coords[0], lng: coords[1] });
          mapRef.current.setZoom(5);
        }
      });
      choroplethLayersRef.current.push(circle);
    });
  }, [countryRisks]);

  const renderMarkers = useCallback((entries: any[]) => {
    if (!mapRef.current) return;
    clearMarkers();
    const g = (window as any).google;
    if (!g) return;

    entries.forEach((entry: any) => {
      const lat = parseFloat(entry.lat);
      const lng = parseFloat(entry.lng);
      if (isNaN(lat) || isNaN(lng)) return;

      const sevKey = getSevKey(entry.severity);
      const cfg = SEV_CONFIG[sevKey] ?? SEV_CONFIG.info;

      const marker = new g.maps.Marker({
        position: { lat, lng },
        map: mapRef.current,
        title: entry.title,
        icon: {
          path: g.maps.SymbolPath.CIRCLE,
          scale: sevKey === "critical" ? 10 : sevKey === "high" ? 8 : 6,
          fillColor: cfg.color,
          fillOpacity: 0.9,
          strokeColor: "#fff",
          strokeWeight: 1.5,
        },
        zIndex: 6 - cfg.level,
      });

      marker.addListener("click", () => {
        setSelectedEntry(entry);
        mapRef.current?.panTo({ lat, lng });
      });

      markersRef.current.push(marker);
    });
  }, []);

  const handleMapReady = useCallback((mapInstance: google.maps.Map) => {
    mapRef.current = mapInstance;
    setTimeout(() => {
      renderMarkers(filteredEntries);
      if (showChoropleth) renderChoropleth();
    }, 400);
  }, []);

  // Re-render markers when filters change
  const filterKey = useMemo(() => JSON.stringify(Array.from(activeSeverities).sort()) + activeCategory, [activeSeverities, activeCategory]);
  const prevFilterRef = useRef("");
  if (filterKey !== prevFilterRef.current && mapRef.current) {
    prevFilterRef.current = filterKey;
    setTimeout(() => renderMarkers(filteredEntries), 0);
  }

  // Toggle choropleth
  const toggleChoropleth = () => {
    setShowChoropleth(prev => {
      if (!prev) {
        renderChoropleth();
      } else {
        clearChoropleth();
      }
      return !prev;
    });
  };

  const panToEntry = (entry: any) => {
    const lat = parseFloat(entry.lat);
    const lng = parseFloat(entry.lng);
    if (!isNaN(lat) && !isNaN(lng) && mapRef.current) {
      mapRef.current.panTo({ lat, lng });
      mapRef.current.setZoom(6);
    }
    setSelectedEntry(entry);
  };

  const sortTable = (col: typeof tableSortCol) => {
    if (tableSortCol === col) {
      setTableSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setTableSortCol(col);
      setTableSortDir("desc");
    }
  };

  const criticalCount = (razorEntries as any[]).filter((e: any) => getSevKey(e.severity) === "critical").length;
  const highCount = (razorEntries as any[]).filter((e: any) => getSevKey(e.severity) === "high").length;

  // Stats by region
  const regionStats = useMemo(() => {
    const stats: Record<string, number> = {};
    (razorEntries as any[]).forEach((e: any) => {
      const r = e.region ?? "Unknown";
      stats[r] = (stats[r] ?? 0) + 1;
    });
    return Object.entries(stats).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [razorEntries]);

  return (
    <div className="flex flex-col text-foreground" style={{ minHeight: "calc(100vh - 48px)", background: "#0a0f1a" }}>

      {/* ── Main Map + Feed Row ─────────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden" style={{ height: showIntelTable ? "calc(100vh - 48px - 320px)" : "calc(100vh - 48px)" }}>

        {/* ── Left Feed Panel ─────────────────────────────────────────────────── */}
        <div className="hidden md:flex w-80 flex-shrink-0 flex-col border-r border-border" style={{ background: "#0d1520" }}>

          {/* Feed Header */}
          <div className="px-4 pt-4 pb-0 border-b border-border">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                <span className="text-xs font-bold text-red-400 tracking-widest">LIVE</span>
                <span className="text-xs text-muted-foreground">·</span>
                <span className="text-xs text-muted-foreground">{filteredEntries.length} events</span>
              </div>
              <div className="flex items-center gap-2">
                {criticalCount > 0 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: "rgba(239,68,68,0.2)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.3)" }}>
                    {criticalCount} CRIT
                  </span>
                )}
                {highCount > 0 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: "rgba(249,115,22,0.2)", color: "#f97316", border: "1px solid rgba(249,115,22,0.3)" }}>
                    {highCount} HIGH
                  </span>
                )}
              </div>
            </div>

            {/* Severity Filters */}
            <div className="flex gap-1.5 flex-wrap pb-3">
              {Object.entries(SEV_CONFIG).map(([sev, cfg]) => (
                <button key={sev} onClick={() => toggleSeverity(sev)}
                  className="text-[10px] font-bold px-2 py-0.5 rounded transition-all"
                  style={{
                    background: activeSeverities.has(sev) ? cfg.color : "rgba(255,255,255,0.05)",
                    color: activeSeverities.has(sev) ? "#fff" : "#6b7280",
                    border: `1px solid ${activeSeverities.has(sev) ? cfg.color : "rgba(255,255,255,0.1)"}`,
                  }}>
                  {cfg.label}
                </button>
              ))}
            </div>

            {/* Category filter */}
            <div className="flex gap-1 flex-wrap pb-3 border-b border-border">
              {categories.slice(0, 6).map(cat => (
                <button key={cat} onClick={() => setActiveCategory(cat)}
                  className="text-[10px] px-2 py-0.5 rounded border transition-colors"
                  style={{
                    background: activeCategory === cat ? "rgba(59,130,246,0.2)" : "transparent",
                    color: activeCategory === cat ? "#60a5fa" : "#6b7280",
                    borderColor: activeCategory === cat ? "rgba(59,130,246,0.4)" : "rgba(255,255,255,0.1)",
                  }}>
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Event Feed */}
          <div className="flex-1 overflow-y-auto">
            {isLoading && (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="animate-spin text-primary" size={20} />
              </div>
            )}
            {!isLoading && filteredEntries.length === 0 && (
              <div className="text-center py-12 text-muted-foreground text-sm px-4">
                No events match current filters.<br />
                <span className="text-xs text-foreground">Add RAZOR OSINT entries to populate this feed.</span>
              </div>
            )}
            {filteredEntries.map((entry: any) => {
              const sevKey = getSevKey(entry.severity);
              const cfg = SEV_CONFIG[sevKey] ?? SEV_CONFIG.info;
              const isSelected = selectedEntry?.id === entry.id;
              const ts = typeof entry.created_at === "number"
                ? entry.created_at
                : entry.createdAt ? new Date(entry.createdAt).getTime() : null;

              return (
                <button key={entry.id} onClick={() => panToEntry(entry)}
                  className="w-full text-left px-4 py-3 border-b border-[#1a2332] transition-colors"
                  style={{ background: isSelected ? "#111927" : "transparent" }}
                  onMouseEnter={e => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = "#0f1a28"; }}
                  onMouseLeave={e => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = "transparent"; }}>
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-bold px-1.5 py-0 rounded"
                        style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}>
                        {cfg.label}
                      </span>
                      {entry.category && <span className="text-[10px] text-muted-foreground">{entry.category}</span>}
                    </div>
                    {ts && (
                      <span className="text-[10px] text-muted-foreground shrink-0 flex items-center gap-1">
                        <Clock size={9} />{timeAgo(ts)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-foreground leading-snug mb-1 line-clamp-2">{entry.title}</p>
                  {(entry.location || entry.region) && (
                    <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <MapPin size={9} />{entry.location ?? entry.region}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Map Area ─────────────────────────────────────────────────────────── */}
        <div className="flex-1 relative">
          {/* Map top bar */}
          <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4 py-2 border-b border-border"
            style={{ background: "rgba(10,15,26,0.85)", backdropFilter: "blur(6px)" }}>
            <div className="flex items-center gap-3">
              <MapPin size={13} className="text-primary" />
              <span className="text-xs font-semibold text-foreground">Geographic Intelligence Map</span>
              <span className="text-[10px] text-muted-foreground">·</span>
              <span className="text-[10px] text-muted-foreground">{filteredEntries.filter((e: any) => e.lat && e.lng).length} plotted</span>
            </div>
            <div className="flex items-center gap-2">
              {/* Choropleth toggle */}
              <button onClick={toggleChoropleth}
                className="text-[10px] px-2 py-1 rounded border transition-colors flex items-center gap-1"
                style={{
                  background: showChoropleth ? "rgba(139,92,246,0.2)" : "rgba(255,255,255,0.05)",
                  color: showChoropleth ? "#a78bfa" : "#6b7280",
                  borderColor: showChoropleth ? "rgba(139,92,246,0.4)" : "rgba(255,255,255,0.1)",
                }}>
                <Globe size={10} />
                Country Risk
              </button>
              {/* Data Layers toggle */}
              <button onClick={() => setShowLayerPanel(v => !v)}
                className="text-[10px] px-2 py-1 rounded border transition-colors flex items-center gap-1"
                style={{
                  background: activeLayers.size > 0 ? "rgba(234,179,8,0.2)" : "rgba(255,255,255,0.05)",
                  color: activeLayers.size > 0 ? "#facc15" : "#6b7280",
                  borderColor: activeLayers.size > 0 ? "rgba(234,179,8,0.4)" : "rgba(255,255,255,0.1)",
                }}>
                <Layers size={10} />
                Data Layers {activeLayers.size > 0 && `(${activeLayers.size})`}
              </button>
              {/* Intel table toggle */}
              <button onClick={() => setShowIntelTable(v => !v)}
                className="text-[10px] px-2 py-1 rounded border transition-colors flex items-center gap-1"
                style={{
                  background: showIntelTable ? "rgba(59,130,246,0.2)" : "rgba(255,255,255,0.05)",
                  color: showIntelTable ? "#60a5fa" : "#6b7280",
                  borderColor: showIntelTable ? "rgba(59,130,246,0.4)" : "rgba(255,255,255,0.1)",
                }}>
                <BarChart2 size={10} />
                Intel Table
                {showIntelTable ? <ChevronDown size={10} /> : <ChevronUp size={10} />}
              </button>
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                {Object.entries(SEV_CONFIG).map(([sev, cfg]) => (
                  <span key={sev} className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full" style={{ background: cfg.color }} />
                    {cfg.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Data Layer Panel */}
          {showLayerPanel && (
            <div className="absolute top-10 right-2 z-20 rounded-lg border p-3 w-56"
              style={{ background: "rgba(13,21,32,0.97)", borderColor: "#1e2a3a", backdropFilter: "blur(8px)" }}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-foreground">Data Layers</span>
                <button onClick={() => setShowLayerPanel(false)} className="text-muted-foreground hover:text-foreground">
                  <X size={12} />
                </button>
              </div>
              <div className="space-y-1.5">
                {Object.entries(DATA_LAYER_CONFIG).map(([key, cfg]) => {
                  const isActive = activeLayers.has(key);
                  return (
                    <button key={key}
                      onClick={() => setActiveLayers(prev => {
                        const next = new Set(prev);
                        if (next.has(key)) next.delete(key); else next.add(key);
                        return next;
                      })}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-[10px] transition-colors"
                      style={{
                        background: isActive ? `${cfg.color}20` : "rgba(255,255,255,0.03)",
                        color: isActive ? cfg.color : "#6b7280",
                        border: `1px solid ${isActive ? `${cfg.color}40` : "rgba(255,255,255,0.08)"}`,
                      }}>
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: isActive ? cfg.color : "#374151" }} />
                      <span className="font-medium">{cfg.label}</span>
                      <span className="ml-auto text-[9px]">{cfg.icon}</span>
                    </button>
                  );
                })}
              </div>
              {activeLayers.size > 0 && (
                <button onClick={() => setActiveLayers(new Set())}
                  className="w-full mt-2 text-[10px] text-muted-foreground hover:text-foreground py-1 rounded border border-white/10">
                  Clear All
                </button>
              )}
            </div>
          )}

          {/* Map */}
          <MapView
            onMapReady={handleMapReady}
            className="w-full h-full"
            initialCenter={{ lat: 30, lng: 15 }}
            initialZoom={3}
          />

          {/* Selected Entry Detail Card */}
          {selectedEntry && (() => {
            const sevKey = getSevKey(selectedEntry.severity);
            const cfg = SEV_CONFIG[sevKey] ?? SEV_CONFIG.info;
            const ts = typeof selectedEntry.created_at === "number"
              ? selectedEntry.created_at
              : selectedEntry.createdAt ? new Date(selectedEntry.createdAt).getTime() : null;
            return (
              <div className="absolute bottom-4 right-2 sm:right-4 w-[calc(100%-1rem)] sm:w-96 rounded-xl border p-3 sm:p-4 z-20"
                style={{ background: "rgba(13,21,32,0.97)", borderColor: "#1e2a3a", backdropFilter: "blur(8px)" }}>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded"
                      style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}>
                      {cfg.label} · {(selectedEntry.severity ?? "INFO").toUpperCase()}
                    </span>
                    {selectedEntry.category && (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-[#1e2a3a] text-muted-foreground">{selectedEntry.category}</span>
                    )}
                  </div>
                  <button onClick={() => setSelectedEntry(null)} className="text-muted-foreground hover:text-foreground shrink-0">
                    <X size={14} />
                  </button>
                </div>
                <h3 className="text-sm font-bold text-foreground mb-2 leading-snug">{selectedEntry.title}</h3>
                {selectedEntry.summary && (
                  <p className="text-xs text-muted-foreground leading-relaxed mb-3 line-clamp-4">{selectedEntry.summary}</p>
                )}
                <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <MapPin size={9} />{selectedEntry.location ?? selectedEntry.region ?? "Unknown location"}
                  </span>
                  {ts && <span className="flex items-center gap-1"><Clock size={9} />{timeAgo(ts)}</span>}
                </div>
                {selectedEntry.source_url && (
                  <a href={selectedEntry.source_url} target="_blank" rel="noopener noreferrer"
                    className="mt-2 flex items-center gap-1 text-[10px] text-primary hover:text-primary">
                    <ExternalLink size={9} /> View Source
                  </a>
                )}
                {selectedEntry.escalated && (
                  <div className="mt-2 flex items-center gap-1.5 text-[10px] text-amber-400">
                    <AlertTriangle size={10} /> Escalated
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>

      {/* ── Country Risk Side Panel ──────────────────────────────────────── */}
      <CountryRiskPanel country={selectedCountry} open={!!selectedCountry} onClose={() => setSelectedCountry(null)} onNavigate={navigate} />

      {/* ── Intel Data Panel (below map) ───────────────────────────────────── */}
      {showIntelTable && (
        <div style={{ height: 320, background: "#0d1520", borderTop: "1px solid #1e2a3a", display: "flex", flexDirection: "column" }}>

          {/* Panel header */}
          <div style={{ padding: "8px 16px", borderBottom: "1px solid #1e2a3a", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <BarChart2 size={13} style={{ color: "#60a5fa" }} />
              <span style={{ color: "#e5e7eb", fontSize: 12, fontWeight: 600 }}>Intel Data</span>
              <span style={{ color: "#4b5563", fontSize: 11 }}>·</span>
              <span style={{ color: "#6b7280", fontSize: 11 }}>{tableEntries.length} entries</span>

              {/* Region stats */}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {regionStats.slice(0, 5).map(([region, count]) => (
                  <span key={region} style={{ background: "rgba(59,130,246,0.1)", color: "#93c5fd", border: "1px solid rgba(59,130,246,0.2)", borderRadius: 4, padding: "1px 6px", fontSize: 10 }}>
                    {region}: {count}
                  </span>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {/* Search */}
              <div style={{ display: "flex", alignItems: "center", gap: 6, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 6, padding: "3px 8px" }}>
                <Filter size={10} style={{ color: "#6b7280" }} />
                <input
                  value={tableSearch}
                  onChange={e => setTableSearch(e.target.value)}
                  placeholder="Search intel..."
                  style={{ background: "transparent", border: "none", outline: "none", color: "#e5e7eb", fontSize: 11, width: 140 }}
                />
              </div>
              <button onClick={() => setShowIntelTable(false)} style={{ background: "transparent", border: "none", color: "#6b7280", cursor: "pointer" }}>
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Table */}
          <div style={{ flex: 1, overflowY: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
              <thead style={{ position: "sticky", top: 0, background: "#0d1520", zIndex: 1 }}>
                <tr style={{ borderBottom: "1px solid #1e2a3a" }}>
                  <th style={{ padding: "6px 16px", textAlign: "left", color: "#6b7280", fontWeight: 600, cursor: "pointer", userSelect: "none" }}
                    onClick={() => sortTable("severity")}>
                    SEV {tableSortCol === "severity" ? (tableSortDir === "asc" ? "↑" : "↓") : ""}
                  </th>
                  <th style={{ padding: "6px 8px", textAlign: "left", color: "#6b7280", fontWeight: 600 }}>Title</th>
                  <th style={{ padding: "6px 8px", textAlign: "left", color: "#6b7280", fontWeight: 600, cursor: "pointer", userSelect: "none" }}
                    onClick={() => sortTable("region")}>
                    Region {tableSortCol === "region" ? (tableSortDir === "asc" ? "↑" : "↓") : ""}
                  </th>
                  <th style={{ padding: "6px 8px", textAlign: "left", color: "#6b7280", fontWeight: 600 }}>Category</th>
                  <th style={{ padding: "6px 8px", textAlign: "left", color: "#6b7280", fontWeight: 600 }}>Location</th>
                  <th style={{ padding: "6px 8px", textAlign: "left", color: "#6b7280", fontWeight: 600, cursor: "pointer", userSelect: "none" }}
                    onClick={() => sortTable("created_at")}>
                    Time {tableSortCol === "created_at" ? (tableSortDir === "asc" ? "↑" : "↓") : ""}
                  </th>
                  <th style={{ padding: "6px 8px", textAlign: "left", color: "#6b7280", fontWeight: 600 }}>Source</th>
                </tr>
              </thead>
              <tbody>
                {tableEntries.slice(0, 200).map((entry: any) => {
                  const sevKey = getSevKey(entry.severity);
                  const cfg = SEV_CONFIG[sevKey] ?? SEV_CONFIG.info;
                  const ts = typeof entry.created_at === "number"
                    ? entry.created_at
                    : entry.createdAt ? new Date(entry.createdAt).getTime() : null;
                  const isSelected = selectedEntry?.id === entry.id;
                  return (
                    <tr key={entry.id}
                      onClick={() => panToEntry(entry)}
                      style={{
                        borderBottom: "1px solid #131e2e",
                        background: isSelected ? "rgba(59,130,246,0.08)" : "transparent",
                        cursor: "pointer",
                      }}
                      onMouseEnter={e => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.03)"; }}
                      onMouseLeave={e => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = "transparent"; }}>
                      <td style={{ padding: "5px 16px" }}>
                        <span style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}`, borderRadius: 4, padding: "1px 6px", fontSize: 10, fontWeight: 700 }}>
                          {cfg.label}
                        </span>
                      </td>
                      <td style={{ padding: "5px 8px", color: "#d1d5db", maxWidth: 320 }}>
                        <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{entry.title}</span>
                      </td>
                      <td style={{ padding: "5px 8px", color: "#9ca3af" }}>{entry.region ?? "—"}</td>
                      <td style={{ padding: "5px 8px", color: "#9ca3af" }}>{entry.category ?? "—"}</td>
                      <td style={{ padding: "5px 8px", color: "#9ca3af" }}>
                        {entry.lat && entry.lng ? (
                          <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                            <MapPin size={9} style={{ color: cfg.color }} />
                            {entry.location ?? `${parseFloat(entry.lat).toFixed(2)}, ${parseFloat(entry.lng).toFixed(2)}`}
                          </span>
                        ) : (
                          <span style={{ color: "#374151" }}>No coords</span>
                        )}
                      </td>
                      <td style={{ padding: "5px 8px", color: "#6b7280", whiteSpace: "nowrap" }}>{ts ? timeAgo(ts) : "—"}</td>
                      <td style={{ padding: "5px 8px" }}>
                        {entry.source_url ? (
                          <a href={entry.source_url} target="_blank" rel="noopener noreferrer"
                            onClick={e => e.stopPropagation()}
                            style={{ color: "#60a5fa", display: "flex", alignItems: "center", gap: 3 }}>
                            <ExternalLink size={9} />
                            {entry.source ?? "Link"}
                          </a>
                        ) : (
                          <span style={{ color: "#374151" }}>{entry.source ?? "—"}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {tableEntries.length === 0 && (
              <div style={{ textAlign: "center", padding: 24, color: "#4b5563", fontSize: 12 }}>
                No entries match the current search.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Country Risk Side Panel ──────────────────────────────────────────────────

const PANEL_RISK_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Low:           { bg: "bg-emerald-500/10", text: "text-emerald-400", border: "border-emerald-500/30" },
  "Medium-Low":  { bg: "bg-lime-500/10",    text: "text-lime-400",    border: "border-lime-500/30" },
  Medium:        { bg: "bg-amber-500/10",    text: "text-amber-400",   border: "border-amber-500/30" },
  "Medium-High": { bg: "bg-orange-500/10",   text: "text-orange-400",  border: "border-orange-500/30" },
  High:          { bg: "bg-orange-600/10",   text: "text-orange-400",  border: "border-orange-600/30" },
  Critical:      { bg: "bg-red-500/10",      text: "text-red-400",     border: "border-red-500/30" },
};

const SCORE_CATEGORIES = [
  { key: "terrorism", label: "Terrorism", icon: Siren },
  { key: "crime",     label: "Crime",     icon: Shield },
  { key: "civilUnrest",label: "Civil Unrest", icon: Flame },
  { key: "health",    label: "Health",    icon: Heart },
  { key: "naturalDisaster", label: "Natural Disasters", icon: Activity },
  { key: "transport", label: "Transport", icon: Car },
];

function getFlagEmoji(code: string): string {
  if (!code || code.length !== 2) return "\u{1F30D}";
  const codePoints = code.toUpperCase().split("").map(ch => 127397 + ch.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

// Signal label mapping for Country Intelligence Index
const INTEL_SIGNAL_LABELS: Record<string, string> = {
  political_stability: "Political Stability",
  military_activity: "Military Activity",
  cyber_threat: "Cyber Threat",
  economic_stress: "Economic Stress",
  climate_disaster: "Climate & Disaster",
  health_crisis: "Health Crisis",
  civil_unrest: "Civil Unrest",
  sanctions_exposure: "Sanctions Exposure",
  terrorism_risk: "Terrorism Risk",
  infrastructure: "Infrastructure",
  media_freedom: "Media Freedom",
  corruption: "Corruption",
};

const FINANCE_SIGNAL_LABELS: Record<string, string> = {
  equity_volatility: "Equity Volatility",
  commodity_shock: "Commodity Shock",
  crypto_sentiment: "Crypto Sentiment",
  sanctions_pressure: "Sanctions Pressure",
  currency_instability: "Currency Instability",
  sovereign_debt: "Sovereign Debt",
  trade_disruption: "Trade Disruption",
  capital_flight: "Capital Flight",
};

const STRESS_LEVEL_COLORS: Record<string, string> = {
  critical: "bg-red-900/50 text-red-300 border-red-700",
  severe: "bg-orange-900/50 text-orange-300 border-orange-700",
  elevated: "bg-yellow-900/50 text-yellow-300 border-yellow-700",
  moderate: "bg-blue-900/50 text-blue-300 border-blue-700",
  low: "bg-green-900/50 text-green-300 border-green-700",
};

function CountryRiskPanel({ country, open, onClose, onNavigate }: { country: any; open: boolean; onClose: () => void; onNavigate: (path: string) => void }) {
  const [activeTab, setActiveTab] = useState<"risk" | "intel" | "finance" | "activity">("risk");

  if (!country) return null;

  // Normalize snake_case / camelCase
  const name = country.country_name || country.countryName || "Unknown";
  const code = (country.country_code || country.countryCode || "").toUpperCase();
  const region = country.region || "Unknown";
  const riskRating = country.risk_rating || country.riskRating || "Medium";
  const trend = country.trend || "Stable";
  const summary = country.summary || "";
  const travelAdvice = country.travel_advice || country.travelAdvice || "";
  const keyThreats = country.key_threats || country.keyThreats || "";

  const scores: Record<string, number> = {
    terrorism: country.terrorism_score ?? country.terrorismScore ?? 0,
    crime: country.crime_score ?? country.crimeScore ?? 0,
    civilUnrest: country.civil_unrest_score ?? country.civilUnrestScore ?? 0,
    health: country.health_score ?? country.healthScore ?? 0,
    naturalDisaster: country.natural_disaster_score ?? country.naturalDisasterScore ?? 0,
    transport: country.transport_score ?? country.transportScore ?? 0,
  };
  const composite = Math.round(Object.values(scores).reduce((a, b) => a + b, 0) / 6);

  const rc = PANEL_RISK_COLORS[riskRating] || PANEL_RISK_COLORS.Medium;
  const TrendIcon = trend === "Improving" ? TrendingUp : trend === "Deteriorating" ? TrendingDown : Minus;
  const trendColor = trend === "Improving" ? "text-emerald-400" : trend === "Deteriorating" ? "text-red-400" : "text-muted-foreground";

  return (
    <Sheet open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <SheetContent side="right" className="w-full sm:w-[480px] sm:max-w-[480px] overflow-y-auto border-l border-border" style={{ background: "#0d1520" }}>
        <SheetHeader className="pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{getFlagEmoji(code)}</span>
            <div className="flex-1 min-w-0">
              <SheetTitle className="text-lg font-bold text-foreground">{name}</SheetTitle>
              <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                <span>{code}</span>
                <span>·</span>
                <span>{region}</span>
                <span>·</span>
                <TrendIcon className={`h-3 w-3 ${trendColor}`} />
                <span className={trendColor}>{trend}</span>
              </div>
            </div>
          </div>
        </SheetHeader>

        {/* Tab switcher */}
        <div className="flex gap-1 pt-3 pb-2 border-b border-border">
          {(["risk", "intel", "finance", "activity"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 px-2 py-1.5 rounded text-xs font-medium transition-colors ${
                activeTab === tab
                  ? "bg-primary/20 text-primary border border-primary/30"
                  : "text-muted-foreground hover:bg-muted/30"
              }`}
            >
              {tab === "risk" ? "🛡️ Risk" : tab === "intel" ? "📊 Intel" : tab === "finance" ? "💰 Finance" : "⚡ Activity"}
            </button>
          ))}
        </div>

        <div className="space-y-5 pt-4">
          {/* ── Risk Profile Tab ── */}
          {activeTab === "risk" && (
            <>
              {/* Risk badge + composite */}
              <div className="flex items-center justify-between">
                <Badge className={`${rc.bg} ${rc.text} ${rc.border} border text-sm px-3 py-1`}>{riskRating} Risk</Badge>
                <div className="text-right">
                  <span className={`text-2xl font-bold ${rc.text}`}>{composite}</span>
                  <span className="text-xs text-muted-foreground">/100</span>
                </div>
              </div>

              {/* Score bars */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Risk Dimensions</h4>
                {SCORE_CATEGORIES.map(({ key, label, icon: Icon }) => {
                  const val = scores[key] ?? 0;
                  const barColor = val >= 70 ? "bg-red-500" : val >= 40 ? "bg-amber-500" : "bg-emerald-500";
                  const textColor = val >= 70 ? "text-red-400" : val >= 40 ? "text-amber-400" : "text-emerald-400";
                  return (
                    <div key={key}>
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <Icon className={`h-3.5 w-3.5 ${textColor}`} />
                          <span className="text-xs font-medium">{label}</span>
                        </div>
                        <span className={`text-xs font-bold ${textColor}`}>{val}</span>
                      </div>
                      <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${val}%`, transition: "width 0.4s" }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Summary */}
              {summary && (
                <div>
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Summary</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">{summary}</p>
                </div>
              )}

              {/* Travel advice */}
              {travelAdvice && (
                <div>
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Travel Advisory</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">{travelAdvice}</p>
                </div>
              )}

              {/* Key threats */}
              {keyThreats && (
                <div>
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Key Threats</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">{keyThreats}</p>
                </div>
              )}
            </>
          )}

          {/* ── Intel Index Tab ── */}
          {activeTab === "intel" && <IntelIndexDrillDown countryCode={code} />}

          {/* ── Finance Tab ── */}
          {activeTab === "finance" && <FinanceDrillDown countryCode={code} />}

          {/* ── Activity Tab ── */}
          {activeTab === "activity" && <ActivityDrillDown countryCode={code} countryName={name} region={region} />}

          {/* Actions — always visible */}
          <div className="space-y-2 pt-2 border-t border-border">
            <Button variant="outline" size="sm" className="w-full justify-start gap-2 text-xs" onClick={() => onNavigate(`/country-risk-profile/${code}`)}>
              <Globe className="h-3.5 w-3.5" /> View Full Country Profile
              <ExternalLink className="h-3 w-3 ml-auto" />
            </Button>
            <Button variant="outline" size="sm" className="w-full justify-start gap-2 text-xs" onClick={() => onNavigate("/country-risk-assessment")}>
              <Shield className="h-3.5 w-3.5" /> Run AI Risk Assessment
              <ExternalLink className="h-3 w-3 ml-auto" />
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ── Intel Index Drill-Down Sub-Panel ──────────────────────────────
function IntelIndexDrillDown({ countryCode }: { countryCode: string }) {
  const { data: intelData, isLoading } = trpc.worldMonitor.getCountryIndex.useQuery(
    { countryCode }, { staleTime: STALE_STANDARD, enabled: !!countryCode });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="animate-spin text-muted-foreground" size={20} />
      </div>
    );
  }

  if (!intelData) {
    return <p className="text-xs text-muted-foreground text-center py-4">No intelligence index data available.</p>;
  }

  const trendIcon = (t: string) =>
    t === "rising" ? <TrendingUp className="h-3 w-3 text-red-400" /> :
    t === "falling" ? <TrendingDown className="h-3 w-3 text-emerald-400" /> :
    <Minus className="h-3 w-3 text-muted-foreground" />;

  return (
    <div className="space-y-4">
      {/* Headline */}
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Intelligence Index</h4>
          <p className="text-[10px] text-muted-foreground">12-signal composite score</p>
        </div>
        <div className="text-right">
          <span className={`text-2xl font-bold ${
            intelData.compositeScore >= 60 ? "text-red-400" :
            intelData.compositeScore >= 30 ? "text-amber-400" : "text-emerald-400"
          }`}>{intelData.compositeScore}</span>
          <span className="text-xs text-muted-foreground">/100</span>
        </div>
      </div>

      {/* Signal grid */}
      <div className="grid grid-cols-2 gap-2">
        {(intelData.signals ?? []).map((sig: any) => {
          const barColor = sig.score >= 60 ? "bg-red-500" : sig.score >= 30 ? "bg-amber-500" : "bg-emerald-500";
          return (
            <div key={sig.category} className="bg-white/[0.02] border border-border rounded p-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-medium truncate">{INTEL_SIGNAL_LABELS[sig.category] ?? sig.category}</span>
                <div className="flex items-center gap-1">
                  {trendIcon(sig.trend)}
                  <span className="text-[10px] font-mono">{sig.score}</span>
                </div>
              </div>
              <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${barColor}`} style={{ width: `${sig.score}%` }} />
              </div>
              <div className="text-[9px] text-muted-foreground mt-0.5">{sig.eventCount} events</div>
            </div>
          );
        })}
      </div>

      {/* Top threats */}
      {intelData.topThreats && intelData.topThreats.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Top Threats</h4>
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {intelData.topThreats.slice(0, 5).map((threat: string, i: number) => (
              <div key={i} className="flex items-start gap-2 text-[10px] text-muted-foreground">
                <span className="mt-0.5 w-1.5 h-1.5 rounded-full shrink-0 bg-red-500" />
                <span className="truncate">{threat}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Finance Drill-Down Sub-Panel ──────────────────────────────────
function FinanceDrillDown({ countryCode }: { countryCode: string }) {
  const { data: finData, isLoading } = trpc.worldMonitor.getMarketComposite.useQuery(
    { countryCode }, { staleTime: STALE_STANDARD, enabled: !!countryCode });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="animate-spin text-muted-foreground" size={20} />
      </div>
    );
  }

  if (!finData) {
    return <p className="text-xs text-muted-foreground text-center py-4">No finance data available.</p>;
  }

  const trendIcon = (t: string) =>
    t === "rising" ? <TrendingUp className="h-3 w-3 text-red-400" /> :
    t === "falling" ? <TrendingDown className="h-3 w-3 text-emerald-400" /> :
    <Minus className="h-3 w-3 text-muted-foreground" />;

  return (
    <div className="space-y-4">
      {/* Headline */}
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Market Composite</h4>
          <p className="text-[10px] text-muted-foreground">8-signal financial stress index</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={`${STRESS_LEVEL_COLORS[finData.stressLevel] ?? ""} border text-[10px] px-2`}>
            {finData.stressLevel?.toUpperCase()}
          </Badge>
          <span className={`text-2xl font-bold ${
            finData.compositeScore >= 60 ? "text-red-400" :
            finData.compositeScore >= 30 ? "text-amber-400" : "text-emerald-400"
          }`}>{finData.compositeScore}</span>
        </div>
      </div>

      {/* Event counts */}
      <div className="flex gap-4 text-[10px] text-muted-foreground">
        <span>24h: <strong className="text-foreground">{finData.eventCount24h}</strong> events</span>
        <span>7d: <strong className="text-foreground">{finData.eventCount7d}</strong> events</span>
      </div>

      {/* Signal grid */}
      <div className="grid grid-cols-2 gap-2">
        {(finData.signals ?? []).map((sig: any) => {
          const barColor = sig.score >= 60 ? "bg-red-500" : sig.score >= 30 ? "bg-amber-500" : "bg-emerald-500";
          return (
            <div key={sig.type} className="bg-white/[0.02] border border-border rounded p-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-medium truncate">{FINANCE_SIGNAL_LABELS[sig.type] ?? sig.type}</span>
                <div className="flex items-center gap-1">
                  {trendIcon(sig.trend)}
                  <span className="text-[10px] font-mono">{sig.score}</span>
                </div>
              </div>
              <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${barColor}`} style={{ width: `${sig.score}%` }} />
              </div>
              <div className="text-[9px] text-muted-foreground mt-0.5">{sig.eventCount} events · {sig.trend}</div>
              {/* Top events */}
              {sig.topEvents && sig.topEvents.length > 0 && (
                <div className="mt-1 space-y-0.5">
                  {sig.topEvents.slice(0, 2).map((evt: any, i: number) => (
                    <div key={i} className="text-[9px] text-muted-foreground truncate flex items-center gap-1">
                      <span className={`w-1 h-1 rounded-full inline-block ${
                        evt.severity === "critical" ? "bg-red-500" :
                        evt.severity === "high" ? "bg-orange-500" : "bg-yellow-500"
                      }`} />
                      {evt.title}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// -- Activity Drill-Down Sub-Panel --
const ACTIVITY_CAT_LABELS: Record<string, string> = {
  political_stability: "Political",
  military_activity: "Military",
  cyber_threat: "Cyber",
  economic_stress: "Economic",
  climate_disaster: "Climate",
  health_crisis: "Health",
  civil_unrest: "Civil Unrest",
  sanctions_exposure: "Sanctions",
  terrorism_risk: "Terrorism",
  infrastructure: "Infrastructure",
  media_freedom: "Media",
  corruption: "Corruption",
  uncategorised: "Uncategorised",
};

function ActivityDrillDown({ countryCode, countryName, region }: { countryCode: string; countryName: string; region: string }) {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [, navigate] = useLocation();

  const { data, isLoading } = trpc.countryRisk.getCountryActivity.useQuery(
    { countryCode, countryName, region, limit: 20 }, { staleTime: STALE_STANDARD, enabled: !!countryCode && !!countryName });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="animate-spin text-muted-foreground" size={20} />
      </div>
    );
  }

  if (!data || data.events.length === 0) {
    return (
      <div className="text-center py-6 space-y-2">
        <Activity className="h-8 w-8 text-muted-foreground/40 mx-auto" />
        <p className="text-xs text-muted-foreground">No OSINT activity found for {countryName}.</p>
        <Button variant="outline" size="sm" className="text-xs gap-1.5" onClick={() => navigate("/razor")}>
          <Zap className="h-3 w-3" /> Browse RAZOR Feed
        </Button>
      </div>
    );
  }

  const { events, totalLocationMatches, totalRegionMatches, severityBreakdown, categoryBreakdown } = data;
  const totalEvents = events.length;

  // Sort categories by count descending, take top 5
  const topCategories = Object.entries(categoryBreakdown)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);

  const sevOrder = ["critical", "high", "medium", "low", "info"];
  const sevEntries = sevOrder
    .filter(s => severityBreakdown[s])
    .map(s => ({ key: s, count: severityBreakdown[s] }));

  return (
    <div className="space-y-4">
      {/* Summary bar */}
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">OSINT Activity</h4>
          <p className="text-[10px] text-muted-foreground">Recent events matching this country</p>
        </div>
        <div className="text-right">
          <span className="text-2xl font-bold text-foreground">{totalEvents}</span>
          <span className="text-xs text-muted-foreground ml-1">events</span>
        </div>
      </div>

      {/* Match source breakdown */}
      <div className="flex gap-3 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <MapPin className="h-3 w-3 text-blue-400" />
          <strong className="text-foreground">{totalLocationMatches}</strong> location matches
        </span>
        {totalRegionMatches > 0 && (
          <span className="flex items-center gap-1">
            <Globe className="h-3 w-3 text-purple-400" />
            <strong className="text-foreground">{totalRegionMatches}</strong> region matches
          </span>
        )}
      </div>

      {/* Severity breakdown */}
      {sevEntries.length > 0 && (
        <div>
          <h4 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Severity</h4>
          <div className="flex flex-wrap gap-1.5">
            {sevEntries.map(({ key, count }) => {
              const cfg = SEV_CONFIG[key] ?? SEV_CONFIG.medium;
              return (
                <span
                  key={key}
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium border"
                  style={{ background: cfg.bg, borderColor: cfg.border, color: cfg.color }}
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: cfg.color }} />
                  {key.charAt(0).toUpperCase() + key.slice(1)}: {count}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Category breakdown (top 5) */}
      {topCategories.length > 0 && (
        <div>
          <h4 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Top Categories</h4>
          <div className="space-y-1">
            {topCategories.map(([cat, count]) => {
              const pct = Math.round((count / totalEvents) * 100);
              return (
                <div key={cat} className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground w-20 truncate">{ACTIVITY_CAT_LABELS[cat] ?? cat}</span>
                  <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-blue-500/60" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-[10px] font-mono text-foreground w-6 text-right">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Event timeline */}
      <div>
        <h4 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Recent Events</h4>
        <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
          {events.map((evt: any) => {
            const sevKey = (evt.severity ?? evt.ai_severity ?? "medium").toLowerCase();
            const cfg = SEV_CONFIG[sevKey] ?? SEV_CONFIG.medium;
            const isExpanded = expandedId === evt.id;
            const createdAt = evt.created_at ? formatDistanceToNow(new Date(evt.created_at), { addSuffix: true }) : "";

            return (
              <div key={evt.id} className="bg-white/[0.02] border border-border rounded p-2 cursor-pointer hover:bg-white/[0.04] transition-colors" role="button" tabIndex={0} onClick={() => setExpandedId(isExpanded ? null : evt.id)}>
                <div className="flex items-start gap-2">
                  <span className="mt-1 w-2 h-2 rounded-full shrink-0" style={{ background: cfg.color }} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] font-medium text-foreground truncate flex-1">{evt.title}</span>
                      {isExpanded ? <ChevronUp className="h-3 w-3 text-muted-foreground shrink-0" /> : <ChevronDown className="h-3 w-3 text-muted-foreground shrink-0" />}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-[9px] text-muted-foreground">
                      {evt.source && <span className="truncate max-w-[100px]">{evt.source}</span>}
                      {(evt.location || evt.region) && (
                        <span className="flex items-center gap-0.5">
                          <MapPin className="h-2.5 w-2.5" />{evt.location ?? evt.region}
                        </span>
                      )}
                      {createdAt && (
                        <span className="flex items-center gap-0.5 shrink-0">
                          <Clock className="h-2.5 w-2.5" />{createdAt}
                        </span>
                      )}
                    </div>
                    {isExpanded && evt.summary && (
                      <p className="text-[10px] text-muted-foreground mt-1.5 leading-relaxed border-t border-border pt-1.5">
                        {evt.summary}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* View in RAZOR */}
      <Button variant="outline" size="sm" className="w-full justify-center gap-2 text-xs" onClick={() => navigate("/razor")}>
        <Zap className="h-3.5 w-3.5" /> View in RAZOR Feed
        <ExternalLink className="h-3 w-3" />
      </Button>
    </div>
  );
}
