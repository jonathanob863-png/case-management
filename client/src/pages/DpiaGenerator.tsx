import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, FileText, Shield, AlertTriangle, CheckCircle2, Download, ChevronDown, ChevronRight, Clock, Scale, Users, Eye } from "lucide-react";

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

export default function DpiaGenerator() {
  const [projectName, setProjectName] = useState("");
  const [processingDescription, setProcessingDescription] = useState("");
  const [dataControllerName, setDataControllerName] = useState("");
  const [dpoName, setDpoName] = useState("");
  const [dpoEmail, setDpoEmail] = useState("");
  const [report, setReport] = useState<any>(null);
  const [expandedRisks, setExpandedRisks] = useState<Set<number>>(new Set());
  const [expandedMeasures, setExpandedMeasures] = useState<Set<number>>(new Set());

  const generate = trpc.aiTimeline.generateDpiaReport.useMutation({
    onSuccess: (data) => setReport(data),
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
    lines.push("═══════════════════════════════════════════════════════════════");

    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `DPIA-${report.projectName.replace(/\s+/g, "-")}-${new Date().toISOString().split("T")[0]}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 p-6 max-w-[1200px] mx-auto">
      {/* Header */}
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
              The report will automatically pull data from your biometric consent records ({" "}
              active consents), registered evidence items, and audit trail to populate the assessment.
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
                  <Button variant="outline" size="sm" onClick={() => { setReport(null); setExpandedRisks(new Set()); setExpandedMeasures(new Set()); }}>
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
    </div>
  );
}
