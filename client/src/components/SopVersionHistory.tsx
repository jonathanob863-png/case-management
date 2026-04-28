import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  History,
  GitCompare,
  User,
  Clock,
  FileText,
  Tag,
  ChevronDown,
  ChevronUp,
  ArrowRight,
} from "lucide-react";

interface SopVersionHistoryProps {
  sopId: number;
  sopTitle: string;
}

const CHANGE_TYPE_STYLES: Record<string, { label: string; color: string }> = {
  created: { label: "Created", color: "bg-green-500/20 text-green-400 border-green-500/30" },
  updated: { label: "Updated", color: "bg-blue-500/20 text-blue-400 border-blue-500/30" },
  tags_changed: { label: "Tags Changed", color: "bg-purple-500/20 text-purple-400 border-purple-500/30" },
  deleted: { label: "Deleted", color: "bg-red-500/20 text-red-400 border-red-500/30" },
  restored: { label: "Restored", color: "bg-amber-500/20 text-amber-400 border-amber-500/30" },
};

export function SopVersionHistory({ sopId, sopTitle }: SopVersionHistoryProps) {
  const [open, setOpen] = useState(false);
  const [compareA, setCompareA] = useState<number | null>(null);
  const [compareB, setCompareB] = useState<number | null>(null);
  const [expandedVersion, setExpandedVersion] = useState<number | null>(null);

  const { data: history, isLoading } = trpc.sopRecommendations.getSopHistory.useQuery(
    { sopId },
    { enabled: open }
  );

  const { data: versionDetail } = trpc.sopRecommendations.getSopVersion.useQuery(
    { versionId: expandedVersion! },
    { enabled: expandedVersion !== null }
  );

  const { data: comparison } = trpc.sopRecommendations.compareSopVersions.useQuery(
    { versionIdA: compareA!, versionIdB: compareB! },
    { enabled: compareA !== null && compareB !== null }
  );

  const formatDate = (d: any) => {
    if (!d) return "Unknown";
    const date = typeof d === "number" ? new Date(d) : new Date(d);
    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
      >
        <History className="h-3.5 w-3.5" />
        Version History
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-emerald-400" />
              Version History — {sopTitle}
            </DialogTitle>
          </DialogHeader>

          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              Loading history...
            </div>
          ) : !history || history.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-2">
              <FileText className="h-8 w-8 opacity-50" />
              <p>No version history recorded yet.</p>
              <p className="text-xs">Versions are saved automatically when SOPs are edited.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Compare mode */}
              {compareA !== null && compareB !== null && comparison && (
                <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold flex items-center gap-2">
                      <GitCompare className="h-4 w-4 text-blue-400" />
                      Comparing v{comparison.versionA.version} → v{comparison.versionB.version}
                    </h4>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => { setCompareA(null); setCompareB(null); }}
                      className="text-xs"
                    >
                      Clear
                    </Button>
                  </div>
                  {comparison.diffs.length === 0 && !comparison.contentChanged ? (
                    <p className="text-sm text-muted-foreground">No differences found between these versions.</p>
                  ) : (
                    <div className="space-y-2">
                      {comparison.diffs.map((d, i) => (
                        <div key={i} className="rounded border border-border/50 p-2 text-sm">
                          <span className="font-medium text-muted-foreground capitalize">{d.field}:</span>
                          <div className="mt-1 flex items-center gap-2 flex-wrap">
                            <span className="line-through text-red-400/70 text-xs bg-red-500/10 px-2 py-0.5 rounded">
                              {d.before || "(empty)"}
                            </span>
                            <ArrowRight className="h-3 w-3 text-muted-foreground" />
                            <span className="text-green-400 text-xs bg-green-500/10 px-2 py-0.5 rounded">
                              {d.after || "(empty)"}
                            </span>
                          </div>
                        </div>
                      ))}
                      {comparison.contentChanged && (
                        <div className="rounded border border-amber-500/30 bg-amber-500/5 p-2 text-sm flex items-center gap-2">
                          <FileText className="h-4 w-4 text-amber-400" />
                          <span>Content body was modified between these versions.</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Compare selection hint */}
              {compareA !== null && compareB === null && (
                <div className="rounded-lg border border-dashed border-blue-500/30 bg-blue-500/5 p-3 text-sm text-blue-400 flex items-center gap-2">
                  <GitCompare className="h-4 w-4" />
                  Select a second version to compare with v{history.find(h => h.id === compareA)?.version}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCompareA(null)}
                    className="ml-auto text-xs"
                  >
                    Cancel
                  </Button>
                </div>
              )}

              {/* Timeline */}
              <div className="relative">
                {history.map((entry, idx) => {
                  const style = CHANGE_TYPE_STYLES[entry.changeType] || CHANGE_TYPE_STYLES.updated;
                  const isExpanded = expandedVersion === entry.id;
                  const isCompareSelected = compareA === entry.id || compareB === entry.id;

                  return (
                    <div key={entry.id} className="relative flex gap-4 pb-4">
                      {/* Timeline line */}
                      {idx < history.length - 1 && (
                        <div className="absolute left-[11px] top-6 bottom-0 w-px bg-border/50" />
                      )}

                      {/* Timeline dot */}
                      <div className={`relative z-10 mt-1 h-6 w-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                        isCompareSelected ? "border-blue-400 bg-blue-500/20" : "border-border bg-background"
                      }`}>
                        <div className={`h-2 w-2 rounded-full ${
                          entry.changeType === "created" ? "bg-green-400" :
                          entry.changeType === "deleted" ? "bg-red-400" :
                          entry.changeType === "tags_changed" ? "bg-purple-400" :
                          "bg-blue-400"
                        }`} />
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="outline" className={`text-[10px] ${style.color}`}>
                            {style.label}
                          </Badge>
                          <span className="text-xs text-muted-foreground font-mono">v{entry.version}</span>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatDate(entry.createdAt)}
                          </span>
                          {entry.changedByName && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <User className="h-3 w-3" />
                              {entry.changedByName}
                            </span>
                          )}
                        </div>

                        {entry.changeSummary && (
                          <p className="text-sm text-foreground/80 mt-1">{entry.changeSummary}</p>
                        )}

                        {entry.tags && (
                          <div className="flex items-center gap-1 mt-1 flex-wrap">
                            <Tag className="h-3 w-3 text-muted-foreground" />
                            {entry.tags.split(",").slice(0, 5).map((t, i) => (
                              <span key={i} className="text-[10px] bg-muted/50 px-1.5 py-0.5 rounded">
                                {t.trim()}
                              </span>
                            ))}
                            {entry.tags.split(",").length > 5 && (
                              <span className="text-[10px] text-muted-foreground">
                                +{entry.tags.split(",").length - 5} more
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex items-center gap-1 mt-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setExpandedVersion(isExpanded ? null : entry.id)}
                            className="h-6 text-[10px] gap-1 px-2"
                          >
                            {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                            {isExpanded ? "Collapse" : "Details"}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (compareA === null) setCompareA(entry.id);
                              else if (compareB === null && compareA !== entry.id) setCompareB(entry.id);
                              else { setCompareA(entry.id); setCompareB(null); }
                            }}
                            className={`h-6 text-[10px] gap-1 px-2 ${isCompareSelected ? "text-blue-400" : ""}`}
                          >
                            <GitCompare className="h-3 w-3" />
                            Compare
                          </Button>
                        </div>

                        {/* Expanded detail */}
                        {isExpanded && versionDetail && versionDetail.id === entry.id && (
                          <div className="mt-2 rounded border border-border/50 bg-muted/20 p-3 space-y-2 text-sm">
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div><span className="text-muted-foreground">Title:</span> {versionDetail.title}</div>
                              <div><span className="text-muted-foreground">Category:</span> {versionDetail.category || "—"}</div>
                              <div><span className="text-muted-foreground">Type:</span> {versionDetail.sopType || "—"}</div>
                              <div><span className="text-muted-foreground">Tags:</span> {versionDetail.tags || "—"}</div>
                            </div>
                            {versionDetail.content && (
                              <div className="mt-2">
                                <p className="text-xs text-muted-foreground mb-1">Content Preview:</p>
                                <div className="text-xs bg-background/50 rounded p-2 max-h-40 overflow-y-auto whitespace-pre-wrap font-mono">
                                  {versionDetail.content.slice(0, 1000)}
                                  {versionDetail.content.length > 1000 && "..."}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
