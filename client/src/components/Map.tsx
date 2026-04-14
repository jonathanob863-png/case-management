/**
 * MapView — Google Maps component
 *
 * Self-hosted: set VITE_GOOGLE_MAPS_API_KEY in your environment.
 * Get a key at: https://console.cloud.google.com/google/maps-apis/credentials
 *
 * Required APIs to enable in Google Cloud Console:
 *   - Maps JavaScript API
 *   - Places API (New)
 *   - Geocoding API
 *   - Directions API
 *   - Distance Matrix API
 */
/// <reference types="@types/google.maps" />
import { useEffect, useRef } from "react";
import { usePersistFn } from "@/hooks/usePersistFn";
import { cn } from "@/lib/utils";

declare global {
  interface Window {
    google?: typeof google;
  }
}

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

let scriptLoadPromise: Promise<void> | null = null;

function loadMapScript(): Promise<void> {
  if (window.google?.maps) return Promise.resolve();
  if (scriptLoadPromise) return scriptLoadPromise;

  scriptLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&v=weekly&libraries=marker,places,geocoding,geometry,drawing`;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoadPromise = null;
      reject(new Error("Failed to load Google Maps script. Check VITE_GOOGLE_MAPS_API_KEY."));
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

  const init = usePersistFn(async () => {
    if (!GOOGLE_MAPS_API_KEY) {
      console.warn(
        "[MapView] VITE_GOOGLE_MAPS_API_KEY is not set. " +
        "Add it to your environment to enable Google Maps."
      );
      return;
    }

    try {
      await loadMapScript();
    } catch (err) {
      console.error("[MapView]", err);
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
    init();
  }, [init]);

  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <div
        className={cn(
          "w-full h-[500px] flex flex-col items-center justify-center bg-muted rounded-lg border border-dashed text-muted-foreground gap-2",
          className
        )}
      >
        <p className="text-sm font-medium">Google Maps not configured</p>
        <p className="text-xs">
          Set <code className="bg-muted-foreground/10 px-1 rounded">VITE_GOOGLE_MAPS_API_KEY</code> in your environment
        </p>
      </div>
    );
  }

  return <div ref={mapContainer} className={cn("w-full h-[500px]", className)} />;
}
