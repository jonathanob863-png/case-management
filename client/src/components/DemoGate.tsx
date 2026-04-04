/**
 * DemoGate.tsx
 * Paywall gate for the public demo mode.
 * When DEMO_MODE is active (URL param ?demo=1 or session flag):
 *  - Shows a sticky banner at the top of every page
 *  - Intercepts action buttons (downloads, exports, mutations) and shows the RequestAccessModal
 *  - Captures name + email + org as a demo lead via the backend
 *
 * Usage:
 *   Wrap the app in <DemoGateProvider> in main.tsx or App.tsx
 *   Use useDemoGate().requireAccess() before any gated action
 */
import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Lock, X, Loader2, ExternalLink, CheckCircle2, Shield } from "lucide-react";

// ─── Context ─────────────────────────────────────────────────────────────────
interface DemoGateContextValue {
  isDemoMode: boolean;
  hasAccess: boolean;
  requireAccess: (onGranted?: () => void) => void;
  openRequestModal: () => void;
}

const DemoGateContext = createContext<DemoGateContextValue>({
  isDemoMode: false,
  hasAccess: false,
  requireAccess: () => {},
  openRequestModal: () => {},
});

export function useDemoGate() {
  return useContext(DemoGateContext);
}

// ─── Request Access Modal ─────────────────────────────────────────────────────
function RequestAccessModal({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [org, setOrg] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const submitMut = trpc.demo.submitLead.useMutation({
    onSuccess: () => {
      setSubmitted(true);
      toast.success("Request received — we'll be in touch shortly");
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 2500);
    },
    onError: () => {
      toast.error("Something went wrong — please try again");
    },
  });

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    submitMut.mutate({ name: name.trim(), email: email.trim(), organisation: org.trim() });
  }, [name, email, org, submitMut]);

  if (!open) return null;

  const s = {
    overlay: "rgba(0,0,0,0.75)",
    modal: "oklch(0.130 0.012 250)",
    border: "oklch(1 0 0 / 10%)",
    muted: "oklch(0.540 0.012 250)",
    text: "oklch(0.920 0.004 250)",
    input: "oklch(0.095 0.010 250)",
  };

  return (
    <div
      style={{ position: "fixed", inset: 0, background: s.overlay, zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{ background: s.modal, border: `1px solid ${s.border}`, borderRadius: 16, padding: 32, width: "100%", maxWidth: 440, fontFamily: "'Inter', -apple-system, sans-serif" }}>
        {!submitted ? (
          <>
            {/* Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 9, background: "rgba(37,99,235,0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Lock style={{ width: 17, height: 17, color: "#60a5fa" }} />
                  </div>
                  <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: s.text }}>Request Access</h2>
                </div>
                <p style={{ margin: 0, fontSize: 13, color: s.muted, lineHeight: 1.5 }}>
                  This feature is locked in demo mode. Request full access to unlock all platform capabilities.
                </p>
              </div>
              <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: s.muted, padding: 4 }}>
                <X style={{ width: 18, height: 18 }} />
              </button>
            </div>

            {/* Feature highlights */}
            <div style={{ background: "rgba(37,99,235,0.08)", border: "1px solid rgba(37,99,235,0.2)", borderRadius: 10, padding: "12px 16px", marginBottom: 24 }}>
              {["Full case management & reporting", "RAZOR intelligence monitoring", "Compliance & audit tools", "AI-powered report generation", "Google Docs & Word export"].map((f, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: i < 4 ? 6 : 0 }}>
                  <CheckCircle2 style={{ width: 13, height: 13, color: "#60a5fa", flexShrink: 0 }} />
                  <span style={{ fontSize: 13, color: "oklch(0.720 0.012 250)" }}>{f}</span>
                </div>
              ))}
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: s.muted, marginBottom: 6 }}>Full Name *</label>
                <input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  required
                  placeholder="Your full name"
                  style={{ width: "100%", background: s.input, border: `1px solid ${s.border}`, borderRadius: 8, padding: "10px 14px", color: s.text, fontSize: 14, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }}
                />
              </div>
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: s.muted, marginBottom: 6 }}>Work Email *</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  placeholder="you@company.com"
                  style={{ width: "100%", background: s.input, border: `1px solid ${s.border}`, borderRadius: 8, padding: "10px 14px", color: s.text, fontSize: 14, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }}
                />
              </div>
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: s.muted, marginBottom: 6 }}>Organisation</label>
                <input
                  value={org}
                  onChange={e => setOrg(e.target.value)}
                  placeholder="Your company name"
                  style={{ width: "100%", background: s.input, border: `1px solid ${s.border}`, borderRadius: 8, padding: "10px 14px", color: s.text, fontSize: 14, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }}
                />
              </div>
              <button
                type="submit"
                disabled={submitMut.isPending || !name.trim() || !email.trim()}
                style={{ width: "100%", background: "#2563eb", border: "none", borderRadius: 9, padding: "12px", color: "white", fontSize: 14, fontWeight: 700, cursor: submitMut.isPending ? "not-allowed" : "pointer", fontFamily: "inherit", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, opacity: submitMut.isPending ? 0.8 : 1 }}
              >
                {submitMut.isPending && <Loader2 style={{ width: 16, height: 16, animation: "spin 1s linear infinite" }} />}
                Request Full Access
              </button>
            </form>
            <p style={{ margin: "12px 0 0", fontSize: 11, color: s.muted, textAlign: "center" }}>
              We'll respond within 1 business day. No spam, ever.
            </p>
          </>
        ) : (
          <div style={{ textAlign: "center", padding: "20px 0" }}>
            <CheckCircle2 style={{ width: 48, height: 48, color: "#4ade80", margin: "0 auto 16px" }} />
            <h3 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 800, color: s.text }}>Request Received</h3>
            <p style={{ margin: 0, fontSize: 14, color: s.muted, lineHeight: 1.6 }}>
              Thank you! We'll review your request and be in touch within 1 business day.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Demo Banner ──────────────────────────────────────────────────────────────
function DemoBanner({ onRequestAccess }: { onRequestAccess: () => void }) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <div style={{
      position: "fixed", top: 0, left: 0, right: 0, zIndex: 9000,
      background: "linear-gradient(90deg, #1e3a8a 0%, #1d4ed8 100%)",
      borderBottom: "1px solid rgba(255,255,255,0.1)",
      padding: "10px 20px",
      display: "flex", alignItems: "center", justifyContent: "center", gap: 16,
      fontFamily: "'Inter', -apple-system, sans-serif",
    }}>
      <Shield style={{ width: 15, height: 15, color: "#93c5fd", flexShrink: 0 }} />
      <span style={{ fontSize: 13, color: "rgba(255,255,255,0.9)", fontWeight: 500 }}>
        You are viewing a <strong>read-only demo</strong> — features and downloads are locked.
      </span>
      <button
        onClick={onRequestAccess}
        style={{ background: "var(--card)", border: "none", borderRadius: 6, padding: "5px 14px", fontSize: 12, fontWeight: 700, color: "#1d4ed8", cursor: "pointer", fontFamily: "inherit", flexShrink: 0 }}
      >
        Request Access
      </button>
      <button
        onClick={() => setDismissed(true)}
        style={{ background: "none", border: "none", cursor: "pointer", color: "rgba(255,255,255,0.5)", padding: 2, marginLeft: 4 }}
      >
        <X style={{ width: 14, height: 14 }} />
      </button>
    </div>
  );
}

// ─── Provider ─────────────────────────────────────────────────────────────────
export function DemoGateProvider({ children }: { children: ReactNode }) {
  const [isDemoMode] = useState(() => {
    if (typeof window === "undefined") return false;
    const params = new URLSearchParams(window.location.search);
    return params.has("demo") || sessionStorage.getItem("demo_mode") === "1";
  });
  const [hasAccess, setHasAccess] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [pendingCallback, setPendingCallback] = useState<(() => void) | null>(null);

  // Store demo mode in session so it persists across navigation
  useEffect(() => {
    if (isDemoMode) sessionStorage.setItem("demo_mode", "1");
  }, [isDemoMode]);

  const requireAccess = useCallback((onGranted?: () => void) => {
    if (!isDemoMode || hasAccess) {
      onGranted?.();
      return;
    }
    setPendingCallback(() => onGranted ?? null);
    setModalOpen(true);
  }, [isDemoMode, hasAccess]);

  const openRequestModal = useCallback(() => {
    setModalOpen(true);
  }, []);

  const handleAccessGranted = useCallback(() => {
    setHasAccess(true);
    pendingCallback?.();
    setPendingCallback(null);
  }, [pendingCallback]);

  return (
    <DemoGateContext.Provider value={{ isDemoMode, hasAccess, requireAccess, openRequestModal }}>
      {isDemoMode && !hasAccess && <DemoBanner onRequestAccess={openRequestModal} />}
      {isDemoMode && !hasAccess && (
        <div style={{ height: 44 }} /> /* spacer for fixed banner */
      )}
      {children}
      <RequestAccessModal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setPendingCallback(null); }}
        onSuccess={handleAccessGranted}
      />
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </DemoGateContext.Provider>
  );
}
