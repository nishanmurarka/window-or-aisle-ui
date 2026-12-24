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
      // Persist returned server record into account-scoped My Trips cache
      queryClient.setQueryData<SavedTripRecord[]>(
        queryKeys.myTrips(userId),
        (prev = []) => upsertSavedTrip(prev, response),
      );

      // Invalidate My Trips and both access scopes for this flight identity
      void queryClient.invalidateQueries({ queryKey: queryKeys.myTrips(userId) });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.travellers(userId, variables.flight, "preview"),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.travellers(userId, variables.flight, "matched"),
      });
    },
  });
}
