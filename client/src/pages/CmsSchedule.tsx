import { useState, useMemo, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Users, Calendar, Search, Clock, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { useLocation } from "wouter";
import { STALE_STANDARD } from "../lib/queryConfig";

// REGIONS derived dynamically from schedule data — see component body

const SHIFT_COLORS: Record<string, string> = {
  "7am-5pm":   "bg-blue-600 text-foreground",
  "12pm-10pm": "bg-purple-600 text-foreground",
  "6am-4pm":   "bg-cyan-600 text-foreground",
  "8am-6pm":   "bg-indigo-600 text-foreground",
  "9am-7pm":   "bg-teal-600 text-foreground",
  "10am-8pm":  "bg-sky-600 text-foreground",
  "OFF":       "bg-muted text-muted-foreground",
  "PTO":       "bg-amber-600 text-foreground",
  "LOA":       "bg-orange-700 text-foreground",
  "Sick":      "bg-red-700 text-foreground",
  "Training":  "bg-green-600 text-foreground",
  "Holiday":   "bg-pink-600 text-foreground",
};

function shiftColor(shift: string): string {
  for (const [key, cls] of Object.entries(SHIFT_COLORS)) {
    if (shift.toLowerCase().includes(key.toLowerCase())) return cls;
  }
  if (shift === "OFF") return "bg-muted text-muted-foreground";
  return "bg-blue-600 text-foreground";
}

function shiftLabel(shift: string): string {
  if (shift.length > 10) return shift.substring(0, 9) + "…";
  return shift;
}

export default function CmsSchedule() {
  const [, navigate] = useLocation();
  const [selectedMonth, setSelectedMonth] = useState<string>("");
  const [selectedRegion, setSelectedRegion] = useState("ALL");
  const [searchAnalyst, setSearchAnalyst] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [syncResult, setSyncResult] = useState<{ synced: number; conflicts: number; conflictList: string[] } | null>(null);

  const syncPtoMutation = trpc.schedule.syncPtoFromSchedule.useMutation({
    onSuccess: (data) => {
      setSyncResult(data);
      setTimeout(() => setSyncResult(null), 8000);
    },
  });

  const { data: months = [] } = trpc.schedule.getMonths.useQuery(undefined, { staleTime: STALE_STANDARD });

  // Auto-select current month when months load
  useEffect(() => {
    if (months.length > 0 && !selectedMonth) {
      const now = new Date();
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const currentMonthStr = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;
      const match = months.find((m: string) => m === currentMonthStr) ?? months[0];
      setSelectedMonth(match);
    }
  }, [months, selectedMonth]);

  const { data: scheduleRows = [], isLoading } = trpc.schedule.getMonthSchedule.useQuery(
    { monthSheet: selectedMonth, region: selectedRegion === "ALL" ? undefined : selectedRegion }, { staleTime: STALE_STANDARD, enabled: !!selectedMonth });

  const { data: holidays = [] } = trpc.schedule.getHolidays.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: todayShift = [] } = trpc.schedule.getTodayShift.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: coverageStats = [] } = trpc.schedule.getCoverageStats.useQuery(
    { monthSheet: selectedMonth }, { staleTime: STALE_STANDARD, enabled: !!selectedMonth });

  // Build pivot: analyst -> date -> shift
  const { analysts, dates, pivot, regionMap } = useMemo(() => {
    const analystSet = new Set<string>();
    const dateSet = new Set<string>();
    const pivot: Record<string, Record<string, string>> = {};
    const regionMap: Record<string, string> = {};

    for (const row of scheduleRows) {
      const name = row.analyst_name;
      const dateStr = typeof row.entry_date === 'string'
        ? row.entry_date.substring(0, 10)
        : new Date(row.entry_date as any).toISOString().substring(0, 10);

      if (searchAnalyst && !name.toLowerCase().includes(searchAnalyst.toLowerCase())) continue;

      analystSet.add(name);
      dateSet.add(dateStr);
      regionMap[name] = row.region;
      if (!pivot[name]) pivot[name] = {};
      pivot[name][dateStr] = row.shift;
    }

    const analysts = Array.from(analystSet).sort((a, b) => {
      const ra = regionMap[a] ?? "";
      const rb = regionMap[b] ?? "";
      if (ra !== rb) return ra.localeCompare(rb);
      return a.localeCompare(b);
    });
    const dates = Array.from(dateSet).sort();
    return { analysts, dates, pivot, regionMap };
  }, [scheduleRows, searchAnalyst]);

  // Derive REGIONS dynamically from schedule data
  const REGIONS = useMemo(() => {
    const uniqueRegions = Array.from(new Set(Object.values(regionMap)));
    return ["ALL", ...uniqueRegions.sort()];
  }, [regionMap]);

  // Holiday lookup
  const holidayMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const h of holidays) {
      const d = typeof h.holiday_date === 'string'
        ? h.holiday_date.substring(0, 10)
        : new Date(h.holiday_date as any).toISOString().substring(0, 10);
      map[d] = h.holiday_name;
    }
    return map;
  }, [holidays]);

  // Coverage map: date -> region -> on_shift count
  const coverageMap = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    for (const s of coverageStats) {
      const d = typeof s.entry_date === 'string'
        ? s.entry_date.substring(0, 10)
        : new Date(s.entry_date as any).toISOString().substring(0, 10);
      if (!map[d]) map[d] = {};
      map[d][s.region] = Number(s.on_shift);
    }
    return map;
  }, [coverageStats]);

  const today = new Date().toISOString().split('T')[0];

  // Month navigation
  const currentMonthIdx = months.indexOf(selectedMonth);
  const prevMonth = currentMonthIdx > 0 ? months[currentMonthIdx - 1] : null;
  const nextMonth = currentMonthIdx < months.length - 1 ? months[currentMonthIdx + 1] : null;

  // Group analysts by region
  const analystsByRegion = useMemo(() => {
    const groups: Record<string, string[]> = {};
    for (const a of analysts) {
      const r = regionMap[a] ?? "OTHER";
      if (!groups[r]) groups[r] = [];
      groups[r].push(a);
    }
    return groups;
  }, [analysts, regionMap]);

  const regionColors: Record<string, string> = {
    APAC: "text-primary",
    EMEA: "text-green-400",
    AMER: "text-purple-400",
    SOM: "text-amber-400",
    OTHER: "text-muted-foreground",
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <div className="bg-background border-b border-border px-6 py-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/cms")} className="text-muted-foreground hover:text-foreground">
              <ChevronLeft size={20} />
            </button>
            <Calendar className="text-primary" size={22} />
            <div>
              <h1 className="text-xl font-bold text-foreground">Team Schedule 2026</h1>
              <p className="text-xs text-muted-foreground">Shift assignments across all regions</p>
            </div>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {/* Sync PTO button */}
            <Button
              variant="outline"
              size="sm"
              className="text-amber-400 border-amber-600/40 hover:bg-amber-900/20 text-xs"
              onClick={() => syncPtoMutation.mutate({ monthSheet: selectedMonth || undefined })}
              disabled={syncPtoMutation.isPending}
            >
              <RefreshCw size={13} className={syncPtoMutation.isPending ? "animate-spin" : ""} />
              <span className="ml-1">{syncPtoMutation.isPending ? "Syncing…" : "Sync PTO to CMS"}</span>
            </Button>
            {/* Month navigation */}
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" disabled={!prevMonth} onClick={() => prevMonth && setSelectedMonth(prevMonth)}>
                <ChevronLeft size={14} />
              </Button>
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className="w-36 bg-card border-border text-foreground text-sm">
                  <SelectValue placeholder="Select month" />
                </SelectTrigger>
                <SelectContent className="bg-card border-border">
                  {months.map(m => (
                    <SelectItem key={m} value={m} className="text-foreground hover:bg-muted">{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" size="sm" disabled={!nextMonth} onClick={() => nextMonth && setSelectedMonth(nextMonth)}>
                <ChevronRight size={14} />
              </Button>
            </div>
            {/* Region filter */}
            <Select value={selectedRegion} onValueChange={setSelectedRegion}>
              <SelectTrigger className="w-28 bg-card border-border text-foreground text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-card border-border">
                {REGIONS.map(r => (
                  <SelectItem key={r} value={r} className="text-foreground hover:bg-muted">{r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* Analyst search */}
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search analyst…"
                value={searchAnalyst}
                onChange={e => setSearchAnalyst(e.target.value)}
                className="pl-8 w-44 bg-card border-border text-foreground text-sm h-9"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Sync result banner */}
      {syncResult && (
        <div className={`px-6 py-3 flex items-center gap-3 text-sm ${syncResult.conflicts > 0 ? 'bg-amber-900/30 border-b border-amber-700/40 text-amber-300' : 'bg-green-900/30 border-b border-green-700/40 text-green-300'}`}>
          <RefreshCw size={14} />
          <span>Synced <strong>{syncResult.synced}</strong> PTO/LOA entries to CMS calendar.</span>
          {syncResult.conflicts > 0 && <span className="text-amber-400">{syncResult.conflicts} conflicts skipped (already exist).</span>}
          <button onClick={() => setSyncResult(null)} className="ml-auto text-muted-foreground hover:text-foreground">×</button>
        </div>
      )}

      <div className="p-6 space-y-6">
        {/* Today's On-Shift Panel */}
        {todayShift.length > 0 && (
          <div className="bg-background border border-blue-800/40 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <Clock size={16} className="text-primary" />
              <h2 className="text-sm font-semibold text-primary">Today's On-Shift Analysts</h2>
              <Badge className="bg-blue-600 text-foreground text-xs">{todayShift.length}</Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              {todayShift.map((a, i) => (
                <div key={i} className="flex items-center gap-1.5 bg-card rounded px-2.5 py-1.5">
                  <span className={`text-xs font-semibold ${regionColors[a.region] ?? "text-muted-foreground"}`}>{a.region}</span>
                  <span className="text-sm text-foreground">{a.analyst_name}</span>
                  <span className="text-xs text-muted-foreground">{a.shift}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Schedule Grid */}
        {isLoading ? (
          <div className="text-center py-20 text-muted-foreground">Loading schedule…</div>
        ) : analysts.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">No schedule data for this month.</div>
        ) : (
          <div className="bg-background border border-border rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse" style={{ minWidth: `${Math.max(800, dates.length * 38 + 200)}px` }}>
                <thead>
                  {/* Date header row */}
                  <tr className="bg-card">
                    <th className="sticky left-0 z-10 bg-card px-3 py-2 text-left text-foreground font-semibold w-44 border-r border-border">
                      Analyst
                    </th>
                    {dates.map(d => {
                      const dayNum = parseInt(d.split('-')[2]);
                      const dayOfWeek = new Date(d).toLocaleDateString('en-US', { weekday: 'short' });
                      const isToday = d === today;
                      const isWeekend = new Date(d).getDay() === 0 || new Date(d).getDay() === 6;
                      const isHoliday = !!holidayMap[d];
                      return (
                        <th key={d} className={`px-1 py-2 text-center border-r border-border/50 min-w-[36px] ${isToday ? 'bg-blue-900/40' : isHoliday ? 'bg-pink-900/20' : isWeekend ? 'bg-gray-750' : ''}`}>
                          <div className={`font-bold ${isToday ? 'text-primary' : isHoliday ? 'text-pink-400' : 'text-foreground'}`}>{dayNum}</div>
                          <div className={`text-muted-foreground text-[10px] ${isToday ? 'text-primary' : ''}`}>{dayOfWeek}</div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(analystsByRegion).map(([region, regionAnalysts]) => (
                    <>
                      {/* Region separator row */}
                      <tr key={`region-${region}`} className="bg-card/60">
                        <td colSpan={dates.length + 1} className="px-3 py-1">
                          <span className={`text-xs font-bold uppercase tracking-widest ${regionColors[region] ?? 'text-muted-foreground'}`}>
                            {region} — {regionAnalysts.length} analysts
                          </span>
                        </td>
                      </tr>
                      {regionAnalysts.map((analyst, ai) => (
                        <tr key={analyst} className={`border-b border-border/50 hover:bg-card/30 ${ai % 2 === 0 ? 'bg-background' : 'bg-background/60'}`}>
                          <td className="sticky left-0 z-10 bg-inherit px-3 py-1 border-r border-border font-medium text-foreground whitespace-nowrap">
                            {analyst}
                          </td>
                          {dates.map(d => {
                            const shift = pivot[analyst]?.[d] ?? "";
                            const isToday = d === today;
                            const isHoliday = !!holidayMap[d];
                            return (
                              <td key={d} className={`px-0.5 py-0.5 text-center border-r border-border/30 ${isToday ? 'bg-blue-900/20' : isHoliday ? 'bg-pink-900/10' : ''}`}>
                                {shift ? (
                                  <span className={`inline-block rounded px-1 py-0.5 text-[10px] font-medium leading-tight ${shiftColor(shift)}`} title={shift}>
                                    {shiftLabel(shift)}
                                  </span>
                                ) : (
                                  <span className="text-foreground">—</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Coverage Summary */}
        {coverageStats.length > 0 && (
          <div className="bg-background border border-border rounded-lg p-4">
            <h2 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <Users size={14} className="text-green-400" />
              Coverage Summary — {selectedMonth}
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {REGIONS.filter(r => r !== 'ALL').map(region => {
                const regionStats = coverageStats.filter(s => s.region === region);
                const avgOnShift = regionStats.length > 0
                  ? Math.round(regionStats.reduce((sum, s) => sum + Number(s.on_shift), 0) / regionStats.length * 10) / 10
                  : 0;
                const totalPto = regionStats.reduce((sum, s) => sum + Number(s.pto_count), 0);
                return (
                  <div key={region} className="bg-card rounded-lg p-3">
                    <div className={`text-xs font-bold uppercase mb-1 ${regionColors[region] ?? 'text-muted-foreground'}`}>{region}</div>
                    <div className="text-2xl font-bold text-foreground">{avgOnShift}</div>
                    <div className="text-xs text-muted-foreground">avg on-shift/day</div>
                    <div className="text-xs text-amber-400 mt-1">{totalPto} PTO days</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Legend */}
        <div className="bg-background border border-border rounded-lg p-4">
          <h3 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">Shift Legend</h3>
          <div className="flex flex-wrap gap-2">
            {Object.entries(SHIFT_COLORS).map(([shift, cls]) => (
              <span key={shift} className={`inline-block rounded px-2 py-1 text-[10px] font-medium ${cls}`}>{shift}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
