import { useEffect } from "react";
import { toast } from "sonner";

/**
 * Listens for custom `triveracore:toast` events dispatched from main.tsx
 * global error handlers and surfaces them as sonner toasts.
 * This bridges the gap between the non-React error handler and the React toast system.
 */
export function GlobalToastListener() {
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { type: string; message: string };
      if (!detail?.message) return;

      switch (detail.type) {
        case "error":
          toast.error(detail.message, { duration: 6000 });
          break;
        case "warning":
          toast.warning(detail.message, { duration: 5000 });
          break;
        case "info":
          toast.info(detail.message, { duration: 4000 });
          break;
        default:
          toast(detail.message);
      }
    };

    window.addEventListener("triveracore:toast", handler);
    return () => window.removeEventListener("triveracore:toast", handler);
  }, []);

  return null;
}
