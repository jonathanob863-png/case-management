/**
 * Review Schedule Dashboard
 * Calendar view of upcoming SOP reviews by category with sign-off capability.
 * Shows overdue, due this month, and upcoming reviews with category grouping.
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  CalendarClock, CheckCircle2, AlertTriangle, Clock, ChevronDown,
  ChevronRight, FileText, ShieldCheck, Loader2, RotateCcw, Filter,
  BarChart3, BookOpen, Eye
} from "lucide-react";

const s = {
  base: "oklch(0.095 0.010 250)",
  card: "oklch(0.130 0.012 250)",
  border: "oklch(1 0 0 / 7%)",
  muted: "oklch(0.540 0.012 250)",
  text: "oklch(0.920 0.004 250)",
  accent: "#3b82f6",
  success: "#22c55e",
  warning: "#f59e0b",
  danger: "#ef4444",
  purple: "#a78bfa",
  cyan: "#06b6d4",
};

const CATEGORY_COLORS: Record<string, string> = {
  Reports: "#3b82f6",
  Compliance: "#a78bfa",
  Intelligence: "#06b6d4",
  Administration: "#64748b",
  Investigations: "#ef4444",
  "Analyst Operations": "#f59e0b",
  Monitoring: "#22c55e",
  "Team Management": "#8b5cf6",
  "AI & Automation": "#ec4899",
  "Service Management": "#f97316",
  "Case Management": "#14b8a6",
  Scorecard: "#eab308",
  "Training & Development": "#6366f1",
};

type ReviewSop = {
  id: number;
  title: string;
  category: string;
  toolKey: string;
  owner: string;
  version: string;
  reviewCycle: string;
  nextReviewDate: string;
  reviewedBy: string | null;
  reviewNotes: string | null;
};

function getStatus(dateStr: string): "overdue" | "due_soon" | "upcoming" {
  const d = new Date(dateStr);
  const now = new Date();
  if (d < now) return "overdue";
  const diff = d.getTime() - now.getTime();
  const days = diff / (1000 * 60 * 60 * 24);
  if (days <= 30) return "due_soon";
  return "upcoming";
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric"
  });
}

function getMonthKey(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function getMonthLabel(key: string): string {
  const [y, m] = key.split("-");
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

export default function ReviewSchedule() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [filter, setFilter] = useState<"all" | "overdue" | "due_soon" | "upcoming">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(new Set());
  const [reviewDialog, setReviewDialog] = useState<ReviewSop | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");

  const { data: schedule = [], isLoading, refetch } = trpc.sop.getReviewSchedule.useQuery({ months: 18 });
  const completeReview = trpc.sop.completeReview.useMutation({
    onSuccess: (data) => {
      toast.success(`Review completed. Next review: ${formatDate(data.nextReviewDate)}`);
      setReviewDialog(null);
      setReviewNotes("");
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  // Compute stats
  const stats = useMemo(() => {
    const overdue = schedule.filter(r => getStatus(r.nextReviewDate) === "overdue").length;
    const dueSoon = schedule.filter(r => getStatus(r.nextReviewDate) === "due_soon").length;
    const upcoming = schedule.filter(r => getStatus(r.nextReviewDate) === "upcoming").length;
    return { overdue, dueSoon, upcoming, total: schedule.length };
  }, [schedule]);

  // Get unique categories
  const categories = useMemo(() => {
    const cats = new Set(schedule.map(r => r.category));
    return Array.from(cats).sort();
  }, [schedule]);

  // Filter
  const filtered = useMemo(() => {
    return schedule.filter(r => {
      if (filter !== "all" && getStatus(r.nextReviewDate) !== filter) return false;
      if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
      return true;
    });
  }, [schedule, filter, categoryFilter]);

  // Group by month
  const grouped = useMemo(() => {
    const map = new Map<string, ReviewSop[]>();
    // Add overdue as a special group
    const overdue = filtered.filter(r => getStatus(r.nextReviewDate) === "overdue");
    if (overdue.length > 0) map.set("OVERDUE", overdue);

    const nonOverdue = filtered.filter(r => getStatus(r.nextReviewDate) !== "overdue");
    nonOverdue.sort((a, b) => new Date(a.nextReviewDate).getTime() - new Date(b.nextReviewDate).getTime());
    for (const r of nonOverdue) {
      const key = getMonthKey(r.nextReviewDate);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    }
    return map;
  }, [filtered]);

  // Auto-expand overdue and current month
  useMemo(() => {
    if (grouped.size > 0 && expandedMonths.size === 0) {
      const keys = new Set<string>();
      if (grouped.has("OVERDUE")) keys.add("OVERDUE");
      const now = new Date();
      const currentKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      if (grouped.has(currentKey)) keys.add(currentKey);
      // Also expand next month
      const next = new Date(now);
      next.setMonth(next.getMonth() + 1);
      const nextKey = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
      if (grouped.has(nextKey)) keys.add(nextKey);
      if (keys.size > 0) setExpandedMonths(keys);
    }
  }, [grouped]);

  const toggleMonth = (key: string) => {
    setExpandedMonths(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  if (isLoading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100%", background: s.base }}>
        <Loader2 className="animate-spin" style={{ width: 32, height: 32, color: s.accent }} />
      </div>
    );
  }

  return (
    <div style={{ background: s.base, minHeight: "100%", padding: "32px 40px" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 28 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: s.text, display: "flex", alignItems: "center", gap: 10 }}>
            <CalendarClock style={{ width: 24, height: 24, color: s.accent }} />
            SOP Review Schedule
          </h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: s.muted }}>
            Track and manage quarterly & semi-annual SOP reviews across all categories
          </p>
        </div>
        <button
          onClick={() => refetch()}
          style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 16px", background: s.card, border: `1px solid ${s.border}`, borderRadius: 8, color: s.text, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}
        >
          <RotateCcw style={{ width: 14, height: 14 }} /> Refresh
        </button>
      </div>

      {/* Stats cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 24 }}>
        {[
          { label: "Total Reviews", value: stats.total, icon: BarChart3, color: s.accent, filterKey: "all" as const },
          { label: "Overdue", value: stats.overdue, icon: AlertTriangle, color: s.danger, filterKey: "overdue" as const },
          { label: "Due This Month", value: stats.dueSoon, icon: Clock, color: s.warning, filterKey: "due_soon" as const },
          { label: "Upcoming", value: stats.upcoming, icon: CalendarClock, color: s.success, filterKey: "upcoming" as const },
        ].map(card => (
          <button
            key={card.label}
            onClick={() => setFilter(filter === card.filterKey ? "all" : card.filterKey)}
            style={{
              background: filter === card.filterKey ? `${card.color}12` : s.card,
              border: `1px solid ${filter === card.filterKey ? `${card.color}40` : s.border}`,
              borderRadius: 12, padding: "20px 24px", cursor: "pointer", textAlign: "left", fontFamily: "inherit",
              transition: "all 0.15s",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <card.icon style={{ width: 18, height: 18, color: card.color }} />
              {filter === card.filterKey && <Badge variant="outline" style={{ fontSize: 9, color: card.color, borderColor: `${card.color}40` }}>ACTIVE</Badge>}
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: card.color, lineHeight: 1 }}>{card.value}</div>
            <div style={{ fontSize: 12, color: s.muted, marginTop: 4 }}>{card.label}</div>
          </button>
        ))}
      </div>

      {/* Category filter */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 24, flexWrap: "wrap" }}>
        <Filter style={{ width: 14, height: 14, color: s.muted }} />
        <button
          onClick={() => setCategoryFilter("all")}
          style={{
            padding: "4px 12px", borderRadius: 99, fontSize: 12, fontWeight: 600, cursor: "pointer",
            fontFamily: "inherit", border: "none",
            background: categoryFilter === "all" ? s.accent : s.card,
            color: categoryFilter === "all" ? "#fff" : s.muted,
          }}
        >
          All Categories
        </button>
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(categoryFilter === cat ? "all" : cat)}
            style={{
              padding: "4px 12px", borderRadius: 99, fontSize: 12, fontWeight: 600, cursor: "pointer",
              fontFamily: "inherit", border: "none",
              background: categoryFilter === cat ? (CATEGORY_COLORS[cat] || s.accent) : s.card,
              color: categoryFilter === cat ? "#fff" : s.muted,
            }}
          >
            {cat} ({schedule.filter(r => r.category === cat).length})
          </button>
        ))}
      </div>

      {/* Timeline */}
      {grouped.size === 0 ? (
        <div style={{ textAlign: "center", padding: "60px 20px", color: s.muted }}>
          <CheckCircle2 style={{ width: 48, height: 48, color: s.success, margin: "0 auto 16px" }} />
          <p style={{ fontSize: 16, fontWeight: 600, color: s.text }}>All clear</p>
          <p style={{ fontSize: 13 }}>No reviews match the current filters.</p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {Array.from(grouped.entries()).map(([monthKey, items]) => {
            const expanded = expandedMonths.has(monthKey);
            const isOverdue = monthKey === "OVERDUE";
            const label = isOverdue ? "Overdue Reviews" : getMonthLabel(monthKey);
            const headerColor = isOverdue ? s.danger : s.text;
            const headerBg = isOverdue ? `${s.danger}08` : s.card;

            return (
              <div key={monthKey} style={{ background: headerBg, border: `1px solid ${isOverdue ? `${s.danger}25` : s.border}`, borderRadius: 12, overflow: "hidden" }}>
                {/* Month header */}
                <button
                  onClick={() => toggleMonth(monthKey)}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%",
                    padding: "16px 24px", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    {expanded ? <ChevronDown style={{ width: 16, height: 16, color: s.muted }} /> : <ChevronRight style={{ width: 16, height: 16, color: s.muted }} />}
                    {isOverdue && <AlertTriangle style={{ width: 16, height: 16, color: s.danger }} />}
                    <span style={{ fontSize: 15, fontWeight: 700, color: headerColor }}>{label}</span>
                    <span style={{
                      fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 99,
                      background: isOverdue ? `${s.danger}20` : `${s.accent}15`,
                      color: isOverdue ? s.danger : s.accent,
                    }}>
                      {items.length} SOP{items.length !== 1 ? "s" : ""}
                    </span>
                  </div>
                  {/* Category breakdown pills */}
                  <div style={{ display: "flex", gap: 4 }}>
                    {Array.from(new Set(items.map(i => i.category))).slice(0, 5).map(cat => (
                      <span key={cat} style={{
                        fontSize: 10, padding: "2px 8px", borderRadius: 99,
                        background: `${CATEGORY_COLORS[cat] || s.accent}15`,
                        color: CATEGORY_COLORS[cat] || s.accent,
                        fontWeight: 600,
                      }}>
                        {cat}
                      </span>
                    ))}
                  </div>
                </button>

                {/* Items */}
                {expanded && (
                  <div style={{ padding: "0 24px 16px" }}>
                    <div style={{ display: "grid", gap: 8 }}>
                      {items.map(item => {
                        const status = getStatus(item.nextReviewDate);
                        const statusColor = status === "overdue" ? s.danger : status === "due_soon" ? s.warning : s.success;
                        const catColor = CATEGORY_COLORS[item.category] || s.accent;

                        return (
                          <div
                            key={item.id}
                            style={{
                              display: "flex", alignItems: "center", justifyContent: "space-between",
                              padding: "12px 16px", background: s.base, borderRadius: 8,
                              border: `1px solid ${s.border}`,
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0 }}>
                              <FileText style={{ width: 16, height: 16, color: catColor, flexShrink: 0 }} />
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ fontSize: 13, fontWeight: 600, color: s.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                  {item.title}
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 2 }}>
                                  <span style={{ fontSize: 11, color: catColor, fontWeight: 600 }}>{item.category}</span>
                                  <span style={{ fontSize: 11, color: s.muted }}>v{item.version}</span>
                                  <span style={{ fontSize: 11, color: s.muted }}>{item.reviewCycle}</span>
                                  {item.reviewedBy && (
                                    <span style={{ fontSize: 11, color: s.purple, fontWeight: 500 }}>Last: {item.reviewedBy}</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
                              <div style={{ textAlign: "right" }}>
                                <div style={{ fontSize: 12, fontWeight: 600, color: statusColor }}>
                                  {formatDate(item.nextReviewDate)}
                                </div>
                                <div style={{ fontSize: 10, color: s.muted, textTransform: "uppercase", fontWeight: 700 }}>
                                  {status === "overdue" ? "OVERDUE" : status === "due_soon" ? "DUE SOON" : "SCHEDULED"}
                                </div>
                              </div>

                              {isAdmin && (
                                <button
                                  onClick={() => { setReviewDialog(item); setReviewNotes(""); }}
                                  style={{
                                    display: "flex", alignItems: "center", gap: 4, padding: "6px 12px",
                                    background: status === "overdue" ? s.danger : s.accent,
                                    color: "#fff", border: "none", borderRadius: 6, fontSize: 11,
                                    fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
                                  }}
                                >
                                  <ShieldCheck style={{ width: 12, height: 12 }} />
                                  Sign Off
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Review sign-off dialog */}
      <Dialog open={!!reviewDialog} onOpenChange={(open) => { if (!open) setReviewDialog(null); }}>
        <DialogContent style={{ background: s.card, border: `1px solid ${s.border}`, maxWidth: 480 }}>
          <DialogHeader>
            <DialogTitle style={{ color: s.text, display: "flex", alignItems: "center", gap: 8 }}>
              <ShieldCheck style={{ width: 18, height: 18, color: s.success }} />
              Complete Review
            </DialogTitle>
          </DialogHeader>
          {reviewDialog && (
            <div style={{ display: "grid", gap: 16 }}>
              <div style={{ background: s.base, borderRadius: 8, padding: 16 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: s.text, marginBottom: 4 }}>{reviewDialog.title}</div>
                <div style={{ display: "flex", gap: 8, fontSize: 12, color: s.muted, flexWrap: "wrap" }}>
                  <span>{reviewDialog.category}</span>
                  <span>·</span>
                  <span>v{reviewDialog.version}</span>
                  <span>·</span>
                  <span>{reviewDialog.reviewCycle}</span>
                  {reviewDialog.reviewedBy && (
                    <><span>·</span><span style={{ color: s.purple }}>Last reviewed by: {reviewDialog.reviewedBy}</span></>
                  )}
                </div>
                {reviewDialog.reviewNotes && (
                  <div style={{ marginTop: 8, padding: "8px 12px", background: `${s.purple}08`, borderRadius: 6, border: `1px solid ${s.purple}15` }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: s.purple, marginBottom: 4, textTransform: "uppercase" }}>Previous Review Notes</div>
                    <div style={{ fontSize: 12, color: s.muted, lineHeight: 1.5 }}>{reviewDialog.reviewNotes}</div>
                  </div>
                )}
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: s.muted, display: "block", marginBottom: 6 }}>
                  Review Notes (optional)
                </label>
                <Textarea
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Any changes made, observations, or notes for the next reviewer..."
                  style={{ background: s.base, border: `1px solid ${s.border}`, color: s.text, minHeight: 100 }}
                />
              </div>

              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <Button variant="outline" onClick={() => setReviewDialog(null)} style={{ color: s.muted }}>
                  Cancel
                </Button>
                <Button
                  onClick={() => completeReview.mutate({ id: reviewDialog.id, notes: reviewNotes || undefined })}
                  disabled={completeReview.isPending}
                  style={{ background: s.success, color: "#fff" }}
                >
                  {completeReview.isPending ? <Loader2 className="animate-spin" style={{ width: 14, height: 14 }} /> : <CheckCircle2 style={{ width: 14, height: 14 }} />}
                  <span style={{ marginLeft: 6 }}>Confirm Review Complete</span>
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
