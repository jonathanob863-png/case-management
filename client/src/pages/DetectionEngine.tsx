import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  Shield, AlertTriangle, Search, Eye, Zap, Plus, Filter,
  ChevronDown, ChevronUp, Activity, Target, BookOpen,
  Loader2, Sparkles, BarChart2, Clock, CheckCircle2,
  XCircle, AlertCircle, FileText, Crosshair, Layers
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-red-600 text-white",
  high: "bg-orange-500 text-white",
  medium: "bg-yellow-500 text-black",
  low: "bg-blue-500 text-white",
};

const CATEGORY_LABELS: Record<string, { label: string; icon: any; color: string }> = {
  aml: { label: "AML", icon: Activity, color: "#ef4444" },
  fraud: { label: "Fraud", icon: AlertTriangle, color: "#f97316" },
  cyber: { label: "Cyber", icon: Shield, color: "#3b82f6" },
  sanctions: { label: "Sanctions", icon: Target, color: "#8b5cf6" },
  insider: { label: "Insider", icon: Eye, color: "#ec4899" },
  compliance: { label: "Compliance", icon: BookOpen, color: "#10b981" },
};

const THREAT_CATEGORY_LABELS: Record<string, string> = {
  bec: "BEC", synthetic_identity: "Synthetic Identity", ato: "Account Takeover",
  wire_fraud: "Wire Fraud", insurance: "Insurance Fraud", check_fraud: "Check Fraud",
  crypto: "Crypto", deepfake: "Deepfake", payroll: "Payroll Diversion",
  sim_swap: "SIM Swap", structuring: "Structuring", layering: "Layering",
  shell_company: "Shell Company", trade_based: "Trade-Based ML", other: "Other",
};

const STATUS_COLORS: Record<string, string> = {
  new: "bg-blue-600 text-white",
  investigating: "bg-yellow-500 text-black",
  escalated: "bg-red-600 text-white",
  false_positive: "bg-gray-500 text-white",
  resolved: "bg-green-600 text-white",
};

export default function DetectionEngine() {
  const [tab, setTab] = useState("dashboard");
  const [ruleSearch, setRuleSearch] = useState("");
  const [ruleCategory, setRuleCategory] = useState<string>("");
  const [ruleSeverity, setRuleSeverity] = useState<string>("");
  const [pathSearch, setPathSearch] = useState("");
  const [pathCategory, setPathCategory] = useState<string>("");
  const [alertSearch, setAlertSearch] = useState("");
  const [alertStatus, setAlertStatus] = useState<string>("");
  const [selectedRule, setSelectedRule] = useState<any>(null);
  const [selectedPath, setSelectedPath] = useState<any>(null);
  const [selectedAlert, setSelectedAlert] = useState<any>(null);
  const [showGenerate, setShowGenerate] = useState(false);
  const [showAnalyze, setShowAnalyze] = useState(false);
  const [genScenario, setGenScenario] = useState("");
  const [genCategory, setGenCategory] = useState("fraud");
  const [analyzeDesc, setAnalyzeDesc] = useState("");
  const [analyzeContext, setAnalyzeContext] = useState("");
  const [expandedRules, setExpandedRules] = useState<Set<number>>(new Set());

  const stats = trpc.detectionEngine.getStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const rules = trpc.detectionEngine.listRules.useQuery({
    category: ruleCategory && ruleCategory !== "all" ? ruleCategory : undefined,
    severity: ruleSeverity && ruleSeverity !== "all" ? ruleSeverity : undefined,
    search: ruleSearch || undefined,
  });
  const paths = trpc.detectionEngine.listPaths.useQuery({
    category: pathCategory && pathCategory !== "all" ? pathCategory : undefined,
    search: pathSearch || undefined,
  });
  const alerts = trpc.detectionEngine.listAlerts.useQuery({
    status: alertStatus && alertStatus !== "all" ? alertStatus : undefined,
    search: alertSearch || undefined,
  });
  const utils = trpc.useUtils();

  const toggleRule = trpc.detectionEngine.toggleRule.useMutation({
    onMutate: async ({ id, enabled }) => {
      await utils.detectionEngine.listRules.cancel();
      const prev = utils.detectionEngine.listRules.getData();
      utils.detectionEngine.listRules.setData(undefined, (old: any) =>
        Array.isArray(old) ? old.map((r: any) => r.id === id ? { ...r, enabled } : r) : old
      );
      return { prev };
    },
    onError: (_e: any, _v: any, ctx: any) => { if (ctx?.prev) utils.detectionEngine.listRules.setData(undefined, ctx.prev); },
    onSettled: () => { utils.detectionEngine.listRules.invalidate(); utils.detectionEngine.getStats.invalidate(); toast.success("Rule updated"); },
  });
  const generateRule = trpc.detectionEngine.generateRule.useMutation({
    onSuccess: (data) => { toast.success("Rule generated — review and save"); setShowGenerate(false); },
  });
  const analyzeThreat = trpc.detectionEngine.analyzeThreat.useMutation({
    onSuccess: () => { toast.success("Threat analysis complete"); },
  });
  const updateAlert = trpc.detectionEngine.updateAlertStatus.useMutation({
    onMutate: async ({ id, status }) => {
      await utils.detectionEngine.listAlerts.cancel();
      const prev = utils.detectionEngine.listAlerts.getData();
      utils.detectionEngine.listAlerts.setData(undefined, (old: any) =>
        Array.isArray(old) ? old.map((a: any) => a.id === id ? { ...a, status } : a) : old
      );
      return { prev };
    },
    onError: (_e: any, _v: any, ctx: any) => { if (ctx?.prev) utils.detectionEngine.listAlerts.setData(undefined, ctx.prev); },
    onSettled: () => { utils.detectionEngine.listAlerts.invalidate(); utils.detectionEngine.getStats.invalidate(); toast.success("Alert updated"); },
  });

  const toggleExpand = (id: number) => {
    setExpandedRules(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  // Parse JSON safely
  const parseJson = (val: any) => {
    if (!val) return [];
    if (Array.isArray(val)) return val;
    try { return JSON.parse(val); } catch { return []; }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Shield className="text-red-500" size={28} />
            Detection Engine
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Automated fraud detection rules, threat paths, and alert management — powered by FLAME, AML Alert Engine, and AI
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowAnalyze(true)}>
            <Sparkles size={14} className="mr-1" /> AI Threat Analysis
          </Button>
          <Button size="sm" onClick={() => setShowGenerate(true)}>
            <Plus size={14} className="mr-1" /> Generate Rule
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="dashboard"><BarChart2 size={14} className="mr-1" /> Dashboard</TabsTrigger>
          <TabsTrigger value="rules"><Shield size={14} className="mr-1" /> Detection Rules ({(rules.data as any[])?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="paths"><Crosshair size={14} className="mr-1" /> Threat Paths ({(paths.data as any[])?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="alerts"><AlertTriangle size={14} className="mr-1" /> Alerts ({(alerts.data as any[])?.length ?? 0})</TabsTrigger>
        </TabsList>

        {/* ─── Dashboard ──────────────────────────────────────────────────── */}
        <TabsContent value="dashboard" className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Active Rules", value: stats.data?.activeRules ?? 0, total: stats.data?.totalRules ?? 0, icon: Shield, color: "text-blue-500" },
              { label: "Threat Paths", value: stats.data?.totalPaths ?? 0, icon: Crosshair, color: "text-purple-500" },
              { label: "New Alerts", value: stats.data?.newAlerts ?? 0, icon: AlertTriangle, color: "text-orange-500" },
              { label: "Critical Alerts", value: stats.data?.criticalAlerts ?? 0, icon: AlertCircle, color: "text-red-500" },
            ].map((s, i) => (
              <div key={i} className="border rounded-lg p-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                  <s.icon size={14} className={s.color} /> {s.label}
                </div>
                <div className="text-2xl font-bold">
                  {s.value}
                  {"total" in s && s.total ? <span className="text-sm font-normal text-muted-foreground"> / {s.total}</span> : null}
                </div>
              </div>
            ))}
          </div>

          {/* Rules by Category */}
          <div className="border rounded-lg p-4">
            <h3 className="font-semibold mb-3">Rules by Category</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {(stats.data?.rulesByCategory as any[] ?? []).map((cat: any) => {
                const info = CATEGORY_LABELS[cat.category] || { label: cat.category, color: "#666" };
                return (
                  <div key={cat.category} className="flex items-center gap-3 p-3 rounded-lg border">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: info.color }} />
                    <div>
                      <div className="font-medium text-sm">{info.label}</div>
                      <div className="text-xs text-muted-foreground">{cat.cnt} rules</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Framework Sources */}
          <div className="border rounded-lg p-4">
            <h3 className="font-semibold mb-3">Intelligence Sources</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                <div className="font-semibold text-red-400 mb-1">FLAME Framework</div>
                <div className="text-muted-foreground">81 threat paths, 211 detection rules, 6 framework cross-mappings across 160 fraud types and 21 sectors</div>
              </div>
              <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <div className="font-semibold text-blue-400 mb-1">AML Alert Engine</div>
                <div className="text-muted-foreground">7 transaction monitoring patterns: deposit spikes, peer comparison, structuring, multi-branch, layering, dormant accounts, high-risk countries</div>
              </div>
              <div className="p-3 rounded-lg bg-purple-500/10 border border-purple-500/20">
                <div className="font-semibold text-purple-400 mb-1">OSINT & Cyber Intel</div>
                <div className="text-muted-foreground">Seekr OSINT patterns, CAI cybersecurity frameworks, Last30Days multi-source research, and Onyx RAG search</div>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* ─── Detection Rules ────────────────────────────────────────────── */}
        <TabsContent value="rules" className="space-y-4">
          <div className="flex gap-2 flex-wrap">
            <Input placeholder="Search rules..." value={ruleSearch} onChange={e => setRuleSearch(e.target.value)} className="max-w-xs" />
            <Select value={ruleCategory} onValueChange={setRuleCategory}>
              <SelectTrigger className="w-[140px]"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={ruleSeverity} onValueChange={setRuleSeverity}>
              <SelectTrigger className="w-[120px]"><SelectValue placeholder="Severity" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {rules.isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="animate-spin" size={24} /></div>
          ) : (
            <div className="space-y-2">
              {(rules.data as any[] ?? []).map((rule: any) => {
                const catInfo = CATEGORY_LABELS[rule.category] || { label: rule.category, color: "#666" };
                const isExpanded = expandedRules.has(rule.id);
                return (
                  <div key={rule.id} className="border rounded-lg overflow-hidden">
                    <div
                      className="flex items-center gap-3 p-3 cursor-pointer hover:bg-accent/50 transition-colors"
                      onClick={() => toggleExpand(rule.id)}
                    >
                      <Switch
                        checked={!!rule.enabled}
                        onCheckedChange={(checked) => {
                          toggleRule.mutate({ id: rule.id, enabled: checked });
                        }}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <Badge variant="outline" className="font-mono text-xs">{rule.ruleId}</Badge>
                      <Badge className={SEVERITY_COLORS[rule.severity] || ""}>{rule.severity}</Badge>
                      <Badge variant="outline" style={{ borderColor: catInfo.color, color: catInfo.color }}>{catInfo.label}</Badge>
                      <span className="font-medium text-sm flex-1 truncate">{rule.title}</span>
                      {rule.mitreId && rule.mitreId !== "N/A" && (
                        <Badge variant="secondary" className="text-xs">ATT&CK: {rule.mitreId}</Badge>
                      )}
                      {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </div>
                    {isExpanded && (
                      <div className="border-t p-4 space-y-3 text-sm bg-muted/30">
                        <div>
                          <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Description</div>
                          <p>{rule.description}</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Detection Logic</div>
                            <p className="font-mono text-xs bg-background p-2 rounded border">{rule.detectionLogic}</p>
                          </div>
                          <div>
                            <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Response Playbook</div>
                            <p className="text-xs">{rule.responsePlaybook}</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div>
                            <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Data Source</div>
                            <p className="text-xs">{rule.dataSource || "—"}</p>
                          </div>
                          <div>
                            <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Framework</div>
                            <p className="text-xs">{rule.framework || "—"}</p>
                          </div>
                          <div>
                            <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">MITRE Tactic</div>
                            <p className="text-xs">{rule.mitreTactic || "—"}</p>
                          </div>
                          <div>
                            <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Reference</div>
                            <p className="text-xs">{rule.frameworkRef || "—"}</p>
                          </div>
                        </div>
                        {rule.falsePositiveGuidance && (
                          <div>
                            <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">False Positive Guidance</div>
                            <p className="text-xs italic">{rule.falsePositiveGuidance}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {(rules.data as any[] ?? []).length === 0 && (
                <div className="text-center py-12 text-muted-foreground">No detection rules found</div>
              )}
            </div>
          )}
        </TabsContent>

        {/* ─── Threat Paths ───────────────────────────────────────────────── */}
        <TabsContent value="paths" className="space-y-4">
          <div className="flex gap-2 flex-wrap">
            <Input placeholder="Search threat paths..." value={pathSearch} onChange={e => setPathSearch(e.target.value)} className="max-w-xs" />
            <Select value={pathCategory} onValueChange={setPathCategory}>
              <SelectTrigger className="w-[180px]"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {Object.entries(THREAT_CATEGORY_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {paths.isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="animate-spin" size={24} /></div>
          ) : (
            <div className="space-y-3">
              {(paths.data as any[] ?? []).map((path: any) => (
                <div key={path.id} className="border rounded-lg overflow-hidden">
                  <div
                    className="p-4 cursor-pointer hover:bg-accent/50 transition-colors"
                    onClick={() => setSelectedPath(selectedPath?.id === path.id ? null : path)}
                  >
                    <div className="flex items-center gap-3 mb-2">
                      <Badge variant="outline" className="font-mono text-xs">{path.pathId}</Badge>
                      <Badge className={SEVERITY_COLORS[path.riskLevel] || ""}>{path.riskLevel}</Badge>
                      <Badge variant="secondary">{THREAT_CATEGORY_LABELS[path.category] || path.category}</Badge>
                      {path.sector && <Badge variant="outline" className="text-xs">{path.sector}</Badge>}
                    </div>
                    <h3 className="font-semibold">{path.title}</h3>
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{path.description}</p>
                  </div>
                  {selectedPath?.id === path.id && (
                    <div className="border-t p-4 space-y-4 text-sm bg-muted/30">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Threat Actor Profile</div>
                          <p>{path.threatActorProfile}</p>
                        </div>
                        <div>
                          <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Attack Vector</div>
                          <p className="font-mono text-xs">{path.attackVector}</p>
                        </div>
                      </div>
                      <div>
                        <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Key Indicators</div>
                        <div className="flex flex-wrap gap-1">
                          {parseJson(path.indicators).map((ind: string, i: number) => (
                            <Badge key={i} variant="outline" className="text-xs">{ind}</Badge>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Countermeasures</div>
                          <p className="text-xs">{path.countermeasures}</p>
                        </div>
                        <div>
                          <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Case Study</div>
                          <p className="text-xs italic">{path.caseStudy}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">CFPF Mapping</div>
                          <p className="text-xs">{path.cfpfMapping || "—"}</p>
                        </div>
                        <div>
                          <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">ATT&CK Mapping</div>
                          <p className="text-xs">{path.attackMapping || "—"}</p>
                        </div>
                        <div>
                          <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Linked Rules</div>
                          <div className="flex flex-wrap gap-1">
                            {parseJson(path.detectionRuleIds).map((rid: string, i: number) => (
                              <Badge key={i} variant="secondary" className="text-xs font-mono">{rid}</Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div>
                        <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Regulatory Requirements</div>
                        <div className="flex flex-wrap gap-1">
                          {parseJson(path.regulatoryReqs).map((req: string, i: number) => (
                            <Badge key={i} variant="outline" className="text-xs">{req}</Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
              {(paths.data as any[] ?? []).length === 0 && (
                <div className="text-center py-12 text-muted-foreground">No threat paths found</div>
              )}
            </div>
          )}
        </TabsContent>

        {/* ─── Alerts ─────────────────────────────────────────────────────── */}
        <TabsContent value="alerts" className="space-y-4">
          <div className="flex gap-2 flex-wrap">
            <Input placeholder="Search alerts..." value={alertSearch} onChange={e => setAlertSearch(e.target.value)} className="max-w-xs" />
            <Select value={alertStatus} onValueChange={setAlertStatus}>
              <SelectTrigger className="w-[140px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="new">New</SelectItem>
                <SelectItem value="investigating">Investigating</SelectItem>
                <SelectItem value="escalated">Escalated</SelectItem>
                <SelectItem value="false_positive">False Positive</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {alerts.isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="animate-spin" size={24} /></div>
          ) : (alerts.data as any[] ?? []).length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <AlertTriangle size={32} className="mx-auto mb-2 opacity-40" />
              <p>No alerts generated yet</p>
              <p className="text-xs mt-1">Alerts are created when detection rules trigger on monitored data</p>
            </div>
          ) : (
            <div className="space-y-2">
              {(alerts.data as any[] ?? []).map((alert: any) => (
                <div key={alert.id} className="border rounded-lg p-4">
                  <div className="flex items-center gap-3 mb-2">
                    <Badge variant="outline" className="font-mono text-xs">{alert.alertRef}</Badge>
                    <Badge className={SEVERITY_COLORS[alert.severity] || ""}>{alert.severity}</Badge>
                    <Badge className={STATUS_COLORS[alert.status] || ""}>{alert.status}</Badge>
                    {alert.ruleId && <Badge variant="secondary" className="text-xs font-mono">{alert.ruleId}</Badge>}
                  </div>
                  <h4 className="font-semibold">{alert.subjectName}</h4>
                  <p className="text-sm text-muted-foreground mt-1">{alert.summary}</p>
                  {alert.status === "new" && (
                    <div className="flex gap-2 mt-3">
                      <Button size="sm" variant="outline" onClick={() => updateAlert.mutate({ id: alert.id, status: "investigating" })}>
                        <Eye size={12} className="mr-1" /> Investigate
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => updateAlert.mutate({ id: alert.id, status: "escalated" })}>
                        <AlertCircle size={12} className="mr-1" /> Escalate
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => updateAlert.mutate({ id: alert.id, status: "false_positive" })}>
                        <XCircle size={12} className="mr-1" /> False Positive
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ─── AI Rule Generator Dialog ─────────────────────────────────────── */}
      <Dialog open={showGenerate} onOpenChange={setShowGenerate}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Sparkles size={18} /> AI Rule Generator</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Category</label>
              <Select value={genCategory} onValueChange={setGenCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Describe the fraud/crime scenario</label>
              <Textarea
                placeholder="e.g., A customer opens multiple accounts using slight variations of their name and address, then applies for credit on each..."
                value={genScenario}
                onChange={e => setGenScenario(e.target.value)}
                rows={5}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowGenerate(false)}>Cancel</Button>
            <Button
              onClick={() => generateRule.mutate({ scenario: genScenario, category: genCategory as any })}
              disabled={generateRule.isPending || genScenario.length < 10}
            >
              {generateRule.isPending ? <><Loader2 size={14} className="mr-1 animate-spin" /> Generating...</> : <><Sparkles size={14} className="mr-1" /> Generate Rule</>}
            </Button>
          </DialogFooter>
          {generateRule.data && (
            <div className="border rounded-lg p-4 mt-4 space-y-2 text-sm bg-muted/30">
              <h4 className="font-semibold">{(generateRule.data as any).title}</h4>
              <Badge className={SEVERITY_COLORS[(generateRule.data as any).severity] || ""}>{(generateRule.data as any).severity}</Badge>
              <p>{(generateRule.data as any).description}</p>
              <div className="font-mono text-xs bg-background p-2 rounded border">{(generateRule.data as any).detectionLogic}</div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── AI Threat Analysis Dialog ────────────────────────────────────── */}
      <Dialog open={showAnalyze} onOpenChange={setShowAnalyze}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Target size={18} /> AI Threat Analysis</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Describe the threat or suspicious activity</label>
              <Textarea
                placeholder="e.g., We've noticed a series of wire transfers from a dormant corporate account to multiple beneficiaries in high-risk jurisdictions..."
                value={analyzeDesc}
                onChange={e => setAnalyzeDesc(e.target.value)}
                rows={4}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Additional context (optional)</label>
              <Textarea
                placeholder="e.g., Account was opened 3 years ago, no activity for 18 months, beneficial owner is a PEP..."
                value={analyzeContext}
                onChange={e => setAnalyzeContext(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAnalyze(false)}>Cancel</Button>
            <Button
              onClick={() => analyzeThreat.mutate({ description: analyzeDesc, context: analyzeContext || undefined })}
              disabled={analyzeThreat.isPending || analyzeDesc.length < 10}
            >
              {analyzeThreat.isPending ? <><Loader2 size={14} className="mr-1 animate-spin" /> Analyzing...</> : <><Target size={14} className="mr-1" /> Analyze Threat</>}
            </Button>
          </DialogFooter>
          {analyzeThreat.data && (
            <div className="border rounded-lg p-4 mt-4 space-y-3 text-sm bg-muted/30">
              <div className="flex items-center gap-2">
                <h4 className="font-semibold">Threat Assessment</h4>
                <Badge className={SEVERITY_COLORS[(analyzeThreat.data as any).riskLevel] || ""}>{(analyzeThreat.data as any).riskLevel}</Badge>
              </div>
              <p>{(analyzeThreat.data as any).threatAssessment}</p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Matched Patterns</div>
                  <div className="flex flex-wrap gap-1">
                    {((analyzeThreat.data as any).matchedPatterns || []).map((p: string, i: number) => (
                      <Badge key={i} variant="outline" className="text-xs">{p}</Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Key Indicators</div>
                  <div className="flex flex-wrap gap-1">
                    {((analyzeThreat.data as any).indicators || []).map((ind: string, i: number) => (
                      <Badge key={i} variant="secondary" className="text-xs">{ind}</Badge>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Immediate Actions</div>
                <ol className="list-decimal list-inside space-y-1">
                  {((analyzeThreat.data as any).immediateActions || []).map((a: string, i: number) => (
                    <li key={i} className="text-xs">{a}</li>
                  ))}
                </ol>
              </div>
              <div>
                <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Framework Mappings</div>
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries((analyzeThreat.data as any).frameworkMappings || {}).map(([k, v]) => (
                    <div key={k} className="text-xs">
                      <span className="font-semibold">{k}:</span> {v as string}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
