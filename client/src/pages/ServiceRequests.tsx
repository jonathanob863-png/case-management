import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { useRegions } from "@/hooks/useRegions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  Plus, ChevronRight, ChevronLeft, CheckCircle, Clock, XCircle,
  AlertTriangle, User, Shield, FileText, MapPin, Loader2,
  ThumbsUp, ThumbsDown, MessageSquare, RefreshCw, Briefcase,
  Eye, Activity, Zap, Search, Lock
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

// ─── Constants ────────────────────────────────────────────────────────────────
const SERVICE_CATEGORIES = [
  {
    category: "Monitoring",
    color: "var(--primary)",
    icon: <Eye className="h-5 w-5" />,
    types: [
      { value: "monitoring_individual", label: "Subject Monitoring — Individual", desc: "Continuous open-source monitoring of a named individual across social, news, and web sources." },
      { value: "monitoring_incident",   label: "Incident Monitoring",             desc: "Real-time tracking of a developing incident, event, or crisis situation." },
    ],
  },
  {
    category: "Reports & Investigations",
    color: "#9c5fff",
    icon: <FileText className="h-5 w-5" />,
    types: [
      { value: "orp",       label: "Online Risk Profile (ORP)",         desc: "Comprehensive open-source profile of an individual's digital footprint and risk indicators." },
      { value: "ir",        label: "Investigation Report (IR)",          desc: "Structured investigation into a specific incident, allegation, or subject." },
      { value: "ddrs",      label: "Due Diligence Research Summary",     desc: "Background and integrity check for third-party relationships, partnerships, or hires." },
      { value: "ra",        label: "Risk Assessment (ERA/TRA)",          desc: "Event or travel risk assessment for a location, event, or journey." },
      { value: "fincrime",  label: "Financial Crime Investigation",      desc: "Investigation into financial fraud, money laundering, or sanctions exposure." },
      { value: "crypto",    label: "Crypto Investigation",               desc: "Blockchain transaction tracing and crypto asset investigation." },
    ],
  },
  {
    category: "Location & Personnel",
    color: "#2ed573",
    icon: <MapPin className="h-5 w-5" />,
    types: [
      { value: "location_monitor", label: "Location / Personnel Monitoring", desc: "Register an office, event venue, or travelling individual for proximity-based RAZOR alerts." },
    ],
  },
  {
    category: "Compliance",
    color: "#ffa502",
    icon: <Shield className="h-5 w-5" />,
    types: [
      { value: "gdpr_dsar",    label: "GDPR Data Subject Access Request", desc: "Process a formal DSAR from a data subject requesting access to their personal data." },
      { value: "gdpr_erasure", label: "GDPR Right to Erasure",            desc: "Process a formal erasure request (right to be forgotten) from a data subject." },
    ],
  },
  {
    category: "Other",
    color: "var(--muted-foreground)",
    icon: <Briefcase className="h-5 w-5" />,
    types: [
      { value: "other", label: "Other / Ad-hoc Request", desc: "Any other intelligence or operations support request not covered above." },
    ],
  },
];

const SUBJECT_TYPES = ["Individual", "Organisation", "Asset", "Location", "Event"];

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  pending_gdpr:     { label: "Pending GDPR",    color: "text-yellow-400 border-yellow-400/30 bg-yellow-400/10", icon: <Shield className="h-3 w-3" /> },
  pending_approval: { label: "Pending Approval", color: "text-primary border-blue-400/30 bg-blue-400/10",     icon: <Clock className="h-3 w-3" /> },
  approved:         { label: "Approved",          color: "text-green-400 border-green-400/30 bg-green-400/10",  icon: <CheckCircle className="h-3 w-3" /> },
  active:           { label: "Active",            color: "text-teal-400 border-teal-400/30 bg-teal-400/10",     icon: <Activity className="h-3 w-3" /> },
  completed:        { label: "Completed",         color: "text-muted-foreground border-slate-400/30 bg-slate-400/10", icon: <CheckCircle className="h-3 w-3" /> },
  rejected:         { label: "Rejected",          color: "text-red-400 border-red-400/30 bg-red-400/10",       icon: <XCircle className="h-3 w-3" /> },
};

const PRIORITY_LABELS: Record<string, string> = { low: "Low", medium: "Medium", high: "High", critical: "Critical" };

// ─── Helpers ──────────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, color: "text-muted-foreground", icon: null };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${cfg.color}`}>
      {cfg.icon}{cfg.label}
    </span>
  );
}

function ServiceTypeIcon({ type }: { type: string }) {
  if (type.startsWith("monitoring")) return <Eye className="h-4 w-4 text-primary" />;
  if (["orp","ir","ddrs","ra","fincrime","crypto"].includes(type)) return <FileText className="h-4 w-4 text-purple-400" />;
  if (type === "location_monitor") return <MapPin className="h-4 w-4 text-green-400" />;
  if (type.startsWith("gdpr")) return <Shield className="h-4 w-4 text-yellow-400" />;
  return <Briefcase className="h-4 w-4 text-muted-foreground" />;
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function ServiceRequests() {
  const { regions: SUBJECT_REGIONS } = useRegions();
  const [activeTab, setActiveTab] = useState<string>("pending_approval");
  const [showNewRequest, setShowNewRequest] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [showApproveDialog, setShowApproveDialog] = useState<any>(null);
  const [showRejectDialog, setShowRejectDialog] = useState<any>(null);
  const [rejectNotes, setRejectNotes] = useState("");
  const [approveNotes, setApproveNotes] = useState("");
  const [overrideAnalyst, setOverrideAnalyst] = useState("");
  const [overrideTemplate, setOverrideTemplate] = useState("");
  const { data: templates = [] } = trpc.cms.templates.list.useQuery(undefined, { staleTime: STALE_STANDARD });
  const [newComment, setNewComment] = useState("");

  const { data: requests = [], refetch } = trpc.serviceRequests.list.useQuery({ status: activeTab === "all" ? undefined : activeTab, limit: 100 });
  const { data: stats } = trpc.serviceRequests.getStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: requestDetail, refetch: refetchDetail } = trpc.serviceRequests.get.useQuery(
    { id: selectedRequest?.id }, { staleTime: STALE_STANDARD, enabled: !!selectedRequest?.id });

  const approveMutation = trpc.serviceRequests.approve.useMutation({
    onSuccess: (d: any) => {
      toast.success(`Request approved${d.caseId ? ` — Case #${d.caseId} created` : ""}`);
      setShowApproveDialog(null); setApproveNotes(""); setOverrideAnalyst("");
      refetch(); refetchDetail();
    },
    onError: (e: any) => toast.error("Approval failed", { description: e.message }),
  });

  const rejectMutation = trpc.serviceRequests.reject.useMutation({
    onSuccess: () => {
      toast.success("Request rejected");
      setShowRejectDialog(null); setRejectNotes("");
      refetch(); refetchDetail();
    },
    onError: (e: any) => toast.error("Rejection failed", { description: e.message }),
  });

  const commentMutation = trpc.serviceRequests.addComment.useMutation({
    onSuccess: () => { setNewComment(""); refetchDetail(); },
    onError: (e: any) => toast.error("Comment failed", { description: e.message }),
  });

  const tabs = [
    { key: "pending_gdpr",     label: "GDPR Pending",    count: Number(stats?.pendingGdpr || 0) },
    { key: "pending_approval", label: "Awaiting Approval", count: Number(stats?.pendingApproval || 0) },
    { key: "active",           label: "Active",           count: Number(stats?.active || 0) },
    { key: "completed",        label: "Completed",        count: 0 },
    { key: "rejected",         label: "Rejected",         count: 0 },
    { key: "all",              label: "All",              count: Number(stats?.total || 0) },
  ];

  const getServiceLabel = (type: string) => {
    for (const cat of SERVICE_CATEGORIES) {
      const found = cat.types.find(t => t.value === type);
      if (found) return found.label;
    }
    return type;
  };

  return (
    <>
      <div className="p-4 md:p-6 space-y-4 md:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Service Requests</h1>
            <p className="text-muted-foreground text-sm mt-1">Submit, track, and approve intelligence & operations service requests</p>
          </div>
          <Button onClick={() => setShowNewRequest(true)}>
            <Plus className="h-4 w-4 mr-2" />New Request
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            { label: "Total", value: stats?.total || 0, color: "var(--muted-foreground)" },
            { label: "GDPR Pending", value: stats?.pendingGdpr || 0, color: "#ffa502" },
            { label: "Awaiting Approval", value: stats?.pendingApproval || 0, color: "var(--primary)" },
            { label: "Active", value: stats?.active || 0, color: "#2ed573" },
            { label: "Rejected", value: stats?.rejected || 0, color: "#f85149" },
          ].map(s => (
            <Card key={s.label} className="bg-card border-border">
              <CardContent className="p-4">
                <p className="text-2xl font-bold" style={{ color: s.color }}>{String(s.value)}</p>
                <p className="text-muted-foreground text-xs mt-1">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-border pb-0 overflow-x-auto">
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.key
                  ? "border-blue-500 text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
              {tab.count > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-xs bg-muted text-foreground">{tab.count}</span>
              )}
            </button>
          ))}
        </div>

        {/* Requests List + Detail Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          {/* List */}
          <div className="lg:col-span-2 space-y-2">
            {requests.length === 0 ? (
              <div className="text-center py-12">
                <Briefcase className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground">No requests in this category.</p>
              </div>
            ) : (
              requests.map((req: any) => (
                <div
                  key={req.id}
                  onClick={() => setSelectedRequest(req)}
                  className={`p-4 rounded-lg border cursor-pointer transition-colors ${
                    selectedRequest?.id === req.id
                      ? "border-blue-500/50 bg-blue-500/5"
                      : "border-border bg-card hover:border-border"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <ServiceTypeIcon type={req.requestType} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-foreground text-sm font-medium truncate">{getServiceLabel(req.requestType)}</p>
                        <StatusBadge status={req.status} />
                      </div>
                      {req.subjectName && <p className="text-muted-foreground text-xs mt-0.5">Subject: {req.subjectName}</p>}
                      <p className="text-muted-foreground text-xs mt-0.5">{req.requesterName} · {new Date(req.createdAt).toLocaleDateString()}</p>
                      {req.assignedAnalystName && (
                        <p className="text-primary text-xs mt-0.5 flex items-center gap-1">
                          <User className="h-3 w-3" />{req.assignedAnalystName}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Detail Panel */}
          <div className="lg:col-span-3">
            {selectedRequest ? (
              <RequestDetailPanel
                request={requestDetail || selectedRequest}
                onApprove={() => setShowApproveDialog(selectedRequest)}
                onReject={() => setShowRejectDialog(selectedRequest)}
                newComment={newComment}
                setNewComment={setNewComment}
                onAddComment={() => commentMutation.mutate({ requestId: selectedRequest.id, content: newComment })}
                commentPending={commentMutation.isPending}
                getServiceLabel={getServiceLabel}
              />
            ) : (
              <div className="flex items-center justify-center h-64 rounded-lg border border-border bg-card/50">
                <div className="text-center">
                  <Eye className="h-10 w-10 text-muted-foreground mx-auto mb-2" />
                  <p className="text-muted-foreground">Select a request to view details</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* New Request Dialog */}
      {showNewRequest && (
        <NewRequestDialog
          onClose={() => setShowNewRequest(false)}
          onSuccess={() => { setShowNewRequest(false); refetch(); }}
        />
      )}

      {/* Approve Dialog */}
      <Dialog open={!!showApproveDialog} onOpenChange={() => setShowApproveDialog(null)}>
        <DialogContent className="bg-card border-border">
          <DialogHeader><DialogTitle className="text-foreground">Approve Request</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-foreground">Product Template (auto-detected, override if needed)</Label>
              <Select value={overrideTemplate} onValueChange={setOverrideTemplate}>
                <SelectTrigger className="bg-muted border-border text-foreground">
                  <SelectValue placeholder="Auto-detect from request type" />
                </SelectTrigger>
                <SelectContent className="bg-card border-border max-h-60">
                  <SelectItem value="auto">Auto-detect from request type</SelectItem>
                  {(templates as any[]).map((t: any) => (
                    <SelectItem key={t.id} value={t.name}>{t.name} ({t.defaultPhc || 0}h PHC)</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-foreground">Override Analyst Assignment (optional)</Label>
              <Input value={overrideAnalyst} onChange={e => setOverrideAnalyst(e.target.value)} placeholder="Leave blank to keep auto-assigned analyst" className="bg-muted border-border text-foreground" />
            </div>
            <div>
              <Label className="text-foreground">Manager Notes (optional)</Label>
              <Textarea value={approveNotes} onChange={e => setApproveNotes(e.target.value)} placeholder="Any notes for the analyst or requester..." className="bg-muted border-border text-foreground" rows={3} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowApproveDialog(null)}>Cancel</Button>
              <Button
                className="bg-green-600 hover:bg-green-700"
                onClick={() => approveMutation.mutate({ id: showApproveDialog.id, managerNotes: approveNotes, overrideAnalystName: overrideAnalyst || undefined })}
                disabled={approveMutation.isPending}
              >
                {approveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <ThumbsUp className="h-4 w-4 mr-2" />}
                Approve & Create Case
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={!!showRejectDialog} onOpenChange={() => setShowRejectDialog(null)}>
        <DialogContent className="bg-card border-border">
          <DialogHeader><DialogTitle className="text-foreground">Reject Request</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-foreground">Reason for Rejection *</Label>
              <Textarea value={rejectNotes} onChange={e => setRejectNotes(e.target.value)} placeholder="Provide a reason so the requester understands the decision..." className="bg-muted border-border text-foreground" rows={4} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowRejectDialog(null)}>Cancel</Button>
              <Button
                variant="destructive"
                onClick={() => rejectMutation.mutate({ id: showRejectDialog.id, managerNotes: rejectNotes })}
                disabled={!rejectNotes.trim() || rejectMutation.isPending}
              >
                {rejectMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <ThumbsDown className="h-4 w-4 mr-2" />}
                Reject Request
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

    </>
  );
}

// ─── Request Detail Panel ─────────────────────────────────────────────────────
function RequestDetailPanel({ request, onApprove, onReject, newComment, setNewComment, onAddComment, commentPending, getServiceLabel }: any) {
  const details = request.requestDetails || {};

  return (
    <Card className="bg-card border-border">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-foreground text-base">{getServiceLabel(request.requestType)}</CardTitle>
            <p className="text-muted-foreground text-xs mt-1">Request #{request.id} · {new Date(request.createdAt).toLocaleString()}</p>
          </div>
          <StatusBadge status={request.status} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Requester */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <p className="text-muted-foreground text-xs mb-1">Requester</p>
            <p className="text-foreground text-sm">{request.requesterName}</p>
            <p className="text-muted-foreground text-xs">{request.requesterEmail}</p>
            {request.requesterTeam && <p className="text-muted-foreground text-xs">{request.requesterTeam}</p>}
          </div>
          {request.subjectName && (
            <div>
              <p className="text-muted-foreground text-xs mb-1">Subject</p>
              <p className="text-foreground text-sm">{request.subjectName}</p>
              {request.subjectType && <p className="text-muted-foreground text-xs">{request.subjectType}</p>}
              {request.subjectNationality && <p className="text-muted-foreground text-xs">{request.subjectNationality} · {request.subjectRegion}</p>}
            </div>
          )}
        </div>

        {/* GDPR */}
        {request.gdprConfirmed ? (
          <div className="rounded-lg p-3 bg-green-500/10 border border-green-500/20">
            <p className="text-green-400 text-xs font-medium flex items-center gap-1"><Shield className="h-3 w-3" />GDPR Confirmed</p>
            <p className="text-muted-foreground text-xs mt-1">Basis: {request.gdprLawfulBasis?.replace(/_/g, " ")} · Purpose: {request.gdprPurpose} · Retention: {request.gdprRetentionDays} days</p>
          </div>
        ) : request.subjectName ? (
          <div className="rounded-lg p-3 bg-yellow-500/10 border border-yellow-500/20">
            <p className="text-yellow-400 text-xs font-medium flex items-center gap-1"><AlertTriangle className="h-3 w-3" />GDPR Confirmation Pending</p>
          </div>
        ) : null}

        {/* Assignment */}
        <div className="rounded-lg p-3 bg-muted/50 border border-border/50">
          <p className="text-muted-foreground text-xs mb-1">Assigned Analyst</p>
          {request.assignedAnalystName ? (
            <>
              <p className="text-foreground text-sm font-medium flex items-center gap-1"><User className="h-3 w-3 text-primary" />{request.assignedAnalystName}</p>
              {request.assignedReason && <p className="text-muted-foreground text-xs mt-1">{request.assignedReason}</p>}
            </>
          ) : (
            <p className="text-muted-foreground text-sm">Not yet assigned</p>
          )}
          {request.caseId && (
            <p className="text-teal-400 text-xs mt-1 flex items-center gap-1"><Briefcase className="h-3 w-3" />Case #{request.caseId} created</p>
          )}
        </div>

        {/* Request details */}
        {Object.keys(details).length > 0 && (
          <div>
            <p className="text-muted-foreground text-xs mb-2">Request Details</p>
            <div className="space-y-1">
              {Object.entries(details).map(([k, v]) => v ? (
                <div key={k} className="flex gap-2 text-xs">
                  <span className="text-muted-foreground capitalize min-w-24">{k.replace(/_/g, " ")}:</span>
                  <span className="text-foreground">{String(v)}</span>
                </div>
              ) : null)}
            </div>
          </div>
        )}

        {/* Manager notes */}
        {request.managerNotes && (
          <div className="rounded-lg p-3 bg-muted/50 border border-border/50">
            <p className="text-muted-foreground text-xs mb-1">Manager Notes</p>
            <p className="text-foreground text-sm">{request.managerNotes}</p>
            {request.approvedBy && <p className="text-muted-foreground text-xs mt-1">Approved by {request.approvedBy} · {new Date(request.approvedAt).toLocaleString()}</p>}
            {request.rejectedBy && <p className="text-muted-foreground text-xs mt-1">Rejected by {request.rejectedBy} · {new Date(request.rejectedAt).toLocaleString()}</p>}
          </div>
        )}

        {/* Approval actions */}
        {request.status === "pending_approval" && (
          <div className="flex gap-2 pt-1">
            <Button size="sm" className="bg-green-600 hover:bg-green-700 flex-1" onClick={onApprove}>
              <ThumbsUp className="h-4 w-4 mr-2" />Approve
            </Button>
            <Button size="sm" variant="destructive" className="flex-1" onClick={onReject}>
              <ThumbsDown className="h-4 w-4 mr-2" />Reject
            </Button>
          </div>
        )}

        {/* Comments */}
        <div>
          <p className="text-muted-foreground text-xs mb-2 flex items-center gap-1"><MessageSquare className="h-3 w-3" />Comments ({request.comments?.length || 0})</p>
          <div className="space-y-2 max-h-40 overflow-y-auto mb-2">
            {(request.comments || []).map((c: any) => (
              <div key={c.id} className="p-2 rounded bg-muted/50 text-xs">
                <p className="text-primary font-medium">{c.authorName} <span className="text-muted-foreground font-normal">· {new Date(c.createdAt).toLocaleString()}</span></p>
                <p className="text-foreground mt-0.5">{c.content}</p>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Input value={newComment} onChange={e => setNewComment(e.target.value)} placeholder="Add a comment..." className="bg-muted border-border text-foreground text-sm" onKeyDown={e => e.key === "Enter" && newComment.trim() && onAddComment()} />
            <Button size="sm" disabled={!newComment.trim() || commentPending} onClick={onAddComment}>
              {commentPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── New Request Multi-Step Dialog ────────────────────────────────────────────
// ─── Template / Product Definitions ─────────────────────────────────────────
type TemplateField = {
  key: string; label: string; type: "text" | "textarea" | "select" | "date" | "email" | "tel";
  placeholder?: string; required?: boolean; options?: string[];
};
type ProductTemplate = {
  id: string; label: string; desc: string; icon: string;
  fields: TemplateField[];
};

const PRODUCT_TEMPLATES: Record<string, ProductTemplate[]> = {
  ddrs: [
    { id: "ddrs_individual", label: "Individual Due Diligence", desc: "Background check on a named individual — identity, employment, adverse media, PEP/sanctions.", icon: "👤",
      fields: [
        { key: "fullName", label: "Full Name", type: "text", placeholder: "First Middle Last", required: true },
        { key: "dob", label: "Date of Birth", type: "date" },
        { key: "nationality", label: "Nationality", type: "text", placeholder: "e.g. British, German" },
        { key: "idNumber", label: "ID / Passport Number", type: "text", placeholder: "Passport or national ID" },
        { key: "employer", label: "Current Employer", type: "text", placeholder: "Company name" },
        { key: "jobTitle", label: "Job Title / Role", type: "text", placeholder: "e.g. CFO, Director" },
        { key: "address", label: "Known Address", type: "text", placeholder: "Last known address" },
        { key: "email", label: "Email Address", type: "email", placeholder: "subject@example.com" },
        { key: "phone", label: "Phone Number", type: "tel", placeholder: "+44 7XXX XXXXXX" },
        { key: "linkedinUrl", label: "LinkedIn Profile URL", type: "text", placeholder: "https://linkedin.com/in/..." },
        { key: "additionalContext", label: "Additional Context / Scope", type: "textarea", placeholder: "Specific areas of concern, relationship to your organisation, reason for check..." },
      ] },
    { id: "ddrs_corporate", label: "Corporate Due Diligence", desc: "Entity-level check — corporate registry, UBO structure, sanctions, adverse media, financial health.", icon: "🏢",
      fields: [
        { key: "companyName", label: "Company / Entity Name", type: "text", placeholder: "Registered company name", required: true },
        { key: "registrationNumber", label: "Registration / Company Number", type: "text", placeholder: "e.g. 12345678" },
        { key: "jurisdiction", label: "Jurisdiction / Country of Incorporation", type: "text", placeholder: "e.g. England & Wales, Delaware" },
        { key: "registeredAddress", label: "Registered Address", type: "text", placeholder: "Official registered address" },
        { key: "website", label: "Company Website", type: "text", placeholder: "https://..." },
        { key: "keyPersonnel", label: "Key Personnel (Directors / UBOs)", type: "textarea", placeholder: "List known directors, shareholders, UBOs..." },
        { key: "industry", label: "Industry / Sector", type: "text", placeholder: "e.g. Financial Services, Mining" },
        { key: "relationshipType", label: "Relationship to Your Organisation", type: "select", options: ["Vendor / Supplier", "Client / Customer", "Partner / JV", "Acquisition Target", "Investor", "Other"] },
        { key: "additionalContext", label: "Additional Context / Scope", type: "textarea", placeholder: "Specific concerns, transaction value, urgency..." },
      ] },
    { id: "ddrs_enhanced", label: "Enhanced Due Diligence (EDD)", desc: "Deep-dive EDD for high-risk subjects — PEP screening, source of wealth, adverse media deep search, network analysis.", icon: "🔍",
      fields: [
        { key: "subjectName", label: "Subject Name (Individual or Entity)", type: "text", placeholder: "Full name or company name", required: true },
        { key: "subjectType", label: "Subject Type", type: "select", options: ["Individual", "Corporate Entity", "Trust / Foundation", "Government Entity"], required: true },
        { key: "dob", label: "DOB (if individual)", type: "date" },
        { key: "nationality", label: "Nationality / Jurisdiction", type: "text", placeholder: "Country" },
        { key: "riskIndicators", label: "Known Risk Indicators", type: "textarea", placeholder: "PEP status, sanctions hits, adverse media, high-risk jurisdiction, complex ownership..." },
        { key: "sourceOfWealth", label: "Source of Wealth / Funds", type: "textarea", placeholder: "Known or declared source of wealth..." },
        { key: "transactionValue", label: "Transaction / Relationship Value", type: "text", placeholder: "e.g. $5M, £2M" },
        { key: "previousScreening", label: "Previous Screening Results", type: "textarea", placeholder: "Any prior DD findings or screening hits..." },
        { key: "additionalContext", label: "Additional Context", type: "textarea", placeholder: "Why EDD is required, regulatory driver, specific concerns..." },
      ] },
    { id: "ddrs_simplified", label: "Simplified Due Diligence (SDD)", desc: "Streamlined check for low-risk subjects — basic identity verification, sanctions screening, adverse media scan.", icon: "✅",
      fields: [
        { key: "subjectName", label: "Subject Name", type: "text", placeholder: "Full name or company name", required: true },
        { key: "subjectType", label: "Subject Type", type: "select", options: ["Individual", "Corporate Entity"] },
        { key: "jurisdiction", label: "Jurisdiction / Country", type: "text", placeholder: "Country" },
        { key: "riskJustification", label: "Low-Risk Justification", type: "textarea", placeholder: "Why this subject qualifies for simplified DD..." },
        { key: "additionalContext", label: "Additional Notes", type: "textarea", placeholder: "Any other relevant information..." },
      ] },
  ],
  ra: [
    { id: "ra_tra", label: "Travel Risk Assessment (TRA)", desc: "Risk assessment for planned travel — destination analysis, route security, medical, political, and crime risks.", icon: "✈️",
      fields: [
        { key: "travellerName", label: "Traveller Name", type: "text", placeholder: "Full name", required: true },
        { key: "travellerRole", label: "Traveller Role / Title", type: "text", placeholder: "e.g. VP Engineering" },
        { key: "destination", label: "Destination(s)", type: "text", placeholder: "City, Country", required: true },
        { key: "travelDates", label: "Travel Dates", type: "text", placeholder: "DD/MM/YYYY – DD/MM/YYYY", required: true },
        { key: "purpose", label: "Purpose of Travel", type: "select", options: ["Business Meeting", "Conference / Event", "Site Visit", "Client Visit", "Personal", "Other"] },
        { key: "accommodation", label: "Accommodation Details", type: "text", placeholder: "Hotel name and address" },
        { key: "transportMode", label: "Transport Mode", type: "select", options: ["Commercial Flight", "Private Aviation", "Road / Ground", "Rail", "Mixed"] },
        { key: "previousVisit", label: "Previous Visit to Destination?", type: "select", options: ["Yes", "No", "Unknown"] },
        { key: "medicalRequirements", label: "Medical / Vaccination Requirements", type: "textarea", placeholder: "Known medical needs, vaccinations..." },
        { key: "additionalContext", label: "Additional Context / Concerns", type: "textarea", placeholder: "Specific threats, VIP status, media exposure..." },
      ] },
    { id: "ra_era", label: "Event Risk Assessment (ERA)", desc: "Risk assessment for a planned event — venue security, crowd management, VIP protection, reputational risk.", icon: "🎪",
      fields: [
        { key: "eventName", label: "Event Name", type: "text", placeholder: "Event title", required: true },
        { key: "eventType", label: "Event Type", type: "select", options: ["Conference", "Product Launch", "Board Meeting", "Public Event", "Private Function", "Sports Event", "Political Event", "Other"], required: true },
        { key: "venue", label: "Venue Name & Address", type: "text", placeholder: "Venue details", required: true },
        { key: "eventDates", label: "Event Dates", type: "text", placeholder: "DD/MM/YYYY – DD/MM/YYYY", required: true },
        { key: "expectedAttendees", label: "Expected Attendees", type: "text", placeholder: "e.g. 500, 2000" },
        { key: "vipAttendees", label: "VIP / High-Profile Attendees", type: "textarea", placeholder: "Names and roles of VIPs attending..." },
        { key: "publicFacing", label: "Public-Facing Event?", type: "select", options: ["Yes — open to public", "No — invite only", "Hybrid"] },
        { key: "mediaPresence", label: "Expected Media Presence", type: "select", options: ["None", "Internal only", "Trade / Industry media", "National / International media"] },
        { key: "previousIncidents", label: "Previous Incidents at Venue / Event", type: "textarea", placeholder: "Any known prior security incidents..." },
        { key: "additionalContext", label: "Additional Context / Concerns", type: "textarea", placeholder: "Protest risk, geopolitical sensitivities, specific threats..." },
      ] },
  ],
  ir: [
    { id: "ir_standard", label: "Standard Investigation", desc: "Structured investigation into a specific incident, allegation, or subject.", icon: "🔎",
      fields: [
        { key: "subjectName", label: "Subject / Target Name", type: "text", placeholder: "Individual or entity name", required: true },
        { key: "incidentType", label: "Incident / Investigation Type", type: "select", options: ["Fraud", "Theft", "Harassment", "Data Breach", "Insider Threat", "Misconduct", "IP Theft", "Bribery / Corruption", "Other"], required: true },
        { key: "incidentDate", label: "Incident Date (if known)", type: "date" },
        { key: "location", label: "Location / Jurisdiction", type: "text", placeholder: "Where did this occur?" },
        { key: "background", label: "Background / Allegation Summary", type: "textarea", placeholder: "Describe the incident, allegation, or concern in detail...", required: true },
        { key: "evidenceAvailable", label: "Evidence Available", type: "textarea", placeholder: "Documents, emails, CCTV, witness statements..." },
        { key: "reportingSource", label: "Reporting Source", type: "select", options: ["Whistleblower", "Manager Referral", "HR", "Legal", "Compliance", "External Report", "Self-Identified", "Other"] },
        { key: "additionalContext", label: "Additional Context", type: "textarea", placeholder: "Urgency, sensitivities, known associates..." },
      ] },
  ],
  orp: [
    { id: "orp_standard", label: "Standard Online Risk Profile", desc: "Comprehensive open-source profile of an individual's digital footprint and risk indicators.", icon: "🌐",
      fields: [
        { key: "subjectName", label: "Subject Full Name", type: "text", placeholder: "First Middle Last", required: true },
        { key: "dob", label: "Date of Birth", type: "date" },
        { key: "employer", label: "Employer / Organisation", type: "text", placeholder: "Current employer" },
        { key: "jobTitle", label: "Job Title", type: "text", placeholder: "e.g. VP Engineering" },
        { key: "email", label: "Known Email(s)", type: "text", placeholder: "Semicolon separated" },
        { key: "phone", label: "Known Phone(s)", type: "text", placeholder: "Semicolon separated" },
        { key: "socialHandles", label: "Known Social Media Handles", type: "textarea", placeholder: "Twitter: @handle\nLinkedIn: url\nInstagram: @handle" },
        { key: "address", label: "Known Address(es)", type: "textarea", placeholder: "Home and/or business addresses" },
        { key: "additionalContext", label: "Additional Context / Scope", type: "textarea", placeholder: "Specific areas of concern, reason for profile..." },
      ] },
  ],
  fincrime: [
    { id: "fincrime_standard", label: "Financial Crime Investigation", desc: "Investigation into financial fraud, money laundering, sanctions exposure, or illicit finance.", icon: "💰",
      fields: [
        { key: "subjectName", label: "Subject Name (Individual or Entity)", type: "text", placeholder: "Full name or company name", required: true },
        { key: "subjectType", label: "Subject Type", type: "select", options: ["Individual", "Corporate Entity", "Trust / Foundation", "Shell Company"], required: true },
        { key: "investigationType", label: "Investigation Type", type: "select", options: ["Money Laundering", "Fraud", "Sanctions Evasion", "Bribery / Corruption", "Tax Evasion", "Terrorist Financing", "Trade-Based ML", "Other"], required: true },
        { key: "jurisdiction", label: "Jurisdiction(s)", type: "text", placeholder: "Countries involved" },
        { key: "accountDetails", label: "Account / Transaction Details", type: "textarea", placeholder: "Bank accounts, transaction references, amounts..." },
        { key: "suspiciousActivity", label: "Suspicious Activity Description", type: "textarea", placeholder: "Describe the suspicious activity or red flags...", required: true },
        { key: "regulatoryContext", label: "Regulatory Context", type: "textarea", placeholder: "SAR filed? Regulatory inquiry? Compliance trigger?" },
        { key: "additionalContext", label: "Additional Context", type: "textarea", placeholder: "Known associates, prior investigations, urgency..." },
      ] },
  ],
  crypto: [
    { id: "crypto_standard", label: "Crypto Investigation", desc: "Blockchain transaction tracing, wallet analysis, and crypto asset investigation.", icon: "₿",
      fields: [
        { key: "subjectName", label: "Subject / Entity Name", type: "text", placeholder: "Name if known" },
        { key: "walletAddresses", label: "Wallet Address(es)", type: "textarea", placeholder: "One per line — BTC, ETH, or other chain addresses", required: true },
        { key: "blockchain", label: "Blockchain(s)", type: "select", options: ["Bitcoin", "Ethereum", "Tron", "Solana", "Polygon", "BSC", "Multiple / Other"], required: true },
        { key: "transactionHashes", label: "Transaction Hash(es)", type: "textarea", placeholder: "Specific transaction IDs to trace..." },
        { key: "exchangeAccounts", label: "Known Exchange Accounts", type: "textarea", placeholder: "Exchange names, account IDs if known..." },
        { key: "estimatedValue", label: "Estimated Value", type: "text", placeholder: "e.g. $50,000, 2.5 BTC" },
        { key: "investigationContext", label: "Investigation Context", type: "textarea", placeholder: "Why is this being investigated? Fraud, ransomware, sanctions, theft...", required: true },
        { key: "additionalContext", label: "Additional Context", type: "textarea", placeholder: "Known links to other cases, urgency..." },
      ] },
  ],
  monitoring_individual: [
    { id: "monitoring_individual_standard", label: "Individual Monitoring", desc: "Continuous open-source monitoring of a named individual across social, news, and web sources.", icon: "👁️",
      fields: [
        { key: "subjectName", label: "Subject Full Name", type: "text", placeholder: "First Last", required: true },
        { key: "employer", label: "Employer / Organisation", type: "text", placeholder: "Current employer" },
        { key: "jobTitle", label: "Job Title", type: "text", placeholder: "e.g. CEO, Director" },
        { key: "socialHandles", label: "Known Social Media Handles", type: "textarea", placeholder: "Twitter: @handle\nLinkedIn: url" },
        { key: "monitoringFocus", label: "Monitoring Focus", type: "select", options: ["Reputation / Sentiment", "Threat / Safety", "Compliance / Regulatory", "General Awareness", "All"], required: true },
        { key: "cadence", label: "Monitoring Cadence", type: "select", options: ["Daily", "Weekly", "Monthly", "Quarterly"], required: true },
        { key: "additionalContext", label: "Additional Context", type: "textarea", placeholder: "Specific concerns, keywords to monitor, exclusions..." },
      ] },
  ],
};

function NewRequestDialog({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const { regions: SUBJECT_REGIONS } = useRegions();
  const [step, setStep] = useState(1);
  const [selectedType, setSelectedType] = useState<string>("");
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [templateFields, setTemplateFields] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    subjectName: "", subjectType: "Individual", subjectNationality: "", subjectRegion: "EU/EEA",
    requesterName: "", requesterEmail: "", requesterTeam: "", requesterPhone: "",
    gdprLawfulBasis: "", gdprPurpose: "", gdprRetentionDays: 90, gdprConfirmed: false,
    priority: "medium", description: "", deadline: "", location: "",
    deliveryMethod: "email_report" as string,
    deliveryFrequency: "one_time" as string,
    deliveryRecipients: "",
    dateNeeded: "",
    additionalNotes: "",
  });

  const { data: gdprOptions } = trpc.serviceRequests.getGdprOptions.useQuery({ region: form.subjectRegion });
  const { data: assignSuggestion, isLoading: assignLoading } = trpc.serviceRequests.getAutoAssignSuggestion.useQuery(
    { requestType: selectedType, subjectRegion: form.subjectRegion }, { staleTime: STALE_STANDARD, enabled: step === 5 && !!selectedType });

  const createMutation = trpc.serviceRequests.create.useMutation({
    onSuccess: (d: any) => {
      toast.success(`Request submitted — ${d.status === "pending_gdpr" ? "GDPR confirmation required" : "awaiting manager approval"}`);
      onSuccess();
    },
    onError: (e: any) => toast.error("Submission failed", { description: e.message }),
  });

  const serviceType = SERVICE_CATEGORIES.flatMap(c => c.types).find(t => t.value === selectedType);
  const requiresSubject = ["monitoring_individual","orp","ir","ddrs","fincrime","crypto","gdpr_dsar","gdpr_erasure"].includes(selectedType);
  const requiresGdpr = requiresSubject;

  useEffect(() => {
    if (gdprOptions?.retentionDays) {
      setForm(f => ({ ...f, gdprRetentionDays: gdprOptions.retentionDays }));
    }
  }, [gdprOptions?.retentionDays]);

  // Resolve current template
  const availableTemplates = PRODUCT_TEMPLATES[selectedType] || [];
  const hasTemplates = availableTemplates.length > 0;
  const currentTemplate = availableTemplates.find(t => t.id === selectedTemplate);

  // Auto-populate subjectName from template fields when available
  const resolvedSubjectName = form.subjectName || templateFields.subjectName || templateFields.fullName || templateFields.companyName || templateFields.travellerName || templateFields.eventName || "";

  const handleSubmit = () => {
    createMutation.mutate({
      requestType: selectedType,
      subjectName: resolvedSubjectName || undefined,
      subjectType: form.subjectType || undefined,
      subjectRegion: form.subjectRegion || undefined,
      templateName: currentTemplate?.label || undefined,
      requestDetails: {
        priority: form.priority,
        description: form.description,
        deadline: form.deadline,
        location: form.location,
        nationality: form.subjectNationality,
        // Include all template-specific fields
        templateId: selectedTemplate || undefined,
        templateLabel: currentTemplate?.label || undefined,
        ...templateFields,
      },
      businessJustification: form.gdprPurpose || undefined,
      requesterName: form.requesterName,
      requesterEmail: form.requesterEmail,
      requesterDepartment: form.requesterTeam || undefined,
      requesterPhone: form.requesterPhone || undefined,
      gdprLawfulBasis: form.gdprLawfulBasis || undefined,
      gdprRetentionDays: form.gdprRetentionDays,
      gdprConfirmed: form.gdprConfirmed,
      assignedAnalystName: assignSuggestion?.analyst?.name || undefined,
      deliveryMethod: form.deliveryMethod as any,
      deliveryFrequency: form.deliveryFrequency as any,
      deliveryRecipients: form.deliveryRecipients || undefined,
      dateNeeded: form.dateNeeded || undefined,
      additionalNotes: form.additionalNotes || undefined,
    });
  };

  const canAdvance = () => {
    if (step === 1) return !!selectedType;
    // Step 2: Template selection (if templates exist) — must pick one
    if (step === 2) {
      if (hasTemplates) return !!selectedTemplate;
      // No templates — this step is auto-skipped, but just in case:
      return true;
    }
    // Step 3: Template detail fields — check required fields
    if (step === 3) {
      if (currentTemplate) {
        return currentTemplate.fields.filter(f => f.required).every(f => !!templateFields[f.key]?.trim());
      }
      // No template — generic subject/requester
      return !!form.requesterName && !!form.requesterEmail && (!requiresSubject || !!form.subjectName);
    }
    // Step 4: Requester info
    if (step === 4) return !!form.requesterName && !!form.requesterEmail;
    // Step 5: GDPR
    if (step === 5) return !requiresGdpr || (!!form.gdprLawfulBasis && !!form.gdprPurpose && form.gdprConfirmed);
    // Step 6: Delivery (optional)
    if (step === 6) return true;
    return true;
  };

  // Auto-skip template step for types without templates
  const handleNext = () => {
    let next = step + 1;
    // If step 1 → 2 and no templates, skip to step 3
    if (step === 1 && !hasTemplates) next = 3;
    // If step 2 → 3 and template has no fields, skip to 4
    if (step === 2 && currentTemplate && currentTemplate.fields.length === 0) next = 4;
    setStep(next);
  };
  const handleBack = () => {
    let prev = step - 1;
    // If going back to step 2 and no templates, go to step 1
    if (prev === 2 && !hasTemplates) prev = 1;
    setStep(prev);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="bg-card border-border max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground">New Service Request</DialogTitle>
          {/* Step indicator */}
          <div className="flex items-center gap-2 mt-3">
            {["Service", "Product", "Details", "Requester", "GDPR", "Delivery", "Review"].map((label, i) => {
              const stepNum = i + 1;
              // Hide template step indicator if no templates
              if (stepNum === 2 && !hasTemplates) return null;
              return (
              <div key={i} className="flex items-center gap-1">
                <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${step > stepNum ? "bg-green-500 text-foreground" : step === stepNum ? "bg-blue-500 text-foreground" : "bg-muted text-muted-foreground"}`}>
                  {step > stepNum ? "✓" : stepNum}
                </div>
                <span className={`text-xs hidden lg:block ${step === stepNum ? "text-foreground" : "text-muted-foreground"}`}>{label}</span>
                {i < 6 && <ChevronRight className="h-3 w-3 text-muted-foreground" />}
              </div>
              );
            })}
          </div>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {/* Step 1: Service Type */}
          {step === 1 && (
            <div className="space-y-4">
              {SERVICE_CATEGORIES.map(cat => (
                <div key={cat.category}>
                  <div className="flex items-center gap-2 mb-2">
                    <span style={{ color: cat.color }}>{cat.icon}</span>
                    <p className="text-foreground text-sm font-medium">{cat.category}</p>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {cat.types.map(type => (
                      <div
                        key={type.value}
                        onClick={() => setSelectedType(type.value)}
                        className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                          selectedType === type.value
                            ? "border-blue-500 bg-blue-500/10"
                            : "border-border bg-muted/30 hover:border-border"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full border-2 ${selectedType === type.value ? "border-blue-500 bg-blue-500" : "border-border"}`} />
                          <p className="text-foreground text-sm font-medium">{type.label}</p>
                        </div>
                        <p className="text-muted-foreground text-xs mt-1 ml-5">{type.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Step 2: Template / Product Selection */}
          {step === 2 && hasTemplates && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <p className="text-primary text-sm font-medium">{serviceType?.label}</p>
                <p className="text-muted-foreground text-xs mt-0.5">Select the specific product or template for this request</p>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {availableTemplates.map(tmpl => (
                  <div
                    key={tmpl.id}
                    onClick={() => { setSelectedTemplate(tmpl.id); setTemplateFields({}); }}
                    className={`p-4 rounded-lg border cursor-pointer transition-colors ${
                      selectedTemplate === tmpl.id
                        ? "border-blue-500 bg-blue-500/10"
                        : "border-border bg-muted/30 hover:border-border"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{tmpl.icon}</span>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full border-2 ${selectedTemplate === tmpl.id ? "border-blue-500 bg-blue-500" : "border-border"}`} />
                          <p className="text-foreground text-sm font-medium">{tmpl.label}</p>
                        </div>
                        <p className="text-muted-foreground text-xs mt-1 ml-5">{tmpl.desc}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 3: Template-Driven Detail Fields */}
          {step === 3 && currentTemplate && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-purple-500/10 border border-purple-500/20">
                <p className="text-purple-400 text-sm font-medium flex items-center gap-2">
                  <span className="text-lg">{currentTemplate.icon}</span>
                  {currentTemplate.label}
                </p>
                <p className="text-muted-foreground text-xs mt-0.5">{currentTemplate.desc}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentTemplate.fields.map(field => (
                  <div key={field.key} className={field.type === "textarea" ? "sm:col-span-2" : ""}>
                    <Label className="text-muted-foreground text-xs">
                      {field.label}{field.required && " *"}
                    </Label>
                    {field.type === "textarea" ? (
                      <Textarea
                        value={templateFields[field.key] || ""}
                        onChange={e => setTemplateFields(prev => ({ ...prev, [field.key]: e.target.value }))}
                        placeholder={field.placeholder}
                        className="bg-muted border-border text-foreground"
                        rows={3}
                      />
                    ) : field.type === "select" ? (
                      <Select
                        value={templateFields[field.key] || ""}
                        onValueChange={v => setTemplateFields(prev => ({ ...prev, [field.key]: v }))}
                      >
                        <SelectTrigger className="bg-muted border-border text-foreground">
                          <SelectValue placeholder={`Select ${field.label.toLowerCase()}...`} />
                        </SelectTrigger>
                        <SelectContent className="bg-card border-border">
                          {(field.options || []).map(opt => (
                            <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        type={field.type}
                        value={templateFields[field.key] || ""}
                        onChange={e => setTemplateFields(prev => ({ ...prev, [field.key]: e.target.value }))}
                        placeholder={field.placeholder}
                        className="bg-muted border-border text-foreground"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 3 fallback: Generic subject info when no template */}
          {step === 3 && !currentTemplate && requiresSubject && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <p className="text-primary text-sm font-medium">{serviceType?.label}</p>
                <p className="text-muted-foreground text-xs mt-0.5">Provide subject information for this request</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-muted-foreground text-xs">Subject Name *</Label>
                  <Input value={form.subjectName} onChange={e => setForm(f => ({ ...f, subjectName: e.target.value }))} placeholder="Full name or organisation" className="bg-muted border-border text-foreground" />
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs">Subject Type</Label>
                  <Select value={form.subjectType} onValueChange={v => setForm(f => ({ ...f, subjectType: v }))}>
                    <SelectTrigger className="bg-muted border-border text-foreground"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      {SUBJECT_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs">Nationality / Country</Label>
                  <Input value={form.subjectNationality} onChange={e => setForm(f => ({ ...f, subjectNationality: e.target.value }))} placeholder="e.g. British, German" className="bg-muted border-border text-foreground" />
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs">Subject Region (for GDPR)</Label>
                  <Select value={form.subjectRegion} onValueChange={v => setForm(f => ({ ...f, subjectRegion: v }))}>
                    <SelectTrigger className="bg-muted border-border text-foreground"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      {SUBJECT_REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label className="text-muted-foreground text-xs">Description / Context</Label>
                <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Provide context, background, and what you need..." className="bg-muted border-border text-foreground" rows={3} />
              </div>
            </div>
          )}

          {/* Step 4: Requester Information */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <p className="text-primary text-sm font-medium">{serviceType?.label}{currentTemplate ? ` — ${currentTemplate.label}` : ""}</p>
                <p className="text-muted-foreground text-xs mt-0.5">Who is submitting this request?</p>
              </div>

              {/* Subject region for GDPR (if not already captured in template) */}
              {requiresSubject && !currentTemplate && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-muted-foreground text-xs">Subject Region (for GDPR)</Label>
                    <Select value={form.subjectRegion} onValueChange={v => setForm(f => ({ ...f, subjectRegion: v }))}>
                      <SelectTrigger className="bg-muted border-border text-foreground"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-card border-border">
                        {SUBJECT_REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <p className="text-foreground text-sm font-medium">Requester Information</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-muted-foreground text-xs">Your Name *</Label>
                    <Input value={form.requesterName} onChange={e => setForm(f => ({ ...f, requesterName: e.target.value }))} placeholder="Full name" className="bg-muted border-border text-foreground" />
                  </div>
                  <div>
                    <Label className="text-muted-foreground text-xs">Your Email *</Label>
                    <Input value={form.requesterEmail} onChange={e => setForm(f => ({ ...f, requesterEmail: e.target.value }))} placeholder="email@company.com" className="bg-muted border-border text-foreground" />
                  </div>
                  <div>
                    <Label className="text-muted-foreground text-xs">Team / Department</Label>
                    <Input value={form.requesterTeam} onChange={e => setForm(f => ({ ...f, requesterTeam: e.target.value }))} placeholder="e.g. Legal, HR, Security" className="bg-muted border-border text-foreground" />
                  </div>
                  <div>
                    <Label className="text-muted-foreground text-xs">Priority</Label>
                    <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
                      <SelectTrigger className="bg-muted border-border text-foreground"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-card border-border">
                        {Object.entries(PRIORITY_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs">Request Description / Context</Label>
                  <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Provide context, background, and what you need from this request..." className="bg-muted border-border text-foreground" rows={3} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-muted-foreground text-xs">Deadline (if applicable)</Label>
                    <Input type="date" value={form.deadline} onChange={e => setForm(f => ({ ...f, deadline: e.target.value }))} className="bg-muted border-border text-foreground" />
                  </div>
                  {selectedType === "location_monitor" && (
                    <div>
                      <Label className="text-muted-foreground text-xs">Location / Address</Label>
                      <Input value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} placeholder="Address or coordinates" className="bg-muted border-border text-foreground" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Step 5: GDPR Compliance */}
          {step === 5 && (
            <div className="space-y-4">
              {requiresGdpr ? (
                <>
                  <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                    <p className="text-yellow-400 text-sm font-medium flex items-center gap-2"><Shield className="h-4 w-4" />GDPR Compliance Gate</p>
                    <p className="text-muted-foreground text-xs mt-1">
                      This request involves processing personal data about <strong className="text-foreground">{resolvedSubjectName || form.subjectName || "the subject"}</strong> ({form.subjectRegion || "region not specified"}).
                      You must confirm the lawful basis and purpose before this request can proceed.
                    </p>
                    {gdprOptions?.retentionDays && (
                      <p className="text-muted-foreground text-xs mt-1">
                        Default retention for {form.subjectRegion}: <strong className="text-foreground">{gdprOptions.retentionDays} days</strong>
                      </p>
                    )}
                  </div>

                  <div>
                    <Label className="text-foreground">Lawful Basis for Processing *</Label>
                    <Select value={form.gdprLawfulBasis} onValueChange={v => setForm(f => ({ ...f, gdprLawfulBasis: v }))}>
                      <SelectTrigger className="bg-muted border-border text-foreground"><SelectValue placeholder="Select lawful basis..." /></SelectTrigger>
                      <SelectContent className="bg-card border-border">
                        {(gdprOptions?.lawfulBases || []).map((b: any) => <SelectItem key={b.value} value={b.value}>{b.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label className="text-foreground">Purpose of Processing *</Label>
                    <Textarea value={form.gdprPurpose} onChange={e => setForm(f => ({ ...f, gdprPurpose: e.target.value }))} placeholder="Describe the specific purpose for processing this individual's personal data..." className="bg-muted border-border text-foreground" rows={3} />
                  </div>

                  <div>
                    <Label className="text-foreground">Retention Period (days)</Label>
                    <Input type="number" value={form.gdprRetentionDays} onChange={e => setForm(f => ({ ...f, gdprRetentionDays: Number(e.target.value) }))} className="bg-muted border-border text-foreground" />
                  </div>

                  <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50 border border-border/50">
                    <Checkbox
                      id="gdpr-confirm"
                      checked={form.gdprConfirmed}
                      onCheckedChange={v => setForm(f => ({ ...f, gdprConfirmed: !!v }))}
                      className="mt-0.5"
                    />
                    <label htmlFor="gdpr-confirm" className="text-foreground text-sm cursor-pointer">
                      I confirm that this processing is <strong>lawful, proportionate, and necessary</strong> for the stated purpose.
                      I understand that this confirmation is logged and may be audited.
                    </label>
                  </div>
                </>
              ) : (
                <div className="p-4 rounded-lg bg-green-500/10 border border-green-500/20 text-center">
                  <CheckCircle className="h-8 w-8 text-green-400 mx-auto mb-2" />
                  <p className="text-green-400 font-medium">No GDPR Gate Required</p>
                  <p className="text-muted-foreground text-sm mt-1">This request type does not involve processing personal data about a named individual.</p>
                </div>
              )}
            </div>
          )}

          {/* Step 6: Delivery Preferences & Scheduling */}
          {step === 6 && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <p className="text-primary text-sm font-medium flex items-center gap-2"><FileText className="h-4 w-4" />Delivery Preferences</p>
                <p className="text-muted-foreground text-xs mt-1">How would you like to receive the results of this request?</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-muted-foreground text-xs">Delivery Method</Label>
                  <Select value={form.deliveryMethod} onValueChange={v => setForm(f => ({ ...f, deliveryMethod: v }))}>
                    <SelectTrigger className="bg-muted border-border text-foreground"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      <SelectItem value="email_report">Email Report (PDF/Doc)</SelectItem>
                      <SelectItem value="google_docs">Google Docs / Slides</SelectItem>
                      <SelectItem value="dashboard_only">Dashboard Only</SelectItem>
                      <SelectItem value="presentation">Presentation Deck</SelectItem>
                      <SelectItem value="monitoring_alerts">Monitoring Alerts</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs">Update Frequency</Label>
                  <Select value={form.deliveryFrequency} onValueChange={v => setForm(f => ({ ...f, deliveryFrequency: v }))}>
                    <SelectTrigger className="bg-muted border-border text-foreground"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      <SelectItem value="one_time">One-Time Delivery</SelectItem>
                      <SelectItem value="daily">Daily Updates</SelectItem>
                      <SelectItem value="weekly">Weekly Updates</SelectItem>
                      <SelectItem value="monthly">Monthly Updates</SelectItem>
                      <SelectItem value="ongoing">Ongoing / Continuous</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-muted-foreground text-xs">Date Needed By</Label>
                  <Input type="date" value={form.dateNeeded} onChange={e => setForm(f => ({ ...f, dateNeeded: e.target.value }))} className="bg-muted border-border text-foreground" />
                </div>
                <div>
                  <Label className="text-muted-foreground text-xs">Contact Phone (optional)</Label>
                  <Input value={form.requesterPhone} onChange={e => setForm(f => ({ ...f, requesterPhone: e.target.value }))} placeholder="+44 7XXX XXXXXX" className="bg-muted border-border text-foreground" />
                </div>
              </div>

              <div>
                <Label className="text-muted-foreground text-xs">Additional Report Recipients</Label>
                <Input value={form.deliveryRecipients} onChange={e => setForm(f => ({ ...f, deliveryRecipients: e.target.value }))} placeholder="email1@company.com, email2@company.com" className="bg-muted border-border text-foreground" />
                <p className="text-muted-foreground text-[10px] mt-1">Comma-separated email addresses who should also receive the deliverables</p>
              </div>

              <div>
                <Label className="text-muted-foreground text-xs">Additional Notes</Label>
                <Textarea value={form.additionalNotes} onChange={e => setForm(f => ({ ...f, additionalNotes: e.target.value }))} placeholder="Any special formatting requirements, distribution restrictions, or additional context..." className="bg-muted border-border text-foreground" rows={3} />
              </div>
            </div>
          )}

          {/* Step 7: Review & Auto-Assign */}
          {step === 7 && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-muted/50 border border-border/50">
                <p className="text-muted-foreground text-xs mb-2 font-medium uppercase tracking-wide">Request Summary</p>
                <div className="space-y-1 text-sm">
                  <div className="flex gap-2"><span className="text-muted-foreground w-32">Service Type:</span><span className="text-foreground">{serviceType?.label}</span></div>
                  {currentTemplate && <div className="flex gap-2"><span className="text-muted-foreground w-32">Product:</span><span className="text-foreground">{currentTemplate.icon} {currentTemplate.label}</span></div>}
                  {resolvedSubjectName && <div className="flex gap-2"><span className="text-muted-foreground w-32">Subject:</span><span className="text-foreground">{resolvedSubjectName}</span></div>}
                  {!resolvedSubjectName && form.subjectName && <div className="flex gap-2"><span className="text-muted-foreground w-32">Subject:</span><span className="text-foreground">{form.subjectName} ({form.subjectType})</span></div>}
                  {/* Show template-specific fields in review */}
                  {currentTemplate && Object.entries(templateFields).filter(([_, v]) => v).map(([key, val]) => {
                    const fieldDef = currentTemplate.fields.find(f => f.key === key);
                    return (
                      <div key={key} className="flex gap-2"><span className="text-muted-foreground w-32">{fieldDef?.label || key}:</span><span className="text-foreground">{val}</span></div>
                    );
                  })}
                  <div className="flex gap-2"><span className="text-muted-foreground w-32">Requester:</span><span className="text-foreground">{form.requesterName}</span></div>
                  <div className="flex gap-2"><span className="text-muted-foreground w-32">Priority:</span><span className="text-foreground capitalize">{form.priority}</span></div>
                  {form.deadline && <div className="flex gap-2"><span className="text-muted-foreground w-32">Deadline:</span><span className="text-foreground">{form.deadline}</span></div>}
                  {form.gdprConfirmed && <div className="flex gap-2"><span className="text-muted-foreground w-32">GDPR:</span><span className="text-green-400">Confirmed — {form.gdprLawfulBasis?.replace(/_/g, " ")}</span></div>}
                  <div className="flex gap-2"><span className="text-muted-foreground w-32">Delivery:</span><span className="text-foreground capitalize">{form.deliveryMethod.replace(/_/g, " ")}</span></div>
                  <div className="flex gap-2"><span className="text-muted-foreground w-32">Frequency:</span><span className="text-foreground capitalize">{form.deliveryFrequency.replace(/_/g, " ")}</span></div>
                  {form.dateNeeded && <div className="flex gap-2"><span className="text-muted-foreground w-32">Date Needed:</span><span className="text-foreground">{form.dateNeeded}</span></div>}
                  {form.requesterPhone && <div className="flex gap-2"><span className="text-muted-foreground w-32">Phone:</span><span className="text-foreground">{form.requesterPhone}</span></div>}
                  {form.deliveryRecipients && <div className="flex gap-2"><span className="text-muted-foreground w-32">CC Recipients:</span><span className="text-foreground">{form.deliveryRecipients}</span></div>}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <p className="text-primary text-xs font-medium mb-2 flex items-center gap-1"><Zap className="h-3 w-3" />Auto-Assignment Suggestion</p>
                {assignLoading ? (
                  <div className="flex items-center gap-2 text-muted-foreground text-sm"><Loader2 className="h-4 w-4 animate-spin" />Calculating best analyst...</div>
                ) : assignSuggestion?.analyst ? (
                  <div>
                    <p className="text-foreground text-sm font-medium">{assignSuggestion.analyst.name}</p>
                    <p className="text-muted-foreground text-xs mt-0.5">{assignSuggestion.reason}</p>
                    {assignSuggestion.allCandidates && assignSuggestion.allCandidates.length > 1 && (
                      <div className="mt-2">
                        <p className="text-muted-foreground text-xs mb-1">Other available analysts:</p>
                        {assignSuggestion.allCandidates.slice(1).map((c: any) => (
                          <p key={c.name} className="text-muted-foreground text-xs">{c.name} — {c.utilizationPct}% utilised ({c.availableHours}h available)</p>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">{assignSuggestion?.reason || "No capacity data available — request will be manually assigned after approval."}</p>
                )}
              </div>

              <div className="p-3 rounded-lg bg-muted/50 border border-border/50">
                <p className="text-muted-foreground text-xs">
                  <strong className="text-foreground">What happens next:</strong> Your request will be sent to a manager/SOM for final approval.
                  Once approved, a case will be automatically created and assigned to {assignSuggestion?.analyst?.name || "the designated analyst"}.
                  You will be notified when the request is approved or rejected.
                </p>
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="flex justify-between pt-2">
            <Button variant="outline" onClick={step === 1 ? onClose : handleBack}>
              {step === 1 ? "Cancel" : <><ChevronLeft className="h-4 w-4 mr-1" />Back</>}
            </Button>
            {step < 7 ? (
              <Button onClick={handleNext} disabled={!canAdvance()}>
                Next <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            ) : (
              <Button onClick={handleSubmit} disabled={createMutation.isPending} className="bg-blue-600 hover:bg-blue-700">
                {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle className="h-4 w-4 mr-2" />}
                Submit Request
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
