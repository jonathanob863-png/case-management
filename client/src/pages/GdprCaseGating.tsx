import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import {
  Shield, AlertTriangle, UserCheck, FileCheck, Plus, CheckCircle, XCircle, Clock, Eye
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

export default function GdprCaseGating() {
  const [tab, setTab] = useState("dashboard");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Shield className="w-6 h-6 text-primary" /> GDPR Case Gating
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Self-reporting tool, approved analyst registry, and case-level GDPR approval workflow
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="self-reports">Self-Reports</TabsTrigger>
          <TabsTrigger value="approved-analysts">Approved Analysts</TabsTrigger>
          <TabsTrigger value="case-approvals">Case Approvals</TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard"><DashboardTab /></TabsContent>
        <TabsContent value="self-reports"><SelfReportsTab /></TabsContent>
        <TabsContent value="approved-analysts"><ApprovedAnalystsTab /></TabsContent>
        <TabsContent value="case-approvals"><CaseApprovalsTab /></TabsContent>
      </Tabs>
    </div>
  );
}

/* ─── Dashboard Tab ─── */
function DashboardTab() {
  const { data } = trpc.gdprGating.getDashboard.useQuery(undefined, { staleTime: STALE_STANDARD });

  const stats = [
    { label: "Self-Reports", value: data?.selfReports ?? 0, icon: AlertTriangle, color: "text-amber-400" },
    { label: "Approved Analysts", value: data?.approvedAnalysts ?? 0, icon: UserCheck, color: "text-green-400" },
    { label: "Case Approvals", value: data?.approvals ?? 0, icon: FileCheck, color: "text-primary" },
    { label: "GDPR-Restricted Cases", value: data?.gdprRestrictedCases ?? 0, icon: Shield, color: "text-orange-400" },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mt-4">
      {stats.map((s) => (
        <Card key={s.label}>
          <CardContent className="pt-4 text-center">
            <s.icon className={`w-6 h-6 mx-auto mb-2 ${s.color}`} />
            <div className="text-2xl font-bold">{s.value}</div>
            <div className="text-xs text-muted-foreground">{s.label}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/* ─── Self-Reports Tab ─── */
function SelfReportsTab() {
  const utils = trpc.useUtils();
  const { data: reports, isLoading } = trpc.gdprGating.listSelfReports.useQuery(undefined, { staleTime: STALE_STANDARD });
  const submitMut = trpc.gdprGating.submitSelfReport.useMutation({
    onSuccess: () => { utils.gdprGating.listSelfReports.invalidate(); utils.gdprGating.getDashboard.invalidate(); toast.success("Self-report submitted"); setOpen(false); },
  });
  const ackMut = trpc.gdprGating.acknowledgeSelfReport.useMutation({
    onSuccess: () => { utils.gdprGating.listSelfReports.invalidate(); utils.gdprGating.getDashboard.invalidate(); toast.success("Report acknowledged"); },
  });
  const statusMut = trpc.gdprGating.updateSelfReportStatus.useMutation({
    onSuccess: () => { utils.gdprGating.listSelfReports.invalidate(); utils.gdprGating.getDashboard.invalidate(); toast.success("Status updated"); },
  });

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<{ incidentDate: string; description: string; severity: "low" | "medium" | "high" | "critical"; dataSubjectsAffected: string; dataCategories: string; immediateActions: string }>({ incidentDate: new Date().toISOString().slice(0, 10), description: "", severity: "medium", dataSubjectsAffected: "", dataCategories: "", immediateActions: "" });

  const severityColor: Record<string, string> = {
    low: "bg-green-600", medium: "bg-amber-600", high: "bg-orange-600", critical: "bg-red-600",
  };
  const statusColor: Record<string, string> = {
    pending: "bg-yellow-600", acknowledged: "bg-blue-600", investigating: "bg-purple-600", resolved: "bg-green-600", dismissed: "bg-muted",
  };

  return (
    <div className="space-y-4 mt-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold">GDPR Self-Reports</h2>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="w-4 h-4 mr-1" /> Report Incident</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Submit GDPR Self-Report</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Input type="date" value={form.incidentDate} onChange={(e) => setForm({ ...form, incidentDate: e.target.value })} />
              <Textarea placeholder="Describe the potential GDPR incident (min 10 chars)..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={4} />
              <Select value={form.severity} onValueChange={(v: "low" | "medium" | "high" | "critical") => setForm({ ...form, severity: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
              <Input placeholder="Data subjects affected" value={form.dataSubjectsAffected} onChange={(e) => setForm({ ...form, dataSubjectsAffected: e.target.value })} />
              <Input placeholder="Data categories (e.g., PII, financial, health)" value={form.dataCategories} onChange={(e) => setForm({ ...form, dataCategories: e.target.value })} />
              <Textarea placeholder="Immediate actions taken..." value={form.immediateActions} onChange={(e) => setForm({ ...form, immediateActions: e.target.value })} rows={2} />
              <Button className="w-full" onClick={() => submitMut.mutate(form)} disabled={!form.incidentDate || !form.description || form.description.length < 10 || submitMut.isPending}>
                {submitMut.isPending ? "Submitting..." : "Submit Report"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="text-center py-10 text-muted-foreground">Loading...</div>
      ) : !reports?.length ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground">
          <AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-50" />
          No self-reports yet. Use the "Report Incident" button to flag potential GDPR issues.
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {reports.map((r: any) => (
            <Card key={r.id}>
              <CardContent className="pt-4">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-semibold flex items-center gap-2">
                      {r.title}
                      <Badge className={severityColor[r.severity] || "bg-muted"}>{r.severity}</Badge>
                      <Badge className={statusColor[r.status] || "bg-muted"}>{r.status}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">{r.description}</p>
                    {r.notes && <p className="text-xs text-muted-foreground mt-1 italic">Notes: {r.notes}</p>}
                    <p className="text-xs text-muted-foreground mt-1">
                      Reported by {r.reporterName || "Unknown"} · {r.createdAt ? new Date(r.createdAt).toLocaleDateString() : ""}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    {r.status === "pending" && (
                      <Button size="sm" variant="outline" onClick={() => ackMut.mutate({ id: r.id })}>
                        <Eye className="w-3 h-3 mr-1" /> Acknowledge
                      </Button>
                    )}
                    {(r.status === "pending" || r.status === "acknowledged") && (
                      <Select onValueChange={(v: "investigating" | "resolved" | "escalated") => statusMut.mutate({ id: r.id, status: v })}>
                        <SelectTrigger className="w-32 h-8 text-xs"><SelectValue placeholder="Update..." /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="investigating">Investigating</SelectItem>
                          <SelectItem value="resolved">Resolved</SelectItem>
                          <SelectItem value="escalated">Escalated</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Approved Analysts Tab ─── */
function ApprovedAnalystsTab() {
  const utils = trpc.useUtils();
  const { data: analysts, isLoading } = trpc.gdprGating.listApprovedAnalysts.useQuery(undefined, { staleTime: STALE_STANDARD });
  const addMut = trpc.gdprGating.addApprovedAnalyst.useMutation({
    onSuccess: () => { utils.gdprGating.listApprovedAnalysts.invalidate(); utils.gdprGating.getDashboard.invalidate(); toast.success("Analyst approved"); setOpen(false); },
  });
  const removeMut = trpc.gdprGating.removeApprovedAnalyst.useMutation({
    onSuccess: () => { utils.gdprGating.listApprovedAnalysts.invalidate(); utils.gdprGating.getDashboard.invalidate(); toast.success("Analyst removed"); },
  });

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ analystName: "", analystEmail: "", approvedRegions: "EMEA,APAC,AMER,LATAM" });

  return (
    <div className="space-y-4 mt-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold">Approved GDPR Analysts</h2>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="w-4 h-4 mr-1" /> Add Analyst</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Approve Analyst for GDPR Cases</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Analyst Name" value={form.analystName} onChange={(e) => setForm({ ...form, analystName: e.target.value })} />
              <Input placeholder="Email" value={form.analystEmail} onChange={(e) => setForm({ ...form, analystEmail: e.target.value })} />
              <Input placeholder="Approved Regions (comma-separated)" value={form.approvedRegions} onChange={(e) => setForm({ ...form, approvedRegions: e.target.value })} />
              <Button className="w-full" onClick={() => addMut.mutate(form)} disabled={!form.analystName || !form.analystEmail || addMut.isPending}>
                {addMut.isPending ? "Adding..." : "Approve Analyst"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="text-center py-10 text-muted-foreground">Loading...</div>
      ) : !analysts?.length ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground">
          <UserCheck className="w-8 h-8 mx-auto mb-2 opacity-50" />
          No approved analysts yet. Add analysts who are authorised to handle GDPR-restricted cases.
        </CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {analysts.map((a: any) => (
            <Card key={a.id}>
              <CardContent className="pt-4">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-semibold">{a.analystName}</div>
                    <div className="text-sm text-muted-foreground">{a.analystEmail}</div>
                    <div className="flex gap-1 mt-2 flex-wrap">
                      {(a.approvedRegions || "").split(",").map((r: string) => (
                        <Badge key={r} variant="outline" className="text-xs">{r.trim()}</Badge>
                      ))}
                    </div>
                    <div className="text-xs text-muted-foreground mt-2">
                      Approved by {a.approvedBy || "System"} · {a.approvedAt ? new Date(a.approvedAt).toLocaleDateString() : ""}
                    </div>
                  </div>
                  <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300" onClick={() => removeMut.mutate({ id: a.id })}>
                    <XCircle className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Case Approvals Tab ─── */
function CaseApprovalsTab() {
  const utils = trpc.useUtils();
  const { data: approvals, isLoading } = trpc.gdprGating.listCaseApprovals.useQuery(undefined, { staleTime: STALE_STANDARD });
  const approveMut = trpc.gdprGating.approveCaseGdpr.useMutation({
    onSuccess: () => { utils.gdprGating.listCaseApprovals.invalidate(); utils.gdprGating.getDashboard.invalidate(); toast.success("Case approved"); },
  });
  const rejectMut = trpc.gdprGating.rejectCaseGdpr.useMutation({
    onSuccess: () => { utils.gdprGating.listCaseApprovals.invalidate(); utils.gdprGating.getDashboard.invalidate(); toast.success("Case rejected"); },
  });

  const [rejectId, setRejectId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const statusColor: Record<string, string> = {
    pending: "bg-yellow-600", approved: "bg-green-600", rejected: "bg-red-600",
  };

  return (
    <div className="space-y-4 mt-4">
      <h2 className="text-lg font-semibold">GDPR Case Approvals</h2>

      {isLoading ? (
        <div className="text-center py-10 text-muted-foreground">Loading...</div>
      ) : !approvals?.length ? (
        <Card><CardContent className="py-10 text-center text-muted-foreground">
          <FileCheck className="w-8 h-8 mx-auto mb-2 opacity-50" />
          No GDPR case approvals yet. Cases flagged as GDPR-relevant will appear here for manager approval.
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {approvals.map((a: any) => (
            <Card key={a.id}>
              <CardContent className="pt-4">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-semibold flex items-center gap-2">
                      Case #{a.caseId}
                      <Badge className={statusColor[a.status] || "bg-muted"}>{a.status}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Requested by {a.requestedBy || "Unknown"} · {a.createdAt ? new Date(a.createdAt).toLocaleDateString() : ""}
                    </p>
                    {a.approvedBy && <p className="text-xs text-green-400 mt-1">Approved by {a.approvedBy}</p>}
                    {a.rejectionReason && <p className="text-xs text-red-400 mt-1">Rejection: {a.rejectionReason}</p>}
                  </div>
                  {a.status === "pending" && (
                    <div className="flex gap-1">
                      <Button size="sm" variant="outline" className="text-green-400" onClick={() => approveMut.mutate({ approvalId: a.id })}>
                        <CheckCircle className="w-3 h-3 mr-1" /> Approve
                      </Button>
                      <Dialog open={rejectId === a.id} onOpenChange={(o) => { if (!o) setRejectId(null); }}>
                        <DialogTrigger asChild>
                          <Button size="sm" variant="outline" className="text-red-400" onClick={() => setRejectId(a.id)}>
                            <XCircle className="w-3 h-3 mr-1" /> Reject
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader><DialogTitle>Reject GDPR Case</DialogTitle></DialogHeader>
                          <Textarea placeholder="Reason for rejection..." value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={3} />
                          <Button className="w-full" variant="destructive" onClick={() => { rejectMut.mutate({ approvalId: a.id, reason: rejectReason }); setRejectId(null); setRejectReason(""); }}>
                            Confirm Rejection
                          </Button>
                        </DialogContent>
                      </Dialog>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
