import type {
  Airport,
  FlightIdentity,
  FlightSearchParams,
  FlightSearchResult,
  ItineraryPreferencesPatch,
  ItineraryResponse,
  TravellerDiscoveryParams,
  TravellerDiscoveryResponse,
  VerifyItineraryResponse,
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

export function fetchItineraries(): Promise<ItineraryResponse[]> {
  return authenticatedRequest<ItineraryResponse[]>("/itineraries", "GET");
}

export function patchItineraryPreferences(
  itineraryId: number,
  patch: ItineraryPreferencesPatch,
): Promise<ItineraryResponse> {
  const body: ItineraryPreferencesPatch = {};
  if (patch.intentions !== undefined) {
    body.intentions = patch.intentions;
  }
  if (patch.isVisible !== undefined) {
    body.isVisible = patch.isVisible;
  }
  return authenticatedRequest<ItineraryResponse>(
    `/itineraries/${itineraryId}/preferences`,
    "PATCH",
    body,
  );
}

export function discoverTravellers(
  params: TravellerDiscoveryParams,
  signal?: AbortSignal,
): Promise<TravellerDiscoveryResponse> {
  const query = buildTravellerDiscoveryQuery(params);
  return authenticatedRequest<TravellerDiscoveryResponse>(
    `/travellers?${query}`,
    "GET",
    undefined,
    signal,
  );
}

/**
 * Uploads a ticket/boarding pass barcode to `POST /api/v1/itineraries/verify`.
 * Per backend OpenAPI, flight identity fields and optional `isVisible` are
 * passed as query parameters while `file` is the sole multipart body part.
 */
export function verifyItinerary(
  flight: FlightIdentity,
  file: File,
  isVisible = false,
): Promise<VerifyItineraryResponse> {
  const query = new URLSearchParams({
    flightNumber: flight.flightNumber.trim().toUpperCase(),
    originAirport: flight.originAirport.trim().toUpperCase(),
    destinationAirport: flight.destinationAirport.trim().toUpperCase(),
    departureDate: flight.departureDate.trim(),
    isVisible: String(isVisible),
  });
  const form = new FormData();
  form.append("file", file);

  return authenticatedRequest<VerifyItineraryResponse>(
    `/itineraries/verify?${query.toString()}`,
    "POST",
    form,
  );
}
