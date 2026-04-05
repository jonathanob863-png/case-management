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
  Inbox,
} from "lucide-react";
import { useLocation } from "wouter";
import { useState } from "react";
import { toast } from "sonner";

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  pending_gdpr: { label: "GDPR Review", color: "#f59e0b", icon: AlertCircle },
  pending_approval: { label: "Awaiting Approval", color: "#3b82f6", icon: Clock },
  approved: { label: "Approved", color: "#10b981", icon: CheckCircle },
  rejected: { label: "Rejected", color: "#ef4444", icon: XCircle },
  active: { label: "Active", color: "#06b6d4", icon: CheckCircle },
  completed: { label: "Completed", color: "#8b5cf6", icon: CheckCircle },
};

const SERVICE_TYPE_LABELS: Record<string, string> = {
  subject_monitoring: "Subject Monitoring",
  incident_monitoring: "Incident Monitoring",
  orp: "Online Risk Profile",
  ir: "Investigation Report",
  ddrs: "Due Diligence Report",
  risk_assessment: "Risk Assessment",
  fincrime: "Financial Crime Report",
  crypto: "Crypto Report",
  location_monitor: "Location Monitor",
  gdpr_dsar: "GDPR DSAR",
  gdpr_erasure: "GDPR Erasure",
  adhoc: "Ad-hoc Request",
};

export default function RequesterPortal() {
  const { user, loading, logout } = useAuth();
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<"requests" | "reports">("requests");

  const { data: requestsData, isLoading: requestsLoading } = trpc.serviceRequests.list.useQuery(
    { status: "all", limit: 50 },
    { enabled: !!user }
  );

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
            style={{ fontFamily: "'Sora', sans-serif", color: "var(--foreground)", letterSpacing: "0.15em" }}
          >
            Team Operations Portal
          </h1>
          <p className="text-sm mb-1" style={{ color: "var(--muted-foreground)" }}>
            Request Portal
          </p>
          <p className="text-xs mb-8" style={{ color: "#475569" }}>
            Sign in to submit requests and access your completed reports.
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
            ← Back to Team Operations Portal
          </button>
        </div>
      </div>
    );
  }

  const myRequests = Array.isArray(requestsData) ? requestsData : [];
  const completedRequests = myRequests.filter((r) => r.status === "completed");
  const activeRequests = myRequests.filter((r) => r.status !== "completed");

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
                fontFamily: "'Sora', sans-serif",
                color: "var(--foreground)",
                letterSpacing: "0.15em",
              }}
            >
              Team Operations Portal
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
            style={{ fontFamily: "'Sora', sans-serif", color: "var(--foreground)" }}
          >
            Welcome back, {user.name?.split(" ")[0]}
          </h1>
          <p className="text-sm" style={{ color: "#475569" }}>
            Submit intelligence requests and track their progress below.
          </p>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
          {[
            { label: "Total Requests", value: myRequests.length, color: "#2563eb" },
            { label: "In Progress", value: activeRequests.length, color: "#f59e0b" },
            { label: "Completed", value: completedRequests.length, color: "#10b981" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl p-4 text-center"
              style={{
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.06)",
              }}
            >
              <div
                className="text-2xl font-bold mb-1"
                style={{ fontFamily: "'Sora', sans-serif", color: stat.color }}
              >
                {stat.value}
              </div>
              <div className="text-xs" style={{ color: "#475569" }}>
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
                Monitoring, ORP, IR, DDRS, Risk Assessment, and more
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
                  My Requests
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <Download className="w-3.5 h-3.5" />
                  Completed Reports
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
                <p className="text-xs" style={{ color: "#1e293b" }}>
                  Submit your first intelligence request above.
                </p>
              </div>
            ) : (
              myRequests.map((req) => {
                const statusCfg = STATUS_CONFIG[req.status] ?? STATUS_CONFIG.pending_approval;
                const StatusIcon = statusCfg.icon;
                return (
                  <div
                    key={req.id}
                    className="rounded-xl p-4"
                    style={{
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.06)",
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="text-sm font-semibold truncate" style={{ color: "var(--foreground)" }}>
                            {req.subjectName}
                          </span>
                          <Badge
                            className="text-xs shrink-0"
                            style={{
                              background: "rgba(255,255,255,0.05)",
                              color: "var(--muted-foreground)",
                              border: "none",
                            }}
                          >
                            {SERVICE_TYPE_LABELS[req.requestType] ?? req.requestType}
                          </Badge>
                        </div>
                        <div className="text-xs" style={{ color: "#475569" }}>
                          {req.requesterTeam} · {new Date(req.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <div
                        className="flex items-center gap-1.5 text-xs font-medium shrink-0 px-2.5 py-1 rounded-full"
                        style={{
                          background: `${statusCfg.color}15`,
                          color: statusCfg.color,
                        }}
                      >
                        <StatusIcon className="w-3 h-3" />
                        {statusCfg.label}
                      </div>
                    </div>
                    {req.managerNotes && (
                      <div
                        className="mt-3 text-xs p-2.5 rounded-lg"
                        style={{
                          background: "rgba(255,255,255,0.03)",
                          color: "var(--muted-foreground)",
                          borderLeft: "2px solid rgba(255,255,255,0.1)",
                        }}
                      >
                        {req.managerNotes}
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
                        {SERVICE_TYPE_LABELS[req.requestType] ?? req.requestType} — {req.subjectName}
                      </div>
                      <div className="text-xs" style={{ color: "#475569" }}>
                        Completed {new Date(req.updatedAt).toLocaleDateString()}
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
        Team Operations Portal Request Portal · Confidential
      </footer>
    </div>
  );
}
