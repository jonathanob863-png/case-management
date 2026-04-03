/**
 * TriveraCore Public Demo Mode
 * A fully interactive, read-only showcase of the platform with sample data.
 * Accessible at /demo without login.
 */
import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import {
  Briefcase, Shield, FileText, Users, BarChart2, CheckSquare,
  AlertTriangle, CheckCircle2, Clock, TrendingUp, ArrowRight,
  Eye, Globe, Activity, Lock, Zap, BookOpen, ChevronRight,
  MapPin, Bell, Star, Play, ExternalLink, Building2, Bot,
  ShieldAlert, Calendar, RefreshCw, Network, Search, Layers,
  FileSearch, Award, Target, Cpu, Database, GitBranch,
  Copy, Check, ArrowLeft
} from "lucide-react";

// ── Sample data ────────────────────────────────────────────────────────────────
const SAMPLE_CASES = [
  { ref: "CASE-2026-AX7K2M", title: "Due Diligence — Meridian Capital Partners", status: "active", priority: "high", analyst: "Sarah Chen", region: "EMEA", stage: "Investigation", created: "2026-03-28", sla: "warn" },
  { ref: "CASE-2026-BQ9P4R", title: "Threat Assessment — Executive Travel APAC", status: "active", priority: "high", analyst: "James Okafor", region: "APAC", stage: "Review", created: "2026-03-30", sla: "ok" },
  { ref: "CASE-2026-CL3N8T", title: "Enhanced Due Diligence — Nexus Holdings Ltd", status: "review", priority: "regular", analyst: "Priya Sharma", region: "EMEA", stage: "Drafting", created: "2026-04-01", sla: "ok" },
  { ref: "CASE-2026-DM5W1V", title: "Crypto Tracing — Suspected Fraud Network", status: "active", priority: "high", analyst: "Marcus Webb", region: "AMER", stage: "Investigation", created: "2026-03-25", sla: "alert" },
  { ref: "CASE-2026-EK8J6Y", title: "Country Risk Assessment — Sub-Saharan Africa", status: "closed", priority: "regular", analyst: "Aisha Nkosi", region: "EMEA", stage: "Closed", created: "2026-03-15", sla: "ok" },
];

const SAMPLE_RAZOR_ALERTS = [
  { id: 1, title: "Sanctioned entity name match — Meridian Capital", source: "OFAC SDN", severity: "critical", time: "14 min ago", confidence: 94 },
  { id: 2, title: "Dark web mention — executive travel route leaked", source: "Dark Web Monitor", severity: "high", time: "1h 22min ago", confidence: 78 },
  { id: 3, title: "Adverse media — Nexus Holdings regulatory probe", source: "News API", severity: "medium", time: "3h ago", confidence: 85 },
  { id: 4, title: "PEP match — board member political appointment", source: "World-Check", severity: "medium", time: "5h ago", confidence: 91 },
  { id: 5, title: "Domain registration — typosquat of client brand", source: "Domain Monitor", severity: "low", time: "8h ago", confidence: 67 },
];

const SAMPLE_SERVICE_REQUESTS = [
  { id: 1, title: "ORP — Nexus Holdings Ltd", type: "Online Risk Profile", requester: "Legal Team", status: "pending_approval", submitted: "2026-04-01", sla: "48h" },
  { id: 2, title: "DDRS — Marcus Bellingham", type: "Due Diligence Report", requester: "HR Department", status: "approved", submitted: "2026-03-30", sla: "72h" },
  { id: 3, title: "ERA — Lagos Office Opening", type: "Environmental Risk", requester: "Operations", status: "in_progress", submitted: "2026-03-28", sla: "5 days" },
];

const SAMPLE_KPI = {
  openCases: 12,
  highPriority: 4,
  razorAlerts: 23,
  slaBreaches: 1,
  pendingSR: 3,
  isoCompliance: 87,
  teamCapacity: 73,
  aiDecisions: 156,
};

const SAMPLE_AI_DECISIONS = [
  { case: "CASE-2026-AX7K2M", tier: "AI-L2", verdict: "Escalate", confidence: 89, reasoning: "Sanctions match with 94% confidence. Cross-referencing 3 similar historical cases all resulted in escalation." },
  { case: "CASE-2026-BQ9P4R", tier: "AI-L1", verdict: "Monitor", confidence: 76, reasoning: "Travel route exposure is elevated but within acceptable parameters. Recommend enhanced monitoring." },
  { case: "CASE-2026-DM5W1V", tier: "AI-L3", verdict: "Escalate", confidence: 95, reasoning: "Crypto wallet cluster analysis shows 7-hop connection to known fraud network. Immediate escalation recommended." },
];

// ── Helpers ────────────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { label: string; color: string; bg: string }> = {
    active:           { label: "Active",           color: "oklch(0.720 0.180 250)", bg: "oklch(0.620 0.230 250 / 12%)" },
    review:           { label: "In Review",        color: "oklch(0.800 0.160 65)",  bg: "oklch(0.720 0.190 65 / 12%)" },
    closed:           { label: "Closed",           color: "oklch(0.760 0.150 145)", bg: "oklch(0.680 0.180 145 / 12%)" },
    pending_approval: { label: "Pending Approval", color: "oklch(0.800 0.160 65)",  bg: "oklch(0.720 0.190 65 / 12%)" },
    approved:         { label: "Approved",         color: "oklch(0.760 0.150 145)", bg: "oklch(0.680 0.180 145 / 12%)" },
    in_progress:      { label: "In Progress",      color: "oklch(0.720 0.180 250)", bg: "oklch(0.620 0.230 250 / 12%)" },
  };
  const c = config[status] ?? { label: status, color: "oklch(0.540 0.012 250)", bg: "oklch(0.200 0.010 250)" };
  return (
    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", padding: "2px 8px", borderRadius: 4, background: c.bg, color: c.color }}>
      {c.label}
    </span>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
  const config: Record<string, { color: string; bg: string }> = {
    critical: { color: "oklch(0.700 0.200 27)",  bg: "oklch(0.580 0.240 27 / 15%)" },
    high:     { color: "oklch(0.780 0.180 40)",  bg: "oklch(0.680 0.200 40 / 15%)" },
    medium:   { color: "oklch(0.800 0.160 65)",  bg: "oklch(0.720 0.190 65 / 15%)" },
    low:      { color: "oklch(0.760 0.150 145)", bg: "oklch(0.680 0.180 145 / 15%)" },
  };
  const c = config[severity] ?? { color: "oklch(0.540 0.012 250)", bg: "oklch(0.200 0.010 250)" };
  return (
    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", padding: "2px 8px", borderRadius: 4, background: c.bg, color: c.color }}>
      {severity}
    </span>
  );
}

function KpiCard({ label, value, status, icon: Icon }: { label: string; value: string | number; status: "ok" | "warn" | "alert" | "neutral"; icon: React.ElementType }) {
  const colors = {
    ok:      { top: "oklch(0.680 0.180 145)", val: "oklch(0.760 0.150 145)" },
    warn:    { top: "oklch(0.720 0.190 65)",  val: "oklch(0.800 0.160 65)" },
    alert:   { top: "oklch(0.580 0.240 27)",  val: "oklch(0.700 0.200 27)" },
    neutral: { top: "oklch(0.620 0.230 250)", val: "oklch(0.720 0.180 250)" },
  };
  const c = colors[status];
  return (
    <div style={{ background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 10, padding: "18px 20px", position: "relative", overflow: "hidden", flex: "1 1 130px", minWidth: 120 }}>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: c.top, borderRadius: "10px 10px 0 0" }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "oklch(0.540 0.012 250)" }}>{label}</div>
        <Icon style={{ width: 13, height: 13, color: c.val, opacity: 0.7 }} />
      </div>
      <div style={{ fontSize: 28, fontWeight: 800, color: c.val, lineHeight: 1, letterSpacing: "-0.02em" }}>{value}</div>
    </div>
  );
}

// ── Tab components ─────────────────────────────────────────────────────────────
function CasesTab() {
  const [selected, setSelected] = useState<number | null>(null);
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <h3 style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.920 0.004 250)" }}>Active Cases</h3>
        <span style={{ fontSize: 11, color: "oklch(0.540 0.012 250)" }}>Sample data — read only</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {SAMPLE_CASES.map((c, i) => (
          <div key={c.ref}>
            <div
              onClick={() => setSelected(selected === i ? null : i)}
              style={{
                background: selected === i ? "oklch(0.145 0.014 250)" : "oklch(0.130 0.012 250)",
                border: `1px solid ${c.sla === "alert" ? "oklch(0.580 0.240 27 / 30%)" : c.sla === "warn" ? "oklch(0.720 0.190 65 / 30%)" : "oklch(1 0 0 / 7%)"}`,
                borderLeft: `3px solid ${c.sla === "alert" ? "oklch(0.580 0.240 27)" : c.sla === "warn" ? "oklch(0.720 0.190 65)" : "oklch(0.620 0.230 250)"}`,
                borderRadius: 8, padding: "12px 16px", cursor: "pointer",
                display: "flex", alignItems: "center", gap: 12,
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.920 0.004 250)", marginBottom: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.title}</div>
                <div style={{ fontSize: 11, color: "oklch(0.540 0.012 250)" }}>{c.ref} · {c.analyst} · {c.region}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                <StatusBadge status={c.status} />
                <span style={{ fontSize: 10, color: "oklch(0.540 0.012 250)" }}>{c.stage}</span>
              </div>
            </div>
            {selected === i && (
              <div style={{ background: "oklch(0.115 0.010 250)", border: "1px solid oklch(1 0 0 / 7%)", borderTop: "none", borderRadius: "0 0 8px 8px", padding: "14px 16px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 12 }}>
                  {[["Case Ref", c.ref], ["Created", c.created], ["Priority", c.priority.toUpperCase()]].map(([k, v]) => (
                    <div key={k}>
                      <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "oklch(0.540 0.012 250)", marginBottom: 3 }}>{k}</div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.920 0.004 250)" }}>{v}</div>
                    </div>
                  ))}
                </div>
                <div style={{ background: "oklch(0.620 0.230 250 / 8%)", border: "1px solid oklch(0.620 0.230 250 / 20%)", borderRadius: 6, padding: "10px 12px" }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.720 0.180 250)", marginBottom: 4 }}>AI-L1 TRIAGE VERDICT</div>
                  <div style={{ fontSize: 12, color: "oklch(0.760 0.120 250)", lineHeight: 1.6 }}>
                    Escalation probability: <strong>82%</strong> · Confidence: <strong>High</strong><br />
                    Recommendation: Escalate to AI-L2 for deep investigation. 9 similar historical cases — 7 escalated.
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function RazorTab() {
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <h3 style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.920 0.004 250)" }}>RAZOR Intelligence Feed</h3>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{ width: 6, height: 6, borderRadius: "50%", background: "oklch(0.680 0.180 145)", boxShadow: "0 0 6px oklch(0.680 0.180 145)" }} />
          <span style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.760 0.150 145)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Live Monitoring</span>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {SAMPLE_RAZOR_ALERTS.map(alert => (
          <div key={alert.id} style={{
            background: "oklch(0.130 0.012 250)",
            border: `1px solid ${alert.severity === "critical" ? "oklch(0.580 0.240 27 / 30%)" : "oklch(1 0 0 / 7%)"}`,
            borderLeft: `3px solid ${alert.severity === "critical" ? "oklch(0.580 0.240 27)" : alert.severity === "high" ? "oklch(0.680 0.200 40)" : alert.severity === "medium" ? "oklch(0.720 0.190 65)" : "oklch(0.680 0.180 145)"}`,
            borderRadius: 8, padding: "12px 16px",
            display: "flex", alignItems: "center", gap: 12,
          }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.920 0.004 250)", marginBottom: 3 }}>{alert.title}</div>
              <div style={{ fontSize: 11, color: "oklch(0.540 0.012 250)" }}>{alert.source} · {alert.time} · Confidence: {alert.confidence}%</div>
            </div>
            <SeverityBadge severity={alert.severity} />
          </div>
        ))}
      </div>
    </div>
  );
}

function ServiceRequestsTab() {
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <h3 style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.920 0.004 250)" }}>Service Requests</h3>
        <span style={{ fontSize: 11, color: "oklch(0.540 0.012 250)" }}>Sample data — read only</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {SAMPLE_SERVICE_REQUESTS.map(sr => (
          <div key={sr.id} style={{
            background: "oklch(0.130 0.012 250)",
            border: "1px solid oklch(1 0 0 / 7%)",
            borderRadius: 8, padding: "14px 16px",
            display: "flex", alignItems: "center", gap: 12,
          }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.920 0.004 250)", marginBottom: 3 }}>{sr.title}</div>
              <div style={{ fontSize: 11, color: "oklch(0.540 0.012 250)" }}>{sr.type} · {sr.requester} · Submitted {sr.submitted} · SLA: {sr.sla}</div>
            </div>
            <StatusBadge status={sr.status} />
          </div>
        ))}
      </div>
    </div>
  );
}

function AiAnalystsTab() {
  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <h3 style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.920 0.004 250)", marginBottom: 4 }}>Virtual AI Analyst Suite</h3>
        <p style={{ fontSize: 12, color: "oklch(0.540 0.012 250)", lineHeight: 1.6 }}>
          Three AI analyst tiers work autonomously on every case — from initial triage to deep investigation and strategic advisory.
        </p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 24 }}>
        {[
          { tier: "AI-L1", name: "Triage Analyst", desc: "Processes every new case within seconds. Classifies severity, scores FP probability, and decides escalation.", color: "oklch(0.680 0.180 145)", decisions: 98, accuracy: "94%" },
          { tier: "AI-L2", name: "Investigation Analyst", desc: "Deep-dives escalated cases. Runs entity resolution, network analysis, and drafts structured investigation reports.", color: "oklch(0.720 0.180 250)", decisions: 41, accuracy: "91%" },
          { tier: "AI-L3", name: "Strategic Advisor", desc: "Attaches MITRE ATT&CK mapping, threat hunting hypotheses, and executive-level advisory notes to critical cases.", color: "oklch(0.700 0.200 27)", decisions: 17, accuracy: "89%" },
        ].map(ai => (
          <div key={ai.tier} style={{ background: "oklch(0.130 0.012 250)", border: `1px solid ${ai.color}30`, borderTop: `2px solid ${ai.color}`, borderRadius: 8, padding: "16px" }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: ai.color, marginBottom: 6 }}>{ai.tier}</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "oklch(0.920 0.004 250)", marginBottom: 6 }}>{ai.name}</div>
            <div style={{ fontSize: 11, color: "oklch(0.540 0.012 250)", lineHeight: 1.55, marginBottom: 12 }}>{ai.desc}</div>
            <div style={{ display: "flex", gap: 16 }}>
              <div>
                <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>Decisions</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: ai.color }}>{ai.decisions}</div>
              </div>
              <div>
                <div style={{ fontSize: 9, color: "oklch(0.540 0.012 250)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>Accuracy</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: ai.color }}>{ai.accuracy}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "oklch(0.540 0.012 250)", marginBottom: 4 }}>Recent AI Decisions</div>
        {SAMPLE_AI_DECISIONS.map((d, i) => (
          <div key={i} style={{ background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 8, padding: "12px 16px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: "oklch(0.720 0.180 250)", background: "oklch(0.620 0.230 250 / 10%)", padding: "2px 8px", borderRadius: 4 }}>{d.tier}</span>
              <span style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.920 0.004 250)" }}>{d.case}</span>
              <span style={{ marginLeft: "auto", fontSize: 10, fontWeight: 700, color: d.verdict === "Escalate" ? "oklch(0.700 0.200 27)" : "oklch(0.760 0.150 145)", background: d.verdict === "Escalate" ? "oklch(0.580 0.240 27 / 12%)" : "oklch(0.680 0.180 145 / 12%)", padding: "2px 8px", borderRadius: 4 }}>{d.verdict}</span>
              <span style={{ fontSize: 10, color: "oklch(0.540 0.012 250)" }}>{d.confidence}% confidence</span>
            </div>
            <div style={{ fontSize: 11, color: "oklch(0.540 0.012 250)", lineHeight: 1.55 }}>{d.reasoning}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
const TABS = [
  { id: "cases",    label: "Case Management",      icon: Briefcase },
  { id: "razor",    label: "RAZOR Intelligence",   icon: Shield },
  { id: "requests", label: "Service Requests",     icon: FileText },
  { id: "ai",       label: "AI Analyst Suite",     icon: Bot },
];

export default function DemoMode() {
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState("cases");
  const [copied, setCopied] = useState(false);
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [formData, setFormData] = useState({ name: "", email: "", organisation: "", teamSize: "", message: "", gdprConsent: false });
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [formError, setFormError] = useState("");
  const submitLead = trpc.demo.submitLead.useMutation({
    onSuccess: () => { setFormSubmitted(true); setFormError(""); },
    onError: (e) => setFormError(e.message),
  });
  const handleRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim()) { setFormError("Name and email are required."); return; }
    if (!formData.gdprConsent) { setFormError("Please confirm you agree to our data handling policy."); return; }
    submitLead.mutate({ name: formData.name, email: formData.email, organisation: formData.organisation, teamSize: formData.teamSize, message: formData.message, source: "demo_request_form" });
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/demo`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }).catch(() => {
      // Fallback for browsers that block clipboard
      const el = document.createElement("textarea");
      el.value = url;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  return (
    <div style={{ minHeight: "100vh", background: "oklch(0.095 0.010 250)", color: "oklch(0.920 0.004 250)", fontFamily: "'Inter', -apple-system, sans-serif" }}>

      {/* ── Top bar ──────────────────────────────────────────────────────────── */}
      <div style={{ background: "oklch(0.110 0.012 250)", borderBottom: "1px solid oklch(1 0 0 / 8%)", padding: "0 32px" }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", height: 56 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{ fontSize: 18, fontWeight: 800, letterSpacing: "-0.02em", color: "oklch(0.920 0.004 250)" }}>TriveraCore</span>
            <div style={{ height: 16, width: 1, background: "oklch(1 0 0 / 15%)" }} />
            <div style={{ display: "flex", alignItems: "center", gap: 6, background: "oklch(0.680 0.180 145 / 10%)", border: "1px solid oklch(0.680 0.180 145 / 25%)", borderRadius: 20, padding: "3px 10px" }}>
              <div style={{ width: 5, height: 5, borderRadius: "50%", background: "oklch(0.680 0.180 145)", boxShadow: "0 0 5px oklch(0.680 0.180 145)" }} />
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "oklch(0.760 0.150 145)" }}>Demo Mode</span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              onClick={() => navigate("/")}
              style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, color: "oklch(0.540 0.012 250)", background: "none", border: "1px solid oklch(1 0 0 / 10%)", borderRadius: 6, padding: "6px 12px", cursor: "pointer" }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = "oklch(0.720 0.180 250)"; (e.currentTarget as HTMLElement).style.borderColor = "oklch(0.620 0.230 250 / 30%)"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = "oklch(0.540 0.012 250)"; (e.currentTarget as HTMLElement).style.borderColor = "oklch(1 0 0 / 10%)"; }}
            >
              <ArrowLeft style={{ width: 12, height: 12 }} /> Back to Landing
            </button>
            <button
              onClick={() => navigate("/how-it-works")}
              style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.720 0.180 250)", background: "none", border: "1px solid oklch(0.620 0.230 250 / 30%)", borderRadius: 6, padding: "6px 14px", cursor: "pointer" }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "oklch(0.620 0.230 250 / 10%)"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "none"; }}
            >
              How It Works
            </button>
            <button
              onClick={handleCopyLink}
              style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, color: copied ? "oklch(0.760 0.150 145)" : "oklch(0.720 0.180 250)", background: copied ? "oklch(0.680 0.180 145 / 12%)" : "oklch(0.620 0.230 250 / 10%)", border: `1px solid ${copied ? "oklch(0.680 0.180 145 / 30%)" : "oklch(0.620 0.230 250 / 30%)"}`, borderRadius: 6, padding: "6px 14px", cursor: "pointer", transition: "all 0.2s" }}
            >
              {copied ? <Check style={{ width: 12, height: 12 }} /> : <Copy style={{ width: 12, height: 12 }} />}
              {copied ? "Copied!" : "Share"}
            </button>
            <button
              onClick={() => setShowRequestForm(true)}
              style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.095 0.010 250)", background: "oklch(0.720 0.180 250)", border: "none", borderRadius: 6, padding: "6px 14px", cursor: "pointer" }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "oklch(0.780 0.160 250)"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "oklch(0.720 0.180 250)"; }}
            >
              Request Access
            </button>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "36px 32px 64px" }}>

        {/* ── Hero ─────────────────────────────────────────────────────────────── */}
        <div style={{ marginBottom: 40 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "oklch(0.620 0.230 250 / 10%)", border: "1px solid oklch(0.620 0.230 250 / 25%)", borderRadius: 20, padding: "4px 12px", marginBottom: 16 }}>
            <Play style={{ width: 10, height: 10, color: "oklch(0.720 0.180 250)" }} />
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: "oklch(0.720 0.180 250)" }}>Interactive Demo</span>
          </div>
          <h1 style={{ fontSize: 36, fontWeight: 800, letterSpacing: "-0.025em", color: "oklch(0.920 0.004 250)", marginBottom: 10, lineHeight: 1.1 }}>
            TriveraCore in action
          </h1>
          <p style={{ fontSize: 14, color: "oklch(0.540 0.012 250)", lineHeight: 1.7, maxWidth: 600, marginBottom: 0 }}>
            Explore a live preview of the TriveraCore Intelligence Operations Platform. All data shown is sample data. Navigate between modules to see how cases, intelligence feeds, service requests, and AI analysts work together.
          </p>
        </div>

        {/* ── KPI strip ────────────────────────────────────────────────────────── */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 36 }}>
          <KpiCard label="Open Cases"      value={SAMPLE_KPI.openCases}     status="warn"    icon={Briefcase} />
          <KpiCard label="High Priority"   value={SAMPLE_KPI.highPriority}  status="alert"   icon={AlertTriangle} />
          <KpiCard label="RAZOR Alerts"    value={SAMPLE_KPI.razorAlerts}   status="warn"    icon={Shield} />
          <KpiCard label="SLA Breaches"    value={SAMPLE_KPI.slaBreaches}   status="alert"   icon={Clock} />
          <KpiCard label="Pending SR"      value={SAMPLE_KPI.pendingSR}     status="warn"    icon={FileText} />
          <KpiCard label="ISO Compliance"  value={`${SAMPLE_KPI.isoCompliance}%`} status="ok" icon={CheckSquare} />
          <KpiCard label="Team Capacity"   value={`${SAMPLE_KPI.teamCapacity}%`}  status="ok" icon={Users} />
          <KpiCard label="AI Decisions"    value={SAMPLE_KPI.aiDecisions}   status="neutral" icon={Bot} />
        </div>

        {/* ── Module tabs ──────────────────────────────────────────────────────── */}
        <div style={{ display: "flex", gap: 2, marginBottom: 24, background: "oklch(0.110 0.012 250)", borderRadius: 10, padding: 4, width: "fit-content" }}>
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: "flex", alignItems: "center", gap: 7,
                padding: "8px 16px", borderRadius: 7, border: "none", cursor: "pointer",
                fontSize: 12, fontWeight: 600,
                background: activeTab === tab.id ? "oklch(0.620 0.230 250)" : "transparent",
                color: activeTab === tab.id ? "oklch(0.095 0.010 250)" : "oklch(0.540 0.012 250)",
                transition: "all 0.15s",
              }}
            >
              <tab.icon style={{ width: 13, height: 13 }} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── Tab content ──────────────────────────────────────────────────────── */}
        <div style={{ background: "oklch(0.110 0.012 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 12, padding: "24px" }}>
          {activeTab === "cases"    && <CasesTab />}
          {activeTab === "razor"    && <RazorTab />}
          {activeTab === "requests" && <ServiceRequestsTab />}
          {activeTab === "ai"       && <AiAnalystsTab />}
        </div>

        {/* ── Feature highlights ───────────────────────────────────────────────── */}
        <div style={{ marginTop: 48 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "oklch(0.920 0.004 250)", marginBottom: 20, textAlign: "center" }}>Everything your intelligence operations team needs</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12 }}>
            {[
              { icon: Briefcase,   title: "Case Management",        desc: "End-to-end case tracking with Kanban view, audit trail, and SLA monitoring." },
              { icon: Shield,      title: "RAZOR Intelligence",      desc: "9 live monitor feeds, OSINT launcher, AI chat, geo map, and escalation workflow." },
              { icon: Bot,         title: "Virtual AI Analysts",     desc: "Three-tier AI analyst system: triage, investigation, and strategic advisory." },
              { icon: FileText,    title: "Report Generation",       desc: "7 report types: ORP, DDRS, ERA, TRA, IR, FCR, and crypto tracing." },
              { icon: CheckSquare, title: "Compliance Hub",          desc: "GDPR, ISO 27001, COBIT, NIST, SOC 2, DORA, and PSR/PSD3 frameworks." },
              { icon: Users,       title: "Multi-Portal Access",     desc: "Dedicated portals for requesters, analysts, managers, and administrators." },
              { icon: Database,    title: "Intel Registers",         desc: "Entity graph, country risk register, and subject monitoring profiles." },
              { icon: GitBranch,   title: "Workspace Sharing",       desc: "Clone workspaces, share resources, and onboard new tenants in minutes." },
            ].map(f => (
              <div key={f.title} style={{ background: "oklch(0.130 0.012 250)", border: "1px solid oklch(1 0 0 / 7%)", borderRadius: 8, padding: "16px" }}>
                <div style={{ width: 32, height: 32, borderRadius: 7, background: "oklch(0.620 0.230 250 / 10%)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 10 }}>
                  <f.icon style={{ width: 15, height: 15, color: "oklch(0.720 0.180 250)" }} />
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "oklch(0.920 0.004 250)", marginBottom: 5 }}>{f.title}</div>
                <div style={{ fontSize: 11, color: "oklch(0.540 0.012 250)", lineHeight: 1.55 }}>{f.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* ── CTA ──────────────────────────────────────────────────────────────── */}
        <div style={{ marginTop: 48, textAlign: "center", background: "oklch(0.620 0.230 250 / 8%)", border: "1px solid oklch(0.620 0.230 250 / 20%)", borderRadius: 16, padding: "40px 32px" }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: "oklch(0.920 0.004 250)", marginBottom: 10 }}>Ready to deploy TriveraCore for your team?</h2>
          <p style={{ fontSize: 14, color: "oklch(0.540 0.012 250)", marginBottom: 24, maxWidth: 480, margin: "0 auto 24px" }}>
            Get your team operational in under 24 hours. Full workspace setup, SOPs, and training included.
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              onClick={() => setShowRequestForm(true)}
              style={{ fontSize: 13, fontWeight: 700, color: "oklch(0.095 0.010 250)", background: "oklch(0.720 0.180 250)", border: "none", borderRadius: 8, padding: "11px 24px", cursor: "pointer" }}
            >
              Request Access →
            </button>
            <button
              onClick={() => navigate("/how-it-works")}
              style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.720 0.180 250)", background: "none", border: "1px solid oklch(0.620 0.230 250 / 40%)", borderRadius: 8, padding: "11px 24px", cursor: "pointer" }}
            >
              See How It Works
            </button>
          </div>
        </div>
      </div>

      {/* ── Demo Request Modal ────────────────────────────────────────────────── */}
      {showRequestForm && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}
          onClick={(e) => { if (e.target === e.currentTarget) { setShowRequestForm(false); setFormSubmitted(false); setFormError(""); } }}
        >
          <div style={{ background: "oklch(0.110 0.012 250)", border: "1px solid oklch(1 0 0 / 12%)", borderRadius: 16, padding: 36, width: "100%", maxWidth: 520, maxHeight: "90vh", overflowY: "auto" }}>
            {formSubmitted ? (
              <div style={{ textAlign: "center", padding: "24px 0" }}>
                <div style={{ width: 56, height: 56, borderRadius: "50%", background: "oklch(0.680 0.180 145 / 15%)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" }}>
                  <CheckCircle2 style={{ width: 28, height: 28, color: "oklch(0.760 0.150 145)" }} />
                </div>
                <h3 style={{ fontSize: 20, fontWeight: 800, color: "oklch(0.920 0.004 250)", marginBottom: 10 }}>Request Received!</h3>
                <p style={{ fontSize: 14, color: "oklch(0.540 0.012 250)", lineHeight: 1.6, marginBottom: 24 }}>
                  Thank you, {formData.name}. We'll be in touch at <strong style={{ color: "oklch(0.720 0.180 250)" }}>{formData.email}</strong> within 24 hours to arrange your personalised walkthrough.
                </p>
                <button
                  onClick={() => { setShowRequestForm(false); setFormSubmitted(false); setFormData({ name: "", email: "", organisation: "", teamSize: "", message: "", gdprConsent: false }); }}
                  style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.095 0.010 250)", background: "oklch(0.720 0.180 250)", border: "none", borderRadius: 8, padding: "10px 24px", cursor: "pointer" }}
                >
                  Close
                </button>
              </div>
            ) : (
              <>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
                  <div>
                    <h3 style={{ fontSize: 18, fontWeight: 800, color: "oklch(0.920 0.004 250)", marginBottom: 4 }}>Request Access</h3>
                    <p style={{ fontSize: 12, color: "oklch(0.540 0.012 250)" }}>We'll set up your team workspace within 24 hours.</p>
                  </div>
                  <button
                    onClick={() => { setShowRequestForm(false); setFormError(""); }}
                    style={{ background: "none", border: "none", color: "oklch(0.540 0.012 250)", cursor: "pointer", fontSize: 20, lineHeight: 1, padding: 4 }}
                  >✕</button>
                </div>
                <form onSubmit={handleRequestSubmit}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
                    <div>
                      <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "oklch(0.540 0.012 250)", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>Full Name *</label>
                      <input
                        type="text" required value={formData.name}
                        onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
                        placeholder="Jonathan O'Brien"
                        style={{ width: "100%", background: "oklch(0.140 0.012 250)", border: "1px solid oklch(1 0 0 / 12%)", borderRadius: 8, padding: "9px 12px", fontSize: 13, color: "oklch(0.920 0.004 250)", outline: "none", boxSizing: "border-box" }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "oklch(0.540 0.012 250)", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>Work Email *</label>
                      <input
                        type="email" required value={formData.email}
                        onChange={e => setFormData(p => ({ ...p, email: e.target.value }))}
                        placeholder="you@organisation.com"
                        style={{ width: "100%", background: "oklch(0.140 0.012 250)", border: "1px solid oklch(1 0 0 / 12%)", borderRadius: 8, padding: "9px 12px", fontSize: 13, color: "oklch(0.920 0.004 250)", outline: "none", boxSizing: "border-box" }}
                      />
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
                    <div>
                      <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "oklch(0.540 0.012 250)", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>Organisation</label>
                      <input
                        type="text" value={formData.organisation}
                        onChange={e => setFormData(p => ({ ...p, organisation: e.target.value }))}
                        placeholder="Company or agency name"
                        style={{ width: "100%", background: "oklch(0.140 0.012 250)", border: "1px solid oklch(1 0 0 / 12%)", borderRadius: 8, padding: "9px 12px", fontSize: 13, color: "oklch(0.920 0.004 250)", outline: "none", boxSizing: "border-box" }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "oklch(0.540 0.012 250)", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>Team Size</label>
                      <select
                        value={formData.teamSize}
                        onChange={e => setFormData(p => ({ ...p, teamSize: e.target.value }))}
                        style={{ width: "100%", background: "oklch(0.140 0.012 250)", border: "1px solid oklch(1 0 0 / 12%)", borderRadius: 8, padding: "9px 12px", fontSize: 13, color: formData.teamSize ? "oklch(0.920 0.004 250)" : "oklch(0.400 0.010 250)", outline: "none", boxSizing: "border-box" }}
                      >
                        <option value="">Select team size</option>
                        <option value="1-5">1–5 analysts</option>
                        <option value="6-15">6–15 analysts</option>
                        <option value="16-50">16–50 analysts</option>
                        <option value="50+">50+ analysts</option>
                      </select>
                    </div>
                  </div>
                  <div style={{ marginBottom: 14 }}>
                    <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "oklch(0.540 0.012 250)", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>What are you looking to solve?</label>
                    <textarea
                      value={formData.message} rows={3}
                      onChange={e => setFormData(p => ({ ...p, message: e.target.value }))}
                      placeholder="Describe your current challenges or what you'd like to see in the walkthrough..."
                      style={{ width: "100%", background: "oklch(0.140 0.012 250)", border: "1px solid oklch(1 0 0 / 12%)", borderRadius: 8, padding: "9px 12px", fontSize: 13, color: "oklch(0.920 0.004 250)", outline: "none", resize: "vertical", boxSizing: "border-box", fontFamily: "inherit" }}
                    />
                  </div>
                  <div style={{ marginBottom: 20 }}>
                    <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer" }}>
                      <input
                        type="checkbox" checked={formData.gdprConsent}
                        onChange={e => setFormData(p => ({ ...p, gdprConsent: e.target.checked }))}
                        style={{ marginTop: 2, accentColor: "oklch(0.720 0.180 250)", flexShrink: 0 }}
                      />
                      <span style={{ fontSize: 11, color: "oklch(0.540 0.012 250)", lineHeight: 1.55 }}>
                        I agree that TriveraCore may store and use the information I've provided to contact me about this request. I understand I can withdraw consent at any time. <span style={{ color: "oklch(0.720 0.180 250)" }}>GDPR compliant.</span>
                      </span>
                    </label>
                  </div>
                  {formError && (
                    <div style={{ background: "oklch(0.580 0.240 27 / 10%)", border: "1px solid oklch(0.580 0.240 27 / 30%)", borderRadius: 8, padding: "10px 14px", marginBottom: 14, fontSize: 12, color: "oklch(0.780 0.180 27)" }}>
                      {formError}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={submitLead.isPending}
                    style={{ width: "100%", fontSize: 14, fontWeight: 700, color: "oklch(0.095 0.010 250)", background: submitLead.isPending ? "oklch(0.500 0.100 250)" : "oklch(0.720 0.180 250)", border: "none", borderRadius: 8, padding: "12px 24px", cursor: submitLead.isPending ? "not-allowed" : "pointer" }}
                  >
                    {submitLead.isPending ? "Submitting..." : "Submit Request →"}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
