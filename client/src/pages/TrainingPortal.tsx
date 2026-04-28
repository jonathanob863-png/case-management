import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import {
  GraduationCap, BookOpen, CheckCircle, Clock, ChevronRight,
  ChevronLeft, Award, BarChart2, Play, RotateCcw, ArrowLeft,
  Layers, Target, Users, Zap, FileText, Send, AlertCircle,
  Star, Loader2, Trophy, Medal, Crown, Lock, ShieldCheck,
  TrendingUp, Activity, ClipboardList
} from "lucide-react";
import { STALE_STATIC } from "../lib/queryConfig";

type TrackId = "4-week" | "8-week" | "12-week" | "gdpr";

// ─── Tab type ────────────────────────────────────────────────────────────────
type Tab = "training" | "practice" | "leaderboard" | "admin";

// ─── Training view states ─────────────────────────────────────────────────────
type TrainingView = "tracks" | "curriculum" | "module" | "quiz";

// ─── Practice view states ─────────────────────────────────────────────────────
type PracticeView = "list" | "detail" | "submit" | "feedback" | "grading";

const TRACK_INFO: Record<TrackId, { label: string; color: string; icon: string; audience: string; weeks: number }> = {
  "4-week": {
    label: "4-Week Accelerated",
    color: "text-amber-400 border-amber-400/30 bg-amber-400/10",
    icon: "⚡",
    audience: "Experienced analysts transitioning into intelligence roles",
    weeks: 4,
  },
  "8-week": {
    label: "8-Week Standard",
    color: "text-primary border-blue-400/30 bg-blue-400/10",
    icon: "📘",
    audience: "New analysts with basic research skills",
    weeks: 8,
  },
  "12-week": {
    label: "12-Week Foundation",
    color: "text-emerald-400 border-emerald-400/30 bg-emerald-400/10",
    icon: "🎓",
    audience: "Complete beginners with no prior intelligence experience",
    weeks: 12,
  },
  "gdpr": {
    label: "GDPR & Data Protection",
    color: "text-violet-400 border-violet-400/30 bg-violet-400/10",
    icon: "🛡️",
    audience: "All analysts, compliance officers, and data protection leads",
    weeks: 4,
  },
};

const TRACK_LABELS: Record<TrackId, string> = {
  "4-week": "4-Week Accelerated",
  "8-week": "8-Week Standard",
  "12-week": "12-Week Foundation",
  "gdpr": "GDPR & Data Protection",
};

const ASSIGNMENT_STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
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

export default function TrainingPortal() {
  const { user } = useAuth();
  const isAdmin = ["manager", "admin"].includes(user?.role ?? "");

  // ─── Top-level tab ──────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<Tab>("training");

  // ─── Training state ─────────────────────────────────────────────────────────
  const [selectedTrack, setSelectedTrack] = useState<TrackId | null>(null);
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [trainingView, setTrainingView] = useState<TrainingView>("tracks");
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizResult, setQuizResult] = useState<any>(null);
  const [quizSubmitting, setQuizSubmitting] = useState(false);

  // ─── Practice state ─────────────────────────────────────────────────────────
  const [practiceTrack, setPracticeTrack] = useState<TrackId>("4-week");
  const [selectedAssignment, setSelectedAssignment] = useState<any>(null);
  const [practiceView, setPracticeView] = useState<PracticeView>("list");
  const [submissionText, setSubmissionText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [gradeScore, setGradeScore] = useState<number>(70);
  const [gradeNotes, setGradeNotes] = useState("");

  // ─── Training queries ───────────────────────────────────────────────────────
  const { data: curriculum, isLoading: curriculumLoading } = trpc.lms.getCurriculum.useQuery(
    { trackId: selectedTrack! }, { staleTime: STALE_STATIC, enabled: !!selectedTrack });

  const selectedModule = curriculum?.weeks
    ?.flatMap((w: any) => w.modules)
    ?.find((m: any) => m.id === selectedModuleId);
  const moduleLoading = curriculumLoading;

  const { data: quiz } = trpc.lms.getQuiz.useQuery(
    { trackId: selectedTrack!, moduleId: selectedModuleId! }, { staleTime: STALE_STATIC, enabled: trainingView === "quiz" && !!selectedTrack && !!selectedModuleId });

  const { data: progress } = trpc.lms.getMyProgress.useQuery(undefined, { staleTime: STALE_STATIC });

  // ─── Practice queries ───────────────────────────────────────────────────────
  const { data: assignments, isLoading: assignmentsLoading, refetch: refetchAssignments } = trpc.lms.getAssignments.useQuery({
    trackId: practiceTrack,
  });

  const { data: pendingGrading } = trpc.lms.getPendingGrading.useQuery(undefined, { staleTime: STALE_STATIC });

  const { data: assignmentFeedback, isLoading: feedbackLoading } = trpc.lms.getAssignmentFeedback.useQuery(
    { assignmentId: selectedAssignment?.assignmentId ?? "" }, { staleTime: STALE_STATIC, enabled: practiceView === "feedback" && !!selectedAssignment?.assignmentId });

  // ─── Admin & Prerequisite queries ──────────────────────────────────────────
  const { data: adminDashboard, isLoading: adminLoading } = trpc.lms.getAdminDashboard.useQuery(
    undefined, { staleTime: 30_000, enabled: isAdmin && activeTab === "admin" }
  );
  const { data: prereqStatus } = trpc.lms.getPrerequisiteStatus.useQuery(
    undefined, { staleTime: STALE_STATIC }
  );

  // ─── Training mutations ─────────────────────────────────────────────────────
  const utils = trpc.useUtils();
  const enrollMutation = trpc.lms.enroll.useMutation({
    onSuccess: () => {
      toast.success("Enrolled successfully! Your training has begun.");
      utils.lms.getMyProgress.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  // ─── Certificate state ─────────────────────────────────────────────────────
  const [certModal, setCertModal] = useState<{ certId: string; trackTitle: string } | null>(null);
  const [certDownloading, setCertDownloading] = useState(false);

  const checkCompletionMutation = trpc.lms.checkTrackCompletion.useMutation({
    onSuccess: (result) => {
      if (result.completed && !result.alreadyIssued && result.certId) {
        const trackTitle = selectedTrack ? TRACK_LABELS[selectedTrack] : 'Training Track';
        setCertModal({ certId: result.certId, trackTitle });
      }
    },
  });

  const downloadCertQuery = trpc.lms.downloadCertificate.useQuery(
    { certId: certModal?.certId ?? '' }, { staleTime: STALE_STATIC, enabled: false });

  const handleDownloadCert = async () => {
    if (!certModal?.certId) return;
    setCertDownloading(true);
    try {
      const result = await downloadCertQuery.refetch();
      if (result.data?.pdfBase64) {
        const blob = new Blob([Uint8Array.from(atob(result.data.pdfBase64), c => c.charCodeAt(0))], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `TriveraCore-Certificate-${certModal.certId}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      toast.error('Failed to download certificate');
    } finally {
      setCertDownloading(false);
    }
  };

  const updateProgressMutation = trpc.lms.updateProgress.useMutation({
    onSuccess: () => {
      toast.success("Module marked as complete!");
      // Check if the whole track is now complete
      if (selectedTrack) {
        checkCompletionMutation.mutate({ trackId: selectedTrack });
      }
    },
    onError: (e) => toast.error(e.message),
  });

  const submitQuizMutation = trpc.lms.submitQuiz.useMutation({
    onSuccess: (result) => {
      setQuizResult(result);
      setQuizSubmitting(false);
    },
    onError: (e) => {
      toast.error(e.message);
      setQuizSubmitting(false);
    },
  });

  // ─── Practice mutations ─────────────────────────────────────────────────────
  const submitAssignmentMutation = trpc.lms.submitAssignment.useMutation({
    onSuccess: () => {
      toast.success("Assignment submitted! AI feedback is being generated — check back shortly.");
      setSubmitting(false);
      setPracticeView("list");
      refetchAssignments();
    },
    onError: (e) => {
      toast.error(e.message);
      setSubmitting(false);
    },
  });

  const gradeMutation = trpc.lms.gradeAssignment.useMutation({
    onSuccess: () => {
      toast.success("Assignment graded successfully.");
      setPracticeView("list");
      refetchAssignments();
    },
    onError: (e) => toast.error(e.message),
  });

  // ─── Training handlers ──────────────────────────────────────────────────────
  const handleEnroll = (trackId: TrackId) => {
    enrollMutation.mutate({ trackId });
    setSelectedTrack(trackId);
    setTrainingView("curriculum");
  };

  const handleSelectTrack = (trackId: TrackId) => {
    setSelectedTrack(trackId);
    setTrainingView("curriculum");
  };

  const handleOpenModule = (moduleId: string) => {
    setSelectedModuleId(moduleId);
    setTrainingView("module");
    setQuizResult(null);
    setQuizAnswers({});
  };

  const handleStartQuiz = () => {
    setTrainingView("quiz");
    setQuizAnswers({});
    setQuizResult(null);
  };

  const handleSubmitQuiz = () => {
    if (!selectedTrack || !selectedModuleId) return;
    setQuizSubmitting(true);
    submitQuizMutation.mutate({
      trackId: selectedTrack,
      moduleId: selectedModuleId,
      answers: quizAnswers,
    });
  };

  const handleMarkComplete = () => {
    if (!selectedTrack || !selectedModuleId || !selectedModule) return;
    updateProgressMutation.mutate({
      trackId: selectedTrack,
      moduleId: selectedModuleId,
      weekNumber: selectedModule.weekNumber ?? 1,
      completed: true,
    });
  };

  // ─── Practice handlers ──────────────────────────────────────────────────────
  const handleSubmitAssignment = () => {
    if (!submissionText.trim()) {
      toast.error("Please write your submission before submitting.");
      return;
    }
    if (!selectedAssignment) return;
    setSubmitting(true);
    submitAssignmentMutation.mutate({
      trackId: practiceTrack,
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

  // ─── Derived progress data ──────────────────────────────────────────────────
  const progressData = progress?.progress ?? [];
  const enrollmentData = progress?.enrollments ?? [];
  const trackProgress = progressData.find((p: any) => p.trackId === selectedTrack);
  const completedModules = trackProgress?.completedModules ?? 0;
  const totalModules = trackProgress?.totalModules ?? 0;
  const progressPct = totalModules > 0 ? Math.round((completedModules / totalModules) * 100) : 0;

  // ─── TAB NAV ──────────────────────────────────────────────────────────────────
  const renderTabNav = () => (
    <div className="flex gap-1 p-1 rounded-xl border border-white/10 bg-white/5 mb-6 w-fit">
      <button
        onClick={() => setActiveTab("training")}
        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
          activeTab === "training"
            ? "bg-blue-600 text-foreground"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <GraduationCap className="w-4 h-4" />
        Training
      </button>
      <button
        onClick={() => setActiveTab("practice")}
        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
          activeTab === "practice"
            ? "bg-purple-600 text-foreground"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <FileText className="w-4 h-4" />
        Practice Assignments
        {pendingGrading && (pendingGrading as any[]).length > 0 && (
          <span className="ml-1 w-4 h-4 rounded-full bg-amber-500 text-foreground text-xs flex items-center justify-center font-bold">
            {(pendingGrading as any[]).length}
          </span>
        )}
      </button>
      <button
        onClick={() => setActiveTab("leaderboard")}
        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
          activeTab === "leaderboard"
            ? "bg-amber-600 text-foreground"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <Trophy className="w-4 h-4" />
        Leaderboard
      </button>
      {isAdmin && (
        <button
          onClick={() => setActiveTab("admin")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === "admin"
              ? "bg-emerald-600 text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          Admin Dashboard
        </button>
      )}
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // TRAINING TAB
  // ═══════════════════════════════════════════════════════════════════════════

  // ─── TRACK SELECTOR VIEW ─────────────────────────────────────────────────────
  if (activeTab === "training" && trainingView === "tracks") {
    return (
      <div className="min-h-[720px] p-4 sm:p-6 max-w-5xl mx-auto">
        {renderTabNav()}

        {/* Header */}
        <div className="mb-8 text-center">
          <div className="flex items-center justify-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-primary" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground">TriveraCore Training Academy</h1>
          </div>
          <p className="text-muted-foreground max-w-xl mx-auto text-sm sm:text-base">
            Intelligence operations training built from operational SOPs and working instructions.
            Choose the track that matches your experience level.
          </p>
        </div>

        {/* Progress summary if enrolled */}
        {enrollmentData && enrollmentData.length > 0 && (
          <div className="mb-6 p-4 rounded-xl border border-blue-500/20 bg-blue-500/5">
            <div className="flex items-center gap-2 mb-3">
              <BarChart2 className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-primary">Your Progress</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {enrollmentData.map((e: any) => {
                const info = TRACK_INFO[e.trackId as TrackId];
                if (!info) return null;
                const tp = progressData.find((p: any) => p.trackId === e.trackId);
                const completed = Number(tp?.completedModules ?? 0);
                const total = Number(tp?.totalModules ?? 0);
                const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
                return (
                  <button
                    key={e.trackId}
                    onClick={() => handleSelectTrack(e.trackId as TrackId)}
                    className="text-left p-3 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-colors"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-muted-foreground">{info.label}</span>
                      <span className="text-xs font-medium text-foreground">{pct}%</span>
                    </div>
                    <Progress value={pct} className="h-1.5" />
                    <p className="text-xs text-muted-foreground mt-1">{completed}/{total > 0 ? total : '—'} modules</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Track cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {(Object.entries(TRACK_INFO) as [TrackId, typeof TRACK_INFO[TrackId]][]).map(([trackId, info]) => {
            const enrolled = enrollmentData.find((e: any) => e.trackId === trackId) || progressData.find((p: any) => p.trackId === trackId);
            const pct = enrolled && enrolled.totalModules > 0
              ? Math.round((enrolled.completedModules / enrolled.totalModules) * 100)
              : 0;

            // Prerequisite check: 8-week and 12-week require 4-week completion
            const requiresPrereq = trackId === "8-week" || trackId === "12-week";
            const prereqCompleted = prereqStatus?.fourWeekCompleted ?? false;
            const prereqProgress = prereqStatus?.fourWeekProgress ?? 0;
            const prereqTotal = prereqStatus?.fourWeekTotal ?? 0;
            const isLocked = requiresPrereq && !prereqCompleted && !enrolled;

            return (
              <Card key={trackId} className={`border bg-card/50 transition-all ${
                isLocked ? 'border-white/5 opacity-75' : 'border-white/10 hover:border-white/20'
              }`}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="text-3xl mb-2">{info.icon}</div>
                    {isLocked && (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-amber-400/30 bg-amber-400/10">
                        <Lock className="w-3 h-3 text-amber-400" />
                        <span className="text-[10px] font-medium text-amber-400">LOCKED</span>
                      </div>
                    )}
                  </div>
                  <CardTitle className="text-lg text-foreground">{info.label}</CardTitle>
                  <Badge variant="outline" className={`w-fit text-xs ${info.color}`}>
                    {info.weeks} weeks
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-start gap-2">
                      <Users className="w-3.5 h-3.5 text-muted-foreground mt-0.5 shrink-0" />
                      <p className="text-xs text-muted-foreground">{info.audience}</p>
                    </div>
                  </div>

                  {enrolled && (
                    <div>
                      <div className="flex justify-between text-xs text-muted-foreground mb-1">
                        <span>Progress</span>
                        <span>{pct}%</span>
                      </div>
                      <Progress value={pct} className="h-1.5" />
                    </div>
                  )}

                  {/* Prerequisite notice for locked tracks */}
                  {isLocked && (
                    <div className="rounded-lg border border-amber-400/20 bg-amber-400/5 p-3">
                      <div className="flex items-center gap-2 mb-1.5">
                        <Lock className="w-3.5 h-3.5 text-amber-400" />
                        <span className="text-xs font-medium text-amber-400">Prerequisite Required</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Complete the <span className="text-foreground font-medium">4-Week Accelerated</span> track to unlock this course.
                      </p>
                      <div className="mt-2">
                        <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                          <span>4-Week Progress</span>
                          <span>{prereqProgress}/{prereqTotal} modules</span>
                        </div>
                        <Progress value={prereqTotal > 0 ? (prereqProgress / prereqTotal) * 100 : 0} className="h-1" />
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col gap-2">
                    {enrolled ? (
                      <Button
                        size="sm"
                        onClick={() => handleSelectTrack(trackId)}
                        className="w-full bg-blue-600 hover:bg-blue-700 text-foreground"
                      >
                        <Play className="w-3.5 h-3.5 mr-1.5" />
                        Continue Training
                      </Button>
                    ) : isLocked ? (
                      <Button
                        size="sm"
                        disabled
                        className="w-full opacity-50"
                      >
                        <Lock className="w-3.5 h-3.5 mr-1.5" />
                        Complete 4-Week Track First
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          onClick={() => handleEnroll(trackId)}
                          disabled={enrollMutation.isPending}
                          className="w-full bg-blue-600 hover:bg-blue-700 text-foreground"
                        >
                          <GraduationCap className="w-3.5 h-3.5 mr-1.5" />
                          Enrol & Start
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleSelectTrack(trackId)}
                          className="w-full"
                        >
                          <BookOpen className="w-3.5 h-3.5 mr-1.5" />
                          Preview
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* What you'll learn */}
        <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { icon: <Target className="w-4 h-4" />, label: "Intelligence Report Writing" },
            { icon: <Layers className="w-4 h-4" />, label: "OSINT Research Methods" },
            { icon: <Zap className="w-4 h-4" />, label: "GDPR & Compliance" },
            { icon: <Award className="w-4 h-4" />, label: "Quality Assurance" },
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-2 p-3 rounded-lg border border-white/10 bg-white/5">
              <div className="text-primary">{item.icon}</div>
              <span className="text-xs text-muted-foreground">{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ─── CURRICULUM VIEW ──────────────────────────────────────────────────────────
  if (activeTab === "training" && trainingView === "curriculum" && selectedTrack) {
    const info = TRACK_INFO[selectedTrack];
    return (
      <div className="min-h-[720px] p-4 sm:p-6 max-w-4xl mx-auto">
        {renderTabNav()}

        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="sm" onClick={() => setTrainingView("tracks")} className="text-muted-foreground">
            <ArrowLeft className="w-4 h-4 mr-1" /> All Tracks
          </Button>
          <div className="flex-1" />
          <Badge variant="outline" className={`text-xs ${info.color}`}>{info.label}</Badge>
        </div>

        {/* Progress bar */}
        {trackProgress && (
          <div className="mb-6 p-4 rounded-xl border border-white/10 bg-white/5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-foreground">Overall Progress</span>
              <span className="text-sm text-muted-foreground">{completedModules}/{totalModules} modules</span>
            </div>
            <Progress value={progressPct} className="h-2" />
            <p className="text-xs text-muted-foreground mt-1">{progressPct}% complete</p>
          </div>
        )}

        {curriculumLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-32 rounded-xl bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : curriculum ? (
          <div className="space-y-6">
            {curriculum.weeks.map((week: any) => (
              <div key={week.weekNumber}>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-7 h-7 rounded-full bg-blue-500/20 flex items-center justify-center text-xs font-bold text-primary">
                    {week.weekNumber}
                  </div>
                  <h2 className="text-sm font-semibold text-foreground">{week.title}</h2>
                </div>

                {week.modules.length === 0 ? (
                  <div className="ml-9 p-4 rounded-xl border border-white/10 bg-white/5 text-center">
                    <p className="text-sm text-muted-foreground">
                      Practice & consolidation week —{" "}
                      <button
                        onClick={() => setActiveTab("practice")}
                        className="text-purple-400 hover:text-purple-300 underline"
                      >
                        view practice assignments
                      </button>
                    </p>
                  </div>
                ) : (
                  <div className="ml-9 space-y-2">
                    {week.modules.map((mod: any) => {
                      const isComplete = mod.progress?.completed;
                      const quizPassed = mod.quizBest?.passed;
                      return (
                        <button
                          key={mod.id}
                          onClick={() => handleOpenModule(mod.id)}
                          className="w-full text-left p-4 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20 transition-all group"
                        >
                          <div className="flex items-start gap-3">
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${isComplete ? "bg-emerald-500/20" : "bg-white/10"}`}>
                              {isComplete ? (
                                <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <BookOpen className="w-3.5 h-3.5 text-muted-foreground" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                                  {mod.title}
                                </span>
                                {quizPassed && (
                                  <Badge variant="outline" className="text-xs text-emerald-400 border-emerald-400/30 bg-emerald-400/10">
                                    Quiz Passed
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center gap-3 mt-1">
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Clock className="w-3 h-3" /> {mod.estimatedMinutes} min
                                </span>
                                {mod.hasQuiz && (
                                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                                    <Target className="w-3 h-3" /> {mod.quizQuestionCount} quiz questions
                                  </span>
                                )}
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 text-muted-foreground">Curriculum not found.</div>
        )}
      </div>
    );
  }

  // ─── MODULE VIEW ──────────────────────────────────────────────────────────────
  if (activeTab === "training" && trainingView === "module" && selectedModuleId) {
    return (
      <div className="min-h-[720px] p-4 sm:p-6 max-w-3xl mx-auto">
        {renderTabNav()}

        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="sm" onClick={() => setTrainingView("curriculum")} className="text-muted-foreground">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Curriculum
          </Button>
        </div>

        {moduleLoading ? (
          <div className="space-y-4">
            <div className="h-8 w-2/3 rounded bg-white/5 animate-pulse" />
            <div className="h-4 w-1/3 rounded bg-white/5 animate-pulse" />
            <div className="h-64 rounded bg-white/5 animate-pulse" />
          </div>
        ) : selectedModule ? (
          <div className="space-y-6">
            {/* Module header */}
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-foreground mb-2">{selectedModule.title}</h1>
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {selectedModule.estimatedMinutes} minutes
                </span>
                {selectedModule.progress?.completed && (
                  <Badge variant="outline" className="text-xs text-emerald-400 border-emerald-400/30 bg-emerald-400/10">
                    <CheckCircle className="w-3 h-3 mr-1" /> Completed
                  </Badge>
                )}
              </div>
            </div>

            {/* Module video (if available) */}
            {selectedModule.videoUrl && (() => {
              const url = selectedModule.videoUrl!;
              // Detect YouTube URLs and convert to embed format
              const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{11})/);
              const embedUrl = ytMatch
                ? `https://www.youtube.com/embed/${ytMatch[1]}?rel=0&modestbranding=1`
                : null;
              return (
                <div className="rounded-xl overflow-hidden border border-white/10 bg-black">
                  <div className="flex items-center gap-2 px-4 py-2 bg-white/5 border-b border-white/10">
                    <Play className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium text-primary">Module Video</span>
                  </div>
                  {embedUrl ? (
                    <div className="relative w-full" style={{ paddingTop: '56.25%' }}>
                      <iframe
                        src={embedUrl}
                        title="Module Video"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="absolute inset-0 w-full h-full"
                      />
                    </div>
                  ) : (
                    <video
                      src={url}
                      controls
                      preload="metadata"
                      className="w-full max-h-[360px] object-contain"
                    >
                      Your browser does not support the video tag.
                    </video>
                  )}
                </div>
              );
            })()}
            {/* Module content */}
            <div className="prose prose-sm max-w-none p-5 rounded-xl border border-white/10 bg-white/5">
              <Streamdown>{selectedModule.content}</Streamdown>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3">
              {selectedModule.hasQuiz && (
                <Button
                  onClick={handleStartQuiz}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-foreground"
                >
                  <Target className="w-4 h-4 mr-2" />
                  Take Knowledge Check ({selectedModule.quizQuestionCount} questions)
                </Button>
              )}
              {!selectedModule.progress?.completed && (
                <Button
                  variant="outline"
                  onClick={handleMarkComplete}
                  disabled={updateProgressMutation.isPending}
                  className="flex-1"
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Mark as Complete
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="text-center py-12 text-muted-foreground">Module not found.</div>
        )}
      </div>
    );
  }

  // ─── QUIZ VIEW ────────────────────────────────────────────────────────────────
  if (activeTab === "training" && trainingView === "quiz" && selectedModuleId) {
    return (
      <div className="min-h-[720px] p-4 sm:p-6 max-w-2xl mx-auto">
        {renderTabNav()}

        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="sm" onClick={() => setTrainingView("module")} className="text-muted-foreground">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Module
          </Button>
        </div>

        {quizResult ? (
          // Quiz results
          <div className="space-y-6">
            <div className={`p-6 rounded-xl border text-center ${quizResult.passed ? "border-emerald-500/30 bg-emerald-500/10" : "border-red-500/30 bg-red-500/10"}`}>
              <div className="text-4xl mb-3">{quizResult.passed ? "🎉" : "📚"}</div>
              <h2 className="text-2xl font-bold text-foreground mb-1">{quizResult.score}%</h2>
              <p className={`text-sm font-medium ${quizResult.passed ? "text-emerald-400" : "text-red-400"}`}>
                {quizResult.passed ? "Passed!" : "Not passed — review the module and try again"}
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                {quizResult.correct}/{quizResult.total} correct · Attempt #{quizResult.attemptNumber}
              </p>
            </div>

            {/* Per-question results */}
            <div className="space-y-3">
              {quiz?.questions.map((q: any, i: number) => {
                const result = quizResult.results?.[q.id];
                return (
                  <div key={q.id} className={`p-4 rounded-xl border ${result?.correct ? "border-emerald-500/20 bg-emerald-500/5" : "border-red-500/20 bg-red-500/5"}`}>
                    <div className="flex items-start gap-2">
                      <span className={`text-sm ${result?.correct ? "text-emerald-400" : "text-red-400"}`}>
                        {result?.correct ? "✓" : "✗"}
                      </span>
                      <div>
                        <p className="text-sm text-foreground">{i + 1}. {q.question}</p>
                        {!result?.correct && result?.correctIndex !== undefined && (
                          <p className="text-xs text-emerald-400 mt-1">
                            Correct answer: {q.options[result.correctIndex]}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-3">
              {!quizResult.passed && (
                <Button
                  variant="outline"
                  onClick={() => { setQuizResult(null); setQuizAnswers({}); }}
                  className="flex-1"
                >
                  <RotateCcw className="w-4 h-4 mr-2" /> Retry Quiz
                </Button>
              )}
              <Button
                onClick={() => setTrainingView("module")}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-foreground"
              >
                {quizResult.passed ? <><Award className="w-4 h-4 mr-2" /> Continue</> : <><ChevronLeft className="w-4 h-4 mr-2" /> Review Module</>}
              </Button>
            </div>
          </div>
        ) : (
          // Quiz questions
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-foreground mb-1">Knowledge Check</h2>
              <p className="text-sm text-muted-foreground">
                {quiz?.questions.length} questions · 70% to pass
              </p>
            </div>

            {quiz?.questions.map((q: any, i: number) => (
              <div key={q.id} className="p-5 rounded-xl border border-white/10 bg-white/5">
                <p className="text-sm font-medium text-foreground mb-4">
                  {i + 1}. {q.question}
                </p>
                <div className="space-y-2">
                  {q.options.map((option: string, oi: number) => (
                    <button
                      key={oi}
                      onClick={() => setQuizAnswers(prev => ({ ...prev, [q.id]: option }))}
                      className={`w-full text-left p-3 rounded-lg border text-sm transition-all ${
                        quizAnswers[q.id] === option
                          ? "border-blue-500 bg-blue-500/20 text-foreground"
                          : "border-white/10 bg-white/5 text-muted-foreground hover:border-white/20 hover:text-foreground"
                      }`}
                    >
                      <span className="font-medium mr-2">{String.fromCharCode(65 + oi)}.</span>
                      {option}
                    </button>
                  ))}
                </div>
              </div>
            ))}

            {quiz && (
              <Button
                onClick={handleSubmitQuiz}
                disabled={quizSubmitting || Object.keys(quizAnswers).length < (quiz?.questions?.length ?? 0)}
                className="w-full bg-blue-600 hover:bg-blue-700 text-foreground"
              >
                {quizSubmitting ? "Submitting..." : `Submit Answers (${Object.keys(quizAnswers).length}/${quiz?.questions?.length ?? 0} answered)`}
              </Button>
            )}
          </div>
        )}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PRACTICE ASSIGNMENTS TAB
  // ═══════════════════════════════════════════════════════════════════════════

  // ─── PRACTICE LIST VIEW ───────────────────────────────────────────────────────
  if (activeTab === "practice" && practiceView === "list") {
    return (
      <div className="min-h-[720px] p-4 sm:p-6 max-w-4xl mx-auto">
        {renderTabNav()}

        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-9 h-9 rounded-xl bg-purple-500/20 flex items-center justify-center">
            <FileText className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Practice Assignments</h1>
            <p className="text-xs text-muted-foreground">Simulated intelligence cases for hands-on learning</p>
          </div>
        </div>

        {/* Pending grading alert for managers/trainers */}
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
                setPracticeView("grading");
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
              onClick={() => setPracticeTrack(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                practiceTrack === id
                  ? "border-purple-500 bg-purple-500/20 text-purple-300"
                  : "border-white/10 bg-white/5 text-muted-foreground hover:border-white/20 hover:text-foreground"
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
              { label: "Total", value: (assignments as any[]).length, icon: <BookOpen className="w-4 h-4" />, color: "text-primary" },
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
                <div className="text-lg font-bold text-foreground">{stat.value}</div>
                <div className="text-xs text-muted-foreground">{stat.label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Assignment list */}
        {assignmentsLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-24 rounded-xl bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : assignments && (assignments as any[]).length > 0 ? (
          <div className="space-y-3">
            {(assignments as any[]).map((assignment: any) => {
              const statusCfg = ASSIGNMENT_STATUS_CONFIG[assignment.status] ?? ASSIGNMENT_STATUS_CONFIG.pending;
              return (
                <button
                  key={assignment.id}
                  onClick={() => {
                    setSelectedAssignment(assignment);
                    setSubmissionText(assignment.submissionText ?? "");
                    setPracticeView("detail");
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
                          <p className="text-sm font-medium text-foreground group-hover:text-purple-300 transition-colors">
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
                    <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors shrink-0 mt-1" />
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-12">
            <FileText className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground text-sm">No assignments found for this track.</p>
            <p className="text-xs text-muted-foreground mt-1">Enrol in a training track to unlock practice assignments.</p>
          </div>
        )}
      </div>
    );
  }

  // ─── PRACTICE DETAIL VIEW ─────────────────────────────────────────────────────
  if (activeTab === "practice" && practiceView === "detail" && selectedAssignment) {
    const statusCfg = ASSIGNMENT_STATUS_CONFIG[selectedAssignment.status] ?? ASSIGNMENT_STATUS_CONFIG.pending;
    return (
      <div className="min-h-[720px] p-4 sm:p-6 max-w-3xl mx-auto">
        {renderTabNav()}

        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="sm" onClick={() => setPracticeView("list")} className="text-muted-foreground">
            <ArrowLeft className="w-4 h-4 mr-1" /> All Assignments
          </Button>
          <Badge variant="outline" className={`ml-auto text-xs flex items-center gap-1 ${statusCfg.color}`}>
            {statusCfg.icon} {statusCfg.label}
          </Badge>
        </div>

        <div className="space-y-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground mb-1">{selectedAssignment.title}</h1>
            <p className="text-xs text-muted-foreground">Week {selectedAssignment.weekNumber} · {practiceTrack}</p>
          </div>

          {/* Brief */}
          <div className="p-5 rounded-xl border border-white/10 bg-white/5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Assignment Brief</h3>
            <div className="prose prose-sm max-w-none">
              <Streamdown>{selectedAssignment.brief}</Streamdown>
            </div>
          </div>

          {/* Grading rubric */}
          {selectedAssignment.gradingRubric && (
            <div className="p-5 rounded-xl border border-purple-500/20 bg-purple-500/5">
              <h3 className="text-xs font-semibold text-purple-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                <Target className="w-3.5 h-3.5" /> Grading Rubric
              </h3>
              <div className="prose prose-sm max-w-none">
                <Streamdown>{selectedAssignment.gradingRubric}</Streamdown>
              </div>
            </div>
          )}

          {/* Score if graded */}
          {selectedAssignment.score != null && (
            <div className={`p-4 rounded-xl border text-center ${selectedAssignment.passed ? "border-emerald-500/30 bg-emerald-500/10" : "border-red-500/30 bg-red-500/10"}`}>
              <div className="text-3xl font-bold text-foreground mb-1">{selectedAssignment.score}%</div>
              <p className={`text-sm ${selectedAssignment.passed ? "text-emerald-400" : "text-red-400"}`}>
                {selectedAssignment.passed ? "Passed" : "Not passed"}
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            {(selectedAssignment.status === "pending" || selectedAssignment.status === "needs_revision") && (
              <Button
                onClick={() => setPracticeView("submit")}
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-foreground"
              >
                <Send className="w-4 h-4 mr-2" />
                {selectedAssignment.status === "needs_revision" ? "Revise & Resubmit" : "Write Submission"}
              </Button>
            )}
            {(selectedAssignment.status === "submitted" || selectedAssignment.status === "graded") && (
              <Button
                variant="outline"
                onClick={() => setPracticeView("feedback")}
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

  // ─── PRACTICE SUBMIT VIEW ─────────────────────────────────────────────────────
  if (activeTab === "practice" && practiceView === "submit" && selectedAssignment) {
    return (
      <div className="min-h-[720px] p-4 sm:p-6 max-w-3xl mx-auto">
        {renderTabNav()}

        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="sm" onClick={() => setPracticeView("detail")} className="text-muted-foreground">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Brief
          </Button>
        </div>

        <div className="space-y-6">
          <div>
            <h1 className="text-xl font-bold text-foreground mb-1">{selectedAssignment.title}</h1>
            <p className="text-xs text-muted-foreground">Write your intelligence report or analysis below</p>
          </div>

          {/* Brief reminder */}
          <div className="p-4 rounded-xl border border-white/10 bg-white/5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Brief</h3>
            <p className="text-sm text-muted-foreground line-clamp-4">{selectedAssignment.brief}</p>
          </div>

          {/* Writing tips */}
          <div className="p-4 rounded-xl border border-purple-500/20 bg-purple-500/5">
            <h3 className="text-xs font-semibold text-purple-400 uppercase tracking-wider mb-2">Writing Tips</h3>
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
              className="min-h-[400px] font-mono text-sm bg-white/5 border-white/10 text-foreground placeholder:text-muted-foreground resize-y"
            />
            <p className="text-xs text-muted-foreground mt-1 text-right">
              {submissionText.length} characters · {submissionText.split(/\s+/).filter(Boolean).length} words
            </p>
          </div>

          <Button
            onClick={handleSubmitAssignment}
            disabled={submitting || !submissionText.trim()}
            className="w-full bg-purple-600 hover:bg-purple-700 text-foreground"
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

  // ─── PRACTICE FEEDBACK VIEW ───────────────────────────────────────────────────
  if (activeTab === "practice" && practiceView === "feedback" && selectedAssignment) {
    return (
      <div className="min-h-[720px] p-4 sm:p-6 max-w-3xl mx-auto">
        {renderTabNav()}

        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="sm" onClick={() => setPracticeView("detail")} className="text-muted-foreground">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Assignment
          </Button>
        </div>

        <div className="space-y-6">
          <div>
            <h1 className="text-xl font-bold text-foreground mb-1">Feedback — {selectedAssignment.title}</h1>
          </div>

          {/* Score */}
          {selectedAssignment.score != null && (
            <div className={`p-5 rounded-xl border text-center ${selectedAssignment.passed ? "border-emerald-500/30 bg-emerald-500/10" : "border-red-500/30 bg-red-500/10"}`}>
              <Award className={`w-8 h-8 mx-auto mb-2 ${selectedAssignment.passed ? "text-emerald-400" : "text-red-400"}`} />
              <div className="text-3xl font-bold text-foreground mb-1">{selectedAssignment.score}%</div>
              <p className={`text-sm font-medium ${selectedAssignment.passed ? "text-emerald-400" : "text-red-400"}`}>
                {selectedAssignment.passed ? "Passed" : "Needs Revision"}
              </p>
            </div>
          )}

          {/* Your submission */}
          <div className="p-5 rounded-xl border border-white/10 bg-white/5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Your Submission</h3>
            <div className="prose prose-sm max-w-none">
              <Streamdown>{selectedAssignment.submissionText ?? "No submission found."}</Streamdown>
            </div>
          </div>

          {/* AI Feedback */}
          {feedbackLoading ? (
            <div className="p-5 rounded-xl border border-white/10 bg-white/5 flex items-center gap-3">
              <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
              <p className="text-sm text-muted-foreground">Loading feedback...</p>
            </div>
          ) : assignmentFeedback ? (
            <div className="space-y-4">
              {(assignmentFeedback as any).aiFeedback && (
                <div className="p-5 rounded-xl border border-purple-500/20 bg-purple-500/5">
                  <h3 className="text-xs font-semibold text-purple-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Target className="w-3.5 h-3.5" /> AI Assessment
                  </h3>
                  <div className="prose prose-sm max-w-none">
                    <Streamdown>{(assignmentFeedback as any).aiFeedback}</Streamdown>
                  </div>
                </div>
              )}
              {(assignmentFeedback as any).trainerNotes && (
                <div className="p-5 rounded-xl border border-blue-500/20 bg-blue-500/5">
                  <h3 className="text-xs font-semibold text-primary uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Users className="w-3.5 h-3.5" /> Trainer Notes
                  </h3>
                  <p className="text-sm text-foreground">{(assignmentFeedback as any).trainerNotes}</p>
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

  // ─── PRACTICE GRADING VIEW (trainer/manager) ──────────────────────────────────
  if (activeTab === "practice" && practiceView === "grading" && selectedAssignment) {
    return (
      <div className="min-h-[720px] p-4 sm:p-6 max-w-3xl mx-auto">
        {renderTabNav()}

        <div className="flex items-center gap-3 mb-6">
          <Button variant="ghost" size="sm" onClick={() => setPracticeView("list")} className="text-muted-foreground">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <Badge variant="outline" className="text-xs text-amber-400 border-amber-400/30 bg-amber-400/10">
            Trainer Review
          </Badge>
        </div>

        <div className="space-y-6">
          <div>
            <h1 className="text-xl font-bold text-foreground mb-1">Grade: {selectedAssignment.title}</h1>
            <p className="text-xs text-muted-foreground">Submitted by {selectedAssignment.userName ?? "Trainee"}</p>
          </div>

          {/* Submission */}
          <div className="p-5 rounded-xl border border-white/10 bg-white/5">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Submission</h3>
            <div className="prose prose-sm max-w-none">
              <Streamdown>{selectedAssignment.submissionText ?? "No submission."}</Streamdown>
            </div>
          </div>

          {/* Rubric */}
          {selectedAssignment.gradingRubric && (
            <div className="p-4 rounded-xl border border-purple-500/20 bg-purple-500/5">
              <h3 className="text-xs font-semibold text-purple-400 uppercase tracking-wider mb-2">Rubric</h3>
              <div className="prose prose-sm max-w-none">
                <Streamdown>{selectedAssignment.gradingRubric}</Streamdown>
              </div>
            </div>
          )}

          {/* Grading form */}
          <div className="p-5 rounded-xl border border-white/10 bg-white/5 space-y-4">
            <h3 className="text-sm font-semibold text-foreground">Your Assessment</h3>
            <div>
              <label className="text-xs text-muted-foreground block mb-2">Score: {gradeScore}%</label>
              <input
                type="range"
                min={0}
                max={100}
                value={gradeScore}
                onChange={(e) => setGradeScore(Number(e.target.value))}
                className="w-full accent-purple-500"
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
                className="min-h-[120px] bg-white/5 border-white/10 text-foreground placeholder:text-muted-foreground text-sm"
              />
            </div>
            <Button
              onClick={handleGrade}
              disabled={gradeMutation.isPending}
              className="w-full bg-purple-600 hover:bg-purple-700 text-foreground"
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

  // ═══════════════════════════════════════════════════════════════════════════
  // LEADERBOARD TAB
  // ═══════════════════════════════════════════════════════════════════════════
  if (activeTab === "leaderboard") {
    return (
      <div className="min-h-[720px] p-4 sm:p-6 max-w-5xl mx-auto">
        {renderTabNav()}

        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/20">
              <Trophy className="w-6 h-6 text-amber-400" />
            </div>
            Training Leaderboard
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Top learners ranked by modules completed, quiz scores, and certificates earned
          </p>
        </div>

        <LeaderboardWidget />
      </div>
    );
  }

    // ═══════════════════════════════════════════════════════════════════════════
  // ADMIN DASHBOARD TAB
  // ═══════════════════════════════════════════════════════════════════════════
  if (activeTab === "admin" && isAdmin) {
    const d = adminDashboard;
    const totalEnrollments = d?.enrollmentStats?.reduce((s: number, r: any) => s + r.totalEnrollments, 0) ?? 0;
    const totalPending = d?.gradingQueue?.reduce((s: number, r: any) => s + r.pendingGrading, 0) ?? 0;
    const overallAvgScore = d?.quizStats?.length
      ? Math.round(d.quizStats.reduce((s: number, r: any) => s + r.avgScore, 0) / d.quizStats.length)
      : 0;

    return (
      <div className="min-h-[720px] p-4 sm:p-6 max-w-6xl mx-auto">
        {renderTabNav()}

        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/20">
              <ShieldCheck className="w-6 h-6 text-emerald-400" />
            </div>
            Training Admin Dashboard
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Enrollment rates, quiz performance, grading queue, and time-to-completion metrics
          </p>
        </div>

        {adminLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
                  <Users className="w-3.5 h-3.5" /> Total Enrollments
                </div>
                <div className="text-2xl font-bold text-foreground">{totalEnrollments}</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
                  <Activity className="w-3.5 h-3.5" /> Active Learners
                </div>
                <div className="text-2xl font-bold text-foreground">{d?.totalUniqueLearners ?? 0}</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
                  <TrendingUp className="w-3.5 h-3.5" /> Avg Quiz Score
                </div>
                <div className="text-2xl font-bold text-foreground">{overallAvgScore}%</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
                  <ClipboardList className="w-3.5 h-3.5" /> Pending Grades
                </div>
                <div className="text-2xl font-bold text-foreground">
                  {totalPending > 0 ? (
                    <span className="text-amber-400">{totalPending}</span>
                  ) : (
                    <span className="text-emerald-400">0</span>
                  )}
                </div>
              </div>
            </div>

            {/* Per-Track Breakdown Table */}
            <div className="rounded-xl border border-white/10 bg-white/5 overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10">
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-emerald-400" />
                  Per-Track Metrics
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-muted-foreground text-xs border-b border-white/10">
                      <th className="text-left px-4 py-2">Track</th>
                      <th className="text-center px-3 py-2">Enrolled</th>
                      <th className="text-center px-3 py-2">Completed</th>
                      <th className="text-center px-3 py-2">Completion %</th>
                      <th className="text-center px-3 py-2">Avg Quiz</th>
                      <th className="text-center px-3 py-2">Pass Rate</th>
                      <th className="text-center px-3 py-2">Pending Grades</th>
                      <th className="text-center px-3 py-2">Avg Days</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(["4-week", "8-week", "12-week", "gdpr"] as TrackId[]).map(trackId => {
                      const info = TRACK_INFO[trackId];
                      const enrollment = d?.enrollmentStats?.find((e: any) => e.trackId === trackId);
                      const quiz = d?.quizStats?.find((q: any) => q.trackId === trackId);
                      const grading = d?.gradingQueue?.find((g: any) => g.trackId === trackId);
                      const completion = d?.completionMetrics?.find((c: any) => c.trackId === trackId);

                      return (
                        <tr key={trackId} className="border-b border-white/5 hover:bg-white/5">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className="text-lg">{info?.icon}</span>
                              <span className="font-medium text-foreground">{info?.label ?? trackId}</span>
                            </div>
                          </td>
                          <td className="text-center px-3 py-3 text-foreground">{enrollment?.totalEnrollments ?? 0}</td>
                          <td className="text-center px-3 py-3 text-foreground">{enrollment?.completedEnrollments ?? 0}</td>
                          <td className="text-center px-3 py-3">
                            <span className={`font-medium ${
                              (enrollment?.completionRate ?? 0) >= 50 ? 'text-emerald-400' : 'text-amber-400'
                            }`}>
                              {enrollment?.completionRate ?? 0}%
                            </span>
                          </td>
                          <td className="text-center px-3 py-3">
                            <span className={`font-medium ${
                              (quiz?.avgScore ?? 0) >= 70 ? 'text-emerald-400' : 'text-amber-400'
                            }`}>
                              {quiz?.avgScore ?? '-'}%
                            </span>
                          </td>
                          <td className="text-center px-3 py-3">
                            <span className={`font-medium ${
                              (quiz?.passRate ?? 0) >= 70 ? 'text-emerald-400' : 'text-amber-400'
                            }`}>
                              {quiz?.passRate ?? '-'}%
                            </span>
                          </td>
                          <td className="text-center px-3 py-3">
                            {(grading?.pendingGrading ?? 0) > 0 ? (
                              <Badge variant="outline" className="text-amber-400 border-amber-400/30 bg-amber-400/10">
                                {grading?.pendingGrading}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">0</span>
                            )}
                          </td>
                          <td className="text-center px-3 py-3 text-foreground">
                            {completion?.avgDaysToComplete != null ? `${completion.avgDaysToComplete}d` : '-'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Grading Queue Summary */}
            {totalPending > 0 && (
              <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-4">
                <div className="flex items-center gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-400" />
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {totalPending} assignment{totalPending !== 1 ? 's' : ''} awaiting grading
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Switch to the Practice Assignments tab to review and grade submissions
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="ml-auto border-amber-400/30 text-amber-400 hover:bg-amber-400/10"
                    onClick={() => setActiveTab("practice")}
                  >
                    Review Now
                  </Button>
                </div>
              </div>
            )}

            {/* Enrollment Trend */}
            {d?.enrollmentTrend && d.enrollmentTrend.length > 0 && (
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-3">
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                  Enrollment Trend (Last 12 Weeks)
                </h2>
                <div className="flex items-end gap-2 h-32">
                  {d.enrollmentTrend.map((week: any, i: number) => {
                    const maxVal = Math.max(...d.enrollmentTrend.map((w: any) => w.enrollments));
                    const heightPct = maxVal > 0 ? (week.enrollments / maxVal) * 100 : 0;
                    return (
                      <div key={i} className="flex-1 flex flex-col items-center gap-1">
                        <span className="text-xs text-muted-foreground">{week.enrollments}</span>
                        <div
                          className="w-full rounded-t bg-emerald-500/60 min-h-[4px]"
                          style={{ height: `${Math.max(heightPct, 4)}%` }}
                        />
                        <span className="text-[10px] text-muted-foreground truncate w-full text-center">
                          {week.weekStart?.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Recent Activity */}
            {d?.recentActivity && d.recentActivity.length > 0 && (
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-3">
                  <Activity className="w-4 h-4 text-emerald-400" />
                  Recent Activity
                </h2>
                <div className="space-y-2">
                  {d.recentActivity.map((event: any, i: number) => (
                    <div key={i} className="flex items-center gap-3 text-sm">
                      <span className="text-lg">
                        {event.type === 'enrollment' ? '📝' : '📝'}
                      </span>
                      <span className="text-muted-foreground">
                        {event.type === 'enrollment' ? 'New enrollment in' : 'Quiz completed in'}{' '}
                        <span className="text-foreground font-medium">
                          {TRACK_INFO[event.trackId as TrackId]?.label ?? event.trackId}
                        </span>
                        {event.detail && <span className="text-primary ml-1">({event.detail})</span>}
                      </span>
                      <span className="text-xs text-muted-foreground ml-auto">
                        {new Date(event.timestamp).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ─── Certificate Completion Modal ────────────────────────────────────────
  return (
    <>
      {certModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(8px)' }}
          onClick={() => setCertModal(null)}
        >
          <div
            className="relative max-w-md w-full rounded-2xl p-8 text-center"
            style={{ background: 'linear-gradient(160deg,#0d1929 0%,#060a12 100%)', border: '1px solid rgba(30,144,255,0.3)', boxShadow: '0 0 60px rgba(30,144,255,0.2)' }}
            onClick={e => e.stopPropagation()}
          >
            {/* Confetti-like top bar */}
            <div className="absolute top-0 left-0 right-0 h-1 rounded-t-2xl" style={{ background: 'linear-gradient(90deg,#1e90ff,#60a5fa,#1e90ff)' }} />
            <div className="text-5xl mb-4">🎓</div>
            <h2 className="text-2xl font-bold text-foreground mb-2">Track Complete!</h2>
            <p className="text-sm text-muted-foreground mb-4">
              You've completed the <span className="text-primary font-semibold">{certModal.trackTitle}</span>.
              Your certificate has been issued and emailed to you.
            </p>
            <div className="rounded-lg px-4 py-3 mb-4" style={{ background: 'rgba(30,144,255,0.1)', border: '1px solid rgba(30,144,255,0.2)' }}>
              <p className="text-xs text-muted-foreground mb-1">Certificate ID</p>
              <p className="text-sm font-mono text-primary font-bold">{certModal.certId}</p>
            </div>
            {/* Shareable verification link */}
            <div className="rounded-lg px-4 py-3 mb-6" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <p className="text-xs text-muted-foreground mb-2">Share verification link</p>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={`${window.location.origin}/verify-certificate/${certModal.certId}`}
                  className="flex-1 text-xs font-mono bg-transparent text-muted-foreground border-0 outline-none truncate"
                />
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/verify-certificate/${certModal.certId}`);
                    toast.success('Verification link copied!');
                  }}
                  className="shrink-0 text-xs px-2 py-1 rounded text-primary hover:text-primary transition-colors"
                  style={{ background: 'rgba(30,144,255,0.15)', border: '1px solid rgba(30,144,255,0.3)' }}
                >
                  Copy
                </button>
              </div>
            </div>
            <div className="flex gap-3 justify-center">
              <Button
                onClick={handleDownloadCert}
                disabled={certDownloading}
                className="gap-2"
                style={{ background: '#1e90ff', color: '#fff' }}
              >
                {certDownloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4" />}
                Download Certificate
              </Button>
              <Button variant="outline" onClick={() => setCertModal(null)} className="border-white/20">
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}


// ═══════════════════════════════════════════════════════════════════════════
// LEADERBOARD WIDGET COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

function LeaderboardWidget() {
  const { data: leaderboard, isLoading } = trpc.lms.getLeaderboard.useQuery(undefined, {
    staleTime: STALE_STATIC,
  });
  const [expandedUser, setExpandedUser] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!leaderboard || leaderboard.length === 0) {
    return (
      <div className="text-center py-16 rounded-xl border border-white/10 bg-white/5">
        <Trophy className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-50" />
        <h3 className="text-lg font-semibold text-foreground mb-1">No Learners Yet</h3>
        <p className="text-sm text-muted-foreground">
          Enrol in a training track to appear on the leaderboard
        </p>
      </div>
    );
  }

  const rankIcon = (rank: number) => {
    if (rank === 1) return <Crown className="w-5 h-5 text-amber-400" />;
    if (rank === 2) return <Medal className="w-5 h-5 text-gray-300" />;
    if (rank === 3) return <Medal className="w-5 h-5 text-amber-600" />;
    return <span className="text-sm font-mono text-muted-foreground w-5 text-center">{rank}</span>;
  };

  const rankBg = (rank: number) => {
    if (rank === 1) return "bg-gradient-to-r from-amber-500/15 to-amber-500/5 border-amber-500/30";
    if (rank === 2) return "bg-gradient-to-r from-gray-400/10 to-gray-400/5 border-gray-400/20";
    if (rank === 3) return "bg-gradient-to-r from-amber-700/10 to-amber-700/5 border-amber-700/20";
    return "bg-white/5 border-white/10";
  };

  return (
    <div className="space-y-3">
      {/* Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="rounded-xl p-4 border border-white/10 bg-white/5 text-center">
          <div className="text-2xl font-bold text-foreground">{leaderboard.length}</div>
          <div className="text-xs text-muted-foreground mt-1">Active Learners</div>
        </div>
        <div className="rounded-xl p-4 border border-white/10 bg-white/5 text-center">
          <div className="text-2xl font-bold text-blue-400">
            {leaderboard.reduce((sum: number, l: any) => sum + l.completedModules, 0)}
          </div>
          <div className="text-xs text-muted-foreground mt-1">Modules Completed</div>
        </div>
        <div className="rounded-xl p-4 border border-white/10 bg-white/5 text-center">
          <div className="text-2xl font-bold text-amber-400">
            {leaderboard.reduce((sum: number, l: any) => sum + l.perfectScores, 0)}
          </div>
          <div className="text-xs text-muted-foreground mt-1">Perfect Scores</div>
        </div>
        <div className="rounded-xl p-4 border border-white/10 bg-white/5 text-center">
          <div className="text-2xl font-bold text-emerald-400">
            {leaderboard.reduce((sum: number, l: any) => sum + l.certificatesEarned, 0)}
          </div>
          <div className="text-xs text-muted-foreground mt-1">Certificates Earned</div>
        </div>
      </div>

      {/* Leaderboard Table */}
      {leaderboard.map((entry: any) => (
        <div key={entry.userId}>
          <button
            onClick={() => setExpandedUser(expandedUser === entry.userId ? null : entry.userId)}
            className={`w-full rounded-xl border p-4 transition-all hover:border-white/20 ${rankBg(entry.rank)}`}
          >
            <div className="flex items-center gap-4">
              {/* Rank */}
              <div className="flex items-center justify-center w-8">
                {rankIcon(entry.rank)}
              </div>

              {/* User Info */}
              <div className="flex-1 text-left">
                <div className="font-semibold text-foreground text-sm">
                  {entry.userName}
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {entry.tracksEnrolled} track{entry.tracksEnrolled !== 1 ? "s" : ""} enrolled
                </div>
              </div>

              {/* Stats */}
              <div className="hidden sm:flex items-center gap-6 text-xs">
                <div className="text-center">
                  <div className="font-bold text-blue-400 text-sm">{entry.completedModules}</div>
                  <div className="text-muted-foreground">Modules</div>
                </div>
                <div className="text-center">
                  <div className="font-bold text-amber-400 text-sm">{entry.perfectScores}</div>
                  <div className="text-muted-foreground">Perfect</div>
                </div>
                <div className="text-center">
                  <div className="font-bold text-emerald-400 text-sm">{entry.certificatesEarned}</div>
                  <div className="text-muted-foreground">Certs</div>
                </div>
              </div>

              {/* Badges */}
              <div className="flex gap-1 flex-wrap max-w-[120px] justify-end">
                {entry.badges.slice(0, 4).map((badge: any) => (
                  <span
                    key={badge.id}
                    title={`${badge.label}: ${badge.description}`}
                    className="text-base cursor-help"
                  >
                    {badge.icon}
                  </span>
                ))}
                {entry.badges.length > 4 && (
                  <span className="text-xs text-muted-foreground">+{entry.badges.length - 4}</span>
                )}
              </div>

              <ChevronRight
                className={`w-4 h-4 text-muted-foreground transition-transform ${
                  expandedUser === entry.userId ? "rotate-90" : ""
                }`}
              />
            </div>

            {/* Mobile Stats */}
            <div className="flex sm:hidden items-center gap-4 mt-3 pt-3 border-t border-white/10 text-xs">
              <div className="text-center flex-1">
                <div className="font-bold text-blue-400">{entry.completedModules}</div>
                <div className="text-muted-foreground">Modules</div>
              </div>
              <div className="text-center flex-1">
                <div className="font-bold text-amber-400">{entry.perfectScores}</div>
                <div className="text-muted-foreground">Perfect</div>
              </div>
              <div className="text-center flex-1">
                <div className="font-bold text-emerald-400">{entry.certificatesEarned}</div>
                <div className="text-muted-foreground">Certs</div>
              </div>
            </div>
          </button>

          {/* Expanded Track Breakdown */}
          {expandedUser === entry.userId && entry.tracks.length > 0 && (
            <div className="ml-12 mt-2 mb-3 space-y-2">
              {entry.tracks.map((track: any) => (
                <div
                  key={track.trackId}
                  className="flex items-center gap-3 rounded-lg p-3 border border-white/10 bg-white/5 text-sm"
                >
                  <div
                    className="w-2 h-2 rounded-full"
                    style={{
                      backgroundColor:
                        track.trackId === "4-week" ? "#3b82f6" :
                        track.trackId === "8-week" ? "#10b981" :
                        track.trackId === "12-week" ? "#f59e0b" :
                        track.trackId === "gdpr" ? "#8b5cf6" : "#6b7280",
                    }}
                  />
                  <span className="font-medium text-foreground flex-1">
                    {TRACK_LABELS[track.trackId as TrackId] || track.trackId}
                  </span>
                  <Badge
                    variant={track.status === "completed" ? "default" : "outline"}
                    className={
                      track.status === "completed"
                        ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                        : "border-white/20 text-muted-foreground"
                    }
                  >
                    {track.status === "completed" ? "Completed" : "In Progress"}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {track.completedModules} modules
                  </span>
                  {track.perfectScores > 0 && (
                    <span className="text-xs text-amber-400">
                      {track.perfectScores} perfect
                    </span>
                  )}
                </div>
              ))}

              {/* All Badges */}
              {entry.badges.length > 0 && (
                <div className="rounded-lg p-3 border border-white/10 bg-white/5">
                  <div className="text-xs font-semibold text-muted-foreground mb-2">Badges Earned</div>
                  <div className="flex flex-wrap gap-2">
                    {entry.badges.map((badge: any) => (
                      <span
                        key={badge.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border border-white/10 bg-white/5"
                        title={badge.description}
                      >
                        <span>{badge.icon}</span>
                        <span className="text-foreground font-medium">{badge.label}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
