import { useState, useMemo, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  ClipboardCheck, Plus, Pencil, Trash2, Play, BarChart3,
  CheckCircle2, XCircle, Clock, Award, ChevronDown, ChevronRight,
  BookOpen, Wrench, Shield, Target, RotateCcw, Search, Users,
  TrendingUp, Archive, ArchiveRestore
} from "lucide-react";

const CATEGORIES = [
  { value: "sop_knowledge", label: "SOP Knowledge", icon: BookOpen, color: "text-blue-400" },
  { value: "tool_proficiency", label: "Tool Proficiency", icon: Wrench, color: "text-amber-400" },
  { value: "process_compliance", label: "Process Compliance", icon: Shield, color: "text-emerald-400" },
  { value: "scenario_based", label: "Scenario Based", icon: Target, color: "text-purple-400" },
] as const;

type Question = {
  id: number;
  question: string;
  type: "multiple_choice" | "true_false" | "short_answer";
  options?: string[];
  correctAnswer: string;
  explanation?: string;
  points: number;
};

type View = "list" | "create" | "edit" | "take" | "results" | "traineeProgress";
type Tab = "quizzes" | "trainees";

export default function TrainingQuizzes() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [view, setView] = useState<View>("list");
  const [tab, setTab] = useState<Tab>("quizzes");
  const [selectedQuizId, setSelectedQuizId] = useState<number | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const { data: quizzes = [], refetch } = trpc.trainingQuiz.list.useQuery(undefined);
  const { data: globalStats } = trpc.trainingQuiz.globalStats.useQuery(undefined);

  const filtered = useMemo(() => {
    return quizzes.filter((q: any) => {
      if (filterCategory !== "all" && q.category !== filterCategory) return false;
      if (filterStatus !== "all" && q.status !== filterStatus) return false;
      if (searchQuery.trim()) {
        const s = searchQuery.toLowerCase();
        if (!q.title?.toLowerCase().includes(s) && !q.description?.toLowerCase().includes(s)) return false;
      }
      return true;
    });
  }, [quizzes, filterCategory, filterStatus, searchQuery]);

  const handleBack = useCallback(() => {
    setView("list");
    setSelectedQuizId(null);
    refetch();
  }, [refetch]);

  if (view === "create" || view === "edit") {
    return <QuizBuilder quizId={view === "edit" ? selectedQuizId : null} onBack={handleBack} />;
  }
  if (view === "take" && selectedQuizId) {
    return <QuizTaker quizId={selectedQuizId} onBack={handleBack} />;
  }
  if (view === "results" && selectedQuizId) {
    return <QuizResults quizId={selectedQuizId} onBack={handleBack} />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ClipboardCheck className="w-6 h-6 text-blue-400" />
          <h1 className="text-2xl font-bold">Training Quizzes</h1>
          <Badge variant="outline" className="text-xs">{quizzes.length} quizzes</Badge>
        </div>
        {isAdmin && (
          <Button onClick={() => setView("create")} className="gap-2">
            <Plus className="w-4 h-4" /> Create Quiz
          </Button>
        )}
      </div>

      {/* Global Stats Dashboard */}
      {globalStats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            { label: "Active Quizzes", value: globalStats.activeQuizzes, icon: ClipboardCheck, color: "text-blue-400" },
            { label: "Total Attempts", value: globalStats.totalAttempts, icon: TrendingUp, color: "text-emerald-400" },
            { label: "Unique Users", value: globalStats.uniqueUsers, icon: Users, color: "text-purple-400" },
            { label: "Avg Score", value: `${globalStats.avgScore}%`, icon: BarChart3, color: "text-amber-400" },
            { label: "Pass Rate", value: `${globalStats.passRate}%`, icon: Award, color: "text-emerald-400" },
          ].map(s => (
            <div key={s.label} className="border border-border rounded-lg p-3 text-center bg-card">
              <s.icon className={`w-5 h-5 mx-auto mb-1 ${s.color}`} />
              <p className="text-xl font-bold">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border">
        <button
          onClick={() => setTab("quizzes")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === "quizzes" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
        >
          <ClipboardCheck className="w-4 h-4 inline mr-1.5" />Quizzes
        </button>
        {isAdmin && (
          <button
            onClick={() => setTab("trainees")}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === "trainees" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            <Users className="w-4 h-4 inline mr-1.5" />Trainee Progress
          </button>
        )}
      </div>

      {tab === "trainees" && isAdmin ? (
        <TraineeProgressPanel />
      ) : (
        <>
          {/* Search + Filters */}
          <div className="flex gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search quizzes by title or description..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="w-[180px]"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[140px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Quiz Grid */}
          {filtered.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <ClipboardCheck className="w-12 h-12 mx-auto mb-3 opacity-40" />
              <p className="text-lg font-medium">No quizzes found</p>
              <p className="text-sm mt-1">{searchQuery ? "Try a different search term" : "Create your first quiz to get started"}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((quiz: any) => (
                <QuizCard
                  key={quiz.id}
                  quiz={quiz}
                  isAdmin={isAdmin}
                  onEdit={() => { setSelectedQuizId(quiz.id); setView("edit"); }}
                  onTake={() => { setSelectedQuizId(quiz.id); setView("take"); }}
                  onResults={() => { setSelectedQuizId(quiz.id); setView("results"); }}
                  onRefetch={refetch}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─── Quiz Card ──────────────────────────────────────────────────────────────
function QuizCard({ quiz, isAdmin, onEdit, onTake, onResults, onRefetch }: {
  quiz: any; isAdmin: boolean; onEdit: () => void; onTake: () => void; onResults: () => void; onRefetch: () => void;
}) {
  const archiveMut = trpc.trainingQuiz.archive.useMutation();
  const restoreMut = trpc.trainingQuiz.restore.useMutation();
  const cat = CATEGORIES.find(c => c.value === quiz.category);
  const CatIcon = cat?.icon || BookOpen;

  const handleArchive = async () => {
    try {
      await archiveMut.mutateAsync({ id: quiz.id });
      toast.success("Quiz archived");
      onRefetch();
    } catch { toast.error("Failed to archive"); }
  };

  const handleRestore = async () => {
    try {
      await restoreMut.mutateAsync({ id: quiz.id });
      toast.success("Quiz restored");
      onRefetch();
    } catch { toast.error("Failed to restore"); }
  };

  return (
    <div className="border border-border rounded-lg p-4 bg-card hover:border-primary/30 transition-colors">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <CatIcon className={`w-4 h-4 ${cat?.color || "text-muted-foreground"}`} />
          <Badge variant={quiz.status === "active" ? "default" : quiz.status === "draft" ? "secondary" : "outline"} className="text-xs">
            {quiz.status}
          </Badge>
        </div>
        {isAdmin && (
          <div className="flex gap-1">
            <button onClick={onEdit} className="p-1 hover:text-primary transition-colors" title="Edit">
              <Pencil className="w-3.5 h-3.5" />
            </button>
            {quiz.status === "active" ? (
              <button onClick={handleArchive} className="p-1 hover:text-amber-400 transition-colors" title="Archive">
                <Archive className="w-3.5 h-3.5" />
              </button>
            ) : quiz.status === "archived" ? (
              <button onClick={handleRestore} className="p-1 hover:text-emerald-400 transition-colors" title="Restore">
                <ArchiveRestore className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>
        )}
      </div>
      <h3 className="font-semibold text-sm mb-1 line-clamp-2">{quiz.title}</h3>
      {quiz.description && <p className="text-xs text-muted-foreground line-clamp-2 mb-3">{quiz.description}</p>}
      <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
        <span>{quiz.questions?.length || 0} questions</span>
        <span>Pass: {quiz.passingScore}%</span>
        {quiz.timeLimitMinutes > 0 && <span><Clock className="w-3 h-3 inline mr-0.5" />{quiz.timeLimitMinutes}m</span>}
      </div>
      <div className="flex gap-2">
        {quiz.status === "active" && (
          <Button size="sm" variant="default" className="gap-1 flex-1" onClick={onTake}>
            <Play className="w-3.5 h-3.5" /> Take Quiz
          </Button>
        )}
        <Button size="sm" variant="outline" className="gap-1" onClick={onResults}>
          <BarChart3 className="w-3.5 h-3.5" /> Results
        </Button>
      </div>
    </div>
  );
}

// ─── Trainee Progress Panel ─────────────────────────────────────────────────
function TraineeProgressPanel() {
  const { data: trainees = [], isLoading } = trpc.trainingQuiz.traineeProgress.useQuery(undefined);
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    if (!search.trim()) return trainees;
    const s = search.toLowerCase();
    return trainees.filter((t: any) => t.userName?.toLowerCase().includes(s));
  }, [trainees, search]);

  if (isLoading) return <div className="text-center py-16 text-muted-foreground">Loading trainee data...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search trainees..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Badge variant="outline" className="text-xs">{trainees.length} trainees</Badge>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Users className="w-12 h-12 mx-auto mb-3 opacity-40" />
          <p className="text-lg font-medium">{search ? "No trainees match your search" : "No quiz attempts yet"}</p>
          <p className="text-sm mt-1">Trainee progress will appear here once quizzes are taken</p>
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left p-3 font-medium">Trainee</th>
                <th className="text-center p-3 font-medium">Quizzes Taken</th>
                <th className="text-center p-3 font-medium">Total Attempts</th>
                <th className="text-center p-3 font-medium">Avg Score</th>
                <th className="text-center p-3 font-medium">Pass Rate</th>
                <th className="text-right p-3 font-medium">Last Attempt</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t: any) => (
                <tr key={t.userId} className="border-t border-border hover:bg-muted/20 transition-colors">
                  <td className="p-3 font-medium">{t.userName}</td>
                  <td className="p-3 text-center">{t.quizzesTaken}</td>
                  <td className="p-3 text-center">{t.totalAttempts}</td>
                  <td className="p-3 text-center">
                    <span className={`font-bold ${t.avgScore >= 80 ? "text-emerald-400" : t.avgScore >= 60 ? "text-amber-400" : "text-red-400"}`}>
                      {t.avgScore}%
                    </span>
                  </td>
                  <td className="p-3 text-center">
                    <Badge variant={t.passRate >= 80 ? "default" : t.passRate >= 50 ? "secondary" : "destructive"} className="text-xs">
                      {t.passRate}%
                    </Badge>
                  </td>
                  <td className="p-3 text-right text-muted-foreground text-xs">
                    {t.lastAttemptAt ? new Date(t.lastAttemptAt).toLocaleDateString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── Quiz Builder ────────────────────────────────────────────────────────────
function QuizBuilder({ quizId, onBack }: { quizId: number | null; onBack: () => void }) {
  const { data: existing } = trpc.trainingQuiz.get.useQuery({ id: quizId! }, { enabled: !!quizId });
  const createMut = trpc.trainingQuiz.create.useMutation();
  const updateMut = trpc.trainingQuiz.update.useMutation();
  const deleteMut = trpc.trainingQuiz.delete.useMutation();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>("sop_knowledge");
  const [passingScore, setPassingScore] = useState(80);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(0);
  const [allowRetake, setAllowRetake] = useState(true);
  const [maxAttempts, setMaxAttempts] = useState(3);
  const [status, setStatus] = useState<string>("draft");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loaded, setLoaded] = useState(false);

  // Load existing quiz data
  if (existing && !loaded) {
    setTitle(existing.title);
    setDescription(existing.description || "");
    setCategory(existing.category);
    setPassingScore(existing.passingScore);
    setTimeLimitMinutes(existing.timeLimitMinutes);
    setAllowRetake(!!existing.allowRetake);
    setMaxAttempts(existing.maxAttempts);
    setStatus(existing.status);
    setQuestions(existing.questions || []);
    setLoaded(true);
  }

  const addQuestion = () => {
    setQuestions(prev => [...prev, {
      id: Date.now(),
      question: "",
      type: "multiple_choice",
      options: ["", "", "", ""],
      correctAnswer: "",
      points: 1,
    }]);
  };

  const updateQuestion = (idx: number, updates: Partial<Question>) => {
    setQuestions(prev => prev.map((q, i) => i === idx ? { ...q, ...updates } : q));
  };

  const removeQuestion = (idx: number) => {
    setQuestions(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    if (!title.trim()) { toast.error("Title is required"); return; }
    if (questions.length === 0) { toast.error("Add at least one question"); return; }
    try {
      if (quizId) {
        await updateMut.mutateAsync({
          id: quizId, title, description, category: category as any,
          questions, passingScore, timeLimitMinutes, allowRetake, maxAttempts, status: status as any,
        });
        toast.success("Quiz updated");
      } else {
        await createMut.mutateAsync({
          title, description, category: category as any,
          questions, passingScore, timeLimitMinutes, allowRetake, maxAttempts, status: status as any,
        });
        toast.success("Quiz created");
      }
      onBack();
    } catch (e: any) {
      toast.error(e.message || "Failed to save quiz");
    }
  };

  const handleDelete = async () => {
    if (!quizId) return;
    if (!confirm("Delete this quiz and all attempts?")) return;
    try {
      await deleteMut.mutateAsync({ id: quizId });
      toast.success("Quiz deleted");
      onBack();
    } catch (e: any) {
      toast.error(e.message || "Failed to delete");
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onBack}>← Back</Button>
          <h2 className="text-xl font-bold">{quizId ? "Edit Quiz" : "Create Quiz"}</h2>
        </div>
        <div className="flex gap-2">
          {quizId && (
            <Button variant="destructive" size="sm" onClick={handleDelete} className="gap-1">
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </Button>
          )}
          <Button onClick={handleSave} disabled={createMut.isPending || updateMut.isPending} className="gap-1">
            {(createMut.isPending || updateMut.isPending) ? "Saving..." : "Save Quiz"}
          </Button>
        </div>
      </div>

      {/* Quiz Settings */}
      <div className="space-y-4 border border-border rounded-lg p-4">
        <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">Quiz Settings</h3>
        <Input placeholder="Quiz Title" value={title} onChange={e => setTitle(e.target.value)} />
        <Textarea placeholder="Description (optional)" value={description} onChange={e => setDescription(e.target.value)} rows={2} />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Category</label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Passing Score (%)</label>
            <Input type="number" min={0} max={100} value={passingScore} onChange={e => setPassingScore(+e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Time Limit (min, 0=none)</label>
            <Input type="number" min={0} value={timeLimitMinutes} onChange={e => setTimeLimitMinutes(+e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Status</label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={allowRetake} onChange={e => setAllowRetake(e.target.checked)} className="rounded" />
            Allow Retakes
          </label>
          {allowRetake && (
            <div className="flex items-center gap-2">
              <label className="text-xs text-muted-foreground">Max Attempts (0=unlimited)</label>
              <Input type="number" min={0} value={maxAttempts} onChange={e => setMaxAttempts(+e.target.value)} className="w-20" />
            </div>
          )}
        </div>
      </div>

      {/* Questions */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Questions ({questions.length})</h3>
          <Button size="sm" variant="outline" onClick={addQuestion} className="gap-1">
            <Plus className="w-3.5 h-3.5" /> Add Question
          </Button>
        </div>
        {questions.map((q, idx) => (
          <div key={q.id} className="border border-border rounded-lg p-4 space-y-3">
            <div className="flex items-start justify-between">
              <span className="text-xs font-medium text-muted-foreground">Q{idx + 1}</span>
              <div className="flex items-center gap-2">
                <Select value={q.type} onValueChange={v => updateQuestion(idx, { type: v as any, options: v === "true_false" ? ["True", "False"] : v === "multiple_choice" ? ["", "", "", ""] : undefined })}>
                  <SelectTrigger className="w-[150px] h-7 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="multiple_choice">Multiple Choice</SelectItem>
                    <SelectItem value="true_false">True / False</SelectItem>
                    <SelectItem value="short_answer">Short Answer</SelectItem>
                  </SelectContent>
                </Select>
                <Input type="number" min={1} value={q.points} onChange={e => updateQuestion(idx, { points: +e.target.value })} className="w-16 h-7 text-xs" placeholder="pts" />
                <button onClick={() => removeQuestion(idx)} className="text-destructive hover:text-destructive/80"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
            <Textarea placeholder="Question text" value={q.question} onChange={e => updateQuestion(idx, { question: e.target.value })} rows={2} />
            {q.type === "multiple_choice" && q.options && (
              <div className="space-y-2">
                {q.options.map((opt, oi) => (
                  <div key={oi} className="flex items-center gap-2">
                    <input type="radio" name={`q-${q.id}`} checked={q.correctAnswer === opt && opt !== ""} onChange={() => updateQuestion(idx, { correctAnswer: opt })} />
                    <Input placeholder={`Option ${oi + 1}`} value={opt} onChange={e => {
                      const newOpts = [...(q.options || [])];
                      newOpts[oi] = e.target.value;
                      updateQuestion(idx, { options: newOpts });
                    }} className="flex-1 h-8 text-sm" />
                  </div>
                ))}
                <Button size="sm" variant="ghost" className="text-xs" onClick={() => updateQuestion(idx, { options: [...(q.options || []), ""] })}>+ Add Option</Button>
              </div>
            )}
            {q.type === "true_false" && (
              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-sm">
                  <input type="radio" name={`q-${q.id}`} checked={q.correctAnswer === "True"} onChange={() => updateQuestion(idx, { correctAnswer: "True" })} /> True
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="radio" name={`q-${q.id}`} checked={q.correctAnswer === "False"} onChange={() => updateQuestion(idx, { correctAnswer: "False" })} /> False
                </label>
              </div>
            )}
            {q.type === "short_answer" && (
              <Input placeholder="Correct answer" value={q.correctAnswer} onChange={e => updateQuestion(idx, { correctAnswer: e.target.value })} className="h-8 text-sm" />
            )}
            <Input placeholder="Explanation (shown after answering)" value={q.explanation || ""} onChange={e => updateQuestion(idx, { explanation: e.target.value })} className="h-8 text-xs" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Quiz Taker ──────────────────────────────────────────────────────────────
function QuizTaker({ quizId, onBack }: { quizId: number; onBack: () => void }) {
  const { data: quiz } = trpc.trainingQuiz.get.useQuery({ id: quizId });
  const submitMut = trpc.trainingQuiz.submitAttempt.useMutation();
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [startTime] = useState(Date.now());

  if (!quiz) return <div className="text-center py-16 text-muted-foreground">Loading quiz...</div>;

  const questions: Question[] = quiz.questions || [];

  const handleSubmit = async () => {
    const answerList = questions.map(q => ({
      questionId: q.id,
      answer: answers[q.id] || "",
    }));
    try {
      const res = await submitMut.mutateAsync({
        quizId,
        answers: answerList,
        timeTakenSeconds: Math.round((Date.now() - startTime) / 1000),
      });
      setResult(res);
      setSubmitted(true);
    } catch (e: any) {
      toast.error(e.message || "Failed to submit");
    }
  };

  if (submitted && result) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center py-8">
          {result.passed ? (
            <>
              <CheckCircle2 className="w-16 h-16 text-emerald-400 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-emerald-400">Passed!</h2>
            </>
          ) : (
            <>
              <XCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-red-400">Not Passed</h2>
            </>
          )}
          <p className="text-3xl font-bold mt-2">{result.percentage}%</p>
          <p className="text-muted-foreground">{result.score} / {result.maxScore} points</p>
          <p className="text-xs text-muted-foreground mt-1">Attempt #{result.attemptNumber}</p>
        </div>

        {/* Answer Review */}
        <div className="space-y-3">
          {questions.map((q, idx) => {
            const a = result.answers?.find((a: any) => a.questionId === q.id);
            return (
              <div key={q.id} className={`border rounded-lg p-3 ${a?.correct ? "border-emerald-500/30 bg-emerald-500/5" : "border-red-500/30 bg-red-500/5"}`}>
                <div className="flex items-start gap-2">
                  {a?.correct ? <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" /> : <XCircle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />}
                  <div className="flex-1">
                    <p className="text-sm font-medium">Q{idx + 1}: {q.question}</p>
                    <p className="text-xs mt-1">Your answer: <span className="font-medium">{a?.answer || "(no answer)"}</span></p>
                    {!a?.correct && <p className="text-xs text-emerald-400 mt-0.5">Correct: {q.correctAnswer}</p>}
                    {q.explanation && <p className="text-xs text-muted-foreground mt-1 italic">{q.explanation}</p>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex gap-3 justify-center">
          <Button variant="outline" onClick={onBack}>Back to Quizzes</Button>
          <Button onClick={() => { setSubmitted(false); setResult(null); setAnswers({}); }} className="gap-1">
            <RotateCcw className="w-3.5 h-3.5" /> Retake
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Button variant="ghost" size="sm" onClick={onBack} className="mb-2">← Back</Button>
          <h2 className="text-xl font-bold">{quiz.title}</h2>
          {quiz.description && <p className="text-sm text-muted-foreground mt-1">{quiz.description}</p>}
        </div>
        <div className="text-right text-sm text-muted-foreground">
          <p>{questions.length} questions</p>
          <p>Pass: {quiz.passingScore}%</p>
        </div>
      </div>

      <div className="space-y-4">
        {questions.map((q, idx) => (
          <div key={q.id} className="border border-border rounded-lg p-4">
            <div className="flex items-start justify-between mb-3">
              <p className="font-medium text-sm">Q{idx + 1}. {q.question}</p>
              <Badge variant="outline" className="text-xs shrink-0 ml-2">{q.points} pt{q.points > 1 ? "s" : ""}</Badge>
            </div>
            {q.type === "multiple_choice" && q.options && (
              <div className="space-y-2">
                {q.options.map((opt, oi) => (
                  <label key={oi} className={`flex items-center gap-2 p-2 rounded-md border text-sm cursor-pointer transition-colors ${answers[q.id] === opt ? "border-primary bg-primary/10" : "border-border hover:border-primary/30"}`}>
                    <input type="radio" name={`take-${q.id}`} checked={answers[q.id] === opt} onChange={() => setAnswers(prev => ({ ...prev, [q.id]: opt }))} className="sr-only" />
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${answers[q.id] === opt ? "border-primary" : "border-muted-foreground/30"}`}>
                      {answers[q.id] === opt && <div className="w-2 h-2 rounded-full bg-primary" />}
                    </div>
                    {opt}
                  </label>
                ))}
              </div>
            )}
            {q.type === "true_false" && (
              <div className="flex gap-3">
                {["True", "False"].map(v => (
                  <label key={v} className={`flex-1 flex items-center justify-center gap-2 p-3 rounded-md border text-sm cursor-pointer transition-colors ${answers[q.id] === v ? "border-primary bg-primary/10" : "border-border hover:border-primary/30"}`}>
                    <input type="radio" name={`take-${q.id}`} checked={answers[q.id] === v} onChange={() => setAnswers(prev => ({ ...prev, [q.id]: v }))} className="sr-only" />
                    {v}
                  </label>
                ))}
              </div>
            )}
            {q.type === "short_answer" && (
              <Input placeholder="Your answer" value={answers[q.id] || ""} onChange={e => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))} />
            )}
          </div>
        ))}
      </div>

      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          {Object.keys(answers).length} / {questions.length} answered
        </p>
        <Button onClick={handleSubmit} disabled={submitMut.isPending} size="lg" className="gap-2">
          {submitMut.isPending ? "Submitting..." : "Submit Quiz"}
        </Button>
      </div>
    </div>
  );
}

// ─── Quiz Results ────────────────────────────────────────────────────────────
function QuizResults({ quizId, onBack }: { quizId: number; onBack: () => void }) {
  const { data: quiz } = trpc.trainingQuiz.get.useQuery({ id: quizId });
  const { data: stats } = trpc.trainingQuiz.stats.useQuery({ quizId });
  const { data: myAttempts = [] } = trpc.trainingQuiz.myAttempts.useQuery({ quizId });
  const { data: allAttempts = [] } = trpc.trainingQuiz.allAttempts.useQuery({ quizId });

  if (!quiz) return <div className="text-center py-16 text-muted-foreground">Loading...</div>;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>← Back</Button>
        <h2 className="text-xl font-bold">{quiz.title} — Results</h2>
      </div>

      {/* Stats Overview */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Total Attempts", value: stats.totalAttempts, icon: ClipboardCheck },
            { label: "Unique Users", value: stats.uniqueUsers, icon: Award },
            { label: "Avg Score", value: `${Math.round(stats.avgScore || 0)}%`, icon: BarChart3 },
            { label: "Pass Rate", value: stats.totalAttempts > 0 ? `${Math.round((stats.passCount / stats.totalAttempts) * 100)}%` : "—", icon: CheckCircle2 },
          ].map(s => (
            <div key={s.label} className="border border-border rounded-lg p-3 text-center">
              <s.icon className="w-5 h-5 mx-auto mb-1 text-muted-foreground" />
              <p className="text-xl font-bold">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* My Attempts */}
      {myAttempts.length > 0 && (
        <div>
          <h3 className="font-semibold mb-3">My Attempts</h3>
          <div className="space-y-2">
            {myAttempts.map((a: any) => (
              <div key={a.id} className={`flex items-center justify-between border rounded-lg p-3 ${a.passed ? "border-emerald-500/20" : "border-red-500/20"}`}>
                <div className="flex items-center gap-3">
                  {a.passed ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <XCircle className="w-4 h-4 text-red-400" />}
                  <span className="text-sm font-medium">Attempt #{a.attemptNumber}</span>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <span className="font-bold">{a.percentage}%</span>
                  <span className="text-muted-foreground">{a.score}/{a.maxScore} pts</span>
                  {a.timeTakenSeconds && <span className="text-muted-foreground">{Math.floor(a.timeTakenSeconds / 60)}m {a.timeTakenSeconds % 60}s</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* All Attempts */}
      {allAttempts.length > 0 && (
        <div>
          <h3 className="font-semibold mb-3">All Attempts ({allAttempts.length})</h3>
          <div className="border border-border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left p-2 font-medium">User</th>
                  <th className="text-center p-2 font-medium">Attempt</th>
                  <th className="text-center p-2 font-medium">Score</th>
                  <th className="text-center p-2 font-medium">Result</th>
                  <th className="text-right p-2 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {allAttempts.slice(0, 20).map((a: any) => (
                  <tr key={a.id} className="border-t border-border">
                    <td className="p-2">{a.userName}</td>
                    <td className="p-2 text-center">#{a.attemptNumber}</td>
                    <td className="p-2 text-center font-medium">{a.percentage}%</td>
                    <td className="p-2 text-center">
                      <Badge variant={a.passed ? "default" : "destructive"} className="text-xs">
                        {a.passed ? "Pass" : "Fail"}
                      </Badge>
                    </td>
                    <td className="p-2 text-right text-muted-foreground text-xs">
                      {a.completedAt ? new Date(a.completedAt).toLocaleDateString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
