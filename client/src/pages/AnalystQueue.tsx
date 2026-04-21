import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  ClipboardList, FileText, Search, Clock, AlertTriangle, CheckCircle2,
  Play, Eye, ExternalLink, Filter, BarChart2, User, Calendar,
  ChevronRight, Loader2, Send, ArrowUpRight, Sparkles, Link2,
  FileSearch, Shield, Globe, Building2, Scale, Bitcoin, Zap
} from "lucide-react";
import { useLocation } from "wouter";
import { STALE_STANDARD } from "../lib/queryConfig";

const STATUS_COLORS: Record<string, string> = {
  new: "bg-blue-500/20 text-primary border-blue-500/30",
  in_progress: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  in_review: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  on_hold: "bg-muted/20 text-muted-foreground border-border/30",
  completed: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
};

const PRIORITY_COLORS: Record<string, string> = {
  high: "bg-red-500/20 text-red-400 border-red-500/30",
  regular: "bg-muted/20 text-muted-foreground border-border/30",
};

const REPORT_TYPE_META: Record<string, { label: string; icon: any; color: string; desc: string }> = {
  ir: { label: "Investigation Report", icon: Shield, color: "text-blue-400", desc: "Full investigation with findings, analysis, and recommendations" },
  ddrs: { label: "Due Diligence Report", icon: Building2, color: "text-purple-400", desc: "Corporate due diligence with risk scoring and compliance checks" },
  orp: { label: "Online Risk Profile", icon: Globe, color: "text-cyan-400", desc: "Digital footprint analysis and online presence assessment" },
  ra: { label: "Risk Assessment", icon: Scale, color: "text-amber-400", desc: "Travel or event risk assessment with threat analysis" },
  fincrime: { label: "Financial Crime Report", icon: FileSearch, color: "text-red-400", desc: "Financial crime investigation with typology analysis" },
  crypto: { label: "Crypto Investigation", icon: Bitcoin, color: "text-orange-400", desc: "Blockchain analysis with wallet tracing and risk flags" },
};

export default function AnalystQueue() {
  const [tab, setTab] = useState("my-queue");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCase, setSelectedCase] = useState<any>(null);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [showLinkedReports, setShowLinkedReports] = useState<number | null>(null);
  const [selectedReportType, setSelectedReportType] = useState<string>("");
  const [aiPreDraft, setAiPreDraft] = useState(true);
  const [, navigate] = useLocation();

  const myCases = trpc.caseWorkflow.analystQueue.myCases.useQuery(undefined, { staleTime: STALE_STANDARD });
  const allCases = trpc.caseWorkflow.analystQueue.allCases.useQuery(
    statusFilter !== "all" ? { status: statusFilter } : undefined
  );
  const utils = trpc.useUtils();

  // New: use caseToReport router
  const createFromCase = trpc.caseToReport.create.useMutation({
    onSuccess: (data) => {
      toast.success(
        `${REPORT_TYPE_META[data.reportType]?.label ?? "Report"} created${data.aiPreDrafted ? " with AI pre-draft" : ""}`,
        { description: `Ref: ${data.reportRef} — linked to ${data.caseRef}` }
      );
      setShowReportDialog(false);
      utils.caseWorkflow.analystQueue.myCases.invalidate();
      utils.caseWorkflow.analystQueue.allCases.invalidate();
      // Navigate to the report editor
      navigate(data.reportUrl);
    },
    onError: (e) => toast.error(e.message),
  });

  const linkedReports = trpc.caseToReport.getLinkedReports.useQuery(
    { caseId: showLinkedReports! }, { staleTime: STALE_STANDARD, enabled: !!showLinkedReports });

  const createSearchBuilder = trpc.caseWorkflow.searchBuilder.createFromCase.useMutation({
    onSuccess: () => {
      toast.success("Search builder created — search requirements loaded");
    },
    onError: (e) => toast.error(e.message),
  });

  const cases = tab === "my-queue" ? (myCases.data || []) : (allCases.data || []);
  const filteredCases = useMemo(() => {
    return (cases as any[]).filter((c: any) => {
      if (searchTerm && !c.title.toLowerCase().includes(searchTerm.toLowerCase()) && !c.caseRef.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      return true;
    });
  }, [cases, searchTerm]);

  const stats = useMemo(() => {
    const all = (myCases.data || []) as any[];
    return {
      total: all.length,
      new: all.filter((c: any) => c.status === "new").length,
      inProgress: all.filter((c: any) => c.status === "in_progress").length,
      inReview: all.filter((c: any) => c.status === "in_review").length,
      highPriority: all.filter((c: any) => c.priority === "high").length,
    };
  }, [myCases.data]);

  const handleLaunchReport = (c: any) => {
    setSelectedCase(c);
    // Detect recommended report type from serviceType
    const st = (c.serviceType ?? "").toUpperCase();
    const typeMap: Record<string, string> = {
      IR: "ir", DDRS: "ddrs", ORP: "orp", RA: "ra", TRA: "ra", ERA: "ra",
      FINCRIME: "fincrime", CRYPTO: "crypto", MONITORING: "orp", GDPR: "ir",
    };
    setSelectedReportType(typeMap[st] ?? "ir");
    setShowReportDialog(true);
  };

  const handleCreateReport = () => {
    if (!selectedCase || !selectedReportType) return;
    createFromCase.mutate({
      caseId: selectedCase.id,
      reportType: selectedReportType as any,
      aiPreDraft,
    });
  };

  const handleViewLinkedReports = (c: any) => {
    setShowLinkedReports(c.id);
  };

  const handleLaunchSearchBuilder = (c: any) => {
    createSearchBuilder.mutate({
      caseId: c.id,
      caseRef: c.caseRef,
      productName: c.template || "",
      subjectName: c.title,
      subjectType: "individual",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ClipboardList className="h-6 w-6 text-primary" />
            Analyst Queue
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Your assigned cases — create dedicated reports with AI pre-drafting</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card className="bg-card/50 border-border/50">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold">{stats.total}</div>
            <div className="text-xs text-muted-foreground">Total Cases</div>
          </CardContent>
        </Card>
        <Card className="bg-blue-500/10 border-blue-500/20">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-primary">{stats.new}</div>
            <div className="text-xs text-primary/70">New</div>
          </CardContent>
        </Card>
        <Card className="bg-amber-500/10 border-amber-500/20">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-amber-400">{stats.inProgress}</div>
            <div className="text-xs text-amber-400/70">In Progress</div>
          </CardContent>
        </Card>
        <Card className="bg-purple-500/10 border-purple-500/20">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-purple-400">{stats.inReview}</div>
            <div className="text-xs text-purple-400/70">In Review</div>
          </CardContent>
        </Card>
        <Card className="bg-red-500/10 border-red-500/20">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-red-400">{stats.highPriority}</div>
            <div className="text-xs text-red-400/70">High Priority</div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab}>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <TabsList>
            <TabsTrigger value="my-queue">My Queue</TabsTrigger>
            <TabsTrigger value="all-cases">All Cases</TabsTrigger>
          </TabsList>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search cases..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-8 w-64" />
            </div>
            {tab === "all-cases" && (
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-36">
                  <Filter className="h-3.5 w-3.5 mr-1" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="new">New</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="in_review">In Review</SelectItem>
                  <SelectItem value="on_hold">On Hold</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>
        </div>

        <TabsContent value="my-queue" className="mt-4">
          <CaseList
            cases={filteredCases}
            loading={myCases.isLoading}
            onLaunchReport={handleLaunchReport}
            onViewLinkedReports={handleViewLinkedReports}
            onLaunchSearchBuilder={handleLaunchSearchBuilder}
          />
        </TabsContent>

        <TabsContent value="all-cases" className="mt-4">
          <CaseList
            cases={filteredCases}
            loading={allCases.isLoading}
            onLaunchReport={handleLaunchReport}
            onViewLinkedReports={handleViewLinkedReports}
            onLaunchSearchBuilder={handleLaunchSearchBuilder}
          />
        </TabsContent>
      </Tabs>

      {/* ─── Create Report Dialog ─── */}
      <Dialog open={showReportDialog} onOpenChange={setShowReportDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-primary" />
              Create Report from Case
            </DialogTitle>
          </DialogHeader>
          {selectedCase && (
            <div className="space-y-5">
              {/* Case Info */}
              <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Case Ref</span>
                  <span className="text-sm font-mono">{selectedCase.caseRef}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Subject</span>
                  <span className="text-sm">{selectedCase.title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Service Type</span>
                  <Badge variant="outline">{selectedCase.serviceType || "General"}</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Region</span>
                  <span className="text-sm">{selectedCase.region}</span>
                </div>
              </div>

              {/* Report Type Selection */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">Report Type</Label>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(REPORT_TYPE_META).map(([key, meta]) => {
                    const Icon = meta.icon;
                    const isSelected = selectedReportType === key;
                    return (
                      <button
                        key={key}
                        onClick={() => setSelectedReportType(key)}
                        className={`flex items-center gap-2 p-3 rounded-lg border text-left transition-all ${
                          isSelected
                            ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                            : "border-border/50 bg-card/50 hover:border-border"
                        }`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${isSelected ? "text-primary" : meta.color}`} />
                        <div className="min-w-0">
                          <div className={`text-sm font-medium truncate ${isSelected ? "text-primary" : ""}`}>{meta.label}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {selectedReportType && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {REPORT_TYPE_META[selectedReportType]?.desc}
                  </p>
                )}
              </div>

              {/* AI Pre-Draft Toggle */}
              <div className="flex items-center justify-between bg-muted/30 rounded-lg p-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  <div>
                    <Label className="text-sm font-medium">AI Pre-Draft</Label>
                    <p className="text-xs text-muted-foreground">Auto-generate initial sections from case data and notes</p>
                  </div>
                </div>
                <Switch checked={aiPreDraft} onCheckedChange={setAiPreDraft} />
              </div>

              <p className="text-xs text-muted-foreground">
                The report will be auto-populated with case data (subject, analyst, region, dates). 
                {aiPreDraft && " AI will draft initial sections using case notes and activity log."}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReportDialog(false)}>Cancel</Button>
            <Button onClick={handleCreateReport} disabled={createFromCase.isPending || !selectedReportType}>
              {createFromCase.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  {aiPreDraft ? "Creating & Drafting..." : "Creating..."}
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  Create & Open Report
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Linked Reports Dialog ─── */}
      <Dialog open={!!showLinkedReports} onOpenChange={() => setShowLinkedReports(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link2 className="h-5 w-5 text-primary" />
              Linked Reports
            </DialogTitle>
          </DialogHeader>
          {linkedReports.isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (linkedReports.data ?? []).length === 0 ? (
            <div className="text-center py-8">
              <FileText className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">No reports linked to this case yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {(linkedReports.data ?? []).map((r: any) => {
                const meta = REPORT_TYPE_META[r.type.toLowerCase()] ?? REPORT_TYPE_META.ir;
                const Icon = meta?.icon ?? FileText;
                return (
                  <button
                    key={`${r.type}-${r.id}`}
                    onClick={() => { setShowLinkedReports(null); navigate(r.url); }}
                    className="w-full flex items-center gap-3 p-3 rounded-lg border border-border/50 bg-card/50 hover:border-border transition-colors text-left"
                  >
                    <Icon className={`h-5 w-5 shrink-0 ${meta?.color ?? "text-muted-foreground"}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{r.type}</span>
                        <span className="text-xs font-mono text-muted-foreground">{r.ref}</span>
                      </div>
                      <div className="text-xs text-muted-foreground truncate">{r.title}</div>
                    </div>
                    <Badge variant="outline" className="shrink-0 text-xs">{(r.status ?? "").replace(/_/g, " ")}</Badge>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Case List Component ────────────────────────────────────────────────────────
function CaseList({ cases, loading, onLaunchReport, onViewLinkedReports, onLaunchSearchBuilder }: {
  cases: any[];
  loading: boolean;
  onLaunchReport: (c: any) => void;
  onViewLinkedReports: (c: any) => void;
  onLaunchSearchBuilder: (c: any) => void;
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (cases.length === 0) {
    return (
      <Card className="bg-card/50">
        <CardContent className="py-12 text-center">
          <ClipboardList className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
          <p className="text-muted-foreground">No cases in queue</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-2">
      {cases.map((c: any) => {
        const isMonitoring = c.isMonitoring || (c.template || "").toLowerCase().includes("monitoring") || (c.template || "").toLowerCase().includes("scrub");
        const dueDate = c.dueDate ? new Date(c.dueDate) : null;
        const isOverdue = dueDate && dueDate < new Date();
        const serviceType = c.serviceType ?? "";
        const stMeta = REPORT_TYPE_META[serviceType.toLowerCase()] ?? null;
        const StIcon = stMeta?.icon ?? FileText;

        return (
          <Card key={c.id} className={`bg-card/50 border-border/50 hover:border-border transition-colors ${isOverdue ? "border-red-500/30" : ""}`}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="font-mono text-xs text-muted-foreground">{c.caseRef}</span>
                    <Badge variant="outline" className={STATUS_COLORS[c.status] || ""}>{(c.status || "").replace(/_/g, " ")}</Badge>
                    <Badge variant="outline" className={PRIORITY_COLORS[c.priority] || ""}>{c.priority}</Badge>
                    {serviceType && (
                      <Badge variant="outline" className={`${stMeta?.color ?? "text-muted-foreground"} bg-transparent border-current/30`}>
                        <StIcon className="h-3 w-3 mr-1" />
                        {serviceType}
                      </Badge>
                    )}
                    {isMonitoring && <Badge variant="outline" className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30">Monitoring</Badge>}
                    {isOverdue && <Badge variant="outline" className="bg-red-500/20 text-red-400 border-red-500/30">Overdue</Badge>}
                  </div>
                  <h3 className="font-medium truncate">{c.title}</h3>
                  <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground flex-wrap">
                    {c.template && <span className="flex items-center gap-1"><FileText className="h-3 w-3" />{c.template}</span>}
                    {c.region && <span>{c.region}</span>}
                    {c.phc > 0 && <span className="flex items-center gap-1"><Clock className="h-3 w-3" />PHC: {c.phc}h</span>}
                    {dueDate && <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{dueDate.toLocaleDateString()}</span>}
                    {c.reviewer && <span className="flex items-center gap-1"><User className="h-3 w-3" />Rev: {c.reviewer}</span>}
                    {c.workflowStage && <span className="flex items-center gap-1"><ChevronRight className="h-3 w-3" />{c.workflowStage.replace(/_/g, " ")}</span>}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {/* Create Report Button */}
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => onLaunchReport(c)}
                    className="gap-1"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    Create Report
                  </Button>

                  {/* View Linked Reports */}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onViewLinkedReports(c)}
                    className="gap-1"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    Linked
                  </Button>

                  {/* Search Builder Button */}
                  {(isMonitoring || c.status === "new" || c.status === "in_progress") && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onLaunchSearchBuilder(c)}
                      className="gap-1"
                    >
                      <Search className="h-3.5 w-3.5" />
                      Search
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
