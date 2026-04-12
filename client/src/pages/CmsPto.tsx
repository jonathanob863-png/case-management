import { useState } from "react";
import { useRegions } from "@/hooks/useRegions";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ArrowLeft, Plus, CheckCircle2, XCircle, Clock, Calendar } from "lucide-react";
import { Link } from "wouter";

const TYPE_COLORS: Record<string, string> = {
  annual: "#2ed573", sick: "#ff4757", public_holiday: "#1e90ff",
  wfh: "#9c5fff", other: "#8b949e",
};
const TYPE_LABELS: Record<string, string> = {
  annual: "Annual Leave", sick: "Sick Leave", public_holiday: "Public Holiday",
  wfh: "WFH", other: "Other",
};
const STATUS_COLORS: Record<string, string> = {
  pending: "#ffa502", approved: "#2ed573", rejected: "#ff4757",
};
const REGION_COLORS: Record<string, string> = {
  EMEA: "#1e90ff", APAC: "#2ed573", AMER: "#ffa502",
};

export default function CmsPto() {
  const { regions: REGIONS } = useRegions();
  const utils = trpc.useUtils();
  const [regionFilter, setRegionFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    memberEmail: "", memberName: "", region: "",
    startDate: "", endDate: "", days: "1",
    type: "annual" as "annual" | "sick" | "public_holiday" | "wfh" | "other",
    notes: "",
  });

  const { data: requests = [], isLoading } = trpc.cms.pto.list.useQuery({
    region: regionFilter !== "all" ? regionFilter as any : undefined,
    status: statusFilter !== "all" ? statusFilter as any : undefined,
  });

  const { data: teamList = [] } = trpc.cms.team.list.useQuery({});

  const createMut = trpc.cms.pto.create.useMutation({
    onSuccess: () => {
      toast.success("PTO request submitted");
      setAddOpen(false);
      setForm({ memberEmail: "", memberName: "", region: "", startDate: "", endDate: "", days: "1", type: "annual", notes: "" });
      utils.cms.pto.list.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const approveMut = trpc.cms.pto.approve.useMutation({
    onSuccess: () => { toast.success("Approved"); utils.cms.pto.list.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  const rejectMut = trpc.cms.pto.reject.useMutation({
    onSuccess: () => { toast.success("Rejected"); utils.cms.pto.list.invalidate(); },
    onError: (e) => toast.error(e.message),
  });

  const pending = requests.filter(r => r.status === "pending");
  const approved = requests.filter(r => r.status === "approved");
  const totalDays = approved.reduce((s, r) => s + (r.days ?? 0), 0);

  return (
    <div className="min-h-screen bg-background text-foreground p-3 sm:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 sm:mb-6 gap-3">
        <div className="flex items-center gap-3">
          <Link href="/cms">
            <Button variant="outline" size="sm" className="border-border text-muted-foreground hover:text-foreground bg-transparent h-8 w-8 p-0">
              <ArrowLeft size={14} />
            </Button>
          </Link>
          <div>
            <h1 className="text-lg sm:text-2xl font-bold text-foreground">PTO Calendar</h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">Leave management and absence tracking</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={regionFilter} onValueChange={setRegionFilter}>
            <SelectTrigger className="w-28 bg-card border-border text-foreground h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-card border-border">
              <SelectItem value="all">All Regions</SelectItem>
              {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-28 bg-card border-border text-foreground h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-card border-border">
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" onClick={() => setAddOpen(true)} className="bg-primary hover:bg-[#1a7fd4] text-foreground">
            <Plus size={14} className="mr-1.5" /> Request PTO
          </Button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
        {[
          { label: "Pending Approval", value: pending.length, icon: <Clock size={16} />, color: "#ffa502" },
          { label: "Approved Requests", value: approved.length, icon: <CheckCircle2 size={16} />, color: "#2ed573" },
          { label: "Total Days Approved", value: `${totalDays}d`, icon: <Calendar size={16} />, color: "var(--primary)" },
        ].map(s => (
          <div key={s.label} className="bg-card border border-border rounded-lg p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg" style={{ background: `${s.color}22`, color: s.color }}>{s.icon}</div>
            <div>
              <div className="text-xl font-bold text-foreground">{s.value}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Pending section */}
      {pending.length > 0 && (
        <div className="mb-5">
          <h3 className="text-sm font-semibold text-[#ffa502] mb-2 flex items-center gap-1.5">
            <Clock size={13} /> Pending Approval ({pending.length})
          </h3>
          <div className="space-y-2">
            {pending.map(r => (
              <div key={r.id} className="bg-card border border-[#ffa502]/30 rounded-lg px-4 py-3 flex items-center gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-foreground text-sm">{r.memberName ?? r.memberEmail}</span>
                    <Badge className="text-xs h-4 px-1.5" style={{ background: `${REGION_COLORS[r.region ?? ""] ?? "#666"}22`, color: REGION_COLORS[r.region ?? ""] ?? "#666", borderColor: `${REGION_COLORS[r.region ?? ""] ?? "#666"}44` }}>{r.region}</Badge>
                    <Badge className="text-xs h-4 px-1.5" style={{ background: `${TYPE_COLORS[r.type ?? "annual"]}22`, color: TYPE_COLORS[r.type ?? "annual"], borderColor: `${TYPE_COLORS[r.type ?? "annual"]}44` }}>{TYPE_LABELS[r.type ?? "annual"]}</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {r.startDate ? new Date(r.startDate).toLocaleDateString() : "?"} → {r.endDate ? new Date(r.endDate).toLocaleDateString() : "?"} ({r.days ?? 1} day{(r.days ?? 1) !== 1 ? "s" : ""})
                    {r.notes && <span className="ml-2 text-muted-foreground">· {r.notes}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={() => approveMut.mutate({ id: r.id })} disabled={approveMut.isPending} className="h-7 text-xs bg-[#2ed573]/20 text-[#2ed573] hover:bg-[#2ed573]/30 border-[#2ed573]/30">
                    <CheckCircle2 size={12} className="mr-1" /> Approve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => rejectMut.mutate({ id: r.id })} disabled={rejectMut.isPending} className="h-7 text-xs border-[#ff4757]/30 text-[#ff4757] hover:bg-[#ff4757]/10 bg-transparent">
                    <XCircle size={12} className="mr-1" /> Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* All requests table */}
      <div>
        <h3 className="text-sm font-semibold text-foreground mb-2">All Requests</h3>
        {isLoading && <div className="text-center py-8 text-muted-foreground">Loading...</div>}
        {!isLoading && requests.length === 0 && (
          <div className="text-center py-10 text-muted-foreground">
            <Calendar size={28} className="mx-auto mb-2 opacity-40" />
            <p>No PTO requests found.</p>
          </div>
        )}
        <div className="space-y-1.5">
          {requests.map(r => (
            <div key={r.id} className="bg-card border border-border rounded-lg px-4 py-2.5 flex items-center gap-3">
              <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: STATUS_COLORS[r.status ?? "pending"] }} />
              <span className="text-sm text-foreground w-36 flex-shrink-0 truncate">{r.memberName ?? r.memberEmail}</span>
              <Badge className="text-xs h-4 px-1.5 flex-shrink-0" style={{ background: `${REGION_COLORS[r.region ?? ""] ?? "#666"}22`, color: REGION_COLORS[r.region ?? ""] ?? "#666", borderColor: `${REGION_COLORS[r.region ?? ""] ?? "#666"}44` }}>{r.region}</Badge>
              <Badge className="text-xs h-4 px-1.5 flex-shrink-0" style={{ background: `${TYPE_COLORS[r.type ?? "annual"]}22`, color: TYPE_COLORS[r.type ?? "annual"], borderColor: `${TYPE_COLORS[r.type ?? "annual"]}44` }}>{TYPE_LABELS[r.type ?? "annual"]}</Badge>
              <span className="text-xs text-muted-foreground flex-1">
                {r.startDate ? new Date(r.startDate).toLocaleDateString() : "?"} → {r.endDate ? new Date(r.endDate).toLocaleDateString() : "?"}
              </span>
              <span className="text-xs text-muted-foreground w-12 text-center">{r.days ?? 1}d</span>
              <Badge className="text-xs h-4 px-1.5 flex-shrink-0 capitalize" style={{ background: `${STATUS_COLORS[r.status ?? "pending"]}22`, color: STATUS_COLORS[r.status ?? "pending"], borderColor: `${STATUS_COLORS[r.status ?? "pending"]}44` }}>{r.status}</Badge>
              {r.approvedBy && <span className="text-xs text-muted-foreground w-24 truncate">by {r.approvedBy}</span>}
            </div>
          ))}
        </div>
      </div>

      {/* Add PTO Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle>Request PTO</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <Label className="text-xs text-muted-foreground">Team Member</Label>
              <Select value={form.memberEmail} onValueChange={v => {
                const m = teamList.find(t => t.email === v);
                setForm(f => ({ ...f, memberEmail: v, memberName: m?.name ?? f.memberName, region: (m?.region ?? f.region) as any }));
              }}>
                <SelectTrigger className="mt-1 bg-background border-border text-foreground">
                  <SelectValue placeholder="Select member..." />
                </SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {teamList.map(m => <SelectItem key={m.email} value={m.email}>{m.name} ({m.region})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Start Date</Label>
                <Input type="date" value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">End Date</Label>
                <Input type="date" value={form.endDate} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} className="mt-1 bg-background border-border text-foreground" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground">Days</Label>
                <Input type="number" min="0.5" step="0.5" value={form.days} onChange={e => setForm(f => ({ ...f, days: e.target.value }))} className="mt-1 bg-background border-border text-foreground" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Type</Label>
                <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v as any }))}>
                  <SelectTrigger className="mt-1 bg-background border-border text-foreground">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    {Object.entries(TYPE_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Notes</Label>
              <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Optional notes..." rows={2} className="mt-1 bg-background border-border text-foreground" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setAddOpen(false)} className="border-border text-muted-foreground bg-transparent">Cancel</Button>
              <Button onClick={() => {
                if (!form.memberEmail || !form.startDate || !form.endDate) return toast.error("Member, start and end dates required");
                createMut.mutate({
                  memberEmail: form.memberEmail,
                  memberName: form.memberName || undefined,
                  region: form.region,
                  startDate: new Date(form.startDate),
                  endDate: new Date(form.endDate),
                  days: parseFloat(form.days) || 1,
                  type: form.type,
                  notes: form.notes || undefined,
                });
              }} disabled={createMut.isPending} className="bg-primary hover:bg-[#1a7fd4] text-foreground">
                {createMut.isPending ? "Submitting..." : "Submit Request"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
