// Redirect /team-dashboard to /td-dashboard
import { useEffect } from "react";
import { useLocation } from "wouter";

export default function TeamDashboard() {
  const [, navigate] = useLocation();
  useEffect(() => { navigate("/td-dashboard"); }, [navigate]);
  return null;
}
