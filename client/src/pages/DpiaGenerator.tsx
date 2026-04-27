import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  Loader2, FileText, Shield, AlertTriangle, CheckCircle2, Download, ChevronDown,
  ChevronRight, Clock, Scale, Users, Eye, Send, XCircle, UserCheck, Gavel,
  Building2, ArrowRight, MessageSquare, Camera, UserCog, Fingerprint, Globe, LayoutTemplate,
  Plus, Pencil, Trash2, History, RotateCcw, ArrowLeftRight
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

// ─── Types ─────────────────────────────────────────────────────────────────

interface ApprovalStep {
  id: number;
  dpiaId: string;
  stage: string;
  stepOrder: number;
  stepName: string;
  reviewerRole: string;
  reviewerName: string | null;
  status: string;
  comments: string | null;
  decidedAt: string | null;
  notifiedAt: string | null;
  createdAt: string;
}

// ─── Constants ─────────────────────────────────────────────────────────────

const SEVERITY_COLORS: Record<string, string> = {
  high: "text-red-400 bg-red-400/10 border-red-400/30",
  medium: "text-amber-400 bg-amber-400/10 border-amber-400/30",
  low: "text-green-400 bg-green-400/10 border-green-400/30",
};

const STATUS_COLORS: Record<string, string> = {
  implemented: "text-green-400 bg-green-400/10",
  "in progress": "text-amber-400 bg-amber-400/10",
  planned: "text-blue-400 bg-blue-400/10",
  recommended: "text-purple-400 bg-purple-400/10",
};

const STEP_STATUS_STYLES: Record<string, string> = {
  pending: "border-muted-foreground/30 bg-muted/10",
  in_review: "border-blue-400/30 bg-blue-400/10",
  approved: "border-green-400/30 bg-green-400/10",
  rejected: "border-red-400/30 bg-red-400/10",
  returned: "border-amber-400/30 bg-amber-400/10",
};

const STEP_ICONS: Record<string, React.ReactNode> = {
  dpo_review: <UserCheck className="w-5 h-5 text-purple-400" />,
  legal_review: <Gavel className="w-5 h-5 text-blue-400" />,
  management_approval: <Building2 className="w-5 h-5 text-green-400" />,
};

// ─── Component ─────────────────────────────────────────────────────────────

export default function DpiaGenerator() {
  const [projectName, setProjectName] = useState("");
  const [processingDescription, setProcessingDescription] = useState("");
  const [dataControllerName, setDataControllerName] = useState("");
  const [dpoName, setDpoName] = useState("");
  const [dpoEmail, setDpoEmail] = useState("");
  const [report, setReport] = useState<any>(null);
  const [expandedRisks, setExpandedRisks] = useState<Set<number>>(new Set());
  const [expandedMeasures, setExpandedMeasures] = useState<Set<number>>(new Set());
  const [showApprovalPanel, setShowApprovalPanel] = useState(false);
  const [reviewDialog, setReviewDialog] = useState<{ step: ApprovalStep; action: string } | null>(null);
  const [reviewComments, setReviewComments] = useState("");
  const [showTemplates, setShowTemplates] = useState(false);
  const [showTemplateEditor, setShowTemplateEditor] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  const [tplName, setTplName] = useState("");
  const [tplIcon, setTplIcon] = useState("shield");
  const [tplRiskLevel, setTplRiskLevel] = useState<"high" | "medium" | "low">("medium");
  const [tplProjectName, setTplProjectName] = useState("");
  const [tplProcessingDesc, setTplProcessingDesc] = useState("");
  const [tplControllerName, setTplControllerName] = useState("");
  const [tplDpoName, setTplDpoName] = useState("");
  const [tplDpoEmail, setTplDpoEmail] = useState("");
  const [tplDescription, setTplDescription] = useState("");
  const [showVersionHistory, setShowVersionHistory] = useState<number | null>(null);
  const [diffSelection, setDiffSelection] = useState<{ templateId: number; versionIdA: number | null; versionIdB: number | null }>({ templateId: 0, versionIdA: null, versionIdB: null });
  const [showDiffViewer, setShowDiffViewer] = useState(false);

  const templatesQuery = trpc.aiTimeline.getDpiaTemplates.useQuery(undefined, { staleTime: STALE_STANDARD });

  const versionHistoryQuery = trpc.aiTimeline.getTemplateVersions.useQuery(
    { templateId: showVersionHistory! }, { staleTime: STALE_STANDARD, enabled: showVersionHistory !== null });

  const diffQuery = trpc.aiTimeline.compareTemplateVersions.useQuery(
    { templateId: diffSelection.templateId, versionIdA: diffSelection.versionIdA!, versionIdB: diffSelection.versionIdB! }, { staleTime: STALE_STANDARD, enabled: showDiffViewer && diffSelection.versionIdA !== null && diffSelection.versionIdB !== null });

  const restoreVersionMut = trpc.aiTimeline.restoreTemplateVersion.useMutation({
    onSuccess: (data) => {
      toast.success(`Restored to version ${data.restoredVersion}`);
      customTemplatesQuery.refetch();
      versionHistoryQuery.refetch();
    },
    onError: () => toast.error("Failed to restore version"),
  });
  const customTemplatesQuery = trpc.aiTimeline.listCustomDpiaTemplates.useQuery(undefined, { staleTime: STALE_STANDARD });

  const createTemplateMut = trpc.aiTimeline.createDpiaTemplate.useMutation({
    onSuccess: () => {
      toast.success("Custom template created");
      customTemplatesQuery.refetch();
      resetTemplateForm();
      setShowTemplateEditor(false);
    },
  });

  const updateTemplateMut = trpc.aiTimeline.updateDpiaTemplate.useMutation({
    onSuccess: () => {
      toast.success("Template updated");
      customTemplatesQuery.refetch();
      resetTemplateForm();
      setShowTemplateEditor(false);
    },
  });

  const deleteTemplateMut = trpc.aiTimeline.deleteDpiaTemplate.useMutation({
    onSuccess: () => {
      toast.success("Template deleted");
      customTemplatesQuery.refetch();
    },
  });

  const resetTemplateForm = () => {
    setEditingTemplate(null);
    setTplName(""); setTplIcon("shield"); setTplRiskLevel("medium");
    setTplProjectName(""); setTplProcessingDesc("");
    setTplControllerName(""); setTplDpoName(""); setTplDpoEmail(""); setTplDescription("");
  };

  const openEditTemplate = (tpl: any) => {
    setEditingTemplate(tpl);
    setTplName(tpl.name || ""); setTplIcon(tpl.icon || "shield"); setTplRiskLevel(tpl.riskLevel || "medium");
    setTplProjectName(tpl.projectName || ""); setTplProcessingDesc(tpl.processingDescription || "");
    setTplControllerName(tpl.dataControllerName || ""); setTplDpoName(tpl.dpoName || "");
    setTplDpoEmail(tpl.dpoEmail || ""); setTplDescription(tpl.description || "");
    setShowTemplateEditor(true);
  };

  const handleSaveTemplate = () => {
    const payload = {
      name: tplName, icon: tplIcon, riskLevel: tplRiskLevel,
      projectName: tplProjectName, processingDescription: tplProcessingDesc,
      dataControllerName: tplControllerName, dpoName: tplDpoName,
      dpoEmail: tplDpoEmail, description: tplDescription,
    };
    if (editingTemplate?.id) {
      updateTemplateMut.mutate({ id: editingTemplate.id, ...payload });
    } else {
      createTemplateMut.mutate(payload);
    }
  };

  const TEMPLATE_ICONS: Record<string, React.ReactNode> = {
    camera: <Camera className="w-5 h-5 text-blue-400" />,
    "user-check": <UserCog className="w-5 h-5 text-purple-400" />,
    fingerprint: <Fingerprint className="w-5 h-5 text-red-400" />,
    users: <Users className="w-5 h-5 text-amber-400" />,
    globe: <Globe className="w-5 h-5 text-green-400" />,
  };

  const loadTemplate = (template: any) => {
    setProjectName(template.projectName);
    setProcessingDescription(template.processingDescription);
    setDataControllerName(template.dataControllerName);
    setDpoName(template.dpoName);
    setDpoEmail(template.dpoEmail);
    setShowTemplates(false);
    toast.success(`Template loaded: ${template.name}`);
  };


  const generate = trpc.aiTimeline.generateDpiaReport.useMutation({
    onSuccess: (data) => setReport(data),
  });

  const submitForApproval = trpc.aiTimeline.submitDpiaForApproval.useMutation({
    onSuccess: (data) => {
      toast.success("DPIA Submitted for Approval");
      setShowApprovalPanel(true);
      approvalsQuery.refetch();
    },
  });

  const approvalsQuery = trpc.aiTimeline.getDpiaApprovals.useQuery(
    { dpiaId: report?.dpiaId || "" }, { staleTime: STALE_STANDARD, enabled: !!report?.dpiaId && showApprovalPanel });

  const processStep = trpc.aiTimeline.reviewDpia.useMutation({
    onSuccess: () => {
      toast.success("Review Submitted", { description: "Approval step has been updated." });
      setReviewDialog(null);
      setReviewComments("");
      approvalsQuery.refetch();
    },
  });

  const handleGenerate = () => {
    if (!projectName.trim()) return;
    generate.mutate({
      projectName: projectName.trim(),
      processingDescription: processingDescription.trim() || undefined,
      dataControllerName: dataControllerName.trim() || undefined,
      dpoName: dpoName.trim() || undefined,
      dpoEmail: dpoEmail.trim() || undefined,
    });
  };

  const toggleRisk = (i: number) => {
    const s = new Set(expandedRisks);
    s.has(i) ? s.delete(i) : s.add(i);
    setExpandedRisks(s);
  };

  const toggleMeasure = (i: number) => {
    const s = new Set(expandedMeasures);
    s.has(i) ? s.delete(i) : s.add(i);
    setExpandedMeasures(s);
  };

  const exportToText = () => {
    if (!report) return;
    const lines: string[] = [];
    lines.push("═══════════════════════════════════════════════════════════════");
    lines.push("DATA PROTECTION IMPACT ASSESSMENT (DPIA)");
    lines.push("═══════════════════════════════════════════════════════════════");
    lines.push("");
    lines.push(`Project: ${report.projectName}`);
    lines.push(`Data Controller: ${report.dataControllerName || "N/A"}`);
    lines.push(`DPO: ${report.dpoName || "N/A"} (${report.dpoEmail || "N/A"})`);
    lines.push(`Generated: ${report.generatedAt || new Date().toISOString()}`);
    lines.push(`Evidence Items: ${report.evidenceCount}`);
    lines.push(`Active Consents: ${report.consentCount}`);
    lines.push(`Audit Events: ${report.auditEventCount}`);
    lines.push("");
    lines.push("───────────────────────────────────────────────────────────────");
    lines.push("1. PROCESSING DESCRIPTION");
    lines.push("───────────────────────────────────────────────────────────────");
    lines.push(report.processingDescription);
    lines.push("");
    lines.push("───────────────────────────────────────────────────────────────");
    lines.push("2. NECESSITY & PROPORTIONALITY ASSESSMENT");
    lines.push("───────────────────────────────────────────────────────────────");
    lines.push(report.necessityAssessment);
    lines.push("");
    lines.push("───────────────────────────────────────────────────────────────");
    lines.push("3. RISK ASSESSMENT");
    lines.push("───────────────────────────────────────────────────────────────");
    (report.risks || []).forEach((r: any, i: number) => {
      lines.push(`\n  ${i + 1}. ${r.riskTitle}`);
      lines.push(`     Likelihood: ${r.likelihood} | Severity: ${r.severity} | Overall: ${r.overallRisk}`);
      lines.push(`     ${r.description}`);
    });
    lines.push("");
    lines.push("───────────────────────────────────────────────────────────────");
    lines.push("4. MITIGATION MEASURES");
    lines.push("───────────────────────────────────────────────────────────────");
    (report.mitigationMeasures || []).forEach((m: any, i: number) => {
      lines.push(`\n  ${i + 1}. ${m.measure} [${m.status}]`);
      lines.push(`     Risk Addressed: ${m.riskAddressed}`);
      lines.push(`     ${m.description}`);
    });
    lines.push("");
    lines.push("───────────────────────────────────────────────────────────────");
    lines.push("5. DATA SUBJECT RIGHTS");
    lines.push("───────────────────────────────────────────────────────────────");
    lines.push(report.dataSubjectRights);
    lines.push("");
    lines.push("───────────────────────────────────────────────────────────────");
    lines.push("6. SUPERVISORY AUTHORITY CONSULTATION");
    lines.push("───────────────────────────────────────────────────────────────");
    lines.push(report.consultationRequired);
    lines.push("");
    lines.push("───────────────────────────────────────────────────────────────");
    lines.push("7. REVIEW SCHEDULE");
    lines.push("───────────────────────────────────────────────────────────────");
    lines.push(report.reviewSchedule);
    lines.push("");
    lines.push("───────────────────────────────────────────────────────────────");
    lines.push("8. DPO RECOMMENDATION");
    lines.push("───────────────────────────────────────────────────────────────");
    lines.push(report.dpoRecommendation);
    lines.push("");

    // Include approval status if available
    if (approvalsQuery.data && approvalsQuery.data.length > 0) {
      lines.push("───────────────────────────────────────────────────────────────");
      lines.push("9. APPROVAL STATUS");
      lines.push("───────────────────────────────────────────────────────────────");
      approvalsQuery.data.forEach((step: ApprovalStep) => {
        lines.push(`\n  ${step.stepOrder}. ${step.stepName} — ${step.status.toUpperCase()}`);
        if (step.reviewerName) lines.push(`     Reviewer: ${step.reviewerName}`);
        if (step.decidedAt) lines.push(`     Decided: ${new Date(step.decidedAt).toLocaleString()}`);
        if (step.comments) lines.push(`     Comments: ${step.comments}`);
      });
      lines.push("");
    }

    lines.push("═══════════════════════════════════════════════════════════════");

    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `DPIA-${report.projectName.replace(/\s+/g, "-")}-${new Date().toISOString().split("T")[0]}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReviewAction = () => {
    if (!reviewDialog) return;
    processStep.mutate({
      dpiaId: reviewDialog.step.dpiaId,
      stage: reviewDialog.step.stage as "dpo_review" | "legal_review" | "management_approval",
      action: reviewDialog.action as "approved" | "rejected",
      comments: reviewComments.trim() || undefined,
    });
  };

  const getOverallStatus = () => {
    if (!approvalsQuery.data || approvalsQuery.data.length === 0) return null;
    const steps = approvalsQuery.data as ApprovalStep[];
    if (steps.every(s => s.status === "approved")) return "approved";
    if (steps.some(s => s.status === "rejected")) return "rejected";
    if (steps.some(s => s.status === "returned")) return "revision_needed";
    if (steps.some(s => s.status === "in_review")) return "in_review";
    return "pending";
  };

  const overallStatus = getOverallStatus();

  return (
    <div className="space-y-6 p-6 max-w-[1200px] mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Shield className="w-7 h-7 text-purple-400" />
            DPIA Report Generator
          </h1>
          <p className="text-muted-foreground mt-1">
            Generate a comprehensive Data Protection Impact Assessment from your biometric consent records and evidence metadata.
            Required under GDPR Art. 35 for high-risk processing activities.
          </p>
        </div>
        {report && (
          <div className="flex gap-2">
            {!showApprovalPanel && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (!report.dpiaId) {
                    const newId = `dpia-${Date.now()}`;
                    submitForApproval.mutate({
                      dpiaId: newId,
                      dpiaName: report.projectName || projectName,
                    });
                    report.dpiaId = newId;
                  } else {
                    setShowApprovalPanel(true);
                  }
                }}
                disabled={submitForApproval.isPending}
              >
                {submitForApproval.isPending ? (
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                ) : (
                  <Send className="w-4 h-4 mr-1" />
                )}
                Submit for Approval
              </Button>
            )}
            {showApprovalPanel && (
              <Button variant="outline" size="sm" onClick={() => setShowApprovalPanel(false)}>
                Hide Workflow
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Approval Workflow Pipeline */}
      {showApprovalPanel && approvalsQuery.data && approvalsQuery.data.length > 0 && (
        <Card className={`border-2 ${
          overallStatus === "approved" ? "border-green-500/30 bg-green-500/5" :
          overallStatus === "rejected" ? "border-red-500/30 bg-red-500/5" :
          overallStatus === "revision_needed" ? "border-amber-500/30 bg-amber-500/5" :
          "border-blue-500/30 bg-blue-500/5"
        }`}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Scale className="w-4 h-4" />
              Approval Workflow
              {overallStatus && (
                <Badge variant="outline" className={`ml-2 capitalize ${
                  overallStatus === "approved" ? "text-green-400 border-green-400/30" :
                  overallStatus === "rejected" ? "text-red-400 border-red-400/30" :
                  overallStatus === "revision_needed" ? "text-amber-400 border-amber-400/30" :
                  overallStatus === "in_review" ? "text-blue-400 border-blue-400/30" :
                  "text-muted-foreground"
                }`}>
                  {overallStatus === "revision_needed" ? "Revision Needed" : overallStatus?.replace("_", " ")}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {/* Pipeline Visualisation */}
            <div className="flex items-center gap-2 overflow-x-auto pb-4">
              {(approvalsQuery.data as ApprovalStep[]).map((step, i) => (
                <div key={step.id} className="flex items-center gap-2">
                  <div className={`border-2 rounded-xl p-4 min-w-[220px] ${STEP_STATUS_STYLES[step.status] || "border-border/30"}`}>
                    <div className="flex items-center gap-2 mb-2">
                      {STEP_ICONS[step.reviewerRole] || <UserCheck className="w-5 h-5" />}
                      <div>
                        <div className="text-sm font-medium">{step.stepName}</div>
                        <div className="text-xs text-muted-foreground capitalize">
                          {step.reviewerRole.replace("_", " ")}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 mb-2">
                      {step.status === "approved" && <CheckCircle2 className="w-4 h-4 text-green-400" />}
                      {step.status === "rejected" && <XCircle className="w-4 h-4 text-red-400" />}
                      {step.status === "returned" && <ArrowRight className="w-4 h-4 text-amber-400" />}
                      {step.status === "in_review" && <Eye className="w-4 h-4 text-blue-400" />}
                      {step.status === "pending" && <Clock className="w-4 h-4 text-muted-foreground" />}
                      <span className={`text-xs font-medium capitalize ${
                        step.status === "approved" ? "text-green-400" :
                        step.status === "rejected" ? "text-red-400" :
                        step.status === "returned" ? "text-amber-400" :
                        step.status === "in_review" ? "text-blue-400" :
                        "text-muted-foreground"
                      }`}>
                        {step.status.replace("_", " ")}
                      </span>
                    </div>

                    {step.reviewerName && (
                      <div className="text-xs text-muted-foreground mb-1">
                        Reviewer: {step.reviewerName}
                      </div>
                    )}

                    {step.decidedAt && (
                      <div className="text-xs text-muted-foreground mb-1">
                        {new Date(step.decidedAt).toLocaleString()}
                      </div>
                    )}

                    {step.comments && (
                      <div className="text-xs bg-background/50 rounded p-2 mt-1 border border-border/30">
                        <MessageSquare className="w-3 h-3 inline mr-1" />
                        {step.comments}
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex gap-1 mt-2">
                      {(step.status === "pending" || step.status === "in_review") && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs flex-1"
                            onClick={() => setReviewDialog({ step, action: "approved" })}
                          >
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Approve
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => setReviewDialog({ step, action: "returned" })}
                          >
                            <ArrowRight className="w-3 h-3" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => setReviewDialog({ step, action: "rejected" })}
                          >
                            <XCircle className="w-3 h-3" />
                          </Button>
                        </>
                      )}
                      {step.status === "pending" && !step.notifiedAt && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => {
                            toast.success("Reminder Sent", { description: `Reviewer for ${step.stage.replace(/_/g, " ")} has been notified.` });
                          }}
                        >
                          <Send className="w-3 h-3" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Arrow between steps */}
                  {i < (approvalsQuery.data as ApprovalStep[]).length - 1 && (
                    <ArrowRight className="w-5 h-5 text-muted-foreground shrink-0" />
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Template Library */}
      {!report && (
        <div className="space-y-4">
          <Button
            variant="outline"
            onClick={() => setShowTemplates(!showTemplates)}
            className="w-full border-purple-500/30 text-purple-400 hover:bg-purple-500/10"
          >
            <LayoutTemplate className="w-4 h-4 mr-2" />
            {showTemplates ? "Hide Template Library" : "Load from Template Library"}
            {showTemplates ? <ChevronDown className="w-4 h-4 ml-2" /> : <ChevronRight className="w-4 h-4 ml-2" />}
          </Button>

          {showTemplates && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {(templatesQuery.data || []).map((template: any) => (
                <Card
                  key={template.id}
                  className="bg-card/50 border-border/50 hover:border-purple-500/40 cursor-pointer transition-colors"
                  onClick={() => loadTemplate(template)}
                >
                  <CardContent className="pt-4 pb-3 px-4">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5">
                        {TEMPLATE_ICONS[template.icon] || <Shield className="w-5 h-5 text-muted-foreground" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm">{template.name}</div>
                        <div className="text-xs text-muted-foreground mt-1 line-clamp-2">{template.description}</div>
                        <Badge
                          variant="outline"
                          className={`mt-2 text-xs ${
                            template.riskLevel === "high" ? "text-red-400 border-red-400/30" :
                            template.riskLevel === "medium" ? "text-amber-400 border-amber-400/30" :
                            "text-green-400 border-green-400/30"
                          }`}
                        >
                          {template.riskLevel} risk
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {templatesQuery.isLoading && (
                <div className="col-span-full flex items-center justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              )}
            </div>
          )}

          {/* Custom Templates Section */}
          {showTemplates && (
            <div className="mt-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Pencil className="w-4 h-4" /> Custom Templates
                </h3>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => { resetTemplateForm(); setShowTemplateEditor(true); }}
                  className="border-green-500/30 text-green-400 hover:bg-green-500/10"
                >
                  <Plus className="w-4 h-4 mr-1" /> New Template
                </Button>
              </div>
              {customTemplatesQuery.isLoading ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : !customTemplatesQuery.data || customTemplatesQuery.data.length === 0 ? (
                <div className="text-center py-4 text-muted-foreground text-xs">
                  No custom templates yet. Create one to save your frequently used DPIA configurations.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {customTemplatesQuery.data.map((tpl: any) => (
                    <Card
                      key={tpl.id}
                      className="bg-card/50 border-border/50 hover:border-green-500/40 cursor-pointer transition-colors group relative"
                      onClick={() => loadTemplate(tpl)}
                    >
                      <CardContent className="pt-4 pb-3 px-4">
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5">
                            {TEMPLATE_ICONS[tpl.icon] || <Shield className="w-5 h-5 text-muted-foreground" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-sm">{tpl.name}</div>
                            <div className="text-xs text-muted-foreground mt-1 line-clamp-2">{tpl.description}</div>
                            <div className="flex items-center gap-2 mt-2">
                              <Badge variant="outline" className={`text-xs ${
                                tpl.riskLevel === "high" ? "text-red-400 border-red-400/30" :
                                tpl.riskLevel === "medium" ? "text-amber-400 border-amber-400/30" :
                                "text-green-400 border-green-400/30"
                              }`}>{tpl.riskLevel} risk</Badge>
                              <Badge variant="outline" className="text-xs text-green-400 border-green-400/30">custom</Badge>
                            </div>
                          </div>
                        </div>
                        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1" role="button" tabIndex={0} onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon" className="h-6 w-6" title="Version History" onClick={() => setShowVersionHistory(tpl.id)}>
                            <History className="w-3 h-3" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => openEditTemplate(tpl)} aria-label="Edit template">
                            <Pencil className="w-3 h-3" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-6 w-6 text-red-400" aria-label="Delete template" onClick={() => { if (confirm(`Delete template "${tpl.name}"?`)) deleteTemplateMut.mutate({ id: tpl.id }); }}>
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Input Form */}
      {!report && (
        <Card className="bg-card/50 border-border/50">
          <CardHeader>
            <CardTitle className="text-base">Assessment Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Project Name *</label>
                <Input
                  placeholder="e.g., CCTV Surveillance Investigation System"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Data Controller</label>
                <Input
                  placeholder="Organisation name"
                  value={dataControllerName}
                  onChange={(e) => setDataControllerName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">DPO Name</label>
                <Input
                  placeholder="Data Protection Officer name"
                  value={dpoName}
                  onChange={(e) => setDpoName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">DPO Email</label>
                <Input
                  placeholder="dpo@organisation.com"
                  value={dpoEmail}
                  onChange={(e) => setDpoEmail(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Processing Description</label>
              <Textarea
                placeholder="Describe the data processing activities... (leave blank for auto-generated description)"
                value={processingDescription}
                onChange={(e) => setProcessingDescription(e.target.value)}
                rows={3}
              />
            </div>
            <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg p-3 text-sm text-blue-300">
              <Shield className="w-4 h-4 inline mr-1" />
              The report will automatically pull data from your biometric consent records,
              registered evidence items, and audit trail to populate the assessment.
              After generation, you can submit it through a 3-step approval workflow (DPO → Legal → Management).
            </div>
            <Button
              onClick={handleGenerate}
              disabled={!projectName.trim() || generate.isPending}
              className="w-full"
            >
              {generate.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating DPIA Report...
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4 mr-2" />
                  Generate DPIA Report
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Generated Report */}
      {report && (
        <div className="space-y-4">
          {/* Report Header */}
          <Card className="bg-card/50 border-purple-500/30">
            <CardContent className="pt-6">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-bold flex items-center gap-2">
                    <Shield className="w-5 h-5 text-purple-400" />
                    Data Protection Impact Assessment
                  </h2>
                  <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                    <div><strong>Project:</strong> {report.projectName}</div>
                    {report.dataControllerName && <div><strong>Data Controller:</strong> {report.dataControllerName}</div>}
                    {report.dpoName && <div><strong>DPO:</strong> {report.dpoName} ({report.dpoEmail || "N/A"})</div>}
                    <div><strong>Generated:</strong> {report.generatedAt || new Date().toISOString()}</div>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <Badge variant="secondary">{report.consentCount} Active Consents</Badge>
                    <Badge variant="secondary">{report.evidenceCount} Evidence Items</Badge>
                    <Badge variant="secondary">{report.auditEventCount} Audit Events</Badge>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={exportToText}>
                    <Download className="w-4 h-4 mr-1" /> Export
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => { setReport(null); setExpandedRisks(new Set()); setExpandedMeasures(new Set()); setShowApprovalPanel(false); }}>
                    New Report
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section 1: Processing Description */}
          <Card className="bg-card/50 border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Eye className="w-4 h-4 text-blue-400" /> 1. Processing Description
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{report.processingDescription}</p>
            </CardContent>
          </Card>

          {/* Section 2: Necessity & Proportionality */}
          <Card className="bg-card/50 border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Scale className="w-4 h-4 text-green-400" /> 2. Necessity & Proportionality
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{report.necessityAssessment}</p>
            </CardContent>
          </Card>

          {/* Section 3: Risk Assessment */}
          <Card className="bg-card/50 border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" /> 3. Risk Assessment ({report.risks?.length || 0} risks identified)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {(report.risks || []).map((risk: any, i: number) => (
                <div key={i} className={`border rounded-lg p-3 ${SEVERITY_COLORS[risk.overallRisk?.toLowerCase()] || "border-border/50"}`}>
                  <div
                    className="flex items-center justify-between cursor-pointer"
                    onClick={() => toggleRisk(i)}
                  >
                    <div className="flex items-center gap-2">
                      {expandedRisks.has(i) ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      <span className="text-sm font-medium">{risk.riskTitle}</span>
                    </div>
                    <div className="flex gap-2">
                      <Badge variant="outline" className="text-xs">L: {risk.likelihood}</Badge>
                      <Badge variant="outline" className="text-xs">S: {risk.severity}</Badge>
                      <Badge variant="outline" className="text-xs font-bold">Overall: {risk.overallRisk}</Badge>
                    </div>
                  </div>
                  {expandedRisks.has(i) && (
                    <p className="text-sm text-muted-foreground mt-2 pl-6">{risk.description}</p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Section 4: Mitigation Measures */}
          <Card className="bg-card/50 border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-400" /> 4. Mitigation Measures ({report.mitigationMeasures?.length || 0})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {(report.mitigationMeasures || []).map((measure: any, i: number) => (
                <div key={i} className="border border-border/30 rounded-lg p-3">
                  <div
                    className="flex items-center justify-between cursor-pointer"
                    onClick={() => toggleMeasure(i)}
                  >
                    <div className="flex items-center gap-2">
                      {expandedMeasures.has(i) ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      <span className="text-sm font-medium">{measure.measure}</span>
                    </div>
                    <Badge className={STATUS_COLORS[measure.status?.toLowerCase()] || "bg-muted"}>
                      {measure.status}
                    </Badge>
                  </div>
                  {expandedMeasures.has(i) && (
                    <div className="mt-2 pl-6 space-y-1">
                      <p className="text-sm text-muted-foreground">{measure.description}</p>
                      <p className="text-xs text-muted-foreground">
                        <strong>Risk Addressed:</strong> {measure.riskAddressed}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Section 5: Data Subject Rights */}
          <Card className="bg-card/50 border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-400" /> 5. Data Subject Rights
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{report.dataSubjectRights}</p>
            </CardContent>
          </Card>

          {/* Section 6: Consultation */}
          <Card className="bg-card/50 border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Scale className="w-4 h-4 text-purple-400" /> 6. Supervisory Authority Consultation
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{report.consultationRequired}</p>
            </CardContent>
          </Card>

          {/* Section 7: Review Schedule */}
          <Card className="bg-card/50 border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400" /> 7. Review Schedule
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{report.reviewSchedule}</p>
            </CardContent>
          </Card>

          {/* Section 8: DPO Recommendation */}
          <Card className="bg-card/50 border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Shield className="w-4 h-4 text-green-400" /> 8. DPO Recommendation
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{report.dpoRecommendation}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Review Action Dialog */}
      <Dialog open={!!reviewDialog} onOpenChange={(open) => { if (!open) { setReviewDialog(null); setReviewComments(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {reviewDialog?.action === "approved" && <CheckCircle2 className="w-5 h-5 text-green-400" />}
              {reviewDialog?.action === "rejected" && <XCircle className="w-5 h-5 text-red-400" />}
              {reviewDialog?.action === "returned" && <ArrowRight className="w-5 h-5 text-amber-400" />}
              {reviewDialog?.action === "approved" ? "Approve Step" :
               reviewDialog?.action === "rejected" ? "Reject DPIA" :
               "Return for Revision"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <div className="text-sm font-medium mb-1">Step: {reviewDialog?.step.stepName}</div>
              <div className="text-xs text-muted-foreground">
                {reviewDialog?.action === "approved" && "This will advance the DPIA to the next approval stage."}
                {reviewDialog?.action === "rejected" && "This will reject the DPIA. The author will need to address the issues and resubmit."}
                {reviewDialog?.action === "returned" && "This will return the DPIA to the author for revisions before continuing the approval process."}
              </div>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">
                Comments {reviewDialog?.action !== "approved" ? "*" : "(optional)"}
              </label>
              <Textarea
                placeholder={
                  reviewDialog?.action === "approved" ? "Optional review notes..." :
                  reviewDialog?.action === "rejected" ? "Explain the reason for rejection..." :
                  "Describe what needs to be revised..."
                }
                value={reviewComments}
                onChange={(e) => setReviewComments(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setReviewDialog(null); setReviewComments(""); }}>
              Cancel
            </Button>
            <Button
              onClick={handleReviewAction}
              disabled={processStep.isPending || (reviewDialog?.action !== "approved" && !reviewComments.trim())}
              className={
                reviewDialog?.action === "approved" ? "bg-green-600 hover:bg-green-700" :
                reviewDialog?.action === "rejected" ? "bg-red-600 hover:bg-red-700" :
                "bg-amber-600 hover:bg-amber-700"
              }
            >
              {processStep.isPending ? (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              ) : (
                reviewDialog?.action === "approved" ? "Approve" :
                reviewDialog?.action === "rejected" ? "Reject" :
                "Return for Revision"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Template Editor Dialog */}
      <Dialog open={showTemplateEditor} onOpenChange={(open) => { if (!open) { resetTemplateForm(); setShowTemplateEditor(false); } }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <LayoutTemplate className="w-5 h-5 text-green-400" />
              {editingTemplate ? "Edit Custom Template" : "Create Custom Template"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium mb-1 block">Template Name *</label>
              <Input placeholder="e.g., Internal HR Monitoring" value={tplName} onChange={(e) => setTplName(e.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Description</label>
              <Textarea placeholder="Brief description of this template..." value={tplDescription} onChange={(e) => setTplDescription(e.target.value)} rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Icon</label>
                <Select value={tplIcon} onValueChange={setTplIcon}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="shield">Shield</SelectItem>
                    <SelectItem value="camera">Camera</SelectItem>
                    <SelectItem value="user-check">User Check</SelectItem>
                    <SelectItem value="fingerprint">Fingerprint</SelectItem>
                    <SelectItem value="users">Users</SelectItem>
                    <SelectItem value="globe">Globe</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Risk Level</label>
                <Select value={tplRiskLevel} onValueChange={(v) => setTplRiskLevel(v as any)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <hr className="border-border/30" />
            <p className="text-xs text-muted-foreground">These fields will auto-populate when the template is loaded:</p>
            <div>
              <label className="text-sm font-medium mb-1 block">Project Name</label>
              <Input placeholder="Default project name" value={tplProjectName} onChange={(e) => setTplProjectName(e.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Processing Description</label>
              <Textarea placeholder="Default processing description..." value={tplProcessingDesc} onChange={(e) => setTplProcessingDesc(e.target.value)} rows={3} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Data Controller</label>
                <Input placeholder="Organisation name" value={tplControllerName} onChange={(e) => setTplControllerName(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">DPO Name</label>
                <Input placeholder="DPO name" value={tplDpoName} onChange={(e) => setTplDpoName(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">DPO Email</label>
              <Input placeholder="dpo@example.com" value={tplDpoEmail} onChange={(e) => setTplDpoEmail(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { resetTemplateForm(); setShowTemplateEditor(false); }}>Cancel</Button>
            <Button
              disabled={!tplName || createTemplateMut.isPending || updateTemplateMut.isPending}
              onClick={handleSaveTemplate}
            >
              {(createTemplateMut.isPending || updateTemplateMut.isPending) ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : null}
              {editingTemplate ? "Update Template" : "Create Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Version History Dialog */}
      <Dialog open={showVersionHistory !== null} onOpenChange={(open) => { if (!open) setShowVersionHistory(null); }}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="w-5 h-5" /> Template Version History
            </DialogTitle>
          </DialogHeader>
          {/* Diff comparison controls */}
          {versionHistoryQuery.data && versionHistoryQuery.data.length >= 2 && (
            <div className="flex items-center justify-between bg-muted/30 rounded-md px-3 py-2 mb-1">
              <span className="text-xs text-muted-foreground">Select two versions to compare:</span>
              <Button
                variant="outline"
                size="sm"
                className="text-xs"
                disabled={diffSelection.versionIdA === null || diffSelection.versionIdB === null}
                onClick={() => setShowDiffViewer(true)}
              >
                <ArrowLeftRight className="w-3 h-3 mr-1" /> Compare
              </Button>
            </div>
          )}
          <div className="space-y-3">
            {versionHistoryQuery.isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : !versionHistoryQuery.data || versionHistoryQuery.data.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                <History className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p>No version history yet.</p>
                <p className="text-xs mt-1">Versions are automatically created when you edit a template.</p>
              </div>
            ) : (
              versionHistoryQuery.data.map((v: any) => (
                <Card key={v.id} className="bg-card/50 border-border/50">
                  <CardContent className="pt-3 pb-3 px-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs">v{v.versionNumber}</Badge>
                          <span className="text-sm font-medium">{v.name}</span>
                          <Badge variant="outline" className={`text-[10px] ${
                            v.riskLevel === "high" ? "text-red-400 border-red-400/30" :
                            v.riskLevel === "medium" ? "text-amber-400 border-amber-400/30" :
                            "text-green-400 border-green-400/30"
                          }`}>{v.riskLevel}</Badge>
                        </div>
                        {v.changeSummary && (
                          <p className="text-xs text-muted-foreground mt-1">{v.changeSummary}</p>
                        )}
                        <div className="flex items-center gap-3 mt-1.5 text-[10px] text-muted-foreground">
                          <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{new Date(v.createdAt).toLocaleString()}</span>
                          {v.changedByName && <span>by {v.changedByName}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 ml-2 shrink-0">
                        <input
                          type="radio"
                          name="diffA"
                          className="w-3 h-3 accent-blue-500"
                          checked={diffSelection.versionIdA === v.id}
                          onChange={() => setDiffSelection(prev => ({ ...prev, templateId: showVersionHistory!, versionIdA: v.id }))}
                          title="Select as version A (older)"
                        />
                        <input
                          type="radio"
                          name="diffB"
                          className="w-3 h-3 accent-emerald-500"
                          checked={diffSelection.versionIdB === v.id}
                          onChange={() => setDiffSelection(prev => ({ ...prev, templateId: showVersionHistory!, versionIdB: v.id }))}
                          title="Select as version B (newer)"
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs"
                          disabled={restoreVersionMut.isPending}
                          onClick={() => {
                            if (confirm(`Restore template to version ${v.versionNumber}? Current state will be saved as a new version.`)) {
                              restoreVersionMut.mutate({ templateId: showVersionHistory!, versionId: v.id });
                            }
                          }}
                        >
                          <RotateCcw className="w-3 h-3 mr-1" /> Restore
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
      {/* Diff Viewer Dialog */}
      <Dialog open={showDiffViewer} onOpenChange={(open) => { if (!open) setShowDiffViewer(false); }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowLeftRight className="w-5 h-5" /> Version Comparison
            </DialogTitle>
          </DialogHeader>
          {diffQuery.isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : diffQuery.error ? (
            <div className="text-center py-8 text-red-400 text-sm">
              <AlertTriangle className="w-8 h-8 mx-auto mb-2" />
              <p>Failed to load diff: {diffQuery.error.message}</p>
            </div>
          ) : diffQuery.data ? (
            <div className="space-y-4">
              {/* Version headers */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-blue-500/10 border border-blue-500/20 rounded-md px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs text-blue-400 border-blue-400/30">v{diffQuery.data.versionA.versionNumber}</Badge>
                    <span className="text-xs text-muted-foreground">{diffQuery.data.versionA.changedByName || "Unknown"}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1">{new Date(diffQuery.data.versionA.createdAt).toLocaleString()}</p>
                </div>
                <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-md px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs text-emerald-400 border-emerald-400/30">v{diffQuery.data.versionB.versionNumber}</Badge>
                    <span className="text-xs text-muted-foreground">{diffQuery.data.versionB.changedByName || "Unknown"}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1">{new Date(diffQuery.data.versionB.createdAt).toLocaleString()}</p>
                </div>
              </div>

              {/* Summary */}
              <div className="text-xs text-muted-foreground text-center">
                <span className="font-medium text-foreground">{diffQuery.data.changedFields}</span> of {diffQuery.data.totalFields} fields changed
              </div>

              {/* Field-by-field diff */}
              <div className="border border-border/50 rounded-md overflow-hidden">
                <div className="grid grid-cols-[180px_1fr_1fr] bg-muted/40 border-b border-border/30 px-3 py-2">
                  <span className="text-xs font-medium">Field</span>
                  <span className="text-xs font-medium text-blue-400">Version A</span>
                  <span className="text-xs font-medium text-emerald-400">Version B</span>
                </div>
                {diffQuery.data.diffs.map((d: any) => (
                  <div key={d.key} className={`grid grid-cols-[180px_1fr_1fr] px-3 py-2 border-b border-border/20 last:border-b-0 ${d.changed ? "bg-amber-500/5" : ""}`}>
                    <span className="text-xs font-medium flex items-center gap-1">
                      {d.changed && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />}
                      {d.field}
                    </span>
                    <span className={`text-xs break-words ${d.changed ? "bg-red-500/10 text-red-300 px-1 rounded" : "text-muted-foreground"}`}>
                      {d.valueA || <span className="italic opacity-50">(empty)</span>}
                    </span>
                    <span className={`text-xs break-words ${d.changed ? "bg-emerald-500/10 text-emerald-300 px-1 rounded" : "text-muted-foreground"}`}>
                      {d.valueB || <span className="italic opacity-50">(empty)</span>}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDiffViewer(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
