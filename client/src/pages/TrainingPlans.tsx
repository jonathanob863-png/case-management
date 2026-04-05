/**
 * TrainingPlans.tsx
 * Automated Training Plan Generator & Viewer.
 * - Create plans by selecting trainee, trainer, tools, start date, duration
 * - Auto-generates Mon-Fri 8hr/day schedule with 1hr break from SOPs
 * - Track progress block-by-block
 */
import { useState, useMemo } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  GraduationCap, Plus, ArrowLeft, Calendar, Clock, User, Users,
  CheckCircle2, Circle, Coffee, Briefcase, ClipboardCheck, Play,
  Trash2, Loader2, ChevronDown, ChevronRight, BookOpen, Target,
  BarChart2, AlertCircle, FileText
} from "lucide-react";

// ─── Styles ──────────────────────────────────────────────────────────────────
const s = {
  base: "oklch(0.095 0.010 250)",
  card: "oklch(0.130 0.012 250)",
  border: "oklch(1 0 0 / 7%)",
  muted: "oklch(0.540 0.012 250)",
  text: "oklch(0.920 0.004 250)",
  accent: "#3b82f6",
  success: "#22c55e",
  warning: "#f59e0b",
  danger: "#ef4444",
};

const BLOCK_TYPE_CONFIG: Record<string, { icon: React.ElementType; color: string; label: string }> = {
  training: { icon: BookOpen, color: "#3b82f6", label: "Training" },
  break: { icon: Coffee, color: "#a78bfa", label: "Break" },
  briefing: { icon: Briefcase, color: "#f59e0b", label: "Briefing" },
  practice: { icon: Target, color: "#22c55e", label: "Practice" },
  assessment: { icon: ClipboardCheck, color: "#ef4444", label: "Assessment" },
};

const TOOL_LABELS: Record<string, string> = {
  orp: "Online Risk Profile (ORP)",
  ddrs_individual: "DDRS — Individual",
  ddrs_entity: "DDRS — Entity",
  ddrs_affiliations: "DDRS — Affiliations",
  ddrs_human_rights: "DDRS — Human Rights",
  ir: "Investigation Report (IR)",
  ra: "Risk Assessment (TRA/ERA)",
  fcr: "Financial Crime Report (FCR)",
  crypto: "Crypto Report",
  monitoring: "Monitoring Searches",
  razor: "RAZOR Intelligence",
  case_management: "Case Management",
  watchlist: "Watchlist Management",
  scorecard: "Scorecard & Metrics",
  hours: "Hours & PTO",
  recap: "Weekly Recap",
  writing_style: "Writing Style Guide",
  video_review: "Video Review",
  analyst_routines: "Analyst Routines",
  intel_monitoring: "Intel Monitoring",
  training_development: "Training & Development",
};

const TOOL_CATEGORIES: Record<string, string[]> = {
  "Core Reports": ["orp", "ir", "ra", "fcr", "crypto"],
  "Due Diligence (DDRS)": ["ddrs_individual", "ddrs_entity", "ddrs_affiliations", "ddrs_human_rights"],
  "Operations": ["case_management", "monitoring", "razor", "watchlist", "intel_monitoring"],
  "Admin & Standards": ["scorecard", "hours", "recap", "writing_style", "analyst_routines", "video_review", "training_development"],
};

// ─── Plan List View ──────────────────────────────────────────────────────────
function PlanList({ onSelect, onCreate }: { onSelect: (id: number) => void; onCreate: () => void }) {
  const { data: plans = [], isLoading } = trpc.trainingPlan.list.useQuery();
  const deleteMut = trpc.trainingPlan.delete.useMutation({
    onSuccess: () => { toast.success("Plan deleted"); },
  });
  const utils = trpc.useUtils();

  if (isLoading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 80 }}>
        <Loader2 style={{ width: 24, height: 24, animation: "spin 1s linear infinite", color: s.muted }} />
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: s.text }}>Training Plans</h2>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: s.muted }}>
            Auto-generated training schedules powered by SOPs and Working Instructions
          </p>
        </div>
        <Button onClick={onCreate} style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Plus style={{ width: 14, height: 14 }} /> New Training Plan
        </Button>
      </div>

      {plans.length === 0 ? (
        <div style={{ textAlign: "center", padding: "80px 20px", background: s.card, border: `1px solid ${s.border}`, borderRadius: 12 }}>
          <GraduationCap style={{ width: 48, height: 48, color: s.muted, margin: "0 auto 16px", opacity: 0.3 }} />
          <h3 style={{ margin: "0 0 8px", fontSize: 16, fontWeight: 700, color: s.text }}>No Training Plans Yet</h3>
          <p style={{ margin: "0 0 20px", fontSize: 13, color: s.muted }}>
            Create a training plan to auto-generate a structured schedule from your SOPs and WIs.
          </p>
          <Button onClick={onCreate}>
            <Plus style={{ width: 14, height: 14, marginRight: 6 }} /> Create First Plan
          </Button>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {plans.map((plan: any) => {
            const statusColors: Record<string, string> = {
              draft: "#a78bfa", active: "#3b82f6", completed: "#22c55e", cancelled: "#6b7280",
            };
            const statusColor = statusColors[plan.status] || s.muted;
            return (
              <div
                key={plan.id}
                onClick={() => onSelect(plan.id)}
                style={{
                  background: s.card, border: `1px solid ${s.border}`, borderRadius: 12,
                  padding: "20px 24px", cursor: "pointer", transition: "border-color 0.15s",
                }}
                onMouseEnter={e => (e.currentTarget.style.borderColor = s.accent)}
                onMouseLeave={e => (e.currentTarget.style.borderColor = "oklch(1 0 0 / 7%)")}
              >
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: s.text }}>
                        {plan.traineeName}
                      </h3>
                      <span style={{
                        fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 99,
                        background: `${statusColor}20`, color: statusColor, textTransform: "uppercase",
                        letterSpacing: "0.06em",
                      }}>
                        {plan.status}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 16, fontSize: 12, color: s.muted, flexWrap: "wrap" }}>
                      <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <Users style={{ width: 12, height: 12 }} /> Trainer: {plan.trainerName}
                      </span>
                      <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <Calendar style={{ width: 12, height: 12 }} /> {plan.totalDays} days
                      </span>
                      <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <Clock style={{ width: 12, height: 12 }} /> {plan.hoursPerDay}h/day
                      </span>
                      <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <FileText style={{ width: 12, height: 12 }} /> {(plan.selectedTools as string[])?.length || 0} tools
                      </span>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    {/* Progress ring */}
                    <div style={{ position: "relative", width: 48, height: 48 }}>
                      <svg width={48} height={48} viewBox="0 0 48 48">
                        <circle cx={24} cy={24} r={20} fill="none" stroke="oklch(1 0 0 / 6%)" strokeWidth={3} />
                        <circle
                          cx={24} cy={24} r={20} fill="none" stroke={statusColor} strokeWidth={3}
                          strokeDasharray={`${(plan.progress || 0) * 1.256} 125.6`}
                          strokeLinecap="round" transform="rotate(-90 24 24)"
                        />
                      </svg>
                      <div style={{
                        position: "absolute", inset: 0, display: "flex", alignItems: "center",
                        justifyContent: "center", fontSize: 11, fontWeight: 800, color: statusColor,
                      }}>
                        {plan.progress || 0}%
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm("Delete this training plan?")) {
                          deleteMut.mutate({ id: plan.id }, {
                            onSuccess: () => utils.trainingPlan.list.invalidate(),
                          });
                        }
                      }}
                      style={{
                        background: "none", border: "none", cursor: "pointer", padding: 6,
                        color: s.muted, borderRadius: 6,
                      }}
                    >
                      <Trash2 style={{ width: 14, height: 14 }} />
                    </button>
                  </div>
                </div>
                {/* Progress bar */}
                <div style={{ marginTop: 12, height: 4, background: "oklch(1 0 0 / 6%)", borderRadius: 99, overflow: "hidden" }}>
                  <div style={{
                    height: "100%", width: `${plan.progress || 0}%`,
                    background: statusColor, borderRadius: 99, transition: "width 0.3s",
                  }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Plan Creator ────────────────────────────────────────────────────────────
function PlanCreator({ onBack, onCreated }: { onBack: () => void; onCreated: (id: number) => void }) {
  const [traineeName, setTraineeName] = useState("");
  const [trainerName, setTrainerName] = useState("");
  const [roleLevel, setRoleLevel] = useState("analyst");
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    // Default to next Monday
    const day = d.getDay();
    const diff = day === 0 ? 1 : 8 - day;
    d.setDate(d.getDate() + diff);
    return d.toISOString().slice(0, 10);
  });
  const [totalDays, setTotalDays] = useState(5);
  const [selectedTools, setSelectedTools] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [expandedCats, setExpandedCats] = useState<Set<string>>(new Set(Object.keys(TOOL_CATEGORIES)));

  const { data: availableTools = [] } = trpc.trainingPlan.getAvailableTools.useQuery();
  const createMut = trpc.trainingPlan.create.useMutation({
    onSuccess: (data) => {
      toast.success(`Training plan created — ${data.totalDays} days, ${data.totalSops} SOPs scheduled`);
      onCreated(data.id);
    },
    onError: (err) => toast.error("Failed to create plan: " + err.message),
  });

  const availableToolKeys = useMemo(() => new Set(availableTools.map((t: any) => t.toolKey)), [availableTools]);

  const toggleTool = (key: string) => {
    setSelectedTools(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const toggleCategory = (cat: string) => {
    setExpandedCats(prev => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat); else next.add(cat);
      return next;
    });
  };

  const selectAllInCategory = (cat: string) => {
    const tools = TOOL_CATEGORIES[cat].filter(k => availableToolKeys.has(k));
    const allSelected = tools.every(k => selectedTools.includes(k));
    if (allSelected) {
      setSelectedTools(prev => prev.filter(k => !tools.includes(k)));
    } else {
      setSelectedTools(prev => Array.from(new Set([...prev, ...tools])));
    }
  };

  const totalMinutes = useMemo(() => {
    return availableTools
      .filter((t: any) => selectedTools.includes(t.toolKey))
      .reduce((sum: number, t: any) => sum + t.totalMinutes, 0);
  }, [selectedTools, availableTools]);

  const estimatedDays = Math.max(1, Math.ceil(totalMinutes / (7 * 60))); // 7 hrs training per day

  const handleCreate = () => {
    if (!traineeName.trim()) { toast.error("Enter trainee name"); return; }
    if (!trainerName.trim()) { toast.error("Enter trainer/supporter name"); return; }
    if (selectedTools.length === 0) { toast.error("Select at least one tool/module"); return; }
    createMut.mutate({
      traineeName: traineeName.trim(),
      trainerName: trainerName.trim(),
      roleLevel,
      startDate,
      totalDays,
      hoursPerDay: 8,
      breakMinutes: 60,
      selectedTools,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <div>
      <button onClick={onBack} style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", cursor: "pointer", color: s.muted, fontSize: 13, fontFamily: "inherit", marginBottom: 20, padding: 0 }}>
        <ArrowLeft style={{ width: 14, height: 14 }} /> Back to Plans
      </button>

      <h2 style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 800, color: s.text }}>Create Training Plan</h2>
      <p style={{ margin: "0 0 28px", fontSize: 13, color: s.muted }}>
        Fill in the trainee details and select the tools they need training on. The schedule will be auto-generated from the relevant SOPs and Working Instructions.
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
        {/* Left column — Details */}
        <div style={{ display: "grid", gap: 16 }}>
          <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24 }}>
            <h3 style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 700, color: s.text, display: "flex", alignItems: "center", gap: 8 }}>
              <User style={{ width: 16, height: 16, color: s.accent }} /> Trainee Details
            </h3>
            <div style={{ display: "grid", gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: s.muted, display: "block", marginBottom: 4 }}>Trainee Name *</label>
                <Input value={traineeName} onChange={e => setTraineeName(e.target.value)} placeholder="Full name of the trainee" />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: s.muted, display: "block", marginBottom: 4 }}>Trainer / Supporter *</label>
                <Input value={trainerName} onChange={e => setTrainerName(e.target.value)} placeholder="Who is supporting them" />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: s.muted, display: "block", marginBottom: 4 }}>Role Level</label>
                <select
                  value={roleLevel}
                  onChange={e => setRoleLevel(e.target.value)}
                  style={{ width: "100%", background: "var(--background)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 8, padding: "8px 12px", color: s.text, fontSize: 13, fontFamily: "inherit" }}
                >
                  <option value="analyst">Analyst</option>
                  <option value="senior_analyst">Senior Analyst</option>
                  <option value="coordinator">Coordinator</option>
                  <option value="reviewer">Reviewer</option>
                  <option value="manager">Manager</option>
                </select>
              </div>
            </div>
          </div>

          <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24 }}>
            <h3 style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 700, color: s.text, display: "flex", alignItems: "center", gap: 8 }}>
              <Calendar style={{ width: 16, height: 16, color: s.accent }} /> Schedule
            </h3>
            <div style={{ display: "grid", gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: s.muted, display: "block", marginBottom: 4 }}>Start Date</label>
                <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: s.muted, display: "block", marginBottom: 4 }}>
                  Training Duration: {totalDays} day{totalDays !== 1 ? "s" : ""} (Mon-Fri)
                </label>
                <input
                  type="range" min={1} max={20} value={totalDays}
                  onChange={e => setTotalDays(Number(e.target.value))}
                  style={{ width: "100%", accentColor: s.accent }}
                />
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: s.muted, marginTop: 2 }}>
                  <span>1 day</span>
                  <span>1 week</span>
                  <span>2 weeks</span>
                  <span>4 weeks</span>
                </div>
              </div>
              <div style={{ display: "flex", gap: 16, fontSize: 12, color: s.muted, padding: "8px 0" }}>
                <span><Clock style={{ width: 12, height: 12, display: "inline", verticalAlign: "middle" }} /> 8 hours/day</span>
                <span><Coffee style={{ width: 12, height: 12, display: "inline", verticalAlign: "middle" }} /> 1 hour break (13:00-14:00)</span>
              </div>
            </div>
          </div>

          <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24 }}>
            <h3 style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 700, color: s.text }}>Notes (optional)</h3>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Any additional notes about this training plan..."
              rows={3}
              style={{ width: "100%", background: "var(--background)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 8, padding: "8px 12px", color: s.text, fontSize: 13, fontFamily: "inherit", resize: "vertical", boxSizing: "border-box" }}
            />
          </div>

          {/* Summary */}
          <div style={{ background: `${s.accent}10`, border: `1px solid ${s.accent}30`, borderRadius: 12, padding: 20 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: s.accent, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>Plan Summary</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 13 }}>
              <div><span style={{ color: s.muted }}>Tools selected:</span> <strong style={{ color: s.text }}>{selectedTools.length}</strong></div>
              <div><span style={{ color: s.muted }}>Est. training time:</span> <strong style={{ color: s.text }}>{Math.round(totalMinutes / 60)}h</strong></div>
              <div><span style={{ color: s.muted }}>Schedule days:</span> <strong style={{ color: s.text }}>{totalDays}</strong></div>
              <div><span style={{ color: s.muted }}>Recommended days:</span> <strong style={{ color: estimatedDays > totalDays ? s.warning : s.success }}>{estimatedDays}</strong></div>
            </div>
            {estimatedDays > totalDays && (
              <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: s.warning }}>
                <AlertCircle style={{ width: 14, height: 14 }} />
                Selected content may not fit in {totalDays} days. Consider extending to {estimatedDays} days.
              </div>
            )}
          </div>

          <Button onClick={handleCreate} disabled={createMut.isPending} style={{ width: "100%", height: 44, fontSize: 15, fontWeight: 700 }}>
            {createMut.isPending ? (
              <><Loader2 style={{ width: 16, height: 16, animation: "spin 1s linear infinite", marginRight: 8 }} /> Generating Schedule...</>
            ) : (
              <><Play style={{ width: 16, height: 16, marginRight: 8 }} /> Generate Training Plan</>
            )}
          </Button>
        </div>

        {/* Right column — Tool selection */}
        <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24, alignSelf: "start" }}>
          <h3 style={{ margin: "0 0 4px", fontSize: 14, fontWeight: 700, color: s.text, display: "flex", alignItems: "center", gap: 8 }}>
            <BookOpen style={{ width: 16, height: 16, color: s.accent }} /> Select Tools & Modules
          </h3>
          <p style={{ margin: "0 0 16px", fontSize: 12, color: s.muted }}>
            Core tools (Analyst Routines, Writing Style, Case Management) are always included automatically.
          </p>

          {Object.entries(TOOL_CATEGORIES).map(([cat, tools]) => {
            const expanded = expandedCats.has(cat);
            const catTools = tools.filter(k => availableToolKeys.has(k));
            const selectedCount = catTools.filter(k => selectedTools.includes(k)).length;
            return (
              <div key={cat} style={{ marginBottom: 12 }}>
                <div
                  onClick={() => toggleCategory(cat)}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    padding: "8px 0", cursor: "pointer", borderBottom: `1px solid ${s.border}`,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {expanded ? <ChevronDown style={{ width: 14, height: 14, color: s.muted }} /> : <ChevronRight style={{ width: 14, height: 14, color: s.muted }} />}
                    <span style={{ fontSize: 13, fontWeight: 700, color: s.text }}>{cat}</span>
                    {selectedCount > 0 && (
                      <span style={{ fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 99, background: `${s.accent}20`, color: s.accent }}>
                        {selectedCount}/{catTools.length}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); selectAllInCategory(cat); }}
                    style={{ fontSize: 11, color: s.accent, background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", fontWeight: 600 }}
                  >
                    {catTools.every(k => selectedTools.includes(k)) ? "Deselect All" : "Select All"}
                  </button>
                </div>
                {expanded && (
                  <div style={{ padding: "8px 0 0 22px", display: "grid", gap: 6 }}>
                    {tools.map(toolKey => {
                      const available = availableToolKeys.has(toolKey);
                      const selected = selectedTools.includes(toolKey);
                      const isCore = ["analyst_routines", "writing_style", "case_management"].includes(toolKey);
                      const toolInfo = availableTools.find((t: any) => t.toolKey === toolKey);
                      return (
                        <div
                          key={toolKey}
                          onClick={() => available && !isCore && toggleTool(toolKey)}
                          style={{
                            display: "flex", alignItems: "center", gap: 10, padding: "8px 12px",
                            borderRadius: 8, cursor: available && !isCore ? "pointer" : "default",
                            background: selected || isCore ? `${s.accent}08` : "transparent",
                            border: `1px solid ${selected || isCore ? `${s.accent}30` : "transparent"}`,
                            opacity: available ? 1 : 0.4,
                          }}
                        >
                          {isCore ? (
                            <CheckCircle2 style={{ width: 16, height: 16, color: s.success, flexShrink: 0 }} />
                          ) : selected ? (
                            <CheckCircle2 style={{ width: 16, height: 16, color: s.accent, flexShrink: 0 }} />
                          ) : (
                            <Circle style={{ width: 16, height: 16, color: s.muted, flexShrink: 0 }} />
                          )}
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 13, fontWeight: 600, color: s.text }}>
                              {TOOL_LABELS[toolKey] || toolKey}
                              {isCore && <span style={{ fontSize: 10, color: s.success, marginLeft: 6 }}>(core — auto-included)</span>}
                            </div>
                            {toolInfo && (
                              <div style={{ fontSize: 11, color: s.muted }}>
                                {toolInfo.sopCount} SOP{toolInfo.sopCount !== 1 ? "s" : ""} · ~{Math.round(toolInfo.totalMinutes / 60)}h
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Plan Detail View ────────────────────────────────────────────────────────
function PlanDetail({ planId, onBack }: { planId: number; onBack: () => void }) {
  const { data: plan, isLoading, refetch } = trpc.trainingPlan.get.useQuery({ id: planId });
  const updateBlock = trpc.trainingPlan.updateBlockStatus.useMutation({
    onSuccess: (data) => {
      refetch();
    },
  });
  const updateStatus = trpc.trainingPlan.updateStatus.useMutation({
    onSuccess: () => { refetch(); toast.success("Plan status updated"); },
  });
  const [expandedDays, setExpandedDays] = useState<Set<number>>(new Set([1]));

  if (isLoading || !plan) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 80 }}>
        <Loader2 style={{ width: 24, height: 24, animation: "spin 1s linear infinite", color: s.muted }} />
      </div>
    );
  }

  const toggleDay = (dayNum: number) => {
    setExpandedDays(prev => {
      const next = new Set(prev);
      if (next.has(dayNum)) next.delete(dayNum); else next.add(dayNum);
      return next;
    });
  };

  const statusColor = plan.status === "completed" ? s.success : plan.status === "active" ? s.accent : plan.status === "cancelled" ? "#6b7280" : "#a78bfa";

  return (
    <div>
      <button onClick={onBack} style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", cursor: "pointer", color: s.muted, fontSize: 13, fontFamily: "inherit", marginBottom: 20, padding: 0 }}>
        <ArrowLeft style={{ width: 14, height: 14 }} /> Back to Plans
      </button>

      {/* Plan header */}
      <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24, marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 16 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
              <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: s.text }}>{plan.traineeName}</h2>
              <span style={{
                fontSize: 10, fontWeight: 700, padding: "3px 10px", borderRadius: 99,
                background: `${statusColor}20`, color: statusColor, textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}>
                {plan.status}
              </span>
            </div>
            <div style={{ display: "flex", gap: 20, fontSize: 13, color: s.muted, flexWrap: "wrap" }}>
              <span><Users style={{ width: 13, height: 13, display: "inline", verticalAlign: "middle" }} /> Trainer: <strong>{plan.trainerName}</strong></span>
              <span><Calendar style={{ width: 13, height: 13, display: "inline", verticalAlign: "middle" }} /> {plan.totalDays} days</span>
              <span><Clock style={{ width: 13, height: 13, display: "inline", verticalAlign: "middle" }} /> {plan.hoursPerDay}h/day, {plan.breakMinutes}min break</span>
              <span style={{ textTransform: "capitalize" }}><User style={{ width: 13, height: 13, display: "inline", verticalAlign: "middle" }} /> {plan.roleLevel?.replace(/_/g, " ")}</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {plan.status === "draft" && (
              <Button size="sm" onClick={() => updateStatus.mutate({ id: planId, status: "active" })}>
                <Play style={{ width: 12, height: 12, marginRight: 4 }} /> Start Plan
              </Button>
            )}
            {plan.status === "active" && (
              <Button size="sm" variant="outline" onClick={() => updateStatus.mutate({ id: planId, status: "completed" })}>
                <CheckCircle2 style={{ width: 12, height: 12, marginRight: 4 }} /> Mark Complete
              </Button>
            )}
          </div>
        </div>

        {/* Progress bar */}
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ flex: 1, height: 8, background: "oklch(1 0 0 / 6%)", borderRadius: 99, overflow: "hidden" }}>
            <div style={{
              height: "100%", width: `${plan.progress || 0}%`,
              background: `linear-gradient(90deg, ${s.accent}, ${s.success})`,
              borderRadius: 99, transition: "width 0.3s",
            }} />
          </div>
          <span style={{ fontSize: 14, fontWeight: 800, color: s.text, minWidth: 40, textAlign: "right" }}>{plan.progress || 0}%</span>
        </div>

        {/* Tools covered */}
        {plan.selectedTools && (
          <div style={{ marginTop: 16, display: "flex", gap: 6, flexWrap: "wrap" }}>
            {(plan.selectedTools as string[]).map(tk => (
              <span key={tk} style={{
                fontSize: 11, padding: "3px 10px", borderRadius: 99,
                background: "oklch(1 0 0 / 5%)", color: s.muted,
              }}>
                {TOOL_LABELS[tk] || tk}
              </span>
            ))}
          </div>
        )}

        {plan.notes && (
          <div style={{ marginTop: 12, fontSize: 13, color: s.muted, fontStyle: "italic" }}>
            {plan.notes}
          </div>
        )}
      </div>

      {/* Day-by-day schedule */}
      <div style={{ display: "grid", gap: 12 }}>
        {(plan.days || []).map((day: any) => {
          const expanded = expandedDays.has(day.dayNumber);
          const blocks = (day.scheduleBlocks || []) as any[];
          const completedCount = blocks.filter((b: any) => b.type !== "break" && b.completed).length;
          const totalCount = blocks.filter((b: any) => b.type !== "break").length;
          const dayProgress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
          const dayDate = day.date ? new Date(day.date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : day.dayLabel;
          const dayComplete = dayProgress === 100;

          return (
            <div key={day.id} style={{ background: s.card, border: `1px solid ${dayComplete ? `${s.success}30` : s.border}`, borderRadius: 12, overflow: "hidden" }}>
              {/* Day header */}
              <div
                onClick={() => toggleDay(day.dayNumber)}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  padding: "16px 20px", cursor: "pointer",
                  borderBottom: expanded ? `1px solid ${s.border}` : "none",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  {expanded ? <ChevronDown style={{ width: 16, height: 16, color: s.muted }} /> : <ChevronRight style={{ width: 16, height: 16, color: s.muted }} />}
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: s.text }}>
                      Day {day.dayNumber}
                      {dayComplete && <CheckCircle2 style={{ width: 14, height: 14, color: s.success, marginLeft: 8, display: "inline", verticalAlign: "middle" }} />}
                    </div>
                    <div style={{ fontSize: 12, color: s.muted }}>{dayDate}</div>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ fontSize: 12, color: s.muted }}>{completedCount}/{totalCount} blocks</span>
                  <div style={{ width: 60, height: 4, background: "oklch(1 0 0 / 6%)", borderRadius: 99, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${dayProgress}%`, background: dayComplete ? s.success : s.accent, borderRadius: 99 }} />
                  </div>
                </div>
              </div>

              {/* Blocks */}
              {expanded && (
                <div style={{ padding: "12px 20px 16px" }}>
                  {blocks.map((block: any, idx: number) => {
                    const cfg = BLOCK_TYPE_CONFIG[block.type] || BLOCK_TYPE_CONFIG.training;
                    const Icon = cfg.icon;
                    const isBreak = block.type === "break";
                    return (
                      <div
                        key={idx}
                        style={{
                          display: "flex", alignItems: "flex-start", gap: 14,
                          padding: "12px 0",
                          borderBottom: idx < blocks.length - 1 ? `1px solid oklch(1 0 0 / 4%)` : "none",
                          opacity: block.completed ? 0.6 : 1,
                        }}
                      >
                        {/* Time column */}
                        <div style={{ minWidth: 90, textAlign: "right", paddingTop: 2 }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: s.text, fontVariantNumeric: "tabular-nums" }}>
                            {block.startTime}
                          </div>
                          <div style={{ fontSize: 11, color: s.muted }}>{block.endTime}</div>
                        </div>

                        {/* Timeline dot */}
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 4 }}>
                          <div style={{
                            width: 10, height: 10, borderRadius: "50%",
                            background: block.completed ? s.success : cfg.color,
                            border: `2px solid ${block.completed ? s.success : cfg.color}`,
                          }} />
                          {idx < blocks.length - 1 && (
                            <div style={{ width: 2, flex: 1, minHeight: 20, background: "oklch(1 0 0 / 8%)", marginTop: 4 }} />
                          )}
                        </div>

                        {/* Content */}
                        <div style={{ flex: 1 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                            <Icon style={{ width: 14, height: 14, color: cfg.color }} />
                            <span style={{ fontSize: 14, fontWeight: 700, color: s.text, textDecoration: block.completed ? "line-through" : "none" }}>
                              {block.title}
                            </span>
                            <span style={{
                              fontSize: 10, fontWeight: 600, padding: "1px 6px", borderRadius: 99,
                              background: `${cfg.color}15`, color: cfg.color,
                            }}>
                              {cfg.label} · {block.duration}min
                            </span>
                          </div>
                          <p style={{ margin: 0, fontSize: 12, color: s.muted, lineHeight: 1.5 }}>
                            {block.description}
                          </p>
                          {block.sopTitle && (
                            <div style={{ marginTop: 6, fontSize: 11, color: s.accent, display: "flex", alignItems: "center", gap: 4 }}>
                              <FileText style={{ width: 11, height: 11 }} /> {block.sopTitle}
                            </div>
                          )}
                        </div>

                        {/* Completion toggle */}
                        {!isBreak && (
                          <button
                            onClick={() => updateBlock.mutate({ dayId: day.id, blockIndex: idx, completed: !block.completed })}
                            disabled={updateBlock.isPending}
                            style={{
                              background: "none", border: `1px solid ${block.completed ? s.success : s.border}`,
                              borderRadius: 6, padding: "4px 10px", cursor: "pointer",
                              fontSize: 11, fontWeight: 600, fontFamily: "inherit",
                              color: block.completed ? s.success : s.muted,
                              display: "flex", alignItems: "center", gap: 4, flexShrink: 0,
                            }}
                          >
                            {block.completed ? (
                              <><CheckCircle2 style={{ width: 12, height: 12 }} /> Done</>
                            ) : (
                              <><Circle style={{ width: 12, height: 12 }} /> Mark</>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main Export ──────────────────────────────────────────────────────────────
export default function TrainingPlans() {
  const [view, setView] = useState<"list" | "create" | "detail">("list");
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null);

  return (
    <div style={{ minHeight: "100vh", background: s.base, color: s.text, fontFamily: "'Inter', -apple-system, sans-serif" }}>
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "32px 28px 64px" }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: "rgba(37,99,235,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <GraduationCap style={{ width: 20, height: 20, color: "#60a5fa" }} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, letterSpacing: "-0.02em", color: s.text }}>Training Centre</h1>
            <p style={{ margin: 0, fontSize: 13, color: s.muted }}>Automated training plans powered by SOPs and Working Instructions</p>
          </div>
        </div>

        {/* Quick links */}
        <div style={{ display: "flex", gap: 10, marginBottom: 28, flexWrap: "wrap" }}>
          <a href="/training" style={{ display: "flex", alignItems: "center", gap: 7, background: s.card, border: `1px solid ${s.border}`, borderRadius: 8, padding: "8px 16px", color: s.muted, textDecoration: "none", fontSize: 13, fontWeight: 500 }}>
            <BookOpen style={{ width: 14, height: 14 }} /> Module Browser
          </a>
          <a href="/training/curriculum" style={{ display: "flex", alignItems: "center", gap: 7, background: s.card, border: `1px solid ${s.border}`, borderRadius: 8, padding: "8px 16px", color: s.muted, textDecoration: "none", fontSize: 13, fontWeight: 500 }}>
            <BarChart2 style={{ width: 14, height: 14 }} /> 13-Week Curriculum
          </a>
        </div>

        {view === "list" && (
          <PlanList
            onSelect={(id) => { setSelectedPlanId(id); setView("detail"); }}
            onCreate={() => setView("create")}
          />
        )}
        {view === "create" && (
          <PlanCreator
            onBack={() => setView("list")}
            onCreated={(id) => { setSelectedPlanId(id); setView("detail"); }}
          />
        )}
        {view === "detail" && selectedPlanId && (
          <PlanDetail
            planId={selectedPlanId}
            onBack={() => { setSelectedPlanId(null); setView("list"); }}
          />
        )}
      </div>
    </div>
  );
}
