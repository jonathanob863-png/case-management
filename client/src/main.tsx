import { trpc } from "@/lib/trpc";
import { UNAUTHED_ERR_MSG } from '@shared/const';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, TRPCClientError } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import App from "./App";
import { DemoGateProvider } from "./components/DemoGate";
import { SandboxProvider } from "./contexts/SandboxContext";
import { CurrencyProvider } from "./contexts/CurrencyContext";
import "./i18n";
import "./index.css";

// ─── Global Error Classification ────────────────────────────────────────────
function classifyError(error: unknown): "auth" | "network" | "rate_limit" | "server" | "unknown" {
  if (!(error instanceof TRPCClientError)) {
    // Check for network-level errors (fetch failures)
    if (error instanceof TypeError && (error.message.includes("Failed to fetch") || error.message.includes("NetworkError"))) {
      return "network";
    }
    return "unknown";
  }

  const msg = error.message ?? "";

  // Auth errors
  if (msg === UNAUTHED_ERR_MSG) return "auth";

  // Rate limiting
  if (msg.includes("rate limit") || msg.includes("Too many") || error.data?.httpStatus === 429) return "rate_limit";

  // Network / connectivity
  if (msg.includes("Failed to fetch") || msg.includes("NetworkError") || msg.includes("ECONNREFUSED")) return "network";

  // Server errors (5xx)
  if (error.data?.httpStatus && error.data.httpStatus >= 500) return "server";

  return "unknown";
}

// Debounce network error toasts to avoid flooding
let lastNetworkToastTime = 0;
const NETWORK_TOAST_COOLDOWN = 10_000; // 10 seconds

function showGlobalErrorToast(type: ReturnType<typeof classifyError>, error: unknown) {
  const now = Date.now();

  switch (type) {
    case "network":
      if (now - lastNetworkToastTime > NETWORK_TOAST_COOLDOWN) {
        lastNetworkToastTime = now;
        // Dispatch a custom event that the Toaster can pick up
        window.dispatchEvent(new CustomEvent("triveracore:toast", {
          detail: { type: "error", message: "Connection lost. Please check your network and try again." },
        }));
      }
      break;
    case "rate_limit":
      window.dispatchEvent(new CustomEvent("triveracore:toast", {
        detail: { type: "warning", message: "You're sending requests too quickly. Please wait a moment." },
      }));
      break;
    case "server":
      window.dispatchEvent(new CustomEvent("triveracore:toast", {
        detail: { type: "error", message: "Server error. The team has been notified. Please try again shortly." },
      }));
      break;
    // "auth" is handled by redirect, "unknown" left to component-level handling
  }
}

function handleGlobalError(error: unknown) {
  const type = classifyError(error);

  if (type === "auth") {
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
    return;
  }

  showGlobalErrorToast(type, error);
  console.error(`[API Error] (${type})`, error);
}

// ─── Query Client with retry and error handling ─────────────────────────────
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Performance: cache data for 30s by default to avoid refetching on every mount.
      // Individual queries can override with their own staleTime.
      staleTime: 30_000,
      // Keep unused data in cache for 5 minutes before garbage collection
      gcTime: 5 * 60_000,
      // Don't refetch when user switches tabs — reduces unnecessary network traffic
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        const type = classifyError(error);
        // Don't retry auth or rate limit errors
        if (type === "auth" || type === "rate_limit") return false;
        // Retry network/server errors up to 2 times
        if (type === "network" || type === "server") return failureCount < 2;
        return failureCount < 1;
      },
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
    },
    mutations: {
      retry: false, // Never auto-retry mutations
    },
  },
});

queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    handleGlobalError(event.query.state.error);
  }
});

queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    handleGlobalError(event.mutation.state.error);
  }
});

const trpcClient = trpc.createClient({
  links: [
    httpBatchLink({
      url: "/api/trpc",
      transformer: superjson,
      fetch(input, init) {
        return globalThis.fetch(input, {
          ...(init ?? {}),
          credentials: "include",
        });
      },
    }),
  ],
});

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <CurrencyProvider>
        <SandboxProvider>
          <DemoGateProvider>
            <App />
          </DemoGateProvider>
        </SandboxProvider>
      </CurrencyProvider>
    </QueryClientProvider>
  </trpc.Provider>
);
