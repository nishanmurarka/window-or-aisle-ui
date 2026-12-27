import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  FlightIdentity,
  ItineraryPreferencesPatch,
  ItineraryResponse,
  SavedTripRecord,
} from "@/types/travel";
import { ApiError } from "@/lib/api-error";
import { queryKeys } from "@/lib/query-client";
import { patchItineraryPreferences } from "./api";
import { upsertSavedItinerary } from "./verification";

export interface UpdateTripPreferencesVariables {
  itineraryId: number;
  flight: FlightIdentity;
  patch: ItineraryPreferencesPatch;
}

export function useTripPreferences(userId: string) {
  const queryClient = useQueryClient();

  return useMutation<
    ItineraryResponse,
    Error,
    UpdateTripPreferencesVariables
  >({
    mutationFn: ({ itineraryId, patch }) =>
      patchItineraryPreferences(itineraryId, patch),
    onSuccess: (updated, variables) => {
      queryClient.setQueryData<SavedTripRecord[]>(
        queryKeys.myTrips(userId),
        (prev = []) => upsertSavedItinerary(prev, updated),
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.myTrips(userId) });
      // Drop cached pages across all access scopes for this flight so new server ranking reloads from page one.
      queryClient.removeQueries({
        queryKey: queryKeys.travellersFlight(userId, variables.flight),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.travellersFlight(userId, variables.flight),
      });
    },
    onError: (error, variables) => {
      if (
        error instanceof ApiError &&
        (error.code === "TRIP_DISCOVERY_CLOSED" ||
          error.code === "ITINERARY_NOT_VERIFIED" ||
          error.code === "ITINERARY_NOT_FOUND")
      ) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.myTrips(userId),
        });
        queryClient.removeQueries({
          queryKey: queryKeys.travellersFlight(userId, variables.flight),
        });
      }
    },
  });
}
