import type {
  Airport,
  FlightSearchParams,
  FlightSearchResult,
  TravellerDiscoveryParams,
  TravellerDiscoveryResponse,
} from "@/types/travel";
import { authenticatedRequest, rawRequest } from "@/lib/http";
import { parseFlightSearchResponse } from "./flightParser";
import {
  buildFlightSearchQuery,
  buildTravellerDiscoveryQuery,
} from "./validation";

export const AIRPORTS_STALE_TIME_MS = 24 * 60 * 60 * 1000;

/**
 * Fetches the public airport directory while letting the browser honor
 * `Cache-Control: public, max-age=86400` and ETag conditional revalidation.
 */
export function fetchAirports(): Promise<Airport[]> {
  return rawRequest<Airport[]>("/airports", {
    cache: "default",
  });
}

export async function searchFlights(
  params: FlightSearchParams,
): Promise<FlightSearchResult> {
  const query = buildFlightSearchQuery(params);
  const raw = await authenticatedRequest<unknown>(`/flights/search?${query}`, "GET");
  const parsed = parseFlightSearchResponse(
    raw,
    params.mode === "route" ? params.originAirport : "",
    params.mode === "route" ? params.destinationAirport : "",
  );
  return {
    ...parsed,
    flights: parsed.flights.map((flight) => ({
      ...flight,
      departureDate: params.departureDate,
    })),
  };
}

export function discoverTravellers(
  params: TravellerDiscoveryParams,
): Promise<TravellerDiscoveryResponse> {
  const query = buildTravellerDiscoveryQuery(params);
  return authenticatedRequest<TravellerDiscoveryResponse>(
    `/travellers?${query}`,
    "GET",
  );
}
