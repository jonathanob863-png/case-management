import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FileText, Zap, Clock, Shield, Copy, Download, Loader2, ChevronRight, Database, Globe, Users, AlertTriangle, Target } from "lucide-react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import { STALE_STANDARD } from "../lib/queryConfig";

const REPORT_TYPES = [
  { value: "intelligence_assessment", label: "Intelligence Assessment", desc: "Comprehensive analysis of a topic, threat, or situation" },
  { value: "situation_report", label: "Situation Report (SITREP)", desc: "Current status of an ongoing situation or incident" },
  { value: "threat_assessment", label: "Threat Assessment", desc: "Structured analysis of threats to people, assets, or operations" },
  { value: "country_brief", label: "Country Brief", desc: "Risk and intelligence overview for a specific country" },
  { value: "subject_profile", label: "Subject Intelligence Profile", desc: "Intelligence profile on an individual or organisation" },
  { value: "incident_report", label: "Incident Report", desc: "Formal record and analysis of a specific incident" },
];

const TIMEFRAMES = [
  { value: 6, label: "Last 6 hours" },
  { value: 24, label: "Last 24 hours" },
  { value: 48, label: "Last 48 hours" },
  { value: 72, label: "Last 72 hours" },
  { value: 168, label: "Last 7 days" },
  { value: 336, label: "Last 14 days" },
  { value: 720, label: "Last 30 days" },
];

const CLASSIFICATION_COLORS: Record<string, string> = {
  UNCLASSIFIED: "bg-green-500/20 text-green-400",
  RESTRICTED: "bg-amber-500/20 text-amber-400",
  CONFIDENTIAL: "bg-orange-500/20 text-orange-400",
  SECRET: "bg-red-500/20 text-red-400",
};

const EXAMPLE_QUERIES = [
  "Iran threat landscape over the last 24 hours",
  "Cybersecurity incidents affecting financial sector this week",
  "Travel risk assessment for Sub-Saharan Africa",
  "Geopolitical developments in the South China Sea",
  "Protest activity in major European capitals",
  "Ransomware threats targeting critical infrastructure",
];

export default function IntelReportGenerator() {
  const [, setLocation] = useLocation();
  const [query, setQuery] = useState("");
  const [reportType, setReportType] = useState("intelligence_assessment");
  const [timeframeHours, setTimeframeHours] = useState(24);
  const [classification, setClassification] = useState("RESTRICTED");
  const [includeRazor, setIncludeRazor] = useState(true);
  const [includeCountryRisk, setIncludeCountryRisk] = useState(true);
  const [includeEntities, setIncludeEntities] = useState(true);
  const [result, setResult] = useState<any>(null);

  const { data: recentReports } = trpc.intelReport.listRecent.useQuery(undefined, { staleTime: STALE_STANDARD });

  const generateMutation = trpc.intelReport.generate.useMutation({
    onSuccess: (data) => {
      setResult(data);
      toast.success("Report generated", { description: `${data.sourceCount} intelligence sources used` });
    },
    onError: (e) => toast.error("Generation failed", { description: e.message }),
  });

  const handleGenerate = () => {
    if (!query.trim()) { toast.error("Please describe what you need a report on"); return; }
    generateMutation.mutate({
      query: query.trim(),
      reportType: reportType as any,
      timeframeHours,
      classificationLevel: classification as any,
      includeRazor,
      includeCountryRisk,
      includeEntities,
    });
  };

  const copyReport = () => {
    if (result?.content) {
      navigator.clipboard.writeText(result.content);
      toast.success("Report copied to clipboard");
    }
  };

  const downloadReport = () => {
    if (!result?.content) return;
    const blob = new Blob([result.content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `intel-report-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Report downloaded");
  };

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Zap size={22} className="text-amber-400" /> Intelligence Report Generator
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Generate structured intelligence reports on any topic. Pulls from your live RAZOR feed, country risk register, and entity database.
          </p>
        </div>
        <Button variant="outline" size="sm" className="gap-2 text-primary border-blue-700/50 hover:bg-blue-950/30" onClick={() => setLocation("/intel-collection-plan")}>
          <Target size={14} /> Collection Planning
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        {/* Left: Query builder */}
        <div className="col-span-2 space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2"><FileText size={16} /> Report Query</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>What do you need a report on? *</Label>
                <Textarea
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="e.g. Iran threat landscape over the last 24 hours, or cybersecurity incidents affecting the financial sector..."
                  rows={3}
                  className="mt-1 resize-none"
                />
                <div className="flex flex-wrap gap-2 mt-2">
                  {EXAMPLE_QUERIES.map(q => (
                    <button key={q} onClick={() => setQuery(q)}
                      className="text-xs px-2 py-1 rounded border border-border text-muted-foreground hover:border-amber-500/30 hover:text-amber-300 transition-colors">
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label>Report Type</Label>
                  <Select value={reportType} onValueChange={setReportType}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {REPORT_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Timeframe</Label>
                  <Select value={String(timeframeHours)} onValueChange={v => setTimeframeHours(Number(v))}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TIMEFRAMES.map(t => <SelectItem key={t.value} value={String(t.value)}>{t.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Classification</Label>
                  <Select value={classification} onValueChange={setClassification}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {["UNCLASSIFIED", "RESTRICTED", "CONFIDENTIAL", "SECRET"].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label className="text-sm mb-2 block">Intelligence Sources to Include</Label>
                <div className="flex gap-4">
                  {[
                    { key: "razor", label: "RAZOR Feed", icon: <AlertTriangle size={12} />, value: includeRazor, set: setIncludeRazor },
                    { key: "country", label: "Country Risk", icon: <Globe size={12} />, value: includeCountryRisk, set: setIncludeCountryRisk },
                    { key: "entities", label: "Entity Register", icon: <Users size={12} />, value: includeEntities, set: setIncludeEntities },
                  ].map(s => (
                    <button key={s.key} onClick={() => s.set(!s.value)}
                      className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded border transition-colors ${s.value ? "bg-amber-500/20 text-amber-300 border-amber-500/30" : "border-border text-muted-foreground"}`}>
                      {s.icon} {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <Button
                className="w-full gap-2 bg-amber-600 hover:bg-amber-700 text-foreground"
                onClick={handleGenerate}
                disabled={generateMutation.isPending || !query.trim()}
              >
                {generateMutation.isPending
                  ? <><Loader2 size={14} className="animate-spin" /> Generating Report...</>
                  : <><Zap size={14} /> Generate Intelligence Report</>}
              </Button>
            </CardContent>
          </Card>

          {/* Generated report */}
          {result && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base">Generated Report</CardTitle>
                    <Badge className={CLASSIFICATION_COLORS[result.classificationLevel]}>{result.classificationLevel}</Badge>
                    <Badge variant="outline" className="text-xs">{REPORT_TYPES.find(t => t.value === result.reportType)?.label}</Badge>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="gap-1" onClick={copyReport}><Copy size={12} /> Copy</Button>
                    <Button size="sm" variant="outline" className="gap-1" onClick={downloadReport}><Download size={12} /> Download</Button>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><Clock size={10} /> {new Date(result.generatedAt).toLocaleString()}</span>
                  <span className="flex items-center gap-1"><Database size={10} /> {result.sourceCount} source categories</span>
                  <span className="flex items-center gap-1"><Shield size={10} /> {result.generatedBy}</span>
                </div>
              </CardHeader>
              <CardContent>
                <div className="prose prose-sm max-w-none text-sm leading-relaxed">
                  <Streamdown>{result.content}</Streamdown>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right: Info + recent reports */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">How It Works</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { icon: <AlertTriangle size={14} className="text-red-400" />, title: "RAZOR Feed", desc: "Searches your live intelligence entries from the last selected timeframe" },
                { icon: <Globe size={14} className="text-primary" />, title: "Country Risk", desc: "Pulls current risk ratings, travel advisories, and threat assessments" },
                { icon: <Users size={14} className="text-purple-400" />, title: "Entity Register", desc: "Matches relevant persons, organisations, and locations from your database" },
                { icon: <Zap size={14} className="text-amber-400" />, title: "AI Analysis", desc: "Synthesises all sources into a structured professional intelligence report" },
              ].map(s => (
                <div key={s.title} className="flex gap-2">
                  <div className="mt-0.5 shrink-0">{s.icon}</div>
                  <div>
                    <p className="text-xs font-medium">{s.title}</p>
                    <p className="text-xs text-muted-foreground">{s.desc}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Report Types</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {REPORT_TYPES.map(t => (
                <button key={t.value} onClick={() => setReportType(t.value)}
                  className={`w-full text-left p-2 rounded text-xs transition-colors ${reportType === t.value ? "bg-amber-500/10 border border-amber-500/30" : "hover:bg-muted/50"}`}>
                  <p className="font-medium">{t.label}</p>
                  <p className="text-muted-foreground">{t.desc}</p>
                </button>
              ))}
            </CardContent>
          </Card>

          {recentReports && recentReports.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Recent Reports</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {recentReports.slice(0, 8).map((r: any) => (
                  <div key={r.id} className="flex items-start gap-2 p-2 rounded hover:bg-muted/30 cursor-pointer">
                    <FileText size={12} className="text-muted-foreground mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{r.title?.replace("Intel Report: ", "")}</p>
                      <p className="text-xs text-muted-foreground">{new Date(r.last_generated_at).toLocaleDateString()}</p>
                    </div>
                    <ChevronRight size={12} className="text-muted-foreground shrink-0 mt-0.5" />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
