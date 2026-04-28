/**
 * SopRecommendations.tsx
 *
 * Reusable component that shows contextually relevant SOPs based on
 * case/report metadata (title, notes, serviceType, template).
 *
 * Usage:
 *   <SopRecommendations
 *     context="Subject monitoring for executive in APAC region"
 *     serviceType="Monitoring"
 *     template="Executive Protection"
 *   />
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import {
  BookOpen, ChevronDown, ChevronUp, ExternalLink, Tag, FileText, Loader2
} from "lucide-react";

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
}

export function SopRecommendations({
  context = "",
  serviceType,
  template,
  category,
  limit = 5,
  compact = false,
}: SopRecommendationsProps) {
  const [expanded, setExpanded] = useState(false);

  const { data: recommendations, isLoading } = trpc.sopRecommendations.getRecommendations.useQuery(
    { context, serviceType, template, category, limit },
    {
      enabled: !!(context || serviceType || template),
      staleTime: 60_000,
    }
  );

  // Don't render if no context or no results
  if (!context && !serviceType && !template) return null;
  if (!isLoading && (!recommendations || recommendations.length === 0)) return null;

  const typeLabel = (t: string | null | undefined) =>
    t === "wi" ? "WI" : t === "guide" ? "Guide" : "SOP";

  const typeColor = (t: string | null | undefined) =>
    t === "wi" ? "#8b5cf6" : t === "guide" ? "#06b6d4" : "#1e90ff";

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
              {recommendations.map((sop) => (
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
                    <a
                      href={`/sop-bot?highlight=${sop.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Open in SOP Library"
                    >
                      <ExternalLink size={12} className="text-muted-foreground hover:text-primary" />
                    </a>
                  </div>
                </div>
              ))}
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
