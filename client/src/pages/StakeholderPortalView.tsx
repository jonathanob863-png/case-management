import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Loader2, Globe, AlertTriangle, BookOpen, Shield } from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const SEV_COLORS: Record<string, string> = {
  CRITICAL: "bg-red-500/20 text-red-400 border-red-500/30",
  HIGH: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  MEDIUM: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  LOW: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  INFO: "bg-blue-500/20 text-primary border-blue-500/30",
};

const RISK_COLORS: Record<string, string> = {
  CRITICAL: "bg-red-500/20 text-red-400 border-red-500/30",
  HIGH: "bg-orange-500/20 text-orange-400 border-orange-500/30",
  MEDIUM: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  LOW: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  UNASSESSED: "bg-muted/20 text-muted-foreground border-border/30",
};

export default function StakeholderPortalView() {
  const params = useParams<{ token: string }>();
  const token = params.token ?? "";

  const { data, isLoading } = trpc.stakeholderPortal.getPortalByToken.useQuery(
    { token }, { staleTime: STALE_STANDARD, enabled: !!token });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center text-foreground">
        <div className="text-center">
          <Shield size={48} className="mx-auto mb-4 text-muted-foreground" />
          <h1 className="text-xl font-bold mb-2">Portal Not Found</h1>
          <p className="text-muted-foreground">This portal link is invalid or has been revoked.</p>
        </div>
      </div>
    );
  }

  if ((data as any).expired) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center text-foreground">
        <div className="text-center">
          <Shield size={48} className="mx-auto mb-4 text-amber-600" />
          <h1 className="text-xl font-bold mb-2">Portal Expired</h1>
          <p className="text-muted-foreground">This portal link has expired. Please contact the sender for a new link.</p>
        </div>
      </div>
    );
  }

  const portal = data as any;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <div className="bg-background border-b border-border/50 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground">{portal.name}</h1>
            {portal.recipientName && (
              <p className="text-sm text-muted-foreground mt-0.5">
                Prepared for {portal.recipientName}{portal.recipientOrg ? ` · ${portal.recipientOrg}` : ""}
              </p>
            )}
          </div>
          <div className="text-xs text-muted-foreground text-right">
            <div>Intelligence Portal</div>
            <div>Read-only · Confidential</div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto p-6 space-y-8">

        {/* RAZOR Intelligence */}
        {portal.exposeRazor && (
          <section>
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle size={18} className="text-amber-400" />
              <h2 className="text-lg font-bold text-foreground">Intelligence Feed</h2>
              <Badge className="text-xs bg-amber-500/20 text-amber-400 border-amber-500/30">{portal.razorEntries?.length ?? 0} entries</Badge>
            </div>
            {(portal.razorEntries ?? []).length === 0 ? (
              <p className="text-muted-foreground text-sm">No intelligence entries available.</p>
            ) : (
              <div className="space-y-3">
                {(portal.razorEntries as any[]).map((entry: any) => (
                  <div key={entry.id} className="bg-card/30 border border-border/50 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <Badge className={`text-xs border flex-shrink-0 mt-0.5 ${SEV_COLORS[entry.severity] ?? ""}`}>{entry.severity}</Badge>
                      <div className="flex-1">
                        <div className="font-medium text-foreground mb-1">{entry.title}</div>
                        {entry.summary && <p className="text-sm text-foreground leading-relaxed">{entry.summary}</p>}
                        <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                          {entry.category && <span>{entry.category}</span>}
                          {(entry.location || entry.country) && <span>📍 {entry.location || entry.country}</span>}
                          <span>{new Date(entry.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Country Risk */}
        {portal.exposeCountryRisk && (
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Globe size={18} className="text-primary" />
              <h2 className="text-lg font-bold text-foreground">Country Risk Register</h2>
              <Badge className="text-xs bg-blue-500/20 text-primary border-blue-500/30">{portal.countryRisks?.length ?? 0} countries</Badge>
            </div>
            {(portal.countryRisks ?? []).length === 0 ? (
              <p className="text-muted-foreground text-sm">No country risk data available.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(portal.countryRisks as any[]).map((cr: any) => (
                  <div key={cr.id} className="bg-card/30 border border-border/50 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-foreground">{cr.country_name}</span>
                      <Badge className={`text-xs border ${RISK_COLORS[cr.risk_rating] ?? ""}`}>{cr.risk_rating}</Badge>
                    </div>
                    {cr.threat_summary && <p className="text-sm text-foreground leading-relaxed">{cr.threat_summary}</p>}
                    {cr.last_reviewed_at && (
                      <div className="text-xs text-muted-foreground mt-2">Reviewed: {new Date(cr.last_reviewed_at).toLocaleDateString()}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Periodic Reviews */}
        {portal.exposePeriodicReviews && (
          <section>
            <div className="flex items-center gap-2 mb-4">
              <BookOpen size={18} className="text-indigo-400" />
              <h2 className="text-lg font-bold text-foreground">Intelligence Reviews</h2>
              <Badge className="text-xs bg-indigo-500/20 text-indigo-400 border-indigo-500/30">{portal.periodicReviews?.length ?? 0} reviews</Badge>
            </div>
            {(portal.periodicReviews ?? []).length === 0 ? (
              <p className="text-muted-foreground text-sm">No published reviews available.</p>
            ) : (
              <div className="space-y-4">
                {(portal.periodicReviews as any[]).map((review: any) => {
                  let sections: Record<string, string> = {};
                  try { sections = JSON.parse(review.sections_json ?? "{}"); } catch {}
                  return (
                    <div key={review.id} className="bg-card/30 border border-border/50 rounded-lg overflow-hidden">
                      <div className="px-5 py-4 bg-card/50 border-b border-border/30">
                        <div className="font-bold text-foreground">{review.title}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">{review.review_ref} · {review.subject} · Updated {new Date(review.updated_at).toLocaleDateString()}</div>
                      </div>
                      <div className="p-5 space-y-4">
                        {Object.entries(sections).map(([sectionName, content]) => (
                          content ? (
                            <div key={sectionName}>
                              <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1">{sectionName}</div>
                              <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{content as string}</p>
                            </div>
                          ) : null
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Footer */}
        <div className="border-t border-border/30 pt-4 text-xs text-muted-foreground text-center">
          This document is confidential and intended solely for the named recipient. Do not distribute.
        </div>
      </div>
    </div>
  );
}
