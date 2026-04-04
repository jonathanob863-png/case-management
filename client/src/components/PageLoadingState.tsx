import { Loader2, AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PageLoadingStateProps {
  isLoading: boolean;
  error?: { message?: string } | null;
  onRetry?: () => void;
  loadingText?: string;
  children: React.ReactNode;
}

/**
 * Wraps page content with consistent loading and error states.
 * Shows a spinner while data loads, an error message if the query fails,
 * and renders children when data is ready.
 */
export function PageLoadingState({
  isLoading,
  error,
  onRetry,
  loadingText = "Loading...",
  children,
}: PageLoadingStateProps) {
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{loadingText}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4">
        <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
          <AlertCircle className="h-6 w-6 text-destructive" />
        </div>
        <div className="text-center">
          <p className="text-sm font-medium text-foreground mb-1">
            Failed to load data
          </p>
          <p className="text-xs text-muted-foreground max-w-sm">
            {error.message || "An unexpected error occurred. Please try again."}
          </p>
        </div>
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RotateCcw size={14} className="mr-1.5" />
            Retry
          </Button>
        )}
      </div>
    );
  }

  return <>{children}</>;
}
