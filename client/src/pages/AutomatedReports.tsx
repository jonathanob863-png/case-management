import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  FileText, Calendar, BarChart2, TrendingUp, Plus, Eye, Archive,
  Loader2, Send, Trash2, CheckCircle, XCircle, Clock, ShieldCheck, AlertTriangle, RefreshCw
} from "lucide-react";
import { Streamdown } from "streamdown";
import { STALE_STANDARD } from "../lib/queryConfig";

const REPORT_TYPES = [
  { key: "daily_brief", label: "Daily Brief", icon: FileText, color: "text-primary", desc: "Daily operations summary with cases, alerts, and compliance status" },
  { key: "weekly_ops", label: "Weekly Ops", icon: Calendar, color: "text-green-400", desc: "Weekly performance report with case metrics and team capacity" },
  { key: "monthly_summary", label: "Monthly Summary", icon: BarChart2, color: "text-purple-400", desc: "Monthly executive summary with KPIs and trend analysis" },
  { key: "qbr_pack", label: "QBR Pack", icon: TrendingUp, color: "text-yellow-400", desc: "Quarterly Business Review pack for executive leadership" },
];

const STATUS_CONFIG: Record<string, { bg: string; icon: any; label: string }> = {
  draft: { bg: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30", icon: Clock, label: "Draft" },
  approved: { bg: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30", icon: ShieldCheck, label: "Approved" },
  sent: { bg: "bg-blue-500/20 text-blue-400 border-blue-500/30", icon: Send, label: "Sent" },
  archived: { bg: "bg-muted/20 text-muted-foreground border-muted", icon: Archive, label: "Archived" },
  ready: { bg: "bg-green-500/20 text-green-400 border-green-500/30", icon: CheckCircle, label: "Ready" },
};

export default function AutomatedReports() {
  const urlParams = new URLSearchParams(window.location.search);
  const caseRefParam = urlParams.get("caseRef");
  const caseTitleParam = urlParams.get("caseTitle");

  const [activeTab, setActiveTab] = useState("all");
  const [showGenerateDialog, setShowGenerateDialog] = useState(!!caseRefParam);
  const [generateType, setGenerateType] = useState<string>("daily_brief");
  const [viewReport, setViewReport] = useState<any>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [rejectDialogId, setRejectDialogId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  // Form state
  const [dailyDate, setDailyDate] = useState(new Date().toISOString().slice(0, 10));
  const [weeklyWeekStart, setWeeklyWeekStart] = useState(() => {
    const d = new Date();
    const day = d.getDay();
    d.setDate(d.getDate() - day + (day === 0 ? -6 : 1));
    return d.toISOString().slice(0, 10);
  });
  const [monthlyYear, setMonthlyYear] = useState(new Date().getFullYear());
  const [monthlyMonth, setMonthlyMonth] = useState(new Date().getMonth() + 1);
  const [qbrYear, setQbrYear] = useState(new Date().getFullYear());
  const [qbrQuarter, setQbrQuarter] = useState(Math.ceil((new Date().getMonth() + 1) / 3));
  const [recipientEmails, setRecipientEmails] = useState("");
  const [exportToSlides, setExportToSlides] = useState(false);

  const { data: reports = [], refetch } = trpc.automatedReports.list.useQuery({
    reportType: activeTab === "all" ? "all" : (activeTab as any),
    limit: 50,
  });

  const { data: fullReport } = trpc.automatedReports.getById.useQuery(
    { id: viewReport?.id }, { staleTime: STALE_STANDARD, enabled: !!viewReport?.id });

  const dailyMutation = trpc.automatedReports.generateDailyBrief.useMutation({
    onSuccess: () => { toast.success("Daily Brief generated as draft"); setShowGenerateDialog(false); setIsGenerating(false); refetch(); },
    onError: (e: any) => { toast.error("Generation failed", { description: e.message }); setIsGenerating(false); },
  });

  const weeklyMutation = trpc.automatedReports.generateWeeklyOps.useMutation({
    onSuccess: () => { toast.success("Weekly Ops Report generated as draft"); setShowGenerateDialog(false); setIsGenerating(false); refetch(); },
    onError: (e: any) => { toast.error("Generation failed", { description: e.message }); setIsGenerating(false); },
  });

  const monthlyMutation = trpc.automatedReports.generateMonthlySummary.useMutation({
    onSuccess: () => { toast.success("Monthly Summary generated as draft"); setShowGenerateDialog(false); setIsGenerating(false); refetch(); },
    onError: (e: any) => { toast.error("Generation failed", { description: e.message }); setIsGenerating(false); },
  });

  const qbrMutation = trpc.automatedReports.generateQbrPack.useMutation({
    onSuccess: (data: any) => {
      if (data.slidesUrl) {
        toast.success("QBR Pack generated with Google Slides", { description: "Opening Slides in new tab..." });
        window.open(data.slidesUrl, '_blank');
      } else {
        toast.success("QBR Pack generated as draft");
      }
      setShowGenerateDialog(false); setIsGenerating(false); setExportToSlides(false); refetch();
    },
    onError: (e: any) => { toast.error("Generation failed", { description: e.message }); setIsGenerating(false); },
  });

  const approveMutation = trpc.automatedReports.approve.useMutation({
    onSuccess: (d: any) => { toast.success(d.message || "Report approved"); refetch(); },
    onError: (e: any) => toast.error("Approval failed", { description: e.message }),
  });

  const rejectMutation = trpc.automatedReports.reject.useMutation({
    onSuccess: (d: any) => { toast.success(d.message || "Report rejected"); setRejectDialogId(null); setRejectReason(""); refetch(); },
    onError: (e: any) => toast.error("Rejection failed", { description: e.message }),
  });

  const sendMutation = trpc.automatedReports.send.useMutation({
    onSuccess: (d: any) => { toast.success(d.message || "Report sent"); refetch(); },
    onError: (e: any) => toast.error("Send failed", { description: e.message }),
  });

  const archiveMutation = trpc.automatedReports.archive.useMutation({
    onSuccess: () => { toast.success("Report archived"); refetch(); },
  });

  const deleteMutation = trpc.automatedReports.delete.useMutation({
    onSuccess: () => { toast.success("Report deleted"); refetch(); },
  });

  const regenerateMutation = trpc.automatedReports.regenerate.useMutation({
    onSuccess: (d: any) => { toast.success(d.message || "Report regenerated"); refetch(); },
    onError: (e: any) => toast.error("Regeneration failed", { description: e.message }),
  });

  const handleGenerate = () => {
    setIsGenerating(true);
    if (generateType === "daily_brief") dailyMutation.mutate({ date: dailyDate, recipientEmails });
    else if (generateType === "weekly_ops") weeklyMutation.mutate({ weekStart: weeklyWeekStart, recipientEmails });
    else if (generateType === "monthly_summary") monthlyMutation.mutate({ year: monthlyYear, month: monthlyMonth, recipientEmails });
    else if (generateType === "qbr_pack") qbrMutation.mutate({ year: qbrYear, quarter: qbrQuarter, recipientEmails, exportToSlides });
  };

  // Stats
  const draftCount = reports.filter((r: any) => r.status === "draft").length;
  const approvedCount = reports.filter((r: any) => r.status === "approved").length;
  const sentCount = reports.filter((r: any) => r.status === "sent").length;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Automated Report Builder</h1>
          <p className="text-muted-foreground text-sm mt-1">AI-powered operational reports with manager approval workflow</p>
        </div>
        <Button onClick={() => setShowGenerateDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />Generate Report
        </Button>
      </div>

      {/* Approval Pipeline Summary */}
      {(draftCount > 0 || approvedCount > 0) && (
        <div className="flex items-center gap-4 bg-muted/30 border border-border rounded-lg px-5 py-3">
          <AlertTriangle className="h-4 w-4 text-yellow-400 flex-shrink-0" />
          <div className="flex-1 flex items-center gap-6 text-sm">
            {draftCount > 0 && (
              <span className="text-yellow-400 font-medium">{draftCount} draft{draftCount !== 1 ? "s" : ""} awaiting review</span>
            )}
            {approvedCount > 0 && (
              <span className="text-emerald-400 font-medium">{approvedCount} approved &mdash; ready to send</span>
            )}
            <span className="text-muted-foreground">{sentCount} sent this period</span>
          </div>
        </div>
      )}

      {/* Case context banner */}
      {caseRefParam && (
        <div className="flex items-center gap-3 bg-blue-900/20 border border-blue-700/40 rounded-lg px-4 py-3">
          <FileText className="h-4 w-4 text-primary flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-primary text-sm font-medium">Generating report for case <span className="font-mono">{caseRefParam}</span></p>
            {caseTitleParam && <p className="text-primary/70 text-xs truncate">{caseTitleParam}</p>}
          </div>
        </div>
      )}

      {/* Report Type Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {REPORT_TYPES.map(({ key, label, icon: Icon, color, desc }) => {
          const count = reports.filter((r: any) => r.reportType === key).length;
          return (
            <Card key={key} className="bg-card border-border cursor-pointer hover:border-border transition-colors"
              onClick={() => setActiveTab(key)}>
              <CardContent className="p-4">
                <Icon className={`h-8 w-8 ${color} mb-2`} />
                <p className="text-foreground font-medium text-sm">{label}</p>
                <p className="text-muted-foreground text-xs mt-1">{desc}</p>
                <p className={`text-xs font-medium mt-2 ${color}`}>{count} report{count !== 1 ? "s" : ""}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Reports List */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="bg-muted">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="daily_brief">Daily</TabsTrigger>
              <TabsTrigger value="weekly_ops">Weekly</TabsTrigger>
              <TabsTrigger value="monthly_summary">Monthly</TabsTrigger>
              <TabsTrigger value="qbr_pack">QBR</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          {reports.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">No reports generated yet.</p>
              <p className="text-muted-foreground text-sm">Click "Generate Report" to create your first AI-powered report.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {reports.map((report: any) => {
                const statusCfg = STATUS_CONFIG[report.status] || STATUS_CONFIG.draft;
                const StatusIcon = statusCfg.icon;
                return (
                  <div key={report.id} className="flex items-center gap-4 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-foreground font-medium text-sm truncate">{report.title}</p>
                        {report.rejectionReason && report.status === "draft" && (
                          <Badge variant="outline" className="text-[10px] border-red-500/30 text-red-400 px-1.5">Revision needed</Badge>
                        )}
                      </div>
                      <p className="text-muted-foreground text-xs mt-0.5">
                        {report.periodStart} &rarr; {report.periodEnd} &middot; Generated by {report.generatedBy || "System"} &middot; {new Date(report.createdAt).toLocaleDateString()}
                        {report.approvedBy && <span className="text-emerald-400"> &middot; Approved by {report.approvedBy}</span>}
                      </p>
                    </div>

                    {/* Status Badge */}
                    <Badge className={`text-xs gap-1 ${statusCfg.bg}`}>
                      <StatusIcon className="h-3 w-3" />
                      {statusCfg.label}
                    </Badge>

                    {/* Action Buttons */}
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setViewReport(report)} title="View">
                        <Eye className="h-4 w-4" />
                      </Button>

                      {/* Draft: Approve, Reject, or Regenerate */}
                      {report.status === "draft" && (
                        <>
                          {report.rejectionReason && (
                            <Button variant="ghost" size="sm" className="text-amber-400 hover:text-amber-300"
                              onClick={() => regenerateMutation.mutate({ id: report.id })} title="Regenerate (address feedback)"
                              disabled={regenerateMutation.isPending}>
                              {regenerateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" className="text-emerald-400 hover:text-emerald-300"
                            onClick={() => approveMutation.mutate({ id: report.id })} title="Approve"
                            disabled={approveMutation.isPending}>
                            <CheckCircle className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" className="text-red-400 hover:text-red-300"
                            onClick={() => { setRejectDialogId(report.id); setRejectReason(""); }} title="Reject">
                            <XCircle className="h-4 w-4" />
                          </Button>
                        </>
                      )}

                      {/* Approved: Send */}
                      {report.status === "approved" && (
                        <Button variant="ghost" size="sm" className="text-blue-400 hover:text-blue-300"
                          onClick={() => sendMutation.mutate({ id: report.id })} title="Send to recipients"
                          disabled={sendMutation.isPending}>
                          <Send className="h-4 w-4" />
                        </Button>
                      )}

                      {/* Archive (not for already archived) */}
                      {report.status !== "archived" && (
                        <Button variant="ghost" size="sm" onClick={() => archiveMutation.mutate({ id: report.id })} title="Archive">
                          <Archive className="h-4 w-4" />
                        </Button>
                      )}

                      {/* Delete */}
                      <Button variant="ghost" size="sm" className="text-red-400 hover:text-red-300"
                        onClick={() => deleteMutation.mutate({ id: report.id })} title="Delete">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Generate Dialog */}
      <Dialog open={showGenerateDialog} onOpenChange={setShowGenerateDialog}>
        <DialogContent className="bg-card border-border max-w-lg">
          <DialogHeader><DialogTitle className="text-foreground">Generate Report</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-foreground">Report Type</Label>
              <Select value={generateType} onValueChange={setGenerateType}>
                <SelectTrigger className="bg-muted border-border text-foreground"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {REPORT_TYPES.map(t => <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {generateType === "daily_brief" && (
              <div>
                <Label className="text-foreground">Date</Label>
                <Input type="date" value={dailyDate} onChange={e => setDailyDate(e.target.value)} className="bg-muted border-border text-foreground" />
              </div>
            )}

            {generateType === "weekly_ops" && (
              <div>
                <Label className="text-foreground">Week Starting</Label>
                <Input type="date" value={weeklyWeekStart} onChange={e => setWeeklyWeekStart(e.target.value)} className="bg-muted border-border text-foreground" />
              </div>
            )}

            {generateType === "monthly_summary" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-foreground">Year</Label>
                  <Input type="number" value={monthlyYear} onChange={e => setMonthlyYear(+e.target.value)} className="bg-muted border-border text-foreground" />
                </div>
                <div>
                  <Label className="text-foreground">Month (1-12)</Label>
                  <Input type="number" min={1} max={12} value={monthlyMonth} onChange={e => setMonthlyMonth(+e.target.value)} className="bg-muted border-border text-foreground" />
                </div>
              </div>
            )}

            {generateType === "qbr_pack" && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-foreground">Year</Label>
                    <Input type="number" value={qbrYear} onChange={e => setQbrYear(+e.target.value)} className="bg-muted border-border text-foreground" />
                  </div>
                  <div>
                    <Label className="text-foreground">Quarter (1-4)</Label>
                    <Input type="number" min={1} max={4} value={qbrQuarter} onChange={e => setQbrQuarter(+e.target.value)} className="bg-muted border-border text-foreground" />
                  </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={exportToSlides} onChange={e => setExportToSlides(e.target.checked)} className="rounded border-border" />
                  <span className="text-sm text-foreground">Also export to Google Slides</span>
                  <span className="text-xs text-muted-foreground">(opens in new tab)</span>
                </label>
              </div>
            )}

            <div>
              <Label className="text-foreground">Recipient Emails (optional)</Label>
              <Input value={recipientEmails} onChange={e => setRecipientEmails(e.target.value)} placeholder="email1@example.com, email2@example.com" className="bg-muted border-border text-foreground" />
            </div>

            <div className="bg-muted/50 rounded-lg p-3 space-y-1">
              <p className="text-muted-foreground text-xs">
                <span className="text-yellow-400 font-medium">AI-powered:</span> This report is generated using live data from Cases, RAZOR Intelligence, Scorecard, SOP Reviews, Training, and Compliance modules. Generation may take 15-30 seconds.
              </p>
              <p className="text-muted-foreground text-xs">
                <span className="text-emerald-400 font-medium">Approval required:</span> Reports are saved as drafts and require manager/supervisor approval before they can be sent.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowGenerateDialog(false)} disabled={isGenerating}>Cancel</Button>
              <Button onClick={handleGenerate} disabled={isGenerating}>
                {isGenerating ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Generating...</> : "Generate Draft"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Report Dialog */}
      <Dialog open={!!viewReport} onOpenChange={() => setViewReport(null)}>
        <DialogContent className="bg-card border-border max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <DialogTitle className="text-foreground">{viewReport?.title}</DialogTitle>
              {viewReport && STATUS_CONFIG[viewReport.status] && (
                <Badge className={`text-xs ${STATUS_CONFIG[viewReport.status].bg}`}>
                  {STATUS_CONFIG[viewReport.status].label}
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground text-sm">{viewReport?.periodStart} &rarr; {viewReport?.periodEnd}</p>
            {viewReport?.approvedBy && (
              <p className="text-emerald-400 text-xs">Approved by {viewReport.approvedBy} {viewReport.approvedAt ? `on ${new Date(viewReport.approvedAt).toLocaleDateString()}` : ""}</p>
            )}
            {viewReport?.rejectionReason && viewReport?.status === "draft" && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-md px-3 py-2 mt-2">
                <p className="text-red-400 text-xs font-medium">Revision Notes:</p>
                <p className="text-red-300 text-xs mt-1">{viewReport.rejectionReason}</p>
              </div>
            )}
          </DialogHeader>
          <div className="prose max-w-none">
            {fullReport?.content ? (
              <Streamdown>{fullReport.content}</Streamdown>
            ) : (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />Loading report...
              </div>
            )}
          </div>
          {/* Action buttons in viewer */}
          {viewReport && (
            <div className="flex justify-end gap-2 pt-4 border-t border-border mt-4">
              {viewReport.status === "draft" && (
                <>
                  {viewReport.rejectionReason && (
                    <Button variant="outline" className="text-amber-400 border-amber-500/30"
                      onClick={() => { regenerateMutation.mutate({ id: viewReport.id }); setViewReport(null); }}
                      disabled={regenerateMutation.isPending}>
                      {regenerateMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
                      Regenerate
                    </Button>
                  )}
                  <Button variant="outline" className="text-red-400 border-red-500/30"
                    onClick={() => { setRejectDialogId(viewReport.id); setRejectReason(""); }}>
                    <XCircle className="h-4 w-4 mr-2" />Reject
                  </Button>
                  <Button className="bg-emerald-600 hover:bg-emerald-700"
                    onClick={() => { approveMutation.mutate({ id: viewReport.id }); setViewReport(null); }}
                    disabled={approveMutation.isPending}>
                    <CheckCircle className="h-4 w-4 mr-2" />Approve
                  </Button>
                </>
              )}
              {viewReport.status === "approved" && (
                <Button className="bg-blue-600 hover:bg-blue-700"
                  onClick={() => { sendMutation.mutate({ id: viewReport.id }); setViewReport(null); }}
                  disabled={sendMutation.isPending}>
                  <Send className="h-4 w-4 mr-2" />Send to Recipients
                </Button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={rejectDialogId !== null} onOpenChange={() => { setRejectDialogId(null); setRejectReason(""); }}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader>
            <DialogTitle className="text-foreground">Reject Report</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-muted-foreground text-sm">
              Provide feedback for the report author. The report will be returned to draft status for revision.
            </p>
            <div>
              <Label className="text-foreground">Rejection Notes (optional)</Label>
              <Textarea
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
                placeholder="Please revise the executive summary section..."
                className="bg-muted border-border text-foreground min-h-[100px]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => { setRejectDialogId(null); setRejectReason(""); }}>Cancel</Button>
              <Button variant="destructive"
                onClick={() => { if (rejectDialogId) rejectMutation.mutate({ id: rejectDialogId, reason: rejectReason || undefined }); }}
                disabled={rejectMutation.isPending}>
                {rejectMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <XCircle className="h-4 w-4 mr-2" />}
                Reject & Return to Draft
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
