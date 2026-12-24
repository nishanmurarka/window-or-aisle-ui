import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SavedTripRecord } from "@/types/travel";
import { queryKeys } from "@/lib/query-client";
import { fetchItineraries } from "./api";
import { mergeServerItineraries } from "./verification";

/**
 * Loads the authenticated user's persisted itineraries from
 * `GET /api/v1/itineraries`, preserving any in-session mismatch hints
 * from recent verification attempts for still-unverified trips.
 */
export function useSavedTrips(userId: string) {
  const queryClient = useQueryClient();

  return useQuery<SavedTripRecord[]>({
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
  });
}
