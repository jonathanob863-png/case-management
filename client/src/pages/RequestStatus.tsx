/**
 * Public Request Status Page
 * Accessible via /request-status?token=<statusToken>
 * No login required — shows safe public fields only.
 */
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2, Clock, XCircle, AlertCircle, FileText,
  User, Building2, Globe, Shield, ChevronRight, Home
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const SERVICE_TYPE_LABELS: Record<string, string> = {
  monitoring_individual: "Subject Monitoring — Individual",
  monitoring_incident: "Incident Monitoring",
  orp: "Online Risk Profile (ORP)",
  ir: "Investigation Report (IR)",
  ddrs: "Due Diligence Research Summary",
  ra: "Risk Assessment (ERA/TRA)",
  fincrime: "Financial Crime Investigation",
  crypto: "Crypto Investigation",
  location_monitor: "Location / Personnel Monitoring",
  gdpr_dsar: "GDPR Data Subject Access Request",
  gdpr_erasure: "GDPR Right to Erasure",
  other: "Other / Ad-hoc Request",
};

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode; description: string }> = {
  pending_gdpr: {
    label: "Awaiting GDPR Confirmation",
    color: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    icon: <Shield size={16} />,
    description: "This request requires GDPR data processing confirmation before it can proceed to review.",
  },
  pending_approval: {
    label: "Pending Manager Review",
    color: "bg-blue-500/10 text-primary border-blue-500/20",
    icon: <Clock size={16} />,
    description: "Your request has been received and is in the queue for manager review.",
  },
  approved: {
    label: "Approved",
    color: "bg-green-500/10 text-green-400 border-green-500/20",
    icon: <CheckCircle2 size={16} />,
    description: "Your request has been approved and the intelligence team will begin work shortly.",
  },
  active: {
    label: "In Progress",
    color: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
    icon: <CheckCircle2 size={16} />,
    description: "Work on your request is actively underway. A case has been created and assigned.",
  },
  completed: {
    label: "Completed",
    color: "bg-green-600/10 text-green-300 border-green-600/20",
    icon: <CheckCircle2 size={16} />,
    description: "Your request has been completed. Please contact your intelligence team for the deliverable.",
  },
  rejected: {
    label: "Not Approved",
    color: "bg-red-500/10 text-red-400 border-red-500/20",
    icon: <XCircle size={16} />,
    description: "Your request was reviewed and could not be approved at this time.",
  },
  cancelled: {
    label: "Cancelled",
    color: "bg-muted/10 text-muted-foreground border-border/20",
    icon: <XCircle size={16} />,
    description: "This request has been cancelled.",
  },
};

const PRIORITY_COLORS: Record<string, string> = {
  critical: "bg-red-600 text-foreground",
  high: "bg-orange-500 text-foreground",
  medium: "bg-yellow-500 text-black",
  low: "bg-muted text-foreground",
};

const TIMELINE_STEPS = [
  { key: "submitted", label: "Submitted" },
  { key: "review", label: "Under Review" },
  { key: "decision", label: "Decision Made" },
  { key: "active", label: "In Progress" },
  { key: "completed", label: "Completed" },
];

function getTimelineStep(status: string): number {
  switch (status) {
    case "pending_gdpr":
    case "pending_approval": return 1;
    case "approved": return 2;
    case "active": return 3;
    case "completed": return 4;
    case "rejected":
    case "cancelled": return 2; // decision made but negative
    default: return 0;
  }
}

export default function RequestStatus() {
  const [location] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token") || "";

  const { data: request, isLoading, error } = trpc.serviceRequests.getByToken.useQuery(
    { token }, { staleTime: STALE_STANDARD, enabled: !!token });

  if (!token) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <AlertCircle size={48} className="mx-auto mb-4 text-yellow-400" />
          <h1 className="text-xl font-semibold text-foreground mb-2">No Status Token</h1>
          <p className="text-muted-foreground text-sm mb-6">
            This page requires a status token in the URL. Check the link in your confirmation email.
          </p>
          <a href="/" className="text-primary hover:text-primary text-sm flex items-center justify-center gap-1">
            <Home size={14} /> Return to TriveraCore
          </a>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">Loading request status...</p>
        </div>
      </div>
    );
  }

  if (!request) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <XCircle size={48} className="mx-auto mb-4 text-red-400" />
          <h1 className="text-xl font-semibold text-foreground mb-2">Request Not Found</h1>
          <p className="text-muted-foreground text-sm mb-6">
            The status token in this link is invalid or has expired. Please check your confirmation email for the correct link.
          </p>
          <a href="/" className="text-primary hover:text-primary text-sm flex items-center justify-center gap-1">
            <Home size={14} /> Return to TriveraCore
          </a>
        </div>
      </div>
    );
  }

  const statusCfg = STATUS_CONFIG[request.status] ?? {
    label: request.status,
    color: "bg-muted text-foreground border-border",
    icon: <Clock size={16} />,
    description: "",
  };

  const timelineStep = getTimelineStep(request.status);
  const isRejected = request.status === "rejected" || request.status === "cancelled";

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top bar */}
      <div className="bg-background border-b border-border px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <Shield size={16} className="text-foreground" />
            </div>
            <div>
              <span className="text-foreground font-bold text-sm tracking-widest">TriveraCore</span>
              <div className="text-[10px] text-muted-foreground">Intelligence Operations</div>
            </div>
          </div>
          <a href="/" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
            <Home size={12} /> Portal
          </a>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-10 space-y-8">
        {/* Header */}
        <div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
            <FileText size={12} />
            <span>Service Request</span>
            <ChevronRight size={10} />
            <span className="text-foreground font-mono">{request.requestRef}</span>
          </div>
          <h1 className="text-2xl font-bold text-foreground mb-1">
            {SERVICE_TYPE_LABELS[request.requestType] ?? request.requestType}
          </h1>
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${statusCfg.color}`}>
              {statusCfg.icon}
              {statusCfg.label}
            </span>
            {request.priority && (
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${PRIORITY_COLORS[request.priority] ?? "bg-muted text-foreground"}`}>
                {request.priority}
              </span>
            )}
          </div>
        </div>

        {/* Status description */}
        {statusCfg.description && (
          <div className="bg-background border border-border rounded-xl p-4 text-sm text-foreground">
            {statusCfg.description}
            {request.status === "rejected" && request.managerNotes && (
              <div className="mt-3 pt-3 border-t border-border">
                <div className="text-xs text-muted-foreground mb-1">Manager notes:</div>
                <div className="text-foreground">{request.managerNotes}</div>
              </div>
            )}
            {request.status === "approved" && request.managerNotes && (
              <div className="mt-3 pt-3 border-t border-border">
                <div className="text-xs text-muted-foreground mb-1">Notes from manager:</div>
                <div className="text-foreground">{request.managerNotes}</div>
              </div>
            )}
          </div>
        )}

        {/* Progress timeline */}
        <div className="bg-background border border-border rounded-xl p-6">
          <h2 className="text-sm font-semibold text-foreground mb-5">Request Progress</h2>
          <div className="flex items-center gap-0">
            {TIMELINE_STEPS.map((step, i) => {
              const isComplete = i < timelineStep;
              const isCurrent = i === timelineStep;
              const isFailed = isRejected && i === 2;
              return (
                <div key={step.key} className="flex items-center flex-1">
                  <div className="flex flex-col items-center">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-colors ${
                      isFailed
                        ? "bg-red-600 border-red-500 text-foreground"
                        : isComplete
                        ? "bg-blue-600 border-blue-500 text-foreground"
                        : isCurrent
                        ? "bg-blue-600/20 border-blue-500 text-primary"
                        : "bg-card border-border text-muted-foreground"
                    }`}>
                      {isFailed ? <XCircle size={14} /> : isComplete ? <CheckCircle2 size={14} /> : i + 1}
                    </div>
                    <div className={`text-[10px] mt-1.5 text-center whitespace-nowrap ${
                      isFailed ? "text-red-400" : isComplete || isCurrent ? "text-foreground" : "text-muted-foreground"
                    }`}>
                      {isFailed ? "Not Approved" : step.label}
                    </div>
                  </div>
                  {i < TIMELINE_STEPS.length - 1 && (
                    <div className={`flex-1 h-0.5 mx-1 mb-4 ${i < timelineStep ? "bg-blue-600" : "bg-card"}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Request details */}
        <div className="bg-background border border-border rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-foreground">Request Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {request.requesterName && (
              <div className="flex items-start gap-2">
                <User size={14} className="text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Submitted by</div>
                  <div className="text-sm text-foreground">{request.requesterName}</div>
                  {request.requesterDepartment && (
                    <div className="text-xs text-muted-foreground">{request.requesterDepartment}</div>
                  )}
                </div>
              </div>
            )}
            {request.region && (
              <div className="flex items-start gap-2">
                <Globe size={14} className="text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Region</div>
                  <div className="text-sm text-foreground">{request.region}</div>
                </div>
              </div>
            )}
            {request.subjectName && (
              <div className="flex items-start gap-2">
                <User size={14} className="text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Subject</div>
                  <div className="text-sm text-foreground">{request.subjectName}</div>
                </div>
              </div>
            )}
            {request.assignedAnalystName && (
              <div className="flex items-start gap-2">
                <Building2 size={14} className="text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Assigned to</div>
                  <div className="text-sm text-foreground">{request.assignedAnalystName}</div>
                </div>
              </div>
            )}
          </div>

          {request.businessJustification && (
            <div>
              <div className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1">Business Justification</div>
              <p className="text-sm text-foreground leading-relaxed">{request.businessJustification}</p>
            </div>
          )}
        </div>

        {/* Timestamps */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[
            { label: "Submitted", value: request.createdAt ? new Date(Number(request.createdAt)).toLocaleDateString() : null },
            { label: "Last Updated", value: request.updatedAt ? new Date(Number(request.updatedAt)).toLocaleDateString() : null },
            { label: "Reviewed", value: request.reviewedAt ? new Date(Number(request.reviewedAt)).toLocaleDateString() : null },
          ].filter(t => t.value).map(t => (
            <div key={t.label} className="bg-background border border-border rounded-lg p-3">
              <div className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1">{t.label}</div>
              <div className="text-sm text-foreground">{t.value}</div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="text-center pt-4 border-t border-border">
          <p className="text-xs text-muted-foreground">
            This is a secure status page for request <span className="font-mono text-muted-foreground">{request.requestRef}</span>.
            For queries, contact your intelligence team directly.
          </p>
          <p className="text-[10px] text-foreground mt-1">TriveraCore Intelligence Operations Platform</p>
        </div>
      </div>
    </div>
  );
}
