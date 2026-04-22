import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  ArrowRight, AlertTriangle, CheckCircle2, TrendingUp,
  Briefcase, Shield, BookOpen, Activity, Globe,
  BarChart2, Users, Calendar, Clock, CalendarClock,
  Lock, ShieldAlert, ExternalLink, Bell,
  Building2, FileDown, Download, DollarSign,
  Search, Crosshair, Scale, Settings, GraduationCap,
  ChevronRight, AlertCircle, Loader2, FileText
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { STALE_STANDARD } from "../lib/queryConfig";

// ── KPI Tile ─────────────────────────────────────────────────────────────────
function KpiTile({
  label, value, icon: Icon, status, delta, onClick,
}: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  status: "ok" | "warn" | "alert" | "neutral";
  delta?: number | null;
  onClick?: () => void;
}) {
  const palette = {
    ok:      { bg: "oklch(0.520 0.160 145 / 8%)",  border: "oklch(0.520 0.160 145 / 18%)", icon: "oklch(0.440 0.140 145)", value: "oklch(0.380 0.120 145)" },
    warn:    { bg: "oklch(0.600 0.180 65 / 8%)",   border: "oklch(0.600 0.180 65 / 18%)",  icon: "oklch(0.500 0.160 65)",  value: "oklch(0.440 0.140 65)" },
    alert:   { bg: "oklch(0.530 0.220 27 / 8%)",   border: "oklch(0.530 0.220 27 / 18%)",  icon: "oklch(0.480 0.200 27)",  value: "oklch(0.420 0.180 27)" },
    neutral: { bg: "oklch(0.520 0.200 250 / 6%)",  border: "oklch(0.520 0.200 250 / 14%)", icon: "oklch(0.480 0.180 250)", value: "oklch(0.380 0.160 250)" },
  };
  const s = palette[status];

  return (
    <button
      onClick={onClick}
      className="card-elevated"
      style={{
        background: "var(--card)",
        borderRadius: 10,
        padding: "18px 20px",
        textAlign: "left",
        cursor: onClick ? "pointer" : "default",
        flex: "1 1 180px",
        minWidth: 160,
        transition: "box-shadow 0.15s, transform 0.1s",
        position: "relative",
        borderTop: `2px solid ${s.icon}`,
      }}
      onMouseEnter={e => { if (onClick) { (e.currentTarget as HTMLElement).style.transform = "translateY(-1px)"; (e.currentTarget as HTMLElement).style.boxShadow = "0 4px 12px oklch(0 0 0 / 8%)"; } }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = "none"; (e.currentTarget as HTMLElement).style.boxShadow = ""; }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 10,
          background: s.bg,
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <Icon style={{ width: 16, height: 16, color: s.icon }} />
        </div>
        {delta !== undefined && delta !== null && (
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 3,
            fontSize: 10, fontWeight: 700,
            color: delta > 0 ? "oklch(0.480 0.200 27)" : delta < 0 ? "oklch(0.440 0.140 145)" : "var(--muted-foreground)",
            background: delta > 0 ? "oklch(0.530 0.220 27 / 8%)" : delta < 0 ? "oklch(0.520 0.160 145 / 8%)" : "var(--muted)",
            borderRadius: 6, padding: "3px 8px",
          }}>
            <span style={{ fontSize: 8 }}>{delta > 0 ? "▲" : delta < 0 ? "▼" : "—"}</span>
            <span>{Math.abs(delta)}</span>
          </div>
        )}
      </div>
      <div style={{ fontSize: 28, fontWeight: 800, color: s.value, lineHeight: 1, letterSpacing: "-0.02em", marginBottom: 6 }}>
        {value}
      </div>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.02em", color: "var(--muted-foreground)" }}>
        {label}
      </div>
    </button>
  );
}

// ── Workspace Card ───────────────────────────────────────────────────────────
// ── Ops Health Widget ────────────────────────────────────────────────────────
function OpsHealthWidget({ navigate }: { navigate: (path: string) => void }) {
  const { data: healthData, isLoading } = (trpc as any).opsHealth?.getHealthScore?.useQuery?.(undefined, { refetchInterval: 60_000 }) ?? { data: undefined, isLoading: true };

  if (isLoading || !healthData) return null;

  const score = healthData.composite ?? 0;
  const bottleneck = healthData.bottleneck ?? "—";
  const scoreColor = score >= 8 ? "oklch(0.440 0.140 145)" : score >= 5 ? "oklch(0.500 0.160 65)" : "oklch(0.480 0.200 27)";
  const scoreBg = score >= 8 ? "oklch(0.520 0.160 145 / 8%)" : score >= 5 ? "oklch(0.600 0.180 65 / 8%)" : "oklch(0.530 0.220 27 / 8%)";
  const statusLabel = score >= 8 ? "Healthy" : score >= 5 ? "Degraded" : "Critical";

  const dimensions = [
    { key: "razorFeed", label: "RAZOR Feed", score: healthData.dimensions?.razorFeed?.score ?? 0 },
    { key: "caseSla", label: "Case SLA", score: healthData.dimensions?.caseSla?.score ?? 0 },
    { key: "reportCompletion", label: "Reports", score: healthData.dimensions?.reportCompletion?.score ?? 0 },
    { key: "systemOps", label: "System Ops", score: healthData.dimensions?.systemOps?.score ?? 0 },
    { key: "teamCapacity", label: "Team", score: healthData.dimensions?.teamCapacity?.score ?? 0 },
  ];

  return (
    <div style={{ marginBottom: 32 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <h2 style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted-foreground)" }}>
          Operations Health
        </h2>
        <button
          onClick={() => navigate("/ops-health")}
          style={{
            display: "inline-flex", alignItems: "center", gap: 5,
            fontSize: 11, fontWeight: 600, color: "var(--primary)",
            background: "none", border: "none", cursor: "pointer",
          }}
        >
          Full Dashboard <ArrowRight style={{ width: 10, height: 10 }} />
        </button>
      </div>

      <div
        className="card-elevated"
        style={{
          background: "var(--card)", borderRadius: 10, padding: "20px 24px",
          borderTop: `2px solid ${scoreColor}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 16 }}>
          {/* Composite Score */}
          <div style={{
            width: 64, height: 64, borderRadius: "50%",
            background: scoreBg, border: `2px solid ${scoreColor}`,
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          }}>
            <span style={{ fontSize: 22, fontWeight: 800, color: scoreColor, lineHeight: 1 }}>{score.toFixed(1)}</span>
            <span style={{ fontSize: 8, fontWeight: 700, color: scoreColor, letterSpacing: "0.05em" }}>/10</span>
          </div>

          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: "var(--foreground)" }}>Platform Status</span>
              <span style={{
                fontSize: 9, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase",
                background: scoreBg, color: scoreColor,
                borderRadius: 10, padding: "2px 8px",
              }}>{statusLabel}</span>
            </div>
            {bottleneck !== "—" && (
              <div style={{ fontSize: 11, color: "var(--muted-foreground)" }}>
                Bottleneck: <span style={{ fontWeight: 600, color: "oklch(0.500 0.160 65)" }}>{bottleneck}</span>
              </div>
            )}
          </div>
        </div>

        {/* Dimension Bars */}
        <div style={{ display: "flex", gap: 8 }}>
          {dimensions.map(d => {
            const barColor = d.score >= 8 ? "oklch(0.520 0.160 145)" : d.score >= 5 ? "oklch(0.600 0.180 65)" : "oklch(0.530 0.220 27)";
            return (
              <div key={d.key} style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 9, fontWeight: 600, color: "var(--muted-foreground)", marginBottom: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {d.label}
                </div>
                <div style={{ height: 6, borderRadius: 3, background: "var(--muted)" }}>
                  <div style={{ height: "100%", borderRadius: 3, background: barColor, width: `${(d.score / 10) * 100}%`, transition: "width 0.5s" }} />
                </div>
                <div style={{ fontSize: 9, fontWeight: 700, color: barColor, marginTop: 2, textAlign: "center" }}>
                  {d.score.toFixed(1)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const WORKSPACE_CARDS: Array<{
  id: string;
  label: string;
  desc: string;
  icon: React.ElementType;
  path: string;
  color: string;
}> = [
  { id: "cases",       label: "Case Management",       desc: "AI-assisted cases, SLA tracking, review workflow, auto-archive",  icon: Briefcase,     path: "/cms",                    color: "oklch(0.480 0.200 250)" },
  { id: "razor",       label: "RAZOR Intelligence",     desc: "OSINT monitors, auto-escalation rules, geo alert zones, 3D globe", icon: Shield,        path: "/razor",                  color: "oklch(0.500 0.200 25)" },
  { id: "exec",        label: "Executive Protection",   desc: "Exec profiles, ORP, PII gap analysis, dark web monitoring",  icon: Crosshair,     path: "/exec-intel",             color: "oklch(0.500 0.180 300)" },
  { id: "financial",   label: "Financial Intelligence",  desc: "FinCrime, KYC/AML, crypto tracing, detection engine",  icon: DollarSign,    path: "/financial-investigations", color: "oklch(0.480 0.160 145)" },
  { id: "investigations", label: "Investigations",      desc: "HR, supply chain, entity graph, AI playbooks",         icon: Search,        path: "/hr-investigations",      color: "oklch(0.500 0.160 60)" },
  { id: "compliance",  label: "Compliance",             desc: "7 frameworks: GDPR, ISO, NIST, SOC 2, SOX, ITIL, AI Discipline", icon: Scale,         path: "/compliance",             color: "oklch(0.480 0.180 170)" },
  { id: "operations",  label: "Operations & Team",      desc: "Ops health with anomaly detection, PDF reports, email digest, scorecard, hours, PTO",  icon: BarChart2,     path: "/td-dashboard",           color: "oklch(0.500 0.160 80)" },
  { id: "knowledge",   label: "Knowledge Base",         desc: "Automated training plans, 13-week onboarding, AI SOP Bot", icon: GraduationCap, path: "/sop-bot",                color: "oklch(0.480 0.140 200)" },
  { id: "admin",       label: "Administration",         desc: "Multi-tenant, identity governance, API analytics, config", icon: Settings,      path: "/admin",                  color: "oklch(0.400 0.080 250)" },
];
// ── Reviews Due Widget ───────────────────────────────────────────────────────────
function ReviewsDueWidget({ navigate }: { navigate: (path: string) => void }) {
  const { data: schedule = [], isLoading } = trpc.sop.getReviewSchedule.useQuery(
    { months: 3 }, { staleTime: STALE_STANDARD, refetchInterval: 120000 });
  const { data: trainingLinks = [] } = trpc.sop.getTrainingLinks.useQuery(
    undefined, { staleTime: STALE_STANDARD, refetchInterval: 120000 });

  // Compute global training coverage
  const coverageTotal = trainingLinks.length;
  const coverageCovered = trainingLinks.filter((t: any) => t.hasTrainingPlan).length;
  const coveragePct = coverageTotal > 0 ? Math.round((coverageCovered / coverageTotal) * 100) : 0;

  const overdue = schedule.filter((r: any) => new Date(r.nextReviewDate) < new Date());
  const dueSoon = schedule.filter((r: any) => {
    const d = new Date(r.nextReviewDate);
    const now = new Date();
    return d >= now && (d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24) <= 30;
  });
  const total = schedule.length;

  if (isLoading || total === 0) return null;

  const overdueCategories = [...new Set(overdue.map((r: any) => r.category))];
  const dueSoonCategories = [...new Set(dueSoon.map((r: any) => r.category))];

  return (
    <div style={{ marginBottom: 32 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <h2 style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted-foreground)" }}>
            SOP Reviews
          </h2>
          {overdue.length > 0 && (
            <div style={{
              display: "inline-flex", alignItems: "center", gap: 4,
              background: "oklch(0.530 0.220 27 / 10%)",
              border: "1px solid oklch(0.530 0.220 27 / 20%)",
              borderRadius: 16, padding: "2px 10px",
            }}>
              <AlertTriangle style={{ width: 10, height: 10, color: "oklch(0.530 0.220 27)" }} />
              <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "oklch(0.530 0.220 27)" }}>
                {overdue.length} Overdue
              </span>
            </div>
          )}
        </div>
        <button
          onClick={() => navigate("/review-schedule")}
          style={{
            display: "inline-flex", alignItems: "center", gap: 5,
            fontSize: 11, fontWeight: 600, color: "var(--primary)",
            background: "none", border: "none", cursor: "pointer",
          }}
        >
          View Full Schedule <ArrowRight style={{ width: 10, height: 10 }} />
        </button>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <KpiTile
          label="Overdue Reviews"
          value={overdue.length}
          icon={AlertTriangle}
          status={overdue.length > 0 ? "alert" : "ok"}
          onClick={() => navigate("/review-schedule")}
        />
        <KpiTile
          label="Due This Month"
          value={dueSoon.length}
          icon={Clock}
          status={dueSoon.length > 5 ? "warn" : "neutral"}
          onClick={() => navigate("/review-schedule")}
        />
        <KpiTile
          label="Total (Next 3 Mo)"
          value={total}
          icon={CalendarClock}
          status="neutral"
          onClick={() => navigate("/review-schedule")}
        />
        {coverageTotal > 0 && (
          <KpiTile
            label="Training Coverage"
            value={`${coveragePct}%`}
            icon={GraduationCap}
            status={coveragePct >= 80 ? "ok" : coveragePct >= 50 ? "warn" : "alert"}
            onClick={() => navigate("/review-coverage")}
          />
        )}
      </div>

      {/* Show top overdue items */}
      {overdue.length > 0 && (
        <div style={{ marginTop: 12, display: "grid", gap: 6 }}>
          {overdue.slice(0, 4).map((item: any) => (
            <div
              key={item.id}
              onClick={() => navigate("/review-schedule")}
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                padding: "10px 16px", background: "var(--card)", borderRadius: 8,
                cursor: "pointer", transition: "box-shadow 0.15s",
                borderLeft: "3px solid oklch(0.530 0.220 27)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: 1 }}>
                <FileText style={{ width: 14, height: 14, color: "oklch(0.530 0.220 27)", flexShrink: 0 }} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: "var(--foreground)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: 10, color: "var(--muted-foreground)" }}>
                    {item.category} · v{item.version}
                  </div>
                </div>
              </div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "oklch(0.530 0.220 27)", flexShrink: 0 }}>
                {new Date(item.nextReviewDate).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
              </div>
            </div>
          ))}
          {overdue.length > 4 && (
            <button
              onClick={() => navigate("/review-schedule")}
              style={{
                fontSize: 11, fontWeight: 600, color: "oklch(0.530 0.220 27)",
                background: "none", border: "none", cursor: "pointer",
                textAlign: "left", padding: "4px 16px",
              }}
            >
              + {overdue.length - 4} more overdue reviews →
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main Dashboard ───────────────────────────────────────────────────────────────
export default function Hub() {const [, navigate] = useLocation();
  const { user } = useAuth();
  const isManager = user?.role === "admin" || (user as any)?.role === "manager";

  // Data queries
  const { data: razorStats, isLoading: isLoadingStats } = trpc.razor.getDashboardStats.useQuery(undefined, { staleTime: STALE_STANDARD, refetchInterval: 60000 });
  const { data: liveMetrics } = trpc.hub.getLiveMetrics.useQuery(undefined, { staleTime: STALE_STANDARD, refetchInterval: 30000 });
  const { data: managerMetrics } = trpc.hub.getManagerMetrics.useQuery(undefined, { staleTime: STALE_STANDARD, refetchInterval: 30000, enabled: isManager });
  const { data: srStats } = trpc.serviceRequests.getStats.useQuery(undefined, { staleTime: STALE_STANDARD, refetchInterval: 60000 });
  const { data: slaData } = trpc.serviceRequests.getSlaStatus.useQuery(undefined, { staleTime: STALE_STANDARD, refetchInterval: 60000 });
  const { data: finInvStats } = trpc.finInvestigations.getDashboardStats.useQuery(undefined, { staleTime: STALE_STANDARD, refetchInterval: 120000 });

  const openEscalationCount = razorStats?.criticalAlerts24h ?? 0;
  const srPendingCount = Number(srStats?.pendingApproval ?? 0) + Number(srStats?.pendingGdpr ?? 0);
  const srBreachingCount = slaData?.breaching ?? 0;
  const srApproachingCount = slaData?.approaching ?? 0;

  // Greeting
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div style={{
      minHeight: "100vh",
      background: "var(--background)",
      color: "var(--foreground)",
      fontFamily: "'Inter', -apple-system, sans-serif",
    }}>
      <div className="max-w-[1280px] mx-auto px-4 sm:px-8" style={{ paddingTop: 32, paddingBottom: 48 }}>

        {/* ── Header ─────────────────────────────────────────────────────────── */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: 7,
              background: "oklch(0.520 0.160 145 / 8%)",
              border: "1px solid oklch(0.520 0.160 145 / 20%)",
              borderRadius: 20, padding: "4px 12px",
            }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: "oklch(0.520 0.160 145)", boxShadow: "0 0 6px oklch(0.520 0.160 145 / 50%)" }} />
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "oklch(0.440 0.140 145)" }}>
                All Systems Operational
              </span>
            </div>
            {openEscalationCount > 0 && (
              <button
                onClick={() => navigate("/monitoring-escalation")}
                style={{
                  display: "inline-flex", alignItems: "center", gap: 7,
                  background: "oklch(0.530 0.220 27 / 8%)",
                  border: "1px solid oklch(0.530 0.220 27 / 20%)",
                  borderRadius: 20, padding: "4px 12px", cursor: "pointer",
                }}
              >
                <AlertCircle style={{ width: 11, height: 11, color: "oklch(0.480 0.200 27)" }} />
                <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "oklch(0.480 0.200 27)" }}>
                  {openEscalationCount} Escalation{openEscalationCount !== 1 ? "s" : ""} Open
                </span>
              </button>
            )}
          </div>

          <h1 style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.025em", color: "var(--foreground)", marginBottom: 4, lineHeight: 1.2 }}>
            {greeting}, {user?.name?.split(" ")[0] || "Analyst"}
          </h1>
          <p style={{ fontSize: 13, color: "var(--muted-foreground)", lineHeight: 1.5 }}>
            {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </p>
        </div>

        {/* ── SLA Warning Banner ─────────────────────────────────────────────── */}
        {(srBreachingCount > 0 || srApproachingCount > 0) && (
          <div style={{
            background: srBreachingCount > 0 ? "oklch(0.530 0.220 27 / 6%)" : "oklch(0.600 0.180 65 / 6%)",
            border: `1px solid ${srBreachingCount > 0 ? "oklch(0.530 0.220 27 / 20%)" : "oklch(0.600 0.180 65 / 20%)"}`,
            borderRadius: 10, padding: "12px 16px", marginBottom: 20,
            display: "flex", alignItems: "center", gap: 10,
          }}>
            <AlertTriangle style={{ width: 14, height: 14, color: srBreachingCount > 0 ? "oklch(0.480 0.200 27)" : "oklch(0.500 0.160 65)", flexShrink: 0 }} />
            <span style={{ fontSize: 12, color: srBreachingCount > 0 ? "oklch(0.480 0.200 27)" : "oklch(0.500 0.160 65)", fontWeight: 600, flex: 1 }}>
              {srBreachingCount > 0
                ? `${srBreachingCount} service request${srBreachingCount !== 1 ? "s" : ""} have breached SLA — immediate review required.`
                : `${srApproachingCount} service request${srApproachingCount !== 1 ? "s" : ""} approaching SLA deadline.`
              }
            </span>
            <button
              onClick={() => navigate("/service-requests")}
              style={{ fontSize: 11, fontWeight: 600, color: "var(--primary)", background: "none", border: "none", cursor: "pointer", whiteSpace: "nowrap" }}
            >
              View Requests →
            </button>
          </div>
        )}

        {/* ── KPI Tiles ──────────────────────────────────────────────────────── */}
        {liveMetrics && (
          <div style={{ marginBottom: 32 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <h2 style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted-foreground)" }}>
                Key Metrics
              </h2>
              <button
                onClick={() => navigate("/exec-summary")}
                style={{
                  display: "inline-flex", alignItems: "center", gap: 5,
                  fontSize: 11, fontWeight: 600, color: "var(--primary)",
                  background: "none", border: "none", cursor: "pointer",
                }}
              >
                Full Executive Summary <ArrowRight style={{ width: 10, height: 10 }} />
              </button>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <KpiTile label="Open Cases" value={liveMetrics.openCases} icon={Briefcase} status={liveMetrics.openCases > 10 ? "warn" : "ok"} />
              <KpiTile label="SLA Breaches" value={liveMetrics.slaCases} icon={Clock} status={liveMetrics.slaCases > 0 ? "alert" : "ok"} />
              <KpiTile label="RAZOR Alerts (24h)" value={liveMetrics.razorAlerts24h} icon={Shield} status={liveMetrics.razorAlerts24h > 5 ? "warn" : "neutral"} />
              <KpiTile label="ISO Compliance" value={liveMetrics.isoCompliancePercent !== null ? `${liveMetrics.isoCompliancePercent}%` : "—"} icon={CheckCircle2} status={(liveMetrics.isoCompliancePercent ?? 100) >= 80 ? "ok" : "alert"} />
              <KpiTile label="SR Pending" value={srPendingCount} icon={Activity} status={srPendingCount > 5 ? "warn" : "ok"} />
              <KpiTile label="Overdue CAs" value={liveMetrics.overdueCorrectiveActions} icon={AlertTriangle} status={liveMetrics.overdueCorrectiveActions > 0 ? "alert" : "ok"} />
              {finInvStats && (
                <>
                  <KpiTile label="Sanctions Hits" value={(finInvStats as any).sanctions_matches ?? 0} icon={ShieldAlert} status={(finInvStats as any).sanctions_matches > 0 ? "alert" : "ok"} />
                  <KpiTile label="PEP Matches" value={(finInvStats as any).pep_matches ?? 0} icon={Globe} status={(finInvStats as any).pep_matches > 0 ? "warn" : "ok"} />
                </>
              )}
            </div>
          </div>
        )}

        {/* ── Manager KPIs (role-gated) ──────────────────────────────────────── */}
        {isManager && managerMetrics && (
          <div style={{ marginBottom: 32 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <h2 style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--primary)" }}>
                Manager Overview
              </h2>
              <div style={{
                display: "inline-flex", alignItems: "center", gap: 5,
                background: "oklch(0.520 0.200 250 / 6%)",
                border: "1px solid oklch(0.520 0.200 250 / 15%)",
                borderRadius: 16, padding: "2px 10px",
              }}>
                <Building2 style={{ width: 10, height: 10, color: "var(--primary)" }} />
                <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--primary)" }}>
                  Role-gated
                </span>
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <KpiTile label="Approval Queue" value={managerMetrics.approvalQueueDepth} icon={Bell} status={managerMetrics.approvalQueueDepth > 5 ? "warn" : "ok"} />
              <KpiTile label="Active Cases" value={managerMetrics.openCases} icon={Briefcase} status={managerMetrics.openCases > 15 ? "warn" : "ok"} delta={managerMetrics.deltaOpenCases} />
              <KpiTile label="High Priority" value={managerMetrics.highPriorityCases} icon={AlertTriangle} status={managerMetrics.highPriorityCases > 3 ? "alert" : "ok"} delta={managerMetrics.deltaHighPriority} />
              <KpiTile label="Completed This Wk" value={managerMetrics.closedThisWeek} icon={CheckCircle2} status="neutral" delta={managerMetrics.deltaClosedThisWeek} />
              <KpiTile label="Team Capacity" value={managerMetrics.teamCapacityPct !== null ? `${managerMetrics.teamCapacityPct}%` : "—"} icon={Users} status={(managerMetrics.teamCapacityPct ?? 0) > 80 ? "warn" : "ok"} />
              <KpiTile label="SLA Breaches" value={managerMetrics.slaBreaches} icon={Clock} status={managerMetrics.slaBreaches > 0 ? "alert" : "ok"} delta={managerMetrics.deltaSlaBreaches} />
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
              <span style={{ fontSize: 10, color: "var(--muted-foreground)" }}>Live data · refreshes every 30s</span>
              <div style={{ flex: 1 }} />
              <button
                onClick={() => navigate("/saved-snapshots")}
                style={{
                  display: "flex", alignItems: "center", gap: 5,
                  fontSize: 11, fontWeight: 600,
                  color: "var(--primary)",
                  background: "oklch(0.520 0.200 250 / 6%)",
                  border: "1px solid oklch(0.520 0.200 250 / 15%)",
                  borderRadius: 6, padding: "5px 12px", cursor: "pointer",
                }}
              >
                <TrendingUp style={{ width: 11, height: 11 }} />
                Snapshots & Exports
              </button>
            </div>
          </div>
        )}

        {/* ── Ops Health Summary ──────────────────────────────────────────── */}
        <OpsHealthWidget navigate={navigate} />

        {/* ── Workspace Cards ────────────────────────────────────────────────── */}
        <div style={{ marginBottom: 32 }}>
          <h2 style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted-foreground)", marginBottom: 14 }}>
            Workspaces
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {WORKSPACE_CARDS.map(ws => (
              <button
                key={ws.id}
                onClick={() => navigate(ws.path)}
                className="card-elevated"
                style={{
                  background: "var(--card)",
                  borderRadius: 10,
                  padding: "20px 22px",
                  textAlign: "left",
                  cursor: "pointer",
                  transition: "box-shadow 0.15s, transform 0.1s",
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.boxShadow = `0 4px 16px oklch(0 0 0 / 8%), 0 0 0 1px ${ws.color}30`;
                  (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)";
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.boxShadow = "";
                  (e.currentTarget as HTMLElement).style.transform = "none";
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: 10,
                    background: `color-mix(in oklch, ${ws.color} 8%, transparent)`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}>
                    <ws.icon style={{ width: 18, height: 18, color: ws.color }} />
                  </div>
                  <ArrowRight style={{ width: 14, height: 14, color: "var(--muted-foreground)" }} />
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: "var(--foreground)", marginBottom: 4 }}>
                    {ws.label}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--muted-foreground)", lineHeight: 1.5 }}>
                    {ws.desc}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* ── SOP Reviews Due Widget ───────────────────────────────────────────────────── */}
        <ReviewsDueWidget navigate={navigate} />

        {/* ── Quick Actions ────────────────────────────────────────────────────────────── */}
        <div>
          <h2 style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted-foreground)", marginBottom: 14 }}>
            Quick Actions
          </h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {[
              { label: "New Case",           path: "/cms",                   icon: Briefcase },
              { label: "RAZOR Search",       path: "/monitoring-searches",   icon: Search },
              { label: "Service Request",    path: "/service-requests",      icon: Activity },
              { label: "Report Builder",     path: "/automated-reports",     icon: BarChart2 },
              { label: "SOP Bot",            path: "/sop-bot",               icon: BookOpen },
              { label: "Activity Log",       path: "/activity-log",          icon: Activity },
            ].map(action => (
              <button
                key={action.path}
                onClick={() => navigate(action.path)}
                className="card-surface"
                style={{
                  display: "inline-flex", alignItems: "center", gap: 7,
                  background: "var(--card)",
                  borderRadius: 8, padding: "10px 16px",
                  fontSize: 12, fontWeight: 600,
                  color: "var(--foreground)",
                  cursor: "pointer",
                  transition: "box-shadow 0.15s",
                }}
                onMouseEnter={e => (e.currentTarget as HTMLElement).style.boxShadow = "0 2px 8px oklch(0 0 0 / 8%)"}
                onMouseLeave={e => (e.currentTarget as HTMLElement).style.boxShadow = ""}
              >
                <action.icon style={{ width: 14, height: 14, color: "var(--primary)" }} />
                {action.label}
              </button>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
