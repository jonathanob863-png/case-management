import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Search,
  ShieldCheck,
  Loader2,
  X,
  Filter,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Crosshair,
  Shield,
  Brain,
  Cpu,
  Lock,
  Globe,
  Eye,
  Bug,
  Database,
  Fingerprint,
  Network,
  AlertTriangle,
  Zap,
  ChevronRight,
  Sparkles,
  Link2,
  Unlink,
  FileText,
  Target,
  Download,
  BarChart2,
  AlertCircle,
  CheckCircle2,
  TrendingUp,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { STALE_STATIC } from "../lib/queryConfig";

/* ── Subdomain → icon mapping ────────────────────────────────────────────── */
const SUBDOMAIN_ICONS: Record<string, any> = {
  "digital-forensics": Fingerprint,
  "malware-analysis": Bug,
  "incident-response": AlertTriangle,
  "threat-hunting": Crosshair,
  "penetration-testing": Zap,
  "cloud-security": Globe,
  "network-security": Network,
  "application-security": Lock,
  "identity-access": Eye,
  "security-operations": Shield,
  "governance-risk-compliance": ShieldCheck,
  "data-security": Database,
  "ai-ml-security": Brain,
  "iot-ot-security": Cpu,
  "supply-chain-security": Shield,
  "vulnerability-management": Bug,
  "cryptography": Lock,
  "privacy-engineering": Eye,
  "security-architecture": Network,
  "threat-intelligence": Crosshair,
  "general-cybersecurity": ShieldCheck,
};

/* ── Framework badge colors ──────────────────────────────────────────────── */
const FRAMEWORK_COLORS: Record<string, string> = {
  mitre_attack: "bg-red-500/15 text-red-700 dark:text-red-400",
  nist_csf: "bg-blue-500/15 text-blue-700 dark:text-blue-400",
  atlas: "bg-purple-500/15 text-purple-700 dark:text-purple-400",
  d3fend: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  nist_ai_rmf: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
};

const FRAMEWORK_LABELS: Record<string, string> = {
  mitre_attack: "MITRE ATT&CK",
  nist_csf: "NIST CSF",
  atlas: "MITRE ATLAS",
  d3fend: "D3FEND",
  nist_ai_rmf: "NIST AI RMF",
};

function parseJson(val: any): string[] {
  if (!val) return [];
  try {
    const parsed = typeof val === "string" ? JSON.parse(val) : val;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

type ViewMode = "skills" | "mitre" | "nist" | "gap";

export default function CybersecSkills() {
  const [search, setSearch] = useState("");
  const [subdomain, setSubdomain] = useState<string>("all");
  const [framework, setFramework] = useState<string>("all");
  const [frameworkRef, setFrameworkRef] = useState("");
  const [selectedSkill, setSelectedSkill] = useState<any>(null);
  const [showRecommend, setShowRecommend] = useState(false);
  const [scenario, setScenario] = useState("");
  const [page, setPage] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>("skills");
  const [sopSearch, setSopSearch] = useState("");
  const [showSopLink, setShowSopLink] = useState(false);

  const PAGE_SIZE = 30;

  const subdomains = trpc.cybersecSkills.subdomains.useQuery(undefined, { staleTime: STALE_STATIC });
  const stats = trpc.cybersecSkills.stats.useQuery(undefined, { staleTime: STALE_STATIC });
  const bookmarks = trpc.cybersecSkills.myBookmarks.useQuery(undefined, { staleTime: STALE_STATIC });
  const utils = trpc.useUtils();

  const skills = trpc.cybersecSkills.list.useQuery({
    search: search || undefined,
    subdomain: subdomain !== "all" ? subdomain : undefined,
    framework: framework !== "all" ? (framework as any) : undefined,
    frameworkRef: frameworkRef || undefined,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  });

  const mitreIndex = trpc.cybersecSkills.mitreIndex.useQuery(undefined, { staleTime: STALE_STATIC, enabled: viewMode === "mitre" });
  const nistIndex = trpc.cybersecSkills.nistIndex.useQuery(undefined, { staleTime: STALE_STATIC, enabled: viewMode === "nist" });
  const linkedSops = trpc.cybersecSkills.linkedSops.useQuery(
    { skillId: selectedSkill?.id ?? 0 }, { staleTime: STALE_STATIC, enabled: !!selectedSkill });
  const sopSearchResults = trpc.cybersecSkills.searchSopsForLinking.useQuery(
    { search: sopSearch }, { staleTime: STALE_STATIC, enabled: sopSearch.length >= 2 });

  const linkSop = trpc.cybersecSkills.linkSop.useMutation({
    onSuccess: () => {
      utils.cybersecSkills.linkedSops.invalidate();
      toast.success("SOP linked to skill");
      setSopSearch("");
      setShowSopLink(false);
    },
  });

  const unlinkSop = trpc.cybersecSkills.unlinkSop.useMutation({
    onSuccess: () => {
      utils.cybersecSkills.linkedSops.invalidate();
      toast.success("SOP unlinked");
    },
  });

  const bookmarkMutation = trpc.cybersecSkills.bookmark.useMutation({
    onMutate: async ({ skillId }) => {
      await utils.cybersecSkills.myBookmarks.cancel();
      const prev = utils.cybersecSkills.myBookmarks.getData();
      utils.cybersecSkills.myBookmarks.setData(undefined, (old: any) =>
        Array.isArray(old) ? [...old, { skillId, id: -Date.now() }] : old
      );
      return { prev };
    },
    onError: (_e: any, _v: any, ctx: any) => { if (ctx?.prev) utils.cybersecSkills.myBookmarks.setData(undefined, ctx.prev); },
    onSettled: () => {
      utils.cybersecSkills.myBookmarks.invalidate();
      toast.success("Skill bookmarked");
    },
  });

  const unbookmarkMutation = trpc.cybersecSkills.unbookmark.useMutation({
    onMutate: async ({ skillId }) => {
      await utils.cybersecSkills.myBookmarks.cancel();
      const prev = utils.cybersecSkills.myBookmarks.getData();
      utils.cybersecSkills.myBookmarks.setData(undefined, (old: any) =>
        Array.isArray(old) ? old.filter((b: any) => b.skillId !== skillId) : old
      );
      return { prev };
    },
    onError: (_e: any, _v: any, ctx: any) => { if (ctx?.prev) utils.cybersecSkills.myBookmarks.setData(undefined, ctx.prev); },
    onSettled: () => {
      utils.cybersecSkills.myBookmarks.invalidate();
      toast.success("Bookmark removed");
    },
  });

  const recommend = trpc.cybersecSkills.recommend.useMutation({
    onSuccess: (data) => {
      toast.success(`Found ${data.skills?.length ?? 0} recommended skills`);
    },
    onError: () => {
      toast.error("Recommendation failed — try a more specific scenario");
    },
  });

  const isBookmarked = (skillId: number) =>
    (bookmarks.data ?? []).some((b: any) => b.skillId === skillId);

  const toggleBookmark = (skillId: number) => {
    if (isBookmarked(skillId)) {
      unbookmarkMutation.mutate({ skillId });
    } else {
      bookmarkMutation.mutate({ skillId });
    }
  };

  const clearFilters = () => {
    setSearch("");
    setSubdomain("all");
    setFramework("all");
    setFrameworkRef("");
    setPage(0);
  };

  const activeFilterCount = useMemo(() => {
    let c = 0;
    if (subdomain !== "all") c++;
    if (framework !== "all") c++;
    if (frameworkRef) c++;
    return c;
  }, [subdomain, framework, frameworkRef]);

  const totalPages = Math.ceil((skills.data?.total ?? 0) / PAGE_SIZE);

  /* ── Export helpers ──────────────────────────────────────────────────────── */
  const exportCSV = () => {
    if (!skills.data?.skills?.length) { toast.error("No skills to export"); return; }
    const rows = skills.data.skills.map((s: any) => ({
      Name: s.name,
      Subdomain: s.subdomain,
      Description: (s.description || "").replace(/[\n\r,"]/g, " ").slice(0, 500),
      "MITRE ATT&CK": parseJson(s.mitre_attack).join("; "),
      "NIST CSF": parseJson(s.nist_csf).join("; "),
      ATLAS: parseJson(s.atlas_techniques).join("; "),
      D3FEND: parseJson(s.d3fend).join("; "),
      Tags: parseJson(s.tags).join("; "),
    }));
    const headers = Object.keys(rows[0]);
    const csv = [headers.join(","), ...rows.map((r: any) => headers.map(h => `"${(r[h] || "").toString().replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cybersec-skills-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} skills to CSV`);
  };

  const exportPDF = () => {
    if (!skills.data?.skills?.length) { toast.error("No skills to export"); return; }
    const items = skills.data.skills;
    const filterDesc = [
      subdomain !== "all" ? `Subdomain: ${subdomain}` : null,
      framework !== "all" ? `Framework: ${FRAMEWORK_LABELS[framework] || framework}` : null,
      frameworkRef ? `Reference: ${frameworkRef}` : null,
      search ? `Search: ${search}` : null,
    ].filter(Boolean).join(" | ") || "All skills";

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Cybersecurity Skills Export</title>
<style>
  body { font-family: Arial, sans-serif; margin: 40px; color: #1a1a1a; }
  h1 { font-size: 20px; border-bottom: 2px solid #1e3a5f; padding-bottom: 8px; color: #1e3a5f; }
  .meta { font-size: 11px; color: #666; margin-bottom: 20px; }
  .skill { margin-bottom: 16px; page-break-inside: avoid; border-left: 3px solid #1e3a5f; padding-left: 12px; }
  .skill-name { font-size: 13px; font-weight: bold; margin-bottom: 2px; }
  .skill-sub { font-size: 10px; color: #666; }
  .skill-desc { font-size: 11px; margin-top: 4px; color: #333; }
  .badges { margin-top: 4px; }
  .badge { display: inline-block; font-size: 9px; padding: 1px 6px; border-radius: 3px; margin-right: 4px; }
  .mitre { background: #fee2e2; color: #b91c1c; }
  .nist { background: #dbeafe; color: #1d4ed8; }
  .atlas { background: #f3e8ff; color: #7c3aed; }
  .d3fend { background: #d1fae5; color: #047857; }
  @media print { .skill { page-break-inside: avoid; } }
</style></head><body>
<h1>Cybersecurity Skills Knowledge Base</h1>
<div class="meta">Exported: ${new Date().toLocaleDateString()} | Filter: ${filterDesc} | Total: ${items.length} skills</div>
${items.map((s: any) => {
  const mitre = parseJson(s.mitre_attack);
  const nist = parseJson(s.nist_csf);
  const atlas = parseJson(s.atlas_techniques);
  const d3fend = parseJson(s.d3fend);
  return `<div class="skill">
    <div class="skill-name">${s.name}</div>
    <div class="skill-sub">${s.subdomain}</div>
    <div class="skill-desc">${(s.description || "").slice(0, 300)}</div>
    <div class="badges">
      ${mitre.map((t: string) => `<span class="badge mitre">${t}</span>`).join("")}
      ${nist.map((t: string) => `<span class="badge nist">${t}</span>`).join("")}
      ${atlas.map((t: string) => `<span class="badge atlas">${t}</span>`).join("")}
      ${d3fend.map((t: string) => `<span class="badge d3fend">${t}</span>`).join("")}
    </div>
  </div>`;
}).join("")}
</body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const w = window.open(url, "_blank");
    if (w) { setTimeout(() => { w.print(); }, 500); }
    URL.revokeObjectURL(url);
    toast.success(`Prepared ${items.length} skills for PDF export (use Print → Save as PDF)`);
  };

  return (
    <div className="space-y-6">
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-primary" />
            Cybersecurity Skills Knowledge Base
          </h1>
          <p className="text-muted-foreground mt-1">
            {stats.data?.totalSkills ?? "—"} structured skills mapped to MITRE ATT&CK, NIST CSF 2.0, ATLAS, D3FEND &amp; NIST AI RMF.
            <span className="ml-2 text-xs">Source: Anthropic Cybersecurity Skills (Apache 2.0)</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={exportCSV}>
            <Download className="h-4 w-4" /> CSV
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={exportPDF}>
            <FileText className="h-4 w-4" /> PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => setShowRecommend(true)}
          >
            <Sparkles className="h-4 w-4 text-amber-500" />
            AI Recommend
          </Button>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-1">
              <BookmarkCheck className="h-4 w-4 text-blue-500" />
              <span>{bookmarks.data?.length ?? 0} bookmarked</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── View mode tabs ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-1 border-b border-border">
        {([
          { key: "skills" as ViewMode, label: "All Skills", icon: ShieldCheck },
          { key: "mitre" as ViewMode, label: "MITRE ATT&CK", icon: Target },
          { key: "nist" as ViewMode, label: "NIST CSF", icon: Shield },
          { key: "gap" as ViewMode, label: "Gap Analysis", icon: BarChart2 },
        ]).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setViewMode(tab.key)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              viewMode === tab.key
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── MITRE ATT&CK Drill-Down ───────────────────────────────────────── */}
      {viewMode === "mitre" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Target className="h-5 w-5 text-red-500" />
              MITRE ATT&CK Technique Index
            </h2>
            <span className="text-sm text-muted-foreground">
              {mitreIndex.data?.length ?? 0} techniques mapped
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            Click any technique to filter skills mapped to that ATT&CK technique.
          </p>
          {mitreIndex.isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !mitreIndex.data?.length ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Target className="h-10 w-10 mb-3 opacity-40" />
              <p className="font-medium">No MITRE mappings found</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {(mitreIndex.data as { technique: string; count: number }[]).map((item) => (
                <button
                  key={item.technique}
                  onClick={() => {
                    setViewMode("skills");
                    setFramework("mitre_attack");
                    setFrameworkRef(item.technique);
                    setPage(0);
                  }}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-left transition-colors hover:bg-accent/50 hover:border-primary/30"
                >
                  <span className="text-xs font-mono font-medium text-red-600 dark:text-red-400 truncate">{item.technique}</span>
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-1 shrink-0">{item.count}</Badge>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── NIST CSF Drill-Down ───────────────────────────────────────────── */}
      {viewMode === "nist" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Shield className="h-5 w-5 text-blue-500" />
              NIST CSF 2.0 Function Index
            </h2>
            <span className="text-sm text-muted-foreground">
              {nistIndex.data?.length ?? 0} functions/categories mapped
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            Click any NIST CSF function or category to filter skills mapped to that control.
          </p>
          {nistIndex.isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !nistIndex.data?.length ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Shield className="h-10 w-10 mb-3 opacity-40" />
              <p className="font-medium">No NIST mappings found</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
              {(nistIndex.data as { func: string; count: number }[]).map((item) => (
                <button
                  key={item.func}
                  onClick={() => {
                    setViewMode("skills");
                    setFramework("nist_csf");
                    setFrameworkRef(item.func);
                    setPage(0);
                  }}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-left transition-colors hover:bg-accent/50 hover:border-primary/30"
                >
                  <span className="text-xs font-mono font-medium text-blue-600 dark:text-blue-400 truncate">{item.func}</span>
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-1 shrink-0">{item.count}</Badge>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Skills View (original content) ─────────────────────────────── */}
      {viewMode === "skills" && (
      <>
      {/* ── Stats cards ────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-lg border border-border p-3">
          <div className="text-2xl font-bold">{stats.data?.totalSkills ?? "—"}</div>
          <div className="text-xs text-muted-foreground">Total Skills</div>
        </div>
        <div className="rounded-lg border border-border p-3">
          <div className="text-2xl font-bold">{stats.data?.topSubdomains?.length ?? "—"}</div>
          <div className="text-xs text-muted-foreground">Subdomains</div>
        </div>
        <div className="rounded-lg border border-red-300/30 p-3 bg-red-50/30 dark:bg-red-950/10">
          <div className="text-2xl font-bold text-red-600 dark:text-red-400">{stats.data?.withMitreMapping ?? "—"}</div>
          <div className="text-xs text-muted-foreground">MITRE ATT&CK Mapped</div>
        </div>
        <div className="rounded-lg border border-blue-300/30 p-3 bg-blue-50/30 dark:bg-blue-950/10">
          <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{stats.data?.withNistMapping ?? "—"}</div>
          <div className="text-xs text-muted-foreground">NIST CSF Mapped</div>
        </div>
      </div>

      {/* ── Subdomain chips ────────────────────────────────────────────────── */}
      {subdomains.data && (
        <div className="flex flex-wrap gap-2">
          {(subdomains.data as { subdomain: string; count: number }[]).map((sd) => {
            const Icon = SUBDOMAIN_ICONS[sd.subdomain] || ShieldCheck;
            const isActive = subdomain === sd.subdomain;
            return (
              <button
                key={sd.subdomain}
                onClick={() => {
                  setSubdomain(isActive ? "all" : sd.subdomain);
                  setPage(0);
                }}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted/60 text-muted-foreground hover:bg-muted"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {sd.subdomain.replace(/-/g, " ")}
                <span className={`ml-0.5 ${isActive ? "text-primary-foreground/70" : "text-muted-foreground/60"}`}>
                  {sd.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* ── Filters ────────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search skills by name, description, or tag…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            className="pl-9"
          />
        </div>

        <Select value={subdomain} onValueChange={(v) => { setSubdomain(v); setPage(0); }}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Subdomain" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Subdomains</SelectItem>
            {(subdomains.data as { subdomain: string; count: number }[] || []).map((sd) => (
              <SelectItem key={sd.subdomain} value={sd.subdomain}>
                {sd.subdomain.replace(/-/g, " ")} ({sd.count})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={framework} onValueChange={(v) => { setFramework(v); setPage(0); }}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Framework" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Frameworks</SelectItem>
            <SelectItem value="mitre_attack">MITRE ATT&CK</SelectItem>
            <SelectItem value="nist_csf">NIST CSF 2.0</SelectItem>
            <SelectItem value="atlas">MITRE ATLAS</SelectItem>
            <SelectItem value="d3fend">D3FEND</SelectItem>
            <SelectItem value="nist_ai_rmf">NIST AI RMF</SelectItem>
          </SelectContent>
        </Select>

        {framework !== "all" && (
          <Input
            placeholder={`e.g. ${framework === "mitre_attack" ? "T1059" : framework === "nist_csf" ? "PR.DS" : "AML.T0043"}`}
            value={frameworkRef}
            onChange={(e) => { setFrameworkRef(e.target.value); setPage(0); }}
            className="w-[140px]"
          />
        )}

        {activeFilterCount > 0 && (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1 text-muted-foreground">
            <X className="h-3.5 w-3.5" />
            Clear ({activeFilterCount})
          </Button>
        )}
      </div>

      {/* ── Results ────────────────────────────────────────────────────────── */}
      {skills.isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !skills.data?.skills?.length ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <ShieldCheck className="h-10 w-10 mb-3 opacity-40" />
          <p className="font-medium">No skills match your filters</p>
          <p className="text-sm mt-1">Try broadening your search or clearing filters.</p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>
              <Filter className="inline h-3.5 w-3.5 mr-1" />
              {skills.data.total} skill{skills.data.total !== 1 ? "s" : ""} found
              {subdomain !== "all" && ` in ${subdomain.replace(/-/g, " ")}`}
            </span>
            <span>
              Page {page + 1} of {totalPages}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(skills.data.skills as any[]).map((skill) => {
              const Icon = SUBDOMAIN_ICONS[skill.subdomain] || ShieldCheck;
              const tags = parseJson(skill.tags);
              const mitre = parseJson(skill.mitre_attack);
              const nist = parseJson(skill.nist_csf);
              const bookmarked = isBookmarked(skill.id);

              return (
                <div
                  key={skill.id}
                  className="group relative rounded-lg border border-border p-4 transition-all hover:shadow-md hover:border-primary/30 cursor-pointer"
                  onClick={() => setSelectedSkill(skill)}
                >
                  {/* Bookmark */}
                  <div className="absolute top-3 right-3">
                    <button
                      onClick={(e) => { e.stopPropagation(); toggleBookmark(skill.id); }}
                      className={`p-0.5 rounded transition-colors ${
                        bookmarked
                          ? "text-blue-500 hover:text-blue-600"
                          : "text-muted-foreground/40 hover:text-blue-400 opacity-0 group-hover:opacity-100"
                      }`}
                    >
                      {bookmarked ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                    </button>
                  </div>

                  <div className="flex items-start gap-3 mb-2">
                    <div className="rounded-md bg-muted/60 p-2 shrink-0">
                      <Icon className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-sm leading-tight line-clamp-1">
                        {skill.name.replace(/-/g, " ")}
                      </h3>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 mt-0.5">
                        {skill.subdomain?.replace(/-/g, " ") ?? "general"}
                      </Badge>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed mb-3 line-clamp-2">
                    {skill.description || "No description available."}
                  </p>

                  {/* Framework badges */}
                  <div className="flex flex-wrap gap-1 mb-2">
                    {mitre.slice(0, 3).map((t: string) => (
                      <Badge key={t} className={`text-[10px] px-1.5 py-0 border-0 ${FRAMEWORK_COLORS.mitre_attack}`}>
                        {t}
                      </Badge>
                    ))}
                    {nist.slice(0, 2).map((n: string) => (
                      <Badge key={n} className={`text-[10px] px-1.5 py-0 border-0 ${FRAMEWORK_COLORS.nist_csf}`}>
                        {n}
                      </Badge>
                    ))}
                    {mitre.length > 3 && (
                      <span className="text-[10px] text-muted-foreground">+{mitre.length - 3}</span>
                    )}
                  </div>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1">
                    {tags.slice(0, 3).map((tag: string) => (
                      <Badge key={tag} variant="secondary" className="text-[10px] px-1.5 py-0 font-normal">
                        {tag}
                      </Badge>
                    ))}
                    {tags.length > 3 && (
                      <span className="text-[10px] text-muted-foreground">+{tags.length - 3}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page + 1} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages - 1}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}

        </>
      )}

      {/* ── Skill Detail Dialog ──────────────────────────────────────────── */}
      <Dialog open={!!selectedSkill} onOpenChange={(open) => !open && setSelectedSkill(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {selectedSkill && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {(() => {
                    const Icon = SUBDOMAIN_ICONS[selectedSkill.subdomain] || ShieldCheck;
                    return <Icon className="h-5 w-5 text-primary" />;
                  })()}
                  {selectedSkill.name.replace(/-/g, " ")}
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4 mt-2">
                {/* Subdomain + Domain */}
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{selectedSkill.subdomain?.replace(/-/g, " ")}</Badge>
                  <Badge variant="secondary">{selectedSkill.domain}</Badge>
                </div>

                {/* Description */}
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {selectedSkill.description || "No description available."}
                </p>

                {/* Framework Mappings */}
                {[
                  { key: "mitre_attack", label: "MITRE ATT&CK" },
                  { key: "nist_csf", label: "NIST CSF 2.0" },
                  { key: "atlas_techniques", label: "MITRE ATLAS" },
                  { key: "d3fend", label: "D3FEND" },
                  { key: "nist_ai_rmf", label: "NIST AI RMF" },
                ].map(({ key, label }) => {
                  const refs = parseJson(selectedSkill[key]);
                  if (!refs.length) return null;
                  const colorKey = key === "atlas_techniques" ? "atlas" : key;
                  return (
                    <div key={key}>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                        {label}
                      </h4>
                      <div className="flex flex-wrap gap-1.5">
                        {refs.map((ref: string) => (
                          <Badge key={ref} className={`text-xs px-2 py-0.5 border-0 ${FRAMEWORK_COLORS[colorKey] || ""}`}>
                            {ref}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  );
                })}

                {/* Tags */}
                {(() => {
                  const tags = parseJson(selectedSkill.tags);
                  if (!tags.length) return null;
                  return (
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                        Tags
                      </h4>
                      <div className="flex flex-wrap gap-1.5">
                        {tags.map((tag: string) => (
                          <Badge key={tag} variant="secondary" className="text-xs px-2 py-0.5">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Linked SOPs */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                      <Link2 className="h-3.5 w-3.5" />
                      Linked SOPs
                    </h4>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-xs gap-1"
                      onClick={() => setShowSopLink(!showSopLink)}
                    >
                      <Link2 className="h-3 w-3" />
                      {showSopLink ? "Cancel" : "Link SOP"}
                    </Button>
                  </div>

                  {/* SOP search for linking */}
                  {showSopLink && (
                    <div className="mb-3 space-y-2">
                      <Input
                        placeholder="Search SOPs to link…"
                        value={sopSearch}
                        onChange={(e) => setSopSearch(e.target.value)}
                        className="h-8 text-xs"
                      />
                      {sopSearchResults.data && sopSearch.length >= 2 && (
                        <div className="max-h-[120px] overflow-y-auto space-y-1 border border-border rounded-md p-1">
                          {(sopSearchResults.data as any[]).length === 0 ? (
                            <p className="text-xs text-muted-foreground p-2">No SOPs found</p>
                          ) : (
                            (sopSearchResults.data as any[]).map((sop: any) => (
                              <button
                                key={sop.id}
                                onClick={() => linkSop.mutate({ skillId: selectedSkill.id, sopId: sop.id })}
                                className="w-full flex items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-accent/50 transition-colors"
                              >
                                <FileText className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                <div className="min-w-0">
                                  <div className="text-xs font-medium truncate">{sop.title}</div>
                                  <div className="text-[10px] text-muted-foreground">{sop.category} · {sop.sopType}</div>
                                </div>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Linked SOP list */}
                  {linkedSops.data && (linkedSops.data as any[]).length > 0 ? (
                    <div className="space-y-1.5">
                      {(linkedSops.data as any[]).map((link: any) => (
                        <div key={link.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-medium truncate">{link.title}</div>
                              <div className="text-[10px] text-muted-foreground">{link.category} · {link.sopType}</div>
                            </div>
                          </div>
                          <button
                            onClick={() => unlinkSop.mutate({ skillId: selectedSkill.id, sopId: link.sopId })}
                            className="text-muted-foreground/50 hover:text-red-500 transition-colors p-0.5"
                            title="Unlink SOP"
                          >
                            <Unlink className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground italic">No SOPs linked yet. Click "Link SOP" to connect relevant procedures.</p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-2 border-t border-border">
                  <Button
                    variant={isBookmarked(selectedSkill.id) ? "default" : "outline"}
                    size="sm"
                    className="gap-1.5"
                    onClick={() => toggleBookmark(selectedSkill.id)}
                  >
                    {isBookmarked(selectedSkill.id) ? (
                      <BookmarkCheck className="h-4 w-4" />
                    ) : (
                      <Bookmark className="h-4 w-4" />
                    )}
                    {isBookmarked(selectedSkill.id) ? "Bookmarked" : "Bookmark"}
                  </Button>
                  {selectedSkill.source_url && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => window.open(selectedSkill.source_url, "_blank")}
                    >
                      <ExternalLink className="h-4 w-4" />
                      View Source
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ── AI Recommend Dialog ────────────────────────────────────────────── */}
      <Dialog open={showRecommend} onOpenChange={setShowRecommend}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              AI Skill Recommendation
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <p className="text-sm text-muted-foreground">
              Describe a threat scenario, incident type, or security challenge and the AI will recommend relevant cybersecurity skills from the knowledge base.
            </p>
            <Textarea
              placeholder="e.g. We detected unusual lateral movement in our Azure AD environment with suspicious PowerShell execution on multiple endpoints..."
              value={scenario}
              onChange={(e) => setScenario(e.target.value)}
              rows={4}
            />
            <Button
              className="w-full gap-1.5"
              disabled={scenario.length < 10 || recommend.isPending}
              onClick={() => recommend.mutate({ scenario, maxResults: 10 })}
            >
              {recommend.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {recommend.isPending ? "Analysing…" : "Get Recommendations"}
            </Button>

            {/* Results */}
            {recommend.data?.skills && (
              <div className="space-y-2 max-h-[40vh] overflow-y-auto">
                <h4 className="text-sm font-semibold">
                  {recommend.data.skills.length} Recommended Skills
                </h4>
                {(recommend.data.skills as any[]).map((skill: any) => {
                  const Icon = SUBDOMAIN_ICONS[skill.subdomain] || ShieldCheck;
                  return (
                    <div
                      key={skill.id}
                      className="flex items-start gap-3 rounded-lg border border-border p-3 cursor-pointer hover:border-primary/30 transition-colors"
                      onClick={() => { setSelectedSkill(skill); setShowRecommend(false); }}
                    >
                      <div className="rounded-md bg-muted/60 p-1.5 shrink-0">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-sm">{skill.name.replace(/-/g, " ")}</div>
                        <div className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                          {skill.description}
                        </div>
                        <div className="flex flex-wrap gap-1 mt-1">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                            {skill.subdomain?.replace(/-/g, " ")}
                          </Badge>
                          {parseJson(skill.mitre_attack).slice(0, 2).map((t: string) => (
                            <Badge key={t} className={`text-[10px] px-1.5 py-0 border-0 ${FRAMEWORK_COLORS.mitre_attack}`}>
                              {t}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
      {/* ── Gap Analysis Tab ── */}
      {viewMode === "gap" && <GapAnalysisTab />}
    </div>
  );
}

const ROLE_LABELS: Record<string, string> = {
  soc_analyst: "SOC Analyst",
  threat_intel: "Threat Intelligence",
  incident_responder: "Incident Responder",
  vulnerability_mgmt: "Vulnerability Management",
  compliance_auditor: "Compliance Auditor",
  osint_analyst: "OSINT Analyst",
  forensics: "Digital Forensics",
  red_team: "Red Team / Pentester",
  security_engineer: "Security Engineer",
  all: "All Roles (Combined)",
};

function GapAnalysisTab() {
  const [role, setRole] = useState("all");
  const gap = trpc.cybersecSkills.gapAnalysis.useQuery({ roleProfile: role as any }, { staleTime: 30_000 });
  const bookmark = trpc.cybersecSkills.bookmark.useMutation({
    onSuccess: () => { toast.success("Skill bookmarked"); gap.refetch(); },
  });

  if (gap.isLoading) return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  const d = gap.data;
  if (!d) return null;

  const mitrePct = d.mitreCoverage;
  const nistPct = d.nistCoverage;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <BarChart2 className="h-5 w-5 text-blue-500" />
          Skills Gap Analysis
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Role Profile:</span>
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger className="w-[200px] h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles (Combined)</SelectItem>
              {Object.entries(ROLE_LABELS).filter(([k]) => k !== "all").map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Coverage summary */}
      <div className="grid grid-cols-4 gap-3">
        <div className="rounded-lg border p-3">
          <div className="text-xs text-muted-foreground">Bookmarked Skills</div>
          <p className="text-2xl font-bold mt-1">{d.bookmarkedCount}</p>
        </div>
        <div className={`rounded-lg border p-3 ${mitrePct >= 80 ? "border-emerald-500/30 bg-emerald-500/5" : mitrePct >= 50 ? "border-amber-500/30 bg-amber-500/5" : "border-red-500/30 bg-red-500/5"}`}>
          <div className="text-xs text-muted-foreground">MITRE ATT&CK Coverage</div>
          <p className="text-2xl font-bold mt-1">{mitrePct}%</p>
          <div className="w-full bg-muted rounded-full h-1.5 mt-2">
            <div className={`h-1.5 rounded-full ${mitrePct >= 80 ? "bg-emerald-500" : mitrePct >= 50 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${mitrePct}%` }} />
          </div>
        </div>
        <div className={`rounded-lg border p-3 ${nistPct >= 80 ? "border-emerald-500/30 bg-emerald-500/5" : nistPct >= 50 ? "border-amber-500/30 bg-amber-500/5" : "border-red-500/30 bg-red-500/5"}`}>
          <div className="text-xs text-muted-foreground">NIST CSF Coverage</div>
          <p className="text-2xl font-bold mt-1">{nistPct}%</p>
          <div className="w-full bg-muted rounded-full h-1.5 mt-2">
            <div className={`h-1.5 rounded-full ${nistPct >= 80 ? "bg-emerald-500" : nistPct >= 50 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${nistPct}%` }} />
          </div>
        </div>
        <div className="rounded-lg border p-3">
          <div className="text-xs text-muted-foreground">Subdomains Covered</div>
          <p className="text-2xl font-bold mt-1">{d.coveredSubdomains.length}</p>
        </div>
      </div>

      {/* Gaps */}
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-lg border p-4 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Target className="h-4 w-4 text-red-500" />
            MITRE ATT&CK Gaps
            <Badge variant="outline" className="text-[10px]">{d.mitreGaps.length} missing</Badge>
          </h3>
          {d.mitreGaps.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-emerald-600"><CheckCircle2 className="h-4 w-4" />Full coverage achieved</div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {d.mitreGaps.map((t: string) => (
                <Badge key={t} variant="destructive" className="text-[10px] px-1.5 py-0 font-mono">{t}</Badge>
              ))}
            </div>
          )}
        </div>
        <div className="rounded-lg border p-4 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Shield className="h-4 w-4 text-blue-500" />
            NIST CSF Gaps
            <Badge variant="outline" className="text-[10px]">{d.nistGaps.length} missing</Badge>
          </h3>
          {d.nistGaps.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-emerald-600"><CheckCircle2 className="h-4 w-4" />Full coverage achieved</div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {d.nistGaps.map((f: string) => (
                <Badge key={f} className="text-[10px] px-1.5 py-0 font-mono bg-amber-500/10 text-amber-600 border-amber-500/20">{f}</Badge>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recommended skills */}
      {d.recommendedSkills.length > 0 && (
        <div className="rounded-lg border p-4 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-500" />
            Recommended Skills to Close Gaps
            <Badge variant="outline" className="text-[10px]">{d.recommendedSkills.length} skills</Badge>
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {(d.recommendedSkills as any[]).map((skill: any) => (
              <div key={skill.id} className="flex items-center gap-2.5 p-2 rounded-lg border border-border/50 hover:border-primary/30 transition-colors group">
                <ShieldCheck className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium truncate">{skill.name}</div>
                  <div className="text-[10px] text-muted-foreground">{skill.subdomain}</div>
                  <div className="flex gap-1 mt-0.5">
                    {parseJson(skill.mitre_attack).slice(0, 3).map((t: string) => (
                      <span key={t} className="text-[9px] font-mono text-red-500/70">{t}</span>
                    ))}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-1.5 text-[10px] shrink-0 opacity-70 group-hover:opacity-100 gap-0.5"
                  onClick={() => bookmark.mutate({ skillId: skill.id, notes: "Added from gap analysis" })}
                >
                  <Bookmark className="h-2.5 w-2.5" /> Add
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {d.bookmarkedCount === 0 && (
        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
          <AlertCircle className="h-8 w-8 mb-3 opacity-40" />
          <p className="font-medium">No skills bookmarked yet</p>
          <p className="text-sm mt-1">Bookmark skills from the All Skills tab to see your coverage analysis.</p>
        </div>
      )}
    </div>
  );
}
