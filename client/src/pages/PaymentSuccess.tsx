/**
 * PaymentSuccess — shown after a successful Stripe checkout redirect
 */
import { CheckCircle2, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { STALE_STANDARD } from "../lib/queryConfig";

export default function PaymentSuccess() {
  const { user, isAuthenticated } = useAuth();
  const { data: subscription, isLoading } = trpc.stripe.getSubscriptionStatus.useQuery(
    undefined, { staleTime: STALE_STANDARD, enabled: isAuthenticated });

  return (
    <div style={{ minHeight: "100vh", background: "var(--background)", color: "var(--foreground)", fontFamily: "'Inter', -apple-system, sans-serif", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ maxWidth: 520, textAlign: "center", padding: 40 }}>
        <div style={{ width: 72, height: 72, borderRadius: "50%", background: "oklch(0.680 0.180 145 / 15%)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px" }}>
          <CheckCircle2 size={36} style={{ color: "oklch(0.680 0.180 145)" }} />
        </div>

        <h1 style={{ fontSize: 32, fontWeight: 900, letterSpacing: "-0.03em", margin: "0 0 12px" }}>
          Payment Successful
        </h1>

        <p style={{ fontSize: 15, color: "oklch(0.580 0.012 250)", lineHeight: 1.6, margin: "0 0 32px" }}>
          Thank you for subscribing to TriveraCore. Your workspace is being provisioned and will be ready in a few moments.
        </p>

        {isLoading ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, color: "oklch(0.580 0.012 250)", fontSize: 13 }}>
            <Loader2 size={16} className="animate-spin" />
            Loading subscription details...
          </div>
        ) : subscription?.plan ? (
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20, marginBottom: 32, textAlign: "left" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--primary)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Your Plan</div>
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>{subscription.plan}</div>
            <div style={{ fontSize: 13, color: "oklch(0.580 0.012 250)" }}>
              Status: <span style={{ color: "oklch(0.680 0.180 145)", fontWeight: 600 }}>{subscription.status || "Active"}</span>
            </div>
          </div>
        ) : null}

        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <Button onClick={() => window.location.href = "/hub"} className="gap-2">
            Go to Dashboard <ArrowRight size={13} />
          </Button>
          <Button variant="outline" onClick={() => window.location.href = "/payments"} style={{ borderColor: "var(--border)", color: "oklch(0.720 0.008 250)" }}>
            View Payment History
          </Button>
        </div>

        <p style={{ fontSize: 11, color: "oklch(0.480 0.008 250)", marginTop: 32, lineHeight: 1.5 }}>
          Need help? Contact <a href="mailto:support@triveracore.com" style={{ color: "var(--primary)", textDecoration: "none" }}>support@triveracore.com</a>
        </p>
      </div>
    </div>
  );
}
