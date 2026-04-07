/**
 * BookDemo.tsx — Public page for booking a TriveraCore platform demo.
 * Features: date/time picker, interest selection, team details, owner notification.
 */
import { useState, useMemo } from "react";
import {
  Calendar, Clock, Users, Building2, Mail, Phone, MessageSquare,
  CheckCircle2, ArrowRight, Loader2, Shield, BarChart2, Layers,
  Globe, FileText, Zap, ChevronRight, Briefcase
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

/* ─── Interest areas for checkbox selection ─────────────────────────────── */
const INTEREST_AREAS = [
  { id: "osint", label: "OSINT & Threat Intelligence", icon: Globe },
  { id: "cases", label: "Case Management", icon: Briefcase },
  { id: "compliance", label: "GRC & Compliance", icon: Shield },
  { id: "screening", label: "Sanctions & PEP Screening", icon: FileText },
  { id: "due-diligence", label: "Due Diligence & Investigations", icon: BarChart2 },
  { id: "ai-analysts", label: "AI Analyst Suite", icon: Zap },
  { id: "reporting", label: "Reporting & Weekly Recaps", icon: Layers },
  { id: "full-platform", label: "Full Platform Overview", icon: Users },
];

const TEAM_SIZES = ["1–10", "11–25", "26–50", "51–200", "200+"];

const TIME_SLOTS = [
  "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "12:00", "12:30", "13:00", "13:30", "14:00", "14:30",
  "15:00", "15:30", "16:00", "16:30", "17:00",
];

const BENEFITS = [
  { icon: Clock, title: "30-Minute Session", desc: "Focused walkthrough tailored to your use case" },
  { icon: Users, title: "Bring Your Team", desc: "Invite colleagues — no limit on attendees" },
  { icon: Shield, title: "No Obligation", desc: "No sales pressure, no credit card required" },
  { icon: Zap, title: "Live Platform", desc: "See real data, real workflows, real AI in action" },
];

/** Generate the next 14 available weekdays */
function getAvailableDates(): { label: string; value: string }[] {
  const dates: { label: string; value: string }[] = [];
  const now = new Date();
  let d = new Date(now);
  d.setDate(d.getDate() + 1); // Start from tomorrow
  while (dates.length < 14) {
    const day = d.getDay();
    if (day !== 0 && day !== 6) {
      const label = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
      const value = d.toISOString().split("T")[0];
      dates.push({ label, value });
    }
    d.setDate(d.getDate() + 1);
  }
  return dates;
}

export default function BookDemo() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [teamSize, setTeamSize] = useState("");
  const [phone, setPhone] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [refNumber, setRefNumber] = useState("");

  const availableDates = useMemo(() => getAvailableDates(), []);
  const timezone = useMemo(() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return "UTC"; }
  }, []);

  const mutation = trpc.demoBooking.book.useMutation({
    onSuccess: (data) => {
      setSubmitted(true);
      setRefNumber(data.refNumber);
      toast.success("Demo booking submitted successfully.");
    },
    onError: (err) => {
      toast.error(err.message || "Booking failed. Please try again.");
    },
  });

  const toggleInterest = (id: string) => {
    setInterests((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !company) {
      toast.error("Please fill in your name, email, and company.");
      return;
    }
    mutation.mutate({
      name, email, company, role, teamSize, phone,
      preferredDate: selectedDate || undefined,
      preferredTime: selectedTime || undefined,
      timezone,
      interests: interests.length > 0 ? interests : undefined,
      message: message || undefined,
    });
  };

  const bg = "oklch(0.13 0.015 250)";
  const cardBg = "oklch(0.16 0.012 250)";
  const border = "oklch(0.25 0.012 250)";
  const muted = "oklch(0.55 0.012 250)";
  const accent = "oklch(0.72 0.19 163)";

  return (
    <div style={{ minHeight: "100vh", background: bg, color: "var(--foreground)" }}>
      {/* ─── Nav ─────────────────────────────────────────────────────────── */}
      <nav style={{ borderBottom: `1px solid ${border}`, padding: "16px 40px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <a href="/" style={{ textDecoration: "none" }}>
          <div style={{ fontSize: 18, fontWeight: 900, letterSpacing: "-0.04em", color: "var(--foreground)" }}>
            Trivera<span style={{ color: accent }}>Core</span>
          </div>
        </a>
        <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
          <a href="/" style={{ fontSize: 13, color: muted, textDecoration: "none" }}>Platform</a>
          <a href="/pricing" style={{ fontSize: 13, color: muted, textDecoration: "none" }}>Pricing</a>
          <a href="/compare" style={{ fontSize: 13, color: muted, textDecoration: "none" }}>Compare</a>
          <a href="/case-studies" style={{ fontSize: 13, color: muted, textDecoration: "none" }}>Case Studies</a>
          <a href="/book-demo" style={{ fontSize: 13, color: "var(--foreground)", textDecoration: "none", fontWeight: 600 }}>Book a Demo</a>
          <a href="/hub" style={{ fontSize: 13, color: muted, textDecoration: "none" }}>Sign In</a>
        </div>
      </nav>

      {/* ─── Hero ────────────────────────────────────────────────────────── */}
      <section style={{ textAlign: "center", padding: "64px 40px 32px" }}>
        <div style={{
          display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 16px",
          borderRadius: 999, border: `1px solid ${accent}33`, background: `${accent}11`,
          fontSize: 13, fontWeight: 600, color: accent, marginBottom: 24,
        }}>
          <Calendar size={14} /> Book Your Demo
        </div>
        <h1 style={{
          fontSize: "clamp(32px, 5vw, 52px)", fontWeight: 900, letterSpacing: "-0.03em",
          lineHeight: 1.1, maxWidth: 700, margin: "0 auto 16px",
        }}>
          See TriveraCore<br /><span style={{ color: accent }}>In Action</span>
        </h1>
        <p style={{ fontSize: 17, color: muted, maxWidth: 560, margin: "0 auto 40px", lineHeight: 1.6 }}>
          30-minute personalised walkthrough of the unified intelligence platform.
          Choose your date, pick your focus areas, and we will tailor the session to your team.
        </p>

        {/* Benefits row */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, maxWidth: 800, margin: "0 auto 48px" }}>
          {BENEFITS.map((b) => (
            <div key={b.title} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: `${accent}15`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <b.icon size={18} style={{ color: accent }} />
              </div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{b.title}</div>
              <div style={{ fontSize: 12, color: muted, lineHeight: 1.4 }}>{b.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Main Form ───────────────────────────────────────────────────── */}
      <section style={{ maxWidth: 960, margin: "0 auto", padding: "0 40px 80px" }}>
        {!submitted ? (
          <form onSubmit={handleSubmit}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 32 }}>
              {/* Left column: Contact details */}
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 24, letterSpacing: "-0.02em" }}>
                  <Users size={18} style={{ display: "inline", marginRight: 8, verticalAlign: "middle", color: accent }} />
                  Your Details
                </h2>

                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  {/* Name */}
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6, display: "block" }}>Full Name *</label>
                    <input
                      type="text" value={name} onChange={(e) => setName(e.target.value)} required
                      placeholder="Jane Smith"
                      style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: `1px solid ${border}`, background: cardBg, color: "var(--foreground)", fontSize: 14, outline: "none" }}
                    />
                  </div>
                  {/* Email */}
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6, display: "block" }}>Work Email *</label>
                    <input
                      type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
                      placeholder="jane@company.com"
                      style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: `1px solid ${border}`, background: cardBg, color: "var(--foreground)", fontSize: 14, outline: "none" }}
                    />
                  </div>
                  {/* Company */}
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6, display: "block" }}>Company *</label>
                    <input
                      type="text" value={company} onChange={(e) => setCompany(e.target.value)} required
                      placeholder="Acme Corp"
                      style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: `1px solid ${border}`, background: cardBg, color: "var(--foreground)", fontSize: 14, outline: "none" }}
                    />
                  </div>
                  {/* Role */}
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6, display: "block" }}>Your Role</label>
                    <input
                      type="text" value={role} onChange={(e) => setRole(e.target.value)}
                      placeholder="Head of Intelligence"
                      style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: `1px solid ${border}`, background: cardBg, color: "var(--foreground)", fontSize: 14, outline: "none" }}
                    />
                  </div>
                  {/* Phone */}
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6, display: "block" }}>Phone (optional)</label>
                    <input
                      type="tel" value={phone} onChange={(e) => setPhone(e.target.value)}
                      placeholder="+44 7700 900000"
                      style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: `1px solid ${border}`, background: cardBg, color: "var(--foreground)", fontSize: 14, outline: "none" }}
                    />
                  </div>
                  {/* Team size */}
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6, display: "block" }}>Team Size</label>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {TEAM_SIZES.map((s) => (
                        <button
                          key={s} type="button" onClick={() => setTeamSize(s)}
                          style={{
                            padding: "6px 14px", borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: "pointer",
                            border: `1px solid ${teamSize === s ? accent : border}`,
                            background: teamSize === s ? `${accent}20` : "transparent",
                            color: teamSize === s ? accent : muted,
                          }}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right column: Date/Time + Interests */}
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 24, letterSpacing: "-0.02em" }}>
                  <Calendar size={18} style={{ display: "inline", marginRight: 8, verticalAlign: "middle", color: accent }} />
                  Preferred Schedule
                </h2>

                {/* Date picker */}
                <div style={{ marginBottom: 24 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8, display: "block" }}>Select a Date</label>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
                    {availableDates.map((d) => (
                      <button
                        key={d.value} type="button" onClick={() => setSelectedDate(d.value)}
                        style={{
                          padding: "8px 4px", borderRadius: 8, fontSize: 11, fontWeight: 600, cursor: "pointer",
                          border: `1px solid ${selectedDate === d.value ? accent : border}`,
                          background: selectedDate === d.value ? `${accent}20` : "transparent",
                          color: selectedDate === d.value ? accent : "var(--foreground)",
                          textAlign: "center", lineHeight: 1.3,
                        }}
                      >
                        {d.label.split(" ").map((part, i) => <div key={i}>{part}</div>)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Time slots */}
                <div style={{ marginBottom: 24 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8, display: "block" }}>
                    Select a Time ({timezone})
                  </label>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {TIME_SLOTS.map((t) => (
                      <button
                        key={t} type="button" onClick={() => setSelectedTime(t)}
                        style={{
                          padding: "6px 12px", borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer",
                          border: `1px solid ${selectedTime === t ? accent : border}`,
                          background: selectedTime === t ? `${accent}20` : "transparent",
                          color: selectedTime === t ? accent : muted,
                        }}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Interest areas */}
                <div style={{ marginBottom: 24 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8, display: "block" }}>
                    What would you like to see? (select all that apply)
                  </label>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    {INTEREST_AREAS.map((area) => {
                      const selected = interests.includes(area.id);
                      return (
                        <button
                          key={area.id} type="button" onClick={() => toggleInterest(area.id)}
                          style={{
                            display: "flex", alignItems: "center", gap: 10, padding: "10px 14px",
                            borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer", textAlign: "left",
                            border: `1px solid ${selected ? accent : border}`,
                            background: selected ? `${accent}12` : "transparent",
                            color: selected ? accent : "var(--foreground)",
                          }}
                        >
                          <area.icon size={16} style={{ color: selected ? accent : muted, flexShrink: 0 }} />
                          {area.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: muted, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6, display: "block" }}>Additional Notes</label>
                  <textarea
                    value={message} onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us about your current setup, specific challenges, or questions you'd like addressed..."
                    rows={3}
                    style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: `1px solid ${border}`, background: cardBg, color: "var(--foreground)", fontSize: 14, outline: "none", resize: "vertical" }}
                  />
                </div>
              </div>
            </div>

            {/* Submit */}
            <div style={{ textAlign: "center", marginTop: 40 }}>
              <Button
                type="submit" disabled={mutation.isPending}
                style={{
                  background: accent, color: "#000", fontWeight: 700, fontSize: 15,
                  padding: "14px 40px", borderRadius: 10, border: "none", cursor: "pointer",
                }}
              >
                {mutation.isPending ? (
                  <><Loader2 size={16} className="animate-spin" style={{ marginRight: 8 }} /> Booking...</>
                ) : (
                  <>Book Your Demo <ArrowRight size={16} style={{ marginLeft: 8 }} /></>
                )}
              </Button>
              <p style={{ fontSize: 12, color: muted, marginTop: 12 }}>
                We will confirm your slot within 24 hours. No credit card required.
              </p>
            </div>
          </form>
        ) : (
          /* ─── Success state ────────────────────────────────────────────── */
          <div style={{ textAlign: "center", padding: "48px 0" }}>
            <div style={{
              width: 64, height: 64, borderRadius: "50%", background: `${accent}20`,
              display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px",
            }}>
              <CheckCircle2 size={32} style={{ color: accent }} />
            </div>
            <h2 style={{ fontSize: 28, fontWeight: 900, marginBottom: 12, letterSpacing: "-0.02em" }}>
              Demo Booked!
            </h2>
            <p style={{ fontSize: 15, color: muted, maxWidth: 480, margin: "0 auto 8px", lineHeight: 1.6 }}>
              Your reference number is <strong style={{ color: "var(--foreground)" }}>{refNumber}</strong>.
              We will confirm your {selectedDate && selectedTime ? `${selectedDate} at ${selectedTime}` : "preferred"} slot within 24 hours.
            </p>
            <p style={{ fontSize: 14, color: muted, marginBottom: 32 }}>
              A confirmation will be sent to <strong style={{ color: "var(--foreground)" }}>{email}</strong>.
            </p>
            <div style={{ display: "flex", gap: 16, justifyContent: "center" }}>
              <a href="/pricing" style={{ textDecoration: "none" }}>
                <Button variant="outline" style={{ borderColor: border, color: "var(--foreground)" }}>
                  View Pricing <ChevronRight size={12} style={{ marginLeft: 4 }} />
                </Button>
              </a>
              <a href="/white-paper" style={{ textDecoration: "none" }}>
                <Button variant="outline" style={{ borderColor: border, color: "var(--foreground)" }}>
                  Download White Paper <ChevronRight size={12} style={{ marginLeft: 4 }} />
                </Button>
              </a>
            </div>
          </div>
        )}
      </section>

      {/* ─── Footer ──────────────────────────────────────────────────────── */}
      <footer style={{ borderTop: `1px solid ${border}`, padding: "24px 40px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 12, color: muted }}>
          &copy; {new Date().getFullYear()} TriveraCore — Unified Intelligence Operations Platform
        </span>
        <div style={{ display: "flex", gap: 20 }}>
          <a href="/pricing" style={{ fontSize: 12, color: muted, textDecoration: "none" }}>Pricing</a>
          <a href="/compare" style={{ fontSize: 12, color: muted, textDecoration: "none" }}>Compare</a>
          <a href="/case-studies" style={{ fontSize: 12, color: muted, textDecoration: "none" }}>Case Studies</a>
          <a href="/white-paper" style={{ fontSize: 12, color: muted, textDecoration: "none" }}>White Paper</a>
        </div>
      </footer>
    </div>
  );
}
