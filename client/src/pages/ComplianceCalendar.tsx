import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Link } from "wouter";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Shield,
  AlertTriangle,
  CheckCircle2,
  Mail,
  ArrowLeft,
  X,
  Download,
  Link2,
  Copy,
  Check,
  MessageSquare,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const EVENT_COLORS: Record<string, { bg: string; text: string; border: string; dot: string; label: string }> = {
  dpia_review:      { bg: "bg-blue-50",   text: "text-blue-700",   border: "border-blue-200",  dot: "bg-blue-500",    label: "DPIA Review" },
  sla_deadline:     { bg: "bg-red-50",    text: "text-red-700",    border: "border-red-200",   dot: "bg-red-500",     label: "SLA Deadline" },
  integrity_check:  { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", dot: "bg-emerald-500", label: "Integrity Check" },
  digest_scheduled: { bg: "bg-amber-50",  text: "text-amber-700",  border: "border-amber-200", dot: "bg-amber-500",   label: "Digest Scheduled" },
};

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function ComplianceCalendar() {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<any | null>(null);
  const [filterType, setFilterType] = useState<string | null>(null);

  const { data, isLoading } = trpc.aiTimeline.getComplianceCalendarEvents.useQuery({ year, month });

  const prevMonth = () => {
    if (month === 1) { setYear(y => y - 1); setMonth(12); }
    else setMonth(m => m - 1);
    setSelectedDate(null);
    setSelectedEvent(null);
  };

  const nextMonth = () => {
    if (month === 12) { setYear(y => y + 1); setMonth(1); }
    else setMonth(m => m + 1);
    setSelectedDate(null);
    setSelectedEvent(null);
  };

  const goToday = () => {
    setYear(today.getFullYear());
    setMonth(today.getMonth() + 1);
    setSelectedDate(null);
    setSelectedEvent(null);
  };

  // Build calendar grid
  const calendarDays = useMemo(() => {
    const firstDay = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const prevMonthDays = new Date(year, month - 1, 0).getDate();

    const days: Array<{ date: string; day: number; isCurrentMonth: boolean; isToday: boolean }> = [];

    // Previous month trailing days
    for (let i = firstDay - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const m = month === 1 ? 12 : month - 1;
      const y = month === 1 ? year - 1 : year;
      days.push({ date: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, day: d, isCurrentMonth: false, isToday: false });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const isToday = year === today.getFullYear() && month === today.getMonth() + 1 && d === today.getDate();
      days.push({ date: dateStr, day: d, isCurrentMonth: true, isToday });
    }

    // Next month leading days
    const remaining = 42 - days.length;
    for (let d = 1; d <= remaining; d++) {
      const m = month === 12 ? 1 : month + 1;
      const y = month === 12 ? year + 1 : year;
      days.push({ date: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, day: d, isCurrentMonth: false, isToday: false });
    }

    return days;
  }, [year, month]);

  const filteredEvents = useMemo(() => {
    if (!data?.events) return [];
    if (!filterType) return data.events;
    return data.events.filter(e => e.type === filterType);
  }, [data?.events, filterType]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, typeof filteredEvents> = {};
    for (const e of filteredEvents) {
      if (!map[e.date]) map[e.date] = [];
      map[e.date].push(e);
    }
    return map;
  }, [filteredEvents]);

  const selectedDateEvents = selectedDate ? (eventsByDate[selectedDate] || []) : [];

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Header */}
      <div className="border-b border-slate-800 bg-slate-900/50 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/compliance-audit-log">
              <button className="text-slate-400 hover:text-white transition-colors">
                <ArrowLeft className="w-5 h-5" />
              </button>
            </Link>
            <CalendarIcon className="w-6 h-6 text-indigo-400" />
            <div>
              <h1 className="text-xl font-semibold">Compliance Calendar</h1>
              <p className="text-sm text-slate-400">Monthly view of DPIA reviews, SLA deadlines, and scheduled checks</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (!data?.events?.length) return;
                // Call the iCal export endpoint
                fetch(`/api/trpc/aiTimeline.exportComplianceIcal?input=${encodeURIComponent(JSON.stringify({ json: { year, month } }))}`)
                  .then(res => res.json())
                  .then((result: any) => {
                    const icalContent = result?.result?.data?.json?.icalContent;
                    if (!icalContent) return;
                    const blob = new Blob([icalContent], { type: "text/calendar;charset=utf-8" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `compliance-calendar-${year}-${String(month).padStart(2, "0")}.ics`;
                    a.click();
                    URL.revokeObjectURL(url);
                  })
                  .catch(console.error);
              }}
              className="text-xs border-slate-700 text-slate-300 hover:bg-slate-800"
              disabled={!data?.events?.length}
            >
              <Download className="w-3.5 h-3.5 mr-1" />
              Export .ics
            </Button>
            <SubscribeButton />
            <Button variant="outline" size="sm" onClick={goToday} className="text-xs border-slate-700 text-slate-300 hover:bg-slate-800">
              Today
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6">
        {/* Month Navigation */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <button onClick={prevMonth} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2 className="text-2xl font-bold text-white min-w-[220px] text-center">
              {MONTH_NAMES[month - 1]} {year}
            </h2>
            <button onClick={nextMonth} className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors">
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Summary Stats */}
          {data?.summary && (
            <div className="flex items-center gap-3 text-xs">
              <span className="px-2 py-1 rounded bg-slate-800 text-slate-300">{data.summary.total} events</span>
              {Object.entries(data.summary.byType).map(([type, count]) => (
                <button
                  key={type}
                  onClick={() => setFilterType(filterType === type ? null : type)}
                  className={`flex items-center gap-1.5 px-2 py-1 rounded transition-colors ${
                    filterType === type ? "bg-indigo-600 text-white" : "bg-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${EVENT_COLORS[type]?.dot || "bg-gray-400"}`} />
                  {EVENT_COLORS[type]?.label || type}: {count as number}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 mb-4 text-xs text-slate-400">
          {Object.entries(EVENT_COLORS).map(([type, colors]) => (
            <div key={type} className="flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-full ${colors.dot}`} />
              <span>{colors.label}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Calendar Grid */}
          <div className="lg:col-span-3">
            {isLoading ? (
              <div className="bg-slate-900/50 rounded-xl border border-slate-800 overflow-hidden">
                {/* Skeleton day headers */}
                <div className="grid grid-cols-7 border-b border-slate-800">
                  {DAY_NAMES.map(d => (
                    <div key={d} className="text-center text-xs font-medium text-slate-500 py-2 uppercase tracking-wider">{d}</div>
                  ))}
                </div>
                {/* Skeleton cells */}
                <div className="grid grid-cols-7">
                  {[...Array(42)].map((_, i) => (
                    <div key={i} className="min-h-[80px] border-b border-r border-slate-800/50 p-2 animate-pulse">
                      <div className="h-3 bg-slate-800 rounded w-6 mb-2" />
                      {i % 5 === 0 && <div className="h-2 bg-slate-800/50 rounded w-16 mb-1" />}
                      {i % 7 === 2 && <div className="h-2 bg-slate-800/50 rounded w-12" />}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-slate-900/50 rounded-xl border border-slate-800 overflow-hidden">
                {/* Day headers */}
                <div className="grid grid-cols-7 border-b border-slate-800">
                  {DAY_NAMES.map(d => (
                    <div key={d} className="text-center text-xs font-medium text-slate-500 py-2 uppercase tracking-wider">{d}</div>
                  ))}
                </div>

                {/* Day cells */}
                <div className="grid grid-cols-7">
                  {calendarDays.map((day, idx) => {
                    const dayEvents = eventsByDate[day.date] || [];
                    const isSelected = selectedDate === day.date;
                    return (
                      <button
                        key={idx}
                        onClick={() => { setSelectedDate(day.date); setSelectedEvent(null); }}
                        className={`min-h-[100px] p-1.5 border-b border-r border-slate-800/50 text-left transition-colors relative
                          ${!day.isCurrentMonth ? "opacity-30" : ""}
                          ${isSelected ? "bg-indigo-950/50 ring-1 ring-indigo-500" : "hover:bg-slate-800/50"}
                        `}
                      >
                        <span className={`text-xs font-medium inline-flex items-center justify-center w-6 h-6 rounded-full
                          ${day.isToday ? "bg-indigo-500 text-white" : "text-slate-400"}
                        `}>
                          {day.day}
                        </span>
                        <div className="mt-0.5 space-y-0.5">
                          {dayEvents.slice(0, 3).map((e, i) => {
                            const colors = EVENT_COLORS[e.type] || EVENT_COLORS.integrity_check;
                            return (
                              <div
                                key={i}
                                className={`text-[10px] px-1 py-0.5 rounded truncate ${colors.bg} ${colors.text} border ${colors.border}`}
                                title={e.title}
                              >
                                {e.title.length > 18 ? e.title.slice(0, 18) + "..." : e.title}
                              </div>
                            );
                          })}
                          {dayEvents.length > 3 && (
                            <div className="text-[10px] text-slate-500 px-1">+{dayEvents.length - 3} more</div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Event Detail Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-slate-900/50 rounded-xl border border-slate-800 p-4 sticky top-6">
              {selectedDate ? (
                <>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-sm text-white">
                      {new Date(selectedDate + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
                    </h3>
                    <button onClick={() => { setSelectedDate(null); setSelectedEvent(null); }} className="text-slate-500 hover:text-white">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {selectedDateEvents.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">No events on this date</p>
                  ) : (
                    <div className="space-y-2 max-h-[500px] overflow-y-auto">
                      {selectedDateEvents.map((e, i) => {
                        const colors = EVENT_COLORS[e.type] || EVENT_COLORS.integrity_check;
                        const isExpanded = selectedEvent?.id === e.id;
                        return (
                          <button
                            key={i}
                            onClick={() => setSelectedEvent(isExpanded ? null : e)}
                            className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                              isExpanded ? "bg-slate-800 border-indigo-500" : `${colors.bg} ${colors.border} hover:opacity-90`
                            }`}
                          >
                            <div className="flex items-start gap-2">
                              <span className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${colors.dot}`} />
                              <div className="flex-1 min-w-0">
                                <p className={`text-xs font-medium truncate ${isExpanded ? "text-white" : colors.text}`}>{e.title}</p>
                                <p className={`text-[10px] mt-0.5 ${isExpanded ? "text-slate-400" : "text-slate-500"}`}>{colors.label}</p>
                                {isExpanded && (
                                  <div className="mt-2 space-y-1.5">
                                    <p className="text-[11px] text-slate-300">{e.description}</p>
                                    <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                                      <span className={`px-1.5 py-0.5 rounded ${
                                        e.severity === "critical" ? "bg-red-900/50 text-red-400" :
                                        e.severity === "high" ? "bg-orange-900/50 text-orange-400" :
                                        e.severity === "medium" ? "bg-yellow-900/50 text-yellow-400" :
                                        "bg-slate-800 text-slate-400"
                                      }`}>
                                        {e.severity}
                                      </span>
                                    </div>
                                    {e.link && (
                                      <Link href={e.link}>
                                        <span className="text-[10px] text-indigo-400 hover:text-indigo-300 cursor-pointer">
                                          View details →
                                        </span>
                                      </Link>
                                    )}
                                    <CalendarNoteEditor eventId={`${e.type}-${e.date}-${i}`} eventTitle={e.title} />
                                  </div>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center py-8">
                  <CalendarIcon className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-xs text-slate-500">Select a date to view events</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function CalendarNoteEditor({ eventId, eventTitle }: { eventId: string; eventTitle: string }) {
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const noteQuery = trpc.aiTimeline.listCalendarNotes.useQuery({ year: new Date().getFullYear(), month: new Date().getMonth() + 1 });
  const saveNote = trpc.aiTimeline.saveCalendarNote.useMutation({
    onSuccess: () => { toast.success("Note saved"); noteQuery.refetch(); setEditing(false); },
    onError: (e: any) => toast.error(e.message),
  });

  const existingNote = (noteQuery.data as any[])?.find((n: any) => n.noteDate === eventId)?.content;

  return (
    <div className="mt-2 pt-2 border-t border-slate-700/50" role="button" tabIndex={0} onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center gap-1.5 mb-1">
        <MessageSquare size={10} className="text-slate-500" />
        <span className="text-[10px] text-slate-500 font-medium">Notes</span>
        {!editing && (
          <button
            onClick={(e) => { e.stopPropagation(); setNote(existingNote || ""); setEditing(true); }}
            className="text-[10px] text-indigo-400 hover:text-indigo-300 ml-auto"
          >
            {existingNote ? "Edit" : "Add note"}
          </button>
        )}
      </div>
      {editing ? (
        <div role="button" tabIndex={0} onClick={(e) => e.stopPropagation()}>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full h-16 bg-slate-800 border border-slate-700 rounded p-1.5 text-[11px] text-slate-300 resize-y"
            placeholder="Add a note about this event..."
            autoFocus
          />
          <div className="flex gap-1.5 mt-1">
            <button
              onClick={(e) => { e.stopPropagation(); saveNote.mutate({ noteDate: eventId, content: note }); }}
              disabled={saveNote.isPending}
              className="px-2 py-0.5 rounded text-[10px] bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {saveNote.isPending ? "Saving..." : "Save"}
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); setEditing(false); }}
              className="px-2 py-0.5 rounded text-[10px] bg-slate-700 text-slate-300 hover:bg-slate-600"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : existingNote ? (
        <p className="text-[10px] text-slate-400 whitespace-pre-wrap">{existingNote}</p>
      ) : null}
    </div>
  );
}

function SubscribeButton() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [months, setMonths] = useState(3);
  const [types, setTypes] = useState<string[]>([]);

  const baseUrl = `${window.location.origin}/api/compliance-calendar.ics`;
  const params = new URLSearchParams();
  if (months !== 3) params.set("months", String(months));
  if (types.length > 0) params.set("types", types.join(","));
  const feedUrl = params.toString() ? `${baseUrl}?${params.toString()}` : baseUrl;

  const handleCopy = () => {
    navigator.clipboard.writeText(feedUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const toggleType = (t: string) => {
    setTypes(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]);
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="text-xs border-slate-700 text-slate-300 hover:bg-slate-800"
      >
        <Link2 className="w-3.5 h-3.5 mr-1" />
        Subscribe
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" role="button" tabIndex={0} onClick={() => setOpen(false)}>
          <div className="bg-slate-900 border border-slate-700 rounded-lg w-full max-w-lg p-6 shadow-xl" role="button" tabIndex={0} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <Link2 className="w-5 h-5 text-indigo-400" />
                Subscribe to Calendar Feed
              </h3>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-400 mb-4">
              Add this URL to Outlook, Google Calendar, or Apple Calendar to automatically receive compliance events.
              The feed updates in real-time.
            </p>

            {/* Options */}
            <div className="space-y-3 mb-4">
              <div>
                <label className="text-xs text-slate-500 uppercase tracking-wider mb-1 block">Lookahead Period</label>
                <select
                  value={months}
                  onChange={(e) => setMonths(Number(e.target.value))}
                  className="bg-slate-800 border border-slate-700 rounded px-3 py-1.5 text-sm text-slate-300 w-full"
                >
                  <option value={1}>1 month</option>
                  <option value={3}>3 months (default)</option>
                  <option value={6}>6 months</option>
                  <option value={12}>12 months</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500 uppercase tracking-wider mb-1 block">Event Types (leave empty for all)</label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: "dpia", label: "DPIA Reviews", color: "bg-blue-500" },
                    { key: "sla", label: "SLA Deadlines", color: "bg-red-500" },
                    { key: "integrity", label: "Integrity Checks", color: "bg-emerald-500" },
                  ].map(({ key, label, color }) => (
                    <button
                      key={key}
                      onClick={() => toggleType(key)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs transition-colors ${
                        types.includes(key)
                          ? `${color} text-white`
                          : "bg-slate-800 text-slate-400 hover:bg-slate-700"
                      }`}
                    >
                      <div className={`w-2 h-2 rounded-full ${types.includes(key) ? "bg-white" : color}`} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* URL */}
            <div className="bg-slate-800 border border-slate-700 rounded p-3 mb-4">
              <div className="flex items-center gap-2">
                <code className="text-xs text-indigo-300 flex-1 break-all select-all">{feedUrl}</code>
                <button
                  onClick={handleCopy}
                  className="shrink-0 text-slate-400 hover:text-white transition-colors p-1"
                  title="Copy URL"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Instructions */}
            <div className="text-xs text-slate-500 space-y-1">
              <p><strong className="text-slate-400">Google Calendar:</strong> Settings → Add calendar → From URL → Paste the link</p>
              <p><strong className="text-slate-400">Outlook:</strong> Add calendar → Subscribe from web → Paste the link</p>
              <p><strong className="text-slate-400">Apple Calendar:</strong> File → New Calendar Subscription → Paste the link</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
