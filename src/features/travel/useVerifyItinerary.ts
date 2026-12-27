import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  FlightIdentity,
  SavedTripRecord,
  VerifyItineraryResponse,
} from "@/types/travel";
import { queryKeys } from "@/lib/query-client";
import { verifyItinerary } from "./api";
import { upsertSavedTrip } from "./verification";

export interface VerifyItineraryVariables {
  flight: FlightIdentity;
  file: File;
  isVisible: boolean;
}

export function useVerifyItinerary(userId: string) {
  const queryClient = useQueryClient();

  return useMutation<VerifyItineraryResponse, Error, VerifyItineraryVariables>({
    mutationFn: ({ flight, file, isVisible }) =>
      verifyItinerary(flight, file, isVisible),
    onSuccess: (response, variables) => {
      queryClient.setQueryData<SavedTripRecord[]>(
        queryKeys.myTrips(userId),
        (prev = []) => upsertSavedTrip(prev, response),
      );

      // Refetch authoritative server values and clear stale cached traveller pages for this flight.
      void queryClient.invalidateQueries({ queryKey: queryKeys.myTrips(userId) });
      queryClient.removeQueries({
        queryKey: queryKeys.travellersFlight(userId, variables.flight),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.travellersFlight(userId, variables.flight),
      });
    },
  });
}
