import type {
  FlightIdentity,
  ItineraryResponse,
  SavedTripRecord,
  Traveller,
  TravellerView,
  VerificationStatus,
  VerifyItineraryResponse,
} from "@/types/travel";
import { ApiError } from "@/lib/api-error";
import { normalizeIntentions } from "./intentions";

export const MAX_TICKET_FILE_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_TICKET_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;
export const ACCEPTED_TICKET_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png"] as const;

export function buildFlightIdentityKey(flight: FlightIdentity): string {
  return [
    flight.originAirport.trim().toUpperCase(),
    flight.destinationAirport.trim().toUpperCase(),
    flight.flightNumber.trim().toUpperCase(),
    flight.departureDate.trim(),
  ].join("|");
}

export function isFlightIdentityMatched(
  status: VerificationStatus | undefined | null,
): boolean {
  return status === "DOCUMENT_MATCHED" || status === "VERIFIED";
}

export function canUnlockTravellers(
  trip:
    | Pick<SavedTripRecord, "itineraryStatus" | "verificationStatus" | "discoveryOpen">
    | null
    | undefined,
): boolean {
  if (!trip) return false;
  if (trip.itineraryStatus !== "ACTIVE") return false;
  if (trip.discoveryOpen === false) return false;
  return isFlightIdentityMatched(trip.verificationStatus);
}

export function isFullTravellerSummary(
  traveller: TravellerView,
): traveller is Traveller {
  return (
    typeof (traveller as Traveller).userId === "string" &&
    (traveller as Traveller).userId.trim().length > 0
  );
}

export function validateTicketFile(file: File | null): string | null {
  if (!file) {
    return "Choose a PDF, JPG, or PNG boarding pass or ticket.";
  }
  if (file.size <= 0) {
    return "This file appears to be empty. Choose a readable ticket file.";
  }
  if (file.size > MAX_TICKET_FILE_BYTES) {
    return "File exceeds the 5 MB limit. Choose a smaller PDF, JPG, or PNG.";
  }

  const lowerName = file.name.toLowerCase();
  const hasAllowedExtension = ACCEPTED_TICKET_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext),
  );
  const hasAllowedMime =
    file.type.length > 0 &&
    (ACCEPTED_TICKET_MIME_TYPES as readonly string[]).includes(file.type);

  if (!hasAllowedMime && !hasAllowedExtension) {
    return "Unsupported file type. Upload a PDF, JPG, or PNG file.";
  }
  if (file.type.length > 0 && !hasAllowedMime) {
    return "Unsupported file type. Upload a PDF, JPG, or PNG file.";
  }

  return null;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const MISMATCH_LABELS: Record<string, string> = {
  flightNumber: "flight number",
  originAirport: "origin airport",
  destinationAirport: "destination airport",
  departureDate: "departure date",
};

export function formatMismatchSummary(
  response: Pick<VerifyItineraryResponse, "mismatchedFields" | "reasonCode">,
): string | null {
  const fields = Array.isArray(response.mismatchedFields)
    ? response.mismatchedFields
        .map((field) => MISMATCH_LABELS[field] ?? field)
        .filter(Boolean)
    : [];

  if (fields.length > 0) {
    return `Mismatched details: ${fields.join(", ")}.`;
  }

  if (response.reasonCode === "NO_BARCODE_FOUND") {
    return "No readable barcode was found on the document.";
  }
  if (
    response.reasonCode === "UNREADABLE_BCBP" ||
    response.reasonCode === "UNSUPPORTED_OR_MALFORMED_BARCODE"
  ) {
    return "The barcode could not be read as a supported single-segment boarding pass.";
  }
  if (
    response.reasonCode === "MULTI_SEGMENT_UNSUPPORTED" ||
    response.reasonCode === "UNSUPPORTED_MULTI_LEG"
  ) {
    return "Multi-segment tickets are not supported yet. Upload a single-flight boarding pass.";
  }
  if (response.reasonCode === "MULTIPLE_CONFLICTING_BARCODES") {
    return "Multiple conflicting barcodes were found. Upload a single-flight boarding pass.";
  }
  return null;
}

export function mapVerifyErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 400:
        return error.message || "Invalid file or flight details. No trip was saved.";
      case 401:
        return "Your session expired. Sign in again to verify your flight.";
      case 403:
        return "Complete your profile before verifying a trip.";
      case 409:
        if (error.code === "TRIP_DISCOVERY_CLOSED") {
          return "Discovery has closed for this trip.";
        }
        return "This itinerary was previously cancelled and cannot be re-verified.";
      case 413:
        return "File is too large or exceeds image dimension limits. Upload a smaller PDF, JPG, or PNG (max 5 MB).";
      case 415:
        return "Unsupported file content. Upload a valid PDF, JPG, or PNG ticket.";
      case 429:
        return "Too many verification attempts right now. Please wait a moment and try again.";
      case 503:
        return "Ticket scanner is temporarily busy. Please try again shortly.";
      default:
        return error.message || "Verification failed. Please try again.";
    }
  }
  return "Could not reach the server. Check your connection and check My Trips before retrying.";
}

export function mapPreferencesErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "TRIP_DISCOVERY_CLOSED") {
      return "Discovery has closed for this trip.";
    }
    if (error.code === "ITINERARY_NOT_VERIFIED") {
      return "Verify your ticket before making this trip visible.";
    }
    if (error.status === 404 || error.code === "ITINERARY_NOT_FOUND") {
      return "This trip could not be found.";
    }
    if (error.status === 401) {
      return "Your session expired. Sign in again to update preferences.";
    }
    if (error.status === 403) {
      return "Complete your profile before updating preferences.";
    }
    return error.message || "Could not save trip preferences. Please try again.";
  }
  return "Could not save trip preferences. Check your connection and try again.";
}

export function toSavedTripRecord(
  response: VerifyItineraryResponse,
  previous?: SavedTripRecord,
): SavedTripRecord {
  const preserveMatch =
    previous &&
    isFlightIdentityMatched(previous.verificationStatus) &&
    !isFlightIdentityMatched(response.verificationStatus);

  return {
    itineraryId: response.itineraryId,
    flightId: response.flightId,
    flightNumber: response.flightNumber.toUpperCase(),
    departureDate: response.departureDate,
    originAirport: response.originAirport.toUpperCase(),
    destinationAirport: response.destinationAirport.toUpperCase(),
    departureAt: previous?.departureAt ?? null,
    arrivalAt: previous?.arrivalAt ?? null,
    verificationStatus: preserveMatch
      ? previous.verificationStatus
      : response.verificationStatus,
    verificationMethod: preserveMatch
      ? previous.verificationMethod
      : response.verificationMethod,
    itineraryStatus: response.itineraryStatus,
    isVisible: preserveMatch ? previous.isVisible : response.isVisible,
    verifiedAt: preserveMatch ? previous.verifiedAt : response.verifiedAt,
    // Preserve server-enriched discovery fields when verify response omits them; never fabricate 0 or true.
    intentions:
      response.intentions !== undefined
        ? normalizeIntentions(response.intentions)
        : (previous?.intentions ?? []),
    discoveryClosesAt:
      response.discoveryClosesAt !== undefined
        ? response.discoveryClosesAt
        : (previous?.discoveryClosesAt ?? null),
    discoveryCutoffBasis:
      response.discoveryCutoffBasis !== undefined
        ? response.discoveryCutoffBasis
        : (previous?.discoveryCutoffBasis ?? null),
    discoveryOpen:
      typeof response.discoveryOpen === "boolean"
        ? response.discoveryOpen
        : previous?.discoveryOpen,
    visibleTravellerCount:
      typeof response.visibleTravellerCount === "number"
        ? response.visibleTravellerCount
        : previous?.visibleTravellerCount,
    lastOutcome: response.verificationOutcome,
    lastReasonCode: response.reasonCode,
    lastMismatchedFields: Array.isArray(response.mismatchedFields)
      ? response.mismatchedFields
      : [],
  };
}

export function itineraryToSavedTripRecord(
  itinerary: ItineraryResponse,
  previous?: SavedTripRecord,
): SavedTripRecord {
  const isMatched = isFlightIdentityMatched(itinerary.verificationStatus);
  const keepHints = Boolean(previous && !isMatched);

  return {
    itineraryId: itinerary.id,
    flightId: itinerary.flightId,
    flightNumber: itinerary.flightNumber.toUpperCase(),
    departureDate: itinerary.departureDate,
    originAirport: itinerary.originAirport.toUpperCase(),
    destinationAirport: itinerary.destinationAirport.toUpperCase(),
    departureAt: itinerary.departureAt ?? null,
    arrivalAt: itinerary.arrivalAt ?? null,
    verificationStatus: itinerary.verificationStatus,
    verificationMethod: itinerary.verificationMethod ?? null,
    itineraryStatus: itinerary.itineraryStatus,
    isVisible: itinerary.isVisible,
    verifiedAt: itinerary.verifiedAt ?? null,
    intentions:
      itinerary.intentions !== undefined
        ? normalizeIntentions(itinerary.intentions)
        : (previous?.intentions ?? []),
    discoveryClosesAt:
      itinerary.discoveryClosesAt !== undefined
        ? itinerary.discoveryClosesAt
        : null,
    discoveryCutoffBasis:
      itinerary.discoveryCutoffBasis !== undefined
        ? itinerary.discoveryCutoffBasis
        : null,
    discoveryOpen:
      typeof itinerary.discoveryOpen === "boolean"
        ? itinerary.discoveryOpen
        : undefined,
    visibleTravellerCount:
      typeof itinerary.visibleTravellerCount === "number"
        ? itinerary.visibleTravellerCount
        : undefined,
    lastOutcome: keepHints ? previous?.lastOutcome : undefined,
    lastReasonCode: keepHints ? previous?.lastReasonCode : undefined,
    lastMismatchedFields: keepHints
      ? (previous?.lastMismatchedFields ?? [])
      : [],
  };
}

export function mergeServerItineraries(
  serverItems: ItineraryResponse[],
  previous: SavedTripRecord[] = [],
): SavedTripRecord[] {
  const previousById = new Map<number, SavedTripRecord>();
  const previousByFlight = new Map<string, SavedTripRecord>();

  for (const record of previous) {
    previousById.set(record.itineraryId, record);
    previousByFlight.set(buildFlightIdentityKey(record), record);
  }

  return serverItems.map((item) => {
    const prev =
      previousById.get(item.id) ??
      previousByFlight.get(buildFlightIdentityKey(item));
    return itineraryToSavedTripRecord(item, prev);
  });
}

export function upsertSavedTrip(
  existing: SavedTripRecord[],
  response: VerifyItineraryResponse,
): SavedTripRecord[] {
  const matchIdx = existing.findIndex(
    (item) =>
      item.itineraryId === response.itineraryId ||
      buildFlightIdentityKey(item) === buildFlightIdentityKey(response),
  );
  if (matchIdx === -1) {
    return [toSavedTripRecord(response), ...existing];
  }
  const updated = toSavedTripRecord(response, existing[matchIdx]);
  return existing.map((item, idx) => (idx === matchIdx ? updated : item));
}

export function upsertSavedItinerary(
  existing: SavedTripRecord[],
  itinerary: ItineraryResponse,
): SavedTripRecord[] {
  const matchIdx = existing.findIndex(
    (item) =>
      item.itineraryId === itinerary.id ||
      buildFlightIdentityKey(item) === buildFlightIdentityKey(itinerary),
  );
  const next = itineraryToSavedTripRecord(
    itinerary,
    matchIdx >= 0 ? existing[matchIdx] : undefined,
  );
  if (matchIdx === -1) {
    return [next, ...existing];
  }
  return existing.map((item, idx) => (idx === matchIdx ? next : item));
}

export function findTripForFlight(
  trips: SavedTripRecord[],
  flight: FlightIdentity | null,
): SavedTripRecord | null {
  if (!flight) return null;
  const key = buildFlightIdentityKey(flight);
  return trips.find((trip) => buildFlightIdentityKey(trip) === key) ?? null;
}
