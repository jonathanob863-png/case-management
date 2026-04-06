import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Play, RotateCcw, CheckCircle2, XCircle, ChevronDown, ChevronUp, Copy, Save, Brain, Sparkles, FileText } from "lucide-react";
import { toast } from "sonner";

interface Props {
  caseId: number;
  caseRef: string;
}

interface StepResult {
  id: string;
  section: string;
  content: string;
  status: "complete" | "error";
}

const STEP_ICONS: Record<string, string> = {
  subject_profile: "👤",
  open_source_review: "🔍",
  risk_assessment: "⚠️",
  findings_analysis: "📊",
  recommendations: "📋",
  executive_summary: "📝",
};

export function AgenticInvestigationPanel({ caseId, caseRef }: Props) {

  const [results, setResults] = useState<StepResult[] | null>(null);
  const [expandedSteps, setExpandedSteps] = useState<Set<string>>(new Set());
  const [isRunning, setIsRunning] = useState(false);

  const runFullMut = trpc.agenticInvestigation.runFull.useMutation({
    onSuccess: (data) => {
      setResults(data.steps);
      setIsRunning(false);
      // Auto-expand executive summary
      setExpandedSteps(new Set(["executive_summary"]));
      toast.success(`Investigation Complete — ${data.completedSteps}/${data.totalSteps} sections drafted.`);
    },
    onError: (err) => {
      setIsRunning(false);
      toast.error(`Investigation Failed: ${err.message}`);
    },
  });

  const runStepMut = trpc.agenticInvestigation.runStep.useMutation({
    onSuccess: (data) => {
      setResults(prev => {
        if (!prev) return [data];
        const idx = prev.findIndex(r => r.id === data.id);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = data;
          return updated;
        }
        return [...prev, data];
      });
      toast.success(`${data.section} regenerated.`);
    },
  });

  const handleRunFull = () => {
    setIsRunning(true);
    setResults(null);
    runFullMut.mutate({ caseId });
  };

  const handleRetryStep = (stepId: string) => {
    const previousResults: Record<string, string> = {};
    results?.forEach(r => {
      if (r.status === "complete") previousResults[r.id] = r.content;
    });
    runStepMut.mutate({ caseId, stepId, previousResults });
  };

  const toggleStep = (stepId: string) => {
    setExpandedSteps(prev => {
      const next = new Set(prev);
      if (next.has(stepId)) next.delete(stepId);
      else next.add(stepId);
      return next;
    });
  };

  const copyAll = () => {
    if (!results) return;
    const text = results
      .filter(r => r.status === "complete")
      .map(r => `## ${r.section}\n\n${r.content}`)
      .join("\n\n---\n\n");
    navigator.clipboard.writeText(text);
    toast.success("Full investigation copied to clipboard.");
  };

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Brain size={16} className="text-purple-400" />
          <span className="text-sm font-semibold text-foreground">AI Full Investigation</span>
          <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-purple-500/30 text-purple-400">
            Agentic
          </Badge>
        </div>
        {results && (
          <Button size="sm" variant="ghost" className="h-6 text-xs text-muted-foreground" onClick={copyAll}>
            <Copy size={10} className="mr-1" /> Copy All
          </Button>
        )}
      </div>

      {/* Description */}
      {!results && !isRunning && (
        <p className="text-xs text-muted-foreground leading-relaxed">
          Run a 6-step AI investigation chain that builds a complete intelligence profile: subject background, 
          open source review, risk assessment, findings analysis, recommendations, and executive summary. 
          Each step feeds into the next for contextual accuracy.
        </p>
      )}

      {/* Run Button */}
      {!isRunning && !results && (
        <Button
          size="sm"
          className="w-full bg-purple-600 hover:bg-purple-700 text-white"
          onClick={handleRunFull}
        >
          <Play size={12} className="mr-1.5" />
          Run Full Investigation
        </Button>
      )}

      {/* Progress */}
      {isRunning && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-purple-400">
            <Loader2 size={14} className="animate-spin" />
            <span>Running investigation — this may take 30-60 seconds...</span>
          </div>
          <div className="space-y-1">
            {["subject_profile", "open_source_review", "risk_assessment", "findings_analysis", "recommendations", "executive_summary"].map((id, i) => (
              <div key={id} className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{STEP_ICONS[id]}</span>
                <span className="opacity-60">
                  {["Building Subject Profile", "Conducting Open Source Review", "Assessing Risk Indicators", "Analysing Findings", "Generating Recommendations", "Drafting Executive Summary"][i]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Results */}
      {results && (
        <div className="space-y-1.5">
          {results.map((step) => (
            <div key={step.id} className="border border-border/50 rounded-md overflow-hidden">
              {/* Step Header */}
              <button
                className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-muted/30 transition-colors"
                onClick={() => toggleStep(step.id)}
              >
                <div className="flex items-center gap-2">
                  <span>{STEP_ICONS[step.id] ?? "📄"}</span>
                  <span className="font-medium text-foreground">{step.section}</span>
                  {step.status === "complete" ? (
                    <CheckCircle2 size={12} className="text-green-500" />
                  ) : (
                    <XCircle size={12} className="text-red-500" />
                  )}
                </div>
                {expandedSteps.has(step.id) ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>

              {/* Step Content */}
              {expandedSteps.has(step.id) && (
                <div className="px-3 pb-3 border-t border-border/30">
                  <div className="text-xs text-foreground whitespace-pre-wrap leading-relaxed mt-2 max-h-60 overflow-y-auto">
                    {step.content}
                  </div>
                  <div className="flex gap-1.5 mt-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-5 text-[10px] text-muted-foreground"
                      onClick={() => {
                        navigator.clipboard.writeText(step.content);
                        toast.success(`${step.section} copied.`);
                      }}
                    >
                      <Copy size={9} className="mr-0.5" /> Copy
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-5 text-[10px] text-purple-400"
                      disabled={runStepMut.isPending}
                      onClick={() => handleRetryStep(step.id)}
                    >
                      {runStepMut.isPending && runStepMut.variables?.stepId === step.id ? (
                        <Loader2 size={9} className="animate-spin mr-0.5" />
                      ) : (
                        <RotateCcw size={9} className="mr-0.5" />
                      )}
                      Regenerate
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* Summary Stats */}
          <div className="flex items-center justify-between pt-2 border-t border-border/30">
            <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <CheckCircle2 size={10} className="text-green-500" />
                {results.filter(r => r.status === "complete").length} complete
              </span>
              {results.filter(r => r.status === "error").length > 0 && (
                <span className="flex items-center gap-1">
                  <XCircle size={10} className="text-red-500" />
                  {results.filter(r => r.status === "error").length} errors
                </span>
              )}
            </div>
            <Button
              size="sm"
              variant="outline"
              className="h-6 text-[10px] border-purple-500/30 text-purple-400 hover:bg-purple-500/10"
              onClick={handleRunFull}
            >
              <RotateCcw size={9} className="mr-1" /> Re-run All
            </Button>
          </div>

          {/* Saved note indicator */}
          <p className="text-[10px] text-muted-foreground flex items-center gap-1">
            <Save size={9} /> Results auto-saved as AI Investigation note on this case.
          </p>
        </div>
      )}
    </div>
  );
}
