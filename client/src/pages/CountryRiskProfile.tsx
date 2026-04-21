/**
 * Country Risk Profile — Detailed risk scorecard for a specific country
 * Accessible via /country-risk-profile/:countryCode or from GeoIntelMap choropleth click
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import PublicApiPanel, { KvTable, ResultCards } from "@/components/PublicApiPanel";
import { useRoute, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Globe, Loader2, AlertTriangle, Shield, ShieldAlert, ShieldCheck,
  MapPin, TrendingUp, TrendingDown, Minus, ArrowLeft, Car, Building2,
  Flame, Heart, Scale, Flag, Siren, DollarSign, Activity, Plane,
  FileText, ExternalLink, ChevronRight
} from "lucide-react";
import { toast } from "sonner";
import { STALE_STANDARD } from "../lib/queryConfig";

const RISK_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Low: { bg: "bg-emerald-500/10", text: "text-emerald-400", border: "border-emerald-500/30" },
  Medium: { bg: "bg-amber-500/10", text: "text-amber-400", border: "border-amber-500/30" },
  High: { bg: "bg-orange-500/10", text: "text-orange-400", border: "border-orange-500/30" },
  Critical: { bg: "bg-red-500/10", text: "text-red-400", border: "border-red-500/30" },
};

const TRAVEL_ADVISORY_CONFIG: Record<string, { label: string; color: string; icon: typeof ShieldCheck }> = {
  normal: { label: "Normal Precautions", color: "text-emerald-400", icon: ShieldCheck },
  exercise_caution: { label: "Exercise Caution", color: "text-amber-400", icon: AlertTriangle },
  reconsider_travel: { label: "Reconsider Travel", color: "text-orange-400", icon: ShieldAlert },
  do_not_travel: { label: "Do Not Travel", color: "text-red-400", icon: Siren },
};

const CATEGORY_CONFIG = [
  { key: "terrorismScore", label: "Terrorism", icon: Siren, description: "Terrorism threat level including domestic and international threats" },
  { key: "crimeScore", label: "Crime", icon: Shield, description: "General crime rate including violent crime, theft, and organized crime" },
  { key: "civilUnrestScore", label: "Civil Unrest", icon: Flame, description: "Risk of protests, demonstrations, and civil disturbance" },
  { key: "healthScore", label: "Health", icon: Heart, description: "Health risks including disease, medical infrastructure quality" },
  { key: "naturalDisasterScore", label: "Natural Disasters", icon: Activity, description: "Risk of earthquakes, floods, hurricanes, and other natural events" },
  { key: "transportScore", label: "Transport", icon: Car, description: "Transport safety including road conditions, aviation, and maritime" },
];

function ScoreGauge({ score, label, icon: Icon, description }: { score: number; label: string; icon: any; description: string }) {
  const color = score >= 70 ? "text-red-400" : score >= 40 ? "text-amber-400" : "text-emerald-400";
  const barColor = score >= 70 ? "bg-red-500" : score >= 40 ? "bg-amber-500" : "bg-emerald-500";
  const level = score >= 70 ? "High" : score >= 40 ? "Medium" : "Low";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon className={`h-4 w-4 ${color}`} />
          <span className="text-sm font-medium">{label}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-sm font-bold ${color}`}>{score}/100</span>
          <Badge variant="outline" className={`text-xs ${color}`}>{level}</Badge>
        </div>
      </div>
      <div className="h-2 bg-white/5 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${score}%` }} />
      </div>
      <p className="text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

export default function CountryRiskProfile() {
  const [, params] = useRoute("/country-risk-profile/:code");
  const [, navigate] = useLocation();
  const countryCode = params?.code?.toUpperCase() || "";

  // Fetch country data from the risk register
  const listQuery = trpc.countryRisk.list.useQuery({});
  
  const country = useMemo(() => {
    if (!listQuery.data) return null;
    return listQuery.data.find((c: any) => 
      c.country_code === countryCode || c.countryCode === countryCode
    );
  }, [listQuery.data, countryCode]);

  if (listQuery.isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!country) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => navigate("/country-risk-register")} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> Back to Risk Register
        </Button>
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-muted-foreground">
            <Globe className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p>Country not found: {countryCode}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Normalize field names (DB uses snake_case, seed uses camelCase)
  const name = country.country_name || country.countryName || "Unknown";
  const code = country.country_code || country.countryCode || "";
  const region = country.region || "Unknown";
  const riskRating = country.risk_rating || country.riskRating || "Medium";
  const trend = country.trend || "Stable";
  const summary = country.summary || "";
  const terrorism = country.terrorism_score ?? country.terrorismScore ?? 0;
  const crime = country.crime_score ?? country.crimeScore ?? 0;
  const civilUnrest = country.civil_unrest_score ?? country.civilUnrestScore ?? 0;
  const health = country.health_score ?? country.healthScore ?? 0;
  const naturalDisaster = country.natural_disaster_score ?? country.naturalDisasterScore ?? 0;
  const transport = country.transport_score ?? country.transportScore ?? 0;

  const compositeScore = Math.round((terrorism + crime + civilUnrest + health + naturalDisaster + transport) / 6);
  const riskColors = RISK_COLORS[riskRating] || RISK_COLORS.Medium;

  // Determine travel advisory from risk rating
  const travelAdvisory = riskRating === "Critical" ? "do_not_travel"
    : riskRating === "High" ? "reconsider_travel"
    : riskRating === "Medium" ? "exercise_caution"
    : "normal";
  const advisoryConfig = TRAVEL_ADVISORY_CONFIG[travelAdvisory];
  const AdvisoryIcon = advisoryConfig.icon;

  const TrendIcon = trend === "Improving" ? TrendingUp : trend === "Deteriorating" ? TrendingDown : Minus;
  const trendColor = trend === "Improving" ? "text-emerald-400" : trend === "Deteriorating" ? "text-red-400" : "text-muted-foreground";

  return (
    <div className="space-y-6">
      {/* Back Nav */}
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => navigate("/country-risk-register")} className="gap-1">
          <ArrowLeft className="h-4 w-4" /> Risk Register
        </Button>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm text-muted-foreground">{name}</span>
      </div>

      {/* Header Card */}
      <Card className={`${riskColors.bg} ${riskColors.border} border`}>
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <span className="text-4xl">{getFlagEmoji(code)}</span>
                <div>
                  <h1 className="text-2xl font-bold">{name}</h1>
                  <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1">
                    <span>{code}</span>
                    <span>·</span>
                    <span>{region}</span>
                    <span>·</span>
                    <div className="flex items-center gap-1">
                      <TrendIcon className={`h-4 w-4 ${trendColor}`} />
                      <span className={trendColor}>{trend}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="text-right space-y-2">
              <Badge className={`${riskColors.bg} ${riskColors.text} ${riskColors.border} border text-lg px-4 py-1`}>
                {riskRating} Risk
              </Badge>
              <div className={`text-3xl font-bold ${riskColors.text}`}>{compositeScore}/100</div>
              <div className="text-xs text-muted-foreground">Composite Score</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Travel Advisory */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <Plane className={`h-5 w-5 ${advisoryConfig.color}`} />
            <div>
              <div className={`font-semibold ${advisoryConfig.color}`}>
                Travel Advisory: {advisoryConfig.label}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Based on current risk assessment. Review before all business travel.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Risk Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Shield className="h-5 w-5 text-blue-400" />
              Risk Category Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <ScoreGauge score={terrorism} label="Terrorism" icon={Siren} description="Terrorism threat level including domestic and international threats" />
            <ScoreGauge score={crime} label="Crime" icon={Shield} description="General crime rate including violent crime, theft, and organized crime" />
            <ScoreGauge score={civilUnrest} label="Civil Unrest" icon={Flame} description="Risk of protests, demonstrations, and civil disturbance" />
            <ScoreGauge score={health} label="Health" icon={Heart} description="Health risks including disease, medical infrastructure quality" />
            <ScoreGauge score={naturalDisaster} label="Natural Disasters" icon={Activity} description="Risk of earthquakes, floods, hurricanes, and other natural events" />
            <ScoreGauge score={transport} label="Transport" icon={Car} description="Transport safety including road conditions, aviation, and maritime" />
          </CardContent>
        </Card>

        {/* Summary & Key Factors */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-400" />
                Risk Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground leading-relaxed">{summary || "No summary available."}</p>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <MapPin className="h-5 w-5 text-blue-400" />
                Quick Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                variant="outline"
                className="w-full justify-start gap-2"
                onClick={() => navigate("/country-risk-assessment")}
              >
                <Globe className="h-4 w-4" />
                Run Full AI Risk Assessment
                <ExternalLink className="h-3 w-3 ml-auto" />
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start gap-2"
                onClick={() => navigate("/geo-intel-map")}
              >
                <MapPin className="h-4 w-4" />
                View on Geo Intel Map
                <ExternalLink className="h-3 w-3 ml-auto" />
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start gap-2"
                onClick={() => navigate("/sanctions-screening")}
              >
                <ShieldAlert className="h-4 w-4" />
                Screen Entities in This Country
                <ExternalLink className="h-3 w-3 ml-auto" />
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start gap-2"
                onClick={() => {
                  toast.info("Feature coming soon", { description: "Executive Protection travel briefing generation" });
                }}
              >
                <Plane className="h-4 w-4" />
                Generate Travel Briefing
                <ExternalLink className="h-3 w-3 ml-auto" />
              </Button>
            </CardContent>
          </Card>

          {/* Risk Radar Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Risk Radar</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "Terrorism", score: terrorism, icon: Siren },
                  { label: "Crime", score: crime, icon: Shield },
                  { label: "Unrest", score: civilUnrest, icon: Flame },
                  { label: "Health", score: health, icon: Heart },
                  { label: "Disasters", score: naturalDisaster, icon: Activity },
                  { label: "Transport", score: transport, icon: Car },
                ].map(({ label, score, icon: Icon }) => {
                  const color = score >= 70 ? "text-red-400" : score >= 40 ? "text-amber-400" : "text-emerald-400";
                  return (
                    <div key={label} className="text-center p-2 rounded-lg bg-muted/30">
                      <Icon className={`h-4 w-4 mx-auto mb-1 ${color}`} />
                      <div className={`text-lg font-bold ${color}`}>{score}</div>
                      <div className="text-[10px] text-muted-foreground">{label}</div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Public API Enrichment */}
      <CountryApiPanel countryCode={code} />
    </div>
  );
}

/* ─── Country API Enrichment Panel ──────────────────────────────────────── */
function CountryApiPanel({ countryCode }: { countryCode: string }) {
  const enabled = !!countryCode && countryCode.length === 2;
  const countryQ = trpc.publicApis.getCountryByCode.useQuery({ code: countryCode }, { staleTime: STALE_STANDARD, enabled });
  const quakeQ = trpc.publicApis.getRecentEarthquakes.useQuery({ minMagnitude: 4.5, maxResults: 5 }, { staleTime: STALE_STANDARD, enabled });
  const weatherQ = trpc.publicApis.getWeather.useQuery({ lat: 0, lon: 0 }, { staleTime: STALE_STANDARD, enabled: false }); // Weather requires lat/lon — disabled until coordinates available
  const treasuryQ = trpc.publicApis.getFedTreasuryDebt.useQuery(undefined as any, { staleTime: STALE_STANDARD, enabled });

  if (!enabled) return null;

  return (
    <PublicApiPanel
      title="Live Country Intelligence"
      description="Real-time data from REST Countries, USGS, OpenWeatherMap, and US Treasury"
      defaultExpanded={true}
      sources={[
        {
          id: "restcountries", label: "Country Data", tier: 1, authType: "none",
          isLoading: countryQ.isLoading, error: countryQ.error?.message || null, data: countryQ.data,
          render: (d: any) => (
            <KvTable data={{
              name: d.name?.common || d.name,
              capital: Array.isArray(d.capital) ? d.capital.join(", ") : d.capital,
              population: d.population?.toLocaleString(),
              region: d.region,
              subregion: d.subregion,
              languages: d.languages ? Object.values(d.languages).join(", ") : "N/A",
              currencies: d.currencies ? Object.values(d.currencies).map((c: any) => `${c.name} (${c.symbol})`).join(", ") : "N/A",
              borders: Array.isArray(d.borders) ? d.borders.join(", ") : "None",
              timezones: Array.isArray(d.timezones) ? d.timezones.join(", ") : d.timezones,
            }} />
          ),
        },
        {
          id: "usgs", label: "Recent Earthquakes", tier: 1, authType: "none",
          isLoading: quakeQ.isLoading, error: quakeQ.error?.message || null, data: quakeQ.data,
          render: (d: any) => (
            <ResultCards
              items={d.features || []}
              emptyMessage="No significant earthquakes in the last 30 days"
              renderItem={(item: any) => (
                <div className="text-xs space-y-0.5">
                  <span className="text-zinc-200 font-medium">M{item.properties?.mag} — {item.properties?.place}</span>
                  <p className="text-zinc-500">{new Date(item.properties?.time).toLocaleString()}</p>
                </div>
              )}
            />
          ),
        },
        {
          id: "weather", label: "Weather", tier: 2, authType: "apiKey",
          isLoading: weatherQ.isLoading, error: weatherQ.error?.message || null, data: weatherQ.data,
          render: (d: any) => <KvTable data={d} />,
        },
        {
          id: "treasury", label: "US Treasury Debt", tier: 1, authType: "none",
          isLoading: treasuryQ.isLoading, error: treasuryQ.error?.message || null, data: treasuryQ.data,
          render: (d: any) => <KvTable data={d} />,
        },
      ]}
    />
  );
}

/** Convert ISO-2 country code to flag emoji */
function getFlagEmoji(code: string): string {
  if (!code || code.length !== 2) return "🌍";
  const codePoints = code
    .toUpperCase()
    .split("")
    .map((char) => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}
