import { useState, useCallback, useRef, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { MapView } from "@/components/Map";
import { Loader2, MapPin, AlertTriangle, X, Clock } from "lucide-react";

const SEV_CONFIG: Record<string, { color: string; label: string; level: number; bg: string; border: string }> = {
  critical: { color: "#ef4444", label: "S1", level: 1, bg: "rgba(239,68,68,0.15)", border: "rgba(239,68,68,0.4)" },
  high:     { color: "#f97316", label: "S2", level: 2, bg: "rgba(249,115,22,0.15)", border: "rgba(249,115,22,0.4)" },
  medium:   { color: "#eab308", label: "S3", level: 3, bg: "rgba(234,179,8,0.15)",  border: "rgba(234,179,8,0.4)"  },
  low:      { color: "#22c55e", label: "S4", level: 4, bg: "rgba(34,197,94,0.15)",  border: "rgba(34,197,94,0.4)"  },
  info:     { color: "#3b82f6", label: "S5", level: 5, bg: "rgba(59,130,246,0.15)", border: "rgba(59,130,246,0.4)" },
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
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<any[]>([]);

  const { data: razorEntries = [], isLoading } = trpc.razor.getOsintFeed.useQuery({
    limit: 200,
    severity: undefined,
    region: undefined,
    monitorId: undefined,
  });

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
    setTimeout(() => renderMarkers(filteredEntries), 400);
  }, []);

  // Re-render markers when filters change
  const filterKey = useMemo(() => JSON.stringify(Array.from(activeSeverities).sort()) + activeCategory, [activeSeverities, activeCategory]);
  const prevFilterRef = useRef("");
  if (filterKey !== prevFilterRef.current && mapRef.current) {
    prevFilterRef.current = filterKey;
    setTimeout(() => renderMarkers(filteredEntries), 0);
  }

  const panToEntry = (entry: any) => {
    const lat = parseFloat(entry.lat);
    const lng = parseFloat(entry.lng);
    if (!isNaN(lat) && !isNaN(lng) && mapRef.current) {
      mapRef.current.panTo({ lat, lng });
      mapRef.current.setZoom(6);
    }
    setSelectedEntry(entry);
  };

  const criticalCount = (razorEntries as any[]).filter((e: any) => getSevKey(e.severity) === "critical").length;

  return (
    <div className="flex text-white overflow-hidden" style={{ height: "calc(100vh - 48px)", background: "#0a0f1a" }}>

      {/* ── Left Feed Panel ─────────────────────────────────────────────────── */}
      <div className="w-80 flex-shrink-0 flex flex-col border-r border-[#1e2a3a]" style={{ background: "#0d1520" }}>

        {/* Feed Header */}
        <div className="px-4 pt-4 pb-0 border-b border-[#1e2a3a]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              <span className="text-xs font-bold text-red-400 tracking-widest">LIVE</span>
              <span className="text-xs text-gray-500">·</span>
              <span className="text-xs text-gray-400">{filteredEntries.length} events</span>
            </div>
            {criticalCount > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ background: "rgba(239,68,68,0.2)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.3)" }}>
                {criticalCount} CRITICAL
              </span>
            )}
          </div>

          {/* Tabs */}
          <div className="flex gap-1 -mx-4 px-4 border-b border-[#1e2a3a]">
            {["FEED", "REPORTS"].map(tab => (
              <button
                key={tab}
                className="text-xs font-medium px-3 py-1.5 border-b-2 -mb-px transition-colors border-blue-500 text-blue-400"
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Severity Filters */}
        <div className="px-4 py-2.5 border-b border-[#1e2a3a] flex items-center gap-1.5 flex-wrap">
          {Object.entries(SEV_CONFIG).map(([sev, cfg]) => (
            <button
              key={sev}
              onClick={() => toggleSeverity(sev)}
              className="text-[10px] font-bold px-2 py-0.5 rounded transition-all"
              style={{
                background: activeSeverities.has(sev) ? cfg.color : "rgba(255,255,255,0.05)",
                color: activeSeverities.has(sev) ? "#fff" : "#6b7280",
                border: `1px solid ${activeSeverities.has(sev) ? cfg.color : "rgba(255,255,255,0.1)"}`,
              }}
            >
              {cfg.label}
            </button>
          ))}
          <span className="text-gray-700 text-xs mx-0.5">|</span>
          {categories.slice(0, 5).map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className="text-[10px] px-2 py-0.5 rounded border transition-colors"
              style={{
                background: activeCategory === cat ? "rgba(59,130,246,0.2)" : "transparent",
                color: activeCategory === cat ? "#60a5fa" : "#6b7280",
                borderColor: activeCategory === cat ? "rgba(59,130,246,0.4)" : "rgba(255,255,255,0.1)",
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Event Feed */}
        <div className="flex-1 overflow-y-auto">
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="animate-spin text-blue-400" size={20} />
            </div>
          )}
          {!isLoading && filteredEntries.length === 0 && (
            <div className="text-center py-12 text-gray-600 text-sm px-4">
              No events match current filters.<br />
              <span className="text-xs text-gray-700">Add RAZOR OSINT entries to populate this feed.</span>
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
              <button
                key={entry.id}
                onClick={() => panToEntry(entry)}
                className="w-full text-left px-4 py-3 border-b border-[#1a2332] transition-colors"
                style={{ background: isSelected ? "#111927" : "transparent" }}
                onMouseEnter={e => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = "#0f1a28"; }}
                onMouseLeave={e => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className="text-[10px] font-bold px-1.5 py-0 rounded"
                      style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}
                    >
                      {cfg.label}
                    </span>
                    {entry.category && (
                      <span className="text-[10px] text-gray-500">{entry.category}</span>
                    )}
                  </div>
                  {ts && (
                    <span className="text-[10px] text-gray-600 shrink-0 flex items-center gap-1">
                      <Clock size={9} />
                      {timeAgo(ts)}
                    </span>
                  )}
                </div>
                <p className="text-xs font-medium text-gray-200 leading-snug mb-1 line-clamp-2">{entry.title}</p>
                {(entry.location || entry.region) && (
                  <p className="text-[10px] text-gray-500 flex items-center gap-1">
                    <MapPin size={9} />
                    {entry.location ?? entry.region}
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
        <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4 py-2 border-b border-[#1e2a3a]" style={{ background: "rgba(10,15,26,0.85)", backdropFilter: "blur(6px)" }}>
          <div className="flex items-center gap-3">
            <MapPin size={13} className="text-blue-400" />
            <span className="text-xs font-semibold text-gray-300">Geographic Intelligence Map</span>
            <span className="text-[10px] text-gray-600">·</span>
            <span className="text-[10px] text-gray-500">RAZOR OSINT · {(razorEntries as any[]).length} entries</span>
          </div>
          <div className="flex items-center gap-3 text-[10px] text-gray-500">
            {Object.entries(SEV_CONFIG).map(([sev, cfg]) => (
              <span key={sev} className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ background: cfg.color }} />
                {cfg.label}
              </span>
            ))}
          </div>
        </div>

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
            <div
              className="absolute bottom-4 right-4 w-96 rounded-xl border p-4 z-20"
              style={{ background: "rgba(13,21,32,0.97)", borderColor: "#1e2a3a", backdropFilter: "blur(8px)" }}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded" style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}>
                    {cfg.label} · {(selectedEntry.severity ?? "INFO").toUpperCase()}
                  </span>
                  {selectedEntry.category && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-[#1e2a3a] text-gray-400">{selectedEntry.category}</span>
                  )}
                </div>
                <button onClick={() => setSelectedEntry(null)} className="text-gray-500 hover:text-white shrink-0">
                  <X size={14} />
                </button>
              </div>
              <h3 className="text-sm font-bold text-white mb-2 leading-snug">{selectedEntry.title}</h3>
              {selectedEntry.summary && (
                <p className="text-xs text-gray-400 leading-relaxed mb-3 line-clamp-4">{selectedEntry.summary}</p>
              )}
              <div className="flex items-center justify-between text-[10px] text-gray-600">
                <span className="flex items-center gap-1">
                  <MapPin size={9} />
                  {selectedEntry.location ?? selectedEntry.region ?? "Unknown location"}
                </span>
                {ts && <span className="flex items-center gap-1"><Clock size={9} />{timeAgo(ts)}</span>}
              </div>
              {selectedEntry.escalated && (
                <div className="mt-2 flex items-center gap-1.5 text-[10px] text-amber-400">
                  <AlertTriangle size={10} />
                  Escalated
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
}
