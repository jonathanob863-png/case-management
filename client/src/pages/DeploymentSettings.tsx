import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2, XCircle, AlertTriangle, Copy, ExternalLink,
  Globe, Mail, Brain, Database, Shield, Layers, Settings,
  Server, Clock, RefreshCw, CreditCard, HardDrive, Map, Zap
} from "lucide-react";
import { toast } from "sonner";
import { useState, useCallback, useEffect } from "react";
import { STALE_STABLE } from "../lib/queryConfig";

/* ── Helpers ─────────────────────────────────────────────────────────────── */

function copyToClipboard(text: string, label: string) {
  navigator.clipboard.writeText(text).then(() => toast.success(`${label} copied`));
}

function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

const SERVICE_ICONS: Record<string, React.ReactNode> = {
  database: <Database className="w-4 h-4" />,
  auth: <Shield className="w-4 h-4" />,
  llm: <Brain className="w-4 h-4" />,
  smtp: <Mail className="w-4 h-4" />,
  s3: <HardDrive className="w-4 h-4" />,
  maps: <Map className="w-4 h-4" />,
  stripe: <CreditCard className="w-4 h-4" />,
  redis: <Zap className="w-4 h-4" />,
};

/* ── Reusable Components ─────────────────────────────────────────────────── */

function StatusBadge({ ok, label }: { ok: boolean; label?: string }) {
  return ok ? (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-green-400">
      <CheckCircle2 className="w-3.5 h-3.5" /> {label ?? "Configured"}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-red-400">
      <XCircle className="w-3.5 h-3.5" /> {label ?? "Not configured"}
    </span>
  );
}

function EnvRow({ name, value, description, required = false }: {
  name: string; value?: string | null; description: string; required?: boolean;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-2 py-2.5 border-b border-white/[0.04] last:border-0">
      <div className="flex-shrink-0 w-full sm:w-64">
        <div className="flex items-center gap-1.5">
          <code className="text-xs font-mono text-primary">{name}</code>
          {required && <Badge variant="outline" className="text-[10px] h-4 px-1 border-amber-500/40 text-amber-400">required</Badge>}
        </div>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
        {value && (
          <div className="flex items-center gap-1.5 mt-1">
            <code className="text-xs bg-white/5 px-2 py-0.5 rounded text-foreground truncate max-w-xs">{value}</code>
            <button onClick={() => copyToClipboard(value, name)} className="text-muted-foreground hover:text-foreground transition-colors">
              <Copy className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Section({ icon, title, status, children }: {
  icon: React.ReactNode; title: string; status?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
      <div className="flex items-center justify-between px-4 py-3" style={{ background: "rgba(255,255,255,0.02)" }}>
        <div className="flex items-center gap-2.5">
          <span className="text-muted-foreground">{icon}</span>
          <span className="text-sm font-semibold text-foreground">{title}</span>
        </div>
        {status}
      </div>
      <div className="px-4 pt-1 pb-3">{children}</div>
    </div>
  );
}

/* ── Deploy Status Panel ─────────────────────────────────────────────────── */

function DeployStatusPanel() {
  const deployStatus = trpc.system.deployStatus.useQuery(undefined, { staleTime: STALE_STABLE, refetchInterval: 30_000, });
  const [lastRefresh, setLastRefresh] = useState(new Date());

  useEffect(() => {
    if (deployStatus.data) setLastRefresh(new Date());
  }, [deployStatus.data]);

  const handleRefresh = useCallback(() => {
    deployStatus.refetch();
  }, [deployStatus]);

  if (deployStatus.isLoading) {
    return (
      <div className="rounded-xl p-6 text-center" style={{ border: "1px solid rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.02)" }}>
        <div className="text-sm text-muted-foreground">Loading deploy status…</div>
      </div>
    );
  }

  if (deployStatus.error) {
    return null; // Silently skip if not admin
  }

  const ds = deployStatus.data!;
  const pct = Math.round((ds.configuredCount / ds.totalCount) * 100);

  return (
    <div className="space-y-4">
      {/* Mode + Uptime + Progress header */}
      <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="flex items-center justify-between px-4 py-3" style={{ background: "rgba(255,255,255,0.02)" }}>
          <div className="flex items-center gap-2.5">
            <Server className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-semibold text-foreground">Deploy Status</span>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={handleRefresh} className="text-muted-foreground hover:text-foreground" title="Refresh">
              <RefreshCw className={`w-3.5 h-3.5 ${deployStatus.isFetching ? "animate-spin" : ""}`} />
            </button>
            <span className="text-[10px] text-muted-foreground">
              {lastRefresh.toLocaleTimeString()}
            </span>
          </div>
        </div>

        <div className="px-4 pt-3 pb-4 space-y-4">
          {/* Mode + Environment + Uptime badges */}
          <div className="flex flex-wrap gap-2">
            <Badge className="text-[10px] h-5 bg-indigo-500/10 text-indigo-400 border-indigo-500/20">
              {ds.mode === "manus" ? "Manus Hosted" : "Standalone"}
            </Badge>
            <Badge className="text-[10px] h-5 bg-white/5 text-foreground border-white/10">
              {ds.environment}
            </Badge>
            <Badge className="text-[10px] h-5 bg-white/5 text-foreground border-white/10">
              v{ds.version}
            </Badge>
            <Badge className="text-[10px] h-5 bg-white/5 text-foreground border-white/10">
              <Clock className="w-3 h-3 mr-1" />
              {formatUptime(ds.uptime)}
            </Badge>
          </div>

          {/* Progress bar */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs text-muted-foreground">
                Services configured
              </span>
              <span className="text-xs font-medium text-foreground">
                {ds.configuredCount} / {ds.totalCount}
              </span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.06)" }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${pct}%`,
                  background: pct === 100
                    ? "linear-gradient(90deg, #22c55e, #16a34a)"
                    : pct >= 50
                      ? "linear-gradient(90deg, #f59e0b, #d97706)"
                      : "linear-gradient(90deg, #ef4444, #dc2626)",
                }}
              />
            </div>
          </div>

          {/* Service grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {ds.services.map((svc) => (
              <div
                key={svc.key}
                className="rounded-lg p-3 flex items-start gap-2.5"
                style={{
                  background: "rgba(255,255,255,0.02)",
                  border: `1px solid ${svc.status === "configured"
                    ? "rgba(34,197,94,0.15)"
                    : svc.required
                      ? "rgba(239,68,68,0.2)"
                      : "rgba(255,255,255,0.06)"}`,
                }}
              >
                <span className={svc.status === "configured" ? "text-green-400" : svc.required ? "text-red-400" : "text-muted-foreground"}>
                  {SERVICE_ICONS[svc.key] || <Server className="w-4 h-4" />}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-foreground">{svc.name}</span>
                    {svc.required && (
                      <Badge variant="outline" className="text-[9px] h-3.5 px-1 border-amber-500/30 text-amber-400">req</Badge>
                    )}
                  </div>
                  <p className="text-[10px] text-muted-foreground leading-relaxed mt-0.5 truncate" title={svc.detail}>
                    {svc.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Warnings */}
          {ds.warnings.length > 0 && (
            <div className="rounded-lg p-3 space-y-1.5" style={{ background: "rgba(245,158,11,0.06)", border: "1px solid rgba(245,158,11,0.15)" }}>
              <div className="flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-xs font-medium text-amber-400">
                  {ds.warnings.length} warning{ds.warnings.length > 1 ? "s" : ""}
                </span>
              </div>
              {ds.warnings.map((w, i) => (
                <p key={i} className="text-[10px] text-amber-300/80 leading-relaxed pl-5">
                  {w}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Service Probes Panel ────────────────────────────────────────────────── */

function ProbeStatusDot({ status }: { status: string }) {
  const color = status === "healthy" ? "bg-green-400"
    : status === "degraded" ? "bg-amber-400"
    : status === "unreachable" ? "bg-red-400"
    : "bg-zinc-600";
  return <span className={`inline-block w-2 h-2 rounded-full ${color}`} />;
}

function ServiceProbesPanel() {
  const [probing, setProbing] = useState(false);
  const probes = trpc.system.serviceProbes.useQuery(undefined, { staleTime: STALE_STABLE, enabled: false, // manual trigger only
    retry: false, });

  const handleRunProbes = useCallback(async () => {
    setProbing(true);
    try {
      await probes.refetch();
    } finally {
      setProbing(false);
    }
  }, [probes]);

  return (
    <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
      <div className="flex items-center justify-between px-4 py-3" style={{ background: "rgba(255,255,255,0.02)" }}>
        <div className="flex items-center gap-2.5">
          <Zap className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-semibold text-foreground">Active Service Probes</span>
        </div>
        <button
          onClick={handleRunProbes}
          disabled={probing}
          className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${probing ? "animate-spin" : ""}`} />
          {probing ? "Probing…" : "Run Probes"}
        </button>
      </div>

      <div className="px-4 pt-2 pb-4">
        {!probes.data && !probes.error && (
          <p className="text-xs text-muted-foreground py-4 text-center">
            Click "Run Probes" to actively test connectivity and response times for each configured service.
          </p>
        )}

        {probes.error && (
          <div className="flex items-start gap-2 p-3 rounded-lg" style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.15)" }}>
            <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-red-300">Failed to run probes. Admin access required.</p>
          </div>
        )}

        {probes.data && (
          <div className="space-y-3">
            {/* Summary bar */}
            <div className="flex flex-wrap gap-3 text-xs">
              <span className="text-green-400 font-medium">{probes.data.healthyCount} healthy</span>
              {probes.data.degradedCount > 0 && (
                <span className="text-amber-400 font-medium">{probes.data.degradedCount} degraded</span>
              )}
              {probes.data.unreachableCount > 0 && (
                <span className="text-red-400 font-medium">{probes.data.unreachableCount} unreachable</span>
              )}
              <span className="text-muted-foreground">{probes.data.notConfiguredCount} not configured</span>
              <span className="text-muted-foreground ml-auto">Total: {probes.data.totalMs}ms</span>
            </div>

            {/* Probe results table */}
            <div className="rounded-lg overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
              <table className="w-full text-xs">
                <thead>
                  <tr style={{ background: "rgba(255,255,255,0.03)" }}>
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground">Service</th>
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground">Status</th>
                    <th className="text-right px-3 py-2 font-medium text-muted-foreground">Response</th>
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {probes.data.probes.map((p) => (
                    <tr key={p.key} className="border-t border-white/[0.04]">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <span className="text-muted-foreground">
                            {SERVICE_ICONS[p.key] || <Server className="w-3.5 h-3.5" />}
                          </span>
                          <span className="font-medium text-foreground">{p.service}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1.5">
                          <ProbeStatusDot status={p.status} />
                          <span className={`capitalize ${
                            p.status === "healthy" ? "text-green-400"
                            : p.status === "degraded" ? "text-amber-400"
                            : p.status === "unreachable" ? "text-red-400"
                            : "text-zinc-500"
                          }`}>
                            {p.status.replace("_", " ")}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {p.responseMs !== null ? (
                          <span className={p.responseMs < 500 ? "text-green-400" : p.responseMs < 2000 ? "text-amber-400" : "text-red-400"}>
                            {p.responseMs}ms
                          </span>
                        ) : (
                          <span className="text-zinc-600">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground truncate max-w-[200px]" title={p.detail}>
                        {p.detail}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Main Page ───────────────────────────────────────────────────────────── */

export default function DeploymentSettings() {
  const config = trpc.system.deploymentConfig.useQuery(undefined, { staleTime: STALE_STABLE });

  if (config.isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="text-sm text-muted-foreground">Loading deployment configuration…</div>
      </div>
    );
  }

  if (config.error) {
    return (
      <div className="rounded-xl p-6 text-center" style={{ border: "1px solid rgba(239,68,68,0.2)", background: "rgba(239,68,68,0.05)" }}>
        <AlertTriangle className="w-8 h-8 text-red-400 mx-auto mb-2" />
        <p className="text-sm text-red-400">Admin access required to view deployment settings.</p>
      </div>
    );
  }

  const d = config.data!;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "#6366f120", border: "1px solid #6366f140" }}>
          <Settings className="w-5 h-5 text-indigo-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Deployment Settings</h1>
          <p className="text-xs text-muted-foreground">
            Environment status, service configuration, and self-hosting reference.
          </p>
        </div>
      </div>

      {/* Deploy Status Panel — real-time service overview */}
      <DeployStatusPanel />

      {/* Active Service Probes — on-demand connectivity testing */}
      <ServiceProbesPanel />

      {/* App Base URL */}
      <Section
        icon={<Globe className="w-4 h-4" />}
        title="Application URL"
        status={<StatusBadge ok={!!d.appBaseUrl} label={d.appBaseUrl ? d.appBaseUrl : "Not set"} />}
      >
        {d.appBaseUrl && (
          <div className="flex items-center gap-2 mt-2 mb-3">
            <code className="text-xs bg-white/5 px-2 py-1 rounded text-foreground">{d.appBaseUrl}</code>
            <button onClick={() => copyToClipboard(d.appBaseUrl!, "App URL")} className="text-muted-foreground hover:text-foreground">
              <Copy className="w-3.5 h-3.5" />
            </button>
            <a href={d.appBaseUrl} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground">
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
        <EnvRow
          name="APP_BASE_URL"
          value={d.appBaseUrl}
          description="The public URL of your deployment (e.g. https://portal.example.com). Used in email notifications, password reset links, and service request portal links. Must not have a trailing slash."
          required
        />
      </Section>

      {/* Authentication */}
      <Section
        icon={<Shield className="w-4 h-4" />}
        title="Authentication"
        status={
          <div className="flex gap-2">
            {d.localAuthEnabled && <Badge className="text-[10px] h-5 bg-green-500/10 text-green-400 border-green-500/20">Local Auth</Badge>}
            {d.oauthEnabled && <Badge className="text-[10px] h-5 bg-blue-500/10 text-primary border-blue-500/20">OAuth</Badge>}
            {!d.localAuthEnabled && !d.oauthEnabled && <Badge variant="destructive" className="text-[10px] h-5">No auth configured</Badge>}
          </div>
        }
      >
        <EnvRow
          name="LOCAL_AUTH_ENABLED"
          value={d.localAuthEnabled ? "true" : undefined}
          description="Set to true to enable email + password login. Required for self-hosted deployments without SSO/OAuth configured. The first registered user automatically becomes admin."
          required
        />
        <EnvRow
          name="ALLOW_REGISTRATION"
          value={d.allowRegistration ? "true" : "false"}
          description="Set to false to prevent new user registrations after the first admin account is created. Defaults to true."
        />
        <EnvRow
          name="JWT_SECRET"
          description="Secret used to sign session cookies. Must be at least 32 characters. Generate with: openssl rand -hex 32"
          required
        />
      </Section>

      {/* SMTP */}
      <Section
        icon={<Mail className="w-4 h-4" />}
        title="Email / SMTP"
        status={<StatusBadge ok={d.smtpConfigured} />}
      >
        {!d.smtpConfigured && (
          <div className="flex items-start gap-2 mt-2 mb-3 p-3 rounded-lg" style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)" }}>
            <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-amber-300 leading-relaxed">
              SMTP is not configured. Password reset emails and system notifications will fall back to console logging. Configure SMTP for production use.
            </p>
          </div>
        )}
        <EnvRow name="SMTP_HOST" value={d.smtpHost} description="SMTP server hostname (e.g. smtp.gmail.com, smtp.sendgrid.net)." required />
        <EnvRow name="SMTP_PORT" value={String(d.smtpPort)} description="SMTP port. Use 587 for STARTTLS (recommended), 465 for SSL, or 25 for plain." />
        <EnvRow name="SMTP_USER" description="SMTP username / email address used for authentication." required />
        <EnvRow name="SMTP_PASS" description="SMTP password or app-specific password. Never commit this to source control." required />
        <EnvRow name="SMTP_FROM" value={d.smtpFrom} description="The 'From' address shown in outgoing emails (e.g. noreply@example.com). Defaults to SMTP_USER." />
        <EnvRow name="NOTIFY_EMAIL" value={d.notifyEmail} description="Admin email address for system notifications and owner alerts." />
        {d.smtpConfigured && <SmtpTestButton />}
      </Section>

      {/* LLM */}
      <Section
        icon={<Brain className="w-4 h-4" />}
        title="LLM / AI"
        status={
          <div className="flex items-center gap-2">
            <StatusBadge ok={d.llmConfigured} />
            {d.llmConfigured && (
              <Badge className="text-[10px] h-5 bg-purple-500/10 text-purple-400 border-purple-500/20">
                {d.llmProvider === "openai" ? "OpenAI" : "Custom"}
              </Badge>
            )}
          </div>
        }
      >
        {!d.llmConfigured && (
          <div className="flex items-start gap-2 mt-2 mb-3 p-3 rounded-lg" style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)" }}>
            <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-amber-300 leading-relaxed">
              No LLM API key configured. AI features (weekly recap, SOP bot, threat intelligence) will be disabled.
            </p>
          </div>
        )}
        <EnvRow
          name="OPENAI_API_KEY"
          description="OpenAI API key for GPT-4o. Get one at platform.openai.com. Required for AI features (weekly recap, SOP bot, threat intelligence, voice transcription)."
        />
        <EnvRow
          name="OPENAI_API_URL"
          value={d.llmBaseUrl}
          description="Optional: override the OpenAI API base URL. Use this for Azure OpenAI, local Ollama, or other OpenAI-compatible endpoints."
        />
      </Section>

      {/* Database */}
      <Section
        icon={<Database className="w-4 h-4" />}
        title="Database"
        status={<StatusBadge ok={d.databaseConfigured} />}
      >
        <EnvRow
          name="DATABASE_URL"
          description="MySQL/MariaDB connection string. Format: mysql://user:password@host:3306/dbname. TiDB Serverless is also supported."
          required
        />
      </Section>

      {/* Module gating */}
      <Section
        icon={<Layers className="w-4 h-4" />}
        title="Module Gating"
        status={
          <span className="text-xs text-muted-foreground">
            {Object.values(d.modules).filter(Boolean).length} / {Object.keys(d.modules).length} enabled
          </span>
        }
      >
        <p className="text-xs text-muted-foreground mt-2 mb-3 leading-relaxed">
          Set <code className="bg-white/5 px-1 rounded">DISABLE_MODULES</code> to a comma-separated list of module keys to hide them from the sidebar navigation.
          Disabled modules are inaccessible to all users regardless of role.
        </p>
        <EnvRow
          name="DISABLE_MODULES"
          description="Comma-separated list of module keys to disable (e.g. financial_investigations,saas_admin,ai_analysts). Leave empty to enable all modules."
        />
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {Object.entries(d.modules).map(([key, enabled]) => (
            <div key={key} className="flex items-center gap-1.5 text-xs">
              {enabled
                ? <CheckCircle2 className="w-3 h-3 text-green-400 flex-shrink-0" />
                : <XCircle className="w-3 h-3 text-red-400 flex-shrink-0" />}
              <code className="text-muted-foreground">{key}</code>
            </div>
          ))}
        </div>
      </Section>

      {/* Runtime info */}
      <div className="rounded-xl p-4 text-xs" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="flex flex-wrap gap-4">
          <div>
            <span className="text-muted-foreground">Environment: </span>
            <span className="font-medium text-foreground">{d.nodeEnv}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Version: </span>
            <span className="font-medium text-foreground">{d.version}</span>
          </div>
          <div>
            <span className="text-muted-foreground">LLM Provider: </span>
            <span className="font-medium text-foreground">{d.llmProvider}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function SmtpTestButton() {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const testMut = trpc.system.testSmtpEmail.useMutation({
    onSuccess: (res) => {
      setSending(false);
      if (res.ok) toast.success(res.message || "Test email sent!");
      else toast.error(res.error || "Failed to send test email");
    },
    onError: (e) => { setSending(false); toast.error(e.message); },
  });
  return (
    <div className="flex items-center gap-2 mt-3 pt-3" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
      <Mail className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
      <input
        type="email"
        placeholder="test@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="flex-1 bg-transparent border border-white/10 rounded-md px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-emerald-500/50"
      />
      <button
        disabled={!email || sending}
        onClick={() => { setSending(true); testMut.mutate({ recipientEmail: email }); }}
        className="px-3 py-1.5 text-xs font-medium rounded-md bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        {sending ? "Sending…" : "Send Test Email"}
      </button>
    </div>
  );
}
