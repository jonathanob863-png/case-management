import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import {
  BookOpen,
  Search,
  Loader2,
  Plus,
  Download,
  Play,
  ChevronDown,
  ChevronUp,
  Shield,
  AlertTriangle,
  User,
  Monitor,
  Globe,
  Key,
  Fingerprint,
  Crosshair,
  Eye,
  Zap,
  CheckCircle2,
  Clock,
  ArrowRight,
  ArrowLeft,
  Layers,
  Brain,
  FileText,
  Target,
  Activity,
  BarChart2,
  XCircle,
  RefreshCw,
  ShieldAlert,
  Network,
  DollarSign,
  Scale,
  Truck,
  Lock,
  Sparkles,
} from "lucide-react";
import { STALE_STATIC } from "../lib/queryConfig";

// ── Old library category config ──────────────────────────────────────
const CATEGORY_CONFIG: Record<
  string,
  { label: string; icon: any; color: string; description: string }
> = {
  incident: {
    label: "Incident Triage",
    icon: AlertTriangle,
    color: "#ef4444",
    description: "Initial incident response and classification",
  },
  user: {
    label: "User Investigation",
    icon: User,
    color: "#3b82f6",
    description: "Compromised or suspicious user account analysis",
  },
  device: {
    label: "Device Investigation",
    icon: Monitor,
    color: "#10b981",
    description: "Endpoint forensics and malware analysis",
  },
  ioc: {
    label: "IoC Analysis",
    icon: Crosshair,
    color: "#f59e0b",
    description: "Indicator of compromise deep-dive",
  },
  identity: {
    label: "Identity & Auth",
    icon: Key,
    color: "#8b5cf6",
    description: "Authentication forensics and identity posture",
  },
  exposure: {
    label: "Exposure Analysis",
    icon: Globe,
    color: "#ec4899",
    description: "Attack surface and vulnerability assessment",
  },
  honeypot: {
    label: "Honeypot Analysis",
    icon: Eye,
    color: "#06b6d4",
    description: "Deception technology and honeypot investigation",
  },
  scope_drift: {
    label: "Scope Drift",
    icon: Layers,
    color: "#f97316",
    description: "Detect lateral movement and scope expansion",
  },
  email: {
    label: "Email Threats",
    icon: Shield,
    color: "#6366f1",
    description: "Phishing, BEC, and email-based attacks",
  },
  custom: {
    label: "Custom",
    icon: BookOpen,
    color: "#6b7280",
    description: "Custom investigation workflows",
  },
};

const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-red-600 text-white",
  high: "bg-orange-500 text-white",
  medium: "bg-yellow-500 text-black",
  low: "bg-blue-500 text-white",
};

// ── AI-Guided template icon mapping ──────────────────────────────────
const TEMPLATE_ICONS: Record<string, any> = {
  ShieldAlert,
  Shield,
  User,
  DollarSign,
  Scale,
  Lock,
  Network,
  Truck,
  Target,
  Globe,
  Brain,
  Activity,
  Eye,
  Crosshair,
  AlertTriangle,
  Zap,
};

const DIFFICULTY_COLORS: Record<string, string> = {
  beginner: "bg-green-500/20 text-green-400 border-green-500/30",
  intermediate: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  advanced: "bg-red-500/20 text-red-400 border-red-500/30",
};

// ═══════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════
export default function InvestigationPlaybooks() {
  const [activeTab, setActiveTab] = useState("guided");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <BookOpen className="h-6 w-6 text-purple-500" />
          Investigation Playbooks
        </h1>
        <p className="text-muted-foreground mt-1">
          AI-guided methodology playbooks with OSINT auto-enrichment, plus a
          library of security investigation workflows.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="guided" className="gap-1.5">
            <Brain className="h-4 w-4" /> AI-Guided Sessions
          </TabsTrigger>
          <TabsTrigger value="library" className="gap-1.5">
            <BookOpen className="h-4 w-4" /> Playbook Library
          </TabsTrigger>
        </TabsList>

        <TabsContent value="guided" className="mt-4">
          <GuidedSessionsTab />
        </TabsContent>

        <TabsContent value="library" className="mt-4">
          <PlaybookLibraryTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// AI-GUIDED SESSIONS TAB
// ═══════════════════════════════════════════════════════════════════════
function GuidedSessionsTab() {
  const [view, setView] = useState<
    "templates" | "session" | "sessions-list"
  >("templates");
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);

  if (view === "session" && activeSessionId) {
    return (
      <SessionWorkflow
        sessionId={activeSessionId}
        onBack={() => {
          setView("templates");
          setActiveSessionId(null);
        }}
      />
    );
  }

  if (view === "sessions-list") {
    return (
      <SessionsList
        onOpenSession={(id) => {
          setActiveSessionId(id);
          setView("session");
        }}
        onBack={() => setView("templates")}
      />
    );
  }

  return (
    <TemplateGallery
      onStartSession={(id) => {
        setActiveSessionId(id);
        setView("session");
      }}
      onViewSessions={() => setView("sessions-list")}
    />
  );
}

// ── Template Gallery ─────────────────────────────────────────────────
function TemplateGallery({
  onStartSession,
  onViewSessions,
}: {
  onStartSession: (sessionId: number) => void;
  onViewSessions: () => void;
}) {
  const [search, setSearch] = useState("");
  const [showStart, setShowStart] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(
    null
  );
  const [title, setTitle] = useState("");
  const [targetSubject, setTargetSubject] = useState("");
  const [metadata, setMetadata] = useState({
    domain: "",
    email: "",
    ip: "",
    country: "",
  });

  const { data: templates, isLoading } =
    trpc.playbooks.listTemplates.useQuery(undefined, { staleTime: STALE_STATIC });
  const statsQ = trpc.playbooks.getStats.useQuery(undefined, { staleTime: STALE_STATIC });
  const startMut = trpc.playbooks.startSession.useMutation({
    onSuccess: (d) => {
      toast.success(`Session started with ${d.totalSteps} steps`);
      setShowStart(false);
      onStartSession(d.sessionId);
    },
    onError: (e) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    if (!templates) return [];
    if (!search) return templates;
    const q = search.toLowerCase();
    return templates.filter(
      (t: any) =>
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.tags as string[])?.some((tag: string) =>
          tag.toLowerCase().includes(q)
        )
    );
  }, [templates, search]);

  const stats = statsQ.data;

  return (
    <div className="space-y-6">
      {/* Stats bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-card border rounded-lg p-4">
          <div className="text-xs text-muted-foreground uppercase tracking-wide">
            Total Sessions
          </div>
          <div className="text-2xl font-bold mt-1">{stats?.total ?? 0}</div>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <div className="text-xs text-muted-foreground uppercase tracking-wide">
            In Progress
          </div>
          <div className="text-2xl font-bold mt-1 text-blue-400">
            {stats?.inProgress ?? 0}
          </div>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <div className="text-xs text-muted-foreground uppercase tracking-wide">
            Completed
          </div>
          <div className="text-2xl font-bold mt-1 text-green-400">
            {stats?.completed ?? 0}
          </div>
        </div>
        <div className="bg-card border rounded-lg p-4">
          <div className="text-xs text-muted-foreground uppercase tracking-wide">
            Templates
          </div>
          <div className="text-2xl font-bold mt-1 text-purple-400">
            {templates?.length ?? 0}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search methodology templates..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button variant="outline" size="sm" onClick={onViewSessions}>
          <Activity className="h-4 w-4 mr-1" /> My Sessions
        </Button>
      </div>

      {/* Template cards */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Brain className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p className="text-lg font-medium">No templates found</p>
          <p className="text-sm mt-1">
            Templates are seeded automatically on first load.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((tpl: any) => {
            const IconComp =
              TEMPLATE_ICONS[tpl.icon] || TEMPLATE_ICONS.Shield;
            const steps = (tpl.steps as any[]) || [];
            return (
              <div
                key={tpl.id}
                className="bg-card border rounded-lg p-5 hover:border-purple-500/50 transition-all group cursor-pointer"
                onClick={() => {
                  setSelectedTemplateId(tpl.id);
                  setTitle(`${tpl.name} — `);
                  setShowStart(true);
                }}
              >
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-lg bg-purple-500/10 group-hover:bg-purple-500/20 transition-colors">
                    <IconComp className="h-5 w-5 text-purple-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-sm leading-tight">
                      {tpl.name}
                    </h3>
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${
                          DIFFICULTY_COLORS[tpl.difficulty] || ""
                        }`}
                      >
                        {tpl.difficulty}
                      </Badge>
                      <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                        <Clock className="h-3 w-3" /> ~{tpl.estimatedMinutes}{" "}
                        min
                      </span>
                      <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                        <Layers className="h-3 w-3" /> {steps.length} steps
                      </span>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-3 line-clamp-2">
                  {tpl.description}
                </p>
                <div className="flex gap-1 mt-3 flex-wrap">
                  {((tpl.tags as string[]) || []).slice(0, 4).map((tag: string) => (
                    <Badge
                      key={tag}
                      variant="outline"
                      className="text-[10px]"
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
                <div className="mt-4 flex items-center gap-2 text-xs text-purple-400 font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                  <Play className="h-3.5 w-3.5" /> Start Investigation
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Start session dialog */}
      <Dialog open={showStart} onOpenChange={setShowStart}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Play className="h-5 w-5 text-purple-500" /> Start AI-Guided
              Investigation
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Session Title *</label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., STRIDE Assessment — Acme Corp Portal"
              />
            </div>
            <div>
              <label className="text-sm font-medium">
                Target Subject / Entity
              </label>
              <Input
                value={targetSubject}
                onChange={(e) => setTargetSubject(e.target.value)}
                placeholder="e.g., acme-corp.com, John Doe, 192.168.1.1"
              />
              <p className="text-xs text-muted-foreground mt-1">
                The AI will tailor guidance and auto-enrichment to this target.
              </p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">
                Enrichment Metadata (optional)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  placeholder="Domain"
                  value={metadata.domain}
                  onChange={(e) =>
                    setMetadata((m) => ({ ...m, domain: e.target.value }))
                  }
                />
                <Input
                  placeholder="Email"
                  value={metadata.email}
                  onChange={(e) =>
                    setMetadata((m) => ({ ...m, email: e.target.value }))
                  }
                />
                <Input
                  placeholder="IP Address"
                  value={metadata.ip}
                  onChange={(e) =>
                    setMetadata((m) => ({ ...m, ip: e.target.value }))
                  }
                />
                <Input
                  placeholder="Country Code"
                  value={metadata.country}
                  onChange={(e) =>
                    setMetadata((m) => ({ ...m, country: e.target.value }))
                  }
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowStart(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!selectedTemplateId || !title.trim()) return;
                const meta: Record<string, string> = {};
                if (metadata.domain) meta.domain = metadata.domain;
                if (metadata.email) meta.email = metadata.email;
                if (metadata.ip) meta.ip = metadata.ip;
                if (metadata.country) meta.country = metadata.country;
                startMut.mutate({
                  templateId: selectedTemplateId,
                  title: title.trim(),
                  targetSubject: targetSubject || undefined,
                  metadata: Object.keys(meta).length > 0 ? meta : undefined,
                });
              }}
              disabled={!title.trim() || startMut.isPending}
            >
              {startMut.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : (
                <Play className="h-4 w-4 mr-1" />
              )}
              Begin Investigation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Sessions List ────────────────────────────────────────────────────
function SessionsList({
  onOpenSession,
  onBack,
}: {
  onOpenSession: (id: number) => void;
  onBack: () => void;
}) {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const { data: sessions, isLoading } = trpc.playbooks.listSessions.useQuery({
    status:
      statusFilter !== "all"
        ? (statusFilter as "in_progress" | "completed" | "abandoned")
        : undefined,
    limit: 50,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Back to Templates
        </Button>
        <h2 className="text-lg font-semibold">My Investigation Sessions</h2>
        <div className="ml-auto">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sessions</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="abandoned">Abandoned</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : !sessions?.length ? (
        <div className="text-center py-12 text-muted-foreground">
          <Activity className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p className="text-lg font-medium">No sessions found</p>
          <p className="text-sm mt-1">
            Start an investigation from the templates gallery.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {sessions.map((s: any) => {
            const statusColor =
              s.status === "completed"
                ? "text-green-400"
                : s.status === "in_progress"
                ? "text-blue-400"
                : "text-muted-foreground";
            return (
              <div
                key={s.id}
                className="bg-card border rounded-lg p-4 hover:border-purple-500/30 transition-colors cursor-pointer"
                onClick={() => onOpenSession(s.id)}
              >
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium">{s.title}</div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      {s.targetSubject && (
                        <span className="flex items-center gap-1">
                          <Target className="h-3 w-3" /> {s.targetSubject}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />{" "}
                        {new Date(s.startedAt).toLocaleDateString()}
                      </span>
                      <span className={`font-medium ${statusColor}`}>
                        {s.status === "in_progress"
                          ? `Step ${(s.currentStepIndex ?? 0) + 1}`
                          : s.status}
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Session Workflow ──────────────────────────────────────────────────
function SessionWorkflow({
  sessionId,
  onBack,
}: {
  sessionId: number;
  onBack: () => void;
}) {
  const utils = trpc.useUtils();
  const { data, isLoading, refetch } = trpc.playbooks.getSession.useQuery({
    sessionId,
  });

  const guidanceMut = trpc.playbooks.getStepGuidance.useMutation({
    onSuccess: () => refetch(),
    onError: (e) => toast.error(e.message),
  });

  const enrichMut = trpc.playbooks.enrichStep.useMutation({
    onSuccess: (d) => {
      if (d.error) toast.error(d.error);
      else toast.success("Enrichment data received");
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const completeMut = trpc.playbooks.completeStep.useMutation({
    onSuccess: (d) => {
      if (d.completed) toast.success("Investigation complete!");
      else toast.success(`Advanced to step ${(d.nextStepIndex ?? 0) + 1}`);
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const abandonMut = trpc.playbooks.abandonSession.useMutation({
    onSuccess: () => {
      toast.info("Session abandoned");
      onBack();
    },
    onError: (e) => toast.error(e.message),
  });

  const reportMut = trpc.playbooks.generateReport.useMutation({
    onSuccess: () => {
      toast.success("Report generated");
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const [userNotes, setUserNotes] = useState("");
  const [expandedStep, setExpandedStep] = useState<number | null>(null);

  if (isLoading || !data) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const { session, template, stepResults } = data as any;
  const steps = (template?.steps as any[]) || [];
  const currentIdx = session.currentStepIndex ?? 0;
  const isCompleted = session.status === "completed";
  const isAbandoned = session.status === "abandoned";
  const findings = (session.findings as Record<string, any>) || {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-bold">{session.title}</h2>
          <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground flex-wrap">
            {session.targetSubject && (
              <span className="flex items-center gap-1">
                <Target className="h-3.5 w-3.5" /> {session.targetSubject}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />{" "}
              {new Date(session.startedAt!).toLocaleString()}
            </span>
            <Badge
              variant="outline"
              className={
                isCompleted
                  ? "text-green-400 border-green-500/30"
                  : isAbandoned
                  ? "text-muted-foreground"
                  : "text-blue-400 border-blue-500/30"
              }
            >
              {session.status}
            </Badge>
          </div>
        </div>
        {!isCompleted && !isAbandoned && (
          <Button
            variant="outline"
            size="sm"
            className="text-red-400 border-red-500/30 hover:bg-red-500/10"
            onClick={() => abandonMut.mutate({ sessionId })}
            disabled={abandonMut.isPending}
          >
            <XCircle className="h-4 w-4 mr-1" /> Abandon
          </Button>
        )}
        {isCompleted && !findings.finalReport && (
          <Button
            size="sm"
            onClick={() => reportMut.mutate({ sessionId })}
            disabled={reportMut.isPending}
          >
            {reportMut.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin mr-1" />
            ) : (
              <FileText className="h-4 w-4 mr-1" />
            )}
            Generate Report
          </Button>
        )}
      </div>

      {/* Progress bar */}
      <div className="bg-card border rounded-lg p-4">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="font-medium">
            Progress: Step {currentIdx + 1} of {steps.length}
          </span>
          <span className="text-muted-foreground">
            {stepResults?.filter((sr: any) => sr.status === "completed").length}{" "}
            / {steps.length} completed
          </span>
        </div>
        <div className="w-full bg-muted rounded-full h-2">
          <div
            className="bg-purple-500 h-2 rounded-full transition-all"
            style={{
              width: `${
                ((stepResults?.filter((sr: any) => sr.status === "completed")
                  .length ?? 0) /
                  Math.max(steps.length, 1)) *
                100
              }%`,
            }}
          />
        </div>
        {/* Step indicators */}
        <div className="flex gap-1 mt-3 overflow-x-auto pb-1">
          {steps.map((_: any, i: number) => {
            const sr = stepResults?.find((r: any) => r.stepIndex === i);
            const status = sr?.status || "pending";
            return (
              <button
                key={i}
                className={`flex-shrink-0 w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center transition-all ${
                  status === "completed"
                    ? "bg-green-500/20 text-green-400 border border-green-500/30"
                    : status === "active"
                    ? "bg-purple-500/20 text-purple-400 border-2 border-purple-500"
                    : "bg-muted text-muted-foreground border border-transparent"
                }`}
                onClick={() =>
                  setExpandedStep(expandedStep === i ? null : i)
                }
              >
                {status === "completed" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  i + 1
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Step cards */}
      <div className="space-y-3">
        {steps.map((step: any, i: number) => {
          const sr = stepResults?.find((r: any) => r.stepIndex === i);
          const status = sr?.status || "pending";
          const isActive = status === "active";
          const isExpanded = expandedStep === i || isActive;
          const isStepCompleted = status === "completed";

          return (
            <div
              key={i}
              className={`bg-card border rounded-lg overflow-hidden transition-all ${
                isActive
                  ? "border-purple-500 ring-1 ring-purple-500/20"
                  : isStepCompleted
                  ? "border-green-500/30"
                  : ""
              }`}
            >
              {/* Step header */}
              <div
                className="p-4 cursor-pointer flex items-center gap-3"
                onClick={() =>
                  setExpandedStep(isExpanded && !isActive ? null : i)
                }
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                    isStepCompleted
                      ? "bg-green-500/20 text-green-400"
                      : isActive
                      ? "bg-purple-500/20 text-purple-400"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {isStepCompleted ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    i + 1
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm">{step.name}</div>
                  <p className="text-xs text-muted-foreground line-clamp-1">
                    {step.description}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={`text-[10px] ${
                    isStepCompleted
                      ? "text-green-400 border-green-500/30"
                      : isActive
                      ? "text-purple-400 border-purple-500/30"
                      : ""
                  }`}
                >
                  {status}
                </Badge>
                {isExpanded ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </div>

              {/* Expanded content */}
              {isExpanded && (
                <div className="border-t px-4 py-4 space-y-4 bg-muted/10">
                  {/* Objectives */}
                  <div>
                    <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                      Objectives
                    </h4>
                    <ul className="space-y-1">
                      {step.objectives?.map((obj: string, j: number) => (
                        <li
                          key={j}
                          className="text-sm flex items-start gap-2"
                        >
                          <ArrowRight className="h-3.5 w-3.5 mt-0.5 text-purple-400 flex-shrink-0" />
                          {obj}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Checklist */}
                  <div>
                    <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                      Checklist
                    </h4>
                    <div className="space-y-1">
                      {step.checklistItems?.map((item: string, j: number) => (
                        <label
                          key={j}
                          className="flex items-center gap-2 text-sm"
                        >
                          <input
                            type="checkbox"
                            className="rounded"
                            disabled={isStepCompleted}
                          />
                          {item}
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Tools & API sources */}
                  <div className="flex gap-4 flex-wrap">
                    {step.tools?.length > 0 && (
                      <div>
                        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                          Tools
                        </h4>
                        <div className="flex gap-1 flex-wrap">
                          {step.tools.map((t: string, j: number) => (
                            <Badge
                              key={j}
                              variant="outline"
                              className="text-[10px]"
                            >
                              {t}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                    {step.apiCalls?.length > 0 && (
                      <div>
                        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                          OSINT Enrichment
                        </h4>
                        <div className="flex gap-1 flex-wrap">
                          {step.apiCalls.map((api: string, j: number) => (
                            <Button
                              key={j}
                              variant="outline"
                              size="sm"
                              className="text-[10px] h-6 px-2"
                              disabled={
                                enrichMut.isPending || isStepCompleted
                              }
                              onClick={() =>
                                enrichMut.mutate({
                                  sessionId,
                                  stepIndex: i,
                                  apiCall: api,
                                })
                              }
                            >
                              <Zap className="h-3 w-3 mr-0.5" /> {api}
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* AI Guidance */}
                  {sr?.aiGuidance ? (
                    <div className="bg-background border rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Sparkles className="h-4 w-4 text-purple-400" />
                        <h4 className="text-sm font-medium">AI Guidance</h4>
                        {isActive && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="ml-auto h-6 text-xs"
                            onClick={() =>
                              guidanceMut.mutate({ sessionId, stepIndex: i })
                            }
                            disabled={guidanceMut.isPending}
                          >
                            <RefreshCw className="h-3 w-3 mr-1" /> Regenerate
                          </Button>
                        )}
                      </div>
                      <div className="prose prose-sm prose-invert max-w-none text-sm">
                        <Streamdown>{sr.aiGuidance}</Streamdown>
                      </div>
                    </div>
                  ) : isActive ? (
                    <Button
                      onClick={() =>
                        guidanceMut.mutate({ sessionId, stepIndex: i })
                      }
                      disabled={guidanceMut.isPending}
                      className="w-full"
                    >
                      {guidanceMut.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-1" />
                      ) : (
                        <Brain className="h-4 w-4 mr-1" />
                      )}
                      Get AI Guidance for This Step
                    </Button>
                  ) : null}

                  {/* API Results */}
                  {sr?.apiResults &&
                    Object.keys(sr.apiResults as object).length > 0 && (
                      <div>
                        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                          Enrichment Results
                        </h4>
                        <div className="space-y-2">
                          {Object.entries(
                            sr.apiResults as Record<string, unknown>
                          ).map(([key, val]) => (
                            <details key={key} className="bg-background border rounded-lg">
                              <summary className="px-3 py-2 cursor-pointer text-sm font-medium flex items-center gap-2">
                                <Zap className="h-3.5 w-3.5 text-yellow-400" />
                                {key}
                              </summary>
                              <pre className="px-3 pb-3 text-xs font-mono overflow-x-auto max-h-[200px] overflow-y-auto whitespace-pre-wrap">
                                {JSON.stringify(val, null, 2)}
                              </pre>
                            </details>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* User notes */}
                  {sr?.userNotes && isStepCompleted && (
                    <div>
                      <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                        Analyst Notes
                      </h4>
                      <div className="bg-background border rounded-lg p-3 text-sm whitespace-pre-wrap">
                        {sr.userNotes}
                      </div>
                    </div>
                  )}

                  {/* Complete step action */}
                  {isActive && !isStepCompleted && (
                    <div className="space-y-3 pt-2 border-t">
                      <div>
                        <label className="text-sm font-medium">
                          Analyst Notes (optional)
                        </label>
                        <Textarea
                          value={userNotes}
                          onChange={(e) => setUserNotes(e.target.value)}
                          rows={3}
                          placeholder="Document your findings, observations, and evidence for this step..."
                        />
                      </div>
                      <Button
                        onClick={() => {
                          completeMut.mutate({
                            sessionId,
                            stepIndex: i,
                            userNotes: userNotes || undefined,
                          });
                          setUserNotes("");
                        }}
                        disabled={completeMut.isPending}
                        className="w-full"
                      >
                        {completeMut.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin mr-1" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4 mr-1" />
                        )}
                        Complete Step & Advance
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Final report */}
      {findings.finalReport && (
        <div className="bg-card border border-green-500/30 rounded-lg p-6">
          <div className="flex items-center gap-2 mb-4">
            <FileText className="h-5 w-5 text-green-400" />
            <h3 className="text-lg font-semibold">Investigation Report</h3>
          </div>
          <div className="prose prose-sm prose-invert max-w-none">
            <Streamdown>{findings.finalReport as string}</Streamdown>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// PLAYBOOK LIBRARY TAB (original)
// ═══════════════════════════════════════════════════════════════════════
function PlaybookLibraryTab() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newPlaybook, setNewPlaybook] = useState({
    title: "",
    category: "custom" as any,
    description: "",
    severity: "medium" as any,
    triggerKeywords: "",
    stepsJson: "[]",
    kqlTemplates: "",
    mitreIds: "",
    estimatedMinutes: 30,
  });

  const {
    data: playbooks,
    isLoading,
    refetch,
  } = trpc.securityInvestigator.playbookGetAll.useQuery({
    search: search || undefined,
    category: category !== "all" ? category : undefined,
  });
  const seedMut = trpc.securityInvestigator.playbookSeedLibrary.useMutation({
    onSuccess: (d) => {
      toast.success(
        `Seeded ${d.seeded} playbooks from security-investigator repo`
      );
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const createMut = trpc.securityInvestigator.playbookCreate.useMutation({
    onSuccess: () => {
      toast.success("Playbook created");
      setShowCreate(false);
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const items = playbooks ?? [];

  const categoryCounts: Record<string, number> = {};
  for (const p of items)
    categoryCounts[p.category] = (categoryCounts[p.category] || 0) + 1;

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-sm text-muted-foreground">
          Step-by-step investigation workflows from the{" "}
          <a
            href="https://github.com/SCStelz/security-investigator"
            target="_blank"
            rel="noopener"
            className="text-purple-400 hover:underline"
          >
            security-investigator
          </a>{" "}
          skill library. Includes KQL templates, MITRE mappings, and estimated
          completion time.
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => seedMut.mutate()}
            disabled={seedMut.isPending}
          >
            {seedMut.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin mr-1" />
            ) : (
              <Download className="h-4 w-4 mr-1" />
            )}
            Seed Playbooks
          </Button>
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4 mr-1" /> Create Playbook
          </Button>
        </div>
      </div>

      {/* Category cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {Object.entries(CATEGORY_CONFIG)
          .filter(([k]) => k !== "custom" || categoryCounts[k])
          .map(([key, cfg]) => {
            const Icon = cfg.icon;
            const count = categoryCounts[key] ?? 0;
            const isActive = category === key;
            return (
              <div
                key={key}
                className={`bg-card border rounded-lg p-3 cursor-pointer transition-all hover:border-purple-500/50 ${
                  isActive
                    ? "border-purple-500 ring-1 ring-purple-500/30"
                    : ""
                }`}
                onClick={() => setCategory(isActive ? "all" : key)}
              >
                <div className="flex items-center gap-2">
                  <div
                    className="p-1.5 rounded"
                    style={{ backgroundColor: cfg.color + "20" }}
                  >
                    <Icon
                      className="h-4 w-4"
                      style={{ color: cfg.color }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">
                      {cfg.label}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {count} playbook{count !== 1 ? "s" : ""}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search playbooks by title, description, keywords, or MITRE IDs..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Playbook list */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <BookOpen className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p className="text-lg font-medium">No playbooks found</p>
          <p className="text-sm mt-1">
            Click "Seed Playbooks" to import investigation workflows from the
            security-investigator repo.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((pb: any) => {
            const cfg =
              CATEGORY_CONFIG[pb.category] ?? CATEGORY_CONFIG.custom;
            const Icon = cfg.icon;
            const expanded = expandedId === pb.id;
            let steps: any[] = [];
            try {
              steps = JSON.parse(pb.stepsJson || "[]");
            } catch {
              /* ignore */
            }

            return (
              <div
                key={pb.id}
                className="bg-card border rounded-lg overflow-hidden hover:border-purple-500/30 transition-colors"
              >
                <div
                  className="p-4 cursor-pointer flex items-start gap-3"
                  onClick={() =>
                    setExpandedId(expanded ? null : pb.id)
                  }
                >
                  <div
                    className="mt-0.5 p-2 rounded-md"
                    style={{ backgroundColor: cfg.color + "20" }}
                  >
                    <Icon
                      className="h-5 w-5"
                      style={{ color: cfg.color }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-base">
                        {pb.title}
                      </span>
                      <Badge variant="outline" className="text-xs">
                        {cfg.label}
                      </Badge>
                      <Badge
                        className={`text-xs ${
                          SEVERITY_COLORS[pb.severity] ?? ""
                        }`}
                      >
                        {pb.severity}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                      {pb.description}
                    </p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" /> ~{pb.estimatedMinutes}{" "}
                        min
                      </span>
                      <span className="flex items-center gap-1">
                        <Layers className="h-3 w-3" /> {steps.length} steps
                      </span>
                      {pb.mitreIds && (
                        <span className="flex items-center gap-1">
                          <Crosshair className="h-3 w-3" />{" "}
                          {pb.mitreIds.split(",").length} MITRE IDs
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex-shrink-0 mt-1">
                    {expanded ? (
                      <ChevronUp className="h-5 w-5 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                </div>

                {expanded && (
                  <div className="border-t px-4 py-4 bg-muted/20 space-y-4">
                    {pb.triggerKeywords && (
                      <div>
                        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                          Trigger Keywords
                        </h4>
                        <div className="flex gap-1 flex-wrap">
                          {pb.triggerKeywords
                            .split(",")
                            .map((k: string) => k.trim())
                            .filter(Boolean)
                            .map((k: string) => (
                              <Badge
                                key={k}
                                variant="outline"
                                className="text-xs"
                              >
                                {k}
                              </Badge>
                            ))}
                        </div>
                      </div>
                    )}
                    {pb.mitreIds && (
                      <div>
                        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                          MITRE ATT&CK Mapping
                        </h4>
                        <div className="flex gap-1 flex-wrap">
                          {pb.mitreIds
                            .split(",")
                            .map((m: string) => m.trim())
                            .filter(Boolean)
                            .map((m: string) => (
                              <Badge
                                key={m}
                                variant="outline"
                                className="text-xs font-mono text-red-400 border-red-500/30"
                              >
                                {m}
                              </Badge>
                            ))}
                        </div>
                      </div>
                    )}
                    {steps.length > 0 && (
                      <div>
                        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                          Investigation Steps
                        </h4>
                        <div className="space-y-2">
                          {steps.map((step: any, i: number) => (
                            <div key={i} className="flex gap-3 items-start">
                              <div className="flex-shrink-0 w-7 h-7 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center text-xs font-bold">
                                {i + 1}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="font-medium text-sm">
                                  {step.title ||
                                    step.name ||
                                    `Step ${i + 1}`}
                                </div>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {step.description || step.action || ""}
                                </p>
                                {step.kql && (
                                  <pre className="mt-1 bg-background border rounded p-2 text-xs font-mono overflow-x-auto max-h-[120px] overflow-y-auto whitespace-pre-wrap">
                                    {step.kql}
                                  </pre>
                                )}
                                {step.tools && (
                                  <div className="flex gap-1 mt-1 flex-wrap">
                                    {(Array.isArray(step.tools)
                                      ? step.tools
                                      : [step.tools]
                                    ).map((t: string, j: number) => (
                                      <Badge
                                        key={j}
                                        variant="outline"
                                        className="text-[10px]"
                                      >
                                        {t}
                                      </Badge>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {pb.kqlTemplates && (
                      <div>
                        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                          KQL Templates
                        </h4>
                        <pre className="bg-background border rounded p-3 text-xs font-mono overflow-x-auto max-h-[200px] overflow-y-auto whitespace-pre-wrap">
                          {pb.kqlTemplates}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" /> Create Investigation Playbook
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Title *</label>
              <Input
                value={newPlaybook.title}
                onChange={(e) =>
                  setNewPlaybook((p) => ({ ...p, title: e.target.value }))
                }
                placeholder="e.g., Compromised User Account Investigation"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Category *</label>
                <Select
                  value={newPlaybook.category}
                  onValueChange={(v) =>
                    setNewPlaybook((p) => ({ ...p, category: v as any }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(CATEGORY_CONFIG).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Severity</label>
                <Select
                  value={newPlaybook.severity}
                  onValueChange={(v) =>
                    setNewPlaybook((p) => ({ ...p, severity: v as any }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="critical">Critical</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Description</label>
              <Textarea
                value={newPlaybook.description}
                onChange={(e) =>
                  setNewPlaybook((p) => ({
                    ...p,
                    description: e.target.value,
                  }))
                }
                rows={2}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Trigger Keywords</label>
              <Input
                value={newPlaybook.triggerKeywords}
                onChange={(e) =>
                  setNewPlaybook((p) => ({
                    ...p,
                    triggerKeywords: e.target.value,
                  }))
                }
                placeholder="comma-separated keywords"
              />
            </div>
            <div>
              <label className="text-sm font-medium">MITRE IDs</label>
              <Input
                value={newPlaybook.mitreIds}
                onChange={(e) =>
                  setNewPlaybook((p) => ({
                    ...p,
                    mitreIds: e.target.value,
                  }))
                }
                placeholder="e.g., T1078, T1110"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Estimated Minutes</label>
              <Input
                type="number"
                value={newPlaybook.estimatedMinutes}
                onChange={(e) =>
                  setNewPlaybook((p) => ({
                    ...p,
                    estimatedMinutes: parseInt(e.target.value) || 30,
                  }))
                }
              />
            </div>
            <div>
              <label className="text-sm font-medium">
                Steps (JSON array)
              </label>
              <Textarea
                value={newPlaybook.stepsJson}
                onChange={(e) =>
                  setNewPlaybook((p) => ({
                    ...p,
                    stepsJson: e.target.value,
                  }))
                }
                rows={6}
                className="font-mono text-sm"
                placeholder='[{"title":"Step 1","description":"...","kql":"..."}]'
              />
            </div>
            <div>
              <label className="text-sm font-medium">KQL Templates</label>
              <Textarea
                value={newPlaybook.kqlTemplates}
                onChange={(e) =>
                  setNewPlaybook((p) => ({
                    ...p,
                    kqlTemplates: e.target.value,
                  }))
                }
                rows={4}
                className="font-mono text-sm"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                let steps: Array<{
                  order: number;
                  title: string;
                  description: string;
                  type: "query" | "analysis" | "investigation" | "report";
                  kqlHint?: string;
                }> = [];
                try {
                  const parsed = JSON.parse(newPlaybook.stepsJson || "[]");
                  steps = parsed.map((s: any, i: number) => ({
                    order: s.order ?? i + 1,
                    title: s.title ?? `Step ${i + 1}`,
                    description: s.description ?? "",
                    type: s.type ?? "investigation",
                    kqlHint: s.kql ?? s.kqlHint ?? undefined,
                  }));
                } catch {
                  steps = [
                    {
                      order: 1,
                      title: "Step 1",
                      description: "Initial investigation",
                      type: "investigation",
                    },
                  ];
                }
                createMut.mutate({
                  title: newPlaybook.title,
                  category: newPlaybook.category,
                  description: newPlaybook.description || undefined,
                  severity: newPlaybook.severity || undefined,
                  triggerKeywords: newPlaybook.triggerKeywords || undefined,
                  steps,
                  estimatedMinutes: newPlaybook.estimatedMinutes,
                });
              }}
              disabled={!newPlaybook.title || createMut.isPending}
            >
              {createMut.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : null}
              Create Playbook
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
