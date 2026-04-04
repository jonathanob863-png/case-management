/**
 * Country Risk Assessment — AI-powered 15-question structured assessment engine
 * Runs the full geopolitical risk questionnaire for any country/location
 */
import { useState, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Globe, Loader2, AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck,
  Download, RefreshCw, ChevronDown, ChevronUp, MapPin, FileText,
  Zap, TrendingUp, Users, Activity, Car, Building2, Flame, Heart,
  Scale, Flag, Siren, DollarSign
} from "lucide-react";

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  Transport: <Car size={14} />,
  Security: <ShieldAlert size={14} />,
  'Civil Unrest': <Flame size={14} />,
  Infrastructure: <Building2 size={14} />,
  'Natural Hazards': <Activity size={14} />,
  Health: <Heart size={14} />,
  'Legal & Cultural': <Scale size={14} />,
  'Human Rights': <Flag size={14} />,
  Conflict: <Siren size={14} />,
  Sanctions: <DollarSign size={14} />,
};

const RISK_COLORS: Record<string, string> = {
  Low: 'text-green-400 bg-green-900/30 border-green-700',
  Medium: 'text-yellow-400 bg-yellow-900/30 border-yellow-700',
  High: 'text-orange-400 bg-orange-900/30 border-orange-700',
  Critical: 'text-red-400 bg-red-900/30 border-red-700',
  Unknown: 'text-muted-foreground bg-background/30 border-border',
};

const SCORE_BAR_COLOR = (score: number) => {
  if (score <= 1) return 'bg-green-500';
  if (score <= 2) return 'bg-yellow-400';
  if (score <= 3) return 'bg-orange-400';
  if (score <= 4) return 'bg-red-500';
  return 'bg-red-700';
};

function ScoreBar({ score, max = 5 }: { score: number; max?: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${SCORE_BAR_COLOR(score)}`}
          style={{ width: `${(score / max) * 100}%` }}
        />
      </div>
      <span className="text-xs text-muted-foreground w-4">{score}</span>
    </div>
  );
}

export default function CountryRiskAssessment() {
  const [country, setCountry] = useState('');
  const [context, setContext] = useState('');
  const [result, setResult] = useState<any>(null);
  const [expandedQ, setExpandedQ] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const runAssessment = trpc.countryRisk.runAssessment.useMutation({
    onSuccess: (data) => setResult(data),
  });

  const handleRun = () => {
    if (!country.trim()) return;
    setResult(null);
    runAssessment.mutate({ country: country.trim(), context: context.trim() || undefined });
  };

  const handleExport = () => {
    if (!result) return;
    const lines = [
      `COUNTRY RISK ASSESSMENT REPORT`,
      `Country: ${result.country}`,
      `Generated: ${new Date(result.generatedAt).toLocaleString()}`,
      `Overall Risk Rating: ${result.overallRiskRating} (Score: ${result.overallRiskScore}/75)`,
      '',
      'EXECUTIVE SUMMARY',
      result.executiveSummary,
      '',
      'KEY THREATS',
      ...(result.keyThreats || []).map((t: string) => `• ${t}`),
      '',
      'TRAVEL RECOMMENDATIONS',
      ...(result.travelRecommendations || []).map((r: string) => `• ${r}`),
      '',
      'DETAILED QUESTION RESPONSES',
      ...(result.answers || []).map((a: any, i: number) => {
        const q = result.questions?.[i];
        return `\nQ${i + 1}. [${q?.category}] ${q?.label}\nAnswer: ${a.selectedText}\nRisk Score: ${a.riskScore}/5\nJustification: ${a.justification}`;
      }),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `country-risk-${result.country.replace(/\s+/g, '-').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const visibleAnswers = showAll ? result?.answers : result?.answers?.slice(0, 5);

  return (

      <div className="p-6 max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-900/40 border border-blue-700/50">
              <Globe size={20} className="text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">Country Risk Assessment</h1>
              <p className="text-muted-foreground text-sm">AI-powered 15-question geopolitical risk evaluation</p>
            </div>
          </div>
          {result && (
            <Button variant="outline" size="sm" className="gap-2 border-white/20 text-foreground" onClick={handleExport}>
              <Download size={14} /> Export Report
            </Button>
          )}
        </div>

        {/* Input Form */}
        <div className="bg-background border border-white/10 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted-foreground mb-1.5 block font-medium">Country / Location *</label>
              <div className="relative">
                <MapPin size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-8 bg-white/5 border-white/10 text-foreground placeholder:text-muted-foreground"
                  placeholder="e.g. Mexico, Nigeria, Japan..."
                  value={country}
                  onChange={e => setCountry(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleRun()}
                />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1.5 block font-medium">Additional Context (optional)</label>
              <Input
                className="bg-white/5 border-white/10 text-foreground placeholder:text-muted-foreground"
                placeholder="e.g. Corporate event, employee travel, office opening..."
                value={context}
                onChange={e => setContext(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              className="bg-blue-600 hover:bg-blue-700 gap-2"
              onClick={handleRun}
              disabled={!country.trim() || runAssessment.isPending}
            >
              {runAssessment.isPending ? (
                <><Loader2 size={14} className="animate-spin" /> Running 15-Question Assessment...</>
              ) : (
                <><Zap size={14} /> Run AI Assessment</>
              )}
            </Button>
            {result && (
              <Button variant="ghost" className="text-muted-foreground gap-1" onClick={() => { setResult(null); setCountry(''); setContext(''); }}>
                <RefreshCw size={14} /> New Assessment
              </Button>
            )}
          </div>

          {runAssessment.isPending && (
            <div className="bg-blue-900/20 border border-blue-700/40 rounded-lg p-4">
              <div className="flex items-center gap-3 mb-3">
                <Loader2 size={16} className="animate-spin text-primary" />
                <span className="text-primary text-sm font-medium">Consulting intelligence sources...</span>
              </div>
              <div className="grid grid-cols-3 md:grid-cols-5 gap-2">
                {['US State Dept', 'UK FCDO', 'ISOS', 'Crisis Group', 'HIIK Barometer', 'CDC Travel', 'UN Sanctions', 'Travel Risk Map', 'Smartraveller', 'Global R2P'].map(src => (
                  <div key={src} className="bg-white/5 rounded px-2 py-1 text-center">
                    <span className="text-muted-foreground text-xs">{src}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {runAssessment.isError && (
            <div className="bg-red-900/20 border border-red-700/40 rounded-lg p-3 flex items-center gap-2">
              <AlertTriangle size={14} className="text-red-400" />
              <span className="text-red-300 text-sm">Assessment failed. Please try again.</span>
            </div>
          )}
        </div>

        {/* Results */}
        {result && (
          <div ref={reportRef} className="space-y-5">
            {/* Overall Rating Banner */}
            <div className={`border rounded-xl p-5 ${RISK_COLORS[result.overallRiskRating] || RISK_COLORS.Unknown}`}>
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-4">
                  {result.overallRiskRating === 'Low' || result.overallRiskRating === 'Medium' ? (
                    <ShieldCheck size={32} className="opacity-80" />
                  ) : (
                    <ShieldAlert size={32} className="opacity-80" />
                  )}
                  <div>
                    <p className="text-xs opacity-70 uppercase tracking-wide font-medium">Overall Risk Rating</p>
                    <h2 className="text-3xl font-bold">{result.overallRiskRating}</h2>
                    <p className="text-xs opacity-70 mt-0.5">{result.country} · Generated {new Date(result.generatedAt).toLocaleString()}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs opacity-70 uppercase tracking-wide font-medium">Composite Score</p>
                  <p className="text-4xl font-bold">{result.overallRiskScore}<span className="text-lg opacity-60">/75</span></p>
                  <div className="w-32 h-2 bg-black/20 rounded-full overflow-hidden mt-1">
                    <div
                      className="h-full bg-current rounded-full opacity-80"
                      style={{ width: `${Math.min((result.overallRiskScore / 75) * 100, 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Executive Summary */}
            <div className="bg-background border border-white/10 rounded-xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <FileText size={16} className="text-primary" />
                <h3 className="text-foreground font-semibold">Executive Summary</h3>
              </div>
              <p className="text-foreground text-sm leading-relaxed">{result.executiveSummary}</p>
            </div>

            {/* Key Threats + Recommendations */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-background border border-white/10 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-3">
                  <AlertTriangle size={16} className="text-orange-400" />
                  <h3 className="text-foreground font-semibold">Key Threats</h3>
                </div>
                <ul className="space-y-2">
                  {(result.keyThreats || []).map((t: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-foreground">
                      <span className="text-orange-400 mt-0.5 shrink-0">•</span>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="bg-background border border-white/10 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-3">
                  <CheckCircle2 size={16} className="text-green-400" />
                  <h3 className="text-foreground font-semibold">Travel Recommendations</h3>
                </div>
                <ul className="space-y-2">
                  {(result.travelRecommendations || []).map((r: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-foreground">
                      <span className="text-green-400 mt-0.5 shrink-0">✓</span>
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Category Score Summary */}
            <div className="bg-background border border-white/10 rounded-xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp size={16} className="text-purple-400" />
                <h3 className="text-foreground font-semibold">Risk by Category</h3>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {Object.entries(
                  (result.answers || []).reduce((acc: Record<string, number[]>, a: any, i: number) => {
                    const cat = result.questions?.[i]?.category ?? 'Other';
                    if (!acc[cat]) acc[cat] = [];
                    acc[cat].push(a.riskScore);
                    return acc;
                  }, {})
                ).map(([cat, scores]: [string, any]) => {
                  const avg = scores.reduce((s: number, v: number) => s + v, 0) / scores.length;
                  return (
                    <div key={cat} className="bg-white/5 rounded-lg p-3 text-center">
                      <div className="flex justify-center mb-1 text-muted-foreground">{CATEGORY_ICONS[cat] ?? <Globe size={14} />}</div>
                      <p className="text-muted-foreground text-xs mb-1">{cat}</p>
                      <p className={`text-lg font-bold ${avg >= 4 ? 'text-red-400' : avg >= 3 ? 'text-orange-400' : avg >= 2 ? 'text-yellow-400' : 'text-green-400'}`}>
                        {avg.toFixed(1)}
                      </p>
                      <ScoreBar score={Math.round(avg)} />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Detailed Q&A */}
            <div className="bg-background border border-white/10 rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Users size={16} className="text-cyan-400" />
                  <h3 className="text-foreground font-semibold">Detailed Assessment — All 15 Questions</h3>
                </div>
                <span className="text-muted-foreground text-xs">{result.answers?.length ?? 0} / 15 answered</span>
              </div>
              <div className="space-y-2">
                {(visibleAnswers || []).map((a: any, i: number) => {
                  const q = result.questions?.[i];
                  const isExpanded = expandedQ === a.id;
                  return (
                    <div key={a.id} className="border border-white/8 rounded-lg overflow-hidden">
                      <button
                        className="w-full flex items-center justify-between p-3 hover:bg-white/5 transition-colors text-left"
                        onClick={() => setExpandedQ(isExpanded ? null : a.id)}
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <span className="text-muted-foreground text-xs font-mono w-6 shrink-0">Q{i + 1}</span>
                          <span className="flex items-center gap-1 text-muted-foreground text-xs shrink-0">
                            {CATEGORY_ICONS[q?.category] ?? <Globe size={12} />}
                            {q?.category}
                          </span>
                          <span className="text-foreground text-xs font-medium truncate">{q?.label}</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <div className={`w-16 h-1.5 rounded-full overflow-hidden bg-white/10`}>
                            <div className={`h-full rounded-full ${SCORE_BAR_COLOR(a.riskScore)}`} style={{ width: `${(a.riskScore / 5) * 100}%` }} />
                          </div>
                          <span className={`text-xs font-bold w-4 ${a.riskScore >= 4 ? 'text-red-400' : a.riskScore >= 3 ? 'text-orange-400' : a.riskScore >= 2 ? 'text-yellow-400' : 'text-green-400'}`}>
                            {a.riskScore}
                          </span>
                          {isExpanded ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />}
                        </div>
                      </button>
                      {isExpanded && (
                        <div className="px-4 pb-4 pt-1 bg-white/3 border-t border-white/8 space-y-2">
                          <p className="text-muted-foreground text-xs">{q?.question}</p>
                          <div className="bg-white/5 rounded-lg p-3 border border-white/10">
                            <p className="text-foreground text-sm font-medium">{a.selectedText}</p>
                          </div>
                          <p className="text-muted-foreground text-xs italic">{a.justification}</p>
                          <div className="flex flex-wrap gap-1 pt-1">
                            {(q?.options || []).map((opt: string, j: number) => (
                              <span key={j} className={`text-xs px-2 py-0.5 rounded-full border ${opt === a.selectedText ? 'bg-blue-900/40 border-blue-600 text-primary' : 'bg-white/5 border-white/10 text-muted-foreground'}`}>
                                {j + 1}. {opt.length > 50 ? opt.slice(0, 50) + '…' : opt}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              {result.answers?.length > 5 && (
                <Button
                  variant="ghost"
                  className="w-full mt-3 text-muted-foreground text-sm gap-1"
                  onClick={() => setShowAll(!showAll)}
                >
                  {showAll ? <><ChevronUp size={14} /> Show Less</> : <><ChevronDown size={14} /> Show All {result.answers.length} Questions</>}
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Empty state */}
        {!result && !runAssessment.isPending && (
          <div className="bg-background border border-white/10 rounded-xl p-10 text-center">
            <Globe size={40} className="mx-auto mb-4 text-foreground" />
            <h3 className="text-muted-foreground font-medium mb-2">Enter a country to begin</h3>
            <p className="text-muted-foreground text-sm max-w-md mx-auto">
              The AI assessment engine will consult multiple intelligence sources and answer all 15 structured risk questions — covering transport, security, civil unrest, infrastructure, health, legal considerations, conflict, and sanctions.
            </p>
            <div className="flex flex-wrap justify-center gap-2 mt-4">
              {['United Kingdom', 'Mexico', 'Nigeria', 'Japan', 'Brazil', 'Ukraine'].map(c => (
                <button key={c} className="text-xs px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-full text-muted-foreground transition-colors" onClick={() => setCountry(c)}>
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

  );
}
