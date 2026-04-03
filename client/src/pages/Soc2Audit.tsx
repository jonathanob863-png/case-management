import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Shield, Download, RefreshCw, CheckCircle2, AlertTriangle,
  XCircle, Clock, FileText, Users, Activity, Lock, Eye,
  Server, Database, Zap, ChevronDown, ChevronRight
} from "lucide-react";
import { toast } from "sonner";

// ── SOC 2 Trust Services Criteria (TSC) ─────────────────────────────────────
const TSC_CRITERIA = [
  // CC1 – Control Environment
  { ref: "CC1.1", category: "CC1", title: "COSO Principle 1 – Integrity & Ethics", description: "The entity demonstrates a commitment to integrity and ethical values.", category_label: "Control Environment" },
  { ref: "CC1.2", category: "CC1", title: "COSO Principle 2 – Board Independence", description: "The board of directors demonstrates independence from management and exercises oversight.", category_label: "Control Environment" },
  { ref: "CC1.3", category: "CC1", title: "COSO Principle 3 – Structures & Reporting", description: "Management establishes structures, reporting lines, and appropriate authorities.", category_label: "Control Environment" },
  { ref: "CC1.4", category: "CC1", title: "COSO Principle 4 – Competence", description: "The entity demonstrates a commitment to attract, develop, and retain competent individuals.", category_label: "Control Environment" },
  { ref: "CC1.5", category: "CC1", title: "COSO Principle 5 – Accountability", description: "The entity holds individuals accountable for their internal control responsibilities.", category_label: "Control Environment" },
  // CC2 – Communication & Information
  { ref: "CC2.1", category: "CC2", title: "COSO Principle 13 – Information Quality", description: "The entity obtains or generates and uses relevant, quality information.", category_label: "Communication & Information" },
  { ref: "CC2.2", category: "CC2", title: "COSO Principle 14 – Internal Communication", description: "The entity internally communicates information, including objectives and responsibilities.", category_label: "Communication & Information" },
  { ref: "CC2.3", category: "CC2", title: "COSO Principle 15 – External Communication", description: "The entity communicates with external parties regarding matters affecting the functioning of internal control.", category_label: "Communication & Information" },
  // CC3 – Risk Assessment
  { ref: "CC3.1", category: "CC3", title: "COSO Principle 6 – Objectives", description: "The entity specifies objectives with sufficient clarity to enable the identification and assessment of risks.", category_label: "Risk Assessment" },
  { ref: "CC3.2", category: "CC3", title: "COSO Principle 7 – Risk Identification", description: "The entity identifies risks to the achievement of its objectives and analyzes risks.", category_label: "Risk Assessment" },
  { ref: "CC3.3", category: "CC3", title: "COSO Principle 8 – Fraud Risk", description: "The entity considers the potential for fraud in assessing risks.", category_label: "Risk Assessment" },
  { ref: "CC3.4", category: "CC3", title: "COSO Principle 9 – Change Management", description: "The entity identifies and assesses changes that could significantly impact the system of internal control.", category_label: "Risk Assessment" },
  // CC4 – Monitoring Activities
  { ref: "CC4.1", category: "CC4", title: "COSO Principle 16 – Ongoing Evaluations", description: "The entity selects, develops, and performs ongoing and/or separate evaluations.", category_label: "Monitoring Activities" },
  { ref: "CC4.2", category: "CC4", title: "COSO Principle 17 – Deficiency Communication", description: "The entity evaluates and communicates internal control deficiencies in a timely manner.", category_label: "Monitoring Activities" },
  // CC5 – Control Activities
  { ref: "CC5.1", category: "CC5", title: "COSO Principle 10 – Control Selection", description: "The entity selects and develops control activities that contribute to the mitigation of risks.", category_label: "Control Activities" },
  { ref: "CC5.2", category: "CC5", title: "COSO Principle 11 – Technology Controls", description: "The entity selects and develops general control activities over technology.", category_label: "Control Activities" },
  { ref: "CC5.3", category: "CC5", title: "COSO Principle 12 – Policies & Procedures", description: "The entity deploys control activities through policies that establish what is expected.", category_label: "Control Activities" },
  // CC6 – Logical & Physical Access
  { ref: "CC6.1", category: "CC6", title: "Logical Access Security", description: "The entity implements logical access security software, infrastructure, and architectures.", category_label: "Logical & Physical Access" },
  { ref: "CC6.2", category: "CC6", title: "Access Provisioning", description: "Prior to issuing system credentials and granting system access, the entity registers and authorizes new internal and external users.", category_label: "Logical & Physical Access" },
  { ref: "CC6.3", category: "CC6", title: "Access Removal", description: "The entity authorizes, modifies, or removes access to data, software, functions, and other protected information assets.", category_label: "Logical & Physical Access" },
  { ref: "CC6.4", category: "CC6", title: "Physical Access Restrictions", description: "The entity restricts physical access to facilities and protected information assets.", category_label: "Logical & Physical Access" },
  { ref: "CC6.5", category: "CC6", title: "Logical Access Removal on Termination", description: "The entity discontinues logical and physical protections over physical assets only after the ability to read or modify information on those assets has been diminished.", category_label: "Logical & Physical Access" },
  { ref: "CC6.6", category: "CC6", title: "External Threat Protection", description: "The entity implements controls to prevent or detect and act upon the introduction of unauthorized or malicious software.", category_label: "Logical & Physical Access" },
  { ref: "CC6.7", category: "CC6", title: "Transmission Encryption", description: "The entity restricts the transmission, movement, and removal of information to authorized internal and external users.", category_label: "Logical & Physical Access" },
  { ref: "CC6.8", category: "CC6", title: "Malware Protection", description: "The entity implements controls to prevent or detect and act upon the introduction of unauthorized or malicious software.", category_label: "Logical & Physical Access" },
  // CC7 – System Operations
  { ref: "CC7.1", category: "CC7", title: "Vulnerability Detection", description: "To meet its objectives, the entity uses detection and monitoring procedures to identify changes to configurations.", category_label: "System Operations" },
  { ref: "CC7.2", category: "CC7", title: "Anomaly Detection", description: "The entity monitors system components and the operation of those components for anomalies.", category_label: "System Operations" },
  { ref: "CC7.3", category: "CC7", title: "Incident Evaluation", description: "The entity evaluates security events to determine whether they could or have resulted in a failure of the entity to meet its objectives.", category_label: "System Operations" },
  { ref: "CC7.4", category: "CC7", title: "Incident Response", description: "The entity responds to identified security incidents by executing a defined incident response program.", category_label: "System Operations" },
  { ref: "CC7.5", category: "CC7", title: "Incident Recovery", description: "The entity identifies, develops, and implements activities to recover from identified security incidents.", category_label: "System Operations" },
  // CC8 – Change Management
  { ref: "CC8.1", category: "CC8", title: "Change Management Process", description: "The entity authorizes, designs, develops or acquires, configures, documents, tests, approves, and implements changes to infrastructure, data, software, and procedures.", category_label: "Change Management" },
  // CC9 – Risk Mitigation
  { ref: "CC9.1", category: "CC9", title: "Risk Mitigation Activities", description: "The entity identifies, selects, and develops risk mitigation activities for risks arising from potential business disruptions.", category_label: "Risk Mitigation" },
  { ref: "CC9.2", category: "CC9", title: "Vendor Risk Management", description: "The entity assesses and manages risks associated with vendors and business partners.", category_label: "Risk Mitigation" },
];

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  CC1: <Shield className="w-4 h-4" />,
  CC2: <FileText className="w-4 h-4" />,
  CC3: <AlertTriangle className="w-4 h-4" />,
  CC4: <Activity className="w-4 h-4" />,
  CC5: <Zap className="w-4 h-4" />,
  CC6: <Lock className="w-4 h-4" />,
  CC7: <Server className="w-4 h-4" />,
  CC8: <RefreshCw className="w-4 h-4" />,
  CC9: <Database className="w-4 h-4" />,
};

type EvidenceStatus = "met" | "partial" | "gap" | "not-applicable";

const STATUS_CONFIG: Record<EvidenceStatus, { label: string; color: string; icon: React.ReactNode }> = {
  met: { label: "Met", color: "#22c55e", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  partial: { label: "Partial", color: "#f59e0b", icon: <Clock className="w-3.5 h-3.5" /> },
  gap: { label: "Gap", color: "#ef4444", icon: <XCircle className="w-3.5 h-3.5" /> },
  "not-applicable": { label: "N/A", color: "#6b7280", icon: <Eye className="w-3.5 h-3.5" /> },
};

// Default status map — can be overridden by saved compliance controls
const DEFAULT_STATUS: Record<string, EvidenceStatus> = {
  "CC1.1": "met", "CC1.2": "partial", "CC1.3": "met", "CC1.4": "met", "CC1.5": "partial",
  "CC2.1": "met", "CC2.2": "met", "CC2.3": "partial",
  "CC3.1": "met", "CC3.2": "met", "CC3.3": "partial", "CC3.4": "partial",
  "CC4.1": "met", "CC4.2": "partial",
  "CC5.1": "met", "CC5.2": "met", "CC5.3": "partial",
  "CC6.1": "met", "CC6.2": "met", "CC6.3": "met", "CC6.4": "partial",
  "CC6.5": "met", "CC6.6": "partial", "CC6.7": "met", "CC6.8": "partial",
  "CC7.1": "partial", "CC7.2": "met", "CC7.3": "met", "CC7.4": "met", "CC7.5": "partial",
  "CC8.1": "partial",
  "CC9.1": "gap", "CC9.2": "gap",
};

export default function Soc2Audit() {
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(["CC6", "CC7"]));
  const [statusOverrides, setStatusOverrides] = useState<Record<string, EvidenceStatus>>({});

  // Live data from existing routers
  const siemStats = trpc.siemEvents.stats.useQuery();
  const accessReviews = trpc.iam.listAccessReviews.useQuery();
  const exportCsvQuery = trpc.siemEvents.exportCsv.useQuery(undefined, { enabled: false });

  // Merge default status with any saved overrides
  const effectiveStatus = useMemo(() => ({ ...DEFAULT_STATUS, ...statusOverrides }), [statusOverrides]);

  // Compute readiness stats
  const stats = useMemo(() => {
    const total = TSC_CRITERIA.length;
    const met = TSC_CRITERIA.filter(c => effectiveStatus[c.ref] === "met").length;
    const partial = TSC_CRITERIA.filter(c => effectiveStatus[c.ref] === "partial").length;
    const gap = TSC_CRITERIA.filter(c => effectiveStatus[c.ref] === "gap").length;
    const na = TSC_CRITERIA.filter(c => effectiveStatus[c.ref] === "not-applicable").length;
    const applicable = total - na;
    const readinessPercent = applicable > 0 ? Math.round(((met + partial * 0.5) / applicable) * 100) : 0;
    return { total, met, partial, gap, na, applicable, readinessPercent };
  }, [effectiveStatus]);

  // Group criteria by category
  const grouped = useMemo(() => {
    const map = new Map<string, typeof TSC_CRITERIA>();
    for (const c of TSC_CRITERIA) {
      if (!map.has(c.category)) map.set(c.category, []);
      map.get(c.category)!.push(c);
    }
    return map;
  }, []);

  const toggleCategory = (cat: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat); else next.add(cat);
      return next;
    });
  };

  const cycleStatus = (ref: string) => {
    const order: EvidenceStatus[] = ["met", "partial", "gap", "not-applicable"];
    const current = effectiveStatus[ref] ?? "gap";
    const next = order[(order.indexOf(current) + 1) % order.length];
    setStatusOverrides(prev => ({ ...prev, [ref]: next }));
  };

  const handleExportAuditLog = async () => {
    try {
      const result = await exportCsvQuery.refetch();
      if (!result.data?.csv) { toast.error("No audit log data available"); return; }
      const blob = new Blob([result.data.csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `soc2-audit-log-${new Date().toISOString().split("T")[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${result.data.count} audit events`);
    } catch {
      toast.error("Failed to export audit log");
    }
  };

  const handleExportTscReport = () => {
    const rows = TSC_CRITERIA.map(c => [
      c.ref, c.category_label, c.title, c.description, effectiveStatus[c.ref] ?? "gap"
    ].join(","));
    const csv = ["TSC Ref,Category,Title,Description,Status", ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `soc2-tsc-readiness-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("SOC 2 TSC readiness report exported");
  };

  const latestReview = accessReviews.data?.[0];
  const openReviews = accessReviews.data?.filter((r: any) => r.status === "in-progress" || r.status === "draft").length ?? 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "#3b82f620", border: "1px solid #3b82f640" }}>
            <Shield className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-foreground">SOC 2 Type II Readiness</h2>
            <p className="text-xs text-muted-foreground">Trust Services Criteria (TSC) — AICPA 2017</p>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={handleExportTscReport} className="gap-1.5 text-xs">
            <Download className="w-3.5 h-3.5" /> TSC Report
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportAuditLog} className="gap-1.5 text-xs" disabled={exportCsvQuery.isFetching}>
            <Activity className="w-3.5 h-3.5" /> {exportCsvQuery.isFetching ? "Exporting…" : "Audit Log CSV"}
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Readiness Score", value: `${stats.readinessPercent}%`, color: stats.readinessPercent >= 80 ? "#22c55e" : stats.readinessPercent >= 60 ? "#f59e0b" : "#ef4444", sub: `${stats.applicable} applicable criteria` },
          { label: "Criteria Met", value: stats.met, color: "#22c55e", sub: `of ${stats.applicable} applicable` },
          { label: "Partial / In Progress", value: stats.partial, color: "#f59e0b", sub: "need evidence" },
          { label: "Gaps", value: stats.gap, color: "#ef4444", sub: "require remediation" },
        ].map(card => (
          <div key={card.label} className="rounded-xl p-4" style={{ background: `${card.color}10`, border: `1px solid ${card.color}25` }}>
            <div className="text-2xl font-bold" style={{ color: card.color }}>{card.value}</div>
            <div className="text-xs font-medium text-foreground mt-0.5">{card.label}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Readiness progress bar */}
      <div className="rounded-xl p-4" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm font-medium text-foreground">Overall Readiness</span>
          <span className="text-sm font-bold text-blue-400">{stats.readinessPercent}%</span>
        </div>
        <Progress value={stats.readinessPercent} className="h-2" />
        <p className="text-xs text-muted-foreground mt-2">
          Click any criterion status badge to cycle through: Met → Partial → Gap → N/A. Changes are tracked locally.
        </p>
      </div>

      {/* Live evidence panel */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* SIEM stats */}
        <div className="rounded-xl p-4" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
          <div className="flex items-center gap-2 mb-3">
            <Activity className="w-4 h-4 text-blue-400" />
            <span className="text-sm font-semibold text-foreground">Audit Log (CC7.2)</span>
          </div>
          {siemStats.isLoading ? (
            <div className="text-xs text-muted-foreground">Loading…</div>
          ) : siemStats.data ? (
            <div className="space-y-1.5">
              {[
                { label: "Total events", value: siemStats.data.total ?? 0 },
                { label: "Auth events", value: siemStats.data.auth ?? 0 },
                { label: "Data exports", value: siemStats.data.exports ?? 0 },
                { label: "Failed logins", value: siemStats.data.failedLogins ?? 0 },
              ].map(row => (
                <div key={row.label} className="flex justify-between text-xs">
                  <span className="text-muted-foreground">{row.label}</span>
                  <span className="font-medium text-foreground">{row.value.toLocaleString()}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs text-muted-foreground">No data</div>
          )}
        </div>

        {/* Access reviews */}
        <div className="rounded-xl p-4" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-4 h-4 text-purple-400" />
            <span className="text-sm font-semibold text-foreground">Access Reviews (CC6.3)</span>
          </div>
          {accessReviews.isLoading ? (
            <div className="text-xs text-muted-foreground">Loading…</div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Total reviews</span>
                <span className="font-medium text-foreground">{accessReviews.data?.length ?? 0}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Open / in-progress</span>
                <span className="font-medium text-foreground">{openReviews}</span>
              </div>
              {latestReview && (
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Latest review</span>
                  <span className="font-medium text-foreground truncate max-w-[120px]">{latestReview.name}</span>
                </div>
              )}
              {!latestReview && (
                <div className="text-xs text-amber-400 mt-1">No access reviews found — create one in Identity Governance.</div>
              )}
            </div>
          )}
        </div>

        {/* Data retention note */}
        <div className="rounded-xl p-4" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
          <div className="flex items-center gap-2 mb-3">
            <Database className="w-4 h-4 text-green-400" />
            <span className="text-sm font-semibold text-foreground">Data Retention (CC6.5)</span>
          </div>
          <div className="space-y-1.5 text-xs">
            {[
              { label: "Audit logs", value: "90 days (configurable)" },
              { label: "Session tokens", value: "1 year (JWT exp)" },
              { label: "Password resets", value: "1 hour (token TTL)" },
              { label: "API keys", value: "Until revoked" },
            ].map(row => (
              <div key={row.label} className="flex justify-between">
                <span className="text-muted-foreground">{row.label}</span>
                <span className="font-medium text-foreground">{row.value}</span>
              </div>
            ))}
            <p className="text-muted-foreground mt-2 leading-relaxed">
              Set <code className="text-xs bg-white/5 px-1 rounded">AUDIT_LOG_RETENTION_DAYS</code> in your environment to adjust the retention window.
            </p>
          </div>
        </div>
      </div>

      {/* TSC Criteria checklist */}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">Trust Services Criteria Checklist</h3>
        {Array.from(grouped.entries()).map(([cat, criteria]) => {
          const catMet = criteria.filter(c => effectiveStatus[c.ref] === "met").length;
          const catTotal = criteria.filter(c => effectiveStatus[c.ref] !== "not-applicable").length;
          const isExpanded = expandedCategories.has(cat);
          const catLabel = criteria[0].category_label;
          return (
            <div key={cat} className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
              {/* Category header */}
              <button
                onClick={() => toggleCategory(cat)}
                className="w-full flex items-center justify-between px-4 py-3 text-left transition-colors hover:bg-white/[0.02]"
                style={{ background: "rgba(255,255,255,0.02)" }}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-muted-foreground">{CATEGORY_ICONS[cat]}</span>
                  <span className="text-sm font-semibold text-foreground">{cat}</span>
                  <span className="text-xs text-muted-foreground">{catLabel}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground">{catMet}/{catTotal} met</span>
                  <div className="w-16">
                    <Progress value={catTotal > 0 ? (catMet / catTotal) * 100 : 0} className="h-1.5" />
                  </div>
                  {isExpanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                </div>
              </button>
              {/* Criteria rows */}
              {isExpanded && (
                <div className="divide-y divide-white/[0.04]">
                  {criteria.map(c => {
                    const status = effectiveStatus[c.ref] ?? "gap";
                    const cfg = STATUS_CONFIG[status];
                    return (
                      <div key={c.ref} className="flex items-start gap-3 px-4 py-3">
                        <div className="flex-shrink-0 mt-0.5">
                          <button
                            onClick={() => cycleStatus(c.ref)}
                            className="flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium transition-all"
                            style={{ background: `${cfg.color}15`, color: cfg.color, border: `1px solid ${cfg.color}30` }}
                            title="Click to cycle status"
                          >
                            {cfg.icon}
                            {cfg.label}
                          </button>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-muted-foreground">{c.ref}</span>
                            <span className="text-sm font-medium text-foreground">{c.title}</span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{c.description}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer note */}
      <div className="rounded-xl p-4 text-xs text-muted-foreground leading-relaxed" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
        <strong className="text-foreground">Note:</strong> This readiness tracker reflects the current self-assessed status of each Trust Services Criterion. For a formal SOC 2 Type II opinion, engage an AICPA-accredited CPA firm to conduct an independent audit covering a minimum 6-month observation period. Status changes made here are stored in browser session only — connect to the compliance controls database to persist assessments.
      </div>
    </div>
  );
}
