/**
 * RAZOR Manage Feeds — Admin interface for creating, editing, reordering,
 * and toggling monitor intelligence tiles.
 */
import { useState, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { useRegions } from "@/hooks/useRegions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import {
  Radio, Plus, Pencil, Trash2, GripVertical, Eye, EyeOff,
  ChevronUp, ChevronDown, RefreshCw, Shield, Cpu, Swords,
  Flame, DollarSign, Anchor, CloudLightning, Globe, Check,
  AlertTriangle, Settings, ToggleLeft, ToggleRight, Download, Upload, FileText, CheckCircle2, XCircle
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

// ── Types ──────────────────────────────────────────────────────────────────────
interface MonitorTile {
  id: number;
  monitorId: string;
  label: string;
  description: string;
  layer: string;
  icon: string;
  region: string;
  active: boolean;
  sortOrder: number;
}

const LAYER_OPTIONS = [
  { value: "conflicts",  label: "Conflicts",      color: "#ef4444" },
  { value: "hotspots",   label: "Hotspots",       color: "#f97316" },
  { value: "cyber",      label: "Cyber",          color: "#06b6d4" },
  { value: "sanctions",  label: "Sanctions",      color: "#a855f7" },
  { value: "military",   label: "Military",       color: "#3b82f6" },
  { value: "natural",    label: "Natural Events", color: "#eab308" },
];


const ICON_OPTIONS = [
  "radio","cpu","shield","swords","flame","dollar-sign","anchor","cloud-lightning",
  "globe","alert-triangle","eye","user-x","package","flag","server","check-square",
  "trending-down","users","lock","zap",
];

function layerColor(layer: string) {
  return LAYER_OPTIONS.find(l => l.value === layer)?.color ?? "#64748b";
}

function layerLabel(layer: string) {
  return LAYER_OPTIONS.find(l => l.value === layer)?.label ?? layer;
}

const EMPTY_FORM = {
  monitorId: "", label: "", description: "", layer: "hotspots" as const,
  icon: "radio", region: "GLOBAL",
};

// ── Main page ──────────────────────────────────────────────────────────────────
export default function ManageFeeds() {

  const utils = trpc.useUtils();
  const { regions: REGION_OPTIONS } = useRegions();

  const { data: tiles = [], isLoading, refetch } = trpc.razor.getMonitorTiles.useQuery(undefined, { staleTime: STALE_STANDARD });

  const [showCreate, setShowCreate] = useState(false);
  const [editTile, setEditTile] = useState<MonitorTile | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<MonitorTile | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);

  const createMut = trpc.razor.createMonitorTile.useMutation({
    onSuccess: () => { utils.razor.getMonitorTiles.invalidate(); toast.success("Feed created"); setShowCreate(false); setForm({ ...EMPTY_FORM }); },
    onError: (e) => toast.error(e.message),
  });

  const updateMut = trpc.razor.updateMonitorTile.useMutation({
    onSuccess: () => { utils.razor.getMonitorTiles.invalidate(); toast.success("Feed updated"); setEditTile(null); },
    onError: (e) => toast.error(e.message),
  });

  const deleteMut = trpc.razor.deleteMonitorTile.useMutation({
    onSuccess: () => { utils.razor.getMonitorTiles.invalidate(); toast.success("Feed deleted"); setDeleteConfirm(null); },
    onError: (e) => toast.error(e.message),
  });

  const reorderMut = trpc.razor.reorderMonitorTiles.useMutation({
    onSuccess: () => utils.razor.getMonitorTiles.invalidate(),
  });

  const toggleMut = trpc.razor.updateMonitorTile.useMutation({
    onSuccess: () => utils.razor.getMonitorTiles.invalidate(),
  });

  const handleMove = useCallback((id: number, direction: "up" | "down") => {
    const sorted = [...tiles].sort((a, b) => a.sortOrder - b.sortOrder);
    const idx = sorted.findIndex(t => t.id === id);
    if (direction === "up" && idx === 0) return;
    if (direction === "down" && idx === sorted.length - 1) return;
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    [sorted[idx], sorted[swapIdx]] = [sorted[swapIdx], sorted[idx]];
    reorderMut.mutate(sorted.map((t, i) => ({ id: String(t.id), order: i })));
  }, [tiles, reorderMut]);

  const handleToggle = (tile: MonitorTile) => {
    toggleMut.mutate({ id: String(tile.id), active: !tile.active } as any);
  };

  const handleSaveCreate = () => {
    if (!form.monitorId.trim() || !form.label.trim()) {
      toast.error("Monitor ID and label are required");
      return;
    }
    createMut.mutate(form as any);
  };

  const handleSaveEdit = () => {
    if (!editTile) return;
    updateMut.mutate({
      id: String(editTile.id),
      title: editTile.label,
    });
  };

  const sorted = [...tiles].sort((a, b) => a.sortOrder - b.sortOrder);
  const activeCount = sorted.filter(t => t.active).length;

  return (
    <div className="min-h-screen bg-background text-foreground p-6" style={{ fontFamily: "'Inter', sans-serif" }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Settings className="w-5 h-5 text-primary" />
            <h1 className="text-xl font-bold text-foreground tracking-tight">Manage Feeds</h1>
            <Badge className="bg-blue-900/40 text-primary border-blue-800 text-xs font-mono ml-1">ADMIN</Badge>
          </div>
          <p className="text-muted-foreground text-sm">Configure RAZOR intelligence monitoring tiles — create, rename, reorder, and toggle feeds.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="text-xs font-mono text-muted-foreground bg-background border border-border rounded px-3 py-1.5">
            <span className="text-green-400 font-bold">{activeCount}</span> active / <span className="text-muted-foreground">{sorted.length}</span> total
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            className="text-muted-foreground hover:text-foreground border border-border"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          </Button>
          <OpmlImportDialog onImported={() => refetch()} />
          <OpmlExportButton />
          <Button
            onClick={() => { setForm({ ...EMPTY_FORM }); setShowCreate(true); }}
            className="bg-blue-600 hover:bg-blue-500 text-foreground text-sm font-mono"
            size="sm"
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" />
            New Feed
          </Button>
        </div>
      </div>

      {/* Layer legend */}
      <div className="flex flex-wrap gap-2 mb-5">
        {LAYER_OPTIONS.map(l => (
          <div key={l.value} className="flex items-center gap-1.5 text-xs font-mono px-2.5 py-1 rounded-full border" style={{ borderColor: l.color + "44", background: l.color + "11", color: l.color }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: l.color }} />
            {l.label}
          </div>
        ))}
      </div>

      {/* Feed list */}
      {isLoading ? (
        <div className="text-center py-16 text-muted-foreground text-sm font-mono">
          <RefreshCw className="w-6 h-6 mx-auto mb-3 animate-spin opacity-40" />
          Loading feeds...
        </div>
      ) : sorted.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground text-sm font-mono border border-dashed border-border rounded-lg">
          <Radio className="w-8 h-8 mx-auto mb-3 opacity-30" />
          No feeds configured yet. Click "New Feed" to add one.
        </div>
      ) : (
        <div className="space-y-2">
          {sorted.map((tile, idx) => (
            <div
              key={tile.id}
              className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${
                tile.active
                  ? "bg-background/60 border-border hover:border-border"
                  : "bg-background/40 border-border/50 opacity-60"
              }`}
            >
              {/* Drag handle / order */}
              <div className="flex flex-col items-center gap-0.5 shrink-0">
                <button
                  onClick={() => handleMove(tile.id, "up")}
                  disabled={idx === 0}
                  className="text-muted-foreground hover:text-muted-foreground disabled:opacity-20 disabled:cursor-not-allowed"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <span className="text-foreground text-xs font-mono w-5 text-center">{idx + 1}</span>
                <button
                  onClick={() => handleMove(tile.id, "down")}
                  disabled={idx === sorted.length - 1}
                  className="text-muted-foreground hover:text-muted-foreground disabled:opacity-20 disabled:cursor-not-allowed"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Layer colour bar */}
              <div className="w-1 h-10 rounded-full shrink-0" style={{ background: layerColor(tile.layer) }} />

              {/* Main info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-sm font-semibold text-foreground truncate">{tile.label}</span>
                  <span className="text-xs font-mono text-muted-foreground shrink-0">#{tile.monitorId}</span>
                  <span
                    className="text-xs font-mono px-1.5 py-0.5 rounded shrink-0"
                    style={{ background: layerColor(tile.layer) + "22", color: layerColor(tile.layer) }}
                  >
                    {layerLabel(tile.layer)}
                  </span>
                  <span className="text-xs font-mono text-muted-foreground shrink-0">{tile.region}</span>
                </div>
                {tile.description && (
                  <p className="text-xs text-muted-foreground truncate">{tile.description}</p>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => handleToggle(tile)}
                  className={`flex items-center gap-1 text-xs font-mono px-2 py-1 rounded transition-colors ${
                    tile.active
                      ? "text-green-400 hover:text-green-300 bg-green-900/20"
                      : "text-muted-foreground hover:text-muted-foreground bg-background"
                  }`}
                  title={tile.active ? "Disable feed" : "Enable feed"}
                >
                  {tile.active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {tile.active ? "Active" : "Off"}
                </button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditTile({ ...tile })}
                  className="text-muted-foreground hover:text-foreground h-7 w-7 p-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDeleteConfirm(tile)}
                  className="text-muted-foreground hover:text-red-400 h-7 w-7 p-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Create dialog ── */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="bg-background border-border text-foreground max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground font-mono flex items-center gap-2">
              <Plus className="w-4 h-4 text-primary" />
              New Monitor Feed
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-xs font-mono text-muted-foreground mb-1 block">Monitor ID *</label>
              <Input
                value={form.monitorId}
                onChange={e => setForm(f => ({ ...f, monitorId: e.target.value.toLowerCase().replace(/\s+/g, '_') }))}
                placeholder="e.g. cyber_apac"
                className="bg-card border-border text-foreground font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground mt-1">Lowercase, underscores only. Used to match RAZOR entries.</p>
            </div>
            <div>
              <label className="text-xs font-mono text-muted-foreground mb-1 block">Display Label *</label>
              <Input
                value={form.label}
                onChange={e => setForm(f => ({ ...f, label: e.target.value }))}
                placeholder="e.g. APAC Cyber Threats"
                className="bg-card border-border text-foreground text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-mono text-muted-foreground mb-1 block">Description</label>
              <Textarea
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Brief description of what this feed monitors..."
                className="bg-card border-border text-foreground text-sm resize-none"
                rows={2}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-mono text-muted-foreground mb-1 block">Globe Layer</label>
                <Select value={form.layer} onValueChange={v => setForm(f => ({ ...f, layer: v as any }))}>
                  <SelectTrigger className="bg-card border-border text-foreground text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {LAYER_OPTIONS.map(l => (
                      <SelectItem key={l.value} value={l.value} className="text-foreground">
                        <span className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full" style={{ background: l.color }} />
                          {l.label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-mono text-muted-foreground mb-1 block">Region</label>
                <Select value={form.region} onValueChange={v => setForm(f => ({ ...f, region: v }))}>
                  <SelectTrigger className="bg-card border-border text-foreground text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {REGION_OPTIONS.map(r => (
                      <SelectItem key={r} value={r} className="text-foreground">{r}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowCreate(false)} className="text-muted-foreground">Cancel</Button>
            <Button
              onClick={handleSaveCreate}
              disabled={createMut.isPending}
              className="bg-blue-600 hover:bg-blue-500 text-foreground font-mono"
            >
              {createMut.isPending ? <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1" /> : <Plus className="w-3.5 h-3.5 mr-1" />}
              Create Feed
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Edit dialog ── */}
      <Dialog open={!!editTile} onOpenChange={v => !v && setEditTile(null)}>
        <DialogContent className="bg-background border-border text-foreground max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground font-mono flex items-center gap-2">
              <Pencil className="w-4 h-4 text-primary" />
              Edit Feed — <span className="text-muted-foreground">#{editTile?.monitorId}</span>
            </DialogTitle>
          </DialogHeader>
          {editTile && (
            <div className="space-y-3 py-2">
              <div>
                <label className="text-xs font-mono text-muted-foreground mb-1 block">Display Label</label>
                <Input
                  value={editTile.label}
                  onChange={e => setEditTile(t => t ? { ...t, label: e.target.value } : t)}
                  className="bg-card border-border text-foreground text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-mono text-muted-foreground mb-1 block">Description</label>
                <Textarea
                  value={editTile.description ?? ""}
                  onChange={e => setEditTile(t => t ? { ...t, description: e.target.value } : t)}
                  className="bg-card border-border text-foreground text-sm resize-none"
                  rows={2}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-mono text-muted-foreground mb-1 block">Globe Layer</label>
                  <Select value={editTile.layer} onValueChange={v => setEditTile(t => t ? { ...t, layer: v } : t)}>
                    <SelectTrigger className="bg-card border-border text-foreground text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      {LAYER_OPTIONS.map(l => (
                        <SelectItem key={l.value} value={l.value} className="text-foreground">
                          <span className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full" style={{ background: l.color }} />
                            {l.label}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-mono text-muted-foreground mb-1 block">Region</label>
                  <Select value={editTile.region} onValueChange={v => setEditTile(t => t ? { ...t, region: v } : t)}>
                    <SelectTrigger className="bg-card border-border text-foreground text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      {REGION_OPTIONS.map(r => (
                        <SelectItem key={r} value={r} className="text-foreground">{r}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditTile(null)} className="text-muted-foreground">Cancel</Button>
            <Button
              onClick={handleSaveEdit}
              disabled={updateMut.isPending}
              className="bg-blue-600 hover:bg-blue-500 text-foreground font-mono"
            >
              {updateMut.isPending ? <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1" /> : <Check className="w-3.5 h-3.5 mr-1" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete confirm dialog ── */}
      <Dialog open={!!deleteConfirm} onOpenChange={v => !v && setDeleteConfirm(null)}>
        <DialogContent className="bg-background border-border text-foreground max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-red-400 font-mono flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              Delete Feed
            </DialogTitle>
          </DialogHeader>
          <p className="text-foreground text-sm py-2">
            Are you sure you want to delete <strong className="text-foreground">"{deleteConfirm?.label}"</strong>?
            This will remove the tile configuration but will not delete any RAZOR entries.
          </p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleteConfirm(null)} className="text-muted-foreground">Cancel</Button>
            <Button
              onClick={() => deleteConfirm && deleteMut.mutate({ id: String(deleteConfirm.id) })}
              disabled={deleteMut.isPending}
              className="bg-red-700 hover:bg-red-600 text-foreground font-mono"
            >
              {deleteMut.isPending ? <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1" /> : <Trash2 className="w-3.5 h-3.5 mr-1" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}


// ── OPML Export Button ────────────────────────────────────────────────────────
function OpmlExportButton() {
  const [exporting, setExporting] = useState(false);
  const { data, refetch } = trpc.rssFeeds.exportOpml.useQuery(
    { activeOnly: true },
    { enabled: false } // only fetch on demand
  );

  const handleExport = async () => {
    setExporting(true);
    try {
      const result = await refetch();
      if (result.data) {
        const blob = new Blob([result.data.opml], { type: "text/xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `triveracore-feeds-${new Date().toISOString().slice(0, 10)}.opml`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast.success(`Exported ${result.data.feedCount} feeds across ${result.data.monitorCount} monitors`);
      }
    } catch {
      toast.error("OPML export failed");
    } finally {
      setExporting(false);
    }
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleExport}
      disabled={exporting}
      className="text-muted-foreground hover:text-foreground border-border text-sm font-mono"
    >
      {exporting ? <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Download className="w-3.5 h-3.5 mr-1.5" />}
      OPML
    </Button>
  );
}


// ── OPML Import Dialog ────────────────────────────────────────────────────────
function OpmlImportDialog({ onImported }: { onImported: () => void }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"upload" | "preview" | "importing" | "done">("upload");
  const [opmlText, setOpmlText] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [previewData, setPreviewData] = useState<any>(null);
  const [selectedFeeds, setSelectedFeeds] = useState<Set<number>>(new Set());
  const [importResult, setImportResult] = useState<any>(null);

  const previewMut = trpc.rssFeeds.previewOpml.useMutation();
  const importMut = trpc.rssFeeds.importOpml.useMutation();

  const handleFileRead = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (text) {
        setOpmlText(text);
        handlePreview(text);
      }
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file && (file.name.endsWith(".opml") || file.name.endsWith(".xml"))) {
      handleFileRead(file);
    } else {
      toast.error("Please drop an .opml or .xml file");
    }
  };

  const handlePreview = async (text: string) => {
    try {
      const result = await previewMut.mutateAsync({ opmlContent: text });
      setPreviewData(result);
      // Auto-select all new (non-duplicate) feeds
      const newIdxs = new Set<number>();
      result.feeds.forEach((f: any, i: number) => {
        if (!f.alreadyExists) newIdxs.add(i);
      });
      setSelectedFeeds(newIdxs);
      setStep("preview");
    } catch (err: any) {
      toast.error(err.message || "Failed to parse OPML");
    }
  };

  const handleImport = async () => {
    if (!previewData) return;
    setStep("importing");
    try {
      const feedsToImport = previewData.feeds
        .filter((_: any, i: number) => selectedFeeds.has(i))
        .map((f: any) => ({
          name: f.title || f.feedUrl,
          feedUrl: f.feedUrl,
          monitorId: "idc",
          region: "GLOBAL",
        }));
      const result = await importMut.mutateAsync({ feeds: feedsToImport });
      setImportResult(result);
      setStep("done");
      onImported();
    } catch (err: any) {
      toast.error(err.message || "Import failed");
      setStep("preview");
    }
  };

  const toggleFeed = (idx: number) => {
    setSelectedFeeds(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const toggleAll = () => {
    if (!previewData) return;
    const newFeeds = previewData.feeds
      .map((_: any, i: number) => i)
      .filter((i: number) => !previewData.feeds[i].alreadyExists);
    if (selectedFeeds.size === newFeeds.length) {
      setSelectedFeeds(new Set());
    } else {
      setSelectedFeeds(new Set(newFeeds));
    }
  };

  const resetDialog = () => {
    setStep("upload");
    setOpmlText("");
    setPreviewData(null);
    setSelectedFeeds(new Set());
    setImportResult(null);
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => { resetDialog(); setOpen(true); }}
        className="text-muted-foreground hover:text-foreground border-border text-sm font-mono"
      >
        <Upload className="w-3.5 h-3.5 mr-1.5" />
        Import
      </Button>

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetDialog(); }}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-500" />
              Import OPML Feed File
            </DialogTitle>
          </DialogHeader>

          {step === "upload" && (
            <div className="space-y-4 py-2">
              {/* Drop zone */}
              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${
                  dragOver ? "border-blue-500 bg-blue-500/10" : "border-border hover:border-muted-foreground"
                }`}
                onClick={() => {
                  const input = document.createElement("input");
                  input.type = "file";
                  input.accept = ".opml,.xml";
                  input.onchange = (e) => {
                    const file = (e.target as HTMLInputElement).files?.[0];
                    if (file) handleFileRead(file);
                  };
                  input.click();
                }}
              >
                <Upload className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
                <p className="text-sm font-medium">Drop your OPML file here</p>
                <p className="text-xs text-muted-foreground mt-1">or click to browse — supports .opml and .xml files</p>
              </div>

              {/* Or paste text */}
              <div>
                <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                  <FileText className="h-3 w-3" /> Or paste OPML text directly
                </p>
                <Textarea
                  value={opmlText}
                  onChange={(e) => setOpmlText(e.target.value)}
                  placeholder="Paste your OPML/XML content here..."
                  className="h-32 font-mono text-xs"
                />
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button
                  onClick={() => handlePreview(opmlText)}
                  disabled={!opmlText.trim() || previewMut.isPending}
                  className="bg-blue-600 hover:bg-blue-500"
                >
                  {previewMut.isPending ? <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" /> : null}
                  Parse OPML
                </Button>
              </DialogFooter>
            </div>
          )}

          {step === "preview" && previewData && (
            <div className="flex-1 overflow-hidden flex flex-col space-y-3 py-2">
              {/* Summary */}
              <div className="flex gap-4 text-sm">
                <Badge variant="outline" className="font-mono">{previewData.total} total feeds</Badge>
                <Badge className="bg-green-600/20 text-green-400 font-mono">{previewData.newFeeds} new</Badge>
                <Badge className="bg-yellow-600/20 text-yellow-400 font-mono">{previewData.duplicates} duplicates</Badge>
              </div>

              {/* Select all toggle */}
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{selectedFeeds.size} feeds selected for import</span>
                <Button variant="ghost" size="sm" onClick={toggleAll} className="text-xs h-6">
                  {selectedFeeds.size === previewData.newFeeds ? "Deselect All" : "Select All New"}
                </Button>
              </div>

              {/* Feed list */}
              <ScrollArea className="flex-1 max-h-[40vh] border rounded-lg">
                <div className="divide-y divide-border">
                  {previewData.feeds.map((feed: any, idx: number) => (
                    <div
                      key={idx}
                      className={`flex items-center gap-3 px-3 py-2 text-sm ${
                        feed.alreadyExists ? "opacity-50" : "cursor-pointer hover:bg-accent/30"
                      }`}
                      onClick={() => !feed.alreadyExists && toggleFeed(idx)}
                    >
                      <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                        feed.alreadyExists
                          ? "border-muted-foreground bg-muted"
                          : selectedFeeds.has(idx)
                            ? "border-blue-500 bg-blue-500"
                            : "border-border"
                      }`}>
                        {selectedFeeds.has(idx) && <Check className="h-3 w-3 text-white" />}
                        {feed.alreadyExists && <XCircle className="h-3 w-3 text-muted-foreground" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{feed.title || feed.feedUrl}</p>
                        <p className="text-xs text-muted-foreground truncate font-mono">{feed.feedUrl}</p>
                      </div>
                      {feed.alreadyExists && (
                        <Badge variant="outline" className="text-xs text-yellow-500 border-yellow-500/30 flex-shrink-0">Duplicate</Badge>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>

              <DialogFooter>
                <Button variant="outline" onClick={() => setStep("upload")}>Back</Button>
                <Button
                  onClick={handleImport}
                  disabled={selectedFeeds.size === 0}
                  className="bg-blue-600 hover:bg-blue-500"
                >
                  <Upload className="w-3.5 h-3.5 mr-1.5" />
                  Import {selectedFeeds.size} Feeds
                </Button>
              </DialogFooter>
            </div>
          )}

          {step === "importing" && (
            <div className="flex flex-col items-center justify-center py-12">
              <RefreshCw className="h-10 w-10 animate-spin text-blue-500 mb-3" />
              <p className="text-sm font-medium">Importing feeds...</p>
              <p className="text-xs text-muted-foreground mt-1">This may take a moment</p>
            </div>
          )}

          {step === "done" && importResult && (
            <div className="space-y-4 py-4">
              <div className="text-center">
                <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-3" />
                <p className="text-lg font-semibold">Import Complete</p>
              </div>
              <div className="flex justify-center gap-4 text-sm">
                <Badge className="bg-green-600/20 text-green-400 font-mono">{importResult.imported} imported</Badge>
                {importResult.skipped > 0 && (
                  <Badge className="bg-yellow-600/20 text-yellow-400 font-mono">{importResult.skipped} skipped</Badge>
                )}
              </div>
              <DialogFooter>
                <Button onClick={() => { setOpen(false); resetDialog(); }} className="bg-blue-600 hover:bg-blue-500">
                  Done
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
