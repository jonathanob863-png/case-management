/**
 * useSSEStatus — React hook that exposes the SSE connection status.
 *
 * Returns "connected" | "connecting" | "disconnected" based on the
 * shared EventSource readyState. Polls every 2 seconds.
 */
import { useState, useEffect } from "react";

export type SSEStatus = "connected" | "connecting" | "disconnected";

/**
 * Access the shared EventSource from useSSE module.
 * We peek at the module-level `sharedSource` via a getter.
 */
function getReadyState(): number | null {
  // Access the shared EventSource — it's created lazily by useSSE
  try {
    // The EventSource is created when any useSSE hook mounts.
    // We check if it exists by looking at the DOM's active EventSources.
    const es = (window as any).__sseSource as EventSource | undefined;
    if (!es) return null;
    return es.readyState;
  } catch {
    return null;
  }
}

export function useSSEStatus(): SSEStatus {
  const [status, setStatus] = useState<SSEStatus>("disconnected");

  useEffect(() => {
    const check = () => {
      const rs = getReadyState();
      if (rs === null || rs === EventSource.CLOSED) {
        setStatus("disconnected");
      } else if (rs === EventSource.CONNECTING) {
        setStatus("connecting");
      } else if (rs === EventSource.OPEN) {
        setStatus("connected");
      }
    };

    check();
    const interval = setInterval(check, 2000);
    return () => clearInterval(interval);
  }, []);

  return status;
}
