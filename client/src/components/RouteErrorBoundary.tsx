import { cn } from "@/lib/utils";
import { AlertTriangle, ArrowLeft, RotateCcw } from "lucide-react";
import { Component, ReactNode } from "react";
import { Button } from "@/components/ui/button";

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Route-level error boundary.
 * Unlike the top-level ErrorBoundary (which catches everything and shows a full-screen error),
 * this one catches errors within a single page/route and lets the user navigate away or retry
 * without losing the entire app shell (sidebar, nav, etc.).
 *
 * Reports errors to the server via the tRPC reportClientError mutation.
 */
class RouteErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("[RouteErrorBoundary]", error, errorInfo);
    this.reportToServer(error, errorInfo);
  }

  private async reportToServer(error: Error, errorInfo: React.ErrorInfo) {
    try {
      await fetch("/api/trpc/system.reportClientError", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          json: {
            message: error.message?.slice(0, 2000) ?? "Unknown error",
            stack: error.stack?.slice(0, 8000),
            componentStack: errorInfo.componentStack?.slice(0, 8000),
            url: typeof window !== "undefined" ? window.location.href : undefined,
            userAgent: typeof navigator !== "undefined" ? navigator.userAgent?.slice(0, 500) : undefined,
            timestamp: new Date().toISOString(),
          },
        }),
      });
    } catch {
      // Best-effort — don't let reporting failure mask the original error
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center min-h-[60vh] p-8">
          <div className="flex flex-col items-center w-full max-w-lg text-center">
            <div className="w-14 h-14 rounded-full bg-destructive/10 flex items-center justify-center mb-5">
              <AlertTriangle size={28} className="text-destructive" />
            </div>

            <h2 className="text-lg font-semibold text-foreground mb-2">
              {this.props.fallbackTitle || "Something went wrong"}
            </h2>

            <p className="text-sm text-muted-foreground mb-4">
              This page encountered an error. Your other modules are unaffected.
              The error has been automatically reported to the operations team.
            </p>

            <div className="p-3 w-full rounded-md bg-muted/50 border border-border overflow-auto mb-6 max-h-32">
              <pre className="text-xs text-muted-foreground whitespace-pre-wrap text-left">
                {this.state.error?.message}
              </pre>
            </div>

            <div className="flex gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.history.back()}
              >
                <ArrowLeft size={14} className="mr-1.5" />
                Go Back
              </Button>
              <Button
                size="sm"
                onClick={() => this.setState({ hasError: false, error: null })}
              >
                <RotateCcw size={14} className="mr-1.5" />
                Try Again
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default RouteErrorBoundary;
