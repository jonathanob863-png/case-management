/**
 * MapView — Google Maps component
 *
 * Loads the Google Maps JavaScript SDK. The API key is resolved in this order:
 *   1. VITE_GOOGLE_MAPS_API_KEY env var (client-side)
 *   2. Fetched from the server via tRPC (system.getMapsApiKey)
 *
 * Required APIs to enable in Google Cloud Console:
 *   - Maps JavaScript API
 *   - Places API (New)
 *   - Geocoding API
 *   - Directions API
 *   - Distance Matrix API
 */
/// <reference types="@types/google.maps" />
import { useEffect, useRef, useState } from "react";
import { usePersistFn } from "@/hooks/usePersistFn";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";

declare global {
  interface Window {
    google?: typeof google;
  }
}

const CLIENT_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

let scriptLoadPromise: Promise<void> | null = null;
let resolvedApiKey: string | null = CLIENT_KEY || null;

function loadMapScript(apiKey: string): Promise<void> {
  if (window.google?.maps) return Promise.resolve();
  if (scriptLoadPromise) return scriptLoadPromise;

  scriptLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&v=weekly&libraries=marker,places,geocoding,geometry,drawing`;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoadPromise = null;
      reject(new Error("Failed to load Google Maps script."));
    };
    document.head.appendChild(script);
  });

  return scriptLoadPromise;
}

interface MapViewProps {
  className?: string;
  initialCenter?: google.maps.LatLngLiteral;
  initialZoom?: number;
  onMapReady?: (map: google.maps.Map) => void;
}

export function MapView({
  className,
  initialCenter = { lat: 37.7749, lng: -122.4194 },
  initialZoom = 12,
  onMapReady,
}: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "no-key" | "error">(
    CLIENT_KEY ? "ready" : "loading"
  );

  // Fetch API key from server if not available client-side
  const { data: serverKey } = trpc.system.getMapsApiKey.useQuery(undefined, {
    enabled: !CLIENT_KEY,
    staleTime: Infinity,
    retry: 1,
  });

  // Resolve the API key
  useEffect(() => {
    if (CLIENT_KEY) {
      resolvedApiKey = CLIENT_KEY;
      setStatus("ready");
    } else if (serverKey?.key) {
      resolvedApiKey = serverKey.key;
      setStatus("ready");
    } else if (serverKey !== undefined && !serverKey?.key) {
      setStatus("no-key");
    }
  }, [serverKey]);

  const init = usePersistFn(async () => {
    if (!resolvedApiKey) return;

    try {
      await loadMapScript(resolvedApiKey);
    } catch (err) {
      console.error("[MapView]", err);
      setStatus("error");
      return;
    }

    if (!mapContainer.current) return;

    map.current = new window.google!.maps.Map(mapContainer.current, {
      zoom: initialZoom,
      center: initialCenter,
      mapTypeControl: true,
      fullscreenControl: true,
      zoomControl: true,
      streetViewControl: true,
      mapId: "DEMO_MAP_ID",
    });

    if (onMapReady) {
      onMapReady(map.current);
    }
  });

  useEffect(() => {
    if (status === "ready") {
      init();
    }
  }, [status, init]);

  if (status === "loading") {
    return (
      <div
        className={cn(
          "w-full h-[500px] flex flex-col items-center justify-center bg-muted rounded-lg text-muted-foreground gap-2",
          className
        )}
      >
        <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
        <p className="text-xs">Loading map...</p>
      </div>
    );
  }

  if (status === "no-key") {
    return (
      <div
        className={cn(
          "w-full h-[500px] flex flex-col items-center justify-center bg-muted rounded-lg border border-dashed text-muted-foreground gap-2",
          className
        )}
      >
        <p className="text-sm font-medium">Google Maps not configured</p>
        <p className="text-xs">
          Set <code className="bg-muted-foreground/10 px-1 rounded">GOOGLE_MAPS_API_KEY</code> in Settings → Secrets
        </p>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div
        className={cn(
          "w-full h-[500px] flex flex-col items-center justify-center bg-muted rounded-lg border border-dashed text-muted-foreground gap-2",
          className
        )}
      >
        <p className="text-sm font-medium">Failed to load Google Maps</p>
        <p className="text-xs">Check your API key configuration and try again.</p>
      </div>
    );
  }

  return <div ref={mapContainer} className={cn("w-full h-[500px]", className)} />;
}
