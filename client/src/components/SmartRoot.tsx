/**
 * SmartRoot — renders Landing for unauthenticated visitors,
 * redirects to /hub for authenticated users.
 */
import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import Landing from "@/pages/Landing";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";

export default function SmartRoot() {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && user) {
      navigate("/hub", { replace: true });
    }
  }, [user, loading, navigate]);

  if (loading) return <DashboardLayoutSkeleton />;
  if (user) return null; // navigating to /hub

  return <Landing />;
}
