import { WORKFLOW_CONFIGS, getWorkflowConfig, WorkflowStage } from "@shared/workflowConfig";
import { CheckCircle2, Circle, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface WorkflowProgressBarProps {
  serviceType: string | null | undefined;
  currentStage: string | null | undefined;
  onStageClick?: (stageId: string) => void;
  compact?: boolean;
}

const STAGE_COLORS: Record<string, string> = {
  "bg-slate-500": "bg-slate-500",
  "bg-blue-500": "bg-blue-500",
  "bg-indigo-500": "bg-indigo-500",
  "bg-cyan-500": "bg-cyan-500",
  "bg-yellow-500": "bg-yellow-500",
  "bg-orange-500": "bg-orange-500",
  "bg-amber-500": "bg-amber-500",
  "bg-red-500": "bg-red-500",
  "bg-purple-500": "bg-purple-500",
  "bg-green-500": "bg-green-500",
};

export function WorkflowProgressBar({ serviceType, currentStage, onStageClick, compact = false }: WorkflowProgressBarProps) {
  const config = getWorkflowConfig(serviceType);
  const stages = config.stages;

  const currentIndex = stages.findIndex(s => s.id === currentStage);
  const effectiveIndex = currentIndex === -1 ? -1 : currentIndex;

  if (compact) {
    return (
      <div className="flex items-center gap-1 flex-wrap">
        {stages.map((stage, idx) => {
          const isCompleted = idx < effectiveIndex;
          const isCurrent = idx === effectiveIndex;
          return (
            <div key={stage.id} className="flex items-center gap-1">
              <button
                onClick={() => onStageClick?.(stage.id)}
                className={cn(
                  "text-xs px-2 py-0.5 rounded-full font-medium transition-all",
                  isCompleted && "bg-green-500/20 text-green-400 line-through opacity-60",
                  isCurrent && `${STAGE_COLORS[stage.color] || "bg-blue-500"} text-foreground shadow-sm`,
                  !isCompleted && !isCurrent && "bg-muted text-muted-foreground",
                  onStageClick && "cursor-pointer hover:opacity-80"
                )}
              >
                {stage.label}
              </button>
              {idx < stages.length - 1 && (
                <ChevronRight className="h-3 w-3 text-muted-foreground/40" />
              )}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{config.label} Workflow</span>
        <span>
          {effectiveIndex >= 0 ? `Stage ${effectiveIndex + 1} of ${stages.length}` : "Not started"}
        </span>
      </div>

      {/* Progress track */}
      <div className="relative">
        <div className="absolute top-4 left-0 right-0 h-0.5 bg-muted" />
        <div
          className="absolute top-4 left-0 h-0.5 bg-blue-500 transition-all duration-500"
          style={{ width: effectiveIndex >= 0 ? `${(effectiveIndex / (stages.length - 1)) * 100}%` : "0%" }}
        />
        <div className="relative flex justify-between">
          {stages.map((stage, idx) => {
            const isCompleted = idx < effectiveIndex;
            const isCurrent = idx === effectiveIndex;
            const isPending = idx > effectiveIndex;
            return (
              <div
                key={stage.id}
                className="flex flex-col items-center gap-1.5"
                style={{ width: `${100 / stages.length}%` }}
              >
                <button
                  onClick={() => onStageClick?.(stage.id)}
                  title={stage.description}
                  className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all z-10 relative bg-background",
                    isCompleted && "border-green-500 bg-green-500 text-foreground",
                    isCurrent && "border-blue-500 bg-blue-500 text-foreground shadow-lg scale-110",
                    isPending && "border-muted-foreground/30 text-muted-foreground/40",
                    onStageClick && "cursor-pointer hover:scale-105"
                  )}
                >
                  {isCompleted ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <span className="text-xs font-bold">{idx + 1}</span>
                  )}
                </button>
                <span className={cn(
                  "text-xs text-center leading-tight max-w-[60px]",
                  isCurrent && "text-blue-400 font-semibold",
                  isCompleted && "text-green-400",
                  isPending && "text-muted-foreground/50"
                )}>
                  {stage.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Current stage description */}
      {effectiveIndex >= 0 && stages[effectiveIndex] && (
        <p className="text-xs text-muted-foreground bg-muted/30 rounded px-3 py-2">
          <span className="font-medium text-foreground">Current: </span>
          {stages[effectiveIndex].description}
        </p>
      )}
    </div>
  );
}

export function WorkflowStageBadge({ serviceType, currentStage }: { serviceType?: string | null; currentStage?: string | null }) {
  if (!currentStage) return null;
  const config = getWorkflowConfig(serviceType);
  const stage = config.stages.find(s => s.id === currentStage);
  if (!stage) return null;
  return (
    <span className={cn(
      "inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full text-foreground font-medium",
      STAGE_COLORS[stage.color] || "bg-blue-500"
    )}>
      {stage.label}
    </span>
  );
}
