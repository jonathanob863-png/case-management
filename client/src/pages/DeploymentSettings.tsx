import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2, XCircle, AlertTriangle, Copy, ExternalLink,
  Globe, Mail, Brain, Database, Shield, Layers, Settings
} from "lucide-react";
import { toast } from "sonner";

function copyToClipboard(text: string, label: string) {
  navigator.clipboard.writeText(text).then(() => toast.success(`${label} copied`));
}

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
          <code className="text-xs font-mono text-blue-300">{name}</code>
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

export default function DeploymentSettings() {
  const config = trpc.system.deploymentConfig.useQuery();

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
            Self-hosting configuration — set these environment variables in your <code className="text-xs bg-white/5 px-1 rounded">.env</code> file or deployment platform.
          </p>
        </div>
      </div>

      {/* Status overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Auth", ok: d.localAuthEnabled || d.oauthEnabled, icon: <Shield className="w-4 h-4" /> },
          { label: "Email / SMTP", ok: d.smtpConfigured, icon: <Mail className="w-4 h-4" /> },
          { label: "LLM", ok: d.llmConfigured, icon: <Brain className="w-4 h-4" /> },
          { label: "Database", ok: d.databaseConfigured, icon: <Database className="w-4 h-4" /> },
        ].map(item => (
          <div key={item.label} className="rounded-xl p-3 flex items-center gap-2.5" style={{ background: "rgba(255,255,255,0.02)", border: `1px solid ${item.ok ? "rgba(34,197,94,0.2)" : "rgba(239,68,68,0.2)"}` }}>
            <span className={item.ok ? "text-green-400" : "text-red-400"}>{item.icon}</span>
            <div>
              <div className="text-xs font-medium text-foreground">{item.label}</div>
              <div className={`text-xs ${item.ok ? "text-green-400" : "text-red-400"}`}>{item.ok ? "OK" : "Missing"}</div>
            </div>
          </div>
        ))}
      </div>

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
            {d.oauthEnabled && <Badge className="text-[10px] h-5 bg-blue-500/10 text-blue-400 border-blue-500/20">OAuth</Badge>}
            {!d.localAuthEnabled && !d.oauthEnabled && <Badge variant="destructive" className="text-[10px] h-5">No auth configured</Badge>}
          </div>
        }
      >
        <EnvRow
          name="LOCAL_AUTH_ENABLED"
          value={d.localAuthEnabled ? "true" : undefined}
          description="Set to true to enable email + password login. Required for self-hosted deployments without Manus OAuth. The first registered user automatically becomes admin."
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
                {d.llmProvider === "openai" ? "OpenAI" : d.llmProvider === "manus-forge" ? "Manus Forge" : "Custom"}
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
          description="OpenAI API key for GPT-4o. Get one at platform.openai.com. When set, the app uses OpenAI directly instead of Manus Forge."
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
