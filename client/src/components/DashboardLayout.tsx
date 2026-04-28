import { useAuth } from "@/_core/hooks/useAuth";
import { useSSEStatus, type SSEStatus } from "@/hooks/useSSEStatus";
import { GlobalSearch } from "./GlobalSearch";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { SandboxBanner, SandboxToggle } from "./SandboxBanner";
import { TcBadge } from "@/components/TcBadge";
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
  BarChart2,
  BarChart3,
  Bell,
  ClipboardList,
  BookOpen,
  Briefcase,
  Calendar,
  CheckSquare,
  ChevronRight,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  LayoutDashboard,
  Lock,
  LogOut,
  Map,
  MapPin,
  Network,
  PanelLeft,
  RefreshCw,
  Search,
  Shield,
  Globe2,
  TrendingDown,
  AlertOctagon,
  Users2,
  Bookmark,
  Users,
  Video,
  Clock,
  Zap,
  TrendingUp,
  Inbox,
  Layers,
  Building2,
  GraduationCap,
  ShieldAlert,
  FileSearch,
  HelpCircle,
  HeartPulse,
  Settings,
  Bot,
  Database,
  ShieldCheck,
  Share2,
  Target,
  LayoutGrid,
  UserCheck,
  Scale,
  Fingerprint,
  BookMarked,
  Trash2,
  ScanSearch,
  Radar,
  Rss,
  KeyRound,
  CalendarClock,
  PieChart,
  Sliders,
  ClipboardCheck,
  Megaphone,
  Package,
  Truck,
  Cpu,
  FolderLock,
  ListChecks,
  FileStack,
  Blocks,
  CheckCircle2,
  Upload,
  DollarSign,
  Brain,
  Crosshair,
  FolderKanban,
  Copy,
  Star,
  Wrench,
  HardDrive,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";
import { Button } from "./ui/button";
import NotificationBell from "./NotificationBell";

// ── Nav groups ─────────────────────────────────────────────────────────────
const NAV_GROUPS = [
  {
    label: "Core",
    roles: ["analyst", "manager", "admin"],
    items: [
      { icon: LayoutDashboard, label: "Dashboard",         path: "/hub" },
      { icon: TrendingUp,       label: "Exec Summary",       path: "/exec-summary" },
      { icon: Briefcase,       label: "Case Management",  path: "/cms" },
      { icon: ListChecks,      label: "Analyst Queue",     path: "/analyst-queue" },
      { icon: Search,          label: "Search Builder",    path: "/search-builder" },
      { icon: FileStack,       label: "Report Templates",  path: "/report-templates" },
      { icon: CheckCircle2,    label: "Review Workflow",   path: "/review-workflow" },
      { icon: Inbox,           label: "Service Requests", path: "/service-requests" },
      { icon: Shield,          label: "RAZOR Intelligence",path: "/razor" },
      { icon: BookOpen,        label: "SOP Bot",          path: "/sop-bot" },
      { icon: BarChart3,        label: "Tag Analytics",    path: "/sop-tag-analytics" },
      { icon: CalendarClock,    label: "Review Schedule",  path: "/review-schedule" },
      { icon: BarChart3,        label: "Review Coverage",   path: "/review-coverage" },
      { icon: FileText,         label: "Quarterly Report",  path: "/quarterly-review-report" },
      { icon: GraduationCap,   label: "Training",         path: "/training" },
      { icon: GraduationCap,   label: "Training Plans",    path: "/training/plans" },
      { icon: ClipboardCheck,   label: "Training Quizzes",   path: "/training/quizzes" },
      { icon: Activity,        label: "Activity Log",     path: "/activity-log" },
      { icon: Layers,          label: "Case Stream",      path: "/case-stream" },
      { icon: Megaphone,       label: "Team Updates Hub",  path: "/team-updates" },
      { icon: Package,         label: "Product Catalogue", path: "/product-catalogue" },
    ],
  },
  {
    label: "Intelligence",
    roles: ["analyst", "manager", "admin"],
    items: [
      { icon: Globe2,      label: "Intel Hub",             path: "/intel-hub" },
      { icon: LayoutGrid,  label: "Custom Dashboard",       path: "/custom-dashboard" },
      { icon: Network,     label: "Entity Graph Analysis",  path: "/entity-graph" },
      { icon: Globe,       label: "MonitorCore (3D)",      path: "/globe-intel" },
      { icon: Sliders,      label: "Manage Feeds",          path: "/manage-feeds",    roles: ["admin"] },
      { icon: Rss,         label: "Feed Discovery",        path: "/feed-discovery" },
      { icon: MapPin,      label: "Regional Feed Coverage", path: "/regional-feeds" },
      { icon: Activity,    label: "Feed Health Monitor",   path: "/feed-health",    roles: ["admin"] },
      { icon: Rss,         label: "Feed Onboarding",       path: "/feed-onboarding" },
      { icon: Copy,        label: "Feed Deduplication",    path: "/feed-deduplication",  roles: ["admin"] },
      { icon: Star,        label: "Feed Quality Scoring", path: "/feed-quality" },
      { icon: FileSearch,  label: "Intel Reports",        path: "/intel-report" },
      { icon: Target,      label: "Collection Planning",   path: "/intel-collection-plan" },
      { icon: ClipboardList, label: "Country Risk Assessment", path: "/country-risk-assessment" },
      { icon: AlertOctagon, label: "Monitoring Searches",  path: "/monitoring-searches" },
      { icon: TrendingDown, label: "Monitoring Escalation", path: "/monitoring-escalation" },
      { icon: Eye,         label: "Online Risk Profile",  path: "/online-risk-profile" },
      { icon: Network,     label: "Financial Intelligence", path: "/financial-intelligence" },
    ],
  },
  {
    label: "Operations",
    roles: ["manager", "admin"],
    items: [
      { icon: BarChart2,   label: "T&D Dashboard",        path: "/td-dashboard" },
      { icon: Users2,      label: "Team Workload",         path: "/team-workload" },
      { icon: FileText,    label: "Reports Dashboard",    path: "/reports" },
      { icon: Calendar,    label: "Schedule",             path: "/cms/schedule" },
      { icon: Clock,       label: "Hours Capacity",       path: "/hours-capacity" },
      { icon: TrendingUp,  label: "Report Builder",       path: "/automated-reports" },
      { icon: FileText,    label: "Weekly Recap",          path: "/weekly-recap" },
      { icon: Calendar,    label: "Weekly Report",         path: "/weekly-report" },
      { icon: BarChart2,   label: "Monthly Report",        path: "/monthly-report" },
      { icon: BarChart2,   label: "Scorecard",            path: "/scorecard" },
      { icon: DollarSign,  label: "Cost ScoreCard",       path: "/cost-scorecard" },
      { icon: Bookmark,    label: "Saved Snapshots",      path: "/saved-snapshots" },
      { icon: CalendarClock, label: "Analyst Schedules",     path: "/analyst-schedules" },
      { icon: PieChart,     label: "Coverage Report",       path: "/analyst-coverage" },
      { icon: Upload,       label: "Bulk Team Upload",      path: "/bulk-team-upload" },
      { icon: FolderKanban, label: "Project Dashboard",    path: "/projects" },
    ],
  },
  {
    label: "Compliance",
    roles: ["manager", "admin"],
    items: [
      { icon: ShieldCheck, label: "Compliance Hub",       path: "/compliance" },
      { icon: ClipboardCheck, label: "Compliance Workspace", path: "/compliance-workspace" },
      { icon: FolderLock, label: "Document Vault", path: "/compliance-vault" },
      { icon: RefreshCw,   label: "Periodic Reviews",     path: "/periodic-reviews" },
      { icon: Building2,   label: "Financial Investigations", path: "/financial-investigations" },
      { icon: Shield,       label: "MCA/RCSA Attestation",    path: "/attestation" },
      { icon: Brain,        label: "AI Governance",             path: "/ai-governance" },
      { icon: Crosshair,    label: "Executive Intelligence",    path: "/exec-intel" },
      { icon: ShieldCheck,  label: "KYC / AML Intelligence",   path: "/kyc-aml" },
      { icon: Users,        label: "HR Investigations",         path: "/hr-investigations" },
      { icon: FileText,     label: "Investigation Case Files",  path: "/investigation-case-files" },
      { icon: Truck,          label: "Supply Chain Investigations", path: "/supply-chain" },
      { icon: Fingerprint,    label: "Background Investigations",  path: "/background-investigations" },
      { icon: Shield,         label: "Detection Engine",            path: "/detection-engine" },
      { icon: Radar,          label: "OSINT Search",                 path: "/osint-search" },
      { icon: Wrench,         label: "OSINT Tool Registry",           path: "/osint-tool-registry" },
      { icon: ShieldCheck,    label: "Cybersec Skills KB",             path: "/cybersec-skills" },
      { icon: Rss,            label: "Threat Intel Feed",             path: "/threat-intel" },
      { icon: Database,       label: "KQL Query Library",              path: "/kql-library" },
      { icon: Crosshair,     label: "MITRE ATT&CK Matrix",            path: "/mitre-matrix" },
      { icon: Target,        label: "IoC Lookup",                      path: "/ioc-lookup" },
      { icon: BookOpen,      label: "Investigation Playbooks",         path: "/investigation-playbooks" },
      { icon: Shield,        label: "STIX/TAXII Feeds",                path: "/stix-feeds" },
      { icon: FileText,      label: "Threat Reports",                  path: "/threat-reports" },
      { icon: Bell,          label: "Feed Health Alerts",              path: "/feed-alerts" },
      { icon: Activity,      label: "Investigation Timeline",          path: "/investigation-timeline" },
      { icon: AlertTriangle, label: "ISO Audit",           path: "/iso-audit" },
      { icon: Shield,         label: "DORA Audit",           path: "/dora-audit" },
      { icon: FileSearch,     label: "Findings Register",    path: "/findings-register" },
      { icon: Scale,       label: "GDPR Compliance",      path: "/gdpr-compliance" },
      { icon: BookMarked,  label: "GDPR Breach Register", path: "/gdpr-breach" },
      { icon: ShieldCheck, label: "GDPR Case Gating",    path: "/gdpr-case-gating" },
      { icon: ScanSearch,  label: "Subject Monitoring",   path: "/subject-monitoring" },
      { icon: Fingerprint, label: "Entity Register",      path: "/entity-register" },
      { icon: Database,    label: "Country Risk Register", path: "/country-risk" },
      { icon: Trash2,      label: "PII Removal",          path: "/pii-removal" },
    ],
  },
  {
    label: "Platform",
    roles: ["manager", "admin"],
    items: [
      { icon: ExternalLink, label: "Stakeholder Portals", path: "/stakeholder-portals" },
      { icon: Bell,         label: "Notification Rules",  path: "/notification-rules" },
      { icon: Zap,          label: "Integrations",        path: "/workspace-integrations" },
      { icon: Building2,    label: "Build Your Platform",  path: "/build-your-own" },
      { icon: Blocks,        label: "Template Manager",    path: "/template-manager" },
    ],
  },
  {
    label: "Admin",
    roles: ["admin"],
    items: [
      { icon: LayoutDashboard, label: "My Dashboard",       path: "/my-dashboard" },
      { icon: LayoutGrid,  label: "Admin Console",        path: "/admin" },
      { icon: HeartPulse, label: "System Health",         path: "/system-health" },
      { icon: Activity, label: "Ops Health",             path: "/ops-health" },
      { icon: Cpu,        label: "Job Monitor",           path: "/job-monitor" },
      { icon: ShieldAlert, label: "Security Log",          path: "/security-log" },
      { icon: UserCheck,  label: "Identity Governance",    path: "/identity-governance" },
      { icon: Globe,      label: "SaaS Clients",          path: "/saas-admin" },
      { icon: Bot,        label: "AI Analysts",           path: "/ai-analysts" },
      { icon: Share2,     label: "Workspace Sharing",     path: "/workspace-sharing" },
      { icon: KeyRound,   label: "API Keys",               path: "/api-keys" },
      { icon: Settings,   label: "Deployment Settings",    path: "/deployment-settings" },
      { icon: Cpu,        label: "AI Provider Settings",   path: "/ai-provider-settings" },
      { icon: BarChart3,   label: "Team Analytics",          path: "/team-analytics" },
      { icon: Inbox,        label: "Inquiry Management",     path: "/inquiry-management" },
      { icon: LayoutDashboard, label: "Dashboard Presets",    path: "/admin/dashboard-presets" },
      { icon: Globe,      label: "Domain Management",     path: "/admin/domains" },
      { icon: ShieldCheck, label: "MCP Security",          path: "/admin/mcp-security" },
      { icon: HardDrive,   label: "Data Export & Backup",  path: "/data-export" },
      { icon: Activity,     label: "SSE Event Log",         path: "/sse-event-log" },
    ],
  },
  {
    label: "Support",
    roles: ["analyst", "manager", "admin"],
    items: [
      { icon: HelpCircle, label: "Help Centre",           path: "/help" },
      { icon: Layers,     label: "System Presentation",   path: "/system-presentation" },
      { icon: BookOpen,   label: "Platform Docs",          path: "/platform-docs",    roles: ["manager", "admin"] },
    ],
  },
  {
    label: "Public Pages",
    roles: ["manager", "admin"],
    items: [
      { icon: Eye,        label: "Demo Mode",             path: "/demo", external: true },
      { icon: Network,    label: "How It Works",          path: "/how-it-works", external: true },
    ],
  },
];

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 240;
const MIN_WIDTH = 200;
const MAX_WIDTH = 360;

export default function DashboardLayout({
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
          {/* Logo mark */}
          <div className="flex flex-col items-center gap-5">
            <TcBadge size={56} />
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
      <DashboardLayoutContent setSidebarWidth={setSidebarWidth} moduleStatus={moduleStatus} orgConfig={orgConfig}>
        {children}
      </DashboardLayoutContent>
    </SidebarProvider>
  );
}

type OrgConfig = {
  platformName?: string;
  platformTagline?: string;
  accentColor?: string;
  activeModules?: string[];
  defaultLanding?: string;
} | null;

type DashboardLayoutContentProps = {
  children: React.ReactNode;
  setSidebarWidth: (width: number) => void;
  moduleStatus: Record<string, boolean>;
  orgConfig: OrgConfig;
};

function DashboardLayoutContent({ children, setSidebarWidth, moduleStatus, orgConfig }: DashboardLayoutContentProps) {
  const { user, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const { state, toggleSidebar } = useSidebar();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);

  // Role resolution
  const dbRole = (user as any)?.role ?? "user";
  const navRole = dbRole === "admin" ? "admin" : dbRole === "manager" ? "manager" : "analyst";

  // RAZOR escalation badge — count of active (non-dismissed) escalated entries
  const { data: razorStats } = trpc.razor.getDashboardStats.useQuery(undefined, {
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
  const razorEscalationCount = razorStats?.criticalAlerts24h ?? 0;

  // Filter groups by role and module gating
  const visibleGroups = NAV_GROUPS
    .map(group => ({
      ...group,
      items: group.roles.includes(navRole)
        ? group.items.filter(item => {
            // Per-item role override: if the item defines its own roles array, check it
            if ((item as any).roles && !((item as any).roles as string[]).includes(navRole)) return false;
            // Derive module key from path: strip leading slash, replace hyphens with underscores
            const moduleKey = item.path.replace(/^\//, "").replace(/-/g, "_");
            // If moduleStatus has an explicit false for this key, hide it
            if (moduleKey in moduleStatus) return (moduleStatus as Record<string, boolean>)[moduleKey] !== false;
            // Org-level module gating: if org config has activeModules, only show those
            if (orgConfig?.activeModules && orgConfig.activeModules.length > 0) {
              // Map path to module ID (strip leading slash, keep hyphens as-is for matching)
              const pathId = item.path.replace(/^\//, "");
              const isActive = orgConfig.activeModules.some(
                m => m === pathId || m === moduleKey || pathId.startsWith(m)
              );
              if (!isActive) return false;
            }
            return true;
          })
        : [],
    }))
    .filter(group => group.items.length > 0);

  // Flat list for active item lookup
  const allItems = visibleGroups.flatMap(g => g.items);
  const activeMenuItem = allItems.find(item => item.path === location);
  const isMobile = useIsMobile();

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

  const roleBadge = navRole === "admin" ? { label: "Admin", color: "oklch(0.680 0.200 300 / 20%)", text: "oklch(0.760 0.160 300)" }
    : navRole === "manager" ? { label: "Manager", color: "oklch(0.620 0.230 250 / 20%)", text: "oklch(0.720 0.180 250)" }
    : { label: "Analyst", color: "oklch(0.680 0.180 145 / 20%)", text: "oklch(0.760 0.150 145)" };

  return (
    <>
      {/* Skip to main content link for keyboard/screen reader users */}
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[9999] focus:bg-primary focus:text-primary-foreground focus:px-4 focus:py-2 focus:rounded-md focus:text-sm focus:font-medium">Skip to main content</a>
      <div className="relative" ref={sidebarRef}>
        <Sidebar collapsible="icon" disableTransition={isResizing}
          style={{ borderRight: "1px solid oklch(1 0 0 / 6%)" }}>

          {/* ── Sidebar header ─────────────────────────────────────────── */}
          <SidebarHeader style={{ height: 56, borderBottom: "1px solid oklch(1 0 0 / 6%)" }}>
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

              {isCollapsed ? (
                <TcBadge size={24} className="mx-auto" />
              ) : (
                <>
                  {/* Brand — TC badge + wordmark */}
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <TcBadge size={24} />
                    <span className="font-bold text-sm tracking-tight text-foreground truncate">TriveraCore</span>
                  </div>
                </>
              )}
            </div>
          </SidebarHeader>

          {/* ── Sidebar nav ────────────────────────────────────────────── */}
          <SidebarContent className="gap-0 py-2">
            {visibleGroups.map((group) => {
              // Check if any item in this group is active
              const hasActiveItem = group.items.some(item =>
                item.path === "/cms"
                  ? location === "/cms" || location.startsWith("/cms/")
                  : location === item.path
              );
              // "Core" section always open by default
              const defaultOpen = group.label === "Core" || hasActiveItem;

              return (
                <Collapsible key={group.label} defaultOpen={defaultOpen} className="group/collapsible">
                  <SidebarGroup className="p-0 px-1.5 py-0.5">
                    {!isCollapsed && (
                      <CollapsibleTrigger asChild>
                        <SidebarGroupLabel
                          className="nav-section-label px-1.5 cursor-pointer select-none hover:text-foreground transition-colors"
                        >
                          <span className="flex-1">{group.label}</span>
                          <ChevronRight className="h-3 w-3 shrink-0 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                        </SidebarGroupLabel>
                      </CollapsibleTrigger>
                    )}
                    <CollapsibleContent>
                      <SidebarGroupContent>
                        <SidebarMenu className="gap-0.5">
                          {group.items.map(item => {
                            const isActive = item.path === "/cms"
                              ? location === "/cms" || location.startsWith("/cms/")
                              : location === item.path;
                            const isExternal = (item as any).external === true;
                            return (
                              <SidebarMenuItem key={item.path}>
                                <SidebarMenuButton
                                  isActive={isActive}
                                  onClick={() => {
                                    if (isExternal) {
                                      window.open(item.path, "_blank", "noopener,noreferrer");
                                    } else {
                                      setLocation(item.path);
                                    }
                                  }}
                                  tooltip={item.label}
                                  className="h-8 gap-2.5 rounded-md transition-all font-normal text-sm"
                                  style={isActive ? {
                                    background: "oklch(0.620 0.230 250 / 12%)",
                                    color: "var(--primary)",
                                  } : {}}
                                >
                                  <item.icon
                                    className="h-3.5 w-3.5 shrink-0"
                                    style={isActive ? { color: "var(--primary)" } : { color: "var(--muted-foreground)" }}
                                  />
                                  <span className="truncate flex-1">{item.label}</span>
                                  {isExternal && !isCollapsed && (
                                    <ExternalLink className="h-3 w-3 shrink-0 opacity-40" />
                                  )}
                                  {item.path === "/razor" && razorEscalationCount > 0 && (
                                    <span
                                      className="shrink-0 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center"
                                      style={{ background: "oklch(0.600 0.230 25 / 90%)", color: "#fff" }}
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
                    </CollapsibleContent>
                  </SidebarGroup>
                </Collapsible>
              );
            })}
          </SidebarContent>

          {/* ── Sidebar footer — user profile ──────────────────────────── */}
          <SidebarFooter style={{ borderTop: "1px solid oklch(1 0 0 / 6%)", padding: "10px 10px" }}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="flex items-center gap-2.5 rounded-lg px-2 py-2 w-full text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onMouseEnter={e => (e.currentTarget.style.background = "var(--accent)")}
                  onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                >
                  <Avatar className="h-7 w-7 shrink-0" style={{ border: "1px solid var(--border)" }}>
                    <AvatarFallback className="text-xs font-semibold" style={{ background: "oklch(0.620 0.230 250 / 20%)", color: "var(--primary)" }}>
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
                  onClick={logout}
                  className="cursor-pointer text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Sign out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {/* SSE Connection Indicator */}
            <div className="flex items-center gap-1.5 px-2 pt-1">
              <SSEIndicator collapsed={isCollapsed} />
            </div>
          </SidebarFooter>
        </Sidebar>

        {/* Resize handle */}
        <div
          className={`absolute top-0 right-0 w-1 h-full cursor-col-resize transition-colors ${isCollapsed ? "hidden" : ""}`}
          onMouseDown={() => { if (!isCollapsed) setIsResizing(true); }}
          style={{ zIndex: 50 }}
          onMouseEnter={e => (e.currentTarget.style.background = "oklch(0.620 0.230 250 / 30%)")}
          onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
        />
      </div>

      {/* ── Main content area ─────────────────────────────────────────────── */}
      <SidebarInset>
        {/* Top bar */}
        <div
          className="flex h-14 items-center justify-between px-4 sticky top-0 z-40"
          style={{
            background: "oklch(0.095 0.010 250 / 95%)",
            borderBottom: "1px solid oklch(1 0 0 / 6%)",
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
                onClick={() => setLocation("/hub")}
                className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors font-medium"
              >
                <TcBadge size={18} />
                TriveraCore
              </button>
              {location !== "/hub" && activeMenuItem && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" />
                  <span className="text-foreground font-semibold">{activeMenuItem.label}</span>
                </>
              )}
              {location === "/hub" && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" />
                  <span className="text-foreground font-semibold">TriveraCore Dashboard</span>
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
        <main id="main-content" className={location === "/hub" || location === "/" ? "flex-1 overflow-auto" : "flex-1 p-5"}>
          {children}
        </main>
      </SidebarInset>
    </>
  );
}

/* ── SSE Connection Indicator ─────────────────────────────────────── */
function SSEIndicator({ collapsed }: { collapsed: boolean }) {
  const status = useSSEStatus();
  const cfg: Record<SSEStatus, { color: string; pulse: boolean; label: string }> = {
    connected:    { color: "#2ed573", pulse: false, label: "Live" },
    connecting:   { color: "#ffa502", pulse: true,  label: "Connecting" },
    disconnected: { color: "#636e72", pulse: false, label: "Offline" },
  };
  const c = cfg[status];
  return (
    <div className="flex items-center gap-1.5" title={`Real-time: ${c.label}`}>
      <span
        className="block w-1.5 h-1.5 rounded-full shrink-0"
        style={{
          background: c.color,
          boxShadow: c.pulse ? `0 0 4px ${c.color}` : "none",
          animation: c.pulse ? "pulse-dot 1.5s ease-in-out infinite" : "none",
        }}
      />
      {!collapsed && (
        <span className="text-[10px] text-muted-foreground">{c.label}</span>
      )}
      <style>{`@keyframes pulse-dot { 0%,100% { opacity:1 } 50% { opacity:0.4 } }`}</style>
    </div>
  );
}
