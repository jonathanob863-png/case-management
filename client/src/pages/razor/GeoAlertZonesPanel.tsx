/**
 * Geo Alert Zones Panel — RAZOR GeoMapView
 * 
 * Floating panel for creating, viewing, and managing geospatial alert zones.
 * Supports circle, rectangle, and polygon zones with layer type and severity filters.
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  MapPin, Plus, Trash2, Bell, BellOff, Circle, Square,
  Pentagon, ChevronDown, ChevronUp, Eye, EyeOff, Activity,
  AlertTriangle, X,
} from "lucide-react";
import { STALE_STABLE } from "../../lib/queryConfig";

const LAYER_OPTIONS = [
  { value: "earthquakes", label: "Earthquakes", color: "#a855f7" },
  { value: "fires", label: "Fires", color: "#ef4444" },
  { value: "aviation", label: "Aviation", color: "#38bdf8" },
  { value: "outages", label: "Outages", color: "#f59e0b" },
];

const SEV_OPTIONS = ["any", "low", "medium", "high", "critical"];

interface GeoAlertZonesPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onDrawCircle: () => void;
  onDrawRectangle: () => void;
  onDrawPolygon: () => void;
  drawingMode: "circle" | "rectangle" | "polygon" | null;
  drawnGeometry: any | null;
  onClearDrawing: () => void;
  mapRef: google.maps.Map | null;
}

export default function GeoAlertZonesPanel({
  isOpen, onClose, onDrawCircle, onDrawRectangle, onDrawPolygon,
  drawingMode, drawnGeometry, onClearDrawing, mapRef,
}: GeoAlertZonesPanelProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [expandedZone, setExpandedZone] = useState<number | null>(null);
  const [showEvents, setShowEvents] = useState<number | null>(null);

  const utils = trpc.useUtils();
  const { data: zones = [] } = trpc.geoAlertZones.listZones.useQuery(undefined, { staleTime: STALE_STABLE });
  const { data: stats } = trpc.geoAlertZones.getStats.useQuery(undefined, { staleTime: STALE_STABLE });
  const { data: events = [] } = trpc.geoAlertZones.getZoneEvents.useQuery(
    { zoneId: showEvents ?? undefined, limit: 20 }, { staleTime: STALE_STABLE, enabled: showEvents !== null });

  const toggleMut = trpc.geoAlertZones.toggleZone.useMutation({
    onSuccess: () => utils.geoAlertZones.listZones.invalidate(),
  });
  const deleteMut = trpc.geoAlertZones.deleteZone.useMutation({
    onSuccess: () => { utils.geoAlertZones.listZones.invalidate(); utils.geoAlertZones.getStats.invalidate(); toast.success("Zone deleted"); },
  });
  const createMut = trpc.geoAlertZones.createZone.useMutation({
    onSuccess: () => {
      utils.geoAlertZones.listZones.invalidate();
      utils.geoAlertZones.getStats.invalidate();
      toast.success("Alert zone created");
      setShowCreate(false);
      onClearDrawing();
    },
    onError: (e) => toast.error(e.message),
  });

  if (!isOpen) return null;

  return (
    <div className="absolute top-2 right-2 z-20 w-80 max-h-[calc(100vh-200px)] bg-background/95 backdrop-blur border border-border rounded-lg shadow-xl overflow-hidden flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-card/80">
        <div className="flex items-center gap-2">
          <MapPin size={14} className="text-primary" />
          <span className="text-sm font-semibold text-foreground">Alert Zones</span>
          {stats && (
            <Badge className="bg-muted text-foreground text-[10px]">
              {stats.activeZones} active
            </Badge>
          )}
        </div>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
          <X size={14} />
        </button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-3 gap-1 px-3 py-2 border-b border-border text-center">
          <div>
            <div className="text-lg font-bold text-foreground">{stats.totalZones}</div>
            <div className="text-[10px] text-muted-foreground">Zones</div>
          </div>
          <div>
            <div className="text-lg font-bold text-foreground">{stats.totalAlerts}</div>
            <div className="text-[10px] text-muted-foreground">Alerts</div>
          </div>
          <div>
            <div className="text-lg font-bold text-foreground">{stats.recentAlerts24h}</div>
            <div className="text-[10px] text-muted-foreground">Last 24h</div>
          </div>
        </div>
      )}

      {/* Drawing Tools */}
      <div className="px-3 py-2 border-b border-border">
        <div className="text-[10px] text-muted-foreground mb-1.5">Draw a zone on the map:</div>
        <div className="flex gap-1.5">
          <Button
            size="sm"
            variant={drawingMode === "circle" ? "default" : "outline"}
            className="text-[10px] h-7 flex-1"
            onClick={onDrawCircle}
          >
            <Circle size={10} className="mr-1" /> Circle
          </Button>
          <Button
            size="sm"
            variant={drawingMode === "rectangle" ? "default" : "outline"}
            className="text-[10px] h-7 flex-1"
            onClick={onDrawRectangle}
          >
            <Square size={10} className="mr-1" /> Rectangle
          </Button>
          <Button
            size="sm"
            variant={drawingMode === "polygon" ? "default" : "outline"}
            className="text-[10px] h-7 flex-1"
            onClick={onDrawPolygon}
          >
            <Pentagon size={10} className="mr-1" /> Polygon
          </Button>
        </div>
        {drawingMode && (
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-[10px] text-yellow-400">
              {drawingMode === "circle" ? "Click center, then drag to set radius" :
               drawingMode === "rectangle" ? "Click and drag to draw rectangle" :
               "Click points to draw polygon, double-click to finish"}
            </span>
            <button onClick={onClearDrawing} className="text-[10px] text-red-400 hover:text-red-300">Cancel</button>
          </div>
        )}
        {drawnGeometry && !showCreate && (
          <div className="mt-1.5">
            <Button size="sm" className="w-full text-xs h-7 bg-primary" onClick={() => setShowCreate(true)}>
              <Plus size={10} className="mr-1" /> Save as Alert Zone
            </Button>
          </div>
        )}
      </div>

      {/* Zones List */}
      <div className="flex-1 overflow-y-auto">
        {zones.length === 0 ? (
          <div className="text-center py-6 text-muted-foreground">
            <MapPin size={24} className="mx-auto mb-2 opacity-40" />
            <p className="text-xs">No alert zones defined</p>
            <p className="text-[10px] mt-1">Draw a region on the map to get started</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {zones.map((zone: any) => (
              <div key={zone.id} className="px-3 py-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <Switch
                      checked={zone.enabled}
                      onCheckedChange={(checked) => toggleMut.mutate({ id: zone.id, enabled: checked })}
                      className="scale-75"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {zone.zoneType === "circle" && <Circle size={10} className="text-primary shrink-0" />}
                        {zone.zoneType === "rectangle" && <Square size={10} className="text-primary shrink-0" />}
                        {zone.zoneType === "polygon" && <Pentagon size={10} className="text-primary shrink-0" />}
                        <span className="text-xs font-medium text-foreground truncate">{zone.name}</span>
                      </div>
                      <div className="flex items-center gap-1 mt-0.5">
                        {zone.layerTypes?.map((lt: string) => {
                          const opt = LAYER_OPTIONS.find(o => o.value === lt);
                          return (
                            <span key={lt} className="text-[9px] px-1 rounded" style={{ backgroundColor: `${opt?.color ?? "#666"}20`, color: opt?.color ?? "#999" }}>
                              {opt?.label ?? lt}
                            </span>
                          );
                        })}
                        {(!zone.layerTypes || zone.layerTypes.length === 0) && (
                          <span className="text-[9px] text-muted-foreground italic">All layers</span>
                        )}
                        <span className="text-[9px] text-muted-foreground ml-1">{zone.alertCount} alerts</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => setShowEvents(showEvents === zone.id ? null : zone.id)}
                      className="text-muted-foreground hover:text-foreground p-0.5"
                      title="View events"
                    >
                      <Activity size={12} />
                    </button>
                    <button
                      onClick={() => {
                        if (mapRef && zone.geometry) {
                          // Pan to zone center
                          let center: { lat: number; lng: number };
                          if (zone.geometry.center) center = zone.geometry.center;
                          else if (zone.geometry.northEast && zone.geometry.southWest) {
                            center = {
                              lat: (zone.geometry.northEast.lat + zone.geometry.southWest.lat) / 2,
                              lng: (zone.geometry.northEast.lng + zone.geometry.southWest.lng) / 2,
                            };
                          } else if (zone.geometry.points?.length) {
                            const pts = zone.geometry.points;
                            center = {
                              lat: pts.reduce((s: number, p: any) => s + p.lat, 0) / pts.length,
                              lng: pts.reduce((s: number, p: any) => s + p.lng, 0) / pts.length,
                            };
                          } else return;
                          mapRef.panTo(center);
                          mapRef.setZoom(6);
                        }
                      }}
                      className="text-muted-foreground hover:text-foreground p-0.5"
                      title="Pan to zone"
                    >
                      <Eye size={12} />
                    </button>
                    <button
                      onClick={() => { if (confirm("Delete this zone?")) deleteMut.mutate({ id: zone.id }); }}
                      className="text-muted-foreground hover:text-red-400 p-0.5"
                      title="Delete zone"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                {/* Events for this zone */}
                {showEvents === zone.id && events.length > 0 && (
                  <div className="mt-2 ml-6 space-y-1">
                    {events.map((ev: any) => (
                      <div key={ev.id} className="flex items-center gap-2 text-[10px]">
                        <AlertTriangle size={10} className="text-yellow-400 shrink-0" />
                        <span className="text-foreground truncate">{ev.eventTitle}</span>
                        <span className="text-muted-foreground shrink-0">
                          {ev.createdAt ? new Date(ev.createdAt).toLocaleDateString() : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Zone Dialog */}
      {showCreate && drawnGeometry && (
        <CreateZoneForm
          geometry={drawnGeometry}
          onClose={() => setShowCreate(false)}
          onSubmit={(data) => createMut.mutate(data)}
          isPending={createMut.isPending}
        />
      )}
    </div>
  );
}

// ── Create Zone Form ──────────────────────────────────────────────────────

function CreateZoneForm({
  geometry, onClose, onSubmit, isPending,
}: {
  geometry: { type: string; data: any };
  onClose: () => void;
  onSubmit: (data: any) => void;
  isPending: boolean;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [layerTypes, setLayerTypes] = useState<string[]>([]);
  const [severityThreshold, setSeverityThreshold] = useState("medium");
  const [magnitudeMin, setMagnitudeMin] = useState(0);
  const [notifyOwner, setNotifyOwner] = useState(true);

  const toggleLayer = (layer: string) => {
    setLayerTypes(prev => prev.includes(layer) ? prev.filter(l => l !== layer) : [...prev, layer]);
  };

  const handleSubmit = () => {
    if (!name.trim()) { toast.error("Name is required"); return; }
    onSubmit({
      name: name.trim(),
      description: description.trim() || undefined,
      zoneType: geometry.type,
      geometry: geometry.data,
      layerTypes: layerTypes.length > 0 ? layerTypes : undefined,
      severityThreshold,
      magnitudeMin,
      notifyOwner,
    });
  };

  return (
    <div className="border-t border-border px-3 py-3 bg-card/80 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-foreground">Save Alert Zone</span>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
          <X size={12} />
        </button>
      </div>
      <div>
        <Label className="text-[10px] text-muted-foreground">Zone Name *</Label>
        <Input value={name} onChange={e => setName(e.target.value)} className="bg-card border-border text-foreground text-xs h-7 mt-0.5" placeholder="e.g. Pacific Ring of Fire" />
      </div>
      <div>
        <Label className="text-[10px] text-muted-foreground">Description</Label>
        <Input value={description} onChange={e => setDescription(e.target.value)} className="bg-card border-border text-foreground text-xs h-7 mt-0.5" placeholder="Optional description" />
      </div>
      <div>
        <Label className="text-[10px] text-muted-foreground mb-1 block">Watch Layers (empty = all)</Label>
        <div className="flex flex-wrap gap-1">
          {LAYER_OPTIONS.map(opt => (
            <button
              key={opt.value}
              onClick={() => toggleLayer(opt.value)}
              className={`text-[10px] px-2 py-0.5 rounded border transition-colors ${
                layerTypes.includes(opt.value)
                  ? "border-primary bg-primary/20 text-primary"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className="text-[10px] text-muted-foreground">Severity</Label>
          <select
            value={severityThreshold}
            onChange={e => setSeverityThreshold(e.target.value)}
            className="w-full bg-card border border-border text-foreground text-[10px] rounded px-1.5 py-1 mt-0.5"
          >
            {SEV_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <Label className="text-[10px] text-muted-foreground">Min Magnitude</Label>
          <Input
            type="number"
            min={0}
            max={10}
            step={0.5}
            value={magnitudeMin}
            onChange={e => setMagnitudeMin(Number(e.target.value))}
            className="bg-card border-border text-foreground text-xs h-7 mt-0.5"
          />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Switch checked={notifyOwner} onCheckedChange={setNotifyOwner} className="scale-75" />
        <Label className="text-[10px] text-foreground">Notify owner on alert</Label>
      </div>
      <div className="flex gap-2">
        <Button size="sm" variant="ghost" onClick={onClose} className="flex-1 text-[10px] h-7">Cancel</Button>
        <Button size="sm" onClick={handleSubmit} disabled={isPending} className="flex-1 text-[10px] h-7 bg-primary">
          {isPending ? "Saving..." : "Create Zone"}
        </Button>
      </div>
    </div>
  );
}
