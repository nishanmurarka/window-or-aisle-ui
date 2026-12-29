import type { Airport, FlightIdentity, SavedTripRecord } from "@/types/travel";

const SINGLE_ZONE_BY_COUNTRY: Record<string, string> = {
  IN: "Asia/Kolkata",
  SG: "Asia/Singapore",
  AE: "Asia/Dubai",
  QA: "Asia/Qatar",
  OM: "Asia/Muscat",
  BH: "Asia/Bahrain",
  KW: "Asia/Kuwait",
  SA: "Asia/Riyadh",
  LK: "Asia/Colombo",
  NP: "Asia/Kathmandu",
  BD: "Asia/Dhaka",
  PK: "Asia/Karachi",
  TH: "Asia/Bangkok",
  MY: "Asia/Kuala_Lumpur",
  VN: "Asia/Ho_Chi_Minh",
  PH: "Asia/Manila",
  TW: "Asia/Taipei",
  HK: "Asia/Hong_Kong",
  JP: "Asia/Tokyo",
  KR: "Asia/Seoul",
  DE: "Europe/Berlin",
  CH: "Europe/Zurich",
  IT: "Europe/Rome",
  AT: "Europe/Vienna",
  BE: "Europe/Brussels",
  IE: "Europe/Dublin",
};

const MAX_TIMER_DELAY_MS = 24 * 60 * 60 * 1000;

export function getAirportCity(
  airports: readonly Airport[],
  iataCode: string,
): string | null {
  const code = iataCode.trim().toUpperCase();
  const match = airports.find((a) => a.iataCode.toUpperCase() === code);
  const city = match?.city?.trim();
  return city && city.length > 0 ? city : null;
}

export function getReliableOriginTimeZone(
  airports: readonly Airport[],
  iataCode: string,
): string | null {
  const code = iataCode.trim().toUpperCase();
  const match = airports.find((a) => a.iataCode.toUpperCase() === code);
  if (!match?.countryCode) return null;
  return SINGLE_ZONE_BY_COUNTRY[match.countryCode.toUpperCase()] ?? null;
}

export function buildExploreDeepLink(flight: FlightIdentity): string {
  const query = new URLSearchParams({
    flightNumber: flight.flightNumber.trim().toUpperCase(),
    departureDate: flight.departureDate.trim(),
    originAirport: flight.originAirport.trim().toUpperCase(),
    destinationAirport: flight.destinationAirport.trim().toUpperCase(),
  });
  return `/travel?${query.toString()}`;
}

export function isTripDiscoveryOpen(
  trip: Pick<SavedTripRecord, "itineraryStatus" | "discoveryOpen">,
): boolean {
  return trip.itineraryStatus === "ACTIVE" && trip.discoveryOpen === true;
}

export function isTripDiscoveryClosed(
  trip: Pick<SavedTripRecord, "itineraryStatus" | "discoveryOpen">,
): boolean {
  return (
    trip.itineraryStatus === "CANCELLED" ||
    trip.itineraryStatus === "COMPLETED" ||
    trip.discoveryOpen === false
  );
}

function compareUpcomingTrips(a: SavedTripRecord, b: SavedTripRecord): number {
  const aTime = a.discoveryClosesAt ? Date.parse(a.discoveryClosesAt) : NaN;
  const bTime = b.discoveryClosesAt ? Date.parse(b.discoveryClosesAt) : NaN;
  const aValid = Number.isFinite(aTime);
  const bValid = Number.isFinite(bTime);
  if (aValid && bValid && aTime !== bTime) return aTime - bTime;
  if (aValid !== bValid) return aValid ? -1 : 1;

  if (a.departureDate !== b.departureDate) {
    return a.departureDate.localeCompare(b.departureDate);
  }
  return a.itineraryId - b.itineraryId;
}

export function splitTrips(trips: readonly SavedTripRecord[]): {
  upcoming: SavedTripRecord[];
  history: SavedTripRecord[];
} {
  const upcoming: SavedTripRecord[] = [];
  const history: SavedTripRecord[] = [];
  for (const trip of trips) {
    if (isTripDiscoveryOpen(trip)) {
      upcoming.push(trip);
    } else {
      history.push(trip);
    }
  }
  upcoming.sort(compareUpcomingTrips);
  return { upcoming, history };
}

export function selectNearestUpcomingTrip(
  trips: readonly SavedTripRecord[],
): SavedTripRecord | null {
  const { upcoming } = splitTrips(trips);
  return upcoming[0] ?? null;
}

export function getNextCutoffDelayMs(
  trips: readonly SavedTripRecord[],
  nowMs = Date.now(),
): number | null {
  let minDelay: number | null = null;
  for (const trip of trips) {
    if (!isTripDiscoveryOpen(trip) || !trip.discoveryClosesAt) continue;
    const cutoffMs = Date.parse(trip.discoveryClosesAt);
    if (!Number.isFinite(cutoffMs)) continue;
    const delay = cutoffMs - nowMs;
    if (delay > 0 && (minDelay === null || delay < minDelay)) {
      minDelay = delay;
    }
  }
  if (minDelay === null) return null;
  return Math.min(minDelay + 50, MAX_TIMER_DELAY_MS);
}

export function formatCountdown(
  departureAt: string | null | undefined,
  nowMs = Date.now(),
): string | null {
  if (!departureAt) return null;
  const targetMs = Date.parse(departureAt);
  if (!Number.isFinite(targetMs)) return null;
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return null;

  const totalMinutes = Math.floor(diffMs / 60_000);
  if (totalMinutes < 1) return "In less than a minute";
  if (totalMinutes < 60) return `In ${totalMinutes}m`;

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours < 24) {
    return minutes > 0 ? `In ${hours}h ${minutes}m` : `In ${hours}h`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `In ${days}d ${remHours}h` : `In ${days}d`;
}

export function formatDepartureSchedule(
  trip: Pick<
    SavedTripRecord,
    "departureDate" | "departureAt" | "originAirport" | "discoveryCutoffBasis" | "discoveryOpen"
  >,
  airports: readonly Airport[],
): { label: string; isDateOnly: boolean } {
  if (!trip.departureAt) {
    return {
      label:
        trip.discoveryOpen === false
          ? `${trip.departureDate} · Discovery closed / timing unavailable`
          : `${trip.departureDate} · Departure time unavailable`,
      isDateOnly: true,
    };
  }
  const date = new Date(trip.departureAt);
  if (!Number.isFinite(date.getTime())) {
    return {
      label: `${trip.departureDate} · Departure time unavailable`,
      isDateOnly: true,
    };
  }

  const originTz = getReliableOriginTimeZone(airports, trip.originAirport);
  const tz = originTz ?? "UTC";
  try {
    const formatted = new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: tz,
      timeZoneName: "short",
    }).format(date);
    return { label: formatted, isDateOnly: false };
  } catch {
    return {
      label: `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`,
      isDateOnly: false,
    };
  }
}

export function formatShortFlightDate(isoDate: string): string {
  const trimmed = isoDate.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return trimmed;
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  if (!Number.isFinite(date.getTime())) return trimmed;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

export function getFirstName(fullName: string | null | undefined): string {
  const first = (fullName ?? "").trim().split(/\s+/).find(Boolean);
  return first ?? "";
}
