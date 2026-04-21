import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Zap, ExternalLink, History, Play } from "lucide-react";
import { timeAgo } from "./constants";
import { STALE_REALTIME } from "../../lib/queryConfig";

const RECON_TOOLS = [
  { name: "VirusTotal",      icon: "🛡️", color: "text-blue-400",    urlTemplate: (q: string) => `https://www.virustotal.com/gui/search/${encodeURIComponent(q)}`, types: ["domain", "ip", "hash"] },
  { name: "Shodan",          icon: "🔍", color: "text-red-400",     urlTemplate: (q: string) => `https://www.shodan.io/search?query=${encodeURIComponent(q)}`, types: ["ip", "domain"] },
  { name: "AbuseIPDB",       icon: "🚨", color: "text-orange-400",  urlTemplate: (q: string) => `https://www.abuseipdb.com/check/${encodeURIComponent(q)}`, types: ["ip"] },
  { name: "DNSDumpster",     icon: "🌐", color: "text-cyan-400",    urlTemplate: (q: string) => `https://dnsdumpster.com/?q=${encodeURIComponent(q)}`, types: ["domain"] },
  { name: "AlienVault OTX",  icon: "👽", color: "text-purple-400",  urlTemplate: (q: string) => `https://otx.alienvault.com/indicator/search/${encodeURIComponent(q)}`, types: ["domain", "ip", "hash"] },
  { name: "NVD (NIST)",      icon: "📚", color: "text-green-400",   urlTemplate: (q: string) => `https://nvd.nist.gov/vuln/search/results?query=${encodeURIComponent(q)}`, types: ["cve"] },
  { name: "Hybrid Analysis", icon: "🧪", color: "text-yellow-400",  urlTemplate: (q: string) => `https://hybrid-analysis.com/search?query=${encodeURIComponent(q)}`, types: ["hash", "domain", "ip"] },
  { name: "Censys",          icon: "📡", color: "text-indigo-400",  urlTemplate: (q: string) => `https://search.censys.io/search?resource=hosts&q=${encodeURIComponent(q)}`, types: ["ip", "domain"] },
  { name: "FOFA",            icon: "🎯", color: "text-teal-400",    urlTemplate: (q: string) => `https://en.fofa.info/result?qbase64=${btoa(q)}`, types: ["ip", "domain"] },
  { name: "MXToolbox",       icon: "📧", color: "text-sky-400",     urlTemplate: (q: string) => `https://mxtoolbox.com/SuperTool.aspx?action=mx%3a${encodeURIComponent(q)}&run=toolpage`, types: ["domain"] },
];

export function CyberReconPanel() {
  const [query, setQuery] = useState("");
  const [queryType, setQueryType] = useState<"domain" | "ip" | "hash" | "cve">("domain");
  const [showHistory, setShowHistory] = useState(false);
  const filteredTools = RECON_TOOLS.filter(t => t.types.includes(queryType));
  const logMut = trpc.razor.logReconSearch.useMutation();
  const historyQ = trpc.razor.getReconHistory.useQuery({ limit: 30 }, { staleTime: STALE_REALTIME, enabled: showHistory });
  const utils = trpc.useUtils();

  const doLaunch = (tools: typeof RECON_TOOLS, q: string, type: string) => {
    tools.forEach(t => window.open(t.urlTemplate(q), "_blank"));
    logMut.mutate(
      { queryType: type, queryValue: q, toolsLaunched: tools.map(t => t.name), toolCount: tools.length },
      { onSuccess: () => { if (showHistory) utils.razor.getReconHistory.invalidate(); } }
    );
  };

  const launchAll = () => {
    if (!query.trim()) { toast.error("Enter a search target"); return; }
    doLaunch(filteredTools, query.trim(), queryType);
    toast.success(`Launched ${filteredTools.length} tools`);
  };

  const launchSingle = (tool: typeof RECON_TOOLS[0]) => {
    if (!query.trim()) { toast.error("Enter a search target"); return; }
    doLaunch([tool], query.trim(), queryType);
  };

  const replaySearch = (entry: any) => {
    setQueryType(entry.queryType);
    setQuery(entry.queryValue);
    const tools = RECON_TOOLS.filter(t => (entry.toolsLaunched ?? []).includes(t.name));
    if (tools.length) {
      doLaunch(tools, entry.queryValue, entry.queryType);
      toast.success(`Replayed ${tools.length} tools for ${entry.queryValue}`);
    }
  };

  return (
    <div className="p-4 space-y-3">
      <div className="flex gap-2">
        <Select value={queryType} onValueChange={(v: any) => setQueryType(v)}>
          <SelectTrigger className="w-28 h-8 text-xs bg-card border-border">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-card border-border">
            <SelectItem value="domain">Domain</SelectItem>
            <SelectItem value="ip">IP Address</SelectItem>
            <SelectItem value="hash">File Hash</SelectItem>
            <SelectItem value="cve">CVE ID</SelectItem>
          </SelectContent>
        </Select>
        <Input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={queryType === "domain" ? "e.g. example.com" : queryType === "ip" ? "e.g. 8.8.8.8" : queryType === "hash" ? "e.g. sha256..." : "e.g. CVE-2026-12345"}
          className="h-8 text-xs bg-card border-border flex-1"
          onKeyDown={e => e.key === "Enter" && launchAll()}
        />
        <Button size="sm" className="h-8 text-xs bg-emerald-700 hover:bg-emerald-600" onClick={launchAll}>
          <Zap size={11} className="mr-1" /> Launch All ({filteredTools.length})
        </Button>
        <Button size="sm" variant="ghost" className="h-8 text-xs text-muted-foreground hover:text-foreground" onClick={() => setShowHistory(!showHistory)}>
          <History size={11} className="mr-1" /> {showHistory ? "Hide" : "History"}
        </Button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
        {filteredTools.map(t => (
          <button
            key={t.name}
            onClick={() => launchSingle(t)}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded border border-border bg-card hover:bg-card/80 transition-colors text-left"
          >
            <span className="text-sm">{t.icon}</span>
            <span className={`text-[11px] font-medium ${t.color}`}>{t.name}</span>
            <ExternalLink size={9} className="ml-auto text-muted-foreground" />
          </button>
        ))}
      </div>
      {showHistory && (
        <div className="border-t border-border pt-3 mt-2">
          <div className="flex items-center gap-2 mb-2">
            <History size={12} className="text-muted-foreground" />
            <span className="text-xs font-semibold text-foreground">Recent Searches</span>
          </div>
          {historyQ.isLoading ? (
            <p className="text-xs text-muted-foreground">Loading...</p>
          ) : !historyQ.data?.length ? (
            <p className="text-xs text-muted-foreground">No search history yet.</p>
          ) : (
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {historyQ.data.map((entry: any) => (
                <div key={entry.id} className="flex items-center justify-between px-2 py-1.5 rounded bg-card/50 hover:bg-card">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[10px] text-muted-foreground uppercase bg-background px-1.5 py-0.5 rounded">{entry.queryType}</span>
                    <span className="text-xs text-foreground truncate">{entry.queryValue}</span>
                    <span className="text-[10px] text-muted-foreground">{entry.toolCount} tools</span>
                    {entry.userName && <span className="text-[10px] text-muted-foreground">by {entry.userName}</span>}
                    <span className="text-[10px] text-muted-foreground">{timeAgo(Number(entry.createdAt))}</span>
                  </div>
                  <Button size="sm" variant="ghost" className="h-5 text-[10px] text-primary hover:bg-primary/10 px-1.5" onClick={() => replaySearch(entry)}>
                    <Play size={8} className="mr-0.5" /> Replay
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
