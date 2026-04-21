import { useState, useMemo, useCallback, useRef } from "react";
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
  CheckCircle2, XCircle, Clock, Award, BookOpen, Wrench,
  Shield, Target, RotateCcw, Search, Users, TrendingUp,
  Archive, ArchiveRestore, Download, Upload, ArrowLeft,
  ChevronRight, FileText, Tag, Trophy, Medal
} from "lucide-react";
import { STALE_STATIC } from "../lib/queryConfig";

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
  tags?: string[];
  difficulty?: "easy" | "medium" | "hard";
};

type View = "list" | "create" | "edit" | "take" | "results" | "traineeDetail";
type Tab = "quizzes" | "trainees" | "analytics" | "leaderboard";

// ─── CSV helpers ─────────────────────────────────────────────────────────────
function escapeCsv(val: any): string {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadCsv(rows: any[], filename: string) {
  if (!rows.length) { toast.error("No data to export"); return; }
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.map(escapeCsv).join(","),
    ...rows.map(r => headers.map(h => escapeCsv(r[h])).join(","))
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function parseCsv(text: string): Record<string, string>[] {
  const lines = text.split("\n").filter(l => l.trim());
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map(line => {
    const vals = parseCsvLine(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => { obj[h.trim()] = (vals[i] || "").trim(); });
    return obj;
  });
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { current += '"'; i++; }
      else if (ch === '"') { inQuotes = false; }
      else { current += ch; }
    } else {
      if (ch === '"') { inQuotes = true; }
      else if (ch === ',') { result.push(current); current = ""; }
      else { current += ch; }
    }
  }
  result.push(current);
  return result;
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════
export default function TrainingQuizzes() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [view, setView] = useState<View>("list");
  const [tab, setTab] = useState<Tab>("quizzes");
  const [selectedQuizId, setSelectedQuizId] = useState<number | null>(null);
  const [selectedTraineeId, setSelectedTraineeId] = useState<number | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showImport, setShowImport] = useState(false);

  const { data: quizzes = [], refetch } = trpc.trainingQuiz.list.useQuery(undefined, { staleTime: STALE_STATIC });
  const { data: globalStats } = trpc.trainingQuiz.globalStats.useQuery(undefined, { staleTime: STALE_STATIC });
  const { data: exportData } = trpc.trainingQuiz.exportQuiz.useQuery({}, { staleTime: STALE_STATIC, enabled: false });

  const utils = trpc.useUtils();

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
    setSelectedTraineeId(null);
    refetch();
  }, [refetch]);

  const handleExportAll = async () => {
    try {
      const data = await utils.trainingQuiz.exportQuiz.fetch({});
      downloadCsv(data, `quiz-bank-export-${new Date().toISOString().slice(0, 10)}.csv`);
      toast.success(`Exported ${data.length} question rows`);
    } catch { toast.error("Export failed"); }
  };

  const handleExportSingle = async (quizId: number) => {
    try {
      const data = await utils.trainingQuiz.exportQuiz.fetch({ quizId });
      downloadCsv(data, `quiz-${quizId}-export.csv`);
      toast.success(`Exported ${data.length} question rows`);
    } catch { toast.error("Export failed"); }
  };

  if (view === "create" || view === "edit") {
    return <QuizBuilder quizId={view === "edit" ? selectedQuizId : null} onBack={handleBack} />;
  }
  if (view === "take" && selectedQuizId) {
    return <QuizTaker quizId={selectedQuizId} onBack={handleBack} />;
  }
  if (view === "results" && selectedQuizId) {
    return <QuizResults quizId={selectedQuizId} onBack={handleBack} />;
  }
  if (view === "traineeDetail" && selectedTraineeId) {
    return <TraineeDetail userId={selectedTraineeId} onBack={handleBack} />;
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
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExportAll} className="gap-1.5">
              <Download className="w-3.5 h-3.5" /> Export All
            </Button>
            <Button variant="outline" size="sm" onClick={() => setShowImport(true)} className="gap-1.5">
              <Upload className="w-3.5 h-3.5" /> Import CSV
            </Button>
            <Button onClick={() => setView("create")} className="gap-2">
              <Plus className="w-4 h-4" /> Create Quiz
            </Button>
          </div>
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
        {isAdmin && (
          <button
            onClick={() => setTab("analytics")}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === "analytics" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            <TrendingUp className="w-4 h-4 inline mr-1.5" />Analytics
          </button>
        )}
        <button
          onClick={() => setTab("leaderboard")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === "leaderboard" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
        >
          <Trophy className="w-4 h-4 inline mr-1.5" />Leaderboard
        </button>
      </div>

      {tab === "analytics" && isAdmin ? (
        <TrendChart />
      ) : tab === "leaderboard" ? (
        <LeaderboardPanel />
      ) : tab === "trainees" && isAdmin ? (
        <TraineeProgressPanel onDrillDown={(userId) => { setSelectedTraineeId(userId); setView("traineeDetail"); }} />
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
                  onExport={() => handleExportSingle(quiz.id)}
                  onRefetch={refetch}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* Import Dialog */}
      {showImport && <CsvImportDialog open={showImport} onClose={() => setShowImport(false)} onSuccess={() => { setShowImport(false); refetch(); }} />}
    </div>
  );
}

// ─── Leaderboard Panel ─────────────────────────────────────────────────────
function LeaderboardPanel() {
  const [period, setPeriod] = useState<"all" | "month" | "quarter" | "year">("all");
  const { data, isLoading } = trpc.trainingQuiz.leaderboard.useQuery({ limit: 25, period });

  const MEDAL_COLORS = ["#FFD700", "#C0C0C0", "#CD7F32"];

  if (isLoading) return <div className="py-12 text-center text-muted-foreground">Loading leaderboard...</div>;
  if (!data?.leaderboard?.length) return (
    <div className="py-12 text-center text-muted-foreground">
      <Trophy className="w-10 h-10 mx-auto mb-3 opacity-30" />
      <p className="text-sm">No quiz attempts yet. Complete quizzes to appear on the leaderboard!</p>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-yellow-500" />
          <h3 className="text-lg font-semibold">Quiz Leaderboard</h3>
          <Badge variant="outline" className="text-xs">{data.leaderboard.length} trainees</Badge>
        </div>
        <Select value={period} onValueChange={(v) => setPeriod(v as any)}>
          <SelectTrigger className="w-[140px] h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Time</SelectItem>
            <SelectItem value="month">This Month</SelectItem>
            <SelectItem value="quarter">This Quarter</SelectItem>
            <SelectItem value="year">This Year</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Top 3 podium */}
      {data.leaderboard.length >= 3 && (
        <div className="grid grid-cols-3 gap-3">
          {[1, 0, 2].map((idx) => {
            const t = data.leaderboard[idx];
            if (!t) return null;
            const isFirst = idx === 0;
            return (
              <div
                key={t.userId}
                className={`flex flex-col items-center p-4 rounded-lg border ${
                  isFirst ? "border-yellow-500/30 bg-yellow-500/5 -mt-2" : "border-border bg-card"
                }`}
              >
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center mb-2"
                  style={{ background: MEDAL_COLORS[idx] + "22", color: MEDAL_COLORS[idx] }}
                >
                  <Medal className="w-5 h-5" />
                </div>
                {t.avatarUrl ? (
                  <img src={t.avatarUrl} alt="" className="w-10 h-10 rounded-full mb-1.5 object-cover" />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mb-1.5 text-sm font-bold text-primary">
                    {t.userName.charAt(0).toUpperCase()}
                  </div>
                )}
                <p className="text-sm font-semibold text-center truncate w-full">{t.userName}</p>
                <p className="text-2xl font-bold mt-1" style={{ color: MEDAL_COLORS[idx] }}>{t.avgScore}%</p>
                <p className="text-[10px] text-muted-foreground">avg score</p>
                <div className="flex gap-3 mt-2 text-[10px] text-muted-foreground">
                  <span>{t.passRate}% pass</span>
                  <span>{t.completionRate}% done</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full table */}
      <div className="border border-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/50 text-muted-foreground text-xs">
              <th className="px-3 py-2 text-left w-12">#</th>
              <th className="px-3 py-2 text-left">Trainee</th>
              <th className="px-3 py-2 text-center">Avg Score</th>
              <th className="px-3 py-2 text-center">Pass Rate</th>
              <th className="px-3 py-2 text-center">Completion</th>
              <th className="px-3 py-2 text-center">Attempts</th>
              <th className="px-3 py-2 text-center">Best</th>
            </tr>
          </thead>
          <tbody>
            {data.leaderboard.map((t) => (
              <tr key={t.userId} className="border-t border-border hover:bg-muted/30 transition-colors">
                <td className="px-3 py-2.5">
                  {t.rank <= 3 ? (
                    <span className="inline-flex w-6 h-6 rounded-full items-center justify-center text-xs font-bold"
                      style={{ background: MEDAL_COLORS[t.rank - 1] + "22", color: MEDAL_COLORS[t.rank - 1] }}>
                      {t.rank}
                    </span>
                  ) : (
                    <span className="text-muted-foreground text-xs pl-1.5">{t.rank}</span>
                  )}
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    {t.avatarUrl ? (
                      <img src={t.avatarUrl} alt="" className="w-6 h-6 rounded-full object-cover" />
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                        {t.userName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className="font-medium">{t.userName}</span>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-center">
                  <span className={`font-semibold ${t.avgScore >= 80 ? "text-green-400" : t.avgScore >= 60 ? "text-yellow-400" : "text-red-400"}`}>
                    {t.avgScore}%
                  </span>
                </td>
                <td className="px-3 py-2.5 text-center">
                  <div className="flex items-center justify-center gap-1.5">
                    <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-green-500 rounded-full" style={{ width: `${t.passRate}%` }} />
                    </div>
                    <span className="text-xs text-muted-foreground">{t.passRate}%</span>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-center">
                  <span className="text-xs">{t.quizzesAttempted}/{t.totalQuizzes}</span>
                  <span className="text-[10px] text-muted-foreground ml-1">({t.completionRate}%)</span>
                </td>
                <td className="px-3 py-2.5 text-center text-muted-foreground">{t.totalAttempts}</td>
                <td className="px-3 py-2.5 text-center">
                  <span className="text-xs font-medium text-green-400">{t.bestScore}%</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Trend Chart (Analytics Tab) ────────────────────────────────────────────
function TrendChart() {
  const [weeks, setWeeks] = useState(12);
  const [drillQuiz, setDrillQuiz] = useState<number | null>(null);
  const { data: trendData = [], isLoading } = trpc.trainingQuiz.trendData.useQuery({ weeks });
  const { data: quizList = [] } = trpc.trainingQuiz.list.useQuery(undefined, { staleTime: STALE_STATIC });
  const { data: globalStats } = trpc.trainingQuiz.globalStats.useQuery(undefined, { staleTime: STALE_STATIC });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  const totalAttempts = trendData.reduce((s: number, d: any) => s + d.totalAttempts, 0);
  const totalPasses = trendData.reduce((s: number, d: any) => s + d.passCount, 0);
  const totalFails = trendData.reduce((s: number, d: any) => s + d.failCount, 0);
  const overallPassRate = totalAttempts > 0 ? Math.round((totalPasses / totalAttempts) * 100) : 0;
  const avgScore = trendData.length > 0 ? Math.round(trendData.reduce((s: number, d: any) => s + d.avgScore, 0) / trendData.length) : 0;
  const maxAttempts = Math.max(...trendData.map((d: any) => d.totalAttempts), 1);

  // Difficulty distribution from quiz questions
  const difficultyDist = { easy: 0, medium: 0, hard: 0, untagged: 0 };
  quizList.forEach((q: any) => {
    const questions = typeof q.questions === 'string' ? JSON.parse(q.questions) : (q.questions || []);
    questions.forEach((qn: any) => {
      if (qn.difficulty === 'easy') difficultyDist.easy++;
      else if (qn.difficulty === 'medium') difficultyDist.medium++;
      else if (qn.difficulty === 'hard') difficultyDist.hard++;
      else difficultyDist.untagged++;
    });
  });
  const totalQuestions = difficultyDist.easy + difficultyDist.medium + difficultyDist.hard + difficultyDist.untagged;

  // Per-quiz pass rates for drill-down
  const quizPassRates = quizList.map((q: any) => ({
    id: q.id,
    title: q.title,
    category: q.category,
    totalAttempts: Number(q.totalAttempts || 0),
    passRate: q.totalAttempts > 0 ? Math.round((Number(q.passCount || 0) / Number(q.totalAttempts)) * 100) : null,
  })).filter((q: any) => q.totalAttempts > 0).sort((a: any, b: any) => (a.passRate ?? 0) - (b.passRate ?? 0));

  return (
    <div className="space-y-6">
      {/* Time range selector */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-blue-400" />
          Quiz Analytics Dashboard
        </h3>
        <Select value={String(weeks)} onValueChange={v => setWeeks(Number(v))}>
          <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="4">Last 4 weeks</SelectItem>
            <SelectItem value="8">Last 8 weeks</SelectItem>
            <SelectItem value="12">Last 12 weeks</SelectItem>
            <SelectItem value="26">Last 6 months</SelectItem>
            <SelectItem value="52">Last year</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: "Total Attempts", value: totalAttempts, color: "text-blue-400" },
          { label: "Passes", value: totalPasses, color: "text-emerald-400" },
          { label: "Fails", value: totalFails, color: "text-red-400" },
          { label: "Pass Rate", value: `${overallPassRate}%`, color: overallPassRate >= 80 ? "text-emerald-400" : "text-amber-400" },
          { label: "Avg Score", value: `${avgScore}%`, color: avgScore >= 80 ? "text-emerald-400" : "text-amber-400" },
        ].map(s => (
          <div key={s.label} className="border border-border rounded-lg p-3 text-center bg-card">
            <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      {trendData.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-40" />
          <p className="text-lg font-medium">No attempt data yet</p>
          <p className="text-sm mt-1">Quiz attempt trends will appear here once trainees start taking quizzes.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {/* Pass/Fail trend bar chart */}
          <div className="border border-border rounded-lg p-4 bg-card">
            <h4 className="text-sm font-semibold mb-3">Pass/Fail Trend</h4>
            <div className="flex items-end gap-1 h-44">
              {trendData.map((d: any, i: number) => {
                const passH = (d.passCount / maxAttempts) * 100;
                const failH = (d.failCount / maxAttempts) * 100;
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-0.5" title={`Week ${d.weekKey}: ${d.passCount} pass, ${d.failCount} fail, avg ${d.avgScore}%`}>
                    <div className="w-full flex flex-col items-center justify-end h-36">
                      <div className="w-full max-w-[20px] bg-red-400/80 rounded-t" style={{ height: `${failH}%`, minHeight: d.failCount > 0 ? '3px' : '0' }} />
                      <div className="w-full max-w-[20px] bg-emerald-400/80 rounded-t" style={{ height: `${passH}%`, minHeight: d.passCount > 0 ? '3px' : '0' }} />
                    </div>
                    <span className="text-[9px] text-muted-foreground truncate w-full text-center">
                      {d.weekStart ? new Date(d.weekStart).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : d.weekKey}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-center gap-6 mt-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-400/80" /> Passed</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-red-400/80" /> Failed</span>
            </div>
          </div>

          {/* Avg Score trend line */}
          <div className="border border-border rounded-lg p-4 bg-card">
            <h4 className="text-sm font-semibold mb-3">Average Score Trend</h4>
            <div className="relative h-44">
              {/* Score line chart using SVG */}
              <svg viewBox={`0 0 ${trendData.length * 40} 160`} className="w-full h-36" preserveAspectRatio="none">
                {/* Grid lines */}
                {[0, 25, 50, 75, 100].map(v => (
                  <line key={v} x1="0" y1={160 - v * 1.6} x2={trendData.length * 40} y2={160 - v * 1.6} stroke="currentColor" className="text-border" strokeWidth="0.5" />
                ))}
                {/* Pass threshold line */}
                <line x1="0" y1={160 - 80 * 1.6} x2={trendData.length * 40} y2={160 - 80 * 1.6} stroke="#f59e0b" strokeWidth="1" strokeDasharray="4 2" />
                {/* Score line */}
                <polyline
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="2"
                  points={trendData.map((d: any, i: number) => `${i * 40 + 20},${160 - d.avgScore * 1.6}`).join(' ')}
                />
                {/* Score dots */}
                {trendData.map((d: any, i: number) => (
                  <circle key={i} cx={i * 40 + 20} cy={160 - d.avgScore * 1.6} r="3" fill="#3b82f6" />
                ))}
              </svg>
              <div className="flex justify-between text-[9px] text-muted-foreground mt-1 px-1">
                {trendData.map((d: any, i: number) => (
                  <span key={i} className="truncate">
                    {d.weekStart ? new Date(d.weekStart).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex justify-center gap-6 mt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-blue-500" /> Avg Score</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-amber-500" style={{ borderTop: '2px dashed #f59e0b' }} /> Pass Threshold (80%)</span>
            </div>
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {/* Difficulty Distribution */}
        {totalQuestions > 0 && (
          <div className="border border-border rounded-lg p-4 bg-card">
            <h4 className="text-sm font-semibold mb-3">Question Difficulty Distribution</h4>
            <div className="space-y-3">
              {[
                { label: "Easy", count: difficultyDist.easy, color: "bg-emerald-400", textColor: "text-emerald-400" },
                { label: "Medium", count: difficultyDist.medium, color: "bg-amber-400", textColor: "text-amber-400" },
                { label: "Hard", count: difficultyDist.hard, color: "bg-red-400", textColor: "text-red-400" },
                { label: "Untagged", count: difficultyDist.untagged, color: "bg-gray-400", textColor: "text-gray-400" },
              ].filter(d => d.count > 0).map(d => (
                <div key={d.label} className="flex items-center gap-3">
                  <span className={`text-xs font-medium w-16 ${d.textColor}`}>{d.label}</span>
                  <div className="flex-1 h-5 bg-muted rounded-full overflow-hidden">
                    <div className={`h-full ${d.color} rounded-full transition-all`} style={{ width: `${(d.count / totalQuestions) * 100}%` }} />
                  </div>
                  <span className="text-xs text-muted-foreground w-12 text-right">{d.count} ({Math.round((d.count / totalQuestions) * 100)}%)</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Per-Quiz Pass Rate Ranking */}
        {quizPassRates.length > 0 && (
          <div className="border border-border rounded-lg p-4 bg-card">
            <h4 className="text-sm font-semibold mb-3">Quiz Pass Rate Ranking</h4>
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {quizPassRates.map((q: any) => (
                <div
                  key={q.id}
                  className="flex items-center gap-2 p-2 rounded hover:bg-muted/50 cursor-pointer transition-colors"
                  onClick={() => setDrillQuiz(drillQuiz === q.id ? null : q.id)}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">{q.title}</p>
                    <p className="text-[10px] text-muted-foreground">{q.totalAttempts} attempts</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-20 h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${q.passRate >= 80 ? 'bg-emerald-400' : q.passRate >= 60 ? 'bg-amber-400' : 'bg-red-400'}`}
                        style={{ width: `${q.passRate}%` }}
                      />
                    </div>
                    <span className={`text-xs font-mono w-10 text-right ${q.passRate >= 80 ? 'text-emerald-400' : q.passRate >= 60 ? 'text-amber-400' : 'text-red-400'}`}>
                      {q.passRate}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Quiz Card ──────────────────────────────────────────────────────────────
function QuizCard({ quiz, isAdmin, onEdit, onTake, onResults, onExport, onRefetch }: {
  quiz: any; isAdmin: boolean; onEdit: () => void; onTake: () => void; onResults: () => void; onExport: () => void; onRefetch: () => void;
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
            <button onClick={onExport} className="p-1 hover:text-blue-400 transition-colors" title="Export CSV">
              <Download className="w-3.5 h-3.5" />
            </button>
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

// ─── CSV Import Dialog ──────────────────────────────────────────────────────
function CsvImportDialog({ open, onClose, onSuccess }: { open: boolean; onClose: () => void; onSuccess: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const importMut = trpc.trainingQuiz.importQuiz.useMutation();
  const [parsed, setParsed] = useState<Record<string, string>[]>([]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>("sop_knowledge");
  const [passingScore, setPassingScore] = useState(80);
  const [step, setStep] = useState<"upload" | "preview" | "done">("upload");
  const [importResult, setImportResult] = useState<any>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const rows = parseCsv(text);
      if (!rows.length) { toast.error("No data rows found in CSV"); return; }
      setParsed(rows);
      // Auto-detect title from first row
      if (rows[0]?.quizTitle) setTitle(rows[0].quizTitle);
      if (rows[0]?.quizCategory) setCategory(rows[0].quizCategory);
      if (rows[0]?.quizPassingScore) setPassingScore(Number(rows[0].quizPassingScore) || 80);
      setStep("preview");
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!title.trim()) { toast.error("Quiz title is required"); return; }
    const questions = parsed.map(row => ({
      question: row.question || row.questionText || "",
      type: (row.questionType || row.type || "multiple_choice") as any,
      options: (row.options || "").split(" | ").filter(Boolean),
      correctAnswer: row.correctAnswer || "",
      explanation: row.explanation || "",
      points: Number(row.points) || 1,
    })).filter(q => q.question.trim());

    if (!questions.length) { toast.error("No valid questions found"); return; }

    try {
      const res = await importMut.mutateAsync({
        title,
        category: category as any,
        passingScore,
        questions,
      });
      setImportResult(res);
      setStep("done");
      toast.success(`Imported ${res.questionCount} questions`);
    } catch (e: any) {
      toast.error(e.message || "Import failed");
    }
  };

  const downloadTemplate = () => {
    const template = [
      { quizTitle: "Example Quiz", quizCategory: "sop_knowledge", quizPassingScore: 80, quizTimeLimitMinutes: 15, questionType: "multiple_choice", question: "What is the first step?", options: "Option A | Option B | Option C | Option D", correctAnswer: "Option A", explanation: "Because...", points: 1 },
      { quizTitle: "Example Quiz", quizCategory: "sop_knowledge", quizPassingScore: 80, quizTimeLimitMinutes: 15, questionType: "true_false", question: "The sky is blue?", options: "", correctAnswer: "True", explanation: "It is indeed blue", points: 1 },
      { quizTitle: "Example Quiz", quizCategory: "sop_knowledge", quizPassingScore: 80, quizTimeLimitMinutes: 15, questionType: "short_answer", question: "Name the capital of France", options: "", correctAnswer: "Paris", explanation: "", points: 2 },
    ];
    downloadCsv(template, "quiz-import-template.csv");
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="w-5 h-5" /> Import Quiz from CSV
          </DialogTitle>
        </DialogHeader>

        {step === "upload" && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Upload a CSV file with quiz questions. Each row represents one question.
              Required columns: <code className="text-xs bg-muted px-1 rounded">question</code>, <code className="text-xs bg-muted px-1 rounded">questionType</code>, <code className="text-xs bg-muted px-1 rounded">correctAnswer</code>.
              Optional: <code className="text-xs bg-muted px-1 rounded">options</code> (pipe-separated), <code className="text-xs bg-muted px-1 rounded">explanation</code>, <code className="text-xs bg-muted px-1 rounded">points</code>.
            </p>
            <div
              className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 transition-colors"
              onClick={() => fileRef.current?.click()}
            >
              <FileText className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
              <p className="font-medium">Click to select CSV file</p>
              <p className="text-xs text-muted-foreground mt-1">or drag and drop</p>
            </div>
            <input ref={fileRef} type="file" accept=".csv" onChange={handleFile} className="hidden" />
            <div className="flex justify-between">
              <Button variant="ghost" size="sm" onClick={downloadTemplate} className="gap-1.5 text-xs">
                <Download className="w-3.5 h-3.5" /> Download Template
              </Button>
              <Button variant="outline" onClick={onClose}>Cancel</Button>
            </div>
          </div>
        )}

        {step === "preview" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Quiz Title</label>
                <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Quiz title" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Category</label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="border border-border rounded-lg overflow-hidden max-h-64 overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 sticky top-0">
                  <tr>
                    <th className="text-left p-2 font-medium">#</th>
                    <th className="text-left p-2 font-medium">Type</th>
                    <th className="text-left p-2 font-medium">Question</th>
                    <th className="text-left p-2 font-medium">Answer</th>
                    <th className="text-center p-2 font-medium">Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {parsed.map((row, i) => (
                    <tr key={i} className="border-t border-border">
                      <td className="p-2 text-muted-foreground">{i + 1}</td>
                      <td className="p-2"><Badge variant="outline" className="text-[10px]">{row.questionType || row.type || "mc"}</Badge></td>
                      <td className="p-2 max-w-[200px] truncate">{row.question || row.questionText}</td>
                      <td className="p-2 max-w-[120px] truncate">{row.correctAnswer}</td>
                      <td className="p-2 text-center">{row.points || 1}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="text-sm text-muted-foreground">{parsed.length} questions found</p>

            <DialogFooter>
              <Button variant="outline" onClick={() => { setStep("upload"); setParsed([]); }}>Back</Button>
              <Button onClick={handleImport} disabled={importMut.isPending} className="gap-1.5">
                {importMut.isPending ? "Importing..." : `Import ${parsed.length} Questions`}
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === "done" && (
          <div className="text-center py-6 space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
            <h3 className="text-lg font-bold">Import Successful</h3>
            <p className="text-sm text-muted-foreground">
              Created quiz "<span className="font-medium text-foreground">{title}</span>" with {importResult?.questionCount} questions.
            </p>
            <Button onClick={() => { onSuccess(); }}>Done</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── Trainee Progress Panel ─────────────────────────────────────────────────
function TraineeProgressPanel({ onDrillDown }: { onDrillDown: (userId: number) => void }) {
  const { data: trainees = [], isLoading } = trpc.trainingQuiz.traineeProgress.useQuery(undefined, { staleTime: STALE_STATIC });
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
                <th className="w-8"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t: any) => (
                <tr
                  key={t.userId}
                  className="border-t border-border hover:bg-muted/20 transition-colors cursor-pointer"
                  onClick={() => onDrillDown(t.userId)}
                >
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
                  <td className="p-2">
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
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

// ─── Trainee Detail (Drill-Down) ────────────────────────────────────────────
function TraineeDetail({ userId, onBack }: { userId: number; onBack: () => void }) {
  const { data, isLoading } = trpc.trainingQuiz.traineeDetail.useQuery({ userId });

  if (isLoading || !data) {
    return <div className="text-center py-16 text-muted-foreground">Loading trainee details...</div>;
  }

  const { userName, quizBreakdown, recentAttempts } = data;

  // Summary stats
  const totalQuizzes = quizBreakdown.length;
  const passedQuizzes = quizBreakdown.filter((q: any) => q.passed).length;
  const overallAvg = totalQuizzes > 0 ? Math.round(quizBreakdown.reduce((s: number, q: any) => s + q.bestScore, 0) / totalQuizzes) : 0;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack} className="gap-1">
          <ArrowLeft className="w-4 h-4" /> Back
        </Button>
        <div>
          <h2 className="text-xl font-bold">{userName}</h2>
          <p className="text-sm text-muted-foreground">Quiz performance breakdown</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Quizzes Taken", value: totalQuizzes, icon: ClipboardCheck, color: "text-blue-400" },
          { label: "Quizzes Passed", value: `${passedQuizzes}/${totalQuizzes}`, icon: CheckCircle2, color: "text-emerald-400" },
          { label: "Best Avg Score", value: `${overallAvg}%`, icon: Award, color: "text-amber-400" },
          { label: "Total Attempts", value: recentAttempts.length, icon: TrendingUp, color: "text-purple-400" },
        ].map(s => (
          <div key={s.label} className="border border-border rounded-lg p-3 text-center bg-card">
            <s.icon className={`w-5 h-5 mx-auto mb-1 ${s.color}`} />
            <p className="text-xl font-bold">{s.value}</p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Per-Quiz Breakdown */}
      <div>
        <h3 className="font-semibold mb-3">Quiz-by-Quiz Breakdown</h3>
        {quizBreakdown.length === 0 ? (
          <p className="text-sm text-muted-foreground">No quiz attempts yet.</p>
        ) : (
          <div className="space-y-2">
            {quizBreakdown.map((q: any) => {
              const cat = CATEGORIES.find(c => c.value === q.quizCategory);
              const CatIcon = cat?.icon || BookOpen;
              const scoreWidth = Math.min(q.bestScore, 100);
              return (
                <div key={q.quizId} className="border border-border rounded-lg p-4 bg-card">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <CatIcon className={`w-4 h-4 ${cat?.color || "text-muted-foreground"}`} />
                      <span className="font-medium text-sm">{q.quizTitle}</span>
                      {q.passed ? (
                        <Badge variant="default" className="text-[10px]">Passed</Badge>
                      ) : (
                        <Badge variant="destructive" className="text-[10px]">Not Passed</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{q.attempts} attempt{q.attempts !== 1 ? "s" : ""}</span>
                      <span>Avg: {q.avgScore}%</span>
                    </div>
                  </div>
                  {/* Score bar */}
                  <div className="relative h-6 bg-muted rounded-full overflow-hidden">
                    <div
                      className={`absolute inset-y-0 left-0 rounded-full transition-all ${
                        q.bestScore >= q.passingScore ? "bg-emerald-500/70" : q.bestScore >= q.passingScore * 0.7 ? "bg-amber-500/70" : "bg-red-500/70"
                      }`}
                      style={{ width: `${scoreWidth}%` }}
                    />
                    {/* Passing threshold marker */}
                    <div
                      className="absolute inset-y-0 w-0.5 bg-foreground/40"
                      style={{ left: `${q.passingScore}%` }}
                      title={`Pass: ${q.passingScore}%`}
                    />
                    <span className="absolute inset-0 flex items-center justify-center text-xs font-bold">
                      Best: {q.bestScore}%
                    </span>
                  </div>
                  <div className="flex justify-between mt-1 text-[10px] text-muted-foreground">
                    <span>First: {q.firstAttemptAt ? new Date(q.firstAttemptAt).toLocaleDateString() : "—"}</span>
                    <span>Last: {q.lastAttemptAt ? new Date(q.lastAttemptAt).toLocaleDateString() : "—"}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Attempts Timeline */}
      <div>
        <h3 className="font-semibold mb-3">Recent Attempts</h3>
        {recentAttempts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No attempts recorded.</p>
        ) : (
          <div className="border border-border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left p-2 font-medium">Quiz</th>
                  <th className="text-center p-2 font-medium">Attempt</th>
                  <th className="text-center p-2 font-medium">Score</th>
                  <th className="text-center p-2 font-medium">Result</th>
                  <th className="text-center p-2 font-medium">Time</th>
                  <th className="text-right p-2 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {recentAttempts.map((a: any, i: number) => (
                  <tr key={i} className="border-t border-border">
                    <td className="p-2 text-sm max-w-[180px] truncate">{a.quizTitle}</td>
                    <td className="p-2 text-center">#{a.attemptNumber}</td>
                    <td className="p-2 text-center">
                      <span className={`font-bold ${a.percentage >= 80 ? "text-emerald-400" : a.percentage >= 60 ? "text-amber-400" : "text-red-400"}`}>
                        {a.percentage}%
                      </span>
                    </td>
                    <td className="p-2 text-center">
                      <Badge variant={a.passed ? "default" : "destructive"} className="text-xs">
                        {a.passed ? "Pass" : "Fail"}
                      </Badge>
                    </td>
                    <td className="p-2 text-center text-muted-foreground text-xs">
                      {a.timeTakenSeconds ? `${Math.floor(a.timeTakenSeconds / 60)}m ${a.timeTakenSeconds % 60}s` : "—"}
                    </td>
                    <td className="p-2 text-right text-muted-foreground text-xs">
                      {a.completedAt ? new Date(a.completedAt).toLocaleDateString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Quiz Builder ────────────────────────────────────────────────────────────
function QuizBuilder({ quizId, onBack }: { quizId: number | null; onBack: () => void }) {
  const { data: existing } = trpc.trainingQuiz.get.useQuery({ id: quizId! }, { staleTime: STALE_STATIC, enabled: !!quizId });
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

      {/* Bulk Tag Actions */}
      {questions.length > 0 && (
        <div className="border border-border rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Bulk Actions</span>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => {
              setQuestions(prev => prev.map(q => ({ ...q, difficulty: 'easy' })));
              toast.success('All questions set to Easy');
            }}>Set All Easy</Button>
            <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => {
              setQuestions(prev => prev.map(q => ({ ...q, difficulty: 'medium' })));
              toast.success('All questions set to Medium');
            }}>Set All Medium</Button>
            <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => {
              setQuestions(prev => prev.map(q => ({ ...q, difficulty: 'hard' })));
              toast.success('All questions set to Hard');
            }}>Set All Hard</Button>
            <span className="text-muted-foreground text-xs">|</span>
            <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => {
              const tag = prompt('Enter tag to add to all questions:');
              if (!tag?.trim()) return;
              setQuestions(prev => prev.map(q => {
                const existing = q.tags || [];
                return existing.includes(tag.trim()) ? q : { ...q, tags: [...existing, tag.trim()] };
              }));
              toast.success(`Tag "${tag.trim()}" added to all questions`);
            }}><Tag className="w-3 h-3" /> Add Tag to All</Button>
            <Button size="sm" variant="outline" className="h-7 text-xs gap-1 text-destructive" onClick={() => {
              setQuestions(prev => prev.map(q => ({ ...q, tags: [] })));
              toast.success('All tags cleared');
            }}>Clear All Tags</Button>
          </div>
        </div>
      )}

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
            {/* Tags & Difficulty — Enhanced */}
            <div className="space-y-2">
              <div className="flex gap-3 items-start">
                <div className="flex-1 space-y-1">
                  <div className="flex flex-wrap gap-1 min-h-[24px]">
                    {(q.tags || []).map((tag, ti) => (
                      <span key={ti} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-primary/10 text-primary">
                        {tag}
                        <button
                          type="button"
                          className="hover:text-destructive"
                          onClick={() => {
                            const newTags = (q.tags || []).filter((_, i) => i !== ti);
                            updateQuestion(idx, { tags: newTags });
                          }}
                        >&times;</button>
                      </span>
                    ))}
                  </div>
                  <div className="relative">
                    <Input
                      placeholder="Type tag and press Enter..."
                      className="h-7 text-xs"
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ',') {
                          e.preventDefault();
                          const val = (e.target as HTMLInputElement).value.trim();
                          if (!val) return;
                          const existing = q.tags || [];
                          if (!existing.includes(val)) {
                            updateQuestion(idx, { tags: [...existing, val] });
                          }
                          (e.target as HTMLInputElement).value = '';
                        }
                      }}
                    />
                    {/* Tag suggestions from other questions */}
                    {(() => {
                      const allTags = new Set<string>();
                      questions.forEach(qq => (qq.tags || []).forEach(t => allTags.add(t)));
                      const suggestions = [...allTags].filter(t => !(q.tags || []).includes(t)).slice(0, 6);
                      if (suggestions.length === 0) return null;
                      return (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {suggestions.map(s => (
                            <button
                              key={s}
                              type="button"
                              className="px-1.5 py-0.5 rounded text-[10px] bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary transition-colors"
                              onClick={() => {
                                const existing = q.tags || [];
                                if (!existing.includes(s)) updateQuestion(idx, { tags: [...existing, s] });
                              }}
                            >+ {s}</button>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                </div>
                <div className="flex gap-1">
                  {(['easy', 'medium', 'hard'] as const).map(d => (
                    <button
                      key={d}
                      type="button"
                      className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                        (q.difficulty || 'medium') === d
                          ? d === 'easy' ? 'bg-emerald-500 text-white' : d === 'medium' ? 'bg-amber-500 text-white' : 'bg-red-500 text-white'
                          : 'bg-muted text-muted-foreground hover:bg-muted/80'
                      }`}
                      onClick={() => updateQuestion(idx, { difficulty: d })}
                    >{d.charAt(0).toUpperCase() + d.slice(1)}</button>
                  ))}
                </div>
              </div>
            </div>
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
