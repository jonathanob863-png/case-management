/**
 * QuizModal — In-app quiz-taking component
 *
 * Renders a full-screen dialog with:
 *  - Question navigation (prev/next)
 *  - Multiple choice, true/false, and short answer support
 *  - Timer (if quiz has a time limit)
 *  - Auto-submit on time expiry
 *  - Results screen with score, pass/fail, per-question feedback
 *  - Retake support
 */
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import {
  CheckCircle2,
  XCircle,
  Clock,
  ChevronLeft,
  ChevronRight,
  Send,
  RotateCcw,
  Trophy,
  AlertTriangle,
  BookOpen,
  Download,
} from "lucide-react";
import { trpc } from "@/lib/trpc";

interface Question {
  id: number;
  question: string;
  type: "multiple_choice" | "true_false" | "short_answer";
  options?: string[];
  correctAnswer: string;
  explanation?: string;
  points: number;
}

interface QuizData {
  id: number;
  title: string;
  description?: string;
  questions: Question[];
  passingScore: number;
  timeLimitMinutes: number;
  allowRetake: number | boolean;
  maxAttempts: number;
}

interface AttemptResult {
  id: number;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  attemptNumber: number;
  answers: {
    questionId: number;
    answer: string;
    correct: boolean;
    pointsEarned: number;
  }[];
}

interface QuizModalProps {
  quizId: number | null;
  open: boolean;
  onClose: () => void;
  onComplete?: (passed: boolean, percentage: number) => void;
}

export function QuizModal({ quizId, open, onClose, onComplete }: QuizModalProps) {
  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(Date.now());

  // Fetch quiz data
  const { data: quiz, isLoading: quizLoading } = trpc.trainingQuiz.get.useQuery(
    { id: quizId!, randomize: true, adaptive: true },
    { enabled: !!quizId && open }
  );

  // Fetch previous attempts
  const { data: myAttempts } = trpc.trainingQuiz.myAttempts.useQuery(
    { quizId: quizId! },
    { enabled: !!quizId && open }
  );

  const submitAttempt = trpc.trainingQuiz.submitAttempt.useMutation();

  const questions: Question[] = useMemo(() => {
    if (!quiz?.questions) return [];
    return Array.isArray(quiz.questions) ? quiz.questions : [];
  }, [quiz]);

  const totalPoints = useMemo(
    () => questions.reduce((sum, q) => sum + (q.points || 1), 0),
    [questions]
  );

  // Timer
  useEffect(() => {
    if (!open || !quiz || !quiz.timeLimitMinutes || result) return;
    const totalSeconds = quiz.timeLimitMinutes * 60;
    setTimeLeft(totalSeconds);
    startTimeRef.current = Date.now();

    timerRef.current = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      const remaining = totalSeconds - elapsed;
      if (remaining <= 0) {
        setTimeLeft(0);
        // Auto-submit
        handleSubmit();
      } else {
        setTimeLeft(remaining);
      }
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [open, quiz, result]);

  // Reset state when quiz changes
  useEffect(() => {
    if (open && quizId) {
      setCurrentQ(0);
      setAnswers({});
      setResult(null);
      setSubmitting(false);
      startTimeRef.current = Date.now();
    }
  }, [open, quizId]);

  const handleAnswer = useCallback((questionId: number, value: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: value }));
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!quizId || submitting) return;
    setSubmitting(true);
    if (timerRef.current) clearInterval(timerRef.current);

    try {
      const answerArray = questions.map(q => ({
        questionId: q.id,
        answer: answers[q.id] || "",
      }));
      const timeTaken = Math.floor((Date.now() - startTimeRef.current) / 1000);

      const res = await submitAttempt.mutateAsync({
        quizId,
        answers: answerArray,
        timeTakenSeconds: timeTaken,
      });
      setResult(res);
      onComplete?.(res.passed, res.percentage);
    } catch (err: any) {
      console.error("Quiz submit error:", err);
    } finally {
      setSubmitting(false);
    }
  }, [quizId, questions, answers, submitting, submitAttempt, onComplete]);

  const handleRetake = useCallback(() => {
    setCurrentQ(0);
    setAnswers({});
    setResult(null);
    setSubmitting(false);
    startTimeRef.current = Date.now();
  }, []);

  const answeredCount = questions.filter(q => answers[q.id]?.trim()).length;
  const progress = questions.length > 0 ? (answeredCount / questions.length) * 100 : 0;

  const canRetake = quiz
    ? (quiz.allowRetake && (!quiz.maxAttempts || (myAttempts?.length || 0) < quiz.maxAttempts))
    : false;

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  // ─── Render ────────────────────────────────────────────────────────────────

  if (!open) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-0">
        {quizLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : !quiz ? (
          <div className="p-8 text-center text-muted-foreground">
            <AlertTriangle className="mx-auto mb-3 h-10 w-10" />
            <p>Quiz not found.</p>
          </div>
        ) : result ? (
          /* ── Results Screen ─────────────────────────────────────────── */
          <div className="p-6 space-y-6">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {result.passed ? (
                  <Trophy className="h-6 w-6 text-yellow-500" />
                ) : (
                  <AlertTriangle className="h-6 w-6 text-red-500" />
                )}
                {result.passed ? "Quiz Passed!" : "Quiz Not Passed"}
              </DialogTitle>
            </DialogHeader>

            <div className="text-center space-y-3">
              <div className={`text-5xl font-bold ${result.passed ? "text-green-600" : "text-red-600"}`}>
                {result.percentage}%
              </div>
              <p className="text-muted-foreground">
                {result.score} / {result.maxScore} points
                {quiz.passingScore > 0 && ` (${quiz.passingScore}% required to pass)`}
              </p>
              <Badge variant={result.passed ? "default" : "destructive"}>
                Attempt #{result.attemptNumber}
              </Badge>
            </div>

            {/* Per-question feedback */}
            <div className="space-y-3 max-h-80 overflow-y-auto">
              <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                Question Review
              </h4>
              {questions.map((q, i) => {
                const a = result.answers.find(ra => ra.questionId === q.id);
                return (
                  <div
                    key={q.id}
                    className={`p-3 rounded-lg border ${
                      a?.correct ? "border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950" : "border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {a?.correct ? (
                        <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5 shrink-0" />
                      ) : (
                        <XCircle className="h-5 w-5 text-red-600 mt-0.5 shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">
                          Q{i + 1}: {q.question}
                        </p>
                        {!a?.correct && (
                          <p className="text-xs mt-1">
                            <span className="text-muted-foreground">Your answer:</span>{" "}
                            <span className="text-red-600">{a?.answer || "(no answer)"}</span>
                            <br />
                            <span className="text-muted-foreground">Correct:</span>{" "}
                            <span className="text-green-600">{q.correctAnswer}</span>
                          </p>
                        )}
                        {q.explanation && (
                          <p className="text-xs text-muted-foreground mt-1 italic">
                            {q.explanation}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Certificate download */}
            {result.passed && (result as any).certificateUrl && (
              <div className="bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg p-4 text-center">
                <Trophy className="h-8 w-8 text-yellow-500 mx-auto mb-2" />
                <p className="text-sm font-medium text-green-700 dark:text-green-300 mb-2">
                  Your completion certificate is ready!
                </p>
                <Button
                  size="sm"
                  onClick={() => window.open((result as any).certificateUrl, '_blank')}
                  className="bg-green-600 hover:bg-green-700"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download Certificate
                </Button>
              </div>
            )}

            <div className="flex gap-3 pt-2">
              {canRetake && !result.passed && (
                <Button variant="outline" onClick={handleRetake} className="flex-1">
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Retake Quiz
                </Button>
              )}
              <Button onClick={onClose} className="flex-1">
                Done
              </Button>
            </div>
          </div>
        ) : (
          /* ── Quiz Taking Screen ─────────────────────────────────────── */
          <div className="flex flex-col h-full">
            {/* Header */}
            <div className="p-4 border-b space-y-3">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-base">
                  <BookOpen className="h-5 w-5" />
                  {quiz.title}
                  {(quiz as any).adaptiveLevel && (quiz as any).adaptiveLevel !== "standard" && (
                    <Badge variant="outline" className="ml-2 text-xs font-medium border-amber-500 text-amber-500">
                      {(quiz as any).adaptiveLevel === "hardest" ? "Advanced" : "Intermediate"} Difficulty
                    </Badge>
                  )}
                </DialogTitle>
              </DialogHeader>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>
                  Question {currentQ + 1} of {questions.length}
                </span>
                <div className="flex items-center gap-3">
                  <span>{answeredCount}/{questions.length} answered</span>
                  {timeLeft !== null && (
                    <Badge
                      variant={timeLeft < 60 ? "destructive" : "secondary"}
                      className="font-mono"
                    >
                      <Clock className="h-3 w-3 mr-1" />
                      {formatTime(timeLeft)}
                    </Badge>
                  )}
                </div>
              </div>
              <Progress value={progress} className="h-1.5" />
            </div>

            {/* Question */}
            <div className="flex-1 p-6 space-y-5">
              {questions[currentQ] && (
                <QuestionRenderer
                  question={questions[currentQ]}
                  index={currentQ}
                  answer={answers[questions[currentQ].id] || ""}
                  onAnswer={(val) => handleAnswer(questions[currentQ].id, val)}
                />
              )}
            </div>

            {/* Navigation */}
            <div className="p-4 border-t flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                disabled={currentQ === 0}
                onClick={() => setCurrentQ(c => c - 1)}
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Previous
              </Button>

              <div className="flex gap-1.5">
                {questions.map((q, i) => (
                  <button
                    key={q.id}
                    onClick={() => setCurrentQ(i)}
                    className={`w-7 h-7 rounded-full text-xs font-medium transition-colors ${
                      i === currentQ
                        ? "bg-primary text-primary-foreground"
                        : answers[q.id]?.trim()
                        ? "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>

              {currentQ < questions.length - 1 ? (
                <Button
                  size="sm"
                  onClick={() => setCurrentQ(c => c + 1)}
                >
                  Next
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={handleSubmit}
                  disabled={submitting || answeredCount === 0}
                >
                  {submitting ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  ) : (
                    <Send className="h-4 w-4 mr-1" />
                  )}
                  Submit
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── Question Renderer ────────────────────────────────────────────────────────

function QuestionRenderer({
  question,
  index,
  answer,
  onAnswer,
}: {
  question: Question;
  index: number;
  answer: string;
  onAnswer: (val: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <Badge variant="outline" className="mb-2">
          {question.points} {question.points === 1 ? "point" : "points"}
        </Badge>
        <h3 className="text-lg font-medium leading-snug">
          {index + 1}. {question.question}
        </h3>
      </div>

      {question.type === "multiple_choice" && question.options && (
        <RadioGroup value={answer} onValueChange={onAnswer} className="space-y-2">
          {question.options.map((opt, i) => (
            <div
              key={i}
              className={`flex items-center space-x-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                answer === opt
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/40"
              }`}
              onClick={() => onAnswer(opt)}
            >
              <RadioGroupItem value={opt} id={`q${question.id}-opt${i}`} />
              <Label
                htmlFor={`q${question.id}-opt${i}`}
                className="flex-1 cursor-pointer text-sm"
              >
                {opt}
              </Label>
            </div>
          ))}
        </RadioGroup>
      )}

      {question.type === "true_false" && (
        <RadioGroup value={answer} onValueChange={onAnswer} className="space-y-2">
          {["True", "False"].map((opt) => (
            <div
              key={opt}
              className={`flex items-center space-x-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                answer === opt
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/40"
              }`}
              onClick={() => onAnswer(opt)}
            >
              <RadioGroupItem value={opt} id={`q${question.id}-${opt}`} />
              <Label
                htmlFor={`q${question.id}-${opt}`}
                className="flex-1 cursor-pointer text-sm"
              >
                {opt}
              </Label>
            </div>
          ))}
        </RadioGroup>
      )}

      {question.type === "short_answer" && (
        <Textarea
          value={answer}
          onChange={(e) => onAnswer(e.target.value)}
          placeholder="Type your answer here..."
          className="min-h-[100px]"
        />
      )}
    </div>
  );
}

export default QuizModal;
