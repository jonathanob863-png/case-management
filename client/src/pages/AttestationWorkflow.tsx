import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Shield, Plus, CheckCircle, AlertTriangle, Clock, FileText,
  ChevronRight, BarChart2, ListChecks, Eye
} from "lucide-react";
import { PageLoadingState } from "@/components/PageLoadingState";
import { STALE_STANDARD } from "../lib/queryConfig";

// Pre-built control templates for MCA/RCSA
const CONTROL_TEMPLATES: Record<string, Array<{ controlId: string; controlName: string; category: string; riskLevel: string }>> = {
  "Operational Risk": [
    { controlId: "OR-001", controlName: "Segregation of Duties", category: "Operational Risk", riskLevel: "High" },
    { controlId: "OR-002", controlName: "Transaction Monitoring Controls", category: "Operational Risk", riskLevel: "High" },
    { controlId: "OR-003", controlName: "Escalation Procedures", category: "Operational Risk", riskLevel: "Medium" },
    { controlId: "OR-004", controlName: "Business Continuity Plan", category: "Operational Risk", riskLevel: "High" },
    { controlId: "OR-005", controlName: "Incident Reporting Process", category: "Operational Risk", riskLevel: "Medium" },
  ],
  "Compliance": [
    { controlId: "CO-001", controlName: "AML/KYC Policy Adherence", category: "Compliance", riskLevel: "Critical" },
    { controlId: "CO-002", controlName: "Sanctions Screening", category: "Compliance", riskLevel: "Critical" },
    { controlId: "CO-003", controlName: "Regulatory Reporting Timeliness", category: "Compliance", riskLevel: "High" },
    { controlId: "CO-004", controlName: "Client Data Protection (GDPR)", category: "Compliance", riskLevel: "High" },
    { controlId: "CO-005", controlName: "Whistleblower Policy", category: "Compliance", riskLevel: "Medium" },
  ],
  "Technology": [
    { controlId: "TC-001", controlName: "Access Control Management", category: "Technology", riskLevel: "High" },
    { controlId: "TC-002", controlName: "Data Encryption Standards", category: "Technology", riskLevel: "High" },
    { controlId: "TC-003", controlName: "Patch Management", category: "Technology", riskLevel: "Medium" },
    { controlId: "TC-004", controlName: "Disaster Recovery Testing", category: "Technology", riskLevel: "High" },
    { controlId: "TC-005", controlName: "Vendor Risk Assessment", category: "Technology", riskLevel: "Medium" },
  ],
  "Financial": [
    { controlId: "FN-001", controlName: "Reconciliation Controls", category: "Financial", riskLevel: "High" },
    { controlId: "FN-002", controlName: "Approval Authority Matrix", category: "Financial", riskLevel: "Medium" },
    { controlId: "FN-003", controlName: "Fraud Detection Controls", category: "Financial", riskLevel: "Critical" },
    { controlId: "FN-004", controlName: "Financial Reporting Accuracy", category: "Financial", riskLevel: "High" },
  ],
};

const STATUS_COLORS: Record<string, string> = {
  Draft: "bg-muted/20 text-foreground",
  Active: "bg-blue-500/20 text-primary",
  "In Progress": "bg-yellow-500/20 text-yellow-300",
  Completed: "bg-green-500/20 text-green-300",
  Pending: "bg-muted/20 text-foreground",
  Submitted: "bg-blue-500/20 text-primary",
  Reviewed: "bg-green-500/20 text-green-300",
  "Revision Required": "bg-red-500/20 text-red-300",
  Attested: "bg-emerald-500/20 text-emerald-300",
};

const RISK_COLORS: Record<string, string> = {
  Critical: "bg-red-600/20 text-red-300",
  High: "bg-orange-500/20 text-orange-300",
  Medium: "bg-yellow-500/20 text-yellow-300",
  Low: "bg-green-500/20 text-green-300",
};

export default function AttestationWorkflow() {

  const [activeTab, setActiveTab] = useState("overview");
  const [selectedCycleId, setSelectedCycleId] = useState<number | null>(null);
  const [showNewCycle, setShowNewCycle] = useState(false);
  const [showAddControl, setShowAddControl] = useState(false);
  const [showSubmitAssessment, setShowSubmitAssessment] = useState<number | null>(null);

  // Form state
  const [newCycle, setNewCycle] = useState({ title: "", type: "MCA", description: "", startDate: "", endDate: "" });
  const [newControl, setNewControl] = useState({ controlId: "", controlName: "", category: "Operational Risk", riskLevel: "Medium", assessor: "" });
  const [assessment, setAssessment] = useState({ effectivenessRating: "Effective", findings: "", remediationPlan: "", evidence: "" });

  const summaryQuery = trpc.attestation.getSummary.useQuery(undefined, { staleTime: STALE_STANDARD });
  const cycleQuery = trpc.attestation.getCycle.useQuery({ id: selectedCycleId! }, { staleTime: STALE_STANDARD, enabled: !!selectedCycleId });
  const utils = trpc.useUtils();

  const createCycleMut = trpc.attestation.createCycle.useMutation({
    onSuccess: () => { utils.attestation.invalidate(); setShowNewCycle(false); toast.success("Cycle created"); },
  });
  const updateStatusMut = trpc.attestation.updateCycleStatus.useMutation({
    onSuccess: () => { utils.attestation.invalidate(); toast.success("Status updated"); },
  });
  const addControlMut = trpc.attestation.addControl.useMutation({
    onSuccess: () => { utils.attestation.invalidate(); setShowAddControl(false); toast.success("Control added"); },
  });
  const bulkAddMut = trpc.attestation.bulkAddControls.useMutation({
    onSuccess: (data) => { utils.attestation.invalidate(); toast.success(`${data.count} controls added from template`); },
  });
  const submitMut = trpc.attestation.submitAssessment.useMutation({
    onSuccess: () => { utils.attestation.invalidate(); setShowSubmitAssessment(null); toast.success("Assessment submitted"); },
  });
  const reviewMut = trpc.attestation.reviewAssessment.useMutation({
    onSuccess: () => { utils.attestation.invalidate(); toast.success("Review recorded"); },
  });

  const summary = summaryQuery.data;
  const cycle = cycleQuery.data;

  const completionRate = summary && summary.totalControls > 0
    ? Math.round(((summary.reviewedControls + summary.submittedControls) / summary.totalControls) * 100)
    : 0;

  const _pageLoading = summaryQuery.isLoading;
  const _pageError = summaryQuery.error;


  return (

    <PageLoadingState isLoading={_pageLoading} error={_pageError}>
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Shield className="text-primary" /> MCA/RCSA Attestation</h1>
          <p className="text-sm text-muted-foreground mt-1">Manager Control Assessment & Risk Control Self-Assessment workflow</p>
        </div>
        <Button onClick={() => setShowNewCycle(true)}><Plus className="w-4 h-4 mr-1" /> New Cycle</Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview"><BarChart2 className="w-4 h-4 mr-1" /> Overview</TabsTrigger>
          <TabsTrigger value="cycles"><ListChecks className="w-4 h-4 mr-1" /> Cycles</TabsTrigger>
          <TabsTrigger value="controls"><Eye className="w-4 h-4 mr-1" /> Control Detail</TabsTrigger>
        </TabsList>

        {/* OVERVIEW TAB */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card><CardContent className="pt-4">
              <div className="text-sm text-muted-foreground">Total Controls</div>
              <div className="text-3xl font-bold">{summary?.totalControls || 0}</div>
            </CardContent></Card>
            <Card><CardContent className="pt-4">
              <div className="text-sm text-muted-foreground">Pending Assessment</div>
              <div className="text-3xl font-bold text-yellow-400">{summary?.pendingControls || 0}</div>
            </CardContent></Card>
            <Card><CardContent className="pt-4">
              <div className="text-sm text-muted-foreground">Completion Rate</div>
              <div className="text-3xl font-bold text-green-400">{completionRate}%</div>
            </CardContent></Card>
            <Card><CardContent className="pt-4">
              <div className="text-sm text-muted-foreground">High Risk Pending</div>
              <div className="text-3xl font-bold text-red-400">{summary?.highRiskPending || 0}</div>
            </CardContent></Card>
          </div>

          {/* Category Breakdown */}
          {summary?.categoryBreakdown && summary.categoryBreakdown.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-lg">Control Categories</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {(summary.categoryBreakdown as any[]).map((cat: any) => (
                    <div key={cat.category} className="flex items-center gap-3">
                      <span className="w-40 text-sm truncate">{cat.category || "Uncategorised"}</span>
                      <div className="flex-1 bg-muted rounded-full h-4 overflow-hidden">
                        <div
                          className="bg-blue-500 h-full rounded-full transition-all"
                          style={{ width: `${cat.total > 0 ? (cat.completed / cat.total) * 100 : 0}%` }}
                        />
                      </div>
                      <span className="text-sm text-muted-foreground w-16 text-right">{cat.completed}/{cat.total}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Risk Breakdown */}
          {summary?.riskBreakdown && summary.riskBreakdown.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-lg">Risk Distribution</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {(summary.riskBreakdown as any[]).map((r: any) => (
                    <div key={r.riskLevel} className="p-3 rounded-lg bg-muted/50">
                      <Badge className={RISK_COLORS[r.riskLevel] || "bg-muted/20"}>{r.riskLevel}</Badge>
                      <div className="mt-2 text-2xl font-bold">{r.total}</div>
                      <div className="text-xs text-muted-foreground">{r.pending} pending</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* CYCLES TAB */}
        <TabsContent value="cycles" className="space-y-4">
          {summary?.cycles && (summary.cycles as any[]).map((c: any) => (
            <Card key={c.id} className="cursor-pointer hover:border-blue-500/50 transition-colors" onClick={() => { setSelectedCycleId(c.id); setActiveTab("controls"); }}>
              <CardContent className="pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-lg">{c.title}</h3>
                    <p className="text-sm text-muted-foreground">{c.type} &middot; {c.description || "No description"}</p>
                    <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                      <span>Start: {new Date(Number(c.startDate)).toLocaleDateString()}</span>
                      <span>End: {new Date(Number(c.endDate)).toLocaleDateString()}</span>
                      <span>Controls: {c.completedAssessments}/{c.totalAssessments}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge className={STATUS_COLORS[c.status] || ""}>{c.status}</Badge>
                    {c.status === "Draft" && (
                      <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); updateStatusMut.mutate({ id: c.id, status: "Active" }); }}>
                        Activate
                      </Button>
                    )}
                    <ChevronRight className="w-5 h-5 text-muted-foreground" />
                  </div>
                </div>
                {c.totalAssessments > 0 && (
                  <div className="mt-3 bg-muted rounded-full h-2 overflow-hidden">
                    <div className="bg-green-500 h-full rounded-full" style={{ width: `${(c.completedAssessments / c.totalAssessments) * 100}%` }} />
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
          {(!summary?.cycles || (summary.cycles as any[]).length === 0) && (
            <div className="text-center py-12 text-muted-foreground">
              <Shield className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No attestation cycles yet. Create one to get started.</p>
            </div>
          )}
        </TabsContent>

        {/* CONTROLS TAB */}
        <TabsContent value="controls" className="space-y-4">
          {cycle ? (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold">{cycle.title}</h2>
                  <p className="text-sm text-muted-foreground">{cycle.type} &middot; <Badge className={STATUS_COLORS[cycle.status as string] || ""}>{cycle.status as string}</Badge></p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setShowAddControl(true)}><Plus className="w-4 h-4 mr-1" /> Add Control</Button>
                  <Select onValueChange={(cat) => {
                    const controls = CONTROL_TEMPLATES[cat];
                    if (controls && selectedCycleId) bulkAddMut.mutate({ cycleId: selectedCycleId, controls });
                  }}>
                    <SelectTrigger className="w-48"><SelectValue placeholder="Load Template..." /></SelectTrigger>
                    <SelectContent>
                      {Object.keys(CONTROL_TEMPLATES).map(cat => (
                        <SelectItem key={cat} value={cat}>{cat} ({CONTROL_TEMPLATES[cat].length})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left">
                      <th className="p-2">ID</th>
                      <th className="p-2">Control</th>
                      <th className="p-2">Category</th>
                      <th className="p-2">Risk</th>
                      <th className="p-2">Assigned</th>
                      <th className="p-2">Status</th>
                      <th className="p-2">Rating</th>
                      <th className="p-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(cycle.controls as any[])?.map((ctrl: any) => (
                      <tr key={ctrl.id} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="p-2 font-mono text-xs">{ctrl.controlId}</td>
                        <td className="p-2 max-w-[200px] truncate">{ctrl.controlName}</td>
                        <td className="p-2"><Badge variant="outline" className="text-xs">{ctrl.category}</Badge></td>
                        <td className="p-2"><Badge className={RISK_COLORS[ctrl.riskLevel] || ""}>{ctrl.riskLevel}</Badge></td>
                        <td className="p-2 text-xs">{ctrl.assessor || "—"}</td>
                        <td className="p-2"><Badge className={STATUS_COLORS[ctrl.status] || ""}>{ctrl.status}</Badge></td>
                        <td className="p-2 text-xs">{ctrl.effectivenessRating || "—"}</td>
                        <td className="p-2">
                          <div className="flex gap-1">
                            {ctrl.status === "Pending" && (
                              <Button size="sm" variant="outline" className="text-xs h-7" onClick={() => { setShowSubmitAssessment(ctrl.id); setAssessment({ effectivenessRating: "Effective", findings: "", remediationPlan: "", evidence: "" }); }}>
                                Assess
                              </Button>
                            )}
                            {ctrl.status === "Submitted" && (
                              <>
                                <Button size="sm" variant="outline" className="text-xs h-7 text-green-400" onClick={() => reviewMut.mutate({ id: ctrl.id, status: "Reviewed" })}>
                                  <CheckCircle className="w-3 h-3 mr-1" /> Approve
                                </Button>
                                <Button size="sm" variant="outline" className="text-xs h-7 text-red-400" onClick={() => reviewMut.mutate({ id: ctrl.id, status: "Revision Required" })}>
                                  Revise
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>Select a cycle from the Cycles tab to view its controls.</p>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* New Cycle Dialog */}
      <Dialog open={showNewCycle} onOpenChange={setShowNewCycle}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create Attestation Cycle</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Cycle Name (e.g., Q2 2026 MCA)" value={newCycle.title} onChange={e => setNewCycle(p => ({ ...p, title: e.target.value }))} />
            <Select value={newCycle.type} onValueChange={v => setNewCycle(p => ({ ...p, type: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="MCA">MCA (Manager Control Assessment)</SelectItem>
                <SelectItem value="RCSA">RCSA (Risk Control Self-Assessment)</SelectItem>
                <SelectItem value="SOX">SOX Compliance</SelectItem>
                <SelectItem value="Audit">Internal Audit</SelectItem>
              </SelectContent>
            </Select>
            <Textarea placeholder="Description..." value={newCycle.description} onChange={e => setNewCycle(p => ({ ...p, description: e.target.value }))} />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">Start Date</label>
                <Input type="date" value={newCycle.startDate} onChange={e => setNewCycle(p => ({ ...p, startDate: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">End Date</label>
                <Input type="date" value={newCycle.endDate} onChange={e => setNewCycle(p => ({ ...p, endDate: e.target.value }))} />
              </div>
            </div>
            <Button className="w-full" disabled={!newCycle.title || !newCycle.startDate || !newCycle.endDate} onClick={() => {
              createCycleMut.mutate({
                title: newCycle.title,
                type: newCycle.type,
                description: newCycle.description,
                startDate: new Date(newCycle.startDate).getTime(),
                endDate: new Date(newCycle.endDate).getTime(),
              });
            }}>Create Cycle</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Control Dialog */}
      <Dialog open={showAddControl} onOpenChange={setShowAddControl}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Control Assessment</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Control ID (e.g., OR-006)" value={newControl.controlId} onChange={e => setNewControl(p => ({ ...p, controlId: e.target.value }))} />
            <Input placeholder="Control Name" value={newControl.controlName} onChange={e => setNewControl(p => ({ ...p, controlName: e.target.value }))} />
            <Select value={newControl.category} onValueChange={v => setNewControl(p => ({ ...p, category: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Operational Risk">Operational Risk</SelectItem>
                <SelectItem value="Compliance">Compliance</SelectItem>
                <SelectItem value="Technology">Technology</SelectItem>
                <SelectItem value="Financial">Financial</SelectItem>
                <SelectItem value="People">People</SelectItem>
              </SelectContent>
            </Select>
            <Select value={newControl.riskLevel} onValueChange={v => setNewControl(p => ({ ...p, riskLevel: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Critical">Critical</SelectItem>
                <SelectItem value="High">High</SelectItem>
                <SelectItem value="Medium">Medium</SelectItem>
                <SelectItem value="Low">Low</SelectItem>
              </SelectContent>
            </Select>
            <Input placeholder="Assigned To" value={newControl.assessor} onChange={e => setNewControl(p => ({ ...p, assessor: e.target.value }))} />
            <Button className="w-full" disabled={!newControl.controlId || !newControl.controlName || !selectedCycleId} onClick={() => {
              addControlMut.mutate({ cycleId: selectedCycleId!, ...newControl });
            }}>Add Control</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Submit Assessment Dialog */}
      <Dialog open={!!showSubmitAssessment} onOpenChange={() => setShowSubmitAssessment(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Submit Control Assessment</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-muted-foreground">Effectiveness Rating</label>
              <Select value={assessment.effectivenessRating} onValueChange={v => setAssessment(p => ({ ...p, effectivenessRating: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Effective">Effective</SelectItem>
                  <SelectItem value="Partially Effective">Partially Effective</SelectItem>
                  <SelectItem value="Ineffective">Ineffective</SelectItem>
                  <SelectItem value="Not Assessed">Not Assessed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Textarea placeholder="Findings..." value={assessment.findings} onChange={e => setAssessment(p => ({ ...p, findings: e.target.value }))} />
            <Textarea placeholder="Remediation Plan (if applicable)..." value={assessment.remediationPlan} onChange={e => setAssessment(p => ({ ...p, remediationPlan: e.target.value }))} />
            <Textarea placeholder="Evidence / Supporting Documentation..." value={assessment.evidence} onChange={e => setAssessment(p => ({ ...p, evidence: e.target.value }))} />
            <Button className="w-full" onClick={() => {
              if (showSubmitAssessment) submitMut.mutate({ id: showSubmitAssessment, ...assessment });
            }}>Submit Assessment</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
    </PageLoadingState>
  );
}
