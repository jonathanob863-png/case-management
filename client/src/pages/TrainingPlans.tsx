/**
 * TrainingPlans.tsx
 * Automated Training Plan Generator & Viewer.
 * - Template-based: 4-week (analyst), 8-week (senior), 12-week (lead)
 * - Region-aware timezone handling
 * - Progressive lifecycle: Learn → Practice → Work → Audit → Review → Sign-off
 * - Block types: training, practice, audit, review, assessment, independent_work, briefing, break
 */
import { useState, useMemo, useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  GraduationCap, Plus, ArrowLeft, Calendar, Clock, User, Users,
  CheckCircle2, Circle, Coffee, Briefcase, ClipboardCheck, Play,
  Trash2, Loader2, ChevronDown, ChevronRight, BookOpen, Target,
  BarChart2, AlertCircle, FileText, Shield, Eye, Award, Globe,
  PenTool, UserCheck, Zap
} from "lucide-react";
import { STALE_STATIC } from "../lib/queryConfig";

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
  purple: "#a78bfa",
  orange: "#f97316",
  cyan: "#06b6d4",
};

const BLOCK_TYPE_CONFIG: Record<string, { icon: React.ElementType; color: string; label: string }> = {
  training: { icon: BookOpen, color: "#3b82f6", label: "Training" },
  break: { icon: Coffee, color: "#6b7280", label: "Break" },
  briefing: { icon: Briefcase, color: "#f59e0b", label: "Briefing" },
  practice: { icon: PenTool, color: "#22c55e", label: "Guided Practice" },
  audit: { icon: Shield, color: "#ef4444", label: "Audit" },
  review: { icon: Eye, color: "#a78bfa", label: "Review" },
  assessment: { icon: Award, color: "#f97316", label: "Assessment" },
  independent_work: { icon: Target, color: "#06b6d4", label: "Independent Work" },
};

const ASSIGNED_TO_CONFIG: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  trainee: { label: "Trainee", color: "#3b82f6", icon: User },
  trainer: { label: "Trainer", color: "#22c55e", icon: Users },
  supervisor: { label: "Supervisor", color: "#a78bfa", icon: UserCheck },
};

// Tool labels and categories are now derived dynamically from the backend.
// The backend getAvailableTools procedure returns { toolKey, label, category, sopCount, totalMinutes, sopTitles }
// We build TOOL_LABELS and TOOL_CATEGORIES at render time from that data.
function buildToolTaxonomy(availableTools: Array<{ toolKey: string; label: string; category?: string; sopCount: number; totalMinutes: number; sopTitles: string[] }>) {
  const labels: Record<string, string> = {};
  const categories: Record<string, string[]> = {};
  for (const t of availableTools) {
    labels[t.toolKey] = t.label;
    const cat = t.category || "Other";
    if (!categories[cat]) categories[cat] = [];
    categories[cat].push(t.toolKey);
  }
  // Sort categories alphabetically, but put "Other" last
  const sortedCategories: Record<string, string[]> = {};
  const keys = Object.keys(categories).sort((a, b) => {
    if (a === "Other") return 1;
    if (b === "Other") return -1;
    return a.localeCompare(b);
  });
  for (const k of keys) sortedCategories[k] = categories[k].sort();
  return { labels, categories: sortedCategories };
}

const TEMPLATES = [
  {
    key: "4_week_analyst",
    label: "4-Week Analyst",
    weeks: 4,
    days: 20,
    icon: "📋",
    description: "Standard analyst onboarding. Core SOPs, report writing, and basic tools.",
    phases: ["Foundation", "Guided Practice", "Independent Work", "Assessment"],
    recommended: "New analysts joining the team",
  },
  {
    key: "8_week_senior",
    label: "8-Week Senior Analyst",
    weeks: 8,
    days: 40,
    icon: "📊",
    description: "Senior analyst programme. All report types, advanced tools, quality review training.",
    phases: ["Foundation", "Guided Practice", "Independent Work", "Advanced & Review"],
    recommended: "Experienced hires or internal promotions",
  },
  {
    key: "12_week_lead",
    label: "12-Week Lead / Supervisor",
    weeks: 12,
    days: 60,
    icon: "🎯",
    description: "Lead/supervisor programme. Full tool suite, review/audit skills, team management.",
    phases: ["Foundation", "Report Mastery", "Independent Delivery", "Review Skills", "Team Management", "Assessment & Sign-off"],
    recommended: "New leads, supervisors, or team managers",
  },
];

const REGIONS = [
  { key: "emea", label: "EMEA (London)", flag: "🇬🇧" },
  { key: "apac", label: "APAC (Singapore)", flag: "🇸🇬" },
  { key: "amer", label: "Americas (New York)", flag: "🇺🇸" },
  { key: "latam", label: "LATAM (São Paulo)", flag: "🇧🇷" },
];

// ─── Plan List View ──────────────────────────────────────────────────────────
function PlanList({ onSelect, onCreate }: { onSelect: (id: number) => void; onCreate: () => void }) {
  const { data: plans = [], isLoading } = trpc.trainingPlan.list.useQuery(undefined, { staleTime: STALE_STATIC });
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
            Auto-generated training schedules with audits, reviews, and competency sign-off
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
            Create a training plan to auto-generate a structured schedule with SOPs, practice work, audits, and reviews.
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
                        <Calendar style={{ width: 12, height: 12 }} /> {plan.totalDays} days ({Math.ceil(plan.totalDays / 5)} weeks)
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
  const [step, setStep] = useState<1 | 2>(1); // Step 1: template + details, Step 2: tools
  const [traineeName, setTraineeName] = useState("");
  const [trainerName, setTrainerName] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("4_week_analyst");
  const [region, setRegion] = useState("emea");
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    const day = d.getDay();
    const diff = day === 0 ? 1 : 8 - day;
    d.setDate(d.getDate() + diff);
    return d.toISOString().slice(0, 10);
  });
  const [selectedTools, setSelectedTools] = useState<string[]>(["orp", "ir"]);
  const [notes, setNotes] = useState("");

  const { data: availableTools = [] } = trpc.trainingPlan.getAvailableTools.useQuery(undefined, { staleTime: STALE_STATIC });
  const createMut = trpc.trainingPlan.create.useMutation({
    onSuccess: (data) => {
      toast.success(`Training plan created — ${data.totalDays} days, ${data.totalSops} SOPs scheduled`);
      onCreated(data.id);
    },
    onError: (err) => toast.error("Failed to create plan: " + err.message),
  });

  const { labels: TOOL_LABELS, categories: TOOL_CATEGORIES } = useMemo(() => buildToolTaxonomy(availableTools as any), [availableTools]);
  const [expandedCats, setExpandedCats] = useState<Set<string>>(new Set<string>());
  // Auto-expand all categories when data loads
  useEffect(() => {
    const catKeys = Object.keys(TOOL_CATEGORIES);
    if (catKeys.length > 0 && expandedCats.size === 0) {
      setExpandedCats(new Set(catKeys));
    }
  }, [TOOL_CATEGORIES]);
  const availableToolKeys = useMemo(() => new Set(availableTools.map((t: any) => t.toolKey)), [availableTools]);
  const template = TEMPLATES.find(t => t.key === selectedTemplate)!;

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

  const handleCreate = () => {
    if (!traineeName.trim()) { toast.error("Enter trainee name"); return; }
    if (!trainerName.trim()) { toast.error("Enter trainer/supporter name"); return; }
    if (selectedTools.length === 0) { toast.error("Select at least one tool/module"); return; }
    createMut.mutate({
      traineeName: traineeName.trim(),
      trainerName: trainerName.trim(),
      roleLevel: template.key.includes("lead") ? "lead" : template.key.includes("senior") ? "senior_analyst" : "analyst",
      startDate,
      templateKey: selectedTemplate,
      region,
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
        Select a template, fill in details, and choose tools. The system will auto-generate a full schedule with SOPs, practice work, audits, reviews, and assessments.
      </p>

      {/* Step indicator */}
      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        {[{ n: 1, label: "Template & Details" }, { n: 2, label: "Tools & Generate" }].map(({ n, label }) => (
          <div key={n} style={{
            flex: 1, padding: "10px 16px", borderRadius: 8,
            background: step === n ? `${s.accent}15` : s.card,
            border: `1px solid ${step === n ? `${s.accent}40` : s.border}`,
            cursor: n === 1 ? "pointer" : step === 2 ? "pointer" : "default",
          }}
            onClick={() => n === 1 ? setStep(1) : undefined}
          >
            <div style={{ fontSize: 11, fontWeight: 700, color: step === n ? s.accent : s.muted, textTransform: "uppercase", letterSpacing: "0.06em" }}>
              Step {n}
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, color: step === n ? s.text : s.muted }}>{label}</div>
          </div>
        ))}
      </div>

      {step === 1 && (
        <div style={{ display: "grid", gap: 24 }}>
          {/* Template Selection */}
          <div>
            <h3 style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 700, color: s.text }}>
              Select Training Template
            </h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
              {TEMPLATES.map(t => {
                const selected = selectedTemplate === t.key;
                return (
                  <div
                    key={t.key}
                    onClick={() => setSelectedTemplate(t.key)}
                    style={{
                      background: selected ? `${s.accent}10` : s.card,
                      border: `2px solid ${selected ? s.accent : s.border}`,
                      borderRadius: 12, padding: 20, cursor: "pointer",
                      transition: "border-color 0.15s, background 0.15s",
                    }}
                  >
                    <div style={{ fontSize: 28, marginBottom: 8 }}>{t.icon}</div>
                    <h4 style={{ margin: "0 0 4px", fontSize: 15, fontWeight: 700, color: s.text }}>{t.label}</h4>
                    <p style={{ margin: "0 0 10px", fontSize: 12, color: s.muted, lineHeight: 1.5 }}>{t.description}</p>
                    <div style={{ display: "flex", gap: 8, marginBottom: 10, fontSize: 11, color: s.muted }}>
                      <span style={{ background: "oklch(1 0 0 / 5%)", padding: "2px 8px", borderRadius: 99 }}>{t.weeks} weeks</span>
                      <span style={{ background: "oklch(1 0 0 / 5%)", padding: "2px 8px", borderRadius: 99 }}>{t.days} days</span>
                    </div>
                    <div style={{ fontSize: 11, color: s.muted }}>
                      <strong style={{ color: s.text }}>Phases:</strong>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 4 }}>
                        {t.phases.map((p, i) => (
                          <span key={i} style={{
                            fontSize: 10, padding: "2px 6px", borderRadius: 4,
                            background: `${s.accent}10`, color: s.accent,
                          }}>
                            {p}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div style={{ marginTop: 8, fontSize: 10, color: s.muted, fontStyle: "italic" }}>
                      Recommended for: {t.recommended}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Trainee Details + Region + Date */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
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
                  <label style={{ fontSize: 12, fontWeight: 600, color: s.muted, display: "block", marginBottom: 4 }}>Notes (optional)</label>
                  <textarea
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="Any additional notes about this training plan..."
                    rows={2}
                    style={{ width: "100%", background: "var(--background)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 8, padding: "8px 12px", color: s.text, fontSize: 13, fontFamily: "inherit", resize: "vertical", boxSizing: "border-box" }}
                  />
                </div>
              </div>
            </div>

            <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24 }}>
              <h3 style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 700, color: s.text, display: "flex", alignItems: "center", gap: 8 }}>
                <Calendar style={{ width: 16, height: 16, color: s.accent }} /> Schedule & Region
              </h3>
              <div style={{ display: "grid", gap: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: s.muted, display: "block", marginBottom: 4 }}>
                    <Globe style={{ width: 12, height: 12, display: "inline", verticalAlign: "middle" }} /> Region / Timezone
                  </label>
                  <select
                    value={region}
                    onChange={e => setRegion(e.target.value)}
                    style={{ width: "100%", background: "var(--background)", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 8, padding: "8px 12px", color: s.text, fontSize: 13, fontFamily: "inherit" }}
                  >
                    {REGIONS.map(r => (
                      <option key={r.key} value={r.key}>{r.flag} {r.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: s.muted, display: "block", marginBottom: 4 }}>Start Date (must be a weekday)</label>
                  <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
                </div>
                <div style={{ display: "flex", gap: 16, fontSize: 12, color: s.muted, padding: "8px 0", flexWrap: "wrap" }}>
                  <span><Clock style={{ width: 12, height: 12, display: "inline", verticalAlign: "middle" }} /> 8 hours/day</span>
                  <span><Coffee style={{ width: 12, height: 12, display: "inline", verticalAlign: "middle" }} /> 1 hour break (13:00-14:00)</span>
                  <span><Calendar style={{ width: 12, height: 12, display: "inline", verticalAlign: "middle" }} /> Mon-Fri only</span>
                </div>
                <div style={{ background: `${s.accent}08`, border: `1px solid ${s.accent}20`, borderRadius: 8, padding: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: s.accent, marginBottom: 4 }}>
                    {template.label} — {template.weeks} weeks ({template.days} days)
                  </div>
                  <div style={{ fontSize: 11, color: s.muted, lineHeight: 1.5 }}>
                    Includes SOP reading, guided practice, independent work, quality audits, weekly reviews, and competency assessments.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <Button onClick={() => {
            if (!traineeName.trim()) { toast.error("Enter trainee name"); return; }
            if (!trainerName.trim()) { toast.error("Enter trainer/supporter name"); return; }
            setStep(2);
          }} style={{ width: "100%", height: 44, fontSize: 15, fontWeight: 700 }}>
            Next: Select Tools & Modules <ChevronRight style={{ width: 16, height: 16, marginLeft: 6 }} />
          </Button>
        </div>
      )}

      {step === 2 && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: 24 }}>
          {/* Tool selection */}
          <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 24, alignSelf: "start" }}>
            <h3 style={{ margin: "0 0 4px", fontSize: 14, fontWeight: 700, color: s.text, display: "flex", alignItems: "center", gap: 8 }}>
              <BookOpen style={{ width: 16, height: 16, color: s.accent }} /> Select Tools & Modules
            </h3>
            <p style={{ margin: "0 0 12px", fontSize: 12, color: s.muted }}>
              Core tools (Analyst Routines, Writing Style, Case Management, Platform Overview) are always included automatically.
            </p>

            {/* Generate from Category — quick-select all SOPs in a category */}
            <div style={{ marginBottom: 16, padding: "12px 16px", background: `${s.accent}06`, border: `1px solid ${s.accent}20`, borderRadius: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: s.accent, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
                <Zap style={{ width: 13, height: 13 }} /> Generate from Category
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {Object.entries(TOOL_CATEGORIES).map(([cat, tools]) => {
                  const catTools = tools.filter(k => availableToolKeys.has(k));
                  if (catTools.length === 0) return null;
                  const allSelected = catTools.every(k => selectedTools.includes(k));
                  return (
                    <button
                      key={cat}
                      onClick={() => {
                        if (allSelected) {
                          setSelectedTools(prev => prev.filter(k => !catTools.includes(k)));
                        } else {
                          setSelectedTools(prev => Array.from(new Set([...prev, ...catTools])));
                          // Auto-expand the category
                          setExpandedCats(prev => { const next = new Set(prev); next.add(cat); return next; });
                        }
                      }}
                      style={{
                        padding: "4px 10px", borderRadius: 99, fontSize: 11, fontWeight: 600,
                        cursor: "pointer", fontFamily: "inherit",
                        border: allSelected ? `1px solid ${s.accent}` : `1px solid ${s.border}`,
                        background: allSelected ? `${s.accent}15` : s.card,
                        color: allSelected ? s.accent : s.muted,
                      }}
                    >
                      {cat} ({catTools.length})
                    </button>
                  );
                })}
                <button
                  onClick={() => {
                    const allAvailable = Array.from(availableToolKeys);
                    setSelectedTools(allAvailable);
                    setExpandedCats(new Set(Object.keys(TOOL_CATEGORIES)));
                  }}
                  style={{
                    padding: "4px 10px", borderRadius: 99, fontSize: 11, fontWeight: 700,
                    cursor: "pointer", fontFamily: "inherit",
                    border: `1px solid ${s.success}40`,
                    background: `${s.success}10`,
                    color: s.success,
                  }}
                >
                  Select All ({Array.from(availableToolKeys).length})
                </button>
              </div>
            </div>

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
                        const isCore = ["analyst_routines", "writing_style", "case_management", "platform_overview"].includes(toolKey);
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

          {/* Summary sidebar */}
          <div style={{ display: "grid", gap: 16, alignSelf: "start" }}>
            <div style={{ background: s.card, border: `1px solid ${s.border}`, borderRadius: 12, padding: 20 }}>
              <h4 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 700, color: s.text }}>Plan Summary</h4>
              <div style={{ display: "grid", gap: 8, fontSize: 13 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: s.muted }}>Trainee</span>
                  <strong style={{ color: s.text }}>{traineeName}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: s.muted }}>Trainer</span>
                  <strong style={{ color: s.text }}>{trainerName}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: s.muted }}>Template</span>
                  <strong style={{ color: s.text }}>{template.label}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: s.muted }}>Duration</span>
                  <strong style={{ color: s.text }}>{template.weeks} weeks ({template.days} days)</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: s.muted }}>Region</span>
                  <strong style={{ color: s.text }}>{REGIONS.find(r => r.key === region)?.label}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: s.muted }}>Tools selected</span>
                  <strong style={{ color: s.text }}>{selectedTools.length}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: s.muted }}>Est. SOP time</span>
                  <strong style={{ color: s.text }}>{Math.round(totalMinutes / 60)}h</strong>
                </div>
              </div>
            </div>

            <div style={{ background: `${s.accent}08`, border: `1px solid ${s.accent}20`, borderRadius: 12, padding: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: s.accent, marginBottom: 8 }}>What gets generated:</div>
              <div style={{ display: "grid", gap: 6, fontSize: 12, color: s.muted }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <BookOpen style={{ width: 12, height: 12, color: "#3b82f6" }} /> SOP reading blocks
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <PenTool style={{ width: 12, height: 12, color: "#22c55e" }} /> Guided practice sessions
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Target style={{ width: 12, height: 12, color: "#06b6d4" }} /> Independent work blocks
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Shield style={{ width: 12, height: 12, color: "#ef4444" }} /> Quality audit checkpoints
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Eye style={{ width: 12, height: 12, color: "#a78bfa" }} /> Weekly review sessions
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Award style={{ width: 12, height: 12, color: "#f97316" }} /> Competency assessments
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gap: 8 }}>
              <Button onClick={handleCreate} disabled={createMut.isPending} style={{ width: "100%", height: 44, fontSize: 15, fontWeight: 700 }}>
                {createMut.isPending ? (
                  <><Loader2 style={{ width: 16, height: 16, animation: "spin 1s linear infinite", marginRight: 8 }} /> Generating Schedule...</>
                ) : (
                  <><Play style={{ width: 16, height: 16, marginRight: 8 }} /> Generate Training Plan</>
                )}
              </Button>
              <Button variant="outline" onClick={() => setStep(1)} style={{ width: "100%" }}>
                <ArrowLeft style={{ width: 14, height: 14, marginRight: 6 }} /> Back to Details
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Plan Detail View ────────────────────────────────────────────────────────
function PlanDetail({ planId, onBack }: { planId: number; onBack: () => void }) {
  const { user } = useAuth();
  const { data: plan, isLoading, refetch } = trpc.trainingPlan.get.useQuery({ id: planId });
  const updateBlock = trpc.trainingPlan.updateBlockStatus.useMutation({
    onSuccess: () => { refetch(); },
  });
  const signOff = trpc.trainingPlan.signOffBlock.useMutation({
    onSuccess: () => { refetch(); toast.success("Block signed off"); },
  });
  const updateStatus = trpc.trainingPlan.updateStatus.useMutation({
    onSuccess: () => { refetch(); toast.success("Plan status updated"); },
  });
  const [expandedDays, setExpandedDays] = useState<Set<number>>(new Set([1]));
  const [weekFilter, setWeekFilter] = useState<number | null>(null);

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
  const days = (plan.days || []) as any[];
  const totalWeeks = Math.ceil(days.length / 5);
  const filteredDays = weekFilter ? days.filter((d: any) => Math.ceil(d.dayNumber / 5) === weekFilter) : days;

  // Block type stats
  const blockStats = useMemo(() => {
    const stats: Record<string, { total: number; completed: number }> = {};
    for (const day of days) {
      for (const block of (day.scheduleBlocks || []) as any[]) {
        if (block.type === "break") continue;
        if (!stats[block.type]) stats[block.type] = { total: 0, completed: 0 };
        stats[block.type].total++;
        if (block.completed) stats[block.type].completed++;
      }
    }
    return stats;
  }, [days]);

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
              <span><Calendar style={{ width: 13, height: 13, display: "inline", verticalAlign: "middle" }} /> {plan.totalDays} days ({totalWeeks} weeks)</span>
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
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
          <div style={{ flex: 1, height: 8, background: "oklch(1 0 0 / 6%)", borderRadius: 99, overflow: "hidden" }}>
            <div style={{
              height: "100%", width: `${plan.progress || 0}%`,
              background: `linear-gradient(90deg, ${s.accent}, ${s.success})`,
              borderRadius: 99, transition: "width 0.3s",
            }} />
          </div>
          <span style={{ fontSize: 14, fontWeight: 800, color: s.text, minWidth: 40, textAlign: "right" }}>{plan.progress || 0}%</span>
        </div>

        {/* Block type progress breakdown */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {Object.entries(blockStats).map(([type, stat]) => {
            const cfg = BLOCK_TYPE_CONFIG[type] || BLOCK_TYPE_CONFIG.training;
            const Icon = cfg.icon;
            return (
              <div key={type} style={{
                display: "flex", alignItems: "center", gap: 6, fontSize: 11,
                padding: "4px 10px", borderRadius: 6, background: `${cfg.color}10`,
              }}>
                <Icon style={{ width: 12, height: 12, color: cfg.color }} />
                <span style={{ color: cfg.color, fontWeight: 600 }}>{cfg.label}</span>
                <span style={{ color: s.muted }}>{stat.completed}/{stat.total}</span>
              </div>
            );
          })}
        </div>

        {plan.notes && (
          <div style={{ marginTop: 12, fontSize: 13, color: s.muted, fontStyle: "italic" }}>
            {plan.notes}
          </div>
        )}
      </div>

      {/* Week filter tabs */}
      {totalWeeks > 1 && (
        <div style={{ display: "flex", gap: 6, marginBottom: 16, flexWrap: "wrap" }}>
          <button
            onClick={() => setWeekFilter(null)}
            style={{
              padding: "6px 14px", borderRadius: 6, fontSize: 12, fontWeight: 600,
              background: weekFilter === null ? s.accent : s.card,
              color: weekFilter === null ? "#fff" : s.muted,
              border: `1px solid ${weekFilter === null ? s.accent : s.border}`,
              cursor: "pointer", fontFamily: "inherit",
            }}
          >
            All Weeks
          </button>
          {Array.from({ length: totalWeeks }, (_, i) => i + 1).map(w => (
            <button
              key={w}
              onClick={() => setWeekFilter(w)}
              style={{
                padding: "6px 14px", borderRadius: 6, fontSize: 12, fontWeight: 600,
                background: weekFilter === w ? s.accent : s.card,
                color: weekFilter === w ? "#fff" : s.muted,
                border: `1px solid ${weekFilter === w ? s.accent : s.border}`,
                cursor: "pointer", fontFamily: "inherit",
              }}
            >
              Week {w}
            </button>
          ))}
        </div>
      )}

      {/* Day-by-day schedule */}
      <div style={{ display: "grid", gap: 12 }}>
        {filteredDays.map((day: any) => {
          const expanded = expandedDays.has(day.dayNumber);
          const blocks = (day.scheduleBlocks || []) as any[];
          const completedCount = blocks.filter((b: any) => b.type !== "break" && b.completed).length;
          const totalCount = blocks.filter((b: any) => b.type !== "break").length;
          const dayProgress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
          const dayDate = day.date ? new Date(day.date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : day.dayLabel;
          const dayComplete = dayProgress === 100;
          const weekNum = Math.ceil(day.dayNumber / 5);

          // Show week separator
          const isFirstOfWeek = (day.dayNumber - 1) % 5 === 0;

          return (
            <div key={day.id}>
              {isFirstOfWeek && (
                <div style={{ fontSize: 12, fontWeight: 700, color: s.accent, textTransform: "uppercase", letterSpacing: "0.06em", padding: "16px 0 8px", display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 20, height: 2, background: s.accent, borderRadius: 99 }} />
                  Week {weekNum}
                  <div style={{ flex: 1, height: 1, background: `${s.accent}20` }} />
                </div>
              )}
              <div style={{ background: s.card, border: `1px solid ${dayComplete ? `${s.success}30` : s.border}`, borderRadius: 12, overflow: "hidden" }}>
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
                    {/* Block type indicators */}
                    <div style={{ display: "flex", gap: 3 }}>
                      {blocks.filter((b: any) => b.type !== "break").map((b: any, i: number) => {
                        const cfg = BLOCK_TYPE_CONFIG[b.type] || BLOCK_TYPE_CONFIG.training;
                        return (
                          <div key={i} style={{
                            width: 8, height: 8, borderRadius: 2,
                            background: b.completed ? s.success : cfg.color,
                            opacity: b.completed ? 0.5 : 1,
                          }} />
                        );
                      })}
                    </div>
                    <span style={{ fontSize: 12, color: s.muted }}>{completedCount}/{totalCount}</span>
                    <div style={{ width: 60, height: 4, background: "oklch(1 0 0 / 6%)", borderRadius: 99, overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${dayProgress}%`, background: dayComplete ? s.success : s.accent, borderRadius: 99 }} />
                    </div>
                  </div>
                </div>

                {expanded && (
                  <div style={{ padding: "12px 20px 16px" }}>
                    {blocks.map((block: any, idx: number) => {
                      const cfg = BLOCK_TYPE_CONFIG[block.type] || BLOCK_TYPE_CONFIG.training;
                      const Icon = cfg.icon;
                      const isBreak = block.type === "break";
                      const needsSignOff = ["audit", "review", "assessment"].includes(block.type);
                      const assignedCfg = block.assignedTo ? ASSIGNED_TO_CONFIG[block.assignedTo] : null;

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
                            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4, flexWrap: "wrap" }}>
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
                              {assignedCfg && (
                                <span style={{
                                  fontSize: 10, fontWeight: 600, padding: "1px 6px", borderRadius: 99,
                                  background: `${assignedCfg.color}15`, color: assignedCfg.color,
                                  display: "flex", alignItems: "center", gap: 3,
                                }}>
                                  <assignedCfg.icon style={{ width: 10, height: 10 }} />
                                  {assignedCfg.label}
                                </span>
                              )}
                              {block.signedOff && (
                                <span style={{
                                  fontSize: 10, fontWeight: 600, padding: "1px 6px", borderRadius: 99,
                                  background: `${s.success}15`, color: s.success,
                                  display: "flex", alignItems: "center", gap: 3,
                                }}>
                                  <CheckCircle2 style={{ width: 10, height: 10 }} /> Signed off
                                </span>
                              )}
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

                          {/* Actions */}
                          {!isBreak && (
                            <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                              {needsSignOff && !block.signedOff && (
                                <button
                                  onClick={() => signOff.mutate({
                                    dayId: day.id,
                                    blockIndex: idx,
                                    signedOff: true,
                                    signedOffBy: user?.name || "Trainer",
                                  })}
                                  disabled={signOff.isPending}
                                  style={{
                                    background: "none", border: `1px solid ${s.warning}60`,
                                    borderRadius: 6, padding: "4px 10px", cursor: "pointer",
                                    fontSize: 11, fontWeight: 600, fontFamily: "inherit",
                                    color: s.warning,
                                    display: "flex", alignItems: "center", gap: 4,
                                  }}
                                >
                                  <Shield style={{ width: 12, height: 12 }} /> Sign Off
                                </button>
                              )}
                              <button
                                onClick={() => updateBlock.mutate({ dayId: day.id, blockIndex: idx, completed: !block.completed })}
                                disabled={updateBlock.isPending}
                                style={{
                                  background: "none", border: `1px solid ${block.completed ? s.success : s.border}`,
                                  borderRadius: 6, padding: "4px 10px", cursor: "pointer",
                                  fontSize: 11, fontWeight: 600, fontFamily: "inherit",
                                  color: block.completed ? s.success : s.muted,
                                  display: "flex", alignItems: "center", gap: 4,
                                }}
                              >
                                {block.completed ? (
                                  <><CheckCircle2 style={{ width: 12, height: 12 }} /> Done</>
                                ) : (
                                  <><Circle style={{ width: 12, height: 12 }} /> Mark</>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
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
            <p style={{ margin: 0, fontSize: 13, color: s.muted }}>Automated training plans with audits, reviews, and competency sign-off</p>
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
