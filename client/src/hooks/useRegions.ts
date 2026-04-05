/**
 * useRegions() — shared hook for dynamic region data.
 * 
 * Replaces all hardcoded REGIONS arrays throughout the frontend.
 * Pulls distinct regions from the database via the regions.getAll tRPC endpoint.
 * Provides: regions list, color map, loading state, and a getRegionColor helper.
 */
import { trpc } from "@/lib/trpc";
import { useMemo } from "react";

// Fallback color palette for when data hasn't loaded yet
const FALLBACK_COLORS = [
  "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6",
  "#ef4444", "#06b6d4", "#ec4899", "#84cc16",
  "#f97316", "#6366f1", "#14b8a6", "#a855f7",
];

export function useRegions() {
  const { data, isLoading, error } = trpc.regions.getAll.useQuery(undefined, {
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes — regions rarely change
    refetchOnWindowFocus: false,
  });

  const regions = data?.regions ?? [];
  const colorMap = data?.colorMap ?? {};

  const getRegionColor = useMemo(() => {
    return (region: string): string => {
      if (colorMap[region]) return colorMap[region];
      // Deterministic fallback based on string hash
      let hash = 0;
      for (let i = 0; i < region.length; i++) {
        hash = ((hash << 5) - hash) + region.charCodeAt(i);
        hash |= 0;
      }
      return FALLBACK_COLORS[Math.abs(hash) % FALLBACK_COLORS.length];
    };
  }, [colorMap]);

  return {
    regions,
    colorMap,
    getRegionColor,
    isLoading,
    error,
  };
}
