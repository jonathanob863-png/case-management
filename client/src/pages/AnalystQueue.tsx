import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  ClipboardList, FileText, Search, Clock, AlertTriangle, CheckCircle2,
  Play, Eye, ExternalLink, Filter, BarChart2, User, Calendar,
  ChevronRight, Loader2, Send, ArrowUpRight
} from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  new: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  in_progress: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  in_review: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  on_hold: "bg-gray-500/20 text-muted-foreground border-gray-500/30",
  completed: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
};

const PRIORITY_COLORS: Record<string, string> = {
  high: "bg-red-500/20 text-red-400 border-red-500/30",
  regular: "bg-slate-500/20 text-muted-foreground border-slate-500/30",
};

export default function AnalystQueue() {
  const [tab, setTab] = useState("my-queue");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCase, setSelectedCase] = useState<any>(null);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [showSearchBuilderDialog, setShowSearchBuilderDialog] = useState(false);
  const [reportViewId, setReportViewId] = useState<number | null>(null);

  const myCases = trpc.caseWorkflow.analystQueue.myCases.useQuery();
  const allCases = trpc.caseWorkflow.analystQueue.allCases.useQuery(
    statusFilter !== "all" ? { status: statusFilter } : undefined
  );
  const utils = trpc.useUtils();

  const createReport = trpc.caseWorkflow.reports.create.useMutation({
    onSuccess: (data) => {
      toast.success("Report created — template populated with case data");
      setReportViewId(data.id);
      setShowReportDialog(false);
      utils.caseWorkflow.analystQueue.myCases.invalidate();
      utils.caseWorkflow.analystQueue.allCases.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const createSearchBuilder = trpc.caseWorkflow.searchBuilder.createFromCase.useMutation({
    onSuccess: () => {
      toast.success("Search builder created — search requirements loaded");
      setShowSearchBuilderDialog(false);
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

  const handleLaunchTemplate = (c: any) => {
    setSelectedCase(c);
    if (c.reportCount > 0) {
      // Report already exists, open it
      toast.info("Opening existing report for this case");
    } else {
      setShowReportDialog(true);
    }
  };

  const handleCreateReport = () => {
    if (!selectedCase) return;
    createReport.mutate({
      caseId: selectedCase.id,
      caseRef: selectedCase.caseRef,
      productName: selectedCase.template || "",
    });
  };

  const handleLaunchSearchBuilder = (c: any) => {
    setSelectedCase(c);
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
            <ClipboardList className="h-6 w-6 text-blue-400" />
            Analyst Queue
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Your assigned cases with template launchers and search builders</p>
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
            <div className="text-2xl font-bold text-blue-400">{stats.new}</div>
            <div className="text-xs text-blue-400/70">New</div>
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
            onLaunchTemplate={handleLaunchTemplate}
            onLaunchSearchBuilder={handleLaunchSearchBuilder}
          />
        </TabsContent>

        <TabsContent value="all-cases" className="mt-4">
          <CaseList
            cases={filteredCases}
            loading={allCases.isLoading}
            onLaunchTemplate={handleLaunchTemplate}
            onLaunchSearchBuilder={handleLaunchSearchBuilder}
          />
        </TabsContent>
      </Tabs>

      {/* Create Report Dialog */}
      <Dialog open={showReportDialog} onOpenChange={setShowReportDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-400" />
              Launch Report Template
            </DialogTitle>
          </DialogHeader>
          {selectedCase && (
            <div className="space-y-4">
              <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Case Ref</span>
                  <span className="text-sm font-mono">{selectedCase.caseRef}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Product</span>
                  <span className="text-sm">{selectedCase.template || "General"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Subject</span>
                  <span className="text-sm">{selectedCase.title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">PHC</span>
                  <span className="text-sm">{selectedCase.phc || selectedCase.defaultPhc || 0}h</span>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                This will create a new report using the <strong>{selectedCase.template || "default"}</strong> template.
                Case data (subject details, basis, notes) will be auto-populated into the report sections.
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReportDialog(false)}>Cancel</Button>
            <Button onClick={handleCreateReport} disabled={createReport.isPending}>
              {createReport.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Play className="h-4 w-4 mr-2" />}
              Create & Launch Report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Report Viewer Dialog */}
      <ReportViewer reportId={reportViewId} onClose={() => setReportViewId(null)} />
    </div>
  );
}

// ─── Case List Component ────────────────────────────────────────────────────────
function CaseList({ cases, loading, onLaunchTemplate, onLaunchSearchBuilder }: {
  cases: any[];
  loading: boolean;
  onLaunchTemplate: (c: any) => void;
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
        const hasReport = (c.reportCount || 0) > 0;
        const dueDate = c.dueDate ? new Date(c.dueDate) : null;
        const isOverdue = dueDate && dueDate < new Date();

        return (
          <Card key={c.id} className={`bg-card/50 border-border/50 hover:border-border transition-colors ${isOverdue ? "border-red-500/30" : ""}`}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs text-muted-foreground">{c.caseRef}</span>
                    <Badge variant="outline" className={STATUS_COLORS[c.status] || ""}>{(c.status || "").replace(/_/g, " ")}</Badge>
                    <Badge variant="outline" className={PRIORITY_COLORS[c.priority] || ""}>{c.priority}</Badge>
                    {isMonitoring && <Badge variant="outline" className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30">Monitoring</Badge>}
                    {isOverdue && <Badge variant="outline" className="bg-red-500/20 text-red-400 border-red-500/30">Overdue</Badge>}
                  </div>
                  <h3 className="font-medium truncate">{c.title}</h3>
                  <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                    {c.template && <span className="flex items-center gap-1"><FileText className="h-3 w-3" />{c.template}</span>}
                    {c.region && <span>{c.region}</span>}
                    {c.phc > 0 && <span className="flex items-center gap-1"><Clock className="h-3 w-3" />PHC: {c.phc}h</span>}
                    {dueDate && <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{dueDate.toLocaleDateString()}</span>}
                    {c.reviewer && <span className="flex items-center gap-1"><User className="h-3 w-3" />Rev: {c.reviewer}</span>}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {/* Launch Template Button */}
                  <Button
                    size="sm"
                    variant={hasReport ? "outline" : "default"}
                    onClick={() => onLaunchTemplate(c)}
                    className="gap-1"
                  >
                    {hasReport ? <Eye className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {hasReport ? "View Report" : "Launch Template"}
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
                      Search Builder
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

// ─── Report Viewer Dialog ───────────────────────────────────────────────────────
function ReportViewer({ reportId, onClose }: { reportId: number | null; onClose: () => void }) {
  const report = trpc.caseWorkflow.reports.get.useQuery({ id: reportId! }, { enabled: !!reportId });
  const updateSection = trpc.caseWorkflow.reports.updateSection.useMutation();
  const submitForReview = trpc.caseWorkflow.reports.submitForReview.useMutation({
    onSuccess: () => {
      onClose();
    },
  });
  if (!reportId) return null;

  const r = report.data;
  if (!r) return null;

  const sections = typeof r.sections === "string" ? JSON.parse(r.sections) : (r.sections || []);

  const handleSectionUpdate = (key: string, value: string, completed?: boolean) => {
    updateSection.mutate({ reportId: reportId!, sectionKey: key, value, completed });
  };

  const completedCount = sections.filter((s: any) => s.completed).length;
  const progress = sections.length > 0 ? Math.round((completedCount / sections.length) * 100) : 0;

  return (
    <Dialog open={!!reportId} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-blue-400" />
            {r.title || "Report"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Report Header */}
          <div className="bg-muted/50 rounded-lg p-4 flex items-center justify-between">
            <div className="space-y-1">
              <div className="text-sm"><span className="text-muted-foreground">Case:</span> <span className="font-mono">{r.caseRef}</span></div>
              <div className="text-sm"><span className="text-muted-foreground">Product:</span> {r.productName}</div>
              <div className="text-sm"><span className="text-muted-foreground">Status:</span> <Badge variant="outline">{(r.status || "").replace(/_/g, " ")}</Badge></div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold">{progress}%</div>
              <div className="text-xs text-muted-foreground">{completedCount}/{sections.length} sections</div>
              <div className="w-32 h-2 bg-muted rounded-full mt-1">
                <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>
          </div>

          {/* Report Sections */}
          {sections.map((s: any, idx: number) => (
            <Card key={s.key} className={`border-border/50 ${s.completed ? "bg-emerald-500/5 border-emerald-500/20" : ""}`}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span className="text-muted-foreground text-xs">{idx + 1}.</span>
                    {s.title}
                    {s.required && <span className="text-red-400 text-xs">*</span>}
                  </span>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={s.completed || false}
                      onChange={(e) => handleSectionUpdate(s.key, s.value || "", e.target.checked)}
                      className="rounded"
                    />
                    <span className="text-xs text-muted-foreground">Complete</span>
                  </label>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {s.type === "checklist" && s.items ? (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {(s.items as string[]).map((item: string) => {
                      const checked = (s.value || "").includes(item);
                      return (
                        <label key={item} className="flex items-center gap-2 text-sm cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              const current = (s.value || "").split(",").filter(Boolean);
                              const next = checked ? current.filter((i: string) => i !== item) : [...current, item];
                              handleSectionUpdate(s.key, next.join(","), s.completed);
                            }}
                            className="rounded"
                          />
                          {item}
                        </label>
                      );
                    })}
                  </div>
                ) : s.type === "select" && s.options ? (
                  <Select value={s.value || ""} onValueChange={(v) => handleSectionUpdate(s.key, v, s.completed)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      {(s.options as string[]).map((opt: string) => (
                        <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : s.type === "rating" ? (
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        onClick={() => handleSectionUpdate(s.key, String(n), s.completed)}
                        className={`w-8 h-8 rounded text-sm font-bold transition-colors ${
                          Number(s.value) >= n ? "bg-amber-500 text-foreground" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                ) : s.type === "form" && s.fields ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(s.fields as string[]).map((field: string) => {
                      let parsed: any = {};
                      try { parsed = JSON.parse(s.value || "{}"); } catch {}
                      return (
                        <div key={field}>
                          <label className="text-xs text-muted-foreground capitalize">{field.replace(/([A-Z])/g, " $1")}</label>
                          <Input
                            value={parsed[field] || ""}
                            onChange={(e) => {
                              parsed[field] = e.target.value;
                              handleSectionUpdate(s.key, JSON.stringify(parsed), s.completed);
                            }}
                            className="mt-1"
                          />
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <Textarea
                    value={s.value || ""}
                    onChange={(e) => handleSectionUpdate(s.key, e.target.value)}
                    rows={4}
                    placeholder={`Enter ${s.title.toLowerCase()}...`}
                  />
                )}
              </CardContent>
            </Card>
          ))}

          {/* Submit for Review */}
          {r.status === "draft" || r.status === "in_progress" || r.status === "revision_requested" ? (
            <div className="flex justify-end gap-2 pt-4 border-t border-border/50">
              <Button variant="outline" onClick={onClose}>Save & Close</Button>
              <Button
                onClick={() => submitForReview.mutate({ reportId: reportId! })}
                disabled={submitForReview.isPending || progress < 50}
                className="gap-2"
              >
                <Send className="h-4 w-4" />
                Submit for Review
              </Button>
            </div>
          ) : null}

          {r.status === "approved" || r.status === "finalised" ? (
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-4 text-center">
              <CheckCircle2 className="h-8 w-8 mx-auto text-emerald-400 mb-2" />
              <p className="text-emerald-400 font-medium">Report {r.status === "finalised" ? "Finalised" : "Approved"}</p>
              {r.reviewerName && <p className="text-xs text-muted-foreground mt-1">Reviewed by {r.reviewerName}</p>}
            </div>
          ) : null}

          {r.reviewNotes && (
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4">
              <p className="text-sm font-medium text-amber-400 mb-1">Reviewer Notes</p>
              <p className="text-sm">{r.reviewNotes}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
