import { useState } from "react";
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
  XCircle, Clock, RefreshCw, Play
} from "lucide-react";
import { PageLoadingState } from "@/components/PageLoadingState";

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

// ─── Main Component ──────────────────────────────────────────────────────────

export default function OpsHealthDashboard() {
  const [activeTab, setActiveTab] = useState("health");
  const [guardrailTest, setGuardrailTest] = useState("");
  const [canaryDesc, setCanaryDesc] = useState("");
  const [canaryHours, setCanaryHours] = useState(24);

  const health = trpc.opsHealth.getCurrentHealth.useQuery(undefined, { refetchInterval: 60000 });
  const history = trpc.opsHealth.getHealthHistory.useQuery({ days: 30 });
  const guardrailHistory = trpc.opsHealth.getGuardrailHistory.useQuery({ limit: 30 });
  const canaries = trpc.opsHealth.listCanaries.useQuery({ status: "all", limit: 20 });

  const checkGuardrail = trpc.opsHealth.checkGuardrail.useQuery(
    { actionDescription: guardrailTest },
    { enabled: guardrailTest.length > 5 }
  );

  const createCanary = trpc.opsHealth.createCanary.useMutation({
    onSuccess: () => { canaries.refetch(); toast.success("Canary baseline created"); setCanaryDesc(""); },
    onError: (e: any) => toast.error(e.message),
  });

  const h = health.data;

  return (
    <PageLoadingState loading={health.isLoading} error={health.error?.message}>
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Heart className="w-6 h-6 text-primary" />
            Operations Health
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Composite health score across 5 operational dimensions — inspired by autonomous ops monitoring
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => health.refetch()}>
          <RefreshCw className="w-4 h-4 mr-1" /> Refresh
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="health"><Heart className="w-4 h-4 mr-1" /> Health Score</TabsTrigger>
          <TabsTrigger value="guardrails"><Shield className="w-4 h-4 mr-1" /> Safety Guardrails</TabsTrigger>
          <TabsTrigger value="canary"><Radio className="w-4 h-4 mr-1" /> Canary Monitor</TabsTrigger>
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
                      {/* Score Bar */}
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

          {/* History Sparkline (simplified as a table) */}
          {history.data && (history.data as any[]).length > 0 && (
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
                      {(history.data as any[]).slice(-10).map((row: any) => (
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
                Describe an action to check if it triggers a safety guardrail. High-risk actions require explicit confirmation.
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
                  </div>
                  <p className="text-sm text-muted-foreground">{checkGuardrail.data.reason}</p>
                  {!checkGuardrail.data.allowed && (
                    <p className="text-xs text-red-400 mt-1">This action is blocked until explicitly confirmed by an admin.</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Guardrail History */}
          {guardrailHistory.data && (guardrailHistory.data as any[]).length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Guardrail Event History</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {(guardrailHistory.data as any[]).map((ev: any) => (
                    <div key={ev.id} className="flex items-center justify-between p-2 rounded bg-muted/20 text-sm">
                      <div className="flex items-center gap-2">
                        <Badge className={RISK_BADGE[ev.riskLevel]}>{ev.riskLevel}</Badge>
                        <span>{ev.actionType}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {ev.confirmed ? <CheckCircle className="w-3 h-3 text-green-400" /> : <XCircle className="w-3 h-3 text-red-400" />}
                        <span className="text-xs text-muted-foreground">{ev.userName}</span>
                        <span className="text-xs text-muted-foreground">{new Date(Number(ev.createdAt)).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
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

          {/* Active Canaries */}
          {canaries.data && (canaries.data as any[]).length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Canary Baselines</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {(canaries.data as any[]).map((c: any) => {
                    const baseline = c.baselineMetrics ? JSON.parse(c.baselineMetrics) : null;
                    const current = c.currentMetrics ? JSON.parse(c.currentMetrics) : null;
                    return (
                      <div key={c.id} className="p-3 rounded bg-muted/20 border border-border/30">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Badge className={CANARY_STATUS[c.status] || "bg-muted/20 text-foreground"}>{c.status}</Badge>
                            <span className="text-sm font-medium">{c.changeDescription}</span>
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {c.checkCount}/{c.maxChecks} checks
                          </span>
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
      </Tabs>
    </div>
    </PageLoadingState>
  );
}
