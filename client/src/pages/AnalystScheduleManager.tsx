import { useState, useMemo, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Users, CalendarDays, Clock, ChevronDown, ChevronUp,
  CheckCircle, Search, Loader2, Calendar, History, Edit3,
  Trash2, Plus, Info, AlertTriangle, Upload, Download,
  FileText, X
} from "lucide-react";
import { STALE_STANDARD } from "../lib/queryConfig";

// ── CSV helpers ───────────────────────────────────────────────────────────────
const CSV_TEMPLATE_HEADER = "analystEmail,workPattern,shiftTime,effectiveFrom,notes";
const CSV_TEMPLATE_EXAMPLE = "alice@example.com,mon_fri_5x8,am_7_5,2026-04-07,Standard week";

type CsvRow = {
  analystEmail: string;
  workPattern: string;
  shiftTime: string;
  effectiveFrom: string;
  notes?: string;
};

function parseCsv(text: string): { rows: CsvRow[]; errors: string[] } {
  const VALID_PATTERNS = ["mon_fri_5x8","wed_sat_4x10","sun_wed_4x10","split_a","split_b"];
  const VALID_SHIFTS = ["am_7_5","am_6_4","pm_12_10","pm_1_11"];
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  const errors: string[] = [];
  const rows: CsvRow[] = [];
  const startIdx = lines[0]?.toLowerCase().includes("analystemail") ? 1 : 0;
  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i].split(",").map(c => c.trim().replace(/^"|"$/g, ""));
    if (cols.length < 4) { errors.push(`Row ${i+1}: too few columns`); continue; }
    const [analystEmail, workPattern, shiftTime, effectiveFrom, notes] = cols;
    if (!analystEmail.includes("@")) { errors.push(`Row ${i+1}: invalid email "${analystEmail}"`); continue; }
    if (!VALID_PATTERNS.includes(workPattern)) { errors.push(`Row ${i+1}: unknown workPattern "${workPattern}"`); continue; }
    if (!VALID_SHIFTS.includes(shiftTime)) { errors.push(`Row ${i+1}: unknown shiftTime "${shiftTime}"`); continue; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)) { errors.push(`Row ${i+1}: effectiveFrom must be YYYY-MM-DD`); continue; }
    rows.push({ analystEmail, workPattern, shiftTime, effectiveFrom, notes: notes || undefined });
  }
  return { rows, errors };
}

// ── Day grid constants ────────────────────────────────────────────────────────
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_FULL  = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

const PATTERN_DAYS: Record<string, number[]> = {
  mon_fri_5x8:  [1,2,3,4,5],
  wed_sat_4x10: [3,4,5,6],
  sun_wed_4x10: [0,1,2,3],
  split_a:      [1,2,5,6,0],
  split_b:      [3,4,5],
};

const SHIFT_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  am_7_5:   { bg: "rgba(96,165,250,0.15)",  text: "#60a5fa", border: "rgba(96,165,250,0.3)"  },
  am_6_4:   { bg: "rgba(52,211,153,0.15)",  text: "#34d399", border: "rgba(52,211,153,0.3)"  },
  pm_12_10: { bg: "rgba(251,146,60,0.15)",  text: "#fb923c", border: "rgba(251,146,60,0.3)"  },
  pm_1_11:  { bg: "rgba(167,139,250,0.15)", text: "#a78bfa", border: "rgba(167,139,250,0.3)" },
};

// ── Week preview grid ─────────────────────────────────────────────────────────
function WeekPreview({ pattern, shift }: { pattern: string; shift: string }) {
  const workDays = PATTERN_DAYS[pattern] ?? [];
  const colors = SHIFT_COLORS[shift] ?? SHIFT_COLORS["am_7_5"];
  return (
    <div className="flex gap-1 mt-2">
      {DAY_NAMES.map((d, i) => {
        const isWork = workDays.includes(i);
        return (
          <div key={d} className="flex flex-col items-center gap-0.5 flex-1">
            <span className="text-[9px] font-medium" style={{ color: isWork ? colors.text : "#475569" }}>{d}</span>
            <div
              className="w-full rounded"
              style={{
                height: 22,
                background: isWork ? colors.bg : "rgba(255,255,255,0.03)",
                border: `1px solid ${isWork ? colors.border : "rgba(255,255,255,0.06)"}`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function AnalystScheduleManager() {
  const { user } = useAuth();
  const role = (user as any)?.role ?? "user";
  const canEdit = role === "admin" || role === "manager";

  const [search, setSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);

  // Form state
  const [formPattern, setFormPattern] = useState("mon_fri_5x8");
  const [formShift, setFormShift] = useState("am_7_5");
  const [formDate, setFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formNotes, setFormNotes] = useState("");

  // Bulk import state
  const [csvText, setCsvText] = useState("");
  const [csvParsed, setCsvParsed] = useState<{ rows: CsvRow[]; errors: string[] } | null>(null);
  const [importResults, setImportResults] = useState<{ email: string; success: boolean; message: string }[] | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: options } = trpc.analystSchedule.getOptions.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: analysts, refetch } = trpc.analystSchedule.listAnalysts.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: history, refetch: refetchHistory } = trpc.analystSchedule.getHistory.useQuery(
    { userId: selectedUserId! }, { staleTime: STALE_STANDARD, enabled: selectedUserId !== null && showHistory });
  const { data: coverage } = trpc.analystSchedule.getCoverageSummary.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: thresholdData, refetch: refetchThreshold } = trpc.analystSchedule.getCoverageThreshold.useQuery(undefined, { staleTime: STALE_STANDARD });
  const threshold = thresholdData?.threshold ?? 2;

  // Threshold inline edit state
  const [editingThreshold, setEditingThreshold] = useState(false);
  const [thresholdInput, setThresholdInput] = useState("2");

  const setThreshold = trpc.analystSchedule.setCoverageThreshold.useMutation({
    onSuccess: (data) => {
      toast.success(`Coverage threshold updated to ${data.threshold} analyst${data.threshold !== 1 ? "s" : ""}/day`);
      refetchThreshold();
      setEditingThreshold(false);
    },
    onError: (e) => toast.error(e.message),
  });

  // Conflict check — re-runs when pattern/date changes in the assign form
  const { data: conflictData, isFetching: conflictChecking } = trpc.analystSchedule.checkConflicts.useQuery(
    { userId: selectedUserId!, workPattern: formPattern as any, effectiveFrom: formDate }, { staleTime: STALE_STANDARD, enabled: showAssignForm && selectedUserId !== null });
  const conflicts = conflictData?.conflicts ?? [];
  const suggestedDate = conflictData?.suggestedDate ?? null;

  const bulkImport = trpc.analystSchedule.bulkImport.useMutation({
    onSuccess: (data) => {
      setImportResults(data.results);
      toast.success(`Import complete — ${data.successCount} succeeded, ${data.failCount} failed`);
      refetch();
    },
    onError: (e) => toast.error(e.message),
  });

  const downloadTemplate = () => {
    const content = `${CSV_TEMPLATE_HEADER}\n${CSV_TEMPLATE_EXAMPLE}\n`;
    const blob = new Blob([content], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "analyst-schedule-template.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      setCsvText(text);
      setCsvParsed(parseCsv(text));
      setImportResults(null);
    };
    reader.readAsText(file);
  };

  const setSchedule = trpc.analystSchedule.setSchedule.useMutation({
    onSuccess: (data) => {
      toast.success(`Schedule assigned to ${data.analystName} — ${data.workPattern}`);
      refetch();
      refetchHistory();
      setShowAssignForm(false);
      setFormNotes("");
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteEntry = trpc.analystSchedule.deleteEntry.useMutation({
    onSuccess: () => { toast.success("Schedule entry removed"); refetch(); refetchHistory(); },
    onError: (e) => toast.error(e.message),
  });

  const filtered = useMemo(() => {
    if (!analysts) return [];
    const q = search.toLowerCase();
    return analysts.filter(a =>
      (a.name ?? "").toLowerCase().includes(q) ||
      (a.email ?? "").toLowerCase().includes(q)
    );
  }, [analysts, search]);

  const selected = analysts?.find(a => a.id === selectedUserId) ?? null;

  const patternLabel = (p: string) =>
    options?.workPatterns.find(x => x.value === p)?.label ?? p;
  const shiftLabel = (s: string) =>
    options?.shiftTimes.find(x => x.value === s)?.label ?? s;

  return (
    <div className="min-h-screen p-6" style={{ background: "var(--background)", color: "var(--foreground)" }}>
      {/* Header */}
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2" style={{ color: "var(--foreground)" }}>
            <CalendarDays className="w-6 h-6" style={{ color: "#60a5fa" }} />
            Analyst Schedule Manager
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--muted-foreground)" }}>
            Assign working-week patterns and shift times to each analyst.
          </p>
        </div>
        {canEdit && (
          <Button
            size="sm"
            className="text-xs h-8"
            style={{ background: "rgba(52,211,153,0.12)", color: "#34d399", border: "1px solid rgba(52,211,153,0.3)" }}
            onClick={() => { setShowBulkImport(v => !v); setImportResults(null); }}
          >
            <Upload className="w-3.5 h-3.5 mr-1" />
            {showBulkImport ? "Close Import" : "Bulk Import CSV"}
          </Button>
        )}
      </div>

      {/* Coverage threshold banner */}
      {coverage && (
        <div className="mb-5 rounded-xl p-4" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold flex items-center gap-2" style={{ color: "var(--muted-foreground)" }}>
              <Clock className="w-3.5 h-3.5" /> Weekly Coverage Overview
            </h3>
            <div className="flex items-center gap-2">
              {editingThreshold && canEdit ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px]" style={{ color: "var(--muted-foreground)" }}>Min analysts/day:</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    className="w-14 px-2 py-0.5 rounded text-xs text-center"
                    style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(96,165,250,0.4)", color: "var(--foreground)" }}
                    value={thresholdInput}
                    onChange={e => setThresholdInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === "Enter") setThreshold.mutate({ threshold: parseInt(thresholdInput, 10) });
                      if (e.key === "Escape") setEditingThreshold(false);
                    }}
                    autoFocus
                  />
                  <Button
                    size="sm"
                    className="h-6 px-2 text-[10px]"
                    style={{ background: "#2563eb", color: "#fff" }}
                    disabled={setThreshold.isPending}
                    onClick={() => setThreshold.mutate({ threshold: parseInt(thresholdInput, 10) })}
                  >
                    {setThreshold.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : "Save"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-[10px]"
                    style={{ color: "var(--muted-foreground)" }}
                    onClick={() => setEditingThreshold(false)}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <button
                  className="flex items-center gap-1.5 text-[10px] px-2 py-0.5 rounded transition-all"
                  style={{ background: "rgba(96,165,250,0.1)", color: "#60a5fa", border: "1px solid rgba(96,165,250,0.2)" }}
                  onClick={() => { if (canEdit) { setThresholdInput(String(threshold)); setEditingThreshold(true); } }}
                  title={canEdit ? "Click to edit threshold" : undefined}
                >
                  <span>Min {threshold} analyst{threshold !== 1 ? "s" : ""}/day</span>
                  {canEdit && <Edit3 className="w-2.5 h-2.5" />}
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-1.5">
            {coverage.map(day => {
              const below = day.count < threshold;
              return (
                <div
                  key={day.day}
                  className="rounded-lg p-2 text-center"
                  style={{
                    background: below ? "rgba(239,68,68,0.08)" : "rgba(52,211,153,0.06)",
                    border: `1px solid ${below ? "rgba(239,68,68,0.3)" : "rgba(52,211,153,0.2)"}`,
                  }}
                >
                  <p className="text-[10px] font-semibold" style={{ color: below ? "#f87171" : "#34d399" }}>{day.day}</p>
                  <p className="text-lg font-bold mt-0.5" style={{ color: below ? "#f87171" : "#e2e8f0" }}>{day.count}</p>
                  {below && <AlertTriangle className="w-3 h-3 mx-auto mt-0.5" style={{ color: "#f87171" }} />}
                </div>
              );
            })}
          </div>
          {coverage.some(d => d.count < threshold) && (
            <div className="mt-3 flex items-center gap-2 text-xs" style={{ color: "#f87171" }}>
              <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Days in red fall below the minimum coverage threshold of {threshold} analyst{threshold !== 1 ? "s" : ""}.</span>
            </div>
          )}
        </div>
      )}

      {/* Bulk Import Panel */}
      {showBulkImport && canEdit && (
        <div className="mb-5 rounded-xl p-5" style={{ background: "rgba(52,211,153,0.04)", border: "1px solid rgba(52,211,153,0.2)" }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold flex items-center gap-2" style={{ color: "#34d399" }}>
              <Upload className="w-4 h-4" /> Bulk Schedule Import
            </h3>
            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" style={{ color: "var(--muted-foreground)" }} onClick={downloadTemplate} title="Download CSV template">
              <Download className="w-3.5 h-3.5" />
            </Button>
          </div>
          <p className="text-xs mb-3" style={{ color: "var(--muted-foreground)" }}>
            Upload a CSV with columns: <code className="px-1 py-0.5 rounded text-[10px]" style={{ background: "rgba(255,255,255,0.06)" }}>analystEmail, workPattern, shiftTime, effectiveFrom, notes</code>.
            Valid patterns: <code className="text-[10px]">mon_fri_5x8, wed_sat_4x10, sun_wed_4x10, split_a, split_b</code>.
            Valid shifts: <code className="text-[10px]">am_7_5, am_6_4, pm_12_10, pm_1_11</code>.
          </p>
          <div className="flex gap-3 mb-4">
            <Button size="sm" className="text-xs h-8" style={{ background: "rgba(255,255,255,0.06)", color: "var(--muted-foreground)", border: "1px solid rgba(255,255,255,0.1)" }} onClick={downloadTemplate}>
              <Download className="w-3.5 h-3.5 mr-1" /> Download Template
            </Button>
            <Button size="sm" className="text-xs h-8" style={{ background: "rgba(52,211,153,0.12)", color: "#34d399", border: "1px solid rgba(52,211,153,0.3)" }} onClick={() => fileInputRef.current?.click()}>
              <FileText className="w-3.5 h-3.5 mr-1" /> Choose CSV File
            </Button>
            <input ref={fileInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleFileUpload} />
          </div>
          <textarea
            className="w-full rounded-lg px-3 py-2 text-xs font-mono resize-none"
            style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--foreground)", minHeight: 80 }}
            placeholder={`Or paste CSV here:\n${CSV_TEMPLATE_HEADER}\n${CSV_TEMPLATE_EXAMPLE}`}
            value={csvText}
            onChange={e => { setCsvText(e.target.value); setCsvParsed(parseCsv(e.target.value)); setImportResults(null); }}
          />
          {csvParsed && (
            <div className="mt-3 space-y-2">
              {csvParsed.errors.length > 0 && (
                <div className="rounded-lg p-3" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)" }}>
                  <p className="text-xs font-semibold mb-1" style={{ color: "#f87171" }}>Parse errors ({csvParsed.errors.length})</p>
                  {csvParsed.errors.map((e, i) => <p key={i} className="text-[10px]" style={{ color: "#fca5a5" }}>{e}</p>)}
                </div>
              )}
              {csvParsed.rows.length > 0 && (
                <div className="rounded-lg p-3" style={{ background: "rgba(52,211,153,0.06)", border: "1px solid rgba(52,211,153,0.2)" }}>
                  <p className="text-xs font-semibold mb-2" style={{ color: "#34d399" }}>{csvParsed.rows.length} valid row{csvParsed.rows.length !== 1 ? "s" : ""} ready to import</p>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {csvParsed.rows.map((r, i) => (
                      <div key={i} className="flex items-center gap-2 text-[10px]" style={{ color: "var(--muted-foreground)" }}>
                        <span className="font-medium" style={{ color: "var(--foreground)" }}>{r.analystEmail}</span>
                        <span>→</span><span>{r.workPattern}</span>
                        <span>·</span><span>{r.shiftTime}</span>
                        <span>·</span><span>{r.effectiveFrom}</span>
                      </div>
                    ))}
                  </div>
                  <Button
                    className="mt-3 text-xs h-8"
                    style={{ background: "#059669", color: "#fff" }}
                    disabled={bulkImport.isPending}
                    onClick={() => bulkImport.mutate({ rows: csvParsed.rows as any })}
                  >
                    {bulkImport.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <CheckCircle className="w-3.5 h-3.5 mr-1" />}
                    Import {csvParsed.rows.length} Schedule{csvParsed.rows.length !== 1 ? "s" : ""}
                  </Button>
                </div>
              )}
            </div>
          )}
          {importResults && (
            <div className="mt-3 rounded-lg p-3" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <p className="text-xs font-semibold mb-2" style={{ color: "var(--muted-foreground)" }}>Import Results</p>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {importResults.map((r, i) => (
                  <div key={i} className="flex items-center gap-2 text-[10px]">
                    {r.success ? <CheckCircle className="w-3 h-3 flex-shrink-0" style={{ color: "#34d399" }} /> : <X className="w-3 h-3 flex-shrink-0" style={{ color: "#f87171" }} />}
                    <span style={{ color: r.success ? "#e2e8f0" : "#fca5a5" }}>{r.email}</span>
                    <span style={{ color: "var(--muted-foreground)" }}>—</span>
                    <span style={{ color: r.success ? "#34d399" : "#f87171" }}>{r.message}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* ── Left: Analyst List ── */}
        <div className="lg:col-span-1 space-y-3">
          <div className="rounded-xl p-4" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold flex items-center gap-2" style={{ color: "var(--foreground)" }}>
                <Users className="w-4 h-4" style={{ color: "#60a5fa" }} />
                Analysts
                {analysts && (
                  <Badge className="ml-1 text-xs" style={{ background: "rgba(96,165,250,0.15)", color: "#60a5fa", border: "1px solid rgba(96,165,250,0.3)" }}>
                    {analysts.length}
                  </Badge>
                )}
              </h2>
            </div>
            {/* Search */}
            <div className="relative mb-3">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: "var(--muted-foreground)" }} />
              <input
                className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--foreground)" }}
                placeholder="Search analysts…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            {/* List */}
            {!analysts ? (
              <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin" style={{ color: "#60a5fa" }} /></div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-6 text-xs" style={{ color: "var(--muted-foreground)" }}>No analysts found</div>
            ) : (
              <div className="space-y-1.5 max-h-[480px] overflow-y-auto pr-1">
                {filtered.map(a => {
                  const cs = a.currentSchedule;
                  const isSelected = selectedUserId === a.id;
                  const colors = cs ? (SHIFT_COLORS[cs.shiftTime] ?? SHIFT_COLORS["am_7_5"]) : null;
                  return (
                    <button
                      key={a.id}
                      className="w-full text-left rounded-lg px-3 py-2.5 transition-all"
                      style={{
                        background: isSelected ? "rgba(96,165,250,0.1)" : "rgba(255,255,255,0.02)",
                        border: `1px solid ${isSelected ? "rgba(96,165,250,0.4)" : "rgba(255,255,255,0.06)"}`,
                      }}
                      onClick={() => {
                        setSelectedUserId(a.id);
                        setShowAssignForm(false);
                        setShowHistory(false);
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium" style={{ color: "var(--foreground)" }}>{a.name ?? a.email ?? `User ${a.id}`}</span>
                        {cs ? (
                          <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: colors!.bg, color: colors!.text, border: `1px solid ${colors!.border}` }}>
                            {shiftLabel(cs.shiftTime).split("—")[0].trim()}
                          </span>
                        ) : (
                          <span className="text-[10px]" style={{ color: "#475569" }}>No schedule</span>
                        )}
                      </div>
                      {cs && (
                        <p className="text-[10px] mt-0.5" style={{ color: "var(--muted-foreground)" }}>{patternLabel(cs.workPattern)}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Coverage Summary mini-card */}
          {coverage && (
            <div className="rounded-xl p-4" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <h3 className="text-xs font-semibold mb-3 flex items-center gap-1.5" style={{ color: "var(--muted-foreground)" }}>
                <Calendar className="w-3.5 h-3.5" /> Weekly Coverage
              </h3>
              <div className="flex gap-1">
                {coverage.map(d => (
                  <div key={d.day} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[9px]" style={{ color: "var(--muted-foreground)" }}>{d.day}</span>
                    <div
                      className="w-full rounded text-center text-[10px] font-bold py-1"
                      style={{
                        background: d.count > 0 ? "rgba(96,165,250,0.12)" : "rgba(255,255,255,0.02)",
                        border: `1px solid ${d.count > 0 ? "rgba(96,165,250,0.25)" : "rgba(255,255,255,0.05)"}`,
                        color: d.count > 0 ? "#60a5fa" : "#334155",
                      }}
                    >
                      {d.count || "—"}
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[10px] mt-2" style={{ color: "#475569" }}>Analysts scheduled per day</p>
            </div>
          )}
        </div>

        {/* ── Right: Detail Panel ── */}
        <div className="lg:col-span-2 space-y-4">
          {!selected ? (
            <div className="rounded-xl p-10 flex flex-col items-center justify-center" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
              <CalendarDays className="w-10 h-10 mb-3 opacity-20" />
              <p className="text-sm" style={{ color: "var(--muted-foreground)" }}>Select an analyst to view or assign their schedule</p>
            </div>
          ) : (
            <>
              {/* Analyst header */}
              <div className="rounded-xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-base font-semibold" style={{ color: "var(--foreground)" }}>
                      {selected.name ?? selected.email ?? `User ${selected.id}`}
                    </h2>
                    {selected.email && <p className="text-xs mt-0.5" style={{ color: "var(--muted-foreground)" }}>{selected.email}</p>}
                  </div>
                  {canEdit && (
                    <Button
                      size="sm"
                      className="text-xs h-8"
                      style={{ background: "rgba(96,165,250,0.15)", color: "#60a5fa", border: "1px solid rgba(96,165,250,0.3)" }}
                      onClick={() => { setShowAssignForm(v => !v); setShowHistory(false); }}
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" />
                      {showAssignForm ? "Cancel" : "Assign Schedule"}
                    </Button>
                  )}
                </div>

                {/* Current schedule card */}
                {selected.currentSchedule ? (() => {
                  const cs = selected.currentSchedule!;
                  const colors = SHIFT_COLORS[cs.shiftTime] ?? SHIFT_COLORS["am_7_5"];
                  return (
                    <div className="mt-4 rounded-lg p-4" style={{ background: "rgba(255,255,255,0.03)", border: `1px solid ${colors.border}` }}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: colors.text }}>
                          <CheckCircle className="w-3.5 h-3.5" /> Current Schedule
                        </span>
                        <span className="text-[10px]" style={{ color: "#475569" }}>
                          Effective {cs.effectiveFrom}
                        </span>
                      </div>
                      <p className="text-sm font-medium mt-1" style={{ color: "var(--foreground)" }}>{patternLabel(cs.workPattern)}</p>
                      <p className="text-xs mt-0.5" style={{ color: colors.text }}>{shiftLabel(cs.shiftTime)}</p>
                      {cs.notes && <p className="text-xs mt-1.5 italic" style={{ color: "var(--muted-foreground)" }}>{cs.notes}</p>}
                      <WeekPreview pattern={cs.workPattern} shift={cs.shiftTime} />
                    </div>
                  );
                })() : (
                  <div className="mt-4 rounded-lg p-4 flex items-center gap-2" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
                    <Info className="w-4 h-4" style={{ color: "#475569" }} />
                    <span className="text-xs" style={{ color: "var(--muted-foreground)" }}>No schedule assigned yet.</span>
                  </div>
                )}
              </div>

              {/* Assign form */}
              {showAssignForm && canEdit && (
                <div className="rounded-xl p-5 space-y-4" style={{ background: "rgba(96,165,250,0.05)", border: "1px solid rgba(96,165,250,0.2)" }}>
                  <h3 className="text-sm font-semibold flex items-center gap-2" style={{ color: "#60a5fa" }}>
                    <Edit3 className="w-4 h-4" /> Assign New Schedule
                  </h3>

                  {/* Conflict detection */}
                  {conflictChecking && (
                    <div className="flex items-center gap-2 text-xs" style={{ color: "var(--muted-foreground)" }}>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Checking for PTO conflicts…
                    </div>
                  )}
                  {!conflictChecking && conflicts.length > 0 && (
                    <div className="rounded-lg p-3" style={{ background: "rgba(251,146,60,0.08)", border: "1px solid rgba(251,146,60,0.3)" }}>
                      <p className="text-xs font-semibold flex items-center gap-1.5 mb-1.5" style={{ color: "#fb923c" }}>
                        <AlertTriangle className="w-3.5 h-3.5" /> {conflicts.length} PTO Conflict{conflicts.length !== 1 ? "s" : ""} Detected
                      </p>
                      {conflicts.map((c, i) => <p key={i} className="text-[10px] mt-0.5" style={{ color: "#fdba74" }}>{c}</p>)}
                      {suggestedDate ? (
                        <div className="mt-2.5 flex items-center gap-2 flex-wrap">
                          <span className="text-[10px]" style={{ color: "var(--muted-foreground)" }}>
                            Suggested conflict-free start:
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded" style={{ background: "rgba(52,211,153,0.12)", color: "#34d399", border: "1px solid rgba(52,211,153,0.3)" }}>
                            {suggestedDate}
                          </span>
                          <button
                            type="button"
                            className="text-[10px] px-2 py-0.5 rounded font-medium"
                            style={{ background: "rgba(52,211,153,0.15)", color: "#34d399", border: "1px solid rgba(52,211,153,0.3)" }}
                            onClick={() => setFormDate(suggestedDate!)}
                          >
                            Apply
                          </button>
                        </div>
                      ) : (
                        <p className="text-[10px] mt-2" style={{ color: "var(--muted-foreground)" }}>You can still save — conflicts are advisory only.</p>
                      )}
                    </div>
                  )}
                  {!conflictChecking && conflicts.length === 0 && showAssignForm && (
                    <div className="flex items-center gap-1.5 text-[10px]" style={{ color: "#34d399" }}>
                      <CheckCircle className="w-3 h-3" /> No PTO conflicts in the next 60 days
                    </div>
                  )}

                  {/* Work Pattern */}
                  <div>
                    <label className="text-xs font-medium block mb-2" style={{ color: "var(--muted-foreground)" }}>Work Pattern</label>
                    <div className="grid grid-cols-1 gap-2">
                      {options?.workPatterns.map(p => (
                        <button
                          key={p.value}
                          className="text-left rounded-lg px-3 py-2.5 transition-all"
                          style={{
                            background: formPattern === p.value ? "rgba(96,165,250,0.12)" : "rgba(255,255,255,0.02)",
                            border: `1px solid ${formPattern === p.value ? "rgba(96,165,250,0.4)" : "rgba(255,255,255,0.07)"}`,
                          }}
                          onClick={() => setFormPattern(p.value)}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium" style={{ color: formPattern === p.value ? "#60a5fa" : "#e2e8f0" }}>{p.label}</span>
                            <span className="text-[10px]" style={{ color: "var(--muted-foreground)" }}>
                              {p.days.map(d => DAY_NAMES[d]).join(" · ")}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Shift Time */}
                  <div>
                    <label className="text-xs font-medium block mb-2" style={{ color: "var(--muted-foreground)" }}>Shift Time</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {options?.shiftTimes.map(s => {
                        const colors = SHIFT_COLORS[s.value];
                        return (
                          <button
                            key={s.value}
                            className="text-left rounded-lg px-3 py-2.5 transition-all"
                            style={{
                              background: formShift === s.value ? colors.bg : "rgba(255,255,255,0.02)",
                              border: `1px solid ${formShift === s.value ? colors.border : "rgba(255,255,255,0.07)"}`,
                            }}
                            onClick={() => setFormShift(s.value)}
                          >
                            <span className="text-xs font-medium block" style={{ color: formShift === s.value ? colors.text : "#e2e8f0" }}>
                              {s.label.split("—")[0].trim()}
                            </span>
                            <span className="text-[10px]" style={{ color: "var(--muted-foreground)" }}>
                              {s.hours.start.toString().padStart(2,"0")}:00 – {s.hours.end.toString().padStart(2,"0")}:00
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Live preview */}
                  <div>
                    <label className="text-xs font-medium block mb-1" style={{ color: "var(--muted-foreground)" }}>Preview</label>
                    <WeekPreview pattern={formPattern} shift={formShift} />
                  </div>

                  {/* Effective from */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium block mb-1" style={{ color: "var(--muted-foreground)" }}>Effective From</label>
                      <input
                        type="date"
                        className="w-full px-3 py-1.5 rounded-lg text-xs"
                        style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--foreground)" }}
                        value={formDate}
                        onChange={e => setFormDate(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium block mb-1" style={{ color: "var(--muted-foreground)" }}>Notes (optional)</label>
                      <input
                        className="w-full px-3 py-1.5 rounded-lg text-xs"
                        style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--foreground)" }}
                        placeholder="e.g. covering holiday period"
                        value={formNotes}
                        onChange={e => setFormNotes(e.target.value)}
                      />
                    </div>
                  </div>

                  <Button
                    className="w-full text-sm h-9"
                    style={{ background: "#2563eb", color: "#fff" }}
                    disabled={setSchedule.isPending}
                    onClick={() => setSchedule.mutate({
                      userId: selectedUserId!,
                      workPattern: formPattern as any,
                      shiftTime: formShift as any,
                      effectiveFrom: formDate,
                      notes: formNotes || undefined,
                    })}
                  >
                    {setSchedule.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle className="w-4 h-4 mr-2" />}
                    Save Schedule
                  </Button>
                </div>
              )}

              {/* History toggle */}
              <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.07)" }}>
                <button
                  className="w-full flex items-center justify-between px-5 py-3"
                  style={{ background: "rgba(255,255,255,0.02)" }}
                  onClick={() => setShowHistory(v => !v)}
                >
                  <span className="text-xs font-semibold flex items-center gap-2" style={{ color: "var(--muted-foreground)" }}>
                    <History className="w-3.5 h-3.5" /> Schedule History
                  </span>
                  {showHistory ? <ChevronUp className="w-4 h-4" style={{ color: "#475569" }} /> : <ChevronDown className="w-4 h-4" style={{ color: "#475569" }} />}
                </button>
                {showHistory && (
                  <div className="px-5 pb-4 pt-2 space-y-2">
                    {!history ? (
                      <div className="flex justify-center py-4"><Loader2 className="w-4 h-4 animate-spin" style={{ color: "#60a5fa" }} /></div>
                    ) : history.length === 0 ? (
                      <p className="text-xs text-center py-4" style={{ color: "#475569" }}>No history yet.</p>
                    ) : (
                      history.map(h => {
                        const colors = SHIFT_COLORS[h.shiftTime] ?? SHIFT_COLORS["am_7_5"];
                        return (
                          <div key={h.id} className="flex items-center justify-between rounded-lg px-3 py-2" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)" }}>
                            <div>
                              <p className="text-xs font-medium" style={{ color: "var(--foreground)" }}>{patternLabel(h.workPattern)}</p>
                              <p className="text-[10px] mt-0.5" style={{ color: colors.text }}>{shiftLabel(h.shiftTime)}</p>
                              <p className="text-[10px]" style={{ color: "#475569" }}>Effective {h.effectiveFrom}</p>
                              {h.notes && <p className="text-[10px] italic" style={{ color: "#475569" }}>{h.notes}</p>}
                            </div>
                            {role === "admin" && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 w-7 p-0"
                                style={{ color: "#f87171" }}
                                onClick={() => deleteEntry.mutate({ id: h.id })}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
