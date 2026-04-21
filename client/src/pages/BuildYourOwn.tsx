/**
 * Build Your Own Platform — Business Configurator
 * Lets businesses select modules, set branding, and generate a custom TriveraCore instance.
 */
import { useState, useCallback, useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import {
  CheckSquare, Square, Layers, Palette, Eye, Save, RotateCcw,
  ChevronRight, Zap, Shield, BarChart2, FileText, Users, Globe,
  AlertTriangle, Search, BookOpen, Settings, Activity, Cpu,
  TrendingUp, Lock, Bell, Map, Database, Briefcase, Award,
  MessageSquare, Calendar, Clock, Download, Star, ArrowRight,
  Building2, Sparkles, Check, Info, Users2, Loader2
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

// ── Module catalogue ──────────────────────────────────────────────────────────
const MODULE_CATEGORIES = [
  "Intelligence",
  "Case Management",
  "Compliance",
  "Reports & Analytics",
  "Operations",
  "Admin & Platform",
] as const;

type ModuleCategory = typeof MODULE_CATEGORIES[number];

interface PlatformModule {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  category: ModuleCategory;
  tier: "core" | "professional" | "enterprise";
  route: string;
  tags: string[];
}

const ALL_MODULES: PlatformModule[] = [
  // Intelligence
  { id: "razor", title: "RAZOR Intelligence", description: "Real-time OSINT feed with AI threat classification, escalation workflow, and shift briefs.", icon: <Zap className="w-5 h-5" />, category: "Intelligence", tier: "core", route: "/razor", tags: ["OSINT", "AI", "Threat"] },
  { id: "globe-intel", title: "MonitorCore Globe", description: "3D global threat monitoring with choropleth risk layers, arc vectors, and live event pins.", icon: <Globe className="w-5 h-5" />, category: "Intelligence", tier: "professional", route: "/globe-intel", tags: ["Globe", "Monitoring", "Maps"] },
  { id: "country-risk", title: "Country Risk Register", description: "Structured country risk assessments with political stability, security, and travel advisory scores.", icon: <Map className="w-5 h-5" />, category: "Intelligence", tier: "core", route: "/country-risk", tags: ["Risk", "Countries"] },
  { id: "geo-intel", title: "Geo Intel Map", description: "Interactive geospatial intelligence map with location monitoring and entity tracking.", icon: <Map className="w-5 h-5" />, category: "Intelligence", tier: "professional", route: "/geo-intel-map", tags: ["Maps", "Geospatial"] },
  { id: "intel-registers", title: "Intel Registers", description: "Structured intelligence registers for entities, locations, and subjects of interest.", icon: <Database className="w-5 h-5" />, category: "Intelligence", tier: "core", route: "/intel-registers", tags: ["Registers", "Entities"] },
  { id: "watchlist", title: "Watchlist & Monitoring", description: "Subject monitoring with automated alerts, adverse media, and sanctions screening.", icon: <Search className="w-5 h-5" />, category: "Intelligence", tier: "professional", route: "/subject-monitoring", tags: ["Watchlist", "Screening"] },
  { id: "location-monitor", title: "Location Monitor", description: "Real-time location intelligence with geofencing and movement pattern analysis.", icon: <Activity className="w-5 h-5" />, category: "Intelligence", tier: "enterprise", route: "/location-monitor", tags: ["Location", "Realtime"] },

  // Case Management
  { id: "cases", title: "Case Management", description: "Full case lifecycle management with assignment, SLA tracking, and audit trail.", icon: <Briefcase className="w-5 h-5" />, category: "Case Management", tier: "core", route: "/cases", tags: ["Cases", "SLA"] },
  { id: "case-stream", title: "Case Stream", description: "Live activity feed across all cases with @mentions, comments, and notifications.", icon: <MessageSquare className="w-5 h-5" />, category: "Case Management", tier: "core", route: "/case-stream", tags: ["Activity", "Collaboration"] },
  { id: "service-requests", title: "Service Requests", description: "Structured service request intake with approval workflows and SLA management.", icon: <Bell className="w-5 h-5" />, category: "Case Management", tier: "core", route: "/service-requests", tags: ["Requests", "Workflow"] },
  { id: "periodic-reviews", title: "Periodic Reviews", description: "Scheduled review cycles for entities, cases, and compliance obligations.", icon: <Calendar className="w-5 h-5" />, category: "Case Management", tier: "professional", route: "/periodic-reviews", tags: ["Reviews", "Compliance"] },

  // Compliance
  { id: "compliance-hub", title: "Compliance Hub", description: "Centralised compliance dashboard with ISO, GDPR, and regulatory obligation tracking.", icon: <Shield className="w-5 h-5" />, category: "Compliance", tier: "core", route: "/compliance-hub", tags: ["ISO", "GDPR", "Regulatory"] },
  { id: "iso-audit", title: "ISO Audit Tracker", description: "ISO 27001/9001 audit management with evidence collection and non-conformance tracking.", icon: <Award className="w-5 h-5" />, category: "Compliance", tier: "professional", route: "/iso-audit-tracker", tags: ["ISO", "Audit"] },
  { id: "gdpr", title: "GDPR Compliance", description: "Data protection management, breach register, and subject access request handling.", icon: <Lock className="w-5 h-5" />, category: "Compliance", tier: "professional", route: "/gdpr-compliance", tags: ["GDPR", "Data Protection"] },
  { id: "identity-gov", title: "Identity Governance", description: "User access reviews, privilege management, and identity lifecycle controls.", icon: <Users className="w-5 h-5" />, category: "Compliance", tier: "enterprise", route: "/identity-governance", tags: ["IAM", "Access"] },

  // Reports & Analytics
  { id: "exec-summary", title: "Executive Summary", description: "Auto-generated executive briefings with KPI trends, risk indicators, and action items.", icon: <TrendingUp className="w-5 h-5" />, category: "Reports & Analytics", tier: "core", route: "/exec-summary", tags: ["Executive", "KPIs"] },
  { id: "reports", title: "Intelligence Reports", description: "Structured report generation for DD, risk assessments, financial crime, and crypto.", icon: <FileText className="w-5 h-5" />, category: "Reports & Analytics", tier: "core", route: "/reports", tags: ["Reports", "DD"] },
  { id: "scorecard", title: "Scorecard", description: "Team and individual performance scorecards with configurable metrics and targets.", icon: <BarChart2 className="w-5 h-5" />, category: "Reports & Analytics", tier: "professional", route: "/scorecard", tags: ["Performance", "Metrics"] },
  { id: "financial-intel", title: "Financial Intelligence", description: "Financial crime analytics, transaction monitoring, and suspicious activity reporting.", icon: <TrendingUp className="w-5 h-5" />, category: "Reports & Analytics", tier: "enterprise", route: "/financial-intelligence", tags: ["FinCrime", "AML"] },

  // Operations
  { id: "sop-bot", title: "SOP Bot", description: "AI-powered SOP assistant that answers procedural questions from your document library.", icon: <BookOpen className="w-5 h-5" />, category: "Operations", tier: "core", route: "/sop-bot", tags: ["AI", "SOPs", "Knowledge"] },
  { id: "activity-log", title: "Activity Log", description: "Comprehensive audit log of all user actions, system events, and data changes.", icon: <Clock className="w-5 h-5" />, category: "Operations", tier: "core", route: "/activity-log", tags: ["Audit", "Logging"] },
  { id: "training", title: "Training Centre", description: "Structured training modules, assessments, and certification tracking for your team.", icon: <BookOpen className="w-5 h-5" />, category: "Operations", tier: "professional", route: "/training-centre", tags: ["Training", "LMS"] },
  { id: "ai-analysts", title: "AI Analysts", description: "Configurable AI analyst personas for automated intelligence processing and report drafting.", icon: <Cpu className="w-5 h-5" />, category: "Operations", tier: "enterprise", route: "/ai-analysts", tags: ["AI", "Automation"] },

  // Admin & Platform
  { id: "my-dashboard", title: "My Dashboard", description: "Personalised drag-and-drop dashboard where each user curates their own module view.", icon: <Layers className="w-5 h-5" />, category: "Admin & Platform", tier: "core", route: "/my-dashboard", tags: ["Personal", "Customisation"] },
  { id: "admin-console", title: "Admin Console", description: "Full platform administration: users, tenants, roles, AI config, and system health.", icon: <Settings className="w-5 h-5" />, category: "Admin & Platform", tier: "core", route: "/admin-console", tags: ["Admin", "Users"] },
  { id: "system-health", title: "System Health", description: "Real-time infrastructure monitoring, API health checks, and performance metrics.", icon: <Activity className="w-5 h-5" />, category: "Admin & Platform", tier: "professional", route: "/system-health", tags: ["Health", "Monitoring"] },
];

const TIER_COLORS = {
  core:         { bg: "bg-blue-900/30",   border: "border-blue-700/50",   text: "text-primary",   label: "Core" },
  professional: { bg: "bg-purple-900/30", border: "border-purple-700/50", text: "text-purple-300", label: "Professional" },
  enterprise:   { bg: "bg-amber-900/30",  border: "border-amber-700/50",  text: "text-amber-300",  label: "Enterprise" },
};

const ACCENT_COLORS = [
  { id: "blue",   label: "TriveraBlue",  hex: "#1e90ff", preview: "bg-blue-500" },
  { id: "purple", label: "DeepPurple",   hex: "#9c5fff", preview: "bg-purple-500" },
  { id: "green",  label: "OperationsGreen", hex: "#2ed573", preview: "bg-green-500" },
  { id: "orange", label: "AlertOrange",  hex: "#ffa502", preview: "bg-orange-500" },
  { id: "red",    label: "CriticalRed",  hex: "#ff4757", preview: "bg-red-500" },
  { id: "cyan",   label: "CyberCyan",    hex: "#00d2ff", preview: "bg-cyan-400" },
];

const DEFAULT_SELECTED = new Set(
  ALL_MODULES.filter(m => m.tier === "core").map(m => m.id)
);

interface PlatformConfig {
  name: string;
  tagline: string;
  accentColor: string;
  selectedModules: string[];
  defaultLanding: string;
  createdAt?: number;
}

export default function BuildYourOwn() {
  const [activeCategory, setActiveCategory] = useState<ModuleCategory | "All">("All");
  const [selectedModules, setSelectedModules] = useState<Set<string>>(new Set(DEFAULT_SELECTED));
  const [platformName, setPlatformName] = useState("TriveraCore");
  const [platformTagline, setPlatformTagline] = useState("Intelligence. Operations. Control.");
  const [accentColor, setAccentColor] = useState("blue");
  const [defaultLanding, setDefaultLanding] = useState("my-dashboard");
  const [activeTab, setActiveTab] = useState<"modules" | "branding" | "preview">("modules");
  const [savedConfigs, setSavedConfigs] = useState<PlatformConfig[]>([]);
  const [isOrgSave, setIsOrgSave] = useState(false);
  const { user } = useAuth();
  const isAdmin = (user as any)?.role === 'admin';

  const saveMut = trpc.razor.savePlatformConfig.useMutation({
    onSuccess: () => {
      toast.success("Platform configuration saved successfully");
      setSavedConfigs(prev => [{
        name: platformName,
        tagline: platformTagline,
        accentColor,
      selectedModules: Array.from(selectedModules),
        defaultLanding,
        createdAt: Date.now(),
      }, ...prev.slice(0, 4)]);
    },
    onError: (e) => toast.error(e.message),
  });

  const saveOrgMut = trpc.razor.saveOrgPlatformConfig.useMutation({
    onSuccess: () => {
      toast.success('Organisation platform config saved — all users will see this configuration');
    },
    onError: (e) => toast.error(e.message),
  });

  const { data: orgConfig, isLoading } = trpc.razor.getOrgPlatformConfig.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: remoteConfigs } = trpc.razor.getPlatformConfigs.useQuery(undefined, { staleTime: STALE_STANDARD });

  useEffect(() => {
    if (remoteConfigs && remoteConfigs.length > 0) {
      setSavedConfigs(remoteConfigs as PlatformConfig[]);
    }
  }, [remoteConfigs]);

  useEffect(() => {
    if (orgConfig) {
      const cfg = orgConfig as any;
      if (cfg.platformName) setPlatformName(cfg.platformName);
      if (cfg.platformTagline) setPlatformTagline(cfg.platformTagline);
      if (cfg.accentColor) setAccentColor(cfg.accentColor);
      if (cfg.activeModules && Array.isArray(cfg.activeModules)) {
        setSelectedModules(new Set(cfg.activeModules));
      }
      if (cfg.defaultLanding) setDefaultLanding(cfg.defaultLanding);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgConfig]);

  const toggleModule = useCallback((id: string) => {
    setSelectedModules(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectAll = (category: ModuleCategory | "All") => {
    const ids = ALL_MODULES
      .filter(m => category === "All" || m.category === category)
      .map(m => m.id);
    setSelectedModules(prev => new Set(Array.from(prev).concat(ids)));
  };

  const deselectAll = (category: ModuleCategory | "All") => {
    const idsToRemove = new Set(
      ALL_MODULES
        .filter(m => category === "All" || m.category === category)
        .map(m => m.id)
    );
    setSelectedModules(prev => new Set(Array.from(prev).filter(id => !idsToRemove.has(id))));
  };

  const resetToDefaults = () => {
    setSelectedModules(new Set(DEFAULT_SELECTED));
    setPlatformName("TriveraCore");
    setPlatformTagline("Intelligence. Operations. Control.");
    setAccentColor("blue");
    setDefaultLanding("my-dashboard");
    toast.success("Reset to defaults");
  };

  const handleSave = () => {
    const modules = Array.from(selectedModules);
    saveMut.mutate({ config: { name: platformName, tagline: platformTagline, accentColor, selectedModules: modules, defaultLanding } });
    if (isOrgSave && isAdmin) {
      saveOrgMut.mutate({ config: { platformName, platformTagline, accentColor, activeModules: modules, defaultLanding } });
    }
  };

  const loadConfig = (cfg: PlatformConfig) => {
    setPlatformName(cfg.name);
    setPlatformTagline(cfg.tagline);
    setAccentColor(cfg.accentColor);
    setSelectedModules(new Set(cfg.selectedModules));
    setDefaultLanding(cfg.defaultLanding);
    toast.success(`Loaded: ${cfg.name}`);
  };

  const filteredModules = ALL_MODULES.filter(
    m => activeCategory === "All" || m.category === activeCategory
  );

  const selectedCount = selectedModules.size;
  const accent = ACCENT_COLORS.find(c => c.id === accentColor) ?? ACCENT_COLORS[0];
  const selectedArray = Array.from(selectedModules);

  return (
    <div className="flex flex-col h-full bg-background text-foreground overflow-hidden" style={{ fontFamily: "'Inter', sans-serif" }}>

      {/* ── Header ── */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-border bg-background/90 backdrop-blur-sm shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: accent.hex + "33", border: `1px solid ${accent.hex}55` }}>
            <Building2 className="w-4 h-4" style={{ color: accent.hex }} />
          </div>
          <div>
            <h1 className="font-bold text-sm text-foreground">Build Your Own Platform</h1>
            <p className="text-xs text-muted-foreground">Configure, brand, and deploy your custom TriveraCore instance</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={resetToDefaults} className="text-muted-foreground hover:text-foreground text-xs gap-1.5">
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </Button>
          {isAdmin && (
            <button
              onClick={() => setIsOrgSave(v => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border transition-colors ${
                isOrgSave
                  ? "bg-amber-500/20 border-amber-500/50 text-amber-300"
                  : "bg-card border-border text-muted-foreground hover:text-foreground"
              }`}
              title="When enabled, saving will apply this config to all users in your organisation"
            >
              <Users2 className="w-3.5 h-3.5" />
              {isOrgSave ? "Org-wide ON" : "Org-wide OFF"}
            </button>
          )}
          <Button size="sm" onClick={handleSave} disabled={saveMut.isPending || saveOrgMut.isPending} className="text-xs gap-1.5" style={{ background: accent.hex, color: "#fff" }}>
            <Save className="w-3.5 h-3.5" />
            {(saveMut.isPending || saveOrgMut.isPending) ? "Saving..." : isOrgSave && isAdmin ? "Save to Org" : "Save Configuration"}
          </Button>
        </div>
      </div>

      {/* ── Tab bar ── */}
      <div className="flex items-center gap-0 border-b border-border bg-background/40 shrink-0">
        {(["modules", "branding", "preview"] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex items-center gap-1.5 px-5 py-2.5 text-xs font-mono uppercase tracking-wider border-b-2 transition-colors ${
              activeTab === tab
                ? "border-current text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
            style={activeTab === tab ? { borderColor: accent.hex, color: accent.hex } : {}}
          >
            {tab === "modules" && <Layers className="w-3.5 h-3.5" />}
            {tab === "branding" && <Palette className="w-3.5 h-3.5" />}
            {tab === "preview" && <Eye className="w-3.5 h-3.5" />}
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
            {tab === "modules" && (
              <span className="ml-1 px-1.5 py-0.5 rounded text-xs font-bold" style={{ background: accent.hex + "33", color: accent.hex }}>
                {selectedCount}
              </span>
            )}
          </button>
        ))}
        <div className="ml-auto px-4 flex items-center gap-2 text-xs text-muted-foreground font-mono">
          <Sparkles className="w-3.5 h-3.5" style={{ color: accent.hex }} />
          <span>{selectedCount} modules selected</span>
        </div>
      </div>

      {/* ── Content ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Modules tab ── */}
        {activeTab === "modules" && (
          <div className="flex flex-1 overflow-hidden">
            {/* Category sidebar */}
            <div className="w-48 shrink-0 border-r border-border bg-background/80 flex flex-col overflow-hidden">
              <div className="px-3 py-2 border-b border-border">
                <span className="text-muted-foreground text-xs font-mono uppercase tracking-wider">Categories</span>
              </div>
              <ScrollArea className="flex-1">
                <div className="py-2 px-2 space-y-0.5">
                  {(["All", ...MODULE_CATEGORIES] as const).map(cat => {
                    const count = cat === "All"
                      ? ALL_MODULES.filter(m => selectedModules.has(m.id)).length
                      : ALL_MODULES.filter(m => m.category === cat && selectedModules.has(m.id)).length;
                    const total = cat === "All" ? ALL_MODULES.length : ALL_MODULES.filter(m => m.category === cat).length;
                    return (
                      <button
                        key={cat}
                        onClick={() => setActiveCategory(cat as any)}
                        className={`w-full flex items-center justify-between px-2 py-1.5 rounded text-xs transition-all ${
                          activeCategory === cat
                            ? "bg-card text-foreground"
                            : "text-muted-foreground hover:text-foreground hover:bg-background"
                        }`}
                      >
                        <span className="font-mono truncate">{cat}</span>
                        <span className="text-xs font-bold shrink-0 ml-1" style={{ color: count === total ? accent.hex : undefined }}>
                          {count}/{total}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </ScrollArea>
              <div className="border-t border-border p-2 space-y-1">
                <button onClick={() => selectAll(activeCategory)} className="w-full text-xs font-mono text-muted-foreground hover:text-foreground py-1 px-2 rounded hover:bg-card transition-colors text-left">
                  + Select all
                </button>
                <button onClick={() => deselectAll(activeCategory)} className="w-full text-xs font-mono text-muted-foreground hover:text-foreground py-1 px-2 rounded hover:bg-card transition-colors text-left">
                  − Deselect all
                </button>
              </div>
            </div>

            {/* Module grid */}
            <ScrollArea className="flex-1">
              <div className="p-4 grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
                {filteredModules.map(mod => {
                  const selected = selectedModules.has(mod.id);
                  const tier = TIER_COLORS[mod.tier];
                  return (
                    <button
                      key={mod.id}
                      onClick={() => toggleModule(mod.id)}
                      className={`relative text-left p-4 rounded-lg border transition-all ${
                        selected
                          ? "bg-card/80 border-border"
                          : "bg-background/40 border-border hover:border-border hover:bg-background/60"
                      }`}
                      style={selected ? { borderColor: accent.hex + "66", boxShadow: `0 0 0 1px ${accent.hex}22` } : {}}
                    >
                      {/* Selection indicator */}
                      <div className="absolute top-3 right-3">
                        {selected
                          ? <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: accent.hex }}>
                              <Check className="w-3 h-3 text-foreground" />
                            </div>
                          : <div className="w-5 h-5 rounded-full border border-border" />
                        }
                      </div>

                      <div className="flex items-start gap-3 mb-2 pr-6">
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${tier.bg} ${tier.border} border`}>
                          <span style={{ color: selected ? accent.hex : undefined }} className={selected ? "" : "text-muted-foreground"}>
                            {mod.icon}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className={`text-sm font-semibold leading-tight ${selected ? "text-foreground" : "text-muted-foreground"}`}>
                            {mod.title}
                          </p>
                          <Badge variant="outline" className={`text-xs mt-0.5 px-1.5 py-0 ${tier.bg} ${tier.border} ${tier.text} border`}>
                            {tier.label}
                          </Badge>
                        </div>
                      </div>

                      <p className="text-xs text-muted-foreground leading-relaxed mb-2 line-clamp-2">
                        {mod.description}
                      </p>

                      <div className="flex flex-wrap gap-1">
                        {mod.tags.map(tag => (
                          <span key={tag} className="text-xs px-1.5 py-0.5 rounded bg-card text-muted-foreground font-mono">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </ScrollArea>
          </div>
        )}

        {/* ── Branding tab ── */}
        {activeTab === "branding" && (
          <ScrollArea className="flex-1">
            <div className="max-w-2xl mx-auto p-6 space-y-8">

              {/* Platform identity */}
              <div>
                <h2 className="text-sm font-bold text-foreground mb-1">Platform Identity</h2>
                <p className="text-xs text-muted-foreground mb-4">Set the name and tagline that appears throughout the platform.</p>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-mono text-muted-foreground mb-1 block uppercase tracking-wider">Platform Name</label>
                    <input
                      value={platformName}
                      onChange={e => setPlatformName(e.target.value)}
                      maxLength={40}
                      className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:border-border font-mono"
                      placeholder="TriveraCore"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-mono text-muted-foreground mb-1 block uppercase tracking-wider">Tagline</label>
                    <input
                      value={platformTagline}
                      onChange={e => setPlatformTagline(e.target.value)}
                      maxLength={80}
                      className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:border-border font-mono"
                      placeholder="Intelligence. Operations. Control."
                    />
                  </div>
                </div>
              </div>

              {/* Accent colour */}
              <div>
                <h2 className="text-sm font-bold text-foreground mb-1">Accent Colour</h2>
                <p className="text-xs text-muted-foreground mb-4">Choose the primary accent colour used across buttons, highlights, and active states.</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {ACCENT_COLORS.map(c => (
                    <button
                      key={c.id}
                      onClick={() => setAccentColor(c.id)}
                      className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${
                        accentColor === c.id
                          ? "border-border bg-card"
                          : "border-border bg-background/40 hover:border-border"
                      }`}
                    >
                      <div className={`w-6 h-6 rounded-full ${c.preview} shrink-0`} />
                      <div className="text-left min-w-0">
                        <p className="text-xs font-semibold text-foreground truncate">{c.label}</p>
                        <p className="text-xs font-mono text-muted-foreground">{c.hex}</p>
                      </div>
                      {accentColor === c.id && <Check className="w-4 h-4 text-green-400 ml-auto shrink-0" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Default landing */}
              <div>
                <h2 className="text-sm font-bold text-foreground mb-1">Default Landing Page</h2>
                <p className="text-xs text-muted-foreground mb-4">Where users land after logging in.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { id: "my-dashboard", label: "My Dashboard", desc: "Personalised widget view" },
                    { id: "hub", label: "TriveraCore Hub", desc: "Shared team dashboard" },
                    { id: "exec-summary", label: "Executive Summary", desc: "KPI briefing" },
                    { id: "razor", label: "RAZOR Intelligence", desc: "Live threat feed" },
                  ].map(opt => (
                    <button
                      key={opt.id}
                      onClick={() => setDefaultLanding(opt.id)}
                      className={`text-left p-3 rounded-lg border transition-all ${
                        defaultLanding === opt.id
                          ? "border-border bg-card"
                          : "border-border bg-background/40 hover:border-border"
                      }`}
                    >
                      <p className="text-xs font-semibold text-foreground">{opt.label}</p>
                      <p className="text-xs text-muted-foreground">{opt.desc}</p>
                      {defaultLanding === opt.id && (
                        <div className="mt-1.5 flex items-center gap-1 text-xs font-mono" style={{ color: accent.hex }}>
                          <Check className="w-3 h-3" /> Active
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Saved configurations */}
              {savedConfigs.length > 0 && (
                <div>
                  <h2 className="text-sm font-bold text-foreground mb-1">Saved Configurations</h2>
                  <p className="text-xs text-muted-foreground mb-3">Load a previously saved platform configuration.</p>
                  <div className="space-y-2">
                    {savedConfigs.map((cfg, i) => (
                      <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-border bg-background/40">
                        <div>
                          <p className="text-xs font-semibold text-foreground">{cfg.name}</p>
                          <p className="text-xs text-muted-foreground">{cfg.selectedModules.length} modules · {cfg.tagline}</p>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => loadConfig(cfg)} className="text-xs text-muted-foreground hover:text-foreground">
                          Load <ChevronRight className="w-3 h-3 ml-1" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        )}

        {/* ── Preview tab ── */}
        {activeTab === "preview" && (
          <ScrollArea className="flex-1">
            <div className="p-6 max-w-4xl mx-auto space-y-6">

              {/* Platform header preview */}
              <div className="rounded-xl border border-border overflow-hidden">
                <div className="flex items-center gap-3 px-4 py-3 border-b border-border" style={{ background: "var(--background)" }}>
                  <div className="w-7 h-7 rounded-md flex items-center justify-center" style={{ background: accent.hex + "33" }}>
                    <Shield className="w-4 h-4" style={{ color: accent.hex }} />
                  </div>
                  <div>
                    <span className="font-bold text-sm" style={{ color: accent.hex }}>{platformName}</span>
                    <span className="text-muted-foreground text-xs ml-2">{platformTagline}</span>
                  </div>
                  <div className="ml-auto flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                    <span className="text-green-400 text-xs font-mono">LIVE</span>
                  </div>
                </div>
                <div className="p-4 bg-background/60">
                  <p className="text-xs text-muted-foreground mb-3 font-mono">ACTIVE MODULES ({selectedCount})</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {ALL_MODULES.filter(m => selectedModules.has(m.id)).map(mod => {
                      const tier = TIER_COLORS[mod.tier];
                      return (
                        <div key={mod.id} className="flex items-center gap-2 p-2 rounded-lg bg-card/60 border border-border/50">
                          <span style={{ color: accent.hex }} className="shrink-0">{mod.icon}</span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-foreground truncate">{mod.title}</p>
                            <p className={`text-xs ${tier.text} font-mono`}>{tier.label}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Config summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "Total Modules", value: selectedCount, icon: <Layers className="w-4 h-4" /> },
                  { label: "Core", value: ALL_MODULES.filter(m => m.tier === "core" && selectedModules.has(m.id)).length, icon: <Star className="w-4 h-4" /> },
                  { label: "Professional", value: ALL_MODULES.filter(m => m.tier === "professional" && selectedModules.has(m.id)).length, icon: <Award className="w-4 h-4" /> },
                  { label: "Enterprise", value: ALL_MODULES.filter(m => m.tier === "enterprise" && selectedModules.has(m.id)).length, icon: <Zap className="w-4 h-4" /> },
                ].map(stat => (
                  <div key={stat.label} className="p-3 rounded-lg border border-border bg-background/40 text-center">
                    <div className="flex justify-center mb-1" style={{ color: accent.hex }}>{stat.icon}</div>
                    <p className="text-xl font-bold text-foreground">{stat.value}</p>
                    <p className="text-xs text-muted-foreground font-mono">{stat.label}</p>
                  </div>
                ))}
              </div>

              {/* Save CTA */}
              <div className="rounded-xl border p-6 text-center" style={{ borderColor: accent.hex + "44", background: accent.hex + "0a" }}>
                <Sparkles className="w-8 h-8 mx-auto mb-3" style={{ color: accent.hex }} />
                <h3 className="font-bold text-foreground mb-1">Ready to deploy {platformName}?</h3>
                <p className="text-sm text-muted-foreground mb-4">Save this configuration to lock in your module selection and branding. Your team will see the customised platform on next login.</p>
                <Button onClick={handleSave} disabled={saveMut.isPending} className="gap-2" style={{ background: accent.hex, color: "#fff" }}>
                  <Save className="w-4 h-4" />
                  {saveMut.isPending ? "Saving..." : "Save & Deploy Configuration"}
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </ScrollArea>
        )}
      </div>
    </div>
  );
}
