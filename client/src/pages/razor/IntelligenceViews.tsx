import { useState, useRef, useEffect, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import {
  Search, Bot, FileText, Target, AlertTriangle, Plus, X,
  RefreshCw, Send, ChevronRight, ChevronDown, Trash2, ExternalLink, Eye, Settings,
  CheckCircle, Clock, Presentation, Loader2
} from "lucide-react";
import { SEVERITY_COLORS, REGION_COLORS, timeAgo } from "./constants";
import { useRegions } from "@/hooks/useRegions";
import { STALE_STANDARD } from "../../lib/queryConfig";

// ── Search Builder ──────────────────────────────────────────────────────────
export function SearchBuilder() {
  const [queries, setQueries] = useState<Array<{ id: string; name: string; query: string; filters: any }>>([]);
  const [activeQuery, setActiveQuery] = useState<string | null>(null);
  const [queryName, setQueryName] = useState("");
  const [queryText, setQueryText] = useState("");
  const [filterRegion, setFilterRegion] = useState("");
  const [filterSeverity, setFilterSeverity] = useState("");
  const [filterMonitor, setFilterMonitor] = useState("");
  const [filterDateRange, setFilterDateRange] = useState("7d");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const { regions: REGIONS } = useRegions();

  const { data: savedSearches = [], refetch: refetchSearches } = trpc.razor.listSavedSearches.useQuery(undefined, { staleTime: STALE_STANDARD });
  const saveSearchMut = trpc.razor.createSavedSearch.useMutation({
    onSuccess: () => { refetchSearches(); toast.success("Search saved"); },
  });
  const deleteSearchMut = trpc.razor.deleteSavedSearch.useMutation({
    onSuccess: () => { refetchSearches(); toast.success("Search deleted"); },
  });
  const executeSearchMut = trpc.razor.executeSearch.useMutation({
    onSuccess: (data) => { setSearchResults(data as any ?? []); },
  });

  const handleSearch = () => {
    setSearching(true);
    executeSearchMut.mutate(
      { query: queryText || "", region: filterRegion || undefined, severity: filterSeverity || undefined },
      { onSettled: () => setSearching(false) }
    );
  };
  const handleSave = () => {
    if (!queryName.trim()) return toast.error("Enter a name for this search");
    saveSearchMut.mutate({
      name: queryName,
      query: queryText,
      region: filterRegion || undefined,
      severity: filterSeverity || undefined,
    });
  };
  const loadSearch = (s: any) => {
    setQueryText(s.query || s.queryText || "");
    setQueryName(s.name || "");
    if (s.region) setFilterRegion(s.region);
    if (s.severity) setFilterSeverity(s.severity);
    setActiveQuery(s.id);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Search Builder</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Build and save complex OSINT queries</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Saved searches sidebar */}
        <div className="bg-card border border-border rounded-lg p-3 space-y-2">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Saved Searches</h3>
          {savedSearches.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center">No saved searches yet</p>
          ) : (
            savedSearches.map((s: any) => (
              <div key={s.id} role="button" tabIndex={0} onClick={() => loadSearch(s)}
                className={`p-2 rounded cursor-pointer text-xs transition-colors ${activeQuery === s.id ? 'bg-primary/20 text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
                <div className="flex items-center justify-between">
                  <span className="font-medium truncate">{s.name}</span>
                  <button onClick={(e) => { e.stopPropagation(); deleteSearchMut.mutate({ id: s.id }); }} className="text-muted-foreground hover:text-red-400">
                    <Trash2 size={10} />
                  </button>
                </div>
                <p className="text-[10px] text-muted-foreground truncate mt-0.5">{s.query || "No query"}</p>
              </div>
            ))
          )}
        </div>

        {/* Query builder */}
        <div className="lg:col-span-3 space-y-3">
          <div className="bg-card border border-border rounded-lg p-4 space-y-3">
            <div className="flex gap-2">
              <Input value={queryText} onChange={e => setQueryText(e.target.value)}
                placeholder="Search OSINT entries..." className="bg-background border-border text-foreground text-sm flex-1"
                onKeyDown={e => { if (e.key === 'Enter') handleSearch(); }} />
              <Button onClick={handleSearch} disabled={searching} className="bg-blue-600 hover:bg-blue-700 text-foreground">
                {searching ? <RefreshCw size={14} className="animate-spin" /> : <Search size={14} />}
              </Button>
            </div>
            <div className="flex gap-2 flex-wrap">
              <Select value={filterRegion || "all"} onValueChange={v => setFilterRegion(v === "all" ? "" : v)}>
                <SelectTrigger className="bg-background border-border text-foreground text-xs h-8 w-[120px]"><SelectValue placeholder="Region" /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  <SelectItem value="all">All Regions</SelectItem>
                  {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={filterSeverity || "all"} onValueChange={v => setFilterSeverity(v === "all" ? "" : v)}>
                <SelectTrigger className="bg-background border-border text-foreground text-xs h-8 w-[120px]"><SelectValue placeholder="Severity" /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  <SelectItem value="all">All Severity</SelectItem>
                  {["low", "medium", "high", "critical"].map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={filterDateRange} onValueChange={v => setFilterDateRange(v)}>
                <SelectTrigger className="bg-background border-border text-foreground text-xs h-8 w-[100px]"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {[{ l: "24h", v: "24h" }, { l: "7 days", v: "7d" }, { l: "30 days", v: "30d" }, { l: "All", v: "all" }].map(o => <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Input value={queryName} onChange={e => setQueryName(e.target.value)}
                placeholder="Name this search to save..." className="bg-background border-border text-foreground text-xs h-8 flex-1" />
              <Button size="sm" variant="outline" onClick={handleSave} className="h-8 text-xs bg-transparent border-border text-foreground">
                Save Search
              </Button>
            </div>
          </div>

          {/* Results */}
          {searchResults.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">{searchResults.length} results</p>
              {searchResults.map((entry: any) => (
                <div key={entry.id} className="bg-card border border-border rounded-lg p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge className={`text-[9px] ${SEVERITY_COLORS[entry.severity] ?? "bg-muted text-foreground"}`}>{entry.severity}</Badge>
                        <span className="text-sm font-medium text-foreground">{entry.title}</span>
                        {entry.escalated && <Badge className="bg-red-600 text-foreground text-[9px]">ESCALATED</Badge>}
                      </div>
                      {entry.summary && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{entry.summary}</p>}
                      <div className="flex items-center gap-3 mt-1.5 text-[10px] text-muted-foreground">
                        {entry.monitor_id && <span>Monitor: {entry.monitor_id}</span>}
                        {entry.region && <span className={REGION_COLORS[entry.region] ?? ""}>{entry.region}</span>}
                        {entry.source && <span>Source: {entry.source}</span>}
                        <span>{timeAgo(entry.created_at)}</span>
                      </div>
                    </div>
                    {entry.source_url && (
                      <a href={entry.source_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:text-primary shrink-0">
                        <ExternalLink size={14} />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── RAZOR AI (Sentinel) ─────────────────────────────────────────────────────
export function RazorAI() {
  const [messages, setMessages] = useState<Array<{ role: string; content: string }>>([
    { role: "assistant", content: "I'm **RAZOR Sentinel**, your AI intelligence analyst. Ask me about current threats, request analysis of specific regions or monitors, or ask for pattern detection across the OSINT feed.\n\nExamples:\n- \"Summarise critical threats in EMEA this week\"\n- \"What patterns do you see in cyber monitor entries?\"\n- \"Draft a threat brief for the executive team\"" },
  ]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const chatMut = trpc.razor.askSentinel.useMutation();

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isStreaming) return;
    const userMsg = input.trim();
    setInput("");
    setMessages(prev => [...prev, { role: "user", content: userMsg }]);
    setIsStreaming(true);
    try {
      const result = await chatMut.mutateAsync({
        question: userMsg,
        context: messages.filter(m => m.role === "user").map(m => m.content).join("\n"),
      });
      setMessages(prev => [...prev, { role: "assistant", content: result.answer as string }]);
    } catch {
      setMessages(prev => [...prev, { role: "assistant", content: "Sorry, I encountered an error. Please try again." }]);
    }
    setIsStreaming(false);
  };

  return (
    <div className="flex flex-col" style={{ height: "calc(100vh - 200px)" }}>
      <div className="flex items-center gap-2 mb-3">
        <Bot size={18} className="text-primary" />
        <h2 className="text-base font-semibold text-foreground">RAZOR Sentinel AI</h2>
        <Badge className="bg-green-900 text-green-300 text-[10px]">ONLINE</Badge>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-3 bg-card border border-border rounded-lg p-4 mb-3">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${msg.role === "user" ? "bg-blue-600 text-foreground" : "bg-muted text-foreground"}`}>
              {msg.role === "assistant" ? <Streamdown>{msg.content}</Streamdown> : msg.content}
            </div>
          </div>
        ))}
        {isStreaming && (
          <div className="flex justify-start">
            <div className="bg-muted rounded-lg px-3 py-2 text-sm text-muted-foreground">
              <RefreshCw size={14} className="animate-spin inline mr-2" /> Analysing...
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <Input value={input} onChange={e => setInput(e.target.value)}
          placeholder="Ask Sentinel..." className="bg-card border-border text-foreground text-sm flex-1"
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }} />
        <Button onClick={handleSend} disabled={isStreaming || !input.trim()} className="bg-blue-600 hover:bg-blue-700 text-foreground">
          <Send size={14} />
        </Button>
      </div>
    </div>
  );
}

// ── Shift Brief View ────────────────────────────────────────────────────────
export function ShiftBriefView() {
  const [brief, setBrief] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [shiftType, setShiftType] = useState("day");
  const [showConfig, setShowConfig] = useState(false);
  const generateBrief = trpc.razor.generateShiftBrief.useMutation();
  const triggerHandover = trpc.razor.triggerShiftHandover.useMutation();

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const result = await generateBrief.mutateAsync({ shiftType });
      setBrief(typeof result.content === "string" ? result.content : JSON.stringify(result.content));
    } catch {
      toast.error("Failed to generate shift brief");
    }
    setIsGenerating(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Shift Brief Generator</h2>
          <p className="text-xs text-muted-foreground mt-0.5">AI-generated intelligence summary for shift handover</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={shiftType} onValueChange={setShiftType}>
            <SelectTrigger className="bg-background border-border text-foreground text-xs h-8 w-[100px]"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-card border-border">
              <SelectItem value="day">Day Shift</SelectItem>
              <SelectItem value="night">Night Shift</SelectItem>
              <SelectItem value="swing">Swing Shift</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={handleGenerate} disabled={isGenerating} className="bg-blue-600 hover:bg-blue-700 text-foreground">
            {isGenerating ? <RefreshCw size={14} className="animate-spin mr-2" /> : <FileText size={14} className="mr-2" />}
            {isGenerating ? "Generating..." : "Generate Brief"}
          </Button>
        </div>
      </div>

      {brief ? (
        <div className="bg-card border border-border rounded-lg p-6">
          <div className="flex justify-end mb-3">
            <ExportToSlidesButton briefId={generateBrief.data?.id} />
          </div>
          <Streamdown>{brief}</Streamdown>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-lg p-12 text-center">
          <FileText size={32} className="mx-auto text-muted-foreground mb-3 opacity-40" />
          <p className="text-sm text-muted-foreground">Click "Generate Brief" to create an AI-powered shift handover summary.</p>
          <p className="text-xs text-muted-foreground mt-1">Includes threat landscape, escalations, and recommended actions.</p>
        </div>
      )}

      {/* Recent Briefs with Acknowledgement */}
      <RecentBriefsAckTracker />

      {/* Shift Handover Automation Config */}
      <div className="border-t border-border pt-4 mt-6">
        <button onClick={() => setShowConfig(v => !v)} className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors">
          <Settings size={14} />
          <span>Shift Handover Automation</span>
          <ChevronDown size={12} className={`transition-transform ${showConfig ? 'rotate-180' : ''}`} />
        </button>
        {showConfig && <ShiftHandoverConfig />}
      </div>
    </div>
  );
}

function RecentBriefsAckTracker() {
  const { data: briefs = [], isLoading } = trpc.razor.getShiftBriefs.useQuery(undefined, { staleTime: STALE_STANDARD });
  const [expandedId, setExpandedId] = useState<number | null>(null);

  if (isLoading) return <div className="text-xs text-muted-foreground py-2">Loading recent briefs...</div>;
  const recent = briefs.slice(0, 5); // Show last 5
  if (!recent.length) return null;

  return (
    <div className="border-t border-border pt-4 mt-4">
      <h3 className="text-sm font-medium text-foreground mb-3 flex items-center gap-2">
        <CheckCircle size={14} className="text-emerald-400" />
        Recent Briefs — Acknowledgement Tracker
      </h3>
      <div className="space-y-2">
        {recent.map((b: any) => (
          <BriefAckRow key={b.id} brief={b} expanded={expandedId === b.id} onToggle={() => setExpandedId(expandedId === b.id ? null : b.id)} />
        ))}
      </div>
    </div>
  );
}

function BriefAckRow({ brief, expanded, onToggle }: { brief: any; expanded: boolean; onToggle: () => void }) {
  const utils = trpc.useUtils();
  const { data: summary } = trpc.razor.getAckSummary.useQuery({ briefId: brief.id }, { staleTime: STALE_STANDARD, enabled: expanded });
  const ackMut = trpc.razor.acknowledgeBrief.useMutation({
    onSuccess: () => { utils.razor.getAckSummary.invalidate({ briefId: brief.id }); toast.success("Brief acknowledged"); },
  });

  const ts = new Date(Number(brief.createdAt || brief.created_at)).toLocaleString();
  const shiftType = brief.shiftType || brief.shift_type || "Unknown";

  return (
    <div className="bg-card border border-border rounded-lg">
      <button onClick={onToggle} className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-muted/30 transition-colors">
        <div className="flex items-center gap-3">
          <FileText size={14} className="text-blue-400" />
          <div>
            <span className="text-sm text-foreground font-medium">{shiftType} Shift Brief</span>
            <span className="text-xs text-muted-foreground ml-2">{ts}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {summary && (
            <span className={`text-xs px-2 py-0.5 rounded-full ${summary.pending > 0 ? 'bg-amber-500/10 text-amber-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
              {summary.acknowledged}/{summary.total} acknowledged
            </span>
          )}
          <ChevronDown size={12} className={`text-muted-foreground transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </div>
      </button>
      {expanded && summary && (
        <div className="px-4 pb-4 pt-1 border-t border-border">
          {/* Progress bar */}
          <div className="mb-3">
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${summary.total > 0 ? (summary.acknowledged / summary.total) * 100 : 0}%` }} />
            </div>
            <p className="text-xs text-muted-foreground mt-1">{summary.acknowledged} of {summary.total} active team members acknowledged</p>
          </div>
          {/* Ack button */}
          <div className="flex items-center gap-2 mb-3">
            <Button size="sm" onClick={() => ackMut.mutate({ briefId: brief.id })} disabled={ackMut.isPending}
              className="bg-emerald-600 hover:bg-emerald-700 text-foreground text-xs">
              <CheckCircle size={12} className="mr-1" /> {ackMut.isPending ? "Acknowledging..." : "Acknowledge Brief"}
            </Button>
            <ExportToSlidesButton briefId={brief.id} />
          </div>
          {/* Acknowledged list */}
          {summary.acks.length > 0 && (
            <div className="mb-2">
              <p className="text-xs font-medium text-emerald-400 mb-1">Acknowledged:</p>
              <div className="flex flex-wrap gap-1">
                {summary.acks.map((a: any) => (
                  <span key={a.userId} className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-500/10 text-emerald-400 rounded text-xs">
                    <CheckCircle size={10} /> {a.userName}
                    <span className="text-emerald-400/50 ml-1">{new Date(a.acknowledgedAt).toLocaleTimeString()}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
          {/* Pending list */}
          {summary.pendingUsers.length > 0 && (
            <div>
              <p className="text-xs font-medium text-amber-400 mb-1">Pending ({summary.pending}):</p>
              <div className="flex flex-wrap gap-1">
                {summary.pendingUsers.map((u: any) => (
                  <span key={u.userId} className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-500/10 text-amber-400 rounded text-xs">
                    <Clock size={10} /> {u.userName}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ShiftHandoverConfig() {
  const { data: config, isLoading } = trpc.razor.getShiftHandoverConfig.useQuery(undefined, { staleTime: STALE_STANDARD });
  const saveMut = trpc.razor.saveShiftHandoverConfig.useMutation({
    onSuccess: () => toast.success("Shift handover config saved"),
    onError: () => toast.error("Failed to save config"),
  });
  const triggerMut = trpc.razor.triggerShiftHandover.useMutation({
    onSuccess: (r) => r.success ? toast.success("Shift handover triggered") : toast.error("Handover failed"),
  });

  const [enabled, setEnabled] = useState(false);
  const [shiftTimes, setShiftTimes] = useState<string[]>(["06:00", "14:00", "22:00"]);
  const [notifyEmails, setNotifyEmails] = useState("");
  const [autoEmail, setAutoEmail] = useState(true);
  const [autoSse, setAutoSse] = useState(true);
  const [escalationMinutes, setEscalationMinutes] = useState(30);
  const [newTime, setNewTime] = useState("");
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (config && !initialized) {
      setEnabled(config.enabled);
      setShiftTimes(config.shiftTimes);
      setNotifyEmails(config.notifyEmails);
      setAutoEmail(config.autoEmail);
      setAutoSse(config.autoSse);
      setEscalationMinutes(config.escalationMinutes ?? 30);
      setInitialized(true);
    }
  }, [config, initialized]);

  if (isLoading) return <div className="text-xs text-muted-foreground py-4">Loading config...</div>;

  const addTime = () => {
    if (newTime && !shiftTimes.includes(newTime) && shiftTimes.length < 6) {
      setShiftTimes(prev => [...prev, newTime].sort());
      setNewTime("");
    }
  };

  const removeTime = (t: string) => setShiftTimes(prev => prev.filter(x => x !== t));

  const handleSave = () => {
    saveMut.mutate({ enabled, shiftTimes, notifyEmails, autoGenerate: true, autoEmail, autoSse, escalationMinutes });
  };

  return (
    <div className="mt-3 bg-card border border-border rounded-lg p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-medium text-foreground">Automated Shift Handover</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Auto-generate and distribute shift briefs at configured times</p>
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)}
            className="rounded border-border" />
          <span className="text-xs text-muted-foreground">{enabled ? "Enabled" : "Disabled"}</span>
        </label>
      </div>

      <div>
        <Label className="text-xs text-muted-foreground mb-1.5 block">Shift Change Times (UTC)</Label>
        <div className="flex flex-wrap gap-2 mb-2">
          {shiftTimes.map(t => (
            <span key={t} className="inline-flex items-center gap-1 px-2 py-1 bg-blue-500/10 text-blue-400 rounded text-xs">
              {t}
              <button onClick={() => removeTime(t)} className="hover:text-red-400">
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <Input type="time" value={newTime} onChange={e => setNewTime(e.target.value)}
            className="bg-background border-border text-foreground text-xs h-7 w-32" />
          <Button size="sm" variant="outline" onClick={addTime} className="h-7 text-xs">
            <Plus size={10} className="mr-1" /> Add
          </Button>
        </div>
      </div>

      <div>
        <Label className="text-xs text-muted-foreground mb-1.5 block">Notify Emails (comma-separated)</Label>
        <Input value={notifyEmails} onChange={e => setNotifyEmails(e.target.value)}
          className="bg-background border-border text-foreground text-xs h-8"
          placeholder="analyst1@company.com, supervisor@company.com" />
      </div>

      <div className="flex gap-4 flex-wrap">
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={autoEmail} onChange={e => setAutoEmail(e.target.checked)}
            className="rounded border-border" />
          <span className="text-xs text-muted-foreground">Email brief to team</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={autoSse} onChange={e => setAutoSse(e.target.checked)}
            className="rounded border-border" />
          <span className="text-xs text-muted-foreground">Push SSE notification</span>
        </label>
      </div>

      <div>
        <Label className="text-xs text-muted-foreground mb-1.5 block">Escalation Threshold</Label>
        <div className="flex items-center gap-3">
          <Select value={String(escalationMinutes)} onValueChange={v => setEscalationMinutes(Number(v))}>
            <SelectTrigger className="bg-background border-border text-foreground text-xs h-7 w-[140px]"><SelectValue /></SelectTrigger>
            <SelectContent className="bg-card border-border">
              <SelectItem value="5">5 minutes</SelectItem>
              <SelectItem value="10">10 minutes</SelectItem>
              <SelectItem value="15">15 minutes</SelectItem>
              <SelectItem value="30">30 minutes</SelectItem>
              <SelectItem value="45">45 minutes</SelectItem>
              <SelectItem value="60">60 minutes</SelectItem>
              <SelectItem value="90">90 minutes</SelectItem>
              <SelectItem value="120">120 minutes</SelectItem>
            </SelectContent>
          </Select>
          <span className="text-xs text-muted-foreground">Notify owner if no analyst acknowledges the shift brief within this window</span>
        </div>
      </div>

      <div className="flex gap-2 pt-2 border-t border-border">
        <Button onClick={handleSave} disabled={saveMut.isPending} size="sm" className="bg-blue-600 hover:bg-blue-700 text-foreground text-xs">
          {saveMut.isPending ? "Saving..." : "Save Configuration"}
        </Button>
        <Button onClick={() => triggerMut.mutate({ shiftType: "Manual Trigger" })} disabled={triggerMut.isPending}
          size="sm" variant="outline" className="text-xs">
          {triggerMut.isPending ? "Triggering..." : "Trigger Now"}
        </Button>
      </div>
    </div>
  );
}

// ── Export to Google Slides Button ─────────────────────────────────────────
function ExportToSlidesButton({ briefId }: { briefId?: number }) {
  const exportMut = trpc.razor.exportBriefToSlides.useMutation({
    onSuccess: (data) => {
      if (data.url) {
        window.open(data.url, "_blank");
        toast.success("Shift brief exported to Google Slides", {
          description: "Opening presentation in new tab...",
        });
      }
    },
    onError: (err: any) => {
      toast.error("Failed to export to Slides", { description: err.message });
    },
  });

  if (!briefId) return null;

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => exportMut.mutate({ briefId })}
      disabled={exportMut.isPending}
      className="text-xs gap-1.5 border-blue-500/30 text-blue-400 hover:bg-blue-500/10 hover:text-blue-300"
    >
      {exportMut.isPending ? (
        <><Loader2 size={12} className="animate-spin" /> Exporting...</>
      ) : (
        <><Presentation size={12} /> Export to Google Slides</>
      )}
    </Button>
  );
}

// ── Watchlist View ──────────────────────────────────────────────────────────
export function WatchlistView() {
  const { regions: REGIONS } = useRegions();
  const utils = trpc.useUtils();
  const { data: watchlist = [], isLoading } = trpc.razor.getWatchlist.useQuery({});
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ subject: "", category: "keyword" as const, region: "GLOBAL", description: "" });

  const addMut = trpc.razor.createWatchlistEntry.useMutation({
    onSuccess: () => { utils.razor.getWatchlist.invalidate(); setShowAdd(false); setForm({ subject: "", category: "keyword", region: "GLOBAL", description: "" }); toast.success("Added to watchlist"); },
  });
  const removeMut = trpc.razor.deleteWatchlistEntry.useMutation({
    onSuccess: () => { utils.razor.getWatchlist.invalidate(); toast.success("Removed from watchlist"); },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Watchlist</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Tracked keywords, entities, and IOCs for automated alerting</p>
        </div>
        <Button size="sm" onClick={() => setShowAdd(v => !v)} className="bg-blue-600 hover:bg-blue-700 text-foreground text-xs">
          <Plus size={12} className="mr-1" /> Add Item
        </Button>
      </div>

      {showAdd && (
        <div className="bg-card border border-border rounded-lg p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Subject / Value</Label>
              <Input value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                className="bg-background border-border text-foreground text-sm h-8" placeholder="e.g. APT29, 192.168.1.1, keyword" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Category</Label>
              <Select value={form.category} onValueChange={(v: any) => setForm(f => ({ ...f, category: v }))}>
                <SelectTrigger className="bg-background border-border text-foreground text-xs h-8"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {(["keyword", "person", "location", "organisation", "vessel", "vehicle"] as const).map(t => <SelectItem key={t} value={t}>{t.toUpperCase()}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Region</Label>
              <Select value={form.region} onValueChange={v => setForm(f => ({ ...f, region: v }))}>
                <SelectTrigger className="bg-background border-border text-foreground text-xs h-8"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {REGIONS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Description</Label>
              <Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                className="bg-background border-border text-foreground text-sm h-8" placeholder="Optional context" />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button size="sm" variant="ghost" onClick={() => setShowAdd(false)} className="text-xs">Cancel</Button>
            <Button size="sm" disabled={!form.subject.trim() || addMut.isPending}
              onClick={() => addMut.mutate({ subject: form.subject, category: form.category, region: form.region, description: form.description })}
              className="bg-blue-600 hover:bg-blue-700 text-foreground text-xs">
              {addMut.isPending ? "Adding..." : "Add to Watchlist"}
            </Button>
          </div>
        </div>
      )}

      <div className="bg-card border border-border rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="py-10 text-center text-muted-foreground">Loading watchlist...</div>
        ) : watchlist.length === 0 ? (
          <div className="py-10 text-center text-muted-foreground">
            <Target size={28} className="mx-auto mb-2 opacity-30" />
            <div>No watchlist items</div>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                {["Category", "Subject", "Region", "Description", "Added", "Priority", "Actions"].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {watchlist.map((item: any) => (
                <tr key={item.id} className="hover:bg-muted/30">
                  <td className="px-4 py-2.5"><Badge className="bg-muted text-foreground text-[10px]">{(item.category ?? item.type ?? "").toUpperCase()}</Badge></td>
                  <td className="px-4 py-2.5 text-xs font-medium text-foreground">{item.subject ?? item.term}</td>
                  <td className="px-4 py-2.5"><span className={`text-[10px] font-medium ${REGION_COLORS[item.region] ?? 'text-muted-foreground'}`}>{item.region}</span></td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-[200px] truncate">{item.description || item.notes || "—"}</td>
                  <td className="px-4 py-2.5 text-[11px] text-muted-foreground">{item.created_at ? timeAgo(item.created_at) : item.createdAt ? timeAgo(item.createdAt) : "—"}</td>
                  <td className="px-4 py-2.5 text-xs text-foreground">{item.priority ?? "medium"}</td>
                  <td className="px-4 py-2.5">
                    <button onClick={() => { if (confirm(`Remove "${item.subject ?? item.term}"?`)) removeMut.mutate({ id: item.id }); }}
                      className="text-muted-foreground hover:text-red-400">
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ── Escalations View ────────────────────────────────────────────────────────
export function EscalationsView({ feed, onRefresh }: { feed: any[]; onRefresh: () => void }) {
  const escalated = useMemo(() => feed.filter((e: any) => e.escalated), [feed]);
  const dismissMut = trpc.razor.updateOsintEntry.useMutation({ onSuccess: () => onRefresh() });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
            <AlertTriangle size={16} className="text-red-400" /> Escalations
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">{escalated.length} escalated entries requiring attention</p>
        </div>
        <Button size="sm" variant="outline" onClick={onRefresh} className="text-xs bg-transparent border-border text-foreground">
          <RefreshCw size={12} className="mr-1" /> Refresh
        </Button>
      </div>

      {escalated.length === 0 ? (
        <div className="bg-card border border-border rounded-lg p-12 text-center">
          <AlertTriangle size={32} className="mx-auto text-muted-foreground mb-3 opacity-40" />
          <p className="text-sm text-muted-foreground">No active escalations</p>
        </div>
      ) : (
        <div className="space-y-2">
          {escalated.map((entry: any) => (
            <div key={entry.id} className="bg-card border border-red-500/30 rounded-lg p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge className={`text-[9px] ${SEVERITY_COLORS[entry.severity] ?? "bg-muted text-foreground"}`}>{entry.severity}</Badge>
                    <span className="text-sm font-medium text-foreground">{entry.title}</span>
                    <Badge className="bg-muted text-foreground text-[9px]">{entry.monitor_id}</Badge>
                  </div>
                  {entry.summary && <p className="text-xs text-muted-foreground mt-1">{entry.summary}</p>}
                  <div className="flex items-center gap-3 mt-1.5 text-[10px] text-muted-foreground">
                    {entry.region && <span className={REGION_COLORS[entry.region] ?? ""}>{entry.region}</span>}
                    {entry.source && <span>Source: {entry.source}</span>}
                    <span>{timeAgo(entry.created_at)}</span>
                  </div>
                </div>
                <div className="flex gap-1 shrink-0">
                  {entry.source_url && (
                    <a href={entry.source_url} target="_blank" rel="noopener noreferrer"
                      className="text-primary hover:text-primary p-1">
                      <ExternalLink size={14} />
                    </a>
                  )}
                  <Button size="sm" variant="ghost" className="h-7 text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      const reason = prompt("Dismiss reason:");
                      if (reason) dismissMut.mutate({ id: entry.id, dismissed: true, dismissReason: reason });
                    }}>
                    <X size={12} className="mr-1" /> Dismiss
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
