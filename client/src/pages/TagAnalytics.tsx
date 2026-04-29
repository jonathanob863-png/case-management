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
  Pencil, Merge, Trash2, ExternalLink, X, Sparkles, ThumbsUp, ThumbsDown,
  Activity, Users, RefreshCw, Zap, ArrowRight, Shield, CheckCircle2,
  History, Clock, User, GitCompare, Download, FileDown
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

// ── Synonym Detection Section ────────────────────────────────────────────────
function SynonymDetectionSection({ isAdmin }: { isAdmin: boolean }) {
  const [synonyms, setSynonyms] = useState<Array<{
    tagA: string; tagB: string; recommended: string; reason: string;
    tagACount: number; tagBCount: number;
  }>>([]);
  const [hasRun, setHasRun] = useState(false);
  const detectMut = trpc.sopRecommendations.detectSynonyms.useMutation();
  const mergeMut = trpc.sopRecommendations.mergeTag.useMutation();
  const utils = trpc.useUtils();

  const handleDetect = () => {
    detectMut.mutate(undefined, {
      onSuccess: (data) => {
        setSynonyms(data.synonyms);
        setHasRun(true);
        if (data.synonyms.length === 0) toast.info("No synonyms detected — tags look clean!");
        else toast.success(`Found ${data.synonyms.length} potential synonym pairs`);
      },
      onError: () => toast.error("Synonym detection failed"),
    });
  };

  const handleMerge = (fromTag: string, toTag: string) => {
    mergeMut.mutate(
      { fromTag, toTag },
      {
        onSuccess: (data) => {
          toast.success(`Merged "${fromTag}" → "${toTag}" across ${data.affectedSops} SOPs`);
          setSynonyms(prev => prev.filter(s => !(s.tagA === fromTag && s.tagB === toTag) && !(s.tagA === toTag && s.tagB === fromTag)));
          utils.sopRecommendations.getTagAnalytics.invalidate();
        },
        onError: () => toast.error("Merge failed"),
      }
    );
  };

  if (!isAdmin) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          Tag Synonym Detection
          <span className="text-[10px] text-muted-foreground font-normal ml-auto">AI-powered</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground mb-3">
          Detect tags that mean the same thing (e.g. "KYC" and "know your customer") and merge them with one click.
        </p>

        <Button
          size="sm"
          variant="outline"
          onClick={handleDetect}
          disabled={detectMut.isPending}
          className="mb-4"
        >
          {detectMut.isPending ? (
            <><Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> Analysing tags...</>
          ) : (
            <><Sparkles className="w-3.5 h-3.5 mr-1" /> {hasRun ? "Re-scan" : "Scan for Synonyms"}</>
          )}
        </Button>

        {hasRun && synonyms.length === 0 && (
          <div className="text-xs text-green-400 flex items-center gap-1">
            <Zap className="w-3.5 h-3.5" /> No synonyms found — your tag vocabulary is clean.
          </div>
        )}

        {synonyms.length > 0 && (
          <div className="space-y-2">
            {synonyms.map((s, i) => (
              <div key={i} className="flex items-center gap-2 p-2 rounded-lg bg-accent/10 border border-border/50">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="secondary" className="text-[10px]">{s.tagA} ({s.tagACount})</Badge>
                    <ArrowRight className="w-3 h-3 text-muted-foreground" />
                    <Badge variant="secondary" className="text-[10px]">{s.tagB} ({s.tagBCount})</Badge>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1">{s.reason}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="shrink-0 text-[10px] h-7"
                  disabled={mergeMut.isPending}
                  onClick={() => {
                    const from = s.recommended === s.tagA ? s.tagB : s.tagA;
                    const to = s.recommended;
                    handleMerge(from, to);
                  }}
                >
                  <Merge className="w-3 h-3 mr-1" /> Keep "{s.recommended}"
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Recommendation Analytics Section ─────────────────────────────────────────
function RecommendationAnalyticsSection() {
  const { data, isLoading } = trpc.sopRecommendations.getRecommendationAnalytics.useQuery(undefined, {
    staleTime: 120_000,
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-primary mr-2" />
          <span className="text-sm text-muted-foreground">Loading recommendation analytics...</span>
        </CardContent>
      </Card>
    );
  }

  if (!data) return null;

  const { totals, mostHelpful, leastHelpful, contextBreakdown, recentFeedback } = data;
  const totalVotes = Number(totals.totalVotes) || 0;
  const upvotes = Number(totals.upvotes) || 0;
  const downvotes = Number(totals.downvotes) || 0;
  const uniqueVoters = Number(totals.uniqueVoters) || 0;
  const sopsWithFeedback = Number(totals.sopsWithFeedback) || 0;
  const approvalRate = totalVotes > 0 ? Math.round((upvotes / totalVotes) * 100) : 0;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Activity className="w-4 h-4 text-blue-400" />
          Recommendation Feedback Analytics
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* KPI row */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: "Total Votes", value: totalVotes, icon: <Hash className="w-3.5 h-3.5" />, color: "#1e90ff" },
            { label: "Upvotes", value: upvotes, icon: <ThumbsUp className="w-3.5 h-3.5" />, color: "#2ed573" },
            { label: "Downvotes", value: downvotes, icon: <ThumbsDown className="w-3.5 h-3.5" />, color: "#ff4757" },
            { label: "Unique Voters", value: uniqueVoters, icon: <Users className="w-3.5 h-3.5" />, color: "#9c5fff" },
            { label: "Approval Rate", value: `${approvalRate}%`, icon: <TrendingUp className="w-3.5 h-3.5" />, color: "#ffa502" },
          ].map((kpi, i) => (
            <div key={i} className="rounded-lg p-3 text-center" style={{ background: `${kpi.color}10`, border: `1px solid ${kpi.color}30` }}>
              <div className="flex items-center justify-center gap-1 mb-1" style={{ color: kpi.color }}>
                {kpi.icon}
              </div>
              <div className="text-lg font-bold text-foreground">{kpi.value}</div>
              <div className="text-[10px] text-muted-foreground">{kpi.label}</div>
            </div>
          ))}
        </div>

        {totalVotes === 0 && (
          <p className="text-xs text-muted-foreground text-center py-4">
            No feedback yet. Analysts can rate SOP recommendations using the thumbs up/down buttons on case and report pages.
          </p>
        )}

        {/* Context breakdown */}
        {contextBreakdown.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold text-muted-foreground mb-2">Feedback by Context</h4>
            <div className="flex flex-wrap gap-2">
              {contextBreakdown.map((ctx, i) => (
                <div key={i} className="rounded-lg px-3 py-2 bg-accent/10 border border-border/50 text-xs">
                  <span className="font-medium text-foreground">{ctx.contextType || "unknown"}</span>
                  <span className="text-muted-foreground ml-2">
                    {Number(ctx.totalVotes)} votes
                    <span className="text-green-400 ml-1">+{Number(ctx.upvotes)}</span>
                    <span className="text-red-400 ml-1">-{Number(ctx.downvotes)}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Most and Least helpful side by side */}
        {(mostHelpful.length > 0 || leastHelpful.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Most Helpful */}
            {mostHelpful.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold flex items-center gap-1 mb-2">
                  <ThumbsUp className="w-3.5 h-3.5 text-green-400" />
                  Most Helpful SOPs
                </h4>
                <div className="space-y-1">
                  {mostHelpful.slice(0, 5).map((s, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs p-1.5 rounded bg-green-500/5 border border-green-500/10">
                      <span className="font-medium text-foreground truncate flex-1">{s.sopTitle || `SOP #${s.sopId}`}</span>
                      <Badge variant="secondary" className="text-[10px] bg-green-500/20 text-green-400">+{Number(s.netVotes)}</Badge>
                      <span className="text-muted-foreground text-[10px]">{Number(s.totalVotes)} votes</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Least Helpful */}
            {leastHelpful.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold flex items-center gap-1 mb-2">
                  <ThumbsDown className="w-3.5 h-3.5 text-red-400" />
                  Least Helpful SOPs
                </h4>
                <div className="space-y-1">
                  {leastHelpful.slice(0, 5).map((s, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs p-1.5 rounded bg-red-500/5 border border-red-500/10">
                      <span className="font-medium text-foreground truncate flex-1">{s.sopTitle || `SOP #${s.sopId}`}</span>
                      <Badge variant="secondary" className="text-[10px] bg-red-500/20 text-red-400">{Number(s.netVotes)}</Badge>
                      <span className="text-muted-foreground text-[10px]">{Number(s.totalVotes)} votes</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Recent feedback activity */}
        {recentFeedback.length > 0 && (
          <div>
            <h4 className="text-xs font-semibold text-muted-foreground mb-2">Recent Feedback</h4>
            <div className="max-h-40 overflow-y-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="text-left py-1 font-medium">SOP</th>
                    <th className="text-left py-1 font-medium">Context</th>
                    <th className="text-center py-1 font-medium">Vote</th>
                    <th className="text-right py-1 font-medium">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {recentFeedback.map((f, i) => (
                    <tr key={i} className="border-b border-border/50">
                      <td className="py-1 text-foreground truncate max-w-[200px]">{f.sopTitle || `#${f.sopId}`}</td>
                      <td className="py-1 text-muted-foreground">{f.contextType}</td>
                      <td className="py-1 text-center">
                        {Number(f.vote) === 1 ? <ThumbsUp className="w-3 h-3 text-green-400 inline" /> : <ThumbsDown className="w-3 h-3 text-red-400 inline" />}
                      </td>
                      <td className="py-1 text-right text-muted-foreground">
                        {f.createdAt ? new Date(f.createdAt).toLocaleDateString() : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Tag Governance Section ─────────────────────────────────────────────────────────────────
function TagGovernanceSection() {
  const [minTags, setMinTags] = useState(3);
  const { data, isLoading } = trpc.sopRecommendations.getGovernanceReport.useQuery(
    { minTags },
    { staleTime: 120_000 }
  );
  const suggestTagsMut = trpc.sopRecommendations.suggestTags.useMutation();
  const utils = trpc.useUtils();
  const [expanded, setExpanded] = useState(false);
  const [showCategoryBreakdown, setShowCategoryBreakdown] = useState(false);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" />
          <p className="text-xs text-muted-foreground mt-2">Loading governance report...</p>
        </CardContent>
      </Card>
    );
  }
  if (!data) return null;

  const handleSuggestTags = async (sopId: number, title: string, category: string | null) => {
    try {
      const result = await suggestTagsMut.mutateAsync({ title, category: category || undefined });
      if (result.tags.length > 0) {
        toast.success(`Suggested ${result.tags.length} tags for "${title}". Tags applied.`);
        utils.sopRecommendations.getGovernanceReport.invalidate();
        utils.sopRecommendations.getTagAnalytics.invalidate();
      }
    } catch {
      toast.error("Failed to suggest tags");
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Shield className="w-4 h-4 text-blue-400" />
          Tag Governance
          {data.nonCompliantCount > 0 && (
            <Badge variant="destructive" className="text-[10px]">
              {data.nonCompliantCount} Action Needed
            </Badge>
          )}
          {data.nonCompliantCount === 0 && (
            <Badge className="text-[10px] bg-emerald-600">
              <CheckCircle2 className="w-3 h-3 mr-1" /> All Compliant
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* KPI Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-muted/50 rounded-lg p-3 text-center">
            <p className="text-lg font-bold">{data.complianceRate}%</p>
            <p className="text-[10px] text-muted-foreground">Compliance Rate</p>
          </div>
          <div className="bg-muted/50 rounded-lg p-3 text-center">
            <p className="text-lg font-bold">{data.compliantCount}</p>
            <p className="text-[10px] text-muted-foreground">Compliant SOPs</p>
          </div>
          <div className="bg-muted/50 rounded-lg p-3 text-center">
            <p className="text-lg font-bold text-red-400">{data.nonCompliantCount}</p>
            <p className="text-[10px] text-muted-foreground">Non-Compliant</p>
          </div>
          <div className="bg-muted/50 rounded-lg p-3 text-center">
            <p className="text-lg font-bold">{data.avgTagsPerSop}</p>
            <p className="text-[10px] text-muted-foreground">Avg Tags/SOP</p>
          </div>
        </div>

        {/* Min tags threshold selector */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Minimum tags threshold:</span>
          {[2, 3, 4, 5].map(n => (
            <Button
              key={n}
              size="sm"
              variant={minTags === n ? "default" : "outline"}
              className="h-6 px-2 text-xs"
              onClick={() => setMinTags(n)}
            >
              {n}
            </Button>
          ))}
        </div>

        {/* Non-compliant SOPs list */}
        {data.nonCompliant.length > 0 && (
          <div>
            <Button
              variant="ghost"
              size="sm"
              className="text-xs gap-1 mb-2"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              {expanded ? "Hide" : "Show"} Non-Compliant SOPs ({data.nonCompliant.length})
            </Button>
            {expanded && (
              <div className="space-y-1 max-h-[300px] overflow-y-auto">
                {data.nonCompliant.map(sop => (
                  <div key={sop.id} className="flex items-center justify-between bg-muted/30 rounded px-3 py-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">{sop.title}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] text-muted-foreground">{sop.category || "Uncategorised"}</span>
                        <Badge variant="outline" className="text-[9px]">
                          {sop.tagCount} tag{sop.tagCount !== 1 ? "s" : ""}
                        </Badge>
                        {sop.tags.length > 0 && sop.tags.map(t => (
                          <Badge key={t} variant="secondary" className="text-[9px]">{t}</Badge>
                        ))}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 px-2 text-[10px] gap-1 shrink-0 ml-2"
                      disabled={suggestTagsMut.isPending}
                      onClick={() => handleSuggestTags(sop.id, sop.title, sop.category)}
                    >
                      <Sparkles className="w-3 h-3" />
                      {suggestTagsMut.isPending ? "..." : "Suggest Tags"}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Category compliance breakdown */}
        <div>
          <Button
            variant="ghost"
            size="sm"
            className="text-xs gap-1"
            onClick={() => setShowCategoryBreakdown(!showCategoryBreakdown)}
          >
            {showCategoryBreakdown ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            Category Compliance Breakdown
          </Button>
          {showCategoryBreakdown && (
            <div className="mt-2 space-y-1">
              {data.categoryBreakdown.map(cat => (
                <div key={cat.category} className="flex items-center justify-between bg-muted/30 rounded px-3 py-1.5">
                  <span className="text-xs">{cat.category}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground">
                      {cat.nonCompliant}/{cat.total} non-compliant
                    </span>
                    <Badge
                      variant={cat.complianceRate === 100 ? "default" : cat.complianceRate >= 80 ? "secondary" : "destructive"}
                      className="text-[9px]"
                    >
                      {cat.complianceRate}%
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ── SOP Usage Tracking Section ──────────────────────────────────────────────────────────────
function SopUsageSection() {
  const { data, isLoading } = trpc.sopRecommendations.getUsageStats.useQuery(undefined, {
    staleTime: 120_000,
  });
  const [showNeverViewed, setShowNeverViewed] = useState(false);

  const totals = data?.totals;
  const mostViewed = data?.mostViewed ?? [];
  const bySource = data?.bySource ?? [];
  const trending = data?.trending ?? [];
  const neverViewed = data?.neverViewed ?? [];
  const dailyViews = data?.dailyViews ?? [];
  const totalViews = Number(totals?.totalViews ?? 0);

  const sourceColors: Record<string, string> = {
    recommendation: "#22c55e",
    browse: "#3b82f6",
    search: "#f59e0b",
    direct: "#8b5cf6",
  };

  const renderDailyChart = useCallback((ctx: CanvasRenderingContext2D) => {
    return new (window as any).Chart(ctx, {
      type: "line",
      data: {
        labels: dailyViews.map((d: any) => {
          const dt = new Date(d.viewDate);
          return `${dt.getMonth() + 1}/${dt.getDate()}`;
        }),
        datasets: [{
          label: "Views",
          data: dailyViews.map((d: any) => Number(d.viewCount)),
          borderColor: "#3b82f6",
          backgroundColor: "rgba(59,130,246,0.1)",
          fill: true,
          tension: 0.3,
          pointRadius: 2,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { font: { size: 10 }, color: "#9ca3af" }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { font: { size: 10 }, color: "#9ca3af" }, grid: { color: "rgba(255,255,255,0.05)" } },
        },
      },
    });
  }, [dailyViews]);

  const renderSourceChart = useCallback((ctx: CanvasRenderingContext2D) => {
    return new (window as any).Chart(ctx, {
      type: "doughnut",
      data: {
        labels: bySource.map((s: any) => s.source),
        datasets: [{
          data: bySource.map((s: any) => Number(s.viewCount)),
          backgroundColor: bySource.map((s: any) => sourceColors[s.source] || "#6b7280"),
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "right" as const, labels: { font: { size: 11 }, color: "#d1d5db", padding: 8 } },
        },
      },
    });
  }, [bySource]);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!data) return null;

  const exportUsageCSV = () => {
    if (!mostViewed.length && !trending.length) { toast.error("No usage data to export"); return; }
    const rows: Record<string, string | number>[] = [];
    // Most viewed
    mostViewed.forEach((s: any) => rows.push({ Section: "Most Viewed (All Time)", SOP: s.sopTitle ?? `SOP #${s.sopId}`, Views: Number(s.viewCount), "Unique Viewers": Number(s.uniqueViewers) }));
    // Trending
    trending.forEach((s: any) => rows.push({ Section: "Trending (7 Days)", SOP: s.sopTitle ?? `SOP #${s.sopId}`, Views: Number(s.viewCount), "Unique Viewers": "" }));
    // By source
    bySource.forEach((s: any) => rows.push({ Section: "Views by Source", SOP: s.source, Views: Number(s.viewCount), "Unique Viewers": "" }));
    // Never viewed
    neverViewed.forEach((s: any) => rows.push({ Section: "Never Viewed", SOP: s.sopTitle ?? `SOP #${s.sopId}`, Views: 0, "Unique Viewers": 0 }));
    const headers = ["Section", "SOP", "Views", "Unique Viewers"];
    const csv = [headers.join(","), ...rows.map(r => headers.map(h => `"${(r[h] ?? "").toString().replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sop-usage-stats-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported SOP usage data to CSV`);
  };

  const exportUsagePDF = () => {
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>SOP Usage Report</title>
<style>
  body { font-family: Arial, sans-serif; margin: 40px; color: #1a1a1a; }
  h1 { font-size: 22px; border-bottom: 2px solid #1e3a5f; padding-bottom: 8px; color: #1e3a5f; }
  h2 { font-size: 16px; color: #1e3a5f; margin-top: 24px; border-bottom: 1px solid #ddd; padding-bottom: 4px; }
  .meta { font-size: 11px; color: #666; margin-bottom: 20px; }
  .kpi-row { display: flex; gap: 16px; margin-bottom: 20px; }
  .kpi { flex: 1; border: 1px solid #ddd; border-radius: 6px; padding: 12px; text-align: center; }
  .kpi-value { font-size: 24px; font-weight: bold; color: #1e3a5f; }
  .kpi-label { font-size: 10px; color: #666; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11px; }
  th { background: #f0f4f8; text-align: left; padding: 6px 8px; border-bottom: 2px solid #ddd; font-weight: 600; }
  td { padding: 5px 8px; border-bottom: 1px solid #eee; }
  tr:nth-child(even) { background: #f9fafb; }
  @media print { .kpi-row { page-break-inside: avoid; } table { page-break-inside: auto; } tr { page-break-inside: avoid; } }
</style></head><body>
<h1>SOP Usage Tracking Report</h1>
<div class="meta">Generated: ${new Date().toLocaleString()} | TriveraCore Platform</div>
<div class="kpi-row">
  <div class="kpi"><div class="kpi-value">${totalViews}</div><div class="kpi-label">Total Views</div></div>
  <div class="kpi"><div class="kpi-value">${Number(totals.uniqueSopsViewed)}</div><div class="kpi-label">SOPs Viewed</div></div>
  <div class="kpi"><div class="kpi-value">${Number(totals.uniqueViewers)}</div><div class="kpi-label">Unique Viewers</div></div>
</div>

<h2>Views by Source</h2>
<table><thead><tr><th>Source</th><th>Views</th></tr></thead><tbody>
${bySource.map((s: any) => `<tr><td>${s.source}</td><td>${Number(s.viewCount)}</td></tr>`).join("")}
</tbody></table>

<h2>Most Viewed SOPs (All Time)</h2>
<table><thead><tr><th>#</th><th>SOP</th><th>Views</th><th>Unique Viewers</th></tr></thead><tbody>
${mostViewed.map((s: any, i: number) => `<tr><td>${i + 1}</td><td>${s.sopTitle ?? "SOP #" + s.sopId}</td><td>${Number(s.viewCount)}</td><td>${Number(s.uniqueViewers)}</td></tr>`).join("")}
</tbody></table>

${trending.length > 0 ? `<h2>Trending SOPs (Last 7 Days)</h2>
<table><thead><tr><th>#</th><th>SOP</th><th>Views</th></tr></thead><tbody>
${trending.map((s: any, i: number) => `<tr><td>${i + 1}</td><td>${s.sopTitle ?? "SOP #" + s.sopId}</td><td>${Number(s.viewCount)}</td></tr>`).join("")}
</tbody></table>` : ""}

${dailyViews.length > 0 ? `<h2>Daily Views (Last 30 Days)</h2>
<table><thead><tr><th>Date</th><th>Views</th></tr></thead><tbody>
${dailyViews.map((d: any) => `<tr><td>${new Date(d.viewDate).toLocaleDateString()}</td><td>${Number(d.viewCount)}</td></tr>`).join("")}
</tbody></table>` : ""}

${neverViewed.length > 0 ? `<h2>Never Viewed SOPs (${neverViewed.length})</h2>
<table><thead><tr><th>#</th><th>SOP</th><th>Category</th></tr></thead><tbody>
${neverViewed.map((s: any, i: number) => `<tr><td>${i + 1}</td><td>${s.sopTitle ?? "SOP #" + s.sopId}</td><td>${s.category ?? "\u2014"}</td></tr>`).join("")}
</tbody></table>` : ""}

</body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const w = window.open(url, "_blank");
    if (w) { setTimeout(() => { w.print(); }, 500); }
    URL.revokeObjectURL(url);
    toast.success("Prepared SOP usage report for PDF export (use Print \u2192 Save as PDF)");
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-400" />
            SOP Usage Tracking
          </CardTitle>
          {totalViews > 0 && (
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={exportUsageCSV} className="h-7 gap-1 text-[10px] px-2">
                <Download className="h-3 w-3" />
                CSV
              </Button>
              <Button variant="outline" size="sm" onClick={exportUsagePDF} className="h-7 gap-1 text-[10px] px-2">
                <FileDown className="h-3 w-3" />
                PDF
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* KPI row */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-muted/30 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-blue-400">{totalViews}</div>
            <div className="text-[10px] text-muted-foreground">Total Views</div>
          </div>
          <div className="bg-muted/30 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-green-400">{Number(totals.uniqueSopsViewed)}</div>
            <div className="text-[10px] text-muted-foreground">SOPs Viewed</div>
          </div>
          <div className="bg-muted/30 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-purple-400">{Number(totals.uniqueViewers)}</div>
            <div className="text-[10px] text-muted-foreground">Unique Viewers</div>
          </div>
        </div>

        {totalViews === 0 ? (
          <div className="text-center py-6 text-muted-foreground text-xs">
            <Activity className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p>No SOP views tracked yet.</p>
            <p className="mt-1">Views are recorded when analysts open SOPs from recommendations or the SOP library.</p>
          </div>
        ) : (
          <>
            {/* Charts row */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs font-medium text-muted-foreground mb-2">Daily Views (30 days)</div>
                {dailyViews.length > 0 ? (
                  <ChartCanvas id="sop-daily-views" height={180} render={renderDailyChart} />
                ) : (
                  <div className="text-xs text-muted-foreground text-center py-8">No data yet</div>
                )}
              </div>
              <div>
                <div className="text-xs font-medium text-muted-foreground mb-2">Views by Source</div>
                {bySource.length > 0 ? (
                  <ChartCanvas id="sop-source-chart" height={180} render={renderSourceChart} />
                ) : (
                  <div className="text-xs text-muted-foreground text-center py-8">No data yet</div>
                )}
              </div>
            </div>

            {/* Most Viewed + Trending */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" /> Most Viewed (All Time)
                </div>
                <div className="max-h-48 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-border text-muted-foreground">
                        <th className="text-left py-1 font-medium">SOP</th>
                        <th className="text-right py-1 font-medium">Views</th>
                        <th className="text-right py-1 font-medium">Viewers</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mostViewed.map((s, i) => (
                        <tr key={i} className="border-b border-border/50">
                          <td className="py-1 truncate max-w-[200px]" title={s.sopTitle ?? ""}>
                            <a href={`/sop-bot?highlight=${s.sopId}`} target="_blank" rel="noopener noreferrer"
                              className="hover:underline text-blue-400">
                              {s.sopTitle ?? `SOP #${s.sopId}`}
                            </a>
                          </td>
                          <td className="text-right py-1 font-mono">{Number(s.viewCount)}</td>
                          <td className="text-right py-1 font-mono">{Number(s.uniqueViewers)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1">
                  <Zap className="w-3 h-3" /> Trending (Last 7 Days)
                </div>
                {trending.length > 0 ? (
                  <div className="max-h-48 overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border text-muted-foreground">
                          <th className="text-left py-1 font-medium">SOP</th>
                          <th className="text-right py-1 font-medium">Views</th>
                        </tr>
                      </thead>
                      <tbody>
                        {trending.map((s, i) => (
                          <tr key={i} className="border-b border-border/50">
                            <td className="py-1 truncate max-w-[200px]" title={s.sopTitle ?? ""}>
                              <a href={`/sop-bot?highlight=${s.sopId}`} target="_blank" rel="noopener noreferrer"
                                className="hover:underline text-blue-400">
                                {s.sopTitle ?? `SOP #${s.sopId}`}
                              </a>
                            </td>
                            <td className="text-right py-1 font-mono">{Number(s.viewCount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-xs text-muted-foreground text-center py-4">No views in the last 7 days</div>
                )}
              </div>
            </div>
          </>
        )}

        {/* Never Viewed SOPs */}
        {neverViewed.length > 0 && (
          <div>
            <button
              onClick={() => setShowNeverViewed(!showNeverViewed)}
              className="text-xs font-medium text-muted-foreground flex items-center gap-1 hover:text-foreground transition-colors"
            >
              <AlertTriangle className="w-3 h-3 text-amber-400" />
              Never Viewed SOPs
              <Badge variant="secondary" className="text-[10px] ml-1">{neverViewed.length}</Badge>
              {showNeverViewed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
            {showNeverViewed && (
              <div className="mt-2 max-h-40 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="text-left py-1 font-medium">SOP</th>
                      <th className="text-left py-1 font-medium">Category</th>
                    </tr>
                  </thead>
                  <tbody>
                    {neverViewed.map((s, i) => (
                      <tr key={i} className="border-b border-border/50">
                        <td className="py-1 truncate max-w-[200px]">
                          <a href={`/sop-bot?highlight=${s.sopId}`} target="_blank" rel="noopener noreferrer"
                            className="hover:underline text-blue-400">
                            {s.sopTitle ?? `SOP #${s.sopId}`}
                          </a>
                        </td>
                        <td className="py-1 text-muted-foreground">{s.category ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Recent SOP Changes Section ────────────────────────────────────────────────────
// ── Tag Trend Analytics Section ──────────────────────────────────────────────
function TagTrendSection() {
  const { data, isLoading } = trpc.sopRecommendations.getTagTrends.useQuery(
    { limit: 20, weeks: 12 },
    { staleTime: 5 * 60_000 }
  );
  const [showTable, setShowTable] = useState(false);

  const chartColors = [
    "#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6",
    "#06b6d4", "#f97316", "#ec4899", "#14b8a6", "#6366f1",
  ];

  const renderChart = useCallback((ctx: CanvasRenderingContext2D) => {
    if (!data?.hasData) return new Chart(ctx, { type: "line", data: { labels: [], datasets: [] } });
    // Take top 10 tags by latest count for the chart
    const topTags = [...data.trends]
      .sort((a, b) => b.latest - a.latest)
      .slice(0, 10);

    return new Chart(ctx, {
      type: "line",
      data: {
        labels: data.dates,
        datasets: topTags.map((t, i) => ({
          label: t.tag,
          data: t.sparkline,
          borderColor: chartColors[i % chartColors.length],
          backgroundColor: chartColors[i % chartColors.length] + "20",
          borderWidth: 2,
          pointRadius: data.dates.length > 8 ? 2 : 4,
          pointHoverRadius: 5,
          tension: 0.3,
          fill: false,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: "#94a3b8", boxWidth: 12, font: { size: 10 } },
          },
          tooltip: {
            mode: "index",
            intersect: false,
          },
        },
        scales: {
          x: {
            ticks: { color: "#64748b", font: { size: 9 } },
            grid: { color: "#1e293b" },
          },
          y: {
            beginAtZero: true,
            ticks: { color: "#64748b", font: { size: 9 } },
            grid: { color: "#1e293b" },
            title: { display: true, text: "SOPs using tag", color: "#64748b", font: { size: 10 } },
          },
        },
        interaction: { mode: "nearest", axis: "x", intersect: false },
      },
    });
  }, [data]);

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            Tag Trends
          </CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!data?.hasData) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            Tag Trends
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground text-center py-6">
            No trend data yet. Snapshots are captured weekly — trends will appear after 2+ weeks of data.
          </p>
        </CardContent>
      </Card>
    );
  }

  const directionColors: Record<string, string> = {
    growing: "text-emerald-400",
    declining: "text-red-400",
    stable: "text-muted-foreground",
    new: "text-blue-400",
    removed: "text-orange-400",
  };

  const directionIcons: Record<string, string> = {
    growing: "↑",
    declining: "↓",
    stable: "→",
    new: "★",
    removed: "✕",
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            Tag Trends
            <Badge variant="secondary" className="text-[10px]">
              {data.dates.length} snapshots
            </Badge>
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            className="text-xs h-6 px-2"
            onClick={() => setShowTable(!showTable)}
          >
            {showTable ? <ChevronUp className="w-3 h-3 mr-1" /> : <ChevronDown className="w-3 h-3 mr-1" />}
            {showTable ? "Hide Table" : "Show Table"}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {/* Chart.js Line Chart */}
        <ChartCanvas id="tag-trend-line-chart" height={280} render={renderChart} />
        <p className="text-[10px] text-muted-foreground mt-2">
          Top 10 tags by current usage over {data.dates.length} weekly snapshots ({data.dates[0]} → {data.dates[data.dates.length - 1]})
        </p>

        {/* Collapsible Detail Table */}
        {showTable && (
          <div className="mt-4 max-h-[300px] overflow-y-auto border-t border-border pt-3">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="text-left py-1 px-2">Tag</th>
                  <th className="text-center py-1 px-2">Direction</th>
                  <th className="text-right py-1 px-2">Current</th>
                  <th className="text-right py-1 px-2">Previous</th>
                  <th className="text-right py-1 px-2">Change</th>
                  <th className="text-center py-1 px-2">Sparkline</th>
                </tr>
              </thead>
              <tbody>
                {data.trends.map((t) => (
                  <tr key={t.tag} className="border-b border-border/50 hover:bg-muted/30">
                    <td className="py-1.5 px-2 font-medium">{t.tag}</td>
                    <td className={`text-center py-1.5 px-2 font-bold ${directionColors[t.direction]}`}>
                      {directionIcons[t.direction]} {t.direction}
                    </td>
                    <td className="text-right py-1.5 px-2">{t.latest}</td>
                    <td className="text-right py-1.5 px-2 text-muted-foreground">{t.previous}</td>
                    <td className={`text-right py-1.5 px-2 font-medium ${t.changePercent > 0 ? 'text-emerald-400' : t.changePercent < 0 ? 'text-red-400' : 'text-muted-foreground'}`}>
                      {t.changePercent > 0 ? '+' : ''}{t.changePercent}%
                    </td>
                    <td className="text-center py-1.5 px-2">
                      <MiniSparkline values={t.sparkline} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Tiny inline SVG sparkline */
function MiniSparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="text-muted-foreground">—</span>;
  const max = Math.max(...values, 1);
  const width = 60;
  const height = 16;
  const points = values.map((v, i) => {
    const x = (i / (values.length - 1)) * width;
    const y = height - (v / max) * height;
    return `${x},${y}`;
  }).join(" ");

  return (
    <svg width={width} height={height} className="inline-block">
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="text-emerald-400"
      />
    </svg>
  );
}

function RecentSopChangesSection() {
  const { data, isLoading } = trpc.sopRecommendations.getRecentSopChanges.useQuery(
    { limit: 20 },
    { staleTime: 120_000 }
  );

  const CHANGE_STYLES: Record<string, { label: string; color: string }> = {
    created: { label: "Created", color: "#2ed573" },
    updated: { label: "Updated", color: "#1e90ff" },
    tags_changed: { label: "Tags", color: "#9c5fff" },
    deleted: { label: "Deleted", color: "#ff4757" },
    restored: { label: "Restored", color: "#ffa502" },
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!data || data.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <History className="w-4 h-4 text-blue-400" />
          Recent SOP Changes
          <Badge variant="secondary" className="text-[10px]">{data.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="max-h-64 overflow-y-auto space-y-1">
          {data.map((entry: any) => {
            const style = CHANGE_STYLES[entry.changeType] || CHANGE_STYLES.updated;
            const date = entry.createdAt ? new Date(entry.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
            return (
              <div key={entry.id} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-accent/20 text-xs">
                <div className="w-2 h-2 rounded-full shrink-0" style={{ background: style.color }} />
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded" style={{ background: `${style.color}15`, color: style.color }}>
                  {style.label}
                </span>
                <span className="flex-1 truncate text-foreground font-medium">{entry.title}</span>
                {entry.changedByName && (
                  <span className="text-muted-foreground flex items-center gap-1 shrink-0">
                    <User className="w-3 h-3" />
                    {entry.changedByName}
                  </span>
                )}
                <span className="text-muted-foreground shrink-0 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {date}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────────────
export default function TagAnalytics() {
  const { data, isLoading, error } = trpc.sopRecommendations.getTagAnalytics.useQuery(undefined, {
    staleTime: 120_000,
  });
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const utils = trpc.useUtils();

  const [tagSearch, setTagSearch] = useState("");
  const [showAllLowFreq, setShowAllLowFreq] = useState(false);
  const [showAllGaps, setShowAllGaps] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Bulk selection state
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());
  const [bulkAction, setBulkAction] = useState<"delete" | "merge" | null>(null);
  const [bulkMergeTarget, setBulkMergeTarget] = useState("");
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);

  const toggleTagSelection = (tag: string) => {
    setSelectedTags(prev => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag); else next.add(tag);
      return next;
    });
  };

  const clearBulkSelection = () => {
    setSelectedTags(new Set());
    setBulkAction(null);
    setBulkMergeTarget("");
    setBulkConfirmOpen(false);
  };

  const bulkDeleteMut = trpc.sopRecommendations.bulkDeleteTags.useMutation({
    onSuccess: (res) => {
      toast.success(`Deleted ${res.deletedTags.length} tags from ${res.sopsUpdated} SOPs`);
      clearBulkSelection();
      utils.sopRecommendations.getTagAnalytics.invalidate();
      utils.sopRecommendations.getAllTags.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const bulkMergeMut = trpc.sopRecommendations.bulkMergeTags.useMutation({
    onSuccess: (res) => {
      toast.success(`Merged ${res.sourceTags.length} tags into "${res.targetTag}" across ${res.sopsUpdated} SOPs`);
      clearBulkSelection();
      utils.sopRecommendations.getTagAnalytics.invalidate();
      utils.sopRecommendations.getAllTags.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const executeBulkAction = () => {
    const tags = [...selectedTags];
    if (bulkAction === "delete") {
      bulkDeleteMut.mutate({ tags });
    } else if (bulkAction === "merge" && bulkMergeTarget.trim()) {
      bulkMergeMut.mutate({ sourceTags: tags, targetTag: bulkMergeTarget.trim() });
    }
    setBulkConfirmOpen(false);
  };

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

  // ── Export helpers ─────────────────────────────────────────────────────────
  const exportTagDistributionCSV = () => {
    if (!data.tagDistribution?.length) { toast.error("No tag data to export"); return; }
    const rows = data.tagDistribution.map((t: any) => ({ Tag: t.tag, "SOP Count": t.count }));
    const headers = Object.keys(rows[0]);
    const csv = [headers.join(","), ...rows.map((r: any) => headers.map(h => `"${(r[h] ?? "").toString().replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tag-distribution-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} tags to CSV`);
  };

  const exportFullReportPDF = () => {
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>SOP Tag Analytics Report</title>
<style>
  body { font-family: Arial, sans-serif; margin: 40px; color: #1a1a1a; }
  h1 { font-size: 22px; border-bottom: 2px solid #1e3a5f; padding-bottom: 8px; color: #1e3a5f; }
  h2 { font-size: 16px; color: #1e3a5f; margin-top: 24px; border-bottom: 1px solid #ddd; padding-bottom: 4px; }
  .meta { font-size: 11px; color: #666; margin-bottom: 20px; }
  .kpi-row { display: flex; gap: 16px; margin-bottom: 20px; }
  .kpi { flex: 1; border: 1px solid #ddd; border-radius: 6px; padding: 12px; text-align: center; }
  .kpi-value { font-size: 24px; font-weight: bold; color: #1e3a5f; }
  .kpi-label { font-size: 10px; color: #666; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11px; }
  th { background: #f0f4f8; text-align: left; padding: 6px 8px; border-bottom: 2px solid #ddd; font-weight: 600; }
  td { padding: 5px 8px; border-bottom: 1px solid #eee; }
  tr:nth-child(even) { background: #f9fafb; }
  .badge { display: inline-block; font-size: 9px; padding: 2px 6px; border-radius: 3px; margin-right: 4px; }
  .gap { background: #fef3c7; color: #92400e; }
  .warn { background: #fee2e2; color: #b91c1c; }
  @media print { .kpi-row { page-break-inside: avoid; } table { page-break-inside: auto; } tr { page-break-inside: avoid; } }
</style></head><body>
<h1>SOP Tag Analytics Report</h1>
<div class="meta">Generated: ${new Date().toLocaleString()} | TriveraCore Platform</div>

<div class="kpi-row">
  <div class="kpi"><div class="kpi-value">${kpis.totalSops}</div><div class="kpi-label">Total SOPs</div></div>
  <div class="kpi"><div class="kpi-value">${kpis.uniqueTagCount}</div><div class="kpi-label">Unique Tags</div></div>
  <div class="kpi"><div class="kpi-value">${kpis.avgTagsPerSop}</div><div class="kpi-label">Avg Tags / SOP</div></div>
  <div class="kpi"><div class="kpi-value">${kpis.sopsWithoutTags}</div><div class="kpi-label">SOPs Without Tags</div></div>
</div>

<h2>Top 30 Tags</h2>
<table><thead><tr><th>#</th><th>Tag</th><th>SOP Count</th></tr></thead><tbody>
${topTags.map((t: any, i: number) => `<tr><td>${i + 1}</td><td>${t.tag}</td><td>${t.count}</td></tr>`).join("")}
</tbody></table>

<h2>Category Coverage</h2>
<table><thead><tr><th>Category</th><th>SOPs</th><th>Unique Tags</th><th>Avg Tags/SOP</th></tr></thead><tbody>
${categoryBreakdown.map((c: any) => `<tr><td>${c.category}</td><td>${c.sopCount}</td><td>${c.uniqueTags}</td><td>${c.avgTagsPerSop}</td></tr>`).join("")}
</tbody></table>

${gaps.length > 0 ? `<h2>Documentation Gaps</h2>
<table><thead><tr><th>Gap</th><th>Severity</th></tr></thead><tbody>
${gaps.map((g: any) => `<tr><td>${g.description || g.gap}</td><td><span class="badge ${g.severity === "high" ? "warn" : "gap"}">${g.severity || "medium"}</span></td></tr>`).join("")}
</tbody></table>` : ""}

${sopsNoTags.length > 0 ? `<h2>SOPs Without Tags (${sopsNoTags.length})</h2>
<table><thead><tr><th>ID</th><th>Title</th><th>Category</th></tr></thead><tbody>
${sopsNoTags.map((s: any) => `<tr><td>${s.id}</td><td>${s.title}</td><td>${s.category || "\u2014"}</td></tr>`).join("")}
</tbody></table>` : ""}

<h2>Full Tag Distribution (${data.tagDistribution?.length || 0} tags)</h2>
<table><thead><tr><th>#</th><th>Tag</th><th>SOP Count</th></tr></thead><tbody>
${(data.tagDistribution || []).map((t: any, i: number) => `<tr><td>${i + 1}</td><td>${t.tag}</td><td>${t.count}</td></tr>`).join("")}
</tbody></table>

${lowFreqTags.length > 0 ? `<h2>Low-Frequency Tags (\u22642 SOPs) — ${lowFreqTags.length} tags</h2>
<table><thead><tr><th>Tag</th><th>Count</th></tr></thead><tbody>
${lowFreqTags.map((t: any) => `<tr><td>${t.tag}</td><td>${t.count}</td></tr>`).join("")}
</tbody></table>` : ""}

</body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const w = window.open(url, "_blank");
    if (w) { setTimeout(() => { w.print(); }, 500); }
    URL.revokeObjectURL(url);
    toast.success("Prepared tag analytics report for PDF export (use Print \u2192 Save as PDF)");
  };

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
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={exportTagDistributionCSV} className="gap-1.5 text-xs">
            <Download className="h-3.5 w-3.5" />
            CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportFullReportPDF} className="gap-1.5 text-xs">
            <FileDown className="h-3.5 w-3.5" />
            PDF Report
          </Button>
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
            <div className="flex items-center gap-2">
              {isAdmin && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => { setBulkMode(v => !v); if (bulkMode) clearBulkSelection(); }}
                >
                  {bulkMode ? <><X size={12} className="mr-1" /> Exit Bulk</> : "Bulk Select"}
                </Button>
              )}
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
          </div>
        </CardHeader>
        <CardContent>
          {/* Bulk action toolbar */}
          {bulkMode && selectedTags.size > 0 && (
            <div className="flex items-center gap-2 mb-3 p-2 rounded-lg bg-primary/5 border border-primary/20">
              <Badge variant="secondary" className="text-xs">{selectedTags.size} selected</Badge>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs text-red-400 border-red-500/30 hover:bg-red-500/10"
                onClick={() => { setBulkAction("delete"); setBulkConfirmOpen(true); }}
              >
                <Trash2 size={12} className="mr-1" /> Delete All
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs text-blue-400 border-blue-500/30 hover:bg-blue-500/10"
                onClick={() => { setBulkAction("merge"); setBulkConfirmOpen(true); }}
              >
                <Merge size={12} className="mr-1" /> Merge Into…
              </Button>
              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={clearBulkSelection}>
                Clear
              </Button>
            </div>
          )}
          <div className="flex flex-wrap gap-1.5 max-h-64 overflow-y-auto">
            {filteredTags.map(t => (
              <button
                key={t.tag}
                onClick={() => bulkMode ? toggleTagSelection(t.tag) : setSelectedTag(t.tag)}
                className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border transition-colors cursor-pointer ${
                  bulkMode && selectedTags.has(t.tag)
                    ? "border-primary bg-primary/20 text-primary ring-1 ring-primary/40"
                    : "border-border hover:border-primary/50 hover:bg-accent/30"
                }`}
                title={bulkMode ? `Click to ${selectedTags.has(t.tag) ? "deselect" : "select"}` : `Used in ${t.count} SOP(s) — click to view/manage`}
              >
                {bulkMode && (
                  <span className={`w-3 h-3 rounded-sm border flex items-center justify-center text-[8px] ${
                    selectedTags.has(t.tag) ? "bg-primary border-primary text-primary-foreground" : "border-muted-foreground/40"
                  }`}>
                    {selectedTags.has(t.tag) && "✓"}
                  </span>
                )}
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

      {/* Bulk Action Confirmation Dialog */}
      <Dialog open={bulkConfirmOpen} onOpenChange={setBulkConfirmOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">
              {bulkAction === "delete" ? "Delete Selected Tags" : "Merge Selected Tags"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {bulkAction === "delete"
                ? `This will remove ${selectedTags.size} tag(s) from all SOPs. This cannot be undone.`
                : `Merge ${selectedTags.size} tag(s) into a single target tag.`}
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <div className="flex flex-wrap gap-1 mb-3 max-h-32 overflow-y-auto">
              {[...selectedTags].map(tag => (
                <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
              ))}
            </div>
            {bulkAction === "merge" && (
              <div className="space-y-2">
                <label className="text-xs font-medium">Merge all into:</label>
                <Input
                  placeholder="Target tag name..."
                  value={bulkMergeTarget}
                  onChange={e => setBulkMergeTarget(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setBulkConfirmOpen(false)}>Cancel</Button>
            <Button
              variant={bulkAction === "delete" ? "destructive" : "default"}
              size="sm"
              onClick={executeBulkAction}
              disabled={
                (bulkAction === "merge" && !bulkMergeTarget.trim()) ||
                bulkDeleteMut.isPending || bulkMergeMut.isPending
              }
            >
              {(bulkDeleteMut.isPending || bulkMergeMut.isPending) && <Loader2 size={12} className="mr-1 animate-spin" />}
              {bulkAction === "delete" ? `Delete ${selectedTags.size} Tags` : "Merge Tags"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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

      {/* ── Tag Governance ── */}
      <TagGovernanceSection />

      {/* ── Synonym Detection ── */}
      <SynonymDetectionSection isAdmin={isAdmin} />

      {/* ── SOP Usage Tracking ── */}
      <SopUsageSection />

      {/* ── Recommendation Analytics ── */}
      <RecommendationAnalyticsSection />

      {/* ── Recent SOP Changes ── */}
      <RecentSopChangesSection />

      {/* ── Tag Trends ── */}
      <TagTrendSection />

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
