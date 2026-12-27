import type {
  FlightOption,
  FlightSearchFormValues,
  FlightSearchParams,
  TravellerDiscoveryParams,
  TripSearchPayload,
} from "@/types/travel";

const IATA_REGEX = /^[A-Z]{3}$/;
const AIRLINE_REGEX = /^[A-Z0-9]{2,3}$/;
const FLIGHT_NUMBER_REGEX = /^[A-Z0-9]{1,8}$/;
const FLIGHT_INPUT_REGEX =
  /^([A-Z]{3}|[A-Z]{2}|[A-Z][0-9]|[0-9][A-Z])(?:\s*-\s*|\s+)?([0-9]+[A-Z]?)$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export interface ParsedFlightNumber {
  airlineCode: string;
  flightNumber: string;
}

export function parseFlightNumberInput(
  raw: string,
): ParsedFlightNumber | null {
  const normalized = raw.trim().toUpperCase();
  if (!normalized) return null;

  const match = FLIGHT_INPUT_REGEX.exec(normalized);
  if (!match) return null;

  const airlineCode = match[1];
  const flightNumber = match[2];

  if (
    !AIRLINE_REGEX.test(airlineCode) ||
    !FLIGHT_NUMBER_REGEX.test(flightNumber)
  ) {
    return null;
  }

  return { airlineCode, flightNumber };
}

export function getTodayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidDepartureDate(departureDate: string): boolean {
  if (!DATE_REGEX.test(departureDate)) return false;
  const parsed = new Date(`${departureDate}T00:00:00`);
  return Number.isFinite(parsed.getTime());
}

export function isRouteSearchValid(
  values: Pick<
    FlightSearchFormValues,
    "originAirport" | "destinationAirport" | "departureDate"
  >,
): boolean {
  return (
    IATA_REGEX.test(values.originAirport) &&
    IATA_REGEX.test(values.destinationAirport) &&
    values.originAirport !== values.destinationAirport &&
    isValidDepartureDate(values.departureDate)
  );
}

export function isFlightNumberSearchValid(
  values: Pick<FlightSearchFormValues, "flightNumber" | "departureDate">,
): boolean {
  return (
    parseFlightNumberInput(values.flightNumber) !== null &&
    isValidDepartureDate(values.departureDate)
  );
}

export function isFlightSearchFormValid(
  values: FlightSearchFormValues,
): boolean {
  return values.mode === "route"
    ? isRouteSearchValid(values)
    : isFlightNumberSearchValid(values);
}

export function toFlightSearchParams(
  values: FlightSearchFormValues,
): FlightSearchParams {
  if (values.mode === "route") {
    return {
      mode: "route",
      originAirport: values.originAirport,
      destinationAirport: values.destinationAirport,
      departureDate: values.departureDate,
    };
  }
  const parsed = parseFlightNumberInput(values.flightNumber);
  if (!parsed) {
    throw new Error(
      "Enter a valid flight number (for example AI 9533 or 6E 930).",
    );
  }
  return {
    mode: "flight",
    airlineCode: parsed.airlineCode,
    flightNumber: parsed.flightNumber,
    departureDate: values.departureDate,
  };
}

export function buildFlightSearchQuery(params: FlightSearchParams): string {
  const query = new URLSearchParams();
  if (params.mode === "route") {
    query.set("originAirport", params.originAirport);
    query.set("destinationAirport", params.destinationAirport);
    query.set("departureDate", params.departureDate);
  } else {
    query.set("airlineCode", params.airlineCode);
    query.set("flightNumber", params.flightNumber);
    query.set("departureDate", params.departureDate);
  }
  return query.toString();
}

export function formatCanonicalFlightNumber(
  airlineCode: string,
  flightNumber: string,
): string {
  const code = airlineCode.trim().toUpperCase();
  const num = flightNumber.trim().toUpperCase();
  if (!num) return code;
  return num.startsWith(code) ? num : `${code}${num}`;
}

export function flightToDiscoveryParams(
  flight: FlightOption,
  fallbackDepartureDate: string,
  afterUserId?: string,
): TravellerDiscoveryParams {
  return {
    flightNumber: formatCanonicalFlightNumber(
      flight.airlineCode,
      flight.flightNumber,
    ),
    departureDate: flight.departureDate || fallbackDepartureDate,
    originAirport: flight.originAirport,
    destinationAirport: flight.destinationAirport,
    ...(afterUserId ? { afterUserId } : {}),
  };
}

export function buildTravellerDiscoveryQuery(
  params: TravellerDiscoveryParams,
): string {
  const query = new URLSearchParams();
  query.set("flightNumber", params.flightNumber);
  query.set("departureDate", params.departureDate);
  query.set("originAirport", params.originAirport);
  query.set("destinationAirport", params.destinationAirport);
  if (params.limit != null) {
    query.set("limit", String(params.limit));
  }
  if (params.afterUserId) {
    query.set("afterUserId", params.afterUserId);
  }
  return query.toString();
}

export function flightToTripPayload(flight: FlightOption): TripSearchPayload {
  return {
    originAirport: flight.originAirport,
    destinationAirport: flight.destinationAirport,
    airlineCode: flight.airlineCode,
    departureAt: new Date(flight.departureAt).toISOString(),
    flightNumber: flight.flightNumber || undefined,
  };
}
