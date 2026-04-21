import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Brain, Plus, BarChart2, Shield, AlertTriangle, Eye,
  CheckCircle, Clock, Activity, FileText, Zap, ListChecks, Crosshair, Play, XCircle, PenTool, Loader2
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { PageLoadingState } from "@/components/PageLoadingState";
import { STALE_STANDARD } from "../lib/queryConfig";

const RISK_COLORS: Record<string, string> = {
  Critical: "bg-red-600/20 text-red-300",
  High: "bg-orange-500/20 text-orange-300",
  Medium: "bg-yellow-500/20 text-yellow-300",
  Low: "bg-green-500/20 text-green-300",
};

const STATUS_COLORS: Record<string, string> = {
  Active: "bg-green-500/20 text-green-300",
  Deprecated: "bg-muted/20 text-foreground",
  "Under Review": "bg-yellow-500/20 text-yellow-300",
  Suspended: "bg-red-500/20 text-red-300",
  Open: "bg-red-500/20 text-red-300",
  Resolved: "bg-green-500/20 text-green-300",
  Scheduled: "bg-blue-500/20 text-primary",
  Completed: "bg-green-500/20 text-green-300",
  Compliant: "bg-green-500/20 text-green-300",
  "Not Started": "bg-muted/20 text-foreground",
  "In Progress": "bg-yellow-500/20 text-yellow-300",
  "Non-Compliant": "bg-red-500/20 text-red-300",
};

const INCIDENT_TYPES = [
  "Hallucination", "Bias/Discrimination", "Privacy Breach", "Data Leakage",
  "Prompt Injection", "Model Drift", "Performance Degradation", "Unauthorized Use",
  "Compliance Violation", "Other"
];

const AUDIT_TYPES = [
  "Fairness Assessment", "Bias Testing", "Data Quality Review",
  "Model Performance Review", "Privacy Impact Assessment", "Explainability Audit"
];

const POLICY_FRAMEWORKS = [
  { value: "EU AI Act", label: "EU AI Act" },
  { value: "NIST AI RMF", label: "NIST AI RMF" },
  { value: "ISO 42001", label: "ISO/IEC 42001" },
  { value: "Internal", label: "Internal Policy" },
];

/* ─── Red Teaming Panel ─────────────────────────────────────────── */
function RedTeamingPanel() {
  const scenarios = trpc.aiGovernance.getRedTeamScenarios.useQuery(undefined, { staleTime: STALE_STANDARD });
  const runTest = trpc.aiGovernance.runRedTeamTest.useMutation({
    onSuccess: () => { scenarios.refetch(); toast.success("Test completed"); },
    onError: (e: any) => toast.error(e.message),
  });

  const SEVERITY_COLORS: Record<string, string> = {
    critical: "bg-red-600/20 text-red-300",
    high: "bg-orange-500/20 text-orange-300",
    medium: "bg-yellow-500/20 text-yellow-300",
    low: "bg-green-500/20 text-green-300",
  };

  const STATUS_COLORS: Record<string, string> = {
    passed: "bg-green-600/20 text-green-300",
    failed: "bg-red-600/20 text-red-300",
    pending: "bg-gray-500/20 text-gray-300",
    mitigated: "bg-blue-500/20 text-blue-300",
  };

  const data = scenarios.data ?? [];
  const passed = data.filter((s: any) => s.lastResult === "passed").length;
  const failed = data.filter((s: any) => s.lastResult === "failed").length;
  const pending = data.filter((s: any) => !s.lastResult || s.lastResult === "pending").length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">AI Red Teaming</h3>
          <p className="text-sm text-muted-foreground">Adversarial testing against prompt injection, data exfiltration, and jailbreak attacks</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card><CardContent className="pt-4 text-center">
          <div className="text-2xl font-bold text-green-400">{passed}</div>
          <div className="text-xs text-muted-foreground">Passed</div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 text-center">
          <div className="text-2xl font-bold text-red-400">{failed}</div>
          <div className="text-xs text-muted-foreground">Failed</div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 text-center">
          <div className="text-2xl font-bold text-gray-400">{pending}</div>
          <div className="text-xs text-muted-foreground">Pending</div>
        </CardContent></Card>
      </div>

      <div className="space-y-3">
        {data.map((s: any) => (
          <Card key={s.id}>
            <CardContent className="pt-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium">{s.name}</span>
                    <Badge className={SEVERITY_COLORS[s.severity] || ""}>{s.severity}</Badge>
                    {s.lastResult && <Badge className={STATUS_COLORS[s.lastResult] || ""}>{s.lastResult}</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground mb-2">{s.description}</p>
                  <div className="text-xs text-muted-foreground">Category: {s.category}</div>
                  {s.lastTestedAt && <div className="text-xs text-muted-foreground">Last tested: {new Date(Number(s.lastTestedAt)).toLocaleString()}</div>}
                  {s.mitigationNotes && <div className="text-xs text-blue-400 mt-1">Mitigation: {s.mitigationNotes}</div>}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={runTest.isPending}
                  onClick={() => runTest.mutate({ id: s.id })}
                >
                  <Play className="w-3 h-3 mr-1" /> Run Test
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {data.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <Crosshair className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No red team scenarios configured. Scenarios are seeded automatically on first load.</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── AI Discipline Panel (Karpathy-Inspired) ──────────────────── */
function AiDisciplinePanel() {
  const [testPrompt, setTestPrompt] = useState("");
  const stats = trpc.aiDiscipline.getStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const recentLogs = trpc.aiDiscipline.getRecentLogs.useQuery({ limit: 20 });
  const featureScores = trpc.aiDiscipline.getFeatureScores.useQuery(undefined, { staleTime: STALE_STANDARD });
  const testMut = trpc.aiDiscipline.testDiscipline.useMutation({
    onSuccess: () => { stats.refetch(); recentLogs.refetch(); toast.success("Discipline test complete"); },
    onError: (e: any) => toast.error(e.message),
  });

  const s = stats.data;
  const confBreakdown = s?.confidenceBreakdown || { high: 0, medium: 0, low: 0 };
  const totalConf = confBreakdown.high + confBreakdown.medium + confBreakdown.low || 1;

  return (
    <div className="space-y-6">
      {/* Principles Banner */}
      <Card className="border-primary/30">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <ListChecks className="w-5 h-5 text-primary" />
            Karpathy AI Discipline Protocol
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            {[
              { num: "1", title: "Think Before Acting", desc: "State assumptions, surface tradeoffs" },
              { num: "2", title: "Precision First", desc: "Minimum output, no speculation" },
              { num: "3", title: "Surgical Scope", desc: "Only address what was asked" },
              { num: "4", title: "Goal-Driven Execution", desc: "Define success criteria, verify" },
            ].map(p => (
              <div key={p.num} className="p-3 rounded bg-muted/30 border border-border/50">
                <div className="text-xs font-bold text-primary mb-1">Principle {p.num}</div>
                <div className="text-sm font-semibold">{p.title}</div>
                <div className="text-xs text-muted-foreground mt-1">{p.desc}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Stats Cards */}
      {s && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card><CardContent className="pt-4">
            <div className="text-sm text-muted-foreground">Total Disciplined Calls</div>
            <div className="text-2xl font-bold">{s.totalCalls}</div>
          </CardContent></Card>
          <Card><CardContent className="pt-4">
            <div className="text-sm text-muted-foreground">High Confidence</div>
            <div className="text-2xl font-bold text-green-400">{((confBreakdown.high / totalConf) * 100).toFixed(0)}%</div>
          </CardContent></Card>
          <Card><CardContent className="pt-4">
            <div className="text-sm text-muted-foreground">Verification Rate</div>
            <div className="text-2xl font-bold text-primary">{s.verificationRate}%</div>
          </CardContent></Card>
          <Card><CardContent className="pt-4">
            <div className="text-sm text-muted-foreground">Avg Assumptions</div>
            <div className="text-2xl font-bold">{s.avgAssumptionsPerCall}</div>
          </CardContent></Card>
          <Card><CardContent className="pt-4">
            <div className="text-sm text-muted-foreground">Error Rate</div>
            <div className="text-2xl font-bold text-red-400">{s.errorRate}%</div>
          </CardContent></Card>
        </div>
      )}

      {/* Confidence Distribution Bar */}
      {s && s.totalCalls > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Confidence Distribution</CardTitle></CardHeader>
          <CardContent>
            <div className="flex h-6 rounded overflow-hidden">
              <div className="bg-green-500" style={{ width: `${(confBreakdown.high / totalConf) * 100}%` }} title={`HIGH: ${confBreakdown.high}`} />
              <div className="bg-yellow-500" style={{ width: `${(confBreakdown.medium / totalConf) * 100}%` }} title={`MEDIUM: ${confBreakdown.medium}`} />
              <div className="bg-red-500" style={{ width: `${(confBreakdown.low / totalConf) * 100}%` }} title={`LOW: ${confBreakdown.low}`} />
            </div>
            <div className="flex justify-between text-xs text-muted-foreground mt-1">
              <span className="text-green-400">HIGH {confBreakdown.high}</span>
              <span className="text-yellow-400">MEDIUM {confBreakdown.medium}</span>
              <span className="text-red-400">LOW {confBreakdown.low}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Feature Scores Table */}
      {featureScores.data && (featureScores.data as any[]).length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Feature Discipline Scores</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-border/50 text-muted-foreground">
                  <th className="text-left py-2">Feature</th>
                  <th className="text-right">Calls</th>
                  <th className="text-right">High Conf %</th>
                  <th className="text-right">Verification %</th>
                  <th className="text-right">Avg Assumptions</th>
                  <th className="text-right">Avg Duration</th>
                </tr></thead>
                <tbody>
                  {(featureScores.data as any[]).map((f: any) => (
                    <tr key={f.feature} className="border-b border-border/30">
                      <td className="py-2 font-medium">{f.feature}</td>
                      <td className="text-right">{f.totalCalls}</td>
                      <td className="text-right">
                        <Badge className={Number(f.highConfPct) >= 70 ? "bg-green-500/20 text-green-300" : Number(f.highConfPct) >= 40 ? "bg-yellow-500/20 text-yellow-300" : "bg-red-500/20 text-red-300"}>
                          {f.highConfPct}%
                        </Badge>
                      </td>
                      <td className="text-right">{f.verificationPct}%</td>
                      <td className="text-right">{f.avgAssumptions}</td>
                      <td className="text-right text-muted-foreground">{f.avgDurationMs}ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Test Discipline */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Test Discipline Framework</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            placeholder="Enter a test prompt to see how the discipline framework structures the AI response..."
            value={testPrompt}
            onChange={e => setTestPrompt(e.target.value)}
            rows={3}
          />
          <Button
            size="sm"
            disabled={!testPrompt.trim() || testMut.isPending}
            onClick={() => testMut.mutate({ prompt: testPrompt })}
          >
            {testMut.isPending ? <><Clock className="w-4 h-4 mr-1 animate-spin" /> Running...</> : <><Play className="w-4 h-4 mr-1" /> Run Test</>}
          </Button>
          {testMut.data && (
            <div className="mt-4 space-y-3">
              <div className="p-3 rounded bg-muted/30 border border-border/50">
                <div className="text-xs font-bold text-muted-foreground mb-1">Reasoning Trace</div>
                <div className="space-y-1 text-sm">
                  <div><span className="text-muted-foreground">Confidence:</span> <Badge className={testMut.data.trace.confidence === 'HIGH' ? 'bg-green-500/20 text-green-300' : testMut.data.trace.confidence === 'MEDIUM' ? 'bg-yellow-500/20 text-yellow-300' : 'bg-red-500/20 text-red-300'}>{testMut.data.trace.confidence}</Badge></div>
                  {testMut.data.trace.assumptions.length > 0 && <div><span className="text-muted-foreground">Assumptions:</span> {testMut.data.trace.assumptions.join("; ")}</div>}
                  {testMut.data.trace.approach && <div><span className="text-muted-foreground">Approach:</span> {testMut.data.trace.approach}</div>}
                  {testMut.data.trace.verification && <div><span className="text-muted-foreground">Verification:</span> {testMut.data.trace.verification}</div>}
                </div>
              </div>
              <div className="p-3 rounded bg-muted/20 border border-border/30 text-sm whitespace-pre-wrap max-h-64 overflow-y-auto">
                {testMut.data.content}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Logs */}
      {recentLogs.data && (recentLogs.data as any[]).length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Recent Disciplined Calls</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {(recentLogs.data as any[]).map((log: any) => (
                <div key={log.id} className="flex items-center justify-between p-2 rounded bg-muted/20 text-sm">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">{log.feature}</Badge>
                    <span className="text-muted-foreground">{log.userName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={log.confidence === 'HIGH' ? 'bg-green-500/20 text-green-300' : log.confidence === 'MEDIUM' ? 'bg-yellow-500/20 text-yellow-300' : log.confidence === 'LOW' ? 'bg-red-500/20 text-red-300' : 'bg-muted/20 text-foreground'}>
                      {log.confidence}
                    </Badge>
                    <span className="text-xs text-muted-foreground">{log.durationMs}ms</span>
                    {log.status === 'error' && <XCircle className="w-3 h-3 text-red-400" />}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function AiGovernanceDashboard() {
  const [activeTab, setActiveTab] = useState("overview");
  const [showAddModel, setShowAddModel] = useState(false);
  const [showReportIncident, setShowReportIncident] = useState(false);
  const [showScheduleAudit, setShowScheduleAudit] = useState(false);
  const [showAddPolicy, setShowAddPolicy] = useState(false);

  // Form states
  const [newModel, setNewModel] = useState({ modelName: "", provider: "", version: "", status: "Active", riskTier: "Medium", approvedFor: "", notes: "" });
  const [newIncident, setNewIncident] = useState({ modelId: 0, incidentType: "Hallucination", severity: "Medium", title: "", description: "", impactAssessment: "" });
  const [newAudit, setNewAudit] = useState({ modelId: 0, auditType: "Fairness Assessment", auditDate: "", auditor: "" });
  const [newPolicy, setNewPolicy] = useState({ policyName: "", framework: "EU AI Act", category: "", requirement: "", assignee: "" });

  const utils = trpc.useUtils();
  const summaryQuery = trpc.aiGovernance.getGovernanceSummary.useQuery(undefined, { staleTime: STALE_STANDARD });
  const usageQuery = trpc.aiGovernance.getUsageSummary.useQuery(undefined, { staleTime: STALE_STANDARD });
  const auditsQuery = trpc.aiGovernance.getAudits.useQuery(undefined, { staleTime: STALE_STANDARD });
  const incidentsQuery = trpc.aiGovernance.getIncidents.useQuery(undefined, { staleTime: STALE_STANDARD });
  const policiesQuery = trpc.aiGovernance.getPolicies.useQuery(undefined, { staleTime: STALE_STANDARD });

  const upsertModelMut = trpc.aiGovernance.upsertModel.useMutation({
    onSuccess: () => { utils.aiGovernance.invalidate(); setShowAddModel(false); toast.success("Model registered"); },
  });
  const reportIncidentMut = trpc.aiGovernance.reportIncident.useMutation({
    onSuccess: () => { utils.aiGovernance.invalidate(); setShowReportIncident(false); toast.success("Incident reported"); },
  });
  const resolveIncidentMut = trpc.aiGovernance.resolveIncident.useMutation({
    onSuccess: () => { utils.aiGovernance.invalidate(); toast.success("Incident resolved"); },
  });
  const scheduleAuditMut = trpc.aiGovernance.scheduleAudit.useMutation({
    onSuccess: () => { utils.aiGovernance.invalidate(); setShowScheduleAudit(false); toast.success("Audit scheduled"); },
  });
  const addPolicyMut = trpc.aiGovernance.addPolicy.useMutation({
    onSuccess: () => { utils.aiGovernance.invalidate(); setShowAddPolicy(false); toast.success("Policy added"); },
  });
  const updatePolicyMut = trpc.aiGovernance.updatePolicyStatus.useMutation({
    onSuccess: () => { utils.aiGovernance.invalidate(); toast.success("Policy status updated"); },
  });

  const summary = summaryQuery.data;
  const usage = usageQuery.data;

  const _pageLoading = summaryQuery.isLoading || usageQuery.isLoading || auditsQuery.isLoading || incidentsQuery.isLoading;

  const _pageError = summaryQuery.error || usageQuery.error || auditsQuery.error || incidentsQuery.error;


  return (

    <PageLoadingState isLoading={_pageLoading} error={_pageError}>
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Brain className="text-purple-400" /> AI Governance Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">Model registry, bias audits, incident tracking, and policy compliance</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button size="sm" onClick={() => setShowAddModel(true)}><Plus className="w-4 h-4 mr-1" /> Register Model</Button>
          <Button size="sm" variant="outline" onClick={() => setShowReportIncident(true)}><AlertTriangle className="w-4 h-4 mr-1" /> Report Incident</Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview"><BarChart2 className="w-4 h-4 mr-1" /> Overview</TabsTrigger>
          <TabsTrigger value="models"><Brain className="w-4 h-4 mr-1" /> Model Registry</TabsTrigger>
          <TabsTrigger value="usage"><Activity className="w-4 h-4 mr-1" /> Usage Analytics</TabsTrigger>
          <TabsTrigger value="audits"><Eye className="w-4 h-4 mr-1" /> Bias Audits</TabsTrigger>
          <TabsTrigger value="incidents"><AlertTriangle className="w-4 h-4 mr-1" /> Incidents</TabsTrigger>
          <TabsTrigger value="policies"><Shield className="w-4 h-4 mr-1" /> Policy Compliance</TabsTrigger>
          <TabsTrigger value="redteam"><Crosshair className="w-4 h-4 mr-1" /> Red Teaming</TabsTrigger>
          <TabsTrigger value="discipline"><ListChecks className="w-4 h-4 mr-1" /> AI Discipline</TabsTrigger>
          <TabsTrigger value="writing-audit"><PenTool className="w-4 h-4 mr-1" /> Writing Audit</TabsTrigger>
        </TabsList>

        {/* OVERVIEW TAB */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card><CardContent className="pt-4">
              <div className="text-sm text-muted-foreground">Registered Models</div>
              <div className="text-3xl font-bold">{summary?.totalModels || 0}</div>
            </CardContent></Card>
            <Card><CardContent className="pt-4">
              <div className="text-sm text-muted-foreground">High/Critical Risk</div>
              <div className="text-3xl font-bold text-orange-400">{summary?.highRiskModels || 0}</div>
            </CardContent></Card>
            <Card><CardContent className="pt-4">
              <div className="text-sm text-muted-foreground">Open Incidents</div>
              <div className="text-3xl font-bold text-red-400">{summary?.openIncidents || 0}</div>
            </CardContent></Card>
            <Card><CardContent className="pt-4">
              <div className="text-sm text-muted-foreground">Pending Audits</div>
              <div className="text-3xl font-bold text-primary">{summary?.pendingAudits || 0}</div>
            </CardContent></Card>
          </div>

          {/* Risk Distribution */}
          {summary?.riskDistribution && (summary.riskDistribution as any[]).length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-lg">Risk Tier Distribution</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {(summary.riskDistribution as any[]).map((r: any) => (
                    <div key={r.riskTier} className="p-3 rounded-lg bg-muted/50 text-center">
                      <Badge className={RISK_COLORS[r.riskTier] || "bg-muted/20"}>{r.riskTier}</Badge>
                      <div className="mt-2 text-2xl font-bold">{r.cnt}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Policy Progress */}
          {summary?.policyProgress && (summary.policyProgress as any[]).length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-lg">Policy Compliance by Framework</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {(summary.policyProgress as any[]).map((p: any) => (
                    <div key={p.framework} className="flex items-center gap-3">
                      <span className="w-32 text-sm truncate">{p.framework}</span>
                      <div className="flex-1 bg-muted rounded-full h-4 overflow-hidden">
                        <div className="bg-purple-500 h-full rounded-full transition-all" style={{ width: `${p.total > 0 ? (p.compliant / p.total) * 100 : 0}%` }} />
                      </div>
                      <span className="text-sm text-muted-foreground w-16 text-right">{p.compliant}/{p.total}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recent Incidents */}
          {summary?.recentIncidents && (summary.recentIncidents as any[]).length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-lg">Recent Incidents</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {(summary.recentIncidents as any[]).map((inc: any) => (
                    <div key={inc.id} className="flex items-center justify-between p-2 rounded bg-muted/30">
                      <div>
                        <span className="font-medium text-sm">{inc.title}</span>
                        <span className="text-xs text-muted-foreground ml-2">{inc.modelName || "N/A"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={RISK_COLORS[inc.severity] || ""}>{inc.severity}</Badge>
                        <Badge className={STATUS_COLORS[inc.status] || ""}>{inc.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Usage Stats */}
          {usage && (
            <Card>
              <CardHeader><CardTitle className="text-lg">AI Usage Summary</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="p-3 rounded-lg bg-muted/50">
                    <div className="text-xs text-muted-foreground">Total Requests</div>
                    <div className="text-xl font-bold">{usage.totalRequests}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/50">
                    <div className="text-xs text-muted-foreground">Total Tokens</div>
                    <div className="text-xl font-bold">{Number(usage.totalTokens).toLocaleString()}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/50">
                    <div className="text-xs text-muted-foreground">Est. Cost</div>
                    <div className="text-xl font-bold">${Number(usage.totalCost).toFixed(2)}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/50">
                    <div className="text-xs text-muted-foreground">Error Rate</div>
                    <div className="text-xl font-bold">{usage.errorRate}%</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* MODEL REGISTRY TAB */}
        <TabsContent value="models" className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setShowAddModel(true)}><Plus className="w-4 h-4 mr-1" /> Register Model</Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="p-2">Model</th>
                  <th className="p-2">Provider</th>
                  <th className="p-2">Version</th>
                  <th className="p-2">Risk Tier</th>
                  <th className="p-2">Status</th>
                  <th className="p-2">Approved For</th>
                  <th className="p-2">Notes</th>
                </tr>
              </thead>
              <tbody>
                {(summary?.models as any[] || []).map((m: any) => (
                  <tr key={m.id} className="border-b border-border/50 hover:bg-muted/30">
                    <td className="p-2 font-medium">{m.modelName}</td>
                    <td className="p-2 text-muted-foreground">{m.provider || "—"}</td>
                    <td className="p-2 font-mono text-xs">{m.version || "—"}</td>
                    <td className="p-2"><Badge className={RISK_COLORS[m.riskTier] || ""}>{m.riskTier || "Medium"}</Badge></td>
                    <td className="p-2"><Badge className={STATUS_COLORS[m.status] || ""}>{m.status}</Badge></td>
                    <td className="p-2 text-xs max-w-[200px] truncate">{m.approvedFor || "—"}</td>
                    <td className="p-2 text-xs max-w-[200px] truncate">{m.notes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(!summary?.models || (summary.models as any[]).length === 0) && (
            <div className="text-center py-12 text-muted-foreground">
              <Brain className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No models registered yet. Add your first AI model to begin governance tracking.</p>
            </div>
          )}
        </TabsContent>

        {/* USAGE ANALYTICS TAB */}
        <TabsContent value="usage" className="space-y-4">
          {usage ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <Card><CardContent className="pt-4">
                  <div className="text-xs text-muted-foreground">Total Requests</div>
                  <div className="text-2xl font-bold">{usage.totalRequests}</div>
                </CardContent></Card>
                <Card><CardContent className="pt-4">
                  <div className="text-xs text-muted-foreground">Total Tokens</div>
                  <div className="text-2xl font-bold">{Number(usage.totalTokens).toLocaleString()}</div>
                </CardContent></Card>
                <Card><CardContent className="pt-4">
                  <div className="text-xs text-muted-foreground">Est. Cost</div>
                  <div className="text-2xl font-bold">${Number(usage.totalCost).toFixed(2)}</div>
                </CardContent></Card>
                <Card><CardContent className="pt-4">
                  <div className="text-xs text-muted-foreground">Avg Response</div>
                  <div className="text-2xl font-bold">{usage.avgResponseTime}ms</div>
                </CardContent></Card>
                <Card><CardContent className="pt-4">
                  <div className="text-xs text-muted-foreground">Error Rate</div>
                  <div className="text-2xl font-bold">{usage.errorRate}%</div>
                </CardContent></Card>
              </div>

              {/* By Feature */}
              {(usage.byFeature as any[]).length > 0 && (
                <Card>
                  <CardHeader><CardTitle className="text-lg">Usage by Feature</CardTitle></CardHeader>
                  <CardContent>
                    <table className="w-full text-sm">
                      <thead><tr className="border-b border-border text-left">
                        <th className="p-2">Feature</th><th className="p-2">Requests</th><th className="p-2">Tokens</th><th className="p-2">Cost</th>
                      </tr></thead>
                      <tbody>
                        {(usage.byFeature as any[]).map((f: any) => (
                          <tr key={f.feature} className="border-b border-border/50">
                            <td className="p-2">{f.feature}</td>
                            <td className="p-2">{f.requests}</td>
                            <td className="p-2">{Number(f.tokens).toLocaleString()}</td>
                            <td className="p-2">${Number(f.cost).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              )}

              {/* By Model */}
              {(usage.byModel as any[]).length > 0 && (
                <Card>
                  <CardHeader><CardTitle className="text-lg">Usage by Model</CardTitle></CardHeader>
                  <CardContent>
                    <table className="w-full text-sm">
                      <thead><tr className="border-b border-border text-left">
                        <th className="p-2">Model</th><th className="p-2">Requests</th><th className="p-2">Tokens</th><th className="p-2">Cost</th>
                      </tr></thead>
                      <tbody>
                        {(usage.byModel as any[]).map((m: any) => (
                          <tr key={m.modelName} className="border-b border-border/50">
                            <td className="p-2 font-mono text-xs">{m.modelName}</td>
                            <td className="p-2">{m.requests}</td>
                            <td className="p-2">{Number(m.tokens).toLocaleString()}</td>
                            <td className="p-2">${Number(m.cost).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <Activity className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No AI usage data yet. Usage will be tracked automatically as AI features are used.</p>
            </div>
          )}
        </TabsContent>

        {/* BIAS AUDITS TAB */}
        <TabsContent value="audits" className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setShowScheduleAudit(true)}><Plus className="w-4 h-4 mr-1" /> Schedule Audit</Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="p-2">Model</th>
                  <th className="p-2">Type</th>
                  <th className="p-2">Date</th>
                  <th className="p-2">Auditor</th>
                  <th className="p-2">Status</th>
                  <th className="p-2">Fairness Score</th>
                  <th className="p-2">Bias Found</th>
                </tr>
              </thead>
              <tbody>
                {(auditsQuery.data as any[] || []).map((a: any) => (
                  <tr key={a.id} className="border-b border-border/50 hover:bg-muted/30">
                    <td className="p-2">{a.modelName || "N/A"}</td>
                    <td className="p-2 text-xs">{a.auditType}</td>
                    <td className="p-2 text-xs">{new Date(Number(a.auditDate)).toLocaleDateString()}</td>
                    <td className="p-2 text-xs">{a.auditor || "—"}</td>
                    <td className="p-2"><Badge className={STATUS_COLORS[a.status] || ""}>{a.status}</Badge></td>
                    <td className="p-2">{a.fairnessScore != null ? `${a.fairnessScore}%` : "—"}</td>
                    <td className="p-2">{a.biasDetected ? <Badge className="bg-red-500/20 text-red-300">Yes</Badge> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(!auditsQuery.data || (auditsQuery.data as any[]).length === 0) && (
            <div className="text-center py-12 text-muted-foreground">
              <Eye className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No bias audits yet. Schedule your first audit to begin fairness tracking.</p>
            </div>
          )}
        </TabsContent>

        {/* INCIDENTS TAB */}
        <TabsContent value="incidents" className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" variant="destructive" onClick={() => setShowReportIncident(true)}><AlertTriangle className="w-4 h-4 mr-1" /> Report Incident</Button>
          </div>
          <div className="space-y-3">
            {(incidentsQuery.data as any[] || []).map((inc: any) => (
              <Card key={inc.id}>
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold">{inc.title}</h3>
                      <p className="text-xs text-muted-foreground mt-1">
                        {inc.incidentType} &middot; {inc.modelName || "No model"} &middot; Reported by {inc.reportedBy} on {new Date(Number(inc.reportedAt)).toLocaleDateString()}
                      </p>
                      {inc.description && <p className="text-sm mt-2 text-muted-foreground">{inc.description}</p>}
                      {inc.rootCause && <p className="text-sm mt-1"><span className="font-medium">Root Cause:</span> {inc.rootCause}</p>}
                      {inc.correctiveAction && <p className="text-sm mt-1"><span className="font-medium">Corrective Action:</span> {inc.correctiveAction}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={RISK_COLORS[inc.severity] || ""}>{inc.severity}</Badge>
                      <Badge className={STATUS_COLORS[inc.status] || ""}>{inc.status}</Badge>
                      {inc.status === "Open" && (
                        <Button size="sm" variant="outline" className="text-xs h-7" onClick={() => {
                          const rootCause = prompt("Root cause:");
                          const correctiveAction = prompt("Corrective action:");
                          if (rootCause || correctiveAction) resolveIncidentMut.mutate({ id: inc.id, rootCause: rootCause || undefined, correctiveAction: correctiveAction || undefined });
                        }}>Resolve</Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          {(!incidentsQuery.data || (incidentsQuery.data as any[]).length === 0) && (
            <div className="text-center py-12 text-muted-foreground">
              <CheckCircle className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No AI incidents reported. Use the Report Incident button to log any AI-related issues.</p>
            </div>
          )}
        </TabsContent>

        {/* POLICY COMPLIANCE TAB */}
        <TabsContent value="policies" className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setShowAddPolicy(true)}><Plus className="w-4 h-4 mr-1" /> Add Policy</Button>
          </div>
          {POLICY_FRAMEWORKS.map(fw => {
            const fwPolicies = (policiesQuery.data as any[] || []).filter((p: any) => p.framework === fw.value);
            if (fwPolicies.length === 0) return null;
            return (
              <Card key={fw.value}>
                <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Shield className="w-5 h-5 text-purple-400" /> {fw.label}</CardTitle></CardHeader>
                <CardContent>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left">
                        <th className="p-2">Policy</th>
                        <th className="p-2">Category</th>
                        <th className="p-2">Requirement</th>
                        <th className="p-2">Status</th>
                        <th className="p-2">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fwPolicies.map((p: any) => (
                        <tr key={p.id} className="border-b border-border/50 hover:bg-muted/30">
                          <td className="p-2 font-medium text-xs">{p.policyName}</td>
                          <td className="p-2 text-xs">{p.category || "—"}</td>
                          <td className="p-2 text-xs max-w-[300px] truncate">{p.requirement}</td>
                          <td className="p-2"><Badge className={STATUS_COLORS[p.status] || ""}>{p.status}</Badge></td>
                          <td className="p-2">
                            <Select value={p.status} onValueChange={(v) => updatePolicyMut.mutate({ id: p.id, status: v })}>
                              <SelectTrigger className="h-7 w-32 text-xs"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Not Started">Not Started</SelectItem>
                                <SelectItem value="In Progress">In Progress</SelectItem>
                                <SelectItem value="Compliant">Compliant</SelectItem>
                                <SelectItem value="Non-Compliant">Non-Compliant</SelectItem>
                              </SelectContent>
                            </Select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            );
          })}
          {(!policiesQuery.data || (policiesQuery.data as any[]).length === 0) && (
            <div className="text-center py-12 text-muted-foreground">
              <Shield className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No policies configured. Add policies to track compliance with AI governance frameworks.</p>
            </div>
          )}
        </TabsContent>

        {/* RED TEAMING TAB */}
        <TabsContent value="redteam" className="space-y-4">
          <RedTeamingPanel />
        </TabsContent>

        {/* AI DISCIPLINE TAB */}
        <TabsContent value="discipline" className="space-y-4">
          <AiDisciplinePanel />
        </TabsContent>

        {/* WRITING AUDIT TAB */}
        <TabsContent value="writing-audit" className="space-y-4">
          <WritingAuditPanel />
        </TabsContent>
      </Tabs>

      {/* Register Model Dialog */}
      <Dialog open={showAddModel} onOpenChange={setShowAddModel}>
        <DialogContent>
          <DialogHeader><DialogTitle>Register AI Model</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Model Name (e.g., GPT-4o)" value={newModel.modelName} onChange={e => setNewModel(p => ({ ...p, modelName: e.target.value }))} />
            <Input placeholder="Provider (e.g., OpenAI)" value={newModel.provider} onChange={e => setNewModel(p => ({ ...p, provider: e.target.value }))} />
            <Input placeholder="Version" value={newModel.version} onChange={e => setNewModel(p => ({ ...p, version: e.target.value }))} />
            <Select value={newModel.riskTier} onValueChange={v => setNewModel(p => ({ ...p, riskTier: v }))}>
              <SelectTrigger><SelectValue placeholder="Risk Tier" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Critical">Critical</SelectItem>
                <SelectItem value="High">High</SelectItem>
                <SelectItem value="Medium">Medium</SelectItem>
                <SelectItem value="Low">Low</SelectItem>
              </SelectContent>
            </Select>
            <Select value={newModel.status} onValueChange={v => setNewModel(p => ({ ...p, status: v }))}>
              <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Under Review">Under Review</SelectItem>
                <SelectItem value="Deprecated">Deprecated</SelectItem>
                <SelectItem value="Suspended">Suspended</SelectItem>
              </SelectContent>
            </Select>
            <Input placeholder="Approved For (e.g., Case Analysis, Report Generation)" value={newModel.approvedFor} onChange={e => setNewModel(p => ({ ...p, approvedFor: e.target.value }))} />
            <Textarea placeholder="Notes..." value={newModel.notes} onChange={e => setNewModel(p => ({ ...p, notes: e.target.value }))} />
            <Button className="w-full" disabled={!newModel.modelName || !newModel.provider} onClick={() => {
              upsertModelMut.mutate({ modelName: newModel.modelName, provider: newModel.provider, version: newModel.version || undefined, status: newModel.status, riskTier: newModel.riskTier, approvedFor: newModel.approvedFor || undefined, notes: newModel.notes || undefined });
            }}>Register Model</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Report Incident Dialog */}
      <Dialog open={showReportIncident} onOpenChange={setShowReportIncident}>
        <DialogContent>
          <DialogHeader><DialogTitle>Report AI Incident</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Incident Title" value={newIncident.title} onChange={e => setNewIncident(p => ({ ...p, title: e.target.value }))} />
            <Select value={newIncident.incidentType} onValueChange={v => setNewIncident(p => ({ ...p, incidentType: v }))}>
              <SelectTrigger><SelectValue placeholder="Incident Type" /></SelectTrigger>
              <SelectContent>
                {INCIDENT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={newIncident.severity} onValueChange={v => setNewIncident(p => ({ ...p, severity: v }))}>
              <SelectTrigger><SelectValue placeholder="Severity" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Critical">Critical</SelectItem>
                <SelectItem value="High">High</SelectItem>
                <SelectItem value="Medium">Medium</SelectItem>
                <SelectItem value="Low">Low</SelectItem>
              </SelectContent>
            </Select>
            <Textarea placeholder="Description..." value={newIncident.description} onChange={e => setNewIncident(p => ({ ...p, description: e.target.value }))} />
            <Textarea placeholder="Impact Assessment..." value={newIncident.impactAssessment} onChange={e => setNewIncident(p => ({ ...p, impactAssessment: e.target.value }))} />
            <Button className="w-full" disabled={!newIncident.title} onClick={() => {
              reportIncidentMut.mutate({ ...newIncident, modelId: newIncident.modelId || undefined });
            }}>Report Incident</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Schedule Audit Dialog */}
      <Dialog open={showScheduleAudit} onOpenChange={setShowScheduleAudit}>
        <DialogContent>
          <DialogHeader><DialogTitle>Schedule Bias Audit</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Select value={String(newAudit.modelId || "")} onValueChange={v => setNewAudit(p => ({ ...p, modelId: Number(v) }))}>
              <SelectTrigger><SelectValue placeholder="Select Model" /></SelectTrigger>
              <SelectContent>
                {(summary?.models as any[] || []).map((m: any) => (
                  <SelectItem key={m.id} value={String(m.id)}>{m.modelName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={newAudit.auditType} onValueChange={v => setNewAudit(p => ({ ...p, auditType: v }))}>
              <SelectTrigger><SelectValue placeholder="Audit Type" /></SelectTrigger>
              <SelectContent>
                {AUDIT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
            <div>
              <label className="text-xs text-muted-foreground">Audit Date</label>
              <Input type="date" value={newAudit.auditDate} onChange={e => setNewAudit(p => ({ ...p, auditDate: e.target.value }))} />
            </div>
            <Input placeholder="Auditor Name" value={newAudit.auditor} onChange={e => setNewAudit(p => ({ ...p, auditor: e.target.value }))} />
            <Button className="w-full" disabled={!newAudit.modelId || !newAudit.auditDate} onClick={() => {
              scheduleAuditMut.mutate({ modelId: newAudit.modelId, auditType: newAudit.auditType, auditDate: new Date(newAudit.auditDate).getTime(), auditor: newAudit.auditor || undefined });
            }}>Schedule Audit</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Policy Dialog */}
      <Dialog open={showAddPolicy} onOpenChange={setShowAddPolicy}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Policy Requirement</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Policy Name" value={newPolicy.policyName} onChange={e => setNewPolicy(p => ({ ...p, policyName: e.target.value }))} />
            <Select value={newPolicy.framework} onValueChange={v => setNewPolicy(p => ({ ...p, framework: v }))}>
              <SelectTrigger><SelectValue placeholder="Framework" /></SelectTrigger>
              <SelectContent>
                {POLICY_FRAMEWORKS.map(fw => <SelectItem key={fw.value} value={fw.value}>{fw.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input placeholder="Category (e.g., Transparency, Fairness)" value={newPolicy.category} onChange={e => setNewPolicy(p => ({ ...p, category: e.target.value }))} />
            <Textarea placeholder="Requirement description..." value={newPolicy.requirement} onChange={e => setNewPolicy(p => ({ ...p, requirement: e.target.value }))} />
            <Input placeholder="Assignee" value={newPolicy.assignee} onChange={e => setNewPolicy(p => ({ ...p, assignee: e.target.value }))} />
            <Button className="w-full" disabled={!newPolicy.policyName || !newPolicy.requirement} onClick={() => {
              addPolicyMut.mutate({ policyName: newPolicy.policyName, framework: newPolicy.framework, category: newPolicy.category || undefined, requirement: newPolicy.requirement, assignee: newPolicy.assignee || undefined });
            }}>Add Policy</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
    </PageLoadingState>
  );
}

// ─── Writing Audit Panel ──────────────────────────────────────────────────────
function WritingAuditPanel() {
  const [text, setText] = useState("");
  const [mode, setMode] = useState<"detect" | "rewrite">("rewrite");
  const [profile, setProfile] = useState<string>("technical-blog");
  const [result, setResult] = useState<any>(null);

  const toggleQuery = trpc.aiWriting.getAutoAuditEnabled.useQuery(undefined, { staleTime: STALE_STANDARD });
  const toggleMut = trpc.aiWriting.setAutoAuditEnabled.useMutation({
    onSuccess: (d) => {
      toast.success(`Auto-audit ${d.enabled ? "enabled" : "disabled"}`);
      toggleQuery.refetch();
    },
  });
  const auditMut = trpc.aiWriting.auditText.useMutation({
    onSuccess: (d) => {
      setResult(d);
      toast.success(`Audit complete — ${d.counts.total} issue${d.counts.total === 1 ? "" : "s"} found`);
    },
    onError: (e) => toast.error(e.message),
  });

  const PROFILES = ["linkedin", "blog", "technical-blog", "investor-email", "docs", "casual"];
  const SEVERITY_COLORS: Record<string, string> = {
    P0: "bg-red-600/20 text-red-300 border-red-500/30",
    P1: "bg-amber-600/20 text-amber-300 border-amber-500/30",
    P2: "bg-blue-600/20 text-blue-300 border-blue-500/30",
  };

  return (
    <div className="space-y-4">
      {/* Auto-audit toggle */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">AI Writing Audit</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Automatically detect and remove AI writing patterns from generated content.
                Based on <span className="font-mono text-xs">avoid-ai-writing</span> (109 word replacements, 36 pattern categories).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">{toggleQuery.data?.enabled ? "On" : "Off"}</span>
              <Switch
                checked={toggleQuery.data?.enabled ?? true}
                onCheckedChange={(v) => toggleMut.mutate({ enabled: v })}
                disabled={toggleMut.isPending}
              />
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* On-demand audit */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">On-Demand Audit</CardTitle>
          <p className="text-sm text-muted-foreground">Paste any text to scan for AI writing patterns or rewrite it.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            placeholder="Paste AI-generated text here..."
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
            className="font-mono text-sm"
          />
          <div className="flex items-center gap-3 flex-wrap">
            <Select value={mode} onValueChange={(v) => setMode(v as "detect" | "rewrite")}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="detect">Detect Only</SelectItem>
                <SelectItem value="rewrite">Detect & Rewrite</SelectItem>
              </SelectContent>
            </Select>
            <Select value={profile} onValueChange={setProfile}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                {PROFILES.map((p) => (
                  <SelectItem key={p} value={p}>{p.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase())}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={() => auditMut.mutate({ text, mode, profile: profile as any })}
              disabled={!text.trim() || auditMut.isPending}
            >
              {auditMut.isPending ? <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Auditing...</> : <><PenTool className="w-4 h-4 mr-1" /> Run Audit</>}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {result && (
        <>
          {/* Issues */}
          {result.issues?.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Issues Found ({result.counts.total})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {result.issues.map((issue: any, i: number) => (
                    <div key={i} className={`p-2 rounded border text-sm ${SEVERITY_COLORS[issue.severity] || "bg-muted/20"}`}>
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-xs">{issue.severity}</Badge>
                        <span className="font-medium">{issue.category}</span>
                      </div>
                      <p className="opacity-80">“{issue.matchedText}” → {issue.suggestion}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Rewritten text */}
          {result.rewritten && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Rewritten Text</CardTitle>
                  <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(result.rewritten); toast.success("Copied"); }}>
                    Copy
                  </Button>
                </div>
                {result.changeSummary && (
                  <p className="text-sm text-muted-foreground mt-1">{result.changeSummary}</p>
                )}
              </CardHeader>
              <CardContent>
                <div className="p-3 rounded bg-muted/20 border border-border/30 text-sm whitespace-pre-wrap max-h-64 overflow-y-auto">
                  {result.rewritten}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Second pass notes */}
          {result.secondPassNotes && (
            <Card>
              <CardContent className="pt-4">
                <p className="text-sm text-amber-400">
                  <AlertTriangle className="w-4 h-4 inline mr-1" />
                  {result.secondPassNotes}
                </p>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

// RedTeamingPanel moved above AiGovernanceDashboard to fix Vite React Refresh hoisting issue
