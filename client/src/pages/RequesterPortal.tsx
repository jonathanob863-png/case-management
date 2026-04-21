import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Shield,
  FileText,
  Plus,
  Download,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  LogOut,
  ChevronRight,
  ChevronDown,
  Inbox,
  Mail,
  Phone,
  Calendar,
  MapPin,
  Truck,
  RefreshCw,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import { useLocation } from "wouter";
import { useState } from "react";
import { toast } from "sonner";
import { STALE_STANDARD } from "../lib/queryConfig";

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType; step: number }> = {
  pending_gdpr: { label: "GDPR Review", color: "#f59e0b", icon: AlertCircle, step: 1 },
  pending_approval: { label: "Awaiting Approval", color: "#3b82f6", icon: Clock, step: 2 },
  approved: { label: "Approved", color: "#10b981", icon: CheckCircle, step: 3 },
  active: { label: "In Progress", color: "#06b6d4", icon: RefreshCw, step: 4 },
  completed: { label: "Completed", color: "#8b5cf6", icon: CheckCircle, step: 5 },
  rejected: { label: "Rejected", color: "#ef4444", icon: XCircle, step: -1 },
};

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

const DELIVERY_LABELS: Record<string, string> = {
  email_report: "Email Report",
  google_docs: "Google Docs",
  dashboard_only: "Dashboard Only",
  presentation: "Presentation",
  monitoring_alerts: "Monitoring Alerts",
};

const FREQUENCY_LABELS: Record<string, string> = {
  one_time: "One-time",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  ongoing: "Ongoing",
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string }> = {
  low: { label: "Low", color: "#64748b" },
  medium: { label: "Medium", color: "#f59e0b" },
  high: { label: "High", color: "#f97316" },
  critical: { label: "Critical", color: "#ef4444" },
};

const TIMELINE_STEPS = [
  { key: "submitted", label: "Submitted" },
  { key: "gdpr", label: "GDPR Review" },
  { key: "approval", label: "Approval" },
  { key: "active", label: "In Progress" },
  { key: "completed", label: "Completed" },
];

function getTimelineStep(status: string): number {
  const cfg = STATUS_CONFIG[status];
  return cfg?.step ?? 0;
}

function StatusTimeline({ status }: { status: string }) {
  const currentStep = getTimelineStep(status);
  const isRejected = status === "rejected";

  return (
    <div className="flex items-center gap-0 w-full mt-3 mb-1">
      {TIMELINE_STEPS.map((step, i) => {
        const stepNum = i + 1;
        const isComplete = !isRejected && currentStep >= stepNum;
        const isCurrent = !isRejected && currentStep === stepNum;
        const isRejectedAt = isRejected && (
          (status === "rejected" && stepNum === 3) // rejected at approval
        );

        let dotColor = "rgba(255,255,255,0.08)";
        let lineColor = "rgba(255,255,255,0.06)";
        if (isComplete) {
          dotColor = "#10b981";
          lineColor = "#10b981";
        } else if (isCurrent) {
          dotColor = STATUS_CONFIG[status]?.color ?? "#3b82f6";
        } else if (isRejectedAt) {
          dotColor = "#ef4444";
        }

        return (
          <div key={step.key} className="flex items-center flex-1">
            <div className="flex flex-col items-center">
              <div
                className="w-2.5 h-2.5 rounded-full shrink-0 transition-all"
                style={{
                  background: dotColor,
                  boxShadow: isCurrent || isRejectedAt ? `0 0 8px ${dotColor}60` : "none",
                }}
              />
              <span
                className="text-[9px] mt-1 whitespace-nowrap"
                style={{ color: isComplete || isCurrent || isRejectedAt ? "var(--muted-foreground)" : "#1e293b" }}
              >
                {step.label}
              </span>
            </div>
            {i < TIMELINE_STEPS.length - 1 && (
              <div
                className="flex-1 h-px mx-1"
                style={{
                  background: isComplete && !isRejected ? "#10b981" : "rgba(255,255,255,0.06)",
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function RequesterPortal() {
  const { user, loading, logout } = useAuth();
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<"requests" | "reports">("requests");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  // Use myRequests to only show the current user's requests
  const { data: requestsData, isLoading: requestsLoading } = trpc.serviceRequests.myRequests.useQuery(
    { limit: 50 }, { staleTime: STALE_STANDARD, enabled: !!user });

  if (loading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: "#080c14" }}
      >
        <div className="flex flex-col items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #2563eb, #06b6d4)" }}
          >
            <Shield className="w-5 h-5 text-foreground" />
          </div>
          <div className="text-sm" style={{ color: "#475569" }}>
            Loading…
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div
        className="min-h-screen flex items-center justify-center px-4"
        style={{ background: "linear-gradient(160deg, #080c14 0%, #0a0e1a 100%)" }}
      >
        <div className="w-full max-w-sm text-center">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-6"
            style={{
              background: "linear-gradient(135deg, #2563eb, #06b6d4)",
              boxShadow: "0 0 30px rgba(37,99,235,0.3)",
            }}
          >
            <Shield className="w-7 h-7 text-foreground" />
          </div>
          <h1
            className="text-2xl font-bold mb-2 tracking-widest"
            style={{ fontFamily: "'Playfair Display', serif", color: "var(--foreground)", letterSpacing: "0.15em" }}
          >
            TriveraCore
          </h1>
          <p className="text-sm mb-1" style={{ color: "var(--muted-foreground)" }}>
            Request Portal
          </p>
          <p className="text-xs mb-8" style={{ color: "#475569" }}>
            Sign in to submit requests and track their progress.
          </p>
          <Button
            onClick={() => (window.location.href = "/login")}
            className="w-full"
            style={{ background: "linear-gradient(135deg, #2563eb, #06b6d4)", border: "none" }}
          >
            Sign in to continue
          </Button>
          <button
            onClick={() => setLocation("/")}
            className="mt-4 text-xs underline"
            style={{ color: "#334155" }}
          >
            ← Back to TriveraCore
          </button>
        </div>
      </div>
    );
  }

  const myRequests = Array.isArray(requestsData) ? requestsData : [];
  const completedRequests = myRequests.filter((r) => r.status === "completed");
  const activeRequests = myRequests.filter((r) => r.status !== "completed" && r.status !== "rejected");
  const rejectedRequests = myRequests.filter((r) => r.status === "rejected");

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: "linear-gradient(160deg, #080c14 0%, #0a0e1a 100%)" }}
    >
      {/* Header */}
      <header
        className="flex items-center justify-between px-4 sm:px-6 py-4"
        style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #2563eb, #06b6d4)" }}
          >
            <Shield className="w-4 h-4 text-foreground" />
          </div>
          <div>
            <span
              className="text-sm font-bold tracking-widest"
              style={{
                fontFamily: "'Playfair Display', serif",
                color: "var(--foreground)",
                letterSpacing: "0.15em",
              }}
            >
              TriveraCore
            </span>
            <span className="text-xs ml-2" style={{ color: "#475569" }}>
              Request Portal
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs hidden sm:block" style={{ color: "#475569" }}>
            {user.name}
          </span>
          <button
            onClick={logout}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg transition-colors"
            style={{ color: "var(--muted-foreground)", background: "rgba(255,255,255,0.04)" }}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 px-4 sm:px-6 py-6 max-w-3xl mx-auto w-full">
        {/* Welcome */}
        <div className="mb-6">
          <h1
            className="text-xl font-bold mb-1"
            style={{ fontFamily: "'Playfair Display', serif", color: "var(--foreground)" }}
          >
            Welcome back, {user.name?.split(" ")[0]}
          </h1>
          <p className="text-sm" style={{ color: "#475569" }}>
            Submit intelligence requests and track their progress below.
          </p>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {[
            { label: "Total", value: myRequests.length, color: "#2563eb" },
            { label: "In Progress", value: activeRequests.length, color: "#06b6d4" },
            { label: "Completed", value: completedRequests.length, color: "#10b981" },
            { label: "Rejected", value: rejectedRequests.length, color: "#ef4444" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl p-3 text-center"
              style={{
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.06)",
              }}
            >
              <div
                className="text-2xl font-bold mb-0.5"
                style={{ fontFamily: "'Playfair Display', serif", color: stat.color }}
              >
                {stat.value}
              </div>
              <div className="text-[10px] uppercase tracking-wider" style={{ color: "#475569" }}>
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        {/* New Request CTA */}
        <button
          onClick={() => setLocation("/service-requests")}
          className="w-full flex items-center justify-between p-4 rounded-xl mb-6 transition-all group"
          style={{
            background: "linear-gradient(135deg, rgba(37,99,235,0.15), rgba(6,182,212,0.1))",
            border: "1px solid rgba(37,99,235,0.3)",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.borderColor = "#2563eb";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.borderColor = "rgba(37,99,235,0.3)";
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center"
              style={{ background: "rgba(37,99,235,0.2)" }}
            >
              <Plus className="w-5 h-5" style={{ color: "#60a5fa" }} />
            </div>
            <div className="text-left">
              <div className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                New Intelligence Request
              </div>
              <div className="text-xs" style={{ color: "#475569" }}>
                Monitoring, ORP, IR, Due Diligence, Risk Assessment, and more
              </div>
            </div>
          </div>
          <ChevronRight
            className="w-4 h-4 group-hover:translate-x-1 transition-transform"
            style={{ color: "#2563eb" }}
          />
        </button>

        {/* Tabs */}
        <div
          className="flex gap-1 p-1 rounded-xl mb-5"
          style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}
        >
          {(["requests", "reports"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className="flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all"
              style={
                activeTab === tab
                  ? { background: "rgba(37,99,235,0.2)", color: "#60a5fa" }
                  : { color: "#475569" }
              }
            >
              {tab === "requests" ? (
                <span className="flex items-center justify-center gap-2">
                  <Inbox className="w-3.5 h-3.5" />
                  My Requests ({myRequests.length})
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <Download className="w-3.5 h-3.5" />
                  Completed ({completedRequests.length})
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Requests list */}
        {activeTab === "requests" && (
          <div className="space-y-3">
            {requestsLoading ? (
              <div className="text-center py-12 text-sm" style={{ color: "#334155" }}>
                <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" style={{ color: "#334155" }} />
                Loading requests…
              </div>
            ) : myRequests.length === 0 ? (
              <div
                className="text-center py-16 rounded-xl"
                style={{
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid rgba(255,255,255,0.05)",
                }}
              >
                <Inbox className="w-10 h-10 mx-auto mb-3" style={{ color: "#1e293b" }} />
                <p className="text-sm font-medium mb-1" style={{ color: "#334155" }}>
                  No requests yet
                </p>
                <p className="text-xs mb-4" style={{ color: "#1e293b" }}>
                  Submit your first intelligence request to get started.
                </p>
                <Button
                  size="sm"
                  onClick={() => setLocation("/service-requests")}
                  style={{ background: "linear-gradient(135deg, #2563eb, #06b6d4)", border: "none" }}
                >
                  <Plus className="w-3.5 h-3.5 mr-1.5" />
                  New Request
                </Button>
              </div>
            ) : (
              myRequests.map((req) => {
                const statusCfg = STATUS_CONFIG[req.status] ?? STATUS_CONFIG.pending_approval;
                const StatusIcon = statusCfg.icon;
                const isExpanded = expandedId === req.id;
                const priorityCfg = PRIORITY_CONFIG[req.priority] ?? PRIORITY_CONFIG.medium;

                return (
                  <div
                    key={req.id}
                    className="rounded-xl overflow-hidden transition-all"
                    style={{
                      background: "rgba(255,255,255,0.03)",
                      border: isExpanded
                        ? `1px solid ${statusCfg.color}30`
                        : "1px solid rgba(255,255,255,0.06)",
                    }}
                  >
                    {/* Card header — clickable */}
                    <button
                      className="w-full p-4 text-left"
                      onClick={() => setExpandedId(isExpanded ? null : req.id)}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span className="text-sm font-semibold truncate" style={{ color: "var(--foreground)" }}>
                              {req.subjectName || req.title || "Untitled Request"}
                            </span>
                            <Badge
                              className="text-[10px] shrink-0"
                              style={{
                                background: "rgba(255,255,255,0.05)",
                                color: "var(--muted-foreground)",
                                border: "none",
                              }}
                            >
                              {SERVICE_TYPE_LABELS[req.requestType] ?? req.requestType}
                            </Badge>
                            <Badge
                              className="text-[10px] shrink-0"
                              style={{
                                background: `${priorityCfg.color}15`,
                                color: priorityCfg.color,
                                border: "none",
                              }}
                            >
                              {priorityCfg.label}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2 text-xs" style={{ color: "#475569" }}>
                            <span>Ref: {req.requestRef}</span>
                            <span>·</span>
                            <span>{new Date(req.createdAt).toLocaleDateString()}</span>
                            {req.dateNeeded && (
                              <>
                                <span>·</span>
                                <span className="flex items-center gap-0.5">
                                  <Calendar className="w-3 h-3" />
                                  Due: {req.dateNeeded}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div
                            className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full"
                            style={{
                              background: `${statusCfg.color}15`,
                              color: statusCfg.color,
                            }}
                          >
                            <StatusIcon className="w-3 h-3" />
                            {statusCfg.label}
                          </div>
                          <ChevronDown
                            className="w-4 h-4 transition-transform"
                            style={{
                              color: "#475569",
                              transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
                            }}
                          />
                        </div>
                      </div>

                      {/* Status Timeline — always visible */}
                      <StatusTimeline status={req.status} />
                    </button>

                    {/* Expanded details */}
                    {isExpanded && (
                      <div
                        className="px-4 pb-4"
                        style={{ borderTop: "1px solid rgba(255,255,255,0.04)" }}
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
                          {/* Delivery Preferences */}
                          <div
                            className="rounded-lg p-3"
                            style={{ background: "rgba(255,255,255,0.02)" }}
                          >
                            <div className="flex items-center gap-1.5 mb-2">
                              <Truck className="w-3.5 h-3.5" style={{ color: "#06b6d4" }} />
                              <span className="text-xs font-semibold" style={{ color: "#06b6d4" }}>
                                Delivery Preferences
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              <div className="flex justify-between text-xs">
                                <span style={{ color: "#475569" }}>Method</span>
                                <span style={{ color: "var(--muted-foreground)" }}>
                                  {DELIVERY_LABELS[req.deliveryMethod] ?? req.deliveryMethod ?? "Email Report"}
                                </span>
                              </div>
                              <div className="flex justify-between text-xs">
                                <span style={{ color: "#475569" }}>Frequency</span>
                                <span style={{ color: "var(--muted-foreground)" }}>
                                  {FREQUENCY_LABELS[req.deliveryFrequency] ?? req.deliveryFrequency ?? "One-time"}
                                </span>
                              </div>
                              {req.deliveryRecipients && (
                                <div className="flex justify-between text-xs">
                                  <span style={{ color: "#475569" }}>Recipients</span>
                                  <span className="text-right max-w-[140px] truncate" style={{ color: "var(--muted-foreground)" }}>
                                    {req.deliveryRecipients}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Contact & Details */}
                          <div
                            className="rounded-lg p-3"
                            style={{ background: "rgba(255,255,255,0.02)" }}
                          >
                            <div className="flex items-center gap-1.5 mb-2">
                              <Mail className="w-3.5 h-3.5" style={{ color: "#8b5cf6" }} />
                              <span className="text-xs font-semibold" style={{ color: "#8b5cf6" }}>
                                Contact & Details
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              {req.requesterEmail && (
                                <div className="flex items-center gap-1.5 text-xs">
                                  <Mail className="w-3 h-3" style={{ color: "#475569" }} />
                                  <span style={{ color: "var(--muted-foreground)" }}>{req.requesterEmail}</span>
                                </div>
                              )}
                              {req.requesterPhone && (
                                <div className="flex items-center gap-1.5 text-xs">
                                  <Phone className="w-3 h-3" style={{ color: "#475569" }} />
                                  <span style={{ color: "var(--muted-foreground)" }}>{req.requesterPhone}</span>
                                </div>
                              )}
                              {req.region && (
                                <div className="flex items-center gap-1.5 text-xs">
                                  <MapPin className="w-3 h-3" style={{ color: "#475569" }} />
                                  <span style={{ color: "var(--muted-foreground)" }}>{req.region}</span>
                                </div>
                              )}
                              {req.requesterTeam && (
                                <div className="flex justify-between text-xs">
                                  <span style={{ color: "#475569" }}>Team</span>
                                  <span style={{ color: "var(--muted-foreground)" }}>{req.requesterTeam}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Manager notes */}
                        {req.managerNotes && (
                          <div
                            className="mt-3 text-xs p-3 rounded-lg"
                            style={{
                              background: req.status === "rejected"
                                ? "rgba(239,68,71,0.08)"
                                : "rgba(16,185,129,0.08)",
                              borderLeft: `2px solid ${req.status === "rejected" ? "#ef4444" : "#10b981"}`,
                              color: "var(--muted-foreground)",
                            }}
                          >
                            <span className="font-semibold" style={{ color: req.status === "rejected" ? "#ef4444" : "#10b981" }}>
                              {req.status === "rejected" ? "Rejection Reason: " : "Manager Notes: "}
                            </span>
                            {req.managerNotes}
                          </div>
                        )}

                        {/* Additional notes from requester */}
                        {req.additionalNotes && (
                          <div
                            className="mt-2 text-xs p-3 rounded-lg"
                            style={{
                              background: "rgba(255,255,255,0.02)",
                              borderLeft: "2px solid rgba(255,255,255,0.1)",
                              color: "var(--muted-foreground)",
                            }}
                          >
                            <span className="font-semibold" style={{ color: "#475569" }}>Your Notes: </span>
                            {req.additionalNotes}
                          </div>
                        )}

                        {/* Template info */}
                        {req.templateName && (
                          <div className="mt-2 flex items-center gap-1.5 text-xs" style={{ color: "#475569" }}>
                            <FileText className="w-3 h-3" />
                            Template: <span style={{ color: "var(--muted-foreground)" }}>{req.templateName}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Completed reports */}
        {activeTab === "reports" && (
          <div className="space-y-3">
            {completedRequests.length === 0 ? (
              <div
                className="text-center py-16 rounded-xl"
                style={{
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid rgba(255,255,255,0.05)",
                }}
              >
                <FileText className="w-10 h-10 mx-auto mb-3" style={{ color: "#1e293b" }} />
                <p className="text-sm font-medium mb-1" style={{ color: "#334155" }}>
                  No completed reports yet
                </p>
                <p className="text-xs" style={{ color: "#1e293b" }}>
                  Completed reports will appear here for download.
                </p>
              </div>
            ) : (
              completedRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl p-4 flex items-center justify-between gap-3"
                  style={{
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.06)",
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: "rgba(139,92,246,0.15)" }}
                    >
                      <FileText className="w-4 h-4" style={{ color: "#8b5cf6" }} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate" style={{ color: "var(--foreground)" }}>
                        {SERVICE_TYPE_LABELS[req.requestType] ?? req.requestType} — {req.subjectName || req.title || "Untitled"}
                      </div>
                      <div className="text-xs" style={{ color: "#475569" }}>
                        Completed {new Date(req.updatedAt).toLocaleDateString()} · {DELIVERY_LABELS[req.deliveryMethod] ?? "Email"}
                      </div>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0 text-xs"
                    style={{
                      borderColor: "rgba(139,92,246,0.3)",
                      color: "#8b5cf6",
                      background: "rgba(139,92,246,0.08)",
                    }}
                    onClick={() => toast.info("Report download will be available once the report file is attached by the analyst.")}
                  >
                    <Download className="w-3.5 h-3.5 mr-1.5" />
                    Download
                  </Button>
                </div>
              ))
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer
        className="text-center py-4 text-xs"
        style={{ color: "#1e293b", borderTop: "1px solid rgba(255,255,255,0.04)" }}
      >
        TriveraCore Request Portal · Confidential
      </footer>
    </div>
  );
}
