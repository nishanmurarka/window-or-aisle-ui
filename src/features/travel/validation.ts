import type { TripFormValues, TripSearchPayload } from "@/types/travel";

const IATA_REGEX = /^[A-Z]{3}$/;
const AIRLINE_REGEX = /^[A-Z0-9]{2,3}$/;

export function isFutureDeparture(departureAt: string, nowMs = Date.now()): boolean {
  if (!departureAt) return false;
  const timestamp = new Date(departureAt).getTime();
  return Number.isFinite(timestamp) && timestamp > nowMs;
}

export function isTripValid(trip: TripFormValues, nowMs = Date.now()): boolean {
  return (
    IATA_REGEX.test(trip.originAirport) &&
    IATA_REGEX.test(trip.destinationAirport) &&
    trip.originAirport !== trip.destinationAirport &&
    AIRLINE_REGEX.test(trip.airlineCode) &&
    isFutureDeparture(trip.departureAt, nowMs)
  );
}

export function toSearchPayload(trip: TripFormValues): TripSearchPayload {
  return {
    originAirport: trip.originAirport,
    destinationAirport: trip.destinationAirport,
    airlineCode: trip.airlineCode,
    departureAt: new Date(trip.departureAt).toISOString(),
    flightNumber: trip.flightNumber || undefined,
  };
}
