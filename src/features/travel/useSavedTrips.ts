import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SavedTripRecord } from "@/types/travel";
import { queryKeys } from "@/lib/query-client";
import { fetchItineraries } from "./api";
import { getNextCutoffDelayMs } from "./journey";
import { mergeServerItineraries } from "./verification";

/**
 * Loads the authenticated user's persisted itineraries from
 * `GET /api/v1/itineraries`, refetches on focus/reconnect, and sets a
 * single cleanup-safe local timer for the nearest open trip's cutoff so
 * the UI refreshes promptly without extending server-closed states.
 */
export function useSavedTrips(userId: string) {
  const queryClient = useQueryClient();

  const query = useQuery<SavedTripRecord[]>({
    queryKey: queryKeys.myTrips(userId),
    enabled: Boolean(userId),
    queryFn: async () => {
      const serverItems = await fetchItineraries();
      const previous =
        queryClient.getQueryData<SavedTripRecord[]>(queryKeys.myTrips(userId)) ??
        [];
      return mergeServerItineraries(
        Array.isArray(serverItems) ? serverItems : [],
        previous,
      );
    },
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  useEffect(() => {
    const trips = query.data;
    if (!trips || trips.length === 0) return;
    const delayMs = getNextCutoffDelayMs(trips);
    if (delayMs === null) return;

    const timer = window.setTimeout(() => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.myTrips(userId) });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.travellersRoot(userId),
      });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [query.data, queryClient, userId]);

  return query;
}
