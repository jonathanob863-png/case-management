import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import {
  Activity, AlertTriangle, CheckCircle2, Clock, Cpu, Loader2,
  Pause, Play, RefreshCw, Server, Shield, Zap, Eye, Radio,
  TrendingUp, BarChart3, Bell, Wrench, Brain, ChevronDown, ChevronRight,
  ExternalLink, Timer, CircleDot
} from "lucide-react";
import { useState, useMemo } from "react";
import { STALE_STANDARD } from "../lib/queryConfig";

// ─── Category metadata ──────────────────────────────────────────────────────

const CATEGORY_META: Record<string, { label: string; icon: typeof Shield; color: string; bg: string }> = {
  compliance:     { label: "Compliance",     icon: Shield,   color: "text-blue-400",   bg: "bg-blue-500/10" },
  intelligence:   { label: "Intelligence",   icon: Brain,    color: "text-purple-400", bg: "bg-purple-500/10" },
  monitoring:     { label: "Monitoring",      icon: Radio,    color: "text-emerald-400",bg: "bg-emerald-500/10" },
  maintenance:    { label: "Maintenance",     icon: Wrench,   color: "text-amber-400",  bg: "bg-amber-500/10" },
  notifications:  { label: "Notifications",   icon: Bell,     color: "text-rose-400",   bg: "bg-rose-500/10" },
};

const STATUS_META: Record<string, { label: string; color: string; dot: string }> = {
  success: { label: "Healthy",  color: "text-emerald-400", dot: "bg-emerald-400" },
  error:   { label: "Error",    color: "text-red-400",     dot: "bg-red-400" },
  running: { label: "Running",  color: "text-blue-400",    dot: "bg-blue-400 animate-pulse" },
  idle:    { label: "Idle",     color: "text-zinc-500",    dot: "bg-zinc-500" },
};

function formatDuration(ms: number | null): string {
  if (ms === null) return "—";
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`;
}

function formatInterval(ms: number): string {
  const mins = ms / 60000;
  if (mins < 60) return `${mins}m`;
  const hrs = mins / 60;
  if (hrs < 24) return `${hrs}h`;
  return `${hrs / 24}d`;
}

function timeAgo(ts: number | null): string {
  if (!ts) return "Never";
  const diff = Date.now() - ts;
  if (diff < 60000) return "Just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
}

function timeUntil(ts: number | null): string {
  if (!ts) return "—";
  const diff = ts - Date.now();
  if (diff < 0) return "Overdue";
  if (diff < 60000) return "< 1m";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
  return `${Math.floor(diff / 3600000)}h ${Math.floor((diff % 3600000) / 60000)}m`;
}

export default function JobMonitor() {
  const { user } = useAuth();

  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [selectedJob, setSelectedJob] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "running" | "error" | "idle">("all");

  const summaryQ = trpc.xyops.summary.useQuery(undefined, { staleTime: STALE_STANDARD, refetchInterval: 30000 });
  const jobsQ = trpc.xyops.listJobs.useQuery(undefined, { staleTime: STALE_STANDARD, refetchInterval: 15000 });
  const statusQ = trpc.xyops.status.useQuery(undefined, { staleTime: STALE_STANDARD });
  const triggerMut = trpc.xyops.triggerRun.useMutation({
    onSuccess: (data) => {
      if (data.triggered) {
        toast.success(`Job triggered — Job ID: ${data.jobId}`);
      } else {
        toast.error(data.message ?? "Connect xyOps to enable manual triggers");
      }
      jobsQ.refetch();
      summaryQ.refetch();
    },
  });

  const utils = trpc.useUtils();

  const jobs = useMemo(() => {
    if (!jobsQ.data?.jobs) return [];
    let list = jobsQ.data.jobs;
    if (filter === "running") list = list.filter(j => (j.definition as any)?.lastStatus === "running");
    if (filter === "error") list = list.filter(j => (j.definition as any)?.lastStatus === "error");
    if (filter === "idle") list = list.filter(j => (j.definition as any)?.lastStatus === "idle");
    return list;
  }, [jobsQ.data, filter]);

  const groupedJobs = useMemo(() => {
    const groups: Record<string, typeof jobs> = {};
    for (const j of jobs) {
      const cat = (j.definition as any)?.category ?? j.category ?? "other";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(j as any);
    }
    return groups;
  }, [jobs]);

  const summary = summaryQ.data;
  const isAdmin = user?.role === "admin";

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center space-y-3">
          <Shield className="w-12 h-12 text-zinc-600 mx-auto" />
          <p className="text-zinc-400">Admin access required to view the Job Monitor.</p>
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="space-y-6 p-6 max-w-[1400px] mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-zinc-100 flex items-center gap-2">
              <Cpu className="w-6 h-6 text-blue-400" />
              Job Monitor
            </h1>
            <p className="text-sm text-zinc-500 mt-1">
              {statusQ.data?.connected
                ? <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" /> Connected to xyOps</span>
                : <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> Local mode — {summary?.totalJobs ?? 0} jobs registered</span>
              }
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => { jobsQ.refetch(); summaryQ.refetch(); }}
              className="gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${jobsQ.isFetching ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Summary Cards */}
        {summary && (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
            <SummaryCard icon={Server} label="Total Jobs" value={summary.totalJobs} color="text-zinc-300" />
            <SummaryCard icon={Activity} label="Active" value={summary.activeJobs} color="text-blue-400" />
            <SummaryCard icon={CheckCircle2} label="Healthy" value={summary.successJobs} color="text-emerald-400" />
            <SummaryCard icon={AlertTriangle} label="Errors" value={summary.failedJobs} color="text-red-400" />
            <SummaryCard icon={TrendingUp} label="Total Runs" value={summary.totalRuns} color="text-purple-400" />
            <SummaryCard icon={BarChart3} label="Error Rate" value={`${summary.errorRate}%`} color={summary.errorRate > 5 ? "text-red-400" : "text-emerald-400"} />
          </div>
        )}

        {/* Category Distribution */}
        {summary && (
          <div className="flex flex-wrap gap-2">
            {Object.entries(summary.categories).map(([cat, count]) => {
              const meta = CATEGORY_META[cat];
              if (!meta || count === 0) return null;
              const Icon = meta.icon;
              return (
                <button
                  key={cat}
                  onClick={() => setExpandedCategory(expandedCategory === cat ? null : cat)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-colors ${
                    expandedCategory === cat
                      ? "border-zinc-500 bg-zinc-800"
                      : "border-zinc-800 bg-zinc-900/50 hover:border-zinc-700"
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${meta.color}`} />
                  <span className="text-xs text-zinc-300">{meta.label}</span>
                  <span className={`text-xs font-mono ${meta.color}`}>{count}</span>
                </button>
              );
            })}
            <div className="flex items-center gap-1 ml-auto">
              {(["all", "running", "error", "idle"] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                    filter === f
                      ? "bg-zinc-700 text-zinc-200"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {f === "all" ? "All" : f.charAt(0).toUpperCase() + f.slice(1)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Job List by Category */}
        {jobsQ.isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 animate-spin text-zinc-500" />
          </div>
        ) : (
          <div className="space-y-4">
            {Object.entries(groupedJobs).map(([cat, catJobs]) => {
              const meta = CATEGORY_META[cat] ?? { label: cat, icon: Zap, color: "text-zinc-400", bg: "bg-zinc-500/10" };
              const CatIcon = meta.icon;
              const isExpanded = expandedCategory === null || expandedCategory === cat;

              return (
                <div key={cat} className="border border-zinc-800 rounded-xl overflow-hidden bg-zinc-900/30">
                  <button
                    onClick={() => setExpandedCategory(expandedCategory === cat ? null : cat)}
                    className="w-full flex items-center justify-between px-4 py-3 hover:bg-zinc-800/50 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <CatIcon className={`w-4 h-4 ${meta.color}`} />
                      <span className="text-sm font-medium text-zinc-200">{meta.label}</span>
                      <Badge variant="outline" className="text-xs border-zinc-700 text-zinc-500">{catJobs.length}</Badge>
                    </div>
                    {isExpanded ? <ChevronDown className="w-4 h-4 text-zinc-600" /> : <ChevronRight className="w-4 h-4 text-zinc-600" />}
                  </button>

                  {isExpanded && (
                    <div className="border-t border-zinc-800">
                      {/* Table header */}
                      <div className="grid grid-cols-[1fr_100px_100px_100px_100px_80px_80px] gap-2 px-4 py-2 text-xs text-zinc-600 font-medium border-b border-zinc-800/50">
                        <span>Job Name</span>
                        <span>Status</span>
                        <span>Interval</span>
                        <span>Last Run</span>
                        <span>Duration</span>
                        <span>Runs</span>
                        <span>Actions</span>
                      </div>

                      {catJobs.map(job => {
                        const def = job.definition;
                        const status = def?.lastStatus ?? "idle";
                        const sMeta = STATUS_META[status] ?? STATUS_META.idle;

                        return (
                          <div
                            key={job.id}
                            className={`grid grid-cols-[1fr_100px_100px_100px_100px_80px_80px] gap-2 px-4 py-2.5 items-center border-b border-zinc-800/30 hover:bg-zinc-800/30 transition-colors cursor-pointer ${
                              selectedJob === job.id ? "bg-zinc-800/40" : ""
                            }`}
                            onClick={() => setSelectedJob(selectedJob === job.id ? null : job.id)}
                          >
                            {/* Name */}
                            <div className="flex items-center gap-2 min-w-0">
                              <span className={`w-2 h-2 rounded-full flex-shrink-0 ${sMeta.dot}`} />
                              <span className="text-sm text-zinc-200 truncate">{job.title}</span>
                            </div>

                            {/* Status */}
                            <span className={`text-xs font-medium ${sMeta.color}`}>{sMeta.label}</span>

                            {/* Interval */}
                            <span className="text-xs text-zinc-500 font-mono">
                              {def?.intervalMs ? formatInterval(def.intervalMs) : "—"}
                            </span>

                            {/* Last Run */}
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="text-xs text-zinc-500">
                                  {timeAgo(def?.lastRunAt ?? null)}
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                {def?.lastRunAt ? new Date(def.lastRunAt).toLocaleString() : "Never executed"}
                              </TooltipContent>
                            </Tooltip>

                            {/* Duration */}
                            <span className="text-xs text-zinc-500 font-mono">
                              {formatDuration(def?.lastDurationMs ?? null)}
                            </span>

                            {/* Runs */}
                            <div className="flex items-center gap-1">
                              <span className="text-xs text-zinc-400 font-mono">{def?.runCount ?? 0}</span>
                              {(def?.errorCount ?? 0) > 0 && (
                                <span className="text-xs text-red-400 font-mono">({def?.errorCount})</span>
                              )}
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-1" role="button" tabIndex={0} onClick={e => e.stopPropagation()}>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6"
                                    onClick={() => triggerMut.mutate({ id: job.id })}
                                    disabled={triggerMut.isPending}
                                  >
                                    <Play className="w-3 h-3 text-zinc-500 hover:text-emerald-400" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Trigger manual run</TooltipContent>
                              </Tooltip>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Selected Job Detail Panel */}
        {selectedJob && (
          <JobDetailPanel jobId={selectedJob} onClose={() => setSelectedJob(null)} />
        )}

        {/* Next Run Indicator */}
        {summary?.nextRunJob && (
          <div className="flex items-center gap-2 text-xs text-zinc-600 pt-2">
            <Timer className="w-3.5 h-3.5" />
            Next scheduled: <span className="text-zinc-400 font-medium">{summary.nextRunJob.title}</span>
            in <span className="text-zinc-400 font-mono">{timeUntil(summary.nextRunJob.nextRunAt)}</span>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}

// ─── Summary Card ───────────────────────────────────────────────────────────

function SummaryCard({ icon: Icon, label, value, color }: {
  icon: typeof Server;
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <div className="border border-zinc-800 rounded-xl bg-zinc-900/40 p-3 space-y-1">
      <div className="flex items-center gap-1.5">
        <Icon className={`w-3.5 h-3.5 ${color}`} />
        <span className="text-xs text-zinc-500">{label}</span>
      </div>
      <p className={`text-xl font-bold font-mono ${color}`}>{value}</p>
    </div>
  );
}

// ─── Job Detail Panel ───────────────────────────────────────────────────────

function JobDetailPanel({ jobId, onClose }: { jobId: string; onClose: () => void }) {
  const jobQ = trpc.xyops.getJob.useQuery({ id: jobId });
  const def = jobQ.data?.definition as any;

  if (jobQ.isLoading) {
    return (
      <Card className="border-zinc-800 bg-zinc-900/60">
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-zinc-500" />
        </CardContent>
      </Card>
    );
  }

  if (!def) return null;

  const status = def.lastStatus ?? "idle";
  const sMeta = STATUS_META[status] ?? STATUS_META.idle;
  const catMeta = CATEGORY_META[def.category] ?? CATEGORY_META.maintenance;
  const CatIcon = catMeta.icon;

  return (
    <Card className="border-zinc-800 bg-zinc-900/60">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${catMeta.bg}`}>
              <CatIcon className={`w-5 h-5 ${catMeta.color}`} />
            </div>
            <div>
              <CardTitle className="text-base text-zinc-100">{def.title}</CardTitle>
              <p className="text-xs text-zinc-500 mt-0.5">{def.id}</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} className="text-zinc-500">
            Close
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-zinc-400">{def.description}</p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <DetailItem label="Status" value={sMeta.label} valueClass={sMeta.color} />
          <DetailItem label="Interval" value={formatInterval(def.intervalMs)} />
          <DetailItem label="Last Run" value={timeAgo(def.lastRunAt)} />
          <DetailItem label="Duration" value={formatDuration(def.lastDurationMs)} />
          <DetailItem label="Total Runs" value={String(def.runCount)} />
          <DetailItem label="Errors" value={String(def.errorCount)} valueClass={def.errorCount > 0 ? "text-red-400" : undefined} />
          <DetailItem label="Next Run" value={timeUntil(def.nextRunAt)} />
          <DetailItem label="Source" value={jobQ.data?.source === "xyops" ? "xyOps Remote" : "Local Registry"} />
        </div>

        {def.lastError && (
          <div className="bg-red-500/5 border border-red-500/20 rounded-lg p-3">
            <p className="text-xs font-medium text-red-400 mb-1">Last Error</p>
            <p className="text-xs text-red-300/80 font-mono">{def.lastError}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DetailItem({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div>
      <p className="text-xs text-zinc-600">{label}</p>
      <p className={`text-sm font-medium ${valueClass ?? "text-zinc-300"}`}>{value}</p>
    </div>
  );
}
