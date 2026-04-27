import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import PublicApiPanel, { KvTable, ResultCards } from "@/components/PublicApiPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import {
  Search, Shield, Loader2, Globe, Hash, Link2, AlertTriangle,
  CheckCircle2, XCircle, Clock, Eye, Fingerprint, Activity,
  ChevronDown, ChevronUp, Trash2, MapPin, Server, Radio, ExternalLink
} from "lucide-react";

const INDICATOR_TYPES = [
  { value: "ip", label: "IP Address", icon: Globe, placeholder: "e.g., 185.220.101.1", color: "#3b82f6" },
  { value: "domain", label: "Domain", icon: Link2, placeholder: "e.g., evil-phishing.com", color: "#f59e0b" },
  { value: "url", label: "URL", icon: Globe, placeholder: "e.g., https://malware-host.net/payload", color: "#ef4444" },
  { value: "hash", label: "File Hash", icon: Hash, placeholder: "e.g., SHA256, MD5, or SHA1 hash", color: "#8b5cf6" },
  { value: "email", label: "Email", icon: Fingerprint, placeholder: "e.g., phisher@evil-domain.com", color: "#10b981" },
];

const VERDICT_CONFIG: Record<string, { icon: any; color: string; bg: string; label: string }> = {
  malicious: { icon: XCircle, color: "text-red-500", bg: "bg-red-500/10 border-red-500/30", label: "Malicious" },
  suspicious: { icon: AlertTriangle, color: "text-yellow-500", bg: "bg-yellow-500/10 border-yellow-500/30", label: "Suspicious" },
  clean: { icon: CheckCircle2, color: "text-green-500", bg: "bg-green-500/10 border-green-500/30", label: "Clean" },
  unknown: { icon: Eye, color: "text-zinc-400", bg: "bg-zinc-500/10 border-zinc-500/30", label: "Unknown" },
};

export default function IocLookup() {
  const [indicator, setIndicator] = useState("");
  const [indicatorType, setIndicatorType] = useState("ip");
  const [activeTab, setActiveTab] = useState("lookup");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const lookupMut = trpc.securityInvestigator.iocLookup.useMutation({
    onSuccess: () => { toast.success("IoC analysis complete"); historyQuery.refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const historyQuery = trpc.securityInvestigator.iocGetHistory.useQuery({ limit: 50 });
  const history = historyQuery.data ?? [];

  const handleLookup = () => {
    if (!indicator.trim()) { toast.error("Enter an indicator value"); return; }
    lookupMut.mutate({ indicator: indicator.trim(), indicatorType: indicatorType as any });
  };

  const currentResult = lookupMut.data;
  const verdictCfg = currentResult ? (VERDICT_CONFIG[currentResult.verdict] ?? VERDICT_CONFIG.unknown) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Shield className="h-6 w-6 text-orange-500" />
          IoC Lookup Tool
        </h1>
        <p className="text-muted-foreground mt-1">
          Check indicators of compromise (IPs, domains, URLs, hashes, emails) against threat intelligence.
          AI-powered analysis provides verdict, confidence score, and recommended actions.
        </p>
      </div>

      {/* Lookup form */}
      <div className="bg-card border rounded-lg p-5 space-y-4">
        <div className="flex gap-2 flex-wrap">
          {INDICATOR_TYPES.map(t => {
            const Icon = t.icon;
            return (
              <Button
                key={t.value}
                variant={indicatorType === t.value ? "default" : "outline"}
                size="sm"
                onClick={() => setIndicatorType(t.value)}
                className="gap-1.5"
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </Button>
            );
          })}
        </div>
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={indicator}
              onChange={e => setIndicator(e.target.value)}
              placeholder={INDICATOR_TYPES.find(t => t.value === indicatorType)?.placeholder ?? "Enter indicator..."}
              className="pl-9 text-lg h-12"
              onKeyDown={e => { if (e.key === "Enter") handleLookup(); }}
            />
          </div>
          <Button size="lg" onClick={handleLookup} disabled={lookupMut.isPending} className="h-12 px-6">
            {lookupMut.isPending ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <Search className="h-5 w-5 mr-2" />}
            Analyse
          </Button>
        </div>
      </div>

      {/* Public API Enrichment */}
      <IocApiPanel indicator={indicator} indicatorType={indicatorType} enabled={!!currentResult} />

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="lookup">Current Result</TabsTrigger>
          <TabsTrigger value="history">Lookup History ({history.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="lookup" className="space-y-4 mt-4">
          {lookupMut.isPending ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="h-10 w-10 animate-spin mb-3" />
              <p className="text-lg font-medium">Analysing indicator...</p>
              <p className="text-sm mt-1">Running AI threat assessment and enrichment</p>
            </div>
          ) : currentResult ? (
            <div className="space-y-4">
              {/* Verdict card */}
              <div className={`border rounded-lg p-6 ${verdictCfg?.bg}`}>
                <div className="flex items-center gap-4">
                  {verdictCfg && <verdictCfg.icon className={`h-12 w-12 ${verdictCfg.color}`} />}
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <span className={`text-2xl font-bold ${verdictCfg?.color}`}>{verdictCfg?.label}</span>
                      <Badge variant="outline" className="text-sm">Confidence: {currentResult.confidenceScore}%</Badge>
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">
                      <span className="font-mono">{currentResult.indicator}</span> · {currentResult.indicatorType.toUpperCase()}
                    </div>
                  </div>
                </div>
              </div>

              {/* Analysis */}
              <div className="bg-card border rounded-lg p-5">
                <h3 className="font-semibold mb-3 flex items-center gap-2"><Activity className="h-4 w-4" /> AI Threat Analysis</h3>
                <div className="prose prose-sm prose-invert max-w-none">
                  <Streamdown>{currentResult.analysis}</Streamdown>
                </div>
              </div>

              {/* Live Enrichment Data */}
              {currentResult.enrichment && Object.keys(currentResult.enrichment).length > 0 && (
                <div className="bg-card border rounded-lg p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold flex items-center gap-2"><Radio className="h-4 w-4 text-green-500" /> Live Threat Intelligence</h3>
                    {currentResult.enrichmentSources?.length > 0 && (
                      <div className="flex gap-1 flex-wrap">
                        {currentResult.enrichmentSources.map((s: string) => (
                          <Badge key={s} variant="outline" className="text-xs font-mono text-green-400 border-green-500/30">{s}</Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* GeoIP data */}
                  {currentResult.enrichment.geoip && (
                    <div className="bg-muted/20 rounded-lg p-4">
                      <h4 className="text-sm font-medium mb-2 flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-blue-400" /> GeoIP Information</h4>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                        <div><span className="text-muted-foreground">Country:</span> <span className="font-medium">{currentResult.enrichment.geoip.country} ({currentResult.enrichment.geoip.countryCode})</span></div>
                        <div><span className="text-muted-foreground">City:</span> <span className="font-medium">{currentResult.enrichment.geoip.city}, {currentResult.enrichment.geoip.region}</span></div>
                        <div><span className="text-muted-foreground">ISP:</span> <span className="font-medium">{currentResult.enrichment.geoip.isp}</span></div>
                        <div><span className="text-muted-foreground">Org:</span> <span className="font-medium">{currentResult.enrichment.geoip.org}</span></div>
                        <div><span className="text-muted-foreground">ASN:</span> <span className="font-mono text-xs">{currentResult.enrichment.geoip.as}</span></div>
                        <div><span className="text-muted-foreground">Reverse:</span> <span className="font-mono text-xs">{currentResult.enrichment.geoip.reverse || "N/A"}</span></div>
                        <div className="flex gap-2">
                          {currentResult.enrichment.geoip.isProxy && <Badge className="bg-red-500/20 text-red-400 text-xs">Proxy</Badge>}
                          {currentResult.enrichment.geoip.isHosting && <Badge className="bg-yellow-500/20 text-yellow-400 text-xs">Hosting</Badge>}
                          {currentResult.enrichment.geoip.isMobile && <Badge className="bg-blue-500/20 text-blue-400 text-xs">Mobile</Badge>}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* DNS data */}
                  {currentResult.enrichment.dns && (
                    <div className="bg-muted/20 rounded-lg p-4">
                      <h4 className="text-sm font-medium mb-2 flex items-center gap-1.5"><Server className="h-3.5 w-3.5 text-cyan-400" /> DNS Resolution</h4>
                      <div className="text-sm space-y-1">
                        <div><span className="text-muted-foreground">Status:</span> <Badge variant="outline" className="text-xs">{currentResult.enrichment.dns.status}</Badge></div>
                        {currentResult.enrichment.dns.resolvedIPs?.length > 0 && (
                          <div><span className="text-muted-foreground">Resolved IPs:</span> {currentResult.enrichment.dns.resolvedIPs.map((ip: string) => <Badge key={ip} variant="outline" className="text-xs font-mono ml-1">{ip}</Badge>)}</div>
                        )}
                        <div><span className="text-muted-foreground">DNSSEC:</span> {currentResult.enrichment.dns.dnssec ? <Badge className="bg-green-500/20 text-green-400 text-xs">Validated</Badge> : <Badge variant="outline" className="text-xs">Not validated</Badge>}</div>
                      </div>
                    </div>
                  )}

                  {/* URLhaus data */}
                  {currentResult.enrichment.urlhaus && currentResult.enrichment.urlhaus.urlCount > 0 && (
                    <div className="bg-red-500/5 border border-red-500/20 rounded-lg p-4">
                      <h4 className="text-sm font-medium mb-2 flex items-center gap-1.5 text-red-400"><AlertTriangle className="h-3.5 w-3.5" /> URLhaus Matches ({currentResult.enrichment.urlhaus.urlCount})</h4>
                      <div className="space-y-2">
                        {currentResult.enrichment.urlhaus.urls?.map((u: any, i: number) => (
                          <div key={i} className="text-xs bg-muted/20 rounded p-2">
                            <div className="font-mono truncate">{u.url}</div>
                            <div className="flex gap-2 mt-1">
                              <Badge variant="outline" className="text-xs">{u.status}</Badge>
                              <Badge variant="outline" className="text-xs text-red-400">{u.threat}</Badge>
                              <span className="text-muted-foreground">{u.dateAdded}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* MalwareBazaar data */}
                  {currentResult.enrichment.malwareBazaar && (
                    <div className="bg-red-500/5 border border-red-500/20 rounded-lg p-4">
                      <h4 className="text-sm font-medium mb-2 flex items-center gap-1.5 text-red-400"><AlertTriangle className="h-3.5 w-3.5" /> MalwareBazaar Match</h4>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div><span className="text-muted-foreground">File:</span> <span className="font-mono text-xs">{currentResult.enrichment.malwareBazaar.fileName}</span></div>
                        <div><span className="text-muted-foreground">Type:</span> {currentResult.enrichment.malwareBazaar.fileType}</div>
                        <div><span className="text-muted-foreground">Signature:</span> <Badge className="bg-red-500/20 text-red-400 text-xs">{currentResult.enrichment.malwareBazaar.signature}</Badge></div>
                        <div><span className="text-muted-foreground">First seen:</span> {currentResult.enrichment.malwareBazaar.firstSeen}</div>
                      </div>
                    </div>
                  )}

                  {/* ThreatFox data */}
                  {currentResult.enrichment.threatFox && (
                    <div className="bg-orange-500/5 border border-orange-500/20 rounded-lg p-4">
                      <h4 className="text-sm font-medium mb-2 flex items-center gap-1.5 text-orange-400"><Eye className="h-3.5 w-3.5" /> ThreatFox ({currentResult.enrichment.threatFox.iocCount} entries)</h4>
                      <div className="space-y-2">
                        {currentResult.enrichment.threatFox.entries?.map((e: any, i: number) => (
                          <div key={i} className="text-xs bg-muted/20 rounded p-2 flex items-center gap-2 flex-wrap">
                            <Badge variant="outline" className="text-xs">{e.threatType}</Badge>
                            <Badge className="bg-red-500/20 text-red-400 text-xs">{e.malware}</Badge>
                            <span className="text-muted-foreground">Confidence: {e.confidence}%</span>
                            <span className="text-muted-foreground">{e.firstSeen}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Blocklist data */}
                  {currentResult.enrichment.blocklist && (
                    <div className={`rounded-lg p-4 ${currentResult.enrichment.blocklist.listed ? "bg-red-500/5 border border-red-500/20" : "bg-muted/20"}`}>
                      <h4 className="text-sm font-medium mb-1 flex items-center gap-1.5">
                        <Shield className="h-3.5 w-3.5" /> Blocklist.de
                      </h4>
                      <p className="text-sm">{currentResult.enrichment.blocklist.listed ? <span className="text-red-400 font-medium">Listed on blocklist</span> : <span className="text-green-400">Not listed</span>}</p>
                    </div>
                  )}

                  {/* VirusTotal data */}
                  {currentResult.enrichment.virusTotal && (
                    <div className={`rounded-lg p-4 border ${
                      currentResult.enrichment.virusTotal.detections > 5 ? "bg-red-500/5 border-red-500/20" :
                      currentResult.enrichment.virusTotal.detections > 0 ? "bg-yellow-500/5 border-yellow-500/20" :
                      "bg-green-500/5 border-green-500/20"
                    }`}>
                      <h4 className="text-sm font-medium mb-3 flex items-center gap-1.5">
                        <Shield className="h-3.5 w-3.5 text-blue-400" /> VirusTotal Analysis
                      </h4>
                      {/* Detection ratio bar */}
                      <div className="mb-3">
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="font-medium">Detection Ratio</span>
                          <span className={`font-bold ${
                            currentResult.enrichment.virusTotal.detections > 5 ? "text-red-400" :
                            currentResult.enrichment.virusTotal.detections > 0 ? "text-yellow-400" : "text-green-400"
                          }`}>
                            {currentResult.enrichment.virusTotal.detections} / {currentResult.enrichment.virusTotal.totalEngines} engines
                          </span>
                        </div>
                        <div className="w-full bg-muted/30 rounded-full h-2.5">
                          <div
                            className={`h-2.5 rounded-full ${
                              currentResult.enrichment.virusTotal.detections > 5 ? "bg-red-500" :
                              currentResult.enrichment.virusTotal.detections > 0 ? "bg-yellow-500" : "bg-green-500"
                            }`}
                            style={{ width: `${currentResult.enrichment.virusTotal.totalEngines > 0 ? (currentResult.enrichment.virusTotal.detections / currentResult.enrichment.virusTotal.totalEngines) * 100 : 0}%` }}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm mb-3">
                        <div className="bg-red-500/10 rounded p-2 text-center">
                          <div className="text-red-400 font-bold text-lg">{currentResult.enrichment.virusTotal.detections}</div>
                          <div className="text-xs text-muted-foreground">Malicious</div>
                        </div>
                        <div className="bg-yellow-500/10 rounded p-2 text-center">
                          <div className="text-yellow-400 font-bold text-lg">{currentResult.enrichment.virusTotal.suspicious}</div>
                          <div className="text-xs text-muted-foreground">Suspicious</div>
                        </div>
                        <div className="bg-green-500/10 rounded p-2 text-center">
                          <div className="text-green-400 font-bold text-lg">{currentResult.enrichment.virusTotal.harmless}</div>
                          <div className="text-xs text-muted-foreground">Harmless</div>
                        </div>
                        <div className="bg-zinc-500/10 rounded p-2 text-center">
                          <div className="text-zinc-400 font-bold text-lg">{currentResult.enrichment.virusTotal.undetected}</div>
                          <div className="text-xs text-muted-foreground">Undetected</div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div><span className="text-muted-foreground">Reputation:</span> <span className="font-medium">{currentResult.enrichment.virusTotal.reputation}</span></div>
                        {currentResult.enrichment.virusTotal.country && <div><span className="text-muted-foreground">Country:</span> <span className="font-medium">{currentResult.enrichment.virusTotal.country}</span></div>}
                        {currentResult.enrichment.virusTotal.asOwner && <div><span className="text-muted-foreground">AS Owner:</span> <span className="font-medium">{currentResult.enrichment.virusTotal.asOwner}</span></div>}
                        {currentResult.enrichment.virusTotal.network && <div><span className="text-muted-foreground">Network:</span> <span className="font-mono text-xs">{currentResult.enrichment.virusTotal.network}</span></div>}
                        {currentResult.enrichment.virusTotal.registrar && <div><span className="text-muted-foreground">Registrar:</span> <span className="font-medium">{currentResult.enrichment.virusTotal.registrar}</span></div>}
                        {currentResult.enrichment.virusTotal.fileName && <div><span className="text-muted-foreground">File:</span> <span className="font-mono text-xs">{currentResult.enrichment.virusTotal.fileName}</span></div>}
                        {currentResult.enrichment.virusTotal.fileType && <div><span className="text-muted-foreground">Type:</span> <span className="font-medium">{currentResult.enrichment.virusTotal.fileType}</span></div>}
                        {currentResult.enrichment.virusTotal.popularThreatClassification && <div><span className="text-muted-foreground">Classification:</span> <Badge className="bg-red-500/20 text-red-400 text-xs">{currentResult.enrichment.virusTotal.popularThreatClassification}</Badge></div>}
                        {currentResult.enrichment.virusTotal.lastAnalysisDate && <div><span className="text-muted-foreground">Last Scan:</span> <span className="text-xs">{new Date(currentResult.enrichment.virusTotal.lastAnalysisDate).toLocaleDateString()}</span></div>}
                      </div>
                      {currentResult.enrichment.virusTotal.tags?.length > 0 && (
                        <div className="flex gap-1 flex-wrap mt-2">
                          {currentResult.enrichment.virusTotal.tags.map((t: string) => <Badge key={t} variant="outline" className="text-xs">{t}</Badge>)}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Risk Factors & Recommendations */}
              {(currentResult.riskFactors?.length > 0 || currentResult.recommendations?.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {currentResult.riskFactors?.length > 0 && (
                    <div className="bg-card border rounded-lg p-5">
                      <h3 className="font-semibold mb-3 flex items-center gap-2 text-red-400"><AlertTriangle className="h-4 w-4" /> Risk Factors</h3>
                      <ul className="space-y-1.5">
                        {currentResult.riskFactors.map((r: string, i: number) => (
                          <li key={i} className="text-sm flex items-start gap-2">
                            <span className="text-red-400 mt-0.5">•</span>
                            <span>{r}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {currentResult.recommendations?.length > 0 && (
                    <div className="bg-card border rounded-lg p-5">
                      <h3 className="font-semibold mb-3 flex items-center gap-2 text-blue-400"><CheckCircle2 className="h-4 w-4" /> Recommendations</h3>
                      <ul className="space-y-1.5">
                        {currentResult.recommendations.map((r: string, i: number) => (
                          <li key={i} className="text-sm flex items-start gap-2">
                            <span className="text-blue-400 mt-0.5">•</span>
                            <span>{r}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* MITRE mapping */}
              {currentResult.mitreMapping && (
                <div className="bg-card border rounded-lg p-5">
                  <h3 className="font-semibold mb-3 flex items-center gap-2"><Fingerprint className="h-4 w-4" /> MITRE ATT&CK Mapping</h3>
                  <div className="flex gap-2 flex-wrap">
                    {currentResult.mitreMapping.split(",").map((m: string) => m.trim()).filter(Boolean).map((m: string) => (
                      <Badge key={m} variant="outline" className="font-mono">{m}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-16 text-muted-foreground">
              <Shield className="h-14 w-14 mx-auto mb-3 opacity-40" />
              <p className="text-lg font-medium">Enter an indicator to analyse</p>
              <p className="text-sm mt-1">Supports IP addresses, domains, URLs, file hashes, and email addresses</p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          {history.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Clock className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p>No lookup history yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {history.map((h: any) => {
                const vCfg = VERDICT_CONFIG[h.verdict] ?? VERDICT_CONFIG.unknown;
                const VIcon = vCfg.icon;
                const expanded = expandedId === h.id;
                return (
                  <div key={h.id} className="bg-card border rounded-lg overflow-hidden hover:border-orange-500/30 transition-colors">
                    <div className="p-3 cursor-pointer flex items-center gap-3" role="button" tabIndex={0} onClick={() => setExpandedId(expanded ? null : h.id)}>
                      <VIcon className={`h-5 w-5 flex-shrink-0 ${vCfg.color}`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm truncate">{h.indicator}</span>
                          <Badge variant="outline" className="text-xs">{h.indicatorType}</Badge>
                          <Badge className={`text-xs ${vCfg.color}`} variant="outline">{vCfg.label}</Badge>
                          <span className="text-xs text-muted-foreground">{h.confidenceScore}%</span>
                        </div>
                      </div>
                      <span className="text-xs text-muted-foreground flex-shrink-0">{new Date(h.createdAt).toLocaleString()}</span>
                      {expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                    </div>
                    {expanded && (
                      <div className="border-t px-4 py-3 bg-muted/20 space-y-3">
                        <div className="prose prose-sm prose-invert max-w-none">
                          <Streamdown>{h.analysis}</Streamdown>
                        </div>
                        {h.mitreMapping && (
                          <div className="flex gap-1 flex-wrap">
                            {h.mitreMapping.split(",").map((m: string) => m.trim()).filter(Boolean).map((m: string) => (
                              <Badge key={m} variant="outline" className="text-xs font-mono">{m}</Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}


/* ─── Public API Enrichment Sub-Panel ───────────────────────────────────── */
function IocApiPanel({ indicator, indicatorType, enabled }: { indicator: string; indicatorType: string; enabled: boolean }) {
  const isIp = indicatorType === "ip" && enabled && !!indicator.trim();
  const isDomain = (indicatorType === "domain" || indicatorType === "url") && enabled && !!indicator.trim();
  const isEmail = indicatorType === "email" && enabled && !!indicator.trim();

  const phishQ = trpc.publicApis.lookupPhishStats.useQuery({ indicator: indicator.trim() }, { enabled: isDomain });
  const pulsediveQ = trpc.publicApis.lookupPulsedive.useQuery({ indicator: indicator.trim() }, { enabled: enabled && !!indicator.trim() });
  const ip2proxyQ = trpc.publicApis.lookupIp2Proxy.useQuery({ ip: indicator.trim() }, { enabled: isIp });
  const ipGeoQ = trpc.publicApis.lookupIpGeo.useQuery({ ip: indicator.trim() }, { enabled: isIp });
  const emailRepQ = trpc.publicApis.lookupEmailRep.useQuery({ email: indicator.trim() }, { enabled: isEmail });
  const disposableQ = trpc.publicApis.checkDisposableEmail.useQuery({ email: indicator.trim() }, { enabled: isEmail });

  if (!enabled) return null;

  const sources: any[] = [];

  if (isIp) {
    sources.push(
      {
        id: "ipgeo", label: "IP Geolocation", tier: 1 as const, authType: "none" as const,
        isLoading: ipGeoQ.isLoading, error: ipGeoQ.error?.message || null, data: ipGeoQ.data,
        render: (d: any) => <KvTable data={d} keys={["ip", "city", "region", "country_name", "org", "asn", "timezone"]} />,
      },
      {
        id: "ip2proxy", label: "VPN/Proxy Detection", tier: 3 as const, authType: "apiKey" as const,
        isLoading: ip2proxyQ.isLoading, error: ip2proxyQ.error?.message || null, data: ip2proxyQ.data,
        render: (d: any) => <KvTable data={d} />,
      },
    );
  }

  if (isDomain) {
    sources.push({
      id: "phishstats", label: "PhishStats", tier: 1 as const, authType: "none" as const,
      isLoading: phishQ.isLoading, error: phishQ.error?.message || null, data: phishQ.data,
      render: (d: any) => (
        <ResultCards
          items={d.results || []}
          emptyMessage="No phishing records found"
          renderItem={(item: any) => (
            <div className="text-xs space-y-0.5">
              <span className="text-zinc-200 font-medium">{item.url}</span>
              {item.score !== undefined && <span className="text-zinc-500 ml-2">Score: {item.score}</span>}
            </div>
          )}
        />
      ),
    });
  }

  if (isEmail) {
    sources.push(
      {
        id: "emailrep", label: "Email Reputation", tier: 1 as const, authType: "none" as const,
        isLoading: emailRepQ.isLoading, error: emailRepQ.error?.message || null, data: emailRepQ.data,
        render: (d: any) => <KvTable data={d} keys={["email", "reputation", "suspicious", "references", "details"]} />,
      },
      {
        id: "disposable", label: "Disposable Check", tier: 1 as const, authType: "none" as const,
        isLoading: disposableQ.isLoading, error: disposableQ.error?.message || null, data: disposableQ.data,
        render: (d: any) => <KvTable data={d} />,
      },
    );
  }

  sources.push({
    id: "pulsedive", label: "Pulsedive", tier: 2 as const, authType: "apiKey" as const,
    isLoading: pulsediveQ.isLoading, error: pulsediveQ.error?.message || null, data: pulsediveQ.data,
    render: (d: any) => <KvTable data={d} />,
  });

  return (
    <PublicApiPanel
      title="Public API Enrichment"
      description="Additional threat intelligence from free and premium API sources"
      sources={sources}
      defaultExpanded={true}
    />
  );
}
