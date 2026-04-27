import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Search, Eye, Plus, Loader2, Sparkles, BarChart2,
  User, Building2, Globe, Wallet, Phone, Mail, AtSign,
  Car, MapPin, FileText, Flag, AlertTriangle, Clock,
  Crosshair, List, BookOpen, Radar, ChevronDown, ChevronUp,
  Target, Shield, Activity, Zap
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

const SUBJECT_ICONS: Record<string, any> = {
  individual: User, entity: Building2, domain: Globe, crypto_wallet: Wallet,
  phone: Phone, email: Mail, username: AtSign, vehicle: Car, address: MapPin,
};

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-gray-500 text-white",
  in_progress: "bg-blue-500 text-white",
  completed: "bg-green-600 text-white",
  monitoring: "bg-purple-500 text-white",
};

const RISK_COLORS: Record<string, string> = {
  none: "bg-gray-400 text-white",
  low: "bg-blue-500 text-white",
  medium: "bg-yellow-500 text-black",
  high: "bg-orange-500 text-white",
  critical: "bg-red-600 text-white",
};

const TEMPLATE_ICONS: Record<string, any> = {
  person: User, entity: Building2, domain: Globe,
  financial: Activity, cyber: Shield, social: AtSign, comprehensive: Target,
};

export default function OsintSearch() {
  const [tab, setTab] = useState("dashboard");
  const [profileSearch, setProfileSearch] = useState("");
  const [profileStatus, setProfileStatus] = useState("");
  const [showNewProfile, setShowNewProfile] = useState(false);
  const [showAiSearch, setShowAiSearch] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<any>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<any>(null);
  const [expandedTemplates, setExpandedTemplates] = useState<Set<number>>(new Set());

  // New profile form
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("individual");
  const [newNotes, setNewNotes] = useState("");

  // AI search form
  const [aiSubject, setAiSubject] = useState("");
  const [aiType, setAiType] = useState("individual");
  const [aiKnownInfo, setAiKnownInfo] = useState("");
  const [aiDepth, setAiDepth] = useState("standard");

  const stats = trpc.osintSearch.getStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const profiles = trpc.osintSearch.listProfiles.useQuery({
    search: profileSearch || undefined,
    status: profileStatus && profileStatus !== "all" ? profileStatus : undefined,
  });
  const templates = trpc.osintSearch.listTemplates.useQuery({});
  const watchlists = trpc.osintSearch.listWatchlists.useQuery(undefined, { staleTime: STALE_STANDARD });
  const utils = trpc.useUtils();

  const createProfile = trpc.osintSearch.createProfile.useMutation({
    onSuccess: () => { utils.osintSearch.listProfiles.invalidate(); utils.osintSearch.getStats.invalidate(); toast.success("Search profile created"); setShowNewProfile(false); setNewName(""); setNewNotes(""); },
  });

  const aiSearch = trpc.osintSearch.runAiSearch.useMutation({
    onSuccess: () => { toast.success("AI OSINT search complete"); },
  });

  const parseJson = (val: any) => {
    if (!val) return [];
    if (Array.isArray(val)) return val;
    try { return JSON.parse(val); } catch { return []; }
  };

  const toggleTemplate = (id: number) => {
    setExpandedTemplates(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Radar className="text-blue-500" size={28} />
            OSINT Search Automation
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Multi-source automated intelligence search — powered by Seekr, Last30Days, CAI, and Onyx patterns
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowAiSearch(true)}>
            <Sparkles size={14} className="mr-1" /> AI Research
          </Button>
          <Button size="sm" onClick={() => setShowNewProfile(true)}>
            <Plus size={14} className="mr-1" /> New Search
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="dashboard"><BarChart2 size={14} className="mr-1" /> Dashboard</TabsTrigger>
          <TabsTrigger value="profiles"><Search size={14} className="mr-1" /> Search Profiles ({(profiles.data as any[])?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="templates"><BookOpen size={14} className="mr-1" /> Templates ({(templates.data as any[])?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="watchlists"><Eye size={14} className="mr-1" /> Watchlists ({(watchlists.data as any[])?.length ?? 0})</TabsTrigger>
        </TabsList>

        {/* ─── Dashboard ──────────────────────────────────────────────────── */}
        <TabsContent value="dashboard" className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Search Profiles", value: stats.data?.totalProfiles ?? 0, icon: Search, color: "text-blue-500" },
              { label: "Completed", value: stats.data?.completedSearches ?? 0, icon: Zap, color: "text-green-500" },
              { label: "Monitoring", value: stats.data?.monitoringSubjects ?? 0, icon: Eye, color: "text-purple-500" },
              { label: "Flagged Results", value: stats.data?.flaggedResults ?? 0, icon: Flag, color: "text-red-500" },
            ].map((s, i) => (
              <div key={i} className="border rounded-lg p-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                  <s.icon size={14} className={s.color} /> {s.label}
                </div>
                <div className="text-2xl font-bold">{s.value}</div>
              </div>
            ))}
          </div>

          {/* Intelligence Sources */}
          <div className="border rounded-lg p-4">
            <h3 className="font-semibold mb-3">Integrated Intelligence Sources</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
              <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <div className="font-semibold text-blue-400 mb-1">Seekr OSINT</div>
                <div className="text-muted-foreground text-xs">Person database, account discovery across 50+ platforms, OSINT search guide</div>
              </div>
              <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                <div className="font-semibold text-green-400 mb-1">Last30Days</div>
                <div className="text-muted-foreground text-xs">Multi-source research across Reddit, X, YouTube, HN with quality scoring</div>
              </div>
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                <div className="font-semibold text-red-400 mb-1">CAI Cyber</div>
                <div className="text-muted-foreground text-xs">Cybersecurity recon, domain intelligence, threat assessment automation</div>
              </div>
              <div className="p-3 rounded-lg bg-purple-500/10 border border-purple-500/20">
                <div className="font-semibold text-purple-400 mb-1">Onyx RAG</div>
                <div className="text-muted-foreground text-xs">Deep research workflow, 50+ connectors, hybrid search (vector + keyword)</div>
              </div>
            </div>
          </div>

          {/* Search Templates Summary */}
          <div className="border rounded-lg p-4">
            <h3 className="font-semibold mb-3">Available Search Templates</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {(templates.data as any[] ?? []).map((t: any) => {
                const Icon = TEMPLATE_ICONS[t.category] || Search;
                return (
                  <div key={t.id} className="flex items-center gap-3 p-3 rounded-lg border cursor-pointer hover:bg-accent/50" role="button" tabIndex={0} onClick={() => { setTab("templates"); setExpandedTemplates(new Set([t.id])); }}>
                    <Icon size={18} className="text-muted-foreground" />
                    <div>
                      <div className="font-medium text-sm">{t.name}</div>
                      <div className="text-xs text-muted-foreground">{t.estimatedDuration}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </TabsContent>

        {/* ─── Search Profiles ────────────────────────────────────────────── */}
        <TabsContent value="profiles" className="space-y-4">
          <div className="flex gap-2 flex-wrap">
            <Input placeholder="Search profiles..." value={profileSearch} onChange={e => setProfileSearch(e.target.value)} className="max-w-xs" />
            <Select value={profileStatus} onValueChange={setProfileStatus}>
              <SelectTrigger className="w-[140px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="monitoring">Monitoring</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {profiles.isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="animate-spin" size={24} /></div>
          ) : (profiles.data as any[] ?? []).length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Search size={32} className="mx-auto mb-2 opacity-40" />
              <p>No search profiles yet</p>
              <p className="text-xs mt-1">Create a new search profile to start an OSINT investigation</p>
              <Button size="sm" className="mt-3" onClick={() => setShowNewProfile(true)}>
                <Plus size={14} className="mr-1" /> New Search Profile
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {(profiles.data as any[] ?? []).map((p: any) => {
                const Icon = SUBJECT_ICONS[p.subjectType] || User;
                return (
                  <div key={p.id} className="border rounded-lg p-4 hover:bg-accent/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                        <Icon size={18} />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{p.subjectName}</span>
                          <Badge variant="outline" className="text-xs font-mono">{p.profileRef}</Badge>
                          <Badge className={STATUS_COLORS[p.searchStatus] || ""}>{p.searchStatus}</Badge>
                          <Badge variant="secondary" className="text-xs">{p.subjectType}</Badge>
                        </div>
                        {p.notes && <p className="text-sm text-muted-foreground mt-1 line-clamp-1">{p.notes}</p>}
                      </div>
                      {p.qualityScore > 0 && (
                        <div className="text-right">
                          <div className="text-xs text-muted-foreground">Quality</div>
                          <div className="font-bold">{(p.qualityScore * 100).toFixed(0)}%</div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ─── Templates ──────────────────────────────────────────────────── */}
        <TabsContent value="templates" className="space-y-4">
          {templates.isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="animate-spin" size={24} /></div>
          ) : (
            <div className="space-y-3">
              {(templates.data as any[] ?? []).map((t: any) => {
                const Icon = TEMPLATE_ICONS[t.category] || Search;
                const isExpanded = expandedTemplates.has(t.id);
                return (
                  <div key={t.id} className="border rounded-lg overflow-hidden">
                    <div
                      className="flex items-center gap-3 p-4 cursor-pointer hover:bg-accent/50 transition-colors"
                      onClick={() => toggleTemplate(t.id)}
                    >
                      <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                        <Icon size={18} />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="font-mono text-xs">{t.templateId}</Badge>
                          <span className="font-semibold">{t.name}</span>
                          <Badge variant="secondary" className="text-xs">{t.category}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1 line-clamp-1">{t.description}</p>
                      </div>
                      <div className="text-right text-xs text-muted-foreground">
                        <Clock size={12} className="inline mr-1" />{t.estimatedDuration}
                      </div>
                      {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </div>
                    {isExpanded && (
                      <div className="border-t p-4 space-y-4 text-sm bg-muted/30">
                        <p>{t.description}</p>

                        <div>
                          <div className="font-semibold text-xs uppercase text-muted-foreground mb-2">Search Sources</div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {parseJson(t.searchSources).map((src: any, i: number) => (
                              <div key={i} className="p-2 rounded border text-xs">
                                <div className="font-medium">{src.source}</div>
                                <div className="text-muted-foreground mt-1">
                                  {(src.platforms || src.databases || src.tools || src.services || []).join(", ")}
                                </div>
                                <Badge variant="outline" className="text-xs mt-1">{src.priority} priority</Badge>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="font-semibold text-xs uppercase text-muted-foreground mb-2">Automation Steps</div>
                          <ol className="space-y-1">
                            {parseJson(t.automationSteps).map((step: string, i: number) => (
                              <li key={i} className="text-xs flex gap-2">
                                <span className="text-muted-foreground">{step}</span>
                              </li>
                            ))}
                          </ol>
                        </div>

                        <div>
                          <div className="font-semibold text-xs uppercase text-muted-foreground mb-2">Sample Search Queries</div>
                          <div className="space-y-1">
                            {parseJson(t.searchQueries).map((q: string, i: number) => (
                              <div key={i} className="font-mono text-xs bg-background p-1.5 rounded border">{q}</div>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="font-semibold text-xs uppercase text-muted-foreground mb-2">Risk Indicator Checks</div>
                          <div className="flex flex-wrap gap-1">
                            {parseJson(t.riskIndicatorChecks).map((check: string, i: number) => (
                              <Badge key={i} variant="outline" className="text-xs">{check}</Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ─── Watchlists ─────────────────────────────────────────────────── */}
        <TabsContent value="watchlists" className="space-y-4">
          {watchlists.isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="animate-spin" size={24} /></div>
          ) : (watchlists.data as any[] ?? []).length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Eye size={32} className="mx-auto mb-2 opacity-40" />
              <p>No watchlists configured</p>
              <p className="text-xs mt-1">Create a watchlist to automatically monitor subjects on a schedule</p>
            </div>
          ) : (
            <div className="space-y-2">
              {(watchlists.data as any[] ?? []).map((w: any) => (
                <div key={w.id} className="border rounded-lg p-4">
                  <div className="flex items-center gap-3">
                    <Eye size={18} className="text-purple-500" />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{w.name}</span>
                        <Badge variant="outline" className="font-mono text-xs">{w.watchlistRef}</Badge>
                        <Badge variant={w.enabled ? "default" : "secondary"}>{w.enabled ? "Active" : "Paused"}</Badge>
                        <Badge variant="outline" className="text-xs">{w.searchFrequency}</Badge>
                      </div>
                      {w.description && <p className="text-sm text-muted-foreground mt-1">{w.description}</p>}
                    </div>
                    <div className="text-right text-xs text-muted-foreground">
                      <div>{parseJson(w.subjectIds).length} subjects</div>
                      <div>{w.alertCount} alerts</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ─── New Profile Dialog ───────────────────────────────────────────── */}
      <Dialog open={showNewProfile} onOpenChange={setShowNewProfile}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Plus size={18} /> New Search Profile</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Subject Name</label>
              <Input placeholder="e.g., John Smith, Acme Corp, example.com" value={newName} onChange={e => setNewName(e.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium">Subject Type</label>
              <Select value={newType} onValueChange={setNewType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="individual">Individual</SelectItem>
                  <SelectItem value="entity">Entity / Company</SelectItem>
                  <SelectItem value="domain">Domain</SelectItem>
                  <SelectItem value="crypto_wallet">Crypto Wallet</SelectItem>
                  <SelectItem value="phone">Phone Number</SelectItem>
                  <SelectItem value="email">Email Address</SelectItem>
                  <SelectItem value="username">Username</SelectItem>
                  <SelectItem value="vehicle">Vehicle</SelectItem>
                  <SelectItem value="address">Address</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Notes</label>
              <Textarea placeholder="Any known information about the subject..." value={newNotes} onChange={e => setNewNotes(e.target.value)} rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewProfile(false)}>Cancel</Button>
            <Button onClick={() => createProfile.mutate({ subjectName: newName, subjectType: newType as any, notes: newNotes || undefined })} disabled={createProfile.isPending || !newName}>
              {createProfile.isPending ? <><Loader2 size={14} className="mr-1 animate-spin" /> Creating...</> : <><Plus size={14} className="mr-1" /> Create Profile</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── AI Research Dialog ───────────────────────────────────────────── */}
      <Dialog open={showAiSearch} onOpenChange={setShowAiSearch}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Sparkles size={18} /> AI OSINT Research</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Subject Name</label>
                <Input placeholder="e.g., John Smith" value={aiSubject} onChange={e => setAiSubject(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium">Subject Type</label>
                <Select value={aiType} onValueChange={setAiType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="individual">Individual</SelectItem>
                    <SelectItem value="entity">Entity</SelectItem>
                    <SelectItem value="domain">Domain</SelectItem>
                    <SelectItem value="crypto_wallet">Crypto Wallet</SelectItem>
                    <SelectItem value="phone">Phone</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="username">Username</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Known Information</label>
              <Textarea placeholder="e.g., DOB: 1985-03-15, last known address: 123 Main St, London, UK, email: john@example.com" value={aiKnownInfo} onChange={e => setAiKnownInfo(e.target.value)} rows={3} />
            </div>
            <div>
              <label className="text-sm font-medium">Search Depth</label>
              <Select value={aiDepth} onValueChange={setAiDepth}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="quick">Quick (5 min)</SelectItem>
                  <SelectItem value="standard">Standard (15 min)</SelectItem>
                  <SelectItem value="deep">Deep (30+ min)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAiSearch(false)}>Cancel</Button>
            <Button
              onClick={() => aiSearch.mutate({ subjectName: aiSubject, subjectType: aiType as any, knownInfo: aiKnownInfo || undefined, searchDepth: aiDepth as any })}
              disabled={aiSearch.isPending || !aiSubject}
            >
              {aiSearch.isPending ? <><Loader2 size={14} className="mr-1 animate-spin" /> Researching...</> : <><Sparkles size={14} className="mr-1" /> Run AI Research</>}
            </Button>
          </DialogFooter>
          {aiSearch.data && (
            <div className="border rounded-lg p-4 mt-4 space-y-4 text-sm bg-muted/30">
              <div className="flex items-center gap-2">
                <h4 className="font-semibold">Research Results</h4>
                <Badge className={RISK_COLORS[(aiSearch.data as any).riskAssessment?.overallRisk] || ""}>{(aiSearch.data as any).riskAssessment?.overallRisk} risk</Badge>
                <Badge variant="secondary">Quality: {((aiSearch.data as any).qualityScore * 100).toFixed(0)}%</Badge>
              </div>

              {/* Search Plan */}
              <div>
                <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Search Plan</div>
                <div className="flex flex-wrap gap-1 mb-2">
                  {((aiSearch.data as any).searchPlan?.sources || []).map((s: string, i: number) => (
                    <Badge key={i} variant="outline" className="text-xs">{s}</Badge>
                  ))}
                </div>
              </div>

              {/* Findings */}
              <div>
                <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Findings ({(aiSearch.data as any).findings?.length || 0})</div>
                <div className="space-y-2">
                  {((aiSearch.data as any).findings || []).slice(0, 10).map((f: any, i: number) => (
                    <div key={i} className="p-2 rounded border text-xs">
                      <div className="flex items-center gap-2">
                        <Badge className={`${RISK_COLORS[f.riskLevel] || ""} text-xs`}>{f.riskLevel}</Badge>
                        <span className="font-medium">{f.title}</span>
                        <span className="text-muted-foreground ml-auto">{f.source}</span>
                      </div>
                      <p className="text-muted-foreground mt-1">{f.snippet}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Risk Assessment */}
              <div>
                <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Risk Factors</div>
                <div className="flex flex-wrap gap-1">
                  {((aiSearch.data as any).riskAssessment?.riskFactors || []).map((r: string, i: number) => (
                    <Badge key={i} variant="outline" className="text-xs">{r}</Badge>
                  ))}
                </div>
              </div>

              {/* Next Steps */}
              <div>
                <div className="font-semibold text-xs uppercase text-muted-foreground mb-1">Recommended Next Steps</div>
                <ol className="list-decimal list-inside space-y-1">
                  {((aiSearch.data as any).nextSteps || []).map((s: string, i: number) => (
                    <li key={i} className="text-xs">{s}</li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
