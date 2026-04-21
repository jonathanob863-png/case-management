/**
 * useSSE — React hook for consuming Server-Sent Events.
 *
 * Usage:
 *   useSSE("case:updated", (data) => {
 *     utils.cms.cases.list.invalidate();
 *   });
 */
import { useEffect, useRef } from "react";

type SSEHandler = (data: any) => void;

let sharedSource: EventSource | null = null;
let refCount = 0;
const handlers = new Map<string, Set<SSEHandler>>();

function getSource(): EventSource {
  if (!sharedSource || sharedSource.readyState === EventSource.CLOSED) {
    sharedSource = new EventSource("/api/sse");
    sharedSource.onerror = () => {
      // Auto-reconnect is built into EventSource spec
      console.debug("[SSE] Connection error — will auto-reconnect");
    };
    // Expose for useSSEStatus hook to read readyState
    (window as any).__sseSource = sharedSource;
  }
  return sharedSource;
}

function subscribe(eventType: string, handler: SSEHandler) {
  const source = getSource();
  refCount++;

  if (!handlers.has(eventType)) {
    handlers.set(eventType, new Set());
    // Register the actual EventSource listener once per event type
    source.addEventListener(eventType, ((e: MessageEvent) => {
      const fns = handlers.get(eventType);
      if (!fns) return;
      try {
        const data = JSON.parse(e.data);
        for (const fn of fns) fn(data);
      } catch {
        // Ignore parse errors
      }
    }) as EventListener);
  }

  handlers.get(eventType)!.add(handler);
}

function unsubscribe(eventType: string, handler: SSEHandler) {
  const set = handlers.get(eventType);
  if (set) {
    set.delete(handler);
    if (set.size === 0) handlers.delete(eventType);
  }
  refCount--;
  if (refCount <= 0 && sharedSource) {
    sharedSource.close();
    sharedSource = null;
    (window as any).__sseSource = null;
    refCount = 0;
    handlers.clear();
  }
}

/**
 * Subscribe to an SSE event type. The handler is called with parsed JSON data.
 * Automatically manages the shared EventSource connection.
 */
export function useSSE(eventType: string, handler: SSEHandler) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const stableHandler: SSEHandler = (data) => handlerRef.current(data);
    subscribe(eventType, stableHandler);
    return () => unsubscribe(eventType, stableHandler);
  }, [eventType]);
}

/**
 * Subscribe to multiple SSE event types at once.
 */
export function useSSEMulti(events: Record<string, SSEHandler>) {
  const eventsRef = useRef(events);
  eventsRef.current = events;

  useEffect(() => {
    const stableHandlers: Array<[string, SSEHandler]> = Object.entries(events).map(
      ([type]) => [type, ((data: any) => eventsRef.current[type]?.(data)) as SSEHandler]
    );
    for (const [type, handler] of stableHandlers) subscribe(type, handler);
    return () => {
      for (const [type, handler] of stableHandlers) unsubscribe(type, handler);
    };
  }, [Object.keys(events).sort().join(",")]);
}
