import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import {
  Loader2, FileText, Plus, Eye, Download, AlertTriangle,
  Shield, Clock, User, ChevronRight
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-red-500/10 text-red-400 border-red-500/30",
  high: "bg-orange-500/10 text-orange-400 border-orange-500/30",
  medium: "bg-amber-500/10 text-amber-400 border-amber-500/30",
  low: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
};

export default function ThreatReports() {
  const [showGenerate, setShowGenerate] = useState(false);
  const [viewReport, setViewReport] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [format, setFormat] = useState<"executive" | "technical" | "full">("full");
  const [selectedIocs, setSelectedIocs] = useState<number[]>([]);
  const [includeEnrichment, setIncludeEnrichment] = useState(true);
  const [includeRecs, setIncludeRecs] = useState(true);

  const { data: reports, isLoading, refetch } = trpc.securityInvestigator.threatReportList.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: iocHistory } = trpc.securityInvestigator.iocGetHistory.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: reportDetail, isLoading: loadingDetail } = trpc.securityInvestigator.threatReportGet.useQuery(
    { reportId: viewReport! }, { staleTime: STALE_STANDARD, enabled: !!viewReport });

  const generateMut = trpc.securityInvestigator.threatReportGenerate.useMutation({
    onSuccess: (d) => {
      toast.success(`Report generated: ${d.title}`);
      setShowGenerate(false);
      setViewReport(d.reportId);
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const items = reports ?? [];
  const iocs = (iocHistory ?? []) as any[];

  const toggleIoc = (id: number) => {
    setSelectedIocs(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const handleDownload = (content: string, reportTitle: string) => {
    const blob = new Blob([content], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${reportTitle.replace(/[^a-zA-Z0-9]/g, "_")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Threat Intelligence Reports</h1>
          <p className="text-muted-foreground mt-1">Generate automated threat reports from IoC lookup results using AI analysis</p>
        </div>
        <Button onClick={() => setShowGenerate(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Generate Report
        </Button>
      </div>

      {/* Report List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-medium mb-1">No reports generated yet</h3>
            <p className="text-sm text-muted-foreground mb-4">Run some IoC lookups first, then generate a threat report from the results</p>
            <Button onClick={() => setShowGenerate(true)} variant="outline" className="gap-2"><Plus className="h-4 w-4" /> Generate Your First Report</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((report: any) => {
            const sevColor = SEVERITY_COLORS[report.severity] ?? SEVERITY_COLORS.medium;
            return (
              <Card key={report.id} className="cursor-pointer hover:bg-accent/5 transition-colors" onClick={() => setViewReport(report.reportId)}>
                <CardContent className="py-4 px-5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1">
                        <FileText className="h-4 w-4 text-blue-400 shrink-0" />
                        <h3 className="font-semibold truncate">{report.title}</h3>
                        <Badge variant="outline" className={`text-[10px] ${sevColor}`}>{report.severity}</Badge>
                        <Badge variant="outline" className="text-[10px]">{report.format}</Badge>
                      </div>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground ml-7">
                        <span className="flex items-center gap-1"><Shield className="h-3 w-3" /> {report.iocCount} IoCs</span>
                        <span className="flex items-center gap-1"><User className="h-3 w-3" /> {report.generatedBy}</span>
                        <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {new Date(Number(report.createdAt)).toLocaleString()}</span>
                        <span className="font-mono text-[10px] text-muted-foreground/50">{report.reportId}</span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Generate Dialog */}
      <Dialog open={showGenerate} onOpenChange={setShowGenerate}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Generate Threat Report</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Report Title</label>
              <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g., Weekly Threat Intelligence Summary — April 2026" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Report Format</label>
                <Select value={format} onValueChange={v => setFormat(v as any)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="executive">Executive Summary</SelectItem>
                    <SelectItem value="technical">Technical Report</SelectItem>
                    <SelectItem value="full">Full Report</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2 pt-5">
                <div className="flex items-center gap-2">
                  <Checkbox checked={includeEnrichment} onCheckedChange={v => setIncludeEnrichment(!!v)} id="enrich" />
                  <label htmlFor="enrich" className="text-sm">Include enrichment data</label>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox checked={includeRecs} onCheckedChange={v => setIncludeRecs(!!v)} id="recs" />
                  <label htmlFor="recs" className="text-sm">Include recommendations</label>
                </div>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Select IoC Lookups ({selectedIocs.length} selected)</label>
              {iocs.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No IoC lookups found. Run some lookups first.</p>
              ) : (
                <div className="max-h-48 overflow-y-auto border rounded-lg divide-y">
                  {iocs.slice(0, 50).map((ioc: any) => (
                    <div key={ioc.id} className="flex items-center gap-3 px-3 py-2 hover:bg-accent/5 cursor-pointer" role="button" tabIndex={0} onClick={() => toggleIoc(ioc.id)}>
                      <Checkbox checked={selectedIocs.includes(ioc.id)} />
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-mono truncate block">{ioc.indicator}</span>
                      </div>
                      <Badge variant="outline" className="text-[10px]">{ioc.indicatorType}</Badge>
                      <Badge variant="outline" className={`text-[10px] ${
                        ioc.verdict === "malicious" ? "text-red-400" : ioc.verdict === "suspicious" ? "text-amber-400" : "text-emerald-400"
                      }`}>{ioc.verdict}</Badge>
                    </div>
                  ))}
                </div>
              )}
              {iocs.length > 0 && (
                <div className="flex gap-2 mt-2">
                  <Button variant="outline" size="sm" onClick={() => setSelectedIocs(iocs.slice(0, 50).map((i: any) => i.id))}>Select All</Button>
                  <Button variant="outline" size="sm" onClick={() => setSelectedIocs([])}>Clear</Button>
                  <Button variant="outline" size="sm" onClick={() => setSelectedIocs(iocs.filter((i: any) => i.verdict === "malicious" || i.verdict === "suspicious").slice(0, 50).map((i: any) => i.id))}>
                    <AlertTriangle className="h-3 w-3 mr-1" /> Select Threats Only
                  </Button>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowGenerate(false)}>Cancel</Button>
            <Button
              onClick={() => generateMut.mutate({ title, iocIds: selectedIocs, includeEnrichment, includeRecommendations: includeRecs, format })}
              disabled={!title || selectedIocs.length === 0 || generateMut.isPending}
            >
              {generateMut.isPending ? <><Loader2 className="h-4 w-4 animate-spin mr-1" /> Generating...</> : "Generate Report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Report Dialog */}
      <Dialog open={!!viewReport} onOpenChange={() => setViewReport(null)}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-400" />
              {reportDetail?.title ?? "Loading..."}
            </DialogTitle>
          </DialogHeader>
          {loadingDetail ? (
            <div className="flex items-center justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
          ) : reportDetail ? (
            <div>
              <div className="flex items-center gap-3 mb-4 text-xs text-muted-foreground">
                <Badge variant="outline">{reportDetail.format}</Badge>
                <span>{reportDetail.iocCount} IoCs analysed</span>
                <span>Generated by {reportDetail.generatedBy}</span>
                <span>{new Date(Number(reportDetail.createdAt)).toLocaleString()}</span>
              </div>
              <div className="prose prose-invert max-w-none text-sm">
                <Streamdown>{reportDetail.content}</Streamdown>
              </div>
              <div className="flex gap-2 mt-6 pt-4 border-t">
                <Button variant="outline" size="sm" onClick={() => handleDownload(reportDetail.content, reportDetail.title)} className="gap-1">
                  <Download className="h-3 w-3" /> Download Markdown
                </Button>
                <Button variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(reportDetail.content); toast.success("Report copied to clipboard"); }}>
                  Copy to Clipboard
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
