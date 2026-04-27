import { useState, useCallback } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { ShieldAlert, ShieldCheck, AlertTriangle, Shield, UserCheck } from "lucide-react";
import { toast } from "sonner";

/* ── Types ──────────────────────────────────────────────────────────── */

type RiskLevel = "low" | "medium" | "high" | "critical";

interface GuardrailResult {
  allowed: boolean;
  requiresConfirmation: boolean;
  riskLevel: RiskLevel;
  reason: string;
  bypassed?: boolean;
  bypassReason?: string;
  userRole?: string;
  threshold?: { bypassBelow: string; requireTypedConfirm: string };
}

interface GuardrailConfirmDialogProps {
  /** What the action does, e.g. "Delete 5 cases" */
  actionLabel: string;
  /** Description passed to the backend evaluateGuardrail, e.g. "bulk delete cases" */
  actionDescription: string;
  /** Called when user confirms the action */
  onConfirm: () => void | Promise<void>;
  /** Trigger element — the dialog wraps this */
  children: React.ReactNode;
  /** Optional: skip the guardrail check and always show confirmation */
  alwaysConfirm?: boolean;
}

/* ── Risk level styling ─────────────────────────────────────────────── */

const RISK_CONFIG: Record<RiskLevel, {
  icon: React.ReactNode;
  color: string;
  bgColor: string;
  borderColor: string;
  label: string;
}> = {
  low: {
    icon: <ShieldCheck className="w-6 h-6" />,
    color: "text-emerald-400",
    bgColor: "bg-emerald-500/10",
    borderColor: "border-emerald-500/30",
    label: "LOW RISK",
  },
  medium: {
    icon: <Shield className="w-6 h-6" />,
    color: "text-amber-400",
    bgColor: "bg-amber-500/10",
    borderColor: "border-amber-500/30",
    label: "MEDIUM RISK",
  },
  high: {
    icon: <AlertTriangle className="w-6 h-6" />,
    color: "text-orange-400",
    bgColor: "bg-orange-500/10",
    borderColor: "border-orange-500/30",
    label: "HIGH RISK",
  },
  critical: {
    icon: <ShieldAlert className="w-6 h-6" />,
    color: "text-red-400",
    bgColor: "bg-red-500/10",
    borderColor: "border-red-500/30",
    label: "CRITICAL",
  },
};

const RISK_ORDER: Record<string, number> = { low: 0, medium: 1, high: 2, critical: 3 };

/* ── Component ──────────────────────────────────────────────────────── */

export function GuardrailConfirmDialog({
  actionLabel,
  actionDescription,
  onConfirm,
  children,
  alwaysConfirm,
}: GuardrailConfirmDialogProps) {
  const [open, setOpen] = useState(false);
  const [guardrail, setGuardrail] = useState<GuardrailResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [typedConfirm, setTypedConfirm] = useState("");

  // confirmGuardrailedAction is a mutation — logs the confirmed action
  const confirmAction = trpc.opsHealth.confirmGuardrailedAction.useMutation();

  const handleTrigger = useCallback(async () => {
    if (alwaysConfirm) {
      setGuardrail({
        allowed: true,
        requiresConfirmation: true,
        riskLevel: "medium",
        reason: "This action requires confirmation before proceeding.",
      });
      setOpen(true);
      return;
    }

    setLoading(true);
    try {
      // checkGuardrail is a query — now role-aware on the backend
      const res = await fetch(`/api/trpc/opsHealth.checkGuardrail?input=${encodeURIComponent(JSON.stringify({ actionDescription }))}`);
      const json = await res.json();
      const result = json?.result?.data?.json || json?.result?.data || json;

      // If the action was bypassed by role threshold, proceed directly
      if (result && result.bypassed) {
        toast.success(result.bypassReason || "Auto-approved by role threshold", {
          icon: <UserCheck className="w-4 h-4" />,
          duration: 2000,
        });
        await onConfirm();
        return;
      }

      if (result && !result.requiresConfirmation) {
        // Low risk — proceed directly
        await onConfirm();
        return;
      }
      if (result && result.riskLevel) {
        setGuardrail(result as GuardrailResult);
      } else {
        // Fallback — show medium risk confirmation
        setGuardrail({
          allowed: true,
          requiresConfirmation: true,
          riskLevel: "medium",
          reason: "Please confirm this action before proceeding.",
        });
      }
      setOpen(true);
    } catch {
      // If guardrail check fails, show a generic confirmation
      setGuardrail({
        allowed: true,
        requiresConfirmation: true,
        riskLevel: "medium",
        reason: "Unable to evaluate risk level. Please confirm to proceed.",
      });
      setOpen(true);
    } finally {
      setLoading(false);
    }
  }, [actionDescription, alwaysConfirm, onConfirm]);

  // Determine if typed confirmation is needed based on role threshold
  const needsTypedConfirm = guardrail?.threshold
    ? (RISK_ORDER[guardrail.riskLevel] ?? 0) >= (RISK_ORDER[guardrail.threshold.requireTypedConfirm] ?? 3)
    : guardrail?.riskLevel === "critical";

  const handleConfirm = useCallback(async () => {
    if (!guardrail) return;

    // Typed confirmation check based on role threshold
    if (needsTypedConfirm && typedConfirm !== "CONFIRM") {
      toast.error("Type CONFIRM to proceed with this action");
      return;
    }

    setConfirming(true);
    try {
      // Log the guardrail confirmation via the mutation
      await confirmAction.mutateAsync({
        actionType: "user_action",
        actionDescription,
        riskLevel: guardrail.riskLevel,
      });
      await onConfirm();
      setOpen(false);
      setGuardrail(null);
      setTypedConfirm("");
    } catch {
      // Even if logging fails, still allow the action
      try {
        await onConfirm();
        setOpen(false);
        setGuardrail(null);
        setTypedConfirm("");
      } catch {
        toast.error("Failed to execute action");
      }
    } finally {
      setConfirming(false);
    }
  }, [guardrail, typedConfirm, needsTypedConfirm, confirmAction, actionDescription, onConfirm]);

  const handleClose = () => {
    setOpen(false);
    setGuardrail(null);
    setTypedConfirm("");
  };

  const risk = guardrail ? RISK_CONFIG[guardrail.riskLevel] : RISK_CONFIG.low;

  return (
    <>
      {/* Wrap children in a click handler */}
      <span role="button" tabIndex={0} onClick={handleTrigger} className={loading ? "opacity-50 pointer-events-none" : "cursor-pointer"}>
        {children}
      </span>

      <AlertDialog open={open} onOpenChange={(v) => !v && handleClose()}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            {/* Risk badge + role badge */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold tracking-wider w-fit ${risk.bgColor} ${risk.borderColor} border ${risk.color}`}>
                {risk.icon}
                {risk.label}
              </div>
              {guardrail?.userRole && (
                <Badge variant="outline" className="text-xs font-mono gap-1">
                  <UserCheck className="w-3 h-3" />
                  {guardrail.userRole}
                </Badge>
              )}
            </div>

            <AlertDialogTitle className="text-lg mt-3">
              {actionLabel}
            </AlertDialogTitle>

            <AlertDialogDescription className="text-sm text-muted-foreground mt-1">
              {guardrail?.reason}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {/* Typed confirmation when required by role threshold */}
          {needsTypedConfirm && (
            <div className="mt-2 space-y-2">
              <p className="text-xs text-muted-foreground">
                This is a <strong className={risk.color}>{guardrail?.riskLevel} risk action</strong> that requires explicit confirmation for your role. Type <code className="px-1.5 py-0.5 rounded bg-muted text-red-400 font-mono text-xs">CONFIRM</code> to proceed.
              </p>
              <Input
                value={typedConfirm}
                onChange={(e) => setTypedConfirm(e.target.value)}
                placeholder="Type CONFIRM"
                className="font-mono text-sm"
                autoFocus
              />
            </div>
          )}

          <AlertDialogFooter className="mt-4">
            <AlertDialogCancel onClick={handleClose}>Cancel</AlertDialogCancel>
            <Button
              onClick={handleConfirm}
              disabled={confirming || (needsTypedConfirm && typedConfirm !== "CONFIRM")}
              variant={guardrail?.riskLevel === "critical" ? "destructive" : "default"}
              className={
                guardrail?.riskLevel === "high"
                  ? "bg-orange-600 hover:bg-orange-700 text-white"
                  : guardrail?.riskLevel === "medium"
                  ? "bg-amber-600 hover:bg-amber-700 text-white"
                  : ""
              }
            >
              {confirming ? "Processing..." : guardrail?.riskLevel === "critical" ? "Delete Permanently" : "Confirm"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default GuardrailConfirmDialog;
