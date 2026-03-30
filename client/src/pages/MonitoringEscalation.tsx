import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import React from "react";
import { AlertTriangle, Loader2, Clock, CheckCircle2, XCircle } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";

const SEVERITY = ["P1 – Critical", "P2 – High", "P3 – Medium", "P4 – Low"];
const PLATFORMS = ["Facebook", "Instagram", "Twitter/X", "YouTube", "TikTok", "Reddit", "Telegram", "LinkedIn", "Other"];
const TYPES = ["Threat to Life", "Imminent Violence", "Coordinated Inauthentic Behaviour", "Terrorism / TVEC", "CSAM", "Doxxing", "Harassment Campaign", "Other"];

const SEVERITY_COLORS: Record<string, string> = {
  "P1 – Critical": "#ff4757",
  "P2 – High": "#ffa502",
  "P3 – Medium": "#1e90ff",
  "P4 – Low": "#2ed573",
};

const STATUS_ICONS: Record<string, React.ReactElement> = {
  open: <Clock className="w-3.5 h-3.5" style={{ color: "#ffa502" }} />,
  resolved: <CheckCircle2 className="w-3.5 h-3.5" style={{ color: "#2ed573" }} />,
  closed: <XCircle className="w-3.5 h-3.5" style={{ color: "#8b949e" }} />,
};

export default function MonitoringEscalation() {
  const { user } = useAuth();
  const [form, setForm] = useState({
    subject: "", platform: "", type: "", severity: "", sourceUrl: "", description: "", assignedTo: user?.name ?? ""
  });
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: escalations, refetch } = trpc.escalation.list.useQuery({ status: statusFilter === "all" ? undefined : statusFilter });
  const createMut = trpc.escalation.create.useMutation({
    onSuccess: () => {
      refetch();
      setForm({ subject: "", platform: "", type: "", severity: "", sourceUrl: "", description: "", assignedTo: user?.name ?? "" });
      toast.success("Escalation submitted");
    }
  });
  const updateMut = trpc.escalation.update.useMutation({ onSuccess: () => { refetch(); toast.success("Status updated"); } });

  const canSubmit = form.subject && form.platform && form.type && form.severity;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,71,87,0.15)", border: "1px solid rgba(255,71,87,0.3)" }}>
          <AlertTriangle className="w-5 h-5" style={{ color: "#ff4757" }} />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Monitoring Escalation</h1>
          <p className="text-xs text-muted-foreground">Submit and track content escalations for review</p>
        </div>
      </div>

      {/* Escalation form */}
      <div className="rounded-xl p-5 space-y-4" style={{ background: "rgba(255,71,87,0.06)", border: "1px solid rgba(255,71,87,0.2)" }}>
        <h2 className="text-sm font-semibold" style={{ color: "#ff4757" }}>New Escalation</h2>
        <div className="grid grid-cols-2 gap-3">
          <Input placeholder="Title / subject *" value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} className="col-span-2" />
          <Select value={form.platform} onValueChange={v => setForm(f => ({ ...f, platform: v }))}>
            <SelectTrigger><SelectValue placeholder="Platform *" /></SelectTrigger>
            <SelectContent>{PLATFORMS.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}>
            <SelectTrigger><SelectValue placeholder="Escalation type *" /></SelectTrigger>
            <SelectContent>{TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={form.severity} onValueChange={v => setForm(f => ({ ...f, severity: v }))}>
            <SelectTrigger><SelectValue placeholder="Severity *" /></SelectTrigger>
            <SelectContent>{SEVERITY.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
          </Select>
          <Input placeholder="Analyst name" value={form.assignedTo} onChange={e => setForm(f => ({ ...f, assignedTo: e.target.value }))} />
          <Input placeholder="URL / link to content" value={form.sourceUrl} onChange={e => setForm(f => ({ ...f, sourceUrl: e.target.value }))} className="col-span-2" />
          <Textarea placeholder="Description / context" rows={3} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="col-span-2" />
        </div>
        <Button disabled={!canSubmit || createMut.isPending} onClick={() => createMut.mutate({ subject: form.subject, platform: form.platform, severity: form.severity as "low"|"medium"|"high"|"critical", sourceUrl: form.sourceUrl, description: form.description, assignedTo: form.assignedTo, notes: form.type ? `Type: ${form.type}` : undefined })} style={{ background: "linear-gradient(135deg,#ff4757,#ffa502)", border: "none" }}>
          {createMut.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <AlertTriangle className="w-4 h-4 mr-2" />}
          Submit Escalation
        </Button>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted-foreground">Filter:</span>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="resolved">Resolved</SelectItem>
            <SelectItem value="closed">Closed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Escalation log */}
      {!escalations ? (
        <div className="flex items-center justify-center h-32"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
      ) : escalations.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <AlertTriangle className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No escalations found.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {escalations.map(e => (
            <div key={e.id} className="rounded-xl p-4" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    {STATUS_ICONS[e.status ?? "open"]}
                    <span className="font-semibold text-sm text-foreground">{e.subject}</span>
                    {e.severity && (
                      <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: "rgba(255,165,2,0.15)", color: "#ffa502" }}>
                        {e.severity}
                      </span>
                    )}
                    {e.platform && <Badge variant="outline" className="text-xs">{e.platform}</Badge>}
                    {e.notes && e.notes.startsWith("Type:") && <Badge variant="secondary" className="text-xs">{e.notes.replace("Type: ", "")}</Badge>}
                  </div>
                  {e.description && <p className="text-xs text-muted-foreground line-clamp-2 mb-1">{e.description}</p>}
                  {e.sourceUrl && <a href={e.sourceUrl} target="_blank" rel="noreferrer" className="text-xs text-blue-400 hover:underline truncate block">{e.sourceUrl}</a>}
                  <p className="text-xs text-muted-foreground mt-1">
                    {e.assignedTo && <span>By {e.assignedTo} · </span>}
                    {e.createdAt ? new Date(e.createdAt).toLocaleString() : ""}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  {(e.status === "open" || e.status === "in_progress") && (
                    <>
                      <Button size="sm" variant="outline" className="text-xs h-7" onClick={() => updateMut.mutate({ id: e.id, status: "escalated" as const })}>Escalate</Button>
                      <Button size="sm" variant="ghost" className="text-xs h-7" onClick={() => updateMut.mutate({ id: e.id, status: "closed" as const })}>Close</Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
