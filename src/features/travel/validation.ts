import type {
  FlightOption,
  FlightSearchFormValues,
  FlightSearchParams,
  TripSearchPayload,
} from "@/types/travel";

const IATA_REGEX = /^[A-Z]{3}$/;
const AIRLINE_REGEX = /^[A-Z0-9]{2,3}$/;
const FLIGHT_NUMBER_REGEX = /^[A-Z0-9]{1,8}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function getTodayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidDepartureDate(
  departureDate: string,
  todayIso = getTodayIsoDate(),
): boolean {
  if (!DATE_REGEX.test(departureDate)) return false;
  const parsed = new Date(`${departureDate}T00:00:00`);
  if (!Number.isFinite(parsed.getTime())) return false;
  return departureDate >= todayIso;
}

export function isRouteSearchValid(
  values: Pick<
    FlightSearchFormValues,
    "originAirport" | "destinationAirport" | "departureDate"
  >,
  todayIso = getTodayIsoDate(),
): boolean {
  return (
    IATA_REGEX.test(values.originAirport) &&
    IATA_REGEX.test(values.destinationAirport) &&
    values.originAirport !== values.destinationAirport &&
    isValidDepartureDate(values.departureDate, todayIso)
  );
}

export function isFlightNumberSearchValid(
  values: Pick<
    FlightSearchFormValues,
    "airlineCode" | "flightNumber" | "departureDate"
  >,
  todayIso = getTodayIsoDate(),
): boolean {
  return (
    AIRLINE_REGEX.test(values.airlineCode) &&
    FLIGHT_NUMBER_REGEX.test(values.flightNumber) &&
    isValidDepartureDate(values.departureDate, todayIso)
  );
}

export function isFlightSearchFormValid(
  values: FlightSearchFormValues,
  todayIso = getTodayIsoDate(),
): boolean {
  return values.mode === "route"
    ? isRouteSearchValid(values, todayIso)
    : isFlightNumberSearchValid(values, todayIso);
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
  return {
    mode: "flight",
    airlineCode: values.airlineCode,
    flightNumber: values.flightNumber,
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

export function flightToTripPayload(flight: FlightOption): TripSearchPayload {
  return {
    originAirport: flight.originAirport,
    destinationAirport: flight.destinationAirport,
    airlineCode: flight.airlineCode,
    departureAt: new Date(flight.departureAt).toISOString(),
    flightNumber: flight.flightNumber || undefined,
  };
}
