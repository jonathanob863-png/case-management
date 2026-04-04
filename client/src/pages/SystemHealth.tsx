import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import {
  Activity, CheckCircle, XCircle, AlertTriangle, RefreshCw,
  Clock, Database, Shield, Zap, Lock, Info, Bell
} from "lucide-react";

interface HealthCheck {
  name: string;
  status: "ok" | "error";
  message?: string;
  duration_ms?: number;
}

interface HealthResponse {
  status: "healthy" | "degraded" | "error";
  timestamp: string;
  checks: HealthCheck[];
}

const CHECK_LABELS: Record<string, { label: string; description: string; icon: React.ReactNode }> = {
  cases_open_count:       { label: "Cases: Open Count",           description: "Counts open/active cases in the case management table",              icon: <Database size={13} /> },
  cases_sla_breach:       { label: "Cases: SLA Breach Detection", description: "Identifies cases open longer than 7 days (SLA threshold)",           icon: <Clock size={13} /> },
  razor_critical_24h:     { label: "RAZOR: Critical Alerts 24h",  description: "Counts critical/high OSINT entries from the last 24 hours",          icon: <Zap size={13} /> },
  iso_compliance:         { label: "ISO: Audit Compliance",       description: "Queries iso_audits table for completed vs total audit ratio",         icon: <Shield size={13} /> },
  iso_overdue_actions:    { label: "ISO: Overdue Actions",        description: "Finds corrective actions past their due date",                        icon: <AlertTriangle size={13} /> },
  escalations_open:       { label: "Escalations: Open Count",     description: "Counts active escalations with status = 'open'",                     icon: <Activity size={13} /> },
  country_risk_high:      { label: "Country Risk: High/Critical", description: "Counts countries rated High or Critical in the risk register",        icon: <Shield size={13} /> },
  razor_dashboard_stats:  { label: "RAZOR: Dashboard Stats",      description: "Full RAZOR dashboard query including watchlist and 24h entry counts", icon: <Zap size={13} /> },
};

const SELF_DIAGNOSIS: Record<string, string> = {
  cases_open_count:      "Check that the 'cases' table exists and the 'status' column is present. Run: SHOW COLUMNS FROM cases;",
  cases_sla_breach:      "Check that 'cases.createdAt' uses camelCase (not created_at). Run: SHOW COLUMNS FROM cases;",
  razor_critical_24h:    "Check that 'razor_osint_entries' table exists and 'severity' column accepts CRITICAL/HIGH. Run: SHOW TABLES LIKE 'razor%';",
  iso_compliance:        "Check that 'iso_audits' table exists. Run: SHOW TABLES LIKE 'iso%'; — if missing, re-run the ISO schema migration.",
  iso_overdue_actions:   "Check that 'iso_corrective_actions' table exists and 'dueDate' column is present. Run: SHOW COLUMNS FROM iso_corrective_actions;",
  escalations_open:      "Check that 'escalations' table exists with a 'status' column. Run: SHOW TABLES LIKE 'escalations';",
  country_risk_high:     "Check that 'country_risk_register' table exists and 'risk_rating' column accepts 'High'/'Critical'. Run: SHOW COLUMNS FROM country_risk_register;",
  razor_dashboard_stats: "Check that 'razor_watchlist' table exists with a 'status' column. Run: SHOW TABLES LIKE 'razor_watchlist';",
};

export default function SystemHealth() {
  const { user } = useAuth();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [expandedCheck, setExpandedCheck] = useState<string | null>(null);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [notificationSent, setNotificationSent] = useState(false);

  const notifyMutation = trpc.system.notifyOwner.useMutation();

  const userRole = (user as any)?.role;

  const runCheck = useCallback(async (isRetry = false) => {
    setLoading(true);
    try {
      const res = await fetch("/api/health");
      const data = await res.json();
      setHealth(data);
      setLastChecked(new Date());
      
      // Reset retry counter on success
      if (data.status === "healthy") {
        setRetryAttempt(0);
        setNotificationSent(false);
      } else if (data.status === "error" || data.status === "degraded") {
        // Auto-retry logic: retry up to 2 times with exponential backoff
        if (!isRetry && retryAttempt < 2) {
          const delay = Math.pow(2, retryAttempt) * 2000; // 2s, 4s
          setTimeout(() => {
            setRetryAttempt(prev => prev + 1);
            runCheck(true);
          }, delay);
        } else if (retryAttempt >= 2 && !notificationSent) {
          // All retries exhausted — send owner notification
          const failedChecks = data.checks.filter((c: HealthCheck) => c.status === "error");
          notifyMutation.mutate({
            title: "🚨 System Health Alert",
            content: `${failedChecks.length} health check(s) failed after 3 attempts:\n\n${failedChecks.map((c: HealthCheck) => `• ${CHECK_LABELS[c.name]?.label ?? c.name}: ${c.message}`).join("\n")}\n\nView details: ${window.location.origin}/system-health`,
          });
          setNotificationSent(true);
        }
      }
    } catch (e) {
      setHealth({ status: "error", timestamp: new Date().toISOString(), checks: [] });
    } finally {
      setLoading(false);
    }
  }, [retryAttempt, notificationSent, notifyMutation]);

  useEffect(() => {
    runCheck();
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => runCheck(), 30000);
    return () => clearInterval(interval);
  }, [autoRefresh, runCheck]);

  if (userRole !== "admin") {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Lock className="mx-auto mb-3 text-muted-foreground" size={40} />
          <p className="text-muted-foreground">Admin access required</p>
        </div>
      </div>
    );
  }

  const okCount = health?.checks.filter(c => c.status === "ok").length ?? 0;
  const errorCount = health?.checks.filter(c => c.status === "error").length ?? 0;

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Activity size={20} className="text-green-400" />
            System Health
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Live database query validation with auto-retry and alerting
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setAutoRefresh(a => !a)}
            className={`text-xs px-3 py-1.5 rounded-md border transition-colors ${
              autoRefresh
                ? "bg-green-900/30 border-green-700 text-green-400"
                : "bg-card border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            Auto-refresh {autoRefresh ? "ON (30s)" : "OFF"}
          </button>
          <Button
            size="sm"
            onClick={() => runCheck()}
            disabled={loading}
            className="h-8 text-xs"
            style={{ background: "rgba(30,144,255,0.2)", color: "var(--primary)", border: "1px solid rgba(30,144,255,0.3)" }}
          >
            <RefreshCw size={12} className={`mr-1.5 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Checking…" : "Run Checks"}
          </Button>
        </div>
      </div>

      {/* Status Banner */}
      {health && (
        <div
          className="rounded-xl border p-4 flex items-center justify-between"
          style={{
            background: health.status === "healthy"
              ? "rgba(46,213,115,0.08)"
              : health.status === "degraded"
              ? "rgba(255,165,2,0.08)"
              : "rgba(255,71,87,0.08)",
            borderColor: health.status === "healthy"
              ? "rgba(46,213,115,0.3)"
              : health.status === "degraded"
              ? "rgba(255,165,2,0.3)"
              : "rgba(255,71,87,0.3)",
          }}
        >
          <div className="flex items-center gap-3">
            {health.status === "healthy" ? (
              <CheckCircle size={24} className="text-green-400" />
            ) : health.status === "degraded" ? (
              <AlertTriangle size={24} className="text-yellow-400" />
            ) : (
              <XCircle size={24} className="text-red-400" />
            )}
            <div>
              <p className="font-semibold text-foreground capitalize">{health.status}</p>
              <p className="text-xs text-muted-foreground">
                {okCount} of {health.checks.length} checks passing
                {errorCount > 0 && ` · ${errorCount} error${errorCount > 1 ? "s" : ""} detected`}
                {retryAttempt > 0 && ` · Retry ${retryAttempt}/2`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {notificationSent && (
              <div className="flex items-center gap-1.5 text-xs text-yellow-400">
                <Bell size={12} />
                <span>Owner notified</span>
              </div>
            )}
            {lastChecked && (
              <p className="text-xs text-muted-foreground">
                Last checked: {lastChecked.toLocaleTimeString()}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Check Cards */}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground mb-3">Database Query Checks</h2>
        {loading && !health && (
          <div className="text-xs text-muted-foreground py-8 text-center">Running health checks…</div>
        )}
        {health?.checks.map((check) => {
          const meta = CHECK_LABELS[check.name] ?? { label: check.name, description: "", icon: <Database size={13} /> };
          const isExpanded = expandedCheck === check.name;
          const diagnosis = SELF_DIAGNOSIS[check.name];
          return (
            <div
              key={check.name}
              className="rounded-lg border bg-background overflow-hidden"
              style={{ borderColor: check.status === "ok" ? "#21262d" : "rgba(255,71,87,0.4)" }}
            >
              <button
                className="w-full flex items-center justify-between p-3.5 text-left hover:bg-card transition-colors"
                onClick={() => setExpandedCheck(isExpanded ? null : check.name)}
              >
                <div className="flex items-center gap-3">
                  {check.status === "ok" ? (
                    <CheckCircle size={16} className="text-green-400 shrink-0" />
                  ) : (
                    <XCircle size={16} className="text-red-400 shrink-0" />
                  )}
                  <div className="flex items-center gap-2 text-muted-foreground">
                    {meta.icon}
                    <span className="text-sm font-medium text-foreground">{meta.label}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {check.duration_ms !== undefined && (
                    <span className="text-xs text-muted-foreground">{check.duration_ms}ms</span>
                  )}
                  <Badge
                    className="text-[10px] px-2 py-0"
                    style={{
                      background: check.status === "ok" ? "rgba(46,213,115,0.15)" : "rgba(255,71,87,0.15)",
                      color: check.status === "ok" ? "#2ed573" : "#ff4757",
                      border: "none",
                    }}
                  >
                    {check.status === "ok" ? "PASS" : "FAIL"}
                  </Badge>
                  <Info size={12} className="text-foreground" />
                </div>
              </button>
              {isExpanded && (
                <div className="px-4 pb-4 border-t border-border pt-3 space-y-2">
                  <p className="text-xs text-muted-foreground">{meta.description}</p>
                  {check.status === "error" && check.message && (
                    <div className="rounded-md bg-red-950/30 border border-red-900/40 p-3">
                      <p className="text-xs font-semibold text-red-400 mb-1">Error</p>
                      <code className="text-xs text-red-300 break-all">{check.message}</code>
                    </div>
                  )}
                  {check.status === "error" && diagnosis && (
                    <div className="rounded-md bg-yellow-950/20 border border-yellow-900/30 p-3">
                      <p className="text-xs font-semibold text-yellow-400 mb-1 flex items-center gap-1">
                        <Zap size={11} />
                        Self-Diagnosis Suggestion
                      </p>
                      <p className="text-xs text-yellow-300">{diagnosis}</p>
                    </div>
                  )}
                  {check.status === "ok" && (
                    <p className="text-xs text-green-600">Query executed successfully. No action required.</p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Auto-Retry & Alerting Info */}
      <div className="rounded-xl border border-border bg-background p-5">
        <h2 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
          <Zap size={14} className="text-yellow-400" />
          Self-Diagnosis & Auto-Alerting
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-muted-foreground">
          <div>
            <p className="font-semibold text-foreground mb-1">What it does</p>
            <p>Each check runs the exact SQL query used by the live platform. If a query fails, the error message and a suggested fix are shown inline — no need to dig through logs.</p>
          </div>
          <div>
            <p className="font-semibold text-foreground mb-1">Auto-retry & Alerts</p>
            <p>When a check fails, the system automatically retries twice (2s, 4s delay). If all retries fail, an owner notification is sent with the full error context and a link to this page.</p>
          </div>
          <div>
            <p className="font-semibold text-foreground mb-1">Auto-refresh</p>
            <p>Enable auto-refresh to poll every 30 seconds. Useful during deployments or after schema changes to confirm all checks return green before handing off to the team.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
