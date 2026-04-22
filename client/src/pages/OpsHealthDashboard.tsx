import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Activity, Shield, AlertTriangle, TrendingUp, TrendingDown,
  Minus, Heart, Zap, FileText, Users, Radio, CheckCircle,
  XCircle, Clock, RefreshCw, Play, UserCheck, RotateCcw, Save,
  Plus, Trash2, ToggleLeft, ToggleRight, Pencil, History, Code2, TestTube2, Layers,
  Database, Search, Download, Timer, ChevronDown, Settings
} from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageLoadingState } from "@/components/PageLoadingState";
import { STALE_REALTIME, STALE_STABLE } from "../lib/queryConfig";

// ─── Score Colour Helpers ────────────────────────────────────────────────────

function scoreColor(score: number): string {
  if (score >= 9) return "text-green-400";
  if (score >= 7) return "text-emerald-400";
  if (score >= 5) return "text-yellow-400";
  if (score >= 3) return "text-orange-400";
  return "text-red-400";
}

function scoreBg(score: number): string {
  if (score >= 9) return "bg-green-500";
  if (score >= 7) return "bg-emerald-500";
  if (score >= 5) return "bg-yellow-500";
  if (score >= 3) return "bg-orange-500";
  return "bg-red-500";
}

function trendIcon(trend: string) {
  if (trend === "improving") return <TrendingUp className="w-4 h-4 text-green-400" />;
  if (trend === "declining") return <TrendingDown className="w-4 h-4 text-red-400" />;
  return <Minus className="w-4 h-4 text-muted-foreground" />;
}

function dimensionIcon(name: string) {
  if (name.includes("RAZOR")) return <Radio className="w-4 h-4" />;
  if (name.includes("Case")) return <FileText className="w-4 h-4" />;
  if (name.includes("Report")) return <Zap className="w-4 h-4" />;
  if (name.includes("System")) return <Activity className="w-4 h-4" />;
  if (name.includes("Team")) return <Users className="w-4 h-4" />;
  return <Heart className="w-4 h-4" />;
}

const RISK_BADGE: Record<string, string> = {
  low: "bg-green-500/20 text-green-300",
  medium: "bg-yellow-500/20 text-yellow-300",
  high: "bg-orange-500/20 text-orange-300",
  critical: "bg-red-600/20 text-red-300",
};

const CANARY_STATUS: Record<string, string> = {
  monitoring: "bg-blue-500/20 text-blue-300",
  passed: "bg-green-500/20 text-green-300",
  failed: "bg-red-500/20 text-red-300",
  expired: "bg-muted/20 text-foreground",
};

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function OpsHealthDashboard() {
  const [activeTab, setActiveTab] = useState("health");
  const [guardrailTest, setGuardrailTest] = useState("");
  const [canaryDesc, setCanaryDesc] = useState("");
  const [canaryHours, setCanaryHours] = useState(24);

  const health = trpc.opsHealth.getCurrentHealth.useQuery(undefined, { staleTime: STALE_REALTIME, refetchInterval: 60000 });
  const history = trpc.opsHealth.getHealthHistory.useQuery({ days: 30 });
  const guardrailHistory = trpc.opsHealth.getGuardrailHistory.useQuery({ limit: 50 });
  const canaries = trpc.opsHealth.listCanaries.useQuery({ status: "all", limit: 20 });

  const checkGuardrail = trpc.opsHealth.checkGuardrail.useQuery(
    { actionDescription: guardrailTest }, { staleTime: STALE_REALTIME, enabled: guardrailTest.length > 5 });

  const createCanary = trpc.opsHealth.createCanary.useMutation({
    onSuccess: () => { canaries.refetch(); toast.success("Canary baseline created"); setCanaryDesc(""); },
    onError: (e: any) => toast.error(e.message),
  });

  const h = health.data;

  return (
    <PageLoadingState isLoading={health.isLoading} error={health.error ? { message: health.error.message } : null}>
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Heart className="w-6 h-6 text-primary" />
              Operations Health
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Composite health score across 5 operational dimensions — inspired by autonomous ops monitoring
            </p>
          </div>
          <HealthScoreBadge />
        </div>
        <Button variant="outline" size="sm" onClick={() => health.refetch()}>
          <RefreshCw className="w-4 h-4 mr-1" /> Refresh
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="health"><Heart className="w-4 h-4 mr-1" /> Health Score</TabsTrigger>
          <TabsTrigger value="guardrails"><Shield className="w-4 h-4 mr-1" /> Safety Guardrails</TabsTrigger>
          <TabsTrigger value="canary"><Radio className="w-4 h-4 mr-1" /> Canary Monitor</TabsTrigger>
          <TabsTrigger value="thresholds"><UserCheck className="w-4 h-4 mr-1" /> Role Thresholds</TabsTrigger>
          <TabsTrigger value="customrules"><Code2 className="w-4 h-4 mr-1" /> Custom Rules</TabsTrigger>
          <TabsTrigger value="syshealth"><Activity className="w-4 h-4 mr-1" /> System Health</TabsTrigger>
          <TabsTrigger value="slowqueries"><Database className="w-4 h-4 mr-1" /> Slow Queries</TabsTrigger>
          <TabsTrigger value="responsetime"><Timer className="w-4 h-4 mr-1" /> Response Time</TabsTrigger>
          <TabsTrigger value="indexsuggestions"><Search className="w-4 h-4 mr-1" /> Suggested Indexes</TabsTrigger>
        </TabsList>

        {/* ─── HEALTH SCORE TAB ─────────────────────────────────────────── */}
        <TabsContent value="health" className="space-y-6">
          {h && (
            <>
              {/* Composite Score Hero */}
              <Card className="border-primary/30">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-6">
                      <div className="text-center">
                        <div className={`text-6xl font-black ${scoreColor(h.composite)}`}>
                          {h.composite.toFixed(1)}
                        </div>
                        <div className="text-sm text-muted-foreground mt-1">out of 10</div>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 text-lg font-semibold">
                          {trendIcon(h.trend)}
                          <span className="capitalize">{h.trend}</span>
                        </div>
                        {h.previousComposite !== null && (
                          <div className="text-sm text-muted-foreground">
                            Previous: {h.previousComposite.toFixed(1)} ({h.composite > h.previousComposite ? "+" : ""}{(h.composite - h.previousComposite).toFixed(1)})
                          </div>
                        )}
                        <div className="text-sm text-muted-foreground mt-1">
                          Bottleneck: <span className="text-foreground font-medium">{h.bottleneck}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right text-xs text-muted-foreground">
                      Last updated: {new Date(h.generatedAt).toLocaleString()}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Dimension Bars */}
              <div className="grid grid-cols-1 gap-3">
                {h.dimensions.map((dim: any) => (
                  <Card key={dim.name}>
                    <CardContent className="pt-4 pb-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {dimensionIcon(dim.name)}
                          <span className="font-medium text-sm">{dim.name}</span>
                          <Badge variant="outline" className="text-xs">{(dim.weight * 100).toFixed(0)}% weight</Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-lg font-bold ${scoreColor(dim.score)}`}>{dim.score.toFixed(1)}</span>
                          <Badge className={dim.label === "Excellent" ? "bg-green-500/20 text-green-300" : dim.label === "Good" ? "bg-emerald-500/20 text-emerald-300" : dim.label === "Fair" ? "bg-yellow-500/20 text-yellow-300" : "bg-red-500/20 text-red-300"}>
                            {dim.label}
                          </Badge>
                        </div>
                      </div>
                      <div className="h-3 bg-muted/30 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full transition-all ${scoreBg(dim.score)}`} style={{ width: `${dim.score * 10}%` }} />
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">{dim.detail}</div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          )}

          {/* History */}
          {Array.isArray(history.data) && history.data.length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Health History (Last 30 Days)</CardTitle></CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="border-b border-border/50 text-muted-foreground">
                      <th className="text-left py-2">Date</th>
                      <th className="text-right">Composite</th>
                      <th className="text-right">RAZOR</th>
                      <th className="text-right">Cases</th>
                      <th className="text-right">Reports</th>
                      <th className="text-right">Ops</th>
                      <th className="text-right">Team</th>
                      <th className="text-left pl-3">Bottleneck</th>
                    </tr></thead>
                    <tbody>
                      {(history.data ?? []).slice(-10).map((row: any) => (
                        <tr key={row.id} className="border-b border-border/30">
                          <td className="py-1.5">{new Date(Number(row.createdAt)).toLocaleDateString()}</td>
                          <td className={`text-right font-bold ${scoreColor(Number(row.compositeScore))}`}>{Number(row.compositeScore).toFixed(1)}</td>
                          <td className="text-right">{row.razorScore ?? "—"}</td>
                          <td className="text-right">{row.caseScore ?? "—"}</td>
                          <td className="text-right">{row.reportScore ?? "—"}</td>
                          <td className="text-right">{row.opsScore ?? "—"}</td>
                          <td className="text-right">{row.teamScore ?? "—"}</td>
                          <td className="text-left pl-3 text-muted-foreground text-xs">{row.bottleneck}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Health Score History Chart */}
          <HealthScoreHistoryPanel />

          {/* Anomaly Detection History */}
          <AnomalyHistoryPanel />

          {/* PDF Report Download */}
          <PdfReportPanel />

          {/* Email Digest Config */}
          <DigestConfigPanel />
        </TabsContent>

        {/* ─── SAFETY GUARDRAILS TAB ────────────────────────────────────── */}
        <TabsContent value="guardrails" className="space-y-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Shield className="w-4 h-4 text-primary" />
                Guardrail Tester
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Describe an action to check if it triggers a safety guardrail (includes built-in + custom rules).
              </p>
              <Input
                placeholder="e.g., Delete all cases from last month, Bulk reassign 50 cases..."
                value={guardrailTest}
                onChange={e => setGuardrailTest(e.target.value)}
              />
              {checkGuardrail.data && guardrailTest.length > 5 && (
                <div className={`p-3 rounded border ${checkGuardrail.data.requiresConfirmation ? "border-orange-500/50 bg-orange-500/10" : "border-green-500/50 bg-green-500/10"}`}>
                  <div className="flex items-center gap-2 mb-1">
                    {checkGuardrail.data.requiresConfirmation
                      ? <AlertTriangle className="w-4 h-4 text-orange-400" />
                      : <CheckCircle className="w-4 h-4 text-green-400" />
                    }
                    <span className="font-medium text-sm">
                      {checkGuardrail.data.requiresConfirmation ? "Guardrail Triggered" : "No Guardrail"}
                    </span>
                    <Badge className={RISK_BADGE[checkGuardrail.data.riskLevel]}>{checkGuardrail.data.riskLevel}</Badge>
                    {checkGuardrail.data.bypassed && (
                      <Badge className="bg-emerald-500/20 text-emerald-300">Bypassed by role</Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">{checkGuardrail.data.reason}</p>
                  {checkGuardrail.data.bypassReason && (
                    <p className="text-xs text-emerald-400 mt-1">{checkGuardrail.data.bypassReason}</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* ─── ACTIVITY TIMELINE ─────────────────────────────────────────── */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <History className="w-4 h-4 text-primary" />
                Recent Activity Timeline
              </CardTitle>
            </CardHeader>
            <CardContent>
              {Array.isArray(guardrailHistory.data) && guardrailHistory.data.length > 0 ? (
                <div className="relative">
                  {/* Timeline line */}
                  <div className="absolute left-4 top-0 bottom-0 w-px bg-border/50" />
                  <div className="space-y-0">
                    {(guardrailHistory.data ?? []).map((ev: any, idx: number) => {
                      const isConfirmed = ev.confirmed === 1 || ev.confirmed === true;
                      return (
                        <div key={ev.id} className="relative pl-10 py-3 group">
                          {/* Timeline dot */}
                          <div className={`absolute left-2.5 top-4 w-3 h-3 rounded-full border-2 border-background ${
                            isConfirmed ? "bg-emerald-500" : "bg-red-500"
                          }`} />
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Badge className={RISK_BADGE[ev.riskLevel] || RISK_BADGE.low} >{ev.riskLevel}</Badge>
                                {isConfirmed
                                  ? <Badge className="bg-emerald-500/15 text-emerald-400 text-[10px]"><CheckCircle className="w-3 h-3 mr-0.5" /> Confirmed</Badge>
                                  : <Badge className="bg-red-500/15 text-red-400 text-[10px]"><XCircle className="w-3 h-3 mr-0.5" /> Blocked</Badge>
                                }
                                <span className="text-sm font-medium truncate">{ev.actionType}</span>
                              </div>
                              {ev.actionDescription && (
                                <p className="text-xs text-muted-foreground mt-1 truncate">{ev.actionDescription}</p>
                              )}
                              {ev.blockedReason && !isConfirmed && (
                                <p className="text-xs text-red-400/80 mt-0.5">Reason: {ev.blockedReason}</p>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <UserCheck className="w-3 h-3" />
                                <span>{ev.userName || "Unknown"}</span>
                              </div>
                              <div className="text-[10px] text-muted-foreground/70 mt-0.5">
                                {timeAgo(Number(ev.createdAt))}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  <Shield className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  No guardrail events recorded yet. Events appear when destructive actions are confirmed or blocked.
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── CANARY MONITOR TAB ───────────────────────────────────────── */}
        <TabsContent value="canary" className="space-y-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Radio className="w-4 h-4 text-primary" />
                Create Canary Baseline
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Before making a significant change, create a canary baseline. The system will monitor health scores and alert if a regression is detected.
              </p>
              <Textarea
                placeholder="Describe the change you're about to make (e.g., Deploying new RAZOR classification model v2.3)..."
                value={canaryDesc}
                onChange={e => setCanaryDesc(e.target.value)}
                rows={2}
              />
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Monitor for</span>
                  <Input
                    type="number"
                    className="w-20"
                    value={canaryHours}
                    onChange={e => setCanaryHours(Number(e.target.value))}
                    min={1}
                    max={168}
                  />
                  <span className="text-sm text-muted-foreground">hours</span>
                </div>
                <Button
                  size="sm"
                  disabled={!canaryDesc.trim() || createCanary.isPending}
                  onClick={() => createCanary.mutate({ changeDescription: canaryDesc, monitoringHours: canaryHours })}
                >
                  {createCanary.isPending ? <Clock className="w-4 h-4 mr-1 animate-spin" /> : <Play className="w-4 h-4 mr-1" />}
                  Create Baseline
                </Button>
              </div>
            </CardContent>
          </Card>

          {Array.isArray(canaries.data) && canaries.data.length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Canary Baselines</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {(canaries.data ?? []).map((c: any) => {
                    const baseline = c.baselineMetrics ? JSON.parse(c.baselineMetrics) : null;
                    const current = c.currentMetrics ? JSON.parse(c.currentMetrics) : null;
                    return (
                      <div key={c.id} className="p-3 rounded bg-muted/20 border border-border/30">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Badge className={CANARY_STATUS[c.status] || "bg-muted/20 text-foreground"}>{c.status}</Badge>
                            <span className="text-sm font-medium">{c.changeDescription}</span>
                          </div>
                          <span className="text-xs text-muted-foreground">{c.checkCount}/{c.maxChecks} checks</span>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          {baseline && <span>Baseline: <span className="text-foreground font-medium">{baseline.composite}</span></span>}
                          {current && <span>Current: <span className={`font-medium ${scoreColor(current.composite)}`}>{current.composite}</span></span>}
                          {baseline && current && (
                            <span>Delta: <span className={current.composite >= baseline.composite ? "text-green-400" : "text-red-400"}>
                              {current.composite >= baseline.composite ? "+" : ""}{(current.composite - baseline.composite).toFixed(1)}
                            </span></span>
                          )}
                          <span>Created by: {c.createdBy}</span>
                        </div>
                        {c.regressionDetected === 1 && c.regressionDetails && (
                          <div className="mt-2 p-2 rounded bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                            <AlertTriangle className="w-3 h-3 inline mr-1" />
                            {c.regressionDetails}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ─── ROLE THRESHOLDS TAB ────────────────────────────────────── */}
        <TabsContent value="thresholds" className="space-y-6">
          <RoleThresholdsPanel />
        </TabsContent>

        {/* ─── CUSTOM RULES TAB ───────────────────────────────────────── */}
        <TabsContent value="customrules" className="space-y-6">
          <CustomRulesPanel />
        </TabsContent>

        {/* ─── SYSTEM HEALTH TAB ────────────────────────────────────── */}
        <TabsContent value="syshealth" className="space-y-6">
          <SystemHealthPanel />
        </TabsContent>

        {/* ─── SLOW QUERIES TAB ─────────────────────────────────────── */}
        <TabsContent value="slowqueries" className="space-y-6">
          <SlowQueryPanel />
        </TabsContent>

        <TabsContent value="responsetime" className="space-y-6">
          <ResponseTimePanel />
        </TabsContent>

        <TabsContent value="indexsuggestions" className="space-y-6">
          <IndexSuggestionsPanel />
        </TabsContent>
      </Tabs>
    </div>
    </PageLoadingState>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   Role Thresholds Panel — with audit log history
   ═══════════════════════════════════════════════════════════════════════ */

const ROLE_META: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  admin:     { label: "Admin",     icon: <Shield className="w-4 h-4" />,        color: "text-red-400" },
  manager:   { label: "Manager",   icon: <Users className="w-4 h-4" />,         color: "text-orange-400" },
  analyst:   { label: "Analyst",   icon: <Activity className="w-4 h-4" />,      color: "text-blue-400" },
  user:      { label: "User",      icon: <UserCheck className="w-4 h-4" />,     color: "text-emerald-400" },
  requester: { label: "Requester", icon: <FileText className="w-4 h-4" />,      color: "text-purple-400" },
};

const RISK_LEVELS = ["low", "medium", "high", "critical"] as const;

const RISK_COLORS: Record<string, string> = {
  low: "text-emerald-400",
  medium: "text-amber-400",
  high: "text-orange-400",
  critical: "text-red-400",
};

function RoleThresholdsPanel() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const { data: thresholds, isLoading, refetch } = trpc.opsHealth.listThresholds.useQuery(undefined, { staleTime: STALE_REALTIME, enabled: isAdmin });
  const updateMut = trpc.opsHealth.updateThreshold.useMutation({ onSuccess: () => { refetch(); auditLog.refetch(); toast.success("Threshold updated"); } });
  const resetMut = trpc.opsHealth.resetThreshold.useMutation({ onSuccess: () => { refetch(); auditLog.refetch(); toast.success("Reset to default"); } });
  const auditLog = trpc.opsHealth.getThresholdAuditLog.useQuery({ limit: 50 }, { staleTime: STALE_REALTIME, enabled: isAdmin });

  const [edits, setEdits] = useState<Record<string, { bypassBelow: string; requireTypedConfirm: string }>>({});
  const [showAuditFor, setShowAuditFor] = useState<string | null>(null);

  if (!isAdmin) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <Shield className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>Role-based guardrail thresholds are admin-only.</p>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) return <div className="text-center py-12 text-muted-foreground">Loading thresholds...</div>;

  type RoleName = "admin" | "manager" | "analyst" | "user" | "requester";
  type RiskLevel = typeof RISK_LEVELS[number];
  const roles: RoleName[] = ["admin", "manager", "analyst", "user", "requester"];

  // Filter audit log for a specific role
  const roleAuditEntries = (role: string) =>
    (Array.isArray(auditLog.data) ? auditLog.data : []).filter((e: any) => e.role === role);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Role-Based Guardrail Thresholds</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Configure which risk levels each role can bypass and when typed confirmation is required.
          </p>
        </div>
      </div>

      <Card className="border-dashed">
        <CardContent className="py-4 text-sm text-muted-foreground space-y-1">
          <p><strong className="text-foreground">Bypass Below</strong> — Actions below this risk level are auto-approved for the role.</p>
          <p><strong className="text-foreground">Require Typed Confirm</strong> — Actions at or above this risk level require typing "CONFIRM".</p>
          <p className="text-xs mt-2 opacity-70">Example: Admin with bypass=high, typed=critical → low/medium auto-approved, high shows dialog, critical requires typing CONFIRM.</p>
        </CardContent>
      </Card>

      {roles.map((role) => {
        const meta = ROLE_META[role];
        const saved = thresholds?.[role];
        const edit = edits[role];
        const currentBypass = edit?.bypassBelow ?? saved?.bypassBelow ?? "low";
        const currentTyped = edit?.requireTypedConfirm ?? saved?.requireTypedConfirm ?? "critical";
        const hasUnsaved = edit && (edit.bypassBelow !== saved?.bypassBelow || edit.requireTypedConfirm !== saved?.requireTypedConfirm);
        const auditEntries = roleAuditEntries(role);
        const isExpanded = showAuditFor === role;

        return (
          <Card key={role}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={meta.color}>{meta.icon}</span>
                  <CardTitle className="text-base">{meta.label}</CardTitle>
                  {saved?.isDefault && <Badge variant="outline" className="text-xs">Default</Badge>}
                  {!saved?.isDefault && saved?.updatedBy && <Badge variant="secondary" className="text-xs">Custom — by {saved.updatedBy}</Badge>}
                  {hasUnsaved && <Badge className="bg-amber-500/20 text-amber-400 text-xs">Unsaved</Badge>}
                </div>
                <div className="flex items-center gap-2">
                  {auditEntries.length > 0 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-xs"
                      onClick={() => setShowAuditFor(isExpanded ? null : role)}
                    >
                      <History className="w-3 h-3 mr-1" />
                      {auditEntries.length} change{auditEntries.length !== 1 ? "s" : ""}
                    </Button>
                  )}
                  {hasUnsaved && (
                    <Button
                      size="sm"
                      onClick={() => {
                        updateMut.mutate({ role: role as RoleName, bypassBelow: currentBypass as RiskLevel, requireTypedConfirm: currentTyped as RiskLevel });
                        setEdits((prev) => { const next = { ...prev }; delete next[role]; return next; });
                      }}
                      disabled={updateMut.isPending}
                    >
                      <Save className="w-3 h-3 mr-1" /> Save
                    </Button>
                  )}
                  {!saved?.isDefault && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        resetMut.mutate({ role: role as RoleName });
                        setEdits((prev) => { const next = { ...prev }; delete next[role]; return next; });
                      }}
                      disabled={resetMut.isPending}
                    >
                      <RotateCcw className="w-3 h-3 mr-1" /> Reset
                    </Button>
                  )}
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-1">{saved?.description}</p>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Bypass Below</label>
                  <Select
                    value={currentBypass}
                    onValueChange={(v) => setEdits((prev) => ({
                      ...prev,
                      [role]: { bypassBelow: v, requireTypedConfirm: edit?.requireTypedConfirm ?? saved?.requireTypedConfirm ?? "critical" },
                    }))}
                  >
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {RISK_LEVELS.map((rl) => (
                        <SelectItem key={rl} value={rl}>
                          <span className={RISK_COLORS[rl]}>{rl.charAt(0).toUpperCase() + rl.slice(1)}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Require Typed Confirm At</label>
                  <Select
                    value={currentTyped}
                    onValueChange={(v) => setEdits((prev) => ({
                      ...prev,
                      [role]: { bypassBelow: edit?.bypassBelow ?? saved?.bypassBelow ?? "low", requireTypedConfirm: v },
                    }))}
                  >
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {RISK_LEVELS.map((rl) => (
                        <SelectItem key={rl} value={rl}>
                          <span className={RISK_COLORS[rl]}>{rl.charAt(0).toUpperCase() + rl.slice(1)}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Visual risk level bar */}
              <div className="mt-3 flex items-center gap-1">
                {RISK_LEVELS.map((rl) => {
                  const idx = RISK_LEVELS.indexOf(rl);
                  const bypassIdx = RISK_LEVELS.indexOf(currentBypass as RiskLevel);
                  const typedIdx = RISK_LEVELS.indexOf(currentTyped as RiskLevel);
                  let status = "confirm";
                  if (idx < bypassIdx) status = "bypass";
                  if (idx >= typedIdx) status = "typed";
                  return (
                    <div key={rl} className="flex-1 text-center">
                      <div className={`h-2 rounded-full ${status === "bypass" ? "bg-emerald-500" : status === "typed" ? "bg-red-500" : "bg-amber-500"}`} />
                      <span className="text-[10px] text-muted-foreground mt-0.5 block">{rl.charAt(0).toUpperCase() + rl.slice(1)}</span>
                      <span className="text-[9px] opacity-50">{status === "bypass" ? "Auto" : status === "typed" ? "Type" : "Click"}</span>
                    </div>
                  );
                })}
              </div>

              {/* ─── Audit Log for this role ─────────────────────────────── */}
              {isExpanded && auditEntries.length > 0 && (
                <div className="mt-4 border-t border-border/30 pt-3">
                  <h4 className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1">
                    <History className="w-3 h-3" /> Change History
                  </h4>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {auditEntries.map((entry: any) => (
                      <div key={entry.id} className="flex items-center justify-between text-xs p-1.5 rounded bg-muted/10">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-[10px] px-1.5">{entry.field_changed}</Badge>
                          <span className="text-muted-foreground">
                            <span className={RISK_COLORS[entry.old_value] || ""}>{entry.old_value}</span>
                            {" → "}
                            <span className={RISK_COLORS[entry.new_value] || ""}>{entry.new_value}</span>
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-muted-foreground/70">
                          <span>{entry.changed_by}</span>
                          <span>{timeAgo(Number(entry.changed_at))}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      {/* Legend */}
      <div className="flex items-center gap-6 text-xs text-muted-foreground pt-2">
        <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-full bg-emerald-500 inline-block" /> Auto-approved</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-full bg-amber-500 inline-block" /> Click to confirm</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-full bg-red-500 inline-block" /> Type CONFIRM</span>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   Custom Rules Panel — admin-defined guardrail patterns with regex tester
   ═══════════════════════════════════════════════════════════════════════ */

function CustomRulesPanel() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const { data: rules, isLoading, refetch } = trpc.opsHealth.listCustomRules.useQuery(undefined, { staleTime: STALE_REALTIME, enabled: isAdmin });
  const createMut = trpc.opsHealth.createCustomRule.useMutation({ onSuccess: () => { refetch(); toast.success("Rule created"); setNewPattern(""); setNewReason(""); } });
  const updateMut = trpc.opsHealth.updateCustomRule.useMutation({ onSuccess: () => { refetch(); toast.success("Rule updated"); setEditingId(null); } });
  const deleteMut = trpc.opsHealth.deleteCustomRule.useMutation({ onSuccess: () => { refetch(); toast.success("Rule deleted"); } });

  const [newPattern, setNewPattern] = useState("");
  const [newRiskLevel, setNewRiskLevel] = useState<string>("medium");
  const [newReason, setNewReason] = useState("");
  const [testAction, setTestAction] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editPattern, setEditPattern] = useState("");
  const [editRiskLevel, setEditRiskLevel] = useState("");
  const [editReason, setEditReason] = useState("");

  // Live regex tester
  const testResult = trpc.opsHealth.testCustomRulePattern.useQuery(
    { pattern: newPattern, testAction }, { staleTime: STALE_REALTIME, enabled: newPattern.length > 1 && testAction.length > 2 });

  if (!isAdmin) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <Code2 className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>Custom guardrail rules are admin-only.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold">Custom Guardrail Rules</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Define custom regex patterns to trigger guardrails on specific action descriptions beyond the 7 built-in rules.
        </p>
      </div>

      {/* ─── Create New Rule ─────────────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Plus className="w-4 h-4 text-primary" />
            Create New Rule
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Regex Pattern (case-insensitive)</label>
              <Input
                placeholder="e.g., revoke.*access|suspend.*account"
                value={newPattern}
                onChange={e => setNewPattern(e.target.value)}
                className="font-mono text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Risk Level</label>
              <Select value={newRiskLevel} onValueChange={setNewRiskLevel}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {RISK_LEVELS.map(rl => (
                    <SelectItem key={rl} value={rl}>
                      <span className={RISK_COLORS[rl]}>{rl.charAt(0).toUpperCase() + rl.slice(1)}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Reason / Description</label>
              <Input
                placeholder="Why this action is risky..."
                value={newReason}
                onChange={e => setNewReason(e.target.value)}
              />
            </div>
          </div>

          {/* Regex Tester */}
          <div className="p-3 rounded border border-dashed border-border/50 bg-muted/10 space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <TestTube2 className="w-3 h-3" /> Live Regex Tester
            </div>
            <Input
              placeholder="Type a sample action description to test against your pattern..."
              value={testAction}
              onChange={e => setTestAction(e.target.value)}
              className="text-sm"
            />
            {testResult.data && newPattern.length > 1 && testAction.length > 2 && (
              <div className={`flex items-center gap-2 text-xs ${
                !testResult.data.valid ? "text-red-400" :
                testResult.data.matches ? "text-emerald-400" : "text-muted-foreground"
              }`}>
                {!testResult.data.valid ? (
                  <><XCircle className="w-3 h-3" /> Invalid regex: {testResult.data.error}</>
                ) : testResult.data.matches ? (
                  <><CheckCircle className="w-3 h-3" /> Pattern matches this action</>
                ) : (
                  <><Minus className="w-3 h-3" /> No match</>
                )}
              </div>
            )}
          </div>

          <Button
            size="sm"
            disabled={!newPattern.trim() || !newReason.trim() || createMut.isPending}
            onClick={() => createMut.mutate({ pattern: newPattern, riskLevel: newRiskLevel as "low" | "medium" | "high" | "critical", reason: newReason })}
          >
            <Plus className="w-4 h-4 mr-1" />
            {createMut.isPending ? "Creating..." : "Create Rule"}
          </Button>
        </CardContent>
      </Card>

      {/* ─── Existing Rules ──────────────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Code2 className="w-4 h-4 text-primary" />
            Active Rules ({(Array.isArray(rules) ? rules.length : 0)})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground text-sm">Loading rules...</div>
          ) : !Array.isArray(rules) || rules.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              <Code2 className="w-8 h-8 mx-auto mb-2 opacity-30" />
              No custom rules yet. The 7 built-in rules are always active.
            </div>
          ) : (
            <div className="space-y-3">
              {(Array.isArray(rules) ? rules : []).map((rule: any) => {
                const isEditing = editingId === rule.id;
                return (
                  <div key={rule.id} className={`p-3 rounded border ${rule.enabled ? "border-border/30 bg-muted/10" : "border-border/20 bg-muted/5 opacity-60"}`}>
                    {isEditing ? (
                      <div className="space-y-2">
                        <div className="grid grid-cols-3 gap-2">
                          <Input
                            value={editPattern}
                            onChange={e => setEditPattern(e.target.value)}
                            className="font-mono text-xs"
                            placeholder="Regex pattern"
                          />
                          <Select value={editRiskLevel} onValueChange={setEditRiskLevel}>
                            <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {RISK_LEVELS.map(rl => (
                                <SelectItem key={rl} value={rl}>
                                  <span className={RISK_COLORS[rl]}>{rl.charAt(0).toUpperCase() + rl.slice(1)}</span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Input
                            value={editReason}
                            onChange={e => setEditReason(e.target.value)}
                            className="text-xs"
                            placeholder="Reason"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <Button size="sm" onClick={() => updateMut.mutate({ id: rule.id, pattern: editPattern, riskLevel: editRiskLevel as "low" | "medium" | "high" | "critical", reason: editReason })} disabled={updateMut.isPending}>
                            <Save className="w-3 h-3 mr-1" /> Save
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge className={RISK_BADGE[rule.risk_level]}>{rule.risk_level}</Badge>
                            <code className="text-xs font-mono bg-muted/30 px-1.5 py-0.5 rounded">{rule.pattern}</code>
                            {!rule.enabled && <Badge variant="outline" className="text-[10px]">Disabled</Badge>}
                          </div>
                          <p className="text-xs text-muted-foreground">{rule.reason}</p>
                          <p className="text-[10px] text-muted-foreground/60 mt-0.5">
                            Created by {rule.created_by} · {timeAgo(Number(rule.created_at))}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0"
                            onClick={() => updateMut.mutate({ id: rule.id, enabled: !rule.enabled })}
                            title={rule.enabled ? "Disable" : "Enable"}
                          >
                            {rule.enabled ? <ToggleRight className="w-4 h-4 text-emerald-400" /> : <ToggleLeft className="w-4 h-4 text-muted-foreground" />}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0"
                            onClick={() => {
                              setEditingId(rule.id);
                              setEditPattern(rule.pattern);
                              setEditRiskLevel(rule.risk_level);
                              setEditReason(rule.reason);
                            }}
                          >
                            <Pencil className="w-3 h-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0 text-red-400 hover:text-red-300"
                            onClick={() => { if (confirm("Delete this custom rule?")) deleteMut.mutate({ id: rule.id }); }}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Built-in rules reference */}
      <Card className="border-dashed">
        <CardHeader className="pb-2">
          <CardTitle className="text-xs text-muted-foreground">Built-in Rules (always active, not editable)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-1.5 text-xs">
            {[
              { pattern: "delete.*case", risk: "critical", reason: "Deleting cases is irreversible" },
              { pattern: "purge|wipe|truncate", risk: "critical", reason: "Bulk data deletion" },
              { pattern: "bulk.*reassign", risk: "high", reason: "Affects multiple analysts" },
              { pattern: "disable.*feed|disable.*monitor", risk: "high", reason: "Creates intelligence gaps" },
              { pattern: "export.*all|download.*all", risk: "medium", reason: "May contain sensitive data" },
              { pattern: "change.*role|promote.*admin", risk: "high", reason: "Affects access controls" },
              { pattern: "reset.*password", risk: "medium", reason: "Affects user access" },
            ].map((r, i) => (
              <div key={i} className="flex items-center gap-2 p-1.5 rounded bg-muted/5">
                <Badge className={`${RISK_BADGE[r.risk]} text-[10px]`}>{r.risk}</Badge>
                <code className="font-mono text-[10px] opacity-70">{r.pattern}</code>
                <span className="text-muted-foreground/70">{r.reason}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   System Health Panel — real-time /api/health endpoint widget
   ═══════════════════════════════════════════════════════════════════════ */

interface HealthCheckResult {
  name: string;
  status: "ok" | "error" | "warn";
  message?: string;
  duration_ms?: number;
  detail?: Record<string, unknown>;
}

interface HealthResponse {
  status: "healthy" | "degraded" | "error";
  timestamp: string;
  checks: HealthCheckResult[];
}

const CHECK_LABELS: Record<string, { label: string; icon: React.ReactNode }> = {
  db_connectivity: { label: "Database Connectivity", icon: <Activity className="w-4 h-4" /> },
  table_count: { label: "Schema Tables", icon: <Layers className="w-4 h-4" /> },
  migration_status: { label: "Migrations", icon: <RotateCcw className="w-4 h-4" /> },
  cases_open_count: { label: "Open Cases", icon: <FileText className="w-4 h-4" /> },
  cases_sla_breach: { label: "SLA Compliance", icon: <AlertTriangle className="w-4 h-4" /> },
  razor_critical_24h: { label: "RAZOR Critical (24h)", icon: <Radio className="w-4 h-4" /> },
  iso_compliance: { label: "ISO Compliance", icon: <Shield className="w-4 h-4" /> },
  iso_overdue_actions: { label: "Overdue Actions", icon: <Clock className="w-4 h-4" /> },
  escalations_open: { label: "Open Escalations", icon: <AlertTriangle className="w-4 h-4" /> },
  country_risk_high: { label: "High-Risk Countries", icon: <Shield className="w-4 h-4" /> },
  razor_dashboard_stats: { label: "RAZOR Dashboard", icon: <Radio className="w-4 h-4" /> },
};

const STATUS_CONFIG: Record<string, { bg: string; text: string; dot: string; label: string }> = {
  ok: { bg: "bg-green-500/10", text: "text-green-400", dot: "bg-green-500", label: "Healthy" },
  warn: { bg: "bg-yellow-500/10", text: "text-yellow-400", dot: "bg-yellow-500", label: "Warning" },
  error: { bg: "bg-red-500/10", text: "text-red-400", dot: "bg-red-500", label: "Error" },
};

function SystemHealthPanel() {
  const [healthData, setHealthData] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [autoRefresh, setAutoRefresh] = useState(true);

  const fetchHealth = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const resp = await fetch("/api/health");
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      setHealthData(data);
      setLastRefresh(new Date());
    } catch (e: any) {
      setError(e.message || "Failed to fetch health data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(fetchHealth, 30000);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchHealth]);

  const okCount = healthData?.checks.filter(c => c.status === "ok").length ?? 0;
  const warnCount = healthData?.checks.filter(c => c.status === "warn").length ?? 0;
  const errorCount = healthData?.checks.filter(c => c.status === "error").length ?? 0;
  const totalChecks = healthData?.checks.length ?? 0;

  return (
    <div className="space-y-6">
      {/* Overall Status Banner */}
      <Card className={`border ${
        healthData?.status === "healthy" ? "border-green-500/30" :
        healthData?.status === "degraded" ? "border-yellow-500/30" :
        "border-red-500/30"
      }`}>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={`w-16 h-16 rounded-full flex items-center justify-center ${
                healthData?.status === "healthy" ? "bg-green-500/20" :
                healthData?.status === "degraded" ? "bg-yellow-500/20" :
                "bg-red-500/20"
              }`}>
                {healthData?.status === "healthy" ? (
                  <CheckCircle className="w-8 h-8 text-green-400" />
                ) : healthData?.status === "degraded" ? (
                  <AlertTriangle className="w-8 h-8 text-yellow-400" />
                ) : (
                  <XCircle className="w-8 h-8 text-red-400" />
                )}
              </div>
              <div>
                <h2 className={`text-2xl font-bold capitalize ${
                  healthData?.status === "healthy" ? "text-green-400" :
                  healthData?.status === "degraded" ? "text-yellow-400" :
                  "text-red-400"
                }`}>
                  {loading ? "Checking..." : healthData?.status ?? "Unknown"}
                </h2>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {okCount} passed · {warnCount} warnings · {errorCount} errors — {totalChecks} checks total
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right text-xs text-muted-foreground">
                <div>Last check: {lastRefresh.toLocaleTimeString()}</div>
                <div className="flex items-center gap-1 mt-1 justify-end">
                  <button
                    onClick={() => setAutoRefresh(!autoRefresh)}
                    className="text-xs hover:text-foreground transition-colors"
                  >
                    {autoRefresh ? (
                      <ToggleRight className="w-4 h-4 text-green-400 inline" />
                    ) : (
                      <ToggleLeft className="w-4 h-4 text-muted-foreground inline" />
                    )}
                  </button>
                  <span>Auto-refresh (30s)</span>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={fetchHealth} disabled={loading}>
                <RefreshCw className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`} /> Refresh
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Card className="border-red-500/30">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 text-red-400">
              <XCircle className="w-4 h-4" />
              <span className="text-sm font-medium">Health check failed: {error}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Individual Check Cards */}
      {healthData && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {healthData.checks.map((check) => {
            const meta = CHECK_LABELS[check.name] ?? { label: check.name, icon: <Activity className="w-4 h-4" /> };
            const statusCfg = STATUS_CONFIG[check.status] ?? STATUS_CONFIG.error;

            return (
              <Card key={check.name} className={`${statusCfg.bg} border-transparent`}>
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className={statusCfg.text}>{meta.icon}</span>
                      <span className="font-medium text-sm">{meta.label}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className={`w-2 h-2 rounded-full ${statusCfg.dot}`} />
                      <span className={`text-xs font-medium ${statusCfg.text}`}>{statusCfg.label}</span>
                    </div>
                  </div>

                  {check.message && (
                    <p className="text-xs text-muted-foreground mb-2">{check.message}</p>
                  )}

                  {check.detail && (
                    <div className="space-y-1">
                      {Object.entries(check.detail).map(([key, value]) => (
                        <div key={key} className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground capitalize">{key.replace(/_/g, " ")}</span>
                          <span className="font-mono font-medium">{String(value)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {check.duration_ms !== undefined && (
                    <div className="mt-2 pt-2 border-t border-border/20 flex items-center justify-between text-[10px] text-muted-foreground/60">
                      <span>Response time</span>
                      <span className="font-mono">{check.duration_ms}ms</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Summary Stats */}
      {healthData && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <TestTube2 className="w-4 h-4 text-primary" />
              Check Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-4 gap-4 text-center">
              <div>
                <div className="text-2xl font-bold">{totalChecks}</div>
                <div className="text-xs text-muted-foreground">Total Checks</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-green-400">{okCount}</div>
                <div className="text-xs text-muted-foreground">Passing</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-yellow-400">{warnCount}</div>
                <div className="text-xs text-muted-foreground">Warnings</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-red-400">{errorCount}</div>
                <div className="text-xs text-muted-foreground">Errors</div>
              </div>
            </div>
            <div className="mt-3 h-2 bg-muted/30 rounded-full overflow-hidden flex">
              {okCount > 0 && <div className="bg-green-500 h-full" style={{ width: `${(okCount / totalChecks) * 100}%` }} />}
              {warnCount > 0 && <div className="bg-yellow-500 h-full" style={{ width: `${(warnCount / totalChecks) * 100}%` }} />}
              {errorCount > 0 && <div className="bg-red-500 h-full" style={{ width: `${(errorCount / totalChecks) * 100}%` }} />}
            </div>
            <div className="text-xs text-muted-foreground mt-2 text-center">
              Endpoint: <code className="font-mono bg-muted/20 px-1 rounded">/api/health</code> · Timestamp: {healthData.timestamp}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}


/* ═══════════════════════════════════════════════════════════════════════
   Slow Query Panel — real-time + persisted slow query monitoring
   ═══════════════════════════════════════════════════════════════════════ */

function SlowQueryPanel() {
  const [view, setView] = useState<"live" | "history">("live");
  const [minDuration, setMinDuration] = useState(500);
  const [callerFilter, setCallerFilter] = useState("");
  const [page, setPage] = useState(0);
  const [purging, setPurging] = useState(false);

  const liveQ = trpc.opsHealth.getSlowQueriesLive.useQuery(undefined, {
    staleTime: STALE_REALTIME,
    refetchInterval: 15000,
    enabled: view === "live",
  });

  const historyQ = trpc.opsHealth.getSlowQueriesHistory.useQuery(
    { limit: 50, offset: page * 50, minDuration, caller: callerFilter || undefined },
    { staleTime: STALE_REALTIME, enabled: view === "history" }
  );

  const statsQ = trpc.opsHealth.getSlowQueryStats.useQuery(undefined, {
    staleTime: 60_000,
  });

  const alertQ = trpc.opsHealth.getSlowQueryAlertStatus.useQuery(undefined, {
    staleTime: STALE_REALTIME,
    refetchInterval: 15000,
  });

  const purgeMut = trpc.opsHealth.purgeSlowQueries.useMutation({
    onSuccess: (d) => {
      toast.success(`Purged ${d.deleted} old slow query logs`);
      historyQ.refetch();
      statsQ.refetch();
    },
  });

  const alert: any = alertQ.data || {};
  const stats: any = statsQ.data || {};
  const liveData: any[] = liveQ.data || [];
  const historyData: any[] = historyQ.data?.rows || [];
  const historyTotal = historyQ.data?.total || 0;

  function durationColor(ms: number) {
    if (ms >= 5000) return "text-red-400";
    if (ms >= 2000) return "text-orange-400";
    if (ms >= 1000) return "text-yellow-400";
    return "text-amber-400";
  }

  function exportCsv() {
    const rows = view === "live" ? liveData : historyData;
    if (!rows.length) return toast.error("No data to export");
    const header = "Timestamp,Duration (ms),Caller,SQL\n";
    const csv = rows.map((r: any) =>
      `"${r.timestamp || r.created_at}",${r.durationMs || r.duration_ms},"${r.caller || ""}","${(r.sql || r.sql_text || "").replace(/"/g, '""')}"`
    ).join("\n");
    const blob = new Blob([header + csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `slow-queries-${view}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exported");
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4 text-center">
            <div className="text-3xl font-bold text-amber-400">{stats.totalCount ?? 0}</div>
            <div className="text-xs text-muted-foreground mt-1">Total Logged</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <div className="text-3xl font-bold text-orange-400">{stats.last24hCount ?? 0}</div>
            <div className="text-xs text-muted-foreground mt-1">Last 24h</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <div className="text-3xl font-bold text-red-400">{stats.maxDuration ?? 0}ms</div>
            <div className="text-xs text-muted-foreground mt-1">Slowest Query</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <div className="text-3xl font-bold text-yellow-400">{stats.avgDuration ?? 0}ms</div>
            <div className="text-xs text-muted-foreground mt-1">Avg Duration</div>
          </CardContent>
        </Card>
      </div>

      {/* Alert Status Banner */}
      {alert.alertActive && (
        <Card className="border-red-500/50 bg-red-500/10">
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
              <div>
                <div className="font-semibold text-red-400">
                  Slow Query Alert Active — {alert.recentCount} queries exceeded threshold in {alert.windowMinutes}min window
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  Threshold: {alert.threshold} queries / {alert.windowMinutes}min &middot;
                  Cooldown: {alert.cooldownMinutes}min &middot;
                  Last alert: {alert.lastAlertAt ? new Date(alert.lastAlertAt).toLocaleString() : 'Never'}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {!alert.alertActive && alert.recentCount > 0 && (
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <Activity className="w-3 h-3" />
          {alert.recentCount} slow queries in the last {alert.windowMinutes} minutes (threshold: {alert.threshold})
        </div>
      )}

      {stats.topCaller && (
        <div className="text-sm text-muted-foreground">
          Top offender: <code className="text-amber-400">{stats.topCaller}</code> &middot;{" "}
          {stats.lastHourCount ?? 0} slow queries in the last hour
        </div>
      )}

      {/* View Toggle + Actions */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex gap-2">
          <Button
            size="sm"
            variant={view === "live" ? "default" : "outline"}
            onClick={() => setView("live")}
          >
            <Zap className="w-3 h-3 mr-1" /> Live (In-Memory)
          </Button>
          <Button
            size="sm"
            variant={view === "history" ? "default" : "outline"}
            onClick={() => { setView("history"); setPage(0); }}
          >
            <History className="w-3 h-3 mr-1" /> Persisted History
          </Button>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={exportCsv}>
            <Download className="w-3 h-3 mr-1" /> Export CSV
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="text-red-400 border-red-400/30"
            onClick={() => {
              if (!purging) { setPurging(true); return; }
              purgeMut.mutate({ olderThanDays: 30 });
              setPurging(false);
            }}
          >
            <Trash2 className="w-3 h-3 mr-1" /> {purging ? "Confirm Purge 30d+" : "Purge Old"}
          </Button>
        </div>
      </div>

      {/* Filters for history view */}
      {view === "history" && (
        <div className="flex gap-3 items-center">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Min ms:</span>
            <Input
              type="number"
              className="w-24 h-8"
              value={minDuration}
              onChange={(e) => { setMinDuration(Number(e.target.value) || 500); setPage(0); }}
            />
          </div>
          <div className="flex items-center gap-2">
            <Search className="w-3 h-3 text-muted-foreground" />
            <Input
              className="w-48 h-8"
              placeholder="Filter by caller..."
              value={callerFilter}
              onChange={(e) => { setCallerFilter(e.target.value); setPage(0); }}
            />
          </div>
          <span className="text-xs text-muted-foreground ml-auto">
            {historyTotal} total results
          </span>
        </div>
      )}

      {/* Query Table */}
      <Card>
        <CardContent className="pt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted-foreground">
                <th className="pb-2 pr-3 w-40">Time</th>
                <th className="pb-2 pr-3 w-24 text-right">Duration</th>
                <th className="pb-2 pr-3 w-48">Caller</th>
                <th className="pb-2">SQL</th>
              </tr>
            </thead>
            <tbody>
              {(view === "live" ? liveData : historyData).map((row: any, i: number) => (
                <tr key={i} className="border-b border-border/50 hover:bg-muted/30">
                  <td className="py-2 pr-3 text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(row.timestamp || row.created_at).toLocaleString()}
                  </td>
                  <td className={`py-2 pr-3 text-right font-mono font-bold ${durationColor(row.durationMs || row.duration_ms)}`}>
                    {(row.durationMs || row.duration_ms)}ms
                  </td>
                  <td className="py-2 pr-3">
                    <code className="text-xs bg-muted px-1 py-0.5 rounded">{row.caller || "—"}</code>
                  </td>
                  <td className="py-2">
                    <code className="text-xs text-muted-foreground break-all line-clamp-2">
                      {(row.sql || row.sql_text || "").slice(0, 200)}
                    </code>
                  </td>
                </tr>
              ))}
              {(view === "live" ? liveData : historyData).length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-muted-foreground">
                    <Database className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    {view === "live"
                      ? "No slow queries detected in current session (threshold: 500ms)"
                      : "No slow queries matching filters"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Pagination for history */}
      {view === "history" && historyTotal > 50 && (
        <div className="flex items-center justify-center gap-3">
          <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(p => p - 1)}>
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page + 1} of {Math.ceil(historyTotal / 50)}
          </span>
          <Button size="sm" variant="outline" disabled={(page + 1) * 50 >= historyTotal} onClick={() => setPage(p => p + 1)}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}


/* ═══════════════════════════════════════════════════════════════════════
   RESPONSE TIME PANEL
   ═══════════════════════════════════════════════════════════════════════ */
function ResponseTimePanel() {
  const [sortBy, setSortBy] = useState<'p99' | 'p95' | 'p50' | 'avg' | 'totalRequests'>('p99');
  const [showAlertConfig, setShowAlertConfig] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showOverrides, setShowOverrides] = useState(false);
  const [historyView, setHistoryView] = useState<'chart' | 'table'>('chart');
  const [historyHours, setHistoryHours] = useState(24);
  const [newOverridePattern, setNewOverridePattern] = useState('');
  const [newOverrideMs, setNewOverrideMs] = useState(30000);
  const [newOverrideLabel, setNewOverrideLabel] = useState('');
  const [alertThreshold, setAlertThreshold] = useState(2000);
  const [alertEnabled, setAlertEnabled] = useState(true);

  const globalQ = trpc.opsHealth.getGlobalLatency.useQuery(undefined, {
    staleTime: STALE_REALTIME,
    refetchInterval: 15000,
  });

  const endpointsQ = trpc.opsHealth.getEndpointLatencies.useQuery(
    { sortBy, limit: 50 },
    { staleTime: STALE_REALTIME, refetchInterval: 15000 }
  );

  const resetMut = trpc.opsHealth.resetResponseTimeStats.useMutation({
    onSuccess: () => {
      toast.success('Response time stats reset');
      globalQ.refetch();
      endpointsQ.refetch();
    },
  });

  const alertConfigQ = trpc.opsHealth.getRtAlertConfig.useQuery(undefined, {
    staleTime: STALE_STABLE,
  });

  // Sync alert config to local state when data loads
  const alertData = alertConfigQ.data;
  useEffect(() => {
    if (alertData) {
      setAlertThreshold(alertData.thresholdMs);
      setAlertEnabled(alertData.enabled);
    }
  }, [alertData]);

  const setAlertMut = trpc.opsHealth.setRtAlertConfig.useMutation({
    onSuccess: () => {
      toast.success('Alert config updated');
      alertConfigQ.refetch();
    },
  });

  const historyQ = trpc.opsHealth.getLatencyHistory.useQuery(
    { hours: historyHours },
    { staleTime: STALE_STABLE, enabled: showHistory }
  );

  const overridesQ = trpc.opsHealth.getStaleTimeOverrides.useQuery(undefined, {
    staleTime: STALE_STABLE,
    enabled: showOverrides,
  });

  const upsertOverrideMut = trpc.opsHealth.upsertStaleTimeOverride.useMutation({
    onSuccess: () => {
      toast.success('Override saved');
      overridesQ.refetch();
      setNewOverridePattern('');
      setNewOverrideMs(30000);
      setNewOverrideLabel('');
    },
  });

  const deleteOverrideMut = trpc.opsHealth.deleteStaleTimeOverride.useMutation({
    onSuccess: () => {
      toast.success('Override deleted');
      overridesQ.refetch();
    },
  });

  const purgeHistoryMut = trpc.opsHealth.purgeLatencyHistory.useMutation({
    onSuccess: (res) => {
      toast.success(`Purged ${res.deleted} old snapshots`);
      historyQ.refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const alertConfig: any = alertConfigQ.data || {};

  const global: any = globalQ.data || {};
  const endpoints: any[] = endpointsQ.data || [];

  const getLatencyColor = (ms: number) => {
    if (ms < 100) return 'text-green-400';
    if (ms < 300) return 'text-yellow-400';
    if (ms < 1000) return 'text-amber-400';
    return 'text-red-400';
  };

  const getLatencyBg = (ms: number) => {
    if (ms < 100) return 'bg-green-500/20';
    if (ms < 300) return 'bg-yellow-500/20';
    if (ms < 1000) return 'bg-amber-500/20';
    return 'bg-red-500/20';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Timer className="w-5 h-5 text-blue-400" /> API Response Time
          </h3>
          <p className="text-sm text-muted-foreground">
            Live percentile latencies across {global.trackedEndpoints ?? 0} tracked endpoints
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => { globalQ.refetch(); endpointsQ.refetch(); }}>
            <RefreshCw className="w-3 h-3 mr-1" /> Refresh
          </Button>
          <Button size="sm" variant="outline" className="text-red-400" onClick={() => resetMut.mutate()}>
            <RotateCcw className="w-3 h-3 mr-1" /> Reset
          </Button>
        </div>
      </div>

      {/* Global Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <Card>
          <CardContent className="pt-4 text-center">
            <div className="text-xs text-muted-foreground mb-1">p50</div>
            <div className={`text-2xl font-bold ${getLatencyColor(global.p50 ?? 0)}`}>
              {(global.p50 ?? 0).toFixed(0)}ms
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <div className="text-xs text-muted-foreground mb-1">p95</div>
            <div className={`text-2xl font-bold ${getLatencyColor(global.p95 ?? 0)}`}>
              {(global.p95 ?? 0).toFixed(0)}ms
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <div className="text-xs text-muted-foreground mb-1">p99</div>
            <div className={`text-2xl font-bold ${getLatencyColor(global.p99 ?? 0)}`}>
              {(global.p99 ?? 0).toFixed(0)}ms
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <div className="text-xs text-muted-foreground mb-1">Avg</div>
            <div className={`text-2xl font-bold ${getLatencyColor(global.avg ?? 0)}`}>
              {(global.avg ?? 0).toFixed(0)}ms
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <div className="text-xs text-muted-foreground mb-1">Total Requests</div>
            <div className="text-2xl font-bold text-blue-400">
              {(global.totalRequests ?? 0).toLocaleString()}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <div className="text-xs text-muted-foreground mb-1">Error Rate</div>
            <div className={`text-2xl font-bold ${(global.errorRate ?? 0) > 5 ? 'text-red-400' : (global.errorRate ?? 0) > 1 ? 'text-amber-400' : 'text-green-400'}`}>
              {(global.errorRate ?? 0).toFixed(1)}%
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Sort Controls */}
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted-foreground">Sort by:</span>
        {(['p99', 'p95', 'p50', 'avg', 'totalRequests'] as const).map(s => (
          <Button
            key={s}
            size="sm"
            variant={sortBy === s ? 'default' : 'outline'}
            onClick={() => setSortBy(s)}
          >
            {s === 'totalRequests' ? 'Requests' : s.toUpperCase()}
          </Button>
        ))}
      </div>

      {/* Endpoint Table */}
      <Card>
        <CardContent className="pt-4">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground text-left">
                  <th className="pb-2 pr-4">Method</th>
                  <th className="pb-2 pr-4">Endpoint</th>
                  <th className="pb-2 pr-2 text-right">p50</th>
                  <th className="pb-2 pr-2 text-right">p95</th>
                  <th className="pb-2 pr-2 text-right">p99</th>
                  <th className="pb-2 pr-2 text-right">Avg</th>
                  <th className="pb-2 pr-2 text-right">Min</th>
                  <th className="pb-2 pr-2 text-right">Max</th>
                  <th className="pb-2 pr-2 text-right">Reqs</th>
                  <th className="pb-2 pr-2 text-right">Err%</th>
                  <th className="pb-2 text-right">Last Hit</th>
                </tr>
              </thead>
              <tbody>
                {endpoints.map((ep: any, i: number) => (
                  <tr key={i} className="border-b border-border/50 hover:bg-muted/30">
                    <td className="py-2 pr-4">
                      <Badge variant="outline" className={
                        ep.method === 'GET' ? 'text-green-400 border-green-400/30' :
                        ep.method === 'POST' ? 'text-blue-400 border-blue-400/30' :
                        ep.method === 'PUT' ? 'text-amber-400 border-amber-400/30' :
                        ep.method === 'DELETE' ? 'text-red-400 border-red-400/30' :
                        'text-muted-foreground'
                      }>
                        {ep.method}
                      </Badge>
                    </td>
                    <td className="py-2 pr-4 font-mono text-xs max-w-[300px] truncate" title={ep.endpoint}>
                      {ep.endpoint}
                    </td>
                    <td className={`py-2 pr-2 text-right font-mono ${getLatencyColor(ep.p50)}`}>
                      <span className={`px-1.5 py-0.5 rounded ${getLatencyBg(ep.p50)}`}>{ep.p50.toFixed(0)}</span>
                    </td>
                    <td className={`py-2 pr-2 text-right font-mono ${getLatencyColor(ep.p95)}`}>
                      <span className={`px-1.5 py-0.5 rounded ${getLatencyBg(ep.p95)}`}>{ep.p95.toFixed(0)}</span>
                    </td>
                    <td className={`py-2 pr-2 text-right font-mono ${getLatencyColor(ep.p99)}`}>
                      <span className={`px-1.5 py-0.5 rounded ${getLatencyBg(ep.p99)}`}>{ep.p99.toFixed(0)}</span>
                    </td>
                    <td className={`py-2 pr-2 text-right font-mono ${getLatencyColor(ep.avg)}`}>
                      {ep.avg.toFixed(0)}
                    </td>
                    <td className="py-2 pr-2 text-right font-mono text-muted-foreground">
                      {ep.min.toFixed(0)}
                    </td>
                    <td className="py-2 pr-2 text-right font-mono text-muted-foreground">
                      {ep.max.toFixed(0)}
                    </td>
                    <td className="py-2 pr-2 text-right font-mono">
                      {ep.totalRequests.toLocaleString()}
                    </td>
                    <td className={`py-2 pr-2 text-right font-mono ${ep.errorRate > 5 ? 'text-red-400' : ep.errorRate > 1 ? 'text-amber-400' : 'text-muted-foreground'}`}>
                      {ep.errorRate.toFixed(1)}%
                    </td>
                    <td className="py-2 text-right text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(ep.lastRequestAt).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
                {endpoints.length === 0 && (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-muted-foreground">
                      No API requests tracked yet. Response times will appear as endpoints are called.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500" /> &lt;100ms</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-500" /> 100-300ms</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> 300ms-1s</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" /> &gt;1s</span>
        <span className="ml-auto">Samples: {global.sampleCount ?? 0} / {(global.trackedEndpoints ?? 0)} endpoints</span>
      </div>

      {/* Expandable Sections */}
      <div className="space-y-3">
        {/* p99 Alert Config */}
        <Card>
          <CardContent className="pt-4">
            <button
              onClick={() => setShowAlertConfig(!showAlertConfig)}
              className="w-full flex items-center justify-between text-left"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className={`w-4 h-4 ${alertConfig.alertActive ? 'text-red-400' : 'text-amber-400'}`} />
                <span className="font-medium">p99 Alert Configuration</span>
                {alertConfig.alertActive && (
                  <Badge variant="destructive" className="text-xs">ALERT ACTIVE</Badge>
                )}
                {alertConfig.enabled === false && (
                  <Badge variant="outline" className="text-xs text-muted-foreground">Disabled</Badge>
                )}
              </div>
              <ChevronDown className={`w-4 h-4 transition-transform ${showAlertConfig ? 'rotate-180' : ''}`} />
            </button>
            {showAlertConfig && (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  <div>
                    <label className="text-xs text-muted-foreground">Threshold (ms)</label>
                    <input
                      type="number"
                      value={alertThreshold}
                      onChange={(e) => setAlertThreshold(Number(e.target.value))}
                      className="w-full mt-1 px-2 py-1 bg-muted rounded text-sm"
                      min={100}
                      max={30000}
                      step={100}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Enabled</label>
                    <div className="mt-1">
                      <Button
                        size="sm"
                        variant={alertEnabled ? 'default' : 'outline'}
                        onClick={() => setAlertEnabled(!alertEnabled)}
                      >
                        {alertEnabled ? 'Enabled' : 'Disabled'}
                      </Button>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Consecutive Breaches</label>
                    <div className="mt-1 text-lg font-mono">
                      {alertConfig.consecutiveBreaches ?? 0} / {alertConfig.sustainChecks ?? 5}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Last Checked p99</label>
                    <div className={`mt-1 text-lg font-mono ${getLatencyColor(alertConfig.lastCheckedP99 ?? 0)}`}>
                      {(alertConfig.lastCheckedP99 ?? 0).toFixed(0)}ms
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Button
                    size="sm"
                    onClick={() => setAlertMut.mutate({ thresholdMs: alertThreshold, enabled: alertEnabled })}
                    disabled={setAlertMut.isPending}
                  >
                    Save Alert Config
                  </Button>
                  {alertConfig.lastAlertAt && (
                    <span className="text-xs text-muted-foreground">
                      Last alert: {new Date(alertConfig.lastAlertAt).toLocaleString()} (cooldown: {alertConfig.cooldownMinutes ?? 30}min)
                    </span>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Latency History */}
        <Card>
          <CardContent className="pt-4">
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="w-full flex items-center justify-between text-left"
            >
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-400" />
                <span className="font-medium">Latency History (Hourly Snapshots)</span>
              </div>
              <ChevronDown className={`w-4 h-4 transition-transform ${showHistory ? 'rotate-180' : ''}`} />
            </button>
            {showHistory && (
              <div className="mt-4 space-y-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-sm text-muted-foreground">Time range:</span>
                  {[6, 12, 24, 48, 168].map(h => (
                    <Button
                      key={h}
                      size="sm"
                      variant={historyHours === h ? 'default' : 'outline'}
                      onClick={() => setHistoryHours(h)}
                    >
                      {h < 24 ? `${h}h` : `${h / 24}d`}
                    </Button>
                  ))}
                  <div className="ml-auto flex gap-2">
                    <Button size="sm" variant={historyView === 'chart' ? 'default' : 'outline'} onClick={() => setHistoryView('chart')} className="text-xs">
                      Chart
                    </Button>
                    <Button size="sm" variant={historyView === 'table' ? 'default' : 'outline'} onClick={() => setHistoryView('table')} className="text-xs">
                      Table
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs text-red-400 border-red-400/30 hover:bg-red-500/10"
                      onClick={() => purgeHistoryMut.mutate({ olderThanDays: 30 })}
                      disabled={purgeHistoryMut.isPending}
                    >
                      <Trash2 className="w-3 h-3 mr-1" />
                      {purgeHistoryMut.isPending ? 'Purging...' : 'Purge >30d'}
                    </Button>
                  </div>
                </div>
                {historyQ.isLoading ? (
                  <div className="text-center py-4 text-muted-foreground">Loading snapshots...</div>
                ) : (historyQ.data?.length ?? 0) === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    No snapshots yet. Snapshots are taken every hour.
                  </div>
                ) : historyView === 'chart' ? (
                  <LatencyChart data={historyQ.data || []} />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-muted-foreground text-left">
                          <th className="pb-2 pr-3">Time</th>
                          <th className="pb-2 pr-2 text-right">p50</th>
                          <th className="pb-2 pr-2 text-right">p95</th>
                          <th className="pb-2 pr-2 text-right">p99</th>
                          <th className="pb-2 pr-2 text-right">Avg</th>
                          <th className="pb-2 pr-2 text-right">Reqs</th>
                          <th className="pb-2 pr-2 text-right">Endpoints</th>
                          <th className="pb-2 text-right">Err%</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(historyQ.data || []).map((snap: any) => (
                          <tr key={snap.id} className="border-b border-border/50">
                            <td className="py-1.5 pr-3 text-xs whitespace-nowrap">
                              {new Date(snap.created_at).toLocaleString()}
                            </td>
                            <td className={`py-1.5 pr-2 text-right font-mono ${getLatencyColor(snap.p50)}`}>
                              {snap.p50.toFixed(0)}
                            </td>
                            <td className={`py-1.5 pr-2 text-right font-mono ${getLatencyColor(snap.p95)}`}>
                              {snap.p95.toFixed(0)}
                            </td>
                            <td className={`py-1.5 pr-2 text-right font-mono ${getLatencyColor(snap.p99)}`}>
                              {snap.p99.toFixed(0)}
                            </td>
                            <td className={`py-1.5 pr-2 text-right font-mono ${getLatencyColor(snap.avg_ms)}`}>
                              {snap.avg_ms.toFixed(0)}
                            </td>
                            <td className="py-1.5 pr-2 text-right font-mono">
                              {snap.total_requests.toLocaleString()}
                            </td>
                            <td className="py-1.5 pr-2 text-right font-mono">
                              {snap.tracked_endpoints}
                            </td>
                            <td className={`py-1.5 text-right font-mono ${snap.error_rate > 5 ? 'text-red-400' : 'text-muted-foreground'}`}>
                              {snap.error_rate.toFixed(1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* StaleTime Overrides */}
        <Card>
          <CardContent className="pt-4">
            <button
              onClick={() => setShowOverrides(!showOverrides)}
              className="w-full flex items-center justify-between text-left"
            >
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-purple-400" />
                <span className="font-medium">Endpoint staleTime Overrides</span>
                {(overridesQ.data?.length ?? 0) > 0 && (
                  <Badge variant="outline" className="text-xs">{overridesQ.data?.length} active</Badge>
                )}
              </div>
              <ChevronDown className={`w-4 h-4 transition-transform ${showOverrides ? 'rotate-180' : ''}`} />
            </button>
            {showOverrides && (
              <div className="mt-4 space-y-4">
                <p className="text-xs text-muted-foreground">
                  Override the default staleTime tier for specific tRPC endpoints. Use glob patterns (e.g., <code className="bg-muted px-1 rounded">opsHealth.*</code>) to match multiple endpoints.
                </p>
                {/* Add new override */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-2 items-end">
                  <div>
                    <label className="text-xs text-muted-foreground">Endpoint Pattern</label>
                    <input
                      type="text"
                      value={newOverridePattern}
                      onChange={(e) => setNewOverridePattern(e.target.value)}
                      placeholder="e.g. razor.getEntries"
                      className="w-full mt-1 px-2 py-1.5 bg-muted rounded text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">staleTime (ms)</label>
                    <select
                      value={newOverrideMs}
                      onChange={(e) => setNewOverrideMs(Number(e.target.value))}
                      className="w-full mt-1 px-2 py-1.5 bg-muted rounded text-sm"
                    >
                      <option value={10000}>10s (Realtime)</option>
                      <option value={30000}>30s (Active)</option>
                      <option value={60000}>60s (Standard)</option>
                      <option value={120000}>2min (Stable)</option>
                      <option value={300000}>5min (Static)</option>
                      <option value={600000}>10min (Immutable)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Label (optional)</label>
                    <input
                      type="text"
                      value={newOverrideLabel}
                      onChange={(e) => setNewOverrideLabel(e.target.value)}
                      placeholder="e.g. RAZOR feed"
                      className="w-full mt-1 px-2 py-1.5 bg-muted rounded text-sm"
                    />
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      if (!newOverridePattern.trim()) { toast.error('Pattern is required'); return; }
                      upsertOverrideMut.mutate({
                        endpointPattern: newOverridePattern.trim(),
                        staleTimeMs: newOverrideMs,
                        label: newOverrideLabel.trim() || undefined,
                      });
                    }}
                    disabled={upsertOverrideMut.isPending}
                  >
                    Add Override
                  </Button>
                </div>
                {/* Existing overrides */}
                {overridesQ.isLoading ? (
                  <div className="text-center py-3 text-muted-foreground">Loading...</div>
                ) : (overridesQ.data?.length ?? 0) === 0 ? (
                  <div className="text-center py-3 text-muted-foreground">
                    No overrides configured. Default staleTime tiers from queryConfig.ts apply.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-muted-foreground text-left">
                          <th className="pb-2 pr-3">Pattern</th>
                          <th className="pb-2 pr-3">Label</th>
                          <th className="pb-2 pr-3 text-right">staleTime</th>
                          <th className="pb-2 pr-3">Updated</th>
                          <th className="pb-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(overridesQ.data || []).map((ov: any) => (
                          <tr key={ov.id} className="border-b border-border/50">
                            <td className="py-1.5 pr-3 font-mono text-xs">{ov.endpoint_pattern}</td>
                            <td className="py-1.5 pr-3 text-xs text-muted-foreground">{ov.label || '—'}</td>
                            <td className="py-1.5 pr-3 text-right font-mono">
                              <Badge variant="outline" className="text-xs">
                                {ov.stale_time_ms >= 60000 ? `${ov.stale_time_ms / 60000}min` : `${ov.stale_time_ms / 1000}s`}
                              </Badge>
                            </td>
                            <td className="py-1.5 pr-3 text-xs text-muted-foreground">
                              {new Date(ov.updated_at).toLocaleString()}
                            </td>
                            <td className="py-1.5 text-right">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-red-400 h-6 px-2"
                                onClick={() => deleteOverrideMut.mutate({ id: ov.id })}
                              >
                                Delete
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}


// ─── Latency Trend Chart ──────────────────────────────────────────────────────
function LatencyChart({ data }: { data: any[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {{
    const canvas = canvasRef.current;
    if (!canvas || data.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    const W = rect.width;
    const H = rect.height;

    // Margins
    const ml = 55, mr = 15, mt = 20, mb = 50;
    const cw = W - ml - mr;
    const ch = H - mt - mb;

    // Clear
    ctx.clearRect(0, 0, W, H);

    // Data
    const p50s = data.map((d: any) => d.p50);
    const p95s = data.map((d: any) => d.p95);
    const p99s = data.map((d: any) => d.p99);
    const times = data.map((d: any) => new Date(d.created_at));
    const allVals = [...p50s, ...p95s, ...p99s];
    const maxVal = Math.max(...allVals, 1) * 1.1;
    const minVal = 0;

    // Y-axis scale
    const yScale = (v: number) => mt + ch - ((v - minVal) / (maxVal - minVal)) * ch;
    const xScale = (i: number) => ml + (i / Math.max(data.length - 1, 1)) * cw;

    // Grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    const gridCount = 5;
    for (let i = 0; i <= gridCount; i++) {
      const y = mt + (ch / gridCount) * i;
      ctx.beginPath();
      ctx.moveTo(ml, y);
      ctx.lineTo(ml + cw, y);
      ctx.stroke();
    }

    // Y-axis labels
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.font = '11px ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= gridCount; i++) {
      const val = minVal + ((maxVal - minVal) / gridCount) * (gridCount - i);
      const y = mt + (ch / gridCount) * i;
      ctx.fillText(`${val.toFixed(0)}ms`, ml - 8, y);
    }

    // X-axis labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const labelCount = Math.min(data.length, 8);
    const step = Math.max(1, Math.floor(data.length / labelCount));
    for (let i = 0; i < data.length; i += step) {
      const x = xScale(i);
      const t = times[i];
      const label = `${t.getMonth() + 1}/${t.getDate()} ${t.getHours().toString().padStart(2, '0')}:${t.getMinutes().toString().padStart(2, '0')}`;
      ctx.fillText(label, x, mt + ch + 8);
    }

    // Draw line helper
    const drawLine = (values: number[], color: string, lineWidth: number) => {
      if (values.length < 2) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      values.forEach((v, i) => {
        const x = xScale(i);
        const y = yScale(v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Area fill
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = color;
      ctx.beginPath();
      values.forEach((v, i) => {
        const x = xScale(i);
        const y = yScale(v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.lineTo(xScale(values.length - 1), mt + ch);
      ctx.lineTo(xScale(0), mt + ch);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    };

    // Draw lines: p99 (red), p95 (amber), p50 (green)
    drawLine(p99s, '#ef4444', 2.5);
    drawLine(p95s, '#f59e0b', 2);
    drawLine(p50s, '#22c55e', 1.5);

    // Legend
    const legendY = H - 12;
    const legends = [
      { label: 'p50', color: '#22c55e' },
      { label: 'p95', color: '#f59e0b' },
      { label: 'p99', color: '#ef4444' },
    ];
    let lx = ml;
    ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    legends.forEach(({ label, color }) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx, legendY);
      ctx.lineTo(lx + 18, legendY);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillText(label, lx + 22, legendY);
      lx += 65;
    });

    // Dots on last point
    [p50s, p95s, p99s].forEach((vals, idx) => {
      const colors = ['#22c55e', '#f59e0b', '#ef4444'];
      const last = vals[vals.length - 1];
      const x = xScale(vals.length - 1);
      const y = yScale(last);
      ctx.fillStyle = colors[idx];
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }, [data]);

  if (data.length === 0) {
    return <div className="text-center py-8 text-muted-foreground">No snapshot data to chart.</div>;
  }

  return (
    <div className="w-full" style={{ height: 280 }}>
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%' }}
        className="rounded"
      />
    </div>
  );
}


// ─── Index Suggestions Panel ──────────────────────────────────────────────────
function IndexSuggestionsPanel() {
  const suggestionsQ = trpc.opsHealth.getAutoIndexSuggestions.useQuery(undefined, { staleTime: STALE_STABLE });
  const applyMut = trpc.opsHealth.applyIndexSuggestion.useMutation({
    onSuccess: (data) => {
      if (data.success) {
        toast.success(data.message || "Index created successfully");
        suggestionsQ.refetch();
      } else {
        toast.error(data.message || "Failed to create index");
      }
    },
    onError: (err) => toast.error(err.message),
  });

  const autoApplyQ = trpc.opsHealth.getAutoApplyConfig.useQuery(undefined, { staleTime: STALE_STABLE });
  const setAutoApplyMut = trpc.opsHealth.setAutoApplyConfig.useMutation({
    onSuccess: () => {
      autoApplyQ.refetch();
      toast.success('Auto-apply setting updated');
    },
  });

  const suggestions = suggestionsQ.data ?? [];
  const highCount = suggestions.filter(s => s.priority === "high" && !s.indexExists).length;
  const medCount = suggestions.filter(s => s.priority === "medium" && !s.indexExists).length;
  const lowCount = suggestions.filter(s => s.priority === "low" && !s.indexExists).length;
  const existingCount = suggestions.filter(s => s.indexExists).length;

  const priorityColors = {
    high: "bg-red-500/10 text-red-400 border-red-500/30",
    medium: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30",
    low: "bg-blue-500/10 text-blue-400 border-blue-500/30",
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Auto-Index Suggestions</h3>
          <p className="text-sm text-muted-foreground">
            Analyzed from slow query patterns — suggests missing indexes to improve performance
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => suggestionsQ.refetch()} disabled={suggestionsQ.isFetching}>
          <RefreshCw className={`w-4 h-4 mr-1 ${suggestionsQ.isFetching ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      {/* Auto-Apply Toggle */}
      <Card className="border-dashed">
        <CardContent className="pt-3 pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <div>
                <span className="text-sm font-medium">Auto-Apply High-Priority Indexes</span>
                <p className="text-xs text-muted-foreground">Automatically create high-priority indexes when detected from slow query patterns. Owner is notified on each apply.</p>
              </div>
            </div>
            <button
              onClick={() => setAutoApplyMut.mutate({ enabled: !(autoApplyQ.data?.enabled ?? false) })}
              disabled={setAutoApplyMut.isPending}
              className="flex items-center gap-1 text-sm"
            >
              {autoApplyQ.data?.enabled ? (
                <ToggleRight className="w-8 h-8 text-green-400" />
              ) : (
                <ToggleLeft className="w-8 h-8 text-muted-foreground" />
              )}
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-3">
        <Card>
          <CardContent className="pt-3 pb-2 text-center">
            <p className="text-2xl font-bold text-red-400">{highCount}</p>
            <p className="text-xs text-muted-foreground">High Priority</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2 text-center">
            <p className="text-2xl font-bold text-yellow-400">{medCount}</p>
            <p className="text-xs text-muted-foreground">Medium Priority</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2 text-center">
            <p className="text-2xl font-bold text-blue-400">{lowCount}</p>
            <p className="text-xs text-muted-foreground">Low Priority</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2 text-center">
            <p className="text-2xl font-bold text-green-400">{existingCount}</p>
            <p className="text-xs text-muted-foreground">Already Indexed</p>
          </CardContent>
        </Card>
      </div>

      {/* Suggestions List */}
      {suggestionsQ.isLoading ? (
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : suggestions.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <CheckCircle className="w-10 h-10 mx-auto mb-3 text-green-400 opacity-60" />
            <p className="text-muted-foreground">No index suggestions — slow query buffer is empty or all patterns are already indexed.</p>
            <p className="text-xs text-muted-foreground mt-1">Suggestions appear as slow queries accumulate in the ring buffer.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {suggestions.filter(s => !s.indexExists).map((s, i) => (
            <Card key={i} className={`border ${s.priority === "high" ? "border-red-500/30" : s.priority === "medium" ? "border-yellow-500/30" : "border-blue-500/30"}`}>
              <CardContent className="pt-4 pb-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="outline" className={`text-[10px] ${priorityColors[s.priority]}`}>
                        {s.priority.toUpperCase()}
                      </Badge>
                      <span className="font-mono text-sm font-medium">{s.table}</span>
                      <span className="text-xs text-muted-foreground">({s.columns.join(", ")})</span>
                    </div>
                    <p className="text-sm text-muted-foreground">{s.reason}</p>
                    <div className="mt-2 p-2 bg-muted/30 rounded font-mono text-xs text-muted-foreground overflow-x-auto">
                      {s.createStatement}
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-1 truncate">
                      Sample: {s.sampleQuery}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    onClick={() => applyMut.mutate({ createStatement: s.createStatement })}
                    disabled={applyMut.isPending}
                  >
                    {applyMut.isPending ? <RefreshCw className="w-3 h-3 animate-spin mr-1" /> : null}
                    Apply Index
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}

          {/* Already Indexed */}
          {existingCount > 0 && (
            <div className="pt-2">
              <p className="text-xs text-muted-foreground mb-2">Already indexed ({existingCount})</p>
              {suggestions.filter(s => s.indexExists).map((s, i) => (
                <div key={i} className="flex items-center gap-2 py-1 text-xs text-muted-foreground opacity-60">
                  <CheckCircle className="w-3 h-3 text-green-400" />
                  <span className="font-mono">{s.table}.{s.columns.join(",")}</span>
                  <span>— {s.queryCount} queries, avg {s.avgDurationMs}ms</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}


// ─── Health Score History Panel ──────────────────────────────────────────────
function HealthScoreHistoryPanel() {
  const [showHistory, setShowHistory] = useState(false);
  const [historyDays, setHistoryDays] = useState(7);
  const [historyView, setHistoryView] = useState<'chart' | 'table'>('chart');

  const historyQ = trpc.opsHealth.getHealthScoreHistory.useQuery(
    { days: historyDays },
    { staleTime: STALE_STABLE, enabled: showHistory }
  );

  const gradeColor = (grade: string) => {
    switch (grade) {
      case 'A': return '#22c55e';
      case 'B': return '#84cc16';
      case 'C': return '#eab308';
      case 'D': return '#f97316';
      default: return '#ef4444';
    }
  };

  return (
    <Card>
      <CardContent className="pt-4">
        <button
          onClick={() => setShowHistory(!showHistory)}
          className="w-full flex items-center justify-between text-left"
        >
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" />
            <span className="font-medium">Health Score History</span>
          </div>
          <ChevronDown className={`w-4 h-4 transition-transform ${showHistory ? 'rotate-180' : ''}`} />
        </button>
        {showHistory && (
          <div className="mt-4 space-y-3">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-sm text-muted-foreground">Range:</span>
              {[1, 3, 7, 14, 30].map(d => (
                <Button
                  key={d}
                  size="sm"
                  variant={historyDays === d ? 'default' : 'outline'}
                  onClick={() => setHistoryDays(d)}
                >
                  {d}d
                </Button>
              ))}
              <div className="ml-auto flex gap-1">
                <Button size="sm" variant={historyView === 'chart' ? 'default' : 'outline'} onClick={() => setHistoryView('chart')} className="text-xs">
                  Chart
                </Button>
                <Button size="sm" variant={historyView === 'table' ? 'default' : 'outline'} onClick={() => setHistoryView('table')} className="text-xs">
                  Table
                </Button>
              </div>
            </div>
            {historyQ.isLoading ? (
              <div className="text-center py-4 text-muted-foreground">Loading health score history...</div>
            ) : !Array.isArray(historyQ.data) || historyQ.data.length === 0 ? (
              <div className="text-center py-4 text-muted-foreground">
                No health score snapshots yet. Snapshots are taken every hour.
              </div>
            ) : historyView === 'chart' ? (
              <HealthScoreChart data={historyQ.data} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-muted-foreground text-left">
                      <th className="pb-2 pr-3">Time</th>
                      <th className="pb-2 pr-2 text-right">Score</th>
                      <th className="pb-2 pr-2 text-center">Grade</th>
                      <th className="pb-2 pr-2 text-right">RT</th>
                      <th className="pb-2 pr-2 text-right">SQ</th>
                      <th className="pb-2 pr-2 text-right">Err</th>
                      <th className="pb-2 text-right">Alert</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(historyQ.data || []).map((snap: any) => (
                      <tr key={snap.id} className="border-b border-border/50">
                        <td className="py-1.5 pr-3 text-xs whitespace-nowrap">
                          {new Date(snap.created_at).toLocaleString()}
                        </td>
                        <td className="py-1.5 pr-2 text-right font-bold" style={{ color: gradeColor(snap.grade) }}>
                          {snap.total}
                        </td>
                        <td className="py-1.5 pr-2 text-center">
                          <Badge variant="outline" className="text-xs" style={{ color: gradeColor(snap.grade), borderColor: gradeColor(snap.grade) + '40' }}>
                            {snap.grade}
                          </Badge>
                        </td>
                        <td className="py-1.5 pr-2 text-right font-mono text-xs">{snap.rt_score}/25</td>
                        <td className="py-1.5 pr-2 text-right font-mono text-xs">{snap.sq_score}/25</td>
                        <td className="py-1.5 pr-2 text-right font-mono text-xs">{snap.err_score}/25</td>
                        <td className="py-1.5 text-right font-mono text-xs">{snap.alert_score}/25</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Health Score Chart (Canvas) ─────────────────────────────────────────────
function HealthScoreChart({ data }: { data: any[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || data.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const pad = { top: 20, right: 20, bottom: 30, left: 40 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    // Y axis: 0-100
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.font = '10px monospace';
    ctx.fillStyle = '#64748b';
    for (let v = 0; v <= 100; v += 25) {
      const y = pad.top + ch - (v / 100) * ch;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + cw, y);
      ctx.stroke();
      ctx.fillText(String(v), pad.left - 25, y + 3);
    }

    // Grade color bands
    const bands = [
      { min: 0, max: 40, color: 'rgba(239,68,68,0.05)' },
      { min: 40, max: 60, color: 'rgba(249,115,22,0.05)' },
      { min: 60, max: 75, color: 'rgba(234,179,8,0.05)' },
      { min: 75, max: 90, color: 'rgba(132,204,22,0.05)' },
      { min: 90, max: 100, color: 'rgba(34,197,94,0.05)' },
    ];
    for (const band of bands) {
      const y1 = pad.top + ch - (band.max / 100) * ch;
      const y2 = pad.top + ch - (band.min / 100) * ch;
      ctx.fillStyle = band.color;
      ctx.fillRect(pad.left, y1, cw, y2 - y1);
    }

    // X axis labels
    const step = Math.max(1, Math.floor(data.length / 8));
    ctx.fillStyle = '#64748b';
    data.forEach((d, i) => {
      if (i % step !== 0 && i !== data.length - 1) return;
      const x = pad.left + (i / (data.length - 1 || 1)) * cw;
      const date = new Date(d.created_at);
      const label = data.length > 48
        ? date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
        : date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      ctx.fillText(label, x - 15, pad.top + ch + 18);
    });

    // Draw score line
    const gradeColor = (score: number) =>
      score >= 90 ? '#22c55e' : score >= 75 ? '#84cc16' : score >= 60 ? '#eab308' : score >= 40 ? '#f97316' : '#ef4444';

    // Area fill
    ctx.beginPath();
    data.forEach((d, i) => {
      const x = pad.left + (i / (data.length - 1 || 1)) * cw;
      const y = pad.top + ch - (d.total / 100) * ch;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    const lastX = pad.left + cw;
    ctx.lineTo(lastX, pad.top + ch);
    ctx.lineTo(pad.left, pad.top + ch);
    ctx.closePath();
    const gradient = ctx.createLinearGradient(0, pad.top, 0, pad.top + ch);
    gradient.addColorStop(0, 'rgba(34,197,94,0.15)');
    gradient.addColorStop(1, 'rgba(34,197,94,0.01)');
    ctx.fillStyle = gradient;
    ctx.fill();

    // Score line
    ctx.beginPath();
    ctx.lineWidth = 2;
    data.forEach((d, i) => {
      const x = pad.left + (i / (data.length - 1 || 1)) * cw;
      const y = pad.top + ch - (d.total / 100) * ch;
      ctx.strokeStyle = gradeColor(d.total);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Data points
    data.forEach((d, i) => {
      const x = pad.left + (i / (data.length - 1 || 1)) * cw;
      const y = pad.top + ch - (d.total / 100) * ch;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fillStyle = gradeColor(d.total);
      ctx.fill();
    });
  }, [data]);

  return (
    <div style={{ height: '220px' }}>
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} />
    </div>
  );
}

// ─── Anomaly History Panel ─────────────────────────────────────────────────
function AnomalyHistoryPanel() {
  const [showAnomalies, setShowAnomalies] = useState(false);
  const anomalyQ = trpc.opsHealth.getAnomalyHistory.useQuery(
    { days: 30 },
    { staleTime: STALE_STABLE, enabled: showAnomalies }
  );

  return (
    <Card>
      <CardContent className="pt-4">
        <button
          onClick={() => setShowAnomalies(!showAnomalies)}
          className="w-full flex items-center justify-between text-left"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <span className="font-medium">Anomaly Detection</span>
            <span className="text-xs text-muted-foreground">(auto-escalates on &gt;15pt drops)</span>
          </div>
          <ChevronDown className={`w-4 h-4 transition-transform ${showAnomalies ? 'rotate-180' : ''}`} />
        </button>
        {showAnomalies && (
          <div className="mt-4">
            {anomalyQ.isLoading ? (
              <div className="text-center py-4 text-muted-foreground">Loading anomaly history...</div>
            ) : !Array.isArray(anomalyQ.data) || anomalyQ.data.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground">
                <AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">No anomalies detected in the last 30 days.</p>
                <p className="text-xs mt-1">The system monitors hourly snapshots and alerts when the score drops by 15+ points.</p>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground mb-3">
                  {anomalyQ.data.length} anomal{anomalyQ.data.length === 1 ? 'y' : 'ies'} detected in the last 30 days
                </p>
                {anomalyQ.data.map((a: any) => (
                  <div key={a.id} className="flex items-center gap-3 p-3 rounded-lg bg-red-500/5 border border-red-500/20">
                    <div className="flex items-center gap-1">
                      <TrendingDown className="w-4 h-4 text-red-400" />
                      <span className="text-lg font-bold text-red-400">-{a.drop_amount}</span>
                    </div>
                    <div className="flex-1">
                      <div className="text-sm">
                        <span className="text-muted-foreground">Score:</span>{' '}
                        <span className="font-mono">{a.previous_score}</span>
                        <span className="text-muted-foreground"> → </span>
                        <span className="font-mono text-red-400">{a.current_score}</span>
                        <span className="text-muted-foreground ml-2">Grade:</span>{' '}
                        <span>{a.previous_grade} → {a.current_grade}</span>
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(a.created_at).toLocaleString()}
                    </div>
                    {a.notified === 1 && (
                      <Badge variant="outline" className="text-xs text-green-400 border-green-400/30">Notified</Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── PDF Report Panel ──────────────────────────────────────────────────────
function PdfReportPanel() {
  const [generating, setGenerating] = useState(false);
  const pdfQ = trpc.opsHealth.generatePdfReport.useQuery(undefined, {
    enabled: false, // manual trigger only
  });

  const handleDownload = async () => {
    setGenerating(true);
    try {
      const result = await pdfQ.refetch();
      if (!result.data) {
        toast.error('Failed to generate report data');
        return;
      }
      const data = result.data;

      // Build a comprehensive HTML report for print/PDF
      const gradeColor = data.healthScore >= 90 ? '#22c55e' : data.healthScore >= 75 ? '#84cc16' : data.healthScore >= 60 ? '#eab308' : data.healthScore >= 40 ? '#f97316' : '#ef4444';
      const reportHtml = `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<title>Ops Health Report - ${new Date().toLocaleDateString()}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #fff; color: #1e293b; max-width: 800px; margin: 0 auto; padding: 40px 32px; }
  h1 { font-size: 28px; margin-bottom: 4px; }
  h2 { font-size: 18px; margin-top: 32px; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; }
  .score-card { display: flex; align-items: center; gap: 24px; background: #f8fafc; border-radius: 12px; padding: 24px; margin: 16px 0; }
  .score-big { font-size: 64px; font-weight: 900; line-height: 1; }
  .grade-badge { display: inline-block; padding: 4px 16px; border-radius: 20px; font-size: 20px; font-weight: 700; }
  .breakdown { display: flex; gap: 24px; margin-top: 12px; }
  .breakdown div { text-align: center; }
  .breakdown .label { font-size: 11px; color: #64748b; }
  .breakdown .value { font-size: 20px; font-weight: 700; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0; }
  th { text-align: left; padding: 8px 12px; background: #f1f5f9; font-size: 12px; text-transform: uppercase; color: #64748b; }
  td { padding: 8px 12px; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
  .anomaly-row { background: #fef2f2; }
  .footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8; text-align: center; }
  @media print { body { padding: 20px; } }
</style>
</head><body>
<h1>Operations Health Report</h1>
<p style="color:#64748b;margin-top:0">Generated ${new Date(data.generatedAt).toLocaleString()}</p>

<div class="score-card">
  <div class="score-big" style="color:${gradeColor}">${data.healthScore}</div>
  <div>
    <div class="grade-badge" style="background:${gradeColor}22;color:${gradeColor}">Grade ${data.grade}</div>
    <div class="breakdown">
      <div><div class="label">Response Time</div><div class="value">${data.snapshots.length > 0 ? data.snapshots[data.snapshots.length - 1].rtScore : '-'}/25</div></div>
      <div><div class="label">Slow Queries</div><div class="value">${data.snapshots.length > 0 ? data.snapshots[data.snapshots.length - 1].sqScore : '-'}/25</div></div>
      <div><div class="label">Error Rate</div><div class="value">${data.snapshots.length > 0 ? data.snapshots[data.snapshots.length - 1].errScore : '-'}/25</div></div>
      <div><div class="label">Alert Status</div><div class="value">${data.snapshots.length > 0 ? data.snapshots[data.snapshots.length - 1].alertScore : '-'}/25</div></div>
    </div>
  </div>
</div>

<h2>Score Trend (7 Days)</h2>
${data.snapshots.length > 0 ? `<table><thead><tr><th>Time</th><th>Score</th><th>Grade</th><th>RT</th><th>SQ</th><th>Err</th><th>Alert</th></tr></thead><tbody>
${data.snapshots.slice(-48).map((s: any) => `<tr><td>${new Date(s.createdAt).toLocaleString()}</td><td><strong>${s.total}</strong></td><td>${s.grade}</td><td>${s.rtScore}/25</td><td>${s.sqScore}/25</td><td>${s.errScore}/25</td><td>${s.alertScore}/25</td></tr>`).join('')}
</tbody></table>` : '<p style="color:#94a3b8">No snapshot data available yet.</p>'}

${data.anomalies.length > 0 ? `<h2>Anomalies Detected (7 Days)</h2>
<table><thead><tr><th>Time</th><th>Drop</th><th>Previous</th><th>Current</th><th>Grade Change</th></tr></thead><tbody>
${data.anomalies.map((a: any) => `<tr class="anomaly-row"><td>${new Date(a.createdAt).toLocaleString()}</td><td style="color:#ef4444;font-weight:700">-${a.dropAmount}</td><td>${a.previousScore}/100</td><td>${a.currentScore}/100</td><td>${a.previousGrade} → ${a.currentGrade}</td></tr>`).join('')}
</tbody></table>` : ''}

${data.indexSuggestions.length > 0 ? `<h2>Index Suggestions</h2>
<table><thead><tr><th>Table</th><th>Columns</th><th>Priority</th><th>Reason</th></tr></thead><tbody>
${data.indexSuggestions.map((s: any) => `<tr><td>${s.table}</td><td><code>${s.columns}</code></td><td>${s.priority}</td><td>${s.reason}</td></tr>`).join('')}
</tbody></table>` : ''}

<div class="footer">
  <p>TriveraCore Operations Health Report — Confidential</p>
</div>
</body></html>`;

      // Open in new tab for print/save as PDF
      const blob = new Blob([reportHtml], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const win = window.open(url, '_blank');
      if (win) {
        win.onload = () => {
          setTimeout(() => win.print(), 500);
        };
      }
      toast.success('Report generated — use Print > Save as PDF');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to generate report');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Card>
      <CardContent className="pt-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Download className="w-4 h-4 text-blue-400" />
            <span className="font-medium">Weekly PDF Report</span>
            <span className="text-xs text-muted-foreground">Health score + trends + anomalies + index suggestions</span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleDownload}
            disabled={generating}
          >
            <Download className="w-3 h-3 mr-1" />
            {generating ? 'Generating...' : 'Download Report'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Digest Config Panel ────────────────────────────────────────────────────
function DigestConfigPanel() {
  const [showDigest, setShowDigest] = useState(false);
  const digestConfigQ = trpc.opsHealth.getDigestConfig.useQuery(undefined, {
    staleTime: STALE_STABLE,
  });
  const setDigestMut = trpc.opsHealth.setDigestConfig.useMutation({
    onSuccess: () => {
      digestConfigQ.refetch();
      toast.success('Digest config updated');
    },
  });
  const sendDigestMut = trpc.opsHealth.sendDigestNow.useMutation({
    onSuccess: (res) => {
      toast.success(`Digest sent — Score ${res.healthScore}/100 (${res.grade}), ${res.sent} recipient(s)`);
    },
    onError: (e) => toast.error(e.message),
  });

  const config = digestConfigQ.data;

  return (
    <Card>
      <CardContent className="pt-4">
        <button
          onClick={() => setShowDigest(!showDigest)}
          className="w-full flex items-center justify-between text-left"
        >
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-400" />
            <span className="font-medium">Email Digest</span>
            {config?.enabled && (
              <Badge variant="outline" className="text-xs text-green-400 border-green-400/30">
                {config.frequency}
              </Badge>
            )}
          </div>
          <ChevronDown className={`w-4 h-4 transition-transform ${showDigest ? 'rotate-180' : ''}`} />
        </button>
        {showDigest && (
          <div className="mt-4 space-y-4">
            <p className="text-xs text-muted-foreground">
              Schedule a daily or weekly HTML email summarizing the health score, top 5 slowest endpoints, and any triggered alerts. Sent to the shift handover notify-emails list.
            </p>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-sm">Schedule:</span>
                <Select
                  value={config?.frequency ?? 'daily'}
                  onValueChange={(v) => setDigestMut.mutate({ frequency: v as 'daily' | 'weekly' | 'off' })}
                >
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="off">Off</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <button
                onClick={() => setDigestMut.mutate({ enabled: !(config?.enabled ?? false) })}
                disabled={setDigestMut.isPending}
                className="flex items-center gap-1 text-sm"
              >
                {config?.enabled ? (
                  <ToggleRight className="w-8 h-8 text-green-400" />
                ) : (
                  <ToggleLeft className="w-8 h-8 text-muted-foreground" />
                )}
                <span className="text-xs">{config?.enabled ? 'Enabled' : 'Disabled'}</span>
              </button>

              <Button
                size="sm"
                variant="outline"
                onClick={() => sendDigestMut.mutate()}
                disabled={sendDigestMut.isPending}
                className="ml-auto"
              >
                <Zap className="w-3 h-3 mr-1" />
                {sendDigestMut.isPending ? 'Sending...' : 'Send Digest Now'}
              </Button>
            </div>

            {config?.lastSentAt && (
              <p className="text-xs text-muted-foreground">
                Last sent: {new Date(config.lastSentAt).toLocaleString()}
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Health Score Badge ───────────────────────────────────────────────────────
function HealthScoreBadge() {
  const scoreQ = trpc.opsHealth.getHealthScore.useQuery(undefined, { staleTime: STALE_REALTIME });
  const data = scoreQ.data;

  if (!data) return null;

  const { total, grade, color, breakdown } = data;

  // SVG ring gauge
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const progress = (total / 100) * circumference;

  return (
    <div className="relative group">
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50 border border-border/50">
        <svg width="68" height="68" viewBox="0 0 68 68">
          {/* Background ring */}
          <circle cx="34" cy="34" r={radius} fill="none" stroke="currentColor" strokeWidth="5" className="text-muted/30" />
          {/* Progress ring */}
          <circle
            cx="34" cy="34" r={radius} fill="none"
            stroke={color} strokeWidth="5"
            strokeDasharray={circumference}
            strokeDashoffset={circumference - progress}
            strokeLinecap="round"
            transform="rotate(-90 34 34)"
            style={{ transition: "stroke-dashoffset 0.5s ease" }}
          />
          {/* Grade text */}
          <text x="34" y="30" textAnchor="middle" fill={color} fontSize="18" fontWeight="bold">{grade}</text>
          <text x="34" y="44" textAnchor="middle" fill="currentColor" fontSize="10" className="text-muted-foreground">{total}/100</text>
        </svg>
        <div className="text-xs space-y-0.5">
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: breakdown.responseTime.score >= 20 ? "#22c55e" : breakdown.responseTime.score >= 12 ? "#eab308" : "#ef4444" }} />
            <span className="text-muted-foreground">p99: {breakdown.responseTime.score}/{breakdown.responseTime.max}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: breakdown.slowQueries.score >= 20 ? "#22c55e" : breakdown.slowQueries.score >= 12 ? "#eab308" : "#ef4444" }} />
            <span className="text-muted-foreground">Slow: {breakdown.slowQueries.score}/{breakdown.slowQueries.max}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: breakdown.errorRate.score >= 20 ? "#22c55e" : breakdown.errorRate.score >= 12 ? "#eab308" : "#ef4444" }} />
            <span className="text-muted-foreground">Err: {breakdown.errorRate.score}/{breakdown.errorRate.max}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: breakdown.alertStatus.score >= 20 ? "#22c55e" : breakdown.alertStatus.score >= 12 ? "#eab308" : "#ef4444" }} />
            <span className="text-muted-foreground">Alert: {breakdown.alertStatus.score}/{breakdown.alertStatus.max}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
