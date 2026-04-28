import { useAuth } from "@/_core/hooks/useAuth";
import { GlobalSearch } from "./GlobalSearch";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { SandboxBanner, SandboxToggle } from "./SandboxBanner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { trpc } from "@/lib/trpc";
import { useIsMobile } from "@/hooks/useMobile";
import {
  Activity,
  AlertTriangle,
  Award,
  ArrowLeft,
  BarChart2,
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  Bot,
  Brain,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Cpu,
  Crosshair,
  ArrowLeftRight,
  Database,
  DollarSign,
  ExternalLink,
  Eye,
  FileSearch,
  FileStack,
  FileText,
  Fingerprint,
  FolderLock,
  Globe,
  Globe2,
  GraduationCap,
  HeartPulse,
  HelpCircle,
  Inbox,
  KeyRound,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  Lock,
  LogOut,
  Map,
  MapPin,
  Megaphone,
  Network,
  Package,
  PanelLeft,
  PieChart,
  RefreshCw,
  Scale,
  ScanSearch,
  Search,
  Settings,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Truck,
  Upload,
  UserCheck,
  Users,
  Users2,
  Video,
  Zap,
  AlertOctagon,
  type LucideIcon,
} from "lucide-react";
import { CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";
import { Button } from "./ui/button";
import NotificationBell from "./NotificationBell";

// ── Workspace definitions ────────────────────────────────────────────────────

export type WorkspaceId =
  | "home"
  | "cases"
  | "razor"
  | "exec-protection"
  | "financial"
  | "investigations"
  | "compliance"
  | "operations"
  | "knowledge"
  | "admin";

interface WorkspaceNavItem {
  icon: LucideIcon;
  label: string;
  path: string;
  roles?: string[];
  external?: boolean;
  badge?: "razor";
}

interface WorkspaceDef {
  id: WorkspaceId;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  color: string;
  description: string;
  roles: string[];
  items: WorkspaceNavItem[];
}

const WORKSPACES: WorkspaceDef[] = [
  {
    id: "cases",
    label: "Case Management",
    shortLabel: "Cases",
    icon: Briefcase,
    color: "oklch(0.480 0.200 250)",
    description: "Cases, queue, stream, review, service requests",
    roles: ["analyst", "manager", "admin"],
    items: [
      { icon: Briefcase,    label: "Case Dashboard",     path: "/cms" },
      { icon: ListChecks,   label: "Analyst Queue",      path: "/analyst-queue" },
      { icon: Layers,       label: "Case Stream",        path: "/case-stream" },
      { icon: CheckCircle2, label: "Review Workflow",    path: "/review-workflow" },
      { icon: Inbox,        label: "Service Requests",   path: "/service-requests" },
      { icon: Search,       label: "Search Builder",     path: "/search-builder" },
      { icon: Users2,       label: "Team",               path: "/cms/team" },
      { icon: UserCheck,    label: "Analyst Portal",     path: "/cms/analyst" },
      { icon: FileText,     label: "Archive",            path: "/cms/archive" },
      { icon: Calendar,     label: "PTO",                path: "/cms/pto" },
      { icon: ClipboardList, label: "SOM Passdowns",     path: "/cms/som" },
      { icon: Settings,     label: "CMS Admin",          path: "/cms/admin" },
      { icon: Calendar,     label: "Schedule",           path: "/cms/schedule" },
    ],
  },
  {
    id: "razor",
    label: "RAZOR Intelligence",
    shortLabel: "RAZOR",
    icon: Shield,
    color: "oklch(0.500 0.200 25)",
    description: "OSINT monitors, alerts, escalations, watchlist",
    roles: ["analyst", "manager", "admin"],
    items: [
      { icon: Shield,       label: "RAZOR Dashboard",    path: "/razor", badge: "razor" },
      { icon: Search,       label: "Search Builder",     path: "/search-builder" },
      { icon: AlertOctagon, label: "Monitoring Searches", path: "/monitoring-searches" },
      { icon: TrendingDown, label: "Escalations",        path: "/monitoring-escalation" },
      { icon: Globe2,       label: "Intel Hub",          path: "/intel-hub" },
      { icon: Sliders,      label: "Manage Feeds",       path: "/manage-feeds", roles: ["admin"] },
      { icon: Target,       label: "Collection Planning", path: "/intel-collection-plan" },
      { icon: Globe,        label: "MonitorCore (3D)",   path: "/globe-intel" },
      { icon: ArrowLeftRight, label: "Corridor Dashboard", path: "/corridor-dashboard" },
      { icon: FileSearch,   label: "Intel Reports",      path: "/intel-report" },
    ],
  },
  {
    id: "exec-protection",
    label: "Executive Protection",
    shortLabel: "Exec Protection",
    icon: Crosshair,
    color: "oklch(0.500 0.180 300)",
    description: "Executive profiles, ORP, cadence, threat monitoring",
    roles: ["analyst", "manager", "admin"],
    items: [
      { icon: Crosshair,    label: "Exec Intel Dashboard", path: "/exec-intel" },
      { icon: Eye,          label: "Online Risk Profile",  path: "/online-risk-profile" },
      { icon: Search,       label: "Search Builder",       path: "/search-builder" },
      { icon: ScanSearch,   label: "Subject Monitoring",   path: "/subject-monitoring" },
      { icon: Network,      label: "Entity Graph",         path: "/entity-graph" },
      { icon: ClipboardList, label: "Country Risk Assessment", path: "/country-risk-assessment" },
    ],
  },
  {
    id: "financial",
    label: "Financial Intelligence",
    shortLabel: "Financial",
    icon: DollarSign,
    color: "oklch(0.480 0.160 145)",
    description: "FinCrime, crypto, KYC/AML, sanctions",
    roles: ["analyst", "manager", "admin"],
    items: [
      { icon: DollarSign,   label: "Financial Dashboard",  path: "/financial-intelligence" },
      { icon: Building2,    label: "Financial Investigations", path: "/financial-investigations" },
      { icon: ShieldCheck,  label: "KYC / AML",           path: "/kyc-aml" },
      { icon: Search,       label: "Search Builder",       path: "/search-builder" },
      { icon: FileText,     label: "Financial Crime Report", path: "/financial-crime-report" },
      { icon: Database,     label: "Crypto Report",        path: "/crypto-report" },
      { icon: ShieldAlert,  label: "Sanctions Screening",  path: "/sanctions-screening" },
    ],
  },
  {
    id: "investigations",
    label: "Investigations",
    shortLabel: "Investigations",
    icon: FileSearch,
    color: "oklch(0.500 0.160 60)",
    description: "HR, supply chain, case files, entity analysis",
    roles: ["analyst", "manager", "admin"],
    items: [
      { icon: Users,        label: "HR Investigations",    path: "/hr-investigations" },
      { icon: Truck,        label: "Supply Chain",         path: "/supply-chain" },
      { icon: FileText,     label: "Investigation Case Files", path: "/investigation-case-files" },
      { icon: Network,      label: "Entity Graph",         path: "/entity-graph" },
      { icon: Fingerprint,  label: "Entity Register",      path: "/entity-register" },
      { icon: Database,     label: "Country Risk Register", path: "/country-risk" },
      { icon: Search,       label: "Search Builder",       path: "/search-builder" },
      { icon: FileText,     label: "Investigation Report", path: "/investigation-report" },
      { icon: BarChart2,    label: "Evidence Analytics",   path: "/evidence-analytics" },
      { icon: Shield,       label: "DPIA Generator",       path: "/dpia-generator" },
      { icon: Network,      label: "Subject Graph",        path: "/subject-graph" },
      { icon: AlertTriangle, label: "SLA Breach Dashboard", path: "/sla-breach-dashboard" },
      { icon: Shield,       label: "Compliance Audit Log", path: "/compliance-audit-log" },
      { icon: Calendar,     label: "Compliance Calendar",  path: "/compliance-calendar" },
      { icon: Activity,     label: "Webhook Dashboard",     path: "/webhook-dashboard" },
      { icon: FileText,     label: "Due Diligence Report",          path: "/ddrs-report" },
      { icon: FileText,     label: "Risk Assessment",      path: "/risk-assessment" },
      { icon: BookOpen,     label: "Investigation Playbooks", path: "/investigation-playbooks" },
    ],
  },
  {
    id: "compliance",
    label: "Compliance & Governance",
    shortLabel: "Compliance",
    icon: ShieldCheck,
    color: "oklch(0.480 0.180 170)",
    description: "ISO, GDPR, MCA/RCSA, AI governance, audits",
    roles: ["manager", "admin"],
    items: [
      { icon: ShieldCheck,  label: "Compliance Hub",       path: "/compliance" },
      { icon: ClipboardCheck, label: "Compliance Workspace", path: "/compliance-workspace" },
      { icon: FolderLock,   label: "Document Vault",       path: "/compliance-vault" },
      { icon: RefreshCw,    label: "Periodic Reviews",     path: "/periodic-reviews" },
      { icon: Shield,       label: "MCA/RCSA Attestation", path: "/attestation" },
      { icon: Brain,        label: "AI Governance",        path: "/ai-governance" },
      { icon: AlertTriangle, label: "ISO Audit",           path: "/iso-audit" },
      { icon: Settings,       label: "ITIL Audit",          path: "/itil-audit" },
      { icon: Shield,         label: "NIST Audit",          path: "/nist-audit" },
      { icon: ShieldCheck,    label: "SOC 2 Audit",         path: "/soc2-audit" },
      { icon: FileText,       label: "SOX Audit",           path: "/sox-audit" },
      { icon: Scale,        label: "GDPR Compliance",      path: "/gdpr-compliance" },
      { icon: BookMarked,   label: "GDPR Breach Register", path: "/gdpr-breach" },
      { icon: ShieldCheck,  label: "GDPR Case Gating",    path: "/gdpr-case-gating" },
      { icon: Trash2,       label: "PII Removal",          path: "/pii-removal" },
    ],
  },
  {
    id: "operations",
    label: "Operations & Team",
    shortLabel: "Operations",
    icon: BarChart2,
    color: "oklch(0.500 0.160 80)",
    description: "T&D, workload, hours, PTO, reports, training",
    roles: ["manager", "admin"],
    items: [
      { icon: BarChart2,    label: "T&D Dashboard",       path: "/td-dashboard" },
      { icon: Users2,       label: "Team Workload",        path: "/team-workload" },
      { icon: Clock,        label: "Hours Capacity",       path: "/hours-capacity" },
      { icon: Calendar,     label: "Schedule",             path: "/cms/schedule" },
      { icon: CalendarClock, label: "Analyst Schedules",   path: "/analyst-schedules" },
      { icon: PieChart,     label: "Coverage Report",      path: "/analyst-coverage" },
      { icon: Upload,       label: "Bulk Team Upload",     path: "/bulk-team-upload" },
      { icon: TrendingUp,   label: "Report Builder",       path: "/automated-reports" },
      { icon: FileStack,    label: "Report Templates",     path: "/report-templates" },
      { icon: Calendar,     label: "Weekly Report",        path: "/weekly-report" },
      { icon: BarChart2,    label: "Monthly Report",       path: "/monthly-report" },
      { icon: BarChart2,    label: "Scorecard",            path: "/scorecard" },
      { icon: DollarSign,   label: "Cost Scorecard",       path: "/cost-scorecard" },
      { icon: BookMarked,   label: "Saved Snapshots",      path: "/saved-snapshots" },

      { icon: Megaphone,    label: "Team Updates Hub",     path: "/team-updates" },
      { icon: Package,      label: "Product Catalogue",    path: "/product-catalogue" },
      { icon: Activity,     label: "Activity Log",         path: "/activity-log" },
    ],
  },
  {
    id: "knowledge",
    label: "Knowledge Base",
    shortLabel: "Knowledge",
    icon: BookOpen,
    color: "oklch(0.480 0.140 200)",
    description: "SOPs, guides, training, documentation, videos",
    roles: ["analyst", "manager", "admin"],
    items: [
      { icon: BookOpen,     label: "SOP Bot",              path: "/sop-bot" },
      { icon: BarChart3,    label: "Tag Analytics",         path: "/sop-tag-analytics" },
      { icon: FileText,     label: "Platform Docs",        path: "/platform-docs" },
      { icon: HelpCircle,   label: "Help Centre",          path: "/help" },
      { icon: GraduationCap, label: "Training Portal",     path: "/training-portal" },
      { icon: GraduationCap, label: "Training",            path: "/training" },
      { icon: Award,        label: "My Certificates",      path: "/training/certificates" },
      { icon: Video,        label: "Videos",               path: "/videos" },
      { icon: Layers,       label: "System Presentation",  path: "/system-presentation" },
    ],
  },
  {
    id: "admin",
    label: "Administration",
    shortLabel: "Admin",
    icon: Settings,
    color: "oklch(0.400 0.080 250)",
    description: "System health, security, integrations, config",
    roles: ["admin"],
    items: [
      { icon: LayoutDashboard, label: "My Dashboard",      path: "/my-dashboard" },
      { icon: LayoutGrid,  label: "Admin Console",         path: "/admin" },
      { icon: HeartPulse,   label: "System Health",        path: "/system-health" },
      { icon: Activity,      label: "API Health Dashboard", path: "/api-health" },
      { icon: BarChart3,     label: "API Usage Analytics",  path: "/api-analytics" },
      { icon: ShieldAlert,  label: "Security Log",         path: "/security-log" },
      { icon: UserCheck,    label: "Identity Governance",  path: "/identity-governance" },
      { icon: Globe,        label: "SaaS Clients",         path: "/saas-admin" },
      { icon: Bot,          label: "AI Analysts",          path: "/ai-analysts" },
      { icon: Share2,       label: "Workspace Sharing",    path: "/workspace-sharing" },
      { icon: ExternalLink, label: "Stakeholder Portals",  path: "/stakeholder-portals" },
      { icon: Bell,         label: "Notification Rules",   path: "/notification-rules" },
      { icon: Zap,          label: "Integrations",         path: "/workspace-integrations" },
      { icon: Building2,    label: "Build Your Platform",  path: "/build-your-own" },
      { icon: KeyRound,     label: "API Keys",             path: "/api-keys" },
      { icon: Settings,     label: "Deployment Settings",  path: "/deployment-settings" },
      { icon: Globe,        label: "Domain Management",    path: "/admin/domains" },
      { icon: ShieldAlert,   label: "MCP Security",          path: "/admin/mcp-security" },
      { icon: Cpu,          label: "AI Provider Settings",  path: "/ai-provider-settings" },
      { icon: BarChart3,    label: "Team Analytics",       path: "/team-analytics" },
      { icon: TrendingUp,   label: "Exec Summary",         path: "/exec-summary" },

    ],
  },
];

// ── Persistent items (always visible in sidebar regardless of workspace) ─────
const PERSISTENT_ITEMS: WorkspaceNavItem[] = [
  { icon: LayoutDashboard, label: "Dashboard", path: "/hub" },
];

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 240;
const MIN_WIDTH = 200;
const MAX_WIDTH = 360;
const ACTIVE_WORKSPACE_KEY = "active-workspace";

// ── Helper: find which workspace a path belongs to ───────────────────────────
function findWorkspaceForPath(path: string): WorkspaceId | null {
  for (const ws of WORKSPACES) {
    if (ws.items.some(item => {
      if (item.path === "/cms") return path === "/cms" || path.startsWith("/cms/");
      return path === item.path;
    })) {
      return ws.id;
    }
  }
  return null;
}

// ── Main export ──────────────────────────────────────────────────────────────

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    return saved ? parseInt(saved, 10) : DEFAULT_WIDTH;
  });
  const { loading, user } = useAuth();
  const authConfigQuery = trpc.auth.config.useQuery(undefined, { staleTime: Infinity });
  const localAuthEnabled = authConfigQuery.data?.localAuthEnabled ?? false;
  const moduleStatus = authConfigQuery.data?.moduleStatus ?? {};
  const orgConfig = authConfigQuery.data?.orgConfig ?? null;

  useEffect(() => {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString());
  }, [sidebarWidth]);

  if (loading) {
    return <DashboardLayoutSkeleton />;
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="flex flex-col items-center gap-8 p-8 max-w-sm w-full">
          <div className="flex flex-col items-center gap-5">
            <div
              className="w-14 h-14 rounded-xl flex items-center justify-center"
              style={{
                background: "oklch(0.520 0.200 250 / 8%)",
                border: "1px solid oklch(0.520 0.200 250 / 20%)",
              }}
            >
              <Shield className="h-7 w-7 text-primary" />
            </div>
            <div className="text-center">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">TriveraCore</h1>
              <p className="text-sm text-muted-foreground mt-1">Intelligence Operations Platform</p>
            </div>
            <p className="text-sm text-center text-muted-foreground max-w-xs">
              This portal is restricted to authorised team members. Sign in to continue.
            </p>
          </div>
          <Button
            onClick={() => { window.location.href = "/login"; }}
            size="lg"
            className="w-full font-semibold"
          >
            Sign in to TriveraCore
          </Button>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider
      style={{ "--sidebar-width": `${sidebarWidth}px` } as CSSProperties}
    >
      <WorkspaceLayoutContent setSidebarWidth={setSidebarWidth} moduleStatus={moduleStatus} orgConfig={orgConfig}>
        {children}
      </WorkspaceLayoutContent>
    </SidebarProvider>
  );
}

// ── Inner content ────────────────────────────────────────────────────────────

type OrgConfig = {
  platformName?: string;
  platformTagline?: string;
  accentColor?: string;
  activeModules?: string[];
  defaultLanding?: string;
} | null;

type WorkspaceLayoutContentProps = {
  children: React.ReactNode;
  setSidebarWidth: (width: number) => void;
  moduleStatus: Record<string, boolean>;
  orgConfig: OrgConfig;
};

function WorkspaceLayoutContent({ children, setSidebarWidth, moduleStatus, orgConfig }: WorkspaceLayoutContentProps) {
  const { user, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const { state, toggleSidebar } = useSidebar();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();

  // Role resolution
  const dbRole = (user as any)?.role ?? "user";
  const navRole = dbRole === "admin" ? "admin" : dbRole === "manager" ? "manager" : "analyst";

  // Active workspace state — auto-detect from URL or use stored preference
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceId | null>(() => {
    const detected = findWorkspaceForPath(location);
    if (detected) return detected;
    const stored = localStorage.getItem(ACTIVE_WORKSPACE_KEY) as WorkspaceId | null;
    return stored;
  });

  // Sync workspace when location changes
  useEffect(() => {
    const detected = findWorkspaceForPath(location);
    if (detected && detected !== activeWorkspace) {
      setActiveWorkspace(detected);
      localStorage.setItem(ACTIVE_WORKSPACE_KEY, detected);
    } else if (!detected && location !== "/hub" && activeWorkspace !== null) {
      // If the current page doesn't belong to any workspace, reset to home view
      // (but keep workspace if on /hub since that's the home page)
      setActiveWorkspace(null);
      localStorage.removeItem(ACTIVE_WORKSPACE_KEY);
    }
  }, [location]);

  // RAZOR escalation badge
  const { data: razorStats } = trpc.razor.getDashboardStats.useQuery(undefined, {
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
  const razorEscalationCount = razorStats?.criticalAlerts24h ?? 0;

  // Filter workspaces by role
  const visibleWorkspaces = useMemo(() =>
    WORKSPACES.filter(ws => ws.roles.includes(navRole)),
    [navRole]
  );

  // Current workspace items
  const currentWorkspace = activeWorkspace
    ? WORKSPACES.find(ws => ws.id === activeWorkspace) ?? null
    : null;

  const currentItems = useMemo(() => {
    if (!currentWorkspace) return [];
    return currentWorkspace.items.filter(item => {
      if (item.roles && !item.roles.includes(navRole)) return false;
      return true;
    });
  }, [currentWorkspace, navRole]);

  // Resize handlers
  useEffect(() => {
    if (isCollapsed) setIsResizing(false);
  }, [isCollapsed]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const sidebarLeft = sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const newWidth = e.clientX - sidebarLeft;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) setSidebarWidth(newWidth);
    };
    const handleMouseUp = () => setIsResizing(false);
    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, setSidebarWidth]);

  const roleBadge = navRole === "admin"
    ? { label: "Admin", color: "oklch(0.540 0.180 300 / 12%)", text: "oklch(0.480 0.160 300)" }
    : navRole === "manager"
    ? { label: "Manager", color: "oklch(0.520 0.200 250 / 12%)", text: "oklch(0.460 0.180 250)" }
    : { label: "Analyst", color: "oklch(0.520 0.160 145 / 12%)", text: "oklch(0.440 0.140 145)" };

  // Navigate to workspace
  const enterWorkspace = (ws: WorkspaceDef) => {
    setActiveWorkspace(ws.id);
    localStorage.setItem(ACTIVE_WORKSPACE_KEY, ws.id);
    // Navigate to the first item in the workspace
    if (ws.items.length > 0) {
      setLocation(ws.items[0].path);
    }
  };

  const goHome = () => {
    setActiveWorkspace(null);
    localStorage.removeItem(ACTIVE_WORKSPACE_KEY);
    setLocation("/hub");
  };

  // Determine if current page should use dark workspace theme
  // Only RAZOR-related pages get the dark treatment
  const DARK_WORKSPACE_PATHS = [
    "/razor", "/monitoring-searches", "/monitoring-escalation",
    "/intel-hub", "/manage-feeds", "/intel-collection-plan",
    "/globe-intel", "/intel-report",
  ];
  const isDarkWorkspace = DARK_WORKSPACE_PATHS.some(p => location === p || location.startsWith(p + "/"));

  // Breadcrumb
  const activeNavItem = currentItems.find(item =>
    item.path === "/cms"
      ? location === "/cms" || location.startsWith("/cms/")
      : location === item.path
  );

  return (
    <>
      <div className="relative" ref={sidebarRef}>
        <Sidebar collapsible="icon" disableTransition={isResizing}
          className={isDarkWorkspace ? "dark-workspace" : ""}
          style={{ borderRight: "1px solid var(--border)" }}>

          {/* ── Sidebar header ─────────────────────────────────────────── */}
          <SidebarHeader style={{ height: 56, borderBottom: "1px solid var(--border)" }}>
            <div className="flex items-center gap-2.5 px-2 h-full">
              <button
                onClick={toggleSidebar}
                className="h-8 w-8 flex items-center justify-center rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
                style={{ color: "var(--muted-foreground)" }}
                onMouseEnter={e => (e.currentTarget.style.background = "var(--accent)")}
                onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                aria-label="Toggle navigation"
              >
                <PanelLeft className="h-4 w-4" />
              </button>

              {!isCollapsed && (
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span className="font-bold text-sm tracking-tight text-foreground truncate">TriveraCore</span>
                </div>
              )}
            </div>
          </SidebarHeader>

          {/* ── Sidebar nav ────────────────────────────────────────────── */}
          <SidebarContent className="gap-0 py-2">

            {/* Persistent: Dashboard */}
            <SidebarGroup className="p-0 px-1.5 py-0.5">
              <SidebarGroupContent>
                <SidebarMenu className="gap-0.5">
                  {PERSISTENT_ITEMS.map(item => {
                    const isActive = location === item.path;
                    return (
                      <SidebarMenuItem key={item.path}>
                        <SidebarMenuButton
                          isActive={isActive}
                          onClick={() => { goHome(); }}
                          tooltip={item.label}
                          className="h-8 gap-2.5 rounded-md transition-all font-normal text-sm"
                          style={isActive ? {
                            background: "oklch(0.520 0.200 250 / 10%)",
                            color: "oklch(0.480 0.180 250)",
                          } : {}}
                        >
                          <item.icon
                            className="h-3.5 w-3.5 shrink-0"
                            style={isActive ? { color: "oklch(0.480 0.180 250)" } : { color: "var(--muted-foreground)" }}
                          />
                          <span className="truncate flex-1">{item.label}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            {/* Persistent: Case Management — always accessible */}
            <SidebarGroup className="p-0 px-1.5 py-0.5">
              {!isCollapsed && (
                <SidebarGroupLabel className="nav-section-label px-1.5">
                  <span className="flex-1">Case Management</span>
                </SidebarGroupLabel>
              )}
              <SidebarGroupContent>
                <SidebarMenu className="gap-0.5">
                  {[
                    { icon: Briefcase, label: "Cases", path: "/cms" },
                    { icon: ListChecks, label: "Analyst Queue", path: "/analyst-queue" },
                    { icon: Layers, label: "Case Stream", path: "/case-stream" },
                    { icon: CheckCircle2, label: "Review Workflow", path: "/review-workflow" },
                    { icon: Inbox, label: "Service Requests", path: "/service-requests" },
                  ].map(item => {
                    const isActive = item.path === "/cms"
                      ? location === "/cms" || location.startsWith("/cms/")
                      : location === item.path;
                    return (
                      <SidebarMenuItem key={item.path}>
                        <SidebarMenuButton
                          isActive={isActive}
                          onClick={() => setLocation(item.path)}
                          tooltip={item.label}
                          className="h-8 gap-2.5 rounded-md transition-all font-normal text-sm"
                          style={isActive ? {
                            background: "oklch(0.520 0.200 250 / 10%)",
                            color: "oklch(0.480 0.180 250)",
                          } : {}}
                        >
                          <item.icon
                            className="h-3.5 w-3.5 shrink-0"
                            style={isActive ? { color: "oklch(0.480 0.180 250)" } : { color: "var(--muted-foreground)" }}
                          />
                          <span className="truncate flex-1">{item.label}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            {/* Divider */}
            <div className="mx-3 my-2" style={{ borderTop: "1px solid var(--border)" }} />

            {/* Workspace selector OR workspace sub-nav */}
            {!activeWorkspace || activeWorkspace === "cases" ? (
              /* ── Workspace selector grid ──────────────────────────────── */
              <SidebarGroup className="p-0 px-1.5 py-0.5">
                {!isCollapsed && (
                  <SidebarGroupLabel className="nav-section-label px-1.5">
                    <span className="flex-1">Workspaces</span>
                  </SidebarGroupLabel>
                )}
                <SidebarGroupContent>
                  <SidebarMenu className="gap-0.5">
                    {visibleWorkspaces
                      .filter(ws => ws.id !== "cases") // Cases is persistent above
                      .map(ws => {
                        const isActive = activeWorkspace === ws.id;
                        return (
                          <SidebarMenuItem key={ws.id}>
                            <SidebarMenuButton
                              isActive={isActive}
                              onClick={() => enterWorkspace(ws)}
                              tooltip={ws.label}
                              className="h-9 gap-2.5 rounded-md transition-all font-normal text-sm"
                            >
                              <div
                                className="h-5 w-5 rounded flex items-center justify-center shrink-0"
                                style={{ background: `${ws.color}20`, border: `1px solid ${ws.color}40` }}
                              >
                                <ws.icon className="h-3 w-3" style={{ color: ws.color }} />
                              </div>
                              <span className="truncate flex-1">{ws.shortLabel}</span>
                              {ws.id === "razor" && razorEscalationCount > 0 && (
                                <span
                                  className="shrink-0 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center"
                                  style={{ background: "oklch(0.500 0.200 25 / 90%)", color: "#fff" }}
                                >
                                  {razorEscalationCount > 99 ? "99+" : razorEscalationCount}
                                </span>
                              )}
                              <ChevronRight className="h-3 w-3 shrink-0 opacity-40" />
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        );
                      })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ) : (
              /* ── Active workspace sub-nav ─────────────────────────────── */
              <>
                <SidebarGroup className="p-0 px-1.5 py-0.5">
                  {!isCollapsed && (
                    <>
                      {/* Back to workspaces */}
                      <button
                        onClick={goHome}
                        className="flex items-center gap-1.5 px-1.5 py-1 text-xs text-muted-foreground hover:text-foreground transition-colors mb-1"
                      >
                        <ArrowLeft className="h-3 w-3" />
                        <span>All Workspaces</span>
                      </button>

                      {/* Workspace header */}
                      <div className="flex items-center gap-2 px-1.5 py-1.5 mb-1">
                        <div
                          className="h-6 w-6 rounded flex items-center justify-center shrink-0"
                          style={{
                            background: `${currentWorkspace!.color}20`,
                            border: `1px solid ${currentWorkspace!.color}40`,
                          }}
                        >
                          {currentWorkspace && <currentWorkspace.icon className="h-3.5 w-3.5" style={{ color: currentWorkspace.color }} />}
                        </div>
                        <span className="text-sm font-semibold text-foreground truncate">
                          {currentWorkspace?.label}
                        </span>
                      </div>
                    </>
                  )}
                  <SidebarGroupContent>
                    <SidebarMenu className="gap-0.5">
                      {currentItems.map(item => {
                        const isActive = item.path === "/cms"
                          ? location === "/cms" || location.startsWith("/cms/")
                          : location === item.path;
                        return (
                          <SidebarMenuItem key={`${currentWorkspace?.id}-${item.path}`}>
                            <SidebarMenuButton
                              isActive={isActive}
                              onClick={() => setLocation(item.path)}
                              tooltip={item.label}
                              className="h-8 gap-2.5 rounded-md transition-all font-normal text-sm"
                              style={isActive ? {
                                background: `${currentWorkspace!.color}18`,
                                color: currentWorkspace!.color,
                              } : {}}
                            >
                              <item.icon
                                className="h-3.5 w-3.5 shrink-0"
                                style={isActive ? { color: currentWorkspace!.color } : { color: "var(--muted-foreground)" }}
                              />
                              <span className="truncate flex-1">{item.label}</span>
                              {item.badge === "razor" && razorEscalationCount > 0 && (
                                <span
                                  className="shrink-0 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center"
                                  style={{ background: "oklch(0.500 0.200 25 / 90%)", color: "#fff" }}
                                >
                                  {razorEscalationCount > 99 ? "99+" : razorEscalationCount}
                                </span>
                              )}
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        );
                      })}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </>
            )}
          </SidebarContent>

          {/* ── Sidebar footer — user profile ──────────────────────────── */}
          <SidebarFooter style={{ borderTop: "1px solid var(--border)", padding: "10px 10px" }}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="flex items-center gap-2.5 rounded-lg px-2 py-2 w-full text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onMouseEnter={e => (e.currentTarget.style.background = "var(--accent)")}
                  onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                >
                  <Avatar className="h-7 w-7 shrink-0" style={{ border: "1px solid var(--border)" }}>
                    <AvatarFallback className="text-xs font-semibold" style={{ background: "oklch(0.520 0.200 250 / 12%)", color: "oklch(0.480 0.180 250)" }}>
                      {user?.name?.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  {!isCollapsed && (
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-medium truncate leading-none text-foreground">{user?.name || "—"}</p>
                        <span
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0"
                          style={{ background: roleBadge.color, color: roleBadge.text }}
                        >
                          {roleBadge.label.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate mt-0.5">{user?.email || "—"}</p>
                    </div>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <div className="px-2 py-1.5">
                  <p className="text-xs font-medium text-foreground">{user?.name}</p>
                  <p className="text-xs text-muted-foreground">{user?.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setLocation("/user-preferences")}
                  className="cursor-pointer"
                >
                  <Settings className="mr-2 h-4 w-4" />
                  <span>Preferences</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setLocation("/notification-center")}
                  className="cursor-pointer"
                >
                  <Bell className="mr-2 h-4 w-4" />
                  <span>Notification Center</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={logout}
                  className="cursor-pointer text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Sign out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarFooter>
        </Sidebar>

        {/* Resize handle */}
        <div
          className={`absolute top-0 right-0 w-1 h-full cursor-col-resize transition-colors ${isCollapsed ? "hidden" : ""}`}
          onMouseDown={() => { if (!isCollapsed) setIsResizing(true); }}
          style={{ zIndex: 50 }}
          onMouseEnter={e => (e.currentTarget.style.background = "oklch(0.520 0.200 250 / 15%)")}
          onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
        />
      </div>

      {/* ── Main content area ─────────────────────────────────────────────── */}
      <SidebarInset className={isDarkWorkspace ? "dark-workspace" : ""}>
        {/* Top bar */}
        <div
          className="flex h-14 items-center justify-between px-4 sticky top-0 z-40"
          style={{
            background: isDarkWorkspace ? "oklch(0.13 0.015 250 / 95%)" : "oklch(0.985 0.002 250 / 95%)",
            borderBottom: "1px solid var(--border)",
            backdropFilter: "blur(12px)",
          }}
        >
          <div className="flex items-center gap-3">
            {isMobile && (
              <SidebarTrigger className="h-8 w-8 rounded-lg" />
            )}
            {/* Breadcrumb */}
            <nav className="flex items-center gap-1.5 text-sm">
              <button
                onClick={goHome}
                className="text-muted-foreground hover:text-foreground transition-colors font-medium"
              >
                TriveraCore
              </button>
              {currentWorkspace && activeWorkspace !== "cases" && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" />
                  <button
                    onClick={() => enterWorkspace(currentWorkspace)}
                    className="text-muted-foreground hover:text-foreground transition-colors font-medium"
                  >
                    {currentWorkspace.shortLabel}
                  </button>
                </>
              )}
              {activeNavItem && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" />
                  <span className="text-foreground font-semibold">{activeNavItem.label}</span>
                </>
              )}
              {location === "/hub" && !activeNavItem && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" />
                  <span className="text-foreground font-semibold">Dashboard</span>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <SandboxToggle />
            <GlobalSearch />
            <NotificationBell />
          </div>
        </div>

        <SandboxBanner />
        {/* Page content */}
        <main className={location === "/hub" || location === "/" ? "flex-1 overflow-auto" : "flex-1 p-5"}>
          {children}
        </main>
      </SidebarInset>
    </>
  );
}
