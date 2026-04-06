import { useAuth } from "@/_core/hooks/useAuth";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";

interface RequireRoleProps {
  roles: string[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/**
 * Frontend route guard — renders children only if the current user has one of the allowed roles.
 * Shows a "403 Forbidden" page otherwise. Backend procedures should ALSO check ctx.user.role.
 */
export function RequireRole({ roles, children, fallback }: RequireRoleProps) {
  const { user, loading } = useAuth();
  const [, navigate] = useLocation();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user || !roles.includes(user.role ?? "user")) {
    if (fallback) return <>{fallback}</>;
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4 text-center px-4">
        <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center">
          <AlertTriangle className="h-8 w-8 text-red-600" />
        </div>
        <h2 className="text-xl font-bold text-foreground">Access Denied</h2>
        <p className="text-sm text-muted-foreground max-w-md">
          You do not have permission to access this page. This area is restricted to{" "}
          {roles.map(r => r.charAt(0).toUpperCase() + r.slice(1)).join(" / ")} users only.
        </p>
        <Button variant="outline" size="sm" onClick={() => navigate("/hub")}>
          Return to Dashboard
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}

/** Convenience wrapper for admin-only routes */
export function AdminOnly({ children }: { children: React.ReactNode }) {
  return <RequireRole roles={["admin"]}>{children}</RequireRole>;
}

/** Convenience wrapper for admin + manager routes */
export function ManagerOnly({ children }: { children: React.ReactNode }) {
  return <RequireRole roles={["admin", "manager"]}>{children}</RequireRole>;
}
