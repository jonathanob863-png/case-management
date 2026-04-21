import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Shield, Users, UserPlus, UserMinus, UserCheck, RefreshCw,
  ChevronDown, ChevronRight, CheckCircle2, Clock, AlertTriangle,
  Plus, X, Eye, Lock, Unlock, ClipboardList, BarChart2,
  ArrowRight, Settings, Trash2, Edit2, Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { STALE_STANDARD } from "../lib/queryConfig";

// ─── Helpers ─────────────────────────────────────────────────────────────────

const EVENT_TYPE_COLORS: Record<string, string> = {
  joiner: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  mover: "bg-blue-500/15 text-primary border-blue-500/30",
  leaver: "bg-red-500/15 text-red-400 border-red-500/30",
};

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  in_progress: "bg-blue-500/15 text-primary border-blue-500/30",
  completed: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  cancelled: "bg-muted/15 text-muted-foreground border-border/30",
  active: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  draft: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  revoked: "bg-red-500/15 text-red-400 border-red-500/30",
};

const CHECKLIST_STATUS_COLORS: Record<string, string> = {
  pending: "text-muted-foreground",
  in_progress: "text-primary",
  completed: "text-emerald-400",
  skipped: "text-muted-foreground",
  blocked: "text-red-400",
};

const CATEGORY_COLORS: Record<string, string> = {
  core: "bg-muted/20 text-foreground",
  intelligence: "bg-purple-500/20 text-purple-300",
  compliance: "bg-blue-500/20 text-primary",
  admin: "bg-red-500/20 text-red-300",
  operations: "bg-orange-500/20 text-orange-300",
  financial: "bg-emerald-500/20 text-emerald-300",
};

function StatCard({ icon, label, value, sub, color }: { icon: React.ReactNode; label: string; value: number; sub?: string; color: string }) {
  return (
    <div className="bg-card/60 border border-border/50 rounded-lg p-4 flex items-center gap-4">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${color}`}>{icon}</div>
      <div>
        <p className="text-2xl font-bold text-foreground">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}

// ─── IAM Roles Tab ───────────────────────────────────────────────────────────

function RolesTab() {
  const { data: roles = [], refetch, isLoading } = trpc.iam.listRoles.useQuery(undefined, { staleTime: STALE_STANDARD });
  const createRole = trpc.iam.createRole.useMutation({ onSuccess: () => { refetch(); toast.success("Role created"); setShowCreate(false); } });
  const deleteRole = trpc.iam.deleteRole.useMutation({ onSuccess: () => { refetch(); toast.success("Role deleted"); } });

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", category: "core" as const, permissions: "" });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-foreground">Role Catalogue</h3>
        <Button size="sm" onClick={() => setShowCreate(true)} className="bg-blue-600 hover:bg-blue-700">
          <Plus size={14} className="mr-1" /> New Role
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {roles.map((role: any) => (
          <div key={role.id} className="bg-card/60 border border-border/50 rounded-lg p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-foreground text-sm">{role.name}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${CATEGORY_COLORS[role.category] ?? "bg-muted text-foreground"}`}>{role.category}</span>
                  {role.is_system ? <span className="text-xs px-2 py-0.5 rounded-full bg-muted/60 text-muted-foreground">System</span> : null}
                </div>
                {role.description && <p className="text-xs text-muted-foreground mt-1">{role.description}</p>}
                <div className="flex flex-wrap gap-1 mt-2">
                  {(role.permissions ?? []).slice(0, 6).map((p: string) => (
                    <span key={p} className="text-xs bg-muted/60 text-foreground px-1.5 py-0.5 rounded font-mono">{p}</span>
                  ))}
                  {(role.permissions ?? []).length > 6 && (
                    <span className="text-xs text-muted-foreground">+{(role.permissions ?? []).length - 6} more</span>
                  )}
                </div>
              </div>
              {!role.is_system && (
                <Button variant="ghost" size="sm" className="text-red-400 hover:text-red-300 hover:bg-red-900/20 shrink-0"
                  onClick={() => { if (confirm("Delete this role?")) deleteRole.mutate({ id: role.id }); }}>
                  <Trash2 size={14} />
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="bg-background border-border text-foreground max-w-lg">
          <DialogHeader><DialogTitle>Create New Role</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Role name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className="bg-card border-border text-foreground" />
            <Textarea placeholder="Description" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              className="bg-card border-border text-foreground" rows={2} />
            <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v as any }))}>
              <SelectTrigger className="bg-card border-border text-foreground">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-card border-border">
                {["core", "intelligence", "compliance", "admin", "operations", "financial"].map(c => (
                  <SelectItem key={c} value={c} className="text-foreground">{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Textarea placeholder="Permissions (comma-separated, e.g. cases.read, reports.write)"
              value={form.permissions} onChange={e => setForm(f => ({ ...f, permissions: e.target.value }))}
              className="bg-card border-border text-foreground font-mono text-xs" rows={3} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)} className="border-border text-foreground">Cancel</Button>
            <Button className="bg-blue-600 hover:bg-blue-700" disabled={createRole.isPending}
              onClick={() => createRole.mutate({
                name: form.name,
                description: form.description,
                category: form.category,
                permissions: form.permissions.split(",").map(p => p.trim()).filter(Boolean),
              })}>
              {createRole.isPending ? "Creating..." : "Create Role"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── User Assignments Tab ─────────────────────────────────────────────────────

function AssignmentsTab() {
  const { data: allAssignments = [], refetch } = trpc.iam.getAllUserRoles.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: roles = [] } = trpc.iam.listRoles.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: users = [] } = trpc.admin.listUsers.useQuery(undefined, { staleTime: STALE_STANDARD });
  const assignRole = trpc.iam.assignRole.useMutation({ onSuccess: () => { refetch(); toast.success("Role assigned"); setShowAssign(false); } });
  const revokeRole = trpc.iam.revokeRole.useMutation({ onSuccess: () => { refetch(); toast.success("Role revoked"); } });

  const [showAssign, setShowAssign] = useState(false);
  const [form, setForm] = useState({ userId: "", roleId: "", notes: "" });

  // Group by user
  const byUser = (allAssignments as any[]).reduce((acc: any, a: any) => {
    const key = a.user_id;
    if (!acc[key]) acc[key] = { user_name: a.user_name, user_email: a.user_email, user_id: a.user_id, roles: [] };
    acc[key].roles.push(a);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-foreground">User Role Assignments</h3>
        <Button size="sm" onClick={() => setShowAssign(true)} className="bg-blue-600 hover:bg-blue-700">
          <Plus size={14} className="mr-1" /> Assign Role
        </Button>
      </div>

      {Object.values(byUser).length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <Users size={32} className="mx-auto mb-3 opacity-40" />
          <p>No role assignments yet. Assign roles to users to get started.</p>
        </div>
      )}

      <div className="space-y-3">
        {Object.values(byUser).map((u: any) => (
          <div key={u.user_id} className="bg-card/60 border border-border/50 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-foreground text-xs font-bold">
                {u.user_name?.[0]?.toUpperCase() ?? "?"}
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">{u.user_name}</p>
                <p className="text-xs text-muted-foreground">{u.user_email}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {u.roles.map((r: any) => (
                <div key={r.id} className="flex items-center gap-1.5 bg-muted/60 rounded-full px-3 py-1">
                  <span className={`text-xs px-1.5 py-0.5 rounded-full ${CATEGORY_COLORS[r.category] ?? ""}`}>{r.category}</span>
                  <span className="text-xs text-foreground">{r.role_name}</span>
                  <button onClick={() => { if (confirm(`Revoke ${r.role_name} from ${u.user_name}?`)) revokeRole.mutate({ userId: u.user_id, roleId: r.role_id }); }}
                    className="text-muted-foreground hover:text-red-400 ml-1">
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <Dialog open={showAssign} onOpenChange={setShowAssign}>
        <DialogContent className="bg-background border-border text-foreground max-w-md">
          <DialogHeader><DialogTitle>Assign Role to User</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Select value={form.userId} onValueChange={v => setForm(f => ({ ...f, userId: v }))}>
              <SelectTrigger className="bg-card border-border text-foreground">
                <SelectValue placeholder="Select user..." />
              </SelectTrigger>
              <SelectContent className="bg-card border-border">
                {(users as any[]).map((u: any) => (
                  <SelectItem key={u.id} value={String(u.id)} className="text-foreground">{u.name} ({u.email})</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={form.roleId} onValueChange={v => setForm(f => ({ ...f, roleId: v }))}>
              <SelectTrigger className="bg-card border-border text-foreground">
                <SelectValue placeholder="Select role..." />
              </SelectTrigger>
              <SelectContent className="bg-card border-border">
                {(roles as any[]).map((r: any) => (
                  <SelectItem key={r.id} value={String(r.id)} className="text-foreground">{r.name} ({r.category})</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Textarea placeholder="Notes (optional)" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              className="bg-card border-border text-foreground" rows={2} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAssign(false)} className="border-border text-foreground">Cancel</Button>
            <Button className="bg-blue-600 hover:bg-blue-700" disabled={!form.userId || !form.roleId || assignRole.isPending}
              onClick={() => assignRole.mutate({ userId: Number(form.userId), roleId: Number(form.roleId), notes: form.notes || undefined })}>
              {assignRole.isPending ? "Assigning..." : "Assign Role"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Access Reviews Tab ───────────────────────────────────────────────────────

function AccessReviewsTab() {
  const { data: reviews = [], refetch } = trpc.iam.listAccessReviews.useQuery(undefined, { staleTime: STALE_STANDARD });
  const createReview = trpc.iam.createAccessReview.useMutation({ onSuccess: () => { refetch(); toast.success("Access review created and populated"); setShowCreate(false); } });
  const startReview = trpc.iam.startAccessReview.useMutation({ onSuccess: () => { refetch(); toast.success("Review started"); } });
  const completeReview = trpc.iam.completeAccessReview.useMutation({ onSuccess: () => { refetch(); toast.success("Review completed"); } });

  const [showCreate, setShowCreate] = useState(false);
  const [selectedReview, setSelectedReview] = useState<number | null>(null);
  const [form, setForm] = useState({ name: "", description: "" });

  const { data: decisions = [] } = trpc.iam.getReviewDecisions.useQuery(
    { reviewId: selectedReview! }, { staleTime: STALE_STANDARD, enabled: !!selectedReview });
  const submitDecision = trpc.iam.submitDecision.useMutation({ onSuccess: () => { toast.success("Decision recorded"); } });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-foreground">Access Review Campaigns</h3>
        <Button size="sm" onClick={() => setShowCreate(true)} className="bg-blue-600 hover:bg-blue-700">
          <Plus size={14} className="mr-1" /> New Review
        </Button>
      </div>

      {(reviews as any[]).length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <ClipboardList size={32} className="mx-auto mb-3 opacity-40" />
          <p>No access reviews yet. Create a campaign to review all user-role assignments.</p>
        </div>
      )}

      <div className="space-y-3">
        {(reviews as any[]).map((r: any) => (
          <div key={r.id} className="bg-card/60 border border-border/50 rounded-lg p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-foreground text-sm">{r.name}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_COLORS[r.status] ?? ""}`}>{r.status}</span>
                </div>
                {r.description && <p className="text-xs text-muted-foreground mt-1">{r.description}</p>}
                <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                  <span>{r.total_decisions ?? 0} total decisions</span>
                  <span className="text-yellow-400">{r.pending_decisions ?? 0} pending</span>
                  {r.reviewer_name && <span>Reviewer: {r.reviewer_name}</span>}
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                {r.status === "draft" && (
                  <Button size="sm" variant="outline" className="border-blue-500/50 text-primary hover:bg-primary/10"
                    onClick={() => startReview.mutate({ reviewId: r.id })}>Start</Button>
                )}
                {r.status === "active" && (
                  <>
                    <Button size="sm" variant="outline" className="border-border text-foreground"
                      onClick={() => setSelectedReview(r.id === selectedReview ? null : r.id)}>
                      <Eye size={13} className="mr-1" /> Review
                    </Button>
                    <Button size="sm" variant="outline" className="border-emerald-500/50 text-emerald-400 hover:bg-emerald-900/20"
                      onClick={() => completeReview.mutate({ reviewId: r.id })}>Complete</Button>
                  </>
                )}
              </div>
            </div>

            {selectedReview === r.id && (decisions as any[]).length > 0 && (
              <div className="mt-4 border-t border-border/50 pt-4 space-y-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Decisions</p>
                {(decisions as any[]).map((d: any) => (
                  <div key={d.id} className="flex items-center gap-3 bg-background/40 rounded p-2">
                    <div className="flex-1 min-w-0">
                      <span className="text-sm text-foreground">{d.user_name}</span>
                      <span className="text-muted-foreground mx-2">→</span>
                      <span className="text-sm text-foreground">{d.role_name}</span>
                    </div>
                    {d.decision === "pending" ? (
                      <div className="flex gap-2">
                        <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 h-7 text-xs"
                          onClick={() => submitDecision.mutate({ reviewId: r.id, userId: d.user_id, roleId: d.role_id, decision: "approve" })}>
                          Approve
                        </Button>
                        <Button size="sm" className="bg-red-600 hover:bg-red-700 h-7 text-xs"
                          onClick={() => submitDecision.mutate({ reviewId: r.id, userId: d.user_id, roleId: d.role_id, decision: "revoke" })}>
                          Revoke
                        </Button>
                      </div>
                    ) : (
                      <span className={`text-xs font-semibold ${d.decision === "approve" ? "text-emerald-400" : "text-red-400"}`}>
                        {d.decision === "approve" ? "✓ Approved" : "✗ Revoked"}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="bg-background border-border text-foreground max-w-md">
          <DialogHeader><DialogTitle>Create Access Review Campaign</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Campaign name (e.g. Q2 2026 Access Review)" value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="bg-card border-border text-foreground" />
            <Textarea placeholder="Description" value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="bg-card border-border text-foreground" rows={2} />
            <p className="text-xs text-muted-foreground">All current user-role assignments will be auto-populated for review.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)} className="border-border text-foreground">Cancel</Button>
            <Button className="bg-blue-600 hover:bg-blue-700" disabled={!form.name || createReview.isPending}
              onClick={() => createReview.mutate({ name: form.name, description: form.description })}>
              {createReview.isPending ? "Creating..." : "Create Review"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── JML Events Tab ───────────────────────────────────────────────────────────

function JmlTab() {
  const { data: events = [], refetch } = trpc.jml.list.useQuery({ type: "all" });
  const { data: stats } = trpc.jml.getStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const createEvent = trpc.jml.create.useMutation({ onSuccess: () => { refetch(); toast.success("JML event created with checklist"); setShowCreate(false); } });
  const updateStatus = trpc.jml.updateStatus.useMutation({ onSuccess: () => refetch() });
  const updateItem = trpc.jml.updateChecklistItem.useMutation({ onSuccess: () => refetch() });
  const deleteEvent = trpc.jml.delete.useMutation({ onSuccess: () => { refetch(); toast.success("Event deleted"); } });

  const [showCreate, setShowCreate] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [filterType, setFilterType] = useState("all");
  type JmlEventType = "joiner" | "mover" | "leaver";
  const [form, setForm] = useState<{
    event_type: JmlEventType;
    user_name: string; user_email: string; department: string; job_title: string;
    effective_date: string; notes: string;
  }>({
    event_type: "joiner",
    user_name: "", user_email: "", department: "", job_title: "",
    effective_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    notes: "",
  });

  const { data: eventDetail } = trpc.jml.getById.useQuery(
    { id: expandedId! }, { staleTime: STALE_STANDARD, enabled: !!expandedId });

  const filtered = (events as any[]).filter((e: any) => filterType === "all" || e.event_type === filterType);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard icon={<UserPlus size={18} />} label="Joiners" value={stats?.joiners ?? 0} color="bg-emerald-500/20 text-emerald-400" />
        <StatCard icon={<ArrowRight size={18} />} label="Movers" value={stats?.movers ?? 0} color="bg-blue-500/20 text-primary" />
        <StatCard icon={<UserMinus size={18} />} label="Leavers" value={stats?.leavers ?? 0} color="bg-red-500/20 text-red-400" />
        <StatCard icon={<Clock size={18} />} label="Pending" value={stats?.pending ?? 0} color="bg-yellow-500/20 text-yellow-400" />
        <StatCard icon={<RefreshCw size={18} />} label="In Progress" value={stats?.inProgress ?? 0} color="bg-blue-500/20 text-primary" />
        <StatCard icon={<AlertTriangle size={18} />} label="Overdue" value={stats?.overdue ?? 0} color="bg-red-500/20 text-red-400" />
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-2">
          {["all", "joiner", "mover", "leaver"].map(t => (
            <button key={t} onClick={() => setFilterType(t)}
              className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${filterType === t ? "bg-blue-600 border-blue-500 text-foreground" : "border-border text-muted-foreground hover:border-border"}`}>
              {t === "all" ? "All" : t.charAt(0).toUpperCase() + t.slice(1) + "s"}
            </button>
          ))}
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)} className="bg-blue-600 hover:bg-blue-700">
          <Plus size={14} className="mr-1" /> New Event
        </Button>
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <UserCheck size={32} className="mx-auto mb-3 opacity-40" />
          <p>No JML events yet. Create a Joiner, Mover, or Leaver event to begin.</p>
        </div>
      )}

      <div className="space-y-3">
        {filtered.map((e: any) => (
          <div key={e.id} className="bg-card/60 border border-border/50 rounded-lg overflow-hidden">
            <div className="p-4 flex items-start gap-3">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                e.event_type === "joiner" ? "bg-emerald-500/20" : e.event_type === "mover" ? "bg-blue-500/20" : "bg-red-500/20"
              }`}>
                {e.event_type === "joiner" ? <UserPlus size={16} className="text-emerald-400" />
                  : e.event_type === "mover" ? <ArrowRight size={16} className="text-primary" />
                  : <UserMinus size={16} className="text-red-400" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-foreground text-sm">{e.user_name}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${EVENT_TYPE_COLORS[e.event_type] ?? ""}`}>{e.event_type}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_COLORS[e.status] ?? ""}`}>{e.status.replace("_", " ")}</span>
                </div>
                <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                  {e.department && <span>{e.department}</span>}
                  {e.job_title && <span>{e.job_title}</span>}
                  <span>Effective: {new Date(e.effective_date).toLocaleDateString()}</span>
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground"
                  onClick={() => setExpandedId(expandedId === e.id ? null : e.id)}>
                  {expandedId === e.id ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </Button>
                <Button variant="ghost" size="sm" className="text-red-400 hover:text-red-300 hover:bg-red-900/20"
                  onClick={() => { if (confirm("Delete this JML event?")) deleteEvent.mutate({ id: e.id }); }}>
                  <Trash2 size={14} />
                </Button>
              </div>
            </div>

            {expandedId === e.id && eventDetail && (
              <div className="border-t border-border/50 p-4 bg-background/40">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Checklist ({eventDetail.checklist?.filter((i: any) => i.status === "completed").length ?? 0}/{eventDetail.checklist?.length ?? 0} complete)</p>
                  {e.status !== "completed" && (
                    <div className="flex gap-2">
                      {e.status === "pending" && (
                        <Button size="sm" variant="outline" className="border-blue-500/50 text-primary h-7 text-xs"
                          onClick={() => updateStatus.mutate({ id: e.id, status: "in_progress" })}>Start</Button>
                      )}
                      <Button size="sm" variant="outline" className="border-border text-muted-foreground h-7 text-xs"
                        onClick={() => updateStatus.mutate({ id: e.id, status: "cancelled" })}>Cancel</Button>
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  {(eventDetail.checklist ?? []).map((item: any) => (
                    <div key={item.id} className="flex items-center gap-3 py-1.5 px-2 rounded hover:bg-card/40">
                      <button onClick={() => updateItem.mutate({ itemId: item.id, status: item.status === "completed" ? "pending" : "completed" })}
                        className={`shrink-0 ${CHECKLIST_STATUS_COLORS[item.status] ?? "text-muted-foreground"}`}>
                        <CheckCircle2 size={16} className={item.status === "completed" ? "fill-emerald-500/20" : ""} />
                      </button>
                      <span className={`text-sm flex-1 ${item.status === "completed" ? "line-through text-muted-foreground" : "text-foreground"}`}>
                        {item.task_name}
                      </span>
                      <span className="text-xs text-muted-foreground shrink-0">{item.task_category}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="bg-background border-border text-foreground max-w-lg">
          <DialogHeader><DialogTitle>Create JML Event</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-2">
              {(["joiner", "mover", "leaver"] as const).map(t => (
                <button key={t} onClick={() => setForm(f => ({ ...f, event_type: t }))}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-colors ${form.event_type === t
                    ? t === "joiner" ? "bg-emerald-600 border-emerald-500 text-foreground"
                      : t === "mover" ? "bg-blue-600 border-blue-500 text-foreground"
                      : "bg-red-600 border-red-500 text-foreground"
                    : "border-border text-muted-foreground hover:border-border"}`}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
            <Input placeholder="Full name *" value={form.user_name} onChange={e => setForm(f => ({ ...f, user_name: e.target.value }))}
              className="bg-card border-border text-foreground" />
            <Input placeholder="Email address" value={form.user_email} onChange={e => setForm(f => ({ ...f, user_email: e.target.value }))}
              className="bg-card border-border text-foreground" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input placeholder="Department" value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))}
                className="bg-card border-border text-foreground" />
              <Input placeholder="Job title" value={form.job_title} onChange={e => setForm(f => ({ ...f, job_title: e.target.value }))}
                className="bg-card border-border text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Effective Date *</label>
              <Input type="date" value={form.effective_date} onChange={e => setForm(f => ({ ...f, effective_date: e.target.value }))}
                className="bg-card border-border text-foreground" />
            </div>
            <Textarea placeholder="Notes" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              className="bg-card border-border text-foreground" rows={2} />
            <p className="text-xs text-muted-foreground">A standard checklist will be auto-generated based on the event type.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)} className="border-border text-foreground">Cancel</Button>
            <Button className="bg-blue-600 hover:bg-blue-700" disabled={!form.user_name || !form.effective_date || createEvent.isPending}
              onClick={() => createEvent.mutate({
                event_type: form.event_type,
                user_name: form.user_name,
                user_email: form.user_email || undefined,
                department: form.department || undefined,
                job_title: form.job_title || undefined,
                effective_date: new Date(form.effective_date).getTime(),
                notes: form.notes || undefined,
              })}>
              {createEvent.isPending ? "Creating..." : "Create Event"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const TABS = [
  { id: "jml", label: "JML Lifecycle", icon: <UserCheck size={16} /> },
  { id: "roles", label: "Role Catalogue", icon: <Shield size={16} /> },
  { id: "assignments", label: "User Assignments", icon: <Users size={16} /> },
  { id: "reviews", label: "Access Reviews", icon: <ClipboardList size={16} /> },
];

export default function IdentityGovernance() {
  const [activeTab, setActiveTab] = useState("jml");
  const { data: iamStats } = trpc.iam.getStats.useQuery(undefined, { staleTime: STALE_STANDARD });

  return (
    <div className="min-h-screen bg-background text-foreground p-6">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Shield size={24} className="text-primary" /> Identity & Access Governance
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            IAM role management, IGA access reviews, and JML lifecycle automation
          </p>
        </div>

        {/* Stats bar */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <StatCard icon={<Shield size={18} />} label="Roles" value={iamStats?.totalRoles ?? 0} color="bg-blue-500/20 text-primary" />
          <StatCard icon={<Users size={18} />} label="Assignments" value={iamStats?.totalAssignments ?? 0} color="bg-purple-500/20 text-purple-400" />
          <StatCard icon={<ClipboardList size={18} />} label="Active Reviews" value={iamStats?.activeReviews ?? 0} color="bg-orange-500/20 text-orange-400" />
          <StatCard icon={<Clock size={18} />} label="Pending Decisions" value={iamStats?.pendingDecisions ?? 0} color="bg-yellow-500/20 text-yellow-400" />
          <StatCard icon={<AlertTriangle size={18} />} label="Expiring Soon" value={iamStats?.expiringSoon ?? 0} color="bg-red-500/20 text-red-400" />
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-card/60 p-1 rounded-lg border border-border/50 w-fit">
          {TABS.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === tab.id ? "bg-blue-600 text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}>
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div>
          {activeTab === "jml" && <JmlTab />}
          {activeTab === "roles" && <RolesTab />}
          {activeTab === "assignments" && <AssignmentsTab />}
          {activeTab === "reviews" && <AccessReviewsTab />}
        </div>
      </div>
    </div>
  );
}
