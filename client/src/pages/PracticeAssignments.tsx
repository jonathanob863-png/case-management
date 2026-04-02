import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import {
  FileText, Clock, ChevronRight, ArrowLeft, Send,
  CheckCircle, AlertCircle, Star, BookOpen, Loader2,
  Award, Target, BarChart2, Users
} from "lucide-react";

type TrackId = "4-week" | "8-week" | "12-week";

const TRACK_LABELS: Record<TrackId, string> = {
  "4-week": "4-Week Accelerated",
  "8-week": "8-Week Standard",
  "12-week": "12-Week Foundation",
};

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  pending: {
    label: "Not Started",
    color: "text-muted-foreground border-white/20 bg-white/5",
    icon: <Clock className="w-3.5 h-3.5" />,
  },
  submitted: {
    label: "Submitted",
    color: "text-amber-400 border-amber-400/30 bg-amber-400/10",
    icon: <Send className="w-3.5 h-3.5" />,
  },
  graded: {
    label: "Graded",
    color: "text-emerald-400 border-emerald-400/30 bg-emerald-400/10",
    icon: <CheckCircle className="w-3.5 h-3.5" />,
  },
  needs_revision: {
    label: "Needs Revision",
    color: "text-red-400 border-red-400/30 bg-red-400/10",
    icon: <AlertCircle className="w-3.5 h-3.5" />,
  },
};

export default function PracticeAssignments() {
  const [selectedTrack, setSelectedTrack] = useState<TrackId>("4-week");
  const [selectedAssignment, setSelectedAssignment] = useState<any>(null);
  const [view, setView] = useState<"list" | "detail" | "submit" | "feedback" | "grading">("list");
  const [submissionText, setSubmissionText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [gradeScore, setGradeScore] = useState<number>(70);
  const [gradeNotes, setGradeNotes] = useState("");

  const { data: assignments, isLoading, refetch } = trpc.lms.getAssignments.useQuery({
    trackId: selectedTrack,
  });

  const { data: pendingGrading } = trpc.lms.getPendingGrading.useQuery();

  const { data: feedback, isLoading: feedbackLoading } = trpc.lms.getAssignmentFeedback.useQuery(
    { assignmentId: selectedAssignment?.assignmentId ?? "" },
    { enabled: view === "feedback" && !!selectedAssignment?.assignmentId }
  );

  const submitMutation = trpc.lms.submitAssignment.useMutation({
    onSuccess: () => {
      toast.success("Assignment submitted! AI feedback is being generated — check back shortly.");
      setSubmitting(false);
      setView("list");
      refetch();
    },
    onError: (e) => {
      toast.error(e.message);
      setSubmitting(false);
    },
  });

  const gradeMutation = trpc.lms.gradeAssignment.useMutation({
    onSuccess: () => {
      toast.success("Assignment graded successfully.");
      setView("list");
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const handleSubmit = () => {
    if (!submissionText.trim()) {
      toast.error("Please write your submission before submitting.");
      return;
    }
    if (!selectedAssignment) return;
    setSubmitting(true);
    submitMutation.mutate({
      trackId: selectedTrack,
      assignmentId: selectedAssignment.id,
      weekNumber: selectedAssignment.weekNumber ?? 1,
      title: selectedAssignment.title,
      submissionText: submissionText.trim(),
    });
  };

  const handleGrade = () => {
    if (!selectedAssignment?.assignmentId) return;
    gradeMutation.mutate({
      userId: selectedAssignment.userId ?? "",
      assignmentId: selectedAssignment.assignmentId,
      feedback: gradeNotes || `Score: ${gradeScore}%. ${gradeScore >= 70 ? "Well done — assignment passed." : "Please review the rubric and resubmit."}`,
      score: gradeScore,
    });
  };

  // ─── LIST VIEW ────────────────────────────────────────────────────────────────
  if (view === "list") {
    return (
      <div className="min-h-[720px] p-4 sm:p-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-9 h-9 rounded-xl bg-purple-500/20 flex items-center justify-center">
            <FileText className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Practice Assignment Portal</h1>
            <p className="text-xs text-muted-foreground">Simulated intelligence cases for hands-on learning</p>
          </div>
        </div>

        {/* Pending grading alert for managers */}
        {pendingGrading && (pendingGrading as any[]).length > 0 && (
          <div className="mb-4 p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-center gap-3">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium text-amber-400">
                {(pendingGrading as any[]).length} assignment{(pendingGrading as any[]).length > 1 ? "s" : ""} awaiting trainer review
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSelectedAssignment((pendingGrading as any[])[0]);
                setView("grading");
              }}
              className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
            >
              Review
            </Button>
          </div>
        )}

        {/* Track selector */}
        <div className="flex gap-2 mb-6 flex-wrap">
          {(Object.entries(TRACK_LABELS) as [TrackId, string][]).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setSelectedTrack(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                selectedTrack === id
                  ? "border-blue-500 bg-blue-500/20 text-blue-300"
                  : "border-white/10 bg-white/5 text-muted-foreground hover:border-white/20 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Stats */}
        {assignments && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            {[
              { label: "Total", value: (assignments as any[]).length, icon: <BookOpen className="w-4 h-4" />, color: "text-blue-400" },
              { label: "Submitted", value: (assignments as any[]).filter((a: any) => a.status === "submitted").length, icon: <Send className="w-4 h-4" />, color: "text-amber-400" },
              { label: "Graded", value: (assignments as any[]).filter((a: any) => a.status === "graded").length, icon: <CheckCircle className="w-4 h-4" />, color: "text-emerald-400" },
              { label: "Avg Score", value: (() => {
                const graded = (assignments as any[]).filter((a: any) => a.score != null);
                if (!graded.length) return "—";
                return Math.round(graded.reduce((s: number, a: any) => s + a.score, 0) / graded.length) + "%";
              })(), icon: <Star className="w-4 h-4" />, color: "text-purple-400" },
            ].map((stat, i) => (
              <div key={i} className="p-3 rounded-xl border border-white/10 bg-white/5">
                <div className={`${stat.color} mb-1`}>{stat.icon}</div>
                <div className="text-lg font-bold text-white">{stat.value}</div>
                <div className="text-xs text-muted-foreground">{stat.label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Assignment list */}
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-24 rounded-xl bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : assignments && (assignments as any[]).length > 0 ? (
          <div className="space-y-3">
            {(assignments as any[]).map((assignment: any) => {
              const statusCfg = STATUS_CONFIG[assignment.status] ?? STATUS_CONFIG.pending;
              return (
                <button
                  key={assignment.id}
                  onClick={() => {
                    setSelectedAssignment(assignment);
                    setSubmissionText(assignment.submissionText ?? "");
                    setView("detail");
                  }}
                  className="w-full text-left p-4 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20 transition-all group"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4 text-purple-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <p className="text-sm font-medium text-white group-hover:text-blue-300 transition-colors">
                            {assignment.title}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">Week {assignment.weekNumber}</p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {assignment.score != null && (
                            <Badge variant="outline" className="text-xs text-purple-400 border-purple-400/30 bg-purple-400/10">
                              <Star className="w-3 h-3 mr-1" /> {assignment.score}%
                            </Badge>
                          )}
                          <Badge variant="outline" className={`text-xs flex items-center gap-1 ${statusCfg.color}`}>
                            {statusCfg.icon}
                            {statusCfg.label}
                          </Badge>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{assignment.brief}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-white transition-colors shrink-0 mt-1" />
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-16">
            <FileText className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground text-sm">No assignments found for this track.</p>
            <p className="text-xs text-muted-foreground mt-1">Enrol in a training track to unlock practice assignments.</p>
          </div>
        )}
      </div>
    );
  }

  // ─── DETAIL VIEW ──────────────────────────────────────────────────────────────
  if (view === "detail" && selectedAssignment) {
    const statusCfg = STATUS_CONFIG[selectedAssignment.status] ?? STATUS_CONFIG.pending;
    return (
      <div className="min-h-[720px] p-4 sm:p-6 max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="sm" onClick={() => setView("list")} className="text-muted-foreground">
            <ArrowLeft className="w-4 h-4 mr-1" /> All Assignments
          </Button>
          <Badge variant="outline" className={`ml-auto text-xs flex items-center gap-1 ${statusCfg.color}`}>
            {statusCfg.icon} {statusCfg.label}
          </Badge>
        </div>

        <div className="space-y-6">
          {/* Assignment header */}
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white mb-1">{selectedAssignment.title}</h1>
            <p className="text-xs text-muted-foreground">Week {selectedAssignment.weekNumber} · {selectedTrack}</p>
          </div>

          {/* Brief */}
          <div className="p-5 rounded-xl border border-white/10 bg-white/5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Assignment Brief</h3>
            <div className="prose prose-invert prose-sm max-w-none">
              <Streamdown>{selectedAssignment.brief}</Streamdown>
            </div>
          </div>

          {/* Grading rubric */}
          {selectedAssignment.gradingRubric && (
            <div className="p-5 rounded-xl border border-purple-500/20 bg-purple-500/5">
              <h3 className="text-xs font-semibold text-purple-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                <Target className="w-3.5 h-3.5" /> Grading Rubric
              </h3>
              <div className="prose prose-invert prose-sm max-w-none">
                <Streamdown>{selectedAssignment.gradingRubric}</Streamdown>
              </div>
            </div>
          )}

          {/* Score if graded */}
          {selectedAssignment.score != null && (
            <div className={`p-4 rounded-xl border text-center ${selectedAssignment.passed ? "border-emerald-500/30 bg-emerald-500/10" : "border-red-500/30 bg-red-500/10"}`}>
              <div className="text-3xl font-bold text-white mb-1">{selectedAssignment.score}%</div>
              <p className={`text-sm ${selectedAssignment.passed ? "text-emerald-400" : "text-red-400"}`}>
                {selectedAssignment.passed ? "Passed" : "Not passed"}
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            {(selectedAssignment.status === "pending" || selectedAssignment.status === "needs_revision") && (
              <Button
                onClick={() => setView("submit")}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Send className="w-4 h-4 mr-2" />
                {selectedAssignment.status === "needs_revision" ? "Revise & Resubmit" : "Write Submission"}
              </Button>
            )}
            {(selectedAssignment.status === "submitted" || selectedAssignment.status === "graded") && (
              <Button
                variant="outline"
                onClick={() => setView("feedback")}
                className="flex-1"
              >
                <BarChart2 className="w-4 h-4 mr-2" />
                View Feedback
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ─── SUBMIT VIEW ──────────────────────────────────────────────────────────────
  if (view === "submit" && selectedAssignment) {
    return (
      <div className="min-h-[720px] p-4 sm:p-6 max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="sm" onClick={() => setView("detail")} className="text-muted-foreground">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Brief
          </Button>
        </div>

        <div className="space-y-6">
          <div>
            <h1 className="text-xl font-bold text-white mb-1">{selectedAssignment.title}</h1>
            <p className="text-xs text-muted-foreground">Write your intelligence report or analysis below</p>
          </div>

          {/* Brief reminder */}
          <div className="p-4 rounded-xl border border-white/10 bg-white/5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Brief</h3>
            <p className="text-sm text-muted-foreground line-clamp-4">{selectedAssignment.brief}</p>
          </div>

          {/* Writing tips */}
          <div className="p-4 rounded-xl border border-blue-500/20 bg-blue-500/5">
            <h3 className="text-xs font-semibold text-blue-400 uppercase tracking-wider mb-2">Writing Tips</h3>
            <ul className="text-xs text-muted-foreground space-y-1">
              <li>• Use structured headings: Executive Summary, Key Findings, Assessment, Recommendations</li>
              <li>• Cite your sources and reasoning — do not present conclusions without supporting evidence</li>
              <li>• Use the confidence matrix: Confirmed / Probable / Possible / Unlikely</li>
              <li>• Keep language professional and objective — avoid speculation</li>
              <li>• GDPR: do not include real personal data in practice submissions</li>
            </ul>
          </div>

          {/* Text area */}
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider block mb-2">
              Your Submission
            </label>
            <Textarea
              value={submissionText}
              onChange={(e) => setSubmissionText(e.target.value)}
              placeholder="Write your intelligence report here. Use markdown formatting for structure (## headings, **bold**, bullet points)..."
              className="min-h-[400px] font-mono text-sm bg-white/5 border-white/10 text-white placeholder:text-muted-foreground resize-y"
            />
            <p className="text-xs text-muted-foreground mt-1 text-right">
              {submissionText.length} characters · {submissionText.split(/\s+/).filter(Boolean).length} words
            </p>
          </div>

          <Button
            onClick={handleSubmit}
            disabled={submitting || !submissionText.trim()}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white"
          >
            {submitting ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Submitting...</>
            ) : (
              <><Send className="w-4 h-4 mr-2" /> Submit Assignment</>
            )}
          </Button>
          <p className="text-xs text-muted-foreground text-center">
            AI feedback will be generated automatically. A trainer may also review your submission.
          </p>
        </div>
      </div>
    );
  }

  // ─── FEEDBACK VIEW ────────────────────────────────────────────────────────────
  if (view === "feedback" && selectedAssignment) {
    return (
      <div className="min-h-[720px] p-4 sm:p-6 max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="sm" onClick={() => setView("detail")} className="text-muted-foreground">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Assignment
          </Button>
        </div>

        <div className="space-y-6">
          <div>
            <h1 className="text-xl font-bold text-white mb-1">Feedback — {selectedAssignment.title}</h1>
          </div>

          {/* Score */}
          {selectedAssignment.score != null && (
            <div className={`p-5 rounded-xl border text-center ${selectedAssignment.passed ? "border-emerald-500/30 bg-emerald-500/10" : "border-red-500/30 bg-red-500/10"}`}>
              <Award className={`w-8 h-8 mx-auto mb-2 ${selectedAssignment.passed ? "text-emerald-400" : "text-red-400"}`} />
              <div className="text-3xl font-bold text-white mb-1">{selectedAssignment.score}%</div>
              <p className={`text-sm font-medium ${selectedAssignment.passed ? "text-emerald-400" : "text-red-400"}`}>
                {selectedAssignment.passed ? "Passed" : "Needs Revision"}
              </p>
            </div>
          )}

          {/* Your submission */}
          <div className="p-5 rounded-xl border border-white/10 bg-white/5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Your Submission</h3>
            <div className="prose prose-invert prose-sm max-w-none">
              <Streamdown>{selectedAssignment.submissionText ?? "No submission found."}</Streamdown>
            </div>
          </div>

          {/* AI Feedback */}
          {feedbackLoading ? (
            <div className="p-5 rounded-xl border border-white/10 bg-white/5 flex items-center gap-3">
              <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
              <p className="text-sm text-muted-foreground">Loading feedback...</p>
            </div>
          ) : feedback ? (
            <div className="space-y-4">
              {(feedback as any).aiFeedback && (
                <div className="p-5 rounded-xl border border-blue-500/20 bg-blue-500/5">
                  <h3 className="text-xs font-semibold text-blue-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Target className="w-3.5 h-3.5" /> AI Assessment
                  </h3>
                  <div className="prose prose-invert prose-sm max-w-none">
                    <Streamdown>{(feedback as any).aiFeedback}</Streamdown>
                  </div>
                </div>
              )}
              {(feedback as any).trainerNotes && (
                <div className="p-5 rounded-xl border border-purple-500/20 bg-purple-500/5">
                  <h3 className="text-xs font-semibold text-purple-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Users className="w-3.5 h-3.5" /> Trainer Notes
                  </h3>
                  <p className="text-sm text-white">{(feedback as any).trainerNotes}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="p-5 rounded-xl border border-white/10 bg-white/5 text-center">
              <p className="text-sm text-muted-foreground">Feedback is being generated. Check back shortly.</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ─── GRADING VIEW (trainer/manager) ──────────────────────────────────────────
  if (view === "grading" && selectedAssignment) {
    return (
      <div className="min-h-[720px] p-4 sm:p-6 max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="sm" onClick={() => setView("list")} className="text-muted-foreground">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <Badge variant="outline" className="text-xs text-amber-400 border-amber-400/30 bg-amber-400/10">
            Trainer Review
          </Badge>
        </div>

        <div className="space-y-6">
          <div>
            <h1 className="text-xl font-bold text-white mb-1">Grade: {selectedAssignment.title}</h1>
            <p className="text-xs text-muted-foreground">Submitted by {selectedAssignment.userName ?? "Trainee"}</p>
          </div>

          {/* Submission */}
          <div className="p-5 rounded-xl border border-white/10 bg-white/5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Submission</h3>
            <div className="prose prose-invert prose-sm max-w-none">
              <Streamdown>{selectedAssignment.submissionText ?? "No submission."}</Streamdown>
            </div>
          </div>

          {/* Rubric */}
          {selectedAssignment.gradingRubric && (
            <div className="p-4 rounded-xl border border-purple-500/20 bg-purple-500/5">
              <h3 className="text-xs font-semibold text-purple-400 uppercase tracking-wider mb-2">Rubric</h3>
              <div className="prose prose-invert prose-sm max-w-none">
                <Streamdown>{selectedAssignment.gradingRubric}</Streamdown>
              </div>
            </div>
          )}

          {/* Grading form */}
          <div className="p-5 rounded-xl border border-white/10 bg-white/5 space-y-4">
            <h3 className="text-sm font-semibold text-white">Your Assessment</h3>
            <div>
              <label className="text-xs text-muted-foreground block mb-2">Score: {gradeScore}%</label>
              <input
                type="range"
                min={0}
                max={100}
                value={gradeScore}
                onChange={(e) => setGradeScore(Number(e.target.value))}
                className="w-full accent-blue-500"
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-1">
                <span>0%</span>
                <span className={gradeScore >= 70 ? "text-emerald-400" : "text-red-400"}>
                  {gradeScore >= 70 ? "Pass" : "Fail"} (threshold: 70%)
                </span>
                <span>100%</span>
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-2">Trainer Notes (optional)</label>
              <Textarea
                value={gradeNotes}
                onChange={(e) => setGradeNotes(e.target.value)}
                placeholder="Add specific feedback for the trainee..."
                className="min-h-[120px] bg-white/5 border-white/10 text-white placeholder:text-muted-foreground text-sm"
              />
            </div>
            <Button
              onClick={handleGrade}
              disabled={gradeMutation.isPending}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white"
            >
              {gradeMutation.isPending ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...</>
              ) : (
                <><CheckCircle className="w-4 h-4 mr-2" /> Submit Grade</>
              )}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
