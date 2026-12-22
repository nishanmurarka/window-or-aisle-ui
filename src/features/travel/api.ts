import type { TravellerSearchResults, TripSearchPayload } from "@/types/travel";
import { authenticatedRequest } from "@/lib/http";

export function searchTravellers(
  page: number,
  payload: TripSearchPayload,
): Promise<TravellerSearchResults> {
  return authenticatedRequest<TravellerSearchResults>(
    `/travellers/search?page=${page}`,
    "POST",
    payload,
  );
}
