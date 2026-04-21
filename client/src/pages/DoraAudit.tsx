import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Link } from "wouter";
import {
  Shield, Sparkles, Loader2, Plus, RefreshCw, ChevronDown, ChevronRight,
  CheckCircle, AlertTriangle, XCircle, Clock, BarChart2, FileSearch, BookOpen
} from "lucide-react";
import { Streamdown } from "streamdown";
import { STALE_STANDARD } from "../lib/queryConfig";

const S = {
  bg: "#0a0e14", surface: "#0d1117", card: "rgba(22,27,34,0.95)",
  border: "rgba(48,54,61,0.8)", text: "#e6edf3", muted: "#8b949e",
  accent: "#1e90ff", success: "#2ed573", warning: "#ffa502",
  danger: "#ff4757", purple: "#9c5fff",
};

const CHAPTER_COLORS: Record<string, string> = {
  "ICT Risk Management": "#3b82f6",
  "ICT Incident Reporting": "#f97316",
  "Resilience Testing": "#10b981",
  "Third-Party Risk": "#ef4444",
  "Information Sharing": "#8b5cf6",
};

const STATUS_COLORS: Record<string, string> = {
  Compliant: S.success, Partial: S.warning, "Non-Compliant": S.danger,
  "In Progress": S.accent, "Not Applicable": S.muted,
};

function ScoreBar({ label, score, color, total, met }: { label: string; score: number; color: string; total: number; met: number }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <span style={{ fontSize: 12, color: S.text, fontWeight: 600 }}>{label}</span>
        <span style={{ fontSize: 12, color, fontWeight: 700 }}>{score}% ({met}/{total})</span>
      </div>
      <div style={{ height: 6, background: "rgba(255,255,255,0.06)", borderRadius: 3, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${score}%`, background: color, borderRadius: 3, transition: "width 0.5s" }} />
      </div>
    </div>
  );
}

function ControlRow({ ctrl, onSave }: { ctrl: any; onSave: (id: number, data: any) => void }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    status: ctrl.status, maturityLevel: ctrl.maturityLevel ?? "1",
    evidence: ctrl.evidence ?? "", owner: ctrl.owner ?? "", notes: ctrl.notes ?? "",
  });
  const chapterColor = CHAPTER_COLORS[ctrl.chapter] ?? S.accent;
  const statusColor = STATUS_COLORS[ctrl.status] ?? S.muted;

  return (
    <div style={{ borderBottom: `1px solid ${S.border}` }}>
      <div
        onClick={() => setOpen(!open)}
        style={{
          display: "flex", alignItems: "center", gap: 10, padding: "10px 14px",
          cursor: "pointer", transition: "background 0.15s",
        }}
        onMouseEnter={e => (e.currentTarget.style.background = "rgba(255,255,255,0.03)")}
        onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
      >
        {open ? <ChevronDown size={14} color={S.muted} /> : <ChevronRight size={14} color={S.muted} />}
        <span style={{ width: 60, fontSize: 11, color: chapterColor, fontWeight: 700, fontFamily: "monospace" }}>{ctrl.articleRef}</span>
        <span style={{ flex: 1, fontSize: 13, color: S.text, fontWeight: 500 }}>{ctrl.title}</span>
        <span style={{
          fontSize: 10, padding: "2px 8px", borderRadius: 4, fontWeight: 600,
          background: `${chapterColor}22`, color: chapterColor,
        }}>{ctrl.chapter}</span>
        <span style={{
          fontSize: 10, padding: "2px 8px", borderRadius: 4, fontWeight: 600,
          background: `${statusColor}22`, color: statusColor,
        }}>{ctrl.status}</span>
      </div>
      {open && (
        <div style={{ padding: "8px 14px 14px 38px", background: "rgba(0,0,0,0.15)" }}>
          <p style={{ fontSize: 12, color: S.muted, lineHeight: 1.6, marginBottom: 10 }}>{ctrl.requirement}</p>
          {editing ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <label style={{ fontSize: 11, color: S.muted }}>Status
                <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}
                  style={{ width: "100%", marginTop: 2, padding: "5px 8px", fontSize: 12, background: S.surface, color: S.text, border: `1px solid ${S.border}`, borderRadius: 4 }}>
                  {["Compliant", "Partial", "Non-Compliant", "In Progress", "Not Applicable"].map(s => <option key={s}>{s}</option>)}
                </select>
              </label>
              <label style={{ fontSize: 11, color: S.muted }}>Maturity Level
                <select value={form.maturityLevel} onChange={e => setForm({ ...form, maturityLevel: e.target.value })}
                  style={{ width: "100%", marginTop: 2, padding: "5px 8px", fontSize: 12, background: S.surface, color: S.text, border: `1px solid ${S.border}`, borderRadius: 4 }}>
                  {["1", "2", "3", "4"].map(l => <option key={l}>Level {l}</option>)}
                </select>
              </label>
              <label style={{ fontSize: 11, color: S.muted, gridColumn: "1 / -1" }}>Owner
                <input value={form.owner} onChange={e => setForm({ ...form, owner: e.target.value })}
                  style={{ width: "100%", marginTop: 2, padding: "5px 8px", fontSize: 12, background: S.surface, color: S.text, border: `1px solid ${S.border}`, borderRadius: 4 }} />
              </label>
              <label style={{ fontSize: 11, color: S.muted, gridColumn: "1 / -1" }}>Evidence
                <textarea value={form.evidence} onChange={e => setForm({ ...form, evidence: e.target.value })} rows={2}
                  style={{ width: "100%", marginTop: 2, padding: "5px 8px", fontSize: 12, background: S.surface, color: S.text, border: `1px solid ${S.border}`, borderRadius: 4, resize: "vertical" }} />
              </label>
              <label style={{ fontSize: 11, color: S.muted, gridColumn: "1 / -1" }}>Notes
                <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2}
                  style={{ width: "100%", marginTop: 2, padding: "5px 8px", fontSize: 12, background: S.surface, color: S.text, border: `1px solid ${S.border}`, borderRadius: 4, resize: "vertical" }} />
              </label>
              <div style={{ gridColumn: "1 / -1", display: "flex", gap: 8 }}>
                <button onClick={() => { onSave(ctrl.id, form); setEditing(false); }}
                  style={{ padding: "5px 14px", fontSize: 12, background: S.accent, color: "#fff", border: "none", borderRadius: 4, cursor: "pointer" }}>Save</button>
                <button onClick={() => setEditing(false)}
                  style={{ padding: "5px 14px", fontSize: 12, background: "transparent", color: S.muted, border: `1px solid ${S.border}`, borderRadius: 4, cursor: "pointer" }}>Cancel</button>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
              {ctrl.owner && <span style={{ fontSize: 11, color: S.muted }}>Owner: <strong style={{ color: S.text }}>{ctrl.owner}</strong></span>}
              {ctrl.maturityLevel && <span style={{ fontSize: 11, color: S.muted }}>Maturity: <strong style={{ color: S.text }}>Level {ctrl.maturityLevel}</strong></span>}
              <button onClick={() => setEditing(true)}
                style={{ marginLeft: "auto", padding: "4px 10px", fontSize: 11, background: "rgba(30,144,255,0.1)", color: S.accent, border: `1px solid rgba(30,144,255,0.3)`, borderRadius: 4, cursor: "pointer" }}>Edit</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function DoraAudit() {
  const utils = trpc.useUtils();
  const { data: controls, isLoading } = trpc.auditFrameworks.doraList.useQuery(undefined, { staleTime: STALE_STANDARD });
  const { data: stats } = trpc.auditFrameworks.doraStats.useQuery(undefined, { staleTime: STALE_STANDARD });
  const seedMut = trpc.auditFrameworks.doraSeed.useMutation({ onSuccess: () => { utils.auditFrameworks.doraList.invalidate(); utils.auditFrameworks.doraStats.invalidate(); toast.success("DORA controls seeded"); } });
  const updateMut = trpc.auditFrameworks.doraUpdate.useMutation({ onSuccess: () => { utils.auditFrameworks.doraList.invalidate(); utils.auditFrameworks.doraStats.invalidate(); toast.success("Control updated"); } });
  const gapMut = trpc.auditFrameworks.doraAiGapAssessment.useMutation();

  const [filterChapter, setFilterChapter] = useState("All");
  const [filterStatus, setFilterStatus] = useState("All");
  const [showGap, setShowGap] = useState(false);

  const chapters = controls ? [...new Set(controls.map((c: any) => c.chapter).filter(Boolean))] : [];
  const filtered = (controls ?? []).filter((c: any) => {
    if (filterChapter !== "All" && c.chapter !== filterChapter) return false;
    if (filterStatus !== "All" && c.status !== filterStatus) return false;
    return true;
  });

  const grouped = (filtered as any[]).reduce<Record<string, any[]>>((acc, c: any) => {
    const key = c.chapter ?? "Unspecified";
    (acc[key] ??= []).push(c);
    return acc;
  }, {});

  if (isLoading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", background: S.bg }}>
        <Loader2 size={24} className="animate-spin" color={S.accent} />
      </div>
    );
  }

  return (
    <div style={{ padding: "24px 28px", background: S.bg, minHeight: "100%", color: S.text }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Shield size={22} color={S.accent} />
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>DORA Compliance</h1>
          <span style={{ fontSize: 11, color: S.muted, background: "rgba(255,255,255,0.05)", padding: "2px 8px", borderRadius: 4 }}>
            Digital Operational Resilience Act
          </span>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/sops/120006">
            <button style={{ background: "rgba(168,85,247,0.1)", border: "1px solid rgba(168,85,247,0.3)", borderRadius: 8, padding: "6px 14px", color: "#a855f7", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
              <BookOpen size={12} /> SOP
            </button>
          </Link>
          <Link href="/findings-register?standard=DORA">
            <button style={{ display: "flex", alignItems: "center", gap: 4, padding: "6px 12px", fontSize: 12, background: "rgba(156,95,255,0.1)", color: S.purple, border: `1px solid rgba(156,95,255,0.3)`, borderRadius: 6, cursor: "pointer" }}>
              <FileSearch size={14} /> Findings Register
            </button>
          </Link>
          <button onClick={() => { gapMut.mutate({ pillar: filterChapter === "All" ? undefined : filterChapter }); setShowGap(true); }}
            disabled={gapMut.isPending}
            style={{ display: "flex", alignItems: "center", gap: 4, padding: "6px 12px", fontSize: 12, background: "rgba(156,95,255,0.1)", color: S.purple, border: `1px solid rgba(156,95,255,0.3)`, borderRadius: 6, cursor: "pointer", opacity: gapMut.isPending ? 0.6 : 1 }}>
            {gapMut.isPending ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} AI Gap Assessment
          </button>
          {(!controls || controls.length === 0) && (
            <button onClick={() => seedMut.mutate()} disabled={seedMut.isPending}
              style={{ display: "flex", alignItems: "center", gap: 4, padding: "6px 12px", fontSize: 12, background: "rgba(30,144,255,0.15)", color: S.accent, border: `1px solid rgba(30,144,255,0.3)`, borderRadius: 6, cursor: "pointer" }}>
              {seedMut.isPending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Seed Controls
            </button>
          )}
          <button onClick={() => { utils.auditFrameworks.doraList.invalidate(); utils.auditFrameworks.doraStats.invalidate(); }}
            style={{ display: "flex", alignItems: "center", gap: 4, padding: "6px 12px", fontSize: 12, background: "rgba(255,255,255,0.05)", color: S.muted, border: `1px solid ${S.border}`, borderRadius: 6, cursor: "pointer" }}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {/* AI Gap Assessment Panel */}
      {showGap && gapMut.data && (
        <div style={{ marginBottom: 16, padding: 16, background: S.card, border: `1px solid rgba(156,95,255,0.3)`, borderRadius: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: S.purple }}><Sparkles size={14} style={{ display: "inline", marginRight: 4 }} />AI Gap Assessment</span>
            <button onClick={() => setShowGap(false)} style={{ fontSize: 11, color: S.muted, background: "none", border: "none", cursor: "pointer" }}>Close</button>
          </div>
          <div style={{ fontSize: 13, lineHeight: 1.7, color: S.text }}>
            <Streamdown>{gapMut.data.assessment}</Streamdown>
          </div>
        </div>
      )}

      {/* Stats Bar */}
      {stats && stats.total > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 10, marginBottom: 16 }}>
          {[
            { label: "Total Controls", value: stats.total, icon: <BarChart2 size={14} />, color: S.accent },
            { label: "Compliant", value: stats.compliant, icon: <CheckCircle size={14} />, color: S.success },
            { label: "Partial", value: stats.partial, icon: <AlertTriangle size={14} />, color: S.warning },
            { label: "Non-Compliant", value: stats.nonCompliant, icon: <XCircle size={14} />, color: S.danger },
            { label: "Overall Score", value: `${stats.score}%`, icon: <Shield size={14} />, color: stats.score >= 70 ? S.success : stats.score >= 40 ? S.warning : S.danger },
          ].map(s => (
            <div key={s.label} style={{ padding: "12px 14px", background: S.card, border: `1px solid ${S.border}`, borderRadius: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                <span style={{ color: s.color }}>{s.icon}</span>
                <span style={{ fontSize: 11, color: S.muted }}>{s.label}</span>
              </div>
              <span style={{ fontSize: 20, fontWeight: 700, color: s.color }}>{s.value}</span>
            </div>
          ))}
        </div>
      )}

      {/* Pillar Score Bars */}
      {stats && stats.byPillar && Object.keys(stats.byPillar).length > 0 && (
        <div style={{ marginBottom: 16, padding: 14, background: S.card, border: `1px solid ${S.border}`, borderRadius: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: S.text, marginBottom: 8, display: "block" }}>Compliance by Chapter</span>
          {Object.entries(stats.byPillar).map(([pillar, d]: [string, any]) => (
            <ScoreBar key={pillar} label={pillar} score={d.score} color={CHAPTER_COLORS[pillar] ?? S.accent} total={d.total} met={Math.round(d.compliant)} />
          ))}
        </div>
      )}

      {/* Filters */}
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        <select value={filterChapter} onChange={e => setFilterChapter(e.target.value)}
          style={{ padding: "5px 10px", fontSize: 12, background: S.surface, color: S.text, border: `1px solid ${S.border}`, borderRadius: 4 }}>
          <option value="All">All Chapters</option>
          {chapters.map((c: any) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          style={{ padding: "5px 10px", fontSize: 12, background: S.surface, color: S.text, border: `1px solid ${S.border}`, borderRadius: 4 }}>
          <option value="All">All Statuses</option>
          {["Compliant", "Partial", "Non-Compliant", "In Progress", "Not Applicable"].map(s => <option key={s}>{s}</option>)}
        </select>
        <span style={{ fontSize: 12, color: S.muted, alignSelf: "center", marginLeft: 8 }}>
          {filtered.length} control{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Controls by Chapter */}
      {Object.entries(grouped).map(([chapter, ctrls]: [string, any[]]) => (
        <div key={chapter} style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <div style={{ width: 3, height: 16, borderRadius: 2, background: CHAPTER_COLORS[chapter] ?? S.accent }} />
            <span style={{ fontSize: 13, fontWeight: 700, color: S.text }}>{chapter}</span>
            <span style={{ fontSize: 11, color: S.muted }}>({ctrls.length})</span>
          </div>
          <div style={{ background: S.card, border: `1px solid ${S.border}`, borderRadius: 8, overflow: "hidden" }}>
            {ctrls.map((c: any) => (
              <ControlRow key={c.id} ctrl={c} onSave={(id, data) => updateMut.mutate({ id, ...data })} />
            ))}
          </div>
        </div>
      ))}

      {(!controls || controls.length === 0) && (
        <div style={{ textAlign: "center", padding: 60, color: S.muted }}>
          <Shield size={40} style={{ marginBottom: 12, opacity: 0.3 }} />
          <p style={{ fontSize: 14, marginBottom: 8 }}>No DORA controls loaded yet</p>
          <p style={{ fontSize: 12 }}>Click "Seed Controls" to populate the 23 core DORA requirements</p>
        </div>
      )}
    </div>
  );
}
