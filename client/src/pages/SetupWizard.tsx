import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import {
  CheckCircle2, XCircle, ChevronRight, ChevronLeft,
  Database, Shield, Mail, Brain, HardDrive, Map,
  CreditCard, Zap, Rocket, ExternalLink, Copy, AlertTriangle,
  ArrowRight, Server, Settings, Loader2, Wifi, WifiOff, Clock,
  Save, Trash2, Eye, EyeOff, Edit3, Download, Upload, FileText
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { STALE_STABLE } from "../lib/queryConfig";

/* ── Step Definitions ─────────────────────────────────────────────────── */

interface SetupStep {
  key: string;
  title: string;
  icon: React.ReactNode;
  required: boolean;
  description: string;
  envVars: Array<{
    name: string;
    description: string;
    example: string;
    required: boolean;
  }>;
  docs: string;
  testHint: string;
}

const STEPS: SetupStep[] = [
  {
    key: "database",
    title: "Database",
    icon: <Database className="w-5 h-5" />,
    required: true,
    description: "Connect a MySQL or TiDB database. This is required for all features — user accounts, cases, intel feeds, and more.",
    envVars: [
      {
        name: "DATABASE_URL",
        description: "MySQL connection string",
        example: "mysql://user:password@host:3306/triveracore",
        required: true,
      },
    ],
    docs: "After setting DATABASE_URL, run `pnpm db:push` to create all tables.",
    testHint: "The health endpoint at /api/health/db will confirm connectivity.",
  },
  {
    key: "auth",
    title: "Authentication",
    icon: <Shield className="w-5 h-5" />,
    required: true,
    description: "Enable local email/password authentication for standalone deployments. The first registered user automatically becomes the admin.",
    envVars: [
      {
        name: "LOCAL_AUTH_ENABLED",
        description: "Enable email + password login",
        example: "true",
        required: true,
      },
      {
        name: "JWT_SECRET",
        description: "Secret for signing session cookies (min 32 chars)",
        example: "openssl rand -hex 32",
        required: true,
      },
      {
        name: "ALLOW_REGISTRATION",
        description: "Allow new user sign-ups (set false after first admin)",
        example: "true",
        required: false,
      },
    ],
    docs: "Navigate to /login after setting these variables to create your admin account.",
    testHint: "Visit /login — if the page loads with email/password fields, auth is configured.",
  },
  {
    key: "smtp",
    title: "Email / SMTP",
    icon: <Mail className="w-5 h-5" />,
    required: false,
    description: "Configure SMTP for password reset emails, system notifications, and health alerts. Without SMTP, emails fall back to console logging.",
    envVars: [
      { name: "SMTP_HOST", description: "SMTP server hostname", example: "smtp.gmail.com", required: true },
      { name: "SMTP_PORT", description: "SMTP port (587 for TLS)", example: "587", required: false },
      { name: "SMTP_USER", description: "SMTP username / email", example: "noreply@example.com", required: true },
      { name: "SMTP_PASS", description: "SMTP password or app password", example: "xxxx-xxxx-xxxx-xxxx", required: true },
      { name: "SMTP_FROM", description: "From address for outgoing emails", example: "TriveraCore <noreply@example.com>", required: false },
      { name: "NOTIFY_EMAIL", description: "Admin email for system alerts", example: "admin@example.com", required: false },
    ],
    docs: "For Gmail, enable 2FA and create an App Password at myaccount.google.com/apppasswords.",
    testHint: "Use the 'Forgot Password' flow to verify emails are being sent.",
  },
  {
    key: "llm",
    title: "LLM / AI",
    icon: <Brain className="w-5 h-5" />,
    required: false,
    description: "Connect an OpenAI-compatible LLM for AI features: weekly recap generation, SOP bot, threat intelligence analysis, and voice transcription.",
    envVars: [
      { name: "OPENAI_API_KEY", description: "OpenAI API key", example: "sk-...", required: true },
      { name: "OPENAI_API_URL", description: "Custom API base URL (for Azure, Ollama, etc.)", example: "https://api.openai.com/v1", required: false },
    ],
    docs: "Get an API key at platform.openai.com. For local models, point OPENAI_API_URL to your Ollama or vLLM endpoint.",
    testHint: "Try the SOP Bot or Weekly Recap — if AI responds, the connection is working.",
  },
  {
    key: "s3",
    title: "File Storage (S3)",
    icon: <HardDrive className="w-5 h-5" />,
    required: false,
    description: "Connect S3-compatible storage for file uploads, document attachments, and report exports. Works with AWS S3, MinIO, Cloudflare R2, or DigitalOcean Spaces.",
    envVars: [
      { name: "S3_ACCESS_KEY_ID", description: "S3 access key", example: "AKIA...", required: true },
      { name: "S3_SECRET_ACCESS_KEY", description: "S3 secret key", example: "wJalrXUtnFEMI...", required: true },
      { name: "S3_BUCKET_NAME", description: "Bucket name", example: "triveracore-files", required: true },
      { name: "S3_REGION", description: "Bucket region", example: "us-east-1", required: false },
      { name: "S3_ENDPOINT", description: "Custom endpoint (for MinIO, R2)", example: "https://minio.example.com", required: false },
    ],
    docs: "For MinIO: set S3_ENDPOINT to your MinIO URL. The docker-compose.yml includes a pre-configured MinIO instance.",
    testHint: "Upload a file in any case — if it appears in the attachments, S3 is working.",
  },
  {
    key: "maps",
    title: "Google Maps",
    icon: <Map className="w-5 h-5" />,
    required: false,
    description: "Enable the Geo Intel Map and location-based features with a Google Maps API key.",
    envVars: [
      { name: "GOOGLE_MAPS_API_KEY", description: "Google Maps JavaScript API key", example: "AIza...", required: true },
      { name: "VITE_GOOGLE_MAPS_API_KEY", description: "Same key for frontend (prefix with VITE_)", example: "AIza...", required: true },
    ],
    docs: "Create a key at console.cloud.google.com/apis/credentials. Enable Maps JavaScript API and Places API.",
    testHint: "Navigate to the Geo Intel Map page — if the map renders, it's configured.",
  },
  {
    key: "stripe",
    title: "Stripe Payments",
    icon: <CreditCard className="w-5 h-5" />,
    required: false,
    description: "Enable subscription billing and payment processing via Stripe.",
    envVars: [
      { name: "STRIPE_SECRET_KEY", description: "Stripe secret key", example: "sk_test_...", required: true },
      { name: "VITE_STRIPE_PUBLISHABLE_KEY", description: "Stripe publishable key", example: "pk_test_...", required: true },
      { name: "STRIPE_WEBHOOK_SECRET", description: "Webhook signing secret", example: "whsec_...", required: true },
    ],
    docs: "Get keys at dashboard.stripe.com/apikeys. Set up webhooks pointing to /api/stripe/webhook.",
    testHint: "Use test card 4242 4242 4242 4242 to verify the checkout flow.",
  },
  {
    key: "redis",
    title: "Redis Cache",
    icon: <Zap className="w-5 h-5" />,
    required: false,
    description: "Add Redis for session caching, rate limiting, and real-time features. Without Redis, the app uses an in-process LRU cache.",
    envVars: [
      { name: "REDIS_URL", description: "Redis connection string", example: "redis://localhost:6379", required: true },
    ],
    docs: "The docker-compose.yml includes a Redis instance. For production, use a managed Redis service.",
    testHint: "Check the Deploy Status panel — Redis will show as 'configured'.",
  },
];

/* ── Helper ───────────────────────────────────────────────────────────── */

function copyToClipboard(text: string, label: string) {
  navigator.clipboard.writeText(text).then(() => toast.success(`${label} copied`));
}

/* ── Step Card ────────────────────────────────────────────────────────── */

function StepCard({
  step,
  configured,
  isActive,
  onSelect,
  reviewed,
}: {
  step: SetupStep;
  configured: boolean;
  isActive: boolean;
  onSelect: () => void;
  reviewed?: boolean;
}) {
  return (
    <button
      onClick={onSelect}
      className={`w-full text-left rounded-xl p-4 transition-all ${
        isActive
          ? "ring-2 ring-indigo-500/50 bg-indigo-500/5"
          : "hover:bg-white/[0.02]"
      }`}
      style={{ border: `1px solid ${isActive ? "rgba(99,102,241,0.3)" : "rgba(255,255,255,0.06)"}` }}
    >
      <div className="flex items-center gap-3">
        <div
          className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
            configured ? "bg-green-500/10 text-green-400" : step.required ? "bg-red-500/10 text-red-400" : "bg-zinc-500/10 text-zinc-400"
          }`}
        >
          {step.icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-foreground">{step.title}</span>
            {step.required && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-red-500/10 text-red-400 border border-red-500/20">
                Required
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 truncate">{step.description.slice(0, 60)}...</p>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {reviewed && (
            <span className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              Reviewed
            </span>
          )}
          {configured ? (
            <CheckCircle2 className="w-5 h-5 text-green-400" />
          ) : (
            <XCircle className="w-5 h-5 text-zinc-600" />
          )}
        </div>
      </div>
    </button>
  );
}

/* ── Step Detail ──────────────────────────────────────────────────────── */

function StepDetail({ step, configured }: { step: SetupStep; configured: boolean }) {
  const testMutation = trpc.system.testConnection.useMutation();
  const setEnvMutation = trpc.system.setEnvConfig.useMutation();
  const deleteEnvMutation = trpc.system.deleteEnvConfig.useMutation();
  const { data: envData } = trpc.system.getEnvConfig.useQuery(undefined, { staleTime: STALE_STABLE });
  const utils = trpc.useUtils();

  const [testResult, setTestResult] = useState<{
    ok: boolean;
    status: string;
    responseMs: number | null;
    detail: string;
  } | null>(null);

  // Track which env vars are being edited and their draft values
  const [editingVars, setEditingVars] = useState<Record<string, boolean>>({});
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [showValues, setShowValues] = useState<Record<string, boolean>>({});

  const BLOCKED_KEYS = ["JWT_SECRET", "DATABASE_URL", "PII_ENCRYPTION_KEY"];

  const handleTestConnection = async () => {
    setTestResult(null);
    try {
      const result = await testMutation.mutateAsync({ service: step.key as any });
      setTestResult({
        ok: result.ok,
        status: result.status ?? (result.ok ? "healthy" : "unreachable"),
        responseMs: result.responseMs ?? null,
        detail: result.detail ?? "",
      });
      if (result.ok) {
        toast.success(`${step.title}: Connection successful (${result.responseMs}ms)`);
      } else {
        toast.error(`${step.title}: ${result.detail}`);
      }
    } catch (err: any) {
      const errResult = { ok: false, status: "error", responseMs: null, detail: err?.message ?? "Test failed" };
      setTestResult(errResult);
      toast.error(`${step.title}: ${errResult.detail}`);
    }
  };

  const handleSaveEnv = async (key: string) => {
    const value = draftValues[key];
    if (value === undefined || value === "") {
      toast.error("Value cannot be empty");
      return;
    }
    try {
      const result = await setEnvMutation.mutateAsync({ key, value });
      if (result.ok) {
        toast.success(`${key} saved successfully. Takes effect immediately.`);
        setEditingVars(prev => ({ ...prev, [key]: false }));
        utils.system.getEnvConfig.invalidate();
        utils.system.setupStatus.invalidate();
      } else {
        toast.error((result as any).error ?? "Failed to save");
      }
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to save");
    }
  };

  const handleDeleteEnv = async (key: string) => {
    try {
      const result = await deleteEnvMutation.mutateAsync({ key });
      if (result.ok) {
        toast.success(`${key} removed.`);
        setEditingVars(prev => ({ ...prev, [key]: false }));
        setDraftValues(prev => { const n = { ...prev }; delete n[key]; return n; });
        utils.system.getEnvConfig.invalidate();
        utils.system.setupStatus.invalidate();
      } else {
        toast.error((result as any).error ?? "Failed to delete");
      }
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to delete");
    }
  };

  const getSavedValue = (key: string) => envData?.envVars?.[key] ?? "";
  const isBlocked = (key: string) => BLOCKED_KEYS.includes(key);
  const isSensitive = (key: string) =>
    key.includes("SECRET") || key.includes("PASS") || key.includes("KEY") || key.includes("TOKEN");

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center ${
            configured ? "bg-green-500/10 text-green-400" : step.required ? "bg-red-500/10 text-red-400" : "bg-zinc-500/10 text-zinc-400"
          }`}
        >
          {step.icon}
        </div>
        <div className="flex-1">
          <h2 className="text-lg font-bold text-foreground">{step.title}</h2>
          <div className="flex items-center gap-2 mt-0.5">
            {configured ? (
              <span className="text-xs text-green-400 font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Configured
              </span>
            ) : (
              <span className="text-xs text-zinc-400 font-medium flex items-center gap-1">
                <XCircle className="w-3 h-3" /> Not configured
              </span>
            )}
            {step.required && !configured && (
              <span className="text-xs text-red-400 font-medium">— Required for app to function</span>
            )}
          </div>
        </div>
        {/* Test Connection Button */}
        {configured && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleTestConnection}
            disabled={testMutation.isPending}
            className="gap-1.5 flex-shrink-0"
          >
            {testMutation.isPending ? (
              <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Testing...</>
            ) : (
              <><Wifi className="w-3.5 h-3.5" /> Test Connection</>
            )}
          </Button>
        )}
      </div>

      {/* Test Result Banner */}
      {testResult && (
        <div
          className={`flex items-center gap-3 p-3 rounded-lg ${
            testResult.ok ? "bg-green-500/5" : "bg-red-500/5"
          }`}
          style={{ border: `1px solid ${testResult.ok ? "rgba(34,197,94,0.2)" : "rgba(239,68,68,0.2)"}` }}
        >
          {testResult.ok ? (
            <Wifi className="w-4 h-4 text-green-400 flex-shrink-0" />
          ) : (
            <WifiOff className="w-4 h-4 text-red-400 flex-shrink-0" />
          )}
          <div className="flex-1 min-w-0">
            <p className={`text-xs font-semibold ${testResult.ok ? "text-green-400" : "text-red-400"}`}>
              {testResult.ok ? "Connection Successful" : "Connection Failed"}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">{testResult.detail}</p>
          </div>
          {testResult.responseMs !== null && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground flex-shrink-0">
              <Clock className="w-3 h-3" />
              {testResult.responseMs}ms
            </div>
          )}
        </div>
      )}

      {/* Description */}
      <p className="text-sm text-muted-foreground leading-relaxed">{step.description}</p>

      {/* Environment Variables with Editor */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Environment Variables</h3>
          <span className="text-[10px] text-muted-foreground">Changes take effect immediately</span>
        </div>
        <div className="rounded-lg overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
          {step.envVars.map((env, i) => {
            const saved = getSavedValue(env.name);
            const isEditing = editingVars[env.name] ?? false;
            const blocked = isBlocked(env.name);
            const sensitive = isSensitive(env.name);
            const visible = showValues[env.name] ?? false;

            return (
              <div
                key={env.name}
                className={`px-3 py-3 ${i > 0 ? "border-t border-white/[0.04]" : ""}`}
                style={{ background: i % 2 === 0 ? "rgba(255,255,255,0.01)" : "transparent" }}
              >
                {/* Var name + badges */}
                <div className="flex items-center gap-2 mb-1.5">
                  <code className="text-xs font-mono font-semibold text-foreground">{env.name}</code>
                  {env.required && (
                    <span className="text-[9px] px-1 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      required
                    </span>
                  )}
                  {blocked && (
                    <span className="text-[9px] px-1 py-0.5 rounded bg-red-500/10 text-red-400 border border-red-500/20">
                      read-only
                    </span>
                  )}
                  {saved && !isEditing && (
                    <span className="text-[9px] px-1 py-0.5 rounded bg-green-500/10 text-green-400 border border-green-500/20">
                      saved
                    </span>
                  )}
                  <button
                    onClick={() => copyToClipboard(env.name, env.name)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                </div>

                {/* Description */}
                <p className="text-xs text-muted-foreground mb-2">{env.description}</p>

                {/* Editor row */}
                {!blocked && (
                  <div className="flex items-center gap-2">
                    {isEditing ? (
                      <>
                        <div className="flex-1 relative">
                          <Input
                            type={sensitive && !visible ? "password" : "text"}
                            value={draftValues[env.name] ?? saved}
                            onChange={e => setDraftValues(prev => ({ ...prev, [env.name]: e.target.value }))}
                            placeholder={env.example}
                            className="h-8 text-xs font-mono pr-8"
                          />
                          {sensitive && (
                            <button
                              onClick={() => setShowValues(prev => ({ ...prev, [env.name]: !prev[env.name] }))}
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                            >
                              {visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          )}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleSaveEnv(env.name)}
                          disabled={setEnvMutation.isPending}
                          className="h-8 gap-1 text-green-400 border-green-500/30 hover:bg-green-500/10"
                        >
                          {setEnvMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                          Save
                        </Button>
                        {saved && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeleteEnv(env.name)}
                            disabled={deleteEnvMutation.isPending}
                            className="h-8 gap-1 text-red-400 border-red-500/30 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingVars(prev => ({ ...prev, [env.name]: false }))}
                          className="h-8 text-xs"
                        >
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <>
                        {saved ? (
                          <div className="flex-1 flex items-center gap-2">
                            <code className="text-[11px] font-mono text-green-400/80 bg-green-500/5 px-2 py-1 rounded border border-green-500/10">
                              {sensitive && !visible
                                ? `${saved.slice(0, 4)}${"•".repeat(Math.min(saved.length - 4, 20))}`
                                : saved}
                            </code>
                            {sensitive && (
                              <button
                                onClick={() => setShowValues(prev => ({ ...prev, [env.name]: !prev[env.name] }))}
                                className="text-muted-foreground hover:text-foreground"
                              >
                                {visible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="flex-1">
                            <span className="text-[11px] text-zinc-500 italic">Not set</span>
                            <span className="text-[10px] text-zinc-600 ml-2">Example: {env.example}</span>
                          </div>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setDraftValues(prev => ({ ...prev, [env.name]: saved }));
                            setEditingVars(prev => ({ ...prev, [env.name]: true }));
                          }}
                          className="h-7 gap-1 text-xs"
                        >
                          <Edit3 className="w-3 h-3" />
                          {saved ? "Edit" : "Set"}
                        </Button>
                      </>
                    )}
                  </div>
                )}

                {/* Blocked key info */}
                {blocked && (
                  <p className="text-[10px] text-zinc-500 italic mt-1">
                    This variable is managed by the system and cannot be edited here.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Docs hint */}
      <div className="rounded-lg p-3" style={{ background: "rgba(99,102,241,0.05)", border: "1px solid rgba(99,102,241,0.15)" }}>
        <p className="text-xs text-indigo-300 leading-relaxed">
          <strong>Setup tip:</strong> {step.docs}
        </p>
      </div>

      {/* Test hint */}
      <div className="rounded-lg p-3" style={{ background: "rgba(34,197,94,0.05)", border: "1px solid rgba(34,197,94,0.15)" }}>
        <p className="text-xs text-green-300 leading-relaxed">
          <strong>Verify:</strong> {step.testHint}
        </p>
      </div>
    </div>
  );
}

/* ── Main Wizard ──────────────────────────────────────────────────────── */

/* ── Test All Summary Grid ────────────────────────────────────────────── */

interface ProbeResult {
  service: string;
  key: string;
  status: "healthy" | "degraded" | "unreachable" | "not_configured";
  responseMs: number | null;
  detail: string;
}

function TestAllGrid({
  probes,
  totalMs,
  onClose,
}: {
  probes: ProbeResult[];
  totalMs: number;
  onClose: () => void;
}) {
  const statusColor = (s: string) => {
    if (s === "healthy") return "text-green-400 bg-green-500/10";
    if (s === "degraded") return "text-amber-400 bg-amber-500/10";
    if (s === "unreachable") return "text-red-400 bg-red-500/10";
    return "text-zinc-400 bg-zinc-500/10";
  };

  const statusIcon = (s: string) => {
    if (s === "healthy") return <CheckCircle2 className="w-4 h-4" />;
    if (s === "degraded") return <AlertTriangle className="w-4 h-4" />;
    if (s === "unreachable") return <XCircle className="w-4 h-4" />;
    return <XCircle className="w-4 h-4 opacity-40" />;
  };

  const healthy = probes.filter(p => p.status === "healthy").length;
  const degraded = probes.filter(p => p.status === "degraded").length;
  const unreachable = probes.filter(p => p.status === "unreachable").length;
  const notConfigured = probes.filter(p => p.status === "not_configured").length;

  return (
    <div className="space-y-4">
      {/* Summary header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-indigo-500/10 text-indigo-400">
            <Wifi className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground">Connection Test Results</h2>
            <p className="text-xs text-muted-foreground">Completed in {totalMs}ms</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onClose} className="gap-1.5">
          <XCircle className="w-3.5 h-3.5" /> Close
        </Button>
      </div>

      {/* Summary counters */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "Healthy", count: healthy, color: "text-green-400", bg: "bg-green-500/5", border: "rgba(34,197,94,0.2)" },
          { label: "Degraded", count: degraded, color: "text-amber-400", bg: "bg-amber-500/5", border: "rgba(245,158,11,0.2)" },
          { label: "Unreachable", count: unreachable, color: "text-red-400", bg: "bg-red-500/5", border: "rgba(239,68,68,0.2)" },
          { label: "Not Configured", count: notConfigured, color: "text-zinc-400", bg: "bg-zinc-500/5", border: "rgba(161,161,170,0.15)" },
        ].map(item => (
          <div
            key={item.label}
            className={`rounded-lg p-3 text-center ${item.bg}`}
            style={{ border: `1px solid ${item.border}` }}
          >
            <p className={`text-xl font-bold ${item.color}`}>{item.count}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">{item.label}</p>
          </div>
        ))}
      </div>

      {/* Probe grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {probes.map(probe => (
          <div
            key={probe.key}
            className="flex items-center gap-3 p-3 rounded-lg"
            style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}
          >
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${statusColor(probe.status)}`}>
              {statusIcon(probe.status)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground">{probe.service}</p>
              <p className="text-[11px] text-muted-foreground truncate">{probe.detail}</p>
            </div>
            {probe.responseMs !== null && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground flex-shrink-0">
                <Clock className="w-3 h-3" />
                {probe.responseMs}ms
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Main Wizard ──────────────────────────────────────────────────────── */

export default function SetupWizard() {
  const { data, isLoading, error } = trpc.system.setupStatus.useQuery(undefined, { staleTime: STALE_STABLE });
  const { user, loading: authLoading, isAuthenticated } = useAuth();
  const [activeStep, setActiveStep] = useState(0);

  // Step progress tracking
  const userId = user?.id;
  const { data: stepProgressData } = trpc.system.getStepProgress.useQuery(
    { userId: userId! }, { staleTime: STALE_STABLE, enabled: !!userId });
  const markStepMutation = trpc.system.markStepReviewed.useMutation();
  const markedRef = useRef<Set<string>>(new Set());

  // Auto-mark step as reviewed after 3 seconds on a step
  useEffect(() => {
    if (!userId) return;
    const stepKey = STEPS[activeStep]?.key;
    if (!stepKey || markedRef.current.has(stepKey)) return;
    if (stepProgressData?.steps?.[stepKey]) {
      markedRef.current.add(stepKey);
      return;
    }
    const timer = setTimeout(() => {
      markedRef.current.add(stepKey);
      markStepMutation.mutate({ userId, stepKey, reviewed: true });
    }, 3000);
    return () => clearTimeout(timer);
  }, [activeStep, userId, stepProgressData, markStepMutation]);
  const testAllMutation = trpc.system.testAllConnections.useMutation();
  const [testAllResults, setTestAllResults] = useState<{
    probes: ProbeResult[];
    totalMs: number;
  } | null>(null);

  const handleTestAll = useCallback(async () => {
    setTestAllResults(null);
    try {
      const result = await testAllMutation.mutateAsync();
      setTestAllResults({ probes: result.probes, totalMs: result.totalMs });
      const healthy = result.probes.filter((p: ProbeResult) => p.status === "healthy").length;
      toast.success(`Test complete: ${healthy}/${result.probes.length} services healthy (${result.totalMs}ms)`);
    } catch (err: any) {
      toast.error(`Test All failed: ${err?.message ?? "Unknown error"}`);
    }
  }, [testAllMutation]);

  const completeSetupMutation = trpc.system.completeSetup.useMutation();
  const importEnvMutation = trpc.system.importEnvConfig.useMutation();
  const utils = trpc.useUtils();

  const handleExportConfig = useCallback(async () => {
    try {
      const result = await utils.system.exportEnvConfig.fetch();
      if (!result.ok || !result.content) {
        toast.error("No configuration to export");
        return;
      }
      const blob = new Blob([result.content], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `triveracore-config-${new Date().toISOString().slice(0, 10)}.env`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Exported ${result.count} environment variable${result.count !== 1 ? "s" : ""}`);
    } catch (err: any) {
      toast.error(err?.message ?? "Export failed");
    }
  }, [utils]);

  const handleImportConfig = useCallback(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".env,.txt";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        const content = await file.text();
        const result = await importEnvMutation.mutateAsync({ content });
        if (result.ok) {
          toast.success(`Imported ${result.imported} variable${result.imported !== 1 ? "s" : ""}${result.skipped ? ` (${result.skipped} skipped)` : ""}`);
          if (result.errors && result.errors.length > 0) {
            toast.error(`Errors: ${result.errors.join(", ")}`);
          }
          utils.system.getEnvConfig.invalidate();
          utils.system.setupStatus.invalidate();

          // Auto-run Test All Connections after import
          if (result.imported > 0) {
            toast.info("Running connection tests on imported configuration...");
            try {
              const testResult = await testAllMutation.mutateAsync();
              setTestAllResults({ probes: testResult.probes, totalMs: testResult.totalMs });
              const healthy = testResult.probes.filter((p: ProbeResult) => p.status === "healthy").length;
              const failed = testResult.probes.filter((p: ProbeResult) => p.status === "unreachable").length;
              if (failed > 0) {
                toast.warning(`Import complete. ${healthy}/${testResult.probes.length} services healthy, ${failed} unreachable. Review results below.`);
              } else {
                toast.success(`Import complete. ${healthy}/${testResult.probes.length} services healthy (${testResult.totalMs}ms)`);
              }
            } catch {
              toast.error("Import succeeded but connection tests failed to run.");
            }
          }
        }
      } catch (err: any) {
        toast.error(err?.message ?? "Import failed");
      }
    };
    input.click();
  }, [importEnvMutation, utils, testAllMutation, setTestAllResults]);

  const handleCompleteSetup = useCallback(async () => {
    try {
      await completeSetupMutation.mutateAsync();
      toast.success("Setup marked as complete. The wizard redirect is now disabled.");
      utils.system.setupStatus.invalidate();
    } catch (err: any) {
      toast.error(`Failed to save: ${err?.message ?? "Unknown error"}`);
    }
  }, [completeSetupMutation, utils]);

  const progress = useMemo(() => {
    if (!data) return { configured: 0, total: 8, percent: 0 };
    return {
      configured: data.configuredCount,
      total: data.totalCount,
      percent: Math.round((data.configuredCount / data.totalCount) * 100),
    };
  }, [data]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Server className="w-8 h-8 text-muted-foreground animate-pulse" />
          <p className="text-sm text-muted-foreground">Checking environment...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="max-w-md text-center space-y-3">
          <AlertTriangle className="w-10 h-10 text-red-400 mx-auto" />
          <h1 className="text-xl font-bold text-foreground">Setup Check Failed</h1>
          <p className="text-sm text-muted-foreground">
            Could not connect to the server. Make sure DATABASE_URL is set and the server is running.
          </p>
          <code className="text-xs text-red-300 block">{error.message}</code>
        </div>
      </div>
    );
  }

  // Access control: after first user exists, only admins can access /setup
  const hasUsers = data && !data.isFirstRun;
  if (hasUsers && !authLoading && !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="max-w-md text-center space-y-4">
          <Shield className="w-12 h-12 text-amber-400 mx-auto" />
          <h1 className="text-xl font-bold text-foreground">Authentication Required</h1>
          <p className="text-sm text-muted-foreground">
            The setup wizard is restricted to administrators. Please log in to continue.
          </p>
          <a
            href={getLoginUrl() ?? "/login"}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 transition-colors"
          >
            <Shield className="w-4 h-4" /> Log In
          </a>
        </div>
      </div>
    );
  }

  if (hasUsers && isAuthenticated && user?.role !== "admin") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="max-w-md text-center space-y-4">
          <Shield className="w-12 h-12 text-red-400 mx-auto" />
          <h1 className="text-xl font-bold text-foreground">Admin Access Only</h1>
          <p className="text-sm text-muted-foreground">
            The setup wizard is restricted to administrators. Your current role (<code className="text-xs bg-white/5 px-1.5 py-0.5 rounded">{user?.role ?? "user"}</code>) does not have permission.
          </p>
          <a
            href="/hub"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-zinc-700 text-white text-sm font-medium hover:bg-zinc-600 transition-colors"
          >
            <ArrowRight className="w-4 h-4" /> Go to Dashboard
          </a>
        </div>
      </div>
    );
  }

  const currentStep = STEPS[activeStep];
  const isConfigured = (key: string) => data?.services?.[key as keyof typeof data.services] ?? false;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <Rocket className="w-3.5 h-3.5" />
            {data?.mode === "standalone" ? "Standalone Deployment" : "Manus Platform"}
          </div>
          <h1 className="text-2xl font-bold">TriveraCore Setup Wizard</h1>
          <p className="text-sm text-muted-foreground max-w-lg mx-auto">
            {data?.isFirstRun
              ? "Welcome! Configure your services below to get TriveraCore running. Required services must be set up first."
              : `${data?.userCount} user${(data?.userCount ?? 0) !== 1 ? "s" : ""} registered. Review and update your service configuration below.`}
          </p>
        </div>

        {/* Progress bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">
              {progress.configured} of {progress.total} services configured
            </span>
            <span className="font-semibold text-foreground">{progress.percent}%</span>
          </div>
          <div className="h-2 rounded-full bg-white/5 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${progress.percent}%`,
                background: progress.percent === 100
                  ? "linear-gradient(90deg, #22c55e, #16a34a)"
                  : progress.percent >= 50
                    ? "linear-gradient(90deg, #6366f1, #818cf8)"
                    : "linear-gradient(90deg, #f59e0b, #fbbf24)",
              }}
            />
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleTestAll}
            disabled={testAllMutation.isPending}
            className="gap-1.5"
          >
            {testAllMutation.isPending ? (
              <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Testing All Services...</>
            ) : (
              <><Wifi className="w-3.5 h-3.5" /> Test All Connections</>
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportConfig}
            className="gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export .env
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleImportConfig}
            disabled={importEnvMutation.isPending}
            className="gap-1.5"
          >
            {importEnvMutation.isPending ? (
              <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Importing...</>
            ) : (
              <><Upload className="w-3.5 h-3.5" /> Import .env</>
            )}
          </Button>
        </div>

        {/* Test All Results Grid */}
        {testAllResults && (
          <div
            className="rounded-xl p-6"
            style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}
          >
            <TestAllGrid
              probes={testAllResults.probes}
              totalMs={testAllResults.totalMs}
              onClose={() => setTestAllResults(null)}
            />
          </div>
        )}

        {/* Ready status */}
        {data?.requiredOk ? (
          <div className="flex items-center gap-3 p-4 rounded-xl" style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.2)" }}>
            <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-green-400">Ready to use</p>
              <p className="text-xs text-green-300/70">
                All required services are configured. {data.isFirstRun ? "Navigate to /login to create your admin account." : "Optional services can be added anytime."}
              </p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              {!data.setupCompleted && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCompleteSetup}
                  disabled={completeSetupMutation.isPending}
                  className="gap-1.5 text-green-400 border-green-500/30 hover:bg-green-500/10"
                >
                  {completeSetupMutation.isPending ? (
                    <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...</>
                  ) : (
                    <><CheckCircle2 className="w-3.5 h-3.5" /> Mark Setup Complete</>
                  )}
                </Button>
              )}
              {data.setupCompleted && (
                <span className="text-[10px] font-medium px-2 py-1 rounded bg-green-500/10 text-green-400 border border-green-500/20">
                  Setup Completed
                </span>
              )}
              <a
                href={data.isFirstRun ? "/login" : "/hub"}
                className="inline-flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-lg bg-green-500/10 text-green-400 hover:bg-green-500/20 transition-colors"
              >
                {data.isFirstRun ? "Create Admin Account" : "Go to Dashboard"}
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 p-4 rounded-xl" style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.2)" }}>
            <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-red-400">Required services missing</p>
              <p className="text-xs text-red-300/70">
                Configure Database and Authentication below before using TriveraCore.
              </p>
            </div>
          </div>
        )}

        {/* Two-column layout: step list + detail */}
        <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6">
          {/* Step list */}
          <div className="space-y-2">
            {STEPS.map((step, idx) => (
              <StepCard
                key={step.key}
                step={step}
                configured={isConfigured(step.key)}
                isActive={idx === activeStep}
                onSelect={() => setActiveStep(idx)}
                reviewed={stepProgressData?.steps?.[step.key] || markedRef.current.has(step.key)}
              />
            ))}
          </div>

          {/* Step detail */}
          <div
            className="rounded-xl p-6"
            style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}
          >
            <StepDetail step={currentStep} configured={isConfigured(currentStep.key)} />

            {/* Navigation */}
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-white/[0.06]">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveStep(Math.max(0, activeStep - 1))}
                disabled={activeStep === 0}
                className="gap-1.5"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Previous
              </Button>
              <span className="text-xs text-muted-foreground">
                Step {activeStep + 1} of {STEPS.length}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveStep(Math.min(STEPS.length - 1, activeStep + 1))}
                disabled={activeStep === STEPS.length - 1}
                className="gap-1.5"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>

        {/* Footer links */}
        <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground pt-4">
          <a href="/deployment-settings" className="hover:text-foreground flex items-center gap-1">
            <Settings className="w-3 h-3" /> Deployment Settings
            <ExternalLink className="w-3 h-3" />
          </a>
          <span className="text-zinc-700">|</span>
          <a href="/login" className="hover:text-foreground flex items-center gap-1">
            <Shield className="w-3 h-3" /> Login
          </a>
          <span className="text-zinc-700">|</span>
          <a href="/hub" className="hover:text-foreground flex items-center gap-1">
            <Rocket className="w-3 h-3" /> Dashboard
          </a>
        </div>
      </div>
    </div>
  );
}
