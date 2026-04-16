/**
 * SmartRoot — renders the Landing page at "/".
 * On standalone first-run (zero users, setup not completed), auto-redirects to /setup wizard.
 * Once setup is marked complete via the wizard, the redirect stops firing.
 * Authenticated users see a "Go to Dashboard" button in the nav;
 * unauthenticated users see "Access Platform" / "Sign In".
 */
import Landing from "@/pages/Landing";
import { trpc } from "@/lib/trpc";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Loader2 } from "lucide-react";

export default function SmartRoot() {
  const [, navigate] = useLocation();
  const [checked, setChecked] = useState(false);

  const { data, isLoading, isError } = trpc.system.setupStatus.useQuery(undefined, {
    retry: 1,
    staleTime: 60_000, // cache for 1 minute to avoid repeated checks
  });

  useEffect(() => {
    if (isLoading || checked) return;

    // Skip redirect if setup has been explicitly completed
    if (data?.setupCompleted) {
      setChecked(true);
      return;
    }

    // Only redirect on standalone first-run (zero users + standalone mode)
    if (data && data.isFirstRun && data.mode === "standalone") {
      setChecked(true);
      navigate("/setup");
      return;
    }

    // Also redirect if required services are missing in standalone mode
    if (data && data.mode === "standalone" && !data.requiredOk) {
      setChecked(true);
      navigate("/setup");
      return;
    }

    setChecked(true);
  }, [data, isLoading, checked, navigate]);

  // On error (e.g. DB not connected), just show landing page
  if (isError) return <Landing />;

  // Brief loading state while checking setup status
  if (isLoading || !checked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return <Landing />;
}
