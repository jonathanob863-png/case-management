/**
 * Payments — payment history and subscription management page
 */
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
// Auth redirects to local email/password login
import {
  CreditCard, Calendar, CheckCircle2, XCircle, Clock,
  ArrowRight, Loader2, Receipt, AlertCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { STALE_STANDARD } from "../lib/queryConfig";

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { bg: string; color: string; icon: React.ReactNode }> = {
    "checkout.session.completed": { bg: "oklch(0.680 0.180 145 / 15%)", color: "oklch(0.680 0.180 145)", icon: <CheckCircle2 size={11} /> },
    "invoice.paid": { bg: "oklch(0.680 0.180 145 / 15%)", color: "oklch(0.680 0.180 145)", icon: <CheckCircle2 size={11} /> },
    "subscription.updated": { bg: "oklch(0.720 0.180 250 / 15%)", color: "oklch(0.720 0.180 250)", icon: <Clock size={11} /> },
    "subscription.deleted": { bg: "oklch(0.680 0.180 25 / 15%)", color: "oklch(0.680 0.180 25)", icon: <XCircle size={11} /> },
    "invoice.payment_failed": { bg: "oklch(0.680 0.180 25 / 15%)", color: "oklch(0.680 0.180 25)", icon: <AlertCircle size={11} /> },
  };
  const c = config[status] || { bg: "oklch(0.5 0 0 / 10%)", color: "oklch(0.5 0 0)", icon: <Clock size={11} /> };
  const label = status.replace("checkout.session.", "").replace("invoice.", "").replace("subscription.", "sub.");

  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 6, background: c.bg, color: c.color, fontSize: 11, fontWeight: 600, textTransform: "capitalize" }}>
      {c.icon} {label}
    </span>
  );
}

export default function Payments() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { data: history, isLoading } = trpc.stripe.getPaymentHistory.useQuery(
    undefined, { staleTime: STALE_STANDARD, enabled: isAuthenticated });
  const { data: subscription } = trpc.stripe.getSubscriptionStatus.useQuery(
    undefined, { staleTime: STALE_STANDARD, enabled: isAuthenticated });

  if (authLoading) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--background)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Loader2 size={24} className="animate-spin" style={{ color: "var(--primary)" }} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--background)", color: "var(--foreground)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', -apple-system, sans-serif" }}>
        <div style={{ textAlign: "center", maxWidth: 400 }}>
          <CreditCard size={40} style={{ color: "var(--primary)", marginBottom: 16 }} />
          <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>Sign in to view payments</h2>
          <p style={{ fontSize: 14, color: "oklch(0.580 0.012 250)", marginBottom: 24 }}>
            You need to be signed in to view your payment history and subscription details.
          </p>
          <Button onClick={() => { window.location.href = "/login"; }} className="gap-2">
            Sign In <ArrowRight size={13} />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--background)", color: "var(--foreground)", fontFamily: "'Inter', -apple-system, sans-serif" }}>
      {/* Nav */}
      <nav style={{ borderBottom: "1px solid oklch(1 0 0 / 7%)", padding: "16px 40px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <a href="/" style={{ textDecoration: "none" }}>
          <div style={{ fontSize: 18, fontWeight: 900, letterSpacing: "-0.04em", color: "var(--foreground)" }}>
            Trivera<span style={{ color: "var(--primary)" }}>Core</span>
          </div>
        </a>
        <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
          <a href="/hub" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Dashboard</a>
          <a href="/pricing" style={{ fontSize: 13, color: "oklch(0.620 0.012 250)", textDecoration: "none" }}>Pricing</a>
          <a href="/payments" style={{ fontSize: 13, color: "var(--foreground)", textDecoration: "none", fontWeight: 600 }}>Payments</a>
        </div>
      </nav>

      <div style={{ maxWidth: 900, margin: "0 auto", padding: "48px 32px" }}>
        <h1 style={{ fontSize: 28, fontWeight: 900, letterSpacing: "-0.03em", margin: "0 0 8px" }}>
          Payment History
        </h1>
        <p style={{ fontSize: 14, color: "oklch(0.580 0.012 250)", margin: "0 0 32px" }}>
          View your subscription status and transaction history.
        </p>

        {/* Subscription status card */}
        {subscription && (
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 24, marginBottom: 32, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--primary)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Current Subscription</div>
              <div style={{ fontSize: 20, fontWeight: 800 }}>{subscription.plan || "No active plan"}</div>
              <div style={{ fontSize: 13, color: "oklch(0.580 0.012 250)", marginTop: 4 }}>
                Status: <span style={{ color: subscription.status === "active" ? "oklch(0.680 0.180 145)" : "oklch(0.680 0.180 25)", fontWeight: 600 }}>{subscription.status || "Inactive"}</span>
              </div>
            </div>
            <Button variant="outline" onClick={() => window.location.href = "/pricing"} style={{ borderColor: "var(--border)", color: "oklch(0.720 0.008 250)" }} className="gap-2">
              Manage Plan <ArrowRight size={13} />
            </Button>
          </div>
        )}

        {/* Payment history table */}
        {isLoading ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: 48, color: "oklch(0.580 0.012 250)", fontSize: 13 }}>
            <Loader2 size={16} className="animate-spin" />
            Loading payment history...
          </div>
        ) : !history || history.length === 0 ? (
          <div style={{ textAlign: "center", padding: "64px 32px", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12 }}>
            <Receipt size={40} style={{ color: "oklch(0.480 0.008 250)", marginBottom: 16 }} />
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>No payments yet</h3>
            <p style={{ fontSize: 13, color: "oklch(0.580 0.012 250)", marginBottom: 24 }}>
              Your payment history will appear here once you subscribe to a plan.
            </p>
            <Button onClick={() => window.location.href = "/pricing"} className="gap-2">
              View Plans <ArrowRight size={13} />
            </Button>
          </div>
        ) : (
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <th style={{ textAlign: "left", padding: "12px 16px", fontSize: 11, fontWeight: 700, color: "oklch(0.480 0.008 250)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Date</th>
                  <th style={{ textAlign: "left", padding: "12px 16px", fontSize: 11, fontWeight: 700, color: "oklch(0.480 0.008 250)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Event</th>
                  <th style={{ textAlign: "left", padding: "12px 16px", fontSize: 11, fontWeight: 700, color: "oklch(0.480 0.008 250)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Plan</th>
                  <th style={{ textAlign: "left", padding: "12px 16px", fontSize: 11, fontWeight: 700, color: "oklch(0.480 0.008 250)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Event ID</th>
                </tr>
              </thead>
              <tbody>
                {history.map((evt: any, i: number) => (
                  <tr key={evt.eventId || i} style={{ borderBottom: i < history.length - 1 ? "1px solid oklch(1 0 0 / 5%)" : "none" }}>
                    <td style={{ padding: "12px 16px", fontSize: 13 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <Calendar size={12} style={{ color: "oklch(0.480 0.008 250)" }} />
                        {evt.createdAt ? new Date(Number(evt.createdAt)).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                      </div>
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      <StatusBadge status={evt.eventType || ""} />
                    </td>
                    <td style={{ padding: "12px 16px", fontSize: 13, color: "oklch(0.720 0.008 250)" }}>
                      {evt.planId || "—"}
                    </td>
                    <td style={{ padding: "12px 16px", fontSize: 11, color: "oklch(0.480 0.008 250)", fontFamily: "monospace" }}>
                      {evt.eventId ? evt.eventId.slice(0, 20) + "..." : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ marginTop: 32, fontSize: 11, color: "oklch(0.480 0.008 250)", textAlign: "center" }}>
          Payments are processed securely by <a href="https://stripe.com" target="_blank" rel="noopener noreferrer" style={{ color: "var(--primary)", textDecoration: "none" }}>Stripe</a>. For billing queries, contact <a href="mailto:billing@triveracore.com" style={{ color: "var(--primary)", textDecoration: "none" }}>billing@triveracore.com</a>.
        </div>
      </div>
    </div>
  );
}
