import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import {
  Search, Shield, Loader2, Globe, Hash, Link2, AlertTriangle,
  CheckCircle2, XCircle, Clock, Eye, Fingerprint, Activity,
  ChevronDown, ChevronUp, Trash2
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

              {/* Enrichment data */}
              {currentResult.enrichmentData && (
                <div className="bg-card border rounded-lg p-5">
                  <h3 className="font-semibold mb-3 flex items-center gap-2"><Eye className="h-4 w-4" /> Enrichment Data</h3>
                  <pre className="text-xs font-mono bg-muted/30 rounded p-3 overflow-x-auto max-h-[300px] overflow-y-auto whitespace-pre-wrap">
                    {typeof currentResult.enrichmentData === "string" ? currentResult.enrichmentData : JSON.stringify(currentResult.enrichmentData, null, 2)}
                  </pre>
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
                    <div className="p-3 cursor-pointer flex items-center gap-3" onClick={() => setExpandedId(expanded ? null : h.id)}>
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
