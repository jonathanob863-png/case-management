import { useState, useEffect, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  Loader2, BarChart3, PieChart, Activity, ShieldCheck, Clock,
  AlertTriangle, CheckCircle2, XCircle, FileWarning, RefreshCw,
  Download, FileText, Printer, Shield, ScanSearch, CalendarClock, Settings, History
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Chart, registerables } from "chart.js";
import jsPDF from "jspdf";
import { STALE_STANDARD } from "../lib/queryConfig";

Chart.register(...registerables);

// ─── Chart Helper ─────────────────────────────────────────────────────────

function ChartCanvas({ id, config }: { id: string; config: any }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    chartRef.current?.destroy();
    chartRef.current = new Chart(canvasRef.current, { ...config });
    return () => { chartRef.current?.destroy(); };
  }, [config]);

  return (
    <div style={{ height: 260 }}>
      <canvas ref={canvasRef} id={id} />
    </div>
  );
}

// ─── Color Maps ───────────────────────────────────────────────────────────

const CLASSIFICATION_COLORS: Record<string, string> = {
  unclassified: "#6b7280", restricted: "#3b82f6", confidential: "#f59e0b",
  secret: "#ef4444", top_secret: "#dc2626",
};
const CATEGORY_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#06b6d4", "#84cc16"];
const LAWFUL_BASIS_COLORS: Record<string, string> = {
  consent: "#3b82f6", contract: "#10b981", legal_obligation: "#f59e0b",
  vital_interests: "#ef4444", public_task: "#8b5cf6", legitimate_interests: "#06b6d4",
  substantial_public_interest: "#ec4899",
};

// ─── Component ─────────────────────────────────────────────────────────────

export default function EvidenceAnalytics() {
  const { data, isLoading, refetch } = trpc.aiTimeline.getEvidenceAnalytics.useQuery(undefined, { staleTime: STALE_STANDARD });
  const purge = trpc.aiTimeline.purgeExpiredEvidence.useMutation({ onSuccess: () => refetch() });
  const generatePdf = trpc.aiTimeline.generateEvidencePdf.useMutation();
  const integrityCheck = trpc.aiTimeline.bulkIntegrityCheck.useMutation({
    onSuccess: (result) => {
      setIntegrityResult(result);
      refetch();
      if (result.failed > 0) {
        toast.error(`Tamper Detected: ${result.failed} item${result.failed > 1 ? "s" : ""} compromised`);
      } else {
        toast.success(`All ${result.passed} items passed integrity check`);
      }
    },
  });

  const [showPdfDialog, setShowPdfDialog] = useState(false);
  const [integrityResult, setIntegrityResult] = useState<any>(null);
  const [examinerName, setExaminerName] = useState("");
  const [examinerTitle, setExaminerTitle] = useState("");
  const [pdfData, setPdfData] = useState<any>(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [showScheduleConfig, setShowScheduleConfig] = useState(false);
  const [schedEnabled, setSchedEnabled] = useState(true);
  const [schedHour, setSchedHour] = useState("2");
  const [schedMinute, setSchedMinute] = useState("0");
  const [schedLoaded, setSchedLoaded] = useState(false);

  const scheduleConfigQuery = trpc.aiTimeline.getIntegrityCheckConfig.useQuery(undefined, { staleTime: STALE_STANDARD });
  const integrityRunsQuery = trpc.aiTimeline.getIntegrityCheckHistory.useQuery({ limit: 5 });

  const saveScheduleConfig = trpc.aiTimeline.saveIntegrityCheckConfig.useMutation({
    onSuccess: () => {
      toast.success("Integrity check schedule updated");
      scheduleConfigQuery.refetch();
    },
  });

  useEffect(() => {
    if (scheduleConfigQuery.data && !schedLoaded) {
      setSchedEnabled(scheduleConfigQuery.data.enabled);
      setSchedHour(String(scheduleConfigQuery.data.cronHour));
      setSchedMinute(String(scheduleConfigQuery.data.cronMinute));
      setSchedLoaded(true);
    }
  }, [scheduleConfigQuery.data, schedLoaded]);

  // ─── Integrity Check Export ─────────────────────────────────────────

  const exportIntegrityCSV = () => {
    const runs = integrityRunsQuery.data;
    if (!runs || runs.length === 0) { toast.error("No integrity check data to export"); return; }
    const headers = ["Run ID", "Run Type", "Total Checked", "Passed", "Failed", "Missing Hash", "Started At", "Completed At", "Tampered IDs"];
    const rows = runs.map((r: any) => [
      r.id, r.runType, r.totalChecked, r.passed, r.failed, r.missingHash,
      r.startedAt ? new Date(r.startedAt).toISOString() : "",
      r.completedAt ? new Date(r.completedAt).toISOString() : "",
      r.tamperedIds || ""
    ]);
    const csv = [headers.join(","), ...rows.map((r: any[]) => r.map((v: any) => `"${String(v).replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `integrity-check-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
    toast.success("CSV exported");
  };

  const exportIntegrityPDF = () => {
    const runs = integrityRunsQuery.data;
    if (!runs || runs.length === 0) { toast.error("No integrity check data to export"); return; }
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    let y = 15;
    const checkPage = (needed: number) => { if (y + needed > 275) { doc.addPage(); y = 15; } };

    doc.setFontSize(16); doc.setFont("helvetica", "bold");
    doc.text("EVIDENCE INTEGRITY CHECK AUDIT REPORT", pageW / 2, y, { align: "center" });
    y += 8; doc.setFontSize(9); doc.setFont("helvetica", "normal");
    doc.text(`Generated: ${new Date().toLocaleString()}`, pageW / 2, y, { align: "center" });
    y += 5; doc.text(`Total Runs: ${runs.length}`, pageW / 2, y, { align: "center" });
    y += 10; doc.setDrawColor(59, 130, 246); doc.setLineWidth(0.5); doc.line(15, y, pageW - 15, y); y += 8;

    for (const run of runs) {
      checkPage(35);
      const passed = run.failed === 0;
      doc.setFontSize(11); doc.setFont("helvetica", "bold");
      doc.setTextColor(passed ? 34 : 239, passed ? 197 : 68, passed ? 94 : 68);
      doc.text(passed ? "PASSED" : `FAILED (${run.failed} tampered)`, 15, y);
      doc.setTextColor(0, 0, 0); doc.setFont("helvetica", "normal"); doc.setFontSize(9);
      doc.text(`Run #${run.id} — ${run.runType}`, pageW - 15, y, { align: "right" });
      y += 5;
      doc.text(`Checked: ${run.totalChecked} | Passed: ${run.passed} | Failed: ${run.failed} | Missing Hash: ${run.missingHash}`, 15, y);
      y += 5;
      doc.text(`Started: ${run.startedAt ? new Date(run.startedAt).toLocaleString() : "N/A"} | Completed: ${run.completedAt ? new Date(run.completedAt).toLocaleString() : "In progress"}`, 15, y);
      y += 4;
      if (run.tamperedIds) { doc.text(`Tampered Evidence IDs: ${run.tamperedIds}`, 15, y); y += 4; }
      doc.setDrawColor(200, 200, 200); doc.line(15, y, pageW - 15, y); y += 6;
    }

    y += 5; checkPage(15);
    doc.setFontSize(8); doc.setTextColor(128, 128, 128);
    doc.text("This report is generated for compliance audit purposes. All integrity checks use SHA-256 hash verification.", pageW / 2, y, { align: "center" });

    doc.save(`integrity-audit-report-${new Date().toISOString().slice(0, 10)}.pdf`);
    toast.success("PDF audit report exported");
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-muted-foreground gap-4">
        <ShieldCheck className="w-16 h-16 opacity-30" />
        <p className="text-lg">No evidence data available yet</p>
        <p className="text-sm">Register evidence from the AI Timeline panel in Investigation Reports to see analytics here.</p>
      </div>
    );
  }

  const { statusCounts, classificationCounts, categoryCounts, lawfulBasisCounts, registrationsOverTime, retentionStats, integrityStats, recentAudit, approachingRetention } = data;

  const totalEvidence = Number(retentionStats.total) || 0;
  const expired = Number(retentionStats.expired) || 0;
  const expiringSoon = Number(retentionStats.expiringSoon) || 0;
  const compliant = Number(retentionStats.compliant) || 0;
  const integrityPassed = Number(integrityStats.passed) || 0;
  const integrityFailed = Number(integrityStats.failed) || 0;
  const complianceRate = totalEvidence > 0 ? Math.round(((compliant + Number(retentionStats.noRetention || 0)) / totalEvidence) * 100) : 100;

  // ─── PDF Export ─────────────────────────────────────────────────────────

  const handleGeneratePdf = async () => {
    setGeneratingPdf(true);
    try {
      const result = await generatePdf.mutateAsync({
        includeAuditTrail: true,
        examinerName: examinerName.trim() || undefined,
        examinerTitle: examinerTitle.trim() || undefined,
      });
      setPdfData(result);
    } catch (e) {
      console.error("PDF generation failed:", e);
    }
    setGeneratingPdf(false);
  };

  const downloadPdf = () => {
    if (!pdfData) return;
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    let y = 15;

    const addPage = () => { doc.addPage(); y = 15; };
    const checkPage = (needed: number) => { if (y + needed > 275) addPage(); };

    // Title page
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("EVIDENCE CHAIN OF CUSTODY REPORT", pageW / 2, y, { align: "center" });
    y += 10;
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Report ID: ${pdfData.reportId}`, pageW / 2, y, { align: "center" });
    y += 6;
    doc.text(`Generated: ${new Date(pdfData.generatedAt).toLocaleString()}`, pageW / 2, y, { align: "center" });
    y += 6;
    doc.text(`Examiner: ${pdfData.examiner} — ${pdfData.examinerTitle}`, pageW / 2, y, { align: "center" });
    y += 6;
    doc.text(`Total Evidence Items: ${pdfData.totalItems}`, pageW / 2, y, { align: "center" });
    y += 12;

    // Divider
    doc.setDrawColor(59, 130, 246);
    doc.setLineWidth(0.5);
    doc.line(15, y, pageW - 15, y);
    y += 10;

    // Evidence items
    for (const item of pdfData.evidence) {
      checkPage(60);
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text(`Evidence #${item.id} — ${item.caseRef}`, 15, y);
      y += 7;

      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      const fields = [
        `Source: ${item.sourceType}`,
        `Camera: ${item.cameraName || "N/A"}`,
        `Location: ${item.location || "N/A"}`,
        `Timestamp: ${item.timestamp}`,
        `Classification: ${(item.classification || "unclassified").toUpperCase()}`,
        `GDPR Lawful Basis: ${(item.gdprLawfulBasis || "N/A").replace(/_/g, " ")}`,
        `Retention: ${item.retentionDays ? `${item.retentionDays} days` : "No limit"}`,
        `Status: ${item.status}`,
        `Registered By: ${item.registeredBy}`,
        `Registered At: ${new Date(item.registeredAt).toLocaleString()}`,
      ];
      for (const f of fields) {
        checkPage(5);
        doc.text(f, 20, y);
        y += 4.5;
      }

      // Description
      if (item.description) {
        checkPage(10);
        y += 2;
        doc.setFont("helvetica", "bold");
        doc.text("Description:", 20, y);
        y += 4.5;
        doc.setFont("helvetica", "normal");
        const lines = doc.splitTextToSize(item.description, pageW - 40);
        for (const line of lines) {
          checkPage(5);
          doc.text(line, 20, y);
          y += 4.5;
        }
      }

      // Integrity verification
      checkPage(10);
      y += 2;
      doc.setFont("helvetica", "bold");
      doc.text("Integrity Verification:", 20, y);
      y += 4.5;
      doc.setFont("helvetica", "normal");
      const integ = item.integrity;
      doc.text(`Status: ${integ.verified ? "VERIFIED — Hash matches" : "TAMPERED — Hash mismatch detected"}`, 20, y);
      y += 4.5;
      doc.text(`SHA-256 (stored): ${integ.storedHash.substring(0, 32)}...`, 20, y);
      y += 4.5;
      doc.text(`SHA-256 (current): ${integ.currentHash.substring(0, 32)}...`, 20, y);
      y += 4.5;

      // Audit trail
      if (item.auditTrail && item.auditTrail.length > 0) {
        checkPage(10);
        y += 2;
        doc.setFont("helvetica", "bold");
        doc.text("Chain of Custody Audit Trail:", 20, y);
        y += 5;
        doc.setFont("helvetica", "normal");
        for (const entry of item.auditTrail) {
          checkPage(5);
          doc.text(
            `${new Date(entry.createdAt).toLocaleString()} — ${entry.action} by ${entry.actorName}${entry.details ? ` (${entry.details})` : ""}`,
            25, y
          );
          y += 4.5;
        }
      }

      // Separator
      checkPage(8);
      y += 4;
      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.2);
      doc.line(15, y, pageW - 15, y);
      y += 8;
    }

    // Footer on last page
    checkPage(20);
    y += 5;
    doc.setDrawColor(59, 130, 246);
    doc.setLineWidth(0.5);
    doc.line(15, y, pageW - 15, y);
    y += 8;
    doc.setFontSize(8);
    doc.setFont("helvetica", "italic");
    doc.text("This report was generated by TriveraCore Evidence Chain Management System.", pageW / 2, y, { align: "center" });
    y += 4;
    doc.text("All SHA-256 hashes are computed at time of registration and verified at time of export.", pageW / 2, y, { align: "center" });
    y += 4;
    doc.text("This document is intended for use as a court-ready evidence custody report.", pageW / 2, y, { align: "center" });

    doc.save(`evidence-chain-${pdfData.reportId}.pdf`);
  };

  // ─── Chart Configs ───────────────────────────────────────────────────────

  const classificationConfig = {
    type: "doughnut" as const,
    data: {
      labels: classificationCounts.map((c: any) => c.classification),
      datasets: [{
        data: classificationCounts.map((c: any) => Number(c.count)),
        backgroundColor: classificationCounts.map((c: any) => CLASSIFICATION_COLORS[c.classification] || "#6b7280"),
        borderWidth: 0,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: "bottom" as const, labels: { color: "#9ca3af", font: { size: 11 } } } },
    },
  };

  const categoryConfig = {
    type: "bar" as const,
    data: {
      labels: categoryCounts.map((c: any) => c.category?.replace(/_/g, " ") || "Unknown"),
      datasets: [{
        label: "Evidence Items",
        data: categoryCounts.map((c: any) => Number(c.count)),
        backgroundColor: categoryCounts.map((_: any, i: number) => CATEGORY_COLORS[i % CATEGORY_COLORS.length]),
        borderRadius: 4,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false, indexAxis: "y" as const,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: "rgba(255,255,255,0.05)" }, ticks: { color: "#9ca3af" } },
        y: { grid: { display: false }, ticks: { color: "#9ca3af", font: { size: 10 } } },
      },
    },
  };

  const timelineConfig = {
    type: "line" as const,
    data: {
      labels: registrationsOverTime.map((r: any) => {
        const d = new Date(r.date);
        return `${d.getMonth() + 1}/${d.getDate()}`;
      }),
      datasets: [{
        label: "Registrations",
        data: registrationsOverTime.map((r: any) => Number(r.count)),
        borderColor: "#3b82f6",
        backgroundColor: "rgba(59,130,246,0.1)",
        fill: true, tension: 0.4, pointRadius: 3,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: "rgba(255,255,255,0.05)" }, ticks: { color: "#9ca3af" } },
        y: { grid: { color: "rgba(255,255,255,0.05)" }, ticks: { color: "#9ca3af" }, beginAtZero: true },
      },
    },
  };

  const lawfulBasisConfig = {
    type: "doughnut" as const,
    data: {
      labels: lawfulBasisCounts.map((l: any) => (l.gdprLawfulBasis || "Unknown").replace(/_/g, " ")),
      datasets: [{
        data: lawfulBasisCounts.map((l: any) => Number(l.count)),
        backgroundColor: lawfulBasisCounts.map((l: any) => LAWFUL_BASIS_COLORS[l.gdprLawfulBasis] || "#6b7280"),
        borderWidth: 0,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: "bottom" as const, labels: { color: "#9ca3af", font: { size: 11 } } } },
    },
  };

  const retentionGaugeConfig = {
    type: "doughnut" as const,
    data: {
      labels: ["Compliant", "Expiring Soon", "Expired", "No Retention Set"],
      datasets: [{
        data: [compliant, expiringSoon, expired, Number(retentionStats.noRetention) || 0],
        backgroundColor: ["#10b981", "#f59e0b", "#ef4444", "#6b7280"],
        borderWidth: 0,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: "bottom" as const, labels: { color: "#9ca3af", font: { size: 11 } } } },
    },
  };

  return (
    <div className="space-y-6 p-6 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="w-7 h-7 text-blue-400" />
            Evidence Chain Analytics
          </h1>
          <p className="text-muted-foreground mt-1">
            Real-time analytics across all registered evidence items, integrity checks, and GDPR compliance status.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => integrityCheck.mutate()}
            disabled={integrityCheck.isPending}
            className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
          >
            {integrityCheck.isPending ? (
              <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Checking...</>
            ) : (
              <><ScanSearch className="w-4 h-4 mr-1" /> Run Integrity Check</>
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowScheduleConfig(!showScheduleConfig)}
            className="border-blue-500/30 text-blue-400 hover:bg-blue-500/10"
          >
            <CalendarClock className="w-4 h-4 mr-1" /> Schedule
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowPdfDialog(true)}>
            <FileText className="w-4 h-4 mr-1" /> Export PDF Report
          </Button>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4 mr-1" /> Refresh
          </Button>
          {expired > 0 && (
            <Button variant="destructive" size="sm" onClick={() => purge.mutate()} disabled={purge.isPending}>
              {purge.isPending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <FileWarning className="w-4 h-4 mr-1" />}
              Purge {expired} Expired
            </Button>
          )}
        </div>
      </div>

      {/* Tamper Alert Banner */}
      {integrityResult && integrityResult.failed > 0 && (
        <div className="border-2 border-red-500/40 bg-red-500/10 rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="font-bold text-red-400 text-sm">Evidence Tamper Detected</div>
            <div className="text-sm text-muted-foreground mt-1">
              {integrityResult.failed} of {integrityResult.total} evidence items failed SHA-256 integrity verification.
              Tampered items have been flagged and the case manager has been notified.
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              {integrityResult.tamperedIds.slice(0, 10).map((id: number) => (
                <Badge key={id} variant="destructive" className="text-xs">Evidence #{id}</Badge>
              ))}
              {integrityResult.tamperedIds.length > 10 && (
                <Badge variant="secondary" className="text-xs">+{integrityResult.tamperedIds.length - 10} more</Badge>
              )}
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setIntegrityResult(null)} className="text-muted-foreground">
            <XCircle className="w-4 h-4" />
          </Button>
        </div>
      )}

      {/* Integrity Check Success Banner */}
      {integrityResult && integrityResult.failed === 0 && (
        <div className="border border-green-500/30 bg-green-500/10 rounded-lg p-4 flex items-center gap-3">
          <CheckCircle2 className="w-6 h-6 text-green-400 shrink-0" />
          <div className="flex-1">
            <div className="font-bold text-green-400 text-sm">Integrity Check Passed</div>
            <div className="text-sm text-muted-foreground">
              All {integrityResult.passed} evidence items verified successfully.
              {integrityResult.missingHash > 0 && ` (${integrityResult.missingHash} items have no stored hash)`}
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setIntegrityResult(null)} className="text-muted-foreground">
            <XCircle className="w-4 h-4" />
          </Button>
        </div>
      )}

      {/* Schedule Config Panel */}
      {showScheduleConfig && (
        <Card className="bg-card/50 border-blue-500/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-blue-400" />
              Automated Daily Integrity Check
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Enable Daily Scan</label>
                  <Button
                    variant={schedEnabled ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSchedEnabled(!schedEnabled)}
                    className={schedEnabled ? "bg-green-600 hover:bg-green-700" : ""}
                  >
                    {schedEnabled ? "Enabled" : "Disabled"}
                  </Button>
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Run Time (UTC)</label>
                  <div className="flex items-center gap-2">
                    <Select value={schedHour} onValueChange={setSchedHour}>
                      <SelectTrigger className="w-20"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 24 }, (_, i) => (
                          <SelectItem key={i} value={String(i)}>{String(i).padStart(2, "0")}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <span className="text-muted-foreground">:</span>
                    <Select value={schedMinute} onValueChange={setSchedMinute}>
                      <SelectTrigger className="w-20"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {[0, 15, 30, 45].map((m) => (
                          <SelectItem key={m} value={String(m)}>{String(m).padStart(2, "0")}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <span className="text-xs text-muted-foreground">UTC</span>
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={() => saveScheduleConfig.mutate({
                    enabled: schedEnabled,
                    cronHour: parseInt(schedHour),
                    cronMinute: parseInt(schedMinute),
                  })}
                  disabled={saveScheduleConfig.isPending}
                >
                  {saveScheduleConfig.isPending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Settings className="w-4 h-4 mr-1" />}
                  Save Schedule
                </Button>
                <p className="text-xs text-muted-foreground">
                  The daily scan re-hashes all evidence items and sends a summary report to the owner.
                  Results are stored in the check history.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <History className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm font-medium flex-1">Recent Check History</span>
                  <div className="flex gap-1">
                    <Button variant="outline" size="sm" className="h-6 text-[10px] px-2" onClick={exportIntegrityCSV} title="Export as CSV">
                      <Download className="w-3 h-3 mr-1" /> CSV
                    </Button>
                    <Button variant="outline" size="sm" className="h-6 text-[10px] px-2" onClick={exportIntegrityPDF} title="Export as PDF">
                      <FileText className="w-3 h-3 mr-1" /> PDF
                    </Button>
                  </div>
                </div>
                {integrityRunsQuery.isLoading ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                  </div>
                ) : !integrityRunsQuery.data || integrityRunsQuery.data.length === 0 ? (
                  <div className="text-xs text-muted-foreground text-center py-4">
                    No integrity checks have been run yet.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {integrityRunsQuery.data.map((run: any) => (
                      <div key={run.id} className={`border rounded-lg p-2 text-xs ${
                        run.failed > 0 ? "border-red-500/30 bg-red-500/5" : "border-green-500/30 bg-green-500/5"
                      }`}>
                        <div className="flex items-center justify-between">
                          <span className="font-medium">
                            {run.failed > 0 ? (
                              <span className="text-red-400">Failed ({run.failed} tampered)</span>
                            ) : (
                              <span className="text-green-400">All Passed</span>
                            )}
                          </span>
                          <Badge variant="outline" className="text-[10px]">{run.runType}</Badge>
                        </div>
                        <div className="text-muted-foreground mt-1 flex items-center gap-3">
                          <span>{run.totalChecked} checked</span>
                          <span>{run.passed} passed</span>
                          {run.missingHash > 0 && <span>{run.missingHash} no hash</span>}
                          <span className="ml-auto">{run.completedAt ? new Date(run.completedAt).toLocaleString() : "In progress"}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4 pb-3 px-4 text-center">
            <div className="text-3xl font-bold text-blue-400">{totalEvidence}</div>
            <div className="text-xs text-muted-foreground mt-1">Total Evidence</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4 pb-3 px-4 text-center">
            <div className="text-3xl font-bold text-green-400">{complianceRate}%</div>
            <div className="text-xs text-muted-foreground mt-1">Retention Compliance</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4 pb-3 px-4 text-center">
            <div className="text-3xl font-bold text-amber-400">{expiringSoon}</div>
            <div className="text-xs text-muted-foreground mt-1">Expiring Soon</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4 pb-3 px-4 text-center">
            <div className="text-3xl font-bold text-red-400">{expired}</div>
            <div className="text-xs text-muted-foreground mt-1">Past Retention</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4 pb-3 px-4 text-center">
            <div className="text-3xl font-bold text-green-400">{integrityPassed}</div>
            <div className="text-xs text-muted-foreground mt-1">Integrity Passed</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4 pb-3 px-4 text-center">
            <div className="text-3xl font-bold text-red-400">{integrityFailed}</div>
            <div className="text-xs text-muted-foreground mt-1">Integrity Failed</div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <PieChart className="w-4 h-4 text-blue-400" /> By Classification
            </CardTitle>
          </CardHeader>
          <CardContent>
            {classificationCounts.length > 0 ? (
              <ChartCanvas id="classification-chart" config={classificationConfig} />
            ) : (
              <div className="h-[260px] flex items-center justify-center text-muted-foreground text-sm">No data</div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-green-400" /> By Category
            </CardTitle>
          </CardHeader>
          <CardContent>
            {categoryCounts.length > 0 ? (
              <ChartCanvas id="category-chart" config={categoryConfig} />
            ) : (
              <div className="h-[260px] flex items-center justify-center text-muted-foreground text-sm">No data</div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Activity className="w-4 h-4 text-purple-400" /> Registrations (30d)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {registrationsOverTime.length > 0 ? (
              <ChartCanvas id="timeline-chart" config={timelineConfig} />
            ) : (
              <div className="h-[260px] flex items-center justify-center text-muted-foreground text-sm">No data</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-green-400" /> GDPR Lawful Basis Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {lawfulBasisCounts.length > 0 ? (
              <ChartCanvas id="lawful-basis-chart" config={lawfulBasisConfig} />
            ) : (
              <div className="h-[260px] flex items-center justify-center text-muted-foreground text-sm">No evidence with lawful basis recorded</div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-400" /> Retention Compliance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ChartCanvas id="retention-chart" config={retentionGaugeConfig} />
          </CardContent>
        </Card>
      </div>

      {/* Approaching Retention + Recent Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" /> Approaching Retention Deadline
            </CardTitle>
          </CardHeader>
          <CardContent>
            {approachingRetention.length > 0 ? (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {approachingRetention.map((item: any) => {
                  const daysLeft = Math.ceil((new Date(item.retentionExpiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                  return (
                    <div key={item.id} className="flex items-center justify-between p-2 rounded bg-background/50 border border-border/30">
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{item.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {item.category} · {item.classification} · by {item.registeredByName}
                        </div>
                      </div>
                      <Badge variant={daysLeft <= 7 ? "destructive" : "secondary"} className="ml-2 shrink-0">
                        {daysLeft}d left
                      </Badge>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">
                <CheckCircle2 className="w-5 h-5 mr-2 text-green-400" /> No items approaching retention deadline
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-400" /> Recent Audit Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {recentAudit.length > 0 ? (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {recentAudit.map((entry: any, i: number) => (
                  <div key={i} className="flex items-start gap-2 p-2 rounded bg-background/50 border border-border/30">
                    <div className="mt-0.5">
                      {entry.action === "registered" && <ShieldCheck className="w-4 h-4 text-blue-400" />}
                      {entry.action === "verified" && (entry.details?.includes("TAMPERED") ? <XCircle className="w-4 h-4 text-red-400" /> : <CheckCircle2 className="w-4 h-4 text-green-400" />)}
                      {entry.action === "purged" && <FileWarning className="w-4 h-4 text-amber-400" />}
                      {entry.action === "exported" && <Download className="w-4 h-4 text-blue-400" />}
                      {!["registered", "verified", "purged", "exported"].includes(entry.action) && <Activity className="w-4 h-4 text-muted-foreground" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm">
                        <span className="font-medium">{entry.actorName}</span>
                        <span className="text-muted-foreground"> · {entry.action}</span>
                      </div>
                      {entry.details && <div className="text-xs text-muted-foreground truncate">{entry.details}</div>}
                    </div>
                    <div className="text-xs text-muted-foreground shrink-0">
                      {new Date(entry.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">
                No audit activity recorded yet
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* PDF Export Dialog */}
      <Dialog open={showPdfDialog} onOpenChange={setShowPdfDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-blue-400" />
              Generate Court-Ready Evidence PDF
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              This will generate a comprehensive chain-of-custody report with SHA-256 hash verification stamps for all registered evidence items.
            </p>
            <div>
              <label className="text-sm font-medium">Examiner Name</label>
              <Input
                value={examinerName}
                onChange={(e) => setExaminerName(e.target.value)}
                placeholder="e.g., John Smith"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Examiner Title</label>
              <Input
                value={examinerTitle}
                onChange={(e) => setExaminerTitle(e.target.value)}
                placeholder="e.g., Digital Forensics Examiner"
                className="mt-1"
              />
            </div>
            {pdfData && (
              <Card className="bg-green-500/10 border-green-500/30">
                <CardContent className="pt-4 pb-3">
                  <div className="flex items-center gap-2 text-green-400 text-sm font-medium">
                    <CheckCircle2 className="w-4 h-4" />
                    Report Generated: {pdfData.reportId}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {pdfData.totalItems} evidence items · {new Date(pdfData.generatedAt).toLocaleString()}
                  </div>
                  <Button size="sm" className="mt-3 w-full" onClick={downloadPdf}>
                    <Download className="w-4 h-4 mr-1" /> Download PDF
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowPdfDialog(false); setPdfData(null); }}>
              Close
            </Button>
            <Button onClick={handleGeneratePdf} disabled={generatingPdf}>
              {generatingPdf ? (
                <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Generating...</>
              ) : (
                <><Printer className="w-4 h-4 mr-1" /> Generate Report</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
