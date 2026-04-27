import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  ClipboardCheck, Search, Loader2, CheckCircle2, XCircle,
  Clock, AlertTriangle, FileText, ChevronDown, ChevronRight, Send
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const STATUS_COLORS: Record<string, string> = {
  pending: "text-amber-400 bg-amber-400/10",
  in_review: "text-primary bg-blue-400/10",
  approved: "text-emerald-400 bg-emerald-400/10",
  rejected: "text-red-400 bg-red-400/10",
  revision_requested: "text-orange-400 bg-orange-400/10",
};

const STATUS_ICONS: Record<string, any> = {
  pending: Clock,
  in_review: FileText,
  approved: CheckCircle2,
  rejected: XCircle,
  revision_requested: AlertTriangle,
};

export default function ReviewWorkflow() {
  const [filter, setFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [reviewDialog, setReviewDialog] = useState<any>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [reviewDecision, setReviewDecision] = useState<string>("approved");

  const reviews = trpc.caseWorkflow.reviews.queue.useQuery(undefined, { staleTime: STALE_STANDARD });
  const submitReview = trpc.caseWorkflow.reviews.submitDecision.useMutation({
    onSuccess: () => { toast.success("Review submitted"); reviews.refetch(); setReviewDialog(null); setReviewNotes(""); },
    onError: (e) => toast.error(e.message),
  });

  const allReviews = (reviews.data || []) as any[];

  const filteredReviews = useMemo(() => {
    let result = allReviews;
    if (filter !== "all") result = result.filter((r: any) => r.status === filter);
    if (searchTerm) result = result.filter((r: any) =>
      (r.caseName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.analystName || "").toLowerCase().includes(searchTerm.toLowerCase())
    );
    return result;
  }, [allReviews, filter, searchTerm]);

  const stats = useMemo(() => ({
    total: allReviews.length,
    pending: allReviews.filter((r: any) => r.status === "pending").length,
    inReview: allReviews.filter((r: any) => r.status === "in_review").length,
    approved: allReviews.filter((r: any) => r.status === "approved").length,
    rejected: allReviews.filter((r: any) => r.status === "rejected").length,
  }), [allReviews]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ClipboardCheck className="h-6 w-6 text-emerald-400" />
          Review Workflow
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Review and approve completed reports — track quality, provide feedback, and manage the review pipeline
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: "Total Reviews", value: stats.total, color: "text-foreground" },
          { label: "Pending", value: stats.pending, color: "text-amber-400" },
          { label: "In Review", value: stats.inReview, color: "text-primary" },
          { label: "Approved", value: stats.approved, color: "text-emerald-400" },
          { label: "Rejected", value: stats.rejected, color: "text-red-400" },
        ].map(s => (
          <Card key={s.label} className="bg-card/50 border-border/50">
            <CardContent className="p-3 text-center">
              <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by case or analyst..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-8" />
        </div>
        <div className="flex gap-1">
          {["all", "pending", "in_review", "approved", "rejected"].map(f => (
            <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)} className="text-xs">
              {f === "all" ? "All" : f.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}
            </Button>
          ))}
        </div>
      </div>

      {/* Review List */}
      {reviews.isLoading ? (
        <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : filteredReviews.length === 0 ? (
        <Card className="bg-card/50">
          <CardContent className="py-12 text-center">
            <ClipboardCheck className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No reviews found</p>
            <p className="text-xs text-muted-foreground mt-1">Reviews are created when analysts submit completed reports</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filteredReviews.map((r: any) => {
            const isExpanded = expandedId === r.id;
            const StatusIcon = STATUS_ICONS[r.status] || Clock;
            return (
              <Card key={r.id} className="bg-card/50 border-border/50">
                <CardContent className="p-0">
                  <div className="flex items-center justify-between p-4 cursor-pointer" role="button" tabIndex={0} onClick={() => setExpandedId(isExpanded ? null : r.id)}>
                    <div className="flex items-center gap-3">
                      {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      <StatusIcon className={`h-5 w-5 ${(STATUS_COLORS[r.status] || "").split(" ")[0]}`} />
                      <div>
                        <div className="font-medium">{r.caseName || `Case #${r.caseId}`}</div>
                        <div className="text-xs text-muted-foreground">
                          Analyst: {r.analystName || "Unassigned"} · Submitted: {r.submittedAt ? new Date(r.submittedAt).toLocaleDateString() : "—"}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={STATUS_COLORS[r.status] || ""}>
                        {(r.status || "pending").replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())}
                      </Badge>
                      {r.status === "pending" && (
                        <Button size="sm" onClick={(e) => { e.stopPropagation(); setReviewDialog(r); setReviewDecision("approved"); setReviewNotes(""); }}>
                          <Send className="h-3.5 w-3.5 mr-1" /> Review
                        </Button>
                      )}
                    </div>
                  </div>
                  {isExpanded && (
                    <div className="border-t border-border/30 p-4 bg-muted/10 space-y-3">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                        <div><span className="text-muted-foreground">Product:</span> <span className="font-medium">{r.productName || "—"}</span></div>
                        <div><span className="text-muted-foreground">Template:</span> <span className="font-medium">{r.templateName || "—"}</span></div>
                        <div><span className="text-muted-foreground">Priority:</span> <span className="font-medium">{r.priority || "Normal"}</span></div>
                        <div><span className="text-muted-foreground">Hours:</span> <span className="font-medium">{r.hoursSpent || "—"}</span></div>
                      </div>
                      {r.reviewNotes && (
                        <div>
                          <div className="text-xs font-medium text-muted-foreground mb-1">REVIEWER NOTES</div>
                          <p className="text-sm bg-background/50 p-2 rounded">{r.reviewNotes}</p>
                        </div>
                      )}
                      {r.reviewerName && (
                        <div className="text-xs text-muted-foreground">
                          Reviewed by: {r.reviewerName} on {r.reviewedAt ? new Date(r.reviewedAt).toLocaleDateString() : "—"}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Review Dialog */}
      <Dialog open={!!reviewDialog} onOpenChange={(open) => { if (!open) setReviewDialog(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review Report: {reviewDialog?.caseName || `Case #${reviewDialog?.caseId}`}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-xs text-muted-foreground">Decision</label>
              <Select value={reviewDecision} onValueChange={setReviewDecision}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="approved">Approve</SelectItem>
                  <SelectItem value="revision_requested">Request Revision</SelectItem>
                  <SelectItem value="escalated">Escalate to Senior Reviewer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Review Notes</label>
              <Textarea
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Add review feedback, corrections, or guidance for the analyst..."
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDialog(null)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!reviewDialog) return;
                submitReview.mutate({
                  reviewId: reviewDialog.id,
                  decision: reviewDecision === "approved" ? "approve" : reviewDecision === "escalated" ? "escalate" : "revise",
                  decisionNotes: reviewNotes,
                });
              }}
              disabled={submitReview.isPending}
              className={reviewDecision === "approved" ? "bg-emerald-600 hover:bg-emerald-700" : reviewDecision === "escalated" ? "bg-amber-600 hover:bg-amber-700" : "bg-orange-600 hover:bg-orange-700"}
            >
              {submitReview.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              {reviewDecision === "approved" ? "Approve" : reviewDecision === "escalated" ? "Escalate" : "Request Revision"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
