import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Shield, AlertTriangle, Clock, CheckCircle, FileText,
  Plus, Trash2, Eye, RefreshCw, Lock, Globe, Users
} from "lucide-react";
import { PageLoadingState } from "@/components/PageLoadingState";
import { STALE_STANDARD } from "../lib/queryConfig";

const REGION_LABELS: Record<string, string> = {
  EU_EEA: "EU/EEA (GDPR)", UK: "UK (UK GDPR)", US: "United States",
  APAC: "Asia-Pacific", LATAM: "Latin America", GLOBAL: "Global",
};

const RECORD_TYPE_LABELS: Record<string, string> = {
  orp: "Online Risk Profile", ddrs: "Due Diligence", monitoring: "Subject Monitoring",
  case: "Case", entity: "Entity Register", investigation: "Investigation", other: "Other",
};

// ── Create Record Dialog ──────────────────────────────────────────────────────

function CreateRecordDialog({ onSuccess }: { onSuccess: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    subjectName: "", subjectType: "person" as const,
    region: "EU_EEA" as const, lawfulBasis: "legitimate_interest" as const,
    lawfulBasisNotes: "", retentionDays: "365",
    recordType: "orp" as const, notes: "",
  });

  const createMutation = trpc.gdpr.createRecord.useMutation({
    onSuccess: () => {
      toast.success("Compliance record created");
      setOpen(false);
      onSuccess();
    },
    onError: (e) => toast.error("Error", { description: e.message }),
  });

  const handleSubmit = () => {
    if (!form.subjectName.trim()) { toast.error("Subject name required"); return; }
    createMutation.mutate({
      subjectName: form.subjectName.trim(),
      subjectType: form.subjectType,
      region: form.region,
      lawfulBasis: form.lawfulBasis,
      lawfulBasisNotes: form.lawfulBasisNotes || undefined,
      retentionDays: parseInt(form.retentionDays),
      recordType: form.recordType,
      notes: form.notes || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2"><Plus size={14} /> New Record</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Create Compliance Record</DialogTitle></DialogHeader>
        <div className="space-y-3 pt-2">
          <div>
            <Label>Subject Name *</Label>
            <Input value={form.subjectName} onChange={e => setForm(f => ({ ...f, subjectName: e.target.value }))} placeholder="Full name or entity" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>Subject Type</Label>
              <Select value={form.subjectType} onValueChange={v => setForm(f => ({ ...f, subjectType: v as any }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["person", "organisation", "vessel", "domain", "other"].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Record Type</Label>
              <Select value={form.recordType} onValueChange={v => setForm(f => ({ ...f, recordType: v as any }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(RECORD_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Regional Framework</Label>
              <Select value={form.region} onValueChange={v => setForm(f => ({ ...f, region: v as any }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(REGION_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Lawful Basis</Label>
              <Select value={form.lawfulBasis} onValueChange={v => setForm(f => ({ ...f, lawfulBasis: v as any }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[
                    ["legitimate_interest", "Legitimate Interests"],
                    ["legal_obligation", "Legal Obligation"],
                    ["vital_interests", "Vital Interests"],
                    ["public_task", "Public Task"],
                    ["consent", "Consent"],
                    ["contract", "Contract"],
                  ].map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Retention Period (days)</Label>
            <div className="flex gap-2 flex-wrap mt-1">
              {["90", "180", "365", "730", "1095"].map(d => (
                <button key={d} onClick={() => setForm(f => ({ ...f, retentionDays: d }))}
                  className={`px-3 py-1 rounded text-xs border transition-colors ${form.retentionDays === d ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-accent"}`}>
                  {d === "365" ? "1 year" : d === "730" ? "2 years" : d === "1095" ? "3 years" : `${d}d`}
                </button>
              ))}
              <Input value={form.retentionDays} onChange={e => setForm(f => ({ ...f, retentionDays: e.target.value }))} className="w-20 h-7 text-xs" placeholder="Custom" />
            </div>
          </div>
          <div>
            <Label>Lawful Basis Notes</Label>
            <Textarea value={form.lawfulBasisNotes} onChange={e => setForm(f => ({ ...f, lawfulBasisNotes: e.target.value }))} placeholder="Document why this basis applies..." rows={2} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={createMutation.isPending}>{createMutation.isPending ? "Creating..." : "Create Record"}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Create DSAR Dialog ────────────────────────────────────────────────────────

function CreateDsarDialog({ onSuccess }: { onSuccess: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    requestType: "access" as const, subjectName: "", subjectEmail: "",
    requestDetails: "", region: "EU_EEA" as const,
  });

  const createMutation = trpc.gdpr.createDsar.useMutation({
    onSuccess: () => {
      toast.success("DSAR created", { description: "30-day response window started" });
      setOpen(false);
      onSuccess();
    },
    onError: (e) => toast.error("Error", { description: e.message }),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-2"><Plus size={14} /> New DSAR</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>New Data Subject Access Request</DialogTitle></DialogHeader>
        <div className="space-y-3 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>Request Type</Label>
              <Select value={form.requestType} onValueChange={v => setForm(f => ({ ...f, requestType: v as any }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[["access", "Access (SAR)"], ["erasure", "Erasure (Right to be Forgotten)"], ["rectification", "Rectification"], ["portability", "Portability"], ["objection", "Objection"]].map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Region</Label>
              <Select value={form.region} onValueChange={v => setForm(f => ({ ...f, region: v as any }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(REGION_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Subject Name *</Label>
            <Input value={form.subjectName} onChange={e => setForm(f => ({ ...f, subjectName: e.target.value }))} />
          </div>
          <div>
            <Label>Subject Email</Label>
            <Input type="email" value={form.subjectEmail} onChange={e => setForm(f => ({ ...f, subjectEmail: e.target.value }))} />
          </div>
          <div>
            <Label>Request Details</Label>
            <Textarea value={form.requestDetails} onChange={e => setForm(f => ({ ...f, requestDetails: e.target.value }))} rows={3} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => createMutation.mutate({ subjectName: form.subjectName, requestType: form.requestType, subjectEmail: form.subjectEmail || undefined, notes: form.requestDetails || undefined })} disabled={createMutation.isPending || !form.subjectName.trim()}>
              {createMutation.isPending ? "Creating..." : "Create DSAR"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function GdprComplianceDashboard() {
  const { data: dashboard, isLoading: dashboardLoading, error: dashboardError } = trpc.gdpr.getDashboard.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: records, isLoading: recordsLoading, error: recordsError, refetch: refetchRecords } = trpc.gdpr.listRecords.useQuery({});
  const { data: dsars, refetch: refetchDsars } = trpc.gdpr.listDsars.useQuery({});
  // Access log requires a specific record ID — show general records instead
  const accessLog: any[] = [];

  const [selectedPurgeId, setSelectedPurgeId] = useState<number | null>(null);
  const purgeMutation = trpc.gdpr.initiatePurge.useMutation({
    onSuccess: () => {
      toast.success("Record purged", { description: "Data has been permanently deleted" });
      refetchRecords();
    },
    onError: (e) => toast.error("Error", { description: e.message }),
  });

  const updateDsarMutation = trpc.gdpr.updateDsar.useMutation({
    onSuccess: () => { toast.success("DSAR updated"); refetchDsars(); },
    onError: (e) => toast.error("Error", { description: e.message }),
  });

  const handlePurgeRecord = (id: number) => {
    if (confirm("Permanently purge this record? This cannot be undone.")) {
      purgeMutation.mutate({ id, reason: "Manual purge via compliance dashboard" });
    }
  };

  const overdue = dashboard?.upcoming?.filter((r: any) => r.daysRemaining !== null && r.daysRemaining < 0) ?? [];
  const warning = dashboard?.upcoming?.filter((r: any) => r.daysRemaining !== null && r.daysRemaining >= 0) ?? [];
  const dsarOverdue = dsars?.filter((d: any) => d.isOverdue) ?? [];

  if (dashboardLoading || recordsLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Lock size={22} /> GDPR & Privacy Compliance</h1>
          <p className="text-muted-foreground text-sm mt-1">Data subject records, retention management, DSAR tracker, and compliance audit log — covering GDPR, UK GDPR, LGPD, PIPL, PDPA, POPIA, and more</p>
        </div>
        <div className="flex gap-2">
          <CreateDsarDialog onSuccess={refetchDsars} />
          <CreateRecordDialog onSuccess={refetchRecords} />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Records", value: dashboard?.stats?.total ?? 0, icon: FileText, color: "text-primary" },
          { label: "Overdue Purge", value: dashboard?.stats?.purge_due ?? 0, icon: AlertTriangle, color: (dashboard?.stats?.purge_due ?? 0) > 0 ? "text-red-400" : "text-green-400" },
          { label: "Purge Due (30d)", value: dashboard?.upcoming?.length ?? 0, icon: Clock, color: "text-amber-400" },
          { label: "Open DSARs", value: dashboard?.dsarStats?.pending ?? 0, icon: Users, color: (dashboard?.dsarStats?.pending ?? 0) > 0 ? "text-amber-400" : "text-green-400" },
        ].map(s => (
          <Card key={s.label}>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                  <p className="text-2xl font-bold">{s.value}</p>
                </div>
                <s.icon size={24} className={s.color} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Alerts */}
      {(overdue.length > 0 || dsarOverdue.length > 0) && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="text-red-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-red-300">Immediate Action Required</p>
              {overdue.length > 0 && <p className="text-xs text-muted-foreground mt-1">{overdue.length} data subject record(s) are past their retention date and must be purged immediately.</p>}
              {dsarOverdue.length > 0 && <p className="text-xs text-muted-foreground mt-1">{dsarOverdue.length} DSAR(s) have exceeded the 30-day response window.</p>}
              {overdue.length > 0 && (
                <p className="text-xs text-muted-foreground mt-2">Select individual records below to purge them.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {warning.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <Clock size={18} className="text-amber-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-amber-300">{warning.length} record(s) due for purge within 30 days</p>
              <p className="text-xs text-muted-foreground mt-1">Review these records and either extend retention with justification or schedule purge.</p>
            </div>
          </div>
        </div>
      )}

      {/* Main Tabs */}
      <Tabs defaultValue="records">
        <TabsList>
          <TabsTrigger value="records">Records ({records?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="dsars">DSARs ({dsars?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="log">Access Log</TabsTrigger>
          <TabsTrigger value="frameworks">Frameworks</TabsTrigger>
        </TabsList>

        {/* Records Tab */}
        <TabsContent value="records" className="mt-4">
          {!records || records.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Shield size={40} className="mx-auto mb-3 opacity-30" />
              <p className="font-medium">No compliance records</p>
              <p className="text-sm mt-1">Records are created automatically when ORP, Due Diligence, or monitoring profiles are created with GDPR acknowledgement</p>
            </div>
          ) : (
            <div className="space-y-2">
              {records.map((r: any) => {
                const isOverdue = r.purge_due_at && new Date(r.purge_due_at) < new Date() && r.status !== 'purged';
                const isWarning = r.purge_due_at && !isOverdue && (new Date(r.purge_due_at).getTime() - Date.now()) < 30 * 86400000;
                return (
                  <div key={r.id} className={`flex items-center justify-between p-4 rounded-lg border ${isOverdue ? "border-red-500/30 bg-red-500/5" : isWarning ? "border-amber-500/30 bg-amber-500/5" : "border-border bg-card/50"}`}>
                    <div className="flex items-center gap-3">
                      <Shield size={16} className={isOverdue ? "text-red-400" : isWarning ? "text-amber-400" : "text-primary"} />
                      <div>
                        <p className="font-medium text-sm">{r.subject_name}</p>
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                          <span>{RECORD_TYPE_LABELS[r.record_type] ?? r.record_type}</span>
                          <span>·</span>
                          <span>{REGION_LABELS[r.region] ?? r.region}</span>
                          <span>·</span>
                          <span>{r.lawful_basis?.replace(/_/g, " ")}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {r.purge_due_at && (
                        <Badge className={isOverdue ? "bg-red-500/20 text-red-400 border-red-500/30" : isWarning ? "bg-amber-500/20 text-amber-400 border-amber-500/30" : "bg-green-500/20 text-green-400 border-green-500/30"}>
                          Purge: {new Date(r.purge_due_at).toLocaleDateString()}
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground">{r.created_by}</span>
                      {isOverdue && (
                        <Button size="sm" variant="ghost" className="h-6 text-xs text-red-400 hover:text-red-300 px-2" onClick={() => handlePurgeRecord(r.id)}><Trash2 size={12} /></Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* DSARs Tab */}
        <TabsContent value="dsars" className="mt-4">
          {!dsars || dsars.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Users size={40} className="mx-auto mb-3 opacity-30" />
              <p className="font-medium">No DSARs</p>
              <p className="text-sm mt-1">Data Subject Access Requests will appear here when created</p>
            </div>
          ) : (
            <div className="space-y-2">
              {dsars.map((d: any) => {
                const isOverdue = d.status === "pending" && d.days_remaining !== null && d.days_remaining < 0;
                return (
                  <div key={d.id} className={`flex items-center justify-between p-4 rounded-lg border ${isOverdue ? "border-red-500/30 bg-red-500/5" : "border-border bg-card/50"}`}>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-sm">{d.subject_name}</p>
                        <Badge variant="outline" className="text-xs">{d.request_type}</Badge>
                        <Badge className={
                          d.status === "completed" ? "bg-green-500/20 text-green-400 border-green-500/30 text-xs" :
                          d.status === "pending" ? "bg-amber-500/20 text-amber-400 border-amber-500/30 text-xs" :
                          "bg-muted/20 text-muted-foreground border-border/30 text-xs"
                        }>{d.status}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Received: {new Date(d.received_at).toLocaleDateString()} · Due: {d.due_date ? new Date(d.due_date).toLocaleDateString() : "N/A"}
                        {d.daysToDeadline !== null && (d.status === "received" || d.status === "in_progress") && (
                          <span className={d.isOverdue ? " · text-red-400" : " · text-amber-400"}>
                            {d.isOverdue ? ` ${Math.abs(d.daysToDeadline)}d overdue` : ` ${d.daysToDeadline}d remaining`}
                          </span>
                        )}
                      </p>
                    </div>
                  {(d.status === "pending" || d.status === "received" || d.status === "in_progress") && (
                    <div className="flex gap-2">
                      {d.status !== "in_progress" && <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => updateDsarMutation.mutate({ id: d.id, status: "in_progress" })}>In Progress</Button>}
                      <Button size="sm" className="h-7 text-xs bg-green-600 hover:bg-green-700" onClick={() => updateDsarMutation.mutate({ id: d.id, status: "completed" })}>Complete</Button>
                    </div>
                  )}
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Access Log Tab */}
        <TabsContent value="log" className="mt-4">
          {!accessLog || accessLog.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground"><p className="text-sm">No access log entries</p></div>
          ) : (
            <div className="space-y-1">
              {accessLog.map((entry: any) => (
                <div key={entry.id} className="flex items-center justify-between p-3 rounded-lg bg-card/50 text-sm">
                  <div className="flex items-center gap-3">
                    <Eye size={14} className="text-muted-foreground shrink-0" />
                    <div>
                      <span className="font-medium">{entry.accessed_by}</span>
                      <span className="text-muted-foreground"> {entry.access_type} </span>
                      <span>{entry.subject_name}</span>
                    </div>
                  </div>
                  <span className="text-xs text-muted-foreground">{new Date(entry.accessed_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Frameworks Tab */}
        <TabsContent value="frameworks" className="mt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { name: "GDPR (EU/EEA)", desc: "General Data Protection Regulation — 6 lawful bases, 72h breach notification, 30-day DSAR response, right to erasure", status: "Active", color: "text-primary", icon: "🇪🇺" },
              { name: "UK GDPR", desc: "Post-Brexit UK equivalent of GDPR — same principles, UK ICO oversight, separate adequacy decisions", status: "Active", color: "text-primary", icon: "🇬🇧" },
              { name: "LGPD (Brazil)", desc: "Lei Geral de Proteção de Dados — GDPR-equivalent, ANPD oversight, 15-day DSAR response", status: "Active", color: "text-green-400", icon: "🇧🇷" },
              { name: "PIPL (China)", desc: "Personal Information Protection Law — cross-border transfer restrictions, security assessment required, 15-day DSAR", status: "Active", color: "text-red-400", icon: "🇨🇳" },
              { name: "PDPA (Singapore)", desc: "Personal Data Protection Act — consent-based, 3-day breach notification, PDPC oversight", status: "Active", color: "text-amber-400", icon: "🇸🇬" },
              { name: "POPIA (South Africa)", desc: "Protection of Personal Information Act — 8 conditions for lawful processing, POPIA Information Regulator", status: "Active", color: "text-green-400", icon: "🇿🇦" },
              { name: "Privacy Act (Australia)", desc: "13 Australian Privacy Principles — OAIC oversight, 30-day DSAR, notifiable data breach scheme", status: "Active", color: "text-amber-400", icon: "🇦🇺" },
              { name: "DORA (EU)", desc: "Digital Operational Resilience Act — ICT risk management, incident reporting, TLPT testing, third-party oversight", status: "Active", color: "text-purple-400", icon: "🏦" },
              { name: "EU AI Act", desc: "AI system risk classification (Prohibited/High/Limited/Minimal) — high-risk AI requires conformity assessment, transparency obligations", status: "Active", color: "text-purple-400", icon: "🤖" },
            ].map(f => (
              <Card key={f.name}>
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">{f.icon}</span>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-sm">{f.name}</p>
                        <Badge className="bg-green-500/20 text-green-400 border-green-500/30 text-xs">{f.status}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{f.desc}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
