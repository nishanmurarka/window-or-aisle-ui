import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api-error";
import {
  MAX_TICKET_FILE_BYTES,
  buildFlightIdentityKey,
  canUnlockTravellers,
  formatMismatchSummary,
  isFlightIdentityMatched,
  isFullTravellerSummary,
  mapPreferencesErrorMessage,
  mapVerifyErrorMessage,
  mergeServerItineraries,
  upsertSavedTrip,
  validateTicketFile,
} from "./verification";

describe("verification helpers", () => {
  it("validates PDF, JPG, PNG files and rejects empty, oversized, or unsupported types", () => {
    expect(validateTicketFile(null)).toBeTruthy();

    const empty = new File([], "ticket.pdf", { type: "application/pdf" });
    expect(validateTicketFile(empty)).toMatch(/empty/i);

    const huge = new File(
      [new Uint8Array(MAX_TICKET_FILE_BYTES + 1)],
      "ticket.pdf",
      { type: "application/pdf" },
    );
    expect(validateTicketFile(huge)).toMatch(/5 MB/i);

    const bad = new File(["hello"], "ticket.txt", { type: "text/plain" });
    expect(validateTicketFile(bad)).toMatch(/unsupported/i);

    expect(validateTicketFile(new File(["%PDF"], "pass.pdf", { type: "application/pdf" }))).toBeNull();
    expect(validateTicketFile(new File(["jpg"], "pass.jpg", { type: "image/jpeg" }))).toBeNull();
    expect(validateTicketFile(new File(["png"], "pass.png", { type: "image/png" }))).toBeNull();
  });

  it("treats only DOCUMENT_MATCHED and VERIFIED as matched and locks unknown statuses", () => {
    expect(isFlightIdentityMatched("DOCUMENT_MATCHED")).toBe(true);
    expect(isFlightIdentityMatched("VERIFIED")).toBe(true);
    expect(isFlightIdentityMatched("UNVERIFIED")).toBe(false);
    expect(isFlightIdentityMatched("PENDING")).toBe(false);
    expect(isFlightIdentityMatched("REJECTED")).toBe(false);
    expect(isFlightIdentityMatched(undefined)).toBe(false);
  });

  it("allows unlocking travellers only for ACTIVE matched open itineraries", () => {
    expect(
      canUnlockTravellers({
        itineraryStatus: "ACTIVE",
        verificationStatus: "DOCUMENT_MATCHED",
        discoveryOpen: true,
      }),
    ).toBe(true);
    expect(
      canUnlockTravellers({
        itineraryStatus: "ACTIVE",
        verificationStatus: "DOCUMENT_MATCHED",
        discoveryOpen: false,
      }),
    ).toBe(false);
    expect(
      canUnlockTravellers({
        itineraryStatus: "COMPLETED",
        verificationStatus: "DOCUMENT_MATCHED",
        discoveryOpen: false,
      }),
    ).toBe(false);
    expect(canUnlockTravellers(null)).toBe(false);
  });

  it("distinguishes full TravellerSummary by userId", () => {
    expect(
      isFullTravellerSummary({
        userId: "11111111-1111-1111-1111-111111111111",
        name: "Neha Sharma",
        age: 24,
        profession: "Engineer",
        gender: "Female",
        verificationStatus: "DOCUMENT_MATCHED",
      }),
    ).toBe(true);
    expect(
      isFullTravellerSummary({
        name: "Neha Sharma",
        age: 24,
        profession: "Engineer",
      }),
    ).toBe(false);
  });

  it("builds normalized canonical flight identity keys and mismatch summaries", () => {
    expect(
      buildFlightIdentityKey({
        originAirport: "blr",
        destinationAirport: "ccu",
        flightNumber: "6e3451",
        departureDate: "2026-12-25",
      }),
    ).toBe("BLR|CCU|6E3451|2026-12-25");
    expect(
      formatMismatchSummary({
        mismatchedFields: ["flightNumber", "departureDate"],
        reasonCode: null,
      }),
    ).toBe("Mismatched details: flight number, departure date.");
  });

  it("maps verify and preferences HTTP errors to actionable messages", () => {
    expect(mapVerifyErrorMessage(new ApiError(409, "cancelled"))).toMatch(/cancelled/i);
    expect(mapVerifyErrorMessage(new ApiError(409, "closed", "TRIP_DISCOVERY_CLOSED"))).toBe(
      "Discovery has closed for this trip.",
    );
    expect(mapPreferencesErrorMessage(new ApiError(409, "closed", "TRIP_DISCOVERY_CLOSED"))).toBe(
      "Discovery has closed for this trip.",
    );
    expect(mapPreferencesErrorMessage(new ApiError(409, "not verified", "ITINERARY_NOT_VERIFIED"))).toMatch(
      /verify your ticket/i,
    );
    expect(mapPreferencesErrorMessage(new ApiError(404, "missing", "ITINERARY_NOT_FOUND"))).toMatch(
      /could not be found/i,
    );
  });

  it("preserves enriched fields on verify responses that omit them and never fabricates 0 or true", () => {
    const initial = mergeServerItineraries([
      {
        id: 501,
        flightId: 101,
        flightNumber: "6E3451",
        departureDate: "2099-12-25",
        originAirport: "BLR",
        destinationAirport: "CCU",
        verificationStatus: "UNVERIFIED",
        itineraryStatus: "ACTIVE",
        isVisible: false,
        intentions: ["AIRPORT_COFFEE"],
        discoveryClosesAt: "2099-12-25T05:00:00Z",
        discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
        discoveryOpen: true,
        visibleTravellerCount: 4,
      },
    ]);

    const afterVerifyWithoutEnrichment = upsertSavedTrip(initial, {
      itineraryId: 501,
      flightId: 101,
      flightNumber: "6E3451",
      originAirport: "BLR",
      destinationAirport: "CCU",
      departureDate: "2099-12-25",
      verificationStatus: "DOCUMENT_MATCHED",
      verificationMethod: "BARCODE",
      itineraryStatus: "ACTIVE",
      isVisible: true,
      alreadyRegistered: true,
      verificationOutcome: "DOCUMENT_MATCHED",
    });

    expect(afterVerifyWithoutEnrichment[0]).toMatchObject({
      verificationStatus: "DOCUMENT_MATCHED",
      intentions: ["AIRPORT_COFFEE"],
      discoveryClosesAt: "2099-12-25T05:00:00Z",
      discoveryCutoffBasis: "SCHEDULED_DEPARTURE",
      discoveryOpen: true,
      visibleTravellerCount: 4,
    });

    const missingFields = mergeServerItineraries([
      {
        id: 502,
        flightId: 102,
        flightNumber: "AI101",
        departureDate: "2099-12-26",
        originAirport: "DEL",
        destinationAirport: "BOM",
        verificationStatus: "UNVERIFIED",
        itineraryStatus: "ACTIVE",
        isVisible: false,
      },
    ]);
    expect(missingFields[0].discoveryOpen).toBeUndefined();
    expect(missingFields[0].visibleTravellerCount).toBeUndefined();
    expect(missingFields[0].intentions).toEqual([]);
  });
});
