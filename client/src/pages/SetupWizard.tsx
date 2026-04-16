import { trpc } from "@/lib/trpc";
import { useState, useMemo } from "react";
import {
  CheckCircle2, XCircle, ChevronRight, ChevronLeft,
  Database, Shield, Mail, Brain, HardDrive, Map,
  CreditCard, Zap, Rocket, ExternalLink, Copy, AlertTriangle,
  ArrowRight, Server, Settings, Loader2, Wifi, WifiOff, Clock
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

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
}: {
  step: SetupStep;
  configured: boolean;
  isActive: boolean;
  onSelect: () => void;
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
        <div className="flex-shrink-0">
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
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    status: string;
    responseMs: number | null;
    detail: string;
  } | null>(null);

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
            testResult.ok
              ? "bg-green-500/5"
              : "bg-red-500/5"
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

      {/* Environment Variables */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Environment Variables</h3>
        <div className="rounded-lg overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
          {step.envVars.map((env, i) => (
            <div
              key={env.name}
              className={`flex items-start gap-3 px-3 py-2.5 ${i > 0 ? "border-t border-white/[0.04]" : ""}`}
              style={{ background: i % 2 === 0 ? "rgba(255,255,255,0.01)" : "transparent" }}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <code className="text-xs font-mono font-semibold text-foreground">{env.name}</code>
                  {env.required && (
                    <span className="text-[9px] px-1 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      required
                    </span>
                  )}
                  <button
                    onClick={() => copyToClipboard(env.name, env.name)}
                    className="text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{env.description}</p>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="text-[10px] text-zinc-500">Example:</span>
                  <code className="text-[10px] text-zinc-400 bg-white/5 px-1.5 py-0.5 rounded font-mono">{env.example}</code>
                  <button onClick={() => copyToClipboard(env.example, "Example")} className="text-zinc-600 hover:text-zinc-400">
                    <Copy className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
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

export default function SetupWizard() {
  const { data, isLoading, error } = trpc.system.setupStatus.useQuery();
  const [activeStep, setActiveStep] = useState(0);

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
            <a
              href={data.isFirstRun ? "/login" : "/hub"}
              className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-lg bg-green-500/10 text-green-400 hover:bg-green-500/20 transition-colors"
            >
              {data.isFirstRun ? "Create Admin Account" : "Go to Dashboard"}
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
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
