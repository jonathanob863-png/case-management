/**
 * SopRecommendations.tsx
 *
 * Reusable component that shows contextually relevant SOPs based on
 * case/report metadata (title, notes, serviceType, template).
 * Includes thumbs-up/down feedback buttons to tune recommendation scoring.
 *
 * Usage:
 *   <SopRecommendations
 *     context="Subject monitoring for executive in APAC region"
 *     serviceType="Monitoring"
 *     template="Executive Protection"
 *     contextType="case"
 *     contextId="TC-2026-001"
 *   />
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import {
  BookOpen, ChevronDown, ChevronUp, ExternalLink, Tag, FileText,
  Loader2, ThumbsUp, ThumbsDown
} from "lucide-react";
import { toast } from "sonner";

interface SopRecommendationsProps {
  /** Free-text context — typically case title + notes concatenated */
  context?: string;
  /** Service type (ORP, IR, DDRS, FinCrime, Crypto, RA, Monitoring, etc.) */
  serviceType?: string;
  /** Template name */
  template?: string;
  /** Optional category filter */
  category?: string;
  /** Max results (default 5) */
  limit?: number;
  /** Compact mode — smaller card for tight layouts */
  compact?: boolean;
  /** Context type for feedback tracking */
  contextType?: "case" | "report";
  /** Context ID (case ref or report ID) for feedback tracking */
  contextId?: string;
}

export function SopRecommendations({
  context = "",
  serviceType,
  template,
  category,
  limit = 5,
  compact = false,
  contextType = "case",
  contextId,
}: SopRecommendationsProps) {
  const [expanded, setExpanded] = useState(false);

  const { data: recommendations, isLoading } = trpc.sopRecommendations.getRecommendations.useQuery(
    { context, serviceType, template, category, limit },
    {
      enabled: !!(context || serviceType || template),
      staleTime: 60_000,
    }
  );

  // Stabilise sopIds for feedback query
  const sopIds = useMemo(
    () => (recommendations ?? []).map(r => r.id),
    [recommendations]
  );

  const { data: feedbackStats, refetch: refetchFeedback } =
    trpc.sopRecommendations.getFeedbackStats.useQuery(
      { sopIds },
      { enabled: sopIds.length > 0 && expanded, staleTime: 30_000 }
    );

  const submitFeedback = trpc.sopRecommendations.submitFeedback.useMutation({
    onSuccess: (result) => {
      refetchFeedback();
      toast.success("Feedback recorded", {
        description: `Net score for this SOP is now ${result.netVotes > 0 ? "+" : ""}${result.netVotes}`,
      });
    },
    onError: () => {
      toast.error("Failed to record feedback");
    },
  });

  const trackViewMut = trpc.sopRecommendations.trackView.useMutation();

  // Don't render if no context or no results
  if (!context && !serviceType && !template) return null;
  if (!isLoading && (!recommendations || recommendations.length === 0)) return null;

  const typeLabel = (t: string | null | undefined) =>
    t === "wi" ? "WI" : t === "guide" ? "Guide" : "SOP";

  const typeColor = (t: string | null | undefined) =>
    t === "wi" ? "#8b5cf6" : t === "guide" ? "#06b6d4" : "#1e90ff";

  const getUserVote = (sopId: number): number | null => {
    if (!feedbackStats) return null;
    const stat = feedbackStats.find(s => s.sopId === sopId);
    return stat?.userVote ?? null;
  };

  const handleVote = (sopId: number, vote: "up" | "down") => {
    submitFeedback.mutate({ sopId, contextType, contextId, vote });
  };

  return (
    <div
      className="rounded-lg border border-border overflow-hidden"
      style={{ background: "var(--card)" }}
    >
      {/* Header — always visible */}
      <button
        onClick={() => setExpanded(e => !e)}
        className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-accent/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <div
            className="w-6 h-6 rounded flex items-center justify-center flex-shrink-0"
            style={{ background: "rgba(30,144,255,0.12)" }}
          >
            <BookOpen size={13} style={{ color: "#1e90ff" }} />
          </div>
          <span className="text-xs font-semibold text-foreground">
            Related SOPs
          </span>
          {isLoading ? (
            <Loader2 size={12} className="animate-spin text-muted-foreground" />
          ) : (
            <Badge
              variant="secondary"
              className="text-[10px] px-1.5 py-0"
              style={{ background: "rgba(30,144,255,0.1)", color: "#1e90ff" }}
            >
              {recommendations?.length ?? 0}
            </Badge>
          )}
        </div>
        {expanded ? (
          <ChevronUp size={14} className="text-muted-foreground" />
        ) : (
          <ChevronDown size={14} className="text-muted-foreground" />
        )}
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="border-t border-border">
          {isLoading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 size={16} className="animate-spin text-muted-foreground" />
              <span className="ml-2 text-xs text-muted-foreground">
                Finding relevant SOPs...
              </span>
            </div>
          ) : recommendations && recommendations.length > 0 ? (
            <div className="divide-y divide-border">
              {recommendations.map((sop) => {
                const userVote = getUserVote(sop.id);
                return (
                  <div
                    key={sop.id}
                    className="px-3 py-2.5 hover:bg-accent/30 transition-colors group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <FileText
                          size={14}
                          className="mt-0.5 flex-shrink-0"
                          style={{ color: typeColor(sop.sopType) }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-medium text-foreground truncate">
                              {sop.title}
                            </span>
                            <span
                              className="text-[10px] font-semibold px-1.5 py-0 rounded-full"
                              style={{
                                background: `${typeColor(sop.sopType)}15`,
                                color: typeColor(sop.sopType),
                              }}
                            >
                              {typeLabel(sop.sopType)}
                            </span>
                          </div>
                          {!compact && sop.matchedTags.length > 0 && (
                            <div className="flex items-center gap-1 mt-1 flex-wrap">
                              <Tag size={10} className="text-muted-foreground flex-shrink-0" />
                              {sop.matchedTags.slice(0, 4).map((tag) => (
                                <span
                                  key={tag}
                                  className="text-[10px] px-1.5 py-0 rounded-full"
                                  style={{
                                    background: "rgba(30,144,255,0.08)",
                                    color: "var(--primary)",
                                  }}
                                >
                                  {tag}
                                </span>
                              ))}
                              {sop.matchedTags.length > 4 && (
                                <span className="text-[10px] text-muted-foreground">
                                  +{sop.matchedTags.length - 4}
                                </span>
                              )}
                            </div>
                          )}
                          {!compact && sop.category && (
                            <span className="text-[10px] text-muted-foreground mt-0.5 block">
                              {sop.category}
                              {sop.owner ? ` · ${sop.owner}` : ""}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Feedback + Open link */}
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleVote(sop.id, "up"); }}
                          className="p-1 rounded hover:bg-accent/60 transition-colors"
                          title="Helpful recommendation"
                          disabled={submitFeedback.isPending}
                        >
                          <ThumbsUp
                            size={12}
                            className={userVote === 1 ? "text-emerald-500" : "text-muted-foreground"}
                            fill={userVote === 1 ? "currentColor" : "none"}
                          />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleVote(sop.id, "down"); }}
                          className="p-1 rounded hover:bg-accent/60 transition-colors"
                          title="Not relevant"
                          disabled={submitFeedback.isPending}
                        >
                          <ThumbsDown
                            size={12}
                            className={userVote === -1 ? "text-red-400" : "text-muted-foreground"}
                            fill={userVote === -1 ? "currentColor" : "none"}
                          />
                        </button>
                        <a
                          href={`/sop-bot?highlight=${sop.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                          title="Open in SOP Library"
                          onClick={() => {
                            trackViewMut.mutate({
                              sopId: sop.id,
                              source: "recommendation",
                              contextType: contextType,
                              contextId: contextId,
                            });
                          }}
                        >
                          <ExternalLink size={12} className="text-muted-foreground hover:text-primary" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="px-3 py-4 text-center text-xs text-muted-foreground">
              No matching SOPs found for this context.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
