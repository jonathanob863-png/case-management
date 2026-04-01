// Redirect to the new CMS Dashboard
import { useEffect } from "react";
import { useLocation } from "wouter";

export default function Cases() {
  const [, navigate] = useLocation();
  useEffect(() => { navigate("/cms"); }, [navigate]);
  return null;
}
