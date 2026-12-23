import type {
  FlightOption,
  FlightSearchHeader,
  FlightSearchResult,
} from "@/types/travel";

interface RawAirport {
  fs?: string;
  iata?: string;
  name?: string;
  city?: string;
  terminal?: string | null;
  timeZoneRegionName?: string;
  times?: {
    scheduled?: {
      time?: string;
      ampm?: string;
      time24?: string;
      timezone?: string;
    } | null;
  } | null;
}

interface RawTime {
  timeAMPM?: string;
  time24?: string;
}

interface RawCarrier {
  fs?: string;
  name?: string;
  flightNumber?: string;
}

interface RawRouteFlight {
  sortTime?: string;
  departureTime?: RawTime | null;
  arrivalTime?: RawTime | null;
  carrier?: RawCarrier | null;
  operatedBy?: string | null;
  url?: string | null;
  isCodeshare?: boolean;
}

interface RawHeader {
  date?: string;
  title?: string;
  departureAirport?: RawAirport | null;
  arrivalAirport?: RawAirport | null;
}

interface RawFlightDetails {
  flightId?: number | string;
  sortTime?: string;
  schedule?: {
    scheduledDepartureUTC?: string | null;
    scheduledArrivalUTC?: string | null;
  } | null;
  status?: {
    status?: string | null;
    statusDescription?: string | null;
  } | null;
  resultHeader?: {
    carrier?: RawCarrier | null;
    flightNumber?: string | null;
    statusDescription?: string | null;
    status?: string | null;
    departureAirportFS?: string | null;
    arrivalAirportFS?: string | null;
  } | null;
  ticketHeader?: {
    carrier?: RawCarrier | null;
    flightNumber?: string | null;
  } | null;
  operatedBy?: string | null;
  departureAirport?: RawAirport | null;
  arrivalAirport?: RawAirport | null;
  additionalFlightInfo?: {
    flightDuration?: string | null;
    equipment?: {
      name?: string | null;
    } | null;
  } | null;
}

interface RawRoutePayload {
  header?: RawHeader | null;
  flights?: RawRouteFlight[] | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Unwraps `{ source, data: { data: inner } }`, `{ data: inner }`, or direct `inner`. */
function unwrapDataPayload(payload: unknown): {
  source?: string;
  inner: Record<string, unknown> | null;
} {
  if (!isRecord(payload)) return { inner: null };
  const source = typeof payload.source === "string" ? payload.source : undefined;

  let current: Record<string, unknown> = payload;
  for (let depth = 0; depth < 3; depth++) {
    if (isRecord(current.data)) {
      current = current.data;
    } else {
      break;
    }
  }
  return { source, inner: current };
}

function parseMinutes(time24: string | undefined): number | null {
  if (!time24) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(time24.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h`;
  return `${minutes}m`;
}

function extractFlightId(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  const match = /[?&]flightId=([^&]+)/.exec(url);
  return match?.[1];
}

function sanitizeCarrierCode(rawFs: string): string {
  return rawFs.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

function parseHeader(
  rawHeader: RawHeader | null | undefined,
): FlightSearchHeader | undefined {
  if (!rawHeader) return undefined;

  const originAirport = (
    rawHeader.departureAirport?.iata ??
    rawHeader.departureAirport?.fs ??
    ""
  )
    .trim()
    .toUpperCase();

  const destinationAirport = (
    rawHeader.arrivalAirport?.iata ??
    rawHeader.arrivalAirport?.fs ??
    ""
  )
    .trim()
    .toUpperCase();

  if (!originAirport || !destinationAirport) return undefined;

  return {
    date: rawHeader.date?.trim() || undefined,
    title: rawHeader.title?.trim() || undefined,
    originAirport,
    originCity: rawHeader.departureAirport?.city?.trim() || undefined,
    originName: rawHeader.departureAirport?.name?.trim() || undefined,
    originTimeZone:
      rawHeader.departureAirport?.timeZoneRegionName?.trim() || undefined,
    destinationAirport,
    destinationCity: rawHeader.arrivalAirport?.city?.trim() || undefined,
    destinationName: rawHeader.arrivalAirport?.name?.trim() || undefined,
    destinationTimeZone:
      rawHeader.arrivalAirport?.timeZoneRegionName?.trim() || undefined,
  };
}

function computeFlightTiming(
  departureTime24: string | undefined,
  arrivalTime24: string | undefined,
): { arrivesNextDay: boolean; durationLabel?: string } {
  const depMins = parseMinutes(departureTime24);
  const arrMins = parseMinutes(arrivalTime24);
  if (depMins === null || arrMins === null) {
    return { arrivesNextDay: false };
  }

  const arrivesNextDay = arrMins < depMins;
  const diff = arrivesNextDay ? arrMins + 24 * 60 - depMins : arrMins - depMins;

  return {
    arrivesNextDay,
    durationLabel: diff > 0 ? formatDuration(diff) : undefined,
  };
}

function parseRouteOptions(
  container: RawRoutePayload,
  fallbackOrigin: string,
  fallbackDestination: string,
): FlightSearchResult {
  const header = parseHeader(container.header);
  const rawFlights = Array.isArray(container.flights) ? container.flights : [];

  const originAirport = header?.originAirport ?? fallbackOrigin.toUpperCase();
  const destinationAirport =
    header?.destinationAirport ?? fallbackDestination.toUpperCase();

  const flights: FlightOption[] = [];
  const codesharesByFlightId = new Map<string, string[]>();

  rawFlights.forEach((raw, index) => {
    const carrierFs = raw.carrier?.fs?.trim();
    const sortTime = raw.sortTime?.trim();
    if (!carrierFs || !sortTime) return;

    const timestamp = new Date(sortTime);
    if (!Number.isFinite(timestamp.getTime())) return;

    const displayAirlineCode = carrierFs.toUpperCase();
    const airlineCode = sanitizeCarrierCode(carrierFs);
    const flightNumber = raw.carrier?.flightNumber?.trim() ?? "";
    const flightId = extractFlightId(raw.url);
    const isCodeshare = Boolean(raw.isCodeshare);
    const departureTime24 = raw.departureTime?.time24?.trim();
    const arrivalTime24 = raw.arrivalTime?.time24?.trim();
    const { arrivesNextDay, durationLabel } = computeFlightTiming(
      departureTime24,
      arrivalTime24,
    );

    if (isCodeshare && flightId) {
      const existing = codesharesByFlightId.get(flightId) ?? [];
      existing.push(
        flightNumber
          ? `${displayAirlineCode} ${flightNumber}`
          : displayAirlineCode,
      );
      codesharesByFlightId.set(flightId, existing);
    }

    flights.push({
      id: `${displayAirlineCode}-${flightNumber}-${flightId ?? timestamp.toISOString()}-${index}`,
      flightId,
      originAirport,
      destinationAirport,
      airlineCode,
      displayAirlineCode,
      airlineName: raw.carrier?.name?.trim() || undefined,
      flightNumber,
      departureAt: timestamp.toISOString(),
      departureTimeLabel: departureTime24 || raw.departureTime?.timeAMPM || "—",
      departureTimeAMPM: raw.departureTime?.timeAMPM?.trim() || undefined,
      arrivalTimeLabel: arrivalTime24 || raw.arrivalTime?.timeAMPM || undefined,
      arrivalTimeAMPM: raw.arrivalTime?.timeAMPM?.trim() || undefined,
      arrivesNextDay,
      durationLabel,
      isCodeshare,
      operatedBy: raw.operatedBy?.trim() || undefined,
      codeshareLabels: [],
    });
  });

  const enrichedFlights = flights.map((flight) => {
    if (!flight.isCodeshare && flight.flightId) {
      return {
        ...flight,
        codeshareLabels: codesharesByFlightId.get(flight.flightId) ?? [],
      };
    }
    return flight;
  });

  return { header, flights: enrichedFlights };
}

function parseFlightDetails(details: RawFlightDetails): FlightSearchResult {
  const carrier = details.resultHeader?.carrier ?? details.ticketHeader?.carrier;
  const carrierFs = carrier?.fs?.trim();
  const sortTime =
    details.sortTime?.trim() ??
    details.schedule?.scheduledDepartureUTC?.trim() ??
    undefined;

  const originAirport = (
    details.departureAirport?.iata ??
    details.departureAirport?.fs ??
    details.resultHeader?.departureAirportFS ??
    ""
  )
    .trim()
    .toUpperCase();

  const destinationAirport = (
    details.arrivalAirport?.iata ??
    details.arrivalAirport?.fs ??
    details.resultHeader?.arrivalAirportFS ??
    ""
  )
    .trim()
    .toUpperCase();

  if (!carrierFs || !sortTime || !originAirport || !destinationAirport) {
    return { flights: [] };
  }

  const timestamp = new Date(sortTime);
  if (!Number.isFinite(timestamp.getTime())) {
    return { flights: [] };
  }

  const displayAirlineCode = carrierFs.toUpperCase();
  const airlineCode = sanitizeCarrierCode(carrierFs);
  const flightNumber = (
    details.resultHeader?.flightNumber ??
    details.ticketHeader?.flightNumber ??
    ""
  ).trim();

  const depScheduled = details.departureAirport?.times?.scheduled;
  const arrScheduled = details.arrivalAirport?.times?.scheduled;
  const departureTime24 = depScheduled?.time24?.trim();
  const arrivalTime24 = arrScheduled?.time24?.trim();
  const { arrivesNextDay, durationLabel } = computeFlightTiming(
    departureTime24,
    arrivalTime24,
  );

  const originTerminal = details.departureAirport?.terminal?.trim() || undefined;
  const destinationTerminal =
    details.arrivalAirport?.terminal?.trim() || undefined;

  const flightId =
    details.flightId != null ? String(details.flightId) : undefined;

  const header: FlightSearchHeader = {
    originAirport,
    originCity: details.departureAirport?.city?.trim() || undefined,
    originName: details.departureAirport?.name?.trim() || undefined,
    originTimeZone:
      details.departureAirport?.timeZoneRegionName?.trim() || undefined,
    destinationAirport,
    destinationCity: details.arrivalAirport?.city?.trim() || undefined,
    destinationName: details.arrivalAirport?.name?.trim() || undefined,
    destinationTimeZone:
      details.arrivalAirport?.timeZoneRegionName?.trim() || undefined,
  };

  const operatedBy = details.operatedBy?.trim() || undefined;

  const flight: FlightOption = {
    id: `${displayAirlineCode}-${flightNumber}-${flightId ?? timestamp.toISOString()}`,
    flightId,
    originAirport,
    destinationAirport,
    airlineCode,
    displayAirlineCode,
    airlineName: carrier?.name?.trim() || undefined,
    flightNumber,
    departureAt: timestamp.toISOString(),
    departureTimeLabel: departureTime24 || depScheduled?.time || "—",
    departureTimeAMPM:
      depScheduled?.time && depScheduled?.ampm
        ? `${depScheduled.time}${depScheduled.ampm}`
        : undefined,
    arrivalTimeLabel: arrivalTime24 || arrScheduled?.time || undefined,
    arrivalTimeAMPM:
      arrScheduled?.time && arrScheduled?.ampm
        ? `${arrScheduled.time}${arrScheduled.ampm}`
        : undefined,
    arrivesNextDay,
    durationLabel:
      details.additionalFlightInfo?.flightDuration?.trim() || durationLabel,
    originTerminal: originTerminal ? `T${originTerminal.replace(/^T/i, "")}` : undefined,
    destinationTerminal: destinationTerminal
      ? `T${destinationTerminal.replace(/^T/i, "")}`
      : undefined,
    statusLabel:
      details.status?.statusDescription?.trim() ||
      details.resultHeader?.statusDescription?.trim() ||
      details.status?.status?.trim() ||
      undefined,
    aircraftName:
      details.additionalFlightInfo?.equipment?.name?.trim() || undefined,
    isCodeshare: Boolean(operatedBy),
    operatedBy,
    codeshareLabels: [],
  };

  return { header, flights: [flight] };
}

export function parseFlightSearchResponse(
  payload: unknown,
  fallbackOrigin = "",
  fallbackDestination = "",
): FlightSearchResult {
  const { source, inner } = unwrapDataPayload(payload);
  if (!inner) return { flights: [] };

  if (source === "FLIGHT_DETAILS" || "resultHeader" in inner || "flightId" in inner) {
    return parseFlightDetails(inner as unknown as RawFlightDetails);
  }

  return parseRouteOptions(
    inner as unknown as RawRoutePayload,
    fallbackOrigin,
    fallbackDestination,
  );
}
