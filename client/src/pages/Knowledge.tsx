// Redirect /knowledge to /sop-bot
import { useEffect } from "react";
import { useLocation } from "wouter";

export default function Knowledge() {
  const [, navigate] = useLocation();
  useEffect(() => { navigate("/sop-bot"); }, [navigate]);
  return null;
}
