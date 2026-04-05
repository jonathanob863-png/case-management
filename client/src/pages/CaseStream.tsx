import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useRegions } from "@/hooks/useRegions";
import { WORKFLOW_CONFIGS, getWorkflowConfig, SERVICE_TYPE_OPTIONS } from "@shared/workflowConfig";
import { WorkflowStageBadge } from "@/components/WorkflowProgressBar";
import { toast } from "sonner";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Layers, RefreshCw, Filter, AlertCircle, Clock, User, ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

// REGION_OPTIONS derived dynamically inside component via useRegions()

const SERVICE_TYPE_COLORS: Record<string, string> = {
  ORP: "bg-blue-500/10 text-primary border-blue-500/30",
  IR: "bg-red-500/10 text-red-400 border-red-500/30",
  DDRS: "bg-purple-500/10 text-purple-400 border-purple-500/30",
  FinCrime: "bg-orange-500/10 text-orange-400 border-orange-500/30",
  Crypto: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
  RA: "bg-cyan-500/10 text-cyan-400 border-cyan-500/30",
  Monitoring: "bg-green-500/10 text-green-400 border-green-500/30",
  LocationMonitor: "bg-teal-500/10 text-teal-400 border-teal-500/30",
  GDPR: "bg-pink-500/10 text-pink-400 border-pink-500/30",
  AdHoc: "bg-muted/10 text-muted-foreground border-border/30",
};

export default function CaseStream() {
  const { regions } = useRegions();
  const REGION_OPTIONS = [{ value: "all", label: "All Regions" }, ...regions.map(r => ({ value: r, label: r }))];
  const [selectedServiceType, setSelectedServiceType] = useState<string>("ORP");
  const [selectedRegion, setSelectedRegion] = useState<string>("all");

  const casesQuery = trpc.cms.cases.list.useQuery({
    region: selectedRegion !== "all" ? selectedRegion as any : undefined,
  });
  const allCases = casesQuery.data?.items ?? [];
  const isLoading = casesQuery.isLoading;
  const refetch = casesQuery.refetch;

  const updateWorkflow = trpc.cms.cases.updateWorkflowStage.useMutation({
    onSuccess: () => {
      toast.success("Workflow stage updated");
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const config = getWorkflowConfig(selectedServiceType);

  // Filter cases to the selected service type
  const filteredCases = useMemo(() => {
    return allCases.filter(c => {
      const st = (c as any).serviceType;
      if (!st) return selectedServiceType === "AdHoc"; // untyped cases go to AdHoc
      return st === selectedServiceType;
    });
  }, [allCases, selectedServiceType]);

  // Group cases by workflow stage
  const casesByStage = useMemo(() => {
    const grouped: Record<string, typeof filteredCases> = {};
    for (const stage of config.stages) {
      grouped[stage.id] = [];
    }
    for (const c of filteredCases) {
      const stage = (c as any).workflowStage ?? config.stages[0]?.id ?? "requested";
      if (grouped[stage]) {
        grouped[stage].push(c);
      } else {
        // Put in first stage if stage not found
        const firstStage = config.stages[0]?.id;
        if (firstStage && grouped[firstStage]) grouped[firstStage].push(c);
      }
    }
    return grouped;
  }, [filteredCases, config]);

  const handleAdvanceStage = (caseId: number, currentStageId: string) => {
    const currentIdx = config.stages.findIndex(s => s.id === currentStageId);
    if (currentIdx === -1 || currentIdx >= config.stages.length - 1) {
      toast.info("Case is already at the final stage");
      return;
    }
    const nextStage = config.stages[currentIdx + 1];
    updateWorkflow.mutate({ id: caseId, serviceType: selectedServiceType, workflowStage: nextStage.id });
  };

  const handleSetStage = (caseId: number, stageId: string) => {
    updateWorkflow.mutate({ id: caseId, serviceType: selectedServiceType, workflowStage: stageId });
  };

  const totalCases = filteredCases.length;

  return (
    <div className="p-4 md:p-6 space-y-6 min-h-screen">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-blue-500/10">
            <Layers className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Case Stream</h1>
            <p className="text-sm text-muted-foreground">Kanban workflow view by service type</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center p-4 rounded-lg border border-border bg-card">
        <Filter className="h-4 w-4 text-muted-foreground" />
        <div className="flex flex-wrap gap-3 flex-1">
          <Select value={selectedServiceType} onValueChange={setSelectedServiceType}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Service Type" />
            </SelectTrigger>
            <SelectContent>
              {SERVICE_TYPE_OPTIONS.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={selectedRegion} onValueChange={setSelectedRegion}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Region" />
            </SelectTrigger>
            <SelectContent>
              {REGION_OPTIONS.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{totalCases}</span> {config.label} cases
        </div>
      </div>

      {/* Kanban Board */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <RefreshCw className="h-6 w-6 text-muted-foreground animate-spin" />
        </div>
      ) : (
        <div className="overflow-x-auto pb-4">
          <div className="flex gap-4 min-w-max">
            {config.stages.map((stage) => {
              const stageCases = casesByStage[stage.id] ?? [];
              return (
                <div
                  key={stage.id}
                  className="w-72 flex-shrink-0 flex flex-col gap-3"
                >
                  {/* Stage Header */}
                  <div className={cn(
                    "flex items-center justify-between px-3 py-2 rounded-lg border",
                    stage.isTerminal ? "border-green-500/30 bg-green-500/5" : "border-border bg-muted/30"
                  )}>
                    <div className="flex items-center gap-2">
                      <div className={cn("w-2 h-2 rounded-full", stage.color)} />
                      <span className="text-sm font-semibold text-foreground">{stage.label}</span>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {stageCases.length}
                    </Badge>
                  </div>

                  {/* Stage Description */}
                  <p className="text-xs text-muted-foreground px-1 -mt-1">{stage.description}</p>

                  {/* Cases in this stage */}
                  <div className="flex flex-col gap-2 min-h-[120px]">
                    {stageCases.length === 0 ? (
                      <div className="flex items-center justify-center h-24 border border-dashed border-border rounded-lg">
                        <span className="text-xs text-muted-foreground/50">No cases</span>
                      </div>
                    ) : (
                      stageCases.map((c: any) => (
                        <CaseCard
                          key={c.id}
                          caseData={c}
                          stage={stage}
                          isLastStage={stage.isTerminal}
                          onAdvance={() => handleAdvanceStage(c.id, stage.id)}
                          onSetStage={(stageId) => handleSetStage(c.id, stageId)}
                          allStages={config.stages}
                          serviceType={selectedServiceType}
                          isUpdating={updateWorkflow.isPending}
                        />
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty state */}
      {!isLoading && totalCases === 0 && (
        <div className="flex flex-col items-center justify-center h-48 gap-3 text-center">
          <AlertCircle className="h-10 w-10 text-muted-foreground/30" />
          <div>
            <p className="text-foreground font-medium">No {config.label} cases found</p>
            <p className="text-sm text-muted-foreground mt-1">
              Cases will appear here once they are assigned a service type in Case Management.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

interface CaseCardProps {
  caseData: any;
  stage: any;
  isLastStage?: boolean;
  onAdvance: () => void;
  onSetStage: (stageId: string) => void;
  allStages: any[];
  serviceType: string;
  isUpdating: boolean;
}

function CaseCard({ caseData, stage, isLastStage, onAdvance, onSetStage, allStages, serviceType, isUpdating }: CaseCardProps) {
  const [showStageMenu, setShowStageMenu] = useState(false);

  const daysOpen = Math.floor((Date.now() - new Date(caseData.createdAt).getTime()) / 86400000);
  const isOverdue = caseData.dueDate && new Date(caseData.dueDate) < new Date();

  return (
    <div className={cn(
      "rounded-lg border p-3 space-y-2 bg-card hover:border-blue-500/40 transition-all",
      isOverdue && "border-red-500/40",
      caseData.priority === "high" && "border-l-2 border-l-orange-500"
    )}>
      {/* Case ref + priority */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-mono text-muted-foreground">{caseData.caseRef}</span>
        <div className="flex items-center gap-1">
          {caseData.priority === "high" && (
            <Badge className="text-xs bg-orange-500/20 text-orange-400 border-orange-500/30 px-1.5 py-0">High</Badge>
          )}
          {isOverdue && (
            <AlertCircle className="h-3 w-3 text-red-400" />
          )}
        </div>
      </div>

      {/* Title */}
      <p className="text-sm font-medium text-foreground leading-tight line-clamp-2">{caseData.title}</p>

      {/* Meta */}
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        {caseData.analyst && (
          <span className="flex items-center gap-1">
            <User className="h-3 w-3" />
            {caseData.analyst.split(" ")[0]}
          </span>
        )}
        <span className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {daysOpen}d
        </span>
        <Badge variant="outline" className="text-xs px-1.5 py-0">
          {caseData.region}
        </Badge>
      </div>

      {/* Actions */}
      {!isLastStage && (
        <div className="flex gap-2 pt-1">
          <Button
            size="sm"
            variant="outline"
            className="flex-1 h-7 text-xs gap-1"
            onClick={onAdvance}
            disabled={isUpdating}
          >
            Advance <ChevronRight className="h-3 w-3" />
          </Button>
          <div className="relative">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs px-2"
              onClick={() => setShowStageMenu(!showStageMenu)}
            >
              ···
            </Button>
            {showStageMenu && (
              <div className="absolute right-0 top-8 z-50 bg-popover border border-border rounded-lg shadow-lg py-1 min-w-[160px]">
                {allStages.map(s => (
                  <button
                    key={s.id}
                    className="w-full text-left px-3 py-1.5 text-xs hover:bg-muted flex items-center gap-2"
                    onClick={() => { onSetStage(s.id); setShowStageMenu(false); }}
                  >
                    <div className={cn("w-2 h-2 rounded-full flex-shrink-0", s.color)} />
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
