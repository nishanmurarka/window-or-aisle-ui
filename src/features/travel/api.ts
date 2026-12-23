import type {
  FlightSearchParams,
  FlightSearchResult,
  TravellerSearchResults,
  TripSearchPayload,
} from "@/types/travel";
import { authenticatedRequest } from "@/lib/http";
import { parseFlightSearchResponse } from "./flightParser";
import { buildFlightSearchQuery } from "./validation";

export async function searchFlights(
  params: FlightSearchParams,
): Promise<FlightSearchResult> {
  const query = buildFlightSearchQuery(params);
  const raw = await authenticatedRequest<unknown>(`/flights/search?${query}`, "GET");
  return parseFlightSearchResponse(
    raw,
    params.mode === "route" ? params.originAirport : "",
    params.mode === "route" ? params.destinationAirport : "",
  );
}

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
