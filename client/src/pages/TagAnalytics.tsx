/**
 * TagAnalytics.tsx
 *
 * Tag analytics dashboard showing SOP tag usage statistics, coverage gaps,
 * documentation health metrics, and tag management (rename/merge/delete).
 */
import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  Tag, BarChart3, PieChart, AlertTriangle, FileText,
  TrendingUp, Hash, Layers, Loader2, Search, ChevronDown, ChevronUp,
  Pencil, Merge, Trash2, ExternalLink, X
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import Chart from "chart.js/auto";

// ── Chart helper ─────────────────────────────────────────────────────────────
function ChartCanvas({ id, height = 300, render }: { id: string; height?: number; render: (ctx: CanvasRenderingContext2D) => Chart }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) chartRef.current.destroy();
    chartRef.current = render(canvasRef.current.getContext("2d")!);
    return () => { chartRef.current?.destroy(); };
  }, [render]);

  return (
    <div style={{ height }}>
      <canvas ref={canvasRef} id={id} />
    </div>
  );
}

// ── Colour palette ───────────────────────────────────────────────────────────
const ACCENT = "#1e90ff";
const PALETTE = [
  "#1e90ff", "#9c5fff", "#2ed573", "#ffa502", "#ff4757",
  "#06b6d4", "#f59e0b", "#ec4899", "#8b5cf6", "#10b981",
  "#f97316", "#6366f1", "#14b8a6", "#e11d48", "#a855f7",
];

// ── Tag Detail Modal ─────────────────────────────────────────────────────────
function TagDetailModal({
  tag,
  open,
  onClose,
  isAdmin,
}: {
  tag: string;
  open: boolean;
  onClose: () => void;
  isAdmin: boolean;
}) {
  const utils = trpc.useUtils();
  const [mode, setMode] = useState<"view" | "rename" | "merge" | "delete">("view");
  const [newName, setNewName] = useState("");
  const [mergeTarget, setMergeTarget] = useState("");

  const { data: sops, isLoading } = trpc.sopRecommendations.getSopsByTag.useQuery(
    { tag },
    { enabled: open }
  );

  const renameMut = trpc.sopRecommendations.renameTag.useMutation({
    onSuccess: (result) => {
      toast.success("Tag renamed", { description: `Updated ${result.updated} SOPs: "${result.oldTag}" → "${result.newTag}"` });
      utils.sopRecommendations.getTagAnalytics.invalidate();
      onClose();
    },
    onError: (e) => toast.error("Rename failed", { description: e.message }),
  });

  const mergeMut = trpc.sopRecommendations.mergeTags.useMutation({
    onSuccess: (result) => {
      toast.success("Tags merged", { description: `Merged "${result.sourceTag}" into "${result.targetTag}" across ${result.updated} SOPs` });
      utils.sopRecommendations.getTagAnalytics.invalidate();
      onClose();
    },
    onError: (e) => toast.error("Merge failed", { description: e.message }),
  });

  const deleteMut = trpc.sopRecommendations.deleteTag.useMutation({
    onSuccess: (result) => {
      toast.success("Tag deleted", { description: `Removed "${result.tag}" from ${result.updated} SOPs` });
      utils.sopRecommendations.getTagAnalytics.invalidate();
      onClose();
    },
    onError: (e) => toast.error("Delete failed", { description: e.message }),
  });

  const handleRename = () => {
    if (!newName.trim()) return;
    renameMut.mutate({ oldTag: tag, newTag: newName.trim() });
  };

  const handleMerge = () => {
    if (!mergeTarget.trim()) return;
    mergeMut.mutate({ sourceTag: tag, targetTag: mergeTarget.trim() });
  };

  const handleDelete = () => {
    deleteMut.mutate({ tag });
  };

  const isPending = renameMut.isPending || mergeMut.isPending || deleteMut.isPending;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Tag size={16} style={{ color: ACCENT }} />
            Tag: <span className="text-primary">"{tag}"</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {isLoading ? "Loading..." : `Used by ${sops?.length ?? 0} SOP(s)`}
          </DialogDescription>
        </DialogHeader>

        {/* SOPs using this tag */}
        {mode === "view" && (
          <div className="max-h-48 overflow-y-auto border border-border rounded-md">
            {isLoading ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 size={14} className="animate-spin text-muted-foreground" />
              </div>
            ) : sops && sops.length > 0 ? (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground bg-muted/30">
                    <th className="text-left py-1.5 px-2 font-medium">Title</th>
                    <th className="text-left py-1.5 px-2 font-medium">Category</th>
                    <th className="text-left py-1.5 px-2 font-medium">Type</th>
                    <th className="py-1.5 px-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {sops.map(s => (
                    <tr key={s.id} className="border-b border-border/50 hover:bg-accent/20">
                      <td className="py-1.5 px-2 text-foreground">{s.title}</td>
                      <td className="py-1.5 px-2 text-muted-foreground">{s.category ?? "—"}</td>
                      <td className="py-1.5 px-2">
                        <Badge variant="secondary" className="text-[10px]">
                          {s.sopType === "wi" ? "WI" : s.sopType === "guide" ? "Guide" : "SOP"}
                        </Badge>
                      </td>
                      <td className="py-1.5 px-2">
                        <a
                          href={`/sop-bot?highlight=${s.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted-foreground hover:text-primary"
                        >
                          <ExternalLink size={12} />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="py-4 text-center text-xs text-muted-foreground">No SOPs found.</div>
            )}
          </div>
        )}

        {/* Rename mode */}
        {mode === "rename" && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Rename "{tag}" across all {sops?.length ?? 0} SOPs that use it.
            </p>
            <Input
              placeholder="New tag name..."
              value={newName}
              onChange={e => setNewName(e.target.value)}
              className="h-8 text-sm"
              autoFocus
            />
          </div>
        )}

        {/* Merge mode */}
        {mode === "merge" && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Merge "{tag}" into another tag. All SOPs using "{tag}" will get the target tag instead.
            </p>
            <Input
              placeholder="Target tag name to merge into..."
              value={mergeTarget}
              onChange={e => setMergeTarget(e.target.value)}
              className="h-8 text-sm"
              autoFocus
            />
          </div>
        )}

        {/* Delete mode */}
        {mode === "delete" && (
          <div className="p-3 rounded-lg border border-red-500/30 bg-red-500/5">
            <p className="text-xs text-red-300">
              This will remove "{tag}" from all {sops?.length ?? 0} SOPs. This action cannot be undone.
            </p>
          </div>
        )}

        <DialogFooter className="flex items-center justify-between gap-2">
          {mode === "view" && isAdmin && (
            <div className="flex gap-2 w-full">
              <Button
                size="sm"
                variant="outline"
                className="text-xs gap-1"
                onClick={() => { setMode("rename"); setNewName(tag); }}
              >
                <Pencil size={12} /> Rename
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-xs gap-1"
                onClick={() => { setMode("merge"); setMergeTarget(""); }}
              >
                <Merge size={12} /> Merge
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-xs gap-1 text-red-400 border-red-500/30 hover:bg-red-500/10"
                onClick={() => setMode("delete")}
              >
                <Trash2 size={12} /> Delete
              </Button>
              <div className="flex-1" />
              <Button size="sm" variant="ghost" className="text-xs" onClick={onClose}>
                Close
              </Button>
            </div>
          )}
          {mode === "view" && !isAdmin && (
            <Button size="sm" variant="ghost" className="text-xs ml-auto" onClick={onClose}>
              Close
            </Button>
          )}
          {mode === "rename" && (
            <div className="flex gap-2 w-full justify-end">
              <Button size="sm" variant="ghost" className="text-xs" onClick={() => setMode("view")} disabled={isPending}>
                Cancel
              </Button>
              <Button size="sm" className="text-xs" onClick={handleRename} disabled={isPending || !newName.trim()}>
                {isPending ? <Loader2 size={12} className="animate-spin mr-1" /> : null}
                Rename Tag
              </Button>
            </div>
          )}
          {mode === "merge" && (
            <div className="flex gap-2 w-full justify-end">
              <Button size="sm" variant="ghost" className="text-xs" onClick={() => setMode("view")} disabled={isPending}>
                Cancel
              </Button>
              <Button size="sm" className="text-xs" onClick={handleMerge} disabled={isPending || !mergeTarget.trim()}>
                {isPending ? <Loader2 size={12} className="animate-spin mr-1" /> : null}
                Merge Tags
              </Button>
            </div>
          )}
          {mode === "delete" && (
            <div className="flex gap-2 w-full justify-end">
              <Button size="sm" variant="ghost" className="text-xs" onClick={() => setMode("view")} disabled={isPending}>
                Cancel
              </Button>
              <Button
                size="sm"
                className="text-xs bg-red-600 hover:bg-red-700"
                onClick={handleDelete}
                disabled={isPending}
              >
                {isPending ? <Loader2 size={12} className="animate-spin mr-1" /> : null}
                Confirm Delete
              </Button>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function TagAnalytics() {
  const { data, isLoading, error } = trpc.sopRecommendations.getTagAnalytics.useQuery(undefined, {
    staleTime: 120_000,
  });
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [tagSearch, setTagSearch] = useState("");
  const [showAllLowFreq, setShowAllLowFreq] = useState(false);
  const [showAllGaps, setShowAllGaps] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Filtered tag distribution
  const filteredTags = useMemo(() => {
    if (!data?.tagDistribution) return [];
    if (!tagSearch.trim()) return data.tagDistribution;
    const q = tagSearch.toLowerCase();
    return data.tagDistribution.filter(t => t.tag.toLowerCase().includes(q));
  }, [data?.tagDistribution, tagSearch]);

  // Stable chart render callbacks
  const renderTopTagsChart = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      const topTags = data?.topTags ?? [];
      return new Chart(ctx, {
        type: "bar",
        data: {
          labels: topTags.map(t => t.tag.length > 20 ? t.tag.slice(0, 18) + "…" : t.tag),
          datasets: [{
            label: "SOPs using this tag",
            data: topTags.map(t => t.count),
            backgroundColor: topTags.map((_, i) => PALETTE[i % PALETTE.length] + "CC"),
            borderColor: topTags.map((_, i) => PALETTE[i % PALETTE.length]),
            borderWidth: 1,
            borderRadius: 4,
          }],
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          onClick: (_event, elements) => {
            if (elements.length > 0) {
              const idx = elements[0].index;
              setSelectedTag(topTags[idx]?.tag ?? null);
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                title: (items) => topTags[items[0].dataIndex]?.tag ?? "",
                label: (item) => `Used in ${item.raw} SOPs — click to manage`,
              },
            },
          },
          scales: {
            x: { grid: { color: "rgba(255,255,255,0.06)" }, ticks: { color: "#888" } },
            y: { grid: { display: false }, ticks: { color: "#ccc", font: { size: 11 } } },
          },
        },
      });
    },
    [data?.topTags]
  );

  const renderCategoryChart = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      const categoryBreakdown = data?.categoryBreakdown ?? [];
      return new Chart(ctx, {
        type: "doughnut",
        data: {
          labels: categoryBreakdown.map(c => c.category),
          datasets: [{
            data: categoryBreakdown.map(c => c.uniqueTags),
            backgroundColor: categoryBreakdown.map((_, i) => PALETTE[i % PALETTE.length] + "CC"),
            borderColor: "rgba(0,0,0,0.2)",
            borderWidth: 1,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: "right", labels: { color: "#ccc", font: { size: 11 }, boxWidth: 12 } },
            tooltip: {
              callbacks: {
                label: (item) => {
                  const cat = categoryBreakdown[item.dataIndex];
                  return `${cat.uniqueTags} unique tags · ${cat.sopCount} SOPs · ${cat.avgTagsPerSop} avg/SOP`;
                },
              },
            },
          },
        },
      });
    },
    [data?.categoryBreakdown]
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
        <span className="ml-2 text-muted-foreground">Loading tag analytics...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex items-center justify-center h-64 text-red-400">
        <AlertTriangle className="w-5 h-5 mr-2" />
        Failed to load tag analytics.
      </div>
    );
  }

  const { kpis, topTags, lowFreqTags, categoryBreakdown, gaps, sopsNoTags } = data;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Tag detail modal */}
      {selectedTag && (
        <TagDetailModal
          tag={selectedTag}
          open={!!selectedTag}
          onClose={() => setSelectedTag(null)}
          isAdmin={isAdmin}
        />
      )}

      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <BarChart3 className="w-6 h-6" style={{ color: ACCENT }} />
            SOP Tag Analytics
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Tag usage statistics, coverage gaps, and documentation health.
            {isAdmin && " Click any tag to rename, merge, or delete it."}
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: `${ACCENT}15` }}>
                <FileText className="w-5 h-5" style={{ color: ACCENT }} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{kpis.totalSops}</p>
                <p className="text-xs text-muted-foreground">Total SOPs</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: "#9c5fff15" }}>
                <Hash className="w-5 h-5" style={{ color: "#9c5fff" }} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{kpis.uniqueTagCount}</p>
                <p className="text-xs text-muted-foreground">Unique Tags</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: "#2ed57315" }}>
                <TrendingUp className="w-5 h-5" style={{ color: "#2ed573" }} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{kpis.avgTagsPerSop}</p>
                <p className="text-xs text-muted-foreground">Avg Tags / SOP</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: kpis.sopsWithoutTags > 0 ? "#ff475715" : "#2ed57315" }}>
                <AlertTriangle className="w-5 h-5" style={{ color: kpis.sopsWithoutTags > 0 ? "#ff4757" : "#2ed573" }} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{kpis.sopsWithoutTags}</p>
                <p className="text-xs text-muted-foreground">SOPs Without Tags</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top 30 Tags Bar Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Tag className="w-4 h-4" style={{ color: ACCENT }} />
              Top 30 Tags by Usage
              {isAdmin && <span className="text-[10px] text-muted-foreground font-normal">(click bar to manage)</span>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ChartCanvas id="top-tags-chart" height={400} render={renderTopTagsChart} />
          </CardContent>
        </Card>

        {/* Category Coverage Doughnut */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <PieChart className="w-4 h-4" style={{ color: "#9c5fff" }} />
              Tag Coverage by Category
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ChartCanvas id="category-chart" height={300} render={renderCategoryChart} />
            {/* Category table */}
            <div className="mt-4 max-h-48 overflow-y-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="text-left py-1.5 font-medium">Category</th>
                    <th className="text-right py-1.5 font-medium">SOPs</th>
                    <th className="text-right py-1.5 font-medium">Unique Tags</th>
                    <th className="text-right py-1.5 font-medium">Avg/SOP</th>
                  </tr>
                </thead>
                <tbody>
                  {categoryBreakdown.map(c => (
                    <tr key={c.category} className="border-b border-border/50 hover:bg-accent/20">
                      <td className="py-1.5 text-foreground">{c.category}</td>
                      <td className="py-1.5 text-right text-foreground">{c.sopCount}</td>
                      <td className="py-1.5 text-right text-foreground">{c.uniqueTags}</td>
                      <td className="py-1.5 text-right">
                        <span className={c.avgTagsPerSop < 2 ? "text-amber-400" : "text-foreground"}>
                          {c.avgTagsPerSop}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Documentation Gaps */}
      {gaps.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              Documentation Gaps
              <Badge variant="secondary" className="text-[10px]">{gaps.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground mb-3">
              Categories with fewer than 5 SOPs, low tag density (&lt;2 avg), or low tag diversity (&lt;3 unique tags).
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {(showAllGaps ? gaps : gaps.slice(0, 6)).map(g => (
                <div key={g.category} className="p-3 rounded-lg border border-amber-500/20 bg-amber-500/5">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-foreground">{g.category}</span>
                    <Badge
                      className="text-[10px] border-0"
                      style={{
                        background: g.reason === "Low SOP count" ? "#ff475720" : g.reason === "Low tag density" ? "#ffa50220" : "#9c5fff20",
                        color: g.reason === "Low SOP count" ? "#ff4757" : g.reason === "Low tag density" ? "#ffa502" : "#9c5fff",
                      }}
                    >
                      {g.reason}
                    </Badge>
                  </div>
                  <div className="flex gap-4 text-[10px] text-muted-foreground">
                    <span>{g.sopCount} SOPs</span>
                    <span>{g.avgTagsPerSop} avg tags</span>
                    <span>{g.uniqueTags} unique</span>
                  </div>
                </div>
              ))}
            </div>
            {gaps.length > 6 && (
              <button
                onClick={() => setShowAllGaps(v => !v)}
                className="mt-2 text-xs text-primary hover:underline flex items-center gap-1"
              >
                {showAllGaps ? <><ChevronUp size={12} /> Show less</> : <><ChevronDown size={12} /> Show all {gaps.length} gaps</>}
              </button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tag Search + Full Distribution */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Layers className="w-4 h-4" style={{ color: "#06b6d4" }} />
              Full Tag Distribution
              <Badge variant="secondary" className="text-[10px]">{kpis.uniqueTagCount} tags</Badge>
            </CardTitle>
            <div className="relative w-56">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                placeholder="Search tags..."
                value={tagSearch}
                onChange={e => setTagSearch(e.target.value)}
                className="pl-8 h-8 text-xs"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-1.5 max-h-64 overflow-y-auto">
            {filteredTags.map(t => (
              <button
                key={t.tag}
                onClick={() => setSelectedTag(t.tag)}
                className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border border-border hover:border-primary/50 hover:bg-accent/30 transition-colors cursor-pointer"
                title={`Used in ${t.count} SOP(s) — click to view/manage`}
              >
                <span className="text-foreground">{t.tag}</span>
                <span className="text-[10px] text-muted-foreground font-mono">{t.count}</span>
              </button>
            ))}
            {filteredTags.length === 0 && (
              <span className="text-xs text-muted-foreground">No tags match "{tagSearch}"</span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Low-Frequency Tags */}
      {lowFreqTags.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Hash className="w-4 h-4 text-amber-400" />
              Low-Frequency Tags (used once)
              <Badge variant="secondary" className="text-[10px]">{lowFreqTags.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground mb-3">
              Tags used by only one SOP — potential cleanup candidates or niche specialisations. Click to manage.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(showAllLowFreq ? lowFreqTags : lowFreqTags.slice(0, 40)).map(t => (
                <button
                  key={t.tag}
                  onClick={() => setSelectedTag(t.tag)}
                  className="text-xs px-2 py-0.5 rounded-full border border-amber-500/20 bg-amber-500/5 text-amber-300 cursor-pointer hover:bg-amber-500/15 transition-colors"
                  title={`SOP IDs: ${t.sopIds.join(", ")} — click to manage`}
                >
                  {t.tag}
                </button>
              ))}
            </div>
            {lowFreqTags.length > 40 && (
              <button
                onClick={() => setShowAllLowFreq(v => !v)}
                className="mt-2 text-xs text-primary hover:underline flex items-center gap-1"
              >
                {showAllLowFreq ? <><ChevronUp size={12} /> Show less</> : <><ChevronDown size={12} /> Show all {lowFreqTags.length} tags</>}
              </button>
            )}
          </CardContent>
        </Card>
      )}

      {/* SOPs Without Tags */}
      {sopsNoTags.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400" />
              SOPs Without Tags
              <Badge variant="secondary" className="text-[10px]">{sopsNoTags.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-h-48 overflow-y-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="text-left py-1.5 font-medium">ID</th>
                    <th className="text-left py-1.5 font-medium">Title</th>
                    <th className="text-left py-1.5 font-medium">Category</th>
                  </tr>
                </thead>
                <tbody>
                  {sopsNoTags.map(s => (
                    <tr key={s.id} className="border-b border-border/50 hover:bg-accent/20">
                      <td className="py-1.5 text-muted-foreground">{s.id}</td>
                      <td className="py-1.5 text-foreground">{s.title}</td>
                      <td className="py-1.5 text-muted-foreground">{s.category ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
