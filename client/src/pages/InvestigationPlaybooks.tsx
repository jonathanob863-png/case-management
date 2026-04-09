import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  BookOpen, Search, Loader2, Plus, Download, Play,
  ChevronDown, ChevronUp, Shield, AlertTriangle, User,
  Monitor, Globe, Key, Fingerprint, Crosshair, Eye,
  Zap, CheckCircle2, Clock, ArrowRight, Layers
} from "lucide-react";

const CATEGORY_CONFIG: Record<string, { label: string; icon: any; color: string; description: string }> = {
  incident: { label: "Incident Triage", icon: AlertTriangle, color: "#ef4444", description: "Initial incident response and classification" },
  user: { label: "User Investigation", icon: User, color: "#3b82f6", description: "Compromised or suspicious user account analysis" },
  device: { label: "Device Investigation", icon: Monitor, color: "#10b981", description: "Endpoint forensics and malware analysis" },
  ioc: { label: "IoC Analysis", icon: Crosshair, color: "#f59e0b", description: "Indicator of compromise deep-dive" },
  identity: { label: "Identity & Auth", icon: Key, color: "#8b5cf6", description: "Authentication forensics and identity posture" },
  exposure: { label: "Exposure Analysis", icon: Globe, color: "#ec4899", description: "Attack surface and vulnerability assessment" },
  honeypot: { label: "Honeypot Analysis", icon: Eye, color: "#06b6d4", description: "Deception technology and honeypot investigation" },
  scope_drift: { label: "Scope Drift", icon: Layers, color: "#f97316", description: "Detect lateral movement and scope expansion" },
  email: { label: "Email Threats", icon: Shield, color: "#6366f1", description: "Phishing, BEC, and email-based attacks" },
  custom: { label: "Custom", icon: BookOpen, color: "#6b7280", description: "Custom investigation workflows" },
};

const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-red-600 text-white",
  high: "bg-orange-500 text-white",
  medium: "bg-yellow-500 text-black",
  low: "bg-blue-500 text-white",
};

export default function InvestigationPlaybooks() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showSeed, setShowSeed] = useState(false);
  const [newPlaybook, setNewPlaybook] = useState({
    title: "", category: "custom" as any, description: "", severity: "medium" as any,
    triggerKeywords: "", stepsJson: "[]", kqlTemplates: "", mitreIds: "", estimatedMinutes: 30,
  });

  const { data: playbooks, isLoading, refetch } = trpc.securityInvestigator.playbookGetAll.useQuery({
    search: search || undefined,
    category: category !== "all" ? category : undefined,
  });
  const seedMut = trpc.securityInvestigator.playbookSeedLibrary.useMutation({
    onSuccess: (d) => { toast.success(`Seeded ${d.seeded} playbooks from security-investigator repo`); refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const createMut = trpc.securityInvestigator.playbookCreate.useMutation({
    onSuccess: () => { toast.success("Playbook created"); setShowCreate(false); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const items = playbooks ?? [];

  // Count by category
  const categoryCounts: Record<string, number> = {};
  for (const p of items) categoryCounts[p.category] = (categoryCounts[p.category] || 0) + 1;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-purple-500" />
            Investigation Playbooks
          </h1>
          <p className="text-muted-foreground mt-1">
            Step-by-step investigation workflows codified from the <a href="https://github.com/SCStelz/security-investigator" target="_blank" rel="noopener" className="text-purple-400 hover:underline">security-investigator</a> skill library.
            Each playbook includes KQL templates, MITRE mappings, and estimated completion time.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => seedMut.mutate()} disabled={seedMut.isPending}>
            {seedMut.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Download className="h-4 w-4 mr-1" />}
            Seed Playbooks
          </Button>
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4 mr-1" /> Create Playbook
          </Button>
        </div>
      </div>

      {/* Category cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {Object.entries(CATEGORY_CONFIG).filter(([k]) => k !== "custom" || categoryCounts[k]).map(([key, cfg]) => {
          const Icon = cfg.icon;
          const count = categoryCounts[key] ?? 0;
          const isActive = category === key;
          return (
            <div
              key={key}
              className={`bg-card border rounded-lg p-3 cursor-pointer transition-all hover:border-purple-500/50 ${isActive ? "border-purple-500 ring-1 ring-purple-500/30" : ""}`}
              onClick={() => setCategory(isActive ? "all" : key)}
            >
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded" style={{ backgroundColor: cfg.color + "20" }}>
                  <Icon className="h-4 w-4" style={{ color: cfg.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{cfg.label}</div>
                  <div className="text-xs text-muted-foreground">{count} playbook{count !== 1 ? "s" : ""}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search playbooks by title, description, keywords, or MITRE IDs..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      {/* Playbook list */}
      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      ) : items.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <BookOpen className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p className="text-lg font-medium">No playbooks found</p>
          <p className="text-sm mt-1">Click "Seed Playbooks" to import investigation workflows from the security-investigator repo.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((pb: any) => {
            const cfg = CATEGORY_CONFIG[pb.category] ?? CATEGORY_CONFIG.custom;
            const Icon = cfg.icon;
            const expanded = expandedId === pb.id;
            let steps: any[] = [];
            try { steps = JSON.parse(pb.stepsJson || "[]"); } catch {}

            return (
              <div key={pb.id} className="bg-card border rounded-lg overflow-hidden hover:border-purple-500/30 transition-colors">
                <div className="p-4 cursor-pointer flex items-start gap-3" onClick={() => setExpandedId(expanded ? null : pb.id)}>
                  <div className="mt-0.5 p-2 rounded-md" style={{ backgroundColor: cfg.color + "20" }}>
                    <Icon className="h-5 w-5" style={{ color: cfg.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-base">{pb.title}</span>
                      <Badge variant="outline" className="text-xs">{cfg.label}</Badge>
                      <Badge className={`text-xs ${SEVERITY_COLORS[pb.severity] ?? ""}`}>{pb.severity}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{pb.description}</p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> ~{pb.estimatedMinutes} min</span>
                      <span className="flex items-center gap-1"><Layers className="h-3 w-3" /> {steps.length} steps</span>
                      {pb.mitreIds && <span className="flex items-center gap-1"><Crosshair className="h-3 w-3" /> {pb.mitreIds.split(",").length} MITRE IDs</span>}
                    </div>
                  </div>
                  <div className="flex-shrink-0 mt-1">
                    {expanded ? <ChevronUp className="h-5 w-5 text-muted-foreground" /> : <ChevronDown className="h-5 w-5 text-muted-foreground" />}
                  </div>
                </div>

                {expanded && (
                  <div className="border-t px-4 py-4 bg-muted/20 space-y-4">
                    {/* Trigger keywords */}
                    {pb.triggerKeywords && (
                      <div>
                        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Trigger Keywords</h4>
                        <div className="flex gap-1 flex-wrap">
                          {pb.triggerKeywords.split(",").map((k: string) => k.trim()).filter(Boolean).map((k: string) => (
                            <Badge key={k} variant="outline" className="text-xs">{k}</Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* MITRE IDs */}
                    {pb.mitreIds && (
                      <div>
                        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">MITRE ATT&CK Mapping</h4>
                        <div className="flex gap-1 flex-wrap">
                          {pb.mitreIds.split(",").map((m: string) => m.trim()).filter(Boolean).map((m: string) => (
                            <Badge key={m} variant="outline" className="text-xs font-mono text-red-400 border-red-500/30">{m}</Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Steps */}
                    {steps.length > 0 && (
                      <div>
                        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">Investigation Steps</h4>
                        <div className="space-y-2">
                          {steps.map((step: any, i: number) => (
                            <div key={i} className="flex gap-3 items-start">
                              <div className="flex-shrink-0 w-7 h-7 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center text-xs font-bold">
                                {i + 1}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="font-medium text-sm">{step.title || step.name || `Step ${i + 1}`}</div>
                                <p className="text-xs text-muted-foreground mt-0.5">{step.description || step.action || ""}</p>
                                {step.kql && (
                                  <pre className="mt-1 bg-background border rounded p-2 text-xs font-mono overflow-x-auto max-h-[120px] overflow-y-auto whitespace-pre-wrap">{step.kql}</pre>
                                )}
                                {step.tools && (
                                  <div className="flex gap-1 mt-1 flex-wrap">
                                    {(Array.isArray(step.tools) ? step.tools : [step.tools]).map((t: string, j: number) => (
                                      <Badge key={j} variant="outline" className="text-[10px]">{t}</Badge>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* KQL templates */}
                    {pb.kqlTemplates && (
                      <div>
                        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">KQL Templates</h4>
                        <pre className="bg-background border rounded p-3 text-xs font-mono overflow-x-auto max-h-[200px] overflow-y-auto whitespace-pre-wrap">{pb.kqlTemplates}</pre>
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
            <DialogTitle className="flex items-center gap-2"><Plus className="h-5 w-5" /> Create Investigation Playbook</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Title *</label>
              <Input value={newPlaybook.title} onChange={e => setNewPlaybook(p => ({ ...p, title: e.target.value }))} placeholder="e.g., Compromised User Account Investigation" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">Category *</label>
                <Select value={newPlaybook.category} onValueChange={v => setNewPlaybook(p => ({ ...p, category: v as any }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(CATEGORY_CONFIG).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Severity</label>
                <Select value={newPlaybook.severity} onValueChange={v => setNewPlaybook(p => ({ ...p, severity: v as any }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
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
              <Textarea value={newPlaybook.description} onChange={e => setNewPlaybook(p => ({ ...p, description: e.target.value }))} rows={2} />
            </div>
            <div>
              <label className="text-sm font-medium">Trigger Keywords</label>
              <Input value={newPlaybook.triggerKeywords} onChange={e => setNewPlaybook(p => ({ ...p, triggerKeywords: e.target.value }))} placeholder="comma-separated keywords" />
            </div>
            <div>
              <label className="text-sm font-medium">MITRE IDs</label>
              <Input value={newPlaybook.mitreIds} onChange={e => setNewPlaybook(p => ({ ...p, mitreIds: e.target.value }))} placeholder="e.g., T1078, T1110" />
            </div>
            <div>
              <label className="text-sm font-medium">Estimated Minutes</label>
              <Input type="number" value={newPlaybook.estimatedMinutes} onChange={e => setNewPlaybook(p => ({ ...p, estimatedMinutes: parseInt(e.target.value) || 30 }))} />
            </div>
            <div>
              <label className="text-sm font-medium">Steps (JSON array)</label>
              <Textarea value={newPlaybook.stepsJson} onChange={e => setNewPlaybook(p => ({ ...p, stepsJson: e.target.value }))} rows={6} className="font-mono text-sm" placeholder='[{"title":"Step 1","description":"...","kql":"..."}]' />
            </div>
            <div>
              <label className="text-sm font-medium">KQL Templates</label>
              <Textarea value={newPlaybook.kqlTemplates} onChange={e => setNewPlaybook(p => ({ ...p, kqlTemplates: e.target.value }))} rows={4} className="font-mono text-sm" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={() => {
              let steps: Array<{ order: number; title: string; description: string; type: "query" | "analysis" | "investigation" | "report"; kqlHint?: string }> = [];
              try {
                const parsed = JSON.parse(newPlaybook.stepsJson || "[]");
                steps = parsed.map((s: any, i: number) => ({
                  order: s.order ?? i + 1,
                  title: s.title ?? `Step ${i + 1}`,
                  description: s.description ?? "",
                  type: s.type ?? "investigation",
                  kqlHint: s.kql ?? s.kqlHint ?? undefined,
                }));
              } catch { steps = [{ order: 1, title: "Step 1", description: "Initial investigation", type: "investigation" }]; }
              createMut.mutate({
                title: newPlaybook.title,
                category: newPlaybook.category,
                description: newPlaybook.description || undefined,
                severity: newPlaybook.severity || undefined,
                triggerKeywords: newPlaybook.triggerKeywords || undefined,
                steps,
                estimatedMinutes: newPlaybook.estimatedMinutes,
              });
            }} disabled={!newPlaybook.title || createMut.isPending}>
              {createMut.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Create Playbook
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
