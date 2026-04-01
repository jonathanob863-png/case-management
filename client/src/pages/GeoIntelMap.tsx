import { useState, useCallback, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { MapView } from "@/components/Map";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Map, AlertTriangle, Shield, Globe, Filter, RefreshCw, X } from "lucide-react";

const SEV_COLOR: Record<string, string> = {
  CRITICAL: "#ef4444",
  HIGH: "#f97316",
  MEDIUM: "#eab308",
  LOW: "#22c55e",
  INFO: "#3b82f6",
};

const COUNTRY_RISK_COLOR: Record<string, string> = {
  CRITICAL: "#7f1d1d",
  HIGH: "#7c2d12",
  MEDIUM: "#713f12",
  LOW: "#14532d",
  UNASSESSED: "#1e293b",
};

interface MapInstance {
  Map: typeof google.maps.Map;
  Marker: typeof google.maps.Marker;
  InfoWindow: typeof google.maps.InfoWindow;
  Geocoder: typeof google.maps.Geocoder;
}

export default function GeoIntelMap() {
  const [filterLayer, setFilterLayer] = useState<"all" | "razor" | "cases" | "countries">("all");
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);

  const { data: razorEntries = [], isLoading: loadingRazor } = trpc.razor.list.useQuery({
    limit: 100,
    severity: undefined,
    category: undefined,
    search: undefined,
  });

  const { data: countryRisks = [], isLoading: loadingCountries } = trpc.countryRisk.list.useQuery({});

  const isLoading = loadingRazor || loadingCountries;

  const clearMarkers = () => {
    markersRef.current.forEach(m => m.setMap(null));
    markersRef.current = [];
  };

  const onMapReady = useCallback(({ Map: MapClass, Marker, InfoWindow, Geocoder }: MapInstance) => {
    const geocoder = new Geocoder();

    const addMarker = (lat: number, lng: number, title: string, color: string, data: any) => {
      const marker = new Marker({
        position: { lat, lng },
        map: mapRef.current!,
        title,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: color,
          fillOpacity: 0.9,
          strokeColor: "#fff",
          strokeWeight: 1.5,
        },
      });
      marker.addListener("click", () => {
        setSelectedItem(data);
        if (infoWindowRef.current) infoWindowRef.current.close();
        const iw = new InfoWindow({
          content: `<div style="color:#111;max-width:220px;font-family:sans-serif">
            <div style="font-weight:700;margin-bottom:4px">${data.title ?? data.name ?? title}</div>
            <div style="font-size:12px;color:#555">${data.summary ?? data.description ?? ""}</div>
          </div>`,
        });
        iw.open(mapRef.current!, marker);
        infoWindowRef.current = iw;
      });
      markersRef.current.push(marker);
    };

    const geocodeAndPin = (location: string, title: string, color: string, data: any) => {
      geocoder.geocode({ address: location }, (results, status) => {
        if (status === "OK" && results && results[0]) {
          const { lat, lng } = results[0].geometry.location;
          addMarker(lat(), lng(), title, color, data);
        }
      });
    };

    clearMarkers();

    // Plot RAZOR entries
    if (filterLayer === "all" || filterLayer === "razor") {
      (razorEntries as any[]).forEach((entry: any) => {
        const location = entry.location || entry.country;
        if (location) {
          geocodeAndPin(location, entry.title, SEV_COLOR[entry.severity] ?? "#6366f1", {
            ...entry,
            _type: "razor",
            title: entry.title,
            summary: entry.summary,
          });
        }
      });
    }

    // Plot country risk as coloured overlays using geocoded country centroids
    if (filterLayer === "all" || filterLayer === "countries") {
      (countryRisks as any[]).forEach((cr: any) => {
        if (cr.country_name) {
          geocodeAndPin(cr.country_name, cr.country_name, COUNTRY_RISK_COLOR[cr.risk_rating] ?? "#1e293b", {
            ...cr,
            _type: "country",
            title: cr.country_name,
            summary: `Risk: ${cr.risk_rating} | ${cr.threat_summary ?? ""}`,
          });
        }
      });
    }
  }, [razorEntries, countryRisks, filterLayer]);

  return (
    <div className="min-h-screen bg-[#0a0f1a] text-white flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700/50">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-500/20 rounded-lg border border-blue-500/30">
            <Map size={20} className="text-blue-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Geographic Intelligence Map</h1>
            <p className="text-sm text-slate-400">RAZOR entries, country risk ratings, and monitored locations</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Select value={filterLayer} onValueChange={v => setFilterLayer(v as any)}>
            <SelectTrigger className="w-44 h-8 text-sm bg-slate-800/50 border-slate-700 text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700">
              <SelectItem value="all">All Layers</SelectItem>
              <SelectItem value="razor">RAZOR Entries</SelectItem>
              <SelectItem value="cases">Active Cases</SelectItem>
              <SelectItem value="countries">Country Risk</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 px-6 py-2 bg-slate-900/50 border-b border-slate-700/30 text-xs">
        <span className="text-slate-400 font-medium">RAZOR:</span>
        {Object.entries(SEV_COLOR).map(([sev, color]) => (
          <span key={sev} className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full inline-block" style={{ background: color }} />
            <span className="text-slate-300">{sev}</span>
          </span>
        ))}
        <span className="text-slate-600 mx-1">|</span>
        <span className="text-slate-400 font-medium">Country Risk:</span>
        {["CRITICAL", "HIGH", "MEDIUM", "LOW"].map(r => (
          <span key={r} className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full inline-block border border-white/20" style={{ background: COUNTRY_RISK_COLOR[r] }} />
            <span className="text-slate-300">{r}</span>
          </span>
        ))}
      </div>

      {/* Map + sidebar */}
      <div className="flex flex-1" style={{ height: "calc(100vh - 130px)" }}>
        {/* Map */}
        <div className="flex-1 relative">
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-900/80 z-10">
              <Loader2 className="animate-spin text-blue-400" size={32} />
            </div>
          )}
          <MapView
            onMapReady={(mapInstance) => {
              mapRef.current = mapInstance.map;
              onMapReady(mapInstance as any);
            }}
            style={{ width: "100%", height: "100%" }}
            defaultCenter={{ lat: 20, lng: 10 }}
            defaultZoom={2}
          />
        </div>

        {/* Side panel */}
        <div className="w-80 bg-slate-900 border-l border-slate-700/50 overflow-y-auto flex-shrink-0">
          {selectedItem ? (
            <div className="p-4">
              <div className="flex items-center justify-between mb-3">
                <Badge className={`text-xs border ${selectedItem._type === "razor" ? "bg-amber-500/20 text-amber-400 border-amber-500/30" : "bg-blue-500/20 text-blue-400 border-blue-500/30"}`}>
                  {selectedItem._type === "razor" ? "RAZOR" : selectedItem._type === "country" ? "Country Risk" : "Case"}
                </Badge>
                <button onClick={() => setSelectedItem(null)} className="text-slate-400 hover:text-white">
                  <X size={14} />
                </button>
              </div>
              <h3 className="font-bold text-white mb-2">{selectedItem.title ?? selectedItem.name}</h3>
              {selectedItem.severity && (
                <div className="flex items-center gap-2 mb-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: SEV_COLOR[selectedItem.severity] }} />
                  <span className="text-sm text-slate-300">{selectedItem.severity}</span>
                </div>
              )}
              {selectedItem.risk_rating && (
                <div className="text-sm text-slate-300 mb-2">Risk: <span className="font-medium">{selectedItem.risk_rating}</span></div>
              )}
              {selectedItem.summary && (
                <p className="text-sm text-slate-400 leading-relaxed">{selectedItem.summary}</p>
              )}
              {selectedItem.threat_summary && (
                <p className="text-sm text-slate-400 leading-relaxed mt-2">{selectedItem.threat_summary}</p>
              )}
              {selectedItem.category && (
                <div className="mt-2 text-xs text-slate-500">Category: {selectedItem.category}</div>
              )}
              {selectedItem.created_at && (
                <div className="mt-1 text-xs text-slate-500">
                  {new Date(selectedItem.created_at).toLocaleDateString()}
                </div>
              )}
            </div>
          ) : (
            <div className="p-4">
              <div className="text-sm font-medium text-slate-300 mb-3">Intelligence Summary</div>
              <div className="space-y-2">
                <div className="bg-slate-800/50 rounded p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={14} className="text-amber-400" />
                    <span className="text-sm text-slate-300">RAZOR Entries</span>
                  </div>
                  <span className="text-white font-bold">{(razorEntries as any[]).filter((e: any) => e.location || e.country).length}</span>
                </div>
                <div className="bg-slate-800/50 rounded p-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Globe size={14} className="text-blue-400" />
                    <span className="text-sm text-slate-300">Country Profiles</span>
                  </div>
                  <span className="text-white font-bold">{(countryRisks as any[]).length}</span>
                </div>
              </div>

              <div className="mt-4 text-xs text-slate-500 leading-relaxed">
                Click any marker on the map to view details. Use the layer filter above to show specific data types.
              </div>

              {/* RAZOR severity breakdown */}
              {(razorEntries as any[]).length > 0 && (
                <div className="mt-4">
                  <div className="text-xs text-slate-400 uppercase tracking-wider mb-2">RAZOR by Severity</div>
                  {(["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"] as const).map(sev => {
                    const count = (razorEntries as any[]).filter((e: any) => e.severity === sev && (e.location || e.country)).length;
                    if (!count) return null;
                    return (
                      <div key={sev} className="flex items-center gap-2 py-1">
                        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: SEV_COLOR[sev] }} />
                        <span className="text-xs text-slate-400 flex-1">{sev}</span>
                        <span className="text-xs font-medium text-white">{count}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Country risk breakdown */}
              {(countryRisks as any[]).length > 0 && (
                <div className="mt-4">
                  <div className="text-xs text-slate-400 uppercase tracking-wider mb-2">Country Risk Breakdown</div>
                  {(["CRITICAL", "HIGH", "MEDIUM", "LOW", "UNASSESSED"] as const).map(r => {
                    const count = (countryRisks as any[]).filter((c: any) => c.risk_rating === r).length;
                    if (!count) return null;
                    return (
                      <div key={r} className="flex items-center gap-2 py-1">
                        <span className="w-2 h-2 rounded-full flex-shrink-0 border border-white/20" style={{ background: COUNTRY_RISK_COLOR[r] }} />
                        <span className="text-xs text-slate-400 flex-1">{r}</span>
                        <span className="text-xs font-medium text-white">{count}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
