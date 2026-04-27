import { trpc } from "@/lib/trpc";
import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import {
  X, ChevronRight, ChevronLeft, CheckCircle2, Circle,
  LayoutDashboard, Briefcase, Shield, FileText, Users,
  Bot, BarChart3, Settings, Compass, Sparkles, RotateCcw,
} from "lucide-react";

const STEP_ICONS: Record<string, React.ReactNode> = {
  welcome: <Sparkles className="w-6 h-6" />,
  hub: <LayoutDashboard className="w-6 h-6" />,
  cases: <Briefcase className="w-6 h-6" />,
  razor: <Compass className="w-6 h-6" />,
  compliance: <Shield className="w-6 h-6" />,
  reports: <FileText className="w-6 h-6" />,
  scorecard: <BarChart3 className="w-6 h-6" />,
  sop_bot: <Bot className="w-6 h-6" />,
  dashboard: <LayoutDashboard className="w-6 h-6" />,
  profile: <Settings className="w-6 h-6" />,
};

const STEP_ROUTES: Record<string, string> = {
  hub: "/my-dashboard",
  cases: "/cases",
  razor: "/razor",
  compliance: "/compliance-audit-log",
  reports: "/report-builder",
  scorecard: "/scorecard",
  sop_bot: "/help-centre",
  dashboard: "/my-dashboard",
  profile: "/settings",
};

const STEP_COLORS: Record<string, string> = {
  welcome: "from-emerald-500 to-teal-600",
  hub: "from-blue-500 to-indigo-600",
  cases: "from-amber-500 to-orange-600",
  razor: "from-purple-500 to-violet-600",
  compliance: "from-red-500 to-rose-600",
  reports: "from-cyan-500 to-blue-600",
  scorecard: "from-green-500 to-emerald-600",
  sop_bot: "from-pink-500 to-fuchsia-600",
  dashboard: "from-indigo-500 to-blue-600",
  profile: "from-slate-500 to-gray-600",
};

export default function OnboardingWizard() {
  const [, navigate] = useLocation();
  const { data, isLoading, refetch } = trpc.onboardingWizard.getProgress.useQuery();
  const completeMut = trpc.onboardingWizard.completeStep.useMutation({ onSuccess: () => refetch() });
  const dismissMut = trpc.onboardingWizard.dismiss.useMutation({ onSuccess: () => refetch() });
  const resetMut = trpc.onboardingWizard.reset.useMutation({ onSuccess: () => refetch() });

  const [currentStep, setCurrentStep] = useState(0);
  const [showWelcome, setShowWelcome] = useState(false);
  const [showChecklist, setShowChecklist] = useState(false);

  useEffect(() => {
    if (data && data.isNewUser && !data.dismissed) {
      setShowWelcome(true);
    }
  }, [data]);

  // Keyboard navigation for the tour
  useEffect(() => {
    if (!showWelcome || !data) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "Enter") {
        if (currentStep < data.steps.length - 1) setCurrentStep(s => s + 1);
      } else if (e.key === "ArrowLeft") {
        if (currentStep > 0) setCurrentStep(s => s - 1);
      } else if (e.key === "Escape") {
        dismissMut.mutate();
        setShowWelcome(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [showWelcome, currentStep, data]);

  if (isLoading || !data) return null;
  if (data.dismissed && !showChecklist) {
    return (
      <OnboardingProgressButton
        progress={data.progressPercent}
        completedCount={data.completedCount}
        totalSteps={data.totalSteps}
        onClick={() => setShowChecklist(true)}
        onReset={() => resetMut.mutate()}
      />
    );
  }

  // Welcome overlay
  if (showWelcome) {
    const step = data.steps[currentStep];
    if (!step) return null;

    return (
      <div className="fixed inset-0 z-[100] bg-slate-950/95 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="w-full max-w-2xl">
          {/* Progress bar */}
          <div className="flex items-center gap-1 mb-6">
            {data.steps.map((s, i) => (
              <div
                key={s.id}
                className={`h-1 flex-1 rounded-full transition-all ${
                  i < currentStep ? "bg-emerald-500" :
                  i === currentStep ? "bg-emerald-400" : "bg-slate-700"
                }`}
              />
            ))}
          </div>

          {/* Step card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
            {/* Step header with gradient */}
            <div className={`bg-gradient-to-r ${STEP_COLORS[step.id] || "from-emerald-500 to-teal-600"} p-8`}>
              <div className="flex items-center gap-3 text-white/80 text-sm mb-3">
                <span>Step {currentStep + 1} of {data.steps.length}</span>
                <span className="opacity-50">•</span>
                <span className="capitalize">{step.workspace}</span>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-xl bg-white/20 flex items-center justify-center text-white">
                  {STEP_ICONS[step.id] || <Circle className="w-6 h-6" />}
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-white">{step.title}</h2>
                  <p className="text-white/80 mt-1">{step.description}</p>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="p-6 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {step.completed ? (
                  <span className="flex items-center gap-1.5 text-emerald-400 text-sm font-medium">
                    <CheckCircle2 className="w-4 h-4" /> Completed
                  </span>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => {
                      completeMut.mutate({ stepId: step.id });
                      if (STEP_ROUTES[step.id]) {
                        navigate(STEP_ROUTES[step.id]);
                        setShowWelcome(false);
                      }
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    Go to {step.title.split(" ").slice(-1)[0]}
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
                  disabled={currentStep === 0}
                  className="text-slate-400 hover:text-white"
                >
                  <ChevronLeft className="w-4 h-4 mr-1" /> Back
                </Button>
                {currentStep < data.steps.length - 1 ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCurrentStep(currentStep + 1)}
                    className="text-slate-400 hover:text-white"
                  >
                    Next <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => {
                      dismissMut.mutate();
                      setShowWelcome(false);
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    Finish Tour
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Skip link + keyboard hint */}
          <div className="text-center mt-4 space-y-2">
            <button
              onClick={() => {
                dismissMut.mutate();
                setShowWelcome(false);
              }}
              className="text-sm text-slate-500 hover:text-slate-300 transition-colors"
            >
              Skip tour — I'll explore on my own
            </button>
            <p className="text-xs text-slate-600">
              Use <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-slate-400 text-[10px] font-mono">←</kbd> <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-slate-400 text-[10px] font-mono">→</kbd> to navigate · <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-slate-400 text-[10px] font-mono">Esc</kbd> to skip
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Checklist sidebar
  if (showChecklist) {
    return (
      <>
        <div className="fixed inset-0 z-[90] bg-black/40" role="button" tabIndex={0} onClick={() => setShowChecklist(false)} />
        <div className="fixed right-0 top-0 bottom-0 z-[95] w-96 bg-slate-900 border-l border-slate-800 shadow-2xl overflow-y-auto">
          <div className="p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-semibold text-white">Getting Started</h3>
                <p className="text-sm text-slate-400 mt-0.5">{data.completedCount} of {data.totalSteps} completed</p>
              </div>
              <button onClick={() => setShowChecklist(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Progress bar */}
            <div className="mb-6">
              <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-500"
                  style={{ width: `${data.progressPercent}%` }}
                />
              </div>
              <p className="text-xs text-slate-500 mt-1.5">{data.progressPercent}% complete</p>
            </div>

            {/* Steps */}
            <div className="space-y-2">
              {data.steps.map((step, i) => (
                <button
                  key={step.id}
                  onClick={() => {
                    if (!step.completed) {
                      completeMut.mutate({ stepId: step.id });
                    }
                    if (STEP_ROUTES[step.id]) {
                      navigate(STEP_ROUTES[step.id]);
                      setShowChecklist(false);
                    }
                  }}
                  className={`w-full text-left p-3 rounded-xl transition-all ${
                    step.completed
                      ? "bg-emerald-500/10 border border-emerald-500/20"
                      : "bg-slate-800/50 border border-slate-700/50 hover:bg-slate-800 hover:border-slate-600"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`mt-0.5 ${step.completed ? "text-emerald-400" : "text-slate-500"}`}>
                      {step.completed ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <div className="w-5 h-5 rounded-full border-2 border-slate-600 flex items-center justify-center text-xs text-slate-500">
                          {i + 1}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-medium ${step.completed ? "text-emerald-300 line-through" : "text-white"}`}>
                        {step.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{step.description}</p>
                    </div>
                    <div className={`text-slate-600 ${step.completed ? "text-emerald-600" : ""}`}>
                      {STEP_ICONS[step.id] || <Circle className="w-4 h-4" />}
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* Actions */}
            <div className="mt-6 pt-4 border-t border-slate-800 space-y-2">
              {data.progressPercent === 100 && (
                <div className="text-center py-3">
                  <Sparkles className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                  <p className="text-sm font-medium text-emerald-300">All steps completed!</p>
                  <p className="text-xs text-slate-500 mt-1">You're ready to use TriveraCore at full capacity</p>
                </div>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => resetMut.mutate()}
                className="w-full text-slate-400 hover:text-white text-xs"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                Restart Tour
              </Button>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <OnboardingProgressButton
      progress={data.progressPercent}
      completedCount={data.completedCount}
      totalSteps={data.totalSteps}
      onClick={() => setShowChecklist(true)}
      onReset={() => resetMut.mutate()}
    />
  );
}

function OnboardingProgressButton({
  progress,
  completedCount,
  totalSteps,
  onClick,
  onReset,
}: {
  progress: number;
  completedCount: number;
  totalSteps: number;
  onClick: () => void;
  onReset: () => void;
}) {
  if (progress === 100) return null; // Hide when complete

  return (
    <div className="fixed bottom-6 right-6 z-50">
      <button
        onClick={onClick}
        className="group relative flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-full pl-4 pr-5 py-2.5 shadow-lg hover:bg-slate-700 transition-all"
      >
        {/* Circular progress */}
        <div className="relative w-8 h-8">
          <svg className="w-8 h-8 -rotate-90" viewBox="0 0 32 32">
            <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="3" className="text-slate-700" />
            <circle
              cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="3"
              className="text-emerald-400"
              strokeDasharray={`${(progress / 100) * 81.68} 81.68`}
              strokeLinecap="round"
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold text-emerald-400">
            {completedCount}
          </span>
        </div>
        <div className="text-left">
          <p className="text-xs font-medium text-white">Getting Started</p>
          <p className="text-[10px] text-slate-400">{completedCount}/{totalSteps} steps</p>
        </div>
      </button>
    </div>
  );
}
