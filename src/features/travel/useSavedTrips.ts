import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SavedTripRecord } from "@/types/travel";
import { queryKeys } from "@/lib/query-client";

/**
 * Reactive reader for account-scoped persisted itinerary records returned by
 * `POST /api/v1/itineraries/verify` during this session.
 *
 * NOTE: The backend does not yet expose `GET /api/v1/itineraries`, so this
 * query reads only records returned by the server in the current session
 * without fabricating or persisting records in browser storage.
 */
export function useSavedTrips(userId: string) {
  const queryClient = useQueryClient();

  return useQuery<SavedTripRecord[]>({
    queryKey: queryKeys.myTrips(userId),
    queryFn: () =>
      queryClient.getQueryData<SavedTripRecord[]>(queryKeys.myTrips(userId)) ??
      [],
    staleTime: Infinity,
    gcTime: Infinity,
  });
}
