/**
 * Tenant Onboarding Wizard
 * Public page — accessed via invite link: /onboard?token=<token>
 * Steps: 1) Verify invite → 2) Sign in → 3) Workspace setup → 4) Done
 */
import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { toast } from "sonner";
import { Building2, CheckCircle2, Shield, Users, Zap, ArrowRight, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";

type Step = "loading" | "invalid" | "verify" | "signin" | "setup" | "done";

export default function TenantOnboard() {
  const token = new URLSearchParams(window.location.search).get("token") ?? "";
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [step, setStep] = useState<Step>("loading");
  const [workspaceName, setWorkspaceName] = useState("");

  const { data: invite, isLoading: inviteLoading } = trpc.saas.getInvite.useQuery(
    { token },
    { enabled: !!token, retry: false }
  );

  const acceptInvite = trpc.saas.acceptInvite.useMutation({
    onSuccess: () => setStep("done"),
    onError: (e) => toast.error(e.message),
  });

  useEffect(() => {
    if (inviteLoading || authLoading) return;
    if (!token || !invite) { setStep("invalid"); return; }
    if (!isAuthenticated) { setStep("signin"); return; }
    setStep("setup");
  }, [invite, inviteLoading, isAuthenticated, authLoading, token]);

  const cardStyle: React.CSSProperties = {
    maxWidth: 480, margin: "0 auto",
    background: "oklch(0.130 0.012 250)",
    border: "1px solid oklch(1 0 0 / 8%)",
    borderRadius: 14, padding: 36,
  };

  return (
    <div style={{ minHeight: "100vh", background: "oklch(0.095 0.010 250)", color: "oklch(0.920 0.004 250)", fontFamily: "'Inter', sans-serif", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24 }}>

      {/* TriveraCore wordmark */}
      <div style={{ marginBottom: 32, textAlign: "center" }}>
        <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: "-0.04em", color: "oklch(0.920 0.004 250)" }}>
          CL<span style={{ color: "oklch(0.620 0.230 250)" }}>A</span>RIX
        </div>
        <div style={{ fontSize: 11, color: "oklch(0.540 0.012 250)", marginTop: 2 }}>Intelligence Operations Platform</div>
      </div>

      {/* Loading */}
      {(step === "loading") && (
        <div style={cardStyle}>
          <div style={{ textAlign: "center", color: "oklch(0.540 0.012 250)", fontSize: 14 }}>Verifying invite...</div>
        </div>
      )}

      {/* Invalid */}
      {step === "invalid" && (
        <div style={cardStyle}>
          <div style={{ textAlign: "center" }}>
            <div style={{ width: 48, height: 48, borderRadius: "50%", background: "oklch(0.580 0.240 27 / 15%)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
              <Shield size={22} style={{ color: "oklch(0.700 0.200 27)" }} />
            </div>
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: "0 0 8px" }}>Invite Not Found</h2>
            <p style={{ fontSize: 13, color: "oklch(0.540 0.012 250)", margin: 0 }}>
              This invite link is invalid, expired, or has already been used. Please contact your TriveraCore administrator for a new link.
            </p>
          </div>
        </div>
      )}

      {/* Sign in required */}
      {step === "signin" && invite && (
        <div style={cardStyle}>
          <div style={{ textAlign: "center", marginBottom: 24 }}>
            <div style={{ width: 48, height: 48, borderRadius: 12, background: "oklch(0.620 0.230 250 / 15%)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}>
              <Building2 size={22} style={{ color: "oklch(0.720 0.180 250)" }} />
            </div>
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: "0 0 6px" }}>You're invited to join</h2>
            <div style={{ fontSize: 20, fontWeight: 800, color: "oklch(0.720 0.180 250)", margin: "0 0 6px" }}>{invite.tenantName}</div>
            <div style={{ fontSize: 12, color: "oklch(0.540 0.012 250)" }}>
              Role: <strong style={{ color: "oklch(0.820 0.008 250)" }}>{invite.role}</strong>
              {invite.industry && ` · ${invite.industry}`}
            </div>
          </div>
          <div style={{ background: "oklch(0.095 0.010 250)", borderRadius: 8, padding: "12px 16px", marginBottom: 20, fontSize: 12, color: "oklch(0.580 0.012 250)" }}>
            Sign in to your TriveraCore account to accept this invitation and access your workspace.
          </div>
          <a href={`${getLoginUrl()}&returnPath=${encodeURIComponent(`/onboard?token=${token}`)}`} style={{ display: "block", textDecoration: "none" }}>
            <Button className="w-full gap-2">
              <LogIn size={14} /> Sign In to Accept Invite
            </Button>
          </a>
        </div>
      )}

      {/* Setup workspace */}
      {step === "setup" && invite && (
        <div style={cardStyle}>
          <div style={{ marginBottom: 24 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.620 0.012 250)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Step 2 of 2</div>
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: "0 0 4px" }}>Confirm Your Workspace</h2>
            <p style={{ fontSize: 13, color: "oklch(0.540 0.012 250)", margin: 0 }}>
              You're joining <strong style={{ color: "oklch(0.820 0.008 250)" }}>{invite.tenantName}</strong> as <strong style={{ color: "oklch(0.820 0.008 250)" }}>{invite.role}</strong>.
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 24 }}>
            {[
              { icon: Users, label: "Signed in as", value: user?.name || user?.email || "—" },
              { icon: Building2, label: "Workspace", value: invite.tenantName },
              { icon: Shield, label: "Your role", value: invite.role },
            ].map(f => (
              <div key={f.label} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", background: "oklch(0.095 0.010 250)", borderRadius: 8 }}>
                <f.icon size={15} style={{ color: "oklch(0.620 0.230 250)", flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: 10, color: "oklch(0.540 0.012 250)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{f.label}</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.880 0.006 250)" }}>{f.value}</div>
                </div>
              </div>
            ))}
          </div>

          <Button
            onClick={() => acceptInvite.mutate({ token })}
            disabled={acceptInvite.isPending}
            className="w-full gap-2"
          >
            {acceptInvite.isPending ? "Joining..." : <><CheckCircle2 size={14} /> Accept & Join Workspace</>}
          </Button>
        </div>
      )}

      {/* Done */}
      {step === "done" && invite && (
        <div style={cardStyle}>
          <div style={{ textAlign: "center" }}>
            <div style={{ width: 56, height: 56, borderRadius: "50%", background: "oklch(0.680 0.180 145 / 15%)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
              <CheckCircle2 size={26} style={{ color: "oklch(0.760 0.150 145)" }} />
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 800, margin: "0 0 8px" }}>You're in!</h2>
            <p style={{ fontSize: 13, color: "oklch(0.540 0.012 250)", margin: "0 0 24px" }}>
              You've successfully joined <strong style={{ color: "oklch(0.820 0.008 250)" }}>{invite.tenantName}</strong>. Your workspace is ready.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 24 }}>
              {[
                "Access your case management workspace",
                "View RAZOR intelligence feeds",
                "Submit and track service requests",
                "Generate intelligence reports",
              ].map(f => (
                <div key={f} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "oklch(0.680 0.012 250)" }}>
                  <Zap size={11} style={{ color: "oklch(0.720 0.180 250)", flexShrink: 0 }} />
                  {f}
                </div>
              ))}
            </div>
            <a href="/hub" style={{ textDecoration: "none" }}>
              <Button className="w-full gap-2">
                <ArrowRight size={14} /> Go to My Workspace
              </Button>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
