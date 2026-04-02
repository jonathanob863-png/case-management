/**
 * Unified Training Portal
 * Merges: Onboarding (13-week curriculum), TrainingPortal (learning tracks), Videos
 * Three tabs: Curriculum | Learning Tracks | Videos
 */
import { useState } from "react";
import { BookOpen, GraduationCap, Play, ChevronRight, CheckCircle2, Clock, ExternalLink, Award, Zap, BarChart2, Users, FileText } from "lucide-react";
import Onboarding from "./Onboarding";
import TrainingPortal from "./TrainingPortal";
import Videos from "./Videos";

type Tab = "curriculum" | "tracks" | "videos";

const TABS: { id: Tab; label: string; icon: React.ElementType; desc: string; badge?: string }[] = [
  {
    id: "curriculum",
    label: "13-Week Curriculum",
    icon: BookOpen,
    desc: "Structured onboarding programme with daily tasks, quizzes, and competency milestones.",
    badge: "Onboarding",
  },
  {
    id: "tracks",
    label: "Learning Tracks",
    icon: GraduationCap,
    desc: "4-week accelerated and 8-week standard tracks with modules, quizzes, and practice assignments.",
    badge: "Self-paced",
  },
  {
    id: "videos",
    label: "Video Library",
    icon: Play,
    desc: "Portal walkthrough videos covering all dashboards and key workflows.",
    badge: "Reference",
  },
];

export default function UnifiedTraining() {
  const [tab, setTab] = useState<Tab>("curriculum");

  return (
    <div style={{ minHeight: "100vh", background: "oklch(0.095 0.010 250)", color: "oklch(0.920 0.004 250)", fontFamily: "'Inter', -apple-system, sans-serif" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "36px 32px 64px" }}>

        {/* ── Header ─────────────────────────────────────────────────────────── */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 9, background: "oklch(0.620 0.230 250 / 15%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <GraduationCap style={{ width: 18, height: 18, color: "oklch(0.720 0.180 250)" }} />
            </div>
            <div>
              <h1 style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em", color: "oklch(0.920 0.004 250)", margin: 0 }}>
                Training Portal
              </h1>
              <p style={{ fontSize: 12, color: "oklch(0.540 0.012 250)", margin: 0 }}>
                Onboarding curriculum, learning tracks, and reference videos — all in one place.
              </p>
            </div>
          </div>
        </div>

        {/* ── Tab bar ─────────────────────────────────────────────────────────── */}
        <div style={{
          display: "flex", gap: 6, marginBottom: 32,
          background: "oklch(0.130 0.012 250)",
          border: "1px solid oklch(1 0 0 / 7%)",
          borderRadius: 10, padding: 5,
          width: "fit-content",
        }}>
          {TABS.map(t => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                style={{
                  display: "flex", alignItems: "center", gap: 7,
                  padding: "8px 16px", borderRadius: 7, border: "none", cursor: "pointer",
                  fontFamily: "inherit", fontSize: 13, fontWeight: active ? 600 : 500,
                  background: active ? "oklch(0.620 0.230 250)" : "transparent",
                  color: active ? "white" : "oklch(0.620 0.012 250)",
                  transition: "all 0.15s",
                }}
              >
                <Icon style={{ width: 14, height: 14 }} />
                {t.label}
                {t.badge && (
                  <span style={{
                    fontSize: 9, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase",
                    padding: "1px 6px", borderRadius: 4,
                    background: active ? "rgba(255,255,255,0.2)" : "oklch(0.620 0.230 250 / 15%)",
                    color: active ? "white" : "oklch(0.620 0.230 250)",
                  }}>
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ── Tab description ─────────────────────────────────────────────────── */}
        <div style={{
          background: "oklch(0.130 0.012 250)",
          border: "1px solid oklch(1 0 0 / 7%)",
          borderRadius: 8, padding: "10px 16px", marginBottom: 28,
          fontSize: 12, color: "oklch(0.580 0.012 250)",
        }}>
          {TABS.find(t => t.id === tab)?.desc}
        </div>

        {/* ── Tab content ─────────────────────────────────────────────────────── */}
        <div>
          {tab === "curriculum" && <Onboarding />}
          {tab === "tracks" && <TrainingPortal />}
          {tab === "videos" && <Videos />}
        </div>
      </div>
    </div>
  );
}
